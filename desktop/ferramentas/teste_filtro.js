const assert = require('node:assert/strict');
const { selecionar, dificuldade } = require('./filtra_puzzles');
function puzzle(g, i, n = 3, rasa = true, humano = true) {
  return { id: g + '-' + i, source: 'lidraughts:' + g, prefix: Array(i).fill('a'),
    sequence: Array(2*n-1).fill('b'), solverMoves: n, shallowFound: rasa,
    humanFound: humano, sacrifice: 0, trivial: n === 1 && rasa, score: 600, second: 0 };
}
const mapa = new Map([['a',['1','2']],['b',['3','1']],['c',['4','5']]]);
const facil = puzzle('a',1), longa = puzzle('a',2,5), oculta = puzzle('a',3,3,false,false);
const lote = [facil, longa, oculta, oculta, puzzle('c',1,1), puzzle('d',1)];
assert.deepEqual(selecionar(lote,mapa), [oculta,longa]);
assert.deepEqual(selecionar(lote.reverse(),mapa), [oculta,longa]);
assert.deepEqual(selecionar([facil,puzzle('b',2,4),oculta],mapa,1), [oculta]);
assert.equal(selecionar([puzzle('c',1,1,true,false)],mapa).length,1);
assert.equal(dificuldade(oculta,0).d,4);
assert.ok(dificuldade(oculta,0).elo > dificuldade(longa,0).elo);
assert.ok(dificuldade(longa,0).elo > dificuldade(facil,0).elo);
assert.ok(dificuldade(longa,3).elo < dificuldade(longa,0).elo);
console.log('Filtro e dificuldade OK');
