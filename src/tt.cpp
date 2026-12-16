#include "tt.h"
#include <algorithm>
#include <thread>
#include <vector>

namespace Soberana {

TranspositionTable TT;

#ifdef TT_DIAG
TTDiag ttDiag;
static std::vector<Key> fullKeys;
Key& tt_full_key(const TTEntry* e) {
    const size_t i = size_t(e - TT.base());
    if (i >= fullKeys.size()) fullKeys.resize(TT.size_mb() * 65536);
    return fullKeys[i];
}
#endif

uint8_t TTEntry::relative_age(uint8_t generation8) const {
    return uint8_t((TranspositionTable::GENERATION_CYCLE + generation8 - genBound8) & TranspositionTable::GENERATION_MASK);
}

void TTEntry::save(Key k, Value v, bool pv, Bound b, Depth d, Move m, Value ev, uint8_t generation8) {
    const uint32_t k32 = signature(k);
    d = std::min(d, 255 + DEPTH_ENTRY_OFFSET);  // extensoes podem passar do que cabe em 8 bits
    // Preserva o lance antigo se nao ha lance novo para a mesma posicao.
    if (m.is_ok() || k32 != key32) {
        captured = m.captured; from = m.from; to = m.to;
    }
    // Sobrescreve entradas menos valiosas (mesma regra do Stockfish).
    if (b == BOUND_EXACT || k32 != key32 || d - DEPTH_ENTRY_OFFSET + 2 * pv > depth8 - 4 || relative_age(generation8)) {
        key32 = k32;
#ifdef TT_DIAG
        tt_full_key(this) = k;
#endif
        depth8 = uint8_t(d - DEPTH_ENTRY_OFFSET);
        genBound8 = uint8_t(generation8 | (uint8_t(pv) << 2) | b);
        value16 = int16_t(v);
        eval16 = int16_t(ev);
    }
}

void TranspositionTable::resize(size_t mb) {
    mb = std::clamp<size_t>(mb, 1, 65536);
    if (mb == mb_ && table) return;
    table.reset();
    clusterCount = mb * 1024 * 1024 / sizeof(TTCluster);
    table.reset(new TTCluster[clusterCount]);
    mb_ = mb;
    clear();
}

void TranspositionTable::clear() {
#ifdef __EMSCRIPTEN__
    // WebAssembly sem threads (app): limpa direto.
    std::memset(static_cast<void*>(table.get()), 0, clusterCount * sizeof(TTCluster));
    generation8 = 0;
    return;
#endif
    const size_t threads = std::clamp<size_t>(std::thread::hardware_concurrency(), 1, 8);
    const size_t stride = clusterCount / threads;
    std::vector<std::thread> pool;
    for (size_t i = 0; i < threads; ++i)
        pool.emplace_back([this, i, stride, threads] {
            const size_t start = stride * i, len = i + 1 == threads ? clusterCount - start : stride;
            std::memset(static_cast<void*>(&table[start]), 0, len * sizeof(TTCluster));
        });
    for (auto& t : pool) t.join();
    generation8 = 0;
}

TTEntry* TranspositionTable::probe(Key key, bool& found) const {
    TTEntry* const tte = first_entry(key)->entry;
    const uint32_t k32 = TTEntry::signature(key);
    for (int i = 0; i < CLUSTER_SIZE; ++i)
        if (tte[i].key32 == k32 && tte[i].depth8) {
            found = true;
#ifdef TT_DIAG
            ttDiag.lastFalse = tt_full_key(&tte[i]) != key;
            ++ttDiag.probes; ++ttDiag.hits; ttDiag.falseHits += ttDiag.lastFalse;
#endif
            return &tte[i];
        }
    found = false;
#ifdef TT_DIAG
    ttDiag.lastFalse = false; ++ttDiag.probes;
#endif
    // Substitui a entrada de menor valor: profundidade menos idade.
    TTEntry* replace = tte;
    for (int i = 1; i < CLUSTER_SIZE; ++i)
        if (replace->depth8 - replace->relative_age(generation8) * 2 > tte[i].depth8 - tte[i].relative_age(generation8) * 2)
            replace = &tte[i];
    return replace;
}

void TranspositionTable::prefetch(Key key) const {
#if defined(__GNUC__) || defined(__clang__)
    __builtin_prefetch(first_entry(key));
#else
    (void)key;
#endif
}

int TranspositionTable::hashfull() const {
    int cnt = 0;
    for (size_t i = 0; i < 1000 / CLUSTER_SIZE && i < clusterCount; ++i)
        for (int j = 0; j < CLUSTER_SIZE; ++j)
            cnt += table[i].entry[j].depth8 && (table[i].entry[j].genBound8 & GENERATION_MASK) == generation8;
    return cnt * 1000 / (CLUSTER_SIZE * int(std::min<size_t>(1000 / CLUSTER_SIZE, clusterCount)));
}

}  // namespace Soberana
