// Tablebase da Soberana com as regras de contagem brasileiras.
//
// Para cada posicao (classe de material + lado a jogar) guarda um int8:
//    0            empate (em qualquer relogio)
//   +k (1..121)   vitoria do lado a jogar enquanto relogio_de_empate <= k-1
//   -k (1..121)   derrota do lado a jogar enquanto relogio_de_empate <= k-1
//   +127 / -127   vitoria / derrota em classe sem regra de contagem
// Acima da folga a posicao e empate pela contagem oficial (FMJD 64 / Lidraughts).
// A regra 7.2.7 (rei solitario na grande diagonal) depende de um contador de
// lances do rei; quando esse contador e positivo a consulta e recusada.
#pragma once
#include "position.h"
#include <string>

namespace Soberana::Tablebase {

constexpr int8_t TB_INF = 127;
constexpr int MAX_PIECES = 6;

enum class Result { NONE, WIN, LOSS, DRAW };

struct Probe {
    Result result = Result::NONE;
    int margin = 0;  // plies de folga antes da contagem (vitorias/derrotas); 200 sem contagem
    int dtw = -1;    // distancia ate o fim (plies) com jogo perfeito; -1 sem tabela de distancia
};

// Tabela de distancia (stb3d_*.bin, um uint8 por posicao): plies ate o fim da
// partida com jogo perfeito; quem vence encurta, quem perde alonga. Escolher o
// filho vencedor de menor distancia evita adiar a conversao (por exemplo, nao
// coroar porque a folga da contagem "parece" maior noutra classe de material).
constexpr uint8_t DTW_UNKNOWN = 255;

bool load(const std::string& dir, int maxPieces);
int pieces_loaded();
Probe probe(const Position& pos);

// Geracao: todas as classes com ate maxPieces pecas. Grava em dir.
bool generate(const std::string& dir, int maxPieces, int threads);

}  // namespace Soberana::Tablebase
