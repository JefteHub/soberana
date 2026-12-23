// Busca: aprofundamento iterativo, PVS fail-soft, quiescencia de capturas
// obrigatorias, TT compartilhada e Lazy SMP.
#pragma once
#include "evaluate.h"
#include "position.h"
#include "tt.h"
#include <atomic>
#include <chrono>
#include <functional>
#include <memory>
#include <string>
#include <vector>

namespace Soberana::Search {

struct Limits {
    int depth = MAX_DEPTH;
    int64_t movetime_ms = 0;  // 0 = sem limite de tempo
    // Gestao de tempo: > 0 = tempo ideal; movetime_ms passa a ser o teto. A
    // busca para antes quando o lance e estavel e vai alem quando e instavel.
    int64_t optimum_ms = 0;
    uint64_t nodes = 0;       // 0 = sem limite de nos
    int multipv = 1;
    std::atomic<bool>* external_stop = nullptr;
};

struct PriorPosition {
    Key key;
    int count;
};

struct RootMove {
    explicit RootMove(Move m) : pv(1, m) {}
    bool operator==(const Move& m) const { return pv[0] == m; }
    bool operator<(const RootMove& o) const {
        return o.score != score ? o.score < score : o.previousScore < previousScore;
    }
    Value display_score() const { return score != -VALUE_INFINITE ? score : previousScore; }

    Value score = -VALUE_INFINITE;
    Value previousScore = -VALUE_INFINITE;
    int selDepth = 0;
    std::vector<Move> pv;
};
using RootMoves = std::vector<RootMove>;

struct Stack {
    Move* pv = nullptr;
    int ply = 0;
    int forcedExt = 0;
    int doubleExt = 0;   // extensoes duplas no caminho (limitadas)
    Move currentMove;
    Move excludedMove;   // busca de singularidade: lance excluido
    Value staticEval = VALUE_NONE;  // para 'improving'
    int contKey = -1;    // lance feito a partir deste no: 32*dama + destino (historico de continuacao)
    Move killers[2];
    Position pos;
    Eval::Accumulator* acc = nullptr;
    bool accReady = false;  // acumulador da NNUE ja calculado para `pos`?
};

struct IterationInfo {
    int depth = 0, selDepth = 0, threads = 1, hashfull = 0;
    uint64_t nodes = 0, tbHits = 0;
    int64_t time_ms = 0;
    bool final = false;
    const RootMoves* rootMoves = nullptr;
    const Position* root = nullptr;
    int multipv = 1;
};
using Reporter = std::function<void(const IterationInfo&)>;

class Worker {
public:
    explicit Worker(int index) : idx(index) {}
    void clear();
    void new_game();
    void age_history();
    void iterative_deepening();

    int idx;
    Move replies[32][32]{};
    std::atomic<uint64_t> nodes{0}, tbHits{0};
    Position rootPos;
    RootMoves rootMoves;
    const std::vector<PriorPosition>* prior = nullptr;
    int completedDepth = 0;

private:
    enum NodeType { NonPV, PV, Root };
    template <NodeType nt> Value search(Stack* ss, Value alpha, Value beta, Depth depth, bool cutNode);
    template <NodeType nt> Value qsearch(Stack* ss, Value alpha, Value beta, int qply = 0);
    Value evaluate(Stack* ss);
    bool is_repetition(const Stack* ss) const;
    bool can_repeat(const Stack* ss) const;
    Value probe_table(const Stack* ss, Depth depth);
    Value correction(const Position& pos) const;
    void update_correction(const Position& pos, Value bestValue, Value staticEval, Depth depth);
    int cont_score(const Stack* ss, Move m) const;
    void check_time();
    void update_quiet_stats(Stack* ss, const Position& pos, Move best, const Move* quiets, int quietCount, Depth depth);

    bool is_main() const { return idx == 0; }

    int selDepth = 0, pvIdx = 0, rootDepth = 0;
    uint32_t callsCnt = 0;
    int history[COLOR_NB][SQUARE_NB][SQUARE_NB]{};
    // Historico de correcao: erro medio da avaliacao estatica por estrutura de pedras.
    static constexpr int CORR_SIZE = 16384, CORR_GRAIN = 16;
    int corrHist[COLOR_NB][CORR_SIZE]{};
    // Historico de continuacao: [lance anterior (32*dama + destino)][origem][destino].
    int contHist[64][SQUARE_NB][SQUARE_NB]{};
    Stack stack[MAX_PLY + 10];
    // Fora da pilha: a busca anda por ela (repeticao) sem pular 2 KB por ply.
    Eval::Accumulator accs[MAX_PLY + 10];
};

class Engine {
public:
    Engine();
    ~Engine();
    void set_threads(int n);
    int threads() const { return int(workers.size()); }
    void new_game();

    // Busca bloqueante. `counts` traz posicoes ja ocorridas na partida (com a raiz).
    // Retorna o melhor lance (ou nenhum, se a partida terminou na raiz).
    Move go(const Position& root, const std::vector<std::pair<Position, int>>& counts,
            const Limits& limits, const Reporter& report);

    // Usado pelos workers
    std::atomic<bool> stop{false};
    Limits limits;
    bool repeatedHistory = false;
    int tbProbeDepth = 0;
    int tbProbeLimit = 6;
    uint64_t table_hits() const;
    std::chrono::steady_clock::time_point start;
    uint64_t nodes_searched() const;
    int64_t elapsed_ms() const;
    Reporter reporter;
    Value bestScore = VALUE_NONE;  // escore do lance escolhido (lado a jogar)

private:
    std::vector<std::unique_ptr<Worker>> workers;
    std::vector<PriorPosition> prior;
};

extern Engine* engine;

// Escore no formato do protocolo do site: mate = +-99999 ajustado pelo ply.
int protocol_score(Value v);
Value tb_value(const Position& pos, int ply);

// Parametros da busca ajustaveis em tempo de execucao (SPSA). Os padroes sao
// os valores atuais; "tune <nome> <valor>" no protocolo JSON ou a variavel
// SOBERANA_TUNE="nome=valor,..." os alteram.
namespace Tune {
struct Param { const char* name; int* value; int min, max; };
extern int aspDelta, rfpMargin, rfpDepth, lmrBase, lmrDiv, lmrHistDiv, lmrMinDepth, histBonusMul;
// Tecnicas novas (desligadas por padrao ate passarem no SPRT):
// corrWeight 0 = sem historico de correcao; seDepth 64 = sem extensao singular;
// contWeight 0 = sem historico de continuacao.
extern int corrWeight, seDepth, seMargin, contWeight, seDouble;
// Lote Stockfish 2 (0 = desligado): razoring, ProbCut pela TT, reducao
// iterativa interna, futilidade no laco e poda por historico.
extern int razorMargin, probcutMargin, iirDepth, futBase, futMargin, histPrune;
// Gestao de tempo: peso das trocas de melhor lance (%) e divisor da queda de nota.
extern int tmInstab, tmFallDiv, qsThreat, scanCut, scanCutPct, qsSacs, lmpBase;
const std::vector<Param>& params();
bool set(const std::string& name, int value);
void init_from_env();
}  // namespace Tune

}  // namespace Soberana::Search
