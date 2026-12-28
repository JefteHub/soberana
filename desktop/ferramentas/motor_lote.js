'use strict';
// Avalia muitas posições com a Soberana 3, em 8 processos de baixa prioridade. Usado pelos geradores de teoria e castigos.
const path = require('node:path'), os = require('node:os'), { spawn } = require('node:child_process'), E = path.join(__dirname, '../engine');
class Motor {
  constructor() {
    const env = { ...process.env }; delete env.SOBERANA_NNUE_FILE;
    this.p = spawn(path.join(E, 's3/soberana.exe'), { cwd: E, env, stdio: ['pipe', 'pipe', 'ignore'] }); os.setPriority(this.p.pid, 10);
    let r = ''; this.p.stdout.on('data', (d) => { r += d; let i; while ((i = r.indexOf('\n')) >= 0) { this.cb?.(r.slice(0, i).trim()); r = r.slice(i + 1); } });
    this.p.stdin.write('uci\nsetoption name Threads value 1\nsetoption name Hash value 64\n');
  }
  busca(fen, ms, multi = 1) {
    return new Promise((ok) => {
      const l = [], t = setTimeout(() => this.p.stdin.write('stop\n'), ms);
      this.cb = (x) => {
        if (x.startsWith('bestmove')) { clearTimeout(t); this.cb = null; return ok(l.filter(Boolean)); }
        const m = / score (cp|mate) (-?\d+)(?!.*bound).* pv (.*)/.exec(x); if (!m) return;
        const k = +(/multipv (\d+)/.exec(x)?.[1] || 1), v = +m[2]; l[k - 1] = { cp: m[1] === 'mate' ? (v > 0 ? 20000 : -20000) : v, pv: m[3].split(' ') };
      };
      this.p.stdin.write(`setoption name MultiPV value ${multi}\nposition fen ${fen}\ngo\n`);
    });
  }
}
// fens -> Map(fen -> linhas), notas de quem joga.
async function lote(fens, ms, multi = 1) {
  const f = [...new Set(fens)], o = new Map();
  await Promise.all(Array.from({ length: 8 }, async () => { const e = new Motor(); while (f.length) { const x = f.pop(); o.set(x, await e.busca(x, ms, multi)); } e.p.stdin.write('quit\n'); }));
  return o;
}
module.exports = { lote };
