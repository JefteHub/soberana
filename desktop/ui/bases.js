'use strict';
// Bases próprias: coleções com nome (por tema, torneio, jogador...) de partidas de qualquer origem.
// A base guarda só as chaves das partidas; as partidas continuam onde já estavam (programa, importadas, jogadas aqui).
// Guardadas em localStorage ('sob.bases'): [{ id, nome, ids: [chave] }].

// Partidas jogadas aqui não têm número fixo (apagar uma muda as outras), então a chave usa data e lances.
const chaveBase = (x) => (x.c[0][0] === 'M' ? 'M|' + x.c[9] + x.c[12] : x.c[0]);
const chaveIgual = (x) => [x.c[11], x.c[12], x.c[1], x.c[2], x.c[9]].join('|'); // a mesma partida vinda de duas fontes
let cacheBases = null;
const listaBases = () => (cacheBases ??= (dado('bases') || []).map((b) => ({ ...b, set: new Set(b.ids) })));
function salvaBases(bases = listaBases()) {
  dado('bases', bases.map(({ id, nome, ids }) => ({ id, nome, ids })));
  cacheBases = null;
}
const baseDe = (id) => listaBases().find((b) => b.id === id);
function poeNaBase(b, partidas) {
  let novas = 0;
  for (const x of partidas) { const k = chaveBase(x); if (!b.set.has(k)) { b.set.add(k); b.ids.push(k); novas++; } }
  salvaBases(); return novas;
}
function tiraDaBase(b, partidas) {
  const fora = new Set(partidas.map(chaveBase)); b.ids = b.ids.filter((k) => !fora.has(k)); salvaBases();
}
// Partidas da base que ainda existem, na ordem em que foram postas.
function partidasDaBase(b) {
  const por = new Map(S.b.completas.map((x) => [chaveBase(x), x]));
  return b.ids.map((k) => por.get(k)).filter(Boolean);
}
const nomeLivre = (nome, fora) => { let n = nome, i = 2; while (listaBases().some((b) => b !== fora && b.nome.toLowerCase() === n.toLowerCase())) n = `${nome} (${i++})`; return n; };
function criaBase(nome) {
  const l = dado('bases') || [], b = { id: novoId(), nome: nomeLivre(nome.trim() || 'Minha base'), ids: [] };
  l.push(b); dado('bases', l); cacheBases = null; return baseDe(b.id);
}
// Pede um nome e cria a base; depois chama pronto(base).
function novaBase(pronto, sugestao = 'Minha base') {
  formulario('Nova base', [['nome', 'Nome', 'texto', sugestao]], 'Criar', (v) => { const b = criaBase(v.nome); if (pronto) setTimeout(() => pronto(b)); });
}

// Filtro da busca
const filtroBase = (f) => { const b = f.base && baseDe(f.base); return b ? (x) => b.set.has(chaveBase(x)) : null; };
const htmlCampoBase = (f) => `<div class="base-campo"><select aria-label="Base" name="base" id="bu-base"><option value="">Todas as partidas</option>${listaBases().map((b) => `<option value="${esc(b.id)}" ${f.base === b.id ? 'selected' : ''}>${esc(b.nome)} (${num(b.ids.length)})</option>`).join('')}</select><button type="button" data-acao="bu-bases" title="Criar, renomear, juntar ou excluir bases">Bases</button></div>`;

// Menu "Adicionar a uma base" para uma lista de partidas
function menuPoeEmBase(partidas, px, py) {
  const vai = (b) => { const n = poeNaBase(b, partidas); avisa(n ? `${n === 1 ? '1 partida adicionada' : num(n) + ' partidas adicionadas'} a ${b.nome}.` : `Já estavam todas em ${b.nome}.`); redesenhaBusca(); };
  abreMenu(px, py, [...listaBases().map((b) => [b.nome, () => vai(b)]), ['Nova base…', () => novaBase(vai)]]);
}
function redesenhaBusca() {
  if (S.aba !== 'busca' || !$('#bu-form')) return;
  const t = $('.achados')?.scrollTop; procura(); desenhaBusca($('#pagina')); if (t) $('.achados').scrollTop = t;
}

// ---------- esconder ou excluir partidas e jogadores ----------
// Escondida: sai da busca, da guia Partidas e dos perfis, mas continua guardada ('sob.escondidas') e volta quando a pessoa quiser.
// Excluída: a que a pessoa importou, recebeu ou jogou é apagada de verdade. A que vem com o programa só pode ser barrada ('sob.excluidas').
const cacheFora = {};
function foraDe(k) { if (!cacheFora[k]) { const g = dado(k) || {}; cacheFora[k] = { ids: new Set(g.ids), nomes: new Map((g.nomes || []).map((n) => [n.toLowerCase(), n])) }; } return cacheFora[k]; }
const escondidas = () => foraDe('escondidas'), excluidas = () => foraDe('excluidas');
const casaCom = (e, x) => e.ids.has(chaveBase(x)) || (x.c[0][0] !== 'M' && (e.nomes.has(x.b) || e.nomes.has(x.p))); // as jogadas aqui nunca saem por nome
const foraDaBusca = (x) => casaCom(escondidas(), x) || casaCom(excluidas(), x) || (x.apagada === true);
function mudaFora() {
  for (const k of ['escondidas', 'excluidas']) { const e = foraDe(k); dado(k, { ids: [...e.ids], nomes: [...e.nomes.values()] }); }
  juntaPartidas(); explorador.cache.clear(); S.b.velha = true; redesenhaBusca(); acertaSequencia();
}
const plural = (n) => `${num(n)} ${n === 1 ? 'partida' : 'partidas'}`;
async function excluiPartidas(l, nome) {
  const e = excluidas(), todasMinhas = new Set(S.b.minhas), minhas = l.filter((x) => todasMinhas.has(x)), daqui = new Set(l.filter((x) => x.c[0][0] === 'M').map((x) => x.pdn));
  if (minhas.length) await bancoLocal.apaga('partidas', ...minhas.map((x) => x.c[0]));
  if (daqui.size) dado('partidas', (dado('partidas') || []).filter((g) => !daqui.has(g.t)));
  const some = new Set(minhas); S.b.minhas = S.b.minhas.filter((x) => !some.has(x)); for (const x of l) x.apagada = true;
  if (nome) { e.nomes.set(nome.toLowerCase(), nome); escondidas().nomes.delete(nome.toLowerCase()); }
  else for (const x of l) if (!some.has(x) && x.c[0][0] !== 'M') { e.ids.add(chaveBase(x)); escondidas().ids.delete(chaveBase(x)); }
}
// Uma janela só: o que sai (a partida ou todas de alguém) e como (esconder ou excluir).
function tiraDaBusca(x) {
  const d = $('#form'), eu = nomeMeu().toLowerCase(), gente = x.c[0][0] === 'M' ? [] : [...new Set([x.c[1], x.c[2]])].filter((n) => n && n !== '?' && n.toLowerCase() !== eu);
  const de = (n) => S.b.completas.filter((y) => y.c[0][0] !== 'M' && (y.b === n.toLowerCase() || y.p === n.toLowerCase()));
  const op = [['esta', `${x.c[1]} × ${x.c[2]}`, 'Só esta partida', [x], ''], ...gente.map((n, i) => { const l = de(n); return ['j' + i, `Todas de ${n}`, plural(l.length), l, n]; })];
  let certeza = false;
  d.innerHTML = `<form method="dialog" class="tira-busca"><h2>Tirar da busca</h2><fieldset><legend>O que sai</legend>${op.map(([k, t, s], i) => `<label class="opcao-tira"><input type="radio" name="que" value="${i}" ${i ? '' : 'checked'}><span><b>${esc(t)}</b><small>${esc(s)}</small></span></label>`).join('')}</fieldset>
    <fieldset><legend>Como</legend><div class="dois-tira"><label class="opcao-tira"><input type="radio" name="como" value="esconde" checked><span><b>Esconder</b><small>Continua guardada. Você traz de volta quando quiser.</small></span></label><label class="opcao-tira"><input type="radio" name="como" value="exclui"><span><b>Excluir</b><small>Afeta todas as bases. Apaga suas partidas e oculta as que vêm com o programa.</small></span></label></div></fieldset>
    <p class="fraco" id="tira-aviso"></p><div class="botoes"><button type="button" data-fecha>Cancelar</button><button class="forte" value="ok"></button></div></form>`;
  const f = $('form', d), b = $('button.forte', f);
  const mostra = () => {
    const [, , , l, nome] = op[+f.elements.que.value], exclui = f.elements.como.value === 'exclui';
    b.textContent = certeza ? 'Confirmar exclusão' : `${exclui ? 'Excluir' : 'Esconder'} ${plural(l.length)}`; b.classList.toggle('perigo', exclui);
    $('#tira-aviso', f).textContent = [nome && `Vale também para as próximas partidas de ${nome}.`, certeza && 'As partidas que você importou, recebeu ou jogou não voltam.'].filter(Boolean).join(' ');
  };
  f.onchange = () => { certeza = false; mostra(); }; mostra();
  $('[data-fecha]', f).onclick = () => d.close();
  f.onsubmit = async (e) => {
    e.preventDefault(); const [, , , l, nome] = op[+f.elements.que.value];
    if (f.elements.como.value === 'exclui') {
      if (!certeza) { certeza = true; return mostra(); }
      b.disabled = true; try { await excluiPartidas(l, nome); } catch { b.disabled = false; return avisa('Não foi possível excluir.'); }
    } else if (nome) escondidas().nomes.set(nome.toLowerCase(), nome); else escondidas().ids.add(chaveBase(x));
    d.close(); mudaFora(); avisa(`${plural(l.length)} ${l.length === 1 ? (certeza ? 'excluída' : 'escondida') : certeza ? 'excluídas' : 'escondidas'}.`);
  };
  d.showModal(); b.focus();
}
// Limpeza por regra: tira de uma vez todas as partidas curtas, fracas, repetidas...
// Cada regra: [chave, texto antes do campo, campo, texto depois, teste(partida, valor)].
const mediaPontos = (x) => (x.c[3] && x.c[4] ? (+x.c[3] + +x.c[4]) / 2 : null);
const REGRAS_LIMPA = [
  ['curta', 'Com até', ['number', 5], 'lances', (x, v) => v !== '' && Math.ceil(x.q / 2) <= +v],
  ['longa', 'Com', ['number', 100], 'lances ou mais', (x, v) => v !== '' && Math.ceil(x.q / 2) >= +v],
  ['fraca', 'Média de pontos abaixo de', ['number', 1500], '', (x, v) => v !== '' && mediaPontos(x) !== null && mediaPontos(x) < +v],
  ['forte', 'Média de pontos acima de', ['number', 2200], '', (x, v) => v !== '' && mediaPontos(x) !== null && mediaPontos(x) > +v],
  ['sempts', 'Sem os pontos dos jogadores', null, '', (x) => mediaPontos(x) === null],
  ['res', 'Resultado', ['escolha', [['0', 'Empate'], ['1', 'Brancas venceram'], ['2', 'Pretas venceram'], ['', 'Sem resultado']]], '', (x, v) => String(x.c[5]) === v],
  ['fim', 'Terminou por', ['escolha', [['t', 'Tempo'], ['d', 'Desistência'], ['e', 'Empate por regra ou acordo']]], '', (x, v) => x.c[6] === v],
  ['antes', 'Jogada antes de', ['date', ''], '', (x, v) => !!v && x.d > 0 && x.d < Date.parse(v + 'T00:00:00Z') / 1000],
  ['repetida', 'Repetida (fica uma de cada)', null, '', null],
];
const limpeza = { onde: '', junta: 'uma', como: 'esconde', marcadas: new Set(['curta']), v: {} };
function achaParaLimpar(l, z) {
  const regras = REGRAS_LIMPA.filter((r) => z.marcadas.has(r[0])); if (!regras.length) return z.onde === 'busca' ? l : [];
  let rep = null; if (z.marcadas.has('repetida')) { const ja = new Set(); rep = new Set(); for (const x of l) { const k = chaveIgual(x); if (ja.has(k)) rep.add(x); else ja.add(k); } }
  const cai = (x) => ([k, , , , teste]) => (teste ? teste(x, z.v[k]) : rep.has(x));
  return l.filter((x) => (z.junta === 'todas' ? regras.every(cai(x)) : regras.some(cai(x))));
}
function painelLimpa() {
  const d = $('#form'), z = limpeza, b = S.b, filtrada = temFiltro();
  if (filtrada) z.onde = 'busca'; else if (z.onde === 'busca' || (z.onde[0] === 'b' && !baseDe(z.onde.slice(2)))) z.onde = '';
  const minhas = () => { const s = new Set(b.minhas); return b.todas.filter((x) => s.has(x) || x.c[0][0] === 'M'); };
  const lista = () => { if (!z.onde) return b.todas; if (z.onde === 'busca') return b.achadas; if (z.onde === 'minhas') return minhas(); const vis = new Set(b.todas); return partidasDaBase(baseDe(z.onde.slice(2))).filter((x) => vis.has(x)); };
  const campo = (k, c) => { if (!c) return ''; const v = z.v[k] ??= c[0] === 'escolha' ? c[1][0][0] : String(c[1]);
    return c[0] === 'escolha' ? `<select data-regra-v="${k}">${c[1].map(([o, t]) => `<option value="${o}" ${o === v ? 'selected' : ''}>${t}</option>`).join('')}</select>` : `<input type="${c[0]}" data-regra-v="${k}" value="${esc(v)}" min="0">`; };
  const onde = [['', `Todas as partidas (${num(b.todas.length)})`], filtrada && ['busca', `As achadas na busca (${num(b.achadas.length)})`], ['minhas', `Só as minhas (${num(minhas().length)})`], ...listaBases().map((x) => ['b:' + x.id, `Base ${x.nome}`])].filter(Boolean);
  d.innerHTML = `<form method="dialog" class="tira-busca limpa-busca"><div class="limpa-corpo"><h2>Excluir por regra</h2>
    <div class="linha-limpa"><label for="limpa-onde">Procurar em</label><select id="limpa-onde">${onde.map(([v, t]) => `<option value="${esc(v)}" ${v === z.onde ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <fieldset><legend>Quais saem</legend><div class="regras-limpa">${REGRAS_LIMPA.map(([k, t, c, t2]) => `<div class="regra-limpa"><label><input type="checkbox" data-regra="${k}" ${z.marcadas.has(k) ? 'checked' : ''}>${t}</label>${campo(k, c)}${t2 ? `<span>${t2}</span>` : ''}</div>`).join('')}</div>
      <div class="linha-limpa"><label for="limpa-junta">Com mais de uma regra</label><select id="limpa-junta"><option value="uma" ${z.junta === 'uma' ? 'selected' : ''}>Basta cair em uma</option><option value="todas" ${z.junta === 'todas' ? 'selected' : ''}>Tem que cair em todas</option></select></div></fieldset>
    <fieldset><legend>Como</legend><div class="dois-tira"><label class="opcao-tira"><input type="radio" name="como" value="esconde" ${z.como === 'esconde' ? 'checked' : ''}><span><b>Esconder</b><small>Continuam guardadas. Você traz de volta quando quiser.</small></span></label><label class="opcao-tira"><input type="radio" name="como" value="exclui" ${z.como === 'exclui' ? 'checked' : ''}><span><b>Excluir</b><small>Apaga as suas. As que vêm com o programa deixam de aparecer.</small></span></label></div></fieldset>
    <details class="amostra-limpa"><summary id="limpa-conta" role="status"></summary><ul></ul></details></div>
    <div class="limpa-pe"><p class="fraco" id="tira-aviso"></p><div class="botoes"><button type="button" data-fecha>Cancelar</button><button class="forte" value="ok"></button></div></div></form>`;
  const f = $('form', d), bt = $('button.forte', f); let l = [], certeza = false, espera = 0;
  const mostra = () => {
    const tudo = lista(); l = achaParaLimpar(tudo, z); const exclui = z.como === 'exclui', s = new Set(b.minhas), suas = l.filter((x) => s.has(x) || x.c[0][0] === 'M').length;
    $('#limpa-conta', f).textContent = l.length ? `${plural(l.length)} ${l.length === 1 ? 'sai' : 'saem'} e ${num(tudo.length - l.length)} ${tudo.length - l.length === 1 ? 'fica' : 'ficam'}` : 'Nenhuma partida cai nessas regras';
    $('.amostra-limpa', f).classList.toggle('vazia', !l.length);
    $('.amostra-limpa ul', f).innerHTML = l.slice(0, 100).map((x) => `<li><span>${esc(x.c[1])} × ${esc(x.c[2])}</span><small>${[Math.ceil(x.q / 2) + (x.q > 2 ? ' lances' : ' lance'), mediaPontos(x) !== null && Math.round(mediaPontos(x)) + ' pontos', dia(x.d)].filter(Boolean).join(', ')}</small></li>`).join('') + (l.length > 100 ? `<li><small>e mais ${num(l.length - 100)}</small></li>` : '');
    bt.disabled = !l.length; bt.textContent = certeza ? `Confirmar exclusão de ${num(l.length)}` : `${exclui ? 'Excluir' : 'Esconder'}${l.length ? ' ' + plural(l.length) : ''}`; bt.classList.toggle('perigo', exclui);
    $('#tira-aviso', f).textContent = certeza ? (suas ? `${plural(suas)} que você importou, recebeu ou jogou ${suas === 1 ? 'será apagada e não volta' : 'serão apagadas e não voltam'}.` : 'Todas vêm com o programa. Você pode trazer de volta em Fora da busca.') : '';
  };
  const muda = (e) => {
    const t = e.target, k = t.dataset.regra, kv = t.dataset.regraV; certeza = false;
    if (k) { if (t.checked) z.marcadas.add(k); else z.marcadas.delete(k); }
    else if (kv) { z.v[kv] = t.value; z.marcadas.add(kv); $(`[data-regra="${kv}"]`, f).checked = true; }
    else if (t.id === 'limpa-onde') z.onde = t.value; else if (t.id === 'limpa-junta') z.junta = t.value; else if (t.name === 'como') z.como = t.value;
    bt.disabled = true; clearTimeout(espera); espera = setTimeout(mostra, 120);
  };
  f.oninput = muda; mostra(); $('[data-fecha]', f).onclick = () => d.close();
  f.onsubmit = async (e) => {
    e.preventDefault(); if (bt.disabled || !l.length) return; const exclui = z.como === 'exclui';
    if (exclui) {
      if (!certeza) { certeza = true; return mostra(); }
      bt.disabled = true; try { await excluiPartidas(l); } catch { bt.disabled = false; return avisa('Não foi possível excluir.'); }
    } else for (const x of l) escondidas().ids.add(chaveBase(x));
    d.close(); mudaFora(); avisa(`${plural(l.length)} ${l.length === 1 ? (exclui ? 'excluída' : 'escondida') : exclui ? 'excluídas' : 'escondidas'}.`);
  };
  d.showModal(); bt.focus();
}
function botaoEscondidas() { const b = $('#bu-escondidas'), n = [escondidas(), excluidas()].reduce((s, e) => s + e.ids.size + e.nomes.size, 0); if (b) { b.hidden = !n; b.textContent = 'Fora da busca'; } }
function painelEscondidas() {
  const d = $('#form'), e = escondidas(), z = excluidas(), por = new Map(S.b.completas.map((x) => [chaveBase(x), x])), nz = z.ids.size + z.nomes.size;
  const linha = (tipo, k, nome, sub) => `<li><div><strong>${esc(nome)}</strong><small>${esc(sub)}</small></div><button type="button" data-volta-${tipo}="${esc(k)}">Mostrar</button></li>`;
  const pessoas = [...e.nomes].map(([k, n]) => linha('nome', k, n, plural(S.b.completas.filter((x) => x.c[0][0] !== 'M' && (x.b === k || x.p === k)).length)));
  const jogos = [...e.ids].reverse().slice(0, 200).map((k) => { const x = por.get(k); return linha('id', k, x ? `${x.c[1]} × ${x.c[2]}` : 'Partida que não existe mais', x ? [dia(x.d), Math.ceil(x.q / 2) + ' lances'].filter(Boolean).join(', ') : ''); });
  const tem = pessoas.length + jogos.length;
  d.innerHTML = `<form method="dialog" class="painel-bases"><h2>Fora da busca</h2><p class="fraco">As escondidas continuam guardadas. Salve em PDN se quiser usar em outro lugar.</p>
    ${tem ? `<ul>${pessoas.join('')}${jogos.join('')}</ul>` : '<p>Nenhuma partida escondida.</p>'}
    ${nz ? `<div class="excluidas-pe"><span>${[z.nomes.size && `${num(z.nomes.size)} ${z.nomes.size === 1 ? 'jogador' : 'jogadores'}`, z.ids.size && plural(z.ids.size)].filter(Boolean).join(' e ')} do programa você excluiu.</span><button type="button" data-volta-excluidas>Trazer de volta</button></div>` : ''}
    <div class="botoes">${tem ? '<button type="button" data-salva-fora>Salvar em PDN</button>' : ''}${tem > 1 ? '<button type="button" data-volta-tudo>Mostrar todas</button>' : ''}<button type="button" class="forte" data-fecha>Fechar</button></div></form>`;
  $('form', d).onclick = async (ev) => {
    const t = ev.target.closest('button'); if (!t) return; const k = t.dataset; if ('fecha' in k) return d.close();
    if ('salvaFora' in k) { if (await motor.invoke('arquivo_salva', { nome: 'escondidas.pdn', texto: S.b.completas.filter((x) => casaCom(e, x)).map(pdnPartida).join('\n\n') })) avisa('Partidas salvas.'); return; }
    if ('voltaExcluidas' in k) { z.ids.clear(); z.nomes.clear(); for (const x of S.b.banco) delete x.apagada; } else if ('voltaTudo' in k) { e.ids.clear(); e.nomes.clear(); } else if (k.voltaNome !== undefined) e.nomes.delete(k.voltaNome); else if (k.voltaId !== undefined) e.ids.delete(k.voltaId); else return;
    mudaFora(); painelEscondidas();
  };
  if (!d.open) d.showModal();
}

// Painel de bases
function painelBases() {
  const d = $('#form'), l = listaBases();
  const chaves = new Set(S.b.completas.map(chaveBase));
  const conta = (b) => { const n = b.ids.filter(k => chaves.has(k)).length; return n === b.ids.length ? num(n) : `${num(n)} de ${num(b.ids.length)}`; };
  d.innerHTML = `<form method="dialog" class="painel-bases"><h2>Bases</h2>
    <p class="fraco">Uma base junta partidas de qualquer origem. Para montar uma por tema, filtre na busca e use "Pôr na base".</p>
    ${l.length ? `<ul>${l.map((b) => `<li><div><strong>${esc(b.nome)}</strong><small>${conta(b)} ${b.ids.length === 1 ? 'partida' : 'partidas'}</small></div><button type="button" data-base-menu="${esc(b.id)}" aria-label="Opções de ${esc(b.nome)}" title="Opções">Opções</button></li>`).join('')}</ul>` : '<p>Nenhuma base ainda.</p>'}
    <div class="botoes"><button type="button" data-fecha>Fechar</button><button type="button" class="forte" data-base-nova>Nova base</button></div></form>`;
  const f = $('form', d);
  f.onclick = (e) => {
    const t = e.target;
    if (t.closest('[data-fecha]')) return d.close();
    if (t.closest('[data-base-nova]')) return novaBase(() => { redesenhaBusca(); painelBases(); });
    const m = t.closest('[data-base-menu]'); if (m) menuBase(baseDe(m.dataset.baseMenu));
  };
  if (!d.open) d.showModal();
}
function menuBase(b) {
  const volta = () => { redesenhaBusca(); painelBases(); };
  const outras = listaBases().filter((x) => x !== b);
  const acoes = [
    ['Ver na busca', () => { $('#form').close(); S.b.f = { ...VAZIA, base: b.id }; redesenhaBusca(); }],
    ['Renomear', () => formulario('Renomear base', [['nome', 'Nome', 'texto', b.nome]], 'Salvar', (v) => { b.nome = nomeLivre(v.nome || b.nome, b); salvaBases(); setTimeout(volta); })],
    outras.length && ['Juntar com outra base…', () => formulario(`Juntar ${esc(b.nome)}`, [['outra', 'Trazer as partidas de', 'escolha', outras.map((x) => [x.id, x.nome]), outras[0].id], ['apaga', 'Depois', 'escolha', [['', 'Manter a outra base'], ['1', 'Excluir a outra base']], '']], 'Juntar', (v) => {
      const o = baseDe(v.outra), n = o.ids.filter((k) => !b.set.has(k)).length;
      for (const k of o.ids) if (!b.set.has(k)) { b.set.add(k); b.ids.push(k); }
      salvaBases(v.apaga ? listaBases().filter(x => x.id !== o.id) : listaBases());
      if (v.apaga && S.b.f.base === o.id) S.b.f.base = b.id;
      avisa(`${num(n)} ${n === 1 ? 'partida nova' : 'partidas novas'} em ${b.nome}.`); setTimeout(volta);
    })],
    ['Compactar e tirar repetidas', () => {
      const vistas = new Set(), por = new Map(S.b.completas.map((x) => [chaveBase(x), x])), antes = b.ids.length;
      b.ids = b.ids.filter((k) => { const x = por.get(k); if (!x) return false; const c = chaveIgual(x); if (vistas.has(c)) return false; vistas.add(c); return true; });
      salvaBases(); const n = antes - b.ids.length; avisa(n ? `${num(n)} ${n === 1 ? 'partida tirada' : 'partidas tiradas'} (repetidas ou que não existem mais).` : 'Nada para tirar: a base já estava limpa.'); volta();
    }],
    ['Salvar em PDN', async () => {
      const l = partidasDaBase(b); if (!l.length) return avisa('A base está vazia.');
      if (await motor.invoke('arquivo_salva', { nome: (b.nome.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'base') + '.pdn', texto: l.map(pdnPartida).join('\n\n') })) avisa('Base salva.');
    }],
    ['Excluir base', () => {
      const d = $('#form');
      d.innerHTML = `<form class="painel-bases"><h2>Excluir “${esc(b.nome)}”?</h2>
        <p>Só esta base será excluída. As partidas e as outras bases serão mantidas.</p>
        <div class="botoes"><button type="button" data-cancela>Cancelar</button><button type="button" class="perigo" data-confirma>Excluir base</button></div></form>`;
      const cancela = $('[data-cancela]', d);
      cancela.onclick = () => painelBases();
      cancela.focus();
      $('[data-confirma]', d).onclick = () => {
        const restantes = listaBases().filter(x => x.id !== b.id);
        salvaBases(restantes);
        if (S.b.f.base === b.id) S.b.f.base = '';
        avisa('Base excluída. As partidas foram mantidas.');
        volta();
      };
    }],
  ].filter(Boolean);
  // O menu global fica fora da camada modal. Mantenha as ações no próprio diálogo.
  const d = $('#form');
  d.innerHTML = `<div class="painel-bases"><h2>${esc(b.nome)}</h2><div class="acoes-base"></div>
    <div class="botoes"><button data-volta>Voltar às bases</button></div></div>`;
  const lista = $('.acoes-base', d);
  for (const [texto, acao] of acoes) {
    const botao = document.createElement('button');
    botao.textContent = texto;
    if (texto === 'Excluir base') botao.className = 'perigo';
    botao.onclick = async () => {
      try { await acao(); } catch (erro) { avisa(erro.message); }
    };
    lista.append(botao);
  }
  $('[data-volta]', d).onclick = () => painelBases();
  lista.firstChild.focus();
}
