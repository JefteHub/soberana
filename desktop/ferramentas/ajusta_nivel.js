// Ajuste linear regularizado. Validação separada por jogador e por partida.
const fs=require('node:fs'),path=require('node:path'),R=require('../ui/regras'),sinais=require('../ui/nivel_partida');
const ui=path.join(__dirname,'../ui'), ler=n=>fs.readFileSync(path.join(ui,n+'.js'),'utf8');
const teoria=JSON.parse(ler('teoria').match(/TEORIA = (.*);/)[1]);
const w=require('../ui/wdl')(JSON.parse(ler('escala').match(/modeloWDL\((.*)\);/)[1]));
const valor=(cp,p)=>{const a=w.posicao(cp,p);return a.vitoria+a.empate/2};
const dados=[],jogadores=new Set();
const arq=path.join(__dirname,'../fotos/revisao/amostra.jsonl');
for(const l of fs.readFileSync(arq,'utf8').split('\n').slice(0,-1)){
 const g=JSON.parse(l), teste=parseInt(require('node:crypto').createHash('sha1').update(g.id).digest('hex').slice(0,6),16)%5===0;
 const d=[[],[]];let p=R.inicial(),s='';
 for(const [i,t] of g.l.split(' ').entries()){
   const ls=R.lances(p),k=ls.findIndex(m=>R.nota(m)===t);
   if(k<0)break;
   s+=String.fromCharCode(40+k);
   const q=g.q[i].filter(Boolean),prox=g.q[i+1]?.[0],depois=R.aplica(p,ls[k]);
   if(ls.length>1 && q.length){
     const topo=q[0][2].split(' ')[0]===t,j=q.find(a=>a[1]===q[0][1]&&a[2].split(' ')[0]===t);
     const a=valor(q[0][0],p),b=j?valor(j[0],p):prox?valor(-prox[0],depois):1;
     d[i%2].push({topo,teoria:Object.hasOwn(teoria,s),perda:Math.max(0,a-b),abertura:i<12,meio:p.p.filter(Boolean).length>8&&i>=12});
   }
   p=depois;
 }
 for(const i of [0,1])if(d[i].length>=8){
   const id=i?g.p:g.b;
   if(teste)jogadores.add(id);
   dados.push({id,teste,x:sinais(d[i]),y:i?g.rp:g.rb});
 }
}
const treino=dados.filter(a=>!a.teste&&!jogadores.has(a.id)),teste=dados.filter(a=>a.teste);
if(treino.length<100||teste.length<50)throw Error('Amostra insuficiente');
const m=treino[0].x.length;
const a=Array.from({length:m},(_,i)=>Array.from({length:m+1},(_,j)=>treino.reduce((s,r)=>s+r.x[i]*(j===m?r.y:r.x[j]),i===j&&i?1:0)));
for(let i=0;i<m;i++){
 const div=a[i][i]; a[i]=a[i].map(x=>x/div);
 for(let j=0;j<m;j++)if(i!==j)a[j]=a[j].map((x,k)=>x-a[j][i]*a[i][k]);
}
const coef=a.map(l=>+l[m].toFixed(4)),media=treino.reduce((s,r)=>s+r.y,0)/treino.length;
const min=Math.min(...treino.map(r=>r.y)),max=Math.max(...treino.map(r=>r.y));
const erro=f=>Math.round(teste.reduce((s,r)=>s+Math.abs(r.y-f(r.x)),0)/teste.length);
const mae=erro(x=>Math.round(Math.max(min,Math.min(max,x.reduce((s,v,i)=>s+coef[i]*v,0)))/50)*50);
const base=erro(()=>media);
console.log({treino:treino.length,teste:teste.length,mae,base,min,max});
if(mae>=base)throw Error('Sem ganho sobre a média');
fs.writeFileSync(path.join(ui,'modelo_partida.js'),'// Gerado por ferramentas/ajusta_nivel.js\nconst MODELO_PARTIDA = '+JSON.stringify({coef,min,max,mae,treino:treino.length,teste:teste.length})+';\n');
