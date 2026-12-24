// Ajusta o modelo de nível por verossimilhança (ui/nivel_partida.js) com partidas revisadas do Lidraughts.
// Validação separada por jogador: nenhum jogador do teste aparece no treino.
//   node ferramentas/ajusta_nivel.js [amostra.jsonl] [--grava]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const R = require('../ui/regras'), { celula, ritmoPartida, nivelPartida, N_CELULAS } = require('../ui/nivel_partida');
const ui = path.join(__dirname, '../ui'), ler = (n) => fs.readFileSync(path.join(ui, n + '.js'), 'utf8');
const teoria = JSON.parse(ler('teoria').match(/TEORIA = (.*);/)[1]);
const w = require('../ui/wdl')(JSON.parse(ler('escala').match(/WDL3 = modeloWDL\((.*)\);/)[1]));
const decisivo = (cp) => Math.abs(cp) >= 19755;
const valor = (cp, p) => { if (decisivo(cp)) return cp > 0 ? 1 : 0; const a = w.posicao(cp, p); return a.vitoria + a.empate / 2; };
const grupo = (s, n) => parseInt(crypto.createHash('sha1').update(s).digest('hex').slice(0, 6), 16) % n;
const arq = process.argv.find((a, i) => i > 1 && !a.startsWith('--')) || path.join(__dirname, '../fotos/revisao/amostra2.jsonl');

// Mesmas decisões que ui/revisao.js monta: lance forçado não conta; perda em pontos esperados.
const dados = [];
for (const l of fs.readFileSync(arq, 'utf8').split('\n')) {
  if (!l.trim()) continue;
  const g = JSON.parse(l), d = [[], []];
  let p = R.inicial(), s = '';
  for (const [i, t] of g.l.split(' ').entries()) {
    const ls = R.lances(p), k = ls.findIndex((m) => R.nota(m) === t);
    if (k < 0) break;
    s = s !== null && i < 24 ? s + String.fromCharCode(40 + k) : null;
    const q = (g.q[i] || []).filter(Boolean), prox = g.q[i + 1]?.[0], depois = R.aplica(p, ls[k]);
    if (ls.length > 1 && q.length) {
      const topo = q[0][2].split(' ')[0] === t, j = q.find((a) => a[2].split(' ')[0] === t);
      const A = valor(q[0][0], p), B = topo ? A : j && !(prox && decisivo(prox[0])) ? valor(j[0], p) : prox ? valor(-prox[0], depois) : 1;
      const alt = q.map((a) => valor(a[0], p));
      d[i % 2].push({ topo, teoria: s !== null && Object.hasOwn(teoria, s), perda: Math.max(0, A - B), abertura: i < 12,
        meio: i >= 12 && p.p.filter(Boolean).length > 8, folga: alt.length > 1 ? A - alt[1] : null });
    }
    p = depois;
  }
  for (const i of [0, 1]) if (d[i].length >= 8) dados.push({ id: i ? g.p : g.b, y: i ? g.rp : g.rb, d: d[i], tc: ritmoPartida(g.rel) });
}
// Teste: 20% dos jogadores. Validação (para escolher temperatura e suavização): outros 20%.
for (const x of dados) x.parte = [2, 1, 0, 0, 0][grupo(x.id, 5)];
const teste = dados.filter((x) => x.parte === 2), valida = dados.filter((x) => x.parte === 1), treino = dados.filter((x) => x.parte === 0);

const faixas = []; for (let r = 800; r <= 2600; r += 100) faixas.push(r);
function ajusta(base, alfa, sigma) {
  const nb = faixas.length, ritmos = ['bala', 'blitz', 'rapida', 'todos'];
  const conta = Object.fromEntries(ritmos.map((r) => [r, faixas.map(() => new Float64Array(N_CELULAS))]));
  const jogos = Object.fromEntries(ritmos.map((r) => [r, new Float64Array(nb)]));
  for (const x of base) for (let b = 0; b < nb; b++) {
    const k = Math.exp(-(((x.y - faixas[b]) / sigma) ** 2) / 2); if (k < 1e-3) continue;
    for (const r of x.tc ? [x.tc, 'todos'] : ['todos']) { jogos[r][b] += k; for (const dd of x.d) conta[r][b][celula(dd)] += k; }
  }
  const glob = new Float64Array(N_CELULAS); conta.todos.forEach((v) => v.forEach((c, i) => (glob[i] += c)));
  const gs = glob.reduce((a, b) => a + b, 0) + N_CELULAS; const pg = Array.from(glob, (c) => (c + 1) / gs);
  const freq = (v, pai) => { const n = v.reduce((a, b) => a + b, 0); return Array.from(v, (c, i) => (c + alfa * pai[i]) / (n + alfa)); };
  const tab = {}, pTodos = conta.todos.map((v) => freq(v, pg));
  for (const r of ritmos) {
    const pj = r === 'todos' ? pTodos : conta[r].map((v, b) => freq(v, pTodos[b]));
    const nj = jogos[r], tot = nj.reduce((a, b) => a + b, 0) + nb;
    tab[r] = { prior: Array.from(nj, (n) => +Math.log((n + 1) / tot).toFixed(4)), log: pj.map((v) => v.map((p) => +Math.log(p).toFixed(4))) };
  }
  return tab;
}
const tcx = (x) => x.tc && { bala: '60+0', blitz: '300+0', rapida: '900+0' }[x.tc];
// Erro médio por faixa de 200, com o mesmo peso para cada faixa: um modelo que chuta 1800 para todos não pode ganhar.
const erro = (M, base) => { const f = {}; for (const x of base) { const k = Math.min(2400, Math.max(1200, Math.floor(x.y / 200) * 200)); (f[k] ||= []).push(Math.abs(nivelPartida(x.d, tcx(x), M) - x.y)); }
  const v = Object.values(f); return v.reduce((s, a) => s + a.reduce((t, e) => t + e, 0) / a.length, 0) / v.length; };
let melhor = null;
for (const alfa of [20, 100, 400]) for (const sigma of [60, 100, 150]) {
  const tab = ajusta(treino, alfa, sigma);
  for (const temperatura of [.2, .35, .5, .7, 1]) for (const prior of [0, .25, .5, 1]) {
    const M = { faixas, temperatura, prior, tabelas: tab }, e = erro(M, valida);
    if (!melhor || e < melhor.e) melhor = { e, alfa, sigma, temperatura, prior };
  }
}
// Modelo final: treino + validação, com os parâmetros escolhidos.
const M = { faixas, temperatura: melhor.temperatura, prior: melhor.prior, tabelas: ajusta(treino.concat(valida), melhor.alfa, melhor.sigma) };
const media = treino.concat(valida).reduce((s, x) => s + x.y, 0) / (treino.length + valida.length);
const est = (x) => nivelPartida(x.d, tcx(x), M);
const mae = Math.round(teste.reduce((s, x) => s + Math.abs(est(x) - x.y), 0) / teste.length);
const base = Math.round(teste.reduce((s, x) => s + Math.abs(media - x.y), 0) / teste.length);
const corr = (() => { const a = teste.map(est), b = teste.map((x) => x.y), ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
  let sab = 0, saa = 0, sbb = 0; a.forEach((v, i) => { sab += (v - ma) * (b[i] - mb); saa += (v - ma) ** 2; sbb += (b[i] - mb) ** 2; }); return sab / Math.sqrt(saa * sbb); })();
console.log({ lados: dados.length, treino: treino.length, valida: valida.length, teste: teste.length, ...melhor, e: Math.round(melhor.e), erro_medio: mae, chutando_media: base, correlacao: +corr.toFixed(3), por_faixa: Math.round(erro(M, teste)) });
console.log('faixa       n   estimativa_media  erro_medio');
for (let f = 800; f < 2700; f += 200) {
  const g = teste.filter((x) => x.y >= f && x.y < f + 200); if (!g.length) continue;
  console.log(`${f}-${f + 199}`.padEnd(10), String(g.length).padStart(5), String(Math.round(g.reduce((s, x) => s + est(x), 0) / g.length)).padStart(12), String(Math.round(g.reduce((s, x) => s + Math.abs(est(x) - x.y), 0) / g.length)).padStart(12));
}
if (process.argv.includes('--grava')) {
  if (mae >= base) throw Error('Sem ganho sobre a média');
  fs.writeFileSync(path.join(ui, 'modelo_partida.js'), '// Gerado por ferramentas/ajusta_nivel.js\nconst MODELO_PARTIDA = ' +
    JSON.stringify({ ...M, mae, lados: dados.length }) + ';\n');
  console.log('gravado');
}
