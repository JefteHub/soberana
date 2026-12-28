'use strict';
// Busca avançada: filtros que precisam repassar os lances de cada partida.
//   Material: as quantidades de pedras e damas que a partida teve em algum momento.
//   Posição: a partida passou por uma posição, a da análise ou uma montada, em qualquer ordem de lances.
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
  const b = S.b, alvo = Regras.deFen(fen), meu = b.pos = { fen, ids: null };
  if (!posicoes.pronto()) setTimeout(() => { const e = $('#bu-conta'); if (!meu.ids && b.pos === meu && S.aba === 'busca' && e) e.innerHTML = '<h2>Procurando a posição…</h2><progress aria-label="Procurando a posição"></progress>'; }, 0);
  const vai = async () => { while (!posicoes.pronto()) await posicoes.prepara(); if (b.pos !== meu) return; meu.ids = new Set(posicoes.acha(alvo).map(([x]) => x)); if (S.aba === 'busca') { procura(); listaBusca(); } };
  vai().catch((e) => avisa(String(e.message || e)));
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
  return `<section class="material"><label>Material em algum momento</label>
    <div class="grade-mat"><span></span><span>Pedras</span><span>Damas</span><span><i class="disco"></i> Brancas</span>${op('mbp', 12)}${op('mbd', 12)}<span><i class="disco p"></i> Pretas</span>${op('mpp', 12)}${op('mpd', 12)}</div></section>`;
}
// A posição fica no alto da busca, à vista: a da análise num clique, ou uma montada no tabuleiro.
function htmlPosicaoBusca(f) {
  const pos = f.posicao ? Regras.deFen(S.b.posFen) : noDaAnalise()?.pos;
  const bt = (k, t, forte) => `<button type="button" class="${forte ? 'forte' : ''}" data-acao="${k}">${t}</button>`;
  return `<div class="posicao-busca ${f.posicao ? 'ligada' : ''}">${pos ? `<svg viewBox="0 0 800 800" aria-hidden="true">${desenhoPosicao(pos)}</svg>` : ''}<div><b>${f.posicao ? 'Partidas com esta posição' : 'Buscar por posição'}</b>
    <small>${pos ? `${pos.vez === 1 ? 'Brancas' : 'Pretas'} jogam. ` : ''}${f.posicao ? 'Em qualquer ordem de lances.' : pos ? 'É a que está aberta na análise.' : 'Monte no tabuleiro e veja quem já chegou nela.'}</small>
    <span>${f.posicao ? bt('bu-pos-monta', 'Mudar') + '<button type="button" data-tira="posicao">Tirar</button>' : pos ? bt('bu-pos-usa', 'Buscar esta', 1) + bt('bu-pos-monta', 'Montar outra') : bt('bu-pos-monta', 'Montar a posição', 1)}</span></div></div>`;
}
// Abre a busca só com esta posição; com mantem, os outros filtros continuam.
async function buscaPosicao(pos, mantem = false) {
  try { await abreBancoLocal(); } catch (e) { return avisa(String(e.message || e)); }
  const b = S.b; b.f = { ...(mantem ? b.f : VAZIA), posicao: '1' }; b.posFen = Regras.fen(pos); b.velha = true; b.topo = 0; S.edit = null; troca('busca');
}
const ACAO_POSICAO = {
  'bu-pos-usa'() { return buscaPosicao(noDaAnalise().pos, true); },
  'bu-pos-monta'() { abreEditor((f) => buscaPosicao(Regras.deFen(f), true), S.b.f.posicao ? Regras.deFen(S.b.posFen) : noDaAnalise()?.pos || Regras.inicial(), 'busca'); },
  'ex-todas'() { return buscaPosicao(S.a.arv.atual.pos); },
};
const noDaPosicao = (arv, fen) => caminho(ultimo(arv.raiz)).find((n) => Regras.fen(n.pos) === fen) || arv.raiz;
