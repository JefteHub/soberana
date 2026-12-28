'use strict';
// Confere com a Soberana 3 todos os lances dos cursos, dos dois lados, e corta as linhas em lances ruins.
// Frequência não basta: o lance mais jogado pode ser um erro. Erro do adversário só vale no modo Castigar.
// uso: node ferramentas/confere_cursos.js mede    (só as posições novas; "mede tudo" refaz as outras em uns 5 minutos)
//      node ferramentas/confere_cursos.js corta   (corta as árvores e renumera os textos; depois rode junta_cursos.js)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { spawn } = require('node:child_process'), R = require('../ui/regras');
const D = path.join(__dirname, 'cursos'), E = path.join(__dirname, '../engine'), MS = 2500, NUCLEOS = 8;
const PERDE = 50, SOBRA = 100, MINIMO = 9; // o lance piora a nota, deixa o outro lado bem melhor; lances da menor linha
const ids = fs.readdirSync(D).filter((x) => /^[a-z0-9]+\.json$/.test(x) && !/^(avaliacoes|conferencia)\.json$/.test(x)).map((x) => x.slice(0, -5));
const le = (id) => JSON.parse(fs.readFileSync(path.join(D, id + '.json'), 'utf8')), anda1 = (p, t) => R.aplica(p, R.acha(p, t));
const linhasDe = (g) => { const o = []; (function anda(n, l) { const k = Object.keys(n); if (!k.length) o.push(l); for (const t of k) anda(n[t], [...l, t]); })(g.arvore, []); return o; };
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
        if (x.startsWith('bestmove')) { clearTimeout(t); this.cb = null; return ok(l); }
        const m = / score (cp|mate) (-?\d+)(?!.*bound).* pv (.*)/.exec(x); if (!m) return;
        const k = +(/multipv (\d+)/.exec(x)?.[1] || 1), v = +m[2]; l[k - 1] = { cp: m[1] === 'mate' ? (v > 0 ? 20000 : -20000) : v, pv: m[3].split(' ') };
      };
      this.p.stdin.write(`setoption name MultiPV value ${multi}\nposition fen ${fen}\ngo\n`);
    });
  }
}
async function mede() {
  const arq = path.join(D, 'conferencia.json'), notas = process.argv[3] !== 'tudo' && fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {}, fila = new Set();
  for (const id of ids) for (const l of linhasDe(le(id))) { let p = R.inicial(); fila.add(R.fen(p)); for (const t of l) { p = anda1(p, t); if (R.lances(p).length) fila.add(R.fen(p)); } }
  const f = [...fila].filter((k) => !(k in notas)); console.log(f.length, 'posições');
  await Promise.all(Array.from({ length: NUCLEOS }, async () => { const e = new Motor(); while (f.length) { const x = f.pop(); notas[x] = (await e.busca(x, MS))[0].cp; } e.p.stdin.write('quit\n'); }));
  fs.writeFileSync(path.join(D, 'conferencia.json'), JSON.stringify(notas));
}
// Quantas vezes o lance apareceu nas partidas, como em gera_cursos.js: conta a posição, não a ordem dos lances.
function contagens(seqs) {
  const chave = (p) => p.p.join() + p.vez, C = new Map();
  for (const q of seqs) { const l = q.split(' '), t = l.pop(); C.set(chave(l.reduce(anda1, R.inicial())) + t, 0); }
  for (const x of fs.readFileSync(path.join(__dirname, '../ui/partidas/banco.txt'), 'utf8').split('\n')) {
    const c = x.split('\t'); if (c.length < 13 || c[11]) continue; let p = R.inicial();
    for (const ch of c[12].slice(0, 22)) { const m = R.lances(p)[ch.charCodeAt(0) - 40]; if (!m) break; const k = chave(p) + R.nota(m); if (C.has(k)) C.set(k, C.get(k) + 1); p = R.aplica(p, m); }
  }
  return (q) => { const l = q.split(' '), t = l.pop(); return C.get(chave(l.reduce(anda1, R.inicial())) + t); };
}
async function corta() {
  const N = JSON.parse(fs.readFileSync(path.join(D, 'conferencia.json'), 'utf8')), textos = ['textos_brancas.txt', 'textos_pretas.txt'], e = new Motor();
  const decisoes = (g) => { const o = [], b = g.base.split(' ').filter(Boolean).length;
    (function anda(n, p, s) { const k = Object.keys(n); if (p.vez === g.lado && k.length && R.lances(p).length > 1 && s.length >= b - !g.passa) o.push([s.join(' '), R.fen(p)]); for (const t of k) anda(n[t], anda1(p, t), [...s, t]); })(g.arvore, R.inicial(), []); return o; };
  const T = {}; for (const f of textos) { let c; for (const l of fs.readFileSync(path.join(D, f), 'utf8').split(/\r?\n/)) { if (l.startsWith('# ')) c = T[l.slice(2).trim()] = { f, cab: [l], n: {} }; else { const m = /^(\d+) (.*)$/.exec(l); if (m) c.n[m[1]] = m[2]; else if (l.trim()) c.cab.push(l); } } }
  const soltos = {}, novos = {};
  for (const id of ids) {
    const g = le(id), velhas = decisoes(g), porSeq = {}; velhas.forEach(([s, k], i) => { const x = T[id].n[i + 1]; if (x) { porSeq[s] = x; soltos[k] ??= x; } });
    const maus = new Map(), fora = [], ficam = [];
    for (const l of linhasDe(g)) {
      let p = R.inicial(), corte = -1; const ps = [p];
      l.forEach((t, k) => {
        const q = anda1(p, t), a = N[R.fen(p)], d = N[R.fen(q)];
        if (corte < 0 && a !== undefined && d !== undefined && R.lances(p).length > 1) {
          const perde = a + d, eu = p.vez === g.lado, mau = k < 2 ? perde >= 70 : perde >= PERDE || (!eu && d >= SOBRA);
          if (mau) { corte = k; maus.set(l.slice(0, k + 1).join(' '), { eu, perde, d }); }
        }
        p = q; ps.push(p);
      });
      let c = l;
      if (corte >= 0) { let k = corte; while (k > 0 && (ps[k].vez === g.lado || R.lances(ps[k])[0].cap.length)) k--; c = l.slice(0, k); }
      (c.length >= (corte < 0 ? 0 : MINIMO) ? ficam : fora).push(c.join(' '));
    }
    const l = [...new Set(ficam)].filter((x, _, a) => !a.some((y) => y.startsWith(x + ' ')));
    const arv = {}; for (const x of l) { let n = arv; for (const t of x.split(' ')) n = n[t] ??= {}; }
    const mau = [...maus.keys()], antes = g.castigos.length;
    g.castigos = g.castigos.filter((x) => !mau.some((m) => x.q === m || x.q.startsWith(m + ' ')));
    const saiu = antes - g.castigos.length; let entrou = 0;
    for (const [q, m] of maus) if (!m.eu) { // o erro cortado vira castigo se só um lance aproveita
      const pos = q.split(' ').reduce(anda1, R.inicial()); if (R.lances(pos).length < 2) continue;
      const r = await e.busca(R.fen(pos), 4000, 2); if (!r[1] || r[0].cp < 230 || r[0].cp - r[1].cp < 160 || r[1].cp > 110) continue;
      const s = []; let p = pos; for (const t of r[0].pv.slice(0, 9)) { const x = R.acha(p, t); if (!x) break; s.push(R.nota(x)); p = R.aplica(p, x); }
      g.castigos.push({ q, k: contagens([q])(q), cp: r[0].cp, s }); entrou++;
    }
    console.log(id, linhasDe(g).length, '->', l.length, '| castigos -' + saiu, '+' + entrou); for (const [q, m] of maus) console.log('   ', m.eu ? 'NOSSO' : 'deles', 'perde', m.perde, 'nota', m.d, q);
    g.arvore = arv; novos[id] = { g, porSeq };
  }
  e.p.stdin.write('quit\n'); if (process.argv[3] !== 'grava') return;
  const feitos = new Set(Object.values(novos).flatMap(({ g, porSeq }) => decisoes(g).filter(([s]) => porSeq[s]).map((x) => x[1])));
  for (const id of ids) { const { g, porSeq } = novos[id]; T[id].n = {}; decisoes(g).forEach(([s, k], i) => { const x = porSeq[s] || (!feitos.has(k) && soltos[k]); if (x) { T[id].n[i + 1] = x; feitos.add(k); } }); fs.writeFileSync(path.join(D, id + '.json'), JSON.stringify(g)); }
  for (const f of textos) fs.writeFileSync(path.join(D, f), Object.values(T).filter((c) => c.f === f).map((c) => [...c.cab, ...Object.entries(c.n).map(([n, x]) => n + ' ' + x)].join('\n')).join('\n\n') + '\n');
}
({ mede, corta })[process.argv[2]]();
