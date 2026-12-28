'use strict';
// Escrever o livro: capítulos à esquerda, a folha para escrever no meio e as páginas prontas à direita.
// O texto do capítulo continua sendo texto simples (cap.texto), com poucas marcas no começo da linha:
//   # subtítulo   - item de lista   > citação   >< centralizado   --- página nova
//   [partida] os lances do capítulo entram aqui   [diagrama posição|legenda|largura]   [imagem código|legenda|largura]
// As imagens ficam em estudo.imagens, para o texto continuar leve.
const RE_PECA = /^\[(diagrama|imagem)\s+([^|\]]+)(?:\|([^|\]]*))?(?:\|(\d+))?\]$/;
const pecaDe = (l) => { const m = RE_PECA.exec(l); return m && { tipo: m[1], alvo: m[2].trim(), legenda: (m[3] || '').trim(), larg: Math.min(100, Math.max(20, +m[4] || (m[1] === 'imagem' ? 80 : 0))) || 0 }; };
const linhaPeca = (p) => `[${p.tipo} ${p.alvo}|${(p.legenda || '').replace(/[|\][\n]/g, ' ')}|${p.larg || ''}]`.replace(/\|\]$/, ']').replace(/\|\]$/, ']');
const COMECO_LINHA = [[/^#+\s+/, 'h3'], [/^><\s*/, 'centro'], [/^>\s+/, 'cita'], [/^[-•]\s+/, 'li']];
// Uma linha do texto -> { k, t } ou { k: 'peca', p }.
function linhaTexto(l) {
  if (/^-{3,}$/.test(l)) return { k: 'pagina' }; if (/^\[partida\]$/i.test(l)) return { k: 'partida' };
  const p = pecaDe(l); if (p) return { k: 'peca', p };
  for (const [re, k] of COMECO_LINHA) if (re.test(l)) return { k, t: l.replace(re, '') }; return { k: 'p', t: l };
}

// ---------- texto <-> folha ----------
const ESC = { cap: null, salvo: 0, lance: null };
function htmlPeca(p) {
  const x = ED.x || S.e.est; let dentro = '';
  if (p.tipo === 'diagrama') { const pos = posDeTexto(p.alvo); dentro = pos ? diagramaLivro(pos, { ...(ED.o || LIVRO_PADRAO), coord: 'nao' }, { vez: false }) : '<span>Posição que não entendi</span>'; } else { const d = x?.imagens?.[p.alvo]; dentro = d ? `<img alt="" src="${urlFoto(d)}">` : '<span>Imagem que não está neste computador</span>'; }
  return `<figure contenteditable="false" data-peca="${esc(linhaPeca(p))}" style="width:${p.larg || (ED.o?.diaTam ?? 58)}%">${dentro}${p.legenda ? `<figcaption>${esc(p.legenda)}</figcaption>` : ''}</figure>`;
}
function htmlTexto(t, ler = false) {
  let h = '', lista = false;
  for (const l of tirasDe(t)) {
    const x = linhaTexto(l); if (lista && x.k !== 'li') { h += '</ul>'; lista = false; }
    if (x.k === 'li') { if (!lista) { h += '<ul>'; lista = true; } h += `<li>${textoRico(x.t)}</li>`; }
    else if (x.k === 'h3') h += `<h3>${textoRico(x.t)}</h3>`; else if (x.k === 'cita') h += `<blockquote>${textoRico(x.t)}</blockquote>`; else if (x.k === 'centro') h += `<p style="text-align:center">${textoRico(x.t)}</p>`;
    else if (x.k === 'peca') h += htmlPeca(x.p); else if (x.k === 'pagina') h += ler ? '' : '<div class="es-marca" contenteditable="false" data-peca="---">Página nova</div>'; else if (x.k === 'partida') h += ler ? '' : '<div class="es-marca" contenteditable="false" data-peca="[partida]">Os lances do capítulo entram aqui</div>';
    else h += `<p>${textoRico(x.t)}</p>`;
  }
  return h + (lista ? '</ul>' : '');
}
// A folha (ou algo colado do Word e da internet) -> texto com as marcas.
function textoDaFolha(raiz) {
  const L = []; let a = '';
  const poe = (marca = '') => { const t = a.replace(/[ \t\u00a0\n]+/g, ' ').replace(/\*\*\s*\*\*/g, '').trim(); a = ''; if (t) L.push(marca + t); };
  const cerca = (m, t) => { const s = t.trim(); return s ? t.match(/^\s*/)[0] + m + s + m + t.match(/\s*$/)[0] : t; };
  const dentro = (n, marca) => {
    for (const x of n.childNodes) {
      if (x.nodeType === 3) { a += x.data; continue; } if (x.nodeType !== 1) continue;
      const tag = x.tagName, st = x.style; if (/^(STYLE|SCRIPT|META|LINK|TITLE|HEAD)$/.test(tag)) continue;
      if (x.dataset.peca) { poe(marca); L.push(x.dataset.peca); continue; }
      if (tag === 'BR') { poe(marca); continue; }
      if (/^(P|DIV|H[1-6]|BLOCKQUOTE|LI|UL|OL|TR|TABLE|TBODY|SECTION|ARTICLE|FIGURE|PRE)$/.test(tag)) {
        poe(marca); const m = /^H/.test(tag) ? '# ' : tag === 'BLOCKQUOTE' ? '> ' : tag === 'LI' ? '- ' : st.textAlign === 'center' ? '>< ' : marca; dentro(x, m); poe(m); continue;
      }
      const b = /^(B|STRONG)$/.test(tag) ? !/^(normal|400)$/.test(st.fontWeight) : /^(bold|[6-9]00)$/.test(st.fontWeight), i = /^(I|EM)$/.test(tag) || st.fontStyle === 'italic';
      if (!b && !i) { dentro(x, marca); continue; }
      const antes = a; a = ''; dentro(x, marca); a = antes + (b && i ? cerca('***', a) : cerca(b ? '**' : '*', a));
    }
  };
  dentro(raiz, ''); poe(); return L.join('\n').replace(/\*\*\*(\S[^*]*?)\*\*\*/g, '**$1**');
}

// ---------- janela ----------
const capEscrita = () => ED.x.caps.find((c) => c.id === ESC.cap) || ED.x.caps[0];
const contaPalavras = (t) => (String(t || '').replace(/^\[.*\]$|^---$/gm, ' ').match(/[\p{L}\d]+(?:[-’'][\p{L}\d]+)*/gu) || []).length;
function pintaEscrita() {
  const c = capEscrita(); ESC.cap = c.id; ESC.lance = null;
  $('#editora').classList.toggle('escrevendo', ED.modo === 'escreve'); for (const b of $$('[data-ed-modo]')) b.setAttribute('aria-pressed', b.dataset.edModo === ED.modo);
  if (ED.modo !== 'escreve') return;
  pintaCapsLivro();
  const ic = (d) => IC(d), B = (k, t, h, extra = '') => `<button type="button" data-es="${k}" title="${t}" aria-label="${t}" ${extra}>${h}</button>`;
  $('#ed-escreve').innerHTML = `<div class="es-barra" role="toolbar" aria-label="Formatar o texto">
      ${B('undo', 'Desfazer (Ctrl+Z)', ic('<path d="M9 5 3 11l6 6M4 11h10a7 7 0 0 1 7 7"/>'))}${B('redo', 'Refazer (Ctrl+Y)', ic('<path d="M15 5l6 6-6 6M20 11H10a7 7 0 0 0-7 7"/>'))}<i></i>
      <select id="es-estilo" aria-label="Estilo do parágrafo"><option value="p">Texto</option><option value="h3">Subtítulo</option><option value="blockquote">Citação</option></select>
      ${B('bold', 'Negrito (Ctrl+B)', '<b>N</b>')}${B('italic', 'Itálico (Ctrl+I)', '<em>I</em>')}${B('insertUnorderedList', 'Lista', ic('<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1.200"/><circle cx="4" cy="12" r="1.200"/><circle cx="4" cy="18" r="1.200"/>'))}${B('centro', 'Centralizar', ic('<path d="M4 6h16M7 12h10M4 18h16"/>'))}<i></i>
      ${B('diagrama', 'Inserir um diagrama', ic('<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 12h16M12 4v16"/>') + 'Diagrama')}${B('imagem', 'Inserir uma imagem', ic('<rect x="3" y="5" width="18" height="14" rx="1"/><circle cx="8.500" cy="10" r="1.500"/><path d="m4 18 6-5 3 2 4-4 4 4"/>') + 'Imagem')}${B('pagina', 'Começar outra página aqui', ic('<path d="M6 3v6h12V3M6 21v-6h12v6M3 12h18"/>') + 'Página nova')}</div>
    <div class="es-folha"><input id="es-nome" value="${esc(c.nome)}" aria-label="Nome do capítulo" placeholder="Nome do capítulo" autocomplete="off">
      <div id="es-texto" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto do capítulo" lang="pt-BR" spellcheck="true" data-vazio="Escreva aqui. Você também pode colar do Word.">${htmlTexto(c.texto)}</div>
      <div id="es-lances"></div></div><footer class="es-pe" id="es-conta"></footer><input type="file" id="es-arquivo" accept="image/png,image/jpeg,image/webp" hidden>`;
  document.execCommand('defaultParagraphSeparator', false, 'p'); pintaLancesEscrita(); contaEscrita();
}
function contaEscrita() { const n = contaPalavras(capEscrita().texto), t = ED.x.caps.reduce((a, c) => a + contaPalavras(c.texto), 0); $('#es-conta').textContent = `${num(n)} ${n === 1 ? 'palavra' : 'palavras'} neste capítulo, ${num(t)} no livro. Salvo sozinho.`; }
// Capítulos e a página em que cada um começa.
function pintaCapsLivro() {
  const e = $('#ed-caps'); if (!e) return; const topo = e.scrollTop, pag = new Map((ED.R?.caps || []).map(([b, n]) => [b.id, n]));
  e.innerHTML = `<h3>Capítulos</h3><ol>${ED.x.caps.map((c, i) => `<li draggable="true" data-es-arrasta="${i}"><button type="button" data-es-cap="${c.id}" ${c.id === ESC.cap ? 'aria-current="true"' : ''}><span>${i + 1}</span><b>${esc(c.nome)}</b><small>${pag.has(i) ? 'pág. ' + pag.get(i) : ''}</small></button><button type="button" class="mais" data-es-menu="${i}" aria-label="Opções do capítulo ${i + 1}" title="Opções do capítulo">•••</button></li>`).join('')}</ol><button type="button" class="novo" data-es="novo">+ Novo capítulo</button><p class="fraco">Arraste para mudar a ordem.</p>`; e.scrollTop = topo;
}
// Os lances do capítulo: clique em um para comentar ou pôr o diagrama dele no livro.
function pintaLancesEscrita() {
  const c = capEscrita(), a = arvoreCap(c), L = caminho(ultimo(a.raiz)).slice(1), n = ESC.lance, e = $('#es-lances'), brancas = a.raiz.pos.vez === 1 ? 0 : 1;
  e.innerHTML = `<header><h4>${L.length ? 'Lances do capítulo' : 'Este capítulo não tem lances'}</h4><button type="button" data-es="tabuleiro">${L.length ? 'Editar no tabuleiro' : 'Pôr lances no tabuleiro'}</button></header>
    ${L.length ? `<p class="fraco">Clique em um lance para comentar. ${/^\[partida\]$/im.test(c.texto || '') ? '' : 'Eles aparecem depois do texto. <button type="button" class="es-link" data-es="partida">Pôr os lances onde está o cursor</button>'}</p>
    <div class="es-linha">${L.map((m, i) => { const k = i + brancas; return `${k % 2 === 0 ? `<small>${(k >> 1) + 1}.</small>` : i === 0 ? `<small>${(k >> 1) + 1}...</small>` : ''}<button type="button" data-es-lance="${i}" class="${m.com ? 'com' : ''} ${m.dia ? 'dia' : ''}" aria-pressed="${m === n}">${esc(verLance(m.txt))}${simbolos(m)}</button>`; }).join(' ')}</div>
    ${n ? `<div class="es-lance">${diagramaLivro(n.pos, { ...ED.o, coord: 'nao' }, { vez: false })}<div><label for="es-com">Comentário de ${esc(verLance(n.txt))}</label><textarea id="es-com" rows="4" placeholder="Por que este lance?">${esc(n.com || '')}</textarea><label class="liga"><input type="checkbox" id="es-dia" ${n.dia ? 'checked' : ''}>Mostrar o diagrama no livro</label></div></div>` : ''}` : ''}`;
}
let timerEscrita;
function guardaEscrita(espera = 900) { clearTimeout(timerEscrita); timerEscrita = setTimeout(() => { timerEscrita = 0; if ($('#es-texto')) contaEscrita(); salvaEstudo(ED.x); montaLivro(); }, espera); }
function leuFolha() { const c = capEscrita(), t = textoDaFolha($('#es-texto')); if (t === (c.texto || '')) return; c.texto = t; guardaEscrita(); } // a contagem espera a pausa: mexer na tela a cada letra faria o Ctrl+Z voltar letra por letra
function guardaLanceEscrita() { const c = capEscrita(), a = arvoreCap(c); c.pdn = pdn(a); cacheCap.set(c.id, { t: c.pdn, a }); guardaEscrita(); }
function abreCapEscrita(id, vai = true) { if (timerEscrita) guardaEscrita(0); ESC.cap = id; pintaEscrita(); $('#ed-escreve').scrollTop = 0; if (vai) pulaPagina(); }
// Leva as páginas prontas até o capítulo que está sendo escrito.
function pulaPagina() { const i = ED.x.caps.indexOf(capEscrita()), f = $(`#ed-rolo [data-cap="${i}"]`); if (f) $('#ed-palco').scrollTop += f.getBoundingClientRect().top - $('#ed-palco').getBoundingClientRect().top - 20; }
function mudaModoEditora(m) { if (ED.modo === 'escreve' && $('#es-texto')) leuFolha(); ED.modo = m; cfg.edModo = m; salvaCfg(); pintaEscrita(); escalaLivro(); if (m === 'escreve') pulaPagina(); else pintaOpcoes(); }
function depoisDa(peca) {
  let p = peca.nextElementSibling; if (!p || p.dataset.peca) { p = document.createElement('p'); p.innerHTML = '<br>'; peca.after(p); }
  const s = getSelection(); s.removeAllRanges(); const r = document.createRange(); r.setStart(p, 0); s.addRange(r); ESC.sel = r.cloneRange();
}
function insereNaFolha(html) {
  const f = $('#es-texto'); f.focus(); const s = getSelection();
  if (ESC.sel && f.contains(ESC.sel.startContainer)) { s.removeAllRanges(); s.addRange(ESC.sel); } else { s.selectAllChildren(f); s.collapseToEnd(); }
  const no = s.anchorNode, peca = (no.nodeType === 1 ? no : no.parentElement)?.closest('#es-texto [data-peca]'); if (peca) depoisDa(peca); // com um diagrama escolhido, entra depois dele
  document.execCommand('insertHTML', false, html); if (f.lastElementChild?.dataset.peca) f.insertAdjacentHTML('beforeend', '<p><br></p>'); leuFolha();
}
const novaImagem = (d) => { ED.x.imagens ||= {}; const id = novoId(); ED.x.imagens[id] = d; return id; };
async function poeImagem(f) { const d = await fotoMenor(f, 1600).catch(() => ''); if (!d) return avisaEditora('Não consegui abrir essa imagem.'); insereNaFolha(htmlPeca({ tipo: 'imagem', alvo: novaImagem(d), legenda: '', larg: 80 })); }
// Escolhe a posição de um diagrama: um lance do capítulo, uma abertura ou uma FEN.
function escolheDiagrama(atual, pronto) {
  const d = $('#form'), c = capEscrita(), L = caminho(ultimo(arvoreCap(c).raiz)), imagem = atual?.tipo === 'imagem', p = atual || { tipo: 'diagrama', alvo: Regras.fen(L.at(-1).pos), legenda: '', larg: ED.o.diaTam }; let alvo = p.alvo;
  d.innerHTML = `<form method="dialog" class="es-dia"><h2>${imagem ? 'Imagem' : 'Diagrama'}</h2><div class="es-dia-corpo"><div class="es-ver"></div><div>
      ${imagem ? '' : `${L.length > 1 ? `<label>Lance do capítulo<select data-de="lance"><option value="">Escolher</option>${L.map((n, i) => `<option value="${i}">${i ? `${esc(atomosLance(n, { ...ED.o, simb: 'nao' }, true, {})[0].x)}` : 'Posição inicial'}</option>`).join('')}</select></label>` : ''}
      <label>Abertura<select data-de="ab"><option value="">Escolher</option>${posicoesChave().map((a) => `<option value="${a.seq}">${esc(a.nome)}</option>`).join('')}</select></label>
      <label>Ou escreva os lances, ou cole uma FEN<input data-de="livre" autocomplete="off" spellcheck="false" placeholder="1. c3-d4 d6-c5"></label>`}
      <label>Legenda<input data-de="legenda" value="${esc(p.legenda)}" autocomplete="off"></label>
      <label>Largura<span class="ed-faixa"><input type="range" data-de="larg" min="25" max="100" step="5" value="${p.larg || 60}"><output>${p.larg || 60}%</output></span></label></div></div>
    <p class="errado" role="alert"></p><div class="botoes">${atual ? '<button type="button" data-tira>Tirar do texto</button>' : ''}<button type="button" data-fecha>Cancelar</button><button class="forte" value="ok">${atual ? 'Salvar' : 'Inserir'}</button></div></form>`;
  const f = $('form', d), ver = () => { $('.es-ver', f).innerHTML = imagem ? `<img alt="" src="${urlFoto(ED.x.imagens[alvo])}">` : diagramaLivro(posDeTexto(alvo) || Regras.inicial(), { ...ED.o, coord: 'nao' }, { vez: false }); };
  f.oninput = (e) => {
    const t = e.target, de = t.dataset.de; $('[role=alert]', f).textContent = '';
    if (de === 'larg') t.nextElementSibling.textContent = t.value + '%';
    if (de === 'lance' && t.value !== '') alvo = Regras.fen(L[+t.value].pos); if (de === 'ab' && t.value) { alvo = Regras.fen(posDeTexto(t.value)); const g = f.querySelector('[data-de=legenda]'); if (!g.value || g.dataset.auto) { g.value = t.selectedOptions[0].text; g.dataset.auto = 1; } }
    if (de === 'legenda') delete t.dataset.auto;
    if (de === 'livre' && t.value.trim()) { const q = posDeTexto(t.value); if (q) alvo = Regras.fen(q); else $('[role=alert]', f).textContent = 'Não entendi essa posição ainda.'; } ver();
  };
  f.onsubmit = (e) => { e.preventDefault(); d.close(); pronto({ tipo: p.tipo, alvo, legenda: f.querySelector('[data-de=legenda]').value.trim(), larg: +f.querySelector('[data-de=larg]').value }); };
  $('[data-fecha]', f).onclick = () => d.close(); if (atual) $('[data-tira]', f).onclick = () => { d.close(); pronto(null); }; ver(); d.showModal();
}
const CAP_NOVA = { '': 'Como no resto do livro', sim: 'Sempre em página nova', nao: 'Na mesma página do anterior' };
function menuCapLivro(i, x, y) {
  const l = ED.x.caps, c = l[i], feito = () => { salvaEstudo(ED.x); pintaEscrita(); montaLivro(); };
  $('#editora').append(menu);
  abreMenu(x, y, [['Duplicar', () => { l.splice(i + 1, 0, { ...structuredClone(c), id: novoId(), nome: c.nome + ' (cópia)' }); ESC.cap = l[i + 1].id; feito(); }], i > 0 && ['Mover para cima', () => { l.splice(i - 1, 0, ...l.splice(i, 1)); feito(); }], i < l.length - 1 && ['Mover para baixo', () => { l.splice(i + 1, 0, ...l.splice(i, 1)); feito(); }],
    ...Object.entries(CAP_NOVA).filter(([k]) => k !== (c.pagina || '')).map(([k, t]) => [k ? 'Começar ' + t[0].toLowerCase() + t.slice(1) : t, () => { c.pagina = k; feito(); }]),
    l.length > 1 && ['Excluir capítulo', () => { l.splice(i, 1); if (ESC.cap === c.id) ESC.cap = l[Math.max(0, i - 1)].id; feito(); }, 'Excluir mesmo? Não dá para desfazer']]);
}
const ACAO_ESCRITA = {
  novo() { const c = novoCap({ nome: `Capítulo ${ED.x.caps.length + 1}`, texto: '' }); ED.x.caps.splice(ED.x.caps.indexOf(capEscrita()) + 1, 0, c); ESC.cap = c.id; salvaEstudo(ED.x); pintaEscrita(); montaLivro(); $('#es-nome').select(); },
  diagrama() { escolheDiagrama(null, (p) => insereNaFolha(htmlPeca(p))); },
  imagem() { $('#es-arquivo').click(); },
  pagina() { insereNaFolha(htmlTexto('---')); },
  partida() { insereNaFolha(htmlTexto('[partida]')); pintaLancesEscrita(); },
  centro() { $('#es-texto').focus(); document.execCommand(document.queryCommandState('justifyCenter') ? 'justifyLeft' : 'justifyCenter'); leuFolha(); },
  tabuleiro() { const i = ED.x.caps.indexOf(capEscrita()), x = ED.x; $('#editora').close(); abreEstudo(x, i); avisa('Jogue os lances no tabuleiro. Para voltar, clique em Fazer um livro.'); },
};
function acaoEscrita(k) { if (ACAO_ESCRITA[k]) return ACAO_ESCRITA[k](); $('#es-texto').focus(); document.execCommand(k); leuFolha(); marcaBarra(); }
function marcaBarra() {
  if (!$('#es-texto')?.contains(getSelection().anchorNode)) return;
  for (const k of ['bold', 'italic', 'insertUnorderedList']) $(`[data-es=${k}]`).setAttribute('aria-pressed', document.queryCommandState(k)); $('[data-es=centro]').setAttribute('aria-pressed', document.queryCommandState('justifyCenter'));
  const v = document.queryCommandValue('formatBlock').toLowerCase(); $('#es-estilo').value = v === 'h3' || v === 'blockquote' ? v : 'p';
}
document.addEventListener('selectionchange', () => { const f = $('#es-texto'), s = getSelection(); if (!f || !s.rangeCount || !f.contains(s.anchorNode)) return; ESC.sel = s.getRangeAt(0).cloneRange(); marcaBarra(); });
document.addEventListener('mousedown', (e) => { if (e.target.closest?.('.es-barra button')) e.preventDefault(); }); // a seleção fica onde está
document.addEventListener('click', (e) => {
  if (!$('#editora').open) return; const t = e.target, b = t.closest('#editora button'), d = b?.dataset || {};
  if (d.edModo) return mudaModoEditora(d.edModo);
  if (d.es) return acaoEscrita(d.es);
  if (d.esCap) return abreCapEscrita(d.esCap);
  if (d.esMenu) { const r = b.getBoundingClientRect(); return menuCapLivro(+d.esMenu, r.left, r.bottom); }
  if (d.esLance) { const n = caminho(ultimo(arvoreCap(capEscrita()).raiz))[+d.esLance + 1]; ESC.lance = ESC.lance === n ? null : n; pintaLancesEscrita(); $('#es-com')?.focus(); return; }
  const p = t.closest('#es-texto [data-peca]');
  if (p) {
    const x = pecaDe(p.dataset.peca);
    if (x) return escolheDiagrama(x, (v) => { if (v) { const nova = document.createRange().createContextualFragment(htmlPeca(v)).firstElementChild; p.replaceWith(nova); depoisDa(nova); } else p.remove(); leuFolha(); });
    if (!p.dataset.certeza) { p.dataset.certeza = 1; const era = p.textContent; p.textContent = 'Clique de novo para tirar'; setTimeout(() => { if (p.isConnected) { p.textContent = era; delete p.dataset.certeza; } }, 3000); return; } p.remove(); leuFolha(); pintaLancesEscrita(); return;
  }
  const f = ED.modo === 'escreve' && t.closest('#ed-rolo [data-cap]'), c = f && ED.x.caps[+f.dataset.cap]; if (c && c.id !== ESC.cap) abreCapEscrita(c.id, false); // clicar na página abre o capítulo dela
});
document.addEventListener('input', (e) => {
  const t = e.target; if (!$('#editora').open) return;
  if (t.closest?.('#es-texto')) leuFolha();
  else if (t.id === 'es-nome') { const c = capEscrita(); c.nome = t.value.trim() || 'Capítulo'; pintaCapsLivro(); guardaEscrita(); }
  else if (t.id === 'es-estilo') { $('#es-texto').focus(); if (ESC.sel) { getSelection().removeAllRanges(); getSelection().addRange(ESC.sel); } document.execCommand('formatBlock', false, t.value); leuFolha(); }
  else if (t.id === 'es-com' && ESC.lance) { ESC.lance.com = t.value.trim() ? t.value : undefined; guardaLanceEscrita(); }
  else if (t.id === 'es-dia' && ESC.lance) { ESC.lance.dia = t.checked || undefined; guardaLanceEscrita(); }
  else if (t.id === 'es-arquivo' && t.files[0]) { poeImagem(t.files[0]); t.value = ''; }
});
document.addEventListener('paste', (e) => {
  if (!e.target.closest?.('#es-texto')) return; e.preventDefault(); e.stopPropagation(); const d = e.clipboardData, f = [...d.files].find((x) => /^image\//.test(x.type)), h = d.getData('text/html');
  if (f && !d.getData('text/plain')) return poeImagem(f);
  const corpo = h && new DOMParser().parseFromString(h, 'text/html').body, t = corpo ? textoDaFolha(corpo) : d.getData('text/plain');
  if (tirasDe(t).length < 2 && !/^(#|-|>|\[)/.test(t)) document.execCommand('insertText', false, d.getData('text/plain').trim() || t); else document.execCommand('insertHTML', false, htmlTexto(t)); leuFolha();
}, true);
// Arrastar um capítulo muda a ordem.
let esArrasta = -1;
document.addEventListener('dragstart', (e) => { const l = e.target.closest?.('[data-es-arrasta]'); if (l) { esArrasta = +l.dataset.esArrasta; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
document.addEventListener('dragover', (e) => { if (esArrasta < 0) return; const l = e.target.closest?.('[data-es-arrasta]'); for (const x of $$('#ed-caps .alvo')) if (x !== l) x.classList.remove('alvo'); if (l) { e.preventDefault(); l.classList.add('alvo'); } });
document.addEventListener('drop', (e) => { const l = e.target.closest?.('[data-es-arrasta]'); if (esArrasta < 0 || !l) return; e.preventDefault(); const c = ED.x.caps; c.splice(+l.dataset.esArrasta, 0, ...c.splice(esArrasta, 1)); esArrasta = -1; salvaEstudo(ED.x); pintaCapsLivro(); montaLivro(); });
document.addEventListener('dragend', () => { esArrasta = -1; for (const x of $$('#ed-caps .alvo')) x.classList.remove('alvo'); });
// Ao fechar, o estudo aberto volta com o que mudou aqui.
document.getElementById('editora').addEventListener('close', () => {
  document.body.append(menu); menu.hidden = true; if (!ED.x) return; clearTimeout(timerEscrita); timerEscrita = 0; salvaEstudo(ED.x);
  if (S.e.est === ED.x && S.e.arv) { const i = Math.max(0, ED.x.caps.indexOf(S.e.cap)), c = ED.x.caps[i]; try { S.e.arv = lerCap(c.pdn); S.e.cap = c; } catch { /* fica como estava */ } } if (S.aba === 'estudos') pinta();
});
