// Auditoria offline: nenhum processo da engine. Rodar com node ferramentas/confere_barra.js.
const fs = require('node:fs'), path = require('node:path'), R = require('../ui/regras');
const raiz = path.resolve(__dirname,'../../soberana');
const notas = new Map(fs.readFileSync(path.resolve(__dirname,'../ui/analises.txt'),'utf8').trim().split(/\r?\n/).map(l=>{
  const [fen,,,cp] = l.split('\t');
  return [fen, +cp];
}));
const fenPorId = new Map();
for (const {id,moves} of require(path.join(raiz,'tools/openings_4ply.json'))) {
  let p=R.inicial();
  for (const t of moves) p=R.aplica(p,R.acha(p,t));
  fenPorId.set(id,R.fen(p));
}
const jogos = [];
for (const nome of ['p3_vs_p2_60ms','p4_vs_p2_60ms']) {
  const {pairs} = require(path.join(raiz,'tests/sprt_results',nome+'.json'));
  for (const {opening,scores} of pairs) {
    const fen=fenPorId.get(opening), cp=notas.get(fen);
    if (!Number.isFinite(cp)) continue;
    // scores mede a engine A, que joga de brancas na primeira e de pretas na volta.
    for (const brancas of [scores[0],1-scores[1]]) {
      jogos.push({fen,x:Math.abs(cp),y:cp<0?1-brancas:brancas});
    }
  }
}
const posicoes = l=>new Set(l.map(j=>j.fen)).size;
const faixa=jogos.filter(j=>j.x>=40 && j.x<60);
console.log({partidas:jogos.length,posicoes:posicoes(jogos),faixa:faixa.length,
  posicoesFaixa:posicoes(faixa),empates:faixa.filter(j=>j.y===.5).length,
  pontos:faixa.reduce((s,j)=>s+j.y,0)/faixa.length});
const amostra=jogos.filter(j=>j.x>0 && j.x<150);
// Um parâmetro, com encaixe na escala anterior em 0 e 150. Ajuste por mínimos quadrados.
const antiga=x=>1/(1+Math.exp(-.00368208*x));
const peso=x=>x*(1-x/150);
function ajusta(l) {
  const b=l.reduce((s,{x,y})=>s+peso(x)*(antiga(x)-y),0)/l.reduce((s,{x})=>s+peso(x)**2,0);
  return Math.max(0, Math.min(.00092,b));
}
const erro=(l,b)=>l.reduce((s,{x,y})=>s+(antiga(x)-b*peso(x)-y)**2,0);
const grupo=fen=>require('node:crypto').createHash('sha256').update(fen).digest()[0]%5;
let antes=0,depois=0;
for(let i=0;i<5;i++) {
  const treino=amostra.filter(j=>grupo(j.fen)!==i), teste=amostra.filter(j=>grupo(j.fen)===i);
  const b=ajusta(treino);
  antes+=erro(teste,0); depois+=erro(teste,b);
  console.log(i, teste.length, b, erro(teste,0)-erro(teste,b));
}
const b=ajusta(amostra);
console.log({n:amostra.length,b,antes:antes/amostra.length,depois:depois/amostra.length,
  escala51:antiga(51)-b*peso(51)});
