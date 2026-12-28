'use strict';
// Ranking mundial das damas de 64 casas. A lista oficial vem em ranking.txt (ferramentas/gera_ranking.py).
const ranking = { h: null, m: null, data: {}, quem: 'h', busca: '', pais: '', ativos: true, ate: 100, a: null, b: null, ver: null, jogos: null, mostra: 20 };
const TITULO_RK = { IGM: 'Grande mestre internacional', IM: 'Mestre internacional', FM: 'Mestre da federação', CM: 'Candidato a mestre', NM: 'Mestre nacional', WIGM: 'Grande mestre internacional feminina', WIM: 'Mestre internacional feminina', WFM: 'Mestre da federação feminina', WCM: 'Candidata a mestre' };
// Tabela oficial de conversão: até 3 pontos de diferença, 50%; até 10, 51%; e assim por diante. Acima de 735, 100%.
const FAIXAS_RK = [3, 10, 17, 25, 32, 39, 46, 53, 61, 68, 76, 83, 91, 98, 106, 113, 121, 129, 137, 145, 153, 162, 170, 179, 188, 197, 206, 215, 225, 235, 245, 256, 267, 278, 290, 302, 315, 328, 344, 357, 374, 391, 411, 432, 456, 484, 517, 559, 619, 735];
function pontosEsperados(dif) { const i = FAIXAS_RK.findIndex((x) => Math.abs(dif) <= x), p = i < 0 ? 100 : 50 + i; return dif < 0 ? 100 - p : p; }
async function abreRanking() {
  if (ranking.h) return;
  const r = await fetch('ranking.txt'); if (!r.ok) throw Error('Não achei a lista do ranking.');
  const L = { h: [], m: [] }; let k = 'h';
  for (const l of (await r.text()).trim().split('\n')) {
    const c = l.split('\t'); if (l[0] === '#') { k = c[0][1]; ranking.data[k] = c[1]; continue; }
    L[k].push({ nome: c[0], tit: c[1], pais: c[2], r: +c[3], dif: c[4] === '' ? null : +c[4], jogos: +c[5] || 0, ativo: c[6] === 'A', chave: semAcento(c[0]), anos: (c[8] || '').split(',').map(Number), mestre: c[10] || '', quem: k });
  }
  Object.assign(ranking, L);
}
function filtraRanking() {
  const p = semAcento(ranking.busca).split(/\s+/).filter(Boolean), l = []; let pos = 0;
  for (const x of ranking[ranking.quem]) { // a posição é entre os que estão à mostra; só a busca por nome não muda o número
    if ((ranking.ativos && !x.ativo) || (ranking.pais && x.pais !== ranking.pais)) continue;
    pos++; if (p.every((w) => x.chave.includes(w))) l.push([pos, x]);
  }
  return l;
}
// Posição no mundo ou no país. Quem está em atividade é contado só entre os que também estão.
const lugarRanking = (x, pais) => ranking[x.quem].filter((y) => (y.ativo || !x.ativo) && (!pais || y.pais === x.pais)).indexOf(x) + 1;
function comparaRanking() {
  const { a, b } = ranking; if (!a) return '';
  const lado = (x, k) => `<div><b>${esc(x.nome)}</b><span>${x.r}</span><button type="button" data-rk-tira="${k}" aria-label="Tirar ${esc(x.nome)}">Tirar</button></div>`;
  if (!b) return lado(a, 'a') + '<p>Escolha o segundo jogador na lista.</p>';
  const e = pontosEsperados(a.r - b.r);
  return lado(a, 'a') + lado(b, 'b') + `<div class="rk-barra" role="img" aria-label="${e}% a ${100 - e}%"><i style="width:${e}%"></i></div><p class="rk-conta"><strong>${e}%</strong><strong>${100 - e}%</strong></p><p>Em 10 partidas, ${esc(a.nome)} deve fazer ${(e / 10).toLocaleString('pt-BR')} ${e === 10 ? 'ponto' : 'pontos'}. Vitória vale 1 e empate vale meio.</p>`;
}
function linhasRanking() {
  const l = filtraRanking(), q = $('#rk-lista'); if (!q) return;
  const fora = ranking.ativos ? ranking[ranking.quem].filter((x) => !x.ativo && (!ranking.pais || x.pais === ranking.pais) && semAcento(ranking.busca).split(/\s+/).every((w) => x.chave.includes(w))).length : 0;
  q.innerHTML = l.slice(0, ranking.ate).map(([n, x]) => `<button type="button" data-rk="${ranking[ranking.quem].indexOf(x)}" aria-pressed="${x === ranking.a || x === ranking.b}"><span>${n}</span><b>${x.tit ? `<em title="${TITULO_RK[x.tit] || x.tit}">${x.tit}</em>` : ''}${esc(x.nome)}</b><span>${esc(x.pais)}</span><strong>${x.r}</strong><span class="${x.dif > 0 ? 'sobe' : x.dif < 0 ? 'desce' : ''}">${x.dif ? (x.dif > 0 ? '+' : '−') + Math.abs(x.dif) : ''}</span></button>`).join('')
    + (l.length > ranking.ate ? `<button type="button" id="rk-mais">Mostrar mais ${Math.min(200, l.length - ranking.ate)} de ${num(l.length - ranking.ate)}</button>` : '')
    + (!l.length ? '<p>Ninguém com esse nome ou país.</p>' : '') + (fora && l.length < 30 ? `<button type="button" id="rk-todos">Mostrar também ${num(fora)} sem partidas recentes</button>` : '');
  const k = $('#rk-compara'); k.hidden = !ranking.a; k.innerHTML = '<h2>Quem leva vantagem</h2>' + comparaRanking(); k.parentElement.classList.toggle('so', !ranking.a);
}
// ---------- página do jogador ----------
const seloRanking = (x) => (x.tit ? `<em class="rk-selo" title="${TITULO_RK[x.tit] || x.tit}">${x.tit}</em>` : '');
function graficoRating(x) {
  const pts = x.anos.map((r, i) => [2012 + i, r]).filter(([, r]) => r); if (pts.length < 2) return '';
  const rs = pts.map((p) => p[1]), passo = Math.max(...rs) - Math.min(...rs) > 240 ? 100 : 50, y0 = Math.floor((Math.min(...rs) - 10) / passo) * passo, y1 = Math.ceil((Math.max(...rs) + 10) / passo) * passo;
  const a0 = pts[0][0], a1 = pts.at(-1)[0], X = (a) => 52 + (a - a0) / (a1 - a0) * 640, Y = (r) => 190 - (r - y0) / (y1 - y0) * 170; let g = '';
  for (let r = y0; r <= y1; r += passo) g += `<line x1="52" x2="692" y1="${Y(r)}" y2="${Y(r)}"/><text x="42" y="${Y(r) + 4}" text-anchor="end">${r}</text>`;
  const cada = a1 - a0 > 8 ? 2 : 1; for (let a = a1; a >= a0; a -= cada) g += `<text x="${X(a)}" y="214" text-anchor="middle">${a}</text>`;
  return `<section class="rk-cartao rk-evolucao"><h2>Evolução do rating</h2><svg viewBox="0 0 720 222" role="img" aria-label="Rating por ano: ${pts.map(([a, r]) => a + ', ' + r).join('; ')}"><g class="grade">${g}</g><polyline points="${pts.map(([a, r]) => X(a) + ',' + Y(r)).join(' ')}"/>${pts.map(([a, r]) => `<g class="ponto" data-rk-ponto="${a}: ${r}"><rect x="${X(a) - 22}" y="0" width="44" height="200"/><circle cx="${X(a)}" cy="${Y(r)}" r="4"/></g>`).join('')}</svg></section>`;
}
function jogosDoRanking(x) { const k = x.nome.toLowerCase(); return S.b.todas.filter((y) => y.c[0][0] === 'C' && (y.b === k || y.p === k)).sort((a, b) => b.d - a.d); }
const linhaJogoRk = (y, i) => {
  const c = y.c, lado = (n, k) => `<span class="${String(c[5]) === String(k) ? 'venceu' : ''}"><i class="disco ${k === 2 ? 'p' : ''}"></i><b>${esc(n)}</b></span>`;
  return `<button type="button" data-rk-jogo="${i}"><div class="pares-jogo">${lado(c[1], 1)}${lado(c[2], 2)}</div><span>${esc(c[13] || '')}</span><output>${c[5] === '' ? '–' : ['1–1', '2–0', '0–2'][c[5]]}</output><span>${Math.ceil(y.q / 2)}</span><span>${y.d ? new Date(y.d * 1000).getUTCFullYear() : ''}</span></button>`;
};
function resumoJogosRk(x, l) {
  const k = x.nome.toLowerCase(), n = [0, 0, 0], ab = { b: new Map(), p: new Map() };
  for (const y of l) { const eu = y.b === k ? 1 : 2, r = y.c[5]; if (r !== '') n[+r === 0 ? 1 : +r === eu ? 0 : 2]++; const a = aberturaDe(y); if (a) { const m = ab[eu === 1 ? 'b' : 'p']; m.set(a, (m.get(a) || 0) + 1); } }
  const soma = n[0] + n[1] + n[2], lista = (m, t) => { const v = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4); return v.length ? `<div><h3>${t}</h3>${v.map(([a, q]) => `<p><span>${esc(a)}</span><b>${q}</b></p>`).join('')}</div>` : ''; };
  const a = lista(ab.b, 'De brancas') + lista(ab.p, 'De pretas');
  return (soma ? `<section class="rk-cartao"><h2>Resultados</h2><div class="rk-placar" role="img" aria-label="${n[0]} vitórias, ${n[1]} empates, ${n[2]} derrotas">${['v', 'e', 'd'].map((c, i) => n[i] ? `<i class="${c}" style="flex:${n[i]}"></i>` : '').join('')}</div><div class="rk-vde"><span><b>${n[0]}</b> ${n[0] === 1 ? 'vitória' : 'vitórias'}</span><span><b>${n[1]}</b> ${n[1] === 1 ? 'empate' : 'empates'}</span><span><b>${n[2]}</b> ${n[2] === 1 ? 'derrota' : 'derrotas'}</span></div></section>` : '')
    + (a ? `<section class="rk-cartao rk-aberturas"><h2>Aberturas mais jogadas</h2>${a}</section>` : '');
}
function pintaJogosRk() {
  const x = ranking.ver, l = ranking.jogos, q = $('#rk-jogos'); if (!q || !l) return;
  q.innerHTML = `<header><h2>${l.length ? (l.length === 1 ? '1 partida' : num(l.length) + ' partidas') : 'Partidas'}</h2>${l.length ? '<button type="button" data-rk-faz="busca">Filtrar na busca</button>' : ''}</header>`
    + (l.length ? `<p class="rk-nota">Muitas são de damas russas. Nessas, os lances param onde a regra brasileira não permite.</p><div class="rk-cj"><span>Jogadores</span><span>Campeonato</span><span>Resultado</span><span>Lances</span><span>Ano</span></div>${l.slice(0, ranking.mostra).map(linhaJogoRk).join('')}${l.length > ranking.mostra ? `<button type="button" class="rk-todas" data-rk-faz="mais">${l.length > 120 && ranking.mostra > 20 ? 'Mostrar mais 100' : 'Mostrar mais partidas'}</button>` : ''}` : `<p>O programa ainda não tem partidas de ${esc(x.nome)}.</p>`);
}
// Vai para Jogar com o sósia do mestre escolhido. Se ele ainda não existe neste computador, é feito na hora.
function jogaSosiaRk(x) {
  if (S.j && !S.j.montando && !S.j.fim) return avisa('Termine a partida em andamento antes de começar outra.');
  const id = 'mestre:' + x.mestre.toLowerCase(), m = sosias.mestres?.find((y) => y.nome === x.mestre); if (!m) return;
  troca('jogar'); ACAO.nova();
  if (sosias.acha(id)) { cfg.sosia = id; cfg.rival = 'c'; salvaCfg(); pinta(); } else { abrePersonaliza('rival'); criaSosia({ nome: m.nome, mestre: m }); }
}
async function paginaJogadorRk(P) {
  const x = ranking.ver, mundo = lugarRanking(x), pais = lugarRanking(x, true);
  const carta = (v, t) => `<div class="rk-cartao"><strong>${v}</strong><span>${t}</span></div>`;
  P.innerHTML = `<div class="ranking rk-pagina"><button type="button" class="rk-volta" data-rk-faz="volta">${desenho('<path d="M15 5l-7 7 7 7"/>')}Ranking</button>
    <header class="rk-cartao rk-topo">${pedraSosia(x.mestre || x.nome)}<div><h1>${seloRanking(x)}${esc(x.nome)}</h1><p>${[esc(x.pais), TITULO_RK[x.tit], !x.ativo && 'Sem partidas recentes'].filter(Boolean).join(', ')}</p><p id="rk-feito"></p></div>
      <div class="botoes">${x.mestre ? '<button type="button" class="forte" data-rk-faz="sosia">Jogar contra o sósia</button>' : ''}<button type="button" data-rk-faz="compara">Comparar</button></div></header>
    <div class="rk-cartas">${carta(mundo + 'º', (x.quem === 'm' ? 'no mundo, feminino' : 'no mundo') + (x.ativo ? '' : ', contando inativos'))}${x.pais ? carta(pais + 'º', 'no país' + (x.ativo ? '' : ', contando inativos')) : ''}${carta(x.r + (x.dif ? `<small class="${x.dif > 0 ? 'sobe' : 'desce'}">${(x.dif > 0 ? '+' : '−') + Math.abs(x.dif)}</small>` : ''), 'rating atual')}${carta(Math.max(x.r, ...x.anos), 'maior rating anual desde 2012')}</div>
    <div class="rk-meio">${graficoRating(x)}<div id="rk-resumo"></div></div><section class="rk-cartao" id="rk-jogos"><p>Abrindo as partidas…</p></section><div id="rk-dica" hidden></div></div>`;
  const aqui = () => S.aba === 'ranking' && ranking.ver === x;
  P.firstChild.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rkJogo) { const y = ranking.jogos[+b.dataset.rkJogo]; ranking.rolou = P.scrollTop; return abreNaSequencia({ l: ranking.jogos, i: 0, abertas: new Map(), volta: 'ranking', vira: (z) => z.p === x.nome.toLowerCase() }, +b.dataset.rkJogo); }
    const f = b.dataset.rkFaz;
    if (f === 'volta') { ranking.ver = null; paginaRanking(P); P.scrollTop = ranking.topo || 0; }
    else if (f === 'mais') { ranking.mostra += 100; pintaJogosRk(); }
    else if (f === 'compara') { ranking.a = x; ranking.b = null; ranking.ver = null; paginaRanking(P); P.scrollTop = 0; }
    else if (f === 'busca') { S.b.f = { ...VAZIA, j1: x.nome, fonte: 'C' }; S.b.topo = 0; procura(); troca('busca'); }
    else if (f === 'sosia') jogaSosiaRk(x);
  };
  if (x.mestre) sosias.listaMestres().then((l) => { const m = l.find((y) => y.nome === x.mestre); if (m && aqui()) $('#rk-feito').textContent = m.titulo; }).catch(() => {});
  try { await abreBancoLocal(); } catch (e) { if (aqui()) $('#rk-jogos').innerHTML = `<p>${esc(e.message || e)}</p>`; return; }
  if (!aqui() || !$('#rk-jogos')) return;
  ranking.jogos = jogosDoRanking(x); $('#rk-resumo').innerHTML = resumoJogosRk(x, ranking.jogos); pintaJogosRk(); P.scrollTop = ranking.rolou || 0;
}
// Passar o mouse mostra o fim da partida, ou o rating daquele ano no gráfico.
document.addEventListener('pointermove', (e) => {
  const x = ranking.ver, d = $('#rk-dica'); if (S.aba !== 'ranking' || !x || !d) return;
  const j = e.target.closest('[data-rk-jogo]'), g = e.target.closest('[data-rk-ponto]');
  if (g) { d.textContent = g.dataset.rkPonto; posiciona(d, e.clientX + 12, e.clientY - 40); } else d.hidden = true;
  if (!j) return;
  if (previa.alvo !== j || previa.hidden) { const y = ranking.jogos[+j.dataset.rkJogo], r = decodifica(y.c[11], y.c[12]); mini.virado = y.p === x.nome.toLowerCase(); mini.mostra(r.pos, r.lances.at(-1)); previa.alvo = j; }
  posiciona(previa, e.clientX + 18, e.clientY + 22);
});
async function paginaRanking(P) {
  if (ranking.ver) return paginaJogadorRk(P);
  P.innerHTML = '<div class="carregando">Abrindo o ranking…</div>';
  try { await abreRanking(); } catch (e) { if (S.aba === 'ranking') P.innerHTML = `<div class="carregando"><h1>Ranking mundial</h1><p>${esc(e.message || e)}</p></div>`; return; }
  if (S.aba !== 'ranking') return;
  const paises = [...new Set(ranking[ranking.quem].map((x) => x.pais))].sort((a, b) => a.localeCompare(b, 'pt-BR')); if (!paises.includes(ranking.pais)) ranking.pais = '';
  const [d, m, a] = ranking.data[ranking.quem].split('.'), dia = new Date(+a, m - 1, +d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  P.innerHTML = `<div class="ranking"><header><h1>Ranking mundial</h1><p>Damas de 64 casas. Lista oficial da federação internacional (IDF) de ${dia}.</p></header>
    <div class="rk-filtros"><div role="group" aria-label="Lista"><button type="button" data-rk-quem="h" aria-pressed="${ranking.quem === 'h'}">Homens</button><button type="button" data-rk-quem="m" aria-pressed="${ranking.quem === 'm'}">Mulheres</button></div>
    <input id="rk-busca" type="search" placeholder="Buscar jogador" aria-label="Buscar jogador" autocomplete="off" spellcheck="false" value="${esc(ranking.busca)}">
    <select id="rk-pais" aria-label="País"><option value="">Todos os países</option>${paises.map((x) => `<option${x === ranking.pais ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
    <label><input id="rk-ativos" type="checkbox" role="switch"${ranking.ativos ? ' checked' : ''}>Só quem está em atividade</label></div>
    <div class="rk-corpo"><section><div class="rk-cabeca"><span>#</span><span>Jogador</span><span>País</span><span>Rating</span><span title="Quanto o rating mudou desde a lista anterior">Mudança</span></div><div id="rk-lista"></div></section><aside id="rk-compara" aria-live="polite"></aside></div></div>`;
  linhasRanking();
  $('#rk-busca').oninput = (e) => { ranking.busca = e.target.value.trim(); ranking.ate = 100; linhasRanking(); };
  $('#rk-pais').onchange = (e) => { ranking.pais = e.target.value; ranking.ate = 100;
    // Em país com pouca gente em atividade, mostra logo todos.
    if (ranking.pais && ranking.ativos && ranking[ranking.quem].filter((x) => x.ativo && x.pais === ranking.pais).length < 20) { ranking.ativos = false; ranking.soltou = true; } else if (!ranking.pais && ranking.soltou) { ranking.ativos = true; ranking.soltou = false; }
    $('#rk-ativos').checked = ranking.ativos; linhasRanking(); };
  $('#rk-ativos').onchange = (e) => { ranking.ativos = e.target.checked; ranking.soltou = false; ranking.ate = 100; linhasRanking(); };
  P.firstChild.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const t = b.dataset;
    if (t.rkQuem) { Object.assign(ranking, { quem: t.rkQuem, ate: 100, a: null, b: null }); paginaRanking(P); return; }
    if (t.rkTira) { if (t.rkTira === 'a') ranking.a = ranking.b; ranking.b = null; }
    else if (b.id === 'rk-mais') ranking.ate += 200;
    else if (b.id === 'rk-todos') { ranking.ativos = false; $('#rk-ativos').checked = false; }
    else if (t.rk) {
      const x = ranking[ranking.quem][+t.rk];
      if (ranking.a && !ranking.b && x !== ranking.a) ranking.b = x; // escolhendo o segundo da comparação
      else { Object.assign(ranking, { ver: x, topo: P.scrollTop, mostra: 20, jogos: null, rolou: 0 }); P.scrollTop = 0; return paginaJogadorRk(P); }
    }
    linhasRanking();
  };
}
