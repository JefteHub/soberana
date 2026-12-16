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
