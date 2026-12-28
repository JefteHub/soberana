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
  // Como na PlayOK: brancas e vermelhas, luz na borda, sombra embaixo e um anel fino no meio.
  playok: (f, d, dama, claro) => {
    const [cor, borda, luz, risco] = claro ? ['#F7FBF8', '#B4C4B9', '#fff', '#C3CFC7'] : ['#EA2A18', '#B01A0C', '#FFE9E2', '#B01A0C'];
    return `<circle r="38" cx="4" cy="5" opacity=".28"/><circle r="38" fill="${borda}"/><circle r="36.500" cx="-1" cy="-1.500" fill="${cor}"/>` +
      `<path d="M-7-37A37.600 37.600 0 0 1 32-19.800M-34 16A37.600 37.600 0 0 1-36.800-8" fill="none" stroke="${luz}" stroke-width="3" stroke-linecap="round"/>` +
      (dama ? `<path d="M-20 12h40l3-23-13 9-10-16-10 16-13-9z" fill="${claro ? '#EA2A18' : '#fff'}"/>`
        : `<path d="M-12 10A16 16 0 1 1 11-11.500" fill="none" stroke="${risco}" stroke-width="2.500"/><path d="M14-7A16 16 0 0 1-8 14" fill="none" stroke="${claro ? '#DDE6E0' : '#FF9384'}" stroke-width="2.500"/>`);
  },
  // Disco grosso visto um pouco de cima; a dama são dois discos.
  volume: (f, d, dama, claro) => {
    const [topo, lado, fundo, sulco, luz] = claro ? ['#F1EFEC', '#D3CFCA', '#A9A49E', '#BDB8B2', '#fff'] : ['#232427', '#131416', '#000', '#000', '#74777D'];
    const disco = (y) => `<path d="M-39 ${y}v13a39 27 0 0 0 78 0v-13z" fill="${fundo}"/><path d="M-39 ${y}v9a39 27 0 0 0 78 0v-9z" fill="${lado}"/><ellipse cy="${y}" rx="39" ry="27" fill="${topo}"/>` +
      `<path d="M-37 ${y - 5}A38 26 0 0 1 20 ${y - 22.500}" fill="none" stroke="${luz}" stroke-width="2" stroke-linecap="round"/><ellipse cy="${y}" rx="27" ry="17.500" fill="none" stroke="${sulco}" stroke-width="2.500"/><path d="M-25.500 ${y + 1}A26 16.500 0 0 1 12 ${y - 14}" fill="none" stroke="${luz}" stroke-width="1.500" opacity=".8"/>`;
    return `<ellipse cx="3" cy="${dama ? 21 : 14}" rx="40" ry="27" opacity=".22"/>` + (dama ? disco(5) + disco(-15) : disco(-6));
  },
  // Cinza-escuro e branco suaves, com contorno e sombra na parte de baixo.
  suave: (f, d, dama, claro) => {
    const [cor, baixo, borda] = claro ? ['#F9F9F9', '#DCDAD7', '#8B8987'] : ['#5C5957', '#474543', '#2F2D2B'];
    return `<circle r="37.500" fill="${baixo}" stroke="${borda}" stroke-width="3"/><path d="M-36 0A36 36 0 0 1 36 0A36 31 0 0 1-36 0z" fill="${cor}"/>` +
      (dama ? `<path d="M-20 13h40l4-25-14 10-10-18-10 18-14-10z" fill="${claro ? '#5C5957' : '#F9F9F9'}" stroke-linejoin="round" stroke="${claro ? '#5C5957' : '#F9F9F9'}" stroke-width="3"/>` : `<circle r="22" cy="-2" fill="none" stroke="${baixo}" stroke-width="4"/>`);
  },
  // Traço preto forte nas brancas; linha branca por dentro nas pretas.
  contorno: (f, d, dama, claro) => `<circle r="37" fill="${f}" stroke="#000" stroke-width="5"/>` +
    (dama ? `<path d="M-21 13h42l4-25-14 10-11-17-11 17-14-10z" fill="${d}"/>` : `<circle r="27" fill="none" stroke="${d}" stroke-width="3"/>`),
  // Como nos diagramas impressos: só preto e branco.
  livro: (f, d, dama, claro) => `<circle r="37" fill="${claro ? '#fff' : '#111'}" stroke="#111" stroke-width="4"/>` + (claro ? '' : '<circle r="40" fill="none" stroke="#fff" stroke-width="2.500"/>') +
    (dama ? `<path d="M-19 11h38l3-22-12 9-10-15-10 15-12-9z" fill="${claro ? '#111' : '#fff'}"/>` : ''),
  // Sulcos em volta, como as pedras de torneio torneadas em madeira.
  sulcos: (f, d, dama, claro) => {
    const [cor, sulco, marca] = claro ? ['#F6EBD0', '#CDB88C', '#8E2318'] : ['#8E2318', '#5E130B', '#F6EBD0'];
    return `<circle r="39" fill="${sulco}"/><circle r="37" fill="${cor}"/>` + (dama ? [31] : [31, 23, 15, 7]).map((r) => `<circle r="${r}" fill="none" stroke="${sulco}" stroke-width="2.500"/>`).join('') +
      (dama ? `<path d="M-18 11h36l3-21-12 8-9-14-9 14-12-8z" fill="${marca}"/>` : '');
  },
};
// Tablita: os três primeiros lances de cada abertura conhecida (aberturas.js), sem repetir.
let TABLITA = null;
function sorteiaTablita() {
  if (!TABLITA) {
    const m = new Map();
    for (const [, l, ruim] of ABERTURAS) { const p = l.split(' '); if (!ruim && p.length >= 3) m.set(p.slice(0, 3).join(' '), p.slice(0, 3)); }
    TABLITA = [...m.values()].filter((p) => { let pos = Regras.inicial(); for (const x of p) { const mv = Regras.acha(pos, x); if (!mv) return false; pos = Regras.aplica(pos, mv); } return true; });
  }
  const lances = TABLITA[Math.floor(Math.random() * TABLITA.length)], t = lances.join(' ');
  return { lances, nome: nomeAbertura(t) || ABERTURAS.find(([, s]) => s.startsWith(t))?.[0] || 'Sem nome' };
}
const NOMES_PECA = { chapada: 'Chapadas', aro: 'Com aro', relevo: 'Com relevo', brilho: 'Polidas', pilha: 'De lado', coroa: 'Com coroa', madeira: 'Madeira', playok: 'PlayOK', volume: 'Em 3D', suave: 'Suaves', contorno: 'Contorno', livro: 'Livro', sulcos: 'Torneadas' };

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
  playok: ['PlayOK', '#F2F2E0', '#58AA6A', '#F2F2E0'],
  mar: ['Azul-mar', '#D5DFE4', '#6F93AC', '#E6EDF1'],
  livro: ['Livro', '#FFFFFF', '#C4C7CA', '#33373C'],
  hachura: ['Livro antigo', '#FFFFFF', '#CFCFCF', '#111111'],
  papel: ['Papel', '#F6EEDC', '#CDB992', '#5B4A2C'],
};
// Casas escuras com desenho no lugar da cor lisa. Onde o desenho não cabe (GIF, amostras pequenas) vale a cor de cima.
const DESENHO_CASA = { hachura: '<pattern id="casa-hachura" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#fff"/><path d="M-5 5L5-5M-5 25L25-5M15 25L25 15" stroke="#333" stroke-width="2.600"/></pattern>' };
const TEMAS_INICIO = new Set(['lidraughts', 'verde', 'madeira', 'grafite']);
{ // regras de cor para [data-tema=...], usadas no tabuleiro, nas miniaturas e nas boas-vindas
  const st = document.createElement('style');
  st.textContent = Object.entries(TEMAS_TAB).map(([k, [, c, e, t]]) => `[data-tema=${k}]{--clara:${c};--escura:${e};--coord:${t};--casa:${DESENHO_CASA[k] ? `url(#casa-${k})` : 'initial'};--volta-coord:${DESENHO_CASA[k] ? '#fff' : 'none'}}`).join('\n');
  document.head.append(st);
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.values(DESENHO_CASA).join('')}</defs></svg>`);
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
  b.destaque = cfg.destaque || 'verde'; b.coords = cfg.coords === false ? 'nao' : 'sim'; b.alvos = cfg.alvos === false ? 'nao' : 'sim';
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
