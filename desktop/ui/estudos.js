'use strict';
// Estudos: cada um tem capítulos, e cada capítulo é um PDN com comentários, símbolos e desenhos.
// Ficam no IndexedDB (cabem muito mais que no localStorage), junto com as partidas importadas na busca.
const bancoLocal = {
  abre() { return this.p ??= new Promise((ok, ruim) => { const r = indexedDB.open('soberana', 1); r.onupgradeneeded = () => { for (const t of ['estudos', 'partidas']) r.result.createObjectStore(t, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => ruim(r.error); }); },
  async faz(t, modo, f) { const db = await this.abre(); return new Promise((ok, ruim) => { const x = db.transaction(t, modo), r = f(x.objectStore(t)); x.oncomplete = () => ok(r && r.result); x.onerror = x.onabort = () => ruim(x.error); }); },
  todos(t) { return this.faz(t, 'readonly', (o) => o.getAll()); },
  guarda(t, ...l) { return this.faz(t, 'readwrite', (o) => { for (const x of l) o.put(x); }); },
  apaga(t, ...ids) { return this.faz(t, 'readwrite', (o) => { for (const id of ids) o.delete(id); }); },
};
const textoRico = (t) => esc(t).replace(/\*\*(\S.*?)\*\*/g, '<b>$1</b>').replace(/\*(\S.*?)\*/g, '<i>$1</i>'); // **negrito** e *itálico*
// ---------- símbolos ----------
// Os números são os do padrão PGN (NAG). 201 a 204 são nossos: não existe código para eles.
const MARCAS = [
  ['Lance', 1, [[3, '!!', 'Brilhante', '#1098AD'], [1, '!', 'Excelente', '#476AB1'], [204, '', 'Lance de livro', '#93734F'], [201, '★', 'Melhor lance', '#38834D'], [203, '✓', 'Bom lance', '#527254'], [5, '!?', 'Interessante', '#7A5CC2'], [6, '?!', 'Duvidoso', '#B58700'], [2, '?', 'Erro', '#D6520C'], [4, '??', 'Erro grave', '#CF3038'], [202, '×', 'Chance perdida', '#9950B3'], [22, '⊙', 'Zugzwang', '#6B7280']]],
  ['Posição', 1, [[10, '=', 'Igual'], [13, '∞', 'Não está claro'], [14, '⩲', 'Brancas um pouco melhor'], [15, '⩱', 'Pretas um pouco melhor'], [16, '±', 'Brancas melhor'], [17, '∓', 'Pretas melhor'], [18, '+−', 'Brancas vencem'], [19, '−+', 'Pretas vencem']]],
  ['Observação', 0, [[146, 'N', 'Novidade'], [32, '↑↑', 'Desenvolvimento'], [36, '↑', 'Iniciativa'], [40, '→', 'Ataque'], [132, '⇆', 'Contrajogo'], [138, '⊕', 'Pouco tempo'], [44, '=∞', 'Compensação'], [140, '∆', 'Com a ideia']]]];
const SUFIXO = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 };
const MARCA = {}; for (const [, um, l] of MARCAS) for (const [k, s, n, cor] of l) { MARCA[k] = { s, n, cor, um, grupo: l }; if (cor) SELO['m' + k] = [cor, s]; }
const DE_REVISAO = { b: 3, u: 1, i: 6, m: 202, e: 2, g: 4 };
function marcaNo(n, k, sopoe) {
  if (k === 7) k = 1; // "único lance" do padrão PGN
  const m = MARCA[k]; if (!m) return; let l = n.gl || [];
  if (l.includes(k)) { if (!sopoe) l = l.filter((x) => x !== k); } else l = (m.um ? l.filter((x) => MARCA[x].grupo !== m.grupo) : l).concat(k);
  n.gl = l.length ? l : undefined;
}
const LIVRO = 204; // desenhado com o mesmo livro da revisão, não com texto
const simbolos = (n) => (n.gl || []).map((k) => `<em title="${MARCA[k].n}" ${MARCA[k].cor ? `style="color:color-mix(in srgb, ${MARCA[k].cor} 62%, white)"` : ''}>${k === LIVRO ? '<svg class="livro-lance" viewBox="-15 -13 30 26" aria-hidden="true"><path fill="currentColor" d="M-14-10Q-7-12-1-8V12Q-7 8-14 10ZM14-10Q7-12 1-8V12Q7 8 14 10Z"/></svg>' : MARCA[k].s}</em>`).join('');
const seloDe = (n) => { const k = (n.gl || []).find((x) => MARCA[x].cor); return k ? 'm' + k : null; };

// ---------- guardar e abrir ----------
const MODO = { normal: ['Análise livre', 'Todos os lances ficam à vista.'], ocultar: ['Esconder os próximos lances', 'Na leitura, só aparecem os lances até a posição atual.'], licao: ['Lição interativa', 'Na leitura, a pessoa precisa achar os lances da linha principal.'], treino: ['Praticar com a Soberana', 'Na leitura, a posição é jogada contra a engine.'] };
const ICONES = ['todos', 'brilhante', 'coroa', 'abertura', 'final', 's2', 'caca', 'fortes', 'tripla', 'batido'];
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const lendo = () => S.aba === 'estudos' && !!S.e.arv && !!S.e.ler;
const ladoCap = (c) => c.lado || (c.modo === 'licao' || c.modo === 'treino' ? (S.e.arv ? S.e.arv.raiz.pos.vez : 1) : 1);
const escondeFuturo = () => lendo() && S.e.cap.modo !== 'normal' && !S.e.lic?.livre;
const icEstudo = (k) => `<svg class="ic-estudo" viewBox="0 0 48 48" aria-hidden="true">${(TEMAS[k] || TEMAS.todos)[3]}</svg>`;
async function carregaEstudos() { try { S.e.lista = await bancoLocal.todos('estudos'); } catch { avisa('Não foi possível abrir os estudos guardados.'); } }
const salvaEstudo = (x) => { x.mudado = Date.now(); return bancoLocal.guarda('estudos', x).catch(() => avisa('Não foi possível guardar o estudo. Exporte uma cópia.')); };
let timerCap, timerTexto;
function guardaCap() { clearTimeout(timerCap); timerCap = setTimeout(guardaCapJa, 400); }
function guardaCapJa() {
  if (!timerCap) return; clearTimeout(timerCap); timerCap = null;
  const { est, cap, arv, ler } = S.e; if (!est || !arv || ler) return;
  const t = pdn(arv); if (t === cap.pdn) return;
  cap.pdn = t; salvaEstudo(est);
}
addEventListener('pagehide', guardaCapJa);
const novoCap = (c = {}) => ({ id: novoId(), nome: 'Capítulo 1', modo: 'normal', lado: 0, fixo: '', pdn: '', ...c });
const lerCap = (t) => (t ? lePdn(t, { marcas: true, vazio: true }) : arvore());
function abreEstudo(x, i = 0) {
  guardaCapJa(); const c = x.caps[i] || x.caps[0]; let arv;
  try { arv = lerCap(c.pdn); } catch (e) { avisa(e.message); arv = arvore(); }
  Object.assign(S.e, { est: x, cap: c, arv, ler: false, lic: null }); S.vivo = S.dica = null;
  if (S.aba !== 'estudos') return troca('estudos');
  cfg.virado = ladoCap(c) === -1; pinta(); pensa();
}
function fechaEstudo() { guardaCapJa(); Object.assign(S.e, { est: null, cap: null, arv: null, ler: false, lic: null }); if (!S.j?.pensando) motor.para(); S.vivo = null; pinta(); }
function guardaDesenho(l) { const n = agora(); if (S.aba !== 'estudos' || lendo() || !n) return; n.des = l.length ? l.map((x) => ({ ...x })) : undefined; guardaCap(); }

// Guarda uma árvore num estudo, novo ou existente. Se ela foi revisada, os selos e as explicações vão juntos.
function comRevisao(a) {
  if (a === S.a.arv && S.a.resumo) for (const n of S.a.resumo.L) if (n.rv && DE_REVISAO[n.rv.tipo]) { if (!seloDe(n)) marcaNo(n, DE_REVISAO[n.rv.tipo], true); n.com = n.com || explica(n); }
  return pdn(a);
}
function nomePartida(a) { const c = a.cab; return c.White || c.Black ? `${c.White || '?'} x ${c.Black || '?'}` : ''; }
function guardaEmEstudo(a, nome = 'Análise') {
  const l = ordena(S.e.lista), texto = () => comRevisao(a);
  formulario('Guardar em um estudo', [['onde', 'Estudo', 'escolha', [['', 'Criar um estudo novo'], ...l.map((x) => [x.id, x.nome])], l[0]?.id || ''], ['novo', 'Nome do estudo novo', 'texto', 'Meu estudo'], ['cap', 'Nome do capítulo', 'texto', nomePartida(a) || nome]], 'Guardar', (v) => {
    const c = novoCap({ nome: v.cap || nome, pdn: texto(), lado: cfg.virado ? -1 : 0 }); let x = S.e.lista.find((y) => y.id === v.onde);
    if (!x) S.e.lista.push(x = novoEstudo({ nome: v.novo || 'Meu estudo', caps: [] }));
    x.caps.push(c); salvaEstudo(x); abreEstudo(x, x.caps.length - 1);
  });
}
const novoEstudo = (x) => ({ id: novoId(), nome: 'Meu estudo', icone: 'todos', sobre: '', temas: [], fixo: '', criado: Date.now(), mudado: Date.now(), caps: [novoCap()], ...x });

// ---------- formulário ----------
// campos: [id, nome, tipo, opções ou valor, valor]. Tipos: texto, area, escolha, icone.
function formulario(titulo, campos, botao, pronto) {
  const d = $('#form'), valor = (c) => (c[2] === 'escolha' || c[2] === 'icone' ? c[4] : c[3]) ?? '';
  d.innerHTML = `<form method="dialog"><h2>${titulo}</h2>${campos.map((c) => {
    const [id, nome, tipo, op] = c, v = valor(c);
    if (tipo === 'icone') return `<fieldset class="icones"><legend>${nome}</legend>${op.map((k) => `<label title="${TEMAS[k][1]}"><input type="radio" name="${id}" value="${k}" ${k === v ? 'checked' : ''}>${icEstudo(k)}</label>`).join('')}</fieldset>`;
    if (tipo === 'escolha') return `<label>${nome}<select name="${id}">${op.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    return `<label data-campo="${id}">${nome}${tipo === 'area' ? `<textarea name="${id}" rows="${id === 'pdn' ? 6 : 2}" spellcheck="${id !== 'pdn'}">${esc(v)}</textarea>` : `<input name="${id}" value="${esc(v)}" autocomplete="off">`}</label>`;
  }).join('')}<p class="errado" role="alert"></p><div class="botoes"><button type="button" data-fecha>Cancelar</button><button class="forte" value="ok">${botao}</button></div></form>`;
  const f = $('form', d), mostra = () => { for (const [id, , , , , se] of campos.map((c) => [...c, ...Array(6 - c.length)])) if (se) { const e = $(`[data-campo="${id}"]`, f); if (e) e.hidden = !se(Object.fromEntries(new FormData(f))); } };
  const novo = $('[data-campo="novo"]', f); if (novo) { const s = f.elements.onde, v = () => { novo.hidden = !!s.value; }; s.onchange = v; v(); }
  f.oninput = mostra; mostra();
  f.onsubmit = (e) => { e.preventDefault(); try { const r = pronto(Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]))); if (r !== false) d.close(); } catch (x) { $('[role=alert]', f).textContent = x.message; } };
  $('[data-fecha]', f).onclick = () => d.close();
  d.showModal(); const p = $('input:not([type=radio]), textarea, select', f); if (p) { p.focus(); if (p.select) p.select(); }
}
// Pontos de partida para um estudo novo. O texto de cada capítulo já diz o que pôr ali.
const PARTIDAS_ESTUDO = {
  vazio: ['Em branco', [['Capítulo 1', '']]],
  partida: ['Partida comentada', [['A partida', 'Quem jogou, onde e por que esta partida merece ser vista.'], ['O momento decisivo', 'A posição em que tudo mudou, com as variantes.']]],
  abertura: ['Abertura', [['A ideia da abertura', 'O que cada lado procura.'], ['Linha principal', ''], ['Outras respostas', ''], ['Armadilhas', ''], ['Partidas modelo', '']]],
  licoes: ['Lições', [['Lição 1', '', 'licao'], ['Lição 2', '', 'licao'], ['Lição 3', '', 'licao']]],
  livro: ['Livro', [['Introdução', 'Para quem é este livro e como usar.'], ['Capítulo 1', ''], ['Capítulo 2', ''], ['Conclusão', 'O que o leitor deve levar daqui.']]],
};
function editaEstudo(x) {
  const n = x || novoEstudo();
  formulario(x ? 'Editar estudo' : 'Novo estudo', [['nome', 'Nome', 'texto', n.nome], ...(x ? [] : [['molde', 'Começar com', 'escolha', Object.entries(PARTIDAS_ESTUDO).map(([k, v]) => [k, v[0]]), 'vazio']]), ['icone', 'Ícone', 'icone', ICONES, n.icone], ['sobre', 'Descrição', 'area', n.sobre], ['temas', 'Temas, separados por vírgula', 'texto', n.temas.join(', ')], ['fixo', 'Aviso que aparece em todos os capítulos', 'area', n.fixo]], x ? 'Salvar' : 'Criar estudo', (v) => {
    const molde = PARTIDAS_ESTUDO[v.molde], moldeLivro = v.molde === 'livro'; delete v.molde; if (molde) n.caps = molde[1].map(([nome, texto, modo = 'normal']) => novoCap({ nome, modo, texto }));
    Object.assign(n, v, { nome: v.nome || 'Meu estudo', temas: [...new Set(v.temas.split(',').map((t) => t.trim()).filter(Boolean))] });
    if (!x) S.e.lista.push(n); salvaEstudo(n); if (x) pinta(); else { abreEstudo(n); if (moldeLivro) abreEditora(n, 'escreve'); }
  });
}
const DADOS_CAP = (c) => [['lado', 'Lado de baixo do tabuleiro', 'escolha', [[0, 'Automático'], [1, 'Brancas'], [-1, 'Pretas']], c.lado], ['modo', 'Como será lido', 'escolha', Object.entries(MODO).map(([k, v]) => [k, v[0]]), c.modo], ['fixo', 'Aviso fixo do capítulo', 'area', c.fixo]];
function editaCap(c) {
  const x = S.e.est; guardaCapJa();
  if (c) return formulario('Editar capítulo', [['nome', 'Nome', 'texto', c.nome], ...DADOS_CAP(c)], 'Salvar', (v) => { Object.assign(c, v, { nome: v.nome || c.nome, lado: +v.lado }); salvaEstudo(x); cfg.virado = ladoCap(S.e.cap) === -1; pinta(); });
  const base = novoCap({ nome: `Capítulo ${x.caps.length + 1}` });
  formulario('Novo capítulo', [['nome', 'Nome', 'texto', base.nome], ['de', 'Começar com', 'escolha', [['vazio', 'Posição inicial'], ['editor', 'Montar a posição no editor'], ['fen', 'Uma posição em FEN'], ['pdn', 'Partidas em PDN'], ['aqui', 'A posição que está no tabuleiro']], 'vazio'],
    ['fen', 'FEN', 'texto', '', null, (v) => v.de === 'fen'], ['pdn', 'Cole aqui. Cada partida vira um capítulo', 'area', '', null, (v) => v.de === 'pdn'], ...DADOS_CAP(base)], 'Criar capítulo', (v) => {
    const c = { ...base, nome: v.nome || base.nome, lado: +v.lado, modo: v.modo, fixo: v.fixo }, poe = (...l) => { x.caps.push(...l); salvaEstudo(x); abreEstudo(x, x.caps.length - l.length); };
    if (v.de === 'editor') { setTimeout(() => abreEditor((f) => poe({ ...c, pdn: pdn(arvore(Regras.deFen(f), f)) }), agora().pos)); return; }
    if (v.de === 'pdn') { const l = capsDe(v.pdn); if (!l.length) throw Error('Cole pelo menos uma partida.'); return poe(...l.map((y, i) => ({ ...c, ...y, id: novoId(), nome: l.length === 1 && v.nome !== base.nome ? v.nome : y.nome || `${c.nome} (${i + 1})` }))); }
    const f = v.de === 'aqui' ? Regras.fen(agora().pos) : v.fen;
    if (v.de === 'vazio') return poe(c);
    const p = Regras.deFen(f); if (!p) throw Error('Essa FEN não é válida.');
    poe({ ...c, pdn: pdn(arvore(p, Regras.fen(p))) });
  });
}
// Em livros e revistas convertidos, os 'jogadores' costumam ser iguais ou vazios e o título do capítulo vem no Event.
const tituloDeLivro = (c) => { const v = (x) => (x || '').trim().replace(/^\?$/, ''), e = v(c.Event); return e && (!v(c.White) || !v(c.Black) || v(c.White) === v(c.Black)) ? e : ''; };
// Texto com uma ou mais partidas -> capítulos. Entende os estudos que nós exportamos.
function capsDe(t) {
  return dividePdn(t).map((x) => {
    const a = lePdn(x, { marcas: true, vazio: true }), c = a.cab, r = { nome: c.ChapterName || tituloDeLivro(c) || nomePartida(a) || '', modo: MODO[c.ChapterMode] ? c.ChapterMode : 'normal', lado: { white: 1, black: -1 }[c.Orientation] || 0, fixo: c.ChapterNote || '', texto: (c.ChapterText || '').replace(/\\n/g, '\n') };
    for (const k of ['ChapterName', 'ChapterMode', 'Orientation', 'ChapterNote', 'ChapterText', 'StudyName', 'StudyNote']) delete c[k];
    return { ...r, pdn: pdn(a) };
  });
}
function textoEstudo(x, so = null) {
  return (so ? [so] : x.caps).map((c) => { const a = lerCap(c.pdn); a.cab = { ...a.cab, StudyName: x.nome, ...(x.fixo && { StudyNote: x.fixo }), ChapterName: c.nome, ChapterMode: c.modo, ...(c.lado && { Orientation: c.lado === 1 ? 'white' : 'black' }), ...(c.fixo && { ChapterNote: c.fixo.replace(/\n/g, ' ') }), ...(c.texto && { ChapterText: c.texto.replace(/\r?\n/g, '\\n') }) }; return pdn(a); }).join('\n');
}
function importaEstudo(t) {
  const caps = capsDe(t).map((c, i) => novoCap({ ...c, nome: c.nome || `Capítulo ${i + 1}` })); if (!caps.length) return avisa('Não achei partidas nesse arquivo.');
  const c = lePdn(dividePdn(t)[0], { vazio: true }).cab, x = novoEstudo({ nome: c.StudyName || 'Estudo importado', fixo: c.StudyNote || '', caps }); S.e.lista.push(x); salvaEstudo(x); abreEstudo(x);
}

// ---------- lista de estudos ----------
const ordena = (l) => l.slice().sort({ nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'), criado: (a, b) => b.criado - a.criado }[cfg.ordemEstudos] || ((a, b) => b.mudado - a.mudado));
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function paginaEstudos(P) {
  const temas = [...new Set(S.e.lista.flatMap((x) => x.temas))].sort((a, b) => a.localeCompare(b, 'pt-BR')); if (!temas.includes(S.e.tema)) S.e.tema = '';
  P.innerHTML = `<div><div class="pg-topo"><h1>Estudos</h1><div class="botoes"><button data-acao="es-importa">Importar PDN</button><button class="forte" data-acao="es-novo">Novo estudo</button></div></div>
    ${S.e.lista.length ? `<div class="pg-filtro"><input id="es-busca" type="search" placeholder="Procurar nos seus estudos" value="${esc(S.e.busca || '')}" aria-label="Procurar"><select id="es-ordem" aria-label="Ordem">${[['mudado', 'Mexidos por último'], ['criado', 'Mais novos'], ['nome', 'Ordem alfabética']].map(([k, t]) => `<option value="${k}" ${cfg.ordemEstudos === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${temas.length ? `<div class="etiquetas">${temas.map((t) => `<button data-tema-estudo="${esc(t)}" aria-pressed="${S.e.tema === t}">${esc(t)}</button>`).join('')}</div>` : ''}<div class="estudos"></div>`
    : `<div class="vazio">${icEstudo('brilhante')}<h2>Monte o seu primeiro estudo</h2><p>Junte partidas e posições em capítulos, marque os lances com símbolos, explique as ideias e desenhe no tabuleiro. Depois, transforme em lição e teste se você aprendeu.</p><div class="botoes"><button class="forte" data-acao="es-novo">Criar estudo</button><button data-acao="es-importa">Importar PDN</button></div></div>`}</div>`;
  listaEstudos();
}
// O tabuleiro do cartão mostra a primeira posição montada ou o fim do primeiro capítulo com lances.
function miniEstudo(x) {
  const c = x.caps.find((y) => y.pdn && (/\[FEN /.test(y.pdn) || /\d\. /.test(y.pdn))); if (!c) return icEstudo(x.icone);
  try { const a = arvoreCap(c); return `<svg class="mini-estudo" viewBox="0 0 800 800" aria-hidden="true">${desenhoPosicao(a.base ? a.raiz.pos : caminho(ultimo(a.raiz)).slice(0, 21).at(-1).pos, c.lado === -1)}</svg>`; } catch { return icEstudo(x.icone); }
}
function listaEstudos() {
  const e = $('.estudos'); if (!e) return; const b = semAcento(S.e.busca || ''), l = ordena(S.e.lista).filter((x) => (!S.e.tema || x.temas.includes(S.e.tema)) && semAcento([x.nome, x.sobre, ...x.temas, ...x.caps.flatMap((c) => [c.nome, c.texto || '', ...((c.pdn || '').match(/\{[^}]*\}/g) || [])])].join(' ')).includes(b));
  e.innerHTML = l.map((x) => `<article><button data-estudo="${x.id}">${miniEstudo(x)}<div><strong>${esc(x.nome)}</strong>${x.sobre ? `<p>${esc(x.sobre)}</p>` : ''}<ul>${x.caps.slice(0, 3).map((c) => `<li>${esc(c.nome)}</li>`).join('')}${x.caps.length > 3 ? `<li>e mais ${x.caps.length - 3}</li>` : ''}</ul><span>${x.caps.length} ${x.caps.length === 1 ? 'capítulo' : 'capítulos'}, ${new Date(x.mudado).toLocaleDateString('pt-BR')}</span></div></button><button class="mais" data-menu-estudo="${x.id}" aria-label="Opções de ${esc(x.nome)}" title="Opções">•••</button></article>`).join('') || '<p class="fraco">Nenhum estudo com esse nome.</p>';
}

// ---------- estudo aberto ----------
function painelEstudo(P) {
  const { est: x, cap: c, arv: a } = S.e, ler = lendo(), n = a.atual;
  $('#origem').innerHTML = `<div class="cartao cab-estudo"><button data-acao="es-fecha">‹ Todos os estudos</button><div class="titulo-tema">${icEstudo(x.icone)}<h2>${esc(x.nome)}</h2><button class="mais" data-menu-estudo="${x.id}" aria-label="Opções do estudo" title="Opções do estudo">•••</button></div>${x.fixo ? `<p class="descricao">${esc(x.fixo)}</p>` : ''}<button class="faz-livro" data-acao="es-livro">Fazer um livro</button></div>
    <div class="cartao capitulos"><ol>${x.caps.map((y, i) => `<li draggable="true" data-arrasta-cap="${i}" class="${y === c ? 'aqui' : ''}"><button data-cap="${i}" ${y === c ? 'aria-current="true"' : ''}><span>${i + 1}</span>${esc(y.nome)}</button><button class="mais" data-menu-cap="${i}" aria-label="Opções do capítulo ${i + 1}" title="Opções do capítulo">•••</button></li>`).join('')}</ol><button class="novo" data-acao="cap-novo">+ Novo capítulo</button></div>`;
  const topo = `<div class="escolha modo-cap" role="group" aria-label="Modo"><button data-ler="" aria-pressed="${!ler}">Editar</button><button data-ler="1" aria-pressed="${ler}">${{ licao: 'Fazer a lição', treino: 'Praticar' }[c.modo] || 'Ler'}</button></div>`;
  const fixo = (c.fixo ? `<p class="aviso-cap">${esc(c.fixo)}</p>` : '') + (ler && c.texto ? `<div class="cartao leitura">${htmlTexto(c.texto, true)}</div>` : ''), lista = htmlPartida(a, 'Mova as peças para começar o capítulo.');
  P.innerHTML = topo + fixo + (ler ? painelLeitura() + (c.modo === 'licao' || c.modo === 'treino' ? '' : lista) : htmlMotor() + lista + painelNotas(n));
  $('.motor', P)?.classList.toggle('pausado', !cfg.motorOn);
}
const GUIAS_NOTA = { comentar: 'Comentário', texto: 'Texto', marcas: 'Símbolos', licao: 'Lição', dados: 'Dados', enviar: 'Enviar' };
function painelNotas(n) {
  const c = S.e.cap, g = GUIAS_NOTA[S.e.guia] ? S.e.guia : 'comentar', { cab } = S.e.arv, onde = n.pai ? `${n.txt}` : 'a posição inicial';
  const corpo = {
    comentar: () => `<textarea data-nota="com" rows="3" aria-label="Comentário" placeholder="Explique ${esc(onde)}">${esc(n.com || '')}</textarea>${n.pai ? `<div class="marcas rapidas">${botoesMarca(MARCAS[0], n, true)}</div>` : ''}<button class="marca-dia" data-acao="no-diagrama" aria-pressed="${!!n.dia}" title="No livro, esta posição aparece desenhada">Pôr um diagrama aqui no livro</button>`,
    texto: () => `<textarea data-texto-cap rows="8" aria-label="Texto do capítulo" placeholder="Uma introdução ou explicação deste capítulo">${esc(c.texto || '')}</textarea><p class="fraco">Aparece antes dos lances, na leitura e no livro. Para escrever com negrito, listas, imagens e ver as páginas, <button class="es-link" data-acao="es-escreve">abra a folha do livro</button>.</p>`,
    marcas: () => (n.pai ? MARCAS.map((m) => `<h3>${m[0]}</h3><div class="marcas">${botoesMarca(m, n)}</div>`).join('') : '<p class="fraco">Escolha um lance na lista para marcar.</p>'),
    licao: () => (c.modo !== 'licao' ? '<p>Este capítulo ainda não é uma lição. Na lição, a pessoa tenta achar os lances da linha principal.</p><div class="botoes"><button data-acao="vira-licao">Transformar em lição</button></div>'
      : `<label>Dica nesta posição<textarea data-nota="dica" rows="2" placeholder="Uma ajuda, sem entregar o lance">${esc(n.dica || '')}</textarea></label><label>Resposta para qualquer lance errado<textarea data-nota="errado" rows="2" placeholder="Por que os outros lances não servem">${esc(n.errado || '')}</textarea></label><p class="fraco">Para explicar um erro específico, jogue esse lance como variante e escreva um comentário nele.</p>`),
    dados: () => `<div class="dados-cap">${[['White', 'Brancas'], ['Black', 'Pretas'], ['Event', 'Evento'], ['Date', 'Data'], ['Result', 'Resultado'], ['Annotator', 'Comentários de']].map(([k, t]) => `<label>${t}<input data-cab="${k}" value="${esc(cab[k] || '')}"></label>`).join('')}</div>`,
    enviar: () => `<div class="comandos">${[['es-livro', 'Fazer um livro em Word ou PDF'], ['cap-pdn', 'Copiar o PDN do capítulo'], ['es-salva', 'Salvar o estudo inteiro em um arquivo'], ['copia', 'Copiar a posição em FEN'], ['cap-imagem', 'Copiar a imagem do tabuleiro'], ['cap-joga', 'Jogar daqui contra a Soberana']].map(([k, t]) => `<button data-acao="${k}">${t}</button>`).join('')}</div>` };
  return `<div class="cartao notas"><div class="guias" role="tablist">${Object.entries(GUIAS_NOTA).map(([k, t]) => `<button role="tab" data-guia-nota="${k}" aria-selected="${k === g}">${t}</button>`).join('')}</div><div class="corpo">${corpo[g]()}</div></div>`;
}
const botoesMarca = ([, , l], n, curto) => l.map(([k, s, nome, cor]) => `<button data-marca="${k}" aria-pressed="${!!n.gl?.includes(k)}" title="${nome}" ${curto ? `aria-label="${nome}"` : ''}>${cor ? selo('m' + k) : `<b>${s}</b>`}${curto ? '' : nome}</button>`).join('');
function atualizaNotas() { const q = $('.partida .cresce'); if (q && agora()) { nos.clear(); q.innerHTML = S.e.arv.raiz.filhos.length ? htmlLances(S.e.arv) : q.innerHTML; } }
function menuMarcas(n, opcao) {
  const l = document.createElement('div'); l.className = 'marcas rapidas'; l.innerHTML = botoesMarca(MARCAS[0], n, true); menu.append(l);
  for (const b of l.children) b.onclick = (e) => { e.stopPropagation(); menu.hidden = true; marcaNo(n, +b.dataset.marca); guardaCap(); pinta(); };
  opcao('Comentar este lance', async () => { S.e.guia = 'comentar'; S.e.arv.atual === n ? pinta() : await vai(n); $('[data-nota=com]')?.focus(); });
}
function abreMenu(x, y, itens) {
  menu.replaceChildren(...itens.filter(Boolean).map(([t, f, ruim]) => { const b = document.createElement('button'); b.textContent = t; if (ruim) b.className = 'excluir';
    b.onclick = (e) => { if (ruim && !b.dataset.certeza) { e.stopPropagation(); b.dataset.certeza = 1; b.textContent = ruim; return; } menu.hidden = true; Promise.resolve(f()).catch((z) => avisa(z.message)); }; return b; }));
  posiciona(menu, x, y); menu.firstChild.focus({ preventScroll: true });
}
function menuEstudo(x, px, py) {
  abreMenu(px, py, [['Editar', () => editaEstudo(x)], ['Duplicar', () => { guardaCapJa(); const y = novoEstudo({ ...structuredClone(x), id: novoId(), nome: x.nome + ' (cópia)', criado: Date.now() }); S.e.lista.push(y); salvaEstudo(y); if (S.e.est) abreEstudo(y); else pinta(); }], ['Fazer um livro', () => abreEditora(x)], S.e.lista.length > 1 && ['Juntar outro estudo a este', () => juntaEstudo(x)], ['Salvar em um arquivo', () => salvaArquivo(x)],
    ['Excluir estudo', () => { S.e.lista = S.e.lista.filter((y) => y !== x); bancoLocal.apaga('estudos', x.id); if (S.e.est === x) { clearTimeout(timerCap); timerCap = null; fechaEstudo(); } else pinta(); avisa('Estudo excluído.'); }, 'Excluir tudo? Não dá para desfazer']]);
}
function juntaEstudo(x) {
  guardaCapJa(); const l = ordena(S.e.lista).filter((y) => y !== x);
  formulario(`Juntar a ${esc(x.nome)}`, [['qual', 'Estudo que vai entrar', 'escolha', l.map((y) => [y.id, y.nome]), l[0].id]], 'Juntar', (v) => { const y = l.find((z) => z.id === v.qual); x.caps.push(...y.caps.map((c) => ({ ...structuredClone(c), id: novoId() }))); salvaEstudo(x); pinta(); avisa(`Capítulos copiados. ${y.nome} continua guardado.`); });
}
// Arrastar um capítulo muda a ordem.
let capArrasta = -1;
document.addEventListener('dragstart', (e) => { const l = e.target.closest?.('[data-arrasta-cap]'); if (!l) return; capArrasta = +l.dataset.arrastaCap; l.classList.add('arrasta'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
document.addEventListener('dragover', (e) => { if (capArrasta < 0) return; const l = e.target.closest?.('[data-arrasta-cap]'); for (const x of $$('.capitulos .alvo')) if (x !== l) x.classList.remove('alvo'); if (l) { e.preventDefault(); l.classList.add('alvo'); } });
document.addEventListener('drop', (e) => { const l = e.target.closest?.('[data-arrasta-cap]'); if (capArrasta < 0 || !l) return; e.preventDefault(); const c = S.e.est.caps, [y] = c.splice(capArrasta, 1); c.splice(+l.dataset.arrastaCap, 0, y); salvaEstudo(S.e.est); pinta(); });
document.addEventListener('dragend', () => { if (capArrasta < 0) return; capArrasta = -1; for (const x of $$('.capitulos .alvo, .capitulos .arrasta')) x.classList.remove('alvo', 'arrasta'); });
function menuCap(i, px, py) {
  const x = S.e.est, c = x.caps[i], aqui = x.caps.indexOf(S.e.cap), move = (d) => { x.caps.splice(i, 1); x.caps.splice(i + d, 0, c); salvaEstudo(x); pinta(); };
  const limpa = (f) => { if (S.e.cap !== c) abreEstudo(x, i); const a = S.e.arv, anda = (n) => { f(n); n.filhos.forEach(anda); }; anda(a.raiz); if (!caminho(a.atual)[0].pai && !noArvore(a, a.atual)) a.atual = a.raiz; guardaCap(); pinta(); pensa(); };
  abreMenu(px, py, [['Editar', () => editaCap(c)], ['Duplicar', () => { guardaCapJa(); x.caps.splice(i + 1, 0, { ...c, id: novoId(), nome: c.nome + ' (cópia)' }); salvaEstudo(x); abreEstudo(x, i + 1); }], i > 0 && ['Mover para cima', () => move(-1)], i < x.caps.length - 1 && ['Mover para baixo', () => move(1)],
    ['Limpar comentários e símbolos', () => limpa((n) => { n.com = n.gl = n.des = n.dica = n.errado = n.dia = undefined; }), 'Limpar mesmo?'], ['Limpar variantes', () => limpa((n) => { n.filhos = n.filhos.slice(0, 1); }), 'Limpar mesmo?'],
    x.caps.length > 1 && ['Excluir capítulo', () => { clearTimeout(timerCap); timerCap = null; x.caps.splice(i, 1); salvaEstudo(x); if (S.e.cap === c) { S.e.arv = null; abreEstudo(x, Math.max(0, aqui - 1)); } else pinta(); }, 'Excluir mesmo?']]);
}
const noArvore = (a, n) => { for (; n.pai; n = n.pai) if (!n.pai.filhos.includes(n)) return false; return n === a.raiz; };
async function salvaArquivo(x, so = null) { guardaCapJa(); if (await motor.invoke('arquivo_salva', { nome: (x.nome.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'estudo') + '.pdn', texto: textoEstudo(x, so) })) avisa('Estudo salvo.'); }

// ---------- leitura, lição e treino ----------
function modoLeitura(ler) {
  guardaCapJa(); const e = S.e; if (!ler) { e.ler = false; e.lic = null; e.arv.atual = noArvore(e.arv, e.arv.atual) ? e.arv.atual : e.arv.raiz; pinta(); return pensa(); }
  if (e.cap.modo === 'treino') return jogaDaqui(e.arv.atual.pos, e.cap.lado || e.arv.atual.pos.vez);
  if (e.cap.modo === 'licao' && !e.arv.raiz.filhos.length) return avisa('Jogue primeiro os lances da lição.');
  e.ler = true; S.vivo = S.dica = null; motor.para(); e.lic = e.cap.modo === 'licao' ? { estado: 'vez', ponta: e.arv.raiz, eu: ladoCap(e.cap), erros: 0, msg: null } : null;
  if (e.lic || e.cap.modo === 'ocultar') e.arv.atual = e.arv.raiz;
  if (e.lic) cfg.virado = e.lic.eu === -1;
  pinta(); if (e.lic && e.arv.raiz.pos.vez !== e.lic.eu && !e.arv.raiz.com) respondeLicao(); else if (e.lic && e.arv.raiz.pos.vez !== e.lic.eu) { e.lic.estado = 'comenta'; pinta(); }
}
const podeNaLeitura = (n) => !!S.e.lic && S.e.lic.estado === 'vez' && n === S.e.lic.ponta;
async function respondeLicao() {
  const l = S.e.lic, n = l.ponta, r = n.filhos[0]; if (!r) { l.estado = 'fim'; return pinta(); }
  l.estado = 'espera'; l.msg = null; pinta(false); await espera(420); if (S.e.lic !== l || l.ponta !== n) return;
  l.ponta = r; await vai(r); if (S.e.lic !== l) return; l.estado = r.filhos[0] ? 'vez' : 'fim'; pinta();
}
async function lanceNaLeitura(m, livre) {
  const l = S.e.lic, n = l.ponta, t = Regras.nota(m), certo = n.filhos[0]; S.dica = null;
  if (t === certo.txt) {
    l.estado = 'espera'; l.ponta = certo; l.msg = null; await vai(certo, { livre }); if (S.e.lic !== l) return;
    l.estado = certo.filhos[0] ? 'comenta' : 'fim'; pinta(); if (certo.filhos[0] && !certo.com && !seloDe(certo)) respondeLicao(); return;
  }
  const v = n.filhos.find((f) => f.txt === t) || no(n, m, Regras.aplica(n.pos, m)); l.erros++; l.estado = 'errado'; l.msg = v.com || n.errado || 'Esse não é o lance. Tente de novo.'; await vai(v, { livre });
}
const pontoLido = (n) => `<div class="fala">${seloDe(n) ? selo(seloDe(n)) : n.pai ? `<i class="disco ${n.pai.pos.vez < 0 ? 'p' : ''}"></i>` : ''}<div>${n.pai ? `<strong>${n.txt}${seloDe(n) ? ', ' + MARCA[n.gl.find((x) => MARCA[x].cor)].n.toLowerCase() : ''}</strong>` : `<strong>${esc(S.e.cap.nome)}</strong>`}${n.com ? `<p>${textoRico(n.com)}</p>` : ''}</div></div>`;
function painelLeitura() {
  const { cap: c, arv: a, lic: l, est: x } = S.e, n = a.atual, i = x.caps.indexOf(c), prox = x.caps[i + 1] ? '<button class="forte" data-acao="cap-prox">Próximo capítulo</button>' : '';
  if (!l) return `<div class="cartao leitura">${pontoLido(n)}${n.filhos[0] ? '' : `<div class="botoes">${prox}<button data-acao="inicio">Ver de novo</button></div>`}</div>`;
  if (l.estado === 'fim') return `<div class="cartao leitura fim">${n.com || seloDe(n) ? pontoLido(n) : ''}<h2>Lição completa</h2><p>${l.erros ? `Você errou ${l.erros} ${l.erros === 1 ? 'vez' : 'vezes'} no caminho.` : 'Sem nenhum erro.'}</p><div class="botoes">${prox}<button data-ler="1">Fazer de novo</button><button data-ler="">Analisar</button></div></div>`;
  if (l.estado === 'errado') return `<div class="cartao leitura"><div class="fala"><div><strong class="errado">${n.txt} não é o lance</strong><p>${esc(l.msg)}</p></div></div><div class="botoes"><button class="forte" data-acao="lic-volta">Tentar de novo</button><button data-acao="lic-mostra">Mostrar o lance</button></div></div>`;
  if (l.estado === 'comenta') return `<div class="cartao leitura">${pontoLido(n)}<div class="botoes"><button class="forte" data-acao="lic-segue">Continuar</button></div></div>`;
  return `<div class="cartao leitura">${n.com ? pontoLido(n) : ''}<div class="fala vez"><i class="disco ${l.eu < 0 ? 'p' : ''}"></i><div><strong>${l.estado === 'vez' ? 'Sua vez' : 'Aguarde'}</strong><p>${l.dica ? esc(l.dica) : 'O que você jogaria nesta posição?'}</p></div></div><div class="botoes">${l.ponta.dica ? `<button data-acao="lic-dica" ${l.estado === 'vez' ? '' : 'disabled'}>Dica</button>` : ''}<button data-acao="lic-mostra" ${l.estado === 'vez' ? '' : 'disabled'}>Mostrar o lance</button></div></div>`;
}

// ---------- ações ----------
const ACAO_ESTUDOS = {
  estuda() { guardaEmEstudo(S.a.arv); }, 'es-novo'() { editaEstudo(); }, 'es-fecha': fechaEstudo, 'cap-novo'() { editaCap(); },
  async 'es-importa'() { const t = await motor.invoke('arquivo_abre'); if (t) importaEstudo(t); },
  'es-salva'() { return salvaArquivo(S.e.est); }, 'es-livro'() { abreEditora(S.e.est); },
  'no-diagrama'() { const n = agora(); n.dia = n.dia ? undefined : true; guardaCap(); pinta(false); },
  async 'cap-pdn'() { guardaCapJa(); await navigator.clipboard.writeText(textoEstudo(S.e.est, S.e.cap)); avisa('PDN do capítulo copiado.'); },
  'cap-imagem'() { return copiaImagem(agora().pos); }, 'cap-joga'() { jogaDaqui(agora().pos); },
  'cap-prox'() { const x = S.e.est, i = x.caps.indexOf(S.e.cap) + 1; abreEstudo(x, i); modoLeitura(true); },
  'es-escreve'() { abreEditora(S.e.est, 'escreve'); },
  'vira-licao'() { S.e.cap.modo = 'licao'; salvaEstudo(S.e.est); pinta(); },
  'lic-volta'() { const l = S.e.lic; l.estado = 'vez'; S.e.arv.atual = l.ponta; S.dica = null; pinta(); },
  'lic-segue': respondeLicao,
  'lic-dica'() { S.e.lic.dica = S.e.lic.ponta.dica; pinta(); S.e.lic.dica = null; },
  'lic-mostra'() { const l = S.e.lic, m = l.ponta.filhos[0].m; l.estado = 'vez'; l.erros++; S.e.arv.atual = l.ponta; S.dica = { n: l.ponta, cam: m.cam }; pinta(); },
};
function cliqueEstudos(d, t) {
  const r = t.getBoundingClientRect(), acha = (id) => S.e.lista.find((x) => x.id === id);
  if (d.estudo) abreEstudo(acha(d.estudo));
  else if (d.menuEstudo) menuEstudo(acha(d.menuEstudo), r.left, r.bottom);
  else if (d.cap) { if (S.e.est.caps[+d.cap] !== S.e.cap) abreEstudo(S.e.est, +d.cap); }
  else if (d.menuCap) menuCap(+d.menuCap, r.left, r.bottom);
  else if (d.temaEstudo) { S.e.tema = S.e.tema === d.temaEstudo ? '' : d.temaEstudo; pinta(); }
  else if (d.ler !== undefined) modoLeitura(!!d.ler);
  else if (d.guiaNota) { S.e.guia = d.guiaNota; pinta(false); }
  else if (d.marca) { marcaNo(agora(), +d.marca); guardaCap(); pinta(); }
  else return false;
  return true;
}
document.addEventListener('input', (e) => {
  const d = e.target.dataset || {};
  if (e.target.id === 'es-busca') { S.e.busca = e.target.value; listaEstudos(); }
  if (e.target.id === 'es-ordem') { cfg.ordemEstudos = e.target.value; salvaCfg(); listaEstudos(); }
  if (S.aba !== 'estudos' || !S.e.arv || lendo()) return;
  if (d.textoCap !== undefined) { S.e.cap.texto = e.target.value; clearTimeout(timerTexto); timerTexto = setTimeout(() => salvaEstudo(S.e.est), 400); }
  if (d.nota) { agora()[d.nota] = e.target.value.trim() ? e.target.value : undefined; guardaCap(); if (d.nota === 'com') atualizaNotas(); }
  if (d.cab) { if (e.target.value.trim()) S.e.arv.cab[d.cab] = e.target.value.trim(); else delete S.e.arv.cab[d.cab]; guardaCap(); pintaLados(); }
});
document.addEventListener('contextmenu', (e) => {
  const c = e.target.closest('[data-cap]'), x = e.target.closest('[data-estudo]'); if (!c && !x) return; e.preventDefault();
  if (c) menuCap(+c.dataset.cap, e.clientX, e.clientY); else menuEstudo(S.e.lista.find((y) => y.id === x.dataset.estudo), e.clientX, e.clientY);
});
