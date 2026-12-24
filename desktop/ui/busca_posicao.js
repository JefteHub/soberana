'use strict';
// Busca avançada: filtros que precisam repassar os lances de cada partida.
//   Material: as quantidades de pedras e damas que a partida teve em algum momento.
//   Posição: a partida passou pela posição aberta na aba de análise, em qualquer ordem de lances.
// A primeira vez leva alguns segundos; depois o material fica guardado em cada partida.
const CAMPOS_MAT = ['mbp', 'mbd', 'mpp', 'mpd'];
// Pedras e damas de cada lado em 16 bits: pedras brancas, damas brancas, pedras pretas, damas pretas.
function assinaturas(x) {
  let pos = x.c[11] ? Regras.deFen(x.c[11]) : Regras.inicial();
  if (!pos) return new Uint16Array();
  const s = new Set(), soma = () => { const f = Regras.fatos(pos.p); s.add(((f.wp - f.wk) << 12) | (f.wk << 8) | ((f.bp - f.bk) << 4) | f.bk); };
  soma();
  for (const ch of x.c[12]) { const m = Regras.lances(pos)[ch.charCodeAt(0) - 40]; if (!m) break; pos = Regras.aplica(pos, m); if (m.cap.length || Math.abs(pos.p[m.cam.at(-1)]) === 2) soma(); }
  return Uint16Array.from(s);
}
function mostraPreparo(t, fr) {
  const e = $('#bu-conta'); if (S.aba !== 'busca' || !e) return;
  e.innerHTML = `<h2>${t}</h2><progress value="${fr}" aria-label="${t}"></progress>`;
}
function preparaMaterial() {
  const b = S.b;
  return b.prepMat ??= (async () => {
    for (let i = 0; i < b.todas.length; i++) {
      b.todas[i].mat ??= assinaturas(b.todas[i]);
      if (i % 2500 === 2499) { mostraPreparo('Contando as peças das partidas…', i / b.todas.length); await espera(0); }
    }
    b.mat = true;
  })();
}
function preparaPosicao(fen) {
  const b = S.b, alvo = Regras.deFen(fen), k = Regras.fen(alvo), n = pecas(alvo), meu = b.pos = { fen, ids: null };
  (async () => {
    const ids = new Set();
    for (let i = 0; i < b.todas.length; i++) {
      if (b.pos !== meu) return;
      const x = b.todas[i];
      let pos = x.c[11] ? Regras.deFen(x.c[11]) : Regras.inicial();
      for (let j = 0; pos && pecas(pos) >= n; j++) {
        if (pecas(pos) === n && pos.vez === alvo.vez && Regras.fen(pos) === k) { ids.add(x); break; }
        const ch = x.c[12][j]; if (!ch) break;
        const m = Regras.lances(pos)[ch.charCodeAt(0) - 40]; if (!m) break;
        pos = Regras.aplica(pos, m);
      }
      if (i % 1500 === 1499) { mostraPreparo('Procurando a posição…', i / b.todas.length); await espera(0); }
    }
    if (b.pos !== meu) return;
    meu.ids = ids; if (S.aba === 'busca') { procura(); listaBusca(); }
  })();
}
// Chamado por procura(): devolve o teste extra, ou null quando nenhum desses filtros está ligado.
function filtroPosicional(f) {
  const b = S.b, mat = CAMPOS_MAT.map((k) => (f[k] === '' ? null : +f[k])), temMat = mat.some((v) => v !== null);
  if (temMat && !b.mat) preparaMaterial().then(() => { if (S.aba === 'busca') { procura(); listaBusca(); } });
  if (f.posicao && (!b.pos || b.pos.fen !== b.posFen) && b.posFen) preparaPosicao(b.posFen);
  if (!temMat && !f.posicao) return null;
  const casa = (s) => (mat[0] === null || s >> 12 === mat[0]) && (mat[1] === null || ((s >> 8) & 15) === mat[1]) && (mat[2] === null || ((s >> 4) & 15) === mat[2]) && (mat[3] === null || (s & 15) === mat[3]);
  return (x) => {
    if (temMat) { if (!b.mat && !x.mat) return false; x.mat ??= assinaturas(x); if (!x.mat.some(casa)) return false; }
    return !f.posicao || !!b.pos?.ids?.has(x);
  };
}
const esperandoBusca = () => !!(S.b && (S.b.capFalta || (CAMPOS_MAT.some((k) => S.b.f[k] !== '') && !S.b.mat) || (S.b.f.posicao && !S.b.pos?.ids)));
// Posição atual da análise; se ela estiver no começo, a última da linha principal.
function noDaAnalise() {
  const a = S.a?.arv; if (!a) return null;
  if (a.atual.pai || a.base) return a.atual;
  return a.raiz.filhos.length ? ultimo(a.raiz) : null;
}
function htmlFiltroPosicional(f) {
  const op = (k, max) => `<select name="${k}" id="bu-${k}" aria-label="${{ mbp: 'Pedras brancas', mbd: 'Damas brancas', mpp: 'Pedras pretas', mpd: 'Damas pretas' }[k]}"><option value="">Qualquer</option>${[...Array(max + 1).keys()].map((v) => `<option value="${v}" ${f[k] === String(v) ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
  const tem = !!noDaAnalise();
  return `<section class="material"><label>Material em algum momento</label>
    <div class="grade-mat"><span></span><span>Pedras</span><span>Damas</span><span><i class="disco"></i> Brancas</span>${op('mbp', 12)}${op('mbd', 12)}<span><i class="disco p"></i> Pretas</span>${op('mpp', 12)}${op('mpd', 12)}</div>
    <label class="linha inteira" title="${tem ? 'Em qualquer ordem de lances' : 'Abra uma posição na aba de análise primeiro'}">Passou pela posição da análise<input type="checkbox" name="posicao" ${f.posicao ? 'checked' : ''} ${tem || f.posicao ? '' : 'disabled'}></label></section>`;
}
