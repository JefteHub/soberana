'use strict';
// Transforma um estudo em livro. Aqui ficam o conteúdo (blocos), os diagramas, a capa e a paginação.
// A tela está em editora_tela.js e o arquivo do Word em editora_word.js. O PDF sai das mesmas páginas da prévia.
const FOLHAS = { a5: ['A5', 148, 210], '16x23': ['16 × 23 cm', 160, 230], '14x21': ['14 × 21 cm', 140, 210], a4: ['A4', 210, 297], carta: ['Carta', 215.9, 279.4] };
const MARGENS = { estreita: ['Estreitas', .07], media: ['Normais', .1], larga: ['Largas', .135] };
const FONTES_LIVRO = ['Georgia', 'Cambria', 'Constantia', 'Palatino Linotype', 'Book Antiqua', 'Garamond', 'Times New Roman', 'Century Schoolbook', 'Baskerville Old Face', 'Candara', 'Calibri', 'Corbel', 'Segoe UI', 'Verdana', 'Arial', 'Franklin Gothic Book', 'Trebuchet MS'];
const MODELOS = {
  classico: ['Clássico', 'Uma coluna, texto corrido, como os livros antigos.', { folha: '14x21', col: 1, fonte: 'Georgia', fonteT: '', corpo: 10.5, entre: 1.38, com: 'corrido', varEst: 'parenteses', simb: 'tip', diaEst: 'hachura', diaTam: 58, coord: 'nao', legenda: 'numero', capa: 'moldura', capaCor: '#6E2A1E', numPag: 'centro', cab: 'cap', fio: false, capNova: true, exer: false, dia: 'auto', variantes: true }],
  revista: ['Revista', 'Duas colunas, letra menor, muita partida por página.', { folha: 'a4', col: 2, fonte: 'Times New Roman', fonteT: 'Arial', corpo: 9.5, entre: 1.25, com: 'corrido', varEst: 'parenteses', simb: 'tip', diaEst: 'livro', diaTam: 72, coord: 'fora', legenda: 'nada', capa: 'faixa', capaCor: '#12478C', numPag: 'fora', cab: 'cap', fio: true, capNova: false, exer: false, dia: 'auto', variantes: true }],
  moderno: ['Moderno', 'Ficha da partida, lances em destaque e comentário separado.', { folha: '16x23', col: 1, fonte: 'Cambria', fonteT: 'Calibri', corpo: 11, entre: 1.36, com: 'separado', varEst: 'bloco', simb: 'tip', diaEst: 'livro', diaTam: 54, coord: 'fora', legenda: 'lance', capa: 'bloco', capaCor: '#1F3A4D', numPag: 'fora', cab: 'livro', fio: false, capNova: true, exer: false, dia: 'auto', variantes: true }],
  soberana: ['Soberana', 'O tabuleiro, as peças e os símbolos do programa.', { folha: 'a4', col: 1, fonte: 'Segoe UI', fonteT: 'Segoe UI', corpo: 10.5, entre: 1.45, com: 'separado', varEst: 'bloco', simb: 'cor', diaEst: 'soberana', diaTam: 46, coord: 'dentro', legenda: 'lance', capa: 'bloco', capaCor: '#1A1B1E', numPag: 'fora', cab: 'livro', fio: false, capNova: true, exer: false, dia: 'auto', variantes: true }],
  caderno: ['Exercícios', 'Diagramas com linhas para responder e soluções no fim.', { folha: 'a4', col: 2, fonte: 'Calibri', fonteT: 'Calibri', corpo: 11, entre: 1.35, com: 'corrido', varEst: 'parenteses', simb: 'tip', diaEst: 'livro', diaTam: 78, coord: 'fora', legenda: 'nada', capa: 'faixa', capaCor: '#2F6B4F', numPag: 'centro', cab: 'livro', fio: false, capNova: false, exer: true, exLinhas: 2, solucoes: true, dia: 'marcados', variantes: true }],
};
const LIVRO_PADRAO = { modelo: 'classico', titulo: '', sub: '', autor: '', ano: '', ded: '', pref: '', capaPos: '', capaAb: '', capaLivre: '', capaLance: '', capaVira: false, capaTam: 100, capaTit: 100, capaLetra: '', foto: '', fotoAlt: 'alto', fotoTab: false, capaAjuste: 'enche', contra: false, contraTexto: '', contraFoto: '', rosto: true, sumario: true, indice: false, margem: 'media', vao: 7, espelha: true, just: true, hifen: true, numIni: 1, cabTexto: '', pe: '',
  capNum: true, ficha: true, not: 'alg', negrito: true, diaCada: 10, borda: true, vez: true, girar: 'estudo', setas: true, exLinhas: 2, solucoes: true, tema: '', pecas: '', ...MODELOS.classico[2] };
const opcoesLivro = (x) => ({ ...LIVRO_PADRAO, titulo: x.nome, sub: x.sobre || '', ...(x.livro || {}) });

// ---------- diagramas ----------
const PECA_LIVRO = (v) => { const c = v > 0; return `<circle r="37" fill="${c ? '#fff' : '#111'}" stroke="#111" stroke-width="4"/>` + (Math.abs(v) === 2 ? `<path d="M-19 11h38l3-22-12 9-10-15-10 15-12-9z" fill="${c ? '#111' : '#fff'}"/>` : ''); };
function diagramaLivro(pos, o, { des = [], virado = false, vez = o.vez } = {}) {
  const [, clara, escura, cc] = TEMAS_TAB[o.tema || cfg.tema] || TEMAS_TAB.lidraughts, prog = o.diaEst === 'soberana', E = prog ? [clara, escura] : { livro: ['#fff', '#c4c7ca'], cinza: ['#eceeef', '#8f969c'], hachura: ['#fff', '#fff'] }[o.diaEst] || ['#fff', '#c4c7ca'];
  const xy = (s) => { const [r, c] = Regras.RC[s]; return virado ? [750 - c * 100, 750 - r * 100] : [c * 100 + 50, r * 100 + 50]; }, fora = o.coord === 'fora', lado = Math.max(fora ? 46 : 8, vez ? 54 : 8), baixo = fora ? 48 : 8;
  let h = `<rect width="800" height="800" fill="${E[0]}"/>`, risco = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) { const x = c * 100, y = r * 100; if (o.diaEst === 'hachura') for (let k = 14; k < 200; k += 17) risco += k <= 100 ? `M${x} ${y + k}L${x + k} ${y}` : `M${x + k - 100} ${y + 100}L${x + 100} ${y + k - 100}`; else h += `<rect x="${x}" y="${y}" width="100" height="100" fill="${E[1]}"/>`; }
  if (risco) h += `<path d="${risco}" stroke="#333" stroke-width="2.600" fill="none"/>`;
  if (o.borda || !prog) h += `<rect x="-3" y="-3" width="806" height="806" fill="none" stroke="${prog ? '#30343a' : '#111'}" stroke-width="6"/>`;
  pos.p.forEach((v, s) => {
    const [x, y] = xy(s); if (o.coord === 'dentro') h += `<text x="${x + 45}" y="${y - 32}" text-anchor="end" font-family="Segoe UI" font-weight="600" font-size="17" fill="${prog ? cc : '#444'}">${o.not === 'num' ? s + 1 : Regras.NOME[s]}</text>`;
    if (v) { const claro = v > 0; h += `<g transform="translate(${x} ${y})">${prog ? (ESTILO_PECA[o.pecas || cfg.pecas] || ESTILO_PECA.chapada)(claro ? '#fff' : '#000', claro ? '#000' : '#fff', Math.abs(v) === 2, claro) : PECA_LIVRO(v)}</g>`; }
  });
  if (o.setas) for (const d of des || []) {
    const P = d.cam.map(xy), cor = prog ? d.cor : '#111'; if (P.length < 2) { h += `<circle cx="${P[0][0]}" cy="${P[0][1]}" r="44" fill="none" stroke="${cor}" stroke-width="8"/>`; continue; }
    const [a, b] = P.slice(-2), t = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / t, uy = (b[1] - a[1]) / t, f = [b[0] - ux * 34, b[1] - uy * 34];
    h += `<g opacity=".9"><path d="M${[...P.slice(0, -1), f].map((p) => p.join(' ')).join('L')}" fill="none" stroke="#fff" stroke-width="22"/><path d="M${[...P.slice(0, -1), f].map((p) => p.join(' ')).join('L')}" fill="none" stroke="${cor}" stroke-width="13"/><path d="M${b.join(' ')}L${f[0] - uy * 25 - ux * 12} ${f[1] + ux * 25 - uy * 12}L${f[0] + uy * 25 - ux * 12} ${f[1] - ux * 25 - uy * 12}Z" fill="${cor}" stroke="#fff" stroke-width="4"/></g>`;
  }
  if (fora) for (let i = 0; i < 8; i++) { const c = virado ? 7 - i : i, st = 'font-family="Georgia" font-size="33" fill="#222"'; h += `<text x="${i * 100 + 50}" y="840" text-anchor="middle" ${st}>${'abcdefgh'[c]}</text><text x="-16" y="${i * 100 + 62}" text-anchor="end" ${st}>${virado ? i + 1 : 8 - i}</text>`; }
  if (vez) h += `<circle cx="836" cy="${(pos.vez === 1) !== virado ? 776 : 24}" r="17" fill="${pos.vez === 1 ? '#fff' : '#111'}" stroke="#111" stroke-width="5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-lado} -8 ${800 + 2 * lado} ${808 + baixo}">${h}</svg>`;
}

// ---------- conteúdo ----------
// Um texto vira uma lista de palavras: { x: texto, b: negrito, i: itálico, m: símbolo colorido }.
function palavras(t, base = {}) {
  const l = []; let b = false, i = false;
  for (const p of String(t).split(/(\*\*|\*(?=\S)|(?<=\S)\*)/)) {
    if (p === '**') { b = !b; continue; } if (p === '*') { i = !i; continue; } if (!p) continue;
    const cola = l.length && !/^\s/.test(p) && !l.at(-1).fim;
    p.split(/\s+/).forEach((x, k) => { if (!x) return; l.push({ x, ...base, ...(b && { b: 1 }), ...(i && { i: 1 }), ...(cola && !k && { cola: 1 }) }); });
    if (/\s$/.test(p) && l.length) l.at(-1).fim = 1;
  }
  return l;
}
const tirasDe = (t) => String(t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
const lanceLivro = (t, o) => (o.not === 'num' ? t.replace(/[a-h][1-8]/g, (c) => Regras.casa(c) + 1) : t);
const textoLivro = (t, o) => (o.not === 'num' ? t.replace(LANCE_ALG, (l) => lanceLivro(l, o)) : t);
const TIPOGRAFICOS = new Set([1, 2, 3, 4, 5, 6, 10, 13, 14, 15, 16, 17, 18, 19, 22, 146]);
function atomosLance(n, o, forca, extra) {
  const k = caminho(n).length - 2 + (caminho(n)[0].pos.vez === 1 ? 0 : 1), num = k % 2 ? (forca ? `${(k >> 1) + 1}...` : '') : `${(k >> 1) + 1}.`, gl = n.gl || [];
  const a = [{ x: num + lanceLivro(n.txt, o) + (o.simb === 'tip' ? gl.filter((g) => TIPOGRAFICOS.has(g)).map((g) => (g > 6 ? ' ' : '') + MARCA[g].s).join('') : ''), l: 1, ...extra }];
  if (o.simb === 'cor') for (const g of gl) a.push(MARCA[g].cor ? { x: MARCA[g].s || 'L', m: g, cola: 1 } : { x: MARCA[g].s, ...extra });
  return a;
}
const cacheCap = new Map();
const arvoreCap = (c) => { const v = cacheCap.get(c.id); if (v?.t === c.pdn) return v.a; const a = lerCap(c.pdn); cacheCap.set(c.id, { t: c.pdn, a }); return a; };
const viradoCap = (c, a, o) => o.girar === 'estudo' && (c.lado ? c.lado === -1 : false);

function blocosPartida(c, a, o, B, conta) {
  let P = [], cont = false; const virado = viradoCap(c, a, o);
  const solta = (cls) => { if (P.length) B.push({ t: 'p', cls: cls + (cont ? ' cont' : ''), A: P }); P = []; cont = false; };
  const dia = (n, corrido) => { solta('lances'); const l = n.pai ? `Após ${atomosLance(n, { ...o, simb: 'nao' }, true, {})[0].x}` : n.pos.vez === 1 ? 'Brancas jogam' : 'Pretas jogam'; B.push({ t: 'dia', n: ++conta.dia, pos: n.pos, des: n.des, virado, legenda: o.legenda === 'nada' ? '' : o.legenda === 'numero' ? `Diagrama ${conta.dia}` : l }); cont = corrido; };
  // Quais posições da linha principal ganham diagrama.
  const L = caminho(ultimo(a.raiz)), quer = new Set(L.filter((n) => n.dia)); 
  if (o.dia !== 'nao' && o.dia !== 'marcados') {
    if (a.base) quer.add(a.raiz);
    if (o.dia === 'cada') L.forEach((n, i) => { if (i && i % (2 * o.diaCada) === 0) quer.add(n); });
    else { let ult = a.base ? 0 : -9; L.forEach((n, i) => { const g = n.gl || [], antes = g.some((k) => k === 3 || k === 1 || k === 5), depois = g.some((k) => k === 2 || k === 4) || n.des?.length, q = antes && i ? i - 1 : depois ? i : -1; if (q > 0 && q - ult >= 6) { quer.add(L[q]); ult = q; } }); if (quer.size === 0 && L.length > 24) quer.add(L[Math.round(L.length * .5)]); if (quer.size < 2 && L.length > 24) quer.add(L.at(-1)); }
  }
  const linha = (n, nivel, forca) => {
    for (; n; n = n.filhos[0]) {
      P.push(...atomosLance(n, o, forca, nivel ? {} : o.negrito ? { b: 1 } : {})); forca = false;
      if (n.com) {
        forca = true; const t = textoLivro(n.com, o);
        if (!nivel && o.com === 'separado') { solta('lances'); for (const x of tirasDe(t)) B.push({ t: 'p', cls: 'com', A: palavras(x) }); }
        else P.push(...palavras(t.replace(/\n+/g, ' ')));
      }
      if (nivel ? n.dia && o.dia !== 'nao' : quer.has(n)) { dia(n, o.com === 'corrido' && !n.com); forca = true; }
      const irmaos = n.pai.filhos;
      if (o.variantes && irmaos[0] === n) for (const v of irmaos.slice(1)) {
        if (!nivel && o.varEst === 'bloco') { solta('lances'); linha(v, 1, true); solta('var'); }
        else { const i = P.length; linha(v, nivel + 1, true); if (P[i]) { P[i] = { ...P[i], x: '(' + P[i].x }; P[P.length - 1] = { ...P.at(-1), x: P.at(-1).x + ')' }; if (P.at(-1).m) { const u = P.at(-1); u.x = u.x.slice(0, -1); P.push({ x: ')', cola: 1 }); } } }
        forca = true;
      }
    }
  };
  if (a.raiz.com) for (const x of tirasDe(textoLivro(a.raiz.com, o))) B.push({ t: 'p', cls: 'com', A: palavras(x) });
  if (quer.has(a.raiz)) dia(a.raiz);
  if (a.raiz.filhos[0]) linha(a.raiz.filhos[0], 0, true);
  if (a.cab.Result && a.cab.Result !== '*') P.push({ x: a.cab.Result.replace('-', '–'), b: 1 });
  solta('lances');
}
function fichaPartida(a) {
  const c = a.cab, v = (x) => (x && x !== '?' && !/^[?.]+$/.test(x) ? x : ''); if (!v(c.White) && !v(c.Black)) return null;
  const d = v(c.Date).replace(/\.\?\?/g, '').split('.').reverse().join('/');
  return { brancas: v(c.White) || '?', pretas: v(c.Black) || '?', onde: [v(c.Event), v(c.Site) && !/lidraughts/.test(c.Site) ? c.Site : '', d].filter(Boolean).join(', '), elo: [v(c.WhiteElo), v(c.BlackElo)], ab: nomeAbertura(caminho(ultimo(a.raiz)).slice(1, 15).map((n) => n.txt).join(' ')) || '', quem: v(c.Annotator) };
}
// A posição de um exercício: a montada, a marcada com diagrama ou a que vem antes do primeiro lance elogiado.
function noExercicio(a) { if (a.base) return a.raiz; const L = caminho(ultimo(a.raiz)), i = L.findIndex((n) => n.dia); if (i >= 0) return L[i]; const j = L.findIndex((n) => n.gl?.some((g) => g === 3 || g === 1)); return j > 0 ? L[j - 1] : null; }
function blocosTexto(t, o, B, x, conta) {
  for (const l of tirasDe(t)) {
    const q = linhaTexto(l), A = () => palavras(textoLivro(q.t, o));
    if (q.k === 'h3') B.push({ t: 'sub', A: A() }); else if (q.k === 'li') B.push({ t: 'p', cls: 'li', A: [{ x: '•' }, ...A()] }); else if (q.k === 'pagina') B.push({ t: 'pag' });
    else if (q.k === 'peca' && q.p.tipo === 'imagem') { if (x?.imagens?.[q.p.alvo]) B.push({ t: 'img', url: urlFoto(x.imagens[q.p.alvo]), legenda: q.p.legenda, larg: q.p.larg || 80 }); }
    else if (q.k === 'peca') { const pos = posDeTexto(q.p.alvo); if (pos) B.push({ t: 'dia', n: ++conta.dia, pos, virado: false, legenda: q.p.legenda || (o.legenda === 'numero' ? `Diagrama ${conta.dia}` : ''), larg: q.p.larg }); }
    else if (q.k !== 'partida') B.push({ t: 'p', cls: { cita: 'cita', centro: 'centro' }[q.k] || 'com', A: A() });
  }
}
// O texto que vem antes e o que vem depois da marca [partida].
const partesTexto = (t) => { const [a, ...b] = String(t || '').split(/^[ \t]*\[partida\][ \t]*$/im); return [a, b.join('\n')]; };
function blocosDoLivro(x, o) {
  const B = [], conta = { dia: 0, ex: 0 }, jogadores = []; let sol = [];
  if (o.pref) { B.push({ t: 'cap', nome: 'Prefácio', num: '', solo: 1 }); blocosTexto(o.pref, o, B, x, conta); }
  x.caps.forEach((c, i) => {
    const a = arvoreCap(c), ex = o.exer && noExercicio(a);
    if (ex) {
      if (!conta.ex) B.push({ t: 'cap', nome: 'Exercícios', num: '', nova: 1 });
      if (c.texto) blocosTexto(c.texto, o, B, x, conta);
      const n = ++conta.ex; B.push({ t: 'ex', n, nome: /^Capítulo \d+$/.test(c.nome) ? '' : c.nome, pos: ex.pos, des: null, virado: viradoCap(c, a, o), linhas: +o.exLinhas });
      const S1 = []; blocosPartida({ ...c }, { ...a, raiz: ex, base: null, cab: {} }, { ...o, dia: 'nao', com: 'corrido', varEst: 'parenteses' }, S1, { dia: 0 });
      const A = S1.flatMap((b) => b.A || []); if (A.length) sol.push({ t: 'p', cls: 'sol', A: [{ x: `${n}.`, b: 1 }, ...A] }); return;
    }
    if (o.exer && sol.length === 0 && !c.texto && !a.raiz.filhos.length) return;
    const f = o.ficha && !o.exer ? fichaPartida(a) : null; B.push({ t: 'cap', nome: c.nome, num: o.capNum ? String(i + 1) : '', id: i, ...(c.pagina === 'sim' && { nova: 1 }), ...(c.pagina === 'nao' && { junto: 1 }) }); const [antes, depois] = partesTexto(c.texto);
    if (c.fixo) B.push({ t: 'p', cls: 'aviso', A: palavras(textoLivro(c.fixo, o)) });
    if (antes) blocosTexto(antes, o, B, x, conta);
    if (f) { B.push({ t: 'ficha', f }); jogadores.push([f.brancas, B.length - 1], [f.pretas, B.length - 1]); }
    blocosPartida(c, a, o, B, conta); if (depois) blocosTexto(depois, o, B, x, conta);
  });
  if (o.solucoes && sol.length) B.push({ t: 'cap', nome: 'Soluções', num: '', nova: 1 }, ...sol);
  if (o.indice && jogadores.length) B.push({ t: 'cap', nome: 'Índice de jogadores', num: '', nova: 1 }, { t: 'indice', jogadores });
  return B;
}

// ---------- capa ----------
function quebraTexto(t, larg, fonte) { const x = quebraTexto.c ??= document.createElement('canvas').getContext('2d'); x.font = fonte; const l = ['']; for (const p of t.split(/\s+/)) { const n = l.at(-1) ? l.at(-1) + ' ' + p : p; if (x.measureText(n).width > larg && l.at(-1)) l.push(p); else l[l.length - 1] = n; } return l; }
// Lances ("1. c3-d4 f6-g5") ou FEN -> posição. null quando não dá para entender.
function posDeTexto(t) {
  t = t.trim(); if (/^[wb]:/i.test(t)) return Regras.deFen(t) || null;
  let p = Regras.inicial(); const ls = t.toLowerCase().replace(/:/g, 'x').match(/[a-h][1-8](?:[-x][a-h][1-8])+/g); if (!ls) return null;
  for (const l of ls) { const m = Regras.acha(p, l); if (!m) return null; p = Regras.aplica(p, m); } return p;
}
// A posição-chave de uma abertura é a que fecha a sequência que dá nome a ela.
const posicoesChave = () => { const vistas = new Set(), l = []; for (const [nome, seq] of ABERTURAS) { const pos = posDeTexto(seq), k = nome + Regras.fen(pos); if (!vistas.has(k)) { vistas.add(k); l.push({ nome, seq, pos }); } } return l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.seq.length - b.seq.length); };
function posCapa(x, o) {
  if (o.capaPos === 'ab') return posDeTexto(o.capaAb || '') || Regras.inicial(); if (o.capaPos === 'livre') return posDeTexto(o.capaLivre || '') || Regras.inicial();
  const k = o.capaPos === '' ? -1 : +o.capaPos; if (x.caps[k]) { const a = arvoreCap(x.caps[k]), L = caminho(ultimo(a.raiz)); return (o.capaLance !== '' && o.capaLance !== undefined ? L[Math.min(L.length - 1, Math.max(0, +o.capaLance))] : L.find((n) => n.dia) || (a.base ? a.raiz : L[Math.min(L.length - 1, 24)])).pos; }
  return Regras.inicial();
}
// A imagem da capa: que parte da página ela ocupa e se enche tudo ou aparece inteira.
const imagemCapa = (o) => (!o.foto ? null : o.capa === 'propria' ? { url: urlFoto(o.foto), alt: 1, inteira: o.capaAjuste === 'cabe', fundo: o.capaCor } : o.capa === 'foto' ? { url: urlFoto(o.foto), alt: o.fotoAlt === 'toda' ? 1 : .65 } : null);
const htmlImagemCapa = (i) => (i ? `<img alt="" src="${i.url}" style="height:${i.alt * 100}%;object-fit:${i.inteira ? 'contain' : 'cover'}${i.fundo ? ';background:' + i.fundo : ''}">` : '');
function contraLivro(o, W, H) {
  const tam = W * .043, T = o.fonteT || o.fonte, c = o.capaLetra || (claroDe(o.capaCor) ? '#111' : '#fff'), l = o.contraTexto.split('\n').flatMap((t) => (t.trim() ? quebraTexto(t, W * .76, `400 ${tam}px "${T}"`) : [''])), passo = Math.min(tam * 1.42, H * .8 / Math.max(1, l.length)), t = Math.min(tam, passo / 1.25);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${o.contraFoto ? '' : `<rect width="${W}" height="${H}" fill="${o.capaCor}"/>`}${l.map((s, i) => `<text x="${W * .12}" y="${H * .12 + passo * (i + .8)}" font-family="${esc(T)}" font-size="${t}" fill="${c}">${esc(s)}</text>`).join('')}</svg>`;
}
const claroDe = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
function capaLivro(x, o, W, H) { // medidas em décimos de milímetro
  const T = o.fonteT || o.fonte, cor = o.capaCor, sobre = o.capaLetra || (claroDe(cor) ? '#111' : '#fff'), mod = o.capa, kt = (o.capaTit || 100) / 100, kb = (o.capaTam || 100) / 100, sem = o.capaPos === 'nao', corTit = o.capaLetra || cor;
  const bloco = (t, y, tam, larg, { x: px = W / 2, a = 'middle', c = '#111', peso = 700, est = '', max = 4, alto = 1e9 } = {}) => { if (!t) return ['', y]; let l; do { l = quebraTexto(t, larg, `${est} ${peso} ${tam}px "${T}"`); if (l.length > max || l.length * tam * 1.12 > alto) tam *= .9; else break; } while (tam > 30); return [l.map((s, i) => `<text x="${px}" y="${y + tam * (.82 + i * 1.12)}" text-anchor="${a}" font-family="${esc(T)}" font-size="${tam}" font-weight="${peso}" ${est ? 'font-style="italic"' : ''} fill="${c}">${esc(s)}</text>`).join(''), y + tam * 1.12 * l.length]; };
  const tab = (px, py, l0) => { if (sem) return ''; const l = l0 * kb; px += (l0 - l) / 2; py += (l0 - l) / 2; return `<svg x="${px}" y="${py}" width="${l}" height="${l}"${diagramaLivro(posCapa(x, o), { ...o, coord: 'nao', setas: false }, { vez: false, virado: !!o.capaVira }).replace(/^<svg xmlns="[^"]*"/, '')}`; };
  let h = ''; const m = W * .1;
  if (mod === 'moldura') {
    h = `<rect width="${W}" height="${H}" fill="#fff"/><rect x="${m * .62}" y="${m * .62}" width="${W - m * 1.24}" height="${H - m * 1.24}" fill="none" stroke="${cor}" stroke-width="14"/><rect x="${m * .84}" y="${m * .84}" width="${W - m * 1.68}" height="${H - m * 1.68}" fill="none" stroke="${cor}" stroke-width="4"/>`;
    const [a] = bloco(o.autor, H * .11, W * .05, W * .7, { peso: 400 }), [t, y] = bloco(o.titulo, H * .2, W * .115 * kt, W * .74, { c: corTit, alto: H * .24 }), [s] = bloco(o.sub, y + W * .035, W * .044, W * .66, { peso: 400, est: 'italic' }), [e] = bloco(o.ano, H * .89, W * .04, W * .7, { peso: 400 }), l = W * .46; h += a + t + s + tab((W - l) / 2, H * .53, l) + e;
  } else if (mod === 'bloco') {
    const [t, y] = bloco(o.titulo, H * .1, W * .135 * kt, W * .8, { x: m, a: 'start', c: sobre, alto: H * .27 }), [s] = bloco(o.sub, y + W * .03, W * .046, W * .74, { x: m, a: 'start', c: sobre, peso: 400 }), l = W * .92;
    h = `<rect width="${W}" height="${H}" fill="${cor}"/>${tab(W - l * .744, H * .925 - l * .621, l)}<rect y="${H * .925}" width="${W}" height="${H * .075}" fill="${cor}"/>${t}${s}${bloco(o.autor, H * .945, W * .045, W * .55, { x: m, a: 'start', c: sobre, peso: 600, max: 1 })[0]}${bloco(o.ano, H * .945, W * .04, W * .25, { x: W - m, a: 'end', c: sobre, peso: 400, max: 1 })[0]}`;
  } else if (mod === 'faixa') {
    const [t, y] = bloco(o.titulo, H * .075, W * .13 * kt, W * .82, { x: m, a: 'start', c: sobre, alto: H * .27 }), fim = Math.max(H * .3, y + W * .06), [s, ys] = bloco(o.sub, fim + W * .035, W * .046, W * .8, { x: m, a: 'start', peso: 400, max: 3 }), l = Math.min(W * .74, H * .885 - ys - W * .03);
    h = `<rect width="${W}" height="${H}" fill="#fff"/><rect width="${W}" height="${fim}" fill="${cor}"/>${t}${s}${tab((W - l) / 2, ys + (H * .9 - ys - l) / 2, l)}<rect x="${m}" y="${H * .91}" width="${W - 2 * m}" height="6" fill="${cor}"/>${bloco(o.autor, H * .925, W * .042, W * .6, { x: m, a: 'start', peso: 600, max: 1 })[0]}${bloco(o.ano, H * .925, W * .04, W * .25, { x: W - m, a: 'end', peso: 400, max: 1 })[0]}`;
  } else if (mod === 'foto') {
    const [t] = bloco(o.titulo, H * .69, W * .11 * kt, W * .82, { x: m, a: 'start', c: sobre, max: 2, alto: H * .15 }), l = Math.min(W * .62, H * .5) * kb; h = `<rect y="${H * .65}" width="${W}" height="${H * .35}" fill="${cor}"${o.fotoAlt === 'toda' && o.foto ? ' fill-opacity=".82"' : ''}/>${o.foto ? '' : `<rect width="${W}" height="${H * .65}" fill="#ddd"/>`}${o.fotoTab && !sem ? tab((W - l / kb) / 2, H * .325 - l / kb / 2, l / kb) : ''}${t}${bloco(o.sub, H * .85, W * .044, W * .8, { x: m, a: 'start', c: sobre, peso: 400, max: 1 })[0]}${bloco(o.autor, H * .93, W * .044, W * .6, { x: m, a: 'start', c: sobre, peso: 600, max: 1 })[0]}`;
  } else if (mod === 'propria') {
    h = o.foto ? '' : `<rect width="${W}" height="${H}" fill="#e4e6e8"/>${bloco('Escolha a imagem da capa', H * .46, W * .055, W * .7, { c: '#555' })[0]}`;
  } else {
    const [t, y] = bloco(o.titulo, H * .3, W * .12 * kt, W * .8, { c: corTit }); h = `<rect width="${W}" height="${H}" fill="#fff"/>${t}${bloco(o.sub, y + W * .04, W * .048, W * .7, { peso: 400, est: 'italic' })[0]}${bloco(o.autor, H * .82, W * .05, W * .7, { peso: 400 })[0]}${bloco(o.ano, H * .9, W * .038, W * .7, { peso: 400 })[0]}`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${h}</svg>`;
}
const fotosCapa = new Map(); // dados guardados no estudo -> endereço que a página pode mostrar
function urlFoto(d) { if (!fotosCapa.has(d)) { const b = atob(d.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); fotosCapa.set(d, URL.createObjectURL(new Blob([u], { type: d.slice(5, d.indexOf(';')) }))); } return fotosCapa.get(d); }

// ---------- paginação ----------
const htmlAtomo = (a) => { let t = a.m ? `<span class="selo-livro" title="${MARCA[a.m].n}">${selo('m' + a.m)}</span>` : esc(a.x); if (a.i) t = `<i>${t}</i>`; if (a.b) t = `<b>${t}</b>`; return a.l ? `<span class="lc">${t}</span>` : t; };
const htmlAtomos = (A) => A.map((a, i) => (i && !a.cola ? ' ' : '') + htmlAtomo(a)).join('');
const medidasFolha = (o) => { const [, W, H] = FOLHAS[o.folha] || FOLHAS.a5, m = W * (MARGENS[o.margem] || MARGENS.media)[1]; return { W, H, dentro: o.espelha ? m * 1.25 : m, fora: o.espelha ? m * .85 : m, topo: m * 1.25, pe: m * 1.3 }; };
const htmlFicha = (f, o) => `<div class="fi-nomes"><span><i class="fi-b"></i>${esc(f.brancas)}${f.elo[0] ? ` <small>${esc(f.elo[0])}</small>` : ''}</span><em>×</em><span><i class="fi-p"></i>${esc(f.pretas)}${f.elo[1] ? ` <small>${esc(f.elo[1])}</small>` : ''}</span></div>${f.onde ? `<div class="fi-onde">${esc(f.onde)}</div>` : ''}${f.ab || f.quem ? `<div class="fi-ab">${[f.ab && 'Abertura: ' + f.ab, f.quem && 'Comentários: ' + f.quem].filter(Boolean).map(esc).join('. ')}</div>` : ''}`;
// Enche as páginas em `alvo`. vale() devolve false quando outra montagem começou. Devolve o mapa de páginas.
async function paginaLivro(x, o, alvo, vale = () => true) {
  const M = medidasFolha(o), B = blocosDoLivro(x, o), T = o.fonteT || o.fonte, paginaDo = new Map(), caps = [];
  alvo.className = `prensa est-${o.modelo} ${o.just ? 'just' : ''}`; alvo.lang = 'pt-BR'; alvo.replaceChildren();
  const css = { '--lf': `"${o.fonte}"`, '--lt': `"${T}"`, '--lc': o.corpo + 'pt', '--le': o.entre, '--cor': claroDe(o.capaCor) ? '#222' : o.capaCor, '--vao': o.vao + 'mm', '--hif': o.hifen ? 'auto' : 'manual' }; for (const k in css) alvo.style.setProperty(k, css[k]);
  let folha = null, cols = [], ic = 0, nf = 0, capAtual = '', idCap = '', t0 = performance.now(); const pend = [], numeros = [];
  const nova = (tipo = '', n = +o.col) => {
    folha = document.createElement('section'); folha.className = 'folha ' + tipo; if (tipo !== 'capa') nf++; const impar = nf % 2 === 1; folha.dataset.n = tipo === 'capa' ? '' : nf; if (idCap !== '') folha.dataset.cap = idCap;
    folha.style.cssText = `width:${M.W}mm;height:${M.H}mm;` + (tipo === 'capa' ? '' : `padding:${M.topo}mm ${impar ? M.fora : M.dentro}mm ${M.pe}mm ${impar ? M.dentro : M.fora}mm`); alvo.append(folha); if (tipo === 'capa') return folha;
    const mostra = nf - 1 + (+o.numIni || 1), num = o.numPag !== 'nao' && !/mudo/.test(tipo) ? mostra : '', cab = /mudo/.test(tipo) || o.cab === 'nao' ? '' : o.cab === 'texto' ? o.cabTexto : o.cab === 'livro' ? o.titulo : impar ? capAtual || o.titulo : o.titulo;
    folha.innerHTML = `<div class="alto-folha ${impar ? 'dir' : 'esq'}" style="top:${M.topo * .5}mm;left:${impar ? M.dentro : M.fora}mm;right:${impar ? M.fora : M.dentro}mm"><span>${esc(cab)}</span>${o.numPag === 'topo' ? `<b>${num}</b>` : ''}</div><div class="topo-cap"></div><div class="colunas ${o.fio && n > 1 ? 'fio' : ''}">${'<div class="col"></div>'.repeat(n)}</div><div class="pe-folha num-${o.numPag} ${impar ? 'dir' : 'esq'}" style="bottom:${M.pe * .42}mm;left:${impar ? M.dentro : M.fora}mm;right:${impar ? M.fora : M.dentro}mm"><span>${esc(o.pe)}</span>${o.numPag === 'topo' ? '' : `<b>${num}</b>`}</div>`;
    cols = [...folha.querySelectorAll('.col')]; ic = 0; return folha;
  };
  const cheia = () => cols[ic].scrollHeight > cols[ic].clientHeight + 1, vazia = () => !cols[ic].childElementCount;
  const avanca = () => { if (++ic >= cols.length) nova(); };
  const linhaPx = o.corpo * o.entre * 96 / 72, resta = () => { const c = cols[ic], u = c.lastElementChild; return c.clientHeight - (u ? u.offsetTop + u.offsetHeight - c.offsetTop : 0); };
  const el = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const inteiro = (e) => { cols[ic].append(e); if (cheia() && cols[ic].childElementCount > 1) { e.remove(); return false; } return true; };
  const despeja = () => { while (pend.length) { avanca(); while (pend.length && inteiro(pend[0])) pend.shift(); } };
  const poe = (e) => { if (!inteiro(e)) { avanca(); soltaPend(); if (!inteiro(e)) { avanca(); cols[ic].append(e); } } };
  function soltaPend() { while (pend.length && inteiro(pend[0])) pend.shift(); }
  const paragrafo = (cls, A) => {
    let i = 0;
    for (let volta = 0; i < A.length; volta++) {
      const e = el('p t-' + cls + (i ? ' cont' : ''), htmlAtomos(A.slice(i)), 'p'); cols[ic].append(e); if (!cheia()) return;
      let a = 0, b = A.length - i; // maior pedaço que cabe
      while (a < b - 1) { const m = (a + b) >> 1; e.innerHTML = htmlAtomos(A.slice(i, i + m)); if (cheia()) b = m; else a = m; }
      while (a > 0 && A[i + a]?.cola) a--;
      if (a > 0) { e.innerHTML = htmlAtomos(A.slice(i, i + a)); if (e.offsetHeight < linhaPx * 1.6 && cols[ic].childElementCount > 1) a = 0; }
      if (!a) { e.remove(); if (vazia()) { cols[ic].append(e); e.innerHTML = htmlAtomos(A.slice(i)); return; } } else { e.classList.add('parte'); i += a; }
      avanca(); soltaPend(); if (volta > 4000) return;
    }
  };
  const htmlDia = (b) => `<figure style="width:${b.larg || o.diaTam}%">${diagramaLivro(b.pos, o, b)}</figure>${b.legenda ? `<figcaption>${esc(b.legenda)}</figcaption>` : ''}`;
  if (o.capa !== 'nao') { const f = nova('capa'); f.innerHTML = htmlImagemCapa(imagemCapa(o)) + capaLivro(x, o, M.W * 10, M.H * 10); }
  if (o.rosto) { nova('mudo rosto', 1); cols[0].innerHTML = `<div class="ro-autor">${esc(o.autor)}</div><h1>${esc(o.titulo)}</h1><div class="ro-sub">${esc(o.sub)}</div><div class="ro-ano">${esc(o.ano)}</div>`; }
  if (o.ded) { nova('mudo ded', 1); cols[0].append(el('dedic', esc(o.ded).replace(/\n/g, '<br>'))); }
  const titulos = B.filter((b) => b.t === 'cap'); let linhasSum = [];
  if (o.sumario && titulos.length) { nova('mudo', 1); cols[0].append(el('cap', '<h2>Sumário</h2>')); linhasSum = titulos.map((b) => { const e = el('li-sum', `<span>${b.num ? `<b>${b.num}</b>` : ''}${esc(b.nome)}</span><i></i><em></em>`); if (!inteiro(e)) { nova('mudo', 1); cols[0].append(e); } return e; }); }
  folha = null;
  for (const [ib, b] of B.entries()) {
    if (performance.now() - t0 > 30) { await new Promise((ok) => setTimeout(ok)); if (!vale()) return null; t0 = performance.now(); }
    if (b.t === 'cap') {
      if (folha) despeja(); capAtual = b.nome; idCap = b.id ?? ''; const e = el('cap', `${b.num ? `<span class="cap-n">${b.num}</span>` : ''}<h2>${esc(b.nome)}</h2>`);
      if (!folha || (o.capNova && !b.junto) || b.nova || b.solo) { if (!folha || !(cols[0].childElementCount === 0 && ic === 0 && !folha.querySelector('.topo-cap').childElementCount)) nova('abre'); else folha.classList.add('abre'); folha.querySelector('.topo-cap').append(e); const s = folha.querySelector('.alto-folha span'); s.textContent = ''; }
      else { if (!vazia() && resta() < linhaPx * 13) avanca(); cols[ic].append(e); if (cheia() && cols[ic].childElementCount > 1) { e.remove(); avanca(); cols[ic].append(e); } }
      linhasSum[titulos.indexOf(b)]?.querySelector('em').append(String(nf - 1 + (+o.numIni || 1))); caps.push([b, nf]);
    } else if (!folha) nova();
    if (b.t === 'pag') { despeja(); if (!vazia() || ic) nova(); }
    if (b.t === 'img') { const e = el('dia', `<figure style="width:${b.larg}%"><img alt="" src="${b.url}"></figure>${b.legenda ? `<figcaption>${esc(b.legenda)}</figcaption>` : ''}`); await e.querySelector('img').decode().catch(() => 0); if (!vale()) return null; if (pend.length || !inteiro(e)) pend.push(e); }
    if (b.t === 'p') { if (!vazia() && resta() < linhaPx * 1.9) { avanca(); soltaPend(); } paragrafo(b.cls, b.A); }
    if (b.t === 'sub') { if (!vazia() && resta() < linhaPx * 4.5) avanca(); poe(el('sub', htmlAtomos(b.A), 'h3')); }
    if (b.t === 'ficha') { if (!vazia() && resta() < linhaPx * 7) avanca(); poe(el('ficha', htmlFicha(b.f, o))); }
    if (b.t === 'dia') { const e = el('dia', htmlDia(b)); if (pend.length || !inteiro(e)) pend.push(e); }
    if (b.t === 'ex') poe(el('ex', `<div class="ex-t"><b>${b.n}.</b> ${esc(b.nome)} <span>${b.pos.vez === 1 ? 'Brancas jogam' : 'Pretas jogam'}</span></div><figure style="width:${o.diaTam}%">${diagramaLivro(b.pos, o, b)}</figure>${'<div class="ex-l"></div>'.repeat(b.linhas)}`));
    if (b.t === 'indice') { const m = new Map(); for (const [n, q] of b.jogadores) m.set(n, [...new Set([...(m.get(n) || []), paginaDo.get(q)])]); for (const [n, l] of [...m].sort((a, c) => a[0].localeCompare(c[0], 'pt-BR'))) paragrafo('ind', palavras(`${n}: ${l.join(', ')}`)); }
    paginaDo.set(ib, nf - 1 + (+o.numIni || 1));
  }
  if (folha) despeja(); if (o.contra) nova('capa').innerHTML = htmlImagemCapa(o.contraFoto && { url: urlFoto(o.contraFoto), alt: 1 }) + contraLivro(o, M.W * 10, M.H * 10); alvo.dataset.pronto = 1;
  return { B, paginas: nf, total: alvo.childElementCount, caps: caps.map(([b, n]) => [b, n - 1 + (+o.numIni || 1)]), paginaDo };
}
