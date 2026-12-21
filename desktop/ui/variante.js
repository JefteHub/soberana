'use strict';
// Lance testado durante a revisão: a Soberana calcula na frente da pessoa e depois classifica, com a mesma régua da partida.
const emVariante = () => emRevisao() && !S.tenta && !!agora().pai && !S.a.resumo.L.includes(agora());
const testando = (n) => (S.teste && S.teste.n === n ? S.teste : null);

async function avaliaVariante(n) {
  if (n.rv || !motor.ligado) { S.teste = null; motor.para(); return pintaMotor(); }
  const c = S.a, an = c.resumo.an, t = S.teste = { n, t0: Date.now(), ms: Math.max(900, cfg.revisao) };
  const vale = () => S.teste === t && S.a === c && c.resumo?.an === an && emVariante() && agora() === n;
  pintaTeste(); pintaMotor();
  await daVezDaPartida(); if (!vale()) return;
  let ult = 0;
  const calcula = async (no, aoInfo) => {
    if (an.has(no)) return an.get(no);
    const b = await motor.busca(posUci(c.arv, no), { ms: aoInfo ? t.ms : Math.max(300, cfg.revisao), multi: 3, aoInfo });
    if (!b || !b.linhas[0]) return null;
    const pronta = guardadas.acha(c.arv, no, 3), linhas = pronta && pronta.linhas[0].d > b.linhas[0].d ? pronta.linhas : b.linhas;
    const r = { cp: linhas[0].cp, l: linhas.filter((x) => x?.d === linhas[0].d) };
    an.set(no, r); return r;
  };
  const x = await calcula(n.pai); // a posição anterior já vem da revisão, a não ser numa variante nova
  if (!x || !vale()) return;
  t.t0 = Date.now();
  const fim = acabou(n);
  const y = fim ? { cp: fim.vence * 21000 } : await calcula(n, (b) => {
    const l = b.linhas[0];
    if (!l || !vale() || Date.now() - ult < 90) return;
    ult = Date.now(); t.d = l.d; t.pv = l.pv.slice(0, 6);
    if (l.d >= 8) n.cp = t.cp = l.cp;
    pintaTeste(); if (!tab.animando) pintaMotor();
  });
  if (!y || !vale()) return;
  if (!fim || an.get(n) !== y) an.set(n, y);
  n.cp = y.cp;
  const p = n.pai.rv, livro = livroDe(c.arv, n);
  julga(n, x, y, p ? Math.max(0, p.A - p.B) : 0, livro);
  S.teste = null; guardaAnalise();
  while (tab.animando && agora() === n) await espera(20);
  if (agora() !== n || S.a !== c || !emVariante()) return;
  tab.marcaLance(n.cl); pintaTeste();
  const lista = $('.partida .cresce'); if (lista) { lista.innerHTML = htmlLances(c.arv); centralizaLance(); }
  pintaMotor();
}
// Troca só o cartão da fala, para não atrapalhar quem está arrastando uma peça ou lendo a lista.
function pintaTeste() {
  const e = $('#painel .treino'); if (e && emVariante()) e.outerHTML = htmlVariante(agora());
}
function htmlVariante(n) {
  const volta = '<button class="forte" data-acao="rv-volta">Voltar à partida</button>';
  if (n.rv) return `<div class="cartao treino t-${n.rv.tipo}">${htmlFala(n)}
    <div class="botoes">${volta}<button data-acao="rv-explica">Explicar</button>${n.rv.melhor[0] !== n.txt ? '<button data-acao="rv-melhor">Ver o melhor</button>' : ''}${n.rv.ruim && n.rv.resposta.length ? '<button data-acao="rv-segue">Continuação</button>' : ''}</div></div>`;
  if (!motor.ligado) return `<div class="cartao treino"><div class="veredito"><div><b>${verLance(n.txt)}</b></div></div><p>Ligue a engine para avaliar este lance.</p><div class="botoes">${volta}</div></div>`;
  // Mesmo desenho do veredito: quando a conta termina, só trocam o símbolo, a cor e o texto.
  const t = testando(n), feito = t?.d ? Math.min(1, (Date.now() - t.t0) / t.ms) : 0;
  return `<div class="cartao treino calculando" aria-busy="true"><div class="veredito"><i class="gira" aria-hidden="true"></i><div><b>${verLance(n.txt)}</b><span>${t?.d ? `calculando, profundidade ${t.d}` : 'calculando'}</span></div><output>${t?.cp == null ? '' : fmt(t.cp, n.pos)}</output></div>
    <p class="linha-viva">${t?.pv ? t.pv.map((m) => `<span>${esc(verLance(m))}</span>`).join('') : '&nbsp;'}</p>
    <div class="botoes">${volta}</div><i class="andamento" style="transform:scaleX(${feito.toFixed(3)})"></i></div>`;
}
