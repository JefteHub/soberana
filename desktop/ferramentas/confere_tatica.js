// Audita as variantes legais da amostra sem chamar a engine nem gravar nomes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('../ui/regras'), T=require('../ui/tatica')(R);
const curva=JSON.parse(fs.readFileSync(path.join(__dirname,'../ui/escala.js'),'utf8').match(/WDL3 = modeloWDL\((.*)\);/)[1]);
const w=require('../ui/wdl')(curva);
const pt=(x,p)=>{const a=w.posicao(x,p);return a.vitoria+a.empate/2};
let jogos=0,decisoes=0;
for(const linha of fs.readFileSync(path.join(__dirname,'../fotos/revisao/amostra.jsonl'),'utf8').split('\n').filter(Boolean)){
 const g=JSON.parse(linha);
 jogos++;
 let p=R.inicial();
 for(const [i,t] of g.l.split(' ').entries()){
   const m=R.acha(p,t), d=R.aplica(p,m);
   const linhas=(a,b)=>a.filter(l=>l&&l[1]===a[0]?.[1]).map(([cp,prof,s])=>({p:pt(cp,b),pv:s.split(' ')}));
   const ls=linhas(g.q[i],p), resp=linhas(g.q[i+1],d);
   if(ls.length&&resp.length&&R.lances(p).length>1){
     decisoes++;
     const A=ls[0].p,B=ls.find(l=>l.pv[0]===t)?.p ?? 1-resp[0].p;
     const prova=T.brilhante(p,m,ls,resp,A,B);
     if(prova){
       assert.ok(A-B<=.05 && B>=.45);
       const opcoes=R.lances(p).filter(x=>R.nota(x)!==t && T.oferta(p,x).saldo>=0);
       assert.ok(opcoes.length);
       let pos=d;
       for(const lance of prova.linha){
         const x=R.acha(pos,lance);
         assert.ok(x,lance);
         pos=R.aplica(pos,x);
       }
       if(prova.tipo==='entrega'){
         assert.ok(T.oferta(p,m).saldo<0);
         const tomadas=prova.linha.filter((t,i)=>i%2===0 && t.includes('x'));
         assert.ok(tomadas.length>=3);
         assert.equal(prova.tempos,tomadas.length);
       }
       else assert.deepEqual(T.contra(d,prova.linha),prova.linha);
       if(process.argv.includes('--mostrar'))console.log(R.fen(p),t,prova.tipo,prova.linha.join(' '));
     }
   }
   p=d;
 }
}
console.log(jogos,'partidas,',decisoes,'decisões conferidas');
