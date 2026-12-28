'use strict';
// Ícones da parte de jogar: ritmo do relógio, posição inicial, resultado e botões da partida.
const desenho = (d) => `<svg class="ic" viewBox="0 0 24 24">${d}</svg>`;
const RITMO = {
  bala: ['Bala', '#E79A2B', '<g transform="translate(12 12) rotate(45) scale(1.15) translate(-12 -12)" fill="currentColor" stroke="none"><path d="M12 1.5c3 2.200 4.300 5 4.300 8.200V16H7.700V9.700c0-3.200 1.300-6 4.300-8.200Z"/><rect x="7.700" y="17.600" width="8.600" height="4" rx="1"/></g>'],
  blitz: ['Blitz', '#F2C230', '<path d="M14 1.500 4.500 13.500H11L9.500 22.500 19.500 9.800H13Z" fill="currentColor" stroke="none"/>'],
  rapida: ['Rápida', '#6DB35B', '<g stroke-width="2.200"><circle cx="12" cy="13.800" r="7.800"/><path d="M12 9.500v4.300l2.800 1.800M9.500 2h5M12 2v4"/></g>'],
  classica: ['Clássica', '#8FA9CC', '<path d="M6 2.500h12M6 21.500h12M7.500 3v3.500c0 2.500 4.500 4 4.500 5.500s-4.500 3-4.500 5.500V21M16.500 3v3.500c0 2.500-4.500 4-4.500 5.500s4.500 3 4.500 5.500V21" stroke-width="2"/>'],
  livre: ['Sem relógio', '#7F8893', '<path d="M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c4 0 8-10 12-10a5 5 0 0 1 0 10c-2 0-3-1-6-5Z" stroke-width="2"/>'],
};
const IC_JOGO = {
  n: desenho('<rect x="3.500" y="3.500" width="17" height="17" rx="1.500"/><path d="M3.500 12h17M12 3.500v17"/><path d="M12 3.500h8.500V12H12ZM3.500 12H12v8.500H3.500Z" fill="currentColor" stroke="none" opacity=".45"/>'),
  t: desenho('<rect x="3.500" y="3.500" width="17" height="17" rx="3.500"/><g fill="currentColor" stroke="none"><circle cx="8.300" cy="8.300" r="1.600"/><circle cx="15.700" cy="8.300" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="8.300" cy="15.700" r="1.600"/><circle cx="15.700" cy="15.700" r="1.600"/></g>'),
  l: desenho('<path d="M12 6.500C10 5 7 4.500 3 4.500v14c4 0 7 .5 9 2 2-1.500 5-2 9-2v-14c-4 0-7 .5-9 2ZM12 6.500v14"/>'),
  p: desenho('<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>'),
  dica: desenho('<path d="M9 18h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7Z"/>'),
  volta: desenho('<path d="M8 4 3.500 8.500 8 13M4 8.500h10a6 6 0 0 1 0 12H8"/>'),
  empate: desenho('<path d="M5 9h14M5 15h14" stroke-width="2.400"/>'),
  desiste: desenho('<path d="M5 22V3M5 4c5-2.500 8 2.500 14 0v10c-6 2.500-9-2.500-14 0"/>'),
};
// Ritmo pelo tempo estimado de 40 lances, igual ao Lidraughts.
function tipoRitmo(seg, inc) { const t = seg + 40 * inc; return t < 180 ? 'bala' : t < 480 ? 'blitz' : t < 1500 ? 'rapida' : 'classica'; }
const icRitmo = (k) => `<i class="ic-ritmo" style="color:${RITMO[k][1]}">${desenho(RITMO[k][2])}</i>`;
function ritmoGuardado(pdnTexto) {
  const m = /\[TimeControl "(\d+)\+([\d.]+)"\]/.exec(pdnTexto || '');
  if (!m) return { k: 'livre', nome: RITMO.livre[0], curto: '' };
  const s = +m[1], inc = +m[2], k = tipoRitmo(s, inc), min = s % 60 ? s + ' s' : s / 60 + (inc ? '' : ' min');
  return { k, nome: RITMO[k][0], curto: inc ? `${min} + ${inc}` : min };
}
// Uma linha do histórico: ritmo, resultado, sua cor, adversário e data.
function linhaPartida(x, i) {
  const r = ritmoGuardado(x.t), s = { V: ['ganhou', 'M7 12h10M12 7v10'], D: ['perdeu', 'M7 12h10'] }[x.r?.[0]] || ['empatou', 'M7.500 9.500h9M7.500 14.500h9'];
  if (x.auto) return `<button class="linha-partida" data-partida="${i}"><span class="lp-ritmo" title="${r.nome}">${icRitmo(r.k)}${r.curto ? `<small>${r.curto}</small>` : ''}</span><i class="lp-fim ${x.r === 'Empate' ? 'empatou' : 'auto'}">${x.r === 'Empate' ? desenho('<path d="M7.500 9.500h9M7.500 14.500h9"/>') : `<i class="pedrinha ${x.r === 'Brancas' ? 'clara' : ''}"></i>`}</i><b>${x.r === 'Empate' ? 'Empate' : x.r}</b><span class="lp-rival" title="Autojogo: ${esc(x.n)}">${esc(x.n)}</span><span class="lp-data">${esc(x.d)}</span></button>`;
  const rival = x.dxp || x.sosia || x.n === 'Força total' ? x.n : 'Nível ' + x.n;
  return `<button class="linha-partida" data-partida="${i}"><span class="lp-ritmo" title="${r.nome}">${icRitmo(r.k)}${r.curto ? `<small>${r.curto}</small>` : ''}</span>
    <i class="lp-fim ${s[0]}">${desenho(`<path d="${s[1]}"/>`)}</i><b>${esc(x.r)}</b>
    <span class="lp-rival"><i class="pedrinha ${x.eu === 1 ? 'clara' : ''}" title="Você jogou de ${x.eu === 1 ? 'brancas' : 'pretas'}"></i>${esc(rival)}</span><span class="lp-data">${esc(x.d)}</span></button>`;
}
