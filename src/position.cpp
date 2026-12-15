#include "position.h"
#include <algorithm>
#include <cctype>

namespace Soberana {

// ---------------------------------------------------------------------------
// Geometria e Zobrist
// ---------------------------------------------------------------------------
namespace Geometry {
int STEP[SQUARE_NB][DIR_NB];
Bitboard RAY[SQUARE_NB][DIR_NB];
Bitboard LONG_DIAGONAL = 0;

void init() {
    const int dr[DIR_NB] = {-1, -1, 1, 1}, dc[DIR_NB] = {-1, 1, -1, 1};
    LONG_DIAGONAL = 0;
    for (int s = 0; s < SQUARE_NB; ++s) {
        if (row_of(s) + col_of(s) == 7) LONG_DIAGONAL |= bit(s);
        for (int d = 0; d < DIR_NB; ++d) {
            STEP[s][d] = make_square(row_of(s) + dr[d], col_of(s) + dc[d]);
            RAY[s][d] = 0;
            for (int r = row_of(s) + dr[d], c = col_of(s) + dc[d]; make_square(r, c) >= 0; r += dr[d], c += dc[d])
                RAY[s][d] |= bit(make_square(r, c));
        }
    }
}
}  // namespace Geometry

namespace Zobrist {
Key PIECE[COLOR_NB][PIECE_TYPE_NB][SQUARE_NB];
Key SIDE;
Key DRAW_CLOCK[256];
Key KING_MOVES[COLOR_NB][64];
Key HALFMOVES[64];
}

namespace {
uint64_t splitmix(uint64_t& state) {
    uint64_t z = (state += 0x9e3779b97f4a7c15ULL);
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}
}

void Position::init() {
    Geometry::init();
    uint64_t seed = 0x536f626572616e61ULL;  // "Soberana"
    for (auto& c : Zobrist::PIECE) for (auto& t : c) for (auto& k : t) k = splitmix(seed);
    Zobrist::SIDE = splitmix(seed);
    for (auto& k : Zobrist::DRAW_CLOCK) k = splitmix(seed);
    for (auto& c : Zobrist::KING_MOVES) for (auto& k : c) k = splitmix(seed);
    for (auto& k : Zobrist::HALFMOVES) k = splitmix(seed);
}

void Position::compute_key() {
    key = 0;
    for (int c = 0; c < COLOR_NB; ++c)
        for (int t = 0; t < PIECE_TYPE_NB; ++t)
            for (Bitboard b = pieces[c][t]; b;) key ^= Zobrist::PIECE[c][t][pop_lsb(b)];
    if (side == BLACK) key ^= Zobrist::SIDE;
}

Key Position::tt_key() const {
    Key k = key;
    if (pieces[WHITE][KING] && pieces[BLACK][KING])
        k ^= Zobrist::DRAW_CLOCK[std::min<int>(draw_clock, 255)]
           ^ Zobrist::KING_MOVES[WHITE][std::min<int>(king_moves[WHITE], 63)]
           ^ Zobrist::KING_MOVES[BLACK][std::min<int>(king_moves[BLACK], 63)];
    if (!men()) k ^= Zobrist::HALFMOVES[std::min<int>(halfmoves, 40)];
    return k;
}

bool Position::is_valid() const {
    Bitboard seen = 0;
    for (auto& c : pieces) for (Bitboard b : c) { if (seen & b) return false; seen |= b; }
    return !(pieces[WHITE][MAN] & ROW_0) && !(pieces[BLACK][MAN] & ROW_7);
}

// ---------------------------------------------------------------------------
// Geracao de lances
// ---------------------------------------------------------------------------
namespace {

using namespace Geometry;

// Pedras de `men` que tem captura imediata, calculado para todas de uma vez.
inline Bitboard man_capture_sources(Bitboard men, Bitboard enemy, Bitboard empty) {
    return (men & shift_down_right(enemy & shift_down_right(empty)))
         | (men & shift_down_left(enemy & shift_down_left(empty)))
         | (men & shift_up_right(enemy & shift_up_right(empty)))
         | (men & shift_up_left(enemy & shift_up_left(empty)));
}

inline bool king_can_capture(int s, Bitboard enemy, Bitboard occ) {
    for (int d = 0; d < DIR_NB; ++d) {
        Bitboard hits = RAY[s][d] & occ;
        if (!hits) continue;
        int v = nearest(hits, Direction(d));
        if (!(enemy & bit(v))) continue;
        int land = STEP[v][d];
        if (land >= 0 && !(occ & bit(land))) return true;
    }
    return false;
}

// Busca em profundidade das sequencias de captura. Pecas capturadas
// permanecem no tabuleiro ate o fim do lance (bloqueiam e nao podem ser
// saltadas de novo); a casa de origem fica livre. Pedra que passa pela
// linha de coroacao no meio da captura continua pedra.
struct CaptureGen {
    MoveList& list;
    Bitboard enemy, occ;
    int origin;
    int best;

    void add(int to, Bitboard captured) {
        int n = popcount(captured);
        if (n < best) return;
        if (n > best) { best = n; list.size = 0; }
        Move m = Move::make(origin, to, captured);
        for (int i = 0; i < list.size; ++i)
            if (list.moves[i] == m) return;  // caminhos distintos, mesmo resultado
        list.moves[list.size++] = m;
    }

    void man(int s, Bitboard captured) {
        bool further = false;
        for (int d = 0; d < DIR_NB; ++d) {
            int v = STEP[s][d];
            if (v < 0) continue;
            Bitboard vb = bit(v);
            if (!(enemy & vb) || (captured & vb)) continue;
            int land = STEP[v][d];
            if (land < 0 || (occ & bit(land))) continue;
            further = true;
            man(land, captured | vb);
        }
        if (!further && captured) add(s, captured);
    }

    void king(int s, Bitboard captured) {
        bool further = false;
        for (int d = 0; d < DIR_NB; ++d) {
            Bitboard hits = RAY[s][d] & occ;
            if (!hits) continue;
            int v = nearest(hits, Direction(d));
            Bitboard vb = bit(v);
            if (!(enemy & vb) || (captured & vb)) continue;
            Bitboard beyond = RAY[v][d];
            Bitboard blockers = beyond & occ;
            Bitboard land = beyond;
            if (blockers) {
                int b = nearest(blockers, Direction(d));
                land &= ~(RAY[b][d] | bit(b));
            }
            while (land) {
                further = true;
                king(pop_lsb(land), captured | vb);
            }
        }
        if (!further && captured) add(s, captured);
    }
};

}  // namespace

bool Position::has_capture() const {
    const Bitboard occ = occupied(), enemy = by_color(~side);
    if (man_capture_sources(pieces[side][MAN], enemy, ~occ)) return true;
    for (Bitboard k = pieces[side][KING]; k;)
        if (king_can_capture(pop_lsb(k), enemy, occ)) return true;
    return false;
}

bool Position::opponent_can_capture() const {
    const Bitboard occ = occupied(), enemy = by_color(side);
    if (man_capture_sources(pieces[~side][MAN], enemy, ~occ)) return true;
    for (Bitboard k = pieces[~side][KING]; k;)
        if (king_can_capture(pop_lsb(k), enemy, occ)) return true;
    return false;
}

bool Position::has_any_move() const {
    const Bitboard empty = ~occupied();
    const Bitboard m = pieces[side][MAN], k = pieces[side][KING];
    if (side == WHITE) { if ((shift_up_left(m) | shift_up_right(m)) & empty) return true; }
    else if ((shift_down_left(m) | shift_down_right(m)) & empty) return true;
    if ((shift_up_left(k) | shift_up_right(k) | shift_down_left(k) | shift_down_right(k)) & empty) return true;
    return has_capture();
}

void Position::generate(MoveList& list) const {
    list.size = 0;
    const Bitboard occ = occupied(), empty = ~occ, enemy = by_color(~side);
    const Bitboard men_bb = pieces[side][MAN], kings_bb = pieces[side][KING];

    Bitboard capturing_men = man_capture_sources(men_bb, enemy, empty);
    Bitboard capturing_kings = 0;
    for (Bitboard k = kings_bb; k;) {
        int s = pop_lsb(k);
        if (king_can_capture(s, enemy, occ)) capturing_kings |= bit(s);
    }

    if (capturing_men | capturing_kings) {
        CaptureGen gen{list, enemy, occ, 0, 1};
        while (capturing_men) {
            int s = pop_lsb(capturing_men);
            gen.origin = s; gen.occ = occ & ~bit(s);
            gen.man(s, 0);
        }
        while (capturing_kings) {
            int s = pop_lsb(capturing_kings);
            gen.origin = s; gen.occ = occ & ~bit(s);
            gen.king(s, 0);
        }
        return;
    }

    auto add_targets = [&](Bitboard targets, Direction back) {
        while (targets) {
            int to = pop_lsb(targets);
            list.moves[list.size++] = Move::make(Geometry::STEP[to][back], to, 0);
        }
    };
    if (side == WHITE) {
        add_targets(shift_up_left(men_bb) & empty, DOWN_RIGHT);
        add_targets(shift_up_right(men_bb) & empty, DOWN_LEFT);
    } else {
        add_targets(shift_down_left(men_bb) & empty, UP_RIGHT);
        add_targets(shift_down_right(men_bb) & empty, UP_LEFT);
    }
    for (Bitboard k = kings_bb; k;) {
        int s = pop_lsb(k);
        for (int d = 0; d < DIR_NB; ++d) {
            Bitboard ray = Geometry::RAY[s][d];
            Bitboard hits = ray & occ;
            if (hits) {
                int b = Geometry::nearest(hits, Direction(d));
                ray &= ~(Geometry::RAY[b][d] | bit(b));
            }
            while (ray) list.moves[list.size++] = Move::make(s, pop_lsb(ray), 0);
        }
    }
}

// ---------------------------------------------------------------------------
// Regras de empate oficiais (FMJD 64 / Lidraughts Brazilian -> Russian).
// Porta fiel da engine anterior (engine_dev/position.cpp).
// ---------------------------------------------------------------------------
namespace {

struct DrawInfo {
    bool valid = false;
    int threshold = 0;
    bool reset_on_non_king = false;
    bool allow_promotion = false;
    bool first_promotion = false;
};

inline bool lone_king_on_long_diagonal(const Position& p, int color) {
    Bitboard k = p.pieces[color][KING];
    return k && (Geometry::LONG_DIAGONAL & bit(lsb(k)));
}

inline int pieces_on_long_diagonal(const Position& p) { return popcount(p.occupied() & Geometry::LONG_DIAGONAL); }

inline DrawInfo drawing_moves(const Position& p, bool is_promotion, int mover_color) {
    const int wp = popcount(p.by_color(WHITE)), wk = popcount(p.pieces[WHITE][KING]);
    const int bp = popcount(p.by_color(BLACK)), bk = popcount(p.pieces[BLACK][KING]);
    DrawInfo d;
    d.first_promotion = is_promotion && (mover_color == WHITE ? wk == 1 : bk == 1);

    auto single_king = [&](int strong_pieces, int strong_kings, int weak_color) {
        DrawInfo s;
        s.first_promotion = d.first_promotion;
        if (strong_pieces <= 2 && strong_kings >= 1) {
            s.valid = true; s.threshold = 10; s.allow_promotion = true; return s;
        }
        if (strong_pieces == 3 && strong_kings >= 1
            && lone_king_on_long_diagonal(p, weak_color) && pieces_on_long_diagonal(p) == 1) {
            s.valid = true; s.allow_promotion = true;
            s.threshold = p.king_moves[weak_color] >= 10 ? 10 : 30; return s;
        }
        if (strong_pieces >= 3 && strong_kings == strong_pieces) {
            s.valid = true; s.threshold = 30; return s;
        }
        return s;
    };

    DrawInfo single;
    if (wk == 1 && wp == 1 && bk >= 1) single = single_king(bp, bk, WHITE);
    else if (bk == 1 && bp == 1 && wk >= 1) single = single_king(wp, wk, BLACK);
    if (single.valid) return single;

    if (wk >= 1 && bk >= 1) {
        d.valid = true;
        int total = wp + bp;
        if (total == 6 || total == 7) d.threshold = 120;
        else if (total == 4 || total == 5) d.threshold = 60;
        else { d.threshold = 30; d.reset_on_non_king = true; }
    }
    return d;
}

inline void advance_draw_clock(Position& child, int mover_color, bool is_capture,
                               bool was_king, bool is_promotion, int captured_count) {
    if (!child.kings()) {  // nenhuma regra sem damas (caso mais comum)
        child.king_moves[WHITE] = child.king_moves[BLACK] = 0;
        child.draw_clock = 0;
        return;
    }
    const int wp = popcount(child.by_color(WHITE)), wk = popcount(child.pieces[WHITE][KING]);
    const int bp = popcount(child.by_color(BLACK)), bk = popcount(child.pieces[BLACK][KING]);
    for (int color = 0; color < 2; ++color) {
        int weak_pieces = color == WHITE ? wp : bp;
        int weak_kings = color == WHITE ? wk : bk;
        int strong_pieces = color == WHITE ? bp : wp;
        int strong_kings = color == WHITE ? bk : wk;
        bool config = weak_pieces == 1 && weak_kings == 1 && strong_pieces == 3 && strong_kings >= 1
                      && lone_king_on_long_diagonal(child, color) && pieces_on_long_diagonal(child) == 1;
        child.king_moves[color] = config ? uint8_t(std::min(child.king_moves[color] + 1, 255)) : 0;
    }
    if (!wk && !bk) { child.draw_clock = 0; return; }  // nenhuma regra sem damas
    DrawInfo d = drawing_moves(child, is_promotion, mover_color);
    if (!d.valid) { child.draw_clock = 0; return; }
    bool reset = false;
    if (d.threshold == 30 && (is_capture || ((!d.allow_promotion) && is_promotion)
                              || (d.reset_on_non_king && !was_king))) reset = true;
    else if (d.first_promotion || (d.threshold >= 60 && (is_capture || is_promotion))) reset = true;
    else if (d.threshold == 10 && is_capture) {
        int total_after = wp + bp;
        if (total_after <= 3 && total_after + captured_count > 3) reset = true;
    }
    child.draw_clock = reset ? 0 : int16_t(child.draw_clock + 1);
}

}  // namespace

int Position::max_drawing_moves() const {
    if (!pieces[WHITE][KING] || !pieces[BLACK][KING]) return 1000000;
    DrawInfo d = drawing_moves(*this, false, side);
    return d.valid ? d.threshold : 1000000;
}

// ---------------------------------------------------------------------------
// Fazer lance
// ---------------------------------------------------------------------------
Position Position::after(const Move& m) const {
    Position c = *this;
    const Color us = side, them = ~side;
    const Bitboard from_bb = bit(m.from), to_bb = bit(m.to);
    const bool was_king = (pieces[us][KING] & from_bb) != 0;
    const PieceType pt = was_king ? KING : MAN;
    const bool promotion = !was_king && (to_bb & promotion_rank(us));
    const PieceType npt = promotion ? KING : pt;

    c.pieces[us][pt] &= ~from_bb;
    c.key ^= Zobrist::PIECE[us][pt][m.from];
    c.pieces[us][npt] |= to_bb;
    c.key ^= Zobrist::PIECE[us][npt][m.to];

    for (Bitboard cap = m.captured; cap;) {
        int s = pop_lsb(cap);
        PieceType t = (pieces[them][KING] & bit(s)) ? KING : MAN;
        c.pieces[them][t] &= ~bit(s);
        c.key ^= Zobrist::PIECE[them][t][s];
    }
    c.side = them;
    c.key ^= Zobrist::SIDE;

    advance_draw_clock(c, us, m.captured != 0, was_king, promotion, popcount(m.captured));
    c.halfmoves = (m.captured || c.men()) ? 0 : int16_t(std::min(halfmoves + 1, 1000));
    c.reversible = (was_king && !m.captured) ? int16_t(reversible + 1) : 0;
    return c;
}

// ---------------------------------------------------------------------------
// Caminho de um lance e notacao
// ---------------------------------------------------------------------------
namespace {
struct PathFinder {
    const Move& target;
    Bitboard enemy, occ;
    bool king;
    uint8_t path[34];
    int len = 0;

    bool dfs(int s, Bitboard captured) {
        path[len++] = uint8_t(s);
        bool further = false;
        for (int d = 0; d < DIR_NB; ++d) {
            if (!king) {
                int v = Geometry::STEP[s][d];
                if (v < 0 || !(enemy & bit(v)) || (captured & bit(v))) continue;
                int land = Geometry::STEP[v][d];
                if (land < 0 || (occ & bit(land))) continue;
                further = true;
                if ((target.captured & bit(v)) && dfs(land, captured | bit(v))) return true;
            } else {
                Bitboard hits = Geometry::RAY[s][d] & occ;
                if (!hits) continue;
                int v = Geometry::nearest(hits, Direction(d));
                if (!(enemy & bit(v)) || (captured & bit(v))) continue;
                Bitboard land = Geometry::RAY[v][d];
                Bitboard blockers = land & occ;
                if (blockers) { int b = Geometry::nearest(blockers, Direction(d)); land &= ~(Geometry::RAY[b][d] | bit(b)); }
                while (land) {
                    further = true;
                    int l = pop_lsb(land);
                    if ((target.captured & bit(v)) && dfs(l, captured | bit(v))) return true;
                }
            }
        }
        if (!further && captured == target.captured && s == target.to) return true;
        --len;
        return false;
    }
};
}  // namespace

int Position::move_path(const Move& m, uint8_t* path) const {
    if (!m.captured) { path[0] = m.from; path[1] = m.to; return 2; }
    PathFinder f{m, by_color(~side), occupied() & ~bit(m.from), (pieces[side][KING] & bit(m.from)) != 0, {}, 0};
    if (!f.dfs(m.from, 0)) { path[0] = m.from; path[1] = m.to; return 2; }
    std::copy(f.path, f.path + f.len, path);
    return f.len;
}

std::string square_name(int s) {
    if (s < 0 || s >= SQUARE_NB) return "??";
    std::string r;
    r += char('a' + col_of(s));
    r += char('0' + (8 - row_of(s)));
    return r;
}

int parse_square(const std::string& t) {
    if (t.size() < 2) return -1;
    return make_square(8 - (t[1] - '0'), t[0] - 'a');
}

std::string Position::move_string(const Move& m) const {
    uint8_t path[34];
    int n = move_path(m, path);
    std::string s = square_name(path[0]);
    for (int i = 1; i < n; ++i) { s += m.captured ? 'x' : '-'; s += square_name(path[i]); }
    return s;
}

bool Position::parse_move(const std::string& token, Move& out) const {
    auto strip = [](const std::string& x) { std::string r; for (char ch : x) if (ch != '-' && ch != 'x' && ch != ':') r += ch; return r; };
    const std::string clean = strip(token);
    MoveList list;
    generate(list);
    for (const Move& m : list)
        if (strip(move_string(m)) == clean) { out = m; return true; }
    if (clean.size() >= 4) {
        int from = parse_square(clean.substr(0, 2)), to = parse_square(clean.substr(clean.size() - 2));
        for (const Move& m : list)
            if (m.from == from && m.to == to) { out = m; return true; }
    }
    return false;
}

// ---------------------------------------------------------------------------
// Construcao
// ---------------------------------------------------------------------------
Position Position::startpos() {
    Position p;
    p.pieces[WHITE][MAN] = 0xFFF00000u;
    p.pieces[BLACK][MAN] = 0x00000FFFu;
    p.side = WHITE;
    p.compute_key();
    return p;
}

Position Position::from_fen(const std::string& fen) {
    Position p;
    if (fen.find('/') != std::string::npos) {
        int r = 0, c = 0;
        size_t i = 0;
        while (i < fen.size() && r < 8) {
            char ch = fen[i++];
            if (ch == '/') { ++r; c = 0; continue; }
            if (ch == ' ') break;
            if (ch >= '1' && ch <= '8') { c += ch - '0'; continue; }
            int s = make_square(r, c);
            if (s >= 0) {
                if (ch == 'w') p.pieces[WHITE][MAN] |= bit(s);
                else if (ch == 'W') p.pieces[WHITE][KING] |= bit(s);
                else if (ch == 'b') p.pieces[BLACK][MAN] |= bit(s);
                else if (ch == 'B') p.pieces[BLACK][KING] |= bit(s);
            }
            ++c;
        }
        while (i < fen.size() && fen[i] == ' ') ++i;
        if (i < fen.size()) p.side = (fen[i] == 'b' || fen[i] == 'B') ? BLACK : WHITE;
        p.compute_key();
        return p;
    }

    std::string s = fen;
    if (s.size() >= 2 && (s[0] == 'W' || s[0] == 'B') && s[1] == ':') {
        p.side = s[0] == 'W' ? WHITE : BLACK;
        s = s.substr(2);
    }
    auto parse_color = [&](const std::string& sec, Color col) {
        std::string tok;
        for (size_t i = 0; i <= sec.size(); ++i) {
            if (i == sec.size() || sec[i] == ',' || sec[i] == ':') {
                if (!tok.empty()) {
                    bool king = tok[0] == 'K' || tok[0] == 'k';
                    std::string part = king ? tok.substr(1) : tok;
                    int sq = -1;
                    if (!part.empty() && std::isalpha(static_cast<unsigned char>(part[0]))) sq = parse_square(part);
                    else if (!part.empty()) { try { int n = std::stoi(part); if (n >= 1 && n <= 32) sq = n - 1; } catch (...) {} }
                    if (sq >= 0) p.pieces[col][king ? KING : MAN] |= bit(sq);
                    tok.clear();
                }
            } else tok += sec[i];
        }
    };
    size_t w = s.find('W'), b = s.find('B');
    if (w != std::string::npos && b != std::string::npos) {
        if (w < b) { parse_color(s.substr(w + 1, b - w - 1), WHITE); parse_color(s.substr(b + 1), BLACK); }
        else { parse_color(s.substr(b + 1, w - b - 1), BLACK); parse_color(s.substr(w + 1), WHITE); }
    }
    p.compute_key();
    return p;
}

}  // namespace Soberana
