'use strict';
// Aberturas: o treinador joga as respostas do adversário, explica cada lance e traz as linhas de volta no dia certo.
// Os cursos vêm de cursos.js. S.o guarda o treino aberto; o progresso fica em sob.aberturas.
const ab = { cursos: {}, vistas: {}, recordes: {}, castigos: {}, ...dado('aberturas') };
const guardaAb = () => dado('aberturas', ab);
const DIA = 86400000, VOLTAS = [0, 1, 3, 7, 16, 35, 80, 180]; // dias até rever a linha, conforme ela é lembrada
const MODOS_AB = [
  ['aprender', 'Aprender', 'Linha por linha, com o motivo de cada lance.'],
  ['praticar', 'Praticar', 'As linhas que você já viu, no dia de rever.'],
  ['sequencia', 'Sequência', 'Linhas sorteadas. Termina no primeiro erro.'],
  ['relogio', 'Relógio', 'Um minuto. Linha sem erro devolve 8 segundos.'],
  ['castigar', 'Castigar', 'O adversário saiu do caminho. Ache o castigo.'],
];
const cursoDe = (id) => CURSOS.find((c) => c.id === id);
const linhaAb = (c, i) => (ab.cursos[c.id] || {})[c.linhas[i]];
const feitas = (c) => c.linhas.filter((_, i) => linhaAb(c, i)).length;
const vencidas = (c) => c.linhas.map((_, i) => i).filter((i) => linhaAb(c, i) && linhaAb(c, i).t <= Date.now()).sort((x, y) => linhaAb(c, x).t - linhaAb(c, y).t);
const nCastigos = (c) => c.castigos.filter((x) => ab.castigos[x.q]).length;
const dizLance = (t) => (typeof verLance === 'function' ? verLance(t) : t);
const emCurso = () => S.aba === 'aberturas' && !!S.o?.c;
const estaNoCurso = (o) => S.o === o && S.aba === 'aberturas';
const noTexto = (t) => esc(t).replace(/\b[a-h][1-8](?:[-x][a-h][1-8])+\b/g, (m) => `<b>${dizLance(m)}</b>`);

// ---------- o mapa: a árvore da abertura, uma linha por trilho ----------
function trilhos(c) {
  if (c.trilhos) return c.trilhos;
  const L = c.linhas.map((l) => l.split(' '));
  return c.trilhos = L.map((l, i) => {
    let de = -1, k = c.base; // de qual linha anterior ela sai, e em que lance
    for (let j = 0; j < i; j++) { let q = 0; while (l[q] === L[j][q]) q++; if (de < 0 || q >= k) { k = q; de = j; } }
    if (i) L.slice(0, i).some((m, j) => { let q = 0; while (l[q] === m[q]) q++; return q >= k && (de = j, true); }); // o ramo nasce no trilho mais alto que passa por ali
    return { i, de, k: i ? k : 0, n: l.length, nome: i ? `${1 + (k >> 1)}${k % 2 ? '…' : '.'} ${l[k]}` : 'Linha principal' };
  });
}
const estadoTrilho = (c, i) => { const p = linhaAb(c, i); return !p ? 'nova' : p.n > 1 ? 'firme' : 'vista'; };
function mapaAb(c, { alto = 24, largo = 250, vivo = null } = {}) {
  const T = trilhos(c), fim = Math.max(...T.map((t) => t.n)), x = (k) => 8 + (largo - 16) * k / fim, y = (i) => alto / 2 + i * alto;
  const rota = (t) => {
    if (!t.i) return `M${x(0)} ${y(0)}H${x(t.n)}`;
    const a = x(t.k), r = Math.min(9, alto / 2);
    return `M${a} ${y(t.de)}V${y(t.i) - r}Q${a} ${y(t.i)} ${a + r} ${y(t.i)}H${x(t.n)}`;
  };
  const cam = [...T].reverse().map((t) => `<path class="tr ${estadoTrilho(c, t.i)} ${vivo?.i === t.i ? 'aqui' : ''}" d="${rota(t)}"/>`).join('');
  let aqui = '';
  if (vivo) { let i = vivo.i; while (T[i].i && vivo.k <= T[i].k) i = T[i].de; aqui = `<circle class="ponto" cx="${x(Math.min(vivo.k, T[i].n))}" cy="${y(i)}" r="5.5"/>`; }
  return `<svg class="mapa-ab" viewBox="0 0 ${largo} ${alto * T.length}" style="height:${alto * T.length}px" aria-hidden="true">${cam}${T.map((t) => `<circle class="fim ${estadoTrilho(c, t.i)}" cx="${x(t.n)}" cy="${y(t.i)}" r="${alto > 15 ? 4 : 2.4}"/>`).join('')}${aqui}</svg>`;
}
function posDaLinha(c, i, n) { let p = Regras.inicial(); for (const t of c.linhas[i].split(' ').slice(0, n)) p = Regras.aplica(p, Regras.acha(p, t)); return p; }
// O tabuleiro dos cartões usa as suas cores e peças. Com o mouse em cima, ele joga a linha principal.
const xyAb = (c, q) => Regras.RC[q].map((v) => (c.lado < 0 ? 7 - v : v) * 100 + 50).reverse();
const pecaAb = (c, v, q) => { const [x, y] = xyAb(c, q); return `<g data-q="${q}" style="transform:translate(${x}px,${y}px)">${desenhaPeca(v)}</g>`; };
const marcaAb = (c, m) => (m ? [m.cam[0], m.cam.at(-1)].map((q) => { const [x, y] = xyAb(c, q); return `<rect class="ult" x="${x - 50}" y="${y - 50}" width="100" height="100"/>`; }).join('') : '');
function miniAb(c) {
  const n = Math.max(c.base + (c.passa && posDaLinha(c, 0, c.base).vez === c.lado ? 1 : 0), 1), p = posDaLinha(c, 0, n), antes = posDaLinha(c, 0, n - 1);
  return `<svg class="mini-ab" viewBox="0 0 800 800" aria-hidden="true"><path class="casas-ab" d="${p.p.map((_, q) => { const [x, y] = xyAb(c, q); return `M${x - 50} ${y - 50}h100v100h-100z`; }).join('')}"/>
    <g class="marca-mini">${marcaAb(c, Regras.acha(antes, c.linhas[0].split(' ')[n - 1]))}</g><g class="pecas-mini">${p.p.map((v, q) => (v ? pecaAb(c, v, q) : '')).join('')}</g></svg>`;
}
let previaAb = null;
function paraPrevia() { if (!previaAb) return; clearTimeout(previaAb.t); const { el, c } = previaAb; previaAb = null; const v = el.querySelector('.mini-ab'); if (v) v.outerHTML = miniAb(c); }
function tocaPrevia(el, c) {
  paraPrevia(); const eu = previaAb = { el, c }, L = c.linhas[0].split(' '); let p = null, k = 0;
  const passo = () => {
    if (previaAb !== eu || !el.isConnected) return;
    const pecas = el.querySelector('.pecas-mini'), marca = el.querySelector('.marca-mini');
    if (!p || k >= L.length) { p = Regras.inicial(); k = 0; marca.innerHTML = ''; pecas.innerHTML = p.p.map((v, q) => (v ? pecaAb(c, v, q) : '')).join(''); eu.t = setTimeout(passo, 380); return; }
    const m = Regras.acha(p, L[k++]), g = pecas.querySelector(`[data-q="${m.cam[0]}"]`), [x, y] = xyAb(c, m.cam.at(-1));
    for (const q of m.cap) pecas.querySelector(`[data-q="${q}"]`)?.remove();
    g.dataset.q = m.cam.at(-1); g.style.transform = `translate(${x}px,${y}px)`; marca.innerHTML = marcaAb(c, m); p = Regras.aplica(p, m);
    eu.t = setTimeout(passo, k >= L.length ? 1900 : 620);
  };
  eu.t = setTimeout(passo, 220);
}

const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC_AB = {
  aprender: '<path d="M9 17.5h6M10 20.5h4M12 3a6.2 6.2 0 0 0-3.7 11.2c.6.5.9 1.1.9 1.8h5.6c0-.7.3-1.3.9-1.8A6.2 6.2 0 0 0 12 3z"/>',
  praticar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.8 3.6v4.6h-4.6"/>',
  sequencia: '<path d="M13.2 3L5.5 13.6h5.6L10.4 21l8.1-10.8h-5.8z"/>',
  relogio: '<circle cx="12" cy="13.5" r="7.2"/><path d="M12 9.6v3.9l2.6 1.7M9.8 3h4.4M12 3v3.3"/>',
  castigar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.2"/><path d="M12 1.8v4M12 18.2v4M1.8 12h4M18.2 12h4"/>',
  toca: '<path d="M8 5.2v13.6L19 12z" fill="currentColor"/>', volta: '<path d="M14.5 5.5L8 12l6.5 6.5"/>', certo: '<path d="M5 12.5l4.6 4.6L19 7.6"/>',
};
const RESUMO_AB = {
  almapura: 'Encoste em c5 e obrigue as pretas a decidir.',
  bodyanskiy: 'Comece pela borda. A aceita e a recusada.',
  filippovb: 'Leve a pedra a h4 e prenda a direita delas.',
  kukuiev: 'Entregue uma pedra e recupere no lance seguinte.',
  napolitana: 'Troque a pedra de f4 e vá para h4.',
  alma: 'Apoie o centro em d4 e tome espaço na ala esquerda.',
  encruzilhada: 'Cerque a pedra de e5 e não a deixe respirar.',
  g5: 'Elas apertam a sua direita. Você joga na outra ala.',
  russa: 'Plante uma pedra em c5 e apoie a tempo.',
  raras: 'Três respostas raras e como tirar vantagem delas.',
  direto: 'Duas trocas logo no começo e uma pedra em c5.',
  retomada: 'Ataque d4, troque e tome de volta para trás.',
  inversa: 'Ocupe e5 e descubra qual ala mexer primeiro.',
  filippov: 'Recuse o convite e aponte para h4.',
  borda: 'Uma resposta firme para cada começo pelas pontas.',
  espanhola: 'Aperte a esquerda delas com uma pedra em a5.',
  belga: 'Troque cedo em c5 e fique com o centro limpo.',
  kaulen: 'Segure f4 e aceite a tensão no centro.',
  esquerda: 'Elas mexem em b6. Você ocupa c5 ou f4.',
  cruzpreta: 'Finque uma pedra em e5 e solte-se com trocas.',
  kiev: 'Duas pedras na direita e a resposta c7-b6 na hora certa.',
  leningrado: 'Ataque b4 já e simplifique o centro.',
  russapretas: 'Deixe a pedra chegar a c5 e prove que ela pesa.',
  pioneiropreto: 'Uma pedra em f4, no meio do campo delas.',
};

// ---------- a lista de cursos ----------
// Cada linha do curso é um pedaço da barra: cinza é nova, azul já foi vista, verde está firme.
const trechosAb = (c) => `<span class="trechos">${c.linhas.map((_, i) => `<i class="${estadoTrilho(c, i)}"></i>`).join('')}</span>`;
function destaqueAb() {
  const rever = CURSOS.filter((c) => vencidas(c).length), n = rever.reduce((a, c) => a + vencidas(c).length, 0);
  if (n) return { c: rever[0], botao: n === 1 ? 'Rever 1 linha' : `Rever ${n} linhas`, acao: 'data-ab="rever"', icone: 'praticar', texto: 'Está na hora de rever. Lembrar agora é o que faz a linha ficar.' };
  const falta = (c) => c && feitas(c) < c.linhas.length, c = [cursoDe(ab.ultimo), ...CURSOS].find(falta);
  if (!c) return { c: cursoDe(ab.ultimo) || CURSOS[0], botao: 'Fazer uma sequência', modo: 'sequencia', icone: 'sequencia', texto: 'Você passou por todas as linhas. Agora teste a memória sob pressão.' };
  return { c, botao: feitas(c) ? 'Continuar' : 'Começar', icone: 'toca', texto: c.ideia };
}
function paginaAberturas(P) {
  paraPrevia();
  const d = destaqueAb(), cartao = (c) => {
    const f = feitas(c), v = vencidas(c).length, n = c.linhas.length;
    return `<button class="curso-ab" data-ab-curso="${c.id}" data-ab-previa="${c.id}">${miniAb(c)}<span class="ab-meio"><strong>${esc(c.nome)}</strong><em>${noTexto(c.lances)}</em><span class="ab-resumo">${esc(RESUMO_AB[c.id] || '')}</span>
      <small>${v ? `<b>${v} para rever</b>` : f === n ? `<b class="ok">${ic(IC_AB.certo)}Completo</b>` : f ? `${f} de ${n} linhas` : `${n} linhas`}${c.castigos.length ? `<span title="Erros comuns do adversário para castigar">${ic(IC_AB.castigar)}${c.castigos.length}</span>` : ''}</small>${trechosAb(c)}</span></button>`;
  };
  P.innerHTML = `<div class="pag-ab"><h1>Aberturas</h1>
    <section class="destaque-ab" data-ab-previa="${d.c.id}"><div><h2>${esc(d.c.nome)}</h2><em>${noTexto(d.c.lances)}</em><p>${esc(d.texto)}</p>
      <div class="ab-pe"><button class="forte" ${d.acao || `data-ab-curso="${d.c.id}" ${d.modo ? `data-ab-em="${d.modo}"` : ''}`}>${ic(IC_AB[d.icone])}${d.botao}</button><span>${feitas(d.c)} de ${d.c.linhas.length} linhas${trechosAb(d.c)}</span></div></div>${miniAb(d.c)}</section>
    ${[[1, 'Jogando de brancas'], [-1, 'Jogando de pretas']].map(([k, t]) => `<section><h2><svg viewBox="-50 -50 100 100" aria-hidden="true">${desenhaPeca(k)}</svg>${t}</h2><div class="grade-ab">${CURSOS.filter((c) => c.lado === k).map(cartao).join('')}</div></section>`).join('')}
    <p class="ab-fonte">Respostas tiradas de 85.812 partidas de verdade. Lances conferidos pela Soberana 3.</p></div>`;
}
document.addEventListener('pointerover', (e) => {
  if (S.aba !== 'aberturas' || S.o?.c) return;
  const el = e.target.closest?.('[data-ab-previa]'); if (el === (previaAb?.el || null)) return;
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('leve')) return paraPrevia();
  tocaPrevia(el, cursoDe(el.dataset.abPrevia));
});

// ---------- o treino ----------
function abreCurso(id, modo = 'aprender', i = null, fila = null) {
  const c = cursoDe(id); clearInterval(S.o?.pulso); paraPrevia(); ab.ultimo = id; guardaAb();
  const o = S.o = { c, modo, fila, feitasAgora: 0, erros: 0, pontos: 0, arv: arvore(), estado: 'anda', ajusta: false };
  cfg.virado = c.lado < 0;
  if (modo === 'castigar') return abreCastigo(o, i);
  if (modo === 'praticar' && !fila) {
    o.fila = vencidas(c).map((x) => [c.id, x]);
    if (i === null && !o.fila.length) return paraAb(o, 'nada');
  }
  if (modo === 'relogio') { o.fim = Date.now() + 60000; o.pulso = setInterval(() => bateRelogio(o), 200); }
  proximaAb(o, i);
}
function sorteiaAb(o) {
  const c = o.c, sabidas = c.linhas.map((_, i) => i).filter((i) => linhaAb(c, i)), de = sabidas.length > 1 ? sabidas : c.linhas.map((_, i) => i);
  if (!o.saco?.length) o.saco = de.map((i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((i) => i !== o.i || de.length < 2);
  return o.saco.pop();
}
function proximaAb(o, i = null) {
  if (i === null) {
    if (o.modo === 'aprender') { i = o.c.linhas.findIndex((_, k) => !linhaAb(o.c, k)); if (i < 0) return paraAb(o, 'completo'); }
    else if (o.modo === 'praticar') {
      const x = o.fila.shift(); if (!x) return paraAb(o, 'emdia');
      if (x[0] !== o.c.id) { o.c = cursoDe(x[0]); cfg.virado = o.c.lado < 0; } i = x[1];
    } else i = sorteiaAb(o);
  }
  o.i = i; o.arv = arvore(); o.ponta = o.arv.raiz; o.lances = o.c.linhas[i].split(' '); o.k = 0; o.limpo = true; o.msg = null; o.ajuda = 0; o.vez = (o.vez || 0) + 1;
  o.ponta.cp = o.c.cp[i][0]; o.estado = 'anda'; o.motivo = null; o.vistasNaLinha = new Set();
  // Na aprendizagem a parte já conhecida passa sozinha: a linha começa um lance antes da novidade.
  const ini = o.ini = o.c.passa ? o.c.base : 0; // nas clássicas, o começo da abertura se joga sozinho
  o.salta = ini;
  if (o.modo === 'aprender' && !linhaAb(o.c, i)) {
    let p = Regras.inicial(), ultima = ini;
    for (const [k, t] of o.lances.entries()) { if (k >= ini && p.vez === o.c.lado && Regras.lances(p).length > 1) { if (!ab.vistas[Regras.fen(p)] && notaAb(p)) break; ultima = k; } p = Regras.aplica(p, Regras.acha(p, t)); }
    o.salta = ultima;
  }
  S.dica = null; pinta(); andaAb(o);
}
const notaAb = (p) => NOTAS_CURSO[Regras.fen(p)];
const notaVisivel = (o) => o.estado === 'vez' && o.modo !== 'castigar' && o.motivo;
async function andaAb(o) {
  const vez = o.vez, vale = () => estaNoCurso(o) && o.vez === vez;
  o.estado = 'anda'; pinta(false);
  while (vale()) {
    if (o.k >= o.lances.length) return fimLinhaAb(o);
    const p = o.ponta.pos, m = Regras.acha(p, o.lances[o.k]), minha = p.vez === o.c.lado && Regras.lances(p).length > 1 && o.k >= o.salta;
    if (minha) break;
    await espera(o.k < o.salta ? 60 : o.k ? 330 : 420); if (!vale()) return;
    await jogaAb(o, m); if (!vale()) return;
  }
  if (!vale()) return;
  o.estado = 'vez'; o.ajuda = 0; o.msg = null; decideNota(o); pinta();
}
async function jogaAb(o, m, livre = false) {
  const n = o.ponta = joga(o.ponta, m); o.k++; n.cp = o.c.cp?.[o.i]?.[o.k];
  if (o.modo === 'castigar') n.cp = undefined;
  await vai(n, { livre });
}
// "Auto" explica na primeira vez e depois de um erro. Nas outras, só pergunta.
function decideNota(o) {
  const f = Regras.fen(o.ponta.pos), t = NOTAS_CURSO[f], v = ab.vistas[f];
  const ensina = cfg.abNotas === 'sempre' || (cfg.abNotas === 'auto' && (o.modo === 'aprender' ? !v || v === 2 : v === 2 && o.modo === 'praticar'));
  o.motivo = t && ensina ? t : null; o.revela = o.modo === 'aprender' && !!o.motivo;
}
async function lanceCurso(m, livre) {
  const o = S.o, t = Regras.nota(m), f = Regras.fen(o.ponta.pos), certo = Regras.nota(Regras.acha(o.ponta.pos, o.lances[o.k]));
  S.dica = null;
  if (t === certo) {
    if (o.modo !== 'castigar' && !o.errouAqui && !o.ajuda) ab.vistas[f] = 1;
    o.errouAqui = false; o.estado = 'anda'; o.motivo = null; const vez = o.vez;
    await jogaAb(o, m, livre); if (estaNoCurso(o) && o.vez === vez) andaAb(o);
    return;
  }
  return erraAb(o, m, livre, certo);
}
async function erraAb(o, m, livre, certo) {
  const de = o.ponta, vez = o.vez, n = joga(de, m), vale = () => estaNoCurso(o) && o.vez === vez && o.estado === 'erro' && agora() === n;
  o.estado = 'erro'; o.erro = { n, de, resposta: null }; o.msg = ['', 'Conferindo esse lance…']; n.cl = null; n.marca = 'x';
  await vai(n, { livre }); if (!vale()) return;
  tab.marcaLance('x');
  const veredito = await julgaAb(o, de, m, n, certo); if (!vale()) return;
  if (veredito.bom && o.modo === 'castigar') { o.estado = 'fim'; ab.castigos[o.castigo.q] = 1; guardaAb(); o.erro = null; tab.marcaLance('ok'); o.msg = ['certo', 'Esse também castiga. O caminho mais curto era ' + dizLance(certo) + '.']; return pinta(false); }
  if (veredito.bom) tab.marcaLance('o');
  else { // só um lance pior conta como erro
    o.limpo = false; o.errouAqui = true; o.erros++; ab.vistas[Regras.fen(de.pos)] = 2; guardaAb();
    if (o.modo === 'sequencia') { o.erro.resposta = veredito.resposta; o.msg = ['errado', veredito.texto]; return paraAb(o, 'sequencia'); }
  }
  o.erro.resposta = veredito.resposta; o.msg = [veredito.bom ? '' : 'errado', veredito.texto]; pinta(false);
  if (o.modo === 'relogio') { await espera(900); if (vale()) voltaAb(); }
}
async function julgaAb(o, de, m, n, certo) {
  const eu = o.c.lado, fim = acabou(n), generico = { texto: `O curso segue com ${dizLance(certo)}.`, bom: false };
  if (fim) return fim.vence === eu ? { bom: true, texto: 'Esse também ganha.' } : generico;
  await daVezDaPartida(); if (!motor.ligado) return generico;
  const ms = o.modo === 'relogio' ? 250 : 700, b = await motor.busca(posUci(o.arv, n), { ms }); if (!b?.linhas[0]) return generico;
  const g = Regras.aplica(de.pos, Regras.acha(de.pos, certo)), h = Regras.lances(g).length && await motor.busca({ base: Regras.fen(g), lances: [], vez: g.vez }, { ms }); if (!h?.linhas?.[0]) return generico;
  const x = b.linhas[0], v = (cp, p) => (eu > 0 ? valorRevisao(cp, p) : 1 - valorRevisao(cp, p)), perda = v(h.linhas[0].cp, g) - v(x.cp, n.pos);
  n.cp = x.cp;
  const resposta = Regras.acha(n.pos, x.pv[0]), quem = eu > 0 ? 'as pretas' : 'as brancas', r = dizLance(Regras.nota(resposta)), s = balanco(n.pos, x.pv, eu);
  if (perda < .06) return { bom: true, resposta: null, texto: `${dizLance(Regras.nota(m))} também joga bem. O curso segue com outro lance: tente de novo.` };
  const perdidas = s.s < 0 ? ` e ${quem} ganham ${quantas(-s.s)}` : s.coroa < 0 ? ` e ${quem} fazem dama` : perda > .3 ? `, com vantagem decisiva para ${quem}` : perda > .15 ? ` e ${quem} ficam bem melhores` : ` e ${quem} ficam melhores`;
  return { bom: false, resposta, texto: `${dizLance(Regras.nota(m))} permite ${r}${perdidas}.` };
}
function voltaAb() {
  const o = S.o; if (o?.estado !== 'erro') return;
  const { n, de } = o.erro; de.filhos = de.filhos.filter((x) => x !== n); o.erro = null; o.estado = 'vez'; o.msg = null;
  if (o.errouAqui && cfg.abNotas !== 'toque') o.motivo = o.modo === 'castigar' ? null : notaAb(de.pos);
  if (o.modo === 'relogio') o.ajuda = 2;
  o.arv.atual = de; pinta();
}
// Fecha a linha: guarda quando ela volta e passa para o que vem depois.
async function fimLinhaAb(o) {
  if (o.modo === 'castigar') { o.estado = 'fim'; ab.castigos[o.castigo.q] = o.limpo ? 1 : ab.castigos[o.castigo.q]; if (!ab.castigos[o.castigo.q]) delete ab.castigos[o.castigo.q]; guardaAb(); o.msg = ['certo', o.limpo ? 'Castigo aplicado de primeira.' : 'É esse o castigo. Ele volta para você tentar de novo.']; pinta(false); return comemora(o); }
  const k = o.c.linhas[o.i], g = ab.cursos[o.c.id] ??= {}, p = g[k] || { n: 0, t: 0 };
  const cedo = o.modo !== 'aprender' && p.n && p.t > Date.now(); // adiantar o treino não empurra a data
  o.antes = estadoTrilho(o.c, o.i);
  if (!cedo || !o.limpo) { p.n = o.limpo ? Math.min(VOLTAS.length - 1, o.modo === 'aprender' && p.n ? p.n : p.n + 1) : Math.max(1, p.n - 2); p.t = Date.now() + VOLTAS[p.n] * DIA * (o.limpo ? .9 : .4); g[k] = p; }
  o.feitasAgora++; if (o.limpo) o.pontos++;
  const m = o.c.id; if (o.modo === 'sequencia') ab.recordes['s-' + m] = Math.max(ab.recordes['s-' + m] || 0, o.pontos);
  if (o.modo === 'relogio' && o.limpo) { o.fim += 8000; ab.recordes['r-' + m] = Math.max(ab.recordes['r-' + m] || 0, o.pontos); }
  guardaAb();
  if (o.modo === 'sequencia' || o.modo === 'relogio') { const vez = o.vez; o.estado = 'anda'; pinta(false); await espera(o.modo === 'relogio' ? 350 : 800); if (estaNoCurso(o) && o.vez === vez && o.estado === 'anda') proximaAb(o); return; }
  o.estado = 'fim'; pinta(false); comemora(o);
}
function paraAb(o, porque) { clearInterval(o.pulso); o.vez = (o.vez || 0) + 1; o.parou = porque; if (porque !== 'sequencia') o.erro = null; o.estado = 'parou'; if (!o.ponta) { o.i = 0; o.lances = []; o.k = 0; o.ponta = o.arv.raiz; } pinta(porque !== 'sequencia'); }
function bateRelogio(o) {
  if (S.o !== o) return clearInterval(o.pulso);
  const s = Math.max(0, Math.ceil((o.fim - Date.now()) / 1000)), e = $('#ab-tempo'); if (e && estaNoCurso(o)) { e.textContent = s; e.classList.toggle('acaba', s <= 10); }
  if (!s) paraAb(o, 'relogio');
}
// Uma onda passa pelas peças a partir do último lance, e o trilho do mapa se acende.
function comemora(o) {
  if (!cfg.abFesta || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const [ox, oy] = tab.xy((o.ponta.m || { cam: [16] }).cam.at(-1));
  for (const e of tab.g.pecas.querySelectorAll('.peca')) {
    const [x, y] = tab.xy(+e.dataset.s), t = `translate(${x}px,${y}px)`;
    e.animate([{ transform: t }, { transform: `${t} scale(1.17)`, offset: .4 }, { transform: t }], { duration: 420, delay: Math.hypot(x - ox, y - oy) * .75, easing: 'ease-in-out' });
  }
  const p = $('#ab-mapa .tr.aqui'); if (!p) return;
  const L = p.getTotalLength(); p.animate([{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.3,.7,.2,1)' });
}
// Castigar: a linha anda sozinha até o erro do adversário.
function abreCastigo(o, i) {
  const l = o.c.castigos; if (!l.length) return paraAb(o, 'semcastigo');
  if (i === null) { i = l.findIndex((x) => !ab.castigos[x.q]); if (i < 0) i = Math.floor(Math.random() * l.length); }
  const x = o.castigo = l[i], q = x.q.split(' '); let n = 0; // a solução pede até três lances de quem estuda
  const sol = []; for (const t of x.s) { sol.push(t); if (sol.length % 2 && ++n === 2) break; }
  Object.assign(o, { i: 0, iC: i, lances: [...q, ...sol], k: 0, salta: q.length, limpo: true, msg: null, ajuda: 0, ini: 0, vez: (o.vez || 0) + 1, arv: arvore(), motivo: null, erro: null, parou: null });
  o.ponta = o.arv.raiz; S.dica = null; pinta(); andaAb(o);
}

// ---------- o painel ----------
const setasCurso = (n) => {
  const o = S.o, s = [];
  if (o.estado === 'erro' || (o.estado === 'parou' && o.erro)) { if (o.erro?.resposta && n === o.erro.n) s.push({ cam: o.erro.resposta.cam, motor: true, cor: '#D6383D', larg: 19, op: .62 }); return s; }
  if (o.estado !== 'vez' || n !== o.ponta) return s;
  const m = Regras.acha(n.pos, o.lances[o.k]), nota = o.revela && o.motivo;
  if (o.ajuda === 1) s.push({ cam: [m.cam[0]], motor: true, op: .95 });
  else if (o.ajuda > 1 || cfg.abSetas === 'sempre' || (cfg.abSetas === 'notas' && nota)) s.push({ cam: m.cam, motor: true, larg: 21, op: .52 });
  return s;
};
function falaAb(o) {
  const c = o.c, m = o.estado === 'vez' && Regras.acha(o.ponta.pos, o.lances[o.k]), lance = m && dizLance(Regras.nota(m)), cap = m && m.cap.length;
  const rec = (k) => ab.recordes[k + '-' + c.id] || 0;
  if (o.estado === 'vez' && agora() !== o.ponta) return ['Lances anteriores', 'Volte à posição atual para jogar.', '<button class="forte" data-ab="ponta">Voltar</button>'];
  if (o.estado === 'vez') {
    const pede = (o.revela && o.motivo) || o.ajuda > 1 ? `${cap ? 'Tome com' : 'Jogue'} ${lance}.` : o.ajuda ? 'É esta a peça.' : o.modo === 'castigar' ? 'Ache o castigo.' : cap ? 'Sua vez. Qual captura?' : 'Sua vez. O que você joga?';
    const ult = o.ponta.txt && dizLance(o.ponta.txt);
    return [pede, o.motivo ? noTexto(o.motivo) : o.modo === 'castigar' ? `${c.lado > 0 ? 'As pretas' : 'As brancas'} jogaram <b>${ult}</b>. Já aconteceu ${o.castigo.k} vezes nas partidas do banco.` : ult ? `${c.lado > 0 ? 'As pretas' : 'As brancas'} jogaram <b>${ult}</b>.` : 'Você começa.', ''];
  }
  if (o.estado === 'erro') return [o.msg[0] ? 'Esse não.' : o.msg[1].startsWith('Conf') ? 'Um instante' : 'Boa ideia', noTexto(o.msg[1]), o.msg[1].startsWith('Conf') ? '' : '<button class="forte" data-ab="denovo">Tentar de novo</button>'];
  if (o.estado === 'fim') {
    if (o.modo === 'castigar') return [o.limpo ? 'Isso!' : 'Resolvido', noTexto(o.msg[1]), `<button class="forte" data-ab="castigo">Próximo castigo</button>`];
    const p = linhaAb(c, o.i), resta = c.linhas.length - feitas(c), mais = o.modo === 'praticar' ? o.fila.length : resta, dias = Math.max(1, Math.round((p.t - Date.now()) / DIA));
    return [o.limpo ? 'Linha completa, sem erro' : 'Linha completa', `Ela volta para revisão ${dias === 1 ? 'amanhã' : `em ${dias} dias`}. ${mais ? `${o.modo === 'praticar' ? 'Hoje faltam' : 'Neste curso faltam'} ${mais} ${mais === 1 ? 'linha' : 'linhas'}.`.replace('faltam 1 ', 'falta 1 ') : ''}`,
      `<button class="forte" data-ab="proxima">${mais ? 'Próxima linha' : 'Terminar'}</button><button data-ab="repete">Repetir</button><button data-ab="jogar">Jogar daqui</button>`];
  }
  if (o.estado === 'parou') {
    const b = (k, t, forte = 1) => `<button ${forte ? 'class="forte"' : ''} data-ab-modo="${k}">${t}</button>`;
    return { nada: feitas(c) ? ['Tudo em dia', `${feitas(c) === 1 ? 'A linha que você aprendeu volta' : 'A próxima linha volta'} ${quandoVolta(c)}. Rever no dia certo é o que faz a memória ficar.`, '<button class="forte" data-ab="adianta">Treinar agora mesmo</button>' + (feitas(c) < c.linhas.length ? b('aprender', 'Aprender outra linha', 0) : '')]
        : ['Nada para rever ainda', 'Aprenda uma linha primeiro. Ela volta aqui no dia seguinte.', b('aprender', 'Aprender uma linha')],
      emdia: ['Revisão em dia', `${o.pontos} de ${o.feitasAgora} ${o.feitasAgora === 1 ? 'linha' : 'linhas'} sem erro.`, b('aprender', 'Continuar o curso')],
      completo: ['Curso completo', `Você passou pelas ${c.linhas.length} linhas. Agora é manter em dia e testar sob pressão.`, b('sequencia', 'Fazer uma sequência') + b('relogio', 'Contra o relógio', 0)],
      semcastigo: ['Sem castigos neste curso', 'Aqui os erros do adversário não perdem na hora.', b('aprender', 'Aprender')],
      sequencia: [`${o.pontos} ${o.pontos === 1 ? 'linha seguida' : 'linhas seguidas'}`, `${o.msg ? noTexto(o.msg[1]) + ' ' : ''}Seu recorde: ${rec('s')}.`, b('sequencia', 'Começar outra')],
      relogio: [`${o.pontos} ${o.pontos === 1 ? 'linha' : 'linhas'} em um minuto`, `Seu recorde: ${rec('r')}.`, b('relogio', 'Tentar de novo')] }[o.parou];
  }
  return [o.k < o.salta ? (o.k < o.ini ? 'Montando a abertura' : 'Passando pela parte que você já conhece') : 'Acompanhe', o.ponta.txt ? `<b>${dizLance(o.ponta.txt)}</b>` : esc(c.ideia), ''];
}
const AJ_AB = [['abNotas', 'Explicações', [['auto', 'Na primeira vez e após erro'], ['sempre', 'Em todo lance'], ['toque', 'Só quando eu pedir']]], ['abSetas', 'Seta do lance', [['notas', 'Junto da explicação'], ['sempre', 'Sempre'], ['nao', 'Nunca']]], ['abBarra', 'Barra de avaliação'], ['abFesta', 'Comemorar a linha completa']];
function painelAberturas(P) {
  const o = S.o, c = o.c, [titulo, texto, botoes] = falaAb(o), vez = o.estado === 'vez' && agora() === o.ponta, placar = ['sequencia', 'relogio'].includes(o.modo) && o.estado !== 'parou', mostrado = setasCurso(o.ponta).some((s) => s.cam.length > 1);
  const topo = `<div class="ab-topo"><button data-ab="cursos">${ic(IC_AB.volta)}Aberturas</button><strong>${esc(c.nome)}</strong><button class="mini" data-ab="ajustes" aria-pressed="${o.ajusta}" title="Ajustes do treino" aria-label="Ajustes do treino"><svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M4 17h16"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button></div>`;
  const modos = `<div class="ab-modos" role="group" aria-label="Modo de treino">${MODOS_AB.map(([k, t, d]) => `<button data-ab-modo="${k}" aria-pressed="${o.modo === k}" title="${d}">${ic(IC_AB[k])}<span>${t}</span>${k === 'praticar' && vencidas(c).length ? `<i>${vencidas(c).length}</i>` : ''}</button>`).join('')}</div>`;
  const fala = `<section class="ab-fala ${o.estado === 'erro' && o.msg[0] ? 'mal' : o.estado === 'fim' ? 'bem' : ''}" role="status"><div class="ab-linha" style="--p:${100 * o.k / Math.max(1, o.lances.length)}%"></div>
      ${placar ? `<div class="ab-placar">${o.modo === 'relogio' ? `<output id="ab-tempo">${Math.max(0, Math.ceil((o.fim - Date.now()) / 1000))}</output><small>segundos</small>` : ''}<output>${o.pontos}</output><small>${o.pontos === 1 ? 'linha' : 'linhas'}</small></div>` : ''}
      ${o.estado === 'vez' ? `<p>${texto}</p><h2>${titulo}</h2>` : `<h2>${titulo}</h2><p>${texto}</p>`}<div class="botoes">${botoes}${vez ? `${mostrado ? '' : '<button data-ab="dica">Dica</button>'}${!o.motivo && o.modo !== 'castigar' && !placar ? '<button data-ab="porque">Por quê?</button>' : ''}` : ''}</div></section>`;
  const ajustes = `<section class="cartao ab-ajustes"><h3>Ajustes do treino</h3>${AJ_AB.map(([k, t, l]) => `<label class="linha">${t}${l ? `<select data-ab-cfg="${k}">${l.map(([v, r]) => `<option value="${v}" ${cfg[k] === v ? 'selected' : ''}>${r}</option>`).join('')}</select>` : `<input type="checkbox" role="switch" data-ab-cfg="${k}" ${cfg[k] ? 'checked' : ''}>`}</label>`).join('')}<div class="linha"><span>Progresso deste curso</span><button data-ab="zera">${o.certeza ? 'Confirmar: apagar' : 'Apagar'}</button></div></section>`;
  const T = trilhos(c), mapa = o.modo === 'castigar' ? `<section class="cartao ab-castigos"><h3>${nCastigos(c)} de ${c.castigos.length} castigos aplicados</h3><div>${c.castigos.map((x, i) => `<button data-ab-castigo="${i}" class="${ab.castigos[x.q] ? 'certo' : ''}" aria-pressed="${i === o.iC}" aria-label="Castigo ${i + 1}">${i + 1}</button>`).join('')}</div></section>` :
    `<section class="ab-mapa" id="ab-mapa"><header><h3>Mapa da abertura</h3><small>${feitas(c)} de ${c.linhas.length} linhas</small></header><div class="ab-trilhos">${mapaAb(c, { alto: 28, vivo: { i: o.i, k: o.k } })}<div class="ab-nomes">${T.map((t) => { const p = linhaAb(c, t.i); return `<button data-ab-linha="${t.i}" aria-current="${t.i === o.i}" class="${estadoTrilho(c, t.i)}"><span>${dizNome(t.nome)}</span><small>${!p ? '' : p.t <= Date.now() ? 'rever' : p.n > 1 ? ic(IC_AB.certo) : 'vista'}</small></button>`; }).join('')}</div></div></section>`;
  P.innerHTML = topo + modos + fala + (o.ajusta ? ajustes : mapa);
}
const dizNome = (t) => t.replace(/[a-h][1-8](?:[-x][a-h][1-8])+/, dizLance);
const quandoVolta = (c) => { const t = Math.min(...c.linhas.map((_, i) => linhaAb(c, i)?.t || Infinity)), d = Math.max(1, Math.round((t - Date.now()) / DIA)); return d === 1 ? 'amanhã' : `em ${d} dias`; };
const ACAO_AB = {
  adianta() { const c = S.o.c; abreCurso(c.id, 'praticar', null, c.linhas.map((_, i) => i).filter((i) => linhaAb(c, i)).map((i) => [c.id, i])); },
  cursos() { clearInterval(S.o?.pulso); S.o = null; motor.para(); pinta(); },
  rever() { const fila = CURSOS.flatMap((c) => vencidas(c).map((i) => [c.id, i])); if (fila.length) abreCurso(fila[0][0], 'praticar', null, fila); },
  ajustes() { S.o.ajusta = !S.o.ajusta; S.o.certeza = false; pinta(false); },
  denovo: voltaAb,
  ponta() { vai(S.o.ponta, { livre: true }); },
  proxima() { proximaAb(S.o); }, repete() { const o = S.o; o.modo === 'praticar' ? proximaAb(o, o.i) : proximaAb(o, o.i); },
  castigo() { abreCastigo(S.o, null); },
  porque() { const o = S.o; o.motivo = notaAb(o.ponta.pos) || 'Este lance segue o plano da abertura.'; o.ajuda = 2; o.limpo = o.limpo && o.modo === 'aprender'; o.revela = true; pinta(false); },
  dica() { const o = S.o; o.ajuda++; if (o.modo !== 'aprender') o.limpo = false; pinta(false); },
  jogar() { const o = S.o; jogaDaqui(o.ponta.pos, o.c.lado); },
  zera() { const o = S.o, c = o.c; if (!o.certeza) { o.certeza = true; return pinta(false); } delete ab.cursos[c.id]; for (const k of ['s-', 'r-']) delete ab.recordes[k + c.id]; for (const x of c.castigos) delete ab.castigos[x.q];
    for (const l of c.linhas) { let p = Regras.inicial(); for (const t of l.split(' ')) { delete ab.vistas[Regras.fen(p)]; p = Regras.aplica(p, Regras.acha(p, t)); } } guardaAb(); abreCurso(c.id); },
};
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-ab],[data-ab-curso],[data-ab-modo],[data-ab-linha],[data-ab-castigo]')?.dataset; if (!d || S.aba !== 'aberturas') return;
  if (d.abCurso) { const c = cursoDe(d.abCurso); abreCurso(c.id, d.abEm || 'aprender'); }
  else if (d.abModo) abreCurso(S.o.c.id, d.abModo);
  else if (d.abLinha) { const o = S.o, i = +d.abLinha; abreCurso(o.c.id, linhaAb(o.c, i) ? 'praticar' : 'aprender', i); }
  else if (d.abCastigo) abreCurso(S.o.c.id, 'castigar', +d.abCastigo);
  else ACAO_AB[d.ab]?.();
});
document.addEventListener('change', (e) => { const k = e.target.dataset?.abCfg; if (!k) return; cfg[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; salvaCfg(); const o = S.o; if (o?.estado === 'vez') decideNota(o); if (emCurso()) pinta(false); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !emCurso() || document.querySelector('dialog[open]') || e.target.matches('button,input,select,textarea')) return;
  const b = document.querySelector('.ab-fala .forte'); if (b) { e.preventDefault(); b.click(); }
});
