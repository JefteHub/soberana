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
  function tipos(pos, ls, ant, meu) {
    const sq = (s) => (pos.vez === 1 ? s : 31 - s), p = vira(pos); let n = 0; for (const v of p) if (v) n++;
    const fase = n >= 18 ? 0 : n >= 10 ? 1 : 2, oa = ant ? sq(ant.cam[0]) * 32 + sq(ant.cam.at(-1)) : 0, mb = meu ? sq(meu.cam.at(-1)) : 40;
    return ls.map((m) => {
      const a = sq(m.cam[0]), b = sq(m.cam.at(-1)), q = p.slice(); q[a] = 0; q[b] = p[a]; for (const s of m.cap) q[sq(s)] = 0;
      const rs = R.lances(R.aplica(pos, m)), toma = rs.length && rs[0].cap.length ? rs[0].cap.length : 0, ab = a * 32 + b;
      return ['a' + fase + ',' + ab, 'b' + ab + ',' + volta(p, a, 4), 'c' + b + ',' + volta(q, b, 4), 'd' + (b - a) + ',' + volta(q, b, 8), 'e' + oa + ',' + ab,
        'f' + fase + ',' + Math.min(4, m.cap.length) + ',' + toma, 'g' + (a === mb ? 1 : 0) + ',' + fase, 'h' + ab + ',' + volta(q, b, 8)];
    });
  }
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
  function daLinha(E, d, perde, { repete = true, limite = .1, melhor = false, sorte = Math.random() } = {}) {
    const e = noLivro(E, d.pos); if (!e) return { i: -1 };
    const v = d.ls.map((m) => e[R.nota(m)] || 0), de = v.reduce((a, b) => a + b, 0), P = v.map((x, i) => (perde[i] > limite && !(repete && x >= 2 && x * 2 > de) ? 0 : x)), m = Math.max(...P);
    // melhor: entre os que ele costuma jogar (os raros ficam de fora), o que a Soberana prefere.
    const i = melhor && m ? P.reduce((a, x, i) => (x >= .2 * m && (a < 0 || perde[i] < perde[a] || (perde[i] === perde[a] && x > P[a])) ? i : a), -1) : sorteia(P, sorte);
    return { i, vezes: v[i] || 0, de, erro: perde[i] > limite };
  }
  // Posição nova: os hábitos dele, entre os lances que valem quase o mesmo que o melhor.
  function porHabito(E, d, perde, folga = 0, sorte = Math.random()) {
    const P = habito(E, d.pos, d.ls, d.ant, d.meu).map((h, i) => (perde[i] > Math.max(.04, folga) ? 0 : h ** .7 * Math.exp(-30 * perde[i]))), m = Math.max(...P);
    return sorteia(P.map((x) => (x < .15 * m ? 0 : x)), sorte);
  }
  // Quanto ele prefere cada lance: vezes que fez contra vezes que faria ao acaso. Tipos raros quase não pesam.
  const FORCA = { a: .5, b: .6, c: .6, d: .5, e: .9, f: .7, g: .7, h: .5 }, APERTO = 4;
  function habito(E, pos, ls, ant, meu) {
    const x = tipos(pos, ls, ant, meu).map((l) => { let s = 0; for (const k of l) { const h = E.hab.get(k); if (h) s += FORCA[k[0]] * Math.log((h[0] + APERTO) / (h[1] + APERTO)); } return s; });
    const m = Math.max(...x), e = x.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t);
  }
  const noLivro = (E, pos) => E.livro.get(chavePos(pos)) || null;
  function chances(E, d, k = 1.5) {
    const P = habito(E, d.pos, d.ls, d.ant, d.meu), e = noLivro(E, d.pos); if (!e) return P;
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
    const medida = mede(E, fora.slice(0, 60)); for (const x of fora) poe(x);
    return { E: enxuga(E), medida };
  }
  const X = { cria, separada, chavePos, tipos, decisoes, nova, soma, habito, noLivro, chances, daLinha, porHabito, mede, FORCA };
  if (typeof module !== 'undefined') module.exports = X; else g.Conta = X;
})(typeof self !== 'undefined' ? self : this);
