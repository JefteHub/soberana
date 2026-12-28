'use strict';
// Em que partidas uma posição apareceu, não importa a ordem dos lances. O índice é feito fora da tela, uma vez
// por uso do programa; partidas que chegam depois entram num pedaço novo.
const posicoes = {
  l: [], vistas: new Set(), pedacos: [], obra: null,
  pronto() { return !!S.b?.todas && !this.obra && this.contada === S.b.todas; },
  prepara() {
    if (this.obra || this.pronto()) return this.obra || Promise.resolve();
    return this.obra = (async () => {
      const todas = S.b.todas, novas = todas.filter((x) => !this.vistas.has(x)), de = this.l.length, T = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) >> 1)), P = 6000, filas = [];
      for (let i = 0; i < novas.length; i += P) filas.push(i);
      const um = () => new Promise((ok, ruim) => {
        const w = new Worker('posicoes_trabalho.js'), segue = () => { const i = filas.shift(); if (i === undefined) { w.terminate(); return ok(); } w.postMessage({ de: de + i, l: novas.slice(i, i + P).map((x) => [x.c[11] || '', x.c[12]]) }); };
        w.onmessage = ({ data }) => { this.pedacos.push(data); segue(); }; w.onerror = (e) => { w.terminate(); ruim(Error(e.message || 'Não consegui preparar as partidas.')); }; segue();
      });
      const antes = this.pedacos.length;
      try { await Promise.all(Array.from({ length: novas.length > P ? T : 1 }, um)); for (const x of novas) { this.l.push(x); this.vistas.add(x); } this.contada = todas; }
      catch (e) { this.pedacos.length = antes; throw e; } finally { this.obra = null; }
    })();
  },
  // [partida, quantos lances já tinham sido jogados], cada partida uma vez, só as que estão à mostra.
  acha(pos) {
    if (this.para !== S.b.todas) { this.para = S.b.todas; this.mostra = new Set(S.b.todas); }
    const r = new Map(); for (const t of this.pedacos) for (const [j, k] of Posicoes.acha(t, pos.p, pos.vez)) { const x = this.l[j]; if (this.mostra.has(x) && !(r.get(x) <= k)) r.set(x, k); }
    return [...r];
  },
};
