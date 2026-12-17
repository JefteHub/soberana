// node ferramentas/gera_teoria.js. O dicionário é exclusivo da revisão.
const fs=require('node:fs'), path=require('node:path');
const R=require('../ui/regras'), {ABERTURAS}=require('../ui/aberturas');
const u=path.join(__dirname,'../ui'), gente=new Map(), teoria={};
for(const linha of fs.readFileSync(path.join(u,'partidas/banco.txt'),'utf8').split('\n')){
  const x=linha.split('\t');
  if(x[11] || !x[12]) continue;
  const s=x[12].trim();
  for(let i=0;i<Math.min(24,s.length);i++){
    const jogador=x[1+i%2]?.trim().toLowerCase();
    if(!jogador || jogador==='?' || jogador==='anonymous') continue;
    const chave=s.slice(0,i+1);
    if(!gente.has(chave)) gente.set(chave,new Set());
    gente.get(chave).add(jogador);
  }
}
for(const [k,v] of gente) if(v.size>=20) teoria[k]=v.size;
for(const [nome,t] of ABERTURAS){
  let p=R.inicial(),s='';
  for(const x of t.split(' ')){
    const l=R.lances(p), i=l.findIndex(m=>R.nota(m)===x);
    if(i<0) throw Error(nome);
    s+=String.fromCharCode(40+i); p=R.aplica(p,l[i]);
    teoria[s]??=0;
  }
}
fs.writeFileSync(path.join(u,'teoria.js'),'// Gerado por ferramentas/gera_teoria.js\nconst TEORIA = '+JSON.stringify(teoria)+';\n');
console.log(Object.keys(teoria).length,'sequências');
