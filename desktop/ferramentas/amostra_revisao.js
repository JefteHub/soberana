// Revisa partidas humanas com a mesma busca da tela de revisão (MultiPV 3) e guarda as linhas cruas.
// Serve para ajustar o rating da partida e conferir com que frequência cada selo aparece.
//   node ferramentas/amostra_revisao.js <saida.jsonl> <partidas> <nós> [processos] [semente]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), rl = require('node:readline');
const { spawn } = require('node:child_process');
const R = require('../ui/regras'), P = require('../ui/partidas');
const [saida, total, nos, proc = 6, semente = 7] = process.argv.slice(2).map((x, i) => (i ? +x : x));
let h = semente; const acaso = () => { h = (h * 1103515245 + 12345) % 2147483648; return h / 2147483648; };
const E = path.resolve(__dirname, '../engine'), POR_PESSOA = 12;
// Faixas de rating com o mesmo peso, e no máximo 12 partidas por pessoa.
const faixas = new Map();
for (const l of fs.readFileSync(path.join(__dirname, '../ui/partidas/banco.txt'), 'utf8').split('\n')) {
  const x = l.split('\t');
  if (!x[12] || x[0][0] !== 'L' || x[11] || !+x[3] || !+x[4] || x[8] !== '1' || x[12].trim().length < 24) continue;
  if (Math.abs(x[3] - x[4]) > 400) continue;
  const f = Math.floor((+x[3] + +x[4]) / 200); if (!faixas.has(f)) faixas.set(f, []);
  faixas.get(f).push(x);
}
for (const v of faixas.values()) for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(acaso() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
const usos = new Map(), fila = [];
for (let vazio = false; !vazio && fila.length < total;) {
  vazio = true;
  for (const v of faixas.values()) while (v.length) {
    const x = v.pop(), a = usos.get(x[1]) || 0, b = usos.get(x[2]) || 0;
    if (a >= POR_PESSOA || b >= POR_PESSOA) continue;
    usos.set(x[1], a + 1); usos.set(x[2], b + 1); fila.push(x); vazio = false; break;
  }
}
fila.length = Math.min(fila.length, total);
const feitas = new Set(fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
const falta = fila.filter((x) => !feitas.has(x[0])); let n = 0; const t0 = Date.now();
console.log(`${fila.length} partidas, ${falta.length} a fazer`);
async function trabalha() {
  const p = spawn(path.join(E, 'soberana.exe'), [], { cwd: E, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
    env: { ...process.env, SOBERANA_NNUE_FILE: path.join(E, 'soberana.snn3'), SOBERANA_HASH_MB: '16', SOBERANA_TB_DIR: path.join(E, 'tb'), SOBERANA_TB_PIECES: '4' } });
  os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW);
  let l = [], fim = null;
  rl.createInterface({ input: p.stdout }).on('line', (s) => {
    if (s.startsWith('bestmove')) { const f = fim; fim = null; return f && f(l); }
    if (!s.startsWith('info ') || !s.includes(' pv ') || s.includes('bound')) return;
    const [c, pv] = s.split(' pv '), t = c.split(' '), v = (k) => +t[t.indexOf(k) + 1], i = t.indexOf('score'), x = +t[i + 2];
    l[(t.includes('multipv') ? v('multipv') : 1) - 1] = [t[i + 1] === 'mate' ? (x > 0 ? 21000 - 2 * x : -21000 - 2 * x) : x, v('depth'), pv.trim().split(/\s+/).slice(0, 14).join(' ')];
  });
  const manda = (s) => p.stdin.write(s + '\n');
  manda('uci'); manda('setoption name Threads value 1'); manda('setoption name Hash value 16'); manda('setoption name MultiPV value 3');
  while (falta.length) {
    const x = falta.pop(), g = P.decodifica('', x[12].trim()), txt = g.lances.map(R.nota), q = []; let pos = R.inicial();
    manda('ucinewgame');
    for (let i = 0; i <= txt.length; i++) {
      if (R.lances(pos).length) { l = []; q.push(await new Promise((r) => { fim = r; manda('position startpos' + (i ? ' moves ' + txt.slice(0, i).join(' ') : '')); manda('go nodes ' + nos); })); } else q.push([]);
      if (i < txt.length) pos = R.aplica(pos, g.lances[i]);
    }
    fs.appendFileSync(saida, JSON.stringify({ id: x[0], b: x[1], p: x[2], rb: +x[3], rp: +x[4], res: x[5], fim: x[6], rel: x[7], l: txt.join(' '), q }) + '\n');
    if (++n % 50 === 0) console.log(n, Math.round((Date.now() - t0) / 1000) + 's');
  }
  manda('quit');
}
Promise.all([...Array(proc)].map(trabalha)).then(() => console.log('FIM', n, Math.round((Date.now() - t0) / 1000) + 's'));
