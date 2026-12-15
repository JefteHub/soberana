// Tabela de transposicao compartilhada, sem locks (estilo Stockfish).
//
// Entrada de 16 bytes, 4 por cluster de 64 bytes (uma linha de cache).
// A chave e somente a posicao (Position::tt_key); repeticao e detectada fora
// da TT, antes do probe. Corridas entre threads podem corromper uma entrada
// raramente: o lance e sempre validado contra a lista legal antes do uso.
#pragma once
#include "types.h"
#include <cstring>
#include <memory>

namespace Soberana {

enum Bound : uint8_t { BOUND_NONE = 0, BOUND_UPPER = 1, BOUND_LOWER = 2, BOUND_EXACT = 3 };

constexpr int DEPTH_QS = 0;
constexpr int DEPTH_ENTRY_OFFSET = -4;  // depth8 == 0 significa entrada vazia

// Valores decididos (mate e tablebase) dependem da distancia ate a raiz: na TT
// ficam relativos ao no, para valerem em qualquer profundidade.
constexpr Value VALUE_DECIDED = VALUE_TB_WIN - MAX_PLY;
inline Value value_to_tt(Value v, int ply) {
    return v >= VALUE_DECIDED ? v + ply : v <= -VALUE_DECIDED ? v - ply : v;
}
inline Value value_from_tt(Value v, int ply) {
    if (v == VALUE_NONE) return VALUE_NONE;
    return v >= VALUE_DECIDED ? v - ply : v <= -VALUE_DECIDED ? v + ply : v;
}

struct TTEntry {
    uint32_t key32;
    Bitboard captured;
    uint8_t from, to;
    int16_t value16;
    int16_t eval16;
    uint8_t depth8;
    uint8_t genBound8;  // bits 0-1 bound, bit 2 pv, bits 3-7 geracao

    Move move() const {
        return (from != to || captured) ? Move::make(from, to, captured) : Move::none();
    }
    Value value() const { return value16; }
    Value eval() const { return eval16; }
    Depth depth() const { return Depth(depth8) + DEPTH_ENTRY_OFFSET; }
    Bound bound() const { return Bound(genBound8 & 3); }
    bool is_pv() const { return genBound8 & 4; }

    void save(Key k, Value v, bool pv, Bound b, Depth d, Move m, Value ev, uint8_t generation8);
    uint8_t relative_age(uint8_t generation8) const;

    // Assinatura guardada na entrada: bits da chave que NAO escolhem o cluster.
    // Com a multiplicacao alta o cluster sai dos bits altos (assinatura = bits
    // baixos); com o resto da divisao sai dos baixos (assinatura = bits altos).
    static uint32_t signature(Key k) {
#if defined(__SIZEOF_INT128__) && !defined(TT_OLD)
        return uint32_t(k);
#else
        return uint32_t(k >> 32);
#endif
    }
};
static_assert(sizeof(TTEntry) == 16, "TTEntry deve ter 16 bytes");

constexpr int CLUSTER_SIZE = 4;
struct alignas(64) TTCluster { TTEntry entry[CLUSTER_SIZE]; };
static_assert(sizeof(TTCluster) == 64, "TTCluster deve ter 64 bytes");

class TranspositionTable {
public:
    static constexpr int GENERATION_BITS = 3;
    static constexpr int GENERATION_DELTA = 1 << GENERATION_BITS;
    static constexpr int GENERATION_CYCLE = 255 + GENERATION_DELTA;
    static constexpr int GENERATION_MASK = (0xFF << GENERATION_BITS) & 0xFF;

    void resize(size_t mb);
    void clear();
    void new_search() { generation8 += GENERATION_DELTA; }
    uint8_t generation() const { return generation8; }
    size_t size_mb() const { return mb_; }

    TTEntry* probe(Key key, bool& found) const;
    void prefetch(Key key) const;
    int hashfull() const;  // por mil

#ifdef TT_DIAG
    const TTEntry* base() const { return table[0].entry; }
#endif
private:
    TTCluster* first_entry(Key key) const {
#if defined(__SIZEOF_INT128__)
        return &table[size_t((unsigned __int128)key * (unsigned __int128)clusterCount >> 64)];
#else
        return &table[key % clusterCount];
#endif
    }
    std::unique_ptr<TTCluster[]> table;
    size_t clusterCount = 0;
    size_t mb_ = 0;
    uint8_t generation8 = 0;
};

extern TranspositionTable TT;

#ifdef TT_DIAG
// Diagnostico (1 thread): chave completa em paralelo, para contar acertos falsos.
struct TTDiag { uint64_t probes = 0, hits = 0, falseHits = 0, falseCuts = 0; bool lastFalse = false; };
extern TTDiag ttDiag;
Key& tt_full_key(const TTEntry* e);
#endif

}  // namespace Soberana
