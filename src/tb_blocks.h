// Incluído no namespace interno de tablebase.cpp.
// Uma fatia fixa as casas das pedras. Mover uma pedra reduz a soma das
// distâncias à coroação. Capturar ou coroar muda para uma classe anterior.
// Somente movimentos de damas sem captura geram ciclos dentro da fatia.
struct Alternatives {
    int win = -1, loss = BIG;
    int fastest = DTW_UNKNOWN, slowest = 0;

    void add(int8_t code, int distance, bool reset, int limit) {
        const int slack = reset ? limit : std::min(limit, slack_of(code) - 1);
        if (code < 0 && slack >= 0) {
            if (slack > win) { win = slack; fastest = distance; }
            else if (slack == win) fastest = std::min(fastest, distance);
        }
        loss = code > 0 ? std::min(loss, slack) : -1;
        slowest = std::max(slowest, distance);
    }
    int8_t value() const {
        const int n = win >= 0 ? win : loss;
        if (n < 0) return 0;
        return int8_t((win >= 0 ? 1 : -1) * (n == BIG ? TB_INF : n + 1));
    }
    uint8_t distance() const {
        const int d = win >= 0 ? fastest : loss >= 0 ? slowest : DTW_UNKNOWN;
        return uint8_t(std::min(d + 1, int(DTW_UNKNOWN)));
    }
};

struct Pending {
    uint32_t slot, first;
    uint16_t count;
    int16_t cap;
    Alternatives external;
};

struct Slice {
    std::vector<Pending> pending;
    std::vector<uint32_t> edges;

    void run(Class& cls, uint64_t menIndex) {
        const uint64_t span = cls.cWK * cls.cBK, half = (cls.layer ? cls.layer : cls.size) / 2;
        const uint64_t first = menIndex * span;
        Position p;
        if (!cls.decode(first,p)) return;
        const Bitboard free = ~p.men();
        pending.clear();
        edges.clear();
        MoveList list;
        for (uint64_t w = 0; w < cls.cWK; ++w) {
            const Bitboard wk = unrank(w,cls.wk,free);
            p.pieces[WHITE][KING] = wk;
            for (uint64_t b = 0; b < cls.cBK; ++b) {
                p.pieces[BLACK][KING] = unrank(b,cls.bk,free & ~wk);
                const bool track = cls.layer &&
                    (p.occupied() & Geometry::LONG_DIAGONAL) == p.pieces[cls.lone][KING];
                for (int clock=0; clock <= (track ? 10 : 0); ++clock)
                for (Color side : {WHITE, BLACK}) {
                    if (cls.layer) p.king_moves[cls.lone] = uint8_t(clock);
                    p.side = side;
                    const uint64_t i = first + w * cls.cBK + b + side * half + cls.offset(p);
                    p.draw_clock = 1;
                    const int cap = std::min(BIG, p.max_drawing_moves() - 1);
                    p.generate(list);
                    if (!list.size) {
                        cls.data[i] = cap == BIG ? -TB_INF : int8_t(-cap - 1);
                        cls.dist[i] = 0;
                        continue;
                    }
                    Alternatives ext;
                    const auto start = edges.size();
                    for (const Move& m : list) {
                        if (!m.captured && (bit(m.from) & p.kings())) {
                            const Bitboard change = bit(m.from) ^ bit(m.to);
                            const Bitboard white = side == WHITE ? wk ^ change : wk;
                            const Bitboard black = p.pieces[BLACK][KING] ^ (side == BLACK ? change : 0);
                            const auto j = first + rank(white,free)*cls.cBK
                                         + rank(black,free & ~white) + (~side)*half;
                            edges.push_back(uint32_t(j + (cls.layer ? cls.offset(p.after(m)) : 0)));
                        } else {
                            const Position c = p.after(m);
                            if (!c.by_color(c.side)) ext.add(-TB_INF,0,true,cap);
                            else {
                                const Class* k = class_of(c);
                                const bool flip = k->mirror != nullptr;
                                if (flip) k = k->mirror;
                                const auto j = flip ? k->reflected_index(c) : k->index(c);
                                // Bloqueio vence inclusive no lance que esgotaria a contagem.
                                const auto d = k->distance(j);
                                ext.add(k->code(j), d, !c.draw_clock || d==0, cap);
                            }
                        }
                    }
                    if (start == edges.size()) {
                        cls.data[i] = ext.value();
                        cls.dist[i] = ext.distance();
                    } else pending.push_back({uint32_t(i),uint32_t(start),uint16_t(edges.size()-start),int16_t(cap),ext});
                }
            }
        }
        // As saídas já estão resolvidas. Primeiro fixa o
        // resultado e a folga, depois a distância entre as escolhas válidas.
        for (bool distance : {false,true}) {
            bool changed;
            do {
                changed = false;
                for (const Pending& x : pending) {
                    if (distance && !cls.data[x.slot]) continue;
                    Alternatives a = x.external;
                    for (uint32_t j=x.first; j<x.first+x.count; ++j) {
                        const auto to = edges[j];
                        a.add(cls.data[to], distance ? cls.dist[to] : 0, x.cap == BIG || cls.dist[to]==0, x.cap);
                    }
                    if (distance) {
                        const auto d = a.distance();
                        if (d != cls.dist[x.slot]) { cls.dist[x.slot] = d; changed = true; }
                    } else {
                        const auto v = a.value();
                        if (v != cls.data[x.slot]) { cls.data[x.slot] = v; changed = true; }
                    }
                }
            } while (changed);
        }
    }
};

bool solve_blocks(Class& cls, int threads) {
    cls.data.assign(cls.size,0);
    cls.dist.assign(cls.size,DTW_UNKNOWN);
    std::vector<std::vector<uint32_t>> levels(7 * MAX_PIECES + 1);
    for (uint64_t i=0; i<cls.cWM*cls.cBM; ++i) {
        const auto w = unrank(i/cls.cBM,cls.wm,WM_UNIVERSE);
        const auto b = unrank(i%cls.cBM,cls.bm,BM_UNIVERSE);
        if (w & b) continue;
        int level = 0;
        for (Bitboard a=w; a;) level += row_of(pop_lsb(a));
        for (Bitboard a=b; a;) level += 7 - row_of(pop_lsb(a));
        levels[level].push_back(uint32_t(i));
    }
    for (const auto& ids : levels) {
        if (ids.empty()) continue;
        std::atomic<size_t> next{0};
        const size_t batch = std::max<size_t>(1, 512/(cls.cWK * cls.cBK));
        auto work = [&] {
            Slice s;
            for (;;) {
                const auto i = next.fetch_add(batch, std::memory_order_relaxed);
                if (i >= ids.size()) break;
                for (auto j=i; j<std::min(i+batch,ids.size()); ++j) s.run(cls,ids[j]);
            }
        };
        std::vector<std::thread> pool;
        for (int i=1; i<threads && size_t(i)<ids.size(); ++i) pool.emplace_back(work);
        work();
        for (auto& t : pool) t.join();
    }
    uint64_t decisive = 0;
    int maxDist = 0;
    for (size_t i=0; i<cls.size; ++i) {
        if (!cls.data[i]) continue;
        if (cls.dist[i] == DTW_UNKNOWN) {
            std::cerr << "distancia indefinida no indice " << i << std::endl;
            return false;
        }
        ++decisive;
        maxDist = std::max(maxDist, int(cls.dist[i]));
    }
    std::cerr << "  " << decisive << " decisivas, distancia maxima " << maxDist << std::endl;
    cls.ready = true;
    return true;
}
