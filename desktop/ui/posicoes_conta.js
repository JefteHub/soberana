// Número de cada posição (peças e vez) em dois pedaços de 32 bits, e a leitura rápida das partidas compactas.
(function (raiz) {
  const R = raiz.Regras || require('./regras.js'); let x = 0x2545F491;
  const sorte = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; }, T = Array.from({ length: 2 }, () => Uint32Array.from({ length: 161 }, sorte)); // semente fixa
  const numero = (p, vez) => { let a = vez === 1 ? T[0][160] : 0, b = vez === 1 ? T[1][160] : 0; for (let s = 0; s < 32; s++) if (p[s]) { const k = s * 5 + p[s] + 2; a ^= T[0][k]; b ^= T[1][k]; } return [a >>> 0, b >>> 0]; };
  // Vizinhas de cada casa, na ordem das direções de regras.js: duas para cima e duas para baixo.
  const RAIO = Array.from({ length: 32 }, (_, s) => { const r = s >> 2, c = (s & 3) * 2 + 1 - (r & 1); return [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => { const l = []; for (let i = 1; r + a * i >= 0 && r + a * i < 8 && c + b * i >= 0 && c + b * i < 8; i++) l.push((r + a * i) * 4 + ((c + b * i) >> 1)); return l; }); });
  function toma(p, vez) { // alguém tem de capturar?
    for (let s = 0; s < 32; s++) {
      const v = p[s] * vez; if (v <= 0) continue;
      for (const l of RAIO[s]) { let i = 0; if (v === 2) while (i < l.length && !p[l[i]]) i++; if (i + 1 < l.length && p[l[i]] * vez < 0 && !p[l[i + 1]]) return true; }
    }
    return false;
  }
  function simples(p, vez, n) { // o lance número n quando não há captura, sem montar a lista toda
    for (let s = 0; s < 32; s++) {
      const v = p[s] * vez; if (v <= 0) continue;
      for (let d = 0; d < 4; d++) { if (v === 1 && (vez === 1 ? d > 1 : d < 2)) continue; for (const t of RAIO[s][d]) { if (p[t]) break; if (!n--) return [s, t]; if (v === 1) break; } }
    }
    return null;
  }
  // Uma posição por chamada de `ve(p, vez, k)`, na ordem da partida.
  function percorre(fen, s, ve) {
    const pos = fen ? R.deFen(fen) : R.inicial(); if (!pos) return; const p = pos.p; let vez = pos.vez; ve(p, vez, 0);
    for (let k = 0; k < s.length; k++) {
      const n = s.charCodeAt(k) - 40; let de, para;
      if (toma(p, vez)) { const m = R.lances({ p, vez })[n]; if (!m) return; de = m.cam[0]; para = m.cam[m.cam.length - 1]; for (const c of m.cap) p[c] = 0; }
      else { const m = simples(p, vez, n); if (!m) return; [de, para] = m; }
      const v = p[de]; p[de] = 0; p[para] = (v === 1 && para < 4) || (v === -1 && para > 27) ? 2 * v : v; vez = -vez; ve(p, vez, k + 1);
    }
  }
  function monta({ l, de = 0 }) {
    let tam = 0; for (const [, s] of l) tam += Math.min(255, s.length) + 1;
    const a = new Uint32Array(tam), b = new Uint32Array(tam), jogo = new Uint32Array(tam), lance = new Uint8Array(tam); let n = 0;
    l.forEach(([fen, s], i) => percorre(fen, s.slice(0, 255), (p, vez, k) => { [a[n], b[n]] = numero(p, vez); jogo[n] = de + i; lance[n++] = k; }));
    return arruma(a, b, jogo, lance, n);
  }
  // Agrupa por pedaço do número, para achar uma posição sem olhar as outras.
  function arruma(a, b, jogo, lance, n) {
    const M = 0xFFFF, ini = new Uint32Array(M + 2); for (let i = 0; i < n; i++) ini[(a[i] & M) + 1]++; for (let i = 0; i <= M; i++) ini[i + 1] += ini[i];
    const vai = ini.slice(), A = new Uint32Array(n), B = new Uint32Array(n), J = new Uint32Array(n), L = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const k = vai[a[i] & M]++; A[k] = a[i]; B[k] = b[i]; J[k] = jogo[i]; L[k] = lance[i]; }
    return { a: A, b: B, jogo: J, lance: L, ini };
  }
  function acha(t, p, vez) { const [a, b] = numero(p, vez), k = a & 0xFFFF, r = []; for (let i = t.ini[k]; i < t.ini[k + 1]; i++) if (t.a[i] === a && t.b[i] === b) r.push([t.jogo[i], t.lance[i]]); return r; }
  const X = { numero, percorre, monta, acha }; if (typeof module !== 'undefined') module.exports = X; else raiz.Posicoes = X;
})(typeof self !== 'undefined' ? self : globalThis);
