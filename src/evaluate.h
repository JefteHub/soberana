// Avaliacao estatica: classica (porta da engine anterior) e NNUE com
// acumulador incremental. Sempre na perspectiva do lado a jogar.
#pragma once
#include "position.h"
#include <string>

namespace Soberana::Eval {

// Formato SNNUE1 (training/flywheel/*.nnue): 131 entradas -> 32 -> 1.
// Entradas 0..127: (cor*2+tipo)*32+casa. 128/129: lado a jogar. 130: relogio legado.
constexpr int NNUE_INPUTS = 131;
constexpr int NNUE_HIDDEN = 32;

// Formato SNN3 (v3): 2 perspectivas x 128 entradas -> H (int16), SCReLU,
// saida por bucket de quantidade de pecas. Entrada de uma peca vista pela
// perspectiva p: ((cor == p ? 0 : 2) + tipo) * 32 + (p == brancas ? casa : 31 - casa).
constexpr int V3_INPUTS = 128;
constexpr int V3_MAX_HIDDEN = 512;
constexpr int V3_QA = 255;
constexpr int V3_QB = 1024;  // |w| <= 1.98*1024; soma <= 512*254*2028 < 2^31

struct alignas(64) Accumulator {
    float v[NNUE_HIDDEN];
    alignas(64) int16_t a[COLOR_NB * V3_MAX_HIDDEN];  // [brancas: V3_H][pretas: V3_H]
};

int nnue_version();  // 0 = desligada, 1 = SNNUE1, 3 = SNN3, 4 = SNN4, 5 = SNN5 (v3 + padroes)

bool load_nnue(const std::string& path);
bool load_nnue_memory(const unsigned char* data, size_t size);  // rede embutida no executavel
bool nnue_enabled();
void disable_nnue();

void nnue_refresh(const Position& pos, Accumulator& acc);
void nnue_update(const Position& parent, const Position& child, const Accumulator& from, Accumulator& to);

Value evaluate(const Position& pos, const Accumulator* acc = nullptr);
Value classical(const Position& pos);

void set_personality(int aggression, int promotion, int blockade, int positional);

}  // namespace Soberana::Eval
