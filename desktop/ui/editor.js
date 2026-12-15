'use strict';
// Editor de posição. S.edit = { v: ferramenta, pos, para }. Ferramentas: 'mao', 'lixo', 1, 2, -1, -2.
const FERRAMENTA = { mao: ['Mover peças', '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.500a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.700L3.7 14.500a1.5 1.5 0 0 1 2.5-1.700L9 15.500V11"/>'], lixo: ['Apagar peças', '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>'] };
const PRONTAS = [['inicial', 'Posição inicial', 'W:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,11,12'], ['3x1', 'Três damas contra uma', 'W:WK21,K28,K30:BK1'], ['grande', 'Três damas contra uma na grande diagonal', 'W:WK5,K13,K30:BK18'], ['2x1', 'Duas damas contra uma', 'W:WK29,K30:BK3'], ['pedras', 'Final de pedras, três contra três', 'W:W25,26,27:B6,7,8']];
function paletas() {
  const topo = cfg.virado ? 1 : -1;
  for (const [id, cor] of [['#lado-cima', topo], ['#lado-baixo', -topo]]) {
    $(id).classList.remove('ativo');
    $(id).innerHTML = `<div class="paleta" role="toolbar" aria-label="Peças ${cor > 0 ? 'brancas' : 'pretas'}">${['mao', cor, 2 * cor, 'lixo'].map((v) => {
      const f = FERRAMENTA[v], nome = f ? f[0] : `${Math.abs(v) === 2 ? 'Dama' : 'Pedra'} ${cor > 0 ? 'branca' : 'preta'}`;
      return `<button data-peca="${v}" aria-pressed="${S.edit.v === v}" title="${nome}" aria-label="${nome}">${f ? IC(f[1]) : `<svg viewBox="-46 -46 92 92">${Tabuleiro.peca(v)}</svg>`}</button>`;
    }).join('')}</div>`;
  }
}
const casaRuim = (s, v) => { const r = Math.abs(v) === 1 && Regras.promove(s, v); if (r) avisa('Na última fileira a pedra vira dama.'); return r; };
// ponto = null quando o mouse arrasta pintando; aí não troca nem apaga o que já foi posto.
function pintaCasa(s, ponto) {
  if (!S.edit) return false;
  const p = S.edit.pos.p, v = S.edit.v;
  if (v === 'mao') {
    if (!ponto || !p[s]) return true;
    tab.iniciaArraste(s, ponto, false);
    tab.arrasta.solta = (d) => { // fora do tabuleiro, a peça sai
      if (d !== null && d !== s) { const x = p[s]; if (d < 0) p[s] = 0; else if (!casaRuim(d, x)) { p[s] = 0; p[d] = x; } }
      pinta();
    };
    return true;
  }
  if (v === 'lixo') p[s] = 0; else if (!casaRuim(s, v)) p[s] = ponto && p[s] === v ? 0 : v;
  pinta(); return true;
}
const posEditada = () => { const p = Regras.deFen(Regras.fen(S.edit.pos)); if (!p) avisa('Coloque pelo menos uma peça de cada cor.'); return p; };
function painelEditor(P) {
  const E = S.edit, ok = !!Regras.deFen(Regras.fen(E.pos)), no = ok ? '' : 'disabled';
  const linha = (acao, nome, ic, off = '') => `<button data-acao="${acao}" ${off}>${IC(ic)}${nome}</button>`;
  P.innerHTML = `<div class="cartao editor"><h2>Editor de posição</h2>
    <div class="escolha" role="group" aria-label="Quem joga"><button data-vez="1" aria-pressed="${E.pos.vez === 1}"><i class="pedrinha clara"></i>Brancas jogam</button><button data-vez="-1" aria-pressed="${E.pos.vez === -1}"><i class="pedrinha"></i>Pretas jogam</button></div>
    <select id="ed-pronta" aria-label="Escolher uma posição pronta"><option value="">Escolher uma posição</option><optgroup label="Posições">${PRONTAS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</optgroup><optgroup label="Aberturas">${aberturasEmOrdem().map(([n, t]) => `<option value="=${t}">${n}</option>`).join('')}</optgroup></select></div>
    <div class="cartao comandos">
      ${linha('ed-inicial', 'Posição inicial', '<path d="M4 9a8.5 8.5 0 1 1-.5 5M4 4v5h5"/>')}${linha('ed-limpa', 'Limpar tabuleiro', FERRAMENTA.lixo[1])}${linha('gira', 'Girar tabuleiro', '<path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/>')}
      ${linha('ed-imagem', 'Copiar imagem da posição', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="9" r="1.2"/>')}</div>
    <div class="cartao comandos destino">
      ${E.para ? linha('ed-estuda', 'Usar no capítulo', '<path d="M5 12l5 5L20 6"/>', no) : linha('ed-usa', 'Analisar', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.500L21 21"/>', no) + linha('ed-joga', 'Jogar daqui contra a Soberana', '<circle cx="9" cy="9" r="5.5"/><circle cx="15" cy="15" r="5.5"/>', no) + linha('ed-estuda', 'Criar um capítulo de estudo', '<path d="M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM13 6a2 2 0 0 1 2-2h5v14h-5a2 2 0 0 0-2 2"/>', no)}
      ${linha('ed-cancela', 'Voltar sem mudar', '<path d="M6 6l12 12M18 6L6 18"/>')}</div>
    <div class="cartao editor"><label class="campo-fen"><span>FEN</span><input id="ed-fen" spellcheck="false" value="${esc(Regras.fen(E.pos))}"><button data-acao="ed-fen" title="Copiar FEN" aria-label="Copiar FEN">${IC('<path d="M9 9h11v12H9zM5 15H4V3h11v2"/>')}</button></label>
      <p class="fraco">Clique para pôr ou tirar uma peça, ou segure e arraste para pôr várias. Com a mão, arraste as peças; para tirar, solte fora do tabuleiro.</p></div>`;
}
const aberturasEmOrdem = () => { const m = new Map(); for (const [n, t] of [...ABERTURAS].reverse()) if (!m.has(n)) m.set(n, t); return [...m].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')); };
function posDe(t) { let p = Regras.inicial(); for (const x of t.split(' ')) p = Regras.aplica(p, Regras.acha(p, x)); return p; }
document.addEventListener('change', (e) => {
  if (!S.edit) return;
  if (e.target.id === 'ed-pronta' && e.target.value) { const v = e.target.value; S.edit.pos = v[0] === '=' ? posDe(v.slice(1)) : Regras.deFen(PRONTAS.find((x) => x[0] === v)[2]); pinta(); }
  if (e.target.id === 'ed-fen') { const p = Regras.deFen(e.target.value); if (p) { S.edit.pos = p; pinta(); } else { avisa('Essa FEN não é válida.'); e.target.value = Regras.fen(S.edit.pos); } }
});
// Desenha a posição direto numa imagem, sem depender de arquivos.
function imagemPosicao(pos, virado) {
  const c = document.createElement('canvas'), L = 100; c.width = c.height = 8 * L; const x = c.getContext('2d'), st = getComputedStyle(document.body), cor = (k) => st.getPropertyValue(k).trim();
  const disco = (a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) { x.fillStyle = cor((r + k) % 2 ? '--escura' : '--clara'); x.fillRect(k * L, r * L, L, L); }
  x.font = '600 13px "Segoe UI"'; x.textAlign = 'right';
  pos.p.forEach((v, s) => {
    let [r, k] = Regras.RC[s]; if (virado) { r = 7 - r; k = 7 - k; } const a = k * L + 50, b = r * L + 50;
    x.fillStyle = cor('--coord'); x.fillText(Regras.NOME[s], a + 46, b - 37);
    if (v) { disco(a, b, 39, v > 0 ? '#fff' : '#000'); if (Math.abs(v) === 2) { x.strokeStyle = v > 0 ? '#000' : '#fff'; x.lineWidth = 11; x.beginPath(); x.arc(a, b, 11, 0, 7); x.stroke(); } }
  });
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
async function copiaImagem(pos) {
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': imagemPosicao(pos, cfg.virado) })]); avisa('Imagem copiada. Cole onde quiser.'); } catch { avisa('Não foi possível copiar a imagem.'); }
}
function abreEditor(para = null, pos = null) { const n = S.a.arv.atual; pos = pos || n.pos; if (S.aba !== 'analisar') troca('analisar'); S.edit = { v: 'mao', para, pos: { ...Regras.inicial(), vez: pos.vez, p: pos.p.slice() } }; pinta(); pensa(); }
const ACAO_EDITOR = {
  monta() { if (!S.rev) abreEditor(); },
  'ed-limpa'() { S.edit.pos.p.fill(0); pinta(); }, 'ed-inicial'() { S.edit.pos = Regras.inicial(); pinta(); },
  'ed-cancela'() { const para = S.edit.para; S.edit = null; if (para) return troca('estudos'); pinta(); pensa(); },
  'ed-usa'() { const p = posEditada(); if (p) abreAnalise(arvore(p, Regras.fen(p))); },
  'ed-joga'() { const p = posEditada(); if (p) jogaDaqui(p); },
  'ed-estuda'() { const p = posEditada(); if (!p) return; const para = S.edit.para; S.edit = null; para ? para(Regras.fen(p)) : guardaEmEstudo(arvore(p, Regras.fen(p)), 'Posição'); },
  'ed-imagem'() { return copiaImagem(S.edit.pos); },
  async 'ed-fen'() { await navigator.clipboard.writeText(Regras.fen(S.edit.pos)); avisa('Posição copiada em FEN.'); },
};
// Leva uma posição para a aba Jogar. A pessoa escolhe nível e cor antes de começar.
function jogaDaqui(pos, cor = pos.vez) {
  if (S.j && !S.j.fim && !S.j.montando) return avisa('Termine a partida que está aberta na aba Jogar.');
  const f = Regras.fen(pos), normal = f === Regras.fen(Regras.inicial());
  S.j = montagem(normal ? arvore() : arvore(Regras.deFen(f), f)); cfg.cor = cor === 1 ? 'b' : 'p'; troca('jogar');
}
