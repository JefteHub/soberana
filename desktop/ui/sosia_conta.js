// Estatística de um jogador, tirada só das partidas dele. Sem treino e sem rede: são contagens.
//   livro: o que ele jogou em cada posição em que já esteve, em qualquer ordem de lances.
//   hábitos: em cada tipo de lance (o caminho, as peças em volta, a troca...), quantas vezes ele pôde fazer e quantas fez.
// Funciona na tela, no trabalho em segundo plano (sosia_trabalho.js) e no Node.
(function (g) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./regras') : g.Regras;
  const VIZ = R.RC.map(([r, c]) => [[-1, -1], [-1, 1], [1, -1], [1, 1], [-2, -2], [-2, 2], [2, -2], [2, 2]]
    .map(([a, b]) => (r + a >= 0 && r + a < 8 && c + b >= 0 && c + b < 8 ? R.SQ[r + a][c + b] : -1)));
  // Uma em cada cinco partidas fica fora das contas, para medir a cópia em partidas que ela não viu.
  const separada = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; };
  const chavePos = (pos) => pos.p.map((v) => v + 2).join('') + (pos.vez === 1 ? 'b' : 'p');
  const vira = (pos) => (pos.vez === 1 ? pos.p : pos.p.map((_, s) => -pos.p[31 - s] || 0));
  const cod = (v) => (v > 0 ? v : v < 0 ? 2 - v : 0);
  const volta = (p, s, ate) => { let h = 0; for (let i = 0; i < ate; i++) { const q = VIZ[s][i]; h = h * 6 + (q < 0 ? 5 : cod(p[q])); } return h; };

  // O tipo de cada lance possível, visto do lado de quem joga.
  const tipos = (pos, ls, ant, meu) => olha(pos, ls, ant, meu).T;
  // T: os tipos. F: os traços de estilo, na ordem de GERAL.
  function olha(pos, ls, ant, meu) {
    const sq = (s) => (pos.vez === 1 ? s : 31 - s), p = vira(pos); let n = 0; for (const v of p) if (v) n++;
    const fase = n >= 18 ? 0 : n >= 10 ? 1 : 2, oa = ant ? sq(ant.cam[0]) * 32 + sq(ant.cam.at(-1)) : 0, mb = meu ? sq(meu.cam.at(-1)) : 40, e0 = desenho(p), ob = ant ? R.RC[sq(ant.cam.at(-1))] : null, F = [];
    const T = ls.map((m) => {
      const a = sq(m.cam[0]), b = sq(m.cam.at(-1)), q = p.slice(); q[a] = 0; q[b] = p[a]; for (const s of m.cap) q[sq(s)] = 0;
      const dp = R.aplica(pos, m), rs = R.lances(dp), toma = rs.length && rs[0].cap.length ? rs[0].cap.length : 0, ab = a * 32 + b;
      F.push(tracos(p, q, a, b, m, dp, rs, toma, e0, ob, a === mb));
      return ['a' + fase + ',' + ab, 'b' + ab + ',' + volta(p, a, 4), 'c' + b + ',' + volta(q, b, 4), 'd' + (b - a) + ',' + volta(q, b, 8), 'e' + oa + ',' + ab,
        'f' + fase + ',' + Math.min(4, m.cap.length) + ',' + toma, 'g' + (a === mb ? 1 : 0) + ',' + fase, 'h' + ab + ',' + volta(q, b, 8)];
    });
    return { T, F, fase };
  }
  // O desenho das pedras: vizinhas, sozinhas, em linha e a diferença entre os dois lados do tabuleiro.
  function desenho(p) {
    let par = 0, so = 0, lin = 0, dif = 0;
    for (let s = 0; s < 32; s++) if (p[s] > 0) {
      let v = 0; for (let k = 0; k < 4; k++) { const q = VIZ[s][k]; if (q >= 0 && p[q] > 0) { v++; if (k < 2) { par++; const z = VIZ[q][k]; if (z >= 0 && p[z] > 0) lin++; } } }
      if (!v) so++; dif += R.RC[s][1] < 4 ? 1 : -1;
    }
    return [par, so, lin, Math.abs(dif)];
  }
  function tracos(p, q, a, b, m, dp, rs, toma, e0, ob, mesma) {
    // A troca é de verdade quando, seja qual for a captura do outro, dá para tomar de volta.
    const cap = m.cap.length, troca = toma > 0 && rs.every((x) => { const z = R.lances(R.aplica(dp, x)); return z.length && z[0].cap.length && z[0].cap.length >= x.cap.length - cap; });
    const [ra, ca] = R.RC[a], [rb, cb] = R.RC[b], pedra = p[a] === 1, e1 = desenho(q); let amparo = 0, contato = 0, buraco = 0;
    for (let k = 0; k < 4; k++) { let z = VIZ[b][k]; if (z >= 0 && z !== a) { if (q[z] < 0) contato++; if (k > 1 && q[z] > 0) amparo++; } z = VIZ[a][k]; if (z >= 0 && p[z] > 0) buraco++; }
    const meio = (r, c) => +(r >= 3 && r <= 4 && c > 1 && c < 6), borda = (c) => +(c === 0 || c === 7);
    return [+!pedra, +(ra === 7), +(ra === 7 && ca > 1), borda(cb), borda(ca), meio(rb, cb), meio(ra, ca), +(pedra && rb <= 3), +(pedra && rb <= 2), Math.sign(cb - ca), (cb - 3.5) / 3.5,
      +(!cap && troca), +(!cap && toma > 0 && !troca), +(!cap && toma > 1), Math.max(0, cap - 1), +(cap > 0 && toma > 0), +mesma, amparo, contato, buraco, ...e1.map((v, i) => v - e0[i]),
      Math.min(rs.length, 16) / 8, +(pedra && rb === 0), ob ? (Math.abs(rb - ob[0]) + Math.abs(cb - ob[1])) / 7 : 1, (ra - rb) / 2];
  }
  // O que pesa na escolha de qualquer pessoa, em cada fase (abertura, meio, final). Medido em 29 jogadores e conferido em outros 29.
  const GERAL = [[-2.73, -0.54, 0.4, -0.04, 0.22, 0.11, -0.06, 0.16, 0.18, 0.03, -0.02, 0.05, -2.27, -0.8, 0.0, -0.84, 0.17, -0.03, 0.2, -0.02, -0.03, -0.09, -0.05, -0.04, -0.12, 1.75, -0.04, -0.59],
    [-0.54, -0.02, 0.16, -0.35, 0.31, 0.14, 0.01, 0.06, 0.45, 0.01, 0.0, 0.18, -2.29, -0.57, 0.0, -1.37, 0.2, -0.07, 0.0, -0.04, -0.25, -0.1, 0.06, -0.1, -0.44, 0.29, -0.24, -0.14],
    [-0.86, -0.53, 0.3, -0.12, 0.22, 0.19, -0.2, 0.29, 0.47, 0.01, 0.07, 0.71, -1.86, -0.64, 0.0, -1.57, 0.18, -0.04, 0.01, -0.04, -0.23, -0.06, 0.09, -0.03, -0.05, 0.11, -0.19, -0.12]];
  // O estilo de cada um: índice do traço, tamanho comum dele, quanto as pessoas fogem da conta geral em média e quanto variam entre si.
  const ESTILO = { troca: [11, .292, -.041, .0109], borda: [3, .305, .0364, .018], centro: [5, .44, -.032, .0137], avanca: [7, .419, -.0191, .0087], mesma: [16, .392, .0342, .0145], base: [1, .403, -.0213, .0112], juntas: [20, 1.152, -.0128, .0295], contato: [18, .72, -.0812, .0148], amparo: [17, .494, .0072, .0097] };
  const EIXOS = Object.values(ESTILO), soma2 = (f, w) => f.reduce((a, x, i) => a + x * w[i], 0);
  const solta = (x) => { const m = Math.max(...x), e = x.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
  function* decisoes(fen, s, lado = 0) {
    let pos = fen ? R.deFen(fen) : R.inicial(), ant = null, meu = null; if (!pos) return;
    for (let j = 0; j < s.length; j++) {
      const ls = R.lances(pos), i = s.charCodeAt(j) - 40; if (!ls[i]) return;
      if (ls.length > 1 && (!lado || lado === pos.vez)) yield { pos, ls, i, ant, meu, ply: j };
      pos = R.aplica(pos, ls[i]); meu = ant; ant = ls[i];
    }
  }
  // Soma uma partida. peso: nos hábitos, as mais novas contam mais. No livro, cada vez vale uma.
  const nova = () => ({ livro: new Map(), hab: new Map(), fundas: new Set(), n: 0 });
  function soma(E, { fen, s, lado }, peso = 1, velha = false) {
    for (const d of decisoes(fen, s, lado)) {
      const k = chavePos(d.pos), t = R.nota(d.ls[d.i]); let e = E.livro.get(k); if (!e) E.livro.set(k, e = {}); e[t] = (e[t] || 0) + 1; E.n++; if (velha && d.ply > 24) E.fundas.add(k);
      const T = tipos(d.pos, d.ls, d.ant, d.meu), chance = 1 / T.length;
      T.forEach((l, i) => { for (const x of l) { let h = E.hab.get(x); if (!h) E.hab.set(x, h = [0, 0]); h[1] += chance * peso; if (i === d.i) h[0] += peso; } });
    }
  }
  // perde[i]: pontos que o lance i entrega, de 0 a 1, pela conta da Soberana. limite: a partir de quanto é erro.
  // repete: aceita o erro que é a maioria do que ele jogou ali, em duas vezes ou mais.
  const sorteia = (P, sorte) => { let r = sorte * P.reduce((a, b) => a + b, 0), i = 0; for (; i < P.length - 1; i++) { r -= P[i]; if (r < 0) break; } while (i > 0 && !P[i]) i--; return P[i] ? i : -1; };
  // Posição conhecida: só o que ele jogou ali, na mesma proporção ou, com melhor, o mais forte dos que ele costuma jogar. -1 quando nada dele serve.
  function daLinha(E, d, perde, { repete = true, limite = .1, melhor = false, usos = null, sorte = Math.random() } = {}) {
    const e = noLivro(E, d.pos); if (!e) return { i: -1 };
    const v = d.ls.map((m) => e[R.nota(m)] || 0), de = v.reduce((a, b) => a + b, 0), P = v.map((x, i) => (perde[i] > limite && !(repete && x >= 2 && x * 2 > de) ? 0 : x)), m = Math.max(...P);
    // usos: quantas vezes ele fez cada lance nas últimas partidas. O que já saiu perde a vez, e os menos comuns dele também aparecem.
    if (usos && m) { if (melhor) perde = perde.map((x, i) => x + .02 * usos[i]); else { const i = sorteia(P.map((x, i) => Math.sqrt(x) / 4 ** usos[i]), sorte); return { i, vezes: v[i] || 0, de, erro: perde[i] > limite }; } }
    // melhor: entre os que ele costuma jogar (os raros ficam de fora), o que a Soberana prefere.
    const i = melhor && m ? P.reduce((a, x, i) => (x >= .2 * m && (a < 0 || perde[i] < perde[a] || (perde[i] === perde[a] && x > P[a])) ? i : a), -1) : sorteia(P, sorte);
    return { i, vezes: v[i] || 0, de, erro: perde[i] > limite };
  }
  // Posição nova: o gosto dele, entre os lances que valem quase o mesmo que o melhor.
  function porHabito(E, d, perde, folga = 0, sorte = Math.random()) {
    const g = gosto(E, d), serve = g.map((_, i) => perde[i] <= Math.max(.04, folga)), P = solta(g.map((x, i) => (serve[i] ? x - 45 * perde[i] : -1e6))).map((x, i) => (serve[i] ? x : 0)), m = Math.max(...P);
    return sorteia(P.map((x) => (x < .15 * m ? 0 : x)), sorte);
  }
  // Quanto ele prefere cada lance: vezes que fez contra vezes que faria ao acaso. Tipos raros quase não pesam.
  const FORCA = { a: .5, b: .6, c: .6, d: .5, e: .9, f: .7, g: .7, h: .5 }, APERTO = 4;
  const pesaTipos = (E, T) => T.map((l) => { let s = 0; for (const k of l) { const h = E.hab.get(k); if (h) s += FORCA[k[0]] * Math.log((h[0] + APERTO) / (h[1] + APERTO)); } return s; });
  // Os hábitos dele, mais o que pesa para todo mundo, mais o estilo dele.
  function gosto(E, { pos, ls, ant, meu }, v = olha(pos, ls, ant, meu)) {
    const h = pesaTipos(E, v.T), w = GERAL[v.fase]; return h.map((x, i) => .7 * x + soma2(v.F[i], w) + (E.jeito ? EIXOS.reduce((a, [k, t], j) => a + v.F[i][k] / t * E.jeito[j], 0) : 0));
  }
  const habito = (E, d) => solta(gosto(E, d));
  // O estilo sai das partidas mais novas. Metade delas serve de hábito para a outra metade, para nada ser contado duas vezes.
  function estilo(L) {
    const n = EIXOS.length, D = [], M = [nova(), nova()], falta = Array(n).fill(0), q = Array(n).fill(0); L = L.slice(0, 300); L.forEach((x, i) => soma(M[i % 2], x));
    L.forEach((x, i) => { for (const d of decisoes(x.fen, x.s, x.lado)) {
      const v = olha(d.pos, d.ls, d.ant, d.meu), X = v.F.map((f) => EIXOS.map(([k, t]) => f[k] / t)), P = solta(v.F.map((f) => soma2(f, GERAL[v.fase])));
      D.push({ X, i: d.i, b: gosto(M[1 - i % 2], d, v) }); for (let j = 0; j < n; j++) { const y = X[d.i][j] - P.reduce((a, p, z) => a + p * X[z][j], 0); falta[j] += y; q[j] += y * y; }
    } });
    let w = Array(n).fill(0);
    for (let vez = 0; vez < 3; vez++) {
      const A = w.map((v, a) => [...w.map((_, b) => (a === b ? 100 : 0)), -100 * v]);
      for (const { X, i, b } of D) {
        const P = solta(X.map((x, z) => b[z] + soma2(x, w))), mu = w.map((_, j) => P.reduce((a, p, z) => a + p * X[z][j], 0));
        for (let j = 0; j < n; j++) { A[j][n] += X[i][j] - mu[j]; for (let k = 0; k < n; k++) { let c = -mu[j] * mu[k]; for (let z = 0; z < P.length; z++) c += P[z] * X[z][j] * X[z][k]; A[j][k] += c; } }
      }
      for (let c = 0; c < n; c++) for (let l = 0; l < n; l++) if (l !== c) { const f = A[l][c] / A[c][c]; for (let k = c; k <= n; k++) A[l][k] -= f * A[c][k]; }
      w = w.map((v, j) => v + A[j][n] / A[j][j]);
    }
    // No que ele é diferente: só o que passa do desvio comum entre jogadores e também do acaso.
    const N = D.length || 1, marcas = Object.entries(ESTILO).map(([nome, [, t, media, varia]], j) => { const x = falta[j] / N, z = (x * t - media) / varia; return [nome, z, Math.abs(x - media / t) > 2.5 * Math.sqrt(q[j]) / N]; }).filter(([, z, certo]) => certo && Math.abs(z) >= 1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4).map(([nome, z]) => [nome, Math.sign(z)]);
    return { jeito: w, marcas };
  }
  const noLivro = (E, pos) => E.livro.get(chavePos(pos)) || null;
  function chances(E, d, k = 1.5) {
    const P = habito(E, d), e = noLivro(E, d.pos); if (!e) return P;
    let n = 0; for (const t in e) n += e[t];
    return P.map((p, i) => ((e[R.nota(d.ls[i])] || 0) + k * p) / (n + k));
  }
  // Acerto em partidas de fora das contas: o lance mais provável foi o que ele jogou?
  function mede(E, L, chance = (d) => chances(E, d)) {
    let q = 0, ok = 0, tres = 0, liv = 0, livOk = 0; const fase = [[0, 0], [0, 0], [0, 0]];
    for (const j of L) for (const d of decisoes(j.fen, j.s, j.lado)) {
      const P = chance(d), acima = P.filter((p) => p > P[d.i]).length, f = fase[d.ply < 16 ? 0 : d.ply < 40 ? 1 : 2]; q++; f[1]++;
      if (!acima) { ok++; f[0]++; } if (acima < 3) tres++;
      if (noLivro(E, d.pos)) { liv++; if (!acima) livOk++; }
    }
    return { q, acerto: ok / (q || 1), tres: tres / (q || 1), livro: liv / (q || 1), noLivro: livOk / (liv || 1), fase: fase.map(([a, b]) => (b ? a / b : 0)) };
  }
  // As 3 mil partidas mais novas ficam inteiras. Das outras, o meio de jogo visto uma vez só sai, para ocupar menos espaço.
  function enxuga(E) {
    for (const k of E.fundas) { const e = E.livro.get(k); let n = 0; for (const t in e) n += e[t]; if (n < 3) E.livro.delete(k); }
    for (const [k, h] of E.hab) if (h[1] < .6 && h[0] < 1) E.hab.delete(k);
    E.fundas.clear(); return E;
  }
  // Tudo de uma vez: conta quatro em cada cinco partidas, mede nas outras e depois junta todas. L vem da mais nova para a mais velha.
  function cria(L, avanca) {
    const E = nova(), fora = L.filter((x) => separada(x.id)), P = new Map(L.map((x, i) => [x, i])); let n = 0;
    const poe = (x) => { const i = P.get(x); soma(E, x, i < 200 ? 2 : 1, i >= 3000); if (++n % 20 === 0) avanca?.(n / L.length); };
    for (const x of L) if (!separada(x.id)) poe(x);
    const { jeito, marcas } = estilo(L.filter((x) => !separada(x.id))); E.jeito = jeito;
    const medida = mede(E, fora.slice(0, 60)); for (const x of fora) poe(x);
    return { E: enxuga(E), medida, marcas };
  }
  const X = { cria, separada, chavePos, tipos, olha, decisoes, nova, soma, estilo, gosto, habito, noLivro, chances, daLinha, porHabito, mede, FORCA };
  if (typeof module !== 'undefined') module.exports = X; else g.Conta = X;
})(typeof self !== 'undefined' ? self : this);
