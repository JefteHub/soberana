'use strict';
// Cada perfil considera uma única fonte. Apelidos iguais em sites diferentes não identificam a mesma pessoa.
const perfil = { fonte: 'L', nome: '', limite: 100, cor: 0 };
// Em posição montada as pretas podem começar; o número segue quem tem a vez.
function numeroLance(x, ply) {
  const pretas = (x.c[11] && Regras.deFen(x.c[11]).vez !== 1 ? 1 : 0) + ply;
  return (1+Math.floor(pretas/2)) + (pretas%2 ? '...' : '.');
}
const lidPerfil = { nome: '', fichas: new Map() }; // nome = busca em andamento
async function paginaPerfil(P) {
  P.innerHTML = '<div class="carregando">Abrindo partidas locais…</div>';
  try { await abreBancoLocal(); }
  catch {
    if (S.aba === 'perfil') {
      P.innerHTML = '<div class="carregando">Não foi possível abrir as partidas. <button>Tentar novamente</button></div>';
      $('button',P).onclick = ()=>paginaPerfil(P);
    }
    return;
  }
  if (S.aba !== 'perfil') return;
  juntaPartidas();
  P.innerHTML = `<div class="perfil">
    <header><h1>Perfil de jogo</h1></header>
    <form id="pf-form">
      <label>Origem<select id="pf-fonte">${['L','I','M'].map(k=>`<option value="${k}">${esc(k==='M'?'Minhas partidas':FONTE[k])}</option>`).join('')}</select></label>
      <label>Jogador<input id="pf-nome" list="pf-nomes" autocomplete="off" spellcheck="false" maxlength="60" placeholder="Apelido" required></label>
      <datalist id="pf-nomes"></datalist>
      <label>Partidas recentes<select id="pf-limite">${[25,50,100,250,500,1000].map(n=>`<option>${n}</option>`).join('')}<option value="0">Todas</option>${''}</select></label>
      <label>Cor<select id="pf-cor"><option value="0">Ambas</option><option value="1">Brancas</option><option value="2">Pretas</option></select></label>
      <button class="forte">Ver perfil</button>
    </form>
    <div class="linha"><p id="pf-dica"></p><button type="button" id="pf-para" hidden>Parar</button></div>
    <div id="pf-saida" aria-live="polite"></div>
  </div>`;
  const fonte = $('#pf-fonte'), nome = $('#pf-nome'), limite = $('#pf-limite'), cor = $('#pf-cor'), saida = $('#pf-saida');
  fonte.value = perfil.fonte; nome.value = perfil.nome; limite.value = perfil.limite; cor.value = perfil.cor;
  let jogos, aberta = '';
  const dica = t=>{ $('#pf-dica').textContent = t; };
  const aqui = ()=>S.aba==='perfil' && saida.isConnected;
  const vivo = ()=>lidPerfil.nome && lidPerfil.nome===nome.value.trim().toLowerCase() && fonte.value==='L';
  const ficha = ()=>{
    const j = fonte.value==='L' && lidPerfil.fichas.get(nome.value.trim().toLowerCase());
    return j && j.jogos ? `<p>${num(j.pontos)}${j.provisorio?' provisórios':''} pontos · ${num(j.jogos)} partidas no Lidraughts</p>` : '';
  };
  // Redesenha com as partidas novas sem tirar a pessoa do ponto em que ela estava.
  function renova(k) {
    if (!aqui() || fonte.value!=='L' || nome.value.trim().toLowerCase()!==k) return;
    const pos = ['.pf-grade section:nth-child(1)','.pf-grade section:nth-child(2)','#pf-partidas'].map(s=>[s,$(s)?.scrollTop||0]), topo = P.scrollTop;
    jogos = S.b.todas.filter(x=>x.c[0][0]==='L');
    analisar();
    for (const [s,t] of pos) if ($(s)) $(s).scrollTop = t;
    P.scrollTop = topo;
  }
  async function buscar() {
    const digitado = nome.value.trim(), k = digitado.toLowerCase();
    if (fonte.value!=='L' || !digitado) return analisar();
    if (!lid.valido(digitado)) { analisar(); return dica('Este apelido tem caracteres que o Lidraughts não usa.'); }
    if (lidPerfil.nome===k) return analisar();
    lidPerfil.nome = k; aberta = ''; analisar(); dica('Buscando no Lidraughts…'); $('#pf-para').hidden = false;
    let texto = '';
    const quantas = +limite.value;
    try {
      const j = await lid.jogador(digitado);
      lidPerfil.fichas.set(k,j);
      const meta = Math.min(quantas||Infinity, j.jogos);
      if (!j.jogos) texto = j.nome + ' não tem partidas de damas brasileiras no Lidraughts.';
      else {
        if (lidPerfil.nome!==k) return;
        renova(k);
        await lid.traz(digitado, quantas, n=>{
          if (lidPerfil.nome!==k || !aqui()) return;
          renova(k); dica(`Recebendo partidas: ${num(Math.min(n,meta))} de ${num(meta)}. Você já pode ver as que chegaram.`);
        });
        texto = 'Partidas atualizadas. Elas também aparecem na busca avançada.';
      }
    } catch (e) { texto = e.name==='AbortError' ? 'Busca interrompida. As partidas recebidas ficaram guardadas.' : e.message + (saida.querySelector('.pf-resumo') ? ' Mostrando as partidas guardadas neste computador.' : ''); }
    if (lidPerfil.nome!==k) return; // outra busca começou
    lidPerfil.nome = '';
    if (aqui()) { $('#pf-para').hidden = true; renova(k); dica(texto); }
  }
  $('#pf-para').onclick = ()=>lid.para();
  function origem() {
    const local = fonte.value === 'M', nomes = new Map();
    jogos = S.b.todas.filter(x=>x.c[0][0] === fonte.value);
    saida.onclick = null;
    if (!local) for (const x of jogos) for (const n of x.c.slice(1,3)) {
      if (n && !['?', 'Anônimo', '-'].includes(n)) nomes.set(n,(nomes.get(n)||0)+1);
    }
    const principais = [...nomes].sort((a,b)=>b[1]-a[1]).slice(0,250);
    $('#pf-nomes').innerHTML = principais.map(([n])=>`<option value="${esc(n)}"></option>`).join('');
    nome.disabled = local; if (local) nome.value = 'Você';
    dica(fonte.value==='L' ? 'Digite qualquer apelido do Lidraughts. As partidas recebidas ficam guardadas neste computador.' : num(jogos.length) + ' partidas neste computador.');
    if (local || nome.value) return analisar();
    saida.innerHTML = `<section><h2>Escolha um jogador</h2><p>Digite um apelido ou abra um dos perfis com mais partidas.</p>
      <div class="pf-sugestoes">${principais.slice(0,9).map(([n,q])=>`<button type="button" data-pessoa="${esc(n)}">${esc(n)}<span>${num(q)}</span></button>`).join('')}</div>
      ${!principais.length && fonte.value!=='L' ? '<button data-aba="busca">Importar PDN pela busca</button>' : ''}</section>`;
    if (fonte.value==='L') lid.melhores().then(l=>{
      if (!$('.pf-sugestoes',saida) || fonte.value!=='L') return;
      $('section p',saida).textContent = 'Digite um apelido ou abra um dos melhores do Lidraughts em damas brasileiras.';
      $('.pf-sugestoes',saida).innerHTML = l.map(([n,p],i)=>`<button type="button" data-pessoa="${esc(n)}"><span>${i+1}</span><b>${esc(n)}</b><span>${p}</span></button>`).join('');
    }).catch(()=>{});
  }
  function analisar() {
    const apelido = nome.value.trim().toLowerCase(), local = fonte.value === 'M';
    if (!local && !apelido) return;
    Object.assign(perfil,{fonte:fonte.value, nome:nome.value.trim(), limite:+limite.value, cor:+cor.value});
    const lista = [];
    for (const x of jogos) {
      const lado = local ? (x.eu === 1 ? 1 : x.eu === -1 ? 2 : 0) : x.b === apelido ? 1 : x.p === apelido ? 2 : 0;
      if (lado && (!perfil.cor || lado===perfil.cor)) lista.push({x,lado});
    }
    lista.sort((a,b)=>b.x.d-a.x.d);
    if (perfil.limite) lista.length = Math.min(lista.length, perfil.limite);
    if (!lista.length && vivo()) { saida.innerHTML = '<section><h2>Buscando no Lidraughts</h2><p>As primeiras partidas aparecem em alguns segundos.</p></section>'; return; }
    if (!lista.length) {
      saida.innerHTML = '<section><h2>Nenhuma partida encontrada</h2><p>Confira o apelido, a cor e a origem ou importe partidas em PDN.</p><button data-aba="busca">Abrir busca avançada</button></section>';
      return;
    }
    const placar = [0,0,0], linhas = new Map(), falhas = [], ids = new Map();
    for (const [i,{x,lado}] of lista.entries()) {
      const resultado = x.c[5], r = resultado === '' ? -1 : +resultado===lado ? 0 : +resultado===0 ? 1 : 2;
      if (r >= 0) placar[r]++;
      const abertura = aberturaDe(x) || (x.c[11] ? (x.c[11].split(',').length===23 ? 'Abertura sorteada' : 'Posição montada') : decodifica('', x.c[12].slice(0,2)).lances.map(Regras.nota).join(' '));
      if (!linhas.has(abertura)) linhas.set(abertura,[]);
      linhas.get(abertura).push({i,r});
      if (x.c[0][0]==='L') ids.set(x.c[0].slice(1),i);
    }
    // Uma derrota, por si só, não localiza um erro. Só indicar oportunidades documentadas.
    const chances = [];
    for (const z of S.banco) {
      const i = ids.get(z.g), ply = z.prefix.length+1;
      if (i === undefined || lista[i].lado !== 1+ply%2) continue;
      const a = caminho(ultimo(arvoreDe(lista[i].x).raiz));
      if (!a[ply+1] || a[ply].txt!==z.u || Regras.fen(a[ply-1].pos)!==z.f) continue;
      const ok = a[ply+1].txt === z.s[0];
      chances.push({z,ok,data:lista[i].x.d*1000});
      if (!ok) falhas.push({i,ply,lance:a[ply+1].txt,fase:z.t.includes('abertura')?'Abertura':z.t.includes('meio')?'Meio-jogo':'Final'});
    }
    const montada = g=>['Posição montada','Abertura sorteada'].includes(g[0]); // não é escolha do jogador: vai para o fim
    const grupos = [...linhas].sort((a,b)=>montada(a)-montada(b) || b[1].length-a[1].length);
    const resultados = l=>[0,1,2].map(r=>l.filter(x=>x.r===r).length);
    const barra = l=>{
      const [v,e,d] = resultados(l), t = v+e+d || 1;
      return `<i role="img" aria-label="${v} vitórias, ${e} empates, ${d} derrotas" title="${v} vitórias · ${e} empates · ${d} derrotas" style="--v:${100*v/t}%;--e:${100*(v+e)/t}%;--d:${100*(v+e+d)/t}%"></i>`;
    };
    const pontos = l=>{
      const [v,e,d] = resultados(l), t = v+e+d;
      return t<5 ? '<span title="Menos de 5 partidas com resultado">–</span>' : `<span>${Math.round(100*(v+e/2)/t)}%</span>`;
    };
    const fases = ['Abertura','Meio-jogo','Final'].map(f=>[f,falhas.filter(x=>x.fase===f).length]);
    const rotulos = ['Vitórias','Empates','Derrotas'];
    saida.innerHTML = `<section class="pf-resumo"><div><h2>${esc(perfil.nome)}</h2><p>${num(lista.length)} ${lista.length===1?'partida':'partidas'} · ${perfil.cor ? esc(cor.selectedOptions[0].text) : 'Ambas as cores'}</p>${ficha()}</div>
      ${placar.map((n,i)=>`<div><b>${n}</b><p>${rotulos[i]}</p></div>`).join('')}</section>
      <div class="pf-grade"><section><h2>Aberturas mais jogadas</h2><p class="pf-legenda"><span>Vitórias</span><span>Empates</span><span>Derrotas</span></p>
      <div class="pf-cabeca"><span>Abertura</span><span>Resultados</span><span>Partidas</span><span>Pontos</span></div>
      ${grupos.map(([n,l],j)=>`<button data-grupo="${j}"><span>${esc(n)}</span>${barra(l)}<b>${l.length}</b>${pontos(l)}</button>`).join('')}</section>
      <section id="pf-erros"></section></div>
      ${chances.length ? `<section class="pf-golpes"><h2>Golpes para rever</h2><p>Lances diferentes da solução do puzzle. Outra jogada também pode vencer.</p>
      <button id="pf-tecnicas">Ver desempenho por tema →</button>
      ${falhas.length ? '<p>'+fases.map(([f,n])=>f+' '+n).join(' · ')+'</p>' : ''}
      ${falhas.length ? falhas.sort((a,b)=>a.i-b.i).map(({i,ply,lance,fase})=>`<button data-pf-jogo="${i}" data-ply="${ply}"><span>${fase}</span><b>${numeroLance(lista[i].x,ply)} ${esc(lance)}</b><span>Rever →</span></button>`).join('') : '<p>Nenhum lance catalogado nesta amostra.</p>'}</section>` : ''}
      <section id="pf-partidas"></section>`;
    function partidas(j, quantas=50) {
      aberta = j===undefined ? '' : grupos[j][0];
      const [titulo, itens] = j===undefined ? ['Partidas recentes', grupos.flatMap(g=>g[1]).sort((a,b)=>a.i-b.i)] : grupos[j];
      $('#pf-partidas').innerHTML = `<h2>${esc(titulo)}</h2>` + itens.slice(0,quantas).map(({i,r})=>{
        const {x,lado} = lista[i];
        return `<button data-pf-jogo="${i}"><span>${dia(x.d)}</span><b>${esc(x.c[3-lado])}</b><span>${lado===1?'Brancas':'Pretas'}</span><span>${['Vitória','Empate','Derrota'][r]||'Sem resultado'}</span></button>`;
      }).join('') + (itens.length>quantas ? `<button id="pf-mais">Mostrar mais ${Math.min(100,itens.length-quantas)} de ${num(itens.length-quantas)}</button>` : '');
      if ($('#pf-mais')) $('#pf-mais').onclick = e=>{ e.stopPropagation(); const t = $('#pf-partidas').scrollTop; partidas(j, quantas+100); $('#pf-partidas').scrollTop = t; };
    }
    quadroErros($('#pf-erros'), lista, perfil.nome, (i,ply)=>{
      const {x,lado} = lista[i], a = arvoreDe(x);
      a.atual = caminho(ultimo(a.raiz))[ply]; cfg.virado = lado===2; abreAnalise(a);
    });
    const antes = grupos.findIndex(g=>g[0]===aberta);
    partidas(antes<0 ? undefined : antes);
    if ($('#pf-tecnicas')) $('#pf-tecnicas').onclick = ()=>painelTreino(P,chances,perfil.nome);
    saida.onclick = e=>{
      const d = e.target.closest('button')?.dataset;
      if (d?.grupo !== undefined) { partidas(+d.grupo); $('#pf-partidas').scrollIntoView(); }
      if (d?.pfJogo !== undefined) {
        const {x,lado} = lista[+d.pfJogo], a = arvoreDe(x);
        if (d.ply) a.atual = caminho(ultimo(a.raiz))[+d.ply];
        cfg.virado = lado===2; abreAnalise(a);
      }
    };
  }
  fonte.onchange = ()=>{ nome.value=''; origem(); };
  $('#pf-form').onsubmit = e=>{e.preventDefault(); buscar();};
  saida.addEventListener('click', e=>{
    const b = e.target.closest('[data-pessoa]');
    if (b) { nome.value = b.dataset.pessoa; buscar(); }
  });
  let timerNomes;
  nome.oninput = ()=>{
    clearTimeout(timerNomes);
    if (fonte.value!=='L') return;
    timerNomes = setTimeout(async ()=>{
      const t = nome.value.trim(), l = await lid.sugere(t).catch(()=>[]);
      if (!l.length || !aqui() || nome.value.trim()!==t) return;
      $('#pf-nomes').innerHTML = l.map(n=>`<option value="${esc(n)}"></option>`).join('');
    }, 300);
  };
  origem();
  if (lidPerfil.nome) $('#pf-para').hidden = false;
}
