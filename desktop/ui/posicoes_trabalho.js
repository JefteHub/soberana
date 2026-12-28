'use strict';
// Repassa partidas fora da tela e devolve, para cada posição, a partida e o lance em que ela apareceu.
importScripts('regras.js', 'posicoes_conta.js');
onmessage = ({ data }) => { const r = Posicoes.monta(data); postMessage(r, [r.a.buffer, r.b.buffer, r.jogo.buffer, r.lance.buffer]); };
