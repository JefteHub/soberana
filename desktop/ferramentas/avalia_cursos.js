'use strict';
// Avaliação da Soberana 3 em cada posição dos cursos, das brancas. Do fim de cada linha para o começo, com a memória mantida.
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process'), R = require('../ui/regras');
const D = path.join(__dirname, 'cursos'), E = path.join(__dirname, '../engine'), linhas = [], cps = {};
for (const f of fs.readdirSync(D).filter((x) => /^[a-z0-9]+\.json$/.test(x) && x !== 'avaliacoes.json' && x !== 'conferencia.json')) (function anda(n, pos, l) {
  const k = Object.keys(n); if (!k.length) linhas.push([...l, pos]);
  for (const t of k) anda(n[t], R.aplica(pos, R.acha(pos, t)), [...l, pos]);
})(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')).arvore, R.inicial(), []);
async function trabalha() {
  const env = { ...process.env }; delete env.SOBERANA_NNUE_FILE;
  const p = spawn(path.join(E, 's3/soberana.exe'), { cwd: E, env, stdio: ['pipe', 'pipe', 'ignore'] }); let r = '', cb;
  p.stdout.on('data', (d) => { r += d; let i; while ((i = r.indexOf('\n')) >= 0) { cb?.(r.slice(0, i).trim()); r = r.slice(i + 1); } });
  p.stdin.write('uci\nsetoption name Threads value 1\nsetoption name Hash value 64\n');
  while (linhas.length) for (const pos of linhas.shift().reverse()) {
    const k = R.fen(pos); if (k in cps || !R.lances(pos).length) continue; cps[k] = 0;
    cps[k] = await new Promise((ok) => { let v = 0; const t = setTimeout(() => p.stdin.write('stop\n'), 500);
      cb = (x) => { if (x.startsWith('bestmove')) { clearTimeout(t); cb = null; return ok(v * pos.vez); } const m = / score (cp|mate) (-?\d+)(?!.*bound)/.exec(x); if (m) v = m[1] === 'mate' ? (+m[2] > 0 ? 21000 - 2 * m[2] : -21000 - 2 * m[2]) : +m[2]; };
      p.stdin.write(`position fen ${k}\ngo\n`); });
  }
  p.stdin.write('quit\n');
}
Promise.all(Array.from({ length: 8 }, trabalha)).then(() => { fs.writeFileSync(path.join(D, 'avaliacoes.json'), JSON.stringify(cps)); console.log(Object.keys(cps).length, 'posições'); });
