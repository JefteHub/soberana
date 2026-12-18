'use strict';
// Livro de aberturas do usuário: para cada posição, os lances de teoria e um peso.
// Feito à mão ou a partir das análises e estudos. Guardado em localStorage ('sob.livro'): { p: { fen: { lance: peso } } }.
// O livro serve para estudar (guia Livro na análise) e para o sparring (a Soberana joga só dentro dele).

const PESO_MAX = 100;
let livroCache = null;
const livro = () => (livroCache ??= dado('livro') || { p: {} });
const salvaLivro = () => dado('livro', livro());
const posicoesNoLivro = () => Object.keys(livro().p).length;
function lancesLivro(pos) {
  const e = livro().p[Regras.fen(pos)]; if (!e) return [];
  const total = Object.values(e).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(e).filter(([t]) => Regras.acha(pos, t)).map(([t, peso]) => ({ t, peso, pc: Math.round(100 * peso / total) })).sort((a, b) => b.peso - a.peso);
}
function pesoLivro(pos, t, peso) {
  const k = Regras.fen(pos), p = livro().p;
  if (peso <= 0) { if (p[k]) { delete p[k][t]; if (!Object.keys(p[k]).length) delete p[k]; } }
  else (p[k] ??= {})[t] = Math.min(PESO_MAX, Math.round(peso));
  salvaLivro();
}
// Põe uma árvore inteira: linha principal com peso 3, variantes com 1. Lances já no livro não perdem peso.
function poeArvoreNoLivro(arv, ate = null) {
  let novos = 0;
  const poe = (n, peso) => { const k = Regras.fen(n.pai.pos), e = (livro().p[k] ??= {}); if (!(n.txt in e)) { e[n.txt] = peso; novos++; } else if (e[n.txt] < peso) e[n.txt] = peso; };
  if (ate) for (const n of caminho(ate).slice(1)) poe(n, 3);
  else { const anda = (n) => n.filhos.forEach((f, i) => { poe(f, i ? 1 : 3); anda(f); }); anda(arv.raiz); }
  salvaLivro(); return novos;
}
// Sorteio pelo peso, para o sparring.
function lanceDoLivro(pos) {
  const l = lancesLivro(pos); if (!l.length) return null;
  let r = Math.random() * l.reduce((a, x) => a + x.peso, 0);
  for (const x of l) { r -= x.peso; if (r <= 0) return Regras.acha(pos, x.t); }
  return Regras.acha(pos, l[0].t);
}

function htmlLivro(a) {
  const n = a.atual, l = lancesLivro(n.pos), total = posicoesNoLivro();
  const linhas = l.map((x) => `<tr><td><button data-livro-joga="${esc(x.t)}" title="Jogar">${esc(verLance(x.t))}</button></td>
    <td><div class="peso-livro"><i style="width:${x.pc}%"></i></div><small>${x.pc}%</small></td>
    <td><div class="peso-botoes"><button data-livro-peso="${esc(x.t)}" data-d="-1" aria-label="Menos peso" title="Menos peso">−</button><b>${x.peso}</b><button data-livro-peso="${esc(x.t)}" data-d="1" aria-label="Mais peso" title="Mais peso">+</button><button data-livro-tira="${esc(x.t)}" aria-label="Tirar do livro" title="Tirar do livro">${IC('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div></td></tr>`).join('');
  const estaNoLivro = n.pai && lancesLivro(n.pai.pos).some((x) => x.t === n.txt);
  return `<div class="cartao livro">
    <div class="livro-topo"><div><strong>Meu livro</strong><small>${total ? `${num(total)} ${total === 1 ? 'posição' : 'posições'}` : 'Vazio. Ponha lances das suas análises e estudos.'}</small></div></div>
    ${l.length ? `<table class="livro-lances"><thead><tr><th>Lance</th><th>Peso</th><th></th></tr></thead><tbody>${linhas}</tbody></table>` : `<p class="fraco">${total ? 'Nenhum lance do livro nesta posição.' : ''}</p>`}
    <div class="livro-acoes">
      <button data-acao="livro-linha" ${n.pai && !estaNoLivro ? '' : 'disabled'}>Pôr a linha até aqui</button>
      <button data-acao="livro-tudo" ${a.raiz.filhos.length ? '' : 'disabled'}>Pôr a análise inteira</button>
      <button data-acao="livro-estudo" ${S.e?.lista?.length ? '' : 'disabled'}>Pôr um estudo</button>
      <button data-acao="livro-apaga" ${total ? '' : 'disabled'}>Apagar o livro</button>
    </div></div>`;
}
const ACAO_LIVRO = {
  'livro-linha'() { const n = poeArvoreNoLivro(S.a.arv, S.a.arv.atual); avisa(n ? `${n} ${n === 1 ? 'lance novo' : 'lances novos'} no livro.` : 'A linha já estava no livro.'); pinta(false); },
  'livro-tudo'() { const n = poeArvoreNoLivro(S.a.arv); avisa(n ? `${n} ${n === 1 ? 'lance novo' : 'lances novos'} no livro.` : 'Tudo já estava no livro.'); pinta(false); },
  'livro-estudo'() {
    const b = $('[data-acao=livro-estudo]').getBoundingClientRect();
    abreMenu(b.left, b.bottom, S.e.lista.map((x) => [x.nome, () => {
      let novos = 0;
      for (const c of x.caps) try { novos += poeArvoreNoLivro(lerCap(c.pdn)); } catch { /* capítulo sem lances válidos */ }
      avisa(`${x.nome}: ${novos} ${novos === 1 ? 'lance novo' : 'lances novos'} no livro.`); pinta(false);
    }]));
  },
  'livro-apaga'() {
    const b = $('[data-acao=livro-apaga]');
    if (!b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = 'Apagar mesmo?'; return; }
    livroCache = { p: {} }; salvaLivro(); avisa('Livro apagado.'); pinta(false);
  },
};
function cliqueLivro(t) {
  const a = S.a.arv, pos = a.atual.pos, b = t.closest('[data-livro-joga],[data-livro-peso],[data-livro-tira]'); if (!b) return false;
  if (b.dataset.livroJoga) { const m = Regras.acha(pos, b.dataset.livroJoga); if (m) lanceHumano(m, false); }
  else if (b.dataset.livroPeso) { const x = lancesLivro(pos).find((y) => y.t === b.dataset.livroPeso); if (x) pesoLivro(pos, x.t, Math.max(1, x.peso + +b.dataset.d)); pinta(false); }
  else { pesoLivro(pos, b.dataset.livroTira, 0); pinta(false); }
  return true;
}
