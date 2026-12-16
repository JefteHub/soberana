// node ferramentas/gera_analises.js <engine.exe> <rede> <pasta da base> [posições] [processos] [escala do tempo]
// Analisa as posições mais jogadas do banco de partidas e escreve ui/analises.txt (formato em ui/prontas.js).
// Pode ser interrompido e retomado: cada posição é gravada ao terminar em <dados>/<nome da rede>.txt. Para parar sem perder nada, crie <dados>/PARAR.
// Cada rede tem o seu arquivo, então análises de redes diferentes nunca se misturam.
const fs = require('fs'), path = require('path'), os = require('os');
const R = require('../ui/regras'), Motor = require('../ui/motor'), { codifica } = require('../ui/partidas');
// No Kaggle: "lista <rede> <arquivo> [posições]" escreve o que falta analisar; depois "junta <rede> <arquivos...>" confere e incorpora os resultados.
const modo = ['lista', 'junta'].includes(process.argv[2]) ? process.argv[2] : '';
const [exe, rede, tb, qtd = 5000, procs = 8, escala = 1] = modo ? ['', process.argv[3], process.argv[4], process.argv[5]] : process.argv.slice(2);
const ui = path.resolve(__dirname, '../ui'), dados = path.join(os.homedir(), 'SoberanaData/analises');
const feito = path.join(dados, path.basename(rede) + '.txt'), parar = path.join(dados, 'PARAR');
fs.mkdirSync(dados, { recursive: true });

// As mais jogadas primeiro. Só posições sem damas: nelas a nota não depende dos lances anteriores.
function posicoes() {
  const m = new Map();
  for (const l of fs.readFileSync(path.join(ui, 'partidas/banco.txt'), 'utf8').split('\n')) {
    const c = l.split('\t'); if (!c[12]) continue;
    let p = c[11] ? R.deFen(c[11]) : R.inicial();
    for (const ch of c[12].slice(0, 30)) {
      if (p.p.some((v) => Math.abs(v) === 2)) break;
      const k = R.fen(p); m.set(k, (m.get(k) || 0) + 1);
      const x = R.lances(p)[ch.charCodeAt(0) - 40]; if (!x) break; p = R.aplica(p, x);
    }
  }
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, +qtd).map(([fen], i) => ({ fen, ms: escala * 1000 * (i < 50 ? 300 : i < 1000 ? 90 : 35) }));
}
const prontas = new Map();
const poe = (l) => { const c = l.split('\t'), a = prontas.get(c[0])?.split('\t'); if (!a || +c[2] > +a[2] || (+c[2] === +a[2] && +c[1] > +a[1])) prontas.set(c[0], l); };
if (fs.existsSync(feito)) for (const l of fs.readFileSync(feito, 'utf8').split('\n')) if (l.split('\t').length > 4) poe(l);
const exporta = () => { const f = path.join(ui, 'analises.txt'); fs.writeFileSync(f + '.novo', [...prontas.values()].join('\n')); fs.renameSync(f + '.novo', f); };

async function trabalha(fila, total, t0) {
  const filho = require('child_process').spawn(path.resolve(exe), [], { env: { ...process.env, SOBERANA_NNUE_FILE: rede, SOBERANA_TB_DIR: tb, SOBERANA_TB_PIECES: '6' }, stdio: ['pipe', 'pipe', 'ignore'] });
  os.setPriority(filho.pid, 19);
  const motor = new Motor(); motor.invoke = (_, { texto }) => filho.stdin.write(texto + '\n');
  filho.on('exit', (c) => { if (!motor.fechando) { console.error('A engine fechou sozinha, código', c); process.exit(1); } });
  require('readline').createInterface({ input: filho.stdout }).on('line', (l) => motor.recebe(l));
  await new Promise((ok) => { motor.uciok = ok; motor.envia('uci'); });
  motor.ligado = true; await motor.opcao('Threads', 1); await motor.opcao('Hash', 128);
  for (let x; !fs.existsSync(parar) && (x = fila.shift());) {
    const pos = R.deFen(x.fen), multi = Math.min(3, R.lances(pos).length); let linhas;
    if (!multi) continue;
    await motor.busca({ base: x.fen, lances: [], vez: pos.vez }, { ms: x.ms, multi, limpa: true, aoInfo(b) {
      const l = b.linhas.filter(Boolean); if (l.length === multi && l.every((y) => y.d === l[0].d)) linhas = l.slice();
    } });
    if (!linhas) { console.error('busca incompleta', x.fen); continue; }
    const r = linhaPronta(x.fen, linhas[0].d, x.ms, linhas); if (!r) throw Error('lance ilegal em ' + x.fen);
    poe(r); fs.appendFileSync(feito, r + '\n');
    const n = total - fila.length; if (n % 20 === 0) { exporta(); console.log(`${n}/${total}`, 'prof.', linhas[0].d, ((Date.now() - t0) / 6e4).toFixed(0) + ' min'); }
  }
  motor.fechando = true; filho.stdin.end('quit\n');
}
// Confere cada lance pelas regras antes de aceitar.
function linhaPronta(fen, d, ms, linhas) {
  const pos = R.deFen(fen), multi = Math.min(3, R.lances(pos).length), r = [fen, d, ms];
  if (linhas.length !== multi || new Set(linhas.map((l) => l.pv[0])).size !== multi) return null;
  for (const l of linhas) { const s = codifica(pos, l.pv.slice(0, 24)); if (!s) return null; r.push(l.cp, s); }
  return r.join('\t');
}
if (modo === 'lista') {
  const l = posicoes().filter((x) => R.lances(R.deFen(x.fen)).length && !(+prontas.get(x.fen)?.split('\t')[2] >= x.ms));
  fs.writeFileSync(tb, l.map((x) => `${x.fen}\t${x.ms}\t${Math.min(3, R.lances(R.deFen(x.fen)).length)}`).join('\n') + '\n');
  console.log(l.length, 'posições,', (l.reduce((s, x) => s + x.ms, 0) / 3.6e6).toFixed(1), 'h de processador');
} else if (modo === 'junta') {
  let boas = 0, ruins = 0; const prof = [];
  for (const f of process.argv.slice(4)) for (const t of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!t.trim()) continue; let l; try { const x = JSON.parse(t); l = linhaPronta(x.fen, x.d, x.ms, x.linhas); if (l) prof.push(x.d); } catch { l = null; }
    if (l) { poe(l); fs.appendFileSync(feito, l + '\n'); boas++; } else { ruins++; if (ruins < 4) console.error('recusada:', t.slice(0, 200)); }
  }
  exporta(); prof.sort((a, b) => a - b);
  console.log(boas, 'incorporadas,', ruins, 'recusadas, prontas:', prontas.size, 'profundidade mediana', prof[prof.length >> 1], 'de', prof[0], 'a', prof.at(-1));
} else (async () => {
  const fila = posicoes().filter((x) => !(+prontas.get(x.fen)?.split('\t')[2] >= x.ms)), total = fila.length;
  console.log(total, 'posições a analisar, cerca de', (fila.reduce((s, x) => s + x.ms, 0) / 3.6e6 / procs).toFixed(1), 'h');
  const t0 = Date.now();
  await Promise.all(Array.from({ length: +procs }, () => trabalha(fila, total, t0)));
  exporta(); console.log('prontas:', prontas.size);
})();
