'use strict';
// Bases próprias: coleções com nome (por tema, torneio, jogador...) de partidas de qualquer origem.
// A base guarda só as chaves das partidas; as partidas continuam onde já estavam (programa, importadas, jogadas aqui).
// Guardadas em localStorage ('sob.bases'): [{ id, nome, ids: [chave] }].

// Partidas jogadas aqui não têm número fixo (apagar uma muda as outras), então a chave usa data e lances.
const chaveBase = (x) => (x.c[0][0] === 'M' ? 'M|' + x.c[9] + x.c[12] : x.c[0]);
const chaveIgual = (x) => [x.c[11], x.c[12], x.c[1], x.c[2], x.c[9]].join('|'); // a mesma partida vinda de duas fontes
let cacheBases = null;
const listaBases = () => (cacheBases ??= (dado('bases') || []).map((b) => ({ ...b, set: new Set(b.ids) })));
function salvaBases() {
  dado('bases', listaBases().map(({ id, nome, ids }) => ({ id, nome, ids })));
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
  const por = new Map(S.b.todas.map((x) => [chaveBase(x), x]));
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
const htmlCampoBase = (f) => `<label for="bu-base">Base</label><div class="base-campo"><select name="base" id="bu-base"><option value="">Todas as partidas</option>${listaBases().map((b) => `<option value="${esc(b.id)}" ${f.base === b.id ? 'selected' : ''}>${esc(b.nome)} (${num(b.ids.length)})</option>`).join('')}</select><button type="button" data-acao="bu-bases" title="Criar, juntar e limpar bases">Bases</button></div>`;

// Menu "Adicionar a uma base" para uma lista de partidas
function menuPoeEmBase(partidas, px, py) {
  const vai = (b) => { const n = poeNaBase(b, partidas); avisa(n ? `${n === 1 ? '1 partida adicionada' : num(n) + ' partidas adicionadas'} a ${b.nome}.` : `Já estavam todas em ${b.nome}.`); redesenhaBusca(); };
  abreMenu(px, py, [...listaBases().map((b) => [b.nome, () => vai(b)]), ['Nova base…', () => novaBase(vai)]]);
}
function redesenhaBusca() {
  if (S.aba !== 'busca' || !$('#bu-form')) return;
  const t = $('.achados')?.scrollTop; procura(); desenhaBusca($('#pagina')); if (t) $('.achados').scrollTop = t;
}

// Painel de bases
function painelBases() {
  const d = $('#form'), l = listaBases();
  const conta = (b) => { const n = partidasDaBase(b).length; return n === b.ids.length ? num(n) : `${num(n)} de ${num(b.ids.length)}`; };
  d.innerHTML = `<form method="dialog" class="painel-bases"><h2>Bases</h2>
    <p class="fraco">Uma base junta partidas de qualquer origem. Para montar uma por tema, filtre na busca e use "Pôr na base".</p>
    ${l.length ? `<ul>${l.map((b) => `<li><div><strong>${esc(b.nome)}</strong><small>${conta(b)} ${b.ids.length === 1 ? 'partida' : 'partidas'}</small></div><button type="button" data-base-menu="${esc(b.id)}" aria-label="Opções de ${esc(b.nome)}" title="Opções">•••</button></li>`).join('')}</ul>` : '<p>Nenhuma base ainda.</p>'}
    <div class="botoes"><button type="button" data-fecha>Fechar</button><button type="button" class="forte" data-base-nova>Nova base</button></div></form>`;
  const f = $('form', d);
  f.onclick = (e) => {
    const t = e.target;
    if (t.closest('[data-fecha]')) return d.close();
    if (t.closest('[data-base-nova]')) return novaBase(() => { redesenhaBusca(); painelBases(); });
    const m = t.closest('[data-base-menu]'); if (m) { const r = m.getBoundingClientRect(); menuBase(baseDe(m.dataset.baseMenu), r.left, r.bottom); }
  };
  if (!d.open) d.showModal();
}
function menuBase(b, px, py) {
  const volta = () => { redesenhaBusca(); painelBases(); };
  const outras = listaBases().filter((x) => x !== b);
  abreMenu(px, py, [
    ['Ver na busca', () => { $('#form').close(); S.b.f = { ...VAZIA, base: b.id }; redesenhaBusca(); }],
    ['Renomear', () => formulario('Renomear base', [['nome', 'Nome', 'texto', b.nome]], 'Salvar', (v) => { b.nome = nomeLivre(v.nome || b.nome, b); salvaBases(); setTimeout(volta); })],
    outras.length && ['Juntar com outra base…', () => formulario(`Juntar ${esc(b.nome)}`, [['outra', 'Trazer as partidas de', 'escolha', outras.map((x) => [x.id, x.nome]), outras[0].id], ['apaga', 'Depois', 'escolha', [['', 'Manter a outra base'], ['1', 'Excluir a outra base']], '']], 'Juntar', (v) => {
      const o = baseDe(v.outra), n = o.ids.filter((k) => !b.set.has(k)).length;
      for (const k of o.ids) if (!b.set.has(k)) { b.set.add(k); b.ids.push(k); }
      const fica = v.apaga ? listaBases().filter((x) => x !== o) : listaBases();
      dado('bases', fica.map(({ id, nome, ids }) => ({ id, nome, ids }))); cacheBases = null;
      avisa(`${num(n)} ${n === 1 ? 'partida nova' : 'partidas novas'} em ${b.nome}.`); setTimeout(volta);
    })],
    ['Compactar e tirar repetidas', () => {
      const vistas = new Set(), por = new Map(S.b.todas.map((x) => [chaveBase(x), x])), antes = b.ids.length;
      b.ids = b.ids.filter((k) => { const x = por.get(k); if (!x) return false; const c = chaveIgual(x); if (vistas.has(c)) return false; vistas.add(c); return true; });
      salvaBases(); const n = antes - b.ids.length; avisa(n ? `${num(n)} ${n === 1 ? 'partida tirada' : 'partidas tiradas'} (repetidas ou que não existem mais).` : 'Nada para tirar: a base já estava limpa.'); volta();
    }],
    ['Salvar em PDN', async () => {
      const l = partidasDaBase(b); if (!l.length) return avisa('A base está vazia.');
      if (await motor.invoke('arquivo_salva', { nome: (b.nome.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'base') + '.pdn', texto: l.map(pdnPartida).join('\n\n') })) avisa('Base salva.');
    }],
    ['Excluir base', () => { dado('bases', listaBases().filter((x) => x !== b).map(({ id, nome, ids }) => ({ id, nome, ids }))); cacheBases = null; if (S.b.f.base === b.id) S.b.f.base = ''; avisa('Base excluída. As partidas continuam na busca.'); volta(); }, 'Excluir mesmo?'],
  ]);
}
