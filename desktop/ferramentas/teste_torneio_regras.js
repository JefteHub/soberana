'use strict';
// Joga milhares de torneios com resultados ao acaso e confere chaves, rodadas, cores, desempates e classificação.
const TR = require('../ui/torneio_regras'), assert = require('node:assert');
let s = 99; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
let feitos = 0, desempates = 0, repetidos = 0;
function roda(o, n, times = 0) {
  const t = { jogosPor: 1, voltas: 1, rodadas: 5, grupos: 2, passam: 2, terceiro: false, sorteia: true, semente: 1 + Math.floor(rnd() * 1e6), equipes: !!times, times: Array.from({ length: times }, (_, i) => ({ nome: 'T' + i })), ...o };
  t.jog = Array.from({ length: n }, (_, i) => ({ id: 'j' + i, time: times ? i % times : 0 }));
  if (TR.falta(t)) return null;
  const previsto = TR.total(t); TR.comeca(t); let k = 0;
  for (let x; (x = TR.proximo(t)); k++) {
    assert(k < 9000); assert(x.x.b !== x.x.p); if (t.equipes) assert(TR.ladoDe(t, x.c, x.x.b) !== TR.ladoDe(t, x.c, x.x.p));
    if (x.x.des) desempates++; const z = rnd(); TR.anota(t, x.c, x.i, z < (o.empate ?? .6) ? 0 : z < .8 ? 1 : -1);
  }
  assert(t.fim, 'não terminou ' + JSON.stringify(o) + n); assert(t.confs.every((c) => c.fim)); const comps = TR.lados(t), nm = comps.length;
  const semDes = t.confs.flatMap((c) => c.jogos).filter((x) => !x.des).length; assert(t.formato === 'chave' || t.formato === 'grupos' ? semDes <= previsto : semDes === previsto, [semDes, previsto, t.formato, n].join());
  if (t.formato !== 'duelo' || t.desempata !== false) assert(comps.includes(t.campeao));
  if (t.formato === 'chave') { // cada um perde uma vez, menos o campeão
    const perdeu = t.confs.filter((c) => c.f === 'm' && !c.direto && !(c.rod === TR.rodadasChave(t) - 1 && c.mesa)).map((c) => (c.v === c.a ? c.b : c.a)); assert.equal(perdeu.length, nm - 1); assert.equal(new Set([...perdeu, t.campeao]).size, nm);
    const p = TR.podio(t); assert.equal(new Set(p).size, p.length); if (t.terceiro && nm > 3) assert.equal(p.length, 3);
  }
  if (t.formato === 'todos') {
    const pares = new Map(); for (const c of t.confs) { const q = [c.a, c.b].sort().join(); pares.set(q, (pares.get(q) || 0) + 1); } assert.equal(pares.size, nm * (nm - 1) / 2); assert([...pares.values()].every((x) => x === t.voltas));
    if (!t.equipes) for (const j of comps) { const w = t.confs.flatMap((c) => c.jogos).filter((x) => x.b === j).length, b = t.confs.flatMap((c) => c.jogos).filter((x) => x.p === j).length; assert(Math.abs(w - b) <= (t.jogosPor % 2 ? 2 : 0), `cores ${w} ${b} ${n}`); }
  }
  for (const r of new Set(t.confs.filter((c) => c.f !== 'm').map((c) => c.g + '.' + c.rod))) { const l = t.confs.filter((c) => c.f !== 'm' && c.g + '.' + c.rod === r).flatMap((c) => [c.a, c.b]).filter(Boolean); assert.equal(new Set(l).size, l.length, 'duas vezes na rodada'); }
  if (t.formato === 'suico') {
    const v = new Set(); for (const c of t.confs.filter((c) => c.b)) { const q = [c.a, c.b].sort().join(); if (v.has(q)) repetidos++; v.add(q); } assert.equal(new Set(t.confs.map((c) => c.rod)).size, t.rodadas); const f = t.confs.filter((c) => !c.b).map((c) => c.a); assert.equal(new Set(f).size, f.length, 'duas folgas');
  }
  if (t.formato !== 'chave' && t.formato !== 'duelo') { const T = TR.classifica(t); for (let i = 1; i < T.length; i++) assert(T[i - 1].pts >= T[i].pts); if (!t.equipes && t.formato === 'todos') assert.equal(T.reduce((q, x) => q + x.pts, 0), 2 * semDes); }
  if (t.formato === 'grupos') { const g = t.confs.filter((c) => c.f === 'm' && c.rod === 0 && c.a && c.b), G = TR.divide(t); if (t.passam === 2 && [2, 4].includes(t.grupos)) for (const c of g) assert(!G.some((x) => x.includes(c.a) && x.includes(c.b)), 'mesmo grupo na primeira chave'); }
  assert(JSON.parse(JSON.stringify(t)).confs.length === t.confs.length); assert.equal(TR.previstas(t), t.confs.flatMap((c) => c.jogos).length); feitos++; return t;
}
for (let z = 0; z < 6; z++) for (let n = 2; n <= 33; n++) {
  for (const jogosPor of [1, 2, 4]) {
    roda({ formato: 'chave', jogosPor, terceiro: z % 2 === 0, empate: z === 5 ? 1 : .6 }, n); roda({ formato: 'todos', jogosPor, voltas: 1 + z % 2 }, Math.min(n, 14)); roda({ formato: 'suico', jogosPor, rodadas: 1 + z }, n); roda({ formato: 'grupos', jogosPor, grupos: [2, 3, 4][z % 3], passam: 1 + z % 2 }, n);
  }
  for (const times of [2, 3, 5]) for (const formato of ['chave', 'todos', 'suico', 'duelo']) roda({ formato, jogosPor: 1 + z % 2, rodadas: 2 }, times * (1 + n % 5), times);
}
for (const d of [true, false]) for (let i = 0; i < 40; i++) roda({ formato: 'duelo', jogosPor: 10, desempata: d, empate: i % 2 ? 1 : .7 }, 2);
console.log({ feitos, desempates, repetidos });
