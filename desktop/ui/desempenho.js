'use strict';
const tecnicasPerfil = ['abertura','meio','final','fpedras','fdamas','s1','s2','s3','coroa','tripla','caca','tras','dama'];
function miniPerfil(z) {
  const antes = Regras.deFen(z.f), m = Regras.acha(antes,z.u), p = Regras.aplica(antes,m);
  const coordenadas = s=>Regras.RC[s].map(v=>p.vez===1?v:7-v).reverse();
  const casas = p.p.map((v,s)=>{
    const [x,y] = coordenadas(s), cor = v>0?'white':'black';
    return `<rect x="${x}" y="${y}" width="1" height="1" fill="${m.cam.includes(s)?'#94ae60':'var(--escura)'}"/>` +
      (v?`<circle cx="${x+.5}" cy="${y+.5}" r=".39" fill="${cor}"/>`:'') +
      (Math.abs(v)===2?`<circle cx="${x+.5}" cy="${y+.5}" r=".23" fill="none" stroke="${v>0?'black':'white'}" stroke-width=".08"/>`:'');
  });
  return `<svg viewBox="0 0 8 8" aria-hidden="true">${casas.join('')}</svg>`;
}
function radarPerfil(temas) {
  const l = temas.filter(t=>t.n>=5);
  if (l.length<3) return '';
  const ponto = (i,r)=>[280+r*Math.sin(2*Math.PI*i/l.length),165-r*Math.cos(2*Math.PI*i/l.length)];
  const pol = f=>l.map((t,i)=>ponto(i,f(t))).join(' ');
  return `<svg class="pf-radar" viewBox="0 0 560 330" role="img" aria-label="Percentual de acertos por tema, de zero no centro a cem na borda">
    ${[30,60,90,120].map(r=>`<polygon points="${pol(()=>r)}" fill="none" stroke="var(--linha)"/>`).join('')}
    ${l.map((t,i)=>`<line x1="280" y1="165" x2="${ponto(i,120)[0]}" y2="${ponto(i,120)[1]}" stroke="var(--linha)"/>`).join('')}
    <polygon points="${pol(t=>1.2*t.pc)}" fill="#4dabf730" stroke="var(--azul-c)" stroke-width="2"/>
    ${l.map((t,i)=>{
      const [x,y] = ponto(i,137), [a,b] = ponto(i,1.2*t.pc);
      return `<circle cx="${a}" cy="${b}" r="4" fill="var(--azul-c)"><title>${t.nome} · ${t.pc}%</title></circle>
        <text x="${x}" y="${y+4}" text-anchor="${Math.abs(x-280)<9?'middle':x>280?'start':'end'}" fill="var(--texto)" font-size="12">${t.nome}</text>`;
    }).join('')}</svg>`;
}
function painelTreino(P, amostra, jogador) {
  const pessoal = !amostra;
  if (pessoal) {
    const datas = dado('datasPuzzles') || {};
    amostra = S.banco.filter(z=>prog.feitos[idP(z)]).map(z=>({z,ok:prog.feitos[idP(z)]===1,data:datas[idP(z)]||0}));
  }
  amostra.sort((a,b)=>b.data-a.data);
  P.scrollTop = 0;
  P.innerHTML = `<div class="perfil"><header><button id="pf-voltar">‹ Perfil</button>
    <h1>${pessoal?'Meu treino':esc(jogador)}</h1><select aria-label="Período" id="pf-periodo">
    <option value="0">Todo o período</option>${[7,30,90,365].map(n=>`<option value="${n}">${n} dias</option>`).join('')}</select></header>
    <div class="pf-painel"><nav>${['Visão geral','Para melhorar','Pontos fortes','Histórico','Rever posições'].map((t,i)=>`<button data-painel="${i}">${t}</button>`).join('')}</nav><section id="pf-dados"></section></div></div>`;
  $('#pf-voltar').onclick = ()=>paginaPerfil(P);
  const periodo = $('#pf-periodo'), dados = $('#pf-dados');
  let guia = 0, tema = '', quantidade = 12;
  function desenha() {
    const inicio = +periodo.value ? Date.now()-86400000*periodo.value : 0;
    const l = amostra.filter(a=>a.data>=inicio), acertos = l.filter(a=>a.ok).length;
    const temas = tecnicasPerfil.map(k=>{
      const itens = l.filter(a=>a.z.t.includes(k)), n = itens.length, certos = itens.filter(a=>a.ok).length;
      return {k,n,certos,pc:Math.round(100*certos/n),nome:TEMAS[k][1],desc:TEMAS[k][2]};
    }).filter(t=>t.n);
    for (const b of $$('[data-painel]')) b.setAttribute('aria-pressed',+b.dataset.painel===guia);
    const texto = pessoal ? 'Última tentativa de cada puzzle. Usar uma dica conta como tentativa com ajuda.' :
      'Posições catalogadas nas partidas selecionadas. A taxa mede coincidência com o primeiro lance da solução. Outras jogadas podem vencer.';
    dados.innerHTML = `<h2>${esc($('[data-painel="'+guia+'"]').textContent)}</h2><p>${texto}</p>`;
    if (!l.length) {
      dados.innerHTML += '<p>Nenhuma posição neste período. O progresso antigo sem data aparece em “Todo o período”.</p>' +
        (pessoal?'<button data-aba="puzzles">Abrir puzzles</button>':'');
      return;
    }
    if (guia>=3) {
      const itens = l.filter(a=>(guia===3||!a.ok)&&(!tema||a.z.t.includes(tema)));
      if (tema) dados.innerHTML += `<button data-todos>Mostrar todos · ${esc(TEMAS[tema][1])} ×</button>`;
      dados.innerHTML += `<div class="pf-mini">${itens.slice(0,quantidade).map(({z,ok,data},i)=>`<button data-tentar="${i}">${miniPerfil(z)}<b>${ok?(pessoal?'De primeira':'Coincidiu'):'Rever'}</b><span>${data?new Date(data).toLocaleDateString('pt-BR'):'Sem data'}</span></button>`).join('')}</div>` +
        (!itens.length?'<p>Nenhuma posição para rever.</p>':itens.length>quantidade?'<button data-ver-mais>Mostrar mais</button>':'');
      for (const b of $$('[data-tentar]',dados)) b.onclick = ()=>{
        if (!S.j?.pensando) motor.para();
        S.aba='puzzles'; dado('aba',S.aba); S.temas=false; S.vivo=S.dica=null;
        cfg.tp='todos'; abrePuzzle(itens[+b.dataset.tentar].z);
      };
      return;
    }
    if (!guia) dados.innerHTML += `<div class="pf-indices"><div><b>${num(l.length)}</b>Posições</div>
      <div><b>${num(acertos)}</b>${pessoal?'De primeira':'Coincidiram'}</div>
      <div><b>${Math.round(100*acertos/l.length)}%</b>${pessoal?'Acertos':'Coincidência'}</div>
      <button data-rever=""><b>${num(l.length-acertos)}</b>Rever →</button></div>${radarPerfil(temas)}`;
    const taxa = acertos/l.length;
    const grupos = temas.filter(t=>!guia || (t.n>=5 && (guia===1?t.certos/t.n<taxa:t.certos/t.n>taxa)));
    if (guia) grupos.sort((a,b)=>(guia===1?1:-1)*(a.pc-b.pc));
    dados.innerHTML += '<p>Um puzzle pode ter vários temas. A comparação usa sua média neste período e exige ao menos 5 posições por tema.</p>'.replace('sua média',pessoal?'sua média':'a média do jogador') +
      (grupos.length ? grupos.map(t=>`<button class="pf-metrica" data-rever="${t.k}"><div><b>${esc(t.nome)}</b><p>${esc(t.desc)}</p></div><span>${t.certos} / ${t.n}</span>
      <strong>${t.n<5?'Poucos dados':t.pc+'%'}</strong><em>Rever ${t.n-t.certos} →</em></button>`).join('') : '<p>Nenhum tema atende a esses critérios ainda.</p>');
  }
  $('.pf-painel').onclick = e=>{
    const d = e.target.closest('button')?.dataset;
    if (!d || d.tentar!==undefined || d.aba) return;
    if (d.verMais!==undefined) quantidade+=12;
    else { quantidade=12; tema=d.rever||''; guia=d.painel!==undefined?+d.painel:4; }
    desenha();
  };
  periodo.onchange = desenha;
  desenha();
}

// ---------- aba Meu treino ----------
// Ponto de partida: a página de estatísticas de puzzles do chess.com. Números no alto, evolução,
// o que treinar agora, todos os temas e os últimos puzzles.
const TEMAS_FORA = new Set(['todos', 'meus', 'batido', 'fortes']);
const treinoVista = { dias: 30, lista: 'todos', quantos: 18 };
function amostraTreino() {
  const datas = dado('datasPuzzles') || {}, hist = dado('histTreino') || [];
  return { itens: S.banco.filter(z=>prog.feitos[idP(z)]).map(z=>({z,ok:prog.feitos[idP(z)]===1,data:datas[idP(z)]||0})).sort((a,b)=>b.data-a.data), hist };
}
function graficoTreino(hist, inicio) {
  const h = hist.filter(x=>x[0]>=inicio);
  if (h.length < 2) return `<div class="tr-vazio"><b>A evolução aparece aqui</b><span>Cada puzzle resolvido daqui em diante marca um ponto no gráfico.</span></div>`;
  const W = 640, H = 190, e = 34, t0 = h[0][0], t1 = h.at(-1)[0] || t0 + 1, ps = h.map(x=>x[2]);
  let lo = Math.min(...ps), hi = Math.max(...ps); if (hi - lo < 40) { lo -= 20; hi += 20; }
  const X = t=>e + (W - e - 8) * (t1 === t0 ? 1 : (t - t0) / (t1 - t0)), Y = v=>10 + (H - 30) * (1 - (v - lo) / (hi - lo));
  const linha = h.map((x,i)=>`${i?'L':'M'}${X(x[0]).toFixed(1)} ${Y(x[2]).toFixed(1)}`).join('');
  const marcas = [lo, (lo + hi) / 2, hi].map(v=>Math.round(v));
  const dia = t=>new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  return `<svg class="tr-linha" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pontos em puzzles de ${ps[0]} para ${ps.at(-1)}">
    ${marcas.map(v=>`<line x1="${e}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--linha)"/><text x="${e-6}" y="${Y(v)+4}" text-anchor="end">${v}</text>`).join('')}
    <path d="${linha}L${X(t1)} ${H-20}L${X(t0)} ${H-20}Z" fill="#4dabf718"/><path d="${linha}" fill="none" stroke="var(--azul-c)" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="${X(t1)}" cy="${Y(ps.at(-1))}" r="4" fill="var(--azul-c)"/>
    <text x="${e}" y="${H-4}">${dia(t0)}</text><text x="${W}" y="${H-4}" text-anchor="end">${dia(t1)}</text></svg>`;
}
function paginaTreino(P) {
  const { itens, hist } = amostraTreino(), v = treinoVista;
  const inicio = v.dias ? Date.now() - 86400000 * v.dias : 0;
  const l = v.dias ? itens.filter(a=>a.data>=inicio) : itens, certos = l.filter(a=>a.ok).length;
  const h = hist.filter(x=>x[0]>=inicio), delta = h.length ? Math.round(prog.elo) - (hist[hist.indexOf(h[0])-1]?.[2] ?? h[0][2]) : 0;
  const temas = Object.keys(TEMAS).filter(k=>!TEMAS_FORA.has(k)).map(k=>{
    const t = l.filter(a=>a.z.t.includes(k)), ok = t.filter(a=>a.ok).length;
    return { k, n: t.length, ok, pc: t.length ? Math.round(100 * ok / t.length) : 0 };
  }).filter(t=>t.n);
  const fracos = temas.filter(t=>t.n >= 5).sort((a,b)=>a.pc-b.pc).slice(0,3);
  const icone = k=>`<svg viewBox="0 0 48 48" aria-hidden="true">${TEMAS[k][3]}</svg>`;
  const barra = t=>`<i class="tr-barra" style="--p:${t.pc}%"></i>`;
  const lista = v.lista === 'erros' ? l.filter(a=>!a.ok) : l;
  const periodos = [[7,'7 dias'],[30,'30 dias'],[90,'90 dias'],[365,'1 ano'],[0,'Tudo']];
  P.scrollTop = 0;
  P.innerHTML = `<div class="treino-pg">
    <header><h1>Meu treino</h1><div class="escolha" role="group" aria-label="Período">${periodos.map(([d,t])=>`<button data-tr-dias="${d}" aria-pressed="${v.dias===d}">${t}</button>`).join('')}</div>
      <button class="forte" data-aba="puzzles">Resolver puzzles</button></header>
    <div class="tr-numeros">
      <div><span>Pontos em puzzles</span><b>${Math.round(prog.elo)}</b>${delta ? `<em class="${delta>0?'sobe':'desce'}">${delta>0?'+':''}${delta} no período</em>` : '<em>sem mudança no período</em>'}</div>
      <div><span>Puzzles feitos</span><b>${num(l.length)}</b><em>${v.dias ? 'neste período' : 'desde o começo'}</em></div>
      <div><span>Acertos de primeira</span><b>${l.length ? Math.round(100 * certos / l.length) + '%' : '–'}</b><em>${num(certos)} de ${num(l.length)}</em></div>
      <div><span>Melhor sequência</span><b>${prog.recorde}</b><em>agora: ${prog.seq} seguidos</em></div>
    </div>
    <div class="tr-meio">
      <section><h2>Evolução</h2>${graficoTreino(hist, inicio)}</section>
      <section><h2>Treinar agora</h2>${fracos.length ? `<p>Os temas em que você mais erra${v.dias ? ' neste período' : ''}.</p>` + fracos.map(t=>`<button class="tr-fraco" data-tr-tema="${t.k}">${icone(t.k)}<div><b>${esc(TEMAS[t.k][1])}</b>${barra(t)}</div><strong>${t.pc}%</strong></button>`).join('')
        : `<p>Resolva pelo menos 5 puzzles de um tema para ver aqui onde treinar.</p><button class="forte" data-aba="puzzles">Abrir puzzles</button>`}</section>
    </div>
    ${temas.length ? `<section class="tr-temas"><h2>Por tema</h2><div class="tr-cab"><span>Tema</span><span>Acertos de primeira</span><span>Feitos</span><span></span></div>
      ${temas.sort((a,b)=>b.n-a.n).map(t=>`<div class="tr-tema">${icone(t.k)}<div><b>${esc(TEMAS[t.k][1])}</b><small>${esc(TEMAS[t.k][2])}</small></div>
        <div class="tr-taxa">${barra(t)}<span>${t.n<5?'poucos':t.pc+'%'}</span></div><span>${t.ok} / ${t.n}</span><button data-tr-tema="${t.k}">Treinar</button></div>`).join('')}</section>` : ''}
    <section class="tr-recentes"><header><h2>Últimos puzzles</h2><div class="escolha" role="group" aria-label="Mostrar">
      <button data-tr-lista="todos" aria-pressed="${v.lista==='todos'}">Todos</button><button data-tr-lista="erros" aria-pressed="${v.lista==='erros'}">Errados</button></div></header>
      ${lista.length ? `<div class="pf-mini">${lista.slice(0,v.quantos).map(({z,ok,data},i)=>`<button data-tr-rever="${i}" title="Tentar de novo">${miniPerfil(z)}<b class="${ok?'certo':'errado'}">${ok?'De primeira':'Errou'}</b><span>${data?new Date(data).toLocaleDateString('pt-BR'):'Sem data'}</span></button>`).join('')}</div>${lista.length>v.quantos?'<button class="tr-mais" data-tr-mais>Mostrar mais</button>':''}`
        : `<p>${l.length ? 'Nenhum erro neste período. Bom trabalho.' : 'Nenhum puzzle neste período.'}</p>`}
    </section></div>`;
  P.onclick = e=>{
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.trDias !== undefined) { v.dias = +d.trDias; v.quantos = 18; paginaTreino(P); }
    else if (d.trLista) { v.lista = d.trLista; v.quantos = 18; paginaTreino(P); }
    else if (d.trMais !== undefined) { v.quantos += 18; paginaTreino(P); }
    else if (d.trTema) { troca('puzzles'); abreTema(d.trTema); }
    else if (d.trRever !== undefined) {
      if (!S.j?.pensando) motor.para();
      S.aba = 'puzzles'; dado('aba', S.aba); S.temas = false; S.vivo = S.dica = null;
      cfg.tp = 'todos'; abrePuzzle(lista[+d.trRever].z);
    }
  };
}
