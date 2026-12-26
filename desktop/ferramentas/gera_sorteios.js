// node ferramentas/gera_sorteios.js <OpeningTable.scala>  ->  ui/sorteios_dados.js
// Só os dados das tabelas oficiais de sorteio (FMJD e IDF, damas 64): número, posição e lances. Nenhum código é copiado.
const fs = require('fs'), path = require('path'), R = require('../ui/regras');
const T = { F: [], I: [] }; let t = '', sem = 0;
for (const l of fs.readFileSync(process.argv[2], 'utf8').split('\n')) {
  const v = l.match(/private val categories(\w+)/); if (v) t = { Fmjd: 'F', IDFBasic: 'I' }[v[1]] || '';
  const s = l.match(/StartingPosition\("([^"]*)", "([^"]*)", "[^"]*"(?:, "([^"]*)")?/); if (!s || !t) continue;
  const alvo = R.deFen(s[2]), curto = (s[3] || '').split(' ').filter((x) => x && !/^-+$/.test(x));
  // "ab4" é da coluna a para b4. Vale o caminho que chega na posição da tabela.
  const anda = (p, i, ls) => { if (i === curto.length) return R.fen(p) === R.fen(alvo) ? ls : null;
    for (const m of R.lances(p)) { const n = R.nota(m); if (n[0] === curto[i][0] && n.slice(-2) === curto[i].slice(-2)) { const r = anda(R.aplica(p, m), i + 1, [...ls, n]); if (r) return r; } } return null; };
  const ls = curto.length ? anda(R.inicial(), 0, []) : null; // Sem lances: a tabela muda pedras de lugar ("b2-g5 h6-e5": a de b2 vai para g5).
  const muda = !ls && curto.length && curto.every((x) => /^[a-h][1-8]-[a-h][1-8]$/.test(x)); if (!ls) sem++; if (!ls && !muda) console.log('sem explicação', s[1], s[3]);
  T[t].push([s[1], R.fen(alvo), (ls || []).join(' '), ...(muda ? [curto.join(' ')] : [])]);
}
const sai = "'use strict';\n// Gerado por ferramentas/gera_sorteios.js. Tabelas oficiais de sorteio das damas 64: número, posição e lances.\nconst SORTEIOS = " + JSON.stringify(T).replace(/\],\[/g, '],\n[') + ';\n';
fs.writeFileSync(path.join(__dirname, '../ui/sorteios_dados.js'), sai); console.log('FMJD', T.F.length, 'IDF', T.I.length, 'sem lances', sem, sai.length, 'bytes');
