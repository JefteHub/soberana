// Prévia sem engine. Identidades dos dois jogadores ficam apenas na memória.
const fs = require('node:fs'), path = require('node:path');
const ler = arquivo => fs.readFileSync(arquivo, 'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
const partida = z => z.source.split(':')[1];
const chave = z => [partida(z), z.prefix.length].join(':');
const prioridade = z => 8 * !z.shallowFound + 5 * !z.humanFound + 4 * (z.solverMoves >= 3)
  + Math.min(6, z.solverMoves) + Math.min(3, z.sacrifice);

// Escala fixa para a dificuldade não mudar quando entra outro lote.
function dificuldade(z, forcados) {
  const pontos = z.solverMoves - .75 * forcados + 2 * !z.shallowFound +
    Number(!z.humanFound) + .5 * Math.min(3, z.sacrifice);
  return { d: 1 + [3, 4.5, 6].filter(corte => pontos >= corte).length,
    elo: Math.min(2400, Math.round(950 + 142 * pontos)) };
}

function jogadores(raiz, dados) {
  const mapa = new Map(), faltam = new Set(dados.map(partida));
  for (const dir of ['lidraughts', 'variadas_lote1', 'variadas', 'partidas_todas']) {
    const pasta = path.join(raiz, dir);
    if (!faltam.size || !fs.existsSync(pasta)) continue;
    for (const nome of fs.readdirSync(pasta).filter(n => n.endsWith('.ndjson'))) {
      for (const g of ler(path.join(pasta, nome))) {
        if (!faltam.has(g.id)) continue;
        const par = ['white', 'black'].map(l => g.players[l]?.user?.id?.toLowerCase());
        if (par.every(Boolean)) { mapa.set(g.id, par); faltam.delete(g.id); }
      }
    }
  }
  return mapa;
}

function selecionar(dados, mapa, teto = 80) {
  const contas = new Map(), jogos = new Map(), vistos = new Set(), lista = [];
  for (const z of [...dados].sort((a,b) => prioridade(b) - prioridade(a) || a.id.localeCompare(b.id))) {
    const id = partida(z), par = mapa.get(id);
    if (!par || vistos.has(chave(z)) || jogos.get(id) >= 2 || par.some(p => contas.get(p) >= teto)) continue;
    if (!z.prefix.length || z.sequence.length !== 2 * z.solverMoves - 1) continue;
    if (z.trivial && !(z.solverMoves === 1 && z.score >= 500 && z.second < 200)) continue;
    if (z.solverMoves <= 2 && z.shallowFound && z.humanFound && !z.sacrifice) continue;
    lista.push(z);
    vistos.add(chave(z));
    jogos.set(id, (jogos.get(id) || 0) + 1);
    for (const p of par) contas.set(p, (contas.get(p) || 0) + 1);
  }
  return lista;
}

function resumo(lista, mapa) {
  const contagem = new Map();
  for (const z of lista) for (const p of mapa.get(partida(z)) || []) contagem.set(p, (contagem.get(p)||0)+1);
  const top = new Set([...contagem].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([p])=>p));
  const n = f => lista.filter(f).length;
  return { total: lista.length, partidas: new Set(lista.map(partida)).size, jogadores: contagem.size,
    semPar: n(z=>!mapa.has(partida(z))), um: n(z=>z.solverMoves===1), longos: n(z=>z.solverMoves>=3),
    escapouRasa: n(z=>!z.shallowFound), escapouHumano: n(z=>!z.humanFound),
    top10: n(z=>mapa.get(partida(z))?.some(p=>top.has(p))) };
}

if (require.main === module) {
  const raiz = process.argv[2] || path.join(require('node:os').homedir(), 'SoberanaData');
  const dados = [path.join(raiz,'puzzles/todos.jsonl'), ...process.argv.slice(3)].flatMap(ler);
  const mapa = jogadores(raiz, dados);
  const lista = selecionar(dados, mapa);
  const publicados = new Set(require('../ui/puzzles/banco.json').map(z=>z.g+':'+(z.prefix.length+1)));
  console.table({ fonte: resumo(dados,mapa), filtro: resumo(lista,mapa),
    publicadosNoFiltro: resumo(lista.filter(z=>publicados.has(chave(z))),mapa) });
}
module.exports = { jogadores, selecionar, resumo, dificuldade, ler };
