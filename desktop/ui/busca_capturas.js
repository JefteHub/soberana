'use strict';
// Busca avançada: capturas. "5 peças em até 2 tempos" = somando o que um lado tomou em 2 lances seguidos dele.
// Só as partidas que passam nos outros filtros são lidas; o resultado fica guardado em cada partida.
const VAZIA_CAP = { cn: '', cx: '', ct: '1', cl: '', cs: '', ca1: '', ca2: '', dm: '', dl: '', pf1: '', pf2: '' };
Object.assign(VAZIA, VAZIA_CAP); GRUPOS_BUSCA.cap = ['cn', 'ca1', 'ca2', 'dm', 'pf1', 'pf2'];
const temCaptura = (f) => GRUPOS_BUSCA.cap.some((k) => f[k] !== '');
// Por lance: peças tomadas, mais 16 quando a pedra virou dama. O último valor é o número de peças no fim.
function lancesCaptura(x) {
  let pos = x.c[11] ? Regras.deFen(x.c[11]) : Regras.inicial(); if (!pos) return new Uint8Array();
  const u = new Uint8Array(x.q + 1); let n = pecas(pos), i = 0;
  for (; i < x.q; i++) { const m = Regras.lances(pos)[x.c[12].charCodeAt(i) - 40]; if (!m) break; const a = pos.p[m.cam[0]]; pos = Regras.aplica(pos, m); n -= m.cap.length; u[i] = m.cap.length | (pos.p[m.cam.at(-1)] !== a ? 16 : 0); }
  const r = u.slice(0, i + 1); r[i] = n; return r;
}
// Devolve { i, n } (onde começa e quantas peças) ou null. `quem` = lados que contam: 1, -1.
function achaCaptura(u, comeca, f, quem) {
  const fim = u.length - 1, exato = f.cx === 'e', N = +f.cn, dois = f.cl === 's', a = f.ca1 ? 2 * (+f.ca1 - 1) : 0, z = Math.min(fim, f.ca2 ? 2 * +f.ca2 : fim);
  const serve = (n) => (exato ? n === N : n >= N); let melhor = null;
  for (const lado of dois ? [0] : quem) {
    if (f.ct === 'p') { let n = 0, i = -1; for (let j = a; j < z; j++) { const meu = dois || (j % 2 ? -comeca : comeca) === lado, k = u[j] & 15; if (meu && k && i < 0) i = j; n += meu ? k : f.cs ? -k : 0; } if (serve(n)) return { i: Math.max(0, i), n }; continue; }
    const T = +f.ct;
    for (let j = a; j < z; j++) {
      if (!dois && (j % 2 ? -comeca : comeca) !== lado) continue;
      let n = 0; const ate = dois ? j + 2 * T : j + 2 * T - 1;
      for (let q = j; q < ate && q < z; q++) { const k = u[q] & 15; n += dois || !((q - j) % 2) ? k : f.cs ? -k : 0; }
      if (f.cs && !dois && ate < z) n -= u[ate] & 15; // a retomada logo depois também conta como peça entregue
      if (serve(n) && (!melhor || n > melhor.n)) melhor = { i: j, n };
    }
  }
  return melhor;
}
// Chamado por procura() com as partidas que já passaram nos outros filtros.
function filtraCapturas(L, f, ladosDe) {
  const b = S.b; b.capFalta = false; if (!temCaptura(f)) { b.momento = null; return L; }
  const falta = L.filter((x) => !x.caps);
  if (falta.length > 600) { b.capFalta = true; leCapturas(falta); return []; }
  for (const x of falta) x.caps = lancesCaptura(x);
  b.momento = new Map();
  return L.filter((x) => {
    const u = x.caps, fim = u.length - 1, comeca = x.c[11] && !/^W/i.test(x.c[11]) ? -1 : 1, quem = (v) => (v === 'b' ? [1] : v === 'p' ? [-1] : v === 'j' ? ladosDe(x).map(([k]) => (k === 'b' ? 1 : -1)) : [1, -1]);
    if (f.pf1 !== '' && u[fim] < +f.pf1 || f.pf2 !== '' && u[fim] > +f.pf2) return false;
    let m = null;
    if (f.dm !== '') { const q = quem(f.dl); for (let j = 0; j < Math.min(fim, 2 * +f.dm); j++) if (u[j] & 16 && q.includes(j % 2 ? -comeca : comeca)) { m = { i: j, n: 0 }; break; } if (!m) return false; }
    if (f.cn !== '') { m = achaCaptura(u, comeca, f, quem(f.cl)); if (!m) return false; }
    if (m) b.momento.set(x, m); return true;
  });
}
async function leCapturas(L) {
  const b = S.b, vez = b.capVez = (b.capVez || 0) + 1;
  for (let i = 0, t = performance.now(); i < L.length; i++) {
    L[i].caps = lancesCaptura(L[i]);
    if (performance.now() - t > 40) { mostraPreparo(`Lendo as capturas: ${num(i)} de ${num(L.length)} partidas`, i / L.length); await espera(0); if (b.capVez !== vez || S.b !== b) return; t = performance.now(); }
  }
  b.capFalta = false; if (S.aba === 'busca') { procura(); listaBusca(); }
}
const textoCaptura = (x) => { const m = S.b.momento?.get(x), f = S.b.f; if (!m) return ''; const l = Math.floor(m.i / 2) + 1; return f.cn === '' ? `dama no lance ${l}` : `${m.n} ${m.n === 1 ? 'peça' : 'peças'}${f.ct === 'p' ? '' : ` no lance ${l}`}`; };
// O nó logo antes da captura achada, para a partida abrir já no momento certo.
function noDoMomento(x, arv) { const m = S.b.momento?.get(x); let n = arv.raiz; if (m && S.b.f.ct !== 'p') for (let i = 0; i < m.i && n.filhos[0]; i++) n = n.filhos[0]; return n; }
function etiquetaCaptura(f) {
  const quem = { b: ' das brancas', p: ' das pretas', j: ' do jogador', s: ' somando os dois lados' };
  return [f.cn && [['cn'], `${f.cx ? 'Exatas' : 'Pelo menos'} ${f.cn} ${f.cn === '1' ? 'peça' : 'peças'} ${f.ct === 'p' ? 'na partida' : f.ct === '1' ? 'em 1 tempo' : `em até ${f.ct} tempos`}${quem[f.cl] || ''}${f.cs ? ', de lucro' : ''}`],
    (f.ca1 || f.ca2) && [['ca1', 'ca2'], `Captura entre os lances ${f.ca1 || '1'} e ${f.ca2 || 'o fim'}`], f.dm && [['dm'], `Dama até o lance ${f.dm}${quem[f.dl] || ''}`], (f.pf1 || f.pf2) && [['pf1', 'pf2'], `Peças no fim: ${f.pf1 || '…'}–${f.pf2 || '…'}`]];
}
function htmlCapturas(esc1, campo, faixa) {
  const lado = [['', 'Qualquer lado'], ['j', 'O jogador buscado'], ['b', 'Brancas'], ['p', 'Pretas']];
  return `${campo('cn', 'Peças tomadas', `<div class="par-cap">${esc1('cx', [['', 'Pelo menos'], ['e', 'Exatamente']])}${esc1('cn', [['', 'Tanto faz'], ...Array.from({ length: 12 }, (_, i) => [String(i + 1), String(i + 1)])])}</div>`)}
    ${campo('ct', 'Em quantos tempos', esc1('ct', [['1', '1 tempo, de uma vez'], ['2', 'Até 2 tempos'], ['3', 'Até 3 tempos'], ['4', 'Até 4 tempos'], ['5', 'Até 5 tempos'], ['p', 'Na partida inteira']]))}
    ${campo('cl', 'Quem tomou', esc1('cl', [...lado, ['s', 'Os dois, somados']]))}
    <label class="linha inteira" title="Desconta as peças que o adversário tomou no mesmo trecho">Contar só o lucro<input type="checkbox" name="cs" ${S.b.f.cs ? 'checked' : ''}></label>
    ${campo('ca1', 'Entre os lances', faixa('ca', 'number', 'Lance'))}
    ${campo('dm', 'Fez dama até o lance', `<div class="par-cap"><input type="number" min="1" name="dm" id="bu-dm" value="${S.b.f.dm}" placeholder="lance">${esc1('dl', lado)}</div>`)}
    ${campo('pf1', 'Peças no fim', faixa('pf', 'number', 'Peças'))}
    <p class="fraco inteira">Um tempo é um lance de quem está tomando. A partida abre no momento da captura.</p>`;
}
