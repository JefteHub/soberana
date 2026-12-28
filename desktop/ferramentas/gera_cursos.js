'use strict';
// Monta as linhas dos cursos de abertura: respostas que aparecem nas partidas de verdade (ui/partidas/banco.txt),
// lances de quem estuda escolhidos entre os mais jogados que a Soberana 3 aprova.
// uso: node ferramentas/gera_cursos.js <pasta de saída> [ids]
// Escreve <id>.json (árvore) e <id>.txt (ficha para escrever as explicações).
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const R = require('../ui/regras'), D = path.resolve(__dirname, '..'), E = path.join(D, 'engine');
const CURSOS = {
  // lado: 1 brancas, -1 pretas. base: começo fixo. fixos: escolha feita à mão para quem estuda. so: respostas aceitas.
  alma: { lado: 1, base: 'c3-d4 d6-c5 b2-c3', linhas: 10, fixos: { 'c3-d4 d6-c5 b2-c3 f6-g5': 'c3-b4' } },
  encruzilhada: { lado: 1, base: 'c3-d4 d6-e5 b2-c3', linhas: 8 },
  g5: { lado: 1, base: 'c3-d4 f6-g5 b2-c3', linhas: 10 },
  russa: { lado: 1, base: 'c3-d4 b6-a5 d4-c5', linhas: 8 },
  raras: { lado: 1, base: 'c3-d4', so: { 'c3-d4': ['h6-g5', 'f6-e5', 'b6-c5'] }, linhas: 9 },
  direto: { lado: 1, base: 'c3-b4 f6-g5 b4-c5', linhas: 8 },
  retomada: { lado: -1, base: 'c3-d4 d6-c5', linhas: 10 },
  inversa: { lado: -1, base: 'c3-b4 f6-e5', linhas: 9 },
  filippov: { lado: -1, base: 'e3-d4 f6-g5', linhas: 8 },
  borda: { lado: -1, base: '', so: { '': ['g3-h4', 'a3-b4', 'g3-f4', 'e3-f4'] }, linhas: 10 },
  // As clássicas pelo nome. O começo delas passa sozinho no treino.
  almapura: { passa: 1, lado: 1, base: 'c3-d4 d6-c5 b2-c3 f6-g5', linhas: 8, meta: 15 },
  bodyanskiy: { passa: 1, lado: 1, base: 'a3-b4', so: { 'a3-b4': ['b6-a5', 'b6-c5', 'h6-g5', 'f6-e5'] }, linhas: 10 },
  filippovb: { passa: 1, lado: 1, base: 'e3-d4', so: { 'e3-d4': ['h6-g5', 'f6-g5', 'f6-e5', 'b6-c5'] }, linhas: 9 },
  kukuiev: { passa: 1, lado: -1, base: 'c3-d4 f6-g5 d4-c5 d6xb4 a3xc5 b6xd4 e3xc5', fixos: { 'c3-d4 f6-g5 d4-c5 d6xb4 a3xc5 b6xd4 e3xc5': 'g5-f4' }, linhas: 7, meta: 21, corte: .02 },
  napolitana: { passa: 1, lado: -1, base: 'c3-b4 f6-g5 g3-f4 g7-f6 b2-c3', linhas: 7 },
  espanhola: { passa: 1, lado: 1, base: 'c3-b4 d6-e5 b4-a5', linhas: 7 },
  belga: { passa: 1, lado: 1, base: 'c3-d4 f6-g5 g3-f4 g7-f6 d4-c5', linhas: 7 },
  kaulen: { passa: 1, lado: 1, base: 'g3-f4 f6-e5 h2-g3', linhas: 7 },
  esquerda: { passa: 1, lado: 1, base: 'c3-b4', so: { 'c3-b4': ['b6-a5', 'b6-c5'] }, linhas: 8 },
  cruzpreta: { passa: 1, lado: -1, base: 'c3-d4 d6-e5 b2-c3 e7-d6', linhas: 7 },
  kiev: { passa: 1, lado: -1, base: 'c3-d4 f6-g5 b2-c3 g5-h4 c3-b4 h6-g5', linhas: 6, meta: 16 },
  leningrado: { passa: 1, lado: -1, base: 'c3-d4 f6-g5 b2-c3 g5-h4 c3-b4 b6-a5', linhas: 6, meta: 16 },
  russapretas: { passa: 1, lado: -1, base: 'c3-d4 b6-a5', linhas: 7 },
  pioneiropreto: { passa: 1, lado: -1, base: 'c3-b4 f6-e5 b4-a5 e5-f4', linhas: 6, meta: 14 },
};
const saida = path.resolve(process.argv[2]), quais = process.argv.slice(3);
fs.mkdirSync(saida, { recursive: true });
const banco = fs.readFileSync(path.join(D, 'ui/partidas/banco.txt'), 'utf8').split('\n').map((x) => x.split('\t')).filter((c) => c.length >= 13 && !c[11]);
const letra = (p, t) => String.fromCharCode(40 + R.lances(p).findIndex((m) => R.nota(m) === t));
const chave = (p) => p.p.join() + p.vez;
// Transposições contam: a frequência é da posição, não da ordem dos lances.
const vistos = new Map();
for (const c of banco) {
  let p = R.inicial();
  for (const ch of c[12].slice(0, 22)) {
    const m = R.lances(p)[ch.charCodeAt(0) - 40]; if (!m) break;
    const k = chave(p), t = R.nota(m); let e = vistos.get(k); if (!e) vistos.set(k, e = new Map());
    e.set(t, (e.get(t) || 0) + 1); p = R.aplica(p, m);
  }
}
class Motor {
  constructor() {
    const env = { ...process.env }; delete env.SOBERANA_NNUE_FILE;
    this.p = spawn(path.join(E, 's3/soberana.exe'), { cwd: E, env, stdio: ['pipe', 'pipe', 'ignore'] });
    let r = ''; this.p.stdout.on('data', (d) => { r += d; let i; while ((i = r.indexOf('\n')) >= 0) { this.cb?.(r.slice(0, i).trim()); r = r.slice(i + 1); } });
    this.p.stdin.write('uci\nsetoption name Threads value 1\nsetoption name Hash value 64\n');
  }
  // Notas do ponto de vista de quem joga.
  busca(pos, multi, ms) {
    return new Promise((ok) => {
      let l = [], boa = [];
      this.cb = (x) => {
        if (x.startsWith('bestmove')) { this.cb = null; clearTimeout(t); return ok(boa); }
        const m = /^info depth (\d+).*?(?:multipv (\d+))?.*? score (cp|mate) (-?\d+).* pv (.*)/.exec(x); if (!m) return;
        const k = +(/multipv (\d+)/.exec(x)?.[1] || 1), v = +m[4];
        l[k - 1] = { d: +m[1], cp: m[3] === 'mate' ? (v > 0 ? 21000 - 2 * v : -21000 - 2 * v) : v, pv: m[5].split(' ').map((s) => s) };
        if (l.length === Math.min(multi, this.n) && l.every((y) => y && y.d === l[0].d)) boa = l.map((y) => y);
      };
      this.n = R.lances(pos).length;
      this.p.stdin.write(`setoption name MultiPV value ${multi}\nposition fen ${R.fen(pos)}\ngo\n`);
      const t = setTimeout(() => this.p.stdin.write('stop\n'), ms);
    });
  }
}
// A mesma posição pede sempre o mesmo lance: o que os cursos prontos já escolheram vale para os novos.
const prontos = new Map(), DC = path.join(__dirname, 'cursos');
for (const id of Object.keys(CURSOS)) if (!quais.includes(id) && fs.existsSync(path.join(DC, id + '.json'))) { const g = JSON.parse(fs.readFileSync(path.join(DC, id + '.json'), 'utf8')), b = g.base.split(' ').filter(Boolean).length;
  (function anda(n, p, k) { const f = Object.keys(n); if (p.vez === g.lado && f.length && k >= b - !g.passa) prontos.set(chave(p), f[0]); for (const t of f) anda(n[t], R.aplica(p, R.acha(p, t)), k + 1); })(g.arvore, R.inicial(), 0); }
const guarda = new Map();
async function analisa(e, pos, multi = 4, ms = 900) {
  const k = chave(pos); if (!guarda.has(k)) guarda.set(k, await e.busca(pos, multi, ms)); return guarda.get(k);
}
const texto = (pos, pv) => { const o = []; for (const t of pv) { const m = R.acha(pos, t); if (!m) break; o.push(R.nota(m)); pos = R.aplica(pos, m); } return o; };
async function monta(id, e) {
  const c = CURSOS[id], META = c.meta || 13; // lances de cada linha, contando os dois lados
  let raiz = { pos: R.inicial(), seq: [], f: {} };
  const passo = (n, t) => n.f[t] ??= { pos: R.aplica(n.pos, R.acha(n.pos, t)), seq: [...n.seq, t], f: {} };
  let n0 = raiz; for (const t of c.base.split(' ').filter(Boolean)) n0 = passo(n0, t);
  const freq = (p) => { const m = vistos.get(chave(p)) || new Map(), s = [...m.values()].reduce((a, b) => a + b, 0); return { s, l: [...m].sort((a, b) => b[1] - a[1]) }; };
  async function meu(n) {
    const ls = R.lances(n.pos); if (ls.length === 1) return R.nota(ls[0]);
    const fixo = c.fixos?.[n.seq.join(' ')] || prontos.get(chave(n.pos)); const a = n.a = await analisa(e, n.pos);
    if (fixo) return fixo;
    const k = chave(n.pos), F = freq(n.pos), bons = a.filter((x) => a[0].cp - x.cp <= 7).map((x) => R.nota(R.acha(n.pos, x.pv[0])));
    const x = bons.sort((x, y) => (F.l.find((z) => z[0] === y)?.[1] || 0) - (F.l.find((z) => z[0] === x)?.[1] || 0))[0];
    if (!prontos.has(k)) prontos.set(k, x); return prontos.get(k);
  }
  async function deles(n) { // respostas com a chance de aparecer
    const ls = R.lances(n.pos).map(R.nota); if (ls.length === 1) return [[ls[0], 1]];
    const so = c.so?.[n.seq.join(' ')], F = freq(n.pos);
    let l = F.l.filter(([t]) => ls.includes(t) && (!so || so.includes(t)));
    const s = l.reduce((a, b) => a + b[1], 0);
    const a = await analisa(e, n.pos);
    // Lance comum mas ruim não entra: a frequência ordena, a engine aprova. Os erros ficam só para os castigos.
    if (s >= 12) {
      const bons = [];
      for (const [t, k] of l.slice(0, 5)) {
        if (k / s < (c.corte || .05)) continue;
        const r = await e.busca(R.aplica(n.pos, R.acha(n.pos, t)), 1, 1500), cp = r[0]?.cp ?? 0;
        if (n.seq.length < 2 ? a[0].cp + cp < 70 : a[0].cp + cp < 50 && cp < 100) bons.push([t, k / s]);
      }
      if (bons.length) return bons;
    } return [[R.nota(R.acha(n.pos, a[0].pv[0])), 1]];
  }
  const fila = [{ n: n0, p: 1 }]; let linhas = 0;
  while (fila.length && linhas < c.linhas) {
    fila.sort((a, b) => b.p - a.p); let { n, p, t } = fila.shift();
    if (t) n = passo(n, t);
    for (;;) {
      const eu = n.pos.vez === c.lado, ls = R.lances(n.pos); if (!ls.length) break;
      // A linha acaba depois de um lance de quem estuda, sem captura pendente.
      if (n.seq.length >= META && !eu && !ls[0].cap.length) break;
      if (n.seq.length > META + 6) break;
      if (eu) n = passo(n, await meu(n));
      else { const r = await deles(n); for (const [x, q] of r.slice(1)) fila.push({ n, t: x, p: p * q }); p *= r[0][1]; n = passo(n, r[0][0]); }
    }
    linhas++;
  }
  // Ficha: o que a engine e as partidas dizem de cada decisão. E os erros comuns do adversário, para o treino de castigo.
  const ficha = [`# ${id} lado ${c.lado > 0 ? 'brancas' : 'pretas'} base ${c.base}`], castigos = []; let num = 0;
  const casas = (p) => [1, -1].map((k) => (k > 0 ? 'B ' : 'P ') + p.p.map((v, s) => (v * k > 0 ? (Math.abs(v) > 1 ? 'D' : '') + R.NOME[s] : '')).filter(Boolean).join(' ')).join(' | ');
  async function anda(n) {
    const eu = n.pos.vez === c.lado, fs_ = Object.keys(n.f), ls = R.lances(n.pos);
    if (eu && fs_.length && ls.length > 1 && n.seq.length >= c.base.split(' ').filter(Boolean).length - !c.passa) {
      const a = n.a || await analisa(e, n.pos), F = freq(n.pos), t = fs_[0];
      ficha.push(`[${++num}] ${n.seq.length <= 4 ? n.seq.join(' ') : '…' + n.seq.length + ' ' + n.seq.slice(-3).join(' ')} => ${t}`, '  ' + casas(n.pos));
      ficha.push('  engine ' + a.slice(0, 2).map((x) => `${x.cp} ${texto(n.pos, x.pv).slice(0, 6).join(' ')}`).join(' ; '));
      const maus = [];
      for (const [x, k] of F.l.slice(0, 6)) if (x !== t && k / F.s >= .04 && k > 2) {
        const q = R.aplica(n.pos, R.acha(n.pos, x)), r = await analisa(e, q, 1, 300); if (!r[0]) continue;
        const perde = a[0].cp + r[0].cp; if (perde > 45) maus.push(`${x} (${k}x, perde ${perde}): ${texto(q, r[0].pv).slice(0, 7).join(' ')}`);
      }
      if (maus.length) ficha.push('  erros ' + maus.join(' ; '));
    }
    if (!eu) for (const [x, k] of freq(n.pos).l) {
      if (k < 2 || n.f[x] || ls.length < 2 || !R.acha(n.pos, x)) continue;
      const q = R.aplica(n.pos, R.acha(n.pos, x)); if (R.lances(q).length < 2) continue;
      const r = await analisa(e, q, 2, 400); if (r.length < 2 || r[0].cp < 230 || r[0].cp - r[1].cp < 160 || r[1].cp > 110) continue;
      castigos.push({ q: [...n.seq, x].join(' '), k, cp: r[0].cp, s: texto(q, r[0].pv).slice(0, 9) });
    }
    if (!fs_.length) ficha.push(`  FIM nota ${-(await analisa(e, n.pos, 4, 500))[0].cp} || ${casas(n.pos)}`);
    for (const f of fs_) await anda(n.f[f]);
  }
  await anda(raiz);
  const junta = (n) => Object.fromEntries(Object.entries(n.f).map(([t, x]) => [t, junta(x)]));
  fs.writeFileSync(path.join(saida, id + '.json'), JSON.stringify({ id, lado: c.lado, base: c.base, passa: c.passa, arvore: junta(raiz), castigos }));
  fs.writeFileSync(path.join(saida, id + '.txt'), ficha.join('\n') + '\n\nCASTIGOS\n' + castigos.map((x) => `${x.k}x ${x.cp} ${x.q} => ${x.s.join(' ')}`).join('\n'));
  console.log(id, 'linhas', linhas, 'decisões', num, 'castigos', castigos.length);
}
const ids = quais.length ? quais : Object.keys(CURSOS);
(async () => {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(8, ids.length) }, async () => { const e = new Motor(); while (i < ids.length) await monta(ids[i++], e); e.p.stdin.write('quit\n'); }));
})();
