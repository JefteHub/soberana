// Estatistica de abertura das partidas reais (ui/livro.json): posicao -> [lance, brancas, empates, pretas].
// uso: node gera_livro.js <pasta com ndjson> [lances=20] [minimo=15]
const fs = require('fs'), path = require('path'), rl = require('readline'), R = require('../ui/regras.js');
const [dir, MAX = 20, MIN = 15] = process.argv.slice(2), L = new Map(), vistos = new Set(), INI = R.chave(R.inicial());
(async () => {
  let n = 0, ruins = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.ndjson'))) for await (const l of rl.createInterface({ input: fs.createReadStream(path.join(dir, f)) })) {
    if (!l.trim()) continue;
    const g = JSON.parse(l); if (vistos.has(g.id) || !g.moves || g.variant !== 'brazilian') continue;
    if (g.initialFen) { const p = R.deFen(g.initialFen); if (!p || R.chave(p) !== INI) continue; }
    vistos.add(g.id); n++;
    const r = g.winner === 'white' ? 0 : g.winner === 'black' ? 2 : 1, tk = g.moves.split(' '); let pos = R.inicial();
    for (let i = 0, k = 0; k < MAX && i < tk.length; k++) {
      let t = tk[i++], m = R.acha(pos, t);
      while (!m && t.includes('x') && i < tk.length && tk[i].split('x')[0] === t.split('x').pop()) { t += 'x' + tk[i++].split('x').slice(1).join('x'); m = R.acha(pos, t); }
      if (!m) { if (i < tk.length) ruins++; break; }
      const c = R.chave(pos).replace(/,/g, ''), s = R.nota(m); let e = L.get(c); if (!e) L.set(c, e = {});
      (e[s] = e[s] || [0, 0, 0])[r]++; pos = R.aplica(pos, m);
    }
  }
  const out = {}; let q = 0;
  for (const [c, e] of L) {
    const v = Object.entries(e).map(([m, x]) => [m, ...x]).sort((a, b) => b[1] + b[2] + b[3] - a[1] - a[2] - a[3]);
    if (v.reduce((s, x) => s + x[1] + x[2] + x[3], 0) >= MIN) { out[c] = v.slice(0, 6); q++; }
  }
  fs.writeFileSync(path.join(__dirname, '../ui/livro.json'), JSON.stringify(out));
  console.log(`${n} partidas, ${q} posicoes, ${ruins} com lance nao lido`);
})();
