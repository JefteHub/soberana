// node ferramentas/gera_aberturas.js  ->  ui/aberturas.js
// Nomes e sequências: https://ru.wikipedia.org/wiki/Список_дебютов_(русские_шашки) e as referências em DADOS.md.
// Os nomes seguem a nomenclatura brasileira de 48 aberturas; os russos ficam só nas variantes que ela não cobre.
// As damas russas e as brasileiras usam o mesmo tabuleiro e a mesma posição inicial. Cada linha é conferida com as nossas regras.
const fs = require('fs'), path = require('path'), R = require('../ui/regras');
const T = `
Ataque à pedra g5|cd4 fg5 gh4
Garfo|cd4 de5 gf4
Garfo inverso|gf4 fe5 cd4
Kelso, começo perigoso|cd4 fe5 df6 ge5 ab4
Alma|cd4 dc5 bc3 fg5 cb4
Alma recusada|cd4 dc5 dc3 fg5 gh4
Alma com 2. d2-c3|cd4 dc5 dc3 fg5 cb4
Alma com 3. g3-f4|cd4 dc5 bc3 fg5 gf4
Alma inversa|cb4 fe5 ef4 gf6 ba5 fg5|cb4 fe5 ef4 ef6 ba5 fg5|cb4 fe5 ef4 ef6 bc3|cb4 fe5 ef4 gf6 bc3|cb4 fe5 ef4 bc5 bc3
Alma inversa recusada|cb4 fe5 ef4 ba5
Bodianski|ab4 ba5
Bodianski dupla|ab4 hg5 gh4 gf4 eg5 bc5
Asa preta|cd4 hg5 gh4
Defesa Russa|cd4 ba5 dc5|cb4 ba5 bc5
Russa dupla|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gh4
Australiana|cb4 fe5 gh4 ef4|cb4 fg5 gh4 gf4
Australiana de canto|cb4 fe5 gh4 ef4 eg5 hf4 ba5 gf6 bc3 hg7 cb4
Australiana recusada|cb4 fe5 gh4 ba5
Russa de canto|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gf4 gh4 cd4 fg5
Russa de Sokov|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gf4 gh4 cd4 fe5
Russa de Blinder|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gf4 ed6
Gambito Kukuiev|cd4 fg5 dc5 db4 ac5 bd4 ec5 gf4|cb4 fg5 bc5 bd4 ec5 db4 ac5 gf4
Gambito Mazurka|cd4 dc5 gf4 cd6 de5
Gambito Shoshin|gh4 fe5 ed4 ef6 de3 hg5 ed2 ba5 fg3
Defesa Korshunov|cd4 fg5 bc3 gh4 cb4 de5 df6 eg5
Defesa Kogan|cd4 fg5 bc3 gh4 cb4 de5 df6 ge5|cd4 fg5 bc3 gh4 cb4 de5
Sokov|cd4 fg5 bc3 ef6
Espanhola|cb4 de5 ba5
Blinder|cb4 fg5 dc3
Bobrov|ef4 fg5 de3
Vertman|cb4 fe5 ef4 ef6 ba5 fg5 bc3 ge3 ff6 ge5 gh4
Defesa Diatchkov|cd4 fg5 bc3 gf6 cb4 bc5
Napolitana inversa|cb4 fg5 gf4 gf6 bc3 fe5
Kaulen|gf4 fe5 hg3
Matasov-Petrov|ef4 fg5 fe5
Jogo de Medkov|cd4 fg5 bc3 gf6 ab2
Corner duplo (Petrov)|gh4 ba5
Ramm|cd4 fg5 gf4 gf6 bc3 gh4 fg5|cd4 fg5 gf4 gh4 bc3 gf6 fg5
Kelso de Romanychev|cd4 fe5 df6 eg5
Filipov|ed4 hg5 gh4
Filipov-Blinder|cb4 fg5 ed4 dc5
Schmulian|ef4 fg5 cb4
Defesa de Kiev|cd4 fg5 bc3 gh4 cb4 hg5
Defesa Nova Kiev|cd4 fg5 bc3 gh4 cb4 hg5 bc5
Napolitana|cb4 fg5 gf4 gf6 bc3
Napolitana clássica|cb4 fg5 gf4 gf6 bc3 bc5 ba5 gh4
Napolitana de Perelman|cb4 fg5 gf4 gf6 bc3 bc5 ba5 gh4 cb4 fg5
Napolitana de Sargin|cb4 bc5 bc3 fg5 cd4 gf6
Napolitana de Sargin recusada|cb4 bc5 bc3 fg5 cd4 gf4
Napolitana de Selezniov|cb4 fg5 gf4 gf6 bc3 bc5 ba5 cb4
Napolitana com troca em g5|cb4 fg5 gf4 gf6 bc3 gh4 fg5
Napolitana com 3… d6-c5|cb4 fg5 gf4 gf6 bc3 dc5
Napolitana recusada|cb4 fg5 gf4 gf6 bc3 de5
Napolitana recusada de Sokov|cb4 fg5 gf4 de5
Napolitana de Tcheliabinsk|cb4 fg5 bc3 gh4 ef4
Defesa Leningrado|cd4 fg5 bc3 gf6 cb4 ba5 dc5|cd4 fg5 bc3 gh4 cb4 ba5 dc5
Defesa Nova Leningrado|cd4 fg5 bc3 gh4 cb4 gf6 dc5
Ivashko (Clássica)|cd4 fg5 dc3|ed4 fg5 de3
Americana|cd4 bc5
Central inversa|gf4 fe5 fg3 gf6 gh4
Cruz|cd4 de5 bc3 ed6
Cruz preta|cd4 de5 bc3 ed6 gh4
Cruz preta recusada|cd4 de5 bc3 ed6 gh4 hg5|cd4 de5 bc3 ed6 gh4 fe7
Central|cd4 dc5 bc3 cd6
Central recusada|cd4 dc5 bc3 cd6 cb4 fe5
Central de Sokov|cd4 dc5 gh4
Antiga (Naylor)|cd4 dc5 bc3 ed6
Antiga inversa|cb4 fe5 ef4 gf6 de3
Cega|cb4 fe5 ef4 ef6 ba5 fg5 fe3|cb4 de5 ba5 bc5 ef4 ed6 bc3 fg5 fe3
Pioneiro|cb4 fg5 bc5|cd4 fg5 dc5
Pioneiro inverso|cb4 fg5 bc3 gf4
Ataque central|gf4 fg5 cd4 gf6 hg3 gh4
Ataque central recusado|gf4 fg5 cd4 gf6 hg3 ba5
Kharkov|cb4 bc5 gh4 fe5
Polonesa|cd4 fg5 gf4 gf6 bc3 hg7|cd4 fg5 bc3 gf6 gf4 hg7
Kelso|cd4 fe5
Pioneiro preto|cb4 fe5 ba5 ef4|cb4 fe5 bc3 ef4
Central para frente|cd4 dc5 bc3 cd6 cb4 ba5 db6 ac3 db4 ac5
Defesa Holandesa|cd4 de5 bc3 ba5
Belga|cd4 fg5 gf4 gf6 dc5
Gambito Lélio Sarcedo|ef4 fe5 de3 ed4 ce5 bc5
`.trim().split('\n');
// "Recusada": qualquer outro lance no lugar do que dá o nome.
const RECUSADAS = [['Defesa Russa recusada', 'c3-d4 b6-a5', ['d4-c5']], ['Asa preta recusada', 'c3-d4 h6-g5', ['g3-h4']], ['Bodianski recusada', 'a3-b4', ['b6-a5']],
  ['Filipov recusada', 'e3-d4', ['h6-g5']], ['Filipov recusada', 'e3-d4 h6-g5', ['g3-h4']], ['Kaulen recusada', 'g3-f4', ['f6-e5']], ['Corner recusado', 'g3-h4', ['b6-a5']]];
const saida = [];
for (const [nome, seq, menos] of RECUSADAS) { const p = seq.split(' ').reduce((q, t) => R.aplica(q, R.acha(q, t)), R.inicial()); for (const m of R.lances(p)) if (!menos.includes(R.nota(m))) saida.push([nome, seq + ' ' + R.nota(m)]); }
for (const l of T) {
  const [nome, ...seqs] = l.split('|');
  for (const s of seqs) {
    let p = R.inicial(); const c = [];
    for (const t of s.split(' ')) {
      const ls = R.lances(p).filter((m) => R.NOME[m.cam[0]][0] === t[0] && R.NOME[m.cam.at(-1)] === t.slice(-2));
      if (ls.length !== 1) throw Error(`${nome}: ${t} em "${s}" (${ls.map(R.nota)}) possíveis: ${R.lances(p).map(R.nota)}`);
      c.push(R.nota(ls[0])); p = R.aplica(p, ls[0]);
    }
    saida.push([nome, c.join(' ')]);
  }
}
if (new Set(saida.map((x) => x[1])).size !== saida.length) throw Error('Sequência repetida');
saida.sort((a, b) => b[1].length - a[1].length);
// Um lado já está muito pior no fim da linha: fica o nome, sai do sorteio (terceiro campo 1). Notas de confere_aberturas.js.
const arqNotas = path.join(__dirname, 'aberturas_notas.json'), notas = fs.existsSync(arqNotas) ? JSON.parse(fs.readFileSync(arqNotas, 'utf8')) : {};
for (const x of saida) if (Math.abs(notas[x[1]] || 0) >= 120) x.push(notas[x[1]] > 0 ? 1 : -1); // 1: ruim para as pretas; -1: para as brancas
fs.writeFileSync(path.join(__dirname, '../ui/aberturas.js'), `// Gerado por ferramentas/gera_aberturas.js. Da sequência mais longa para a mais curta: a primeira que servir é a mais precisa.
(function (g) {
  const ABERTURAS = ${JSON.stringify(saida).replace(/\],\[/g, '],\n    [')};
  // Nome da abertura para uma lista de lances ('c3-d4 d6-c5 ...'), ou ''.
  const nomeAbertura = (t) => { const a = ABERTURAS.find(([, s]) => t === s || t.startsWith(s + ' ')); return a ? a[0] : ''; };
  if (typeof module !== 'undefined') module.exports = { ABERTURAS, nomeAbertura }; else Object.assign(g, { ABERTURAS, nomeAbertura });
})(this);
`);
console.log(new Set(saida.map((x) => x[0])).size, 'nomes,', saida.length, 'sequências');
