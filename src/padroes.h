// Parte de padroes da rede SNN5: formacoes de pedras somadas a rede v3.
// Formato e treino em soberana/nnue/train_pat.py; conferencia em nnue/testa_padroes.py.
#pragma once
#include <cstdint>
#include <vector>
#ifdef __AVX2__
#include <immintrin.h>
#endif

namespace Padroes {

constexpr int QA = 255, QS = 16, N_SOMA = 6, N_MIST = 9, D_SOMA = 531441, D_MIST = 6561;

struct Rede {
    int soma = 0;  // 0 = sem, 1 = scan (6 linhas x 2 casas), 2 = larga (4 x 3)
    int d = 0, buckets = 0;
    std::vector<int16_t> s, m, mb, mo;  // S[6][3^12][2], M[9][3^8][d], M_b[d], M_out[b][2d]
};

inline uint32_t inverte(uint32_t b) {
    b = ((b >> 1) & 0x55555555u) | ((b & 0x55555555u) << 1);
    b = ((b >> 2) & 0x33333333u) | ((b & 0x33333333u) << 2);
    b = ((b >> 4) & 0x0F0F0F0Fu) | ((b & 0x0F0F0F0Fu) << 4);
    return (b >> 24) | ((b >> 8) & 0xFF00u) | ((b & 0xFF00u) << 8) | (b << 24);
}

// BASE3[i]: numero cujos algarismos em base 3 sao os bits de i.
struct Base3 {
    int32_t v[4096];
    constexpr Base3() : v() {
        for (int i = 0; i < 4096; ++i)
            for (int k = 0, p = 1; k < 12; ++k, p *= 3) v[i] += ((i >> k) & 1) * p;
    }
};
inline constexpr Base3 BASE3{};

template <int N, int L>  // janela de N linhas x L casas, sem instrucoes especiais
inline uint32_t junta(uint32_t b, int linha, int col) {
    constexpr uint32_t M = (1u << L) - 1;
    b >>= 4 * linha + col;
    uint32_t r = 0;
    for (int i = 0; i < N; ++i) r |= (b >> 4 * i & M) << L * i;
    return r;
}

template <int N, int L>
inline int desenho(uint32_t nos, uint32_t eles, int linha, int col) {
    return BASE3.v[junta<N, L>(nos, linha, col)] + 2 * BASE3.v[junta<N, L>(eles, linha, col)];
}

template <int N, int L>
inline int32_t soma_janelas(const Rede& r, uint32_t nos, uint32_t eles, int pecas) {
    int32_t mg = 0, eg = 0;
    const int16_t* t = r.s.data();
    for (int linha = 0; linha <= 8 - N; linha += 2)
        for (int c = 0; c <= 4 - L; ++c, t += 2 * D_SOMA) {
            const int16_t* w = t + 2 * desenho<N, L>(nos, eles, linha, c);
            mg += w[0]; eg += w[1];
        }
    return mg * pecas + eg * (24 - pecas);
}

// Nota direta em 1/(24*16) de centipeao, pela perspectiva de quem joga.
inline int32_t soma(const Rede& r, uint32_t nos, uint32_t eles, int pecas) {
    return r.soma == 1 ? soma_janelas<6, 2>(r, nos, eles, pecas) : soma_janelas<4, 3>(r, nos, eles, pecas);
}

// Parcela inteira a somar na saida direta da v3 (mesma escala), uma perspectiva.
// lado: 0 = quem joga, 1 = adversario.
inline int32_t mistura(const Rede& r, uint32_t nos, uint32_t eles, int bucket, int lado) {
    const int d = r.d;  // multiplo de 16
    const int16_t* o = r.mo.data() + (2 * bucket + lado) * d;
    const int16_t* linhas[N_MIST];
    const int16_t* t = r.m.data();
    for (int linha = 0, k = 0; linha <= 4; linha += 2)
        for (int c = 0; c < 3; ++c, t += size_t(D_MIST) * d)
            linhas[k++] = t + size_t(desenho<4, 2>(nos, eles, linha, c)) * d;
#ifdef __AVX2__
    const auto le = [](const int16_t* p) { return _mm256_loadu_si256(reinterpret_cast<const __m256i*>(p)); };
    __m256i total = _mm256_setzero_si256();
    for (int j = 0; j < d; j += 16) {
        __m256i a = le(r.mb.data() + j);
        for (const int16_t* w : linhas) a = _mm256_add_epi16(a, le(w + j));
        a = _mm256_min_epi16(_mm256_max_epi16(a, _mm256_setzero_si256()), _mm256_set1_epi16(QA));
        a = _mm256_srli_epi16(_mm256_add_epi16(_mm256_mullo_epi16(a, a), _mm256_set1_epi16(128)), 8);
        total = _mm256_add_epi32(total, _mm256_madd_epi16(a, le(o + j)));
    }
    __m128i x = _mm_add_epi32(_mm256_castsi256_si128(total), _mm256_extracti128_si256(total, 1));
    x = _mm_add_epi32(x, _mm_shuffle_epi32(x, 0x4E));
    return _mm_cvtsi128_si32(_mm_add_epi32(x, _mm_shuffle_epi32(x, 0xB1)));
#else
    int32_t total = 0;
    for (int j = 0; j < d; ++j) {
        int v = r.mb[j];
        for (const int16_t* w : linhas) v += w[j];
        v = v < 0 ? 0 : v > QA ? QA : v;
        total += ((v * v + 128) >> 8) * o[j];
    }
    return total;
#endif
}

// --- As duas perspectivas de uma vez (mesmo resultado de duas chamadas a mistura) ---
// BASE3 para 8 casas e a versao com as casas em ordem inversa: uma janela vista do outro
// lado do tabuleiro e a mesma janela com as casas invertidas e as cores trocadas.
struct Base3Dupla {
    int16_t ida[256], volta[256];
    constexpr Base3Dupla() : ida(), volta() {
        for (int i = 0; i < 256; ++i)
            for (int k = 0; k < 8; ++k)
                if (i >> k & 1) { ida[i] = int16_t(ida[i] + BASE3.v[1 << k]); volta[i] = int16_t(volta[i] + BASE3.v[1 << (7 - k)]); }
    }
};
inline constexpr Base3Dupla B3D{};

// 2 casas por linha a partir da coluna c, nas 8 linhas, juntas em 16 bits.
inline uint32_t coluna(uint32_t b, int c) {
    b = (b >> c) & 0x33333333u;
    b = (b | b >> 2) & 0x0F0F0F0Fu;
    b = (b | b >> 4) & 0x00FF00FFu;
    return (b | b >> 8) & 0xFFFFu;
}

// Pedras no tabuleiro sem girar; pretas = 1 se as pretas jogam.
inline int32_t mistura_dupla(const Rede& r, uint32_t brancas, uint32_t negras, int pretas, int bucket) {
    const int d = r.d;
    const int16_t* vb[N_MIST];  // linhas da tabela pela perspectiva das brancas
    const int16_t* vp[N_MIST];  // e das pretas
    for (int c = 0; c < 3; ++c) {
        const uint32_t w = coluna(brancas, c), b = coluna(negras, c);
        for (int l = 0; l < 3; ++l) {
            const uint32_t x = w >> 4 * l & 255, y = b >> 4 * l & 255;
            const int k = 3 * l + c;
            vb[k] = r.m.data() + size_t(k * D_MIST + B3D.ida[x] + 2 * B3D.ida[y]) * d;
            vp[k] = r.m.data() + size_t((8 - k) * D_MIST + B3D.volta[y] + 2 * B3D.volta[x]) * d;
        }
    }
    const int16_t* o = r.mo.data() + size_t(2 * bucket) * d;
    const int16_t* ob = o + (pretas ? d : 0);
    const int16_t* op = o + (pretas ? 0 : d);
#ifdef __AVX2__
    const auto le = [](const int16_t* p) { return _mm256_loadu_si256(reinterpret_cast<const __m256i*>(p)); };
    const __m256i zero = _mm256_setzero_si256(), qa = _mm256_set1_epi16(QA), meio = _mm256_set1_epi16(128);
    __m256i total = zero;
    for (int j = 0; j < d; j += 16) {
        __m256i a = le(r.mb.data() + j), e = a;
        for (int k = 0; k < N_MIST; ++k) {
            a = _mm256_add_epi16(a, le(vb[k] + j));
            e = _mm256_add_epi16(e, le(vp[k] + j));
        }
        a = _mm256_min_epi16(_mm256_max_epi16(a, zero), qa);
        e = _mm256_min_epi16(_mm256_max_epi16(e, zero), qa);
        a = _mm256_srli_epi16(_mm256_add_epi16(_mm256_mullo_epi16(a, a), meio), 8);
        e = _mm256_srli_epi16(_mm256_add_epi16(_mm256_mullo_epi16(e, e), meio), 8);
        total = _mm256_add_epi32(total, _mm256_add_epi32(_mm256_madd_epi16(a, le(ob + j)), _mm256_madd_epi16(e, le(op + j))));
    }
    __m128i x = _mm_add_epi32(_mm256_castsi256_si128(total), _mm256_extracti128_si256(total, 1));
    x = _mm_add_epi32(x, _mm_shuffle_epi32(x, 0x4E));
    return _mm_cvtsi128_si32(_mm_add_epi32(x, _mm_shuffle_epi32(x, 0xB1)));
#else
    int32_t a[64], e[64], total = 0;
    for (int j = 0; j < d; ++j) a[j] = e[j] = r.mb[j];
    for (int k = 0; k < N_MIST; ++k)  // laco interno sobre os neuronios: o compilador vetoriza
        for (int j = 0; j < d; ++j) { a[j] += vb[k][j]; e[j] += vp[k][j]; }
    for (int j = 0; j < d; ++j) {
        const int32_t v = a[j] < 0 ? 0 : a[j] > QA ? QA : a[j], u = e[j] < 0 ? 0 : e[j] > QA ? QA : e[j];
        total += ((v * v + 128) >> 8) * ob[j] + ((u * u + 128) >> 8) * op[j];
    }
    return total;
#endif
}

}  // namespace Padroes
