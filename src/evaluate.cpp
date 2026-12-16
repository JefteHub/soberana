#include "evaluate.h"
#include "padroes.h"
#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>
#include <vector>
#if defined(__AVX2__) && defined(__FMA__)
#include <immintrin.h>
#define SOB_AVX2 1
#endif

namespace Soberana::Eval {

// ---------------------------------------------------------------------------
// NNUE
// ---------------------------------------------------------------------------
namespace {
bool g_nnue = false;
alignas(64) float W[NNUE_INPUTS][NNUE_HIDDEN];
alignas(64) float B[NNUE_HIDDEN];
alignas(64) float OUT[NNUE_HIDDEN];
float OUT_BIAS = 0;

inline int feature(int color, int type, int sq) { return (color * 2 + type) * 32 + sq; }

// --- v3 ---
int g_version = 0;
int V3_H = 0, V3_BUCKETS = 1;
float V3_SCALE = 400;
// Linhas coladas (passo = V3_H): com passo fixo de 512 uma rede de 256 so usaria
// metade dos conjuntos da cache L1.
alignas(64) int16_t V3_W[V3_INPUTS * V3_MAX_HIDDEN];
alignas(64) int16_t V3_B[V3_MAX_HIDDEN];
alignas(64) int16_t V3_OUT[16][2 * V3_MAX_HIDDEN];
float V3_OUT_B[16];

// --- v4: pilha oculta por bucket (float), somada a saida direta da v3 ---
int V4_L1 = 0, V4_L2 = 0;
std::vector<float> V4_W1, V4_B1, V4_W2, V4_B2, V4_W3, V4_B3;
// 1a camada em int16 (escala V4_S1), pares de entradas intercalados para madd:
// [b][par][l1][2]. Mesmo arredondamento do treinador (quantized_eval_v4).
constexpr float V4_S1 = 4096.0f;
std::vector<int16_t> V4_W1Q;  // [b][l1][2H], [b][l1], [b][l2][l1], [b][l2], [b][l2], [b]

// --- v5: v3 + padroes de pedras (vazia nas outras versoes) ---
Padroes::Rede V5;

inline int v3_feature(int persp, int color, int type, int sq) {
    return ((color == persp ? 0 : 2) + type) * 32 + (persp == WHITE ? sq : 31 - sq);
}

// Entrada e saida direta, iguais nos formatos SNN3, SNN4 e SNN5.
void read_v3_body(std::istream& f, uint32_t hidden, uint32_t buckets) {
    for (int i = 0; i < V3_INPUTS; ++i) f.read(reinterpret_cast<char*>(V3_W + size_t(i) * hidden), 2 * hidden);
    f.read(reinterpret_cast<char*>(V3_B), 2 * hidden);
    for (uint32_t b = 0; b < buckets; ++b) f.read(reinterpret_cast<char*>(V3_OUT[b]), 4 * hidden);
    f.read(reinterpret_cast<char*>(V3_OUT_B), 4 * buckets);
}

bool load_v3(std::istream& f) {
    char magic[4];
    uint32_t version = 0, hidden = 0, buckets = 0;
    float scale = 0;
    if (!f.read(magic, 4) || std::string(magic, 4) != "SNN3") return false;
    f.read(reinterpret_cast<char*>(&version), 4);
    f.read(reinterpret_cast<char*>(&hidden), 4);
    f.read(reinterpret_cast<char*>(&buckets), 4);
    f.read(reinterpret_cast<char*>(&scale), 4);
    if (!f || version != 3 || hidden == 0 || hidden > V3_MAX_HIDDEN || hidden % 16 || buckets == 0 || buckets > 16
        || !(scale > 0))
        return false;
    read_v3_body(f, hidden, buckets);
    char extra;
    if (!f || f.read(&extra, 1)) return false;
    V3_H = int(hidden); V3_BUCKETS = int(buckets); V3_SCALE = scale;
    return true;
}

bool load_v4(std::istream& f) {
    char magic[4];
    uint32_t version = 0, hidden = 0, buckets = 0, l1 = 0, l2 = 0;
    float scale = 0;
    if (!f.read(magic, 4) || std::string(magic, 4) != "SNN4") return false;
    f.read(reinterpret_cast<char*>(&version), 4);
    f.read(reinterpret_cast<char*>(&hidden), 4);
    f.read(reinterpret_cast<char*>(&buckets), 4);
    f.read(reinterpret_cast<char*>(&scale), 4);
    f.read(reinterpret_cast<char*>(&l1), 4);
    f.read(reinterpret_cast<char*>(&l2), 4);
    if (!f || version != 4 || hidden == 0 || hidden > V3_MAX_HIDDEN || hidden % 16 || buckets == 0 || buckets > 16
        || !(scale > 0) || l1 == 0 || l1 > 64 || l2 == 0 || l2 > 64)
        return false;
    read_v3_body(f, hidden, buckets);
    auto rd = [&](std::vector<float>& v, size_t n) { v.resize(n); f.read(reinterpret_cast<char*>(v.data()), 4 * n); };
    rd(V4_W1, size_t(buckets) * l1 * 2 * hidden); rd(V4_B1, size_t(buckets) * l1);
    rd(V4_W2, size_t(buckets) * l2 * l1);         rd(V4_B2, size_t(buckets) * l2);
    rd(V4_W3, size_t(buckets) * l2);              rd(V4_B3, buckets);
    char extra;
    if (!f || f.read(&extra, 1)) return false;
    // Transpoe a 1a camada para [b][entrada][l1]: o laco interno fica sobre os
    // neuronios (vetoriza sem reordenar somas) e entradas nulas sao puladas.
    const size_t n = 2 * size_t(hidden);
    std::vector<float> t(V4_W1.size());
    for (size_t b = 0; b < buckets; ++b)
        for (size_t i = 0; i < l1; ++i)
            for (size_t j = 0; j < n; ++j) t[(b * n + j) * l1 + i] = V4_W1[(b * l1 + i) * n + j];
    V4_W1.swap(t);
    V4_W1Q.assign(size_t(buckets) * n * l1, 0);
    for (size_t b = 0; b < buckets; ++b)
        for (size_t j = 0; j < n; ++j)
            for (size_t i = 0; i < l1; ++i) {
                const float w = V4_W1[(b * n + j) * l1 + i];
                const long q = std::lround(double(w) * V4_S1);
                V4_W1Q[((b * (n / 2) + j / 2) * l1 + i) * 2 + (j & 1)] = int16_t(std::clamp<long>(q, -32767, 32767));
            }
    std::vector<float> t2(V4_W2.size());  // 2a camada -> [b][entrada l1][l2]
    for (size_t b = 0; b < buckets; ++b)
        for (size_t i = 0; i < l2; ++i)
            for (size_t j = 0; j < l1; ++j) t2[(b * l1 + j) * l2 + i] = V4_W2[(b * l2 + i) * l1 + j];
    V4_W2.swap(t2);
    V3_H = int(hidden); V3_BUCKETS = int(buckets); V3_SCALE = scale; V4_L1 = int(l1); V4_L2 = int(l2);
    return true;
}

bool load_v5(std::istream& f) {
    char magic[4];
    uint32_t version = 0, hidden = 0, buckets = 0, soma = 0, d = 0;
    float scale = 0;
    if (!f.read(magic, 4) || std::string(magic, 4) != "SNN5") return false;
    f.read(reinterpret_cast<char*>(&version), 4);
    f.read(reinterpret_cast<char*>(&hidden), 4);
    f.read(reinterpret_cast<char*>(&buckets), 4);
    f.read(reinterpret_cast<char*>(&scale), 4);
    f.read(reinterpret_cast<char*>(&soma), 4);
    f.read(reinterpret_cast<char*>(&d), 4);
    if (!f || version != 5 || hidden == 0 || hidden > V3_MAX_HIDDEN || hidden % 16 || buckets == 0 || buckets > 16
        || !(scale > 0) || soma > 2 || d > 64 || d % 16)
        return false;
    read_v3_body(f, hidden, buckets);
    Padroes::Rede r;
    r.soma = int(soma); r.d = int(d); r.buckets = int(buckets);
    auto rd = [&](std::vector<int16_t>& v, size_t n) { v.resize(n); f.read(reinterpret_cast<char*>(v.data()), std::streamsize(2 * n)); };
    if (soma) rd(r.s, size_t(Padroes::N_SOMA) * Padroes::D_SOMA * 2);
    if (d) {
        rd(r.m, size_t(Padroes::N_MIST) * Padroes::D_MIST * d);
        rd(r.mb, d);
        rd(r.mo, size_t(buckets) * 2 * d);
    }
    char extra;
    if (!f || f.read(&extra, 1)) return false;
    V5 = std::move(r);
    V3_H = int(hidden); V3_BUCKETS = int(buckets); V3_SCALE = scale;
    return true;
}

void v3_refresh(const Position& pos, Accumulator& acc) {
    for (int p = 0; p < COLOR_NB; ++p) {
        int16_t* a = acc.a + p * V3_H;
        for (int j = 0; j < V3_H; ++j) a[j] = V3_B[j];
        for (int c = 0; c < COLOR_NB; ++c)
            for (int t = 0; t < PIECE_TYPE_NB; ++t)
                for (Bitboard b = pos.pieces[c][t]; b;) {
                    const int16_t* w = V3_W + v3_feature(p, c, t, pop_lsb(b)) * V3_H;
                    for (int j = 0; j < V3_H; ++j) a[j] += w[j];
                }
    }
}

struct Diff { int removed[2][32], added[2][32], nr = 0, na = 0; };  // pode cobrir varios lances

// H fixo na compilacao (ou 0 = V3_H em tempo de execucao).
template <int FIXED>
inline void v3_apply(const Diff& d, const Accumulator& from, Accumulator& to) {
    const int H = FIXED ? FIXED : V3_H;
    for (int p = 0; p < COLOR_NB; ++p) {
        int16_t* a = to.a + p * H;
        const int16_t* src = from.a + p * H;
        int j = 0;
#ifdef SOB_AVX2
        // Blocos de 128 neuronios em 8 registradores: uma leitura e uma escrita
        // por bloco, quantas pecas forem.
        for (; j + 128 <= H; j += 128) {
            __m256i r[8];
            for (int k = 0; k < 8; ++k) r[k] = _mm256_load_si256(reinterpret_cast<const __m256i*>(src + j + 16 * k));
            for (int i = 0; i < d.nr; ++i) {
                const int16_t* w = V3_W + d.removed[p][i] * H + j;
                for (int k = 0; k < 8; ++k) r[k] = _mm256_sub_epi16(r[k], _mm256_load_si256(reinterpret_cast<const __m256i*>(w + 16 * k)));
            }
            for (int i = 0; i < d.na; ++i) {
                const int16_t* w = V3_W + d.added[p][i] * H + j;
                for (int k = 0; k < 8; ++k) r[k] = _mm256_add_epi16(r[k], _mm256_load_si256(reinterpret_cast<const __m256i*>(w + 16 * k)));
            }
            for (int k = 0; k < 8; ++k) _mm256_store_si256(reinterpret_cast<__m256i*>(a + j + 16 * k), r[k]);
        }
#endif
        for (; j < H; ++j) {
            int16_t v = src[j];
            for (int i = 0; i < d.nr; ++i) v = int16_t(v - V3_W[d.removed[p][i] * H + j]);
            for (int i = 0; i < d.na; ++i) v = int16_t(v + V3_W[d.added[p][i] * H + j]);
            a[j] = v;
        }
    }
}

void v3_update(const Position& parent, const Position& child, const Accumulator& from, Accumulator& to) {
    Diff d;
    for (int c = 0; c < COLOR_NB; ++c)
        for (int t = 0; t < PIECE_TYPE_NB; ++t) {
            const Bitboard before = parent.pieces[c][t], after = child.pieces[c][t];
            for (Bitboard b = before & ~after; b && d.nr < 32;) {
                const int s = pop_lsb(b);
                d.removed[WHITE][d.nr] = v3_feature(WHITE, c, t, s);
                d.removed[BLACK][d.nr++] = v3_feature(BLACK, c, t, s);
            }
            for (Bitboard b = after & ~before; b && d.na < 32;) {
                const int s = pop_lsb(b);
                d.added[WHITE][d.na] = v3_feature(WHITE, c, t, s);
                d.added[BLACK][d.na++] = v3_feature(BLACK, c, t, s);
            }
        }
    if (V3_H == 256) v3_apply<256>(d, from, to);
    else v3_apply<0>(d, from, to);
}

Value v3_evaluate(const Position& pos, const Accumulator& acc) {
    const int bucket = std::min(V3_BUCKETS - 1, (pos.count() - 1) * V3_BUCKETS / 24);
    const int16_t* w = V3_OUT[bucket];
    const int16_t* us = acc.a + int(pos.side) * V3_H;
    const int16_t* them = acc.a + int(~pos.side) * V3_H;
    int32_t sum = 0;
    alignas(64) float x[2 * V3_MAX_HIDDEN];
    alignas(64) int16_t q16[2 * V3_MAX_HIDDEN];
    constexpr float INV = float(256.0 / (V3_QA * V3_QA));
#ifdef SOB_AVX2
    // SCReLU inteira e saida direta, 16 neuronios por instrucao (mesma conta
    // exata: a <= 255, a*a + 128 cabe em uint16; q <= 254, madd soma em int32).
    {
        __m256i vs = _mm256_setzero_si256();
        const __m256i zero = _mm256_setzero_si256(), qa = _mm256_set1_epi16(V3_QA), r128 = _mm256_set1_epi16(128);
        for (int h = 0; h < 2; ++h) {
            const int16_t* src = h ? them : us;
            const int16_t* wo = w + h * V3_H;
            for (int j = 0; j < V3_H; j += 16) {
                __m256i a = _mm256_load_si256(reinterpret_cast<const __m256i*>(src + j));
                a = _mm256_min_epi16(_mm256_max_epi16(a, zero), qa);
                const __m256i q = _mm256_srli_epi16(_mm256_add_epi16(_mm256_mullo_epi16(a, a), r128), 8);
                vs = _mm256_add_epi32(vs, _mm256_madd_epi16(q, _mm256_loadu_si256(reinterpret_cast<const __m256i*>(wo + j))));
                if (V4_L1) _mm256_storeu_si256(reinterpret_cast<__m256i*>(q16 + h * V3_H + j), q);
            }
        }
        __m128i s4 = _mm_add_epi32(_mm256_castsi256_si128(vs), _mm256_extracti128_si256(vs, 1));
        s4 = _mm_add_epi32(s4, _mm_shuffle_epi32(s4, 0x4E));
        s4 = _mm_add_epi32(s4, _mm_shuffle_epi32(s4, 0xB1));
        sum = _mm_cvtsi128_si32(s4);
    }
    const bool need_x = V4_L1 && V4_L1 != 16;
#else
    for (int j = 0; j < V3_H; ++j) {
        const int32_t v = std::clamp<int32_t>(us[j], 0, V3_QA);
        const int32_t q = (v * v + 128) >> 8;
        sum += q * w[j];
        q16[j] = int16_t(q);
    }
    for (int j = 0; j < V3_H; ++j) {
        const int32_t v = std::clamp<int32_t>(them[j], 0, V3_QA);
        const int32_t q = (v * v + 128) >> 8;
        sum += q * w[V3_H + j];
        q16[V3_H + j] = int16_t(q);
    }
    const bool need_x = V4_L1 != 0;
#endif
    if (need_x)
        for (int j = 0; j < 2 * V3_H; ++j) x[j] = float(q16[j]) * INV;
    float direta = 0;  // padroes somados direto a nota, em centipeoes
    if (V5.soma || V5.d) {
        // Pedras [nossas, deles] vistas pelas brancas e pelas pretas (tabuleiro girado).
        const Bitboard wm = pos.pieces[WHITE][MAN], bm = pos.pieces[BLACK][MAN];
        const Bitboard v[2][2] = {{wm, bm}, {Padroes::inverte(bm), Padroes::inverte(wm)}};
        const auto& nos = v[pos.side];
        if (V5.d) sum += Padroes::mistura_dupla(V5, wm, bm, pos.side == BLACK, bucket);
        if (V5.soma) direta = float(Padroes::soma(V5, nos[0], nos[1], pos.count())) / (24.0f * Padroes::QS);
    }
    float out = float(sum) / (float(V3_QA * V3_QA / 256.0) * V3_QB) + V3_OUT_B[bucket];
    if (V4_L1) {
        const int n = 2 * V3_H;
        float h1[64], h2[64];
        const float* w1 = V4_W1.data() + size_t(bucket) * n * V4_L1;
        for (int i = 0; i < V4_L1; ++i) h1[i] = V4_B1[size_t(bucket) * V4_L1 + i];
        if (V4_L1 == 16) {  // caso usual: tamanho fixo, o compilador gera 2 FMAs AVX por entrada
            alignas(64) float acc[16];
            for (int i = 0; i < 16; ++i) acc[i] = h1[i];
            // So as entradas nao nulas (SCReLU zera boa parte): lista sem desvios.
            int nz[2 * V3_MAX_HIDDEN], cnt = 0;
            for (int j = 0; j < n; ++j) { nz[cnt] = j; cnt += x[j] != 0.0f; }
#ifdef SOB_AVX2
            // Pares de entradas (j, j+1) em int16; madd faz 2 entradas x 8 saidas
            // por instrucao. Pula pares nulos. Soma exata em int32.
            const int16_t* wq = V4_W1Q.data() + size_t(bucket) * (n / 2) * 32;
            const int32_t* qp = reinterpret_cast<const int32_t*>(q16);
            int pz[V3_MAX_HIDDEN], pc = 0;
            for (int p = 0; p < n / 2; ++p) { pz[pc] = p; pc += qp[p] != 0; }
            __m256i s0 = _mm256_setzero_si256(), s1 = s0, t0 = s0, t1 = s0;
            int k = 0;
            for (; k + 2 <= pc; k += 2) {
                const __m256i v0 = _mm256_set1_epi32(qp[pz[k]]), v1 = _mm256_set1_epi32(qp[pz[k + 1]]);
                const int16_t* r0 = wq + size_t(pz[k]) * 32;
                const int16_t* r1 = wq + size_t(pz[k + 1]) * 32;
                s0 = _mm256_add_epi32(s0, _mm256_madd_epi16(_mm256_loadu_si256((const __m256i*)r0), v0));
                s1 = _mm256_add_epi32(s1, _mm256_madd_epi16(_mm256_loadu_si256((const __m256i*)(r0 + 16)), v0));
                t0 = _mm256_add_epi32(t0, _mm256_madd_epi16(_mm256_loadu_si256((const __m256i*)r1), v1));
                t1 = _mm256_add_epi32(t1, _mm256_madd_epi16(_mm256_loadu_si256((const __m256i*)(r1 + 16)), v1));
            }
            for (; k < pc; ++k) {
                const __m256i v0 = _mm256_set1_epi32(qp[pz[k]]);
                const int16_t* r0 = wq + size_t(pz[k]) * 32;
                s0 = _mm256_add_epi32(s0, _mm256_madd_epi16(_mm256_loadu_si256((const __m256i*)r0), v0));
                s1 = _mm256_add_epi32(s1, _mm256_madd_epi16(_mm256_loadu_si256((const __m256i*)(r0 + 16)), v0));
            }
            s0 = _mm256_add_epi32(s0, t0); s1 = _mm256_add_epi32(s1, t1);
            alignas(32) int32_t si[16];
            _mm256_store_si256((__m256i*)si, s0); _mm256_store_si256((__m256i*)(si + 8), s1);
            // madd intercala as saidas: [j][i][2] -> cada int32 de s0 e a saida i
            constexpr float K1 = INV / V4_S1;
            for (int i = 0; i < 16; ++i) h1[i] = acc[i] + float(si[i]) * K1;
#else
            for (int k = 0; k < cnt; ++k) {
                const int j = nz[k];
                const float xj = x[j];
                const float* r = w1 + size_t(j) * 16;
                for (int i = 0; i < 16; ++i) acc[i] += r[i] * xj;
            }
            for (int i = 0; i < 16; ++i) h1[i] = acc[i];
#endif
        } else {
            for (int j = 0; j < n; ++j) {
                const float xj = x[j];
                const float* r = w1 + size_t(j) * V4_L1;
                for (int i = 0; i < V4_L1; ++i) h1[i] += r[i] * xj;
            }
        }
        for (int i = 0; i < V4_L1; ++i) h1[i] = std::clamp(h1[i], 0.0f, 1.0f);
        const float* w2 = V4_W2.data() + size_t(bucket) * V4_L1 * V4_L2;  // [l1][l2]
        for (int i = 0; i < V4_L2; ++i) h2[i] = V4_B2[size_t(bucket) * V4_L2 + i];
        for (int j = 0; j < V4_L1; ++j) {  // laco interno sobre as saidas: vetoriza
            const float hj = h1[j];
            const float* r = w2 + size_t(j) * V4_L2;
            for (int i = 0; i < V4_L2; ++i) h2[i] += r[i] * hj;
        }
        for (int i = 0; i < V4_L2; ++i) h2[i] = std::clamp(h2[i], 0.0f, 1.0f);
        float t = V4_B3[bucket];
        for (int i = 0; i < V4_L2; ++i) t += V4_W3[size_t(bucket) * V4_L2 + i] * h2[i];
        out += t;
    }
    return Value(std::clamp(out * V3_SCALE + direta, -19000.0f, 19000.0f));
}
}

int nnue_version() { return g_version; }

namespace {
bool load_binary(const std::string& bytes) {
    { std::istringstream f(bytes, std::ios::binary); if (load_v3(f)) { V4_L1 = V4_L2 = 0; V5 = {}; g_version = 3; g_nnue = true; return true; } }
    { std::istringstream f(bytes, std::ios::binary); if (load_v4(f)) { V5 = {}; g_version = 4; g_nnue = true; return true; } }
    { std::istringstream f(bytes, std::ios::binary); if (load_v5(f)) { V4_L1 = V4_L2 = 0; g_version = 5; g_nnue = true; return true; } }
    return false;
}
}

bool load_nnue_memory(const unsigned char* data, size_t size) {
    return load_binary(std::string(reinterpret_cast<const char*>(data), size));
}

bool load_nnue(const std::string& path) {
    {
        std::ifstream b(path, std::ios::binary);
        std::ostringstream ss;
        ss << b.rdbuf();
        if (b && load_binary(ss.str())) return true;
    }
    std::ifstream f(path);
    std::string magic;
    int inputs = 0, hidden = 0;
    if (!(f >> magic >> inputs >> hidden) || magic != "SNNUE1" || inputs != NNUE_INPUTS || hidden != NNUE_HIDDEN)
        return false;
    auto read = [&](float& v) { return bool(f >> v) && std::isfinite(v) && std::abs(v) < 100; };
    for (auto& row : W) for (auto& v : row) if (!read(v)) return false;
    for (auto& v : B) if (!read(v)) return false;
    for (auto& v : OUT) if (!read(v)) return false;
    if (!read(OUT_BIAS)) return false;
    std::string extra;
    if (f >> extra) return false;
    g_nnue = true;
    g_version = 1;
    return true;
}

bool nnue_enabled() { return g_nnue; }
void disable_nnue() { g_nnue = false; g_version = 0; }

void nnue_refresh(const Position& pos, Accumulator& acc) {
    if (g_version >= 3) { v3_refresh(pos, acc); return; }
    std::copy(B, B + NNUE_HIDDEN, acc.v);
    for (int c = 0; c < COLOR_NB; ++c)
        for (int t = 0; t < PIECE_TYPE_NB; ++t)
            for (Bitboard b = pos.pieces[c][t]; b;) {
                const float* w = W[feature(c, t, pop_lsb(b))];
                for (int j = 0; j < NNUE_HIDDEN; ++j) acc.v[j] += w[j];
            }
}

void nnue_update(const Position& parent, const Position& child, const Accumulator& from, Accumulator& to) {
    if (g_version >= 3) { v3_update(parent, child, from, to); return; }
    std::copy(from.v, from.v + NNUE_HIDDEN, to.v);
    for (int c = 0; c < COLOR_NB; ++c)
        for (int t = 0; t < PIECE_TYPE_NB; ++t) {
            const Bitboard before = parent.pieces[c][t], after = child.pieces[c][t];
            for (Bitboard b = before & ~after; b;) {
                const float* w = W[feature(c, t, pop_lsb(b))];
                for (int j = 0; j < NNUE_HIDDEN; ++j) to.v[j] -= w[j];
            }
            for (Bitboard b = after & ~before; b;) {
                const float* w = W[feature(c, t, pop_lsb(b))];
                for (int j = 0; j < NNUE_HIDDEN; ++j) to.v[j] += w[j];
            }
        }
}

namespace {
Value nnue_evaluate(const Position& pos, const Accumulator& acc) {
    const float* side = W[128 + int(pos.side)];
    const float clock = std::clamp<int>(pos.halfmoves, 0, 40) / 40.0f;
    const float* cw = W[130];
    float value = OUT_BIAS;
    for (int j = 0; j < NNUE_HIDDEN; ++j)
        value += OUT[j] * std::clamp(acc.v[j] + side[j] + clock * cw[j], 0.0f, 1.0f);
    int score = int(std::lround(std::clamp(value * 200.0f, -2000.0f, 2000.0f)));
    return pos.side == WHITE ? score : -score;
}

// ---------------------------------------------------------------------------
// Personalidade (bots do app): termos pequenos, limitados a +-40.
// ---------------------------------------------------------------------------
int g_aggression = 0, g_promotion = 0, g_blockade = 0, g_positional = 0;

int personality_term(const Position& p) {
    if (!(g_aggression || g_promotion || g_blockade || g_positional)) return 0;
    const int own = p.side, opp = 1 - own;
    int aggr = 0, promo = 0, block = 0, posi = 0;
    for (int s = 0; s < 32; ++s) {
        Bitboard b = bit(s);
        bool om = p.pieces[own][MAN] & b, ok = p.pieces[own][KING] & b;
        bool em = p.pieces[opp][MAN] & b, ek = p.pieces[opp][KING] & b;
        if (!(om || ok || em || ek)) continue;
        int r = row_of(s), c = col_of(s);
        if (om) {
            int adv = own == WHITE ? 7 - r : r;
            if (adv >= 4) promo += adv - 3;
            if (adv >= 6) promo += 3;
            if (adv <= 1) block += 2;
            if (c == 0 || c == 7) block += 1;
            if (c >= 2 && c <= 5) posi += 1;
            const int dr[4] = {-1, -1, 1, 1}, dc[4] = {-1, 1, -1, 1};
            for (int d = 0; d < 4; ++d) {
                int s2 = make_square(r + dr[d], c + dc[d]);
                if (s2 >= 0 && (p.by_color(Color(opp)) & bit(s2))) aggr += 1;
            }
        }
        if (ok) { aggr += 2; posi += (c >= 2 && c <= 5) ? 2 : 0; }
        if (em) {
            int adv = opp == WHITE ? 7 - r : r;
            if (adv >= 5) block += 2;
            int fdr = opp == WHITE ? -1 : 1;
            int blocked = 0;
            for (int dc = -1; dc <= 1; dc += 2) {
                int s2 = make_square(r + fdr, c + dc);
                if (s2 < 0 || (p.occupied() & bit(s2))) blocked++;
            }
            block += blocked;
        }
        if (ek) aggr += 2;
    }
    int t = g_aggression * aggr + g_promotion * promo + g_blockade * block + g_positional * posi;
    return std::clamp(t, -40, 40);
}
}  // namespace

void set_personality(int a, int p, int b, int pos) { g_aggression = a; g_promotion = p; g_blockade = b; g_positional = pos; }

// ---------------------------------------------------------------------------
// Classica (porta fiel de engine_dev/position.cpp)
// ---------------------------------------------------------------------------
Value classical(const Position& pos) {
    int score = 0;
    for (int color = 0; color < 2; ++color)
        for (int type = 0; type < 2; ++type)
            for (Bitboard rem = pos.pieces[color][type]; rem;) {
                int s = pop_lsb(rem), r = row_of(s), c = col_of(s), value;
                if (type == MAN) {
                    int adv = color == WHITE ? 7 - r : r;
                    value = 100 + adv * 6;
                    if (c == 0 || c == 7) {
                        value -= 15;
                        if (adv == 6) value += 40;
                        else if (adv == 5) value += 20;
                    } else {
                        if (adv == 6) value += 130;
                        else if (adv == 5) value += 45;
                    }
                    if (c >= 2 && c <= 5 && (r == 3 || r == 4)) value += 20;
                    if (adv == 0 && (c == 1 || c == 3 || c == 5)) value += 15;
                } else {
                    value = 650;
                    if (r + c == 7) value += 60;
                    if (r >= 2 && r <= 5 && c >= 2 && c <= 5) value += 30;
                }
                score += color == WHITE ? value : -value;
            }
    const int wk = popcount(pos.pieces[WHITE][KING]), bk = popcount(pos.pieces[BLACK][KING]);
    const int total = pos.count();
    if (wk > 0 && bk == 0) score += (300 + (total >= 8 ? 250 : 0)) * wk;
    else if (bk > 0 && wk == 0) score -= (300 + (total >= 8 ? 250 : 0)) * bk;
    return pos.side == WHITE ? score : -score;
}

Value evaluate(const Position& pos, const Accumulator* acc) {
    if (g_nnue) {
        if (g_version >= 3) {
            if (acc) return v3_evaluate(pos, *acc) + personality_term(pos);
            Accumulator local;
            v3_refresh(pos, local);
            return v3_evaluate(pos, local) + personality_term(pos);
        }
        if (acc) return nnue_evaluate(pos, *acc) + personality_term(pos);
        Accumulator local;
        nnue_refresh(pos, local);
        return nnue_evaluate(pos, local) + personality_term(pos);
    }
    return classical(pos) + personality_term(pos);
}

}  // namespace Soberana::Eval
