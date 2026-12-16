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
#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#elif defined(__unix__) && !defined(__EMSCRIPTEN__)
#include <sys/mman.h>
#include <fcntl.h>
#include <unistd.h>
#endif
#include <filesystem>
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

// STB3 de seis peças é somente leitura na busca. A projeção do arquivo
// permite ao sistema carregar e descartar páginas sob demanda.
struct Mapping {
    const uint8_t* view = nullptr;
    size_t size = 0;
    ~Mapping() { clear(); }
    void clear() {
#ifdef _WIN32
        if (view) UnmapViewOfFile(view);
#elif defined(__unix__) && !defined(__EMSCRIPTEN__)
        if (view) munmap(const_cast<uint8_t*>(view), size);
#endif
        view = nullptr;
    }
    bool open(const std::string& path, size_t length) {
        size = length;
#ifdef _WIN32
        HANDLE f = CreateFileW(std::filesystem::u8path(path).c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr,
                               OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
        if (f == INVALID_HANDLE_VALUE) return false;
        HANDLE section = CreateFileMappingW(f,nullptr,PAGE_READONLY,0,0,nullptr);
        CloseHandle(f);
        if (!section) return false;
        view = static_cast<const uint8_t*>(MapViewOfFile(section,FILE_MAP_READ,0,0,0));
        CloseHandle(section);
        return view != nullptr;
#elif defined(__unix__) && !defined(__EMSCRIPTEN__)
        int fd = ::open(path.c_str(), O_RDONLY);
        if (fd < 0) return false;
        auto p = mmap(nullptr,size,PROT_READ,MAP_PRIVATE,fd,0);
        close(fd);
        if (p == MAP_FAILED) return false;
        view = static_cast<const uint8_t*>(p);
        return true;
#else
        (void)path;
        return false;
#endif
    }
};

Bitboard reverse32(Bitboard b) {
    b = ((b >> 1) & 0x55555555u) | ((b & 0x55555555u) << 1);
    b = ((b >> 2) & 0x33333333u) | ((b & 0x33333333u) << 2);
    b = ((b >> 4) & 0x0f0f0f0fu) | ((b & 0x0f0f0f0fu) << 4);
    return (b >> 24) | ((b >> 8) & 0xff00u) | ((b & 0xff00u) << 8) | (b << 24);
}

bool legacy = false;
struct Class {
    int wm = 0, wk = 0, bm = 0, bk = 0;
    uint64_t cWM = 1, cBM = 1, cWK = 1, cBK = 1, size = 0;
    std::vector<int8_t> data;
    std::vector<uint8_t> dist;  // distancia ate o fim (plies); DTW_UNKNOWN se indefinida
    bool ready = false;
    Mapping wdl, dtw;
    uint64_t layer = 0; // distância entre índices com contadores de diagonal distintos
    int lone = -1;
    uint64_t offset(const Position& p) const {
        return layer ? std::min<int>(p.king_moves[lone],10)*layer : 0;
    }
    Class* mirror = nullptr;
    bool six() const { return wm+wk+bm+bk==6; }
    bool large() const { return !legacy && wm+wk+bm+bk >= 5; }
    bool reflected() const { return six() && 10*wm+wk > 10*bm+bk; }
    int8_t code(uint64_t i) const {
        return wdl.view ? int8_t(wdl.view[24+i]) : data[i];
    }
    uint8_t distance(uint64_t i) const {
        return dtw.view ? dtw.view[24+i] : dist.empty() ? DTW_UNKNOWN : dist[i];
    }
    uint64_t reflected_index(const Position& p) const {
        Position q;
        q.side = ~p.side;
        for (Color c : {WHITE,BLACK})
            for (int t=0; t<2; ++t) q.pieces[c][t] = reverse32(p.pieces[~c][t]);
        return index(q);
    }

    void setup(int a, int b, int c, int d) {
        wm = a; wk = b; bm = c; bk = d;
        const int nm = wm + bm;
        cWM = BINOM[28][wm];
        cBM = BINOM[28][bm];
        cWK = BINOM[32 - nm][wk];
        cBK = BINOM[32 - nm - wk][bk];
        size = 2 * cWM * cBM * cWK * cBK;
        if (!legacy && wm+wk+bm+bk == 4 && wk && bk && (wm+wk == 1 || bm+bk == 1)) {
            lone = wm+wk == 1 ? WHITE : BLACK;
            layer = size;
            size *= 11;
        }
    }

    uint64_t index(const Position& p) const {
        const Bitboard men = p.pieces[WHITE][MAN] | p.pieces[BLACK][MAN];
        const Bitboard free = ~men;
        const uint64_t wmR = rank(p.pieces[WHITE][MAN], WM_UNIVERSE);
        const uint64_t bmR = rank(p.pieces[BLACK][MAN], BM_UNIVERSE);
        const uint64_t wkR = rank(p.pieces[WHITE][KING], free);
        const uint64_t bkR = rank(p.pieces[BLACK][KING], free & ~p.pieces[WHITE][KING]);
        return offset(p) + (((uint64_t(p.side) * cWM + wmR) * cBM + bmR) * cWK + wkR) * cBK + bkR;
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

std::string file_name(const std::string& dir, int wm, int wk, int bm, int bk) {
    char buf[64];
    std::snprintf(buf, sizeof buf, legacy ? "/stb3_%d%d%d%d.bin" : "/stb4_%d%d%d%d.bin", wm, wk, bm, bk);
    return dir + buf;
}

std::string dist_file_name(const std::string& dir, int wm, int wk, int bm, int bk) {
    char buf[64];
    std::snprintf(buf, sizeof buf, legacy ? "/stb3d_%d%d%d%d.bin" : "/stb4d_%d%d%d%d.bin", wm, wk, bm, bk);
    return dir + buf;
}

#include "tb_blocks.h"

bool save_dist(const Class& cls, const std::string& dir) {
    std::ofstream f(std::filesystem::u8path(dist_file_name(dir, cls.wm, cls.wk, cls.bm, cls.bk)), std::ios::binary);
    const uint32_t hdr[6] = {0x64425453u /* STBd */, uint32_t(cls.wm), uint32_t(cls.wk), uint32_t(cls.bm),
                             uint32_t(cls.bk), uint32_t(cls.size)};
    f.write(reinterpret_cast<const char*>(hdr), sizeof hdr);
    f.write(reinterpret_cast<const char*>(cls.dist.data()), std::streamsize(cls.size));
    f.close();
    return bool(f);
}

bool save(const Class& cls, const std::string& dir) {
    std::ofstream f(std::filesystem::u8path(file_name(dir, cls.wm, cls.wk, cls.bm, cls.bk)), std::ios::binary);
    const uint32_t hdr[6] = {0x34425453u /* STB4 */, uint32_t(cls.wm), uint32_t(cls.wk), uint32_t(cls.bm),
                             uint32_t(cls.bk), uint32_t(cls.size)};
    f.write(reinterpret_cast<const char*>(hdr), sizeof hdr);
    f.write(reinterpret_cast<const char*>(cls.data.data()), std::streamsize(cls.size));
    f.close();
    return bool(f);
}

bool read_table(Class& cls, const std::string& dir, bool distance) {
    const auto path = distance ? dist_file_name(dir,cls.wm,cls.wk,cls.bm,cls.bk)
                               : file_name(dir,cls.wm,cls.wk,cls.bm,cls.bk);
    std::ifstream f(std::filesystem::u8path(path), std::ios::binary | std::ios::ate);
    uint32_t hdr[6];
    if (!f || f.tellg() != std::streamoff(cls.size + sizeof hdr)) return false;
    f.seekg(0);
    if (!f.read(reinterpret_cast<char*>(hdr), sizeof hdr)
        || hdr[0] != (legacy ? (distance ? 0x44425453u : 0x33425453u) : (distance ? 0x64425453u : 0x34425453u))
        || hdr[1] != unsigned(cls.wm) || hdr[2] != unsigned(cls.wk)
        || hdr[3] != unsigned(cls.bm) || hdr[4] != unsigned(cls.bk) || hdr[5] != cls.size) return false;
#if defined(_WIN32) || (defined(__unix__) && !defined(__EMSCRIPTEN__))
    if (cls.large()) return (distance ? cls.dtw : cls.wdl).open(path,cls.size+sizeof hdr);
#endif
    if (distance) {
        cls.dist.resize(cls.size);
        if (f.read(reinterpret_cast<char*>(cls.dist.data()), std::streamsize(cls.size))) return true;
        cls.dist.clear();
    } else {
        cls.data.resize(cls.size);
        if (f.read(reinterpret_cast<char*>(cls.data.data()), std::streamsize(cls.size))) return true;
        cls.data.clear();
    }
    return false;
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

void reset(bool oldFormat) {
    legacy = oldFormat;
    g_loaded = 0;
    storage.clear();
    for (auto& a : CLASSES) for (auto& b : a) for (auto& d : b) for (auto& x : d) x = nullptr;
}

}  // namespace

bool generate(const std::string& dir, int maxPieces, int threads) {
    maxPieces = std::clamp(maxPieces, 2, MAX_PIECES);
    const auto start = std::chrono::steady_clock::now();
    reset(false);
    threads = std::clamp(threads,1,8);
    std::error_code error;
    std::filesystem::create_directories(std::filesystem::u8path(dir),error);
    if (error) { std::cerr << error.message() << std::endl; return false; }
    for (Class* c : all_classes(maxPieces)) {
        if (c->reflected()) {
            c->mirror = CLASSES[c->bm][c->bk][c->wm][c->wk];
            continue;
        }
        if (read_table(*c,dir,false) && read_table(*c,dir,true)) {
            c->ready = true;
            continue;
        }
        c->wdl.clear(); c->dtw.clear();
        std::cerr << "classe " << c->wm << c->wk << c->bm << c->bk << " (" << c->size << ") "
                  << std::chrono::duration_cast<std::chrono::seconds>(std::chrono::steady_clock::now()-start).count() << " s" << std::endl;
        if (!solve_blocks(*c,threads) || !save(*c,dir) || !save_dist(*c,dir)) return false;
#if defined(_WIN32) || (defined(__unix__) && !defined(__EMSCRIPTEN__))
        if (c->large()) {
            std::vector<int8_t>().swap(c->data);
            std::vector<uint8_t>().swap(c->dist);
            if (!read_table(*c,dir,false) || !read_table(*c,dir,true)) return false;
        }
#endif
    }
    g_loaded = maxPieces;
    std::cerr << "tablebase pronta em "
              << std::chrono::duration_cast<std::chrono::seconds>(std::chrono::steady_clock::now() - start).count()
              << " s" << std::endl;
    return true;
}

bool load(const std::string& dir, int maxPieces) {
    std::error_code ec;
    const auto root = std::filesystem::u8path(dir);
    reset(!std::filesystem::exists(root / "stb4_0101.bin",ec)
        && std::filesystem::exists(root / "stb3_0101.bin",ec));
    maxPieces = std::min(maxPieces, legacy ? 5 : MAX_PIECES);
    if (dir.empty() || maxPieces < 2) return false;
    int ok = 1;
    for (int total = 2; total <= maxPieces; ++total) {
        bool all = true;
        for (Class* c : all_classes(total))
            if (c->wm + c->wk + c->bm + c->bk == total && !c->ready) {
                if (c->reflected()) {
                    c->mirror = CLASSES[c->bm][c->bk][c->wm][c->wk];
                    continue;
                }
                if (!(c->ready = read_table(*c,dir,false))) all = false;
                else if (!read_table(*c,dir,true) && !legacy) all = false;
            }
        if (!all) {
            // Não reter páginas de um nível incompleto.
            for (auto& c : storage) if (c->wm+c->wk+c->bm+c->bk == total) {
                c->wdl.clear(); c->dtw.clear();
                std::vector<int8_t>().swap(c->data);
                std::vector<uint8_t>().swap(c->dist);
                c->ready = false;
            }
            break;
        }
        ok = total;
    }
    g_loaded = ok >= 2 ? ok : 0;
    return g_loaded > 0;
}

int format() { return legacy ? 3 : 4; }
int pieces_loaded() { return g_loaded; }

Probe probe(const Position& pos, bool withDistance) {
    Probe r;
    if (!g_loaded || pos.count() > g_loaded) return r;

    if (!pos.by_color(WHITE) || !pos.by_color(BLACK) || !pos.is_valid() || pos.draw_clock < 0) return r;
    Class* c = class_of(pos);
    if (!c) return r;
    if (pos.king_moves[WHITE] || pos.king_moves[BLACK]) {
        if (!c->layer || pos.king_moves[1-c->lone] ||
            (pos.occupied() & Geometry::LONG_DIAGONAL) != pos.pieces[c->lone][KING]) return r;
    }
    const bool flip = c->mirror != nullptr;
    if (flip) c = c->mirror;
    if (!c->ready) return r;
    const auto index = flip ? c->reflected_index(pos) : c->index(pos);
    const int8_t code = c->code(index);
    if (std::abs(int(code)) > 120 && std::abs(int(code)) != TB_INF) return r;
    const int s = slack_of(code);
    if (code > 0 && pos.draw_clock <= s) { r.result = Result::WIN; r.margin = s == BIG ? 200 : s - pos.draw_clock; }
    else if (code < 0 && pos.draw_clock <= s) { r.result = Result::LOSS; r.margin = s == BIG ? 200 : s - pos.draw_clock; }
    else r.result = Result::DRAW;
    if (withDistance && r.result != Result::DRAW) {
        const uint8_t d = c->distance(index);
        if (d != DTW_UNKNOWN) r.dtw = d;
        else if (!legacy) return Probe{};
    }
    return r;
}

}  // namespace Soberana::Tablebase
