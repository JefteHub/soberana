// node ferramentas/teste_sosia.js <apelido>... [--jogos 1000]
// Mede a cópia de cada jogador nas partidas que ficaram fora das contas. "acaso" é a chance de acertar sorteando.
const fs = require('fs'), path = require('path'), C = require('../ui/sosia_conta');
const i = process.argv.indexOf('--jogos'), N = i < 0 ? 1000 : +process.argv[i + 1], nomes = process.argv.slice(2, i < 0 ? undefined : i);
const banco = fs.readFileSync(path.join(__dirname, '../ui/partidas/banco.txt'), 'utf8').split('\n').map((l) => l.split('\t'));
for (const nome of nomes.map((x) => x.toLowerCase())) {
  const P = banco.filter((c) => c[1].toLowerCase() === nome || c[2].toLowerCase() === nome).slice(0, N).map((c) => ({ id: c[0], fen: c[11], s: c[12], lado: c[1].toLowerCase() === nome ? 1 : -1 }));
  const t0 = Date.now(), prova = P.filter((x) => C.separada(x.id)).slice(0, 100), E = C.nova(); P.filter((x) => !C.separada(x.id)).forEach((x, i) => C.soma(E, x, i < 200 ? 2 : 1)); const est = C.estilo(P.filter((x) => !C.separada(x.id))); E.jeito = est.jeito;
  const m = C.mede(E, prova), pc = (v) => Math.round(100 * v) + '%'; let ac = 0, q = 0; for (const j of prova) for (const d of C.decisoes(j.fen, j.s, j.lado)) { ac += 1 / d.ls.length; q++; }
  console.log(nome, P.length, 'partidas | acerto', pc(m.acerto), 'entre os 3', pc(m.tres), '| fases', m.fase.map(pc).join(' '), '| no livro', pc(m.livro), 'acerto lá', pc(m.noLivro), '| acaso', pc(ac / q), '|', est.marcas.map(([k, s]) => (s > 0 ? '+' : '-') + k).join(' '), '|', (Date.now() - t0) / 1000, 's');
}
