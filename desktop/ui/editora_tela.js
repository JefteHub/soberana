'use strict';
// A janela da editora: opções à esquerda, páginas à direita. As escolhas ficam guardadas no estudo.
const ED = { x: null, o: null, R: null, vez: 0, abertos: new Set(['Capa e título']) };
const temFonte = (n) => { const c = temFonte.c ??= document.createElement('canvas').getContext('2d'), mede = (f) => { c.font = `60px ${f}`; return c.measureText('mmmwwwiiQ&gà').width; }; return ['monospace', 'serif', 'sans-serif'].some((b) => mede(`"${n}",${b}`) !== mede(b)); };
// [chave, nome, tipo, opções]. Tipos: texto, area, escolha, liga, faixa, cor, foto. O último item diz quando aparece.
function camposEditora() {
  const o = ED.o, F = ED.fontes ??= FONTES_LIVRO.filter(temFonte), fontes = [...new Set([...F, o.fonte])].map((f) => [f, f]);
  const comTab = () => ['moldura', 'bloco', 'faixa'].includes(o.capa) || (o.capa === 'foto' && o.fotoTab), temTab = () => comTab() && o.capaPos !== 'nao', escrita = () => !['propria', 'nao'].includes(o.capa);
  return [
    ['Capa e título', [['titulo', 'Título', 'texto'], ['sub', 'Subtítulo', 'texto'], ['autor', 'Autor', 'texto'], ['ano', 'Cidade, ano ou editora', 'texto'], ['capa', 'Capa', 'escolha', [['moldura', 'Moldura clássica'], ['bloco', 'Cor inteira'], ['faixa', 'Faixa no alto'], ['foto', 'Com foto'], ['propria', 'A minha capa pronta'], ['lisa', 'Só o texto'], ['nao', 'Sem capa']]], ['foto', o.capa === 'propria' ? 'Imagem' : 'Foto', 'foto', 0, () => ['foto', 'propria'].includes(o.capa)], ['capaAjuste', 'A imagem', 'escolha', [['enche', 'Enche a página'], ['cabe', 'Aparece inteira']], () => o.capa === 'propria'], ['fotoAlt', 'A foto ocupa', 'escolha', [['alto', 'A parte de cima'], ['toda', 'A página inteira']], () => o.capa === 'foto'], ['fotoTab', 'Tabuleiro sobre a foto', 'liga', 0, () => o.capa === 'foto'],
      ['capaCor', 'Cor', 'cor'], ['capaLetra', 'Cor das letras', 'escolha', [['', 'Automática'], ['#ffffff', 'Branca'], ['#111111', 'Preta'], ['#f2c94c', 'Dourada']], escrita], ['capaTit', 'Tamanho do título', 'faixa', [50, 150, 5, '%'], escrita],
      ['capaPos', 'Tabuleiro da capa', 'escolha', [['', 'Posição inicial'], ['ab', 'Uma abertura'], ['livre', 'Posição que eu escrever'], ...ED.x.caps.map((c, i) => [String(i), c.nome]), ['nao', 'Sem tabuleiro']], comTab], ['capaAb', 'Abertura', 'chave', 0, () => comTab() && o.capaPos === 'ab'], ['capaLivre', 'Lances ou FEN', 'area', 0, () => comTab() && o.capaPos === 'livre'], ['capaLance', 'Depois de quantos lances', 'vago', 'Automático', () => comTab() && /^\d+$/.test(o.capaPos)],
      ['capaTam', 'Tamanho do tabuleiro', 'faixa', [50, 130, 5, '%'], temTab], ['capaVira', 'Pretas embaixo', 'liga', 0, temTab], ['contra', 'Contracapa', 'liga'], ['contraTexto', 'Texto da contracapa', 'area', 0, () => o.contra], ['contraFoto', 'Imagem da contracapa', 'foto', 0, () => o.contra], ['rosto', 'Folha de rosto', 'liga'], ['ded', 'Dedicatória', 'area'], ['pref', 'Prefácio', 'area']]],
    ['Letra', [['fonte', 'Fonte do texto', 'escolha', fontes], ['fonteT', 'Fonte dos títulos', 'escolha', [['', 'A mesma do texto'], ...F.map((f) => [f, f])]], ['fonteLivre', 'Outra fonte instalada', 'texto'], ['corpo', 'Tamanho', 'faixa', [7, 16, .5, ' pt']], ['entre', 'Espaço entre linhas', 'faixa', [1, 2, .05, '']], ['just', 'Alinhar dos dois lados', 'liga'], ['hifen', 'Separar palavras no fim da linha', 'liga']]],
    ['Página', [['folha', 'Papel', 'escolha', Object.entries(FOLHAS).map(([k, v]) => [k, v[0]])], ['margem', 'Margens', 'escolha', Object.entries(MARGENS).map(([k, v]) => [k, v[0]])], ['espelha', 'Mais margem no lado da costura', 'liga'], ['col', 'Colunas', 'escolha', [[1, 'Uma'], [2, 'Duas'], [3, 'Três']]], ['vao', 'Espaço entre colunas', 'faixa', [3, 14, 1, ' mm'], () => +o.col > 1], ['fio', 'Linha entre as colunas', 'liga', 0, () => +o.col === 2],
      ['cab', 'No alto da página', 'escolha', [['cap', 'Livro e capítulo'], ['livro', 'Título do livro'], ['texto', 'Outro texto'], ['nao', 'Nada']]], ['cabTexto', 'Texto do alto', 'texto', 0, () => o.cab === 'texto'], ['pe', 'Texto do rodapé', 'texto'], ['numPag', 'Número da página', 'escolha', [['fora', 'No canto de fora'], ['centro', 'No centro'], ['topo', 'No alto'], ['nao', 'Sem número']]], ['numIni', 'Começar no número', 'num']]],
    ['Capítulos e partidas', [['exer', 'Livro de exercícios', 'liga'], ['exLinhas', 'Linhas para responder', 'faixa', [0, 8, 1, ''], () => o.exer], ['solucoes', 'Soluções no fim', 'liga', 0, () => o.exer], ['sumario', 'Sumário', 'liga'], ['indice', 'Índice de jogadores', 'liga'], ['capNova', 'Cada capítulo em página nova', 'liga'], ['capNum', 'Numerar os capítulos', 'liga'], ['ficha', 'Dados da partida', 'liga'],
      ['com', 'Comentários', 'escolha', [['corrido', 'Junto dos lances'], ['separado', 'Em parágrafo separado']]], ['variantes', 'Mostrar variantes', 'liga'], ['varEst', 'Variantes', 'escolha', [['parenteses', 'Entre parênteses'], ['bloco', 'Em parágrafo recuado']], () => o.variantes], ['not', 'Notação', 'escolha', [['alg', 'Letras: c3-d4'], ['num', 'Números: 22-18']]], ['simb', 'Símbolos', 'escolha', [['tip', 'Sinais: ! ?'], ['cor', 'Ícones do Soberana'], ['nao', 'Nenhum']]], ['negrito', 'Lances da partida em negrito', 'liga']]],
    ['Diagramas', [['dia', 'Quando mostrar', 'escolha', [['auto', 'Automático'], ['marcados', 'Só os que eu marcar'], ['cada', 'De tantos em tantos lances'], ['nao', 'Nunca']]], ['diaCada', 'A cada', 'faixa', [3, 30, 1, ' lances'], () => o.dia === 'cada'], ['diaTam', 'Tamanho', 'faixa', [30, 100, 2, '%']], ['diaEst', 'Estilo', 'escolha', [['livro', 'Preto e branco'], ['hachura', 'Tracejado antigo'], ['cinza', 'Cinza escuro'], ['soberana', 'Tabuleiro do Soberana']]],
      ['tema', 'Cores do tabuleiro', 'escolha', [['', 'As que eu uso no programa'], ...Object.entries(TEMAS_TAB).map(([k, v]) => [k, v[0]])], () => o.diaEst === 'soberana'], ['pecas', 'Peças', 'escolha', [['', 'As que eu uso no programa'], ...Object.entries(NOMES_PECA)], () => o.diaEst === 'soberana'], ['coord', 'Coordenadas', 'escolha', [['fora', 'Em volta'], ['dentro', 'Dentro das casas'], ['nao', 'Sem coordenadas']]], ['legenda', 'Legenda', 'escolha', [['lance', 'Depois de qual lance'], ['numero', 'Diagrama 1, 2, 3'], ['nada', 'Sem legenda']]], ['vez', 'Marcar quem joga', 'liga'], ['setas', 'Setas e círculos', 'liga'], ['girar', 'Lado de baixo', 'escolha', [['estudo', 'Como no estudo'], ['brancas', 'Sempre brancas']]]]],
  ];
}
const desenhoModelo = (k) => { const l = (x, y, w, h = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#777"/>`, q = (x, y, s, c = '#222') => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${c}"/>`, r = (x, y, w, n, p = 4) => Array.from({ length: n }, (_, i) => l(x, y + i * p, i === n - 1 ? w * .6 : w)).join('');
  return `<svg viewBox="0 0 38 50" aria-hidden="true"><rect width="38" height="50" rx="1.500" fill="#f6f7f8"/>${{ classico: l(12, 5, 14, 3) + r(6, 11, 26, 4) + q(13, 28, 12) + r(6, 43, 26, 1), revista: r(3, 4, 14, 4) + q(5, 21, 10) + r(3, 34, 14, 4) + r(21, 4, 14, 6) + q(23, 29, 10) + r(21, 42, 14, 2), moderno: '<rect x="5" y="5" width="28" height="4" fill="#1F3A4D"/>' + r(5, 12, 28, 2) + q(12, 21, 14) + r(5, 38, 28, 3), soberana: l(5, 5, 16, 4) + q(10, 13, 18, '#8CA2AD') + r(5, 34, 28, 4), caderno: [[4, 4], [21, 4], [4, 27], [21, 27]].map(([x, y]) => q(x, y, 13) + l(x, y + 15, 13, 1) + l(x, y + 18, 13, 1)).join('') }[k]}</svg>`; };
function pintaOpcoes() {
  const o = ED.o, e = $('#ed-opcoes'), topo = e.scrollTop;
  const campo = ([k, nome, tipo, op, se]) => { if (se && !se()) return ''; const v = o[k] ?? '', at = `data-ed="${k}"`;
    if (tipo === 'liga') return `<label class="liga">${nome}<input type="checkbox" role="switch" ${at} ${v ? 'checked' : ''}></label>`;
    if (tipo === 'escolha') return `<label>${nome}<select ${at}>${op.map(([a, t]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    if (tipo === 'faixa') return `<label>${nome}<span class="ed-faixa"><input type="range" ${at} min="${op[0]}" max="${op[1]}" step="${op[2]}" value="${v}" data-uni="${op[3]}"><output>${String(v).replace('.', ',')}${op[3]}</output></span></label>`;
    if (tipo === 'cor') return `<label>${nome}<input type="color" ${at} value="${esc(v)}"></label>`;
    if (tipo === 'foto') return `<label>${nome}<span class="ed-foto">${v ? `<img alt="" src="${urlFoto(v)}">` : ''}<button type="button" data-ed-escolhe>${v ? 'Trocar' : 'Escolher'}</button>${v ? `<button type="button" data-ed-tira="${k}">Tirar</button>` : ''}<input type="file" accept="image/png,image/jpeg,image/webp" data-ed-foto="${k}" hidden></span></label>`;
    if (tipo === 'chave') { const c = posicoesChave().find((y) => y.seq === v); return `<label>${nome}<button type="button" data-ed-galeria>${c ? esc(c.nome) : 'Escolher'}</button></label>`; }
    if (tipo === 'vago') return `<label>${nome}<input type="number" min="0" ${at} value="${esc(v)}" placeholder="${op}"></label>`;
    if (tipo === 'area') return `<label class="alto">${nome}<textarea rows="3" ${at}>${esc(v)}</textarea></label>`;
    return `<label>${nome}<input type="${tipo === 'num' ? 'number' : 'text'}" ${at} value="${esc(v)}" autocomplete="off"></label>`; };
  e.innerHTML = `<h3>Modelo</h3><div class="ed-modelos">${Object.entries(MODELOS).map(([k, [n, d]]) => `<button type="button" data-ed-modelo="${k}" title="${d}" aria-pressed="${o.modelo === k}">${desenhoModelo(k)}${n}</button>`).join('')}</div>` + camposEditora().map(([t, l]) => `<details data-ed-grupo="${t}" ${ED.abertos.has(t) ? 'open' : ''}><summary>${t}</summary><div class="ed-campos">${l.map(campo).join('')}</div></details>`).join('');
  for (const d of e.querySelectorAll('details')) d.ontoggle = () => ED.abertos[d.open ? 'add' : 'delete'](d.dataset.edGrupo); e.scrollTop = topo;
}
async function montaLivro() {
  const vez = ++ED.vez, alvo = document.createElement('div'), rolo = $('#ed-rolo'); $('#ed-info').textContent = 'Montando as páginas…';
  const molde = document.createElement('div'); molde.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none'; molde.append(alvo); $('#ed-palco').append(molde);
  try {
    const R = await paginaLivro(ED.x, ED.o, alvo, () => ED.vez === vez && $('#editora').open); if (!R || ED.vez !== vez) return;
    ED.R = R; rolo.replaceChildren(alvo); escalaLivro(); $('#ed-info').textContent = `${R.total} ${R.total === 1 ? 'página' : 'páginas'}`; if (ED.modo === 'escreve') pintaCapsLivro();
  } catch (e) { if (ED.vez === vez) $('#ed-info').textContent = 'Não consegui montar: ' + (e.message || e); } finally { molde.remove(); }
}
function escalaLivro() {
  const a = $('#ed-rolo .prensa'), p = $('#ed-palco'); if (!a) return; const M = medidasFolha(ED.o), mm = 96 / 25.4, vao = 6 * mm, W = M.W * mm, livre = p.clientWidth - 52;
  const n = livre / (2 * W + vao) > .62 ? 2 : 1, larg = n * W + (n - 1) * vao, k = Math.min(1.25, livre / larg); a.style.width = Math.ceil(larg) + 1 + 'px'; $('#ed-rolo').style.transform = `scale(${k})`; $('#ed-rolo').style.width = larg + 'px';
  // Com capa, ela fica sozinha e as folhas seguintes formam pares, como no livro aberto.
  const c = a.querySelector('.capa:first-child'); if (c) c.style.marginLeft = n === 2 ? W + vao + 'px' : ''; $('#ed-caixa').style.cssText = `width:${larg * k}px;height:${a.offsetHeight * k}px`;
}
addEventListener('resize', () => { if ($('#editora').open) escalaLivro(); });
let timerLivro;
function mudaLivro(ja) { ED.x.livro = Object.fromEntries(Object.entries(ED.o).filter(([k, v]) => v !== LIVRO_PADRAO[k] || k === 'titulo')); salvaEstudo(ED.x); clearTimeout(timerLivro); timerLivro = setTimeout(montaLivro, ja ? 0 : 280); }
function abreEditora(x, modo) {
  guardaCapJa(); ED.modo = modo || (x.caps.some((c) => c.pdn || c.texto) ? cfg.edModo || 'escreve' : 'escreve'); ED.R = null; ESC.cap = S.e.est === x && S.e.cap ? S.e.cap.id : x.caps[0].id;
  ED.x = x; ED.o = opcoesLivro(x); if (!x.livro && x.caps.length > 2 && x.caps.every((c) => c.modo === 'licao')) Object.assign(ED.o, MODELOS.caderno[2], { modelo: 'caderno' });
  const d = $('#editora'); d.innerHTML = `<header><h2>Livro: ${esc(x.nome)}</h2><div class="escolha ed-modo" role="group" aria-label="O que fazer"><button type="button" data-ed-modo="escreve">Escrever</button><button type="button" data-ed-modo="visual">Aparência</button></div><span id="ed-info" role="status"></span><button type="button" data-ed-acao="imprime">Imprimir</button><button type="button" class="forte" data-ed-acao="word">Salvar em Word</button><button type="button" class="forte" data-ed-acao="pdf">Salvar em PDF</button><button type="button" data-ed-acao="fecha">Fechar</button></header><div id="ed-opcoes"></div><nav id="ed-caps" aria-label="Capítulos do livro"></nav><div id="ed-escreve"></div><div id="ed-palco"><div id="ed-caixa"><div id="ed-rolo"></div></div></div>`;
  d.showModal(); pintaOpcoes(); pintaEscrita(); montaLivro().then(() => { if (ED.modo === 'escreve') pulaPagina(); });
}
const nomeArquivoLivro = (ext) => (ED.o.titulo.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'livro') + ext;
const base64De = (blob) => new Promise((ok, ruim) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ruim; r.readAsDataURL(blob); });
async function comImpressao(f) {
  await montaLivro(); const M = medidasFolha(ED.o), i = $('#impressao'), st = document.createElement('style'); st.textContent = `@page{size:${M.W}mm ${M.H}mm;margin:0}`; document.head.append(st);
  const c = $('#ed-rolo .prensa').cloneNode(true); c.style.width = ''; i.replaceChildren(c); for (const e of c.querySelectorAll('.capa')) e.style.marginLeft = ''; document.documentElement.classList.add('imprimindo');
  try { await Promise.all([...c.querySelectorAll('img')].map((x) => x.decode().catch(() => 0))); return await f(M); } finally { document.documentElement.classList.remove('imprimindo'); i.replaceChildren(); st.remove(); }
}
async function acaoEditora(a, b) {
  if (a === 'fecha') return $('#editora').close();
  const l = [...document.querySelectorAll('#editora > header button')], info = $('#ed-info'); l.forEach((x) => { x.disabled = true; });
  try {
    if (a === 'imprime') await comImpressao(async () => window.print());
    if (a === 'pdf') { const ok = await comImpressao((M) => { info.textContent = 'Gerando o PDF…'; return motor.invoke('livro_pdf', { nome: nomeArquivoLivro('.pdf'), largura: M.W, altura: M.H }); }); if (ok) avisaEditora('PDF salvo.'); }
    if (a === 'word') { clearTimeout(timerLivro); await montaLivro(); const w = await livroWord(ED.x, ED.o, ED.R, (f) => { info.textContent = `Gerando o Word: ${Math.round(f * 100)}%`; }); if (await motor.invoke('gif_salva', { nome: nomeArquivoLivro('.docx'), dados: await base64De(w) })) avisaEditora('Arquivo do Word salvo.'); }
  } catch (e) { avisaEditora('Não foi possível salvar: ' + (e.message || e)); }
  l.forEach((x) => { x.disabled = false; }); if (ED.R && !ED.aviso) info.textContent = `${ED.R.total} páginas`;
}
function avisaEditora(t) { const i = $('#ed-info'); i.textContent = t; ED.aviso = setTimeout(() => { ED.aviso = 0; if (ED.R) i.textContent = `${ED.R.total} páginas`; }, 6000); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('#editora button'); if (!b) return; const d = b.dataset;
  if (d.edModelo) { const fica = {}; for (const k of ['titulo', 'sub', 'autor', 'ano', 'foto', 'fotoAlt', 'fotoTab', 'capaAjuste', 'capaPos', 'capaAb', 'capaLivre', 'capaLance', 'capaVira', 'contra', 'contraTexto', 'contraFoto', 'ded', 'pref', 'not']) fica[k] = ED.o[k]; if (['foto', 'propria'].includes(ED.o.capa) && ED.o.foto) fica.capa = ED.o.capa; Object.assign(ED.o, MODELOS[d.edModelo][2], fica, { modelo: d.edModelo }); pintaOpcoes(); mudaLivro(true); }
  if ('edEscolhe' in d) b.parentElement.querySelector('input').click(); if (d.edTira) { ED.o[d.edTira] = ''; pintaOpcoes(); mudaLivro(true); }
  if ('edGaleria' in d) galeriaChave();
  if (d.edAcao) acaoEditora(d.edAcao, b);
});
document.addEventListener('input', async (e) => {
  const t = e.target; if (!t.closest?.('#editora')) return;
  if (t.dataset.edFoto) { const f = t.files[0]; if (f) { const v = await fotoMenor(f).catch(() => ''); if (!v) return avisaEditora('Não consegui abrir essa imagem.'); ED.o[t.dataset.edFoto] = v; pintaOpcoes(); mudaLivro(true); } return; }
  const k = t.dataset.ed; if (!k) return;
  if (k === 'fonteLivre') { const n = t.value.trim(); if (n && temFonte(n)) { ED.o.fonte = n; mudaLivro(); $('[data-ed=fonte]').insertAdjacentHTML('beforeend', `<option selected>${esc(n)}</option>`); } return; }
  ED.o[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' || k === 'col' || k === 'numIni' ? +t.value : t.value;
  if (k === 'capaLivre' && t.value.trim() && !posDeTexto(t.value)) avisaEditora('Não entendi essa posição. Escreva os lances ou cole o FEN.');
  if (t.type === 'range') t.nextElementSibling.textContent = t.value.replace('.', ',') + t.dataset.uni;
  if (t.type === 'checkbox' || t.tagName === 'SELECT') pintaOpcoes(); mudaLivro(); if (k === 'capaPos' && t.value === 'ab' && !ED.o.capaAb) galeriaChave();
});
// As posições-chave das aberturas, para escolher pela figura.
function galeriaChave() {
  const d = $('#form'), l = posicoesChave(), nomes = new Map(); for (const c of l) nomes.set(c.nome, (nomes.get(c.nome) || 0) + 1);
  const lances = (s) => s.split(' ').map((t, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + t).join(' ');
  d.innerHTML = `<form method="dialog" class="galeria-chave"><h2>Posição da capa</h2><input type="text" placeholder="Procurar abertura" aria-label="Procurar abertura" autocomplete="off"><div class="grade-chave">${l.map((c) => `<button type="button" data-seq-chave="${c.seq}" aria-pressed="${c.seq === ED.o.capaAb}" title="${lances(c.seq)}">${diagramaLivro(c.pos, { ...ED.o, coord: 'nao', setas: false }, { vez: false })}<b>${esc(c.nome)}</b>${nomes.get(c.nome) > 1 ? `<small>${lances(c.seq)}</small>` : ''}</button>`).join('')}</div><div class="botoes"><button type="button" data-fecha>Fechar</button></div></form>`;
  const f = $('form', d), busca = $('input', f), limpo = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  busca.oninput = () => { for (const b of $$('[data-seq-chave]', f)) b.hidden = !limpo(b.textContent).includes(limpo(busca.value.trim())); };
  f.onsubmit = (e) => e.preventDefault();
  f.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if ('fecha' in b.dataset) return d.close(); ED.o.capaAb = b.dataset.seqChave; d.close(); pintaOpcoes(); mudaLivro(true); };
  d.showModal(); $('[aria-pressed=true]', f)?.scrollIntoView({ block: 'center' }); busca.focus({ preventScroll: true });
}
// A foto é reduzida antes de ser guardada no estudo.
async function fotoMenor(f, lado = 2600) {
  const i = await createImageBitmap(f), k = Math.min(1, lado / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  return 'data:image/jpeg;base64,' + await base64De(await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .86)));
}
