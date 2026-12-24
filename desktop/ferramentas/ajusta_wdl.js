// Ajusta somente no treino. Arquivos de teste usam sementes independentes.
const fs = require('node:fs'), path = require('node:path');
const modelo = require('../ui/wdl');
const raiz = path.resolve(__dirname,'../fotos/wdl');
const conta = Array.from({length:256},(_,i)=>i.toString(2).split('1').length-1);
const controle = process.argv.includes('--controle');
const s3 = process.argv.includes('--s3'), L6 = s3 ? ['s0','s1','s2','s3','s4','s5'] : ['p0','p1','p2','p3','p4','p5'];
const longa = controle || s3 || process.argv.includes('--longa');
const vistas = new Set();
function le(teste, selecao) {
  const l = [];
  const lotes = selecao || (longa ? (teste ? L6.slice(4) : L6.slice(0,4)) :
    teste ? [teste] : ['treino0','treino1','treino2']);
  for (const nome of lotes) for (const sufixo of longa && nome!=='final20' ? [''] : ['', '-abertura']) {
    const f = path.join(raiz,nome+sufixo);
    const jogos = nome.startsWith('c')?200:nome==='final20'?450:longa?800:nome==='final6'?1400:sufixo?750:1000;
    const linha = fs.readFileSync(f+'.log','utf8').split(/\r?\n/).find(t=>t.startsWith('jogos '+jogos+' posicoes '));
    if (!linha) throw Error('Lote incompleto: '+nome);
    const b=fs.readFileSync(f+'.bin');
    if (!b.length || b.length!==20*Number(linha.split(' ')[3])) throw Error('Registro truncado');
    let anterior, trecho=0;
    const usadas=new Set();
    for (let i=0;i<b.length;i+=20) {
      const chave=b.toString('hex',i,i+17);
      if (!teste) vistas.add(chave);
      let n=0;
      for (let j=i;j<i+16;j++) n+=conta[b[j]];
      const cp=b.readInt16LE(i+18), r=b[i+17]-1;
      if (n<2 || n>24 || Math.abs(r)>1) throw Error('Registro inválido');
      // O formato não guarda o número da partida. Mais peças ou outro
      // resultado garantem uma fronteira. Trechos ambíguos ficam juntos.
      if (!anterior || n>anterior.n || r!==anterior.r) { trecho++; usadas.clear(); }
      anterior={n,r};
      if (teste && vistas.has(chave)) continue;
      const faixa=Math.floor(Math.abs(cp)/50);
      if (longa && usadas.has(faixa)) continue;
      usadas.add(faixa);
      l.push({nome,trecho:nome+sufixo+'-'+trecho,n,cp,r,dama:!!(b.readUInt32LE(i+4)||b.readUInt32LE(i+12))});
    }
  }
  return l;
}
let treino=le(false);
// O ponto de 50% vem das frequências de vitória, sem dar meio ponto aos empates.
function ajuste(m,comDama) {
  const hist=new Map();
  for (const {n,cp,r,dama} of treino) {
    if (comDama!==undefined && comDama!==dama) continue;
    const peso=Math.max(0, 4-Math.abs(n-m));
    if (!peso) continue;
    const x=Math.min(3000,Math.abs(cp));
    if (!hist.has(x)) hist.set(x,[x,0,0,0]);
    hist.get(x)[2+(cp<0?-r:r)] += peso;
  }
  function erro(a,b) {
    let soma=0;
    for (const [x,l,d,w] of hist.values()) {
      const v=1/(1+Math.exp((a-x)/b)), p=1/(1+Math.exp((a+x)/b)), e=1-v-p;
      soma+=(l+d+w)*(v*v+e*e+p*p+1)-2*(v*w+e*d+p*l);
    }
    return soma;
  }
  // Réguas de 10 unidades, agrupadas por regressão isotônica ponderada.
  const grupos=[];
  for(let ini=0;ini<=800;ini+=10) {
    let x=0,w=0,q=0;
    for(let i=ini;i<ini+10;i++) {
      const [,l,d,v]=hist.get(i)||[i,0,0,0];
      x+=i*(l+d+v); w+=v; q+=l+d+v;
    }
    if(!q) continue;
    while(grupos.length && grupos.at(-1).w*q>=w*grupos.at(-1).q) {
      const g=grupos.pop(); x+=g.x; w+=g.w; q+=g.q;
    }
    grupos.push({x,w,q});
  }
  const k=grupos.findIndex(g=>g.w/g.q>=.5);
  if(k<1) throw Error('Sem dados dos dois lados de 50%');
  const u=grupos[k-1],v=grupos[k],t=(.5-u.w/u.q)/(v.w/v.q-u.w/u.q);
  const a=(1-t)*u.x/u.q+t*v.x/v.q;
  // Com o centro fixado, minimizar a perda de Brier das três probabilidades.
  let b=0, minimo=Infinity;
  for(let y=5;y<=350;y++) {
    const e=erro(a,y);
    if(e<minimo){ minimo=e; b=y; }
  }
  return [m,+a.toFixed(1),+b.toFixed(1)];
}
const ajustar=()=>[5,8,11,14,17,20,23,24].map(m=>m>=14?ajuste(m):[...ajuste(m,false),...ajuste(m,true).slice(1)]);
const curva=controle ? JSON.parse(fs.readFileSync(path.resolve(__dirname,'../ui/escala.js'),'utf8').match(/WDL3 = modeloWDL\((.*)\);/)[1]) : ajustar();
const WDL=modelo(curva);
const teste=le('teste',controle?['c0','c1','c2','c3','c4','c5']:undefined);
console.log('Curva',JSON.stringify(curva),'treino',treino.length,'teste sem posições do treino',teste.length);
function resumo(lista) {
  const medidos=new Set();
  let brier=0, perto=0, ganhou=0, previsto=0, vit=0;
  for(const {cp,n,r,dama,trecho,modeloLocal} of lista) {
    const {nota,vitoria:v,empate:e,derrota:p}=(modeloLocal||WDL).calcula(cp,n,dama);
    brier+=(v-Number(r===1))**2+(p-Number(r===-1))**2+(e-Number(r===0))**2;
    previsto+=Math.max(v,p);
    vit+=r===(cp<0?-1:1);
    if(Math.abs(Math.abs(nota)-1)<=.10 && (!longa || !medidos.has(trecho))){medidos.add(trecho);perto++;ganhou+=cp*r>0;}
  }
  const taxa=(a,n)=>n?(100*a/n).toFixed(2)+'%':'–';
  return {posicoes:lista.length, Brier:(brier/lista.length).toFixed(4),previsto:taxa(previsto,lista.length),
    observado:taxa(vit,lista.length),pertoDeUm:perto,vitorias:ganhou,taxa:taxa(ganhou,perto)};
}
function relatorio(l) {
  console.table({total:resumo(l),abertura:resumo(l.filter(x=>x.n>=19)),
    meio:resumo(l.filter(x=>x.n>8&&x.n<19)),final:resumo(l.filter(x=>x.n<=8))});
}
relatorio(teste);
if (longa && !controle) {
  console.table(Object.fromEntries(L6.slice(4).map(nome=>[nome,resumo(teste.filter(x=>x.nome===nome))])));
  const faixas = Array.from({length:11},()=>[]);
  for (const x of teste) {
    const a = WDL.calcula(x.cp,x.n,x.dama);
    faixas[Math.round(10*Math.max(a.vitoria,a.derrota))].push(x);
  }
  console.table(faixas.map(resumo));
}
if (!longa && process.argv.includes('--validar')) for(const lote of ['final6','final20']) {
  console.log(lote);
  relatorio(le(lote));
}
if (longa && process.argv.includes('--validar')) {
  console.log('Lote anterior a 20 mil nós');
  relatorio(le(true,['final20']));
}
if (longa && process.argv.includes('--cruzada')) {
  const nomes=L6, conjunto=[];
  for (const nome of nomes) {
    vistas.clear();
    treino=le(false,nomes.filter(x=>x!==nome));
    const modeloLocal=modelo(ajustar());
    const separados=le(true,[nome]);
    for (const x of separados) conjunto.push({...x,modeloLocal});
  }
  console.log('Validação cruzada por lote');
  relatorio(conjunto);
}
if (process.argv.includes('--gravar')) {
  if (!longa || controle) throw Error('Para a interface use --longa sem --controle');
  const f = path.resolve(__dirname,'../ui/escala.js'), nome = s3 ? 'WDL3' : 'WDL2';
  fs.writeFileSync(f, fs.readFileSync(f,'utf8').replace(new RegExp('(const '+nome+' = modeloWDL\\().*(\\);)'), (_,a,b)=>a+JSON.stringify(curva)+b));
}
