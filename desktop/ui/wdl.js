'use strict';
// As notas da busca e do cache continuam em unidades internas. Só a apresentação muda.
function modeloWDL(curva) {
  // Interpolação contínua entre as faixas de material, com extremos limitados.
  const tabela = [false,true].map(dama=>Array.from({ length: 25 }, (_, n) => {
    const pontos = curva.map(([m,a,b,c,d])=>dama && c ? [m,c,d] : [m,a,b]);
    const i = pontos.findIndex(([m]) => m >= n);
    if (i <= 0) return pontos[i < 0 ? pontos.length - 1 : 0].slice(1);
    const [m,a,b] = pontos[i-1], [k,c,d] = pontos[i], t = (n-m)/(k-m);
    return [a+(c-a)*t, b+(d-b)*t];
  }));
  function calcula(cp, n, dama=false) {
    const [a,b] = tabela[Number(dama)][Math.max(0,Math.min(24,n))];
    const vitoria = 1/(1+Math.exp((a-cp)/b));
    const derrota = 1/(1+Math.exp((a+cp)/b));
    return { nota: cp/a, vitoria, empate: Math.max(0,1-vitoria-derrota), derrota };
  }
  function posicao(cp,pos) {
    return calcula(cp,pos.p.filter(Boolean).length,pos.p.some(v=>Math.abs(v)===2));
  }
  return { calcula, posicao };
}
if (typeof module !== 'undefined') module.exports = modeloWDL;
