'use strict';
// De qual sorteio saiu a partida. As posições vêm das tabelas oficiais (sorteios_dados.js).
const TABELA_SORTEIO = { F: 'FMJD', I: 'IDF' };
const sorteios = {
  mapa: null, feitos: new Map(),
  // posição -> { ks: ['F:9-III'], nome: '9-III', tabela: 'FMJD', lances }
  porPos() {
    if (this.mapa) return this.mapa;
    const m = this.mapa = new Map();
    for (const t of 'FI') for (const [n, fen, lances, muda] of SORTEIOS[t]) { const s = m.get(fen); if (!s) m.set(fen, { ks: [`${t}:${n}`], nome: n, tabela: TABELA_SORTEIO[t], lances, muda }); else { s.ks.push(`${t}:${n}`); s.lances ||= lances; s.muda ||= muda; } }
    return m;
  },
  daFen(fen) { if (!this.feitos.has(fen)) { const p = Regras.deFen(fen); this.feitos.set(fen, (p && this.porPos().get(Regras.fen(p))) || null); } return this.feitos.get(fen); },
  daLinha(l) { let p = Regras.inicial(); for (const t of l.split(' ')) { const m = Regras.acha(p, t); if (!m) return null; p = Regras.aplica(p, m); } return this.daFen(Regras.fen(p)); },
  // As partidas jogadas aqui pela Tablita começam do início e guardam o sorteio no PDN.
  tablitaDe: (x) => x.pdn?.match(/\[Tablita "([^"]*)"/)?.[1] || '',
  de(x) { if (x.c[11]) return this.daFen(x.c[11]); const t = this.tablitaDe(x); return t ? this.daLinha(t) : null; },
};
// n: começo normal, s: sorteado, p: posição montada.
const comecoDe = (x) => (x.c[11] ? (sorteios.daFen(x.c[11]) || (!x.c[11].includes('K') && x.c[11].split(',').length === 23) ? 's' : 'p') : sorteios.tablitaDe(x) ? 's' : 'n');
const nomeComeco = (x) => { const s = sorteios.de(x); return s ? 'Sorteio ' + s.nome : comecoDe(x) === 's' ? 'Abertura sorteada' : 'Posição montada'; };
// Sorteios em que as pedras já começam fora do lugar: "b2 em g5".
const mudaSorteio = (t) => verLance(t).split(' ').map((x) => x.replace('-', ' em ')).join(', ');
const dicaSorteio = (s) => `Tabela ${[...new Set(s.ks.map((k) => TABELA_SORTEIO[k[0]] + ' ' + k.slice(2)))].join(', ')}${s.lances ? ': ' + verLance(s.lances) : s.muda ? ': ' + mudaSorteio(s.muda) : ''}`;
function filtroComeco(f) {
  if (!f.comeco && !f.sorteio) return null;
  return (x) => (f.sorteio ? !!sorteios.de(x)?.ks.includes(f.sorteio) : comecoDe(x) === f.comeco);
}
function htmlSorteios(v) {
  const conta = new Map(); for (const x of S.b.todas) { const s = sorteios.de(x); if (s) conta.set(s, (conta.get(s) || 0) + 1); }
  const lista = (t) => SORTEIOS[t].map(([n, fen, l, m]) => [`${t}:${n}`, n, l ? verLance(l) : m ? mudaSorteio(m) : '', conta.get(sorteios.daFen(fen)) || 0]).filter((x) => x[3]);
  return `<select name="sorteio" id="bu-sorteio"><option value="">Qualquer</option>${['F', 'I'].map((t) => `<optgroup label="Tabela ${TABELA_SORTEIO[t]}">${lista(t).map(([k, n, l, q]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}${l ? ' · ' + esc(l) : ''} (${num(q)})</option>`).join('')}</optgroup>`).join('')}</select>`;
}
// Aviso na partida aberta.
function htmlSorteio(a) {
  const s = a.base ? sorteios.daFen(a.base) : a.cab?.Tablita ? sorteios.daLinha(a.cab.Tablita) : null;
  if (!s) return sorteada(a) ? '<p class="sorteada"><b>Começo sorteado.</b> Em alguns torneios, a posição inicial é sorteada. Esta partida já começou assim.</p>' : '';
  const nome = s.lances && nomeAbertura(s.lances);
  return `<p class="sorteada"><b title="${esc(dicaSorteio(s))}">Sorteio ${s.nome}, tabela ${s.tabela}.</b> ${s.lances ? `${nome ? esc(nome) + ': ' : ''}${esc(verLance(s.lances))}.` : s.muda ? `Pedras fora do lugar: ${esc(mudaSorteio(s.muda))}.` : ''} <button type="button" class="elo-sorteio" data-sorteio="${s.ks[0]}">Ver as partidas deste sorteio</button></p>`;
}
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-sorteio]'); if (!t) return;
  const k = t.dataset.sorteio; troca('busca'); await abreBancoLocal(); S.b.f = { ...VAZIA, comeco: 's', sorteio: k }; S.b.abertos.add('abl'); procura(); if (S.aba === 'busca') desenhaBusca($('#pagina'));
});
