'use strict';
// Aparência: estilo das peças, cor do último lance, coordenadas e notação.
// A notação numérica só muda o que se lê na tela; PDN, buscas e estudos continuam guardados como antes.

const ESTILO_PECA = {
  // Disco chapado; a dama leva um anel no centro.
  chapada: (f, d, dama) => `<circle r="39" fill="${f}"/>` + (dama ? `<circle r="11" fill="none" stroke="${d}" stroke-width="11"/>` : ''),
  // Disco com um sulco perto da borda, como as peças de madeira.
  aro: (f, d, dama, claro) => `<circle r="39" fill="${f}"/><circle r="29" fill="none" stroke="${claro ? '#c9ced4' : '#3a3d42'}" stroke-width="3"/>` +
    (dama ? `<circle r="11" fill="none" stroke="${d}" stroke-width="10"/>` : ''),
  // Borda mais escura embaixo, dando volume.
  relevo: (f, d, dama, claro) => `<circle r="39" fill="${claro ? '#b9bec5' : '#000'}"/><circle r="36" cy="-3" fill="${claro ? '#fff' : '#2a2c30'}"/>` +
    (dama ? `<circle r="11" cy="-3" fill="none" stroke="${d}" stroke-width="10"/>` : ''),
  // Vista de lado, como uma pilha; a dama são duas pedras.
  pilha: (f, d, dama, claro) => {
    const [cor, borda] = claro ? ['#fff', '#6b7078'] : ['#26282c', '#8a9099'];
    const disco = (y) => `<path d="M-37 ${y - 9}v18a37 16 0 0 0 74 0v-18" fill="${cor}" stroke="${borda}" stroke-width="2.5"/><ellipse cy="${y - 9}" rx="37" ry="16" fill="${cor}" stroke="${borda}" stroke-width="2.5"/>`;
    return dama ? disco(13) + disco(-9) : disco(4);
  },
  // Chapada, com coroa na dama.
  coroa: (f, d, dama) => `<circle r="39" fill="${f}"/>` + (dama ? `<path d="M-19 11h38l3-22-12 9-9-15-9 15-12-9z" fill="${d}"/>` : ''),
  // Brilho no alto, como uma pedra polida.
  brilho: (f, d, dama, claro) => `<circle r="39" fill="${claro ? '#d6d9de' : '#000'}"/><circle r="33" fill="${claro ? '#fff' : '#26282c'}"/><ellipse cx="-11" cy="-15" rx="13" ry="7" fill="#fff" opacity="${claro ? .9 : .28}"/>` +
    (dama ? `<circle r="11" fill="none" stroke="${d}" stroke-width="9"/>` : ''),
  // Peças de madeira clara e escura.
  madeira: (f, d, dama, claro) => {
    const [cor, sulco, marca] = claro ? ['#ecd9b2', '#c9ad7c', '#6b3a1f'] : ['#6b3a1f', '#4b2814', '#ecd9b2'];
    return `<circle r="39" fill="${cor}"/><circle r="30" fill="none" stroke="${sulco}" stroke-width="3"/>` + (dama ? `<path d="M-17 10h34l3-20-11 8-8-13-8 13-11-8z" fill="${marca}"/>` : '');
  },
};
// Tablita: os três primeiros lances de cada abertura conhecida (aberturas.js), sem repetir.
let TABLITA = null;
function sorteiaTablita() {
  if (!TABLITA) {
    const m = new Map();
    for (const [, l] of ABERTURAS) { const p = l.split(' '); if (p.length >= 3) m.set(p.slice(0, 3).join(' '), p.slice(0, 3)); }
    TABLITA = [...m.values()].filter((p) => { let pos = Regras.inicial(); for (const x of p) { const mv = Regras.acha(pos, x); if (!mv) return false; pos = Regras.aplica(pos, mv); } return true; });
  }
  const lances = TABLITA[Math.floor(Math.random() * TABLITA.length)], t = lances.join(' ');
  return { lances, nome: nomeAbertura(t) || ABERTURAS.find(([, s]) => s.startsWith(t))?.[0] || 'Sem nome' };
}
const NOMES_PECA = { chapada: 'Chapadas', aro: 'Com aro', relevo: 'Com relevo', brilho: 'Polidas', pilha: 'De lado', coroa: 'Com coroa', madeira: 'Madeira' };

// Cores do tabuleiro: [nome, casa clara, casa escura, coordenada]. As quatro primeiras são as de sempre.
const TEMAS_TAB = {
  lidraughts: ['Cinza-azulado', '#DEE3E6', '#8CA2AD', '#DEE3E6'],
  verde: ['Verde', '#EBECD0', '#739552', '#EBECD0'],
  madeira: ['Madeira', '#F0D9B5', '#B58863', '#F0D9B5'],
  grafite: ['Grafite', '#B9BDC2', '#6B727A', '#D5D8DB'],
  aco: ['Aço', '#9DB4CC', '#6D8BA8', '#D2DEEA'],
  azul: ['Azul', '#D9E4EE', '#5B87B5', '#D9E4EE'],
  lavanda: ['Lavanda', '#DCDEF0', '#8F95C4', '#E6E8F5'],
  nogueira: ['Nogueira', '#C9A66B', '#8A6A3B', '#E6D2AE'],
  mel: ['Mel', '#E8B66A', '#B4652E', '#F3D6A6'],
  castanho: ['Castanho', '#E6CC9A', '#7A4E2A', '#E6CC9A'],
  areia: ['Areia', '#F2DDB8', '#C28A63', '#F2DDB8'],
  ouro: ['Ouro', '#E9E3D2', '#C9952B', '#F1ECDF'],
  terracota: ['Terracota', '#EDEBE4', '#C7743E', '#EDEBE4'],
  oliva: ['Oliva', '#EEEEE6', '#AEB47E', '#F4F4EE'],
  lima: ['Lima', '#FFFDE0', '#8AAE5F', '#FFFDE0'],
  musgo: ['Musgo', '#8DAF8C', '#5E8662', '#C4D6C3'],
  cinza: ['Cinza', '#C8C8C8', '#8E8E8E', '#E0E0E0'],
  pedra: ['Pedra', '#CFCABA', '#8F8A78', '#E2DED2'],
  roxo: ['Roxo', '#C3A9D6', '#8452A3', '#DCCDE7'],
};
const TEMAS_INICIO = new Set(['lidraughts', 'verde', 'madeira', 'grafite']);
{ // regras de cor para [data-tema=...], usadas no tabuleiro, nas miniaturas e nas boas-vindas
  const st = document.createElement('style');
  st.textContent = Object.entries(TEMAS_TAB).map(([k, [, c, e, t]]) => `[data-tema=${k}]{--clara:${c};--escura:${e};--coord:${t}}`).join('\n');
  document.head.append(st);
}

// Troca as listas de cor e de peças por grades de miniaturas. As listas continuam lá, escondidas, guardando o valor.
function montaEscolhas() {
  const tema = document.getElementById('aj-tema'), pecas = document.getElementById('aj-pecas');
  tema.innerHTML = Object.entries(TEMAS_TAB).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('');
  pecas.innerHTML = Object.entries(NOMES_PECA).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  const grade = (sel, html) => {
    const g = document.createElement('div'); g.className = 'escolhas ' + sel.id; g.setAttribute('role', 'radiogroup');
    g.innerHTML = [...sel.options].map((o) => `<button type="button" role="radio" data-escolha="${o.value}" title="${o.text}" aria-label="${o.text}">${html(o.value)}</button>`).join('');
    g.onclick = (e) => { const b = e.target.closest('[data-escolha]'); if (b) { sel.value = b.dataset.escolha; marcaEscolhas(); } };
    sel.hidden = true; sel.closest('.aj-linha').classList.add('grande'); sel.after(g);
  };
  grade(tema, (k) => `<i data-tema="${k}"></i>`);
  grade(pecas, (k) => `<svg viewBox="-50 -50 200 100" aria-hidden="true">${ESTILO_PECA[k]('#fff', '#000', false, true)}<g transform="translate(100 0)">${ESTILO_PECA[k]('#000', '#fff', true, false)}</g></svg>`);
}
function marcaEscolhas() {
  for (const g of document.querySelectorAll('.escolhas')) {
    const v = g.previousElementSibling.value;
    for (const b of g.children) b.setAttribute('aria-checked', b.dataset.escolha === v);
  }
}
function desenhaPeca(v) {
  const claro = v > 0, estilo = ESTILO_PECA[cfg.pecas] || ESTILO_PECA.chapada;
  return estilo(claro ? '#fff' : '#000', claro ? '#000' : '#fff', Math.abs(v) === 2, claro);
}
const coordDe = (s) => (cfg.notacao === 'num' ? String(s + 1) : Regras.NOME[s]);

// c3-d4 vira 22-18; c3xe5xg7 vira 22x15x8.
const LANCE_ALG = /\b[a-h][1-8](?:[-x:][a-h][1-8])+\b/g;
const verLance = (t) => (cfg.notacao === 'num' ? String(t).replace(LANCE_ALG, (l) => l.replace(/[a-h][1-8]/g, (c) => Regras.casa(c) + 1)) : t);
const PULA_TEXTO = new Set(['TEXTAREA', 'INPUT', 'SCRIPT', 'STYLE', 'OPTION']);
function trocaNotacao(raiz) {
  if (cfg.notacao !== 'num' || !raiz) return;
  if (raiz.nodeType === 3) { const p = raiz.parentNode; if (p && !PULA_TEXTO.has(p.nodeName) && LANCE_ALG.test(raiz.data)) { LANCE_ALG.lastIndex = 0; raiz.data = verLance(raiz.data); } LANCE_ALG.lastIndex = 0; return; }
  if (raiz.nodeType !== 1 || PULA_TEXTO.has(raiz.nodeName)) return;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) trocaNotacao(t);
}
let vigiaNotacao = null;
function aplicaAparencia() {
  const b = document.body.dataset;
  b.destaque = cfg.destaque || 'verde'; b.coords = cfg.coords === false ? 'nao' : 'sim';
  if (cfg.notacao === 'num' && !vigiaNotacao) {
    vigiaNotacao = new MutationObserver((ms) => { for (const m of ms) m.type === 'characterData' ? trocaNotacao(m.target) : m.addedNodes.forEach(trocaNotacao); });
    vigiaNotacao.observe(document.body, { childList: true, subtree: true, characterData: true });
  } else if (cfg.notacao !== 'num' && vigiaNotacao) { vigiaNotacao.disconnect(); vigiaNotacao = null; }
  trocaNotacao(document.body);
}

// Sons sintetizados: nada de arquivo baixado. Madeira é o som de sempre.
const SONS = {
  madeira: { filtro: 'bandpass', f: [1250, 850], q: 2.2, decai: .008, ganho: .9 },
  suave: { filtro: 'lowpass', f: [700, 520], q: .8, decai: .012, ganho: .7 },
  seco: { filtro: 'highpass', f: [2200, 1500], q: .9, decai: .004, ganho: .8 },
};
