'use strict';
// Abas e barra de menus, no modelo do En Croissant. Tipos de aba:
//   analisar: guarda a sua árvore, o cabeçalho e a revisão (pode haver várias);
//   jogar e puzzles: mostram S.j e S.p (uma de cada, porque a engine é uma só);
//   inicio: a tela de uma aba nova, com atalhos.
// S.a é sempre o conteúdo da última aba de análise aberta, então o resto do programa não precisa saber das abas.
const docs = { l: [], seq: 0, atual: null };
const AREAS_ABA = ['analisar', 'jogar', 'puzzles', 'inicio'];
const novoDoc = (tipo, arv = arvore(), nome = '') => ({ id: ++docs.seq, tipo, nome, a: tipo === 'analisar' ? { arv } : null, t: null });
const docAtual = () => docs.l.find((d) => d.id === docs.atual);
const docDaAnalise = () => docs.l.find((d) => d.a && d.a === S.a);
const semLances = (a) => !a.raiz.filhos.length && !a.base;
const semNada = (a) => semLances(a) && !Object.keys(a.cab).length;
function nomeAuto(a) {
  const w = deMim(a.cab.White), b = deMim(a.cab.Black);
  if (w || b) return `${w || '?'} × ${b || '?'}`;
  if (a.base) return 'Posição';
  return a.raiz.filhos.length ? 'Análise' : 'Tabuleiro de análise';
}
function nomeDoc(d) {
  if (d.nome) return d.nome;
  if (d.tipo === 'analisar') return nomeAuto(d.a.arv);
  if (d.tipo === 'jogar' && S.j?.dxp) return 'Duelo DXP';
  if (d.tipo === 'jogar' && S.j?.auto) return Autojogo.curto(S.j.auto[1]) + ' × ' + Autojogo.curto(S.j.auto[-1]);
  if (d.tipo === 'jogar') return S.j && !S.j.montando && S.j.eu ? `${nomeMeu()} × ${S.j.sosia ? nomeSosia(S.j.sosia) : 'Soberana'}${S.j.fim ? '' : ' (jogando)'}` : 'Jogar';
  if (d.tipo === 'puzzles') return S.temas || !S.p?.z ? 'Puzzles' : `Puzzles · ${TEMAS[cfg.tp]?.[1] || ''}`;
  return 'Nova aba';
}
const textoDoc = (d) => (d.a && !semLances(d.a.arv) ? pdn(d.a.arv) : null);

// Só o texto da análise aberta muda; as outras já estão guardadas.
function guardaDocs() {
  const d = docDaAnalise(); if (d) d.t = textoDoc(d);
  dado('abas', { l: docs.l.map((x) => ({ tipo: x.tipo, nome: x.nome, t: x.t })), atual: Math.max(0, docs.l.indexOf(docAtual())) });
}
function carregaDocs() {
  const g = dado('abas'), l = g?.l?.length ? g.l : [{ tipo: 'analisar', nome: '', t: dado('analise') }];
  for (const x of l) {
    const tipo = AREAS_ABA.includes(x.tipo) ? x.tipo : 'analisar';
    if (tipo !== 'analisar' && tipo !== 'inicio' && docs.l.some((d) => d.tipo === tipo)) continue;
    let a; try { a = x.t ? lePdn(x.t) : arvore(); } catch { a = arvore(); } // texto de versão antiga
    const d = novoDoc(tipo, a, x.nome || ''); d.t = tipo === 'analisar' ? x.t || null : null; docs.l.push(d);
  }
  const atual = docs.l[Math.min(Math.max(0, g?.atual | 0), docs.l.length - 1)];
  docs.atual = atual?.id ?? null;
  S.a = (atual?.a ? atual : docs.l.find((d) => d.a))?.a || { arv: arvore() };
}
// Ao entrar numa área de tabuleiro pela barra lateral, a aba dela fica marcada (e é criada se não existir).
function docDaArea(area) {
  if (!AREAS_ABA.includes(area)) return;
  if (docAtual()?.tipo === area && (area !== 'analisar' || docAtual().a === S.a)) return;
  let d = area === 'analisar' ? docDaAnalise() || docs.l.findLast?.((x) => x.tipo === 'analisar') : docs.l.find((x) => x.tipo === area);
  if (!d) { d = novoDoc(area); if (area === 'analisar') d.a = S.a; docs.l.push(d); }
  if (d.a && d.a !== S.a) { S.a = d.a; S.tenta = S.edit = S.vivo = S.dica = null; }
  docs.atual = d.id; guardaDocs();
}

// Põe uma árvore numa aba: a que já a mostra, a aberta se for nova ou análise vazia, ou uma nova no fim.
function colocaNaAba(arv, { aqui = false } = {}) {
  let d = docs.l.find((x) => x.a?.arv === arv);
  if (!d) { const c = docAtual(); if (c && S.aba === c.tipo && (c.tipo === 'inicio' || (c.tipo === 'analisar' && (aqui || semNada(c.a.arv))))) d = c; }
  if (!d) { d = novoDoc('analisar', arv); docs.l.push(d); }
  else if (d.a?.arv !== arv) d.nome = '';
  d.tipo = 'analisar'; if (d.a?.arv !== arv || !d.a.rev) d.a = { arv };
  S.a = d.a; docs.atual = d.id; paraOrfas();
}
// Uma revisão só para quando a aba dela deixa de existir ou recebe outra partida.
function paraOrfas() { for (const r of fundo.revisoes) if (!docs.l.some((d) => d.a?.rev === r)) fundo.para(r); }
function ativaDoc(d) {
  if (!d) return;
  if (d.id === docs.atual && S.aba === d.tipo && (!d.a || d.a === S.a)) return; // clicar na aba aberta não redesenha (o duplo clique renomeia)
  if (d.a && d.a !== S.a) {
    S.tenta = S.edit = S.vivo = S.dica = null; S.a = d.a;
  }
  docs.atual = d.id; guardaDocs();
  if (S.aba !== d.tipo) return troca(d.tipo);
  abrePronta(); pinta(); pensa();
}
function novaAba() { const d = novoDoc('inicio'); docs.l.push(d); ativaDoc(d); return d; }
function fechaDoc(d) {
  const i = docs.l.indexOf(d); if (i < 0) return;
  const aberta = d.id === docs.atual;
  if (d.a && d.a === S.a) {
    S.a = docs.l.findLast?.((x) => x.a && x !== d)?.a || { arv: arvore() };
  }
  docs.l.splice(i, 1); paraOrfas();
  if (!docs.l.length) docs.l.push(novoDoc('inicio'));
  if (aberta) { docs.atual = null; ativaDoc(docs.l[Math.min(i, docs.l.length - 1)]); } else { guardaDocs(); pintaDocs(); }
}
function fechaOutras(d) {
  docs.l = [d]; paraOrfas(); if (!d.a) S.a = { arv: arvore() };
  docs.atual = null; ativaDoc(d); guardaDocs(); pintaDocs();
}
function duplicaDoc(d) {
  if (d?.tipo !== 'analisar') return;
  let a;
  try { a = lePdn(pdn(d.a.arv), { vazio: true }); } catch (e) { return avisa(e.message); }
  let n = a.raiz; // abre a cópia no mesmo lance
  for (const x of caminho(d.a.arv.atual).slice(1)) { const f = n.filhos.find((y) => y.txt === x.txt); if (!f) break; n = f; }
  a.atual = n;
  const c = novoDoc('analisar', a, d.nome); docs.l.splice(docs.l.indexOf(d) + 1, 0, c); ativaDoc(c);
}
// Os cartões da aba nova transformam a própria aba, como no En Croissant.
function usaInicio(k) {
  const d = docAtual();
  if (k === 'abrir') return ACAO.abre();
  if (k === 'colar') return ACAO.cola();
  if (k === 'aberturas') return troca('aberturas');
  if (!d || d.tipo !== 'inicio') return;
  if (k === 'analisar') { d.tipo = 'analisar'; d.a = { arv: arvore() }; docs.atual = null; return ativaDoc(d); }
  const ja = docs.l.find((x) => x.tipo === k);
  if (ja) { docs.l.splice(docs.l.indexOf(d), 1); return ativaDoc(ja); }
  d.tipo = k; docs.atual = null; ativaDoc(d);
}
const CAMINHOS = [
  ['puzzles', 'Puzzles', () => (prog.certos ? `${prog.certos.toLocaleString('pt-BR')} resolvidos de primeira.` : 'Golpes tirados de partidas de verdade.'), '<path d="M4 8h4.2a2.3 2.3 0 1 1 4.4 0H17v4.2a2.3 2.3 0 1 1 0 4.4V21H4z"/>'],
  ['aberturas', 'Aberturas', () => 'Aprenda as linhas e o motivo de cada lance.', '<path d="M7 12h10M7 12c5.5 0 4-7 10-7M7 12c5.5 0 4 7 10 7"/><circle cx="4.8" cy="12" r="2.2"/><circle cx="19.2" cy="5" r="2.2"/><circle cx="19.2" cy="12" r="2.2"/><circle cx="19.2" cy="19" r="2.2"/>'],
  ['abrir', 'Abrir partida', () => 'Um arquivo PDN do computador.', '<path d="M3 18V6h6l2 2h10v10z"/>'],
  ['colar', 'Colar partida ou posição', () => 'PDN ou FEN que você copiou.', '<path d="M9 4h6v3H9zM8 5H5v16h14V5h-3"/>'],
];
// Um canto do tabuleiro. Ao passar o mouse, as brancas jogam e as pretas respondem.
function recorteTabuleiro() {
  const casa = (x, y) => (x + y) % 2 ? `<rect x="${x * 100}" y="${y * 100}" width="100" height="100"/>` : '';
  const peca = (x, y, v, c = '') => `<g class="${c}"><g transform="translate(${x * 100 + 50} ${y * 100 + 50})">${Tabuleiro.peca(v)}</g></g>`;
  let s = ''; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s += casa(x, y);
  return `<svg viewBox="0 0 400 400" preserveAspectRatio="xMinYMid slice" aria-hidden="true">${s}${peca(1, 0, -1)}${peca(3, 0, -1, 'responde')}${peca(0, 3, 1, 'anda')}${peca(2, 3, 1)}</svg>`;
}
// O cartão de análise: a seta aponta, a peça anda, o adversário erra e a barra sobe.
function recorteAnalise() {
  const c = (x) => x * 100 + 50, peca = (x, y, v, k = '') => `<g class="${k}"><g transform="translate(${c(x)} ${c(y)})">${Tabuleiro.peca(v)}</g></g>`;
  const seta = (k, x, y, X, Y) => { // haste e ponta; a haste se desenha e a ponta aparece no fim
    const L = Math.hypot(X - x, Y - y) * 100, g = Math.atan2(Y - y, X - x) * 180 / Math.PI;
    return `<g class="an-seta ${k}"><g transform="translate(${c(x)} ${c(y)}) rotate(${g})"><path class="haste" pathLength="1" d="M0 0H${L - 38}"/><path class="ponta" d="M${L - 44} -32L${L + 4} 0L${L - 44} 32z"/></g></g>`;
  };
  let s = ''; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) s += `<rect x="${x * 100}" y="${y * 100}" width="100" height="100"/>`;
  return `<svg viewBox="-30 0 430 400" preserveAspectRatio="xMinYMid slice" aria-hidden="true">${s}<path class="an-fundo" d="M-30 0h30v400h-30z"/><path class="an-pretas" d="M-30 0h22v400h-22z"/><path class="an-brancas" d="M-30 0h22v400h-22z"/>
    ${peca(0, 3, 1)}${peca(1, 0, -1, 'an-preta')}${peca(2, 3, 1, 'an-branca')}${seta('s1', 2, 3, 1, 2)}${seta('s2', 1, 2, 3, 0)}<g class="an-selo"><circle cx="286" cy="114" r="25"/><text x="286" y="126" text-anchor="middle">?</text></g></svg>`;
}
function paginaInicio(P) {
  const g = (dado('partidas') || []).slice(0, 6), N = NIVEIS[cfg.nivel];
  P.innerHTML = `<div class="inicio"><div class="comeco">
      <button class="convite" data-inicio="jogar"><span class="convite-texto"><strong>${Autojogo.ligado() ? 'Autojogo' : sosiaAtivo() ? esc('Jogar com ' + 'o sósia de ' + sosiaAtivo().nome) : 'Jogar com a Soberana'}</strong><span>${Autojogo.ligado() ? esc(Autojogo.frase()) : `${N.go ? 'Nível ' + N.n : N.n}. ${N.d}`}</span><em><svg viewBox="0 0 24 24"><path d="M5 3v18l16-9Z"/></svg>Jogar</em></span>${recorteTabuleiro()}</button>
      <button class="convite analise" data-inicio="analisar"><span class="convite-texto"><strong>Analisar uma partida</strong><span>Mova as peças e veja o melhor lance, o erro e quem está ganhando.</span><em>${IC('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M8 12l2-3 2 2 2-3"/>')}Analisar</em></span>${recorteAnalise()}</button>
      <div class="caminhos">${CAMINHOS.map(([k, t, d, ic]) => `<button data-inicio="${k}">${IC(ic)}<strong>${t}</strong><small>${d()}</small></button>`).join('')}</div>
    </div>${g.length ? `<section class="recentes"><h3>Partidas recentes</h3><ul class="lista">${g.map((x, k) => `<li>${linhaPartida(x, k)}</li>`).join('')}</ul></section>` : ''}</div>`;
}
function renomeia(d) {
  const s = $(`#abas [data-doc="${d.id}"] span`); if (!s) return;
  const i = document.createElement('input'); i.value = nomeDoc(d); i.maxLength = 60; i.setAttribute('aria-label', 'Nome da aba');
  s.replaceWith(i); i.focus(); i.select();
  let feito = false;
  const fim = (ok) => {
    if (feito) return; feito = true;
    if (ok) { const v = i.value.trim(); d.nome = ''; d.nome = v === nomeDoc(d) ? '' : v; guardaDocs(); }
    i.onblur = null; i.remove(); pintaDocs();
  };
  i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') fim(true); else if (e.key === 'Escape') fim(false); };
  i.onblur = () => fim(true);
  i.onpointerdown = i.onclick = (e) => e.stopPropagation();
}

const IC_TIPO = {
  analisar: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  jogar: '<circle cx="9" cy="9" r="5.5"/><circle cx="15" cy="15" r="5.5"/>',
  puzzles: '<path d="M4 8h4.2a2.3 2.3 0 1 1 4.4 0H17v4.2a2.3 2.3 0 1 1 0 4.4V21H4z"/>',
  inicio: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
};
const IC_X = '<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const abasVisiveis = () => !cfg.semAbas;
const emAbas = () => AREAS_ABA.includes(S.aba);
// Durante a revisão o ícone da aba vira um anel que se completa; terminada longe da vista, fica um ponto.
const icDoc = (d) => {
  const r = d.a?.rev;
  if (r) return `<svg class="ic anel" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="8" pathLength="100" style="stroke-dashoffset:${100 - 100 * r.i / r.total}"/></svg>`;
  return `<svg class="ic${d.a?.pronta ? ' pronta' : ''}" viewBox="0 0 24 24">${IC_TIPO[d.tipo]}</svg>`;
};
function pintaDocs() {
  const b = document.body, mostra = emAbas() && abasVisiveis();
  b.classList.toggle('com-abas', mostra);
  b.classList.toggle('sem-trilho', !!cfg.semTrilho);
  const e = $('#abas'); e.hidden = !mostra;
  if (!mostra || e.querySelector('input')) return;
  e.innerHTML = docs.l.map((d) => { const on = d.id === docs.atual && S.aba === d.tipo, n = esc(nomeDoc(d)); return `<div class="aba" role="tab" tabindex="${on ? 0 : -1}" data-doc="${d.id}" aria-selected="${on}" title="${n}">${icDoc(d)}<span>${n}</span><button class="fecha" data-fecha-doc="${d.id}" tabindex="-1" title="Fechar aba (Ctrl+W)" aria-label="Fechar aba ${n}">${IC_X}</button></div>`; }).join('')
    + '<button class="nova" data-nova-doc title="Nova aba (Ctrl+T)" aria-label="Nova aba"><svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>';
  e.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const docDe = (el) => { const x = el?.closest('[data-doc]'); return x && docs.l.find((d) => d.id === +x.dataset.doc); };
// Chamado pelo app.js, depois que $, menu e o resto existem.
function iniciaAbas() {
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-inicio]'); if (b) { ev.stopPropagation(); Promise.resolve(usaInicio(b.dataset.inicio)).catch((x) => avisa(String(x.message || x))); } }, true);
{
  const e = $('#abas');
  e.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (arrastou) return;
    const t = ev.target;
    if (t.closest('[data-nova-doc]')) return novaAba();
    const d = docDe(t); if (!d) return;
    if (t.closest('[data-fecha-doc]')) fechaDoc(d); else ativaDoc(d);
  });
  e.addEventListener('auxclick', (ev) => { if (ev.button === 1) { const d = docDe(ev.target); if (d) { ev.preventDefault(); fechaDoc(d); } } });
  e.addEventListener('mousedown', (ev) => { if (ev.button === 1) ev.preventDefault(); });
  e.addEventListener('dblclick', (ev) => { const d = docDe(ev.target); if (d && !ev.target.closest('.fecha')) renomeia(d); else if (ev.target === e) novaAba(); });
  e.addEventListener('keydown', (ev) => {
    const d = docDe(ev.target); if (!d || ev.target.matches('input')) return;
    const i = docs.l.indexOf(d), k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (k) { ev.preventDefault(); ev.stopPropagation(); const p = docs.l[(i + k + docs.l.length) % docs.l.length]; ativaDoc(p); $(`#abas [data-doc="${p.id}"]`)?.focus(); }
    else if (ev.key === 'Delete') { ev.preventDefault(); fechaDoc(d); }
    else if (ev.key === 'F2') { ev.preventDefault(); renomeia(d); }
  });
  e.addEventListener('contextmenu', (ev) => {
    const d = docDe(ev.target); if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    menu.replaceChildren();
    const opcao = (nome, f, cls) => { const b = document.createElement('button'); b.textContent = nome; if (cls) b.className = cls; b.onclick = () => { menu.hidden = true; f(); }; menu.append(b); };
    if (d.tipo === 'analisar') opcao('Duplicar aba', () => duplicaDoc(d));
    opcao('Renomear aba', () => renomeia(d));
    if (docs.l.length > 1) opcao('Fechar outras abas', () => fechaOutras(d));
    opcao('Fechar aba', () => fechaDoc(d), 'excluir');
    posiciona(menu, ev.clientX, ev.clientY); menu.firstChild.focus({ preventScroll: true });
  });
  // Arrastar uma aba para mudar a ordem, como no Chrome: ela acompanha o mouse e as vizinhas abrem espaço.
  // Durante o arrasto só a aparência muda; a ordem nova é gravada ao soltar.
  let ar = null, arrastou = false;
  e.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.aba');
    if (ev.button !== 0 || !el || ev.target.closest('.fecha, input')) return;
    ar = { el, d: docDe(el), x0: ev.clientX, id: ev.pointerId, movendo: false };
  });
  e.addEventListener('pointermove', (ev) => {
    if (!ar || ev.pointerId !== ar.id) return;
    let dx = ev.clientX - ar.x0;
    if (!ar.movendo) {
      if (Math.abs(dx) < 6) return;
      ar.movendo = true; e.setPointerCapture(ar.id);
      ar.abas = $$('.aba', e); ar.i0 = ar.abas.indexOf(ar.el); ar.k = ar.i0;
      ar.r = ar.abas.map((x) => ({ l: x.offsetLeft, w: x.offsetWidth }));
      ar.el.classList.add('arrastando');
      for (const x of ar.abas) if (x !== ar.el) x.style.transition = 'transform .15s ease';
    }
    const { r, i0 } = ar, W = r[i0].w, fim = r.at(-1).l + r.at(-1).w;
    dx = Math.max(r[0].l - r[i0].l, Math.min(dx, fim - W - r[i0].l));
    // Como no Chrome: troca quando a borda da aba arrastada passa do meio da vizinha (com duas abas, o centro nunca passava).
    const esq = r[i0].l + dx, dir = esq + W;
    let k = i0;
    r.forEach((q, j) => { const c = q.l + q.w / 2; if (j > i0 && dir > c) k = Math.max(k, j); if (j < i0 && esq < c) k = Math.min(k, j); });
    ar.k = k;
    ar.abas.forEach((x, j) => { if (j !== i0) x.style.transform = j > i0 && j <= k ? `translateX(${-W}px)` : j < i0 && j >= k ? `translateX(${W}px)` : ''; });
    ar.el.style.transform = `translateX(${dx}px)`;
  });
  const solta = (ev) => {
    if (!ar || ev.pointerId !== ar.id) return;
    const { d, movendo, i0, k } = ar; ar = null;
    if (!movendo) return;
    arrastou = true; setTimeout(() => { arrastou = false; }, 0);
    const i = docs.l.indexOf(d);
    if (i === i0 && k !== i0) { docs.l.splice(i, 1); docs.l.splice(k, 0, d); }
    guardaDocs();
    if (d.id !== docs.atual || S.aba !== d.tipo) ativaDoc(d); else pintaDocs();
  };
  e.addEventListener('pointerup', solta); e.addEventListener('pointercancel', solta);
  e.addEventListener('wheel', (ev) => { if (ev.deltaY && !ev.shiftKey) { e.scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false });
}

// ---------- barra de menus ----------
const naAnalise = () => S.aba === 'analisar';
function alternaVisao(k) { cfg[k] = !cfg[k]; salvaCfg(); pintaDocs(); mede(); }
async function telaCheia() {
  try { const f = await motor.invoke('tela_cheia'); if (f !== null && f !== undefined) document.body.classList.toggle('tela-cheia', !!f); }
  catch (x) { avisa(String(x.message || x)); }
}
const MENUS = [
  ['Arquivo', [
    ['Nova aba', 'Ctrl+T', () => novaAba()],
    ['Abrir arquivo', 'Ctrl+O', () => ACAO.abre()],
    ['Salvar partida', 'Ctrl+S', () => ACAO.salva(), naAnalise],
    ['Guardar na busca', '', () => ACAO['guarda-busca'](), naAnalise],
    ['Colar partida ou posição', '', () => ACAO.cola()],
    '-',
    ['Duplicar aba', '', () => duplicaDoc(docAtual()), naAnalise],
    ['Renomear aba', 'F2', () => { if (!abasVisiveis()) alternaVisao('semAbas'); renomeia(docAtual()); }, emAbas],
    ['Fechar aba', 'Ctrl+W', () => fechaDoc(docAtual()), emAbas],
    '-',
    ['Ajustes', '', () => $('#abre-ajustes').click()],
    ['Sair', '', () => fechar.pede()],
  ]],
  ['Exibir', [
    ['Barra lateral', 'Ctrl+Shift+B', () => alternaVisao('semTrilho'), null, () => !cfg.semTrilho],
    ['Abas', 'Ctrl+Shift+T', () => alternaVisao('semAbas'), null, () => !cfg.semAbas],
    '-',
    ['Próxima aba', 'Ctrl+Tab', () => vizinha(1), emAbas],
    ['Aba anterior', 'Ctrl+Shift+Tab', () => vizinha(-1), emAbas],
    '-',
    ['Tela cheia', 'F11', telaCheia, null, () => document.body.classList.contains('tela-cheia')],
  ]],
  ['Ajuda', [
    ['Informações', '', () => { if (S.aba !== 'sobre') troca('sobre'); }],
    ['Relatar um problema', '', () => motor.invoke('abre_link', { nome: 'problema' }).catch((x) => avisa(String(x)))],
  ]],
];
function vizinha(k) { const i = docs.l.indexOf(docAtual()); ativaDoc(docs.l[(i + k + docs.l.length) % docs.l.length]); }
{
  const barra = $('#barra-menu'), lista = $('#lista-menu');
  barra.innerHTML = MENUS.map(([t], i) => `<button data-menu="${i}" aria-haspopup="menu" aria-expanded="false">${t}</button>`).join('');
  let aberto = -1;
  const fecha = () => { aberto = -1; lista.hidden = true; $$('#barra-menu button').forEach((b) => b.setAttribute('aria-expanded', 'false')); };
  function abre(i, foco) {
    aberto = i; const b = $(`#barra-menu [data-menu="${i}"]`), r = b.getBoundingClientRect();
    $$('#barra-menu button').forEach((x) => x.setAttribute('aria-expanded', x === b));
    lista.replaceChildren();
    for (const it of MENUS[i][1]) {
      if (it === '-') { lista.append(Object.assign(document.createElement('hr'), {})); continue; }
      const [nome, atalho, f, pode, marcado] = it, o = document.createElement('button');
      o.setAttribute('role', marcado ? 'menuitemcheckbox' : 'menuitem');
      if (marcado) o.setAttribute('aria-checked', !!marcado());
      o.innerHTML = `<i class="marca">${marcado && marcado() ? '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</i><span>${esc(nome)}</span><kbd>${esc(atalho)}</kbd>`;
      o.disabled = !!pode && !pode();
      o.onclick = () => { fecha(); Promise.resolve(f()).catch((x) => avisa(String(x.message || x))); };
      lista.append(o);
    }
    lista.hidden = false; lista.style.left = r.left + 'px'; lista.style.top = r.bottom + 'px';
    if (foco) lista.querySelector('button:not(:disabled)')?.focus();
  }
  barra.addEventListener('click', (e) => { const b = e.target.closest('[data-menu]'); if (!b) return; const i = +b.dataset.menu; if (aberto === i) fecha(); else abre(i, e.detail === 0); });
  barra.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-menu]'); if (b && aberto >= 0 && +b.dataset.menu !== aberto) abre(+b.dataset.menu); });
  document.addEventListener('pointerdown', (e) => { if (aberto >= 0 && !barra.contains(e.target) && !lista.contains(e.target)) fecha(); });
  lista.addEventListener('keydown', (e) => {
    const l = $$('button:not(:disabled)', lista), i = l.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); abre((aberto + (e.key === 'ArrowRight' ? 1 : -1) + MENUS.length) % MENUS.length, true); }
    else if (e.key === 'Escape') { e.preventDefault(); const k = aberto; fecha(); $(`#barra-menu [data-menu="${k}"]`)?.focus(); }
    e.stopPropagation();
  });
  addEventListener('blur', fecha); addEventListener('resize', fecha);
  // Atalhos que valem em qualquer tela.
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || e.altKey) return;
    const k = e.key.toLowerCase(), digitando = e.target.matches('input, textarea, select') || e.target.isContentEditable;
    if (e.key === 'F11') { e.preventDefault(); if (!e.repeat) telaCheia(); return; }
    if (e.key === 'F2' && !digitando && emAbas() && !e.ctrlKey) { e.preventDefault(); if (!abasVisiveis()) alternaVisao('semAbas'); renomeia(docAtual()); return; }
    if (!(e.ctrlKey || e.metaKey)) return;
    const f = e.shiftKey ? { b: () => alternaVisao('semTrilho'), t: () => alternaVisao('semAbas'), tab: () => emAbas() && vizinha(-1) }[k]
      : { t: () => novaAba(), w: () => emAbas() && fechaDoc(docAtual()), o: () => ACAO.abre(), s: () => naAnalise() && ACAO.salva(), tab: () => emAbas() && vizinha(1) }[k];
    if (!f || (digitando && k !== 'tab' && k !== 's')) return;
    e.preventDefault(); e.stopPropagation(); if (aberto >= 0) fecha();
    if (!e.repeat || k === 'tab') Promise.resolve(f()).catch((x) => avisa(String(x.message || x)));
  }, true);
}
}

// ---------- ferramentas embaixo do tabuleiro ----------
const FT = {
  mais: ['Mais opções', '<circle cx="12" cy="5.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="18.5" r="1.3" fill="currentColor"/>'],
  analisa: ['Analisar esta posição em uma aba nova', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.8 10.6l2 2 3.6-3.8"/>'],
  borracha: ['Apagar setas e marcas desenhadas', '<path d="M14.5 4.5l5 5-9 9H6l-2.5-2.5zM9.5 9.5l5 5M10.5 18.5H20"/>'],
  gira: ['Girar o tabuleiro (F)', '<path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/>'],
};
// O que dá para levar para a análise: nunca uma partida ou um puzzle ainda em andamento.
function podeAnalisar() {
  if (S.edit || S.aba === 'analisar') return false;
  if (S.aba === 'jogar') return !!S.j && (!!S.j.fim || S.j.montando) && !!S.j.arv.raiz.filhos.length;
  if (S.aba === 'puzzles') return S.p?.estado === 'fim';
  return S.aba === 'estudos' && !!S.e.arv;
}
function pintaFerrTab() {
  const e = $('#ferr-tab'); if (!e) return;
  const n = agora(), riscos = (tab.minhas || []).length || n?.des?.length;
  const off = { analisa: !podeAnalisar(), borracha: !riscos, gira: S.aba === 'puzzles', mais: !n };
  e.innerHTML = Object.entries(FT).filter(([k]) => k !== 'analisa' || S.aba !== 'analisar').map(([k, [t, d]]) => `<button data-ft="${k}" title="${t}" aria-label="${t}" ${off[k] ? 'disabled' : ''}>${IC(d)}</button>`).join('');
}
function analisaAqui() {
  if (!podeAnalisar()) return;
  const c = ctx(), n = agora(), a = lePdn(pdn(c.arv), { vazio: true });
  let m = a.raiz; for (const x of caminho(n).slice(1)) { const f = m.filhos.find((y) => y.txt === x.txt); if (!f) break; m = f; }
  cfg.guia = 'analise'; abreAnalise(a); a.atual = m; pinta(); pensa();
}
function apagaRiscos() { const n = agora(); tab.minhas = []; tab.pintaSetas(); if (n?.des) guardaDesenho([]); if (n) delete n.des; pintaFerrTab(); }
function menuMais(x, y) {
  menu.replaceChildren();
  const opcao = (nome, f, pode = true) => { const b = document.createElement('button'); b.textContent = nome; b.disabled = !pode; b.onclick = () => { menu.hidden = true; Promise.resolve(f()).catch((z) => avisa(String(z.message || z))); }; menu.append(b); };
  const tem = !!ctx()?.arv?.raiz.filhos.length;
  opcao('Copiar posição (FEN)', () => ACAO.copia());
  opcao('Copiar partida (PDN)', async () => { await navigator.clipboard.writeText(pdn(ctx().arv)); avisa('Partida copiada em PDN.'); }, tem && S.aba !== 'puzzles');
  opcao('Salvar GIF ou vídeo', () => ACAO.gif(), tem && (S.aba !== 'jogar' || !!S.j?.fim));
  opcao('Montar posição', () => ACAO.monta(), S.aba === 'analisar' && !S.rev);
  if (['analisar', 'estudos'].includes(S.aba)) opcao('Jogar daqui contra a Soberana', () => jogaDaqui(agora().pos), !!agora() && Regras.lances(agora().pos).length > 0);
  opcao(cfg.setas ? 'Esconder setas da engine' : 'Mostrar setas da engine', () => ACAO.setas(), temAnalise());
  opcao('Ajustes do tabuleiro', () => $('#abre-ajustes').click());
  posiciona(menu, x, y); const r = menu.getBoundingClientRect(); if (r.bottom > y && y - r.height > 5) menu.style.top = (y - r.height - 4) + 'px';
  menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
function iniciaFerrTab() {
  $('#ferr-tab').addEventListener('click', (ev) => {
    ev.stopPropagation();
    const b = ev.target.closest('[data-ft]'); if (!b || b.disabled) return;
    const k = b.dataset.ft;
    if (k === 'mais') { const r = b.getBoundingClientRect(); menuMais(r.left, r.top); }
    else if (k === 'analisa') analisaAqui();
    else if (k === 'borracha') apagaRiscos();
    else if (k === 'gira') ACAO.gira();
  });
}

// ---------- ajustes: categorias e busca ----------
const limpaAcento = (t) => t.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function iniciaAjustes() {
  const d = $('#ajustes'), corpo = $('.aj-corpo', d), busca = $('#aj-busca');
  let fixo = null; // a categoria clicada fica marcada até a pessoa rolar
  const marca = () => {
    if (fixo) return $$('.aj-nav button', d).forEach((b) => b.setAttribute('aria-current', b.dataset.aj === fixo));
    const visiveis = $$('section:not(.aj-oculta)', corpo), topo = corpo.getBoundingClientRect().top;
    let atual = visiveis[0]?.id;
    for (const s of visiveis) if (s.getBoundingClientRect().top - topo < 90) atual = s.id;
    if (corpo.scrollTop + corpo.clientHeight >= corpo.scrollHeight - 2 && visiveis.length) atual = visiveis.at(-1).id;
    $$('.aj-nav button', d).forEach((b) => b.setAttribute('aria-current', b.dataset.aj === atual));
  };
  $('.aj-nav', d).addEventListener('click', (e) => {
    const b = e.target.closest('[data-aj]'); if (!b) return;
    fixo = b.dataset.aj; corpo.scrollTop = $('#' + fixo).offsetTop - 4; marca();
  });
  corpo.addEventListener('scroll', marca);
  for (const ev of ['wheel', 'pointerdown', 'keydown']) corpo.addEventListener(ev, () => { fixo = null; }, { passive: true });
  const filtra = () => {
    fixo = null;
    const q = limpaAcento(busca.value.trim());
    let algum = false;
    for (const s of $$('section', corpo)) {
      const titulo = limpaAcento($('h3', s).textContent);
      let tem = false;
      for (const l of $$('.aj-linha', s)) { const ok = !q || titulo.includes(q) || limpaAcento(l.textContent).includes(q); l.classList.toggle('aj-oculta', !ok); tem ||= ok; }
      s.classList.toggle('aj-oculta', !tem); algum ||= tem;
    }
    $('.aj-nada', d).hidden = algum; marca();
  };
  busca.addEventListener('input', filtra);
  busca.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.preventDefault();
    if (e.key === 'Escape' && busca.value) { e.preventDefault(); e.stopPropagation(); busca.value = ''; filtra(); }
  });
  $('#abre-ajustes').addEventListener('click', () => { busca.value = ''; filtra(); corpo.scrollTop = 0; requestAnimationFrame(marca); });
}
