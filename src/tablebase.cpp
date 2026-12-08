// Tablebase da Soberana: geracao por iteracao de valor (retrograda "para frente")
// e consulta exata com o relogio de empate oficial. Ver tablebase.h.
//
// Indice de uma classe (pedras brancas, damas brancas, pedras pretas, damas pretas):
//   pedras brancas: subconjunto das casas 4..31 (nao podem estar na linha 0)
//   pedras pretas : subconjunto das casas 0..27
//   damas brancas : subconjunto das casas livres de pedras
//   damas pretas  : subconjunto das casas livres restantes
// Indices em que pedras brancas e pretas se sobrepoem sao invalidos (ficam 0).
#include "tablebase.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <memory>
#include <thread>
#include <vector>

namespace Soberana::Tablebase {

namespace {

constexpr Bitboard WM_UNIVERSE = 0xFFFFFFF0u;
constexpr Bitboard BM_UNIVERSE = 0x0FFFFFFFu;
constexpr int BIG = 1000;

uint64_t BINOM[33][33];

void init_binom() {
    for (int n = 0; n <= 32; ++n)
        for (int k = 0; k <= 32; ++k)
            BINOM[n][k] = k == 0 ? 1 : n == 0 ? 0 : BINOM[n - 1][k - 1] + BINOM[n - 1][k];
}

// Posto de um subconjunto, com as casas renumeradas pela ordem dentro de `universe`.
inline uint64_t rank(Bitboard set, Bitboard universe) {
    uint64_t r = 0;
    int i = 1;
    for (Bitboard b = set; b; ++i) {
        const int s = pop_lsb(b);
        r += BINOM[popcount(universe & (bit(s) - 1))][i];
    }
    return r;
}

inline int nth_square(Bitboard universe, int n) {
    for (int i = 0; i < n; ++i) universe &= universe - 1;
    return lsb(universe);
}

inline Bitboard unrank(uint64_t r, int k, Bitboard universe) {
    Bitboard set = 0;
    int n = popcount(universe);
    for (int i = k; i >= 1; --i) {
        int L = n - 1;
        while (BINOM[L][i] > r) --L;
        r -= BINOM[L][i];
        set |= bit(nth_square(universe, L));
        n = L;
    }
    return set;
}

struct Class {
    int wm = 0, wk = 0, bm = 0, bk = 0;
    uint64_t cWM = 1, cBM = 1, cWK = 1, cBK = 1, size = 0;
    std::vector<int8_t> data;
    std::vector<uint8_t> dist;  // distancia ate o fim (plies); DTW_UNKNOWN se indefinida
    bool ready = false;

    void setup(int a, int b, int c, int d) {
        wm = a; wk = b; bm = c; bk = d;
        const int nm = wm + bm;
        cWM = BINOM[28][wm];
        cBM = BINOM[28][bm];
        cWK = BINOM[32 - nm][wk];
        cBK = BINOM[32 - nm - wk][bk];
        size = 2 * cWM * cBM * cWK * cBK;
    }

    uint64_t index(const Position& p) const {
        const Bitboard men = p.pieces[WHITE][MAN] | p.pieces[BLACK][MAN];
        const Bitboard free = ~men;
        const uint64_t wmR = rank(p.pieces[WHITE][MAN], WM_UNIVERSE);
        const uint64_t bmR = rank(p.pieces[BLACK][MAN], BM_UNIVERSE);
        const uint64_t wkR = rank(p.pieces[WHITE][KING], free);
        const uint64_t bkR = rank(p.pieces[BLACK][KING], free & ~p.pieces[WHITE][KING]);
        return (((uint64_t(p.side) * cWM + wmR) * cBM + bmR) * cWK + wkR) * cBK + bkR;
    }

    bool decode(uint64_t idx, Position& p) const {
        const uint64_t bkR = idx % cBK; idx /= cBK;
        const uint64_t wkR = idx % cWK; idx /= cWK;
        const uint64_t bmR = idx % cBM; idx /= cBM;
        const uint64_t wmR = idx % cWM; idx /= cWM;
        p = Position{};
        p.pieces[WHITE][MAN] = unrank(wmR, wm, WM_UNIVERSE);
        p.pieces[BLACK][MAN] = unrank(bmR, bm, BM_UNIVERSE);
        if (p.pieces[WHITE][MAN] & p.pieces[BLACK][MAN]) return false;
        const Bitboard free = ~(p.pieces[WHITE][MAN] | p.pieces[BLACK][MAN]);
        p.pieces[WHITE][KING] = unrank(wkR, wk, free);
        p.pieces[BLACK][KING] = unrank(bkR, bk, free & ~p.pieces[WHITE][KING]);
        p.side = Color(idx);
        p.compute_key();
        return true;
    }
};

Class* CLASSES[MAX_PIECES + 1][MAX_PIECES + 1][MAX_PIECES + 1][MAX_PIECES + 1]{};
std::vector<std::unique_ptr<Class>> storage;
int g_loaded = 0;

Class* class_of(const Position& p) {
    const int wm = popcount(p.pieces[WHITE][MAN]), wk = popcount(p.pieces[WHITE][KING]);
    const int bm = popcount(p.pieces[BLACK][MAN]), bk = popcount(p.pieces[BLACK][KING]);
    if (wm + wk + bm + bk > MAX_PIECES) return nullptr;
    return CLASSES[wm][wk][bm][bk];
}

inline int slack_of(int8_t code) { return (code == TB_INF || code == -TB_INF) ? BIG : std::abs(code) - 1; }

// Valor do filho do ponto de vista de quem joga nele (o adversario).
inline int8_t child_code(const Position& c) {
    if (!c.by_color(c.side)) return -TB_INF;  // ficou sem pecas: perdeu
    Class* k = class_of(c);
    if (!k || k->data.empty()) return 0;
    return k->data[k->index(c)];
}

std::string file_name(const std::string& dir, int wm, int wk, int bm, int bk) {
    char buf[64];
    std::snprintf(buf, sizeof buf, "/stb3_%d%d%d%d.bin", wm, wk, bm, bk);
    return dir + buf;
}

std::string dist_file_name(const std::string& dir, int wm, int wk, int bm, int bk) {
    char buf[64];
    std::snprintf(buf, sizeof buf, "/stb3d_%d%d%d%d.bin", wm, wk, bm, bk);
    return dir + buf;
}

// Distancia do filho (do ponto de vista de quem joga nele). Sem pecas: fim (0).
inline int child_dist(const Position& c) {
    if (!c.by_color(c.side)) return 0;
    Class* k = class_of(c);
    if (!k || k->dist.empty()) return DTW_UNKNOWN;
    return k->dist[k->index(c)];
}

// Um passo da relaxacao da distancia sobre [lo, hi), com os valores (data) ja
// resolvidos. Vitoria: 1 + menor distancia entre os filhos perdidos para o
// adversario. Derrota: 1 + maior distancia entre os filhos (todos vencidos pelo
// adversario), so quando todos sao conhecidos. Sem lances: 0.
uint64_t dist_pass(Class& cls, uint64_t lo, uint64_t hi) {
    uint64_t changes = 0;
    Position p;
    MoveList list;
    for (uint64_t idx = lo; idx < hi; ++idx) {
        const int8_t code = cls.data[idx];
        if (code == 0) continue;
        if (!cls.decode(idx, p)) continue;
        p.generate(list);
        int nd;
        if (!list.size) {
            nd = 0;
        } else if (code > 0) {
            // So caminhos que vencem DENTRO da contagem: com o relogio no pior
            // caso para esta posicao (= sua folga s), um lance sem progresso
            // precisa levar a um filho com folga >= s + 1; lances que zeram a
            // contagem (captura, coroacao, pedra) valem sempre.
            const int s = slack_of(code);
            Position probe = p;
            probe.draw_clock = 1;  // detecta se o lance reinicia a contagem
            int best = DTW_UNKNOWN;
            for (const Move& m : list) {
                const Position c = probe.after(m);
                const int8_t cc = child_code(c);
                if (cc >= 0) continue;
                const bool reset = c.draw_clock == 0;
                if (!reset && s != BIG && slack_of(cc) < s + 1) continue;  // estouraria a contagem
                const int d = child_dist(c);
                if (d != DTW_UNKNOWN) best = std::min(best, d + 1);
            }
            nd = best;
        } else {
            int worst = 0;
            bool complete = true;
            for (const Move& m : list) {
                const Position c = p.after(m);
                if (child_code(c) <= 0) continue;  // (nao deveria ocorrer numa derrota)
                const int d = child_dist(c);
                if (d == DTW_UNKNOWN) { complete = false; break; }
                worst = std::max(worst, d + 1);
            }
            nd = complete ? worst : DTW_UNKNOWN;
        }
        if (nd != DTW_UNKNOWN) nd = std::min(nd, DTW_UNKNOWN - 1);
        if (nd != cls.dist[idx]) { cls.dist[idx] = uint8_t(nd); ++changes; }
    }
    return changes;
}

void solve_dist(Class& cls, int threads) {
    cls.dist.assign(cls.size, DTW_UNKNOWN);
    int passes = 0;
    while (true) {
        std::atomic<uint64_t> changes{0};
        std::vector<std::thread> pool;
        const uint64_t chunk = (cls.size + threads - 1) / threads;
        for (int t = 0; t < threads; ++t) {
            const uint64_t lo = t * chunk, hi = std::min(cls.size, lo + chunk);
            if (lo >= hi) break;
            pool.emplace_back([&, lo, hi] { changes += dist_pass(cls, lo, hi); });
        }
        for (auto& t : pool) t.join();
        ++passes;
        if (!changes || passes > 600) break;
    }
    uint64_t unknown = 0, maxd = 0;
    Position p;
    for (uint64_t i = 0; i < cls.size; ++i) {
        if (cls.data[i] == 0 || !cls.decode(i, p)) continue;
        if (cls.dist[i] == DTW_UNKNOWN) ++unknown; else maxd = std::max<uint64_t>(maxd, cls.dist[i]);
    }
    std::cerr << "  distancia " << cls.wm << cls.wk << cls.bm << cls.bk << ": " << passes << " passes, maior "
              << maxd << " plies, indefinidas " << unknown << std::endl;
}

bool save_dist(const Class& cls, const std::string& dir) {
    std::ofstream f(dist_file_name(dir, cls.wm, cls.wk, cls.bm, cls.bk), std::ios::binary);
    const uint32_t hdr[6] = {0x44425453u /* STBD */, uint32_t(cls.wm), uint32_t(cls.wk), uint32_t(cls.bm),
                             uint32_t(cls.bk), uint32_t(cls.size)};
    f.write(reinterpret_cast<const char*>(hdr), sizeof hdr);
    f.write(reinterpret_cast<const char*>(cls.dist.data()), std::streamsize(cls.size));
    return bool(f);
}

bool load_dist(Class& cls, const std::string& dir) {
    std::ifstream f(dist_file_name(dir, cls.wm, cls.wk, cls.bm, cls.bk), std::ios::binary);
    uint32_t hdr[6];
    if (!f.read(reinterpret_cast<char*>(hdr), sizeof hdr) || hdr[0] != 0x44425453u || hdr[5] != cls.size) return false;
    cls.dist.resize(cls.size);
    if (!f.read(reinterpret_cast<char*>(cls.dist.data()), std::streamsize(cls.size))) { cls.dist.clear(); return false; }
    return true;
}

// Um passo da iteracao de valor sobre [lo, hi). Retorna o numero de mudancas.
uint64_t pass(Class& cls, uint64_t lo, uint64_t hi) {
    uint64_t changes = 0;
    Position p;
    MoveList list;
    for (uint64_t idx = lo; idx < hi; ++idx) {
        const int8_t old = cls.data[idx];
        if (old == TB_INF || old == -TB_INF) continue;
        if (!cls.decode(idx, p)) continue;
        const int T = p.max_drawing_moves();
        const int cap = T >= 1000 ? BIG : T - 1;
        if (cap != BIG && std::abs(old) == cap + 1) continue;  // ja no maximo
        p.generate(list);
        int8_t code;
        if (!list.size) {
            code = cap == BIG ? -TB_INF : int8_t(-(cap + 1));
        } else {
            int win = -1, loss = BIG;
            Position probe = p;
            probe.draw_clock = 1;  // detecta se o lance reinicia a contagem
            for (const Move& m : list) {
                const Position c = probe.after(m);
                const bool reset = c.draw_clock == 0;
                const int8_t cc = child_code(c);
                if (cc < 0) win = std::max(win, reset ? BIG : slack_of(cc) - 1);
                loss = std::min(loss, cc > 0 ? (reset ? BIG : slack_of(cc) - 1) : -1);
            }
            if (win >= 0) code = cap == BIG ? TB_INF : int8_t(std::min(win, cap) + 1);
            else if (loss >= 0) code = cap == BIG ? -TB_INF : int8_t(-(std::min(loss, cap) + 1));
            else code = 0;
        }
        if (code != old) { cls.data[idx] = code; ++changes; }
    }
    return changes;
}

void solve(Class& cls, int threads) {
    cls.data.assign(cls.size, 0);
    int passes = 0;
    while (true) {
        std::atomic<uint64_t> changes{0};
        std::vector<std::thread> pool;
        const uint64_t chunk = (cls.size + threads - 1) / threads;
        for (int t = 0; t < threads; ++t) {
            const uint64_t lo = t * chunk, hi = std::min(cls.size, lo + chunk);
            if (lo >= hi) break;
            pool.emplace_back([&, lo, hi] { changes += pass(cls, lo, hi); });
        }
        for (auto& t : pool) t.join();
        ++passes;
        if (!changes) break;
    }
    cls.ready = true;
    uint64_t w = 0, l = 0, d = 0;
    Position p;
    for (uint64_t i = 0; i < cls.size; ++i) {
        if (!cls.decode(i, p)) continue;
        cls.data[i] > 0 ? ++w : cls.data[i] < 0 ? ++l : ++d;
    }
    std::cerr << "  classe " << cls.wm << cls.wk << cls.bm << cls.bk << ": " << cls.size << " indices, "
              << passes << " passes, vitorias " << w << ", derrotas " << l << ", empates " << d << std::endl;
}

bool save(const Class& cls, const std::string& dir) {
    std::ofstream f(file_name(dir, cls.wm, cls.wk, cls.bm, cls.bk), std::ios::binary);
    const uint32_t hdr[6] = {0x33425453u /* STB3 */, uint32_t(cls.wm), uint32_t(cls.wk), uint32_t(cls.bm),
                             uint32_t(cls.bk), uint32_t(cls.size)};
    f.write(reinterpret_cast<const char*>(hdr), sizeof hdr);
    f.write(reinterpret_cast<const char*>(cls.data.data()), std::streamsize(cls.size));
    return bool(f);
}

bool load_class(Class& cls, const std::string& dir) {
    std::ifstream f(file_name(dir, cls.wm, cls.wk, cls.bm, cls.bk), std::ios::binary);
    uint32_t hdr[6];
    if (!f.read(reinterpret_cast<char*>(hdr), sizeof hdr) || hdr[0] != 0x33425453u || hdr[5] != cls.size) return false;
    cls.data.resize(cls.size);
    if (!f.read(reinterpret_cast<char*>(cls.data.data()), std::streamsize(cls.size))) { cls.data.clear(); return false; }
    cls.ready = true;
    return true;
}

// Classes em ordem de geracao: menos pecas primeiro; dentro do mesmo total,
// menos pedras primeiro (a coroacao leva a classes com menos pedras).
std::vector<Class*> all_classes(int maxPieces) {
    if (!BINOM[1][0]) init_binom();
    std::vector<Class*> out;
    for (int total = 2; total <= maxPieces; ++total)
        for (int men = 0; men <= total; ++men)
            for (int wm = 0; wm <= men; ++wm)
                for (int wk = 0; wk <= total - men; ++wk) {
                    const int bm = men - wm, bk = total - men - wk;
                    if (wm + wk == 0 || bm + bk == 0) continue;
                    if (!CLASSES[wm][wk][bm][bk]) {
                        storage.push_back(std::make_unique<Class>());
                        storage.back()->setup(wm, wk, bm, bk);
                        CLASSES[wm][wk][bm][bk] = storage.back().get();
                    }
                    out.push_back(CLASSES[wm][wk][bm][bk]);
                }
    return out;
}

}  // namespace

bool generate(const std::string& dir, int maxPieces, int threads) {
    maxPieces = std::clamp(maxPieces, 2, MAX_PIECES);
    const auto start = std::chrono::steady_clock::now();
    for (Class* c : all_classes(maxPieces)) {
        if (!load_class(*c, dir)) {  // retomavel
            solve(*c, threads);
            if (!save(*c, dir)) { std::cerr << "falha ao gravar classe" << std::endl; return false; }
        }
        // Distancia: usa as classes filhas, geradas antes nesta ordem.
        if (!load_dist(*c, dir)) {
            solve_dist(*c, threads);
            if (!save_dist(*c, dir)) { std::cerr << "falha ao gravar distancia" << std::endl; return false; }
        }
    }
    g_loaded = maxPieces;
    std::cerr << "tablebase pronta em "
              << std::chrono::duration_cast<std::chrono::seconds>(std::chrono::steady_clock::now() - start).count()
              << " s" << std::endl;
    return true;
}

bool load(const std::string& dir, int maxPieces) {
    maxPieces = std::clamp(maxPieces, 2, MAX_PIECES);
    int ok = 1;
    for (int total = 2; total <= maxPieces; ++total) {
        bool all = true;
        for (Class* c : all_classes(total))
            if (c->wm + c->wk + c->bm + c->bk == total && !c->ready) {
                if (!load_class(*c, dir)) all = false;
                else load_dist(*c, dir);  // opcional: sem ela, a busca usa so a folga
            }
        if (!all) break;
        ok = total;
    }
    g_loaded = ok >= 2 ? ok : 0;
    return g_loaded > 0;
}

int pieces_loaded() { return g_loaded; }

Probe probe(const Position& pos) {
    Probe r;
    if (!g_loaded || pos.count() > g_loaded) return r;
    if (pos.king_moves[WHITE] || pos.king_moves[BLACK]) return r;  // regra 7.2.7 em curso
    if (!pos.by_color(WHITE) || !pos.by_color(BLACK)) return r;
    Class* c = class_of(pos);
    if (!c || !c->ready) return r;
    const int8_t code = c->data[c->index(pos)];
    const int s = slack_of(code);
    if (code > 0 && pos.draw_clock <= s) { r.result = Result::WIN; r.margin = s == BIG ? 200 : s - pos.draw_clock; }
    else if (code < 0 && pos.draw_clock <= s) { r.result = Result::LOSS; r.margin = s == BIG ? 200 : s - pos.draw_clock; }
    else r.result = Result::DRAW;
    if (r.result != Result::DRAW && !c->dist.empty()) {
        const uint8_t d = c->dist[c->index(pos)];
        if (d != DTW_UNKNOWN) r.dtw = d;
    }
    return r;
}

}  // namespace Soberana::Tablebase
