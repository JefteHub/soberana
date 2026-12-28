'use strict';
// node --max-old-space-size=6000 ferramentas/gera_teoria.js   (uns 12 minutos na primeira vez; as notas ficam em teoria_notas.json)
// O dicionário é exclusivo da revisão. Entra a posição que muita gente jogou, em qualquer ordem de lances, E que a engine aprova:
// lance popular que piora a posição não é teoria.
const fs = require('node:fs'), path = require('node:path'), R = require('../ui/regras'), { ABERTURAS } = require('../ui/aberturas'), { lote } = require('./motor_lote');
const u = path.join(__dirname, '../ui'), arq = path.join(__dirname, 'teoria_notas.json');
const GENTE = 15, CAMPEONATO = 5, LANCES = 30, PERDE = 50, PERDENDO = 120;
// O mesmo texto vai para ui/teoria.js.
const codigo = "(t) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).slice(-8); }";
const chave = eval(codigo), INI = R.fen(R.inicial()), pos = new Map([[INI, { p: R.inicial(), g: new Set(), c: new Set(), f: new Map() }]]);
function anda(e, i) { let f = e.f.get(i); if (f === undefined) { const m = R.lances(e.p)[i]; if (!m) f = null; else { const p = R.aplica(e.p, m), k = R.fen(p); f = pos.get(k); if (!f) pos.set(k, f = { p, g: new Set(), c: new Set(), f: new Map() }); } e.f.set(i, f); } return f; }
for (const arquivo of ['banco.txt', 'campeonatos.txt']) for (const l of fs.readFileSync(path.join(u, 'partidas', arquivo), 'utf8').split('\n')) {
  const x = l.split('\t'); if (x.length < 13 || x[11]) continue; let e = pos.get(INI);
  for (let i = 0; i < Math.min(LANCES, x[12].length); i++) { e = anda(e, x[12].charCodeAt(i) - 40); if (!e) break; const j = (x[1 + i % 2] || '').trim().toLowerCase(); if (!j || j === '?' || j === 'anonymous') continue; e.g.add(j); if (arquivo[0] === 'c') e.c.add(j); }
}
for (const e of pos.values()) e.ok = e.g.size >= GENTE || e.c.size >= CAMPEONATO;
for (const [, t] of ABERTURAS) { let e = pos.get(INI); for (const x of t.split(' ')) { e = anda(e, R.lances(e.p).findIndex((m) => R.nota(m) === x)); e.ok = true; } }
pos.get(INI).ok = true;
const cand = [...pos].filter(([, e]) => e.ok), notas = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {};
const guarda = () => fs.writeFileSync(arq, JSON.stringify(notas));
async function mede(fens, ms) { const falta = fens.filter((k) => !(notas[k]?.[1] >= ms)); for (let i = 0; i < falta.length; i += 1600) { for (const [k, l] of await lote(falta.slice(i, i + 1600), ms)) if (l[0]) notas[k] = [l[0].cp, ms]; guarda(); console.log(ms + ' ms', Math.min(i + 1600, falta.length), 'de', falta.length); } }
// Só fica o que se alcança por lances aprovados.
function aprova(limite) { const vai = new Set([INI]), fila = [INI], maus = []; while (fila.length) { const k = fila.shift(), e = pos.get(k); for (const f of e.f.values()) if (f?.ok) { const q = R.fen(f.p), a = notas[k]?.[0], d = notas[q]?.[0]; if (a === undefined || d === undefined) continue; const perde = k === INI || e.ply1 ? 70 : limite; if (k === INI) f.ply1 = true; if (a + d >= perde || Math.abs(d) >= PERDENDO) { maus.push([k, q]); continue; } if (!vai.has(q)) { vai.add(q); fila.push(q); } } } return { vai, maus }; }
(async () => {
  await mede(cand.map((x) => x[0]), 300);
  for (let i = 0; i < 3; i++) await mede([...new Set(aprova(35).maus.flat())], 2500); // o que ficou perto do limite, com calma
  const { vai } = aprova(PERDE), teoria = {}; for (const k of vai) if (k !== INI) { const h = chave(k); if (h in teoria) throw Error('chave repetida'); teoria[h] = pos.get(k).g.size; }
  fs.writeFileSync(path.join(u, 'teoria.js'), `// Gerado por ferramentas/gera_teoria.js. Chave da posição: quantos jogadores passaram por ela.\nconst chaveTeoria = ${codigo};\nconst TEORIA = ${JSON.stringify(teoria)};\n`);
  console.log(cand.length, 'candidatas,', vai.size - 1, 'no livro');
})();
