'use strict';
// Regras dos torneios, sem tela e sem engine: confrontos, sorteio, avanço nas chaves, sistema suíço, grupos, desempate e classificação.
// Um torneio t: { formato, equipes, jog: [{ id, time }], times: [{ nome }], jogosPor, voltas, rodadas, grupos, passam, terceiro, semente, confs }.
// Quem disputa é um "lado": o id do jogador ('j0') ou do time ('t0'). Um confronto tem uma ou mais partidas, e um time joga uma por tabuleiro.
// Cada partida guarda b e p (ids dos jogadores) e r: 1 brancas, -1 pretas, 0 empate, null por jogar. Vitória 2, empate 1.
const TR = (() => {
  const FORMATOS = { chave: 'Mata-mata', todos: 'Todos contra todos', suico: 'Sistema suíço', grupos: 'Grupos e chaves', duelo: 'Duelo' };
  // Sorteio que se repete com a mesma semente.
  function sorte(t) { t.semente = (Math.imul(t.semente || 1, 48271) >>> 0) % 2147483647 || 1; return t.semente / 2147483647; }
  function embaralha(t, l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(sorte(t) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  const lados = (t) => (t.equipes ? t.times.map((_, i) => 't' + i) : t.jog.map((x) => x.id));
  const doTime = (t, l) => t.jog.filter((x) => 't' + x.time === l).map((x) => x.id);
  const mata = (t, c) => c.f === 'm' && (t.formato !== 'duelo' || t.desempata !== false);
  const novo = (t, f, rod, mesa, a = null, b = null, g = 0) => { const c = { id: f + g + '.' + rod + '.' + mesa, f, g, rod, mesa, a, b, jogos: [], v: null, fim: false }; if (a && b) monta(t, c); return c; };
  // As cores se alternam entre as partidas e, nos times, também entre os tabuleiros.
  function monta(t, c, extra = 0) {
    const A = t.equipes ? doTime(t, c.a) : [c.a], B = t.equipes ? doTime(t, c.b) : [c.b], n = extra ? 1 : Math.min(A.length, B.length), k0 = c.inv ? 1 : 0;
    for (let k = 0; k < (extra ? (extra > 2 ? 1 : 2) : t.jogosPor); k++) for (let i = 0; i < n; i++) {
      const troca = (extra > 2 ? Math.floor(sorte(t) * 2) : k + i + k0) % 2 === 1;
      c.jogos.push({ b: troca ? B[i] : A[i], p: troca ? A[i] : B[i], r: null, par: extra ? 100 + extra : k >> 1, ...(extra && { des: extra }) });
    }
  }
  const ladoDe = (t, c, j) => (t.equipes ? 't' + t.jog.find((x) => x.id === j).time : j);
  function placar(t, c) {
    let a = 0, b = 0, faltam = 0; const d = [0, 0];
    for (const x of c.jogos) {
      if (x.r === null) { faltam++; continue; }
      const pa = ladoDe(t, c, x.b) === c.a ? 1 + x.r : 1 - x.r;
      if (x.des) { d[0] += pa; d[1] += 2 - pa; } else { a += pa; b += 2 - pa; }
    }
    return { a, b, faltam, da: d[0], db: d[1] };
  }

  // ---------- montagem ----------
  const potencia = (n) => { let p = 2; while (p < n) p *= 2; return p; };
  // Ordem de chaves em que o primeiro e o segundo só se encontram na final.
  function ordemChave(n) { let l = [0]; while (l.length < n) { const m = l.length * 2; l = l.flatMap((x) => [x, m - 1 - x]); } return l; }
  function chaves(t, l) {
    const n = potencia(l.length), o = ordemChave(n), R = Math.log2(n);
    for (let r = 0; r < R; r++) for (let m = 0; m < n / 2 ** (r + 1); m++) t.confs.push(r ? novo(t, 'm', r, m) : novo(t, 'm', 0, m, l[o[2 * m]] ?? null, l[o[2 * m + 1]] ?? null));
    if (t.terceiro && l.length > 3) t.confs.push(novo(t, 'm', R - 1, 1));
    for (const c of t.confs.filter((x) => x.f === 'm' && x.rod === 0)) if (!c.a || !c.b) { c.fim = true; c.direto = true; c.v = c.a || c.b; leva(t, c); }
  }
  const rodadasChave = (t) => Math.max(0, ...t.confs.filter((c) => c.f === 'm').map((c) => c.rod + 1));
  // Quem passa entra na chave seguinte; quem perde a semifinal vai para a disputa do terceiro lugar.
  function leva(t, c) {
    const R = rodadasChave(t), poe = (rod, mesa, s, l) => { const x = t.confs.find((y) => y.f === 'm' && y.rod === rod && y.mesa === mesa); if (!x || x.fim || x.jogos.length) return; x[s] = l; if (x.a && x.b) monta(t, x); };
    if (c.rod >= R - 1) return;
    poe(c.rod + 1, c.mesa >> 1, c.mesa % 2 ? 'b' : 'a', c.v);
    if (t.terceiro && c.rod === R - 2) poe(R - 1, 1, c.mesa % 2 ? 'b' : 'a', c.v === c.a ? c.b : c.a);
  }
  // Todos contra todos pelo método do círculo: ninguém joga duas vezes na mesma rodada.
  function liga(t, l, g = 0, f = 'r') {
    const x = l.length % 2 ? [...l, null] : [...l], n = x.length, voltas = t.formato === 'todos' ? t.voltas || 1 : 1;
    for (let v = 0; v < voltas; v++) for (let r = 0; r < n - 1; r++) {
      const roda = [x[0], ...x.slice(1).map((_, i) => x[1 + (i + r) % (n - 1)])]; let mesa = 0;
      for (let i = 0; i < n / 2; i++) {
        let [a, b] = [roda[i], roda[n - 1 - i]]; if (!a || !b) continue;
        if ((i === 0 ? r % 2 : i % 2) !== v % 2) [a, b] = [b, a];
        t.confs.push(novo(t, f, v * (n - 1) + r, mesa++, a, b, g));
      }
    }
  }
  function suico(t) {
    const rod = Math.max(-1, ...t.confs.map((c) => c.rod)) + 1, T = classifica(t), ord = T.map((x) => x.l), fila = [...ord], jaFoi = new Set(), brancas = {}; let mesa = 0;
    for (const c of t.confs) { jaFoi.add(c.a + c.b).add(c.b + c.a); if (c.b) { const w = c.inv ? c.b : c.a, p = c.inv ? c.a : c.b; brancas[w] = (brancas[w] || 0) + 1; brancas[p] = (brancas[p] || 0) - 1; } }
    let folga = null;
    if (fila.length % 2) { const k = fila.findLastIndex((l) => !t.confs.some((c) => c.a === l && !c.b)); folga = fila.splice(k < 0 ? fila.length - 1 : k, 1)[0]; }
    let passos = 0;
    const casa = (l, livre) => { // primeiro quem tem os mesmos pontos, sem repetir adversário
      if (!l.length) return []; if (++passos > 20000 && !livre) return null;
      const [a, ...z] = l; for (let i = 0; i < z.length; i++) { if (!livre && jaFoi.has(a + z[i])) continue; const q = casa(z.filter((_, k) => k !== i), livre); if (q) return [[a, z[i]], ...q]; }
      return null;
    };
    const m = fila.length / 2, pares = rod === 0 ? fila.slice(0, m).map((a, i) => [a, fila[m + i]]) : casa(fila, false) || casa(fila, true);
    for (const [a, b] of pares) { const da = brancas[a] || 0, db = brancas[b] || 0, c = novo(t, 'r', rod, mesa++); c.a = a; c.b = b; c.inv = da === db ? (rod + mesa) % 2 === 0 : da > db; monta(t, c); t.confs.push(c); }
    if (folga) t.confs.push(Object.assign(novo(t, 'r', rod, mesa, folga), { fim: true, direto: true, v: folga }));
  }
  function comeca(t) {
    t.confs = []; let l = lados(t); if (t.sorteia) l = embaralha(t, l); t.ordem = l;
    if (t.formato === 'chave' || t.formato === 'duelo') chaves(t, l);
    else if (t.formato === 'todos') liga(t, l);
    else if (t.formato === 'suico') suico(t);
    else for (const [g, x] of divide(t, l).entries()) liga(t, x, g, 'g');
    return t;
  }
  // Grupos em serpentina: os primeiros da ordem ficam separados.
  const divide = (t, l = t.ordem) => { const G = Array.from({ length: t.grupos }, () => []); l.forEach((x, i) => { const v = Math.floor(i / t.grupos), k = i % t.grupos; G[v % 2 ? t.grupos - 1 - k : k].push(x); }); return G; };

  // ---------- andamento ----------
  function anota(t, c, i, r) {
    c.jogos[i].r = r; const s = placar(t, c), m = mata(t, c);
    // No mata-mata, o confronto acaba quando ninguém alcança mais. O duelo joga todas as partidas.
    if (m && t.formato !== 'duelo' && !c.jogos.some((x) => x.des) && Math.abs(s.a - s.b) > 2 * s.faltam) { c.jogos = c.jogos.filter((x) => x.r !== null); s.faltam = 0; }
    if (s.faltam) return;
    let v = s.a > s.b ? c.a : s.b > s.a ? c.b : null;
    if (!v && m) {
      const ult = c.jogos.at(-1);
      if (ult.des) { const u = c.jogos.filter((x) => x.des === ult.des); if (ult.des > 2) v = ladoDe(t, c, ult.r === 1 ? ult.b : ult.p); else { const pa = u.reduce((q, x) => q + (ladoDe(t, c, x.b) === c.a ? x.r : -x.r), 0); v = pa > 0 ? c.a : pa < 0 ? c.b : null; } }
      if (!v) return monta(t, c, (ult.des || 0) + 1);
    }
    c.v = v; c.fim = true;
    if (c.f === 'm') leva(t, c);
    if (!t.confs.every((x) => x.fim || (x.f === 'm' && !x.a && !x.b))) return;
    if (t.formato === 'suico' && c.rod + 1 < t.rodadas) return suico(t);
    if (t.formato === 'grupos' && !t.confs.some((x) => x.f === 'm')) { const G = divide(t).map((_, g) => classifica(t, g).map((x) => x.l)); return chaves(t, Array.from({ length: t.passam }, (_, k) => G.map((x) => x[k])).flat().filter(Boolean)); }
    if (t.confs.every((x) => x.fim)) { t.fim = true; t.campeao = podio(t)[0] || null; }
  }
  // A próxima partida que dá para jogar agora, na ordem das rodadas.
  function proximo(t, serve = () => true) {
    const fim = rodadasChave(t) - 1, l = [...t.confs].sort((x, y) => (x.f === 'm') - (y.f === 'm') || x.rod - y.rod || (x.f === 'm' ? (x.rod === fim ? y.mesa - x.mesa : x.mesa - y.mesa) : x.g - y.g || x.mesa - y.mesa)); // o terceiro lugar sai antes da final
    for (const c of l) if (!c.fim && c.jogos.length) { const i = c.jogos.findIndex((x) => x.r === null && serve(x)); if (i >= 0) return { c, i, x: c.jogos[i] }; }
    return null;
  }

  // ---------- classificação ----------
  // Individual: soma dos pontos das partidas. Times: 2 pontos por confronto ganho e 1 por empate, depois os pontos dos tabuleiros.
  function classifica(t, g = null) {
    const l = t.formato === 'grupos' && g !== null ? divide(t)[g] : t.ordem || lados(t), T = new Map(l.map((x, i) => [x, { l: x, i, pts: 0, tab: 0, j: 0, v: 0, e: 0, d: 0, adv: [] }]));
    for (const c of t.confs) {
      if (c.f === 'm' || (g !== null && c.g !== g)) continue;
      if (c.direto) { const x = T.get(c.a); if (x) { x.pts += t.equipes ? 2 : 2 * t.jogosPor; x.folga = true; } continue; }
      const s = placar(t, c), a = T.get(c.a), b = T.get(c.b); if (!a || !b) continue;
      a.tab += s.a; b.tab += s.b;
      if (t.equipes) { if (!c.fim) continue; a.j++; b.j++; if (!c.v) { a.e++; b.e++; a.pts++; b.pts++; } else { const [q, w] = c.v === c.a ? [a, b] : [b, a]; q.v++; q.pts += 2; w.d++; } }
      else { a.pts += s.a; b.pts += s.b; for (const x of c.jogos) if (x.r !== null) { const w = T.get(x.b), p = T.get(x.p); w.j++; p.j++; if (!x.r) { w.e++; p.e++; } else if (x.r > 0) { w.v++; p.d++; } else { p.v++; w.d++; } } }
      if (s.a + s.b) { a.adv.push([c.b, s.a / (s.a + s.b)]); b.adv.push([c.a, s.b / (s.a + s.b)]); }
    }
    const R = [...T.values()]; // suíço: soma dos pontos dos adversários; liga: Sonneborn-Berger
    for (const x of R) x.des = +x.adv.reduce((q, [y, p]) => q + T.get(y).pts * (t.formato === 'suico' ? 1 : p), 0).toFixed(2);
    return R.sort((x, y) => y.pts - x.pts || (t.equipes ? y.tab - x.tab : 0) || y.des - x.des || y.v - x.v || x.i - y.i);
  }
  function podio(t) {
    const R = rodadasChave(t); if (!R) return classifica(t).slice(0, 3).map((x) => x.l);
    const f = t.confs.find((c) => c.f === 'm' && c.rod === R - 1 && c.mesa === 0), o = t.confs.find((c) => c.f === 'm' && c.rod === R - 1 && c.mesa === 1);
    if (!f?.fim || !f.v) return []; return [f.v, f.v === f.a ? f.b : f.a, ...(o?.v ? [o.v] : [])];
  }
  const nomeFase = (t, rod, mesa = 0) => { const R = rodadasChave(t), n = 2 ** (R - rod); return t.formato === 'duelo' ? 'Duelo' : rod === R - 1 ? (mesa ? 'Terceiro lugar' : 'Final') : n === 4 ? 'Semifinal' : n === 8 ? 'Quartas de final' : n === 16 ? 'Oitavas de final' : `Fase de ${n}`; };
  // Quantas partidas o torneio terá, sem contar desempates.
  function total(t) {
    const n = t.equipes ? t.times.length : t.jog.length, por = t.jogosPor * (t.equipes ? Math.min(...t.times.map((_, i) => doTime(t, 't' + i).length)) : 1); if (n < 2) return 0;
    if (t.formato === 'duelo') return por; const chave = (m) => (m - 1 + (t.terceiro && m > 3 ? 1 : 0)) * por;
    if (t.formato === 'chave') return chave(n); if (t.formato === 'todos') return n * (n - 1) / 2 * (t.voltas || 1) * por; if (t.formato === 'suico') return Math.floor(n / 2) * t.rodadas * por;
    return divide(t, lados(t)).reduce((s, g) => s + g.length * (g.length - 1) / 2, 0) * por + chave(t.grupos * t.passam);
  }
  // Quantas partidas o torneio deve ter ao todo, contando as que ainda dependem de quem passa.
  function previstas(t) {
    const por = t.jogosPor * (t.equipes ? Math.min(...t.times.map((_, i) => doTime(t, 't' + i).length)) : 1); let n = t.confs.reduce((s, c) => s + (c.jogos.length || (c.direto || c.fim ? 0 : por)), 0);
    if (t.formato === 'grupos' && !rodadasChave(t)) { const m = t.grupos * t.passam; n += (m - 1 + (t.terceiro && m > 3 ? 1 : 0)) * por; }
    if (t.formato === 'suico') n += (t.rodadas - 1 - Math.max(...t.confs.map((c) => c.rod))) * Math.floor(lados(t).length / 2) * por;
    return n;
  }
  function falta(t) {
    const n = t.equipes ? t.times.length : t.jog.length, tam = t.equipes ? t.times.map((_, i) => doTime(t, 't' + i).length) : [];
    if (t.equipes && n < 2) return 'Crie pelo menos dois times.';
    if (t.equipes && tam.some((x) => !x)) return 'Há um time sem jogador.';
    if (t.equipes && new Set(tam).size > 1) return 'Os times precisam ter o mesmo número de jogadores.';
    if (n < 2) return 'Escolha pelo menos dois jogadores.';
    if (t.formato === 'duelo' && n !== 2) return t.equipes ? 'O duelo é entre dois times.' : 'O duelo é entre dois jogadores.';
    if (n > 64) return 'O limite é de 64 participantes.';
    if (t.formato === 'suico' && t.rodadas > n - 1 + (n % 2)) return `Com ${n} participantes, o suíço vai até ${n - 1 + (n % 2)} rodadas.`;
    if (t.formato === 'grupos' && (Math.floor(n / t.grupos) < 2 || Math.floor(n / t.grupos) < t.passam)) return 'Faltam participantes para esses grupos.';
    return '';
  }
  return { FORMATOS, comeca, anota, proximo, placar, classifica, podio, nomeFase, rodadasChave, divide, total, previstas, falta, lados, doTime, ladoDe, mata, embaralha };
})();
if (typeof module !== 'undefined') module.exports = TR;
