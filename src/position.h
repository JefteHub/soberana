// Posicao, regras e geracao de lances das damas brasileiras.
#pragma once
#include "bitboard.h"
#include <string>

namespace Soberana {

struct MoveList {
    union { Move moves[MAX_MOVES]; };  // sem zerar 2 KB a cada no; so moves[0..size) vale
    int size;
    MoveList() : size(0) {}
    Move* begin() { return moves; }
    Move* end() { return moves + size; }
    const Move* begin() const { return moves; }
    const Move* end() const { return moves + size; }
    const Move& operator[](int i) const { return moves[i]; }
    Move& operator[](int i) { return moves[i]; }
    bool contains(const Move& m) const {
        for (int i = 0; i < size; ++i) if (moves[i] == m) return true;
        return false;
    }
};

namespace Zobrist {
extern Key PIECE[COLOR_NB][PIECE_TYPE_NB][SQUARE_NB];
extern Key SIDE;
extern Key DRAW_CLOCK[256];
extern Key KING_MOVES[COLOR_NB][64];
extern Key HALFMOVES[64];
}

// Copy-make: a posicao tem ~40 bytes; copiar e mais simples e tao rapido
// quanto fazer/desfazer. A busca guarda uma posicao por ply.
struct Position {
    Bitboard pieces[COLOR_NB][PIECE_TYPE_NB]{};
    Key key = 0;              // Zobrist de pecas + lado. Usado em repeticao.
    Color side = WHITE;
    int16_t draw_clock = 0;   // relogio oficial FMJD 64 / Lidraughts, em plies
    int16_t halfmoves = 0;    // relogio legado (so damas, feature da NNUE v2)
    int16_t reversible = 0;   // plies desde o ultimo lance irreversivel
    uint8_t king_moves[COLOR_NB]{};  // regra 7.2.7 (grande diagonal)

    static void init();

    Bitboard occupied() const { return pieces[0][0] | pieces[0][1] | pieces[1][0] | pieces[1][1]; }
    Bitboard empty() const { return ~occupied(); }
    Bitboard by_color(Color c) const { return pieces[c][MAN] | pieces[c][KING]; }
    Bitboard men() const { return pieces[0][MAN] | pieces[1][MAN]; }
    Bitboard kings() const { return pieces[0][KING] | pieces[1][KING]; }
    int count() const { return popcount(occupied()); }

    // Gera todos os lances legais (capturas com lei da maioria, se houver).
    void generate(MoveList& list) const;
    // So decide se existe pelo menos um lance (para detectar posicao bloqueada).
    bool has_any_move() const;
    bool has_capture() const;
    bool opponent_can_capture() const;  // ameaca: o lado que nao joga tem captura
    bool is_promotion(const Move& m) const {
        return (pieces[side][MAN] & bit(m.from)) && (bit(m.to) & promotion_rank(side));
    }

    Position after(const Move& m) const;

    int max_drawing_moves() const;
    // O menor limite de qualquer regra e 10 plies: abaixo disso nem calcula.
    bool draw_by_clock() const { return draw_clock >= 10 && draw_clock >= max_drawing_moves(); }

    // Chave da TT: posicao + estado das regras de empate somente quando
    // essas regras podem estar ativas (os dois lados tem dama).
    Key tt_key() const;

    // Caminho completo (casas) de um lance, para exibicao/protocolo.
    int move_path(const Move& m, uint8_t* path) const;
    std::string move_string(const Move& m) const;
    bool parse_move(const std::string& token, Move& out) const;

    void compute_key();
    bool is_valid() const;
    static Position startpos();
    static Position from_fen(const std::string& fen);
};

std::string square_name(int s);
int parse_square(const std::string& s);

}  // namespace Soberana
