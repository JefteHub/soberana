// node ferramentas/precalcula.js [segundos nas 8 primeiras posições] [segundos depois da resposta das pretas]
// Pode ser interrompido: cada posição é salva ao terminar, e as que já tiveram esse tempo são puladas.
const fs = require('fs'), path = require('path'), R = require('../ui/regras'), Motor = require('../ui/motor');
const cwd = path.resolve(__dirname, '../engine'), arquivo = path.resolve(__dirname, '../ui/analises.json');
const filho = require('child_process').spawn(path.join(cwd, 'soberana.exe'), [], { cwd,
  env: { ...process.env, SOBERANA_NNUE_FILE: path.join(cwd, 'soberana.snn3'), SOBERANA_TB_DIR: path.join(cwd, 'tb') } });
require('os').setPriority(filho.pid, 19); // só usa o que o PC tiver de sobra
const motor = new Motor(), [t1, t2] = [+process.argv[2] || 20, +process.argv[3] || 0];
motor.invoke = (_, { texto }) => filho.stdin.write(texto + '\n');
require('readline').createInterface({ input: filho.stdout }).on('line', (l) => motor.recebe(l));

function posicoes() {
  const p0 = R.inicial(), l = [[[], p0, t1]], r = [];
  for (const m of R.lances(p0)) {
    const p = R.aplica(p0, m); l.push([[R.nota(m)], p, t1]);
    if (t2) for (const x of R.lances(p)) r.push([[R.nota(m), R.nota(x)], R.aplica(p, x), t2]);
  }
  return l.concat(r);
}
async function gera() {
  await new Promise((ok) => { motor.uciok = ok; motor.envia('uci'); });
  motor.ligado = true;
  await motor.opcao('Threads', 6);
  await motor.opcao('Hash', 1024);
  const dados = fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo)) : {}, todas = posicoes();
  for (const [i, [lances, pos, s]] of todas.entries()) {
    const chave = lances.join(' '), ms = 1000 * s, multi = Math.min(3, R.lances(pos).length);
    if (dados[chave]?.ms >= ms) continue;
    let linhas;
    await motor.busca({ lances, vez: pos.vez }, { go: 'depth 75', ms, multi: 3, limpa: true, aoInfo(b) {
      const l = b.linhas.filter(Boolean);
      if (l.length === multi && l.every((x) => x.d === l[0].d)) linhas = l.slice();
    } });
    if (!linhas || new Set(linhas.map((l) => l.pv[0])).size !== multi) throw Error('Busca incompleta: ' + chave);
    for (const l of linhas) { let p = pos; for (const t of l.pv) p = R.aplica(p, R.acha(p, t)); }
    if (!(dados[chave]?.linhas[0].d > linhas[0].d)) dados[chave] = { linhas, multi, ms }; else dados[chave].ms = ms;
    fs.writeFileSync(arquivo + '.novo', JSON.stringify(dados)); fs.renameSync(arquivo + '.novo', arquivo);
    console.log(`${i + 1}/${todas.length}`, chave || 'inicial', 'prof.', dados[chave].linhas[0].d, 'nota', dados[chave].linhas[0].cp);
  }
}
gera().finally(() => filho.stdin.end('quit\n'));
