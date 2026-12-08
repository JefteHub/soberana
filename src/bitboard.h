// Bitboards de 32 casas e geometria do tabuleiro.
//
// Layout (linha r tem as casas 4r..4r+3):
//   linhas pares (0,2,4,6): colunas 1,3,5,7
//   linhas impares (1,3,5,7): colunas 0,2,4,6
// Um passo diagonal e um shift que depende da paridade da linha; um salto
// (duas diagonais) e sempre +-7 ou +-9. As funcoes shift_* movem todas as
// pecas de um bitboard de uma vez.
#pragma once
#include "types.h"
#if defined(_MSC_VER) && !defined(__clang__)
#include <intrin.h>
#endif

namespace Soberana {

enum Direction : int { UP_LEFT = 0, UP_RIGHT = 1, DOWN_LEFT = 2, DOWN_RIGHT = 3, DIR_NB = 4 };
constexpr Direction opposite(Direction d) { return Direction(3 - d); }

constexpr Bitboard EVEN_ROWS = 0x0F0F0F0Fu;
constexpr Bitboard ODD_ROWS = 0xF0F0F0F0u;
constexpr Bitboard COL_A = 0x10101010u;  // coluna 0 (linhas impares)
constexpr Bitboard COL_H = 0x08080808u;  // coluna 7 (linhas pares)
constexpr Bitboard ROW_0 = 0x0000000Fu;  // coroacao das brancas
constexpr Bitboard ROW_7 = 0xF0000000u;  // coroacao das pretas
constexpr Bitboard ALL_SQUARES = 0xFFFFFFFFu;

constexpr Bitboard bit(int s) { return Bitboard(1) << s; }
constexpr int row_of(int s) { return s >> 2; }
constexpr int col_of(int s) { return ((s & 3) << 1) + (1 - (row_of(s) & 1)); }
constexpr int make_square(int r, int c) {
    return (r >= 0 && r < 8 && c >= 0 && c < 8 && ((r + c) & 1)) ? r * 4 + c / 2 : -1;
}
constexpr Bitboard promotion_rank(Color c) { return c == WHITE ? ROW_0 : ROW_7; }

constexpr Bitboard shift_up_left(Bitboard b) { return ((b & EVEN_ROWS) >> 4) | ((b & ODD_ROWS & ~COL_A) >> 5); }
constexpr Bitboard shift_up_right(Bitboard b) { return ((b & EVEN_ROWS & ~COL_H) >> 3) | ((b & ODD_ROWS) >> 4); }
constexpr Bitboard shift_down_left(Bitboard b) { return ((b & EVEN_ROWS) << 4) | ((b & ODD_ROWS & ~COL_A) << 3); }
constexpr Bitboard shift_down_right(Bitboard b) { return ((b & EVEN_ROWS & ~COL_H) << 5) | ((b & ODD_ROWS) << 4); }

template <Direction D>
constexpr Bitboard shift(Bitboard b) {
    if constexpr (D == UP_LEFT) return shift_up_left(b);
    else if constexpr (D == UP_RIGHT) return shift_up_right(b);
    else if constexpr (D == DOWN_LEFT) return shift_down_left(b);
    else return shift_down_right(b);
}

inline int popcount(Bitboard b) {
#if defined(_MSC_VER) && !defined(__clang__)
    return int(__popcnt(b));
#else
    return __builtin_popcount(b);
#endif
}

inline int lsb(Bitboard b) {
#if defined(_MSC_VER) && !defined(__clang__)
    unsigned long i; _BitScanForward(&i, b); return int(i);
#else
    return __builtin_ctz(b);
#endif
}

inline int msb(Bitboard b) {
#if defined(_MSC_VER) && !defined(__clang__)
    unsigned long i; _BitScanReverse(&i, b); return int(i);
#else
    return 31 - __builtin_clz(b);
#endif
}

inline int pop_lsb(Bitboard& b) { int s = lsb(b); b &= b - 1; return s; }

namespace Geometry {
// STEP[s][d]: casa vizinha na direcao d, ou -1.
// RAY[s][d]: todas as casas a partir de s (exclusive) na direcao d.
extern int STEP[SQUARE_NB][DIR_NB];
extern Bitboard RAY[SQUARE_NB][DIR_NB];
extern Bitboard LONG_DIAGONAL;  // a1-h8 (linha + coluna == 7)
void init();

// Primeira casa ocupada de um raio, a partir da origem.
inline int nearest(Bitboard ray_hits, Direction d) {
    return (d == UP_LEFT || d == UP_RIGHT) ? msb(ray_hits) : lsb(ray_hits);
}
}  // namespace Geometry

}  // namespace Soberana
