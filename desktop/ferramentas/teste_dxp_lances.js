// Exercita ida e volta inclusive quando o adversário ordena as capturas por casa.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const Regras = require('../ui/regras.js');
const DXP = vm.runInNewContext(fs.readFileSync(__dirname + '/../ui/dxp.js', 'utf8') + '\nDXP', { Regras });
let semente = 37, total = 0, multiplas = 0, circulares = 0;
for (let i = 0; i < 180; i++) {
  let pos = i ? Regras.inicial() : Regras.deFen('W:Wc3:Bd4,d6,b6,b4');
  for (let ply = 0; ply < 100; ply++) {
    const ls = Regras.lances(pos);
    if (!ls.length) break;
    for (const m of ls) {
      const t = DXP.lance(m, 1540);
      assert(t.startsWith('M0002'));
      const recebido = DXP.legal(pos, t.slice(0,11) + (t.slice(11).match(/../g) || []).reverse().join(''));
      assert.deepEqual(Regras.aplica(pos, recebido), Regras.aplica(pos, m));
      assert.deepEqual(Regras.aplica(pos, DXP.legal(pos, DXP.lance(m, 123, true), true)), Regras.aplica(pos, m));
      total++;
      if (m.cap.length > 1) multiplas++;
      if (m.cam[0] === m.cam.at(-1)) circulares++;
    }
    semente = Math.imul(semente, 1664525) + 1013904223 >>> 0;
    pos = Regras.aplica(pos, ls[semente % ls.length]);
  }
}
assert(multiplas && circulares);
for (const t of ['M0001211701','M000121170122','M0001531400','M0001211700x']) {
  assert(!DXP.legal(Regras.inicial(), t));
}
console.log({ total, multiplas, circulares });
for (const pos of [Regras.inicial(), Regras.deFen('B:WK5,11:BK18,27')]) {
  assert.equal(Regras.fen(DXP.lerTabuleiro(DXP.tabuleiro(pos))), Regras.fen(pos));
}
assert.equal(DXP.lerTabuleiro('W' + 'e'.repeat(32)), null);
assert.equal(DXP.lerTabuleiro('W' + 'e'.repeat(50)), null);
const par = (a,b) => [{cor:1,ponto:a,chave:'p'}, {cor:-1,ponto:b,chave:'p'}];
assert.equal(DXP.estimativa(par(1,null)), null);
const r = DXP.estimativa(Array.from({length:50},()=>par(1,.5)).flat());
assert.equal(r.elo,191);
assert(r.min < r.elo && r.max > r.elo && r.pares === 50);
assert.equal(DXP.estimativa(par(1,0)).elo,0);
assert.equal(DXP.estimativa(par(1,1)).max,Infinity);
assert.equal(DXP.estimativa(par(1,0).map(x=>({...x,cor:1}))), null);
assert.equal(DXP.estimativa(par(1,0).map((x,i)=>({...x,chave:String(i)}))), null);
