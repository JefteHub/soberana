#include "search.h"
#include "tablebase.h"
#include <algorithm>
#include <cmath>
#include <thread>
#include <cstdlib>

namespace Soberana::Search {

Engine* engine = nullptr;

namespace {

constexpr int MAX_HISTORY = 16384;

// Reducoes de lances tardios: r = base + ln(depth) * ln(moveCount) / div
// (base e div em centesimos; padrao 0.75 e 2.25).
struct LmrTable {
    int r[64][64];
    void build(int base100, int div100) {
        for (int d = 0; d < 64; ++d)
            for (int m = 0; m < 64; ++m)
                r[d][m] = (d && m) ? int(base100 / 100.0 + std::log(double(d)) * std::log(double(m)) * 100.0 / div100) : 0;
    }
    LmrTable() { build(75, 225); }
};
LmrTable LMR;

inline void update_history(int& h, int bonus) {
    bonus = std::clamp(bonus, -MAX_HISTORY, MAX_HISTORY);
    h += bonus - h * std::abs(bonus) / MAX_HISTORY;
}

inline void update_pv(Move* pv, Move m, const Move* childPv) {
    for (*pv++ = m; childPv && childPv->is_ok();) *pv++ = *childPv++;
    *pv = Move::none();
}

}  // namespace

namespace Tune {
int floorAt = 0, reply = 0, damp = 0, quietOnly = 0;
int decay = 0, bonus = 0, extra = 0, stable = 0, killers = 0, cnt = 0;
int offer = 0, horizon = 0, forced = 2, malus = 0, negext = 0;
int aspDelta = 25, rfpMargin = 90, rfpDepth = 6, lmrBase = 75, lmrDiv = 225, lmrHistDiv = 5000, lmrMinDepth = 3,
    histBonusMul = 100;
int corrWeight = 0, seDepth = 4, seMargin = 100, contWeight = 0, seDouble = 0;  // seDepth 8 -> 4: +21 Elo (SPRT)
int razorMargin = 0, probcutMargin = 0, iirDepth = 4, futBase = 100, futMargin = 0, histPrune = 0;
int tmInstab = 170, tmFallDiv = 200, qsThreat = 0, scanCut = 0, scanCutPct = 40, qsSacs = 0, lmpBase = 0;  // extensao singular: +24 Elo (SPRT)

const std::vector<Param>& params() {
    static const std::vector<Param> p = {
        {"floorAt",&floorAt,0,12}, {"reply",&reply,0,1},
        {"damp",&damp,0,2}, {"quietOnly",&quietOnly,0,1}, {"decay",&decay,0,100}, {"bonus",&bonus,0,1000},
        {"extra",&extra,0,3}, {"stable",&stable,0,80}, {"killers",&killers,0,1},
        {"cnt",&cnt,0,2}, {"offer", &offer, 0, 3}, {"horizon", &horizon, 0, 2},
        {"forced", &forced, 0, 10}, {"malus", &malus, 0, 2}, {"negext", &negext, 0, 2},
        {"aspDelta", &aspDelta, 5, 100},      {"rfpMargin", &rfpMargin, 20, 250},
        {"rfpDepth", &rfpDepth, 2, 12},       {"lmrBase", &lmrBase, -50, 200},
        {"lmrDiv", &lmrDiv, 100, 500},        {"lmrHistDiv", &lmrHistDiv, 1000, 30000},
        {"lmrMinDepth", &lmrMinDepth, 2, 6},  {"histBonusMul", &histBonusMul, 25, 400},
        {"corrWeight", &corrWeight, 0, 300},  {"seDepth", &seDepth, 2, 64},
        {"seMargin", &seMargin, 20, 400},     {"contWeight", &contWeight, 0, 300},
        {"seDouble", &seDouble, 0, 400},
        {"razorMargin", &razorMargin, 0, 800}, {"probcutMargin", &probcutMargin, 0, 800},
        {"iirDepth", &iirDepth, 0, 12},        {"futBase", &futBase, 0, 400},
        {"futMargin", &futMargin, 0, 400},     {"histPrune", &histPrune, 0, 16000},
        {"tmInstab", &tmInstab, 0, 400},       {"tmFallDiv", &tmFallDiv, 50, 800},
        {"qsThreat", &qsThreat, 0, 1},         {"scanCut", &scanCut, 0, 200},
        {"scanCutPct", &scanCutPct, 20, 70},     {"qsSacs", &qsSacs, 0, 1},
        {"lmpBase", &lmpBase, 0, 20},
    };
    return p;
}

bool set(const std::string& name, int value) {
    for (const Param& p : params())
        if (name == p.name) {
            *p.value = std::clamp(value, p.min, p.max);
            if (p.value == &lmrBase || p.value == &lmrDiv) LMR.build(lmrBase, lmrDiv);
            return true;
        }
    return false;
}

static void aplica(const char* e);
void init_from_env() {
    aplica("offer=3,lmrBase=87,lmrDiv=164,lmrHistDiv=4975,histBonusMul=91,decay=30,rfpMargin=97,seMargin=146,aspDelta=25,iirDepth=4,seDepth=4,floorAt=3");  // Soberana 3: parametros C09 como padrao
    if (const char* e = std::getenv("SOBERANA_TUNE")) aplica(e);
}
static void aplica(const char* e) {
    std::string s(e);
    size_t i = 0;
    while (i < s.size()) {
        size_t j = s.find(',', i);
        if (j == std::string::npos) j = s.size();
        const std::string kv = s.substr(i, j - i);
        const size_t eq = kv.find('=');
        if (eq != std::string::npos) set(kv.substr(0, eq), std::atoi(kv.c_str() + eq + 1));
        i = j + 1;
    }
}
}  // namespace Tune

// Escore de tablebase: vitoria acima de qualquer avaliacao; prefere mais folga
// na contagem (progresso) e caminhos mais curtos.
Value tb_value(const Position& pos, int ply) {
    // Só um acesso à tabela grande no interior da árvore. A distância
    // continua disponível para comparar conversões na escolha da raiz.
    const Tablebase::Probe r = Tablebase::probe(pos, ply <= 1 || pos.count() < 6);
    // Com a tabela de distancia: vitoria mais curta = nota maior (conta os plies
    // ja jogados na arvore + os que faltam); quem perde prefere a mais longa.
    // A folga da contagem continua decidindo SE ainda e vitoria (na consulta).
    if (r.dtw >= 0) {
        const int total = ply + r.dtw;  // <= MAX_PLY + 254 < 1000 - MAX_PLY
        if (r.result == Tablebase::Result::WIN) return VALUE_TB_WIN + 1000 - total;
        if (r.result == Tablebase::Result::LOSS) return -VALUE_TB_WIN - 1000 + total;
    }
    switch (r.result) {
        case Tablebase::Result::WIN: return VALUE_TB_WIN + r.margin - ply;
        case Tablebase::Result::LOSS: return -VALUE_TB_WIN - r.margin + ply;
        case Tablebase::Result::DRAW: return VALUE_DRAW;
        default: return VALUE_NONE;
    }
}

int protocol_score(Value v) {
    if (v >= VALUE_MATE_IN_MAX_PLY) return 99999 - (VALUE_MATE - v);
    if (v <= VALUE_MATED_IN_MAX_PLY) return -99999 + (VALUE_MATE + v);
    return v;
}

// ---------------------------------------------------------------------------
// Worker
// ---------------------------------------------------------------------------
void Worker::clear() {
    for (auto& c : history) for (auto& f : c) for (auto& t : f) t = 0;
    for (auto& s : stack) s.killers[0] = s.killers[1] = Move::none();
}

// Partida nova: tambem esquece o que se aprendeu em partidas anteriores.
void Worker::age_history() {
    if (!Tune::decay) { clear(); return; }
    for (auto& c : history) for (auto& f : c) for (int& v : f)
        v = v * Tune::decay / 100;
}

void Worker::new_game() {
    clear();
    for (auto& c : corrHist) for (auto& e : c) e = 0;
    for (auto& a : contHist) for (auto& f : a) for (auto& t : f) t = 0;
}

// Acumulador preguicoso: so e calculado quando a posicao e mesmo avaliada, a
// partir do ancestral calculado mais proximo (nos cortados pela TT, por
// captura obrigatoria ou pela tablebase nunca pagam essa conta).
Value Worker::evaluate(Stack* ss) {
    const Position& pos = ss->pos;
    const bool nnue = Eval::nnue_enabled();
    if (nnue && !ss->accReady) {
        const Stack* from = ss - 1;
        while (!from->accReady) --from;  // a raiz sempre esta calculada
        Eval::nnue_update(from->pos, pos, *from->acc, *ss->acc);
        ss->accReady = true;
    }
    Value v = Eval::evaluate(pos, nnue ? ss->acc : nullptr);
    // Contagem oficial de empate: uma vantagem que nao progride perde valor a
    // medida que o relogio se aproxima do limite (como a regra dos 50 lances
    // na Stockfish). Empurra a busca para capturas e coroacoes a tempo.
    static const bool drawScale = [] { const char* e = std::getenv("SOBERANA_DRAWSCALE"); return e && *e == '1'; }();
    if (drawScale && pos.draw_clock > 0) {
        const int limit = pos.max_drawing_moves();
        if (limit < 1000) v = v * std::max(0, limit - pos.draw_clock) / limit;
    }
    return v;
}

// Empate por repeticao. Repetir uma posicao ja vista dentro da arvore (apos a
// raiz) conta como empate; posicoes da partida (ate a raiz) exigem a 3a
// ocorrencia, como na regra. Lances de pedra e capturas sao irreversiveis,
// entao so examinamos os lances de dama desde o ultimo irreversivel.
bool Worker::is_repetition(const Stack* ss) const {
    const Position& p = ss->pos;
    const int end = std::min<int>(p.reversible, ss->ply - 1);
    for (int i = 4; i <= end; i += 2)
        if ((ss - i)->pos.key == p.key) return true;
    if (p.reversible >= ss->ply && prior)
        for (const auto& pr : *prior)
            if (pr.key == p.key && pr.count >= 2) return true;
    return false;
}

// O lado a jogar tem algum lance que repete uma posicao (na arvore ou a 3a
// ocorrencia na partida)? A tablebase nao conhece o historico: um lado que ela
// da como perdido ainda empata se puder repetir. Mesma regra de is_repetition,
// aplicada ao filho hipotetico.
bool Worker::can_repeat(const Stack* ss) const {
    const Position& pos = ss->pos;
    MoveList l;
    pos.generate(l);
    const int childPly = ss->ply + 1;
    for (int k = 0; k < l.size; ++k) {
        if (l[k].is_capture()) continue;  // captura e irreversivel
        const Position next = pos.after(l[k]);
        const int end = std::min<int>(next.reversible, childPly - 1);
        for (int i = 4; i <= end; i += 2)
            if ((ss + 1 - i)->pos.key == next.key) return true;
        if (next.reversible >= childPly && prior)
            for (const auto& pr : *prior)
                if (pr.key == next.key && pr.count >= 2) return true;
    }
    return false;
}

// Historico de correcao. Indice: estrutura de pedras (como a estrutura de peoes
// na Stockfish). Guarda, em 1/CORR_GRAIN de centesimo, uma media do erro
// (resultado da busca - avaliacao estatica) e corrige a avaliacao estatica.
namespace {
inline int corr_index(const Position& pos) {
    const uint64_t h = uint64_t(pos.pieces[WHITE][MAN]) * 0x9E3779B97F4A7C15ULL
                     ^ uint64_t(pos.pieces[BLACK][MAN]) * 0xC2B2AE3D27D4EB4FULL;
    return int(h >> 50);  // 14 bits
}
}  // namespace

Value Worker::correction(const Position& pos) const {
    if (!Tune::corrWeight) return 0;
    return corrHist[pos.side][corr_index(pos)] / CORR_GRAIN * Tune::corrWeight / 100;
}

void Worker::update_correction(const Position& pos, Value bestValue, Value staticEval, Depth depth) {
    if (!Tune::corrWeight) return;
    int& e = corrHist[pos.side][corr_index(pos)];
    const int target = std::clamp(int(bestValue - staticEval), -400, 400) * CORR_GRAIN;
    const int w = std::min(depth + 1, 16);
    e = (e * (256 - w) + target * w) / 256;
}

// Historico de continuacao: soma das tabelas dos dois lances anteriores.
int Worker::cont_score(const Stack* ss, Move m) const {
    int v = 0;
    for (int k = 1; k <= 2; ++k)
        if ((ss - k)->contKey >= 0) v += contHist[(ss - k)->contKey][m.from][m.to];
    return v;
}

void Worker::check_time() {
    if (++callsCnt < 1024) return;
    callsCnt = 0;
    const Limits& L = engine->limits;
    if (completedDepth < 1) return;  // sempre completa a profundidade 1
    if ((L.external_stop && L.external_stop->load(std::memory_order_relaxed))
        || (L.movetime_ms && engine->elapsed_ms() >= L.movetime_ms)
        || (L.nodes && engine->nodes_searched() >= L.nodes))
        engine->stop = true;
}

void Worker::update_quiet_stats(Stack* ss, const Position& pos, Move best, const Move* quiets, int quietCount, Depth depth) {
    if (ss->killers[0] != best) {
        ss->killers[1] = ss->killers[0];
        ss->killers[0] = best;
    }
    if (Tune::reply && ss->ply > 0) {
        const Move prev = (ss-1)->currentMove;
        if (prev.is_ok()) replies[prev.from][prev.to] = best;
    }
    const int bonus = Tune::bonus ? std::min(1800, Tune::bonus * depth) :
        depth * depth * Tune::histBonusMul / 100;
    update_history(history[pos.side][best.from][best.to], bonus);
    for (int i = 0; i < quietCount; ++i)
        update_history(history[pos.side][quiets[i].from][quiets[i].to], -bonus);
    if (Tune::contWeight)
        for (int k = 1; k <= 2; ++k) {
            const int key = (ss - k)->contKey;
            if (key < 0) continue;
            update_history(contHist[key][best.from][best.to], bonus);
            for (int i = 0; i < quietCount; ++i)
                update_history(contHist[key][quiets[i].from][quiets[i].to], -bonus);
        }
}

Value Worker::probe_table(const Stack* ss, Depth depth) {
    const int n = ss->pos.count();
    if (n > engine->tbProbeLimit || ss->excludedMove.is_ok()) return VALUE_NONE;
    // O limiar só restringe o nível de seis peças alcançado a partir de
    // uma raiz maior. Uma partida já no final mantém cobertura integral.
    if (n == 6 && depth < engine->tbProbeDepth && rootPos.count() > 6 && ss->ply > 1)
        return VALUE_NONE;
    const Value value = tb_value(ss->pos, ss->ply);
    if (value == VALUE_NONE) return value;
    tbHits.store(tbHits.load(std::memory_order_relaxed)+1,std::memory_order_relaxed);
    if (is_main() && n == 6) callsCnt = 1023;  // conferir o tempo após possível leitura de disco
    if (value < VALUE_DRAW && can_repeat(ss)) return VALUE_DRAW;
    // Se uma posição do histórico já ocorreu duas vezes, a próxima
    // ocorrência empata. Até um lance irreversível a tabela sem histórico
    // só pode garantir o empate, não uma vitória ou derrota.
    if (value != VALUE_DRAW && engine->repeatedHistory && ss->pos.reversible >= ss->ply)
        return VALUE_NONE;
    return value;
}

void Worker::iterative_deepening() {
    if (Tune::reply) for (auto& row : replies) for (auto& m : row) m = Move::none();
    Move pv[MAX_PLY + 1];
    Stack* ss = stack + 4;
    for (int i = 0; i < MAX_PLY + 10; ++i) {
        stack[i].ply = i - 4;
        stack[i].forcedExt = 0;
        stack[i].doubleExt = 0;
        stack[i].contKey = -1;
        stack[i].staticEval = VALUE_NONE;
        stack[i].excludedMove = Move::none();
        stack[i].killers[0] = stack[i].killers[1] = Move::none();
        stack[i].acc = &accs[i];
        stack[i].accReady = false;
    }
    ss->pos = rootPos;
    ss->pv = pv;
    if (Eval::nnue_enabled()) Eval::nnue_refresh(ss->pos, *ss->acc);
    ss->accReady = true;
    for (int i = 1; i <= 4; ++i) (ss - i)->pos = rootPos;  // sentinelas

    const Limits& L = engine->limits;
    const int multiPV = std::min<int>(L.multipv, int(rootMoves.size()));
    completedDepth = 0;
    Move lastBest = Move::none();
    Value lastScore = VALUE_NONE;
    double bestMoveChanges = 0;
    int same = 0;

    for (rootDepth = 1; rootDepth <= std::min(L.depth, MAX_DEPTH) && !engine->stop; ++rootDepth) {
        for (auto& rm : rootMoves) rm.previousScore = rm.score;

        for (pvIdx = 0; pvIdx < multiPV && !engine->stop; ++pvIdx) {
            selDepth = 0;
            // Janelas de aspiracao em torno do escore anterior; alargam a cada falha.
            Value prev = rootMoves[pvIdx].previousScore;
            Value delta = Tune::aspDelta;
            Value alpha = -VALUE_INFINITE, beta = VALUE_INFINITE;
            if (rootDepth >= 4 && std::abs(prev) < VALUE_MATE_IN_MAX_PLY) {
                alpha = std::max(prev - delta, -VALUE_INFINITE);
                beta = std::min(prev + delta, VALUE_INFINITE);
            }
            while (true) {
                Value value = search<Root>(ss, alpha, beta, rootDepth, false);
                std::stable_sort(rootMoves.begin() + pvIdx, rootMoves.end());
                if (engine->stop) break;
                if (value <= alpha) {
                    beta = (alpha + beta) / 2;
                    alpha = std::max(value - delta, -VALUE_INFINITE);
                } else if (value >= beta) {
                    beta = std::min(value + delta, VALUE_INFINITE);
                } else
                    break;
                delta += delta / 2;
                if (delta > 600) { alpha = -VALUE_INFINITE; beta = VALUE_INFINITE; }
            }
            if (engine->stop) break;
            std::stable_sort(rootMoves.begin(), rootMoves.begin() + pvIdx + 1);
        }
        if (engine->stop) break;
        completedDepth = rootDepth;

        if (is_main() && engine->reporter) {
            IterationInfo info;
            info.depth = rootDepth;
            info.selDepth = selDepth;
            info.nodes = engine->nodes_searched();
            info.tbHits = engine->table_hits();
            info.time_ms = engine->elapsed_ms();
            info.threads = engine->threads();
            info.hashfull = TT.hashfull();
            info.rootMoves = &rootMoves;
            info.root = &rootPos;
            info.multipv = multiPV;
            engine->reporter(info);
        }
        // Gestao de tempo (so o thread principal, com tempo ideal definido):
        // para depois do tempo ideal, esticado quando o melhor lance troca entre
        // iteracoes (instabilidade) ou quando a nota cai (algo novo apareceu).
        if (is_main() && L.optimum_ms > 0 && rootDepth >= 4) {
            const Move best = rootMoves[0].pv[0];
            bestMoveChanges *= 0.5;
            if (lastBest.is_ok() && best != lastBest) bestMoveChanges += 1.0;
            same = best == lastBest ? same+1 : 0;
            lastBest = best;
            const Value sc = rootMoves[0].score;
            double falling = 1.0;
            if (lastScore != VALUE_NONE && std::abs(sc) < VALUE_TB_WIN - MAX_PLY
                && std::abs(lastScore) < VALUE_TB_WIN - MAX_PLY)
                falling = std::clamp(1.0 + double(lastScore - sc) / Tune::tmFallDiv, 0.6, 1.8);
            lastScore = sc;
            const double instability = 1.0 + Tune::tmInstab / 100.0 * bestMoveChanges;
            if (engine->elapsed_ms() >= int64_t(double(L.optimum_ms) * instability * falling
                  * (same >= 3 ? 1.0-Tune::stable/100.0 : 1.0))) break;
        }
        // Lance unico na raiz: nao ha o que pensar.
        if (Tune::cnt && is_main() && L.optimum_ms > 0 && rootDepth >= 6
            && std::abs(rootMoves.front().score) >= VALUE_TB_WIN - MAX_PLY
            && rootMoves.front().score != -VALUE_INFINITE && same >= Tune::cnt) break;
        if (is_main() && rootMoves.size() == 1 && rootDepth >= 4 && L.movetime_ms) break;
    }
    if (is_main()) engine->stop = true;
}

template <Worker::NodeType nt>
Value Worker::search(Stack* ss, Value alpha, Value beta, Depth depth, bool cutNode) {
    constexpr bool PvNode = nt != NonPV;
    constexpr bool rootNode = nt == Root;

    if (depth <= 0) return qsearch<PvNode ? PV : NonPV>(ss, alpha, beta);

    Move pv[PvNode ? MAX_PLY + 1 : 1];
    const Position& pos = ss->pos;

    if (PvNode) {
        (ss + 1)->pv = pv;
        ss->pv[0] = Move::none();
    }
    nodes.store(nodes.load(std::memory_order_relaxed) + 1, std::memory_order_relaxed);
    if (is_main()) check_time();
    if (PvNode && selDepth < ss->ply + 1) selDepth = ss->ply + 1;

    if (!rootNode) {
        if (engine->stop.load(std::memory_order_relaxed)) return VALUE_ZERO;
        if (pos.draw_by_clock() || is_repetition(ss))
            return pos.has_any_move() ? VALUE_DRAW : mated_in(ss->ply);
        if (ss->ply >= MAX_PLY - 2) return evaluate(ss);
        if (pos.count() <= Tablebase::pieces_loaded()) {
            const Value tb = probe_table(ss,depth);
            if (tb != VALUE_NONE) return tb;
        }
        alpha = std::max(mated_in(ss->ply), alpha);
        beta = std::min(mate_in(ss->ply + 1), beta);
        if (alpha >= beta) return alpha;
    }

    // Tabela de transposicao
    const Key key = pos.tt_key();
    bool ttHit;
    TTEntry* tte = TT.probe(key, ttHit);
    // Copia: a busca recursiva (extensao singular) ou outro thread pode reutilizar
    // esta entrada para outra posicao antes de a lermos de novo.
    const TTEntry tt = ttHit ? *tte : TTEntry{};
    const Value ttValue = ttHit ? value_from_tt(tt.value(), ss->ply) : VALUE_NONE;
    const Move ttMove = rootNode ? rootMoves[pvIdx].pv[0] : ttHit ? tt.move() : Move::none();
    const bool ttPv = PvNode || (ttHit && tt.is_pv());
    const Move excluded = ss->excludedMove;

    if (!PvNode && !excluded.is_ok() && ttHit && tt.depth() >= depth && ttValue != VALUE_NONE
        && (tt.bound() & (ttValue >= beta ? BOUND_LOWER : BOUND_UPPER))) {
#ifdef TT_DIAG
        ttDiag.falseCuts += ttDiag.lastFalse;
#endif
        return ttValue;
    }

    // Avaliacao estatica, so em posicoes sem captura obrigatoria (com captura
    // pendente o valor estatico nao significa nada). Fica guardada na TT.
    const bool captureForced = pos.has_capture();
    Value staticEval = VALUE_NONE, eval = VALUE_NONE;
    if (!captureForced) {
        staticEval = (ttHit && tt.eval() != VALUE_NONE) ? tt.eval() : evaluate(ss);
        eval = staticEval + correction(pos);
        if (ttValue != VALUE_NONE && (tt.bound() & (ttValue > eval ? BOUND_LOWER : BOUND_UPPER)))
            eval = ttValue;
    }

    ss->staticEval = excluded.is_ok() ? ss->staticEval : staticEval;
    const bool improving = staticEval != VALUE_NONE && (ss - 2)->staticEval != VALUE_NONE && staticEval > (ss - 2)->staticEval;

    // Reverse futility: posicao tranquila, sem ameaca de captura do adversario,
    // e com folga grande sobre beta: o lado a jogar dificilmente cai abaixo.
    if (!PvNode && !excluded.is_ok() && !captureForced && depth <= Tune::rfpDepth && eval != VALUE_NONE
        && eval - Tune::rfpMargin * depth >= beta && eval < VALUE_MATE_IN_MAX_PLY && beta > VALUE_MATED_IN_MAX_PLY) {
        // (sem lance nenhum a posicao e derrota, nao corte)
        if (!pos.opponent_can_capture() && pos.has_any_move()) return beta + (eval - beta) / 3;
    }

    // Razoring: muito abaixo de alpha em profundidade rasa; confirma pela quiescencia.
    if (!PvNode && !excluded.is_ok() && Tune::razorMargin && !captureForced && depth <= 3 && eval != VALUE_NONE
        && eval + Tune::razorMargin * depth < alpha && std::abs(alpha) < VALUE_TB_WIN - MAX_PLY) {
        const Value v = qsearch<NonPV>(ss, alpha - 1, alpha);
        if (v < alpha) return v;
    }

    // ProbCut pela TT: a tabela ja sabe que esta posicao passa bem acima de beta.
    if (!PvNode && !excluded.is_ok() && Tune::probcutMargin && ttHit && ttValue != VALUE_NONE
        && (tt.bound() & BOUND_LOWER) && tt.depth() >= depth - 3 && ttValue >= beta + Tune::probcutMargin
        && std::abs(beta) < VALUE_TB_WIN - MAX_PLY)
        return beta + Tune::probcutMargin;

    // Corte por busca reduzida (ideia do Scan): uma busca a ~40% da profundidade
    // com beta elevado; se ainda passa, o no inteiro e cortado.
    if (!PvNode && !excluded.is_ok() && Tune::scanCut && depth >= 3 && std::abs(beta) < VALUE_TB_WIN - MAX_PLY) {
        const Value rbeta = beta + Tune::scanCut * depth;
        const Value v = search<NonPV>(ss, rbeta - 1, rbeta, std::max(1, depth * Tune::scanCutPct / 100), !cutNode);
        if (engine->stop.load(std::memory_order_relaxed)) return VALUE_ZERO;
        if (v >= rbeta) return v - Tune::scanCut * depth;
    }

    // Reducao iterativa interna: sem lance da TT, a posicao provavelmente nao e critica.
    if (Tune::iirDepth && !rootNode && !ttMove.is_ok() && depth >= Tune::iirDepth && (PvNode || cutNode))
        depth -= 1;

    MoveList list;
    pos.generate(list);
    if (list.size == 0) return mated_in(ss->ply);

    // Ordenacao: lance da TT, depois capturas que levam damas, promocao,
    // killers e historico.
    const Color us = pos.side, them = ~us;
    int scores[MAX_MOVES];
    for (int i = 0; i < list.size; ++i) {
        const Move& m = list[i];
        if (m == ttMove) scores[i] = 1 << 30;
        else if (m.is_capture()) scores[i] = (1 << 24) + popcount(m.captured & pos.pieces[them][KING]) * 1024 + (pos.is_promotion(m) ? 512 : 0);
        else if (pos.is_promotion(m)) scores[i] = 1 << 28;
        else if (m == ss->killers[0]) scores[i] = 1 << 27;
        else if (m == ss->killers[1]) scores[i] = 1 << 26;
        else if (Tune::reply && ss->ply > 0 && (ss-1)->currentMove.is_ok()
                 && m == replies[(ss-1)->currentMove.from][(ss-1)->currentMove.to]) scores[i] = 1 << 25;
        else if (Tune::killers && (m == (ss-2)->killers[0] || m == (ss-2)->killers[1]))
            scores[i] = 1 << 25;
        else scores[i] = history[us][m.from][m.to]
                         + (Tune::contWeight ? cont_score(ss, m) * Tune::contWeight / 100 : 0);
    }

    Value bestValue = -VALUE_INFINITE;
    Move bestMove = Move::none();
    Move quietsSearched[64];
    int quietCount = 0, moveCount = 0;

    for (int i = 0; i < list.size; ++i) {
        int b = i;
        for (int j = i + 1; j < list.size; ++j) if (scores[j] > scores[b]) b = j;
        std::swap(list[i], list[b]);
        std::swap(scores[i], scores[b]);
        const Move m = list[i];

        if (rootNode && std::find(rootMoves.begin() + pvIdx, rootMoves.end(), m) == rootMoves.end()) continue;
        if (m == excluded) continue;
        ++moveCount;

        // Extensoes (iguais a engine anterior): promocao e lance unico,
        // este limitado a duas vezes por caminho.
        int extension = pos.is_promotion(m) ? 1 : 0;
        Stack* next = ss + 1;
        next->forcedExt = ss->forcedExt;
        next->doubleExt = ss->doubleExt;
        if (list.size == 1 && ss->forcedExt < Tune::forced) { extension = 1; next->forcedExt++; }

        // Extensao singular: o lance da TT e muito melhor que todos os outros?
        // Busca reduzida sem ele, abaixo de ttValue - margem. Se nada chega la,
        // o lance e singular e ganha um nivel; se ate as alternativas passam de
        // beta, o no e cortado (multi-cut).
        if (!rootNode && m == ttMove && !excluded.is_ok() && extension == 0 && depth >= Tune::seDepth
            && list.size > 1 && ttValue != VALUE_NONE && std::abs(ttValue) < VALUE_TB_WIN - MAX_PLY
            && (tt.bound() & BOUND_LOWER) && tt.depth() >= depth - 3 && ss->ply < 2 * rootDepth) {
            const Value sBeta = ttValue - Tune::seMargin * depth / 100;
            ss->excludedMove = m;
            const Value v = search<NonPV>(ss, sBeta - 1, sBeta, (depth - 1) / 2, cutNode);
            ss->excludedMove = Move::none();
            if (v < sBeta) {
                extension = 1;
                // Extensao dupla: singular por margem enorme (fora de nos PV,
                // no maximo 6 por caminho).
                if (Tune::seDouble && !PvNode && v < sBeta - Tune::seDouble && ss->doubleExt < 6) {
                    extension = 2;
                    next->doubleExt = ss->doubleExt + 1;
                }
            }
            else if (sBeta >= beta) return sBeta;
            else if (Tune::negext && !PvNode && !m.is_capture() && ttValue >= beta)
                extension = -Tune::negext;
        }
        const Depth newDepth = depth - 1 + extension;

        next->pos = pos.after(m);

        // Poda em profundidade rasa (lances tranquilos depois do primeiro). Nunca
        // poda lances que oferecem captura: sao o inicio dos golpes.
        if (!rootNode && moveCount > 1 && bestValue > VALUE_MATED_IN_MAX_PLY && !m.is_capture() && extension == 0
            && !pos.is_promotion(m) && !next->pos.has_capture()) {
            const int lmrDepth = std::max(newDepth - LMR.r[std::min(depth, 63)][std::min(moveCount, 63)], 0);
            if (Tune::futMargin && eval != VALUE_NONE && lmrDepth <= 6
                && eval + Tune::futBase + Tune::futMargin * lmrDepth <= alpha)
                continue;
            // Poda por contagem de lances (LMP do Stockfish).
            if (Tune::lmpBase && depth <= 8 && moveCount >= (Tune::lmpBase + depth * depth) / (2 - improving))
                continue;
            if (Tune::histPrune && lmrDepth <= 4 && history[us][m.from][m.to] < -Tune::histPrune * depth)
                continue;
        }
        TT.prefetch(next->pos.tt_key());
        next->accReady = false;
        ss->currentMove = m;
        ss->contKey = ((pos.pieces[us][KING] >> m.from) & 1 ? 32 : 0) + m.to;

        Value value = -VALUE_INFINITE;
        // LMR: lances tranquilos tardios sao pesquisados com profundidade
        // reduzida; se superarem alpha, nova pesquisa na profundidade cheia.
        // Nao reduz capturas, promocoes/extensoes nem lances que obrigam o
        // adversario a capturar (sacrificios: inicio das combinacoes).
        if (depth >= Tune::lmrMinDepth && moveCount > 1 + int(rootNode) && !m.is_capture() && extension == 0
            && (Tune::offer || !next->pos.has_capture())) {
            int r = LMR.r[std::min(depth, 63)][std::min(moveCount, 63)];
            r += cutNode;
            if (Tune::damp && !PvNode && cutNode && !ttPv && depth >= 5 && moveCount >= 4)
                r += Tune::damp;
            r -= ttPv;
            if (Tune::malus && !PvNode && !ttPv && !improving && staticEval != VALUE_NONE)
                r += Tune::malus;
            if (m == ss->killers[0] || m == ss->killers[1]) r -= 1;
            const int stat = history[us][m.from][m.to] + (Tune::contWeight ? cont_score(ss, m) * Tune::contWeight / 100 : 0);
            r -= std::clamp(stat / Tune::lmrHistDiv, -2, 2);
            if (Tune::extra && !rootNode && !PvNode && cutNode && moveCount >= 3)
                r += Tune::extra;
            if (Tune::offer && Tune::offer < 3 && next->pos.has_capture()) {
                if (Tune::offer == 1) r = std::min(1, r-1);
                if (Tune::offer == 2) r -= 1;
            }
            // O nó de quiescência resolve toda captura obrigatória.
            const bool shallow = Tune::floorAt && !PvNode && !ttPv && !excluded.is_ok()
                && moveCount >= Tune::floorAt && depth <= 5 && stat <= 0
                && (!Tune::quietOnly || !next->pos.has_capture());
            const Depth d = std::clamp(newDepth - r, shallow ? 0 : 1, newDepth);
            value = -search<NonPV>(next, -(alpha + 1), -alpha, d, true);
            if (value > alpha && d < newDepth)
                value = -search<NonPV>(next, -(alpha + 1), -alpha, newDepth, !cutNode);
            // A busca acima continua obrigatória quando a estimativa supera alfa.
        } else if (!PvNode || moveCount > 1)
            value = -search<NonPV>(next, -(alpha + 1), -alpha, newDepth, !cutNode);
        if (PvNode && (moveCount == 1 || (value > alpha && (rootNode || value < beta)))) {
            next->pv = pv;
            pv[0] = Move::none();
            value = -search<PV>(next, -beta, -alpha, newDepth, false);
        }

        if (engine->stop.load(std::memory_order_relaxed)) return VALUE_ZERO;

        if (rootNode) {
            RootMove& rm = *std::find(rootMoves.begin(), rootMoves.end(), m);
            if (moveCount == 1 || value > alpha) {
                rm.score = value;
                rm.selDepth = selDepth;
                rm.pv.resize(1);
                for (Move* p = next->pv; p->is_ok(); ++p) rm.pv.push_back(*p);
            } else
                rm.score = -VALUE_INFINITE;
        }

        if (value > bestValue) {
            bestValue = value;
            if (value > alpha) {
                bestMove = m;
                if (PvNode && !rootNode) update_pv(ss->pv, m, next->pv);
                if (value >= beta) break;
                alpha = value;
            }
        }
        if (!m.is_capture() && m != bestMove && quietCount < 64) quietsSearched[quietCount++] = m;
    }

    // Busca de singularidade sem nenhum lance alem do excluido.
    if (moveCount == 0) return excluded.is_ok() ? alpha : mated_in(ss->ply);

    if (bestValue >= beta && !bestMove.is_capture())
        update_quiet_stats(ss, pos, bestMove, quietsSearched, quietCount, depth);

    // Historico de correcao: aprende so com resultados que dizem algo sobre a
    // avaliacao (como na Stockfish): falhou abaixo dela, ou um lance tranquilo
    // superou-a. Nada de capturas, finais decididos ou busca de singularidade.
    if (!excluded.is_ok() && staticEval != VALUE_NONE && !bestMove.is_capture()
        && std::abs(bestValue) < VALUE_TB_WIN - MAX_PLY) {
        const Value corrected = staticEval + correction(pos);
        if ((bestValue < corrected && bestValue < beta) || (bestValue > corrected && bestMove.is_ok()))
            update_correction(pos, bestValue, staticEval, depth);
    }

    if (!(rootNode && pvIdx) && !excluded.is_ok())
        tte->save(key, value_to_tt(bestValue, ss->ply), ttPv,
                  bestValue >= beta ? BOUND_LOWER : PvNode && bestMove.is_ok() ? BOUND_EXACT : BOUND_UPPER,
                  depth, bestMove, staticEval, TT.generation());
    return bestValue;
}

// Quiescencia: em damas a captura e obrigatoria, entao nao ha "stand pat"
// quando existe captura; sem captura, a posicao e avaliada.
template <Worker::NodeType nt>
Value Worker::qsearch(Stack* ss, Value alpha, Value beta, int qply) {
    constexpr bool PvNode = nt == PV;
    Move pv[PvNode ? MAX_PLY + 1 : 1];
    if (PvNode) {
        (ss + 1)->pv = pv;
        ss->pv[0] = Move::none();
    }
    nodes.store(nodes.load(std::memory_order_relaxed) + 1, std::memory_order_relaxed);
    if (is_main()) check_time();
    if (engine->stop.load(std::memory_order_relaxed)) return VALUE_ZERO;
    if (PvNode && selDepth < ss->ply + 1) selDepth = ss->ply + 1;

    const Position& pos = ss->pos;
    if (pos.draw_by_clock() || is_repetition(ss))
        return pos.has_any_move() ? VALUE_DRAW : mated_in(ss->ply);
    if (ss->ply >= MAX_PLY - 2) return evaluate(ss);
    if (pos.count() <= Tablebase::pieces_loaded()) {
        const Value tb = probe_table(ss,0);
        if (tb != VALUE_NONE) return tb;
    }

    if (Tune::horizon && !PvNode && (qply == 0 || Tune::horizon == 2)) {
        bool hit = false;
        const TTEntry* entry = TT.probe(pos.tt_key(),hit);
        if (hit && entry->depth() > 0) {
            const Value known = value_from_tt(entry->value(), ss->ply);
            if (known != VALUE_NONE && std::abs(known) < VALUE_TB_WIN - MAX_PLY &&
                (entry->bound() & (known >= beta ? BOUND_LOWER : BOUND_UPPER))) return known;
        }
    }
    if (!pos.has_capture()) {
        if (!pos.has_any_move()) return mated_in(ss->ply);
        // Ameaca (ideia do Scan): se o adversario tem captura, a nota estatica
        // nao e confiavel; busca mais um lance completo.
        if (Tune::qsThreat && qply == 0 && pos.opponent_can_capture())
            return search<nt>(ss, alpha, beta, 1, false);
        const Value standPat = evaluate(ss) + correction(pos);
        // Ofertas de troca (ideia do Scan): sem damas e sem ameaca, tambem olha os
        // lances de peao que obrigam o adversario a capturar.
        if (!Tune::qsSacs || qply != 0 || standPat >= beta || (pos.pieces[WHITE][KING] | pos.pieces[BLACK][KING])
            || pos.opponent_can_capture())
            return standPat;
        Value best = standPat;
        if (best > alpha) alpha = best;
        MoveList quiet;
        pos.generate(quiet);
        for (int i = 0; i < quiet.size; ++i) {
            const Move m = quiet[i];
            Stack* next = ss + 1;
            next->pos = pos.after(m);
            if (!next->pos.has_capture()) continue;
            next->forcedExt = ss->forcedExt;
            next->doubleExt = ss->doubleExt;
            next->accReady = false;
            ss->currentMove = m;
            const Value value = -qsearch<nt>(next, -beta, -alpha, qply + 1);
            if (engine->stop.load(std::memory_order_relaxed)) return VALUE_ZERO;
            if (value > best) {
                best = value;
                if (value > alpha) {
                    if (PvNode) update_pv(ss->pv, m, next->pv);
                    if (value >= beta) break;
                    alpha = value;
                }
            }
        }
        return best;
    }

    MoveList list;
    pos.generate(list);
    const Color them = ~pos.side;
    int scores[MAX_MOVES];
    for (int i = 0; i < list.size; ++i)
        scores[i] = popcount(list[i].captured & pos.pieces[them][KING]) * 2 + pos.is_promotion(list[i]);

    Value bestValue = -VALUE_INFINITE;
    for (int i = 0; i < list.size; ++i) {
        int b = i;
        for (int j = i + 1; j < list.size; ++j) if (scores[j] > scores[b]) b = j;
        std::swap(list[i], list[b]);
        std::swap(scores[i], scores[b]);
        const Move m = list[i];

        Stack* next = ss + 1;
        next->pos = pos.after(m);
        next->forcedExt = ss->forcedExt;
        next->doubleExt = ss->doubleExt;
        next->accReady = false;
        ss->currentMove = m;
        const Value value = -qsearch<nt>(next, -beta, -alpha, qply + 1);
        if (engine->stop.load(std::memory_order_relaxed)) return VALUE_ZERO;

        if (value > bestValue) {
            bestValue = value;
            if (value > alpha) {
                if (PvNode) update_pv(ss->pv, m, next->pv);
                if (value >= beta) break;
                alpha = value;
            }
        }
    }
    return bestValue;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------
Engine::Engine() { set_threads(1); }
Engine::~Engine() = default;

void Engine::set_threads(int n) {
    n = std::clamp(n, 1, 256);
    workers.clear();
    for (int i = 0; i < n; ++i) workers.push_back(std::make_unique<Worker>(i));
}

void Engine::new_game() {
    TT.clear();
    for (auto& w : workers) w->new_game();
}

uint64_t Engine::table_hits() const {
    uint64_t hits = 0;
    for (auto& w : workers) hits += w->tbHits.load(std::memory_order_relaxed);
    return hits;
}

uint64_t Engine::nodes_searched() const {
    uint64_t n = 0;
    for (auto& w : workers) n += w->nodes.load(std::memory_order_relaxed);
    return n;
}

int64_t Engine::elapsed_ms() const {
    return std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - start).count();
}

Move Engine::go(const Position& root, const std::vector<std::pair<Position, int>>& counts,
                const Limits& lim, const Reporter& report) {
    start = std::chrono::steady_clock::now();
    limits = lim;
    reporter = report;
    stop = false;

    // Posicoes da partida que ainda podem se repetir: mesmas pedras da raiz
    // (lance de pedra e captura sao irreversiveis).
    prior.clear();
    int rootCount = 0;
    for (const auto& [p, c] : counts) {
        if (p.key == root.key) rootCount = c;
        if (p.pieces[WHITE][MAN] == root.pieces[WHITE][MAN] && p.pieces[BLACK][MAN] == root.pieces[BLACK][MAN]
            && popcount(p.kings()) == popcount(root.kings()))
            prior.push_back({p.key, c});
    }

    repeatedHistory = std::any_of(prior.begin(),prior.end(),[](const PriorPosition& p){return p.count >= 2;});
    MoveList list;
    root.generate(list);
    if (list.size == 0 || !root.by_color(~root.side) || root.draw_by_clock() || rootCount >= 3)
        return Move::none();

    // Uma raiz STB4 fechada não precisa repetir a mesma consulta a
    // cada profundidade. Compare TODOS os lances, inclusive no MultiPV.
    if (root.count()==6 && tbProbeLimit>=6 && Tablebase::pieces_loaded()==6 && !repeatedHistory) {
        const auto expected = Tablebase::probe(root);
        RootMoves exact;
        int hits = 1;
        for (const auto& m : list) {
            const auto child = root.after(m);
            Value score;
            if (!child.has_any_move()) score = mate_in(1);
            else if (child.draw_by_clock()) score = VALUE_DRAW;
            else {
                const auto v = tb_value(child,1);
                if (v == VALUE_NONE) break;
                ++hits;
                score = -v;
            }
            exact.emplace_back(m);
            exact.back().score = score;
            exact.back().selDepth = 1;
        }
        if (exact.size()==size_t(list.size)) {
            std::stable_sort(exact.begin(),exact.end());
            const auto best = exact.front().score;
            const auto result = best>0 ? Tablebase::Result::WIN :
                                best<0 ? Tablebase::Result::LOSS : Tablebase::Result::DRAW;
            if (expected.result == result) {
                bestScore = best;
                for (auto& w : workers) { w->nodes = 0; w->tbHits = 0; }
                workers.front()->nodes = 1+list.size;
                workers.front()->tbHits = hits;
                if (reporter) {
                    IterationInfo info;
                    info.depth = info.selDepth = 1;
                    info.nodes = 1+list.size;
                    info.tbHits = hits;
                    info.time_ms = elapsed_ms();
                    info.threads = 1;
                    info.rootMoves = &exact;
                    info.root = &root;
                    info.multipv = std::min(limits.multipv,list.size);
                    reporter(info);
                    info.final = true;
                    reporter(info);
                }
                return exact.front().pv.front();
            }
        }
    }
    TT.new_search();
    for (auto& w : workers) {
        w->nodes = 0;
        w->tbHits = 0;
        w->rootPos = root;
        w->prior = &prior;
        w->rootMoves.clear();
        for (const Move& m : list) w->rootMoves.emplace_back(m);
        w->age_history();
    }

    std::vector<std::thread> helpers;
    for (size_t i = 1; i < workers.size(); ++i)
        helpers.emplace_back([this, i] { workers[i]->iterative_deepening(); });
    workers[0]->iterative_deepening();
    stop = true;
    for (auto& t : helpers) t.join();

    Worker& main = *workers[0];
    if (reporter) {
        IterationInfo info;
        info.depth = main.completedDepth;
        info.nodes = nodes_searched();
        info.tbHits = table_hits();
        info.time_ms = elapsed_ms();
        info.threads = threads();
        info.hashfull = TT.hashfull();
        info.rootMoves = &main.rootMoves;
        info.root = &main.rootPos;
        info.multipv = std::min<int>(limits.multipv, int(main.rootMoves.size()));
        info.final = true;
        reporter(info);
    }
    bestScore = main.rootMoves[0].display_score();
    return main.rootMoves[0].pv[0];
}

template Value Worker::search<Worker::Root>(Stack*, Value, Value, Depth, bool);

}  // namespace Soberana::Search
