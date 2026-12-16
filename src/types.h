// Soberana — engine de damas brasileiras.
// Tipos basicos compartilhados por todo o nucleo.
#pragma once
#include <cstdint>
#include <cstddef>

namespace Soberana {

// 32 casas escuras, numeracao identica a engine anterior e ao protocolo do site:
// casa s = linha*4 + coluna/2, linha 0 no topo (onde as brancas coroam).
using Bitboard = uint32_t;
using Key = uint64_t;
using Value = int;
using Depth = int;

enum Color : int { WHITE = 0, BLACK = 1, COLOR_NB = 2 };
constexpr Color operator~(Color c) { return Color(c ^ 1); }

enum PieceType : int { MAN = 0, KING = 1, PIECE_TYPE_NB = 2 };

constexpr int SQUARE_NB = 32;
constexpr int MAX_PLY = 256;    // exige pilha maior que a padrao do Windows (ver --stack no build)
constexpr int MAX_DEPTH = 245;  // teto do aprofundamento na raiz, como no Stockfish
constexpr int MAX_MOVES = 192;

constexpr Value VALUE_ZERO = 0;
constexpr Value VALUE_DRAW = 0;
constexpr Value VALUE_INFINITE = 32001;
constexpr Value VALUE_NONE = 32002;
constexpr Value VALUE_MATE = 32000;
constexpr Value VALUE_MATE_IN_MAX_PLY = VALUE_MATE - MAX_PLY;
constexpr Value VALUE_MATED_IN_MAX_PLY = -VALUE_MATE_IN_MAX_PLY;
constexpr Value VALUE_TB_WIN = 20000;  // + folga da contagem (<= 200) - ply

constexpr Value mate_in(int ply) { return VALUE_MATE - ply; }
constexpr Value mated_in(int ply) { return -VALUE_MATE + ply; }

// Lance compacto: 8 bytes. Em damas brasileiras, (origem, destino, conjunto
// capturado) identifica o estado resultante; o caminho so e reconstruido
// para exibicao (ver Position::move_path).
struct Move {
    Bitboard captured = 0;
    uint8_t from = 0, to = 0;
    uint8_t valid = 0;  // 0 = MOVE_NONE
    uint8_t pad = 0;

    constexpr bool is_ok() const { return valid != 0; }
    constexpr bool is_capture() const { return captured != 0; }
    constexpr bool operator==(const Move& o) const {
        return valid == o.valid && from == o.from && to == o.to && captured == o.captured;
    }
    constexpr bool operator!=(const Move& o) const { return !(*this == o); }
    static constexpr Move none() { return Move{}; }
    static constexpr Move make(int from, int to, Bitboard captured) {
        return Move{captured, uint8_t(from), uint8_t(to), 1, 0};
    }
};
static_assert(sizeof(Move) == 8, "Move deve ter 8 bytes");

}  // namespace Soberana
