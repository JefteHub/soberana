// Partidas locais da engine contra ela mesma. Com --s3 (e --longa), a Soberana 3 (engine/s3, lotes s0 a s5); sem, a P2. A engine salva a avaliação das brancas e o desfecho em cada registro.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {spawn} = require('node:child_process');
const dir = path.resolve(__dirname,'../fotos/wdl');
const engine = path.resolve(__dirname,'../engine');
const rede = path.join(engine,'soberana.snn3');
const hash = require('node:crypto').createHash('sha256').update(fs.readFileSync(rede)).digest('hex');
if (hash !== '4507d55cef1622cb2872800f84fcc8e2a4886bedd098d2989ebeda33ef8d4cd7') throw Error('A rede instalada não é a P2');
const inicios = path.join(os.homedir(),'SoberanaData/starts_lidraughts.txt');
const validar = process.argv.includes('--validar');
const abertura = process.argv.includes('--aberturas');
function aberturas() {
  const R = require('../ui/regras');
  return require('../../soberana/tools/openings_4ply.json').map(({moves})=>{
    let p = R.inicial();
    for (const m of moves) p = R.aplica(p,R.acha(p,m));
    const bits = v=>p.p.reduce((s,t,i)=>s+(v===t?2**i:0),0);
    return [bits(1),bits(2),bits(-1),bits(-2),Number(p.vez===-1)].join(' ');
  });
}
const lista = [...new Set(abertura ? aberturas() : fs.readFileSync(inicios,'utf8').trim().split(/\r?\n/))].sort();
fs.mkdirSync(dir,{recursive:true});
const s3 = process.argv.includes('--s3');
const controle = process.argv.includes('--controle');
const longa = controle || s3 || process.argv.includes('--longa');
const lotes = controle ? ['c0','c1','c2','c3','c4','c5'] : s3 ? ['s0','s1','s2','s3','s4','s5'] : longa ? ['p0','p1','p2','p3','p4','p5'] : validar ? ['final6','final6-abertura','final20','final20-abertura'] :
  ['treino0','treino1','treino2','teste'].map(n=>n+(abertura?'-abertura':''));
if (lotes.some(n=>fs.existsSync(path.join(dir,n+'.bin')))) throw Error('Lote já existe. Preserve os arquivos anteriores.');
for (const [i,n] of lotes.entries()) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('SOBERANA_')));
  Object.assign(env,{SOBERANA_NNUE_FILE:rede,SOBERANA_HASH_MB:'16',SOBERANA_TB_DIR:path.join(engine,'tb'),SOBERANA_TB_PIECES:'4'});
  if (s3) delete env.SOBERANA_NNUE_FILE; // a rede da Soberana 3 vai dentro do executável
  // Os mesmos tabuleiros iniciais não participam dos dois conjuntos.
  const abre = n.endsWith('-abertura');
  const nos = longa || n.startsWith('final20') ? 20000 : 6000;
  const partidas = controle ? 200 : longa ? 800 : validar ? (nos===6000?1400:450) : abertura?750:1000;
  let entradas = validar ? fs.readFileSync(path.join(dir,abre?'teste-abertura.txt':'teste.txt'),'utf8').trim().split(/\r?\n/) : lista.filter((_,j)=>j%4===i);
  if (longa) {
    const pool = [...new Set([...lista,...aberturas()])].sort();
    const iniciais = new Set(aberturas());
    // Controle usa apenas o conjunto de partidas iniciais fora do ajuste.
    const parte = controle ? pool.filter((_,j)=>j%6>=4).filter((_,j)=>j%6===i) : pool.filter((_,j)=>j%6===i);
    entradas = parte.concat(Array(30).fill(parte.filter(x=>iniciais.has(x))).flat());
  }
  fs.writeFileSync(path.join(dir,n+'.txt'), entradas.join('\n')+'\n');
  env.SOBERANA_DATAGEN_STARTS = n+'.txt';
  const log = fs.openSync(path.join(dir,n+'.log'),'w');
  const p = spawn(path.join(engine,s3?'s3/soberana.exe':'soberana.exe'),['datagen',n+'.bin',String(partidas),String(nos),String(913103+i+(controle?200:s3?400:longa?60:validar?30:abertura?10:0)),abre||longa?'1':'2'],
    {cwd:dir,env,windowsHide:true,stdio:['ignore',log,log]});
  fs.closeSync(log);
  os.setPriority(p.pid,os.constants.priority.PRIORITY_LOW);
  p.on('exit',code=>{
    console.log(n,code);
    if (code!==0) process.exitCode=1;
  });
}
