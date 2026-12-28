'use strict';
// Desenhos dos torneios, todos feitos com peças de damas: taça, formatos, bandeiras e cenas dos torneios prontos.
const pecaTn = (x, y, r, c = 'b') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c === 'b' ? '#F4F6F8' : c === 'o' ? '#E3B341' : '#0C0D0F'}" stroke="${c === 'p' ? '#7F8894' : 'none'}" stroke-width="${Math.max(1, r * .12).toFixed(1)}"/>${r > 6 ? `<circle cx="${x}" cy="${y}" r="${(r * .62).toFixed(1)}" fill="none" stroke="${c === 'p' ? '#5B636E' : c === 'o' ? '#9A7420' : '#BFC7D0'}" stroke-width="${(r * .1).toFixed(1)}"/>` : ''}`;
const coroaTn = (x, y, k, cor) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-9 6l-2.500-12 6 4.500L0-8l5.500 6.500 6-4.500L9 6z" fill="${cor}"/>`;
// A taça, com uma dama gravada no bojo.
const TACA_TN = `<svg class="tn-trofeu" viewBox="0 0 120 140" aria-hidden="true"><defs>
  <linearGradient id="tn-ouro" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#A87418"/><stop offset=".2" stop-color="#F0C75A"/><stop offset=".34" stop-color="#FFF0BC"/><stop offset=".52" stop-color="#E8B63A"/><stop offset=".82" stop-color="#B27C1C"/><stop offset="1" stop-color="#8A5C10"/></linearGradient>
  <linearGradient id="tn-alca" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FBE3A0"/><stop offset=".55" stop-color="#D9A32F"/><stop offset="1" stop-color="#966614"/></linearGradient></defs>
  <g fill="none" stroke="url(#tn-alca)" stroke-width="5" stroke-linecap="round"><path d="M29 27C13 20 4 30 9 45c4 13 16 21 32 23"/><path d="M91 27c16-7 25 3 20 18-4 13-16 21-32 23"/></g>
  <path d="M26 17c0 33 9 57 34 63 25-6 34-30 34-63z" fill="url(#tn-ouro)"/><path d="M33.500 56C40 71 49 77 60 80c11-3 20-9 26.500-24C79 65 70 69 60 69s-19-4-26.500-13z" fill="#7D5210" opacity=".34"/>
  <ellipse cx="60" cy="17" rx="36" ry="6.500" fill="#FBE6A6"/><ellipse cx="60" cy="17.500" rx="31" ry="4.300" fill="#74500F"/>
  <circle cx="60" cy="44" r="14.500" fill="#8A5E14" opacity=".9"/><circle cx="60" cy="44" r="14.500" fill="none" stroke="#FBE6A6" stroke-width="1.600"/><circle cx="60" cy="44" r="11" fill="none" stroke="#D9A32F" stroke-width="1"/>${coroaTn(60, 44.5, .72, '#FBE6A6')}
  <path d="M54 78h12l-1.500 8h-9z" fill="#A87418"/><ellipse cx="60" cy="89" rx="10" ry="5" fill="url(#tn-ouro)"/><path d="M55.500 93c0 10-8 13-15 17h39c-7-4-15-7-15-17z" fill="url(#tn-ouro)"/><rect x="36" y="109" width="48" height="6" rx="3" fill="url(#tn-ouro)"/>
  <path d="M35 115h50l4 19a3 3 0 0 1-3 3H34a3 3 0 0 1-3-3z" fill="#121417" stroke="#4A505A" stroke-width="1.200"/><rect x="47" y="120" width="26" height="10" rx="1.500" fill="url(#tn-ouro)"/></svg>`;
const IC_FORMATO = (() => {
  const g = (linhas, pecas) => `<g fill="none" stroke="#6EA8DC" stroke-width="2" stroke-linejoin="round">${linhas}</g>${pecas}`, P = pecaTn;
  const cinco = Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI * .4; return [+(28 + 17 * Math.cos(a)).toFixed(1), +(23 + 17 * Math.sin(a)).toFixed(1)]; });
  return {
    chave: g('<path d="M6 6h13v11H6M6 27h13v11H6M19 11.500h13v21H19M32 22h13"/>', P(6, 6, 4) + P(6, 17, 4, 'p') + P(6, 27, 4) + P(6, 38, 4, 'p') + P(25, 11.5, 4) + P(25, 32.5, 4, 'p') + P(47, 22, 7, 'o')),
    todos: g(cinco.flatMap(([a, b], i) => cinco.slice(i + 1).map(([c, d]) => `<path d="M${a} ${b}L${c} ${d}"/>`)).join(''), cinco.map(([x, y], i) => P(x, y, 5, i % 2 ? 'p' : 'b')).join('')),
    suico: g('<path d="M10 7h36M10 22h26M10 37h16"/>', P(10, 7, 5) + P(46, 7, 5, 'o') + P(10, 22, 5) + P(36, 22, 5, 'p') + P(10, 37, 5, 'p') + P(26, 37, 5, 'p')),
    grupos: g('<rect x="2" y="2" width="22" height="18" rx="4"/><rect x="2" y="24" width="22" height="18" rx="4"/><path d="M24 11h10v22H24M34 22h8"/>', P(8.5, 7, 3) + P(17.5, 7, 3, 'p') + P(8.5, 15, 3, 'p') + P(17.5, 15, 3) + P(8.5, 29, 3) + P(17.5, 29, 3, 'p') + P(8.5, 37, 3, 'p') + P(17.5, 37, 3) + P(47, 22, 7, 'o')),
    duelo: g('<path d="M27 22h2"/>', P(14, 22, 12) + P(42, 22, 12, 'p')),
  };
})();
const formatoTn = (k) => `<svg class="tn-ic" viewBox="0 0 56 44" aria-hidden="true">${IC_FORMATO[k]}</svg>`;

// Bandeiras em 18 x 12.
const BANDEIRA = (() => {
  const h = (...c) => c.map((x, i) => `<rect y="${12 / c.length * i}" width="18" height="${12 / c.length + .1}" fill="${x}"/>`).join(''), v = (...c) => c.map((x, i) => `<rect x="${18 / c.length * i}" width="${18 / c.length + .1}" height="12" fill="${x}"/>`).join('');
  return {
    Brasil: '<rect width="18" height="12" fill="#009B3A"/><path d="M9 1.300L16.500 6 9 10.700 1.500 6z" fill="#FEDF00"/><circle cx="9" cy="6" r="2.600" fill="#002776"/><path d="M6.500 5.400q2.700-.5 4.900 1.300" stroke="#fff" stroke-width=".6" fill="none"/>',
    'Rússia': h('#fff', '#1C4FA0', '#D52B1E'), 'Ucrânia': h('#1F6FC4', '#FFD600'), 'Moldávia': v('#0B4EA2', '#FFD200', '#CC092F') + '<circle cx="9" cy="6" r="1.500" fill="#8A5A2B"/>',
    Belarus: '<rect width="18" height="8" fill="#CE1720"/><rect y="8" width="18" height="4" fill="#007C30"/><rect width="2" height="12" fill="#fff"/><path d="M1 0v12" stroke="#CE1720" stroke-width=".9" stroke-dasharray="1.200 .8"/>',
    'Letônia': '<rect width="18" height="12" fill="#9E3039"/><rect y="4.800" width="18" height="2.400" fill="#fff"/>', 'Tajiquistão': '<rect width="18" height="12" fill="#fff"/><rect width="18" height="3.500" fill="#C00"/><rect y="8.500" width="18" height="3.500" fill="#060"/><circle cx="9" cy="6" r="1.300" fill="#F8C300"/>',
    'União Soviética': '<rect width="18" height="12" fill="#C8102E"/><path d="M4.500 1.500l.9 2.100 2.200.2-1.700 1.500.5 2.200-1.900-1.200-1.900 1.200.5-2.200-1.700-1.500 2.200-.2z" fill="#FFD700"/>',
  };
})();
const bandeira = (p) => (BANDEIRA[p] ? `<svg class="bandeira" viewBox="0 0 18 12" aria-hidden="true">${BANDEIRA[p]}</svg>` : '');
const comBandeira = (p) => bandeira(p) + esc(p || '');

// A cena de cada torneio pronto. Os rostos são os dos próprios jogadores.
const globoTn = () => { // um globo em casas de tabuleiro
  const R = 47, X = 160, Y = 64, N = 8; let s = '';
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
    if ((i + k) % 2) continue; const la = (q) => -Math.PI / 2 + Math.PI * q / N, lo = la, q = (a, b) => `${(X + R * Math.cos(la(a)) * Math.sin(lo(b))).toFixed(1)} ${(Y + R * Math.sin(la(a))).toFixed(1)}`;
    s += `M${q(i, k)}L${q(i, k + .5)} ${q(i, k + 1)} ${q(i + .5, k + 1)} ${q(i + 1, k + 1)} ${q(i + 1, k + .5)} ${q(i + 1, k)} ${q(i + .5, k)}z`;
  }
  return `<circle cx="${X}" cy="${Y}" r="${R}" fill="#DEE3E6"/><path d="${s}" fill="#4F86AE"/>`;
};
const CENAS_TN = {
  duelo: (o) => `<span class="tn-cena frente">${o.jog.map((p) => Torneios.rosto(p)).join('<i>×</i>')}</span>`,
  mundo: () => `<svg class="tn-cena" viewBox="0 0 320 128" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="128" fill="#143A44"/>${globoTn()}${pecaTn(66, 78, 16, 'p')}${pecaTn(38, 40, 10)}${pecaTn(254, 46, 16)}${pecaTn(284, 86, 10, 'p')}${coroaTn(254, 47, .7, '#8B95A1')}</svg>`,
  times: (o) => `<span class="tn-cena times">${o.times.map((x, i) => `<svg viewBox="${i ? '-5 0 18 12' : '-.5 -1.5 21 15'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${BANDEIRA[x.nome] || ''}</svg>`).join('')}</span>`,
  voce: () => `<svg class="tn-cena" viewBox="0 0 320 128" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="128" fill="#3A2B52"/>${[[196, 26], [240, 26], [284, 26], [174, 64], [218, 64], [262, 64], [306, 64], [196, 102], [240, 102], [284, 102]].map(([x, y], i) => pecaTn(x, y, 16, 'p') + (i % 3 ? '' : coroaTn(x, y + 1, .65, '#E3B341'))).join('')}${pecaTn(76, 64, 30)}</svg>`,
};
