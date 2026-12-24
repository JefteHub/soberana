const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const modelo = require('../ui/wdl');
const curva = JSON.parse(fs.readFileSync(path.join(__dirname,'../ui/escala.js'),'utf8').match(/WDL3 = modeloWDL\((.*)\);/)[1]);
const wdl = modelo(curva);
const proximo = (x,y)=>assert.ok(Math.abs(x-y)<1e-10, x+' diferente de '+y);
for(let n=0;n<=32;n++) for(const dama of [false,true]) {
  const a=1/wdl.calcula(1,n,dama).nota;
  assert.ok(Number.isFinite(a) && a>0);
  proximo(wdl.calcula(a,n,dama).vitoria,.5);
  proximo(wdl.calcula(-a,n,dama).derrota,.5);
  proximo(wdl.calcula(a,n,dama).nota,1);
  proximo(wdl.calcula(-a,n,dama).nota,-1);
  let anterior=-1;
  for(let x=0;x<=19000;x+=5){
    const u=wdl.calcula(x,n,dama), v=wdl.calcula(-x,n,dama);
    proximo(u.vitoria+u.empate+u.derrota,1);
    proximo(u.vitoria,v.derrota); proximo(u.empate,v.empate);
    assert.ok(u.vitoria>=anterior && u.derrota>=0 && u.empate>=0);
    assert.ok([u.vitoria,u.empate,u.derrota].every(p=>Number.isFinite(p) && p>=0 && p<=1));
    anterior=u.vitoria;
  }
}
console.log('Escala e probabilidades OK');
