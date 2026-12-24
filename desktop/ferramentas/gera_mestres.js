// node ferramentas/gera_mestres.js <russian2012.pdn>  ->  ui/mestres.txt
// Partidas de mestres para os sósias. A base vem do programa RU64 (http://ru64.sibhost.ru), que a distribui com autorização de quem a reuniu.
// São partidas de damas russas. Cada uma vai só até o primeiro lance que a regra brasileira não permite.
// Linha "#": nome, país, título (campeonatos mundiais de damas 64). Outras linhas: cor (b ou p), resultado, ano, lances no formato de partidas.js.
const fs = require('fs'), path = require('path'), R = require('../ui/regras'), { codifica } = require('../ui/partidas');
const LISTA = [
  ['Alexander Shvartsman', 'Rússia', 'Campeão mundial em 1987, 1989, 1993, 1996 e 2008', ['Шварцман А.М.']],
  ['Gavril Kolesov', 'Rússia', 'Campeão mundial em 1996, 2000, 2002 e 2012', ['Колесов Г.']],
  ['Aleksandr Kandaurov', 'União Soviética', 'Campeão do primeiro mundial, em 1985', ['Кандауров А.']],
  ['Ion Dosca', 'Moldávia', 'Campeão mundial em 1993 e 1999', ['Доска И.']],
  ['Nikolay Struchkov', 'Rússia', 'Campeão mundial em 2006, 2007 e 2013', ['Стручков Н.', 'Стручков Н.К.']],
  ['Sergey Belosheev', 'Ucrânia', 'Campeão mundial em 2009 e 2015', ['Белошеев С.']],
  ['Andrey Valyuk', 'Belarus', 'Campeão mundial em 1997 e 2005', ['Валюк А.']],
  ['Yuri Korolev', 'Rússia', 'Campeão mundial em 2003', ['Королёв Ю.Б.']],
  ['Arkadiy Plakhin', 'Belarus', 'Campeão mundial em 1994', ['Плакхин А.']],
  ['Oleg Dashkov', 'Rússia', 'Campeão mundial em 2011', ['Дашков О.']],
  ['Valery Grebenkin', 'Ucrânia', 'Campeão mundial em 1998', ['Гребёнкин В.']],
  ['Murodoullo Amrilloev', 'Tajiquistão', 'Campeão mundial em 1993', ['Амриллоев М.']],
  ['Iser Kuperman', 'União Soviética', 'Campeão mundial em 1993, entre os quatro empatados', ['Куперман И.']],
  ['Vladimir Vigman', 'União Soviética', 'Vice-campeão mundial em 1985, 1987 e 1989', ['Вигман В.']],
  ['Igor Makarenkov', 'Ucrânia', 'Vice-campeão mundial em 1999', ['Макаренков И.']],
  ['Gennady Shapiro', 'Letônia', 'Terceiro no mundial de 1996', ['Шапиро Г.']],
  ['Zinovy Tsirik', 'União Soviética', 'Clássico soviético', ['Цирик З.И.', 'Цирик З.']],
  ['Vasily Sokov', 'União Soviética', 'Clássico soviético', ['Соков В.'], 1945],
];
const t = new TextDecoder('windows-1251').decode(fs.readFileSync(process.argv[2])).replace(/\r/g, ''), de = new Map(LISTA.flatMap((m, i) => m[3].map((n) => [n, i])));
const jogos = LISTA.map(() => []), vistos = new Set();
function prefixo(ls) { let s = codifica(R.inicial(), ls); if (s) return s; let a = 0, b = ls.length; while (b - a > 1) { const m = (a + b) >> 1; const x = codifica(R.inicial(), ls.slice(0, m)); if (x) a = m; else b = m; } return codifica(R.inicial(), ls.slice(0, a)) || ''; }
for (const g of t.split(/\n\s*\n(?=\[White )/)) {
  const c = Object.fromEntries([...g.matchAll(/\[(\w+) "([^"]*)"\]/g)].map((x) => [x[1], x[2]])); if (c.FEN || (!de.has(c.White) && !de.has(c.Black))) continue;
  const ls = g.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^()]*\)/g, ' ').match(/[a-h][1-8](?:[-x:][a-h][1-8])+/g); if (!ls) continue;
  const s = prefixo(ls.map((x) => x.replace(/:/g, 'x'))); if (s.length < 16) continue;
  const r = { '2-0': 1, '1-0': 1, '0-2': 2, '0-1': 2, '1-1': 0, '1/2-1/2': 0 }[c.Result] ?? '';
  for (const [n, k] of [[c.White, 'b'], [c.Black, 'p']]) if (de.has(n)) { const i = de.get(n), ate = LISTA[i][4]; if (ate && !(+(c.Date || '').slice(0, 4) <= ate && +c.Date.slice(0, 4) > 0)) continue; const id = i + k + s; if (!vistos.has(id)) { vistos.add(id); jogos[i].push([(c.Date || '').slice(0, 4).replace(/\D/g, '') || '0', k, r, s]); } }
}
const sai = []; LISTA.forEach((m, i) => { const l = jogos[i].sort((a, b) => b[0] - a[0]).slice(0, 600); sai.push('#' + m.slice(0, 3).join('\t')); for (const [ano, k, r, s] of l) sai.push([k, r, ano, s].join('\t')); console.log(m[0], l.length, 'partidas', l.at(-1)?.[0], 'a', l[0]?.[0]); });
fs.writeFileSync(path.join(__dirname, '../ui/mestres.txt'), sai.join('\n')); console.log(fs.statSync(path.join(__dirname, '../ui/mestres.txt')).size);
