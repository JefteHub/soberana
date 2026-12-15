// node ferramentas/gera_partidas.js <pasta com .ndjson do Lidraughts> [pasta com .txt do PlayOK]  ->  ui/partidas/banco.txt
// Uma partida por linha, da mais nova para a mais velha, com os campos separados por tabulação:
// fonte+código, brancas, pretas, pontos, pontos, resultado (1 brancas, 2 pretas, 0 empate), fim, relógio, valendo, data, duração (s), FEN, lances.
// Cada lance é um caractere: 40 + a posição dele na lista de Regras.lances. Se a ordem dessa lista mudar, gere de novo.
const fs = require('fs'), path = require('path'), R = require('../ui/regras'), { codifica } = require('../ui/partidas');
const [, , lid, pok] = process.argv, linhas = [], vistos = new Set(); let fora = 0;
const FIM = { resign: 'd', outoftime: 't', timeout: 't', draw: 'e', mate: 'm' };
const limpa = (t) => String(t || '?').replace(/[\t\n]/g, ' ');
function poe(g) {
  if (vistos.has(g.id)) return; vistos.add(g.id);
  const p = g.fen ? R.deFen(g.fen) : R.inicial(), ini = p && R.fen(p) === R.fen(R.inicial()), s = p && codifica(p, g.lances);
  if (!s || s.length < 8) { fora++; return; }
  linhas.push([g.data, [g.id, limpa(g.b), limpa(g.p), g.rb || '', g.rp || '', g.res, g.fim, g.rel, g.vale, Math.round(g.data / 1000).toString(36), g.dur, ini ? '' : R.fen(p), s].join('\t')]);
}
for (const f of fs.readdirSync(lid).filter((f) => f.endsWith('.ndjson'))) for (const l of fs.readFileSync(path.join(lid, f), 'utf8').split('\n')) {
  if (!l) continue; const g = JSON.parse(l); if (g.variant !== 'brazilian' || g.status === 'noStart' || !g.moves) continue;
  const { white: b, black: p } = g.players;
  poe({ id: 'L' + g.id, b: b.user?.name || 'Anônimo', p: p.user?.name || 'Anônimo', rb: b.rating, rp: p.rating, res: g.winner === 'white' ? 1 : g.winner === 'black' ? 2 : 0, fim: FIM[g.status] || '', rel: g.clock ? g.clock.initial + '+' + g.clock.increment : '', vale: g.rated ? 1 : 0, data: g.createdAt, dur: Math.round((g.lastMoveAt - g.createdAt) / 1000), fen: g.initialFen, lances: g.moves.split(' ') });
}
if (pok) for (const f of fs.readdirSync(pok).filter((f) => f.endsWith('.txt'))) {
  const t = fs.readFileSync(path.join(pok, f), 'utf8'), c = Object.fromEntries([...t.matchAll(/\[(\w+) "([^"]*)"\]/g)].map((x) => [x[1], x[2]]));
  if (!/PlayOK/i.test(c.Site || '')) { fora++; continue; }
  const ls = t.replace(/\[[^\]]*\]/g, ' ').match(/[a-h][1-8](?:[-x][a-h][1-8])+/g);
  if (!ls) { fora++; continue; }
  poe({ id: 'P' + f.replace(/\D/g, ''), b: c.White, p: c.Black, rb: +c.WhiteElo, rp: +c.BlackElo, res: c.Result === '1-0' ? 1 : c.Result === '0-1' ? 2 : 0, fim: '', rel: c.TimeControl, vale: 1, data: Date.parse(c.Date.replace(/\./g, '-') + 'T' + (c.Time || '00:00:00') + 'Z'), dur: '', fen: c.FEN, lances: ls });
}
linhas.sort((a, b) => b[0] - a[0]);
const d = path.join(__dirname, '../ui/partidas'); fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(d, 'banco.txt'), linhas.map((x) => x[1]).join('\n'));
console.log(linhas.length, 'partidas,', linhas.filter((x) => x[1][0] === 'P').length, 'do PlayOK,', fora, 'descartadas');
