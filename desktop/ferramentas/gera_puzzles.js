// Converte a saida de soberana/tools/mine_puzzles.py no banco do programa (ui/puzzles/banco.json).
// uso: node gera_puzzles.js <desktop.jsonl>
//      node gera_puzzles.js --previa <SoberanaData> <lotes...>   seleciona e grava só a prévia
//      node gera_puzzles.js --final <SoberanaData> <lotes...>    troca a coleção; os que saem ficam com x:1
const fs = require('fs'), path = require('path'), R = require('../ui/regras.js');
const vistos = new Set(), out = []; let fora = 0;
const filtro = require('./filtra_puzzles');
const final = process.argv[2] === '--final', previa = final || process.argv[2] === '--previa';
const raiz = process.argv[3] || path.join(require('node:os').homedir(), 'SoberanaData');
const entrada = previa ? [path.join(raiz,'puzzles/todos.jsonl'), ...process.argv.slice(4)] : [process.argv[2]];
const brutos = entrada.flatMap(filtro.ler);
const dados = previa ? filtro.selecionar(brutos, filtro.jogadores(raiz, brutos)) : brutos;
// Preserva a prioridade das posições publicadas. Acrescenta golpes rápidos com escolha real.
for (const z of dados.sort((a,b) => Number(a.trivial) - Number(b.trivial))) {
  if (z.trivial && !(z.sequence.length === 1 && z.score >= 500 && z.second < 200)) { fora++; continue; }
  let pos = R.inicial(), antes = null, ok = z.prefix.length > 0;
  for (const t of z.prefix) { const m = R.acha(pos, t); if (!m) { ok = false; break; } antes = pos; pos = R.aplica(pos, m); }
  if (!ok || (z.trivial && R.lances(pos).length < 2) || vistos.has(R.chave(pos))) { fora++; continue; }
  const s = [], T = new Set(), eu = pos.vez; let p = pos, forcados = 0, capDama = 0;
  for (const [i, t] of z.sequence.entries()) {
    const m = R.acha(p, t); if (!m) { ok = false; break; }
    if (i % 2 === 0 && R.lances(p).length === 1) forcados++;
    if (i % 2 === 0) { // temas tirados dos lances de quem resolve
      const de = m.cam[0], ate = m.cam[m.cam.length - 1], pedra = Math.abs(p.p[de]) === 1;
      if (pedra && R.promove(ate, eu)) T.add('coroa');
      if (m.cap.length >= 3) T.add('tripla');
      if (m.cap.some((x) => Math.abs(p.p[x]) === 2)) T.add('caca');
      if (pedra && m.cap.length && m.cam.some((x, k) => k && (R.RC[x][0] - R.RC[m.cam[k - 1]][0]) * eu > 0)) T.add('tras');
      if (!pedra && m.cap.length >= 2) T.add('dama');
    }
    s.push(R.nota(m)); p = R.aplica(p, m);
  }
  if (!ok || s.length % 2 === 0) { fora++; continue; }
  vistos.add(R.chave(pos));
  const n = pos.p.filter(Boolean).length, damas = pos.p.some((v) => Math.abs(v) === 2);
  T.add(n >= 19 ? 'abertura' : n >= 10 ? 'meio' : 'final');
  if (n < 10) T.add(damas ? 'fdamas' : 'fpedras');
  if (z.sacrifice > 0) T.add('s' + Math.min(3, z.sacrifice));
  if (z.score >= 20000) T.add('forcada');
  if (!z.humanFound) T.add('batido');
  if (z.brilliant) T.add('brilhante');
  if (Math.min(...z.ratings.map((x) => x || 0)) >= 2000) T.add('fortes');
  T.add('l' + Math.min(5, (s.length + 1) / 2));
  const { d, elo } = filtro.dificuldade(z, forcados);
  out.push({ prefix: z.prefix.slice(0, -1), elo, d, f: R.fen(antes), u: z.prefix[z.prefix.length - 1], s, g: z.source.split(':')[1], r: z.ratings, h: z.humanFound ? 1 : 0, t: [...T] });
}
const novos = out.slice(), n = [0, 0, 0, 0, 0];
for (const z of out) n[z.d]++;
const arquivo = path.join(__dirname, previa && !final ? '../fotos/puzzles/previa.json' : '../ui/puzzles/banco.json');
fs.mkdirSync(path.dirname(arquivo), {recursive:true});
const publicado = path.join(__dirname, '../ui/puzzles/banco.json');
const anterior = fs.existsSync(publicado) ? publicado : path.join(__dirname, '../ui/puzzles.json');
const chaves = new Set(out.map(z => z.f + z.u));
if (fs.existsSync(anterior)) {
  const antigos = JSON.parse(fs.readFileSync(anterior, 'utf8'));
  const ausentes = antigos.filter(z => !chaves.has(z.f + z.u));
  console.log(antigos.length, 'chaves anteriores, ausentes:', ausentes.length);
  if (!previa && ausentes.length) throw Error('Banco incompleto');
  // Quem já resolveu um puzzle que saiu não perde o desempenho: a tela mostra os marcados só para essa pessoa.
  if (final) out.push(...ausentes.map((z) => ({ ...z, x: 1 })));
}
fs.writeFileSync(arquivo, JSON.stringify(out));
const c = {}; novos.forEach((z) => z.t.forEach((t) => { c[t] = (c[t] || 0) + 1; })); console.log(c);
console.log(`${novos.length} puzzles (${fora} descartados); por nivel ${n.slice(1)}; golpe nao visto na partida: ${novos.filter((z) => !z.h).length}`);
