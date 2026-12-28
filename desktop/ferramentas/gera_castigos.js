'use strict';
// node ferramentas/gera_castigos.js   Erros comuns do adversário para o modo Castigar: lances jogados de verdade que só uma resposta aproveita.
// Junta aos castigos de cursos/*.json. Depois rode junta_cursos.js.
const fs = require('node:fs'), path = require('node:path'), R = require('../ui/regras'), { lote } = require('./motor_lote'), D = path.join(__dirname, 'cursos');
const VEZES = 5, GANHA = 150, FOLGA = 110, RESTO = 80, MAXIMO = 12;
const chave = (p) => R.fen(p), anda1 = (p, t) => R.aplica(p, R.acha(p, t)), vistos = new Map();
for (const f of ['banco.txt', 'campeonatos.txt']) for (const l of fs.readFileSync(path.join(__dirname, '../ui/partidas', f), 'utf8').split('\n')) {
  const x = l.split('\t'); if (x.length < 13 || x[11]) continue; let p = R.inicial();
  for (const ch of x[12].slice(0, 22)) { const m = R.lances(p)[ch.charCodeAt(0) - 40]; if (!m) break; const k = chave(p), t = R.nota(m); let e = vistos.get(k); if (!e) vistos.set(k, e = new Map()); e.set(t, (e.get(t) || 0) + 1); p = R.aplica(p, m); }
}
const serve = (l) => l && l.length > 1 && l[0].cp >= GANHA && l[0].cp - l[1].cp >= FOLGA && l[1].cp <= RESTO;
(async () => {
  const G = {}, C = [];
  for (const f of fs.readdirSync(D).filter((x) => /^[a-z0-9]+\.json$/.test(x) && !/^(avaliacoes|conferencia)\.json$/.test(x))) {
    const g = G[f] = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), ja = new Set();
    (function anda(n, p, s) {
      if (p.vez !== g.lado) for (const [t, k] of vistos.get(chave(p)) || []) { if (k < VEZES || n[t] || !R.acha(p, t)) continue; const q = anda1(p, t), h = chave(q); if (ja.has(h) || R.lances(q).length < 2) continue; ja.add(h); C.push({ f, q: [...s, t].join(' '), k, p: q, h }); }
      for (const t of Object.keys(n)) anda(n[t], anda1(p, t), [...s, t]);
    })(g.arvore, R.inicial(), []);
  }
  console.log(C.length, 'erros possíveis');
  const a = await lote(C.map((x) => x.h), 350, 2), B = C.filter((x) => { const l = a.get(x.h); return l?.length > 1 && l[0].cp >= 110 && l[0].cp - l[1].cp >= 70; });
  const b = await lote(B.map((x) => x.h), 3000, 2), bons = B.filter((x) => serve(b.get(x.h)));
  for (const f in G) {
    const g = G[f], velhos = new Set(g.castigos.map((x) => x.q)), novos = bons.filter((x) => x.f === f && !velhos.has(x.q)).map((x) => { const l = b.get(x.h)[0], s = []; let p = x.p; for (const t of l.pv.slice(0, 9)) { const m = R.acha(p, t); if (!m) break; s.push(R.nota(m)); p = R.aplica(p, m); } return { q: x.q, k: x.k, cp: l.cp, s }; });
    g.castigos = [...g.castigos, ...novos].sort((x, y) => y.k - x.k).slice(0, MAXIMO); fs.writeFileSync(path.join(D, f), JSON.stringify(g)); console.log(f, velhos.size, '->', g.castigos.length);
  }
})();
