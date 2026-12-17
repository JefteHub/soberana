const assert=require('node:assert/strict'), R=require('../ui/regras'), T=require('../ui/tatica')(R);
function caso(f,t,linha='',A=.5,B=.5,outros=[]){
 const p=R.deFen(f),m=R.acha(p,t);assert.ok(m);
 return T.brilhante(p,m,outros,linha?[{pv:linha.split(' ')}]:[],A,B);
}
const prep='B:Wa3,g3,h4,b2,d2,e1:Bd6,h6,a5,c5,e5,f8';
assert.equal(caso(prep,'f8-e7','g3-f4'),null);
const dois='B:W13,18,19,21,23,24,25,29,31,32:B1,3,4,5,6,7,9,12,14,16';
assert.equal(caso(dois,'c7-d6','a5xc7xe5 g5-h4 d4xb6 h4xf2xd4xf6'),null);
assert.equal(caso('W:WK8,21,29:B1,9,26','g7-c3','d2xb4 a3xc5xa7'),null);
const oferta='B:W21,22,23,24:B2,7,14,15';
const seq='c3xe5 c5-b4 a3xc5 e7-d6 c5xe7 d8xf6xd4xf2xh4';
assert.equal(caso(oferta,'e5-d4',seq.split(' ').slice(0,4).join(' ')),null);
const p=R.deFen(oferta);
const comum=R.lances(p).find(m=>T.oferta(p,m).saldo>=0);
for(let i=0;i<3;i++){
 const v=caso(oferta,'e5-d4',seq,.51,.49,[{pv:[R.nota(comum)],p:.51}]);
 assert.equal(v.tempos,3);assert.equal(v.pecas,3);assert.equal(v.linha.at(-1),'d8xf6xd4xf2xh4');
}
assert.equal(caso(oferta,'e5-d4',seq,1,1,[{pv:[R.nota(comum)],p:1}]),null);
assert.equal(caso(oferta,'e5-d4',seq,.7,.5),null);
assert.equal(caso(oferta,'e5-d4',seq,.1,.1),null);
const contra='W:W14,15,18,23,25,26,27,28,30,31,32:B1,3,4,5,6,7,9,12,13,16,20';
const golpe='e7-d6 c5xe7 f8xd6xf4 f2-g3 h4xf2 e1xg3xe5';
assert.equal(caso(contra,'b2-a3',golpe,.49,.47).tipo,'contra');
assert.equal(caso(contra,'b2-a3',golpe.split(' ').slice(0,3).join(' ')),null);
assert.equal(caso('W:W17,21,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,12,16','g3-f4','d6-c5 b4xd6 c7xe5xg3 f2xh4xf6'),null);
assert.equal(caso('W:Wa1:Bb2,d4','a1xc3xe5'),null);
console.log('Preparação, troca, sacrifício, contragolpe e qualidade OK');
