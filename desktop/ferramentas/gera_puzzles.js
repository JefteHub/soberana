// Converte a saida de soberana/tools/mine_puzzles.py no banco do programa (ui/puzzles/banco.json).
// uso: node gera_puzzles.js <desktop.jsonl>
const fs = require('fs'), path = require('path'), R = require('../ui/regras.js');
const vistos = new Set(), out = []; let fora = 0;
const dados = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(l => l.trim()).map(JSON.parse);
// Preserva a prioridade das posições publicadas. Acrescenta golpes rápidos com escolha real.
for (const z of dados.sort((a,b) => Number(a.trivial) - Number(b.trivial))) {
  if (z.trivial && !(z.sequence.length === 1 && z.score >= 500 && z.second < 200)) { fora++; continue; }
  let pos = R.inicial(), antes = null, ok = z.prefix.length > 0;
  for (const t of z.prefix) { const m = R.acha(pos, t); if (!m) { ok = false; break; } antes = pos; pos = R.aplica(pos, m); }
  if (!ok || (z.trivial && R.lances(pos).length < 2) || vistos.has(R.chave(pos))) { fora++; continue; }
  vistos.add(R.chave(pos));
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
  const n = pos.p.filter(Boolean).length, damas = pos.p.some((v) => Math.abs(v) === 2);
  T.add(n >= 19 ? 'abertura' : n >= 10 ? 'meio' : 'final');
  if (n < 10) T.add(damas ? 'fdamas' : 'fpedras');
  if (z.sacrifice > 0) T.add('s' + Math.min(3, z.sacrifice));
  if (z.score >= 20000) T.add('forcada');
  if (!z.humanFound) T.add('batido');
  if (z.brilliant) T.add('brilhante');
  if (Math.min(...z.ratings.map((x) => x || 0)) >= 2000) T.add('fortes');
  T.add('l' + Math.min(5, (s.length + 1) / 2));
  // Dificuldade: lances proprios que exigem escolha, sacrificio, e se busca rasa ou o jogador acharam.
  const forca = (s.length + 1) / 2 - forcados + z.sacrifice * .6 + (z.shallowFound ? 0 : 1.5) + (z.humanFound ? 0 : .8);
  // Estimativa inicial baseada nas escolhas, na profundidade e no sacrifício.
  const elo = Math.min(2400, Math.round(950 + 142 * forca));
  out.push({ prefix: z.prefix.slice(0, -1), elo, f: R.fen(antes), u: z.prefix[z.prefix.length - 1], s, forca, g: z.source.split(':')[1], r: z.ratings, h: z.humanFound ? 1 : 0, t: [...T] });
}
const o = out.filter(z => z.s.length > 1).map((z) => z.forca).sort((a, b) => a - b), q = [.3, .6, .87].map((x) => o[Math.floor(o.length * x)]), n = [0, 0, 0, 0, 0];
for (const z of out) { z.d = 1 + q.filter((x) => z.forca > x).length; n[z.d]++; delete z.forca; }
const arquivo = path.join(__dirname, '../ui/puzzles/banco.json');
fs.mkdirSync(path.dirname(arquivo), {recursive:true});
const anterior = fs.existsSync(arquivo) ? arquivo : path.join(__dirname, '../ui/puzzles.json');
const chaves = new Set(out.map(z => z.f + z.u));
if (fs.existsSync(anterior)) {
  const antigos = JSON.parse(fs.readFileSync(anterior, 'utf8'));
  const ausentes = antigos.filter(z => !chaves.has(z.f + z.u));
  console.log(antigos.length, 'chaves anteriores, ausentes:', ausentes.length);
  if (ausentes.length) throw Error('Banco incompleto');
}
fs.writeFileSync(arquivo, JSON.stringify(out));
const c = {}; out.forEach((z) => z.t.forEach((t) => { c[t] = (c[t] || 0) + 1; })); console.log(c);
console.log(`${out.length} puzzles (${fora} descartados); por nivel ${n.slice(1)}; golpe nao visto na partida: ${out.filter((z) => !z.h).length}`);
