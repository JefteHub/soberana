// Soberana — protocolo.
//
// Protocolo JSON (compativel com web/native_engine.py e training/native_worker.py):
//   search <wm> <wk> <bm> <bk> <lado> <halfmoves> <draw_clock> <depth> <ms> <threads> <multipv> <n>
//          seguido de n linhas "<wm> <wk> <bm> <bk> <lado> <ocorrencias>"
//   legal <posicao> | perft <posicao> <depth> | nneval <posicao> <halfmoves>
//   ping | personality a p b pos | newgame | bench [depth] | quit
// Subconjunto UCI para GUIs: uci, isready, setoption, ucinewgame, position, go, stop.
#include "evaluate.h"
#include "position.h"
#include "search.h"
#include "tablebase.h"
#include "tt.h"
#include <algorithm>
#include <cstdio>
#include <filesystem>
#if __has_include("embedded_net.h")
#include "embedded_net.h"
#define SOBERANA_HAS_EMBEDDED_NET 1
#endif
#include <fstream>
#include <cstdlib>
#include <random>
#include <iostream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

using namespace Soberana;

namespace {

constexpr const char* ENGINE_NAME = "Soberana 3";

bool read_position(std::istream& in, Position& p) {
    long long w[4];
    int side;
    if (!(in >> w[0] >> w[1] >> w[2] >> w[3] >> side) || side < 0 || side > 1) return false;
    p = Position{};
    p.pieces[WHITE][MAN] = Bitboard(w[0]);
    p.pieces[WHITE][KING] = Bitboard(w[1]);
    p.pieces[BLACK][MAN] = Bitboard(w[2]);
    p.pieces[BLACK][KING] = Bitboard(w[3]);
    p.side = Color(side);
    p.compute_key();
    Bitboard seen = 0;
    for (auto& c : p.pieces) for (Bitboard b : c) { if (seen & b) return false; seen |= b; }
    return true;
}

void print_move_json(std::ostream& out, const Position& pos, const Move& m) {
    uint8_t path[34];
    int n = pos.move_path(m, path);
    out << "{\"path\":[";
    for (int i = 0; i < n; ++i) { if (i) out << ','; out << int(path[i]); }
    out << "],\"captured\":" << m.captured << '}';
}

uint64_t perft(const Position& p, int depth) {
    MoveList l;
    p.generate(l);
    if (depth <= 1) return depth == 1 ? uint64_t(l.size) : 1;
    uint64_t n = 0;
    for (const Move& m : l) n += perft(p.after(m), depth - 1);
    return n;
}

// Posicoes do bench: 34 posicoes reais de PlayOK (plies 12/24/36), inicial e finais.
struct BenchPos { uint32_t wm, wk, bm, bk; int side; };
const BenchPos BENCH[] = {
    {4293918720u, 0u, 4095u, 0u, 0},
    {2119172096u, 0u, 43559u, 0u, 0}, {1282473984u, 0u, 273057u, 0u, 0}, {1213726720u, 0u, 2121857u, 0u, 0},
    {3704750080u, 0u, 530591u, 0u, 0}, {3428188160u, 0u, 571417u, 0u, 0}, {3222405120u, 0u, 67111688u, 0u, 0},
    {3713269760u, 0u, 2656725u, 0u, 0}, {3428057088u, 0u, 568836u, 0u, 0}, {2227441664u, 0u, 3706368u, 0u, 0},
    {3744727040u, 0u, 596207u, 0u, 0}, {1516634368u, 0u, 531559u, 0u, 0}, {241442832u, 0u, 579619u, 0u, 0},
    {3682140160u, 0u, 8403919u, 0u, 0}, {3512205312u, 0u, 2122509u, 0u, 0}, {2251292672u, 0u, 12960u, 0u, 0},
    {4249354240u, 0u, 167071u, 0u, 0}, {2569674752u, 0u, 3576u, 0u, 0}, {2422808576u, 0u, 23640u, 0u, 0},
    {3748659200u, 0u, 309407u, 0u, 0}, {3631218688u, 0u, 11436u, 0u, 0}, {2228355072u, 0u, 2124424u, 0u, 0},
    {3999535104u, 0u, 11518u, 0u, 0}, {3773173760u, 0u, 1084090u, 0u, 0}, {677777408u, 0u, 68160058u, 0u, 0},
    {4068278272u, 0u, 15311u, 0u, 0}, {3507521536u, 0u, 2114503u, 536870912u, 0}, {4279238656u, 0u, 279262u, 0u, 0},
    {3497263104u, 0u, 9998u, 0u, 0}, {1162088448u, 0u, 9896u, 0u, 0}, {3614703616u, 0u, 526839u, 0u, 0},
    {3579052032u, 0u, 559399u, 0u, 0}, {3295936512u, 0u, 571906u, 0u, 0}, {3696230400u, 0u, 25544u, 0u, 0},
    {3238789120u, 0u, 70848u, 0u, 0},
};
const char* BENCH_FEN[] = {
    "W:WKc7:Bh8,a5", "W:Wc3,e3:Bd6,c5", "W:We7,b2:Bc7,g7,a5", "W:Wa1,e1,g1:Bg7,d6,g3",
    "W:WKe5,a3,h2,a1:Bf8,c5,g5,h4", "B:WKa1,Kc3:BKh8,g7", "W:WKb2,Kd4,f4:BKg7,c7",
};

std::string json_record(const Search::IterationInfo& info) {
    std::ostringstream out;
    const uint64_t nps = info.time_ms > 0 ? info.nodes * 1000 / uint64_t(info.time_ms) : info.nodes;
    out << "{\"depth\":" << info.depth << ",\"seldepth\":" << info.selDepth << ",\"nodes\":" << info.nodes
        << ",\"time_ms\":" << info.time_ms << ",\"threads\":" << info.threads << ",\"lines\":[";
    for (int i = 0; i < info.multipv; ++i) {
        const auto& rm = (*info.rootMoves)[i];
        if (i) out << ',';
        out << "{\"score\":" << Search::protocol_score(rm.display_score()) << ",\"move\":";
        print_move_json(out, *info.root, rm.pv[0]);
        out << ",\"pv\":[";
        Position p = *info.root;
        for (size_t j = 0; j < rm.pv.size(); ++j) {
            if (j) out << ',';
            print_move_json(out, p, rm.pv[j]);
            p = p.after(rm.pv[j]);
        }
        out << "]}";
    }
    out << "],\"stats\":{\"engine\":\"" << ENGINE_NAME << "\",\"nps\":" << nps << ",\"hashfull\":" << info.hashfull
        << ",\"tbhits\":" << info.tbHits << ",\"hash_mb\":" << TT.size_mb() << "}}";
    return out.str();
}

std::string uci_info(const Search::IterationInfo& info) {
    std::ostringstream out;
    const uint64_t nps = info.time_ms > 0 ? info.nodes * 1000 / uint64_t(info.time_ms) : info.nodes;
    for (int i = 0; i < info.multipv; ++i) {
        const auto& rm = (*info.rootMoves)[i];
        if (i) out << '\n';
        Value v = rm.display_score();
        out << "info depth " << info.depth << " seldepth " << info.selDepth << " multipv " << i + 1 << " score ";
        if (std::abs(v) >= VALUE_MATE_IN_MAX_PLY)
            out << "mate " << (v > 0 ? (VALUE_MATE - v + 1) / 2 : -(VALUE_MATE + v) / 2);
        else
            out << "cp " << v;
        out << " nodes " << info.nodes << " tbhits " << info.tbHits << " nps " << nps << " hashfull " << info.hashfull << " time " << info.time_ms
            << " pv";
        Position p = *info.root;
        for (const Move& m : rm.pv) { out << ' ' << p.move_string(m); p = p.after(m); }
    }
    return out.str();
}

void bench(int depth) {
    uint64_t nodes = 0;
    const auto start = std::chrono::steady_clock::now();
    std::vector<Position> positions;
    for (const auto& b : BENCH) {
        Position p;
        p.pieces[WHITE][MAN] = b.wm; p.pieces[WHITE][KING] = b.wk;
        p.pieces[BLACK][MAN] = b.bm; p.pieces[BLACK][KING] = b.bk;
        p.side = Color(b.side);
        p.compute_key();
        positions.push_back(p);
    }
    for (const char* fen : BENCH_FEN) positions.push_back(Position::from_fen(fen));
    Search::engine->set_threads(1);
    for (const Position& p : positions) {
        Search::engine->new_game();
        Search::Limits limits;
        limits.depth = depth;
        Search::engine->go(p, {{p, 1}}, limits, nullptr);
        nodes += Search::engine->nodes_searched();
    }
    const auto ms = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - start).count();
    std::cerr << "===========================\n"
              << "Positions      : " << positions.size() << "\n"
              << "Depth          : " << depth << "\n"
              << "Total time (ms): " << ms << "\n"
              << "Nodes searched : " << nodes << "\n"
              << "Nodes/second   : " << (ms ? nodes * 1000 / uint64_t(ms) : nodes) << std::endl;
    std::cout << "Nodes searched: " << nodes << std::endl;
#ifdef TT_DIAG
    std::cerr << "TT probes " << ttDiag.probes << " hits " << ttDiag.hits << " falsos " << ttDiag.falseHits
              << " cortes falsos " << ttDiag.falseCuts << std::endl;
#endif
}

}  // namespace

// ---------------------------------------------------------------------------
// Geracao de dados para a NNUE: autojogo com nos fixos.
// Registro de 20 bytes; escore e resultado na perspectiva das brancas.
// ---------------------------------------------------------------------------
#pragma pack(push, 1)
struct DataRecord {
    uint32_t wm, wk, bm, bk;
    uint8_t side;
    uint8_t result;  // 0 = pretas vencem, 1 = empate, 2 = brancas vencem
    int16_t score;
};
#pragma pack(pop)
static_assert(sizeof(DataRecord) == 20, "DataRecord deve ter 20 bytes");

void datagen(const std::string& path, int games, uint64_t nodes, uint64_t seed, int randomPlies) {
    std::mt19937_64 rng(seed);
    FILE* out = std::fopen(path.c_str(), "ab");
    if (!out) { std::cerr << "nao foi possivel abrir " << path << std::endl; return; }
    Search::Engine& engine = *Search::engine;
    engine.set_threads(1);
    uint64_t positions = 0, decisive = 0, drawn = 0;
    const auto start = std::chrono::steady_clock::now();
    std::vector<DataRecord> recs;

    // SOBERANA_DATAGEN_STARTS: arquivo com posicoes iniciais ("wm wk bm bk lado"
    // por linha), por exemplo de partidas reais. Cada partida sorteia uma e
    // aplica os lances aleatorios a partir dela.
    std::vector<Position> starts;
    if (const char* sf = std::getenv("SOBERANA_DATAGEN_STARTS")) {
        std::ifstream in(sf);
        Position p;
        while (read_position(in, p)) starts.push_back(p);
        std::cerr << "posicoes iniciais: " << starts.size() << std::endl;
    }

    for (int g = 0; g < games; ++g) {
        engine.new_game();
        Position pos = starts.empty() ? Position::startpos() : starts[rng() % starts.size()];
        std::vector<std::pair<Position, int>> hist{{pos, 1}};
        auto add = [&](const Position& p) {
            for (auto& [q, c] : hist) if (q.key == p.key) { ++c; return c; }
            hist.push_back({p, 1});
            return 1;
        };
        bool ok = true;
        const int rp = randomPlies + int(rng() % 3);
        for (int i = 0; i < rp && ok; ++i) {
            MoveList l;
            pos.generate(l);
            if (!l.size) { ok = false; break; }
            pos = pos.after(l[int(rng() % uint64_t(l.size))]);
            hist.clear();  // lances aleatorios nao contam para repeticao
            hist.push_back({pos, 1});
        }
        if (!ok) continue;

        recs.clear();
        std::vector<int16_t> clocks;  // contagem de empate em cada posicao gravada
        bool byClock = false;
        int result = -1, streak = 0;
        for (int ply = 0; ply < 600; ++ply) {
            MoveList l;
            pos.generate(l);
            if (!l.size) { result = pos.side == WHITE ? 0 : 2; break; }
            int reps = 0;
            for (auto& [q, c] : hist) if (q.key == pos.key) reps = c;
            if (pos.draw_by_clock()) { result = 1; byClock = true; break; }
            if (reps >= 3) { result = 1; break; }
            // Final coberto pela tablebase: resultado exato encerra a partida.
            if (pos.count() <= Tablebase::pieces_loaded() &&
                std::none_of(hist.begin(), hist.end(), [&](const auto& h) {
                    return h.second>=2 && h.first.pieces[WHITE][MAN]==pos.pieces[WHITE][MAN]
                        && h.first.pieces[BLACK][MAN]==pos.pieces[BLACK][MAN]
                        && h.first.count()==pos.count();
                })) {
                const Tablebase::Probe tb = Tablebase::probe(pos);
                if (tb.result == Tablebase::Result::DRAW) { result = 1; break; }
                if (tb.result != Tablebase::Result::NONE) {
                    const bool stmWins = tb.result == Tablebase::Result::WIN;
                    result = (stmWins == (pos.side == WHITE)) ? 2 : 0;
                    break;
                }
            }

            Search::Limits limits;
            limits.nodes = nodes;
            Move m = engine.go(pos, hist, limits, nullptr);
            if (!m.is_ok()) { result = 1; break; }
            const Value v = engine.bestScore;
            const Value white = pos.side == WHITE ? v : -v;

            // Sem captura pendente e sem mate. Posicoes com a contagem de empate
            // correndo ficam: o relogio so decide o rotulo quando a partida termina
            // pela contagem, e esse trecho e cortado no fim (abaixo).
            if (!l[0].is_capture() && std::abs(v) < VALUE_TB_WIN - MAX_PLY) {
                recs.push_back({pos.pieces[WHITE][MAN], pos.pieces[WHITE][KING], pos.pieces[BLACK][MAN],
                                pos.pieces[BLACK][KING], uint8_t(pos.side), 0, int16_t(std::clamp(white, -32000, 32000))});
                clocks.push_back(pos.draw_clock);
            }

            // Adjudicacao: vantagem decisiva sustentada.
            // (sempre do mesmo lado: sinais alternados nao sao vantagem de ninguem)
            streak = white >= 1500 ? std::max(streak, 0) + 1 : white <= -1500 ? std::min(streak, 0) - 1 : 0;
            if (std::abs(streak) >= 8) { result = white > 0 ? 2 : 0; break; }

            pos = pos.after(m);
            add(pos);
        }
        if (result < 0) result = 1;
        // Empate decidido pela contagem: o rotulo do trecho em que ela correu vem
        // do relogio, que a rede nao ve. Corta desde a ultima vez que ela zerou.
        if (byClock) {
            size_t keep = recs.size();
            while (keep > 0 && clocks[keep - 1] > 0) --keep;
            if (keep > 0) --keep;  // a posicao em que a contagem comecou
            recs.resize(keep);
        }
        (result == 1 ? drawn : decisive)++;
        for (auto& r : recs) r.result = uint8_t(result);
        std::fwrite(recs.data(), sizeof(DataRecord), recs.size(), out);
        positions += recs.size();
        if ((g + 1) % 50 == 0) {
            std::fflush(out);
            const double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - start).count();
            std::cerr << "jogos " << g + 1 << " posicoes " << positions << " (" << int(positions / s) << "/s) decisivos "
                      << decisive << " empates " << drawn << std::endl;
        }
    }
    std::fclose(out);
}

int main(int argc, char** argv) {
    std::ios_base::sync_with_stdio(false);
    Position::init();
    Search::Engine engine;
    Search::engine = &engine;

    size_t hash_mb = 64;
    if (const char* h = std::getenv("SOBERANA_HASH_MB")) hash_mb = size_t(std::max(1, std::atoi(h)));
    TT.resize(hash_mb);
    // Rede: SOBERANA_NNUE_FILE (vazia = sem rede); senao a rede embutida no executavel.
    if (const char* nn = std::getenv("SOBERANA_NNUE_FILE")) {
        if (*nn && !Eval::load_nnue(nn)) { std::cerr << "Invalid NNUE file\n"; return 2; }
    }
#ifdef SOBERANA_HAS_EMBEDDED_NET
    else if (!Eval::load_nnue_memory(EMBEDDED_NET, EMBEDDED_NET_SIZE)) { std::cerr << "rede embutida invalida\n"; return 2; }
#endif

    Search::Tune::init_from_env();
    // SOBERANA_NODES: limite fixo de nos por lance no protocolo JSON (testes
    // independentes da carga da maquina, como o SPSA).
    static const uint64_t fixedNodes = [] { const char* e = std::getenv("SOBERANA_NODES"); return e ? std::strtoull(e, nullptr, 10) : 0ull; }();

    if (argc > 1 && std::string(argv[1]) == "tbgen") {
        // tbgen <diretorio> <pecas> <threads>
        if (argc < 5) { std::cerr << "uso: tbgen <diretorio> <pecas> <threads>\n"; return 2; }
        return Tablebase::generate(argv[2], std::atoi(argv[3]), std::atoi(argv[4])) ? 0 : 1;
    }
    if (const char* tb = std::getenv("SOBERANA_TB_DIR")) {
        const char* n = std::getenv("SOBERANA_TB_PIECES");
        if (*tb && !Tablebase::load(tb, n ? std::atoi(n) : 6)) std::cerr << "tablebase nao carregada\n";
    } else {
        // Sem a variavel: a pasta "tb" ao lado do executavel (ou na pasta atual), se existir.
        std::error_code ec;
        for (const auto& dir : {std::filesystem::path(argv[0]).parent_path() / "tb", std::filesystem::path("tb")})
            if (!dir.empty() && std::filesystem::is_directory(dir, ec)) { Tablebase::load(dir.string(), 6); break; }
    }
    if (argc > 1 && std::string(argv[1]) == "datagen") {
        // datagen <arquivo> <jogos> <nos> <semente> [lances_aleatorios]
        if (argc < 6) { std::cerr << "uso: datagen <arquivo> <jogos> <nos> <semente> [aleatorios]\n"; return 2; }
        datagen(argv[2], std::atoi(argv[3]), std::strtoull(argv[4], nullptr, 10), std::strtoull(argv[5], nullptr, 10),
                argc > 6 ? std::atoi(argv[6]) : 8);
        return 0;
    }
    if (argc > 1 && std::string(argv[1]) == "bench") {
        bench(argc > 2 ? std::atoi(argv[2]) : 11);
        return 0;
    }

    // Estado UCI
    Position uci_pos = Position::startpos();
    std::vector<std::pair<Position, int>> uci_history{{uci_pos, 1}};
    int uci_threads = 1, uci_multipv = 1;
    std::thread uci_thread;
    std::atomic<bool> uci_stop{false};
    auto stop_uci = [&] {
        if (uci_thread.joinable()) { uci_stop = true; uci_thread.join(); uci_stop = false; }
    };
    auto add_history = [&](const Position& p) {
        for (auto& [q, c] : uci_history) if (q.key == p.key) { ++c; return; }
        uci_history.push_back({p, 1});
    };

    std::string token;
    long long pendingMaxMs = 0;
    int pendingKm[2] = {0, 0};
    while (std::cin >> token) {
        if (token == "search") {
            stop_uci();
            Position root;
            int depth, threads, multipv, count;
            long long time_ms;
            int halfmoves, draw_clock;
            if (!read_position(std::cin, root)
                || !(std::cin >> halfmoves >> draw_clock >> depth >> time_ms >> threads >> multipv >> count)
                || count < 0 || count > 10000 || depth < 1 || depth > MAX_DEPTH || time_ms < 1 || time_ms > 3600000
                || multipv < 1 || multipv > 32)
                return 2;
            root.halfmoves = int16_t(halfmoves);
            root.draw_clock = int16_t(draw_clock);
            for (int c : {WHITE, BLACK}) { root.king_moves[c] = uint8_t(std::clamp(pendingKm[c], 0, 255)); pendingKm[c] = 0; }
            std::vector<std::pair<Position, int>> counts;
            for (int i = 0; i < count; ++i) {
                Position p;
                int n;
                if (!read_position(std::cin, p) || !(std::cin >> n) || n < 1) return 2;
                counts.push_back({p, n});
            }
            if (threads != engine.threads()) engine.set_threads(std::clamp(threads, 1, 256));
            Search::Limits limits;
            limits.depth = depth;
            limits.movetime_ms = time_ms;
            if (pendingMaxMs > 0) { limits.optimum_ms = time_ms; limits.movetime_ms = std::max<long long>(pendingMaxMs, time_ms); }
            pendingMaxMs = 0;
            if (fixedNodes) { limits.nodes = fixedNodes; limits.movetime_ms = 0; }
            limits.multipv = multipv;
            Move printed = Move::none();
            bool any = false;
            engine.go(root, counts, limits, [&](const Search::IterationInfo& info) {
                const Move best = (*info.rootMoves)[0].pv[0];
                if (info.final && any && best == printed) return;
                std::cout << json_record(info) << std::endl;
                printed = best;
                any = true;
            });
        } else if (token == "tune") {
            // tune <nome> <valor>  |  tune list
            std::string name;
            std::cin >> name;
            if (name == "list") {
                std::cout << "{\"params\":[";
                bool first = true;
                for (const auto& p : Search::Tune::params()) {
                    std::cout << (first ? "" : ",") << "{\"name\":\"" << p.name << "\",\"value\":" << *p.value
                              << ",\"min\":" << p.min << ",\"max\":" << p.max << "}";
                    first = false;
                }
                std::cout << "]}" << std::endl;
            } else {
                int v;
                std::cin >> v;
                if (!Search::Tune::set(name, v)) std::cerr << "parametro desconhecido: " << name << std::endl;
            }
        } else if (token == "tm") {
            // tm <teto_ms>: a proxima busca usa gestao de tempo (o <ms> do search
            // vira o tempo ideal e este valor o teto).
            std::cin >> pendingMaxMs;
        } else if (token == "kmoves") {
            // kmoves <brancas> <pretas>: contadores da regra da grande diagonal para a proxima busca.
            std::cin >> pendingKm[0] >> pendingKm[1];
        } else if (token == "ping") {
            std::cout << "{\"pong\":1}" << std::endl;
        } else if (token == "newgame") {
            engine.new_game();
        } else if (token == "legal") {
            Position p;
            if (!read_position(std::cin, p)) return 2;
            MoveList l;
            p.generate(l);
            std::cout << "{\"eval\":" << Eval::evaluate(p) << ",\"moves\":[";
            for (int i = 0; i < l.size; ++i) { if (i) std::cout << ','; print_move_json(std::cout, p, l[i]); }
            std::cout << "]}" << std::endl;
        } else if (token == "perft") {
            Position p;
            int depth;
            if (!read_position(std::cin, p) || !(std::cin >> depth) || depth < 0 || depth > 14) return 2;
            std::cout << perft(p, depth) << std::endl;
        } else if (token == "nneval") {
            Position p;
            int halfmoves;
            if (!read_position(std::cin, p) || !(std::cin >> halfmoves)) return 2;
            p.halfmoves = int16_t(halfmoves);
            std::cout << "{\"neural\":" << (Eval::nnue_enabled() ? "true" : "false") << ",\"score\":" << Eval::evaluate(p)
                      << "}" << std::endl;
        } else if (token == "tbprobe") {
            Position p;
            int clock;
            if (!read_position(std::cin, p) || !(std::cin >> clock)) return 2;
            if (clock < 0 || clock > 32767) return 2;
            p.draw_clock = int16_t(clock);
            for (int c : {WHITE, BLACK}) { p.king_moves[c] = uint8_t(std::clamp(pendingKm[c],0,255)); pendingKm[c] = 0; }
            const Tablebase::Probe r = Tablebase::probe(p);
            const char* names[] = {"none", "win", "loss", "draw"};
            std::cout << "{\"result\":\"" << names[int(r.result)] << "\",\"margin\":" << r.margin << ",\"dtw\":" << r.dtw << "}" << std::endl;
        } else if (token == "personality") {
            int a, pr, b, po;
            if (std::cin >> a >> pr >> b >> po) Eval::set_personality(a, pr, b, po);
            std::cout << "{\"personality\":true}" << std::endl;
        } else if (token == "tbinfo") {
            std::cout << "{\"format\":" << Tablebase::format() << ",\"pieces\":" << Tablebase::pieces_loaded() << ",\"enabled\":"
                      << (Tablebase::pieces_loaded() ? "true" : "false") << "}" << std::endl;
        } else if (token == "bench") {
            std::string line;
            std::getline(std::cin, line);
            std::istringstream ls(line);
            int d = 11;
            ls >> d;
            bench(d);
        } else if (token == "uci") {
            std::cout << "id name " << ENGINE_NAME << "\nid author Soberana\n"
                      << "option name Hash type spin default 64 min 1 max 65536\n"
                      << "option name Threads type spin default 1 min 1 max 256\n"
                      << "option name MultiPV type spin default 1 min 1 max 32\n"
                      << "option name EvalFile type string default <embutida>\n"
                      << "option name TablebaseProbeDepth type spin default 0 min 0 max 64\n"
                      << "option name TablebaseProbeLimit type spin default 6 min 0 max 6\n"
                      << "option name TablebasePath type string default tb\n"
                      << "uciok" << std::endl;
        } else if (token == "isready") {
            std::cout << "readyok" << std::endl;
        } else if (token == "setoption") {
            std::string line;
            std::getline(std::cin, line);
            std::istringstream ls(line);
            std::string w, name, value;
            ls >> w >> name >> w >> value;
            stop_uci();
            int v = std::atoi(value.c_str());
            if (name == "Hash") TT.resize(size_t(std::max(1, v)));
            else if (name == "Threads") uci_threads = std::clamp(v, 1, 256);
            else if (name == "MultiPV") uci_multipv = std::clamp(v, 1, 32);
            else if (name == "EvalFile") {
                std::string path = value, rest;
                while (ls >> rest) path += " " + rest;  // caminhos com espacos
                if (!Eval::load_nnue(path)) std::cout << "info string rede nao carregada: " << path << std::endl;
            } else if (name == "TablebaseProbeDepth") {
                engine.tbProbeDepth = std::clamp(v,0,64);
                TT.clear();
            } else if (name == "TablebaseProbeLimit") {
                engine.tbProbeLimit = std::clamp(v,0,Tablebase::MAX_PIECES);
                TT.clear();
            } else if (name == "TablebasePath") {
                TT.clear();
                std::string path = value, rest;
                while (ls >> rest) path += " " + rest;
                if (!Tablebase::load(path, 6)) std::cout << "info string tablebase nao carregada: " << path << std::endl;
            }
        } else if (token == "ucinewgame") {
            stop_uci();
            engine.new_game();
        } else if (token == "position") {
            stop_uci();
            std::string line;
            std::getline(std::cin, line);
            std::istringstream ls(line);
            std::string kind, word;
            ls >> kind;
            if (kind == "startpos") {
                uci_pos = Position::startpos();
                ls >> word;
            } else if (kind == "fen") {
                std::string fen;
                while (ls >> word && word != "moves") fen += (fen.empty() ? "" : " ") + word;
                uci_pos = Position::from_fen(fen);
            }
            uci_history = {{uci_pos, 1}};
            if (word == "moves")
                while (ls >> word) {
                    Move m;
                    if (!uci_pos.parse_move(word, m)) break;
                    uci_pos = uci_pos.after(m);
                    add_history(uci_pos);
                }
        } else if (token == "go") {
            stop_uci();
            std::string line;
            std::getline(std::cin, line);
            std::istringstream ls(line);
            Search::Limits limits;
            limits.multipv = uci_multipv;
            long long wtime = 0, btime = 0, winc = 0, binc = 0, movestogo = 0;
            std::string w;
            while (ls >> w) {
                if (w == "depth") ls >> limits.depth;
                else if (w == "movetime") ls >> limits.movetime_ms;
                else if (w == "nodes") ls >> limits.nodes;
                else if (w == "wtime") ls >> wtime;
                else if (w == "btime") ls >> btime;
                else if (w == "winc") ls >> winc;
                else if (w == "binc") ls >> binc;
                else if (w == "movestogo") ls >> movestogo;
            }
            const long long mytime = uci_pos.side == WHITE ? wtime : btime;
            const long long myinc = uci_pos.side == WHITE ? winc : binc;
            if (mytime > 0) {
                const long long mtg = movestogo > 0 ? std::min<long long>(movestogo, 40) : 30;
                limits.movetime_ms = std::max<long long>(10, std::min(mytime / mtg + myinc * 3 / 4, mytime / 2));
            }
            if (mytime > 0 && mytime <= 1000 && myinc == 0 && movestogo == 0 &&
                Tablebase::pieces_loaded() == 6 && engine.tbProbeLimit == 6) {
                const int n = uci_pos.count();
                if (n <= 6 || mytime < 85) limits.movetime_ms = 1;
                else if (mytime < 230) limits.movetime_ms = std::max(1LL,(mytime-45)/27);
                else {
                    const auto soft = std::max(1LL,(long long)((mytime-130)/(1.5*std::max(9,n-7))));
                    limits.optimum_ms = soft;
                    limits.movetime_ms = std::min(3*soft,(mytime-130)/5);
                }
            }
            if (uci_threads != engine.threads()) engine.set_threads(uci_threads);
            limits.external_stop = &uci_stop;
            uci_thread = std::thread([&engine, limits, &uci_pos, &uci_history] {
                const Position root = uci_pos;
                Move best = engine.go(root, uci_history, limits, [](const Search::IterationInfo& info) {
                    if (!info.final) std::cout << uci_info(info) << std::endl;
                });
                std::cout << "bestmove " << (best.is_ok() ? root.move_string(best) : "none") << std::endl;
            });
        } else if (token == "stop") {
            stop_uci();
        } else if (token == "quit") {
            break;
        } else {
            std::string rest;
            std::getline(std::cin, rest);
        }
    }
    stop_uci();
    return 0;
}
