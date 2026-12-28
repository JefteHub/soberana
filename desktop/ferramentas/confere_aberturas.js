'use strict';
// Nota da Soberana 3 (das brancas) no fim de cada abertura com nome. Uso: node ferramentas/gera_aberturas.js; node ferramentas/confere_aberturas.js; node ferramentas/gera_aberturas.js
// As que passam do limite em gera_aberturas.js continuam com nome, mas saem do sorteio.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { spawn } = require('node:child_process'), R = require('../ui/regras'), { ABERTURAS } = require('../ui/aberturas');
const E = path.join(__dirname, '../engine'), fila = ABERTURAS.map((x) => x[1]), notas = {};
async function trabalha() {
  const env = { ...process.env }; delete env.SOBERANA_NNUE_FILE;
  const e = spawn(path.join(E, 's3/soberana.exe'), { cwd: E, env, stdio: ['pipe', 'pipe', 'ignore'] }); os.setPriority(e.pid, 10); let r = '', cp, ok;
  e.stdout.on('data', (d) => { r += d; const l = r.split('\n'); r = l.pop(); for (const x of l) { const m = / score (cp|mate) (-?\d+)(?!.*bound)/.exec(x); if (m) cp = m[1] === 'mate' ? (+m[2] > 0 ? 20000 : -20000) : +m[2]; if (x.startsWith('bestmove')) ok(); } });
  e.stdin.write('uci\nsetoption name Threads value 1\nsetoption name Hash value 64\n');
  while (fila.length) {
    const s = fila.pop(), p = s.split(' ').reduce((q, t) => R.aplica(q, R.acha(q, t)), R.inicial());
    await new Promise((f) => { const t = setTimeout(() => e.stdin.write('stop\n'), 3000); ok = () => { clearTimeout(t); f(); }; e.stdin.write(`position fen ${R.fen(p)}\ngo\n`); });
    notas[s] = cp * p.vez;
  }
  e.stdin.write('quit\n');
}
Promise.all(Array.from({ length: 8 }, trabalha)).then(() => { fs.writeFileSync(path.join(__dirname, 'aberturas_notas.json'), JSON.stringify(notas, null, 1)); console.log(Object.keys(notas).length, 'aberturas'); });
