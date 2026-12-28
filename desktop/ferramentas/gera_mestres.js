// node ferramentas/gera_mestres.js <russian2012.pdn> <partidas brasileiras.pdn>  ->  ui/mestres.txt
// Partidas de mestres para os sósias. A base vem do programa RU64 (http://ru64.sibhost.ru), que a distribui com autorização de quem a reuniu.
// São partidas de damas russas. Cada uma vai só até o primeiro lance que a regra brasileira não permite.
// Os brasileiros vêm do segundo arquivo, com partidas de torneio em damas brasileiras. Só entram as dos jogadores da lista.
// Linha "#": nome, país, título (campeonatos mundiais de damas 64). Outras linhas: cor (b ou p), resultado, ano, lances no formato de partidas.js.
const fs = require('fs'), path = require('path'), R = require('../ui/regras'), { codifica } = require('../ui/partidas');
const LISTA = [
  ['Lourival Mendes França', 'Brasil', 'Campeão mundial em 1993, entre os quatro empatados', ['Lourival Mendes Franca']],
  ['Augusto Carvalho', 'Brasil', 'Oito vezes campeão brasileiro', ['Augusto Amilcar Mariano Carvalho']],
  ['Douglas Diniz', 'Brasil', 'Terceiro no mundial de 1985. Campeão brasileiro em 1972 e 1979', ['Douglas Diniz']],
  ['Ciro Gonçalves Barreto', 'Brasil', 'Campeão brasileiro em 1992, 1995 e 1996', ['Ciro Goncalves Barreto']],
  ['Genaldo Gonzaga', 'Brasil', 'Campeão brasileiro em 1974, 1983 e 1990', ['Genaldo Gonzaga Silva']],
  ['Jorge Salomão', 'Brasil', 'Campeão brasileiro em 1988 e 1989', ['Jorge Jose Carvalho Salomao']],
  ['Oziel Souza Carvalho', 'Brasil', 'Campeão brasileiro em 1998', ['Oziel Souza Carvalho']],
  ['José Carlos Alves', 'Brasil', 'Campeão brasileiro em 1993', ['Jose Carlos Alves']],
  ['Linneu Mendes Monteiro', 'Brasil', 'Campeão brasileiro em 1984', ['Linneu Mendes Monteiro']],
  ['Marcelo Ciro Martins', 'Brasil', 'Campeão brasileiro em 2010', ['Marcelo Ciro Martins Silva', 'Marcelo Ciro Martins']],
  ['João de Deus Oliveira', 'Brasil', 'Campeão brasileiro em 1994', ['Joao Deus Oliveira Carvalho']],
  ['Wilson Nunes da Silva', 'Brasil', 'Campeão brasileiro em 1985', ['Wilson Nunes Silva']],
  ['Alexander Shvartsman', 'Rússia', 'Campeão mundial em 1987, 1989, 1993, 1996 e 2008', ['Шварцман А.М.']],
  ['Gavril Kolesov', 'Rússia', 'Campeão mundial em 1996, 2000, 2002 e 2012', ['Колесов Г.']],
  ['Aleksandr Kandaurov', 'União Soviética', 'Campeão do primeiro mundial, em 1985', ['Кандауров А.']],
  ['Ion Dosca', 'Moldávia', 'Campeão mundial em 1993 e 1999', ['Доска И.']],
  ['Nikolay Struchkov', 'Rússia', 'Campeão mundial em 2006, 2007 e 2013', ['Стручков Н.', 'Стручков Н.К.']],
  ['Sergey Belosheev', 'Ucrânia', 'Campeão mundial em 2009 e 2015', ['Белошеев С.']],
  ['Andrey Valyuk', 'Belarus', 'Campeão mundial em 1997 e 2005', ['Валюк А.']],
  ['Yuri Korolev', 'Rússia', 'Campeão mundial em 2003', ['Королёв Ю.Б.']],
  ['Igor Mikhalchenko', 'Belarus', 'Campeão mundial em 2017 e 2019', ['Михальченко И.', 'Михальченко']],
  ['Arkadiy Plakhin', 'Belarus', 'Campeão mundial em 1994', ['Плакхин А.']],
  ['Oleg Dashkov', 'Rússia', 'Campeão mundial em 2011', ['Дашков О.']],
  ['Valery Grebenkin', 'Ucrânia', 'Campeão mundial em 1998', ['Гребёнкин В.']],
  ['Murodoullo Amrilloev', 'Tajiquistão', 'Campeão mundial em 1993', ['Амриллоев М.']],
  ['Iser Kuperman', 'União Soviética', 'Sete vezes campeão mundial nas damas de 100 casas', ['Куперман И.', 'Куперман']],
  ['Vladimir Vigman', 'União Soviética', 'Vice-campeão mundial em 1985, 1987 e 1989', ['Вигман В.']],
  ['Igor Makarenkov', 'Ucrânia', 'Vice-campeão mundial em 1999', ['Макаренков И.']],
  ['Gennady Shapiro', 'Letônia', 'Terceiro no mundial de 1996', ['Шапиро Г.']],
  ['Viktor Litvinovich', 'União Soviética', 'Campeão soviético em 1965, 1971 e 1979', ['Литвинович В.', 'Литвинович В.С.']],
  ['Boris Blinder', 'União Soviética', 'Campeão soviético em 1934 e 1952', ['Блиндер Б.', 'Блиндер Б.М.']],
  ['Igor Timkovsky', 'União Soviética', 'Campeão soviético em 1934', ['Тимковский И.'], 1941],
  ['Vasily Medkov', 'União Soviética', 'Campeão soviético em 1924, 1925 e 1928', ['Медков В.', 'Медков В.В.'], 1933],
  ['Vitaly Gabrielyan', 'União Soviética', 'Campeão soviético em 1966, 1969, 1973 e 1977', ['Габриелян В.', 'Габриелян В.Р.']],
  ['Zinovy Tsirik', 'União Soviética', 'Seis vezes campeão soviético', ['Цирик З.И.', 'Цирик З.']],
  ['Vasily Sokov', 'União Soviética', 'Campeão soviético em 1938 e grande teórico', ['Соков В.'], 1945],
];
// Aparecem também na categoria Lendas: indicados por jogadores e conferidos nos títulos soviéticos e mundiais.
const LENDAS = new Set(['Alexander Shvartsman', 'Iser Kuperman', 'Viktor Litvinovich', 'Vasily Sokov', 'Boris Blinder', 'Zinovy Tsirik', 'Igor Timkovsky', 'Vasily Medkov', 'Vitaly Gabrielyan', 'Arkadiy Plakhin']);
const le = (f, cp) => { const b = fs.readFileSync(f); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder(cp).decode(b); } return t.replace(/\r/g, ''); };
const t = le(process.argv[2], 'windows-1251') + '\n\n' + le(process.argv[3], 'windows-1252'), de = new Map(LISTA.flatMap((m, i) => m[3].map((n) => [n, i])));
const jogos = LISTA.map(() => []), vistos = new Set(); let br = 0, cortadas = 0;
function prefixo(ls) { let s = codifica(R.inicial(), ls); if (s) return s; let a = 0, b = ls.length; while (b - a > 1) { const m = (a + b) >> 1; const x = codifica(R.inicial(), ls.slice(0, m)); if (x) a = m; else b = m; } return codifica(R.inicial(), ls.slice(0, a)) || ''; }
for (const g of t.split(/\n\s*\n(?=\[White )/)) {
  const c = Object.fromEntries([...g.matchAll(/\[(\w+) "([^"]*)"\]/g)].map((x) => [x[1], x[2].trim()])); if (c.FEN || (!de.has(c.White) && !de.has(c.Black))) continue;
  const ls = g.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^()]*\)/g, ' ').match(/[a-h][1-8](?:[-x:][a-h][1-8])+/g); if (!ls) continue;
  const s = prefixo(ls.map((x) => x.replace(/:/g, 'x'))); if (c.GameType === '26') { br++; if (s.length < ls.length) cortadas++; } if (s.length < 16) continue;
  const r = { '2-0': 1, '1-0': 1, '0-2': 2, '0-1': 2, '1-1': 0, '1/2-1/2': 0 }[(c.Result || '').replace(/t$/, '')] ?? '';
  for (const [n, k] of [[c.White, 'b'], [c.Black, 'p']]) if (de.has(n)) { const i = de.get(n), ate = LISTA[i][4]; if (ate && !(+(c.Date || '').slice(0, 4) <= ate && +c.Date.slice(0, 4) > 0)) continue; const id = i + k + s; if (!vistos.has(id)) { vistos.add(id); jogos[i].push([(c.Date || '').slice(0, 4).replace(/\D/g, '') || '0', k, r, s]); } }
}
const sai = []; LISTA.forEach((m, i) => { const l = jogos[i].sort((a, b) => b[0] - a[0]).slice(0, 600); sai.push('#' + [...m.slice(0, 3), ...(LENDAS.has(m[0]) ? ['L'] : [])].join('\t')); for (const [ano, k, r, s] of l) sai.push([k, r, ano, s].join('\t')); console.log(m[0], l.length, 'partidas', l.at(-1)?.[0], 'a', l[0]?.[0]); });
console.log('brasileiras', br, 'interrompidas por lance ilegal', cortadas);
fs.writeFileSync(path.join(__dirname, '../ui/mestres.txt'), sai.join('\n')); console.log(fs.statSync(path.join(__dirname, '../ui/mestres.txt')).size);
