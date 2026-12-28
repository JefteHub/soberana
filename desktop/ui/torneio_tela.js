'use strict';
// Telas dos torneios: a lista, a criação, a página do torneio (chaves, classificação, rodadas) e a mesa em que se assiste.
const FRASE_FORMATO = { chave: 'Quem perde sai. O campeão sai da final.', todos: 'Cada um enfrenta todos os outros.', suico: 'Ninguém sai. Cada rodada junta quem tem os mesmos pontos.', grupos: 'Os melhores de cada grupo vão para o mata-mata.', duelo: 'Dois adversários e quantas partidas você quiser.' };
const RITMOS_TN = [['s1', '1 s por lance'], ['s2', '2 s por lance'], ['s3', '3 s por lance'], ['s5', '5 s por lance'], ['s8', '8 s por lance'], ['s15', '15 s por lance'], ['s30', '30 s por lance'], ['s60', '1 min por lance'], ['m1,0', 'Bala, 1 + 0'], ['m3,2', 'Blitz, 3 + 2'], ['m5,0', 'Blitz, 5 + 0'], ['m10,5', 'Rápida, 10 + 5'], ['m30,0', 'Rápida, 30 min'], ['m60,0', 'Clássica, 1 hora']];
const chaveRitmo = (r) => (r.min ? `m${r.min},${r.inc}` : 's' + r.seg), deRitmo = (k) => { const [a, b] = k.slice(1).split(',').map(Number); return k[0] === 'm' ? { min: a, inc: b || 0 } : { seg: a }; };
const nomeRitmo = (r) => (r.min ? `${r.min} min${r.inc ? ` + ${r.inc} s` : ''} por jogador` : r.seg === 60 ? '1 min por lance' : `${r.seg} s por lance`);
const qtd = (n, um, muitos) => `${num(n)} ${n === 1 ? um : muitos}`;
function textoDuracao({ min, ate }) {
  const m = Math.max(1, Math.round(min)), h = Math.floor(m / 60), r = Math.round((m % 60) / 5) * 5;
  return (ate ? 'até ' : 'cerca de ') + (m < 90 ? qtd(m, 'minuto', 'minutos') : `${h + (r === 60 ? 1 : 0)} h${r && r < 60 ? ` ${r} min` : ''}`);
}
const nivelCurto = (i) => (NIVEIS[i].go ? 'Nível ' + NIVEIS[i].n : 'Força total');
const rostoLado = (t, l) => (l[0] === 't' ? pedraSosia(Torneios.nomeLado(t, l)) : Torneios.rosto(Torneios.jogador(t, l)));
const paisLado = (t, l) => (l[0] === 't' ? esc(sobLado(t, l)) : comBandeira(sobLado(t, l)));
const sobLado = (t, l) => { if (l[0] === 't') return TR.doTime(t, l).map((x) => Torneios.nome(Torneios.jogador(t, x))).join(', '); const p = Torneios.jogador(t, l); return p.pais || (p.tipo === 'eu' ? 'Você' : p.tipo === 'e' ? 'Engine' : ''); };

// ---------- modelos ----------
const FRIOS = ['Alexander Shvartsman', 'Vasily Sokov', 'Zinovy Tsirik', 'Iser Kuperman', 'Boris Blinder', 'Viktor Litvinovich', 'Igor Timkovsky', 'Vitaly Gabrielyan'];
const MODELOS_TN = [
  { nome: 'Torneio das lendas', frase: 'Oito lendas no mata-mata, das quartas até a final.', mestres: () => FRIOS, o: { formato: 'chave', jogosPor: 2, terceiro: true } },
  { nome: 'Shvartsman × Sokov', frase: 'Dois gênios de épocas diferentes, em dez partidas.', mestres: () => FRIOS.slice(0, 2), o: { formato: 'duelo', jogosPor: 10, desempata: false, sorteia: false }, cena: 'duelo' },
  { nome: 'Copa dos campeões mundiais', frase: 'Quem já foi campeão do mundo, em grupos e mata-mata.', mestres: (l) => l.filter((m) => /^Campeão (mundial|do primeiro mundial)/.test(m.titulo)).map((m) => m.nome), o: { formato: 'grupos', grupos: 4, passam: 2, jogosPor: 1 }, cena: 'mundo' },
  { nome: 'Brasil × União Soviética', frase: 'Um duelo de times, com quatro tabuleiros.', times: () => [['Brasil', ['Lourival Mendes França', 'Douglas Diniz', 'Genaldo Gonzaga', 'Augusto Carvalho']], ['União Soviética', ['Iser Kuperman', 'Vasily Sokov', 'Zinovy Tsirik', 'Viktor Litvinovich']]], o: { formato: 'duelo', equipes: true, jogosPor: 2, sorteia: false }, cena: 'times' },
  { nome: 'Você contra as lendas', frase: 'Entre na chave e tente chegar à final.', eu: true, mestres: () => FRIOS.slice(0, 7), o: { formato: 'chave', jogosPor: 1, ritmo: { min: 10, inc: 5 }, nivel: 3 }, cena: 'voce' },
];
const fichaMestre = (m, o, time = 0) => ({ tipo: 'm', nome: m.nome, pais: m.pais, titulo: m.titulo, nivel: o.nivel, time });
function deModelo(k) {
  const M = MODELOS_TN[k], o = Torneios.novo({ nome: M.nome, ...structuredClone(M.o) }), l = sosias.mestres, acha = (n) => l.find((m) => m.nome === n);
  if (M.times) for (const [i, [nome, x]] of M.times().entries()) { o.times.push({ nome }); for (const n of x) o.jog.push(fichaMestre(acha(n), o, i)); } else for (const n of M.mestres(l)) o.jog.push(fichaMestre(acha(n), o));
  if (M.eu) o.jog.push({ tipo: 'eu', nome: 'Você', nivel: o.nivel, time: 0 });
  return o;
}

// ---------- páginas ----------
async function paginaTorneios(P) {
  marcaTorneio(); if (!sosias.mestres) { P.innerHTML = '<div class="carregando"><h1>Torneios</h1></div>'; await sosias.listaMestres(); if (S.aba !== 'torneios' || S.t) return; }
  const topo = P.scrollTop, k = Torneios.cria ? 'c' : Torneios.ver?.id || 'l', lado = $('.tn-chaves', P)?.scrollLeft || 0; P.innerHTML = Torneios.cria ? htmlCriaTorneio() : Torneios.ver ? htmlTorneio(Torneios.ver) : htmlListaTorneios();
  P.scrollTop = paginaTorneios.era === k ? topo : 0; paginaTorneios.era = k; const c = $('.tn-chaves', P); if (c) c.scrollLeft = lado; pintaAoVivo();
}
// O destaque da lista já vem sorteado: a chave que aparece é a que vai ser jogada.
let vitrineTn = null;
const vitrine = () => (vitrineTn ??= Torneios.prepara(deModelo(0)));
const quantosTn = (t) => (t.equipes ? qtd(t.times.length, 'time', 'times') : qtd(t.jog.length, 'jogador', 'jogadores'));
function htmlListaTorneios() {
  const feitas = (t) => t.confs.flatMap((c) => c.jogos).filter((x) => x.r !== null).length;
  const aberto = (t) => { const f = feitas(t), N = TR.previstas(t), vivo = Torneios.anda(t); return `<button class="tn-item" data-tn-abre="${t.id}">${formatoTn(t.formato)}<span><strong>${esc(t.nome)}</strong><small>${TR.FORMATOS[t.formato]}, ${quantosTn(t)}</small></span><span class="tn-estado ${vivo ? 'vivo' : ''}">${vivo ? 'Ao vivo' : f ? `${f} de ${N}` : 'Não começou'}</span><progress max="${N}" value="${f}" aria-label="${f} de ${N} partidas"></progress></button>`; };
  const pronto = (t) => `<button class="tn-item feito" data-tn-abre="${t.id}">${t.campeao ? `<span class="tn-dono">${rostoLado(t, t.campeao)}${TACA_TN}</span>` : formatoTn(t.formato)}<span><strong>${esc(t.campeao ? Torneios.nomeLado(t, t.campeao) : 'Empate')}</strong><small>${esc(t.nome)}</small></span></button>`;
  const secao = (h, l, f, k) => (l.length ? `<section class="tn-secao"><h2>${h}</h2><div class="tn-lista ${k}">${l.map(f).join('')}</div></section>` : ''), v = vitrine(), T = TR.total(v);
  const modelo = (m, i) => { if (!m.cena) return ''; const o = deModelo(i); return `<button data-tn-modelo="${i}">${CENAS_TN[m.cena](o)}<span><strong>${esc(m.nome)}</strong><small>${esc(m.frase)}</small></span></button>`; };
  return `<div class="torneios"><header class="tn-cab"><h1>Torneios</h1><button data-tn="novo" class="forte">Criar torneio</button></header>
    ${secao('Em andamento', Torneios.l.filter((t) => !t.fim), aberto, '')}
    <section class="tn-vitrine"><header><div><h2>${esc(v.nome)}</h2><p>Oito campeões no mata-mata. ${qtd(T, 'partida', 'partidas')}, ${textoDuracao(Torneios.duracao(v, T))}.</p></div><div class="botoes"><button data-tn="sorteia">Sortear de novo</button><button data-tn-modelo="0">Personalizar</button><button class="forte" data-tn="vitrine">Começar</button></div></header>${htmlChaves(v, true)}</section>
    <section class="tn-secao"><h2>Outros torneios prontos</h2><div class="tn-modelos">${MODELOS_TN.map(modelo).join('')}</div></section>
    ${secao('Campeões', Torneios.l.filter((t) => t.fim), pronto, 'feitos')}
    <p class="fraco tn-nota">Os jogadores são sósias: a Soberana joga com as aberturas e os hábitos que eles mostraram nas partidas guardadas.</p></div>`;
}

// ---------- criar ----------
const mesmoJog = (p, q) => p.tipo === q.tipo && p.nome === q.nome;
function quemPode(o) { // quem aparece para escolher
  if (o.lista === 's') return sosias.l.filter((x) => !x.mestre).map((x) => ({ tipo: 's', quem: x.id, nome: x.nome, pais: x.pais || '', titulo: x.pontos ? `${num(x.pontos)} pontos` : '' }));
  return sosias.mestres.filter((m) => (o.lista !== 'm' ? m.lenda : true)).map((m) => ({ tipo: 'm', nome: m.nome, pais: m.pais, titulo: tituloCurto(m.titulo) }));
}
function htmlCriaTorneio() {
  const o = Torneios.cria, n = o.equipes ? o.times.length : o.jog.length, sel = (k, l, v, r = '') => `<select data-tn-op="${k}" ${r}>${l.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`, linha = (t, s, c) => `<label class="tn-op"><span><strong>${t}</strong>${s ? `<small>${s}</small>` : ''}</span>${c}</label>`, liga = (k) => `<input type="checkbox" role="switch" data-tn-op="${k}" ${o[k] ? 'checked' : ''}>`;
  o.lista ||= 'g'; const busca = (o.busca || '').toLowerCase(), gente = quemPode(o).filter((p) => !busca || (p.nome + ' ' + p.pais).toLowerCase().includes(busca));
  const niveis = NIVEIS.map((x, i) => [i, nivelCurto(i)]), quem = (p, i) => `<li draggable="true" data-tn-puxa="${i}">${Torneios.rosto(p)}<span><strong>${esc(Torneios.nome(p))}</strong><small>${esc(p.tipo === 'p' ? 'Você anota o resultado' : p.tipo === 'eu' ? 'Joga na aba Jogar' : p.pais ? '' : 'Engine')}${comBandeira(p.pais)}</small></span>${Torneios.humano(p) ? '' : `<select data-tn-nivel="${i}" aria-label="Força de ${esc(Torneios.nome(p))}">${niveis.map(([a, b]) => `<option value="${a}" ${a === p.nivel ? 'selected' : ''}>${b}</option>`).join('')}</select>`}<button type="button" data-tn-tira="${i}" title="Tirar" aria-label="Tirar ${esc(Torneios.nome(p))}">×</button></li>`;
  const lista = o.equipes ? `<div class="tn-times">${o.times.map((x, k) => `<section class="${o.ativo === k ? 'ativo' : ''}" data-tn-time="${k}"><header>${pedraSosia(x.nome || '?')}<input data-tn-nome="${k}" value="${esc(x.nome)}" maxlength="40" aria-label="Nome do time"><button type="button" data-tn-tiratime="${k}" title="Tirar o time" aria-label="Tirar o time">×</button></header><ol>${o.jog.map((p, i) => (p.time === k ? quem(p, i) : '')).join('')}</ol><p class="fraco">${o.ativo === k ? 'Quem você escolher entra aqui.' : 'Clique para pôr jogadores neste time.'}</p></section>`).join('')}<button type="button" class="tn-mais" data-tn="time">+ Novo time</button></div>`
    : o.jog.length ? `<ol class="tn-escolhidos">${o.jog.map(quem).join('')}</ol>` : '<p class="tn-vazio">Escolha os jogadores na lista abaixo.</p>';
  const falta = TR.falta(o), total = falta ? 0 : TR.total(o), eu = o.jog.some((p) => p.tipo === 'eu');
  return `<div class="torneios tn-cria"><button class="tn-volta" data-tn="lista">${IC('<path d="m15 5-7 7 7 7"/>')}Torneios</button>
    <header class="tn-cab"><input id="tn-nome" value="${esc(o.nome)}" placeholder="${esc(Torneios.nomePadrao(o) === 'Torneio' ? 'Nome do torneio' : Torneios.nomePadrao(o))}" maxlength="60" aria-label="Nome do torneio" autocomplete="off" spellcheck="false"></header>
    <div class="tn-duas"><div>
      <section class="tn-formatos" role="group" aria-label="Formato">${Object.entries(TR.FORMATOS).map(([k, t]) => `<button data-tn-formato="${k}" aria-pressed="${o.formato === k}">${formatoTn(k)}<strong>${t}</strong><small>${FRASE_FORMATO[k]}</small></button>`).join('')}</section>
      <section class="tn-bloco"><header class="linha"><h2>${o.equipes ? 'Times' : 'Jogadores'}</h2><div class="tn-alterna" role="group"><button data-tn-modo="0" aria-pressed="${!o.equipes}">Individual</button><button data-tn-modo="1" aria-pressed="${o.equipes}">Por times</button></div></header>${lista}</section>
      <section class="tn-bloco"><header class="linha"><h2>Adicionar</h2><div class="tn-rapido"><button data-tn="eu" ${eu ? 'disabled' : ''}>Eu</button><button data-tn="soberana">Soberana</button><button data-tn="pessoa" title="Alguém de verdade: você anota o resultado">Outra pessoa</button></div></header>
        <div class="tn-filtros"><div class="tn-alterna" role="group">${[['g', 'Lendas'], ['m', 'Mestres'], ['s', 'Meus sósias']].map(([k, t]) => `<button data-tn-lista="${k}" aria-pressed="${o.lista === k}">${t}</button>`).join('')}</div><input type="search" id="tn-busca" placeholder="Nome ou país" value="${esc(o.busca || '')}" aria-label="Buscar jogador" autocomplete="off">${gente.length ? `<button data-tn="todos">Escolher todos</button>` : ''}</div>
        ${gente.length ? `<div class="cartas-sosia">${gente.map((p, i) => `<button class="carta-sosia" data-tn-gente="${i}" aria-pressed="${o.jog.some((q) => mesmoJog(p, q))}">${pedraSosia(p.nome)}<span><strong>${esc(p.nome)}</strong><small>${esc(p.titulo)}<br>${comBandeira(p.pais)}</small></span></button>`).join('')}</div>` : `<p class="fraco">${o.lista === 's' && !busca ? 'Crie sósias de jogadores do Lidraughts em Jogar, Personalizar. Eles aparecem aqui.' : 'Ninguém com esse nome.'}</p>`}</section>
    </div><aside><section class="tn-bloco"><h2>Regras</h2>
      ${linha('Tempo', o.ritmo.min ? 'Quem fica sem tempo perde.' : 'Igual para os dois lados.', sel('ritmo', RITMOS_TN, chaveRitmo(o.ritmo)))}
      ${linha('Força', 'Fora das partidas de cada um. Dá para mudar jogador por jogador.', sel('nivel', niveis, o.nivel))}
      ${linha(o.formato === 'duelo' ? 'Partidas' : 'Partidas por confronto', o.equipes ? 'Em cada tabuleiro.' : 'As cores se alternam.', sel('jogosPor', (o.formato === 'duelo' ? [1, 2, 4, 6, 8, 10, 12, 20] : [1, 2, 4, 6]).map((x) => [x, x]), o.jogosPor))}
      ${linha('Aberturas', o.abertura === 't' ? 'Três lances sorteados, iguais na partida com as cores trocadas.' : o.abertura === 'n' ? 'Cada um joga o que costuma jogar.' : 'Todas as partidas começam por ela.', sel('abertura', [['n', 'Livres'], ['t', 'Sorteadas'], ...aberturasEmOrdem().map(([x]) => [x, x])], o.abertura))}
      ${o.formato === 'todos' ? linha('Turnos', '', sel('voltas', [[1, '1'], [2, '2, ida e volta']], o.voltas)) : ''}${o.formato === 'suico' ? linha('Rodadas', '', sel('rodadas', Array.from({ length: Math.max(1, Math.min(13, n - 1 + (n % 2))) }, (_, i) => [i + 1, i + 1]), o.rodadas)) : ''}
      ${o.formato === 'grupos' ? linha('Grupos', '', sel('grupos', [2, 3, 4, 6, 8].map((x) => [x, x]), o.grupos)) + linha('Passam de cada grupo', '', sel('passam', [1, 2, 4].map((x) => [x, x]), o.passam)) : ''}
      ${o.formato === 'chave' || o.formato === 'grupos' ? linha('Disputa do terceiro lugar', '', liga('terceiro')) : ''}${o.formato === 'duelo' ? linha('Desempate', 'Partidas rápidas se terminar igual.', liga('desempata')) : ''}
      ${o.formato === 'duelo' ? '' : linha('Sortear a ordem', o.sorteia ? '' : 'Vale a ordem da lista. Arraste para mudar.', liga('sorteia'))}</section>
      <section class="tn-bloco tn-resumo"><strong>${falta ? esc(falta) : `${qtd(total, 'partida', 'partidas')}, ${textoDuracao(Torneios.duracao(o, total))}`}</strong>${!falta && (o.formato === 'chave' || (o.formato === 'duelo' && o.desempata) || o.formato === 'grupos') ? '<small>Se houver empate, entram duas partidas com metade do tempo e abertura sorteada. Se continuar, mais duas. Na última, o empate serve às pretas.</small>' : ''}<button class="forte" data-tn="cria" ${falta ? 'disabled' : ''}>Criar torneio</button></section></aside></div></div>`;
}

// ---------- a página do torneio ----------
const pontosConf = (t, c) => { const s = TR.placar(t, c); return { a: s.a, b: s.b, des: c.jogos.some((x) => x.des) ? [s.da, s.db] : null, tem: c.jogos.some((x) => x.r !== null) }; };
const vivoAqui = (t, c) => Torneios.anda(t) && Torneios.mesa?.torneio.c === c && !Torneios.mesa.fim;
const nomeChave = (t, l) => { const n = Torneios.nomeLado(t, l), p = l[0] !== 't' && Torneios.jogador(t, l), x = n.split(' '); return p && p.tipo === 'm' && x.length > 1 ? `${n[0]}. ${x.at(-1)}` : n; };
function htmlConf(t, c) {
  if (c.direto) return '<span class="tn-conf direto" aria-hidden="true"></span>';
  const s = pontosConf(t, c), l = (x, p, d) => (x ? `<span class="tn-l ${c.fim ? (c.v === x ? 'v' : 'd') : ''}">${rostoLado(t, x)}<b title="${esc(Torneios.nomeLado(t, x))}">${esc(nomeChave(t, x))}</b>${s.tem ? `<output>${d !== undefined ? `<small>${d}</small>` : ''}${p}</output>` : ''}</span>` : '<span class="tn-l vaga"><i></i><b>A definir</b></span>');
  return `<button class="tn-conf ${vivoAqui(t, c) ? 'vivo' : ''} ${c.fim ? 'fim' : ''}" data-tn-conf="${c.id}" ${c.a && c.b ? '' : 'disabled'}>${l(c.a, s.a, s.des?.[0])}${l(c.b, s.b, s.des?.[1])}</button>`;
}
const larguraDois = matchMedia('(min-width:1180px)'); larguraDois.onchange = () => { if (S.aba === 'torneios' && !S.t && !Torneios.cria) pinta(); };
const doisLados = (t) => TR.rodadasChave(t) === 2 || (TR.rodadasChave(t) === 3 && larguraDois.matches);
const parada = (h, sim) => (sim ? h.replace(/<button class="tn-conf/g, '<button disabled class="tn-conf') : h);
function htmlChaves(t, fixa = false) {
  const R = TR.rodadasChave(t), T = (r) => t.confs.filter((c) => c.f === 'm' && c.rod === r && !(r === R - 1 && c.mesa)).sort((a, b) => a.mesa - b.mesa), terceiro = t.confs.find((c) => c.f === 'm' && c.rod === R - 1 && c.mesa === 1);
  if (!R) return '<p class="tn-vazio">As chaves aparecem quando os grupos terminarem.</p>';
  const dois = doisLados(t), col = (r, lado = -1) => { const l = T(r).filter((c) => lado < 0 || (c.mesa < 2 ** (R - 2 - r)) === !lado), p = []; for (let i = 0; i < l.length; i += 2) p.push(l.slice(i, i + 2)); return `<section class="tn-col"><h3>${TR.nomeFase(t, r)}</h3><div>${p.map((x) => `<div class="tn-par ${x.length < 2 ? 'so' : ''} ${x.every((c) => c.direto) ? 'nada' : x.some((c) => c.direto) ? 'um' : ''}">${x.map((c) => `<div class="tn-vaga ${c.direto ? 'direto' : ''} ${r && [2 * c.mesa, 2 * c.mesa + 1].every((m) => T(r - 1).find((y) => y.mesa === m)?.direto) ? 'primeira' : ''}">${htmlConf(t, c)}</div>`).join('')}</div>`).join('')}</div></section>`; };
  if (dois) {
    const asa = (k) => `<div class="tn-asa ${k ? 'dir' : ''}">${Array.from({ length: R - 1 }, (_, r) => col(r, k)).join('')}</div>`, f = T(R - 1)[0];
    return parada(`<div class="tn-dois r${R}">${asa(0)}<section class="tn-centro ${t.campeao ? 'tem' : ''}"><h3>Final</h3><div><div class="tn-alto">${t.campeao ? `${rostoLado(t, t.campeao)}<small>Campeão</small><strong>${esc(Torneios.nomeLado(t, t.campeao))}</strong>` : TACA_TN}</div>${htmlConf(t, f)}<div class="tn-baixo">${terceiro ? `<h3>Terceiro lugar</h3>${htmlConf(t, terceiro)}` : ''}</div></div></section>${asa(1)}</div>`, fixa);
  }
  return parada(`<div class="tn-chaves">${Array.from({ length: R }, (_, r) => col(r)).join('')}<section class="tn-col tn-fim ${t.campeao ? 'tem' : ''}"><h3>Campeão</h3><div>${t.campeao ? `<div class="tn-coroa">${rostoLado(t, t.campeao)}<strong>${esc(Torneios.nomeLado(t, t.campeao))}</strong></div>` : `<div class="tn-coroa">${TACA_TN}</div>`}</div></section></div>
    ${terceiro ? `<div class="tn-terceiro"><h3>Terceiro lugar</h3>${htmlConf(t, terceiro)}</div>` : ''}`, fixa);
}
function htmlClassifica(t, g = null) {
  const T = TR.classifica(t, g), corta = t.formato === 'grupos' ? t.passam : 0, time = !t.equipes && t.jog.some((p) => p.pais);
  return `<table class="tn-tab"><thead><tr><th>Lugar</th><th>${t.equipes ? 'Time' : 'Nome'}</th>${time ? '<th class="esconde">País</th>' : ''}<th>Jogos</th><th title="Vitórias">V</th><th title="Empates">E</th><th title="Derrotas">D</th><th title="${t.equipes ? 'Pontos nos tabuleiros' : t.formato === 'suico' ? 'Soma dos pontos dos adversários' : 'Sonneborn-Berger: vale mais pontuar contra quem foi bem'}">${t.equipes ? 'Tabuleiros' : 'Desempate'}</th><th>Pontos</th></tr></thead><tbody>${T.map((x, i) => `<tr class="${i < corta ? 'passa' : ''} ${t.fim && x.l === t.campeao ? 'um' : ''}"><td>${i + 1}</td><td><span>${rostoLado(t, x.l)}<b>${esc(Torneios.nomeLado(t, x.l))}</b></span></td>${time ? `<td class="esconde">${paisLado(t, x.l)}</td>` : ''}<td>${x.j}</td><td>${x.v}</td><td>${x.e}</td><td>${x.d}</td><td>${String(t.equipes ? x.tab : x.des).replace('.', ',')}</td><td><strong>${x.pts}</strong></td></tr>`).join('')}</tbody></table>`;
}
function htmlCruzada(t) {
  const T = TR.classifica(t), cel = (a, b) => { const l = t.confs.filter((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a)), p = l.map((c) => { const s = TR.placar(t, c); return s.faltam === c.jogos.length ? '' : c.a === a ? s.a : s.b; }).filter((x) => x !== ''); return `<td>${l[0] ? `<button data-tn-conf="${l[0].id}">${p.join(' ') || '·'}</button>` : ''}</td>`; };
  return `<div class="tn-rola"><table class="tn-tab tn-cruz"><thead><tr><th></th><th>${t.equipes ? 'Time' : 'Nome'}</th>${T.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>Pontos</th></tr></thead><tbody>${T.map((x, i) => `<tr><td>${i + 1}</td><td><span>${rostoLado(t, x.l)}<b>${esc(Torneios.nomeLado(t, x.l))}</b></span></td>${T.map((y, k) => (i === k ? '<td class="eu"></td>' : cel(x.l, y.l))).join('')}<td><strong>${x.pts}</strong></td></tr>`).join('')}</tbody></table></div>`;
}
function htmlRodadas(t) {
  const m = new Map(); for (const c of t.confs) { const k = c.f === 'm' ? 'm' + c.rod + (c.rod === TR.rodadasChave(t) - 1 && c.mesa ? 'x' : '') : 'r' + c.rod; if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  const linha = (c) => { const s = pontosConf(t, c); return c.direto ? (c.f === 'r' ? `<li class="tn-folga">${rostoLado(t, c.a)}<b>${esc(Torneios.nomeLado(t, c.a))}</b><span>folga na rodada</span></li>` : '') : `<li><button class="tn-linha ${vivoAqui(t, c) ? 'vivo' : ''}" data-tn-conf="${c.id}" ${c.a && c.b ? '' : 'disabled'}><b class="${c.v && c.v !== c.a ? 'd' : ''}">${c.a ? esc(Torneios.nomeLado(t, c.a)) + rostoLado(t, c.a) : 'A definir'}</b><output>${s.tem ? `${s.a} a ${s.b}` : vivoAqui(t, c) ? 'ao vivo' : ''}</output><b class="${c.v && c.v !== c.b ? 'd' : ''}">${c.b ? rostoLado(t, c.b) + esc(Torneios.nomeLado(t, c.b)) : 'A definir'}</b></button></li>`; };
  return `<div class="tn-rodadas">${[...m].map(([k, l]) => { const h = l.map(linha).join(''); return h ? `<section><h3>${k[0] === 'm' ? TR.nomeFase(t, l[0].rod, l[0].mesa && k.endsWith('x') ? 1 : 0) : `Rodada ${l[0].rod + 1}`}</h3><ul>${h}</ul></section>` : ''; }).join('')}</div>`;
}
function htmlDuelo(t) {
  const c = t.confs[0], s = TR.placar(t, c), lado = (l, p) => `<div class="tn-canto ${c.fim && c.v === l ? 'v' : ''}">${c.fim ? `<span class="tn-venceu">${c.v === l ? TACA_TN : ''}</span>` : ''}${rostoLado(t, l)}<h2>${esc(Torneios.nomeLado(t, l))}</h2><p>${paisLado(t, l)}</p><output>${p}</output></div>`;
  const pts = (x, l) => (x.r === null ? '' : TR.ladoDe(t, c, x.b) === l ? 1 + x.r : 1 - x.r), col = (l) => `<tr><td><b>${esc(Torneios.nomeLado(t, l))}</b></td>${c.jogos.map((x) => `<td class="${x.r === null ? '' : pts(x, l) === 2 ? 'v' : pts(x, l) ? 'e' : 'd'}">${pts(x, l)}</td>`).join('')}</tr>`;
  return `<section class="tn-duelo">${lado(c.a, s.a + s.da)}<span class="tn-x">×</span>${lado(c.b, s.b + s.db)}</section><div class="tn-rola"><table class="tn-tab tn-folha"><thead><tr><th></th>${c.jogos.map((x, i) => `<th>${x.des ? 'D' : ''}${x.des ? i - c.jogos.findIndex((y) => y.des) + 1 : i + 1}</th>`).join('')}</tr></thead><tbody>${col(c.a)}${col(c.b)}</tbody></table></div>${htmlJogosConf(t, c)}`;
}
// As partidas de um confronto, com o que dá para fazer em cada uma.
function htmlJogosConf(t, c) {
  const pode = !t.fim && !c.fim;
  return `<ol class="tn-jogos">${c.jogos.map((x, i) => {
    const b = Torneios.jogador(t, x.b), p = Torneios.jogador(t, x.p), vivo = vivoAqui(t, c) && Torneios.mesa.torneio.x === x, at = `data-c="${c.id}" data-i="${i}"`, fora = [b, p].some((q) => q.tipo === 'p'), minha = !fora && [b, p].some((q) => q.tipo === 'eu');
    return `<li class="${vivo ? 'vivo' : ''}"><span class="n">${x.des ? (x.des > 2 ? 'Decisiva' : 'Desempate') : i + 1}</span><span class="j"><span class="${x.r === 1 ? 'v' : ''}"><i class="pedrinha clara"></i>${esc(Torneios.nome(b))}</span><span class="${x.r === -1 ? 'v' : ''}"><i class="pedrinha"></i>${esc(Torneios.nome(p))}</span></span><span class="fraco">${x.r === null ? (vivo ? 'ao vivo' : '') : `${x.r ? (x.r > 0 ? '2 a 0' : '0 a 2') : '1 a 1'}${x.ab ? ', ' + esc(x.ab) : ''}`}</span><span class="b">${x.t ? `<button data-tn-ve="1" ${at}>Ver partida</button><button data-tn-revisa="1" ${at}>Revisar</button>` : vivo ? '<button class="forte" data-tn="assiste">Assistir</button>' : x.r === null && pode && fora ? [[1, '2 a 0'], [0, '1 a 1'], [-1, '0 a 2']].map(([r, s]) => `<button data-tn-anota="${r}" ${at}>${s}</button>`).join('') : x.r === null && pode && minha ? `<button class="forte" data-tn-minha="1" ${at}>Jogar</button>` : ''}</span></li>`;
  }).join('')}</ol>`;
}
const guiasTn = (t) => ({ duelo: [['duelo', 'Placar']], chave: [['chaves', 'Chaves'], ['rodadas', 'Confrontos']], todos: [['tabela', 'Classificação'], ['cruzada', 'Tabela cruzada'], ['rodadas', 'Rodadas']], suico: [['tabela', 'Classificação'], ['rodadas', 'Rodadas']], grupos: [['grupos', 'Grupos'], ['chaves', 'Chaves'], ['rodadas', 'Rodadas']] })[t.formato];
function htmlTorneio(t) {
  const G = guiasTn(t), g = (G.find(([k]) => k === Torneios.guia) || (t.formato === 'grupos' && TR.rodadasChave(t) ? G[1] : G[0]))[0], jogos = t.confs.flatMap((c) => c.jogos), f = jogos.filter((x) => x.r !== null).length, anda = Torneios.anda(t), minha = !t.fim && Torneios.minhaVez(t), engine = !t.fim && TR.proximo(t, (x) => Torneios.daEngine(t, x)), P = t.fim ? TR.podio(t) : [];
  const corpo = { duelo: () => htmlDuelo(t), chaves: () => htmlChaves(t), tabela: () => htmlClassifica(t), cruzada: () => htmlCruzada(t), rodadas: () => htmlRodadas(t), grupos: () => `<div class="tn-grupos">${TR.divide(t).map((_, i) => `<section><h3>Grupo ${'ABCDEFGH'[i]}</h3>${htmlClassifica(t, i)}</section>`).join('')}</div>` }[g]();
  return `<div class="torneios"><button class="tn-volta" data-tn="lista">${IC('<path d="m15 5-7 7 7 7"/>')}Torneios</button>
    <header class="tn-cab"><div><h1>${esc(t.nome)}</h1><p>${TR.FORMATOS[t.formato]}, ${t.equipes ? qtd(t.times.length, 'time', 'times') : qtd(t.jog.length, 'jogador', 'jogadores')}${t.jog.every((p) => p.tipo === 'p') ? '' : ', ' + nomeRitmo(t.ritmo)}${t.abertura === 't' ? ', aberturas sorteadas' : t.abertura !== 'n' ? ', ' + esc(t.abertura) : ''}</p></div>
      <div class="botoes">${t.fim ? '<button data-tn="repete">Jogar de novo</button>' : ''}${minha ? `<button class="${anda ? '' : 'forte'}" data-tn="minha">Jogar minha partida</button>` : ''}${anda ? '<button data-tn="para">Pausar</button>' : engine ? `<button class="${minha ? '' : 'forte'}" data-tn="liga">${f || engine.x.parcial ? 'Continuar' : 'Começar'}</button>` : ''}<button data-tn="opcoes" title="Opções do torneio" aria-label="Opções do torneio">•••</button></div></header>
    ${Torneios.erro ? `<p class="errado" role="alert">${esc(Torneios.erro)}</p>` : ''}
    ${P.length && t.formato !== 'duelo' && !(g === 'chaves' && doisLados(t)) ? `<section class="tn-podio">${P.map((l, i) => `<div class="p${i + 1}">${i ? '' : TACA_TN}${rostoLado(t, l)}<small>${['Campeão', 'Segundo lugar', 'Terceiro lugar'][i]}</small><strong>${esc(Torneios.nomeLado(t, l))}</strong></div>`).join('')}</section>` : t.fim ? '' : `<div class="tn-anda"><progress max="${TR.previstas(t)}" value="${f}"></progress><span>${f} de ${qtd(TR.previstas(t), 'partida', 'partidas')}</span></div>`}
    ${anda ? '<section id="tn-vivo"></section>' : ''}
    ${G.length > 1 ? `<div class="guias tn-guias" role="tablist">${G.map(([k, n]) => `<button role="tab" data-tn-guia="${k}" aria-selected="${k === g}">${n}</button>`).join('')}</div>` : ''}<div class="tn-corpo">${corpo}</div></div>`;
}
// O quadro da partida que está sendo jogada, na página do torneio.
function pintaAoVivo() {
  const e = $('#tn-vivo'), j = Torneios.mesa; if (!e) return; if (!j || Torneios.obra) { e.innerHTML = `<p class="tn-prepara">${esc(Torneios.obra || 'Preparando a partida')}</p>`; return; }
  const { t, c, x } = j.torneio, s = TR.placar(t, c), l = (cor) => { const id = cor === 1 ? x.b : x.p, p = Torneios.jogador(t, id); return `<div class="${!j.fim && j.ponta.pos.vez === cor ? 'vez' : ''}">${Torneios.rosto(p)}<span><strong>${esc(Torneios.nome(p))}</strong><small><i class="pedrinha ${cor === 1 ? 'clara' : ''}"></i>${COR[cor]}</small></span>${j.relogio ? `<time data-relogio="${cor}">${textoTempo(restante(j, cor))}</time>` : ''}</div>`; };
  const esp = !j.fim && (fundo.partida() || fundo.revisoes.size), n = caminho(j.ponta).length - 1;
  e.innerHTML = `<svg viewBox="0 0 800 800" aria-hidden="true">${desenhoPosicao(j.ponta.pos)}</svg><div class="tn-quem">${l(-1)}${l(1)}</div><div class="tn-lance"><small>${esc(faseDe(t, c))}${c.jogos.length > 1 ? `, partida ${c.jogos.indexOf(x) + 1} de ${c.jogos.length}` : ''}</small><strong>${s.a + s.da} a ${s.b + s.db}</strong><span>${j.fim ? esc(j.fim.vence ? `${COR[j.fim.vence]} vencem` : 'Empate') : esp ? 'Esperando a sua partida ou revisão' : j.ponta.txt ? `${Math.ceil(n / 2)}${n % 2 ? '.' : '...'} ${esc(verLance(j.ponta.txt))}` : 'Começando'}</span><button class="forte" data-tn="assiste">Assistir</button></div>`;
}
const faseDe = (t, c) => (c.f === 'm' ? TR.nomeFase(t, c.rod, c.rod === TR.rodadasChave(t) - 1 ? c.mesa : 0) : c.f === 'g' ? `Grupo ${'ABCDEFGH'[c.g]}, rodada ${c.rod + 1}` : `Rodada ${c.rod + 1}`);
// Bolinha de andamento no ícone da barra lateral.
function marcaTorneio() { const b = $('.trilho [data-aba=torneios]'), t = Torneios.rodando; if (!b) return; if (!t) { delete b.dataset.fundo; return; } const l = t.confs.flatMap((c) => c.jogos); b.dataset.fundo = 'anda'; b.style.setProperty('--feito', 100 * l.filter((x) => x.r !== null).length / (TR.previstas(t) || 1) + '%'); }

// ---------- a mesa ----------
function painelTorneio(P) {
  marcaTorneio(); const j = S.t, { t, c, x } = j.torneio, vivo = Torneios.anda(t) && j === Torneios.mesa && !j.fim, i = c.jogos.indexOf(x), outra = Torneios.anda(t) && j !== Torneios.mesa, longe = vivo && j.arv.atual !== j.ponta;
  const b = [j.fim && x.t && `<button class="forte" data-tn-revisa="1" data-c="${c.id}" data-i="${i}">Revisar partida</button>`, outra && '<button data-tn="assiste">Ver a partida ao vivo</button>', longe && '<button class="forte" data-acao="final">Voltar ao vivo</button>', vivo && '<button data-tn="para">Pausar</button>', !Torneios.rodando && !t.fim && !j.fim && '<button class="forte" data-tn="liga">Continuar</button>'].filter(Boolean).join('');
  P.innerHTML = `<header class="cartao tn-mesa"><button class="tn-volta" data-tn="sai">${IC('<path d="m15 5-7 7 7 7"/>')}${esc(t.nome)}</button></header>${htmlPartida(j.arv, 'A partida vai começar.')}<div class="cartao tn-comando">${curvaTorneio(j)}${b ? `<div class="botoes">${b}</div>` : ''}${vivo ? Autojogo.htmlRitmo() : ''}</div>`;
}
// Quem está melhor, do primeiro lance até agora: para cima, brancas.
function curvaTorneio(j) {
  const l = caminho(j.ponta).slice(1).map((n, i) => [i, notaExibida(n), n]).filter((x) => x[1] !== undefined && x[1] !== null).map(([i, cp, n]) => [i, valorRevisao(cp, n.pos), n]);
  if (l.length < 4) return ''; const m = Math.max(1, l.at(-1)[0]), X = (i) => (300 * i / m).toFixed(1), Y = (v) => (56 - 56 * v).toFixed(1), at = l.find((x) => x[2] === j.arv.atual) || l.at(-1);
  return `<svg class="tn-curva" viewBox="0 0 300 56" preserveAspectRatio="none" role="img" aria-label="Quem está melhor em cada lance"><rect width="300" height="56" fill="#0F1012"/><path d="M${X(l[0][0])} 56L${l.map(([i, v]) => `${X(i)} ${Y(v)}`).join('L')}L300 56z" fill="#DEE3E6"/><path d="M0 28h300" stroke="#8A919B" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M${X(at[0])} 0v56" stroke="#1C7ED6" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
// A coluna da esquerda: um jogador em cada ponta, do lado das próprias peças.
function pintaPlateia() {
  const e = $('#origem'), j = S.t, { t, c, x } = j.torneio, s = TR.placar(t, c), i = c.jogos.indexOf(x), n = agora(), f = Regras.fatos(n.pos.p), topo = cfg.virado ? 1 : -1;
  const lado = (cor) => {
    const id = cor === 1 ? x.b : x.p, p = Torneios.jogador(t, id), L = TR.ladoDe(t, c, id), vez = !j.fim && j.ponta.pos.vez === cor, falta = Math.max(0, 12 - (cor === 1 ? f.bp : f.wp));
    return `<section class="tn-lado ${vez ? 'vez' : ''} ${j.fim?.vence === cor ? 'venceu' : ''}">${Torneios.rosto(p)}<strong>${esc(Torneios.nome(p))}</strong><small>${p.pais ? comBandeira(p.pais) : esc(sobLado(t, id))}</small><p><i class="pedrinha ${cor === 1 ? 'clara' : ''}"></i>${COR[cor]}${contaPecas(f, cor)}</p>${j.relogio ? `<time data-relogio="${cor}">${textoTempo(restante(j, cor))}</time>` : ''}<output title="Pontos no confronto">${L === c.a ? s.a + s.da : s.b + s.db}</output><span class="tomadas" title="${falta} capturadas">${`<i class="${cor === 1 ? 'p' : ''}"></i>`.repeat(falta)}</span></section>`;
  };
  const ab = j.abertura || x.ab, fim = j.fim && (j.fim.vence ? `${COR[j.fim.vence]} vencem` : 'Empate');
  e.innerHTML = `${lado(topo)}<div class="tn-meio"><strong>${esc(faseDe(t, c))}</strong><span>${x.des ? (x.des > 2 ? 'Partida decisiva: o empate serve às pretas' : 'Desempate') : c.jogos.length > 1 ? `Partida ${i + 1} de ${c.jogos.length}` : ''}</span>${fim ? `<b>${fim}</b><span>${esc(j.fim.motivo || '')}</span>` : ab ? `<span>${esc(ab)}</span>` : ''}</div>${lado(-topo)}`;
}
// Antes de cada partida, os dois adversários frente a frente.
Torneios.apresenta = (j) => {
  $('#tn-vs')?.remove(); const { t, c, x } = j.torneio, s = TR.placar(t, c), i = c.jogos.indexOf(x), d = document.createElement('div'); d.id = 'tn-vs';
  const l = (id, cor) => { const p = Torneios.jogador(t, id); return `<div>${Torneios.rosto(p)}<strong>${esc(Torneios.nome(p))}</strong><span>${comBandeira(p.pais)}</span><small><i class="pedrinha ${cor === 1 ? 'clara' : ''}"></i>${COR[cor]}</small></div>`; };
  d.innerHTML = `<header><b>${esc(faseDe(t, c))}</b><span>${c.jogos.length > 1 ? `Partida ${i + 1} de ${c.jogos.length}` : esc(t.nome)}</span></header><section>${l(x.b, 1)}<i>${i ? `${(TR.ladoDe(t, c, x.b) === c.a ? s.a + s.da : s.b + s.db)} a ${(TR.ladoDe(t, c, x.b) === c.a ? s.b + s.db : s.a + s.da)}` : '×'}</i>${l(x.p, -1)}</section><footer>${j.abertura ? `Abertura: ${esc(j.abertura)}` : ''}</footer>`;
  $('.quadro').append(d); d.onclick = () => d.remove(); setTimeout(() => { d.classList.add('sai'); setTimeout(() => d.remove(), 300); }, 2500);
};
function assisteTorneio() { const j = Torneios.mesa; if (!j) return; $('#form').close(); S.t = j; j.segue = true; j.arv.atual = j.ponta; cfg.virado = false; Torneios.ver = j.torneio.t; pinta(); }
function veTorneio(t, c, i) { // uma partida que já terminou
  const x = c.jogos[i], arv = lePdn(x.t), L = (id) => ({ p: Torneios.jogador(t, id), nivel: 0 }); $('#form').close();
  arv.atual = arv.raiz; cfg.virado = false; S.t = { arv, ponta: ultimo(arv.raiz), eu: 0, auto: { 1: L(x.b), '-1': L(x.p) }, fim: { vence: x.r, motivo: x.motivo }, pensando: false, torneio: { t, c, i, x } }; pinta();
}
function abreConf(t, c) {
  const d = $('#form'), s = TR.placar(t, c), l = (id, p) => `<div class="${c.fim && c.v === id ? 'v' : ''}">${rostoLado(t, id)}<strong>${esc(Torneios.nomeLado(t, id))}</strong><small>${paisLado(t, id)}</small><output>${p}</output></div>`;
  d.innerHTML = `<form method="dialog" class="tn-dialogo"><h2>${esc(faseDe(t, c))}</h2><section class="tn-face">${l(c.a, s.a + s.da)}<i>×</i>${l(c.b, s.b + s.db)}</section>${htmlJogosConf(t, c)}<div class="botoes"><button>Fechar</button></div></form>`; if (!d.open) d.showModal();
}

// ---------- cliques ----------
const ACAO_TN = {
  sorteia() { vitrineTn = null; pinta(); }, vitrine() { const t = Torneios.adota(vitrine()); vitrineTn = null; Torneios.liga(t); pinta(); },
  lista() { Torneios.cria = Torneios.ver = null; pinta(); }, novo() { Torneios.cria = Torneios.novo(); pinta(); },
  cria() { Torneios.comeca(Torneios.cria); pinta(); },
  liga() { Torneios.liga(Torneios.ver); pinta(); }, para() { Torneios.para(); }, assiste: assisteTorneio, sai() { Torneios.ver = S.t.torneio.t; S.t = null; $('#tn-vs')?.remove(); pinta(); },
  minha() { const v = Torneios.minhaVez(Torneios.ver); if (v) return Torneios.minha(Torneios.ver, v.c, v.i); }, 'volta-minha'() { Torneios.ver = S.j.torneio.t; S.t = null; troca('torneios'); },
  repete() { const t = Torneios.ver; Torneios.cria = Torneios.novo({ ...structuredClone({ nome: t.nome, formato: t.formato, equipes: t.equipes, jog: t.jog, times: t.times, jogosPor: t.jogosPor, voltas: t.voltas, rodadas: t.rodadas, grupos: t.grupos, passam: t.passam, terceiro: t.terceiro, sorteia: t.sorteia, desempata: t.desempata, ritmo: t.ritmo, abertura: t.abertura }) }); Torneios.ver = null; pinta(); },
  opcoes(b) {
    const t = Torneios.ver, r = b.getBoundingClientRect(), tem = t.confs.flatMap((c) => c.jogos).filter((x) => x.t);
    abreMenu(r.right - 220, r.bottom + 4, [tem.length && ['Salvar as partidas (PDN)', async () => { if (await motor.invoke('arquivo_salva', { nome: t.nome.replace(/[\\/:*?"<>|]/g, '') + '.pdn', texto: comMeuNome(tem.map((x) => x.t).join('\n\n')) })) avisa('Partidas salvas.'); }], !t.fim && ['Criar outro igual', ACAO_TN.repete], ['Excluir torneio', async () => { await Torneios.apaga(t); pinta(); }, 'Excluir mesmo? Não dá para desfazer']].filter(Boolean));
  },
  eu() { poeJogador({ tipo: 'eu', nome: 'Você' }); }, soberana() { poeJogador({ tipo: 'e', nome: 'Soberana' }); },
  pessoa() { const d = $('#form'); d.innerHTML = '<form class="tn-pessoa"><h2>Outra pessoa</h2><p class="fraco">Para torneios de verdade: as partidas são jogadas fora do programa e você anota o resultado.</p><label for="tn-pessoa">Nome</label><input id="tn-pessoa" maxlength="40" autocomplete="off" required><div class="botoes"><button type="button" data-tn="fecha">Cancelar</button><button class="forte">Adicionar</button></div></form>'; d.showModal(); $('form', d).onsubmit = (e) => { e.preventDefault(); const nome = $('#tn-pessoa').value.trim(); if (!nome) return; d.close(); poeJogador({ tipo: 'p', nome }); }; },
  fecha() { $('#form').close(); }, time() { const o = Torneios.cria; o.times.push({ nome: `Time ${o.times.length + 1}` }); o.ativo = o.times.length - 1; pinta(); },
  todos() { const o = Torneios.cria, b = (o.busca || '').toLowerCase(); for (const p of quemPode(o)) if ((!b || (p.nome + ' ' + p.pais).toLowerCase().includes(b)) && !o.jog.some((q) => mesmoJog(p, q)) && o.jog.length < 64) o.jog.push({ ...p, nivel: o.nivel, time: o.ativo ?? 0 }); pinta(); },
};
function poeJogador(p) { const o = Torneios.cria; if (o.jog.length >= 64) return avisa('O limite é de 64 participantes.'); if (o.equipes && !o.times.length) o.times.push({ nome: 'Time 1' }); o.jog.push({ pais: '', titulo: '', ...p, nivel: o.nivel, time: Math.min(o.ativo ?? 0, Math.max(0, o.times.length - 1)) }); pinta(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button, [data-tn-time]'); if (!b || b.disabled) return; const d = b.dataset, o = Torneios.cria, t = S.t?.torneio.t || Torneios.ver, conf = d.c && t?.confs.find((c) => c.id === d.c);
  const erro = (x) => { $('#form').close(); avisa(String(x.message || x)); };
  if (d.tn) { Promise.resolve().then(() => ACAO_TN[d.tn](b)).catch(erro); return; }
  if (S.aba !== 'torneios') return;
  if (d.tnAbre) { Torneios.ver = Torneios.l.find((x) => x.id === d.tnAbre); Torneios.guia = null; Torneios.erro = ''; return pinta(); }
  if (d.tnModelo) { Torneios.cria = deModelo(+d.tnModelo); return pinta(); }
  if (d.tnConf) return abreConf(t, t.confs.find((c) => c.id === d.tnConf));
  if (d.tnGuia) { Torneios.guia = d.tnGuia; return pinta(); }
  if (d.tnVe) return veTorneio(t, conf, +d.i);
  if (d.tnRevisa) { $('#form').close(); const x = conf.jogos[+d.i]; revisa(lePdn(x.t), Torneios.jogador(t, x.b).tipo === 'eu' ? 1 : Torneios.jogador(t, x.p).tipo === 'eu' ? -1 : 0); return; }
  if (d.tnAnota) { Torneios.anotaFora(t, conf, +d.i, +d.tnAnota); if ($('#form').open) abreConf(t, conf); return; }
  if (d.tnMinha) { $('#form').close(); Torneios.minha(t, conf, +d.i).catch(erro); return; }
  if (!o) return;
  if (d.tnFormato) { o.formato = d.tnFormato; if (o.formato === 'duelo' && o.jogosPor < 4) o.jogosPor = 10; else if (o.formato !== 'duelo' && o.jogosPor > 6) o.jogosPor = 2; }
  else if (d.tnModo) { o.equipes = d.tnModo === '1'; if (o.equipes && o.times.length < 2) { o.times = [{ nome: 'Time 1' }, { nome: 'Time 2' }]; o.jog.forEach((p, i) => { p.time = i % 2; }); } o.ativo ??= 0; }
  else if (d.tnLista) o.lista = d.tnLista;
  else if (d.tnGente) { const b0 = (o.busca || '').toLowerCase(), p = quemPode(o).filter((q) => !b0 || (q.nome + ' ' + q.pais).toLowerCase().includes(b0))[+d.tnGente], i = o.jog.findIndex((q) => mesmoJog(p, q)); if (i < 0) return poeJogador(p); o.jog.splice(i, 1); }
  else if (d.tnTira) o.jog.splice(+d.tnTira, 1);
  else if (d.tnTiratime) { const k = +d.tnTiratime; o.times.splice(k, 1); o.jog = o.jog.filter((p) => p.time !== k); for (const p of o.jog) if (p.time > k) p.time--; o.ativo = Math.max(0, Math.min(o.ativo, o.times.length - 1)); }
  else if (d.tnTime && !e.target.closest('input, select')) { if (o.ativo === +d.tnTime) return; o.ativo = +d.tnTime; }
  else return; pinta();
});
document.addEventListener('input', (e) => {
  const o = Torneios.cria, t = e.target, d = t.dataset; if (!o || S.aba !== 'torneios') return;
  if (t.id === 'tn-nome') { o.nome = t.value; return; }
  if (t.id === 'tn-busca') { o.busca = t.value; const k = t.selectionStart; pinta(); const n = $('#tn-busca'); n.focus(); n.setSelectionRange(k, k); return; }
  if (d.tnNome) { o.times[+d.tnNome].nome = t.value; return; }
  if (d.tnNivel) { o.jog[+d.tnNivel].nivel = +t.value; return pinta(); }
  const k = d.tnOp; if (!k) return;
  if (k === 'ritmo') o.ritmo = deRitmo(t.value); else if (k === 'abertura') o.abertura = t.value; else if (t.type === 'checkbox') o[k] = t.checked; else o[k] = +t.value;
  if (k === 'nivel') for (const p of o.jog) p.nivel = o.nivel; pinta();
});
// Arrastar um jogador muda a ordem ou o time.
let tnPuxa = -1;
document.addEventListener('dragstart', (e) => { const l = e.target.closest?.('[data-tn-puxa]'); if (l) { tnPuxa = +l.dataset.tnPuxa; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
document.addEventListener('dragover', (e) => { if (tnPuxa >= 0 && e.target.closest?.('[data-tn-puxa], [data-tn-time]')) e.preventDefault(); });
document.addEventListener('drop', (e) => { if (tnPuxa < 0) return; const l = e.target.closest?.('[data-tn-puxa]'), k = e.target.closest?.('[data-tn-time]'), o = Torneios.cria; if (!o || (!l && !k)) return; e.preventDefault(); const [p] = o.jog.splice(tnPuxa, 1); if (k) p.time = +k.dataset.tnTime; o.jog.splice(l ? +l.dataset.tnPuxa : o.jog.length, 0, p); tnPuxa = -1; pinta(); });
document.addEventListener('dragend', () => { tnPuxa = -1; });
