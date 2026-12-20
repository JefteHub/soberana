'use strict';
// Estimativa do nível de uma partida por verossimilhança (no estilo do "Intrinsic Performance Rating" de Ken Regan).
// Cada decisão cai numa célula: tamanho da perda × fase × dificuldade (folga entre o 1º e o 2º lance).
// O modelo guarda, para cada faixa de rating, a frequência de cada célula, medida em partidas reais do Lidraughts.
// A estimativa é a média da faixa ponderada pela probabilidade de um jogador daquela faixa produzir as decisões vistas.
// Nenhum nome, rating de perfil ou rating do adversário entra na previsão.
const PERDAS = [.01, .03, .06, .12, .25];
const FOLGAS = [.01, .05];
const N_CELULAS = 6 * 4 * 3 + 4 * 3;
function celula(d) {
  const fase = d.teoria ? 0 : d.abertura ? 1 : d.meio ? 2 : 3;
  const folga = d.folga == null ? 2 : FOLGAS.findIndex((x) => d.folga <= x) < 0 ? 2 : FOLGAS.findIndex((x) => d.folga <= x);
  if (d.topo) return 72 + fase * 3 + folga;
  const p = PERDAS.findIndex((x) => d.perda <= x);
  return ((p < 0 ? 5 : p) * 4 + fase) * 3 + folga;
}
// Ritmo pelo tempo estimado de uma partida de 40 lances, como o Lichess classifica.
function ritmoPartida(tc) {
  const m = /^(\d+)\+(\d+)$/.exec(tc || '');
  if (!m) return null;
  const t = +m[1] + 40 * +m[2];
  return t < 180 ? 'bala' : t < 480 ? 'blitz' : 'rapida';
}
function nivelPartida(decisoes, tc, M = typeof MODELO_PARTIDA !== 'undefined' ? MODELO_PARTIDA : null) {
  // Os modelos antigos de regressão não têm as tabelas de verossimilhança.
  if (!M?.tabelas?.todos || !decisoes || decisoes.length < 8) return null;
  const t = M.tabelas[ritmoPartida(tc)] || M.tabelas.todos;
  const lp = t.prior.map((v) => v * (M.prior ?? 1)); // prior 0: só as decisões; 1: também a distribuição de ratings
  for (const d of decisoes) { const c = celula(d); for (let b = 0; b < lp.length; b++) lp[b] += M.temperatura * t.log[b][c]; }
  const mx = Math.max(...lp); let s = 0, e = 0;
  lp.forEach((v, b) => { const w = Math.exp(v - mx); s += w; e += w * M.faixas[b]; });
  return Math.round(e / s / 50) * 50;
}
if (typeof module !== 'undefined') module.exports = { celula, ritmoPartida, nivelPartida, N_CELULAS };
