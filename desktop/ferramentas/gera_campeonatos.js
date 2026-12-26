// node ferramentas/gera_campeonatos.js <campeonatos.pdn> <russian2012.pdn> <partidas brasileiras.pdn> <jogadores.json> <hist.json>
//   ->  ui/partidas/campeonatos.txt  e  ui/ranking.txt (nome do jogador igual nos dois)
// Partidas: mesmo formato de gera_partidas.js, com um campo a mais no fim, o nome do campeonato. Da data só o ano é certo.
// Um nome só é ligado a um jogador do ranking quando não há outro com o mesmo sobrenome e a mesma inicial.
const fs = require('fs'), path = require('path'), R = require('../ui/regras'), { codifica } = require('../ui/partidas');
const [, , fIdf, fRus, fBra, fJog, fHist] = process.argv, MAX = 300; // da base russa entram até 300 partidas por jogador, das mais novas
const le = (f, cp = 'utf-8') => { const b = fs.readFileSync(f); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder(cp).decode(b); } };
const J = JSON.parse(le(fJog)), H = JSON.parse(le(fHist)), porId = new Map(J.map((j) => [j.id, j]));
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e' };
const letras = (n) => [...n].map((c) => { const l = c.toLowerCase(), t = TR[l]; return t === undefined ? c : c === l ? t : t.charAt(0).toUpperCase() + t.slice(1); }).join('');
// Letras acentuadas que a base brasileira perdeu.
const conserta = (n) => n.replace(/n\?(?=[au])/g, 'nc').replace(/s\?/g, 'se').replace(/M\?/g, 'Ma').replace(/u\?/g, 'ui').replace(/a\?j/g, 'auj').replace(/t\?n/g, 'ton').replace(/([imv o])\?o/g, '$1ao');
const limpa = (n) => conserta(String(n || '')).replace(/\(.*?\)/g, ' ').replace(/[\t\n,]/g, ' ').replace(/\.(?=\S)/g, '. ').replace(/\s+/g, ' ').replace(/[ .]+$/, '').trim();
function nome(n) { n = limpa(n); if (n === n.toUpperCase() && n.replace(/[^\p{L}]/gu, '').length > 3) n = n.replace(/\p{L}+/gu, (w) => w[0] + w.slice(1).toLowerCase()); return letras(n); }
// Aproxima grafias diferentes do mesmo sobrenome russo: Valyuk, Valiuk; Belosheyev, Belosheev.
const dobra = (n) => letras(n).normalize('NFD').toLowerCase().replace(/[^a-z]/g, '').replace(/shch|sch|sh/g, 's').replace(/zh/g, 'z').replace(/kh/g, 'h').replace(/ch|ts|tz|ck/g, 'c').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/j/g, 'y').replace(/y(?=[eo])|i(?=e)/g, '').replace(/yo/g, 'e').replace(/y/g, 'i').replace(/i+/g, 'i').replace(/(.)\1/g, '$1');
const inicial = (w) => letras(w || '')[0]?.toLowerCase() || '';
const chaves = new Map(), sobre = new Map(), poeEm = (m, k, id) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(id); };
for (const j of J) for (const n of [j.lat, j.cir]) { const p = limpa(n).split(' '); if (p.length < 2) continue; poeEm(chaves, dobra(p[0]) + '|' + inicial(p[1]), j.id); poeEm(sobre, dobra(p[0]), j.id); }
const FIXO = { // nomes que não casam sozinhos, quase todos brasileiros
  h1075: 'Jose Carlos Alves', h1110: 'Antonio Ivo Espirito Santo Viana', h1247: 'Humberto Bifolco', h1281: 'Jose Pereira Bonfim', h1351: 'Augusto Amilcar Mariano Carvalho|Amilcar Augusto Mariano Carvalho|Augusto Carvalho|Augusto Almicar Mariano Carvalho', h1353: 'Joao Deus Oliveira Carvalho', h1355: 'Miguel Cavalcante Silva|Miguel Cavalcante', h1414: 'Ciro Goncalves Barreto|Ciro Barreto Goncalves Barreto', h1421: 'Gilberto Laureano Cunha|Gilberto Lauriano Cunha', h1422: 'Gildo Oliveira Silva', h4147: 'Vinicius Damir Pereira Silva|Vinicius Damir P. Silva|Vinicius Damir', h1448: 'Jorge Jose Carvalho Salomao', h1449: 'Carlos Cavalcante Oliveira|Carlos Cavalcante de Oliveira', h1450: 'Genaldo Gonzaga Silva', h1663: 'Geronil Marciano Batalha', h1705: 'Alcebiades Gonzaga Souza', h1849: 'Jacimar Mongim', h1862: 'Francisco Jovino Cunha Leite', h2284: 'Lourival Mendes Franca', h2317: 'Jose Pinto Magdanelo', h2356: 'Marcelo Ciro Martins Silva|Marcelo Ciro Martins', h2357: 'Francisco Marcelo Araujo Oliveira|Francisco Marcelo', h2472: 'Linneu Mendes Monteiro|Lineu Mendes Monteiro', h2475: 'Fernando Moretti', h2534: 'Nadim Yehia Naufal', h2546: 'Sergio Sales Nascimento', h3212: 'Walter Campos Souza', h1108: 'Antonio Candido Rosa', h1136: 'Marco Aurelio Soares Santos', h1954: 'Cenilio Alves Teixeira', h2233: 'Leandro Camara', h3508: 'Wesley Diego Souza Silva', h1109: 'Antonio Carlos Miranda', h1451: 'Eustaquio Patricio Souza', m7145: 'Priscila Leal Silva', m7771: 'Bruna Santana Romero', m7112: 'Ana Paula Araujo Brito', m7230: 'Gabriela Salvalaio Figueira|Gabriela Figueira', m7332: 'Joice Camila Bianchi|Joice C. Bianchi' };
const RUSSO_BR = { 'Ion Dosca': 'Доска Ион', 'Alexander Kandaurov': 'Кандауров Александр', 'Alexander Chvartsman': 'Шварцман Александр', 'Guenadi Shapiro': 'Шапиро Геннадий', 'Iser Kuperman': 'Куперман Исер', 'Markiel Fazilov': 'Фазылов Маркиэл', 'Vlademir Vigman': 'Вигман Владимир', 'Valery Grebenkin': 'Гребёнкин Валерий', 'Igor Makarenkov': 'Макаренков Игорь', 'Yury Korolev': 'Королёв Юрий', 'Gravil Kolesov': 'Колесов Гаврил', 'Andrey Valiuk': 'Валюк Андрей', 'Sergey Belosheev': 'Белошеев Сергей', 'Murodollo Amrilaev': 'Амриллаев Муродулло', 'Nikolay Struchkov': 'Стручков Николай', 'Oleg Dashkov': 'Дашков Олег', 'Bilosheyev Sergiy': 'Белошеев Сергей' };
const fixo = new Map(Object.entries(FIXO).flatMap(([id, l]) => l.split('|').map((n) => [n, id])));
const visto = new Map();
function acha(bruto, ano, brasil) {
  const n = limpa(bruto); if (fixo.has(n)) return fixo.get(n); const alt = RUSSO_BR[n]; if (brasil && !alt) return null;
  const p = (alt || n).split(' ').filter(Boolean); let c = p.length > 1 ? chaves.get(dobra(p[0]) + '|' + inicial(p[1])) : sobre.get(dobra(p[0] || ''));
  if (!c) return null; const pn = p.length > 1 ? dobra(p[1]).slice(0, 3) : '';
  // Com o primeiro nome por extenso, ele também tem de bater.
  if (pn.length === 3) c = new Set([...c].filter((id) => [porId.get(id).lat, porId.get(id).cir].some((n) => { const q = dobra(limpa(n).split(' ')[1] || ''); return q.length < 3 || q.startsWith(pn); })));
  const l = [...c].map((id) => porId.get(id)).filter((j) => /IGM|IM$/.test(j.tit) && (!j.nasc || !ano || ano - j.nasc >= 9));
  // Com só o sobrenome, ou com mais de um candidato no ranking, é preciso um único mestre internacional e ninguém mais.
  return c.size === 1 && l.length === 1 ? l[0].id : p.length === 1 && l.length === 1 ? l[0].id : null;
}
const exibe = (id) => FIXO[id] ? FIXO[id].split('|')[0] : letras(porId.get(id).lat);
// Quem também está em mestres.txt: a página do jogador mostra o título e o sósia.
const MESTRE = { h2284: 'Lourival Mendes França', h1351: 'Augusto Carvalho', h1414: 'Ciro Gonçalves Barreto', h1450: 'Genaldo Gonzaga', h1448: 'Jorge Salomão', h1075: 'José Carlos Alves', h2472: 'Linneu Mendes Monteiro', h2356: 'Marcelo Ciro Martins', h1353: 'João de Deus Oliveira' };
for (const [b, m] of Object.entries({ 'Ion Dosca': 'Ion Dosca', 'Alexander Kandaurov': 'Aleksandr Kandaurov', 'Alexander Chvartsman': 'Alexander Shvartsman', 'Guenadi Shapiro': 'Gennady Shapiro', 'Vlademir Vigman': 'Vladimir Vigman', 'Valery Grebenkin': 'Valery Grebenkin', 'Igor Makarenkov': 'Igor Makarenkov', 'Yury Korolev': 'Yuri Korolev', 'Gravil Kolesov': 'Gavril Kolesov', 'Andrey Valiuk': 'Andrey Valyuk', 'Sergey Belosheev': 'Sergey Belosheev', 'Murodollo Amrilaev': 'Murodoullo Amrilloev', 'Nikolay Struchkov': 'Nikolay Struchkov', 'Oleg Dashkov': 'Oleg Dashkov' })) { const i = acha(b, 0, true); if (i) MESTRE[i] = m; else console.log('mestre fora do ranking:', b); }
for (const [r, m] of [['Михальченко Игорь', 'Igor Mikhalchenko'], ['Плахин Аркадий', 'Arkadiy Plakhin']]) { const i = acha(r, 0); if (i) MESTRE[i] = m; else console.log('mestre fora do ranking:', r); }
const EV = [[/correspond|переписк|email|СЛШИ|\$RC|МАРШ/i, null], [/Чемпионат мира.*женщ/i, 'Campeonato Mundial Feminino'], [/Молод.*мира|мира.*(юни|кадет)/i, 'Mundial de jovens'], [/Чемпионат мира/i, 'Campeonato Mundial'], [/Европы.*(юни|кадет)|Молод.*Европ/i, 'Europeu de jovens'], [/Чемпионат Европы/i, 'Campeonato Europeu'], [/Клубный чемпионат Европы/i, 'Europeu de clubes'], [/Кубок СССР/i, 'Copa da União Soviética'], [/Чемпионат СССР/i, 'Campeonato da União Soviética'], [/Чемпионат РСФСР|Чемпионат России/i, 'Campeonato da Rússia'], [/Кубок России/i, 'Copa da Rússia'], [/Чемпионат Латвии/i, 'Campeonato da Letônia'], [/Чемпионат Беларуси|Белоруссии|БССР/i, 'Campeonato da Belarus'], [/Чемпионат Украины|УССР/i, 'Campeonato da Ucrânia'], [/Чемпионат Молд/i, 'Campeonato da Moldávia'], [/Чемпионат Москвы/i, 'Campeonato de Moscou'], [/Чемпионат (Ленинграда|Санкт|С\.?-?Пет)/i, 'Campeonato de São Petersburgo'], [/Чемпионат Риги/i, 'Campeonato de Riga'], [/Кубок мира/i, 'Copa do Mundo'], [/матч/i, 'Match'], [/мемориал|памяти/i, 'Torneio memorial']];
function evento(e, onde) {
  if (onde !== 'r') return onde === 'b' ? limpa(e).replace(/^Camp\. /, 'Campeonato ').replace(/^(\d+) (?=Camp)/, '$1º ').replace(/ - .*$/, '').replace(/[ .]+$/, '') : e;
  for (const [r, n] of EV) if (r.test(e)) return n; return 'Torneio';
}
const sai = [], vistos = new Set(), quantas = new Map(), conta = { i: 0, b: 0, r: 0 }; let fora = 0;
function poe(b, onde) {
  const c = Object.fromEntries([...b.matchAll(/\[(\w+) "([^"]*)"\]/g)].map((x) => [x[1], x[2].trim()])), ano = +(c.Date || '').slice(0, 4) || 0; if (!c.White || !c.Black) return;
  const ids = [acha(c.White, ano, onde === 'b'), acha(c.Black, ano, onde === 'b')], ev = evento(c.Event || '', onde);
  if (ev === null || (onde === 'r' && (!ids.some((i) => i && (quantas.get(i) || 0) < MAX) || !ano)) || (onde === 'b' && (/correspond/i.test(ev) || !(ids.some(Boolean) || /brasileiro|mundial/i.test(ev))))) return;
  const p = c.FEN ? R.deFen(c.FEN) : R.inicial(); if (!p) return; const ls = b.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^()]*\)/g, ' ').match(/[a-h][1-8](?:[-x:][a-h][1-8])+/g); if (!ls) return;
  const T = ls.map((x) => x.replace(/:/g, 'x')); let s = codifica(p, T);
  if (!s) { let a = 0, z = T.length; while (z - a > 1) { const m = (a + z) >> 1; codifica(p, T.slice(0, m)) ? a = m : z = m; } s = a >= 16 && a > T.length * .5 ? codifica(p, T.slice(0, a)) : null; }
  if (!s || s.length < 12) { fora++; return; }
  const fen = R.fen(p) === R.fen(R.inicial()) ? '' : R.fen(p), k = ano + fen + s.slice(0, 30); if (vistos.has(k)) return; vistos.add(k);
  for (const i of ids) if (i) quantas.set(i, (quantas.get(i) || 0) + 1);
  const res = { '1-0': 1, '2-0': 1, '0-1': 2, '0-2': 2, '1/2-1/2': 0, '1-1': 0 }[(c.Result || '').replace(/t$/, '')] ?? ''; conta[onde]++;
  sai.push([ano, [ids[0] ? exibe(ids[0]) : nome(c.White), ids[1] ? exibe(ids[1]) : nome(c.Black), '', '', res, '', '', '', ano ? (Date.UTC(ano, 0, 1) / 1000).toString(36) : '0', '', fen, s, ev]]);
}
const corta = (t) => t.replace(/\r/g, '').split(/\n\s*\n(?=\[(?:White|Event) )/);
for (const b of corta(le(fIdf))) poe(b, 'i');
for (const b of corta(le(fBra, 'windows-1252'))) poe(b, 'b');
const ano = (b) => +(b.match(/\[Date "(\d{4})/) || [])[1] || 0;
for (const b of corta(le(fRus, 'windows-1251')).map((b) => [ano(b), b]).sort((a, z) => z[0] - a[0])) poe(b[1], 'r');
sai.sort((a, b) => b[0] - a[0]); const vezes = new Map();
const id = (t) => { let h = 2166136261; for (const x of t) h = Math.imul(h ^ x.charCodeAt(0), 16777619); const k = (h >>> 0).toString(36), n = vezes.get(k) || 0; vezes.set(k, n + 1); return 'C' + k + (n ? '_' + n : ''); };
const U = (f) => path.join(__dirname, '../ui', f); fs.writeFileSync(U('partidas/campeonatos.txt'), sai.map(([, l]) => [id(l.join('|')), ...l].join('\t')).join('\n') + '\n');
// O ranking ganha o nome usado nas partidas, os ratings de cada ano (2012 em diante) e quantas partidas há de cada um.
const lat = new Map(J.map((j) => [j.id[0] + '|' + j.lat.replace(/[^\x00-\x7F]/g, '') + '|' + j.r, j.id])); let k = 'h', semId = 0;
fs.writeFileSync(U('ranking.txt'), le(U('ranking.txt')).trim().split('\n').map((l) => {
  const c = l.split('\t').slice(0, 8); if (l[0] === '#') { k = l[1]; return l; } const j = porId.get(c[7]); if (!j) { semId++; return l; }
  const h = H[j.id] || {}, a = []; for (let y = 2012; y <= 2026; y++) a.push(h[y] || ''); a[14] = c[3];
  return [exibe(j.id), ...c.slice(1), a.join(','), quantas.get(j.id) || '', MESTRE[j.id] || ''].join('\t');
}).join('\n') + '\n');
console.log(sai.length, 'partidas', conta, fora, 'fora;', quantas.size, 'jogadores do ranking com partidas; sem código', semId, fs.statSync(U('partidas/campeonatos.txt')).size, fs.statSync(U('ranking.txt')).size);
console.log([...quantas].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([i, n]) => exibe(i) + ' ' + n).join('; '));
