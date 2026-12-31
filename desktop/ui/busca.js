'use strict';
// Busca avançada nas partidas que vêm com o programa (partidas/banco.txt), nas importadas e nas jogadas aqui.
// Cada partida é um objeto: c = campos da linha (a ordem está em ferramentas/gera_partidas.js), q = lances, d = data em segundos.
const VAZIA = { base: '', j1: '', cor: '', j2: '', fonte: '', abertura: '', comeco: '', sorteio: '', res: '', fim: '', vale: '', pts1: '', pts2: '', lan1: '', lan2: '', dur1: '', dur2: '', ini1: '', ini2: '', inc1: '', inc2: '', dia1: '', dia2: '', puzzle: '', mbp: '', mbd: '', mpp: '', mpd: '', posicao: '', ordem: 'data', sentido: 'desc' };
const FONTE = { L: 'Lidraughts', C: 'Campeonatos', P: 'PlayOK', I: 'Importada', M: 'Jogada aqui' };
const FIM_BUSCA = { d: 'fim por desistência', t: 'fim por tempo', e: 'empate por regra ou acordo', m: 'jogada até o fim' };
const SENTIDO = { data: ['Mais novas', 'Mais antigas'], pontos: ['Mais fortes', 'Mais fracas'], lances: ['Mais longas', 'Mais curtas'], duracao: ['Mais demoradas', 'Mais rápidas'] };
// Grupos do painel de filtros e o que cada etiqueta mostra quando o filtro está ativo.
const GRUPOS_BUSCA = { jog: ['j1', 'cor', 'j2'], res: ['res', 'fim'], abl: ['abertura', 'comeco', 'sorteio', 'pts1', 'pts2', 'lan1', 'lan2'], rit: ['dia1', 'dia2', 'ini1', 'ini2', 'inc1', 'inc2', 'dur1', 'dur2'], bases: ['base'], ori: ['fonte', 'vale', 'puzzle'], pos: ['mbp', 'mbd', 'mpp', 'mpd'], posicao: ['posicao'] };
const temFiltro = () => Object.values(GRUPOS_BUSCA).flat().some((k) => S.b.f[k] !== VAZIA[k]);
function etiquetasBusca() {
  const f = S.b.f, txt = (k) => $(`#bu-${k}`)?.selectedOptions?.[0]?.textContent || f[k];
  const faixa = (k, nome, uni = '') => (f[k + '1'] || f[k + '2']) && [[k + '1', k + '2'], `${nome}: ${f[k + '1'] || '…'}–${f[k + '2'] || '…'}${uni}`];
  const data = (v) => v && v.split('-').reverse().join('/');
  const l = [f.j1 && [['j1'], `Jogador: ${f.j1}`], f.cor && [['cor'], f.cor === 'b' ? 'De brancas' : 'De pretas'], f.j2 && [['j2'], `Contra: ${f.j2}`],
    f.res && [['res'], txt('res')], f.fim && [['fim'], txt('fim')], f.abertura && [['abertura'], f.abertura], f.comeco && !f.sorteio && [['comeco'], txt('comeco')], f.sorteio && [['comeco', 'sorteio'], 'Sorteio ' + f.sorteio.slice(2)],
    faixa('pts', 'Pontos'), faixa('lan', 'Lances'), (f.dia1 || f.dia2) && [['dia1', 'dia2'], `Data: ${data(f.dia1) || '…'} a ${data(f.dia2) || '…'}`],
    faixa('ini', 'Relógio', ' min'), faixa('inc', 'Acréscimo', ' s'), faixa('dur', 'Duração', ' min'),
    f.base && [['base'], 'Base: ' + txt('base')], f.fonte && [['fonte'], FONTE[f.fonte]], f.vale && [['vale'], f.vale === '1' ? 'Valendo pontos' : 'Amistosas'],
    f.puzzle && [['puzzle'], 'Viraram puzzle'], (f.mbp || f.mbd || f.mpp || f.mpd) && [['mbp', 'mbd', 'mpp', 'mpd'], 'Material'], f.posicao && [['posicao'], 'Posição'], ...etiquetaCaptura(f)].filter(Boolean);
  return l.map(([ks, t]) => `<button type="button" data-tira="${ks.join(',')}" title="Tirar este filtro">${esc(t)}<span aria-hidden="true">×</span></button>`).join('');
}
// Depois de mudar um filtro: números nos grupos, botão Limpar e etiquetas.
function marcaFiltros() {
  const f = S.b.f;
  for (const d of $$('[data-grupo-busca]')) {
    const n = GRUPOS_BUSCA[d.dataset.grupoBusca].filter((k) => f[k] !== VAZIA[k]).length, s = $('summary', d);
    let c = $('.conta', s); if (!n) c?.remove(); else { if (!c) { c = document.createElement('span'); c.className = 'conta'; s.append(c); } c.textContent = n; }
  }
  const lb = $('#bu-form [data-acao=bu-limpa]'); if (lb) lb.hidden = !temFiltro();
  for (const x of $$('.so-sorteio')) x.hidden = f.comeco !== 's';
  const e = $('#bu-etiquetas'); if (e) e.innerHTML = etiquetasBusca();
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tira]'); if (!t || S.aba !== 'busca') return;
  for (const k of t.dataset.tira.split(',')) S.b.f[k] = VAZIA[k];
  if (t.dataset.tira === 'posicao') S.b.posFen = '';
  const P = $('#pagina'), topo = $('.filtros')?.scrollTop || 0; procura(); desenhaBusca(P); $('.filtros').scrollTop = topo;
});
const lePartida = (l) => { const c = l.split('\t'); return { c, q: c[12].length, d: parseInt(c[9], 36) || 0, b: c[1].toLowerCase(), p: c[2].toLowerCase() }; };
const num = (n) => n.toLocaleString('pt-BR');

// Percorre listas grandes em fatias de 6 ms, para a tela continuar respondendo em computador lento.
async function aosPoucos(lista, faz) {
  let t = performance.now();
  for (let i = 0; i < lista.length; i++) {
    faz(lista[i], i);
    if (i % 32 === 31 && performance.now() - t > 6) { await new Promise((ok) => setTimeout(ok)); t = performance.now(); }
  }
}
async function carregaBusca() {
  const b = S.b = { f: { ...VAZIA }, todas: null, achadas: [], mostra: 50, abertos: new Set(['jog']) };
  const arquivo = (n) => fetch('partidas/' + n).then((r) => { if (!r.ok) throw Error('Não achei o arquivo de partidas.'); return r.text(); });
  const texto = await arquivo('banco.txt') + '\n' + await arquivo('campeonatos.txt');
  const guardadas = await bancoLocal.todos('partidas').catch(() => []);
  const banco = []; b.idsL = new Set();
  await aosPoucos(texto.split('\n'), (l) => { if (l) { const x = lePartida(l); banco.push(x); b.idsL.add(x.c[0]); } });
  b.banco = banco;
  // Uma versão nova do programa pode trazer partidas que já tinham sido recebidas do Lidraughts.
  b.minhas = guardadas.map((x) => Object.assign(lePartida(x.l), x.t && { pdn: x.t })).filter((x) => !b.idsL.has(x.c[0]));
  for (const x of b.minhas) if (x.c[0][0] === 'L') b.idsL.add(x.c[0]);
  const vezes = new Map(); await aosPoucos([...b.banco, ...b.minhas], (x) => { for (const n of [x.c[1], x.c[2]]) vezes.set(n, (vezes.get(n) || 0) + 1); });
  b.nomes = new Set([...vezes.keys()].map((n) => n.toLowerCase()));
  b.frequentes = [...vezes].sort((a, c) => c[1] - a[1]).slice(0, 300).map(([n]) => n);
  b.puzzles = new Set(S.banco.map((z) => z.g)); juntaPartidas();
}
// As partidas jogadas no programa entram na busca a cada visita, sem cópia.
function juntaPartidas() {
  const b = S.b, daqui = [];
  for (const [i, g] of (dado('partidas') || []).entries()) try {
    const l = linhaDe(g.t, 'M' + i); if (l) daqui.push(Object.assign(lePartida(comMeuNomeNaLinha(l)), { pdn: g.t, eu: g.eu }));
  } catch { /* partida de versão antiga */ }
  const tudo = [...daqui, ...b.minhas, ...b.banco], e = escondidas(), x = excluidas(), tem = (y) => y.ids.size || y.nomes.size;
  b.completas = tem(x) ? tudo.filter((y) => !casaCom(x, y)) : tudo; b.todas = tem(e) ? b.completas.filter((y) => !casaCom(e, y)) : b.completas;
}
const comMeuNomeNaLinha = (l) => l.split('\t').map((x, i) => (i === 1 || i === 2 ? deMim(x) : x)).join('\t');
// Texto PDN -> linha do banco. null quando não há lances ou algum não é possível.
function linhaDe(t, id) {
  const c = Object.fromEntries([...t.matchAll(/\[(\w+)\s+"([^"]*)"\]/g)].map((x) => [x[1], x[2]])), fen = c.FEN || c.Fen || '';
  let corpo = t.replace(/\{[^}]*\}|;[^\n]*/g, ' ').replace(/^\s*\[\w+\s+"[^"]*"\]/gm, ' ').replace(/1\/2-1\/2/g, ' ');
  for (let a = ''; a !== corpo;) { a = corpo; corpo = corpo.replace(/\([^()]*\)/g, ' '); }
  const ls = (corpo.match(/[a-h][1-8](?:[-x:][a-h][1-8])+|\b\d{1,2}(?:[-x:]\d{1,2})+/gi) || []).map((x) => x.toLowerCase().replace(/:/g, 'x')).filter((x) => !/^(2-0|1-1|0-2|1-0|0-1|0-0)$/.test(x));
  const p = fen ? Regras.deFen(fen) : Regras.inicial(); if (!p || !ls.length) return null;
  const s = codifica(p, ls); if (!s) return null;
  const limpa = (x) => String(x || '?').replace(/[\t\n]/g, ' '), q = (c.Date || c.UTCDate || '').match(/^(\d{4})\D(\d\d)\D(\d\d)/), data = q ? Math.max(0, Date.UTC(+q[1], q[2] - 1, +q[3]) / 1000) : 0;
  const res = /^(2-0|1-0)$/.test(c.Result) ? 1 : /^(0-2|0-1)$/.test(c.Result) ? 2 : /^(1-1|1\/2-1\/2)$/.test(c.Result) ? 0 : '';
  return [id, limpa(c.White), limpa(c.Black), parseInt(c.WhiteElo) || '', parseInt(c.BlackElo) || '', res, '', /^\d+\+\d+$/.test(c.TimeControl || '') ? c.TimeControl : '', '', data.toString(36), '', Regras.fen(p) === Regras.fen(Regras.inicial()) ? '' : Regras.fen(p), s].join('\t');
}
const dia = (d) => (d ? new Date(d * 1000).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '');
const relogioCurto = (t) => { const [a, i] = t.split('+').map(Number); return t ? (a % 60 ? (a / 60).toFixed(1).replace('.', ',') : a / 60) + '+' + i : ''; };
const pdnPartida = (x) => (x.pdn ? comMeuNome(x.pdn) : pdn(arvoreDe(x)));
function arvoreDe(x) {
  if (x.pdn) return lePdn(x.pdn);
  const c = x.c, a = c[11] ? arvore(Regras.deFen(c[11]), c[11]) : arvore(); let n = a.raiz;
  for (const m of decodifica(c[11], c[12]).lances) n = joga(n, m);
  a.cab = { White: c[1], Black: c[2], ...(c[3] && { WhiteElo: c[3] }), ...(c[4] && { BlackElo: c[4] }), ...(c[13] && { Event: c[13] }), ...(x.d && { Date: c[13] ? new Date(x.d * 1000).getUTCFullYear() + '.??.??' : new Date(x.d * 1000).toISOString().slice(0, 10).replace(/-/g, '.') }), ...(c[7] && { TimeControl: c[7] }), ...(c[0][0] === 'L' && { Site: 'lidraughts.org/' + c[0].slice(1) }), ...(c[5] !== '' && { Result: ['1-1', '2-0', '0-2'][c[5]] }) };
  return a;
}
const aberturaDe = (x) => (x.c[11] ? '' : x.ab ??= nomeAbertura(decodifica('', x.c[12].slice(0, 14)).lances.map(Regras.nota).join(' ')));

// ---------- filtro ----------
function procura() {
  const b = S.b, f = b.f, n = (k) => (f[k] === '' ? null : +f[k]), entre = (v, a, z) => (n(a) === null && n(z) === null) || (v !== null && (n(a) === null || v >= n(a)) && (n(z) === null || v <= n(z)));
  // Nome completo acha só aquela pessoa. Um pedaço acha todos que o contêm.
  const quem = (t) => { t = t.trim().toLowerCase(); return !t ? null : b.nomes.has(t) ? (x) => x === t : (x) => x.includes(t); };
  const j1 = quem(f.j1), j2 = quem(f.j2), lados = (x) => [['b', x.b, x.p], ['p', x.p, x.b]].filter(([k, eu, ele]) => (!f.cor || f.cor === k) && (!j1 || j1(eu)) && (!j2 || j2(ele)));
  const inicio = f.abertura && ABERTURAS.filter((a) => a[0] === f.abertura).map((a) => codifica(Regras.inicial(), a[1].split(' ')));
  const comeco = filtroComeco(f), extra = filtroPosicional(f), naBase = filtroBase(f);
  const de = f.dia1 ? Date.parse(f.dia1 + 'T00:00:00Z') / 1000 : 0, ate = f.dia2 ? Date.parse(f.dia2 + 'T23:59:59Z') / 1000 : Infinity, pessoa = j1 || j2 || f.cor;
  b.achadas = b.todas.filter((x) => {
    const c = x.c; let l = null;
    if (f.fonte && c[0][0] !== f.fonte) return false;
    if (naBase && !naBase(x)) return false;
    if (pessoa && !(l = lados(x)).length) return false;
    if (f.res) {
      const r = String(c[5]), v = { b: '1', p: '2', e: '0' }[f.res];
      if (v ? r !== v : !(l || lados(x)).some(([k]) => r && r !== '0' && (f.res === 'ganhou') === ((r === '1') === (k === 'b')))) return false;
    }
    if (f.fim && c[6] !== f.fim) return false;
    if (f.vale && c[8] !== f.vale) return false;
    if (inicio && (c[11] || !inicio.some((s) => c[12].startsWith(s)))) return false;
    if (comeco && !comeco(x)) return false;
    if (!entre(c[3] && c[4] ? (+c[3] + +c[4]) / 2 : null, 'pts1', 'pts2')) return false;
    if (!entre(Math.ceil(x.q / 2), 'lan1', 'lan2') || !entre(c[10] ? c[10] / 60 : null, 'dur1', 'dur2')) return false;
    const t = c[7] ? c[7].split('+') : null;
    if (!entre(t && t[0] / 60, 'ini1', 'ini2') || !entre(t && +t[1], 'inc1', 'inc2')) return false;
    if (de && x.d < de || ate < Infinity && (!x.d || x.d > ate)) return false;
    if (f.puzzle && !(c[0][0] === 'L' && b.puzzles.has(c[0].slice(1)))) return false;
    return !extra || extra(x);
  });
  b.achadas = filtraCapturas(b.achadas, f, lados);
  const v = { data: (x) => x.d, pontos: (x) => (+x.c[3] + +x.c[4]) / 2, lances: (x) => x.q, duracao: (x) => +x.c[10] || 0 }[f.ordem], s = f.sentido === 'asc' ? 1 : -1;
  b.achadas = b.achadas.map((x) => [v(x), x]).sort((a, c) => s * (a[0] - c[0])).map((x) => x[1]); b.mostra = 50;
}

// ---------- tela ----------
let leituraBanco;
function abreBancoLocal() {
  return leituraBanco ??= carregaBusca().catch(e => { S.b = null; leituraBanco = null; throw e; });
}
async function paginaBusca(P) {
  if (S.b?.todas) { juntaPartidas(); if (S.b.velha) { S.b.velha = false; procura(); } return desenhaBusca(P); }
  P.innerHTML = '<div class="carregando"><h1>Busca avançada</h1><p>Abrindo as partidas</p></div>';
  try { await abreBancoLocal(); } catch (e) { if (S.aba === 'busca') P.innerHTML = `<div class="carregando"><h1>Busca avançada</h1><p>${esc(e.message || e)}</p><div class="botoes"><button data-acao="bu-abre">Tentar de novo</button></div></div>`; return; }
  if (S.aba === 'busca') desenhaBusca(P);
}
function desenhaBusca(P) {
  const b = S.b, f = b.f, topo = b.topo || 0;
  const esc1 = (k, op) => `<select name="${k}" id="bu-${k}">${op.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const faixa = (k, tipo, uni = '') => `<div class="faixa"><input type="${tipo}" name="${k}1" id="bu-${k}1" value="${f[k + '1']}" min="0" placeholder="de" aria-label="${uni} de"><span>a</span><input type="${tipo}" name="${k}2" value="${f[k + '2']}" min="0" placeholder="até" aria-label="${uni} até"></div>`;
  const campo = (id, t, h) => `<label for="bu-${id}">${t}</label>${h}`;
  const nome = (k, dica) => `<input name="${k}" id="bu-${k}" value="${esc(f[k])}" list="bu-nomes" autocomplete="off" spellcheck="false" placeholder="${dica}">`;
  const grupo = (k, titulo, corpo) => { const n = GRUPOS_BUSCA[k].filter((c) => f[c] !== VAZIA[c]).length;
    return `<details class="grupo" data-grupo-busca="${k}" ${b.abertos.has(k) || n ? 'open' : ''}><summary>${titulo}${n ? `<span class="conta">${n}</span>` : ''}</summary><section>${corpo}</section></details>`; };
  P.innerHTML = `<div class="busca"><form class="filtros" id="bu-form"><header><h1>Busca avançada</h1><button type="button" data-acao="bu-limpa" ${temFiltro() ? '' : 'hidden'}>Limpar</button></header>
    ${htmlCampoBase(f)}
    ${htmlPosicaoBusca(f)}
    ${grupo('jog', 'Jogadores', `${campo('j1', 'Jogador', nome('j1', 'Apelido'))}${campo('cor', 'Jogou de', esc1('cor', [['', 'Qualquer cor'], ['b', 'Brancas'], ['p', 'Pretas']]))}${campo('j2', 'Adversário', nome('j2', 'Apelido'))}
      <div class="online inteira" id="bu-online" hidden><div><b>Lidraughts</b><span id="bu-online-txt"></span></div><button type="button" class="forte" data-acao="bu-lid" id="bu-lid"></button></div>`)}
    ${grupo('res', 'Resultado', `${campo('res', 'Resultado', esc1('res', [['', 'Qualquer'], ['ganhou', 'O jogador venceu'], ['perdeu', 'O jogador perdeu'], ['b', 'Brancas venceram'], ['p', 'Pretas venceram'], ['e', 'Empate']]))}${campo('fim', 'Terminou por', esc1('fim', [['', 'Qualquer motivo'], ['m', 'Jogada até o fim'], ['d', 'Desistência'], ['t', 'Tempo'], ['e', 'Empate por regra ou acordo']]))}`)}
    ${grupo('abl', 'Abertura e lances', `${campo('abertura', 'Abertura', esc1('abertura', [['', 'Qualquer'], ...aberturasEmOrdem().map(([n]) => [n, n])]))}${campo('comeco', 'Começo', esc1('comeco', [['', 'Qualquer'], ['n', 'Normal'], ['s', 'Sorteado'], ['p', 'Posição montada']]))}${campo('sorteio', 'Sorteio', htmlSorteios(f.sorteio)).replace('<label', '<label class="so-sorteio"').replace('<select', '<select class="so-sorteio"')}${campo('pts1', 'Pontos, em média', faixa('pts', 'number', 'Pontos'))}${campo('lan1', 'Lances', faixa('lan', 'number', 'Lances'))}`)}
    ${grupo('rit', 'Data e ritmo', `${campo('dia1', 'Data', faixa('dia', 'date', 'Data').replace('faixa', 'faixa datas'))}${campo('ini1', 'Relógio, em minutos', faixa('ini', 'number', 'Minutos'))}${campo('inc1', 'Acréscimo, em segundos', faixa('inc', 'number', 'Segundos'))}${campo('dur1', 'Duração, em minutos', faixa('dur', 'number', 'Duração'))}`)}
    ${grupo('ori', 'Origem', `${campo('fonte', 'De onde veio', esc1('fonte', [['', 'Todas'], ...Object.entries(FONTE)]))}${campo('vale', 'Tipo', esc1('vale', [['', 'Qualquer'], ['1', 'Valendo pontos'], ['0', 'Amistosa']]))}<label class="linha inteira">Só partidas que viraram puzzle<input type="checkbox" name="puzzle" ${f.puzzle ? 'checked' : ''}></label>`)}
    ${grupo('pos', 'Material', htmlFiltroPosicional(f).replace(/^<section class="material">/, '<div class="material inteira">').replace(/<\/section>$/, '</div>'))}
    ${grupo('cap', 'Capturas e damas', htmlCapturas(esc1, campo, faixa))}
    <datalist id="bu-nomes">${b.frequentes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist></form>
    <div class="achados"><header><div id="bu-conta" role="status"></div><div class="ordena"><label for="bu-ordem">Ordem</label>${esc1('ordem', [['data', 'Data'], ['pontos', 'Pontos'], ['lances', 'Número de lances'], ['duracao', 'Duração']])}${esc1('sentido', [['desc', SENTIDO[f.ordem][0]], ['asc', SENTIDO[f.ordem][1]]])}<button data-acao="bu-poe" title="Pôr todas as partidas achadas numa base">Pôr na base</button><button data-acao="bu-importa">Importar PDN</button><button data-acao="bu-exclui" title="Excluir ou esconder várias partidas de uma vez">Excluir…</button><button data-acao="bu-escondidas" id="bu-escondidas" hidden></button></div><div class="etiquetas" id="bu-etiquetas"></div></header><div id="bu-lista"></div></div></div>`;
  for (const d of $$('[data-grupo-busca]', P)) d.ontoggle = () => { if (d.open) b.abertos.add(d.dataset.grupoBusca); else b.abertos.delete(d.dataset.grupoBusca); };
  if (!b.achadas.length) procura();
  listaBusca(); botaoEscondidas(); botaoLid(); marcaFiltros(); $('.achados').scrollTop = topo; $('.achados').onscroll = (e) => { b.topo = e.target.scrollTop; };
}
function listaBusca() {
  if (esperandoBusca()) { $('#bu-lista').innerHTML = ''; return mostraPreparo('Preparando a busca…', 0); }
  const b = S.b, l = b.achadas, t = [0, 0, 0]; for (const x of l) if (x.c[5] !== '') t[x.c[5]]++;
  const soma = t[0] + t[1] + t[2] || 1, pc = (v) => (100 * v / soma).toFixed(1).replace('.', ',') + '%';
  $('#bu-conta').innerHTML = `<h2>${l.length === 1 ? '1 partida' : num(l.length) + ' partidas'}</h2>${l.length ? `<div class="placar-busca" role="img" aria-label="Brancas venceram ${pc(t[1])}, empates ${pc(t[0])}, pretas venceram ${pc(t[2])}">${[[1, 'br', 'Brancas'], [0, 'em', 'Empates'], [2, 'pr', 'Pretas']].map(([k, c, n]) => `<i class="${c}" style="flex:${t[k]}" title="${n}: ${num(t[k])}">${t[k] / soma > .12 ? pc(t[k]) : ''}</i>`).join('')}</div>` : ''}`;
  $('#bu-lista').innerHTML = (l.length ? l.slice(0, b.mostra).map((x, i) => {
    const c = x.c, lado = (n, r, k) => `<span class="${String(c[5]) === String(k) ? 'venceu' : ''}"><i class="disco ${k === 2 ? 'p' : ''}"></i><b>${esc(n)}</b>${r ? `<small>${r}</small>` : ''}</span>`;
    return `<article><button data-jogada="${i}"><div class="pares-jogo">${lado(c[1], c[3], 1)}${lado(c[2], c[4], 2)}</div><output>${c[5] === '' ? '–' : ['1–1', '2–0', '0–2'][c[5]]}</output><div class="sobre-jogo"><span>${comecoDe(x) !== 'n' ? `<span title="${esc(sorteios.de(x) ? dicaSorteio(sorteios.de(x)) : '')}">${esc(nomeComeco(x))}</span>` : esc(aberturaDe(x)) || 'Abertura sem nome'}</span><small>${[textoCaptura(x), Math.ceil(x.q / 2) + ' lances', FIM_BUSCA[c[6]]].filter(Boolean).join(', ')}</small></div><div class="quando"><span>${c[13] ? new Date(x.d * 1000).getUTCFullYear() : dia(x.d)}</span><small${c[13] ? ` title="${esc(c[13])}"` : ''}>${[c[13] ? esc(c[13].replace(/ \d{4}\b.*/, '')) : FONTE[c[0][0]], relogioCurto(c[7])].filter(Boolean).join(' ')}</small></div></button><button class="mais" data-menu-jogada="${i}" aria-label="Opções da partida" title="Opções">•••</button></article>`;
  }).join('') + (l.length > b.mostra ? `<button class="mais-jogos" data-acao="bu-mais">Mostrar mais ${Math.min(50, l.length - b.mostra)}</button>` : '')
    : lid.valido(b.f.j1.trim()) && !b.nomes.has(b.f.j1.trim().toLowerCase()) ? `<div class="vazio"><h2>Nenhuma partida de ${esc(b.f.j1.trim())} neste computador</h2><p>Se essa pessoa joga no Lidraughts, as partidas vêm do site e ficam guardadas aqui.</p><div class="botoes"><button class="forte" data-acao="bu-lid">Buscar no Lidraughts</button></div></div>`
    : '<div class="vazio"><h2>Nenhuma partida com esses filtros</h2><p>Tire um dos filtros ou aumente as faixas. Para buscar nas suas partidas do PlayOK ou de outro site, importe o arquivo PDN. Para buscar alguém do Lidraughts, digite o apelido completo em Jogador.</p></div>');
}
let timerProcura;
document.addEventListener('input', (e) => {
  const k = e.target.name; if (S.aba !== 'busca' || !S.b?.todas || !e.target.closest('.busca') || !Object.hasOwn(VAZIA, k)) return;
  S.b.f[k] = e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value;
  if (k === 'j1' || k === 'j2') { botaoLid(); sugereLid(e.target); }
  if (['cor', 'dia1', 'dia2', 'vale'].includes(k)) botaoLid();
  if (k === 'comeco' && S.b.f.comeco !== 's' && S.b.f.sorteio) { S.b.f.sorteio = ''; $('#bu-sorteio').value = ''; }
  marcaFiltros();
  if (k === 'ordem') [...$('#bu-sentido').options].forEach((o, i) => { o.textContent = SENTIDO[e.target.value][i]; });
  clearTimeout(timerProcura); timerProcura = setTimeout(() => { if (S.aba !== 'busca') return; procura(); listaBusca(); $('.achados').scrollTop = 0; }, 180);
});
document.addEventListener('submit', (e) => { if (e.target.id === 'bu-form') e.preventDefault(); });
// ---------- uma partida depois da outra ----------
// A partida aberta da busca lembra a lista de onde veio. Anterior e Próxima trocam a partida na mesma aba.
// seq: { l: partidas, i: a que está aberta, vira(x): tabuleiro virado?, abertas: o que a pessoa mudou em cada uma }.
const mudouNaSequencia = (a) => !!(a.rev || a.resumo || pdn(a.arv) !== a.arv.seqTexto);
function abreNaSequencia(q, i) {
  const x = q.l[i]; if (!x) return;
  const d = docs.l.find((y) => y.a?.arv.seq === q) || docs.l.find((y) => y.a?.arv.seq && !mudouNaSequencia(y.a));
  if (d?.a.rev) return avisa('Espere a revisão desta partida terminar.');
  if (d?.a.arv.seq === q && mudouNaSequencia(d.a)) q.abertas.set(q.x, d.a);
  q.i = i; q.x = x; cfg.virado = q.vira(x); fechaListaSeq();
  const pronta = q.abertas.get(x), a = pronta?.arv || arvoreDe(x);
  if (cfg.guia === 'relatorio' && !pronta?.resumo) cfg.guia = 'analise'; // partida ainda sem revisão abre na análise
  if (!pronta) { a.seq = q; a.seqTexto = pdn(a); a.atual = q.fen ? noDaPosicao(a, q.fen) : q.momento ? noDoMomento(x, a) : a.raiz; }
  if (d) { d.a = pronta || { arv: a }; d.nome = ''; }
  if (d && pronta) { S.a = d.a; docs.atual = d.id; S.tenta = S.edit = S.vivo = S.dica = null; S.aba = 'analisar'; dado('aba', S.aba); guardaAnalise(); pinta(); pensa(); } else abreAnalise(a);
}
const abreAchada = (x) => abreNaSequencia({ l: S.b.achadas, i: 0, abertas: new Map(), momento: true, fen: S.b.f.posicao ? S.b.posFen : '', volta: 'busca', vira: (y) => y.eu === -1 }, Math.max(0, S.b.achadas.indexOf(x)));
const seqAberta = () => (S.aba === 'analisar' ? S.a.arv.seq : null);
function passaSequencia(k) { const q = seqAberta(); if (q?.l[q.i + k]) abreNaSequencia(q, q.i + k); }
const PLACAR = (x) => (x.c[5] === '' ? '–' : ['1–1', '2–0', '0–2'][x.c[5]]);
function htmlSequencia(a) {
  const q = a.seq; if (!q) return '';
  const x = q.x, seta = (k, t, d, pode) => `<button class="seta-seq" data-acao="${k}" title="${t}" aria-label="${t}" ${pode ? '' : 'disabled'}>${IC(`<path d="${d}"/>`)}</button>`;
  return `<div class="cartao sequencia">${seta('seq-volta', 'Partida anterior (Page Up)', 'M15 5l-7 7 7 7', q.i)}<button class="meio-seq" data-acao="seq-lista" title="Ver as partidas da lista" aria-haspopup="true"><b>${esc(x.c[1])} <span>${PLACAR(x)}</span> ${esc(x.c[2])}</b><small>${num(q.i + 1)} de ${num(q.l.length)}</small></button>${seta('seq-proxima', 'Próxima partida (Page Down)', 'M9 5l7 7-7 7', q.i < q.l.length - 1)}<button class="seta-seq" data-acao="seq-mais" title="Opções da partida" aria-label="Opções da partida">${IC('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>')}</button></div>`;
}
// A lista de onde a partida veio, sem sair do tabuleiro.
function fechaListaSeq() { $('#lista-seq')?.remove(); }
function abreListaSeq() {
  if ($('#lista-seq')) return fechaListaSeq();
  const q = seqAberta(), r = $('.sequencia')?.getBoundingClientRect(); if (!q || !r) return;
  const e = document.createElement('div'), de = Math.max(0, q.i - 60), ate = Math.min(q.l.length, q.i + 140); e.id = 'lista-seq';
  e.style.cssText = `left:${r.left}px;top:${r.bottom + 4}px;width:${r.width}px;max-height:${innerHeight - r.bottom - 16}px`;
  e.innerHTML = `<div class="rola-seq">${q.l.slice(de, ate).map((x, k) => `<button data-seq="${de + k}" ${de + k === q.i ? 'aria-current="true"' : ''}><small>${num(de + k + 1)}</small><span>${esc(x.c[1])} × ${esc(x.c[2])}</span><output>${PLACAR(x)}</output></button>`).join('')}</div><button class="volta-seq">${q.volta === 'ranking' ? 'Voltar à página do jogador' : 'Voltar à busca'}</button>`;
  e.onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.seq) abreNaSequencia(q, +b.dataset.seq); else { fechaListaSeq(); troca(q.volta); } };
  document.body.append(e); const aqui = $('[aria-current]', e); if (aqui) { $('.rola-seq', e).scrollTop = aqui.offsetTop - 90; aqui.focus({ preventScroll: true }); }
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#lista-seq, .meio-seq')) fechaListaSeq(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#lista-seq')) { e.stopPropagation(); fechaListaSeq(); } }, true);
addEventListener('resize', fechaListaSeq);
// A partida saiu da busca com o tabuleiro aberto: vai para a vizinha.
function acertaSequencia() {
  const q = seqAberta(); if (!q || !foraDaBusca(q.x)) return;
  const antes = q.l.slice(0, q.i).filter((x) => !foraDaBusca(x)).length; q.l = q.l.filter((x) => !foraDaBusca(x));
  if (q.l.length) return abreNaSequencia(q, Math.min(antes, q.l.length - 1));
  delete S.a.arv.seq; troca(q.volta);
}
// Guarda a partida aberta na busca, com comentários e variantes.
async function guardaNaBusca() {
  const a = S.a.arv, c = a.cab; if (!a.raiz.filhos.length) return avisa('Jogue pelo menos um lance antes de guardar.');
  await abreBancoLocal(); const bases = listaBases(), r = { '1-0': '2-0', '0-1': '0-2', '1/2-1/2': '1-1' }[c.Result] || c.Result || '';
  const hoje = new Date(), data = c.Date || `${hoje.getFullYear()}.${String(hoje.getMonth() + 1).padStart(2, '0')}.${String(hoje.getDate()).padStart(2, '0')}`;
  formulario('Guardar na busca', [['w', 'Brancas', 'texto', deMim(c.White) || ''], ['b', 'Pretas', 'texto', deMim(c.Black) || ''], ['res', 'Resultado', 'escolha', [['', 'Sem resultado'], ['2-0', 'Brancas venceram'], ['1-1', 'Empate'], ['0-2', 'Pretas venceram']], ['2-0', '1-1', '0-2'].includes(r) ? r : ''],
    ...(bases.length ? [['base', 'Pôr também na base', 'escolha', [['', 'Nenhuma'], ...bases.map((x) => [x.id, x.nome])], '']] : [])], 'Guardar', (v) => {
    const limpo = (t) => t.replace(/["\\]/g, "'"), cab = { ...c, White: limpo(v.w) || '?', Black: limpo(v.b) || '?', Date: data }; if (v.res) cab.Result = v.res; else delete cab.Result;
    const l0 = linhaDe(pdn({ ...a, cab }), 'I' + novoId()); if (!l0) throw Error('Não consegui guardar esta partida.');
    const nova = lePartida(l0), ja = S.b.minhas.find((x) => x.c[0][0] === 'I' && chaveIgual(x) === chaveIgual(nova)); if (ja) nova.c[0] = ja.c[0];
    nova.pdn = pdn({ ...a, cab }); a.cab = cab;
    bancoLocal.guarda('partidas', { id: nova.c[0], l: nova.c.join('\t'), t: nova.pdn }).then(() => {
      S.b.minhas = [nova, ...S.b.minhas.filter((x) => x !== ja)]; for (const n of [nova.b, nova.p]) S.b.nomes.add(n);
      juntaPartidas(); S.b.velha = true; explorador.cache.clear();
      const b = v.base && baseDe(v.base); if (b) poeNaBase(b, [nova]);
      guardaAnalise(); pinta(); avisa(ja ? 'Partida atualizada na busca.' : 'Partida guardada na busca.');
    }).catch(() => avisa('Não foi possível guardar a partida.'));
  });
}
async function importaPartidas(t) {
  const b = S.b, novas = [], ja = new Set(b.minhas.map((x) => x.c[12] + x.c[1] + x.c[2] + x.c[9])); let ruins = 0, rep = 0;
  for (const x of dividePdn(t)) {
    const l = linhaDe(x, 'I' + novoId()); if (!l) { ruins++; continue; }
    const p = lePartida(l), k = p.c[12] + p.c[1] + p.c[2] + p.c[9]; if (ja.has(k)) { rep++; continue; } ja.add(k); novas.push(p);
  }
  const naBase = b.f.base && baseDe(b.f.base); if (naBase) poeNaBase(naBase, novas); // importar com uma base aberta põe nela
  if (novas.length) { await bancoLocal.guarda('partidas', ...novas.map((x) => ({ id: x.c[0], l: x.c.join('\t') }))); b.minhas.unshift(...novas); juntaPartidas(); b.f = naBase ? { ...VAZIA, base: naBase.id } : { ...VAZIA, fonte: 'I' }; procura(); if (S.aba === 'busca') desenhaBusca($('#pagina')); }
  avisa([novas.length === 1 ? '1 partida importada' : num(novas.length) + ' partidas importadas', rep && `${num(rep)} repetidas`, ruins && `${num(ruins)} que não consegui ler`].filter(Boolean).join(', ') + '.');
}
function menuJogada(x, px, py, aberta = false) {
  const id = x.c[0], naBase = S.b.f.base && baseDe(S.b.f.base);
  abreMenu(px, py, [!aberta && ['Abrir na análise', () => abreAchada(x)], ['Adicionar a um estudo', () => guardaEmEstudo(arvoreDe(x))], ['Adicionar a uma base', () => menuPoeEmBase([x], px, py)], naBase && [`Tirar de ${naBase.nome}`, () => { tiraDaBase(naBase, [x]); redesenhaBusca(); }], ['Copiar PDN', async () => { await navigator.clipboard.writeText(pdnPartida(x)); avisa('PDN copiado.'); }],
    id[0] === 'L' && ['Ver no Lidraughts', () => motor.invoke('abre_jogo', { id: id.slice(1) })],
    ['Esconder ou excluir…', () => tiraDaBusca(x)]]);
}
// Traz para a busca as partidas do jogador digitado.
const lidBusca = { nome: '', n: 0 };
// Os filtros que o próprio Lidraughts sabe aplicar: adversário, cor, datas e partidas valendo pontos.
function filtroOnline(f) {
  const q = [], vs = f.j2.trim();
  if (lid.valido(vs)) q.push('vs=' + encodeURIComponent(vs));
  if (f.cor) q.push('color=' + (f.cor === 'b' ? 'white' : 'black'));
  if (f.dia1) q.push('since=' + Date.parse(f.dia1 + 'T00:00:00Z'));
  if (f.dia2) q.push('until=' + Date.parse(f.dia2 + 'T23:59:59Z'));
  if (f.vale) q.push('rated=' + (f.vale === '1'));
  return q.join('&');
}
const descreveOnline = (f) => [lid.valido(f.j2.trim()) && 'contra ' + f.j2.trim(), f.cor && (f.cor === 'b' ? 'de brancas' : 'de pretas'), (f.dia1 || f.dia2) && 'nas datas escolhidas', f.vale && (f.vale === '1' ? 'valendo pontos' : 'amistosas')].filter(Boolean).join(', ');
function botaoLid() {
  const c = $('#bu-online'), b = $('#bu-lid'), nome = S.b.f.j1.trim(); if (!b) return;
  c.hidden = !lidBusca.nome && !lid.valido(nome);
  const local = S.b.nomes.has(nome.toLowerCase()), filtro = filtroOnline(S.b.f);
  $('#bu-online-txt').textContent = lidBusca.nome ? `Recebendo partidas de ${lidBusca.nome}: ${num(lidBusca.n)} até agora. Elas já aparecem na lista.`
    : `${local ? 'Traga as partidas mais novas' : 'Nenhuma partida de ' + nome + ' neste computador. Busque'} no site${filtro ? ': ' + descreveOnline(S.b.f) : ''}.`;
  b.textContent = lidBusca.nome ? 'Parar' : 'Buscar online';
  b.classList.toggle('forte', !lidBusca.nome);
}
async function buscaNoLid() {
  if (lidBusca.nome) return lid.para();
  const nome = S.b.f.j1.trim(); if (!lid.valido(nome)) return;
  if (escondidas().nomes.has(nome.toLowerCase()) || excluidas().nomes.has(nome.toLowerCase())) return avisa(`${nome} está fora da busca. Traga de volta em Fora da busca.`);
  const filtro = filtroOnline(S.b.f);
  Object.assign(lidBusca, { nome, n: 0 }); botaoLid();
  const renova = () => { if (S.aba !== 'busca' || !$('#bu-lista')) return; S.b.velha = false; const t = $('.achados').scrollTop, m = S.b.mostra; procura(); S.b.mostra = m; listaBusca(); $('.achados').scrollTop = t; };
  const avanca = (n) => { lidBusca.n = n; botaoLid(); renova(); };
  try {
    const j = await lid.jogador(nome);
    if (!j.jogos) avisa(`${j.nome} não tem partidas de damas brasileiras no Lidraughts.`);
    else if (filtro) {
      // Consulta com filtros: vai direto ao trecho pedido, sem mexer na memória de "já baixei até aqui".
      lid.para(); const c = lid.ativo = new AbortController(); let n = 0;
      try { await lid.trecho(nome, filtro + '&max=2000', c.signal, (l) => avanca(n += l.length)); } finally { if (lid.ativo === c) lid.ativo = null; }
      avisa(n ? `${num(n)} partidas recebidas do Lidraughts.` : 'O Lidraughts não tem partidas com esses filtros.');
    } else { await lid.traz(nome, 500, avanca); avisa('As partidas mais recentes já estão na busca.'); }
  } catch (e) { if (e.name !== 'AbortError') avisa(e.message); }
  lidBusca.nome = ''; botaoLid(); renova();
}
// Sugere apelidos do Lidraughts enquanto a pessoa digita (os do computador já estão na lista).
let timerSugere;
function sugereLid(campo) {
  clearTimeout(timerSugere); const termo = campo.value.trim();
  if (termo.length < 3 || !lid.valido(termo)) return;
  timerSugere = setTimeout(async () => {
    try {
      const nomes = await lid.sugere(termo), dl = $('#bu-nomes'); if (!dl || !nomes?.length) return;
      const ja = new Set([...dl.options].map((o) => o.value.toLowerCase()));
      dl.insertAdjacentHTML('afterbegin', nomes.filter((n) => !ja.has(n.toLowerCase())).map((n) => `<option value="${esc(n)}">Lidraughts</option>`).join(''));
    } catch { /* sem internet: fica só a lista local */ }
  }, 300);
}
const ACAO_BUSCA = {
  'bu-lid': buscaNoLid,
  'bu-bases'() { painelBases(); }, 'bu-exclui'() { painelLimpa(); }, 'bu-escondidas'() { painelEscondidas(); }, 'seq-volta'() { passaSequencia(-1); }, 'seq-proxima'() { passaSequencia(1); }, 'seq-lista': abreListaSeq, 'seq-mais'(t) { const r = (t || $('[data-acao=seq-mais]')).getBoundingClientRect(); menuJogada(seqAberta().x, r.right - 220, r.bottom + 4, true); }, 'guarda-busca': guardaNaBusca,
  'bu-poe'(t) { if (!S.b.achadas.length) return avisa('Nenhuma partida achada para pôr na base.'); const r = (t || $('[data-acao=bu-poe]')).getBoundingClientRect(); menuPoeEmBase(S.b.achadas, r.left, r.bottom); },
  'bu-abre'() { paginaBusca($('#pagina')); }, 'bu-mais'() { S.b.mostra += 50; listaBusca(); },
  'bu-limpa'() { S.b.f = { ...VAZIA }; S.b.topo = 0; procura(); desenhaBusca($('#pagina')); },
  async 'bu-importa'() { const t = await motor.invoke('arquivo_abre'); if (t) await importaPartidas(t); },
};
function cliqueBusca(d, t) {
  if (d.jogada) abreAchada(S.b.achadas[+d.jogada]);
  else if (d.menuJogada) { const r = t.getBoundingClientRect(); menuJogada(S.b.achadas[+d.menuJogada], r.left, r.bottom); }
  else return false;
  return true;
}
document.addEventListener('contextmenu', (e) => { const j = e.target.closest('[data-jogada]'); if (j) { e.preventDefault(); menuJogada(S.b.achadas[+j.dataset.jogada], e.clientX, e.clientY); } });
// Passar o mouse numa partida mostra como ela terminou.
document.addEventListener('pointermove', (e) => {
  const j = e.target.closest('[data-jogada]'); if (!j || S.aba !== 'busca') return;
  if (previa.alvo !== j || previa.hidden) { const x = S.b.achadas[+j.dataset.jogada], r = decodifica(x.c[11], x.c[12]); mini.virado = x.eu === -1; mini.mostra(r.pos, r.lances.at(-1)); previa.alvo = j; }
  posiciona(previa, e.clientX + 18, e.clientY + 22);
});
