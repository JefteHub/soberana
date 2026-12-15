// node ferramentas/gera_aberturas.js  ->  ui/aberturas.js
// Nomes e sequências: https://ru.wikipedia.org/wiki/Список_дебютов_(русские_шашки) e as referências em DADOS.md.
// As damas russas e as brasileiras usam o mesmo tabuleiro e a mesma posição inicial. Cada linha é conferida com as nossas regras.
const fs = require('fs'), path = require('path'), R = require('../ui/regras');
const T = `
Ataque à pedra g5|cd4 fg5 gh4
Vilochka (Garfo)|cd4 de5 gf4
Garfo inverso|gf4 fe5 cd4
Começo perigoso|cd4 fe5 df6 ge5 ab4
Alma|cd4 dc5 bc3 fg5 cb4
Alma recusada|cd4 dc5 dc3 fg5 gh4
Alma com 2. d2-c3|cd4 dc5 dc3 fg5 cb4
Alma com 3. g3-f4|cd4 dc5 bc3 fg5 gf4
Alma inversa|cb4 fe5 ef4 gf6 ba5 fg5|cb4 fe5 ef4 ef6 ba5 fg5
Alma inversa recusada|cb4 fe5 ef4 ba5
Bodyanskiy|ab4 ba5
Bodyanskiy dupla|ab4 hg5 gh4 gf4 eg5 bc5
Bodyanskiy inversa|cd4 hg5 gh4
Bodyanskiy inversa recusada|cd4 hg5 bc3|cd4 hg5 gf4
Bodyanskiy recusada|ab4 fe5|ab4 hg5|ab4 bc5
Russa|cd4 ba5 dc5|cb4 ba5 bc5
Russa dupla|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gh4
Russa inversa (Australiana)|cb4 fe5 gh4 ef4|cb4 fg5 gh4 gf4
Russa inversa de canto|cb4 fe5 gh4 ef4 eg5 hf4 ba5 gf6 bc3 hg7 cb4
Russa inversa recusada|cb4 fe5 gh4 ba5
Russa recusada|cd4 ba5 bc3|cd4 ba5 gf4|cd4 ba5 ef4
Russa de canto|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gf4 gh4 cd4 fg5
Russa de Sokov|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gf4 gh4 cd4 fe5
Russa de Blinder|cd4 ba5 dc5 db4 ac5 fg5 bc3 gf6 gf4 ed6
Gambito Kukuiev|cd4 fg5 dc5 db4 ac5 bd4 ec5 gf4|cb4 fg5 bc5 bd4 ec5 db4 ac5 gf4
Gambito Mazurka|cd4 dc5 gf4 cd6 de5
Gambito Shoshin|gh4 fe5 ed4 ef6 de3 hg5 ed2 ba5 fg3
Defesa Korshunov|cd4 fg5 bc3 gh4 cb4 de5 df6 eg5
Defesa Kogan|cd4 fg5 bc3 gh4 cb4 de5 df6 ge5
Defesa Sokov|cd4 fg5 bc3 ef6
Espanhola (Defesa Tchaikovsky)|cb4 de5 ba5
Blinder|cb4 fg5 dc3
Bobrov|ef4 fg5 de3
Vertman|cb4 fe5 ef4 ef6 ba5 fg5 bc3 ge3 ff6 ge5 gh4
Dyachkov|cd4 fg5 bc3 gf6 cb4 bc5
Dyachkov inversa|cb4 fg5 gf4 gf6 bc3 fe5
Kaulen|gf4 fe5 hg3
Kaulen recusada|gf4 dc5|gf4 ba5
Matasov-Petrov|ef4 fg5 fe5
Medkov|cd4 fg5 bc3 gf6 ab2
Petrov|gh4 ba5
Petrov recusada|gh4 fe5|gh4 fg5|gh4 bc5
Ramm-Tsukernik|cd4 fg5 gf4 gf6 bc3 gh4 fg5
Romanychev|cd4 fe5 df6 eg5
Filippov|ed4 hg5 gh4
Filippov recusada|ed4 bc5|ed4 fe5|ed4 fg5
Filippov-Blinder|cb4 fg5 ed4 dc5
Shmulyan|ef4 fg5 cb4
Defesa de Kiev|cd4 fg5 bc3 gh4 cb4 hg5
Nova defesa de Kiev|cd4 fg5 bc3 gh4 cb4 hg5 bc5 db4 ac5 cd6
Napolitana|cb4 fg5 gf4 gf6 bc3
Napolitana clássica|cb4 fg5 gf4 gf6 bc3 bc5 ba5 gh4
Napolitana de Perelman|cb4 fg5 gf4 gf6 bc3 bc5 ba5 gh4 cb4 fg5
Napolitana de Sargin|cb4 bc5 bc3 fg5 cd4 gf6
Napolitana de Sargin recusada|cb4 bc5 bc3 fg5 cd4 gf4
Napolitana de Selezniov|cb4 fg5 gf4 gf6 bc3 bc5 ba5 cb4
Napolitana com troca em g5|cb4 fg5 gf4 gf6 bc3 gh4 fg5
Napolitana recusada|cb4 fg5 gf4 gf6 bc3 dc5
Napolitana recusada de Blinder|cb4 fg5 gf4 gf6 bc3 de5
Napolitana recusada de Sokov|cb4 fg5 gf4 de5
Napolitana de Tcheliabinsk|cb4 fg5 bc3 gh4 ef4
Defesa de Leningrado|cd4 fg5 bc3 gf6 cb4 ba5 dc5
Nova defesa de Leningrado|cd4 fg5 bc3 gh4 cb4 gf6 dc5
Ivashko (Clássica)|cd4 fg5 dc3|ed4 fg5 de3
Kuperman (Novo começo)|cd4 bc5
Retomada inversa|gf4 fe5 fg3 gf6 gh4
Encruzilhada|cd4 de5 bc3 ed6
Encruzilhada inversa|cd4 de5 bc3 ed6 gh4
Encruzilhada inversa recusada|cd4 de5 bc3 ed6 gh4 hg5|cd4 de5 bc3 ed6 gh4 fe7
Retomada|cd4 dc5 bc3 cd6
Retomada recusada|cd4 dc5 bc3 cd6 cb4 fe5
Central de Sokov|cd4 dc5 gh4
Antiga|cd4 dc5 bc3 ed6
Antiga inversa|cb4 fe5 ef4 gf6 de3
Cega|cb4 fe5 ef4 ef6 ba5 fg5 fe3|cb4 de5 ba5 bc5 ef4 ed6 bc3 fg5 fe3
Ataque direto (Tychok)|cb4 fg5 bc5
Ataque direto inverso|cb4 fg5 bc3 gf4
Ataque central|gf4 fg5 cd4 gf6 hg3 gh4
Ataque central recusado|gf4 fg5 cd4 gf6 hg3 ba5
Kharkov|cb4 bc5 gh4 fe5
Polonesa (Central)|cd4 fg5 gf4 gf6 bc3 hg7|cd4 fg5 bc3 gf6 gf4 hg7
`.trim().split('\n');
const saida = [];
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
fs.writeFileSync(path.join(__dirname, '../ui/aberturas.js'), `// Gerado por ferramentas/gera_aberturas.js. Da sequência mais longa para a mais curta: a primeira que servir é a mais precisa.
(function (g) {
  const ABERTURAS = ${JSON.stringify(saida).replace(/\],\[/g, '],\n    [')};
  // Nome da abertura para uma lista de lances ('c3-d4 d6-c5 ...'), ou ''.
  const nomeAbertura = (t) => { const a = ABERTURAS.find(([, s]) => t === s || t.startsWith(s + ' ')); return a ? a[0] : ''; };
  if (typeof module !== 'undefined') module.exports = { ABERTURAS, nomeAbertura }; else Object.assign(g, { ABERTURAS, nomeAbertura });
})(this);
`);
console.log(new Set(saida.map((x) => x[0])).size, 'nomes,', saida.length, 'sequências');
