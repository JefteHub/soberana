'use strict';
// Uma linha por decisão, excluindo lances forçados. Nenhum nome ou rating de perfil entra na previsão.
function sinaisPartida(decisoes) {
  if (!decisoes.length) return null;
  const media=f=>decisoes.reduce((s,x)=>s+f(x),0)/decisoes.length;
  return [1,media(x=>+x.teoria),media(x=>+x.topo),media(x=>Math.sqrt(x.perda)),
    media(x=>+(x.perda>.1)),media(x=>+(x.perda>.2)),media(x=>+(x.meio && x.topo)),
    media(x=>+(x.abertura && x.perda>.05)),media(x=>+(x.perda>.05 && x.meio)),
    Math.log(decisoes.length)];
}
function nivelPartida(decisoes) {
  if (decisoes.length<8) return null;
  const v=sinaisPartida(decisoes).reduce((s,x,i)=>s+x*MODELO_PARTIDA.coef[i],0);
  return Math.round(Math.max(MODELO_PARTIDA.min,Math.min(MODELO_PARTIDA.max,v))/50)*50;
}
if (typeof module!=='undefined') module.exports=sinaisPartida;
