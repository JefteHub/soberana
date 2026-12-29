'use strict';
// Revisao da partida: classifica cada lance pela perda de pontos esperados e explica o que aconteceu.
const tatica = taticaRevisao(Regras);
const motivos = motivosRevisao(Regras);
const SELO = {
  l: ['#93734F',''], s: ['#5E4FB8',''], // s: lance que veio das partidas do jogador copiado (sosia.js)
  b: ['#1098AD','!!'], u: ['#476AB1','!'], t: ['#38834D','★'],
  p: ['#679534',''], o: ['#527254','✓'], f: ['#606875','→'], i: ['#B58700','?!'], m: ['#9950B3','×'],
  ok: ['#38834D','✓'], x: ['#CF3038','×'], e: ['#D6520C','?'], g: ['#CF3038','??']
};
const TIPO = { l: 'Teórico', b: 'Brilhante', u: 'Excelente', t: 'Melhor lance', p: 'Ótimo', o: 'Bom', f: 'Forçado', i: 'Imprecisão', m: 'Chance perdida', e: 'Erro', g: 'Erro grave' };
const FRASE = { l: 'é teórico', b: 'é brilhante', u: 'é excelente', t: 'é o melhor lance', p: 'é um ótimo lance', o: 'é um bom lance', f: 'era forçado', i: 'é uma imprecisão', m: 'perde uma chance', e: 'é um erro', g: 'é um erro grave' };
function desenhoSelo(k) {
  const simbolo=k==='s'
    ? '<g fill="white"><g opacity=".5"><circle cx="6" cy="-6" r="5"/><path d="M-2 11Q-2 1 6 1T15 11Z"/></g><g stroke="#5E4FB8" stroke-width="2"><circle cx="-4" cy="-4" r="6.500"/><path d="M-15 14Q-15 3-4 3T7 14Z"/></g></g>'
    : k==='p'
    ? '<path class="otimo" fill="white" d="M-14-3h5v14h-5a1 1 0 0 1-1-1V-2a1 1 0 0 1 1-1ZM-7-3c4-3 6-6 7-10 .4-2 3-2 4-.4 1.4 2 .9 5.1 0 8.4h7c2.4 0 3.7 2.3 3 4.5L11 9q-.7 3-4 3H1q-4 0-8-2Z"/>'
    : k==='b'
    ? '<g fill="white"><path d="M-10-12h7l-1.4 15h-4.2ZM3-12h7L8.6 3H4.4Z"/><circle cx="-6.5" cy="9" r="3.3"/><circle cx="6.5" cy="9" r="3.3"/></g>'
    : k==='l'||k==='m204' // m204: lance de livro marcado num estudo
    ? '<path class="livro" fill="white" d="M-14-10Q-7-12-1-8V12Q-7 8-14 10ZM14-10Q7-12 1-8V12Q7 8 14 10Z"/>'
    : `<text class="selo" y="9">${SELO[k][1]}</text>`;
  return `<circle r="21" fill="${SELO[k][0]}"/>${simbolo}`;
}
const selo = (k) => SELO[k] ? `<svg class="selinho" viewBox="-22 -22 44 44" aria-hidden="true">${desenhoSelo(k)}</svg>` : '<i class="selinho"></i>';
const quantas = (n) => (n === 1 ? 'uma peça' : n === 2 ? 'duas peças' : n === 3 ? 'três peças' : n + ' peças');
const ASCOR = { 1: 'as brancas', '-1': 'as pretas' };
const emRevisao = () => S.aba === 'analisar' && cfg.guia === 'relatorio' && !!S.a.resumo && !S.rev && !S.edit;

function notaExibida(n) {
  if (S.aba==='analisar' && cfg.guia==='relatorio' && !S.tenta && !S.rev)
    return S.a.resumo?.porNo.get(n) ?? n.cp;
  return n.cp;
}
async function revisa(arv, eu = 0) {
  cfg.guia = 'relatorio'; S.tenta = null; abreAnalise(arv);
  const a = S.a; if (a.rev) return; // já está em andamento: só mostra
  a.resumo = null; a.pronta = false; arv.atual = arv.raiz;
  // A revisão pertence à aba da partida, não à tela: segue mesmo com outra aba ou outra área aberta.
  const L = caminho(ultimo(arv.raiz)), r = a.rev = { i: 0, total: L.length, para: false, v: [] }, q = [], naTela = () => S.aba === 'analisar' && S.a === a;
  const mostra = r.aoEsperar = () => { const pg = naTela() && $('#andou'); if (pg) pg.innerHTML = htmlAndou(r); marcaFundo(); };
  let falha = '';
  fundo.revisoes.add(r); S.vivo = null; pinta(); pensa();
  try { for (const n of L) {
    if (r.para) break;
    if (!Regras.lances(n.pos).length || (n === L[L.length - 1] && acabou(n))) q.push({ cp: acabou(n).vence * 21000 });
    else {
      const b = await fundo.busca(r, posUci(arv, n), { ms: cfg.revisao, multi: 3 });
      if (!b) { if (!r.para) falha = 'A revisão parou porque a engine não respondeu. Tente de novo.'; r.para = true; break; }
      const pronta = guardadas.acha(arv,n,3);
      const linhas = pronta && pronta.linhas[0].d > b.linhas[0].d ? pronta.linhas : b.linhas;
      q.push({ cp: linhas[0].cp, l: linhas.filter(x=>x?.d===linhas[0].d) });
    }
    n.cp = q[q.length - 1].cp; r.i++;
    r.v.push(chanceBarra(n.cp, n.pos)); mostra();
  } } catch (e) { r.para = true; falha = String(e.message || e); }
  a.rev = null; fundo.revisoes.delete(r); fundo.descansa();
  const d = docs.l.find((x) => x.a === a);
  if (d) {
    if (!r.para) { resume(a, L, q, eu); d.t = textoDoc(d); guardaDocs(); if (S.a === a) guardaAnalise(); }
    if (naTela()) { pinta(); pensa(); }
    else {
      if (!r.para) { a.pronta = true; avisa(`Revisão pronta: ${nomeDoc(d)}`); }
      pintaDocs();
    }
  }
  marcaFundo();
  if (falha) avisa(falha);
}
const duracao = (n, ms) => { const s = Math.ceil(n * ms / 1000); return s > 90 ? Math.round(s / 60) + ' min' : s + ' s'; };
const RITMOS = [[300, 'Rápida'], [1000, 'Normal'], [2000, 'Cuidadosa'], [3000, 'Profunda'], [5000, 'Muito profunda'], [10000, 'Máxima']];

// Um empate vale meio ponto. Vitória, empate e derrota continuam separados na interface.
function valorRevisao(cp, pos) {
  if (decisivo(cp)) return cp > 0 ? 1 : 0;
  const p = WDL.posicao(cp,pos);
  return p.vitoria + p.empate / 2;
}
// O lance está no livro quando a posição a que ele chega é teoria, em qualquer ordem de lances. Fora dele, null.
function livroDe(arv, n) {
  if (arv.base || !n.pai || caminho(n).length > 31) return null;
  const codigo = chaveTeoria(Regras.fen(n.pos)); return Object.hasOwn(TEORIA, codigo) ? { codigo } : null;
}
// Nome da abertura pela posição, também quando os lances vieram em outra ordem. Vale a última com nome no caminho.
let nomePorPosicao = null;
function aberturaNo(n) {
  if (!nomePorPosicao) { nomePorPosicao = new Map(); for (const [nome, t] of ABERTURAS) { const k = Regras.fen(posDe(t)); if (!nomePorPosicao.has(k)) nomePorPosicao.set(k, nome); } }
  const l = caminho(n); let nome = ''; if (Regras.fen(l[0].pos) !== INICIAL) return '';
  for (const x of l.slice(1, 25)) nome = nomePorPosicao.get(Regras.fen(x.pos)) || nome;
  return nome;
}
// O que se sabe de cada posição: os nomes que ainda saem dela e o que os cursos dizem de cada lance.
let mapaTeoria = null;
function montaTeoria() {
  const leva = new Map(), curso = new Map(), fecha = new Map();
  for (const [nome, t, ruim] of ABERTURAS) {
    let p = Regras.inicial(); const l = t.split(' ');
    l.forEach((x, i) => {
      p = Regras.aplica(p, Regras.acha(p, x)); if (ruim || i === l.length - 1) return;
      const k = Regras.fen(p), m = leva.get(k) || new Map(), falta = l.length - 1 - i; leva.set(k, m); m.set(nome, Math.min(falta, m.get(nome) ?? 99));
    });
  }
  for (const c of CURSOS) {
    const p = posDeTexto(c.lances); if (p) fecha.set(Regras.fen(p), c);
    for (const s of c.linhas) {
      let q = Regras.inicial();
      // O texto é do lance que o curso ensina. Antes disso, a mesma posição pode seguir por outro lance (1. c3-b4 em vez de 1. c3-d4).
      for (const [i, t] of s.split(' ').entries()) { const m = Regras.acha(q, t); if (!m) break; const f = Regras.fen(q), k = f + t, texto = (q.vez === c.lado && i >= c.base - !c.passa && NOTAS_CURSO[f]) || ''; if (!curso.get(k)?.texto) curso.set(k, { c, texto }); q = Regras.aplica(q, m); }
    }
  }
  return mapaTeoria = { leva, curso, fecha };
}
const juntaNomes = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0] || '');
// Tudo o que o cartão mostra de um lance teórico.
function fichaTeoria(n) {
  const M = mapaTeoria || montaTeoria(), pessoas = (p) => TEORIA[chaveTeoria(Regras.fen(p))] || 0, k = Regras.fen(n.pos), t = caminho(n).slice(1).map((x) => verLance(x.txt));
  const antes = n.pai.pai ? aberturaNo(n.pai) : '', nome = aberturaNo(n), lance = verLance(n.txt);
  const continua = (p) => Regras.lances(p).map((m) => [verLance(Regras.nota(m)), pessoas(Regras.aplica(p, m))]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const nota = M.curso.get(Regras.fen(n.pai.pos) + n.txt), aqui = M.fecha.get(k);
  return {
    nome: nome || (t.length === 1 ? `Saída ${t[0]}` : t.length === 2 ? `Resposta ${t[1]} à saída ${t[0]}` : `Linha ${t.join(' ')}`),
    variante: !nome ? '' : !antes ? 'A abertura ganha o nome neste lance.' : nome !== antes ? `Até aqui era ${antes}.` : `Variante com ${lance}.`,
    ideia: motivos.motivo(motivos.passos(n.pai.pos, [n.txt])), curso: aqui || (nota?.texto ? nota.c : null), pessoas: n.rv?.pessoas || pessoas(n.pos), segue: continua(n.pos).slice(0, 3),
    leva: [...(M.leva.get(k) || [])].filter((x) => x[0] !== nome).sort((a, b) => a[1] - b[1]).slice(0, 4).map((x) => x[0]),
  };
}
function textoTeoria(n, f = fichaTeoria(n)) {
  return [f.ideia,
    f.pessoas ? `${num(f.pessoas)} jogadores passaram por esta posição.` : 'Faz parte do repertório de aberturas.', f.leva.length ? `Daqui ${f.leva.length > 1 ? 'saem' : 'sai'} ${juntaNomes(f.leva)}.` : ''].filter(Boolean).join(' ');
}
function htmlTeoria(n) {
  const f = fichaTeoria(n), maior = f.segue[0]?.[1] || 1;
  return `<div class="teoria"><p class="nome-teoria">${esc(f.nome)}</p>${f.variante ? `<p class="fraco">${esc(f.variante)}</p>` : ''}<p>${esc(textoTeoria(n, f))}</p>
    ${f.segue.length ? `<div class="segue-teoria"><h4>Posições depois de cada resposta</h4>${f.segue.map(([t, q]) => `<div><b>${t}</b><i style="--p:${Math.round(100 * q / maior)}%"></i><span>${num(q)} jogadores</span></div>`).join('')}</div>` : ''}
    ${f.curso ? `<button data-treina-ab="${f.curso.id}">Treinar ${esc(f.curso.nome)}</button>` : ''}</div>`;
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-treina-ab]'); if (b) { troca('aberturas'); abreCurso(b.dataset.treinaAb); } });
// O limite de 0,02 inclui diferenças residuais do cálculo em ponto flutuante.
const qualidadeNormal = (topo, perda) => topo ? 't' : perda <= .02 + Number.EPSILON ? 'p' : 'o';
// Classifica um lance. x e y são as análises antes e depois dele; antes é o que o adversário tinha acabado de perder.
function julga(n, x, y, antes, livro) {
  const a = n.pai, k = a.pos.vez, ls = Regras.lances(a.pos), teoria = !!livro; n.cl = null; n.rv = null;
  if (!x.l?.[0]) return null;
  const pt = cp => valorRevisao(cp*k,a.pos), jogada = x.l.find(l=>l.pv[0]===n.txt);
  const topo = jogada===x.l[0], A = pt(x.cp);
  // Compare alternativas da mesma busca. Uma resolução exata posterior tem precedência.
  const B = topo ? A : jogada && !decisivo(y.cp) && !acabou(n)
    ? pt(jogada.cp) : valorRevisao(y.cp*k,n.pos);
  const perda = Math.max(0,A-B);
  const alternativas=x.l.map(l=>({...l,p:pt(l.cp)}));
  const prova=ls.length>1 && !acabou(n) ? tatica.brilhante(a.pos,n.m,alternativas,y.l || [],A,B) : null;
  const especial=excelente(n,alternativas,A,B,perda,antes);
  const tipo = ls.length < 2 ? 'f' : prova ? 'b' : perda >= .1 && antes >= .1 && B >= .45 ? 'm' : perda > .2 ? 'g' : perda > .1 ? 'e' : perda > .05 ? 'i'
    : teoria ? 'l' : especial || qualidadeNormal(topo, perda);
  n.cl = tipo;
  const outra=alternativas.find(l=>l.pv[0]!==n.txt);
  n.rv = { tipo, A, B, prova, outra, abertura: teoria ? aberturaNo(n) : '', pessoas: teoria ? TEORIA[livro.codigo] : 0, melhor: x.l[0].pv, linha: jogada?.pv || [n.txt], sozinho: sozinho(x.l.map((l) => pt(l.cp))), resposta: y.l?.[0]?.pv || jogada?.pv.slice(1) || [], ruim: 'imeg'.includes(tipo) };
  return { tipo, topo, teoria, perda, A, alternativas };
}
function resume(doc, L, q, eu) {
  const arv = doc.arv;
  const zero = () => ({ ...Object.fromEntries(Object.keys(TIPO).map((k) => [k, 0])), n: 0, ac: [], decisoes: [] }), cont = { 1: zero(), '-1': zero() }, meus = [];
  let antes = 0; // perda do lance anterior (do adversario)
  for (let i = 1; i < L.length; i++) {
    const n = L[i], a = L[i - 1], x = q[i - 1], k = a.pos.vez, c = cont[k];
    const r = julga(n, x, q[i], antes, livroDe(arv, n));
    if (!r) { antes = 0; continue; }
    const { tipo, topo, teoria, perda, A, alternativas } = r;
    c[tipo]++; antes = perda;
    if (tipo === 'f') continue; // lance forcado nao conta na precisao
    c.decisoes.push({topo,teoria,perda,abertura:i<=12,meio:i>12 && pecas(a.pos)>8,folga:alternativas.length>1?A-alternativas[1].p:null});
    c.n++;
    c.ac.push(Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * 100 * perda) - 2.1669))); // formula publica do Lichess
    if (n.rv.ruim) { let u = a; for (const s of n.rv.melhor.slice(0, 7)) { const m = Regras.acha(u.pos, s); if (!m) break; u = joga(u, m); } }
    if (perda >= .1 && k === eu && a.pai) meus.push({ f: Regras.fen(a.pai.pos), u: a.txt, s: [n.rv.melhor[0]], d: 0, meu: n.txt });
  }
  for (const k of [1, -1]) { // media entre a aritmetica e a harmonica: um desastre pesa mais
    const v = cont[k].ac; cont[k].precisao = v.length ? (v.reduce((s, x) => s + x, 0) / v.length + v.length / v.reduce((s, x) => s + 1 / Math.max(1, x), 0)) / 2 : null;
  }
  if (meus.length) { const v = dado('meus') || [], ja = new Set(v.map(idP)); dado('meus', meus.filter((x) => !ja.has(idP(x))).concat(v).slice(0, 300)); }
  doc.resumo = { L, cont, an: new Map(L.map((n, i) => [n, q[i]])), porNo: new Map(L.map((n,i)=>[n,q[i].cp])), notas: q.map(x => x.cp), v: q.map((x,i) => chanceBarra(x.cp, L[i].pos)), meus: meus.length };
}
const sozinho = p => p.filter(v=>p[0]-v<=.05).length===1;
function excelente(n,l,A,B,perda,antes) {
  const bons=l.filter(x=>A-x.p<=.05).length, fora=l[bons];
  if (!fora || !l.some(x=>x.pv[0]===n.txt)) return null;
  return perda<=.02 && A-fora.p>=.15 && A>=.35 && !n.m.cap.length &&
    (bons===1 || (bons===2 && antes>=.1 && B>=.5)) ? 'u' : null;
}
// Usado no perfil para descrever a resposta do adversário.
function sacrificio(pos, pv, vence = false) {
  const eu = pos.vez; let p = pos, s = 0, pior = 0;
  for (const t of pv.slice(0, 11)) { const m = Regras.acha(p, t); if (!m) break; s += (p.vez === eu ? 1 : -1) * m.cap.length; pior = Math.min(pior, s); p = Regras.aplica(p, m); }
  return s >= 0 || vence ? -pior : 0;
}
// Segue a linha ate a ultima posicao calma: saldo de pecas para "eu", e se alguem fez dama.
function balanco(pos, pv, eu) {
  let p = pos, s = 0, coroa = 0; const r = { s: 0, lances: 0, coroa: 0, vence: 0 };
  for (const [i, t] of pv.slice(0, 10).entries()) {
    const m = Regras.acha(p, t); if (!m) break;
    const pedra = Math.abs(p.p[m.cam[0]]) === 1, lado = p.vez === eu ? 1 : -1;
    s += lado * m.cap.length; if (!coroa && pedra && Regras.promove(m.cam[m.cam.length - 1], p.vez)) coroa = lado;
    p = Regras.aplica(p, m); const l = Regras.lances(p);
    if (!l.length) { r.vence = lado; r.s = s; r.lances = i + 1; break; }
    if (!l[0].cap.length) Object.assign(r, { s, coroa, lances: i + 1 });
  }
  return r;
}
function linhasExplicadas(n) {
  const v = n.rv, p = n.pai.pos, antes = caminho(n.pai).slice(0,-1).map(x => x.pos);
  const segue = pv => motivos.passos(p,pv,antes);
  const real = segue([n.txt,...(v.prova?.linha || v.resposta.slice(0,4))]);
  const melhor = v.melhor[0] === n.txt ? [] : segue(v.melhor.slice(0,5));
  const contraste = v.ruim ? motivos.compara(real,melhor,antes) : null;
  const unica = ['t','u'].includes(v.tipo) ? motivos.defesaUnica(real[0],antes) : '';
  return {real, melhor, contraste, unica};
}
function explica(n, linhas = linhasExplicadas(n)) {
  const v = n.rv, {real,melhor} = linhas, [a,b] = real;
  if (!a) return n.txt + ' ficou sem continuação verificável.';
  const jogado = motivos.motivo(real), ind = melhor[0]?.t;
  if (v.tipo === 'l') return textoTeoria(n);
  if (v.tipo === 'f') return motivos.acao(a) + ' Era o único lance legal.';
  if (v.tipo === 'b' && real.length === v.prova.linha.length + 1) {
    if (v.prova.tipo === 'contra')
      return 'Depois de ' + n.txt + ', se ' + ASCOR[b.pos.vez] + ' tentarem ' + b.t +
        ', há um contragolpe. A sequência termina com ' + real.at(-1).t + '.';
    return 'Com ' + n.txt + ', ' + ASCOR[a.pos.vez] + ' oferecem ' + quantas(v.prova.pecas) +
      ' em ' + v.prova.tempos + ' tempos. A primeira captura é ' + b.t + '.';
  }
  if (v.ruim) {
    if (linhas.contraste) return linhas.contraste.texto;
    const defesa = motivos.ameaca(real,melhor) || motivos.evita(real,melhor);
    if (defesa) return defesa;
    const golpe = motivos.desvio(real.slice(1)) || motivos.duplo(real.slice(1));
    const efeito = golpe ? 'Depois de ' + n.txt + ', ' + golpe :
      b?.coroa || b?.fim ? 'Depois de ' + n.txt + ', ' + motivos.motivo([b]) :
      b && !b.m.cap.length && !a.fim ? 'Após ' + n.txt + ', ' + ASCOR[b.pos.vez] +
        ' podem responder com ' + b.t + '.' : jogado;
    if (!ind) return efeito;
    const ideia = motivos.motivo(melhor);
    const alternativa = v.tipo === 'm' ? 'A chance era ' : 'Era melhor jogar ';
    if (!ideia.startsWith(ind + ' ')) return efeito + ' ' + alternativa + ind + '. ' + ideia;
    return efeito + ' ' + alternativa + ind + ', que ' + ideia.slice(ind.length+1);
  }
  if (v.tipo === 'p' && ind) return jogado + ' A avaliação fica muito próxima da de ' + ind + '.';
  if (v.tipo === 'o' && ind) return jogado + ' A Soberana prefere ' + ind + ' por pouco.';
  if (linhas.unica) return linhas.unica;
  if (v.tipo === 'u' && v.outra) {
    const outra = motivos.passos(a.pos,v.outra.pv.slice(0,2));
    if (outra.length === 2 && outra[0].t !== n.txt)
      return jogado + ' Já ' + outra[0].t + ' permitiria ' + outra[1].t + '.';
  }
  return jogado;
}
// ---------- tentar de novo ----------
function tentaDeNovo() { const n = agora(); S.tenta = { de: n.pai, ruim: n.txt, A: n.rv.A, certo: n.rv.melhor[0], msg: null }; vai(n.pai); }
async function tentativa(m, livre) {
  const T = S.tenta, n = T.de, t = Regras.nota(m), havia = n.filhos.some((f) => f.txt === t), novo = joga(n, m), k = n.pos.vez;
  T.confere = true; T.msg = ['', 'Conferindo com a engine.']; await vai(novo, { livre });
  if (S.tenta !== T) return;
  let ok = t === T.certo;
  if (!ok && t !== T.ruim) {
    if (!Regras.lances(novo.pos).length) ok = true;
    else { await daVezDaPartida(); if (S.tenta !== T) return; const b = await motor.busca(posUci(S.a.arv, novo), { ms: Math.max(600, cfg.revisao) }); if (S.tenta !== T) return; if (!b?.linhas[0]) { T.confere = false; T.msg = ["", "Análise interrompida. Tente novamente."]; S.a.arv.atual = n; return pinta(); } ok = T.A - valorRevisao(b.linhas[0].cp * k, novo.pos) <= .05; }
  }
  if (S.tenta !== T) return;
  T.confere = false;
  if (ok) { guardaAnalise(); T.feito = true; T.msg = ['certo', t === T.certo ? `${t} é o melhor lance.` : `${t} também é bom. O melhor era ${T.certo}.`]; return pinta(); }
  if (!havia) n.filhos = n.filhos.filter((f) => f !== novo);
  T.msg = ['errado', t === T.ruim ? `${t} foi o lance da partida. Tente outro.` : `${t} também não serve. Tente outro.`];
  S.a.arv.atual = n; pinta();
}
// Joga na tela a continuacao que castiga o lance ruim.
async function continuacao() {
  const c = S.a; let n = agora();
  for (const s of n.rv.resposta.slice(0, 6)) {
    const m = Regras.acha(n.pos, s); if (!m || S.a !== c) return;
    n = joga(n, m); await vai(n); await espera(520); if (c.arv.atual !== n || S.aba !== 'analisar') return;
  }
}

// ---------- telas ----------
// Veredito: o lance em destaque, a classificação ao lado e a nota à direita. O fundo leva a cor da classificação.
const htmlFala = (n) => `<div class="veredito">${selo(n.rv.tipo)}<div><b>${verLance(n.txt)}</b><span>${TIPO[n.rv.tipo]}</span></div><output>${fmt(notaExibida(n), n.pos)}</output></div>${n.rv.tipo === 'l' ? htmlTeoria(n) : `<p>${esc(explica(n))}</p>`}`;
function htmlTreinador() {
  const n = agora(), R = S.a.resumo, T = S.tenta;
  if (T) return `<div class="cartao treino"><div class="fala"><i class="disco ${T.de.pos.vez === 1 ? '' : 'p'}"></i><div><strong>${T.feito ? 'Isso!' : `Ache um lance melhor que ${T.ruim}`}</strong><p class="${T.msg ? T.msg[0] : ''}">${T.msg ? esc(T.msg[1]) : `É a vez ${T.de.pos.vez === 1 ? 'das brancas' : 'das pretas'}.`}</p></div></div>
    <div class="botoes">${T.feito ? '<button class="forte" data-acao="prox-erro">Próximo momento</button>' : '<button data-acao="rv-mostra">Mostrar o melhor</button>'}<button data-acao="rv-sai">Voltar à partida</button></div></div>`;
  if (!R.L.includes(n)) return htmlVariante(n);
  if (!n.pai) return ''; // a posição inicial mostra o resumo inteiro num cartão só
  if (!n.rv) return `<div class="cartao treino"><div class="fala"><div><strong>${n.txt}</strong><p>Este lance ficou sem avaliação.</p></div></div><div class="botoes"><button class="forte" data-acao="prox-erro">Próximo momento</button></div></div>`;
  return `<div class="cartao treino t-${n.rv.tipo}">${htmlFala(n)}
    <div class="botoes"><button class="forte" data-acao="prox-erro">Próximo momento</button><button data-acao="rv-explica">Explicar</button>${n.rv.ruim ? `<button data-acao="rv-tenta">Tentar de novo</button>${n.rv.resposta.length ? '<button data-acao="rv-segue">Continuação</button>' : ''}` : ''}</div></div>`;
}
// Topo do resumo: o que mais pesou na partida e o botão para ir direto aos momentos.
function htmlAbertura(v) {
  const L = v.L.slice(1), momentos = L.filter((n) => n.cl && 'buimeg'.includes(n.cl)).length;
  const pior = L.filter((n) => n.rv && 'eg'.includes(n.rv.tipo)).sort((a, b) => (b.rv.A - b.rv.B) - (a.rv.A - a.rv.B))[0];
  const k = pior && v.L.indexOf(pior) - 1 + Number(v.L[0].pos.vez < 0);
  const frase = pior ? `O erro que mais pesou foi ${1 + (k >> 1)}${k % 2 ? '…' : '.'} ${verLance(pior.txt)}, das ${pior.pai.pos.vez === 1 ? 'brancas' : 'pretas'}.` : 'Nenhum dos lados cometeu um erro que mudasse a partida.';
  return `<div class="abre-revisao"><div><h2>${momentos ? `${momentos} ${momentos === 1 ? 'momento' : 'momentos'} para rever` : 'Partida sem erros'}</h2><p>${esc(frase)}</p></div>
    ${momentos ? '<button class="forte" data-acao="prox-erro">Começar</button>' : ''}</div>`;
}
// Na posição inicial aparece o resumo completo. Durante os lances ficam o gráfico e a lista, sem precisar rolar.
function htmlResumo(v) {
  const noGrafico = caminho(agora()).filter((x) => v.L.includes(x)).pop(), n = v.L.length - 1, i = v.L.indexOf(noGrafico), B = v.cont[1], P = v.cont[-1], pt = v.v.map((y, k) => `${(400 * k / n).toFixed(1)},${(86 - 84 * y).toFixed(1)}`);
  const pr = (c) => (c.precisao === null ? '–' : c.precisao.toFixed(1).replace('.', ',')), nm = nomes();
  const marcas = v.L.map((x, k) => (x.cl && 'buimeg'.includes(x.cl) ? `<path d="M${400 * k / n} ${86 - 84 * v.v[k]}h0" stroke="${SELO[x.cl][0]}" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : '')).join('');
  const tipos = Object.keys(TIPO).filter((k) => B[k] || P[k] || 'bieg'.includes(k)), tc = S.a.arv.cab?.TimeControl;
  const nv = [B, P].map((q) => nivelPartida(q.decisoes, tc)), conta = (k, q) => `<td class="${q[k] ? '' : 'zero'}" style="--cor:${SELO[k][0]}">${q[k]}</td>`;
  return `${agora().pai ? '' : htmlAbertura(v)}<div class="area-grafico"><svg class="grafico" id="grafico" viewBox="0 0 400 88" preserveAspectRatio="none" role="img" aria-label="Vantagem das brancas ao longo da partida. Clique para ir ao lance."><polygon points="0,88 ${pt.join(' ')} 400,88" fill="#F1F3F5"/><line x1="0" x2="400" y1="44" y2="44" stroke="#8A9099" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>${marcas}${i >= 0 ? `<line x1="${400 * i / n}" x2="${400 * i / n}" y1="0" y2="88" stroke="#1C7ED6" stroke-width="2.5" vector-effect="non-scaling-stroke"/>` : ''}</svg>
    <div class="cursor-grafico" hidden><i></i></div><div class="dado-grafico" hidden></div></div>
    ${agora().pai ? '' : `<table class="rv-tabela">
      <thead><tr><td></td><th scope="col">${esc(nm[1])}</th><td></td><th scope="col">${esc(nm[-1])}</th></tr>
      <tr class="rv-precisao"><th scope="row">Precisão</th><td><b>${pr(B)}</b></td><td></td><td><b class="p">${pr(P)}</b></td></tr>
      ${nv[0] || nv[1] ? `<tr class="rv-nivel" title="Escala do Lidraughts. Erro médio de ${MODELO_PARTIDA.mae} pontos."><th scope="row">Desempenho</th><td>${nv[0] ? '≈ ' + nv[0] : '–'}</td><td></td><td>${nv[1] ? '≈ ' + nv[1] : '–'}</td></tr>` : ''}</thead>
      <tbody>${tipos.map((k) => `<tr><th scope="row">${TIPO[k]}</th>${conta(k, B)}<td>${selo(k)}</td>${conta(k, P)}</tr>`).join('')}</tbody></table>
    ${v.meus ? `<div class="botoes"><button data-acao="treina-meus">Treinar meus erros (${v.meus})</button></div>` : ''}`}`;
}
// Curva de exemplo no topo do cartão: mostra o que a revisão vai entregar.
const CENA = `<div class="cena" aria-hidden="true"><svg viewBox="0 0 400 100" preserveAspectRatio="none"><path d="M0 56C28 54 38 48 62 47S104 66 128 64S164 33 192 32S226 22 248 26S282 78 306 76S344 46 362 36S386 18 400 16V100H0Z"/></svg>${[['t', 15.5, 47], ['i', 32, 64], ['b', 48, 32], ['g', 76.5, 76], ['u', 90.5, 36]].map(([k, x, y]) => `<i style="left:${x}%;top:${y}%">${selo(k)}</i>`).join('')}</div>`;
function htmlAndou(r) {
  const n = Math.max(1, r.total - 1), x = (k) => (400 * k / n).toFixed(1), y = (v) => (100 - 96 * v - 2).toFixed(1), u = r.v.length - 1;
  return `<div class="cena viva"><svg viewBox="0 0 400 100" preserveAspectRatio="none">${u > 0 ? `<path d="M0 100L${r.v.map((v, k) => x(k) + ' ' + y(v)).join('L')}L${x(u)} 100Z"/>` : ''}</svg>${u > 0 ? `<b style="left:${100 * u / n}%;top:${y(r.v[u])}%"></b>` : ''}</div>
    <div class="andou"><output>${Math.round(100 * r.i / r.total)}%</output><div><h2>Revisando a partida</h2><p id="falta">Lance ${Math.min(r.i, n)} de ${n}, ${r.espera ? (fundo.partida() ? 'esperando a Soberana jogar' : 'na fila') : `faltam cerca de ${duracao(r.total - r.i, cfg.revisao)}`}</p></div></div><progress max="${r.total}" value="${r.i}" aria-label="Andamento da revisão"></progress>`;
}
function htmlRelatorio(a) {
  const r = S.rev, v = S.a.resumo, c = a.cab;
  if (r) return `<div class="cartao revisar"><div id="andou">${htmlAndou(r)}</div><button class="grande" data-acao="rev-para">Parar</button></div>`;
  if (v) return htmlTreinador() + `<div class="cartao ${agora().pai ? 'faixa-grafico' : 'resumo'}">${htmlResumo(v)}</div>`;
  const n = caminho(ultimo(a.raiz)).length, tem = n > 1, lado = (k, nome) => `<span><i class="disco ${k}"></i><b>${esc(nome)}</b></span>`;
  return `<div class="cartao revisar">${CENA}<h2>Revisar a partida inteira</h2>
    <p>A Soberana confere cada lance, marca os erros e os grandes momentos e explica o que era melhor.</p>
    ${tem ? `<div class="quem">${lado('', c.White || 'Brancas')}${lado('p', c.Black || 'Pretas')}<small>${Math.ceil((n - 1) / 2)} lances</small></div>
    <div class="ritmos" role="group" aria-label="Quanto a Soberana pensa em cada lance">${RITMOS.map(([ms, t]) => `<button data-revisao="${ms}" aria-pressed="${ms === cfg.revisao}" title="${String(ms / 1000).replace('.', ',')} s por lance"><b>${t}</b><span>${duracao(n, ms)}</span></button>`).join('')}</div>
    <button class="forte grande" data-acao="revisa">Revisar partida</button>` : '<p class="falta-partida">Abra uma partida ou faça alguns lances para começar.</p><div class="botoes"><button data-acao="abre">Abrir PDN</button><button data-acao="cola">Colar partida</button><button data-aba="busca">Buscar partida</button></div>'}</div>`;
}
function setasRevisao(n) {
  if (S.tenta) return [];
  const t = testando(n), viva = t?.pv && Regras.acha(n.pos, t.pv[0]);
  if (viva) return [{ cam: viva.cam, motor: true, cor: '#1C5FC4', larg: 20, op: .46 }];
  if (!n.rv || !n.rv.ruim) return [];
  const s = [], m = Regras.acha(n.pai.pos, n.rv.melhor[0]), r = n.rv.resposta[0] && Regras.acha(n.pos, n.rv.resposta[0]);
  if (m) s.push({ cam: m.cam, cor: '#4E9A35', larg: 18, op: .85 });
  if (r) s.push({ cam: r.cam, cor: '#D6383D', larg: 16, op: .8 });
  return s;
}
const ACAO_REVISAO = {
  'rv-explica': iniciaExplicacao,
  'rv-entendi': encerraExplicacao,
  'rv-passo': () => passoExplicacao(1),
  'rv-anterior': () => passoExplicacao(-1),
  'rv-play': tocaExplicacao,
  revisa() { const a = S.a.arv; revisa(a, a.cab.White === 'Você' ? 1 : a.cab.Black === 'Você' ? -1 : 0); },
  'rev-para'() { fundo.para(S.rev); },
  'prox-erro'() {
    const L = S.a.resumo.L, aqui = S.tenta ? S.tenta.de.filhos[0] : caminho(agora()).filter((x) => L.includes(x)).pop(), e = L.findIndex((n, k) => 'buimeg'.includes(n.cl) && k > L.indexOf(aqui));
    S.tenta = null; if (e < 1) { pinta(); return avisa('Não há mais momentos adiante.'); }
    vai(L[e]);
  },
  'rv-tenta': tentaDeNovo, 'rv-segue': continuacao,
  'rv-mostra'() { const T = S.tenta, m = Regras.acha(T.de.pos, T.certo); T.feito = true; T.msg = ['', `O melhor era ${T.certo}.`]; T.confere = true; vai(joga(T.de, m)).then(() => { T.confere = false; }); },
  'rv-sai'() { const d = S.tenta.de; S.tenta = null; vai(d.filhos[0]); },
  'rv-volta'() { const L = S.a.resumo.L; S.tenta = null; vai(caminho(agora()).filter((x) => L.includes(x)).pop()); },
  'rv-melhor'() { const n = agora(), m = Regras.acha(n.pai.pos, n.rv.melhor[0]), p = n.pai; if (!m) return; S.a.arv.atual = p; vai(joga(p, m)); },
  'treina-meus'() { troca('puzzles'); abreTema('meus'); },
};

function indiceGrafico(svg, x, lista) {
  const b = svg.getBoundingClientRect();
  return Math.round(Math.max(0, Math.min(1, (x - b.left) / b.width)) * (lista.length - 1));
}
document.addEventListener('pointermove', e => {
  const svg = e.target.closest('#grafico');
  if (!svg || !S.a.resumo) return;
  const v = S.a.resumo;
  const i = indiceGrafico(svg, e.clientX, v.L), n = v.L[i], area = svg.parentElement;
  const cursor = $('.cursor-grafico', area), dica = $('.dado-grafico', area);
  if (!dica.hidden && dica.dataset.indice === String(i)) return;
  dica.hidden = cursor.hidden = false;
  dica.dataset.indice = i;
  const x = i / (v.L.length - 1) * svg.clientWidth;
  cursor.style.left = x + 'px';
  $('i', cursor).style.top = (86 - 84 * v.v[i]) / 88 * 100 + '%';
  const k = i - 1 + Number(v.L[0].pos.vez < 0);
  const lance = i ? (1 + (k >> 1)) + (k%2 ? '… ' : '. ') + n.txt : 'Posição inicial';
  dica.innerHTML = `<strong>${lance}</strong> ${n.rv ? TIPO[n.rv.tipo] : ''} <b>${fmt(v.notas[i], n.pos)}</b>`;
  dica.style.left = Math.max(0, Math.min(x - dica.offsetWidth / 2, svg.clientWidth - dica.offsetWidth)) + 'px';
});
document.addEventListener('pointerout', e => {
  const svg = e.target.closest('#grafico');
  if (svg && !svg.contains(e.relatedTarget)) {
    for (const item of svg.parentElement.querySelectorAll('div')) item.hidden = true;
  }
});
