// Partidas guardadas em uma linha de texto. O formato está descrito em ferramentas/gera_partidas.js.
(function (g) {
  const R = typeof module !== 'undefined' ? require('./regras') : g.Regras;
  const dentro = (a, b) => { let i = 0; for (const x of b) if (x === a[i]) i++; return i === a.length; };
  // Lances em texto -> um caractere por lance. Capturas partidas em vários pedaços são juntadas. null = lance impossível.
  function codifica(pos, toks) {
    let s = '';
    const cs = (t) => t.split(/[-x]/).map((x) => (/^\d+$/.test(x) ? +x - 1 : R.casa(x)));
    for (let i = 0; i < toks.length;) {
      let acc = cs(toks[i]), j = i + 1; const ls = R.lances(pos);
      const serve = () => ls.findIndex((m) => m.cam[0] === acc[0] && m.cam.at(-1) === acc.at(-1) && dentro(acc, m.cam));
      let k = serve();
      while (k < 0 && j < toks.length && toks[i].includes('x')) { const n = cs(toks[j]); if (n[0] !== acc.at(-1)) break; acc = acc.concat(n.slice(1)); j++; k = serve(); }
      if (k < 0) return j >= toks.length && ls.some((m) => acc.every((x, q) => m.cam[q] === x)) ? s : null;
      if (k > 80) return null;
      s += String.fromCharCode(40 + k); pos = R.aplica(pos, ls[k]); i = j;
    }
    return s;
  }
  function decodifica(fen, s) {
    let pos = fen ? R.deFen(fen) : R.inicial(); const l = [];
    for (const c of s) { const m = R.lances(pos)[c.charCodeAt(0) - 40]; if (!m) break; l.push(m); pos = R.aplica(pos, m); }
    return { pos, lances: l };
  }
  const X = { codifica, decodifica };
  if (typeof module !== 'undefined') module.exports = X; else Object.assign(g, X);
})(this);
