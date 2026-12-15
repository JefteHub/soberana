// Regras da damas brasileira. Casas 0..31, de cima para baixo, como na engine:
// r = s>>2, c = (s%4)*2 + 1 - r%2. a1 fica em r=7, c=0.
// Pecas: 1 pedra branca, 2 dama branca, -1 pedra preta, -2 dama preta.
(function (raiz) {
  const RC = [], SQ = [...Array(8)].map(() => Array(8).fill(-1)), NOME = [];
  for (let s = 0; s < 32; s++) {
    const r = s >> 2, c = (s & 3) * 2 + 1 - (r & 1);
    RC.push([r, c]); SQ[r][c] = s; NOME.push('abcdefgh'[c] + (8 - r));
  }
  const em = (r, c) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? SQ[r][c] : -1);
  const DIR = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const RAIO = RC.map(([r, c]) => DIR.map(([dr, dc]) => {
    const l = []; for (let i = 1; em(r + dr * i, c + dc * i) >= 0; i++) l.push(em(r + dr * i, c + dc * i)); return l;
  }));
  const casa = (n) => NOME.indexOf(n);
  const promove = (s, v) => (v === 1 && s < 4) || (v === -1 && s > 27);

  function inicial() {
    return { p: [...Array(32)].map((_, s) => (s < 12 ? -1 : s > 19 ? 1 : 0)), vez: 1, rel: 0, km: { 1: 0, '-1': 0 } };
  }

  function lances(pos) {
    const { p, vez } = pos, caps = [], simples = [];
    let max = 0;
    for (let s = 0; s < 32; s++) {
      const v = p[s];
      if (!v || v * vez < 0) continue;
      const dama = Math.abs(v) === 2, b = p.slice();
      b[s] = 0; // a casa de saida fica livre durante a captura
      const anda = (aqui, tomadas, cam) => {
        let seguiu = false;
        RAIO[aqui].forEach((raio) => {
          let i = 0;
          if (dama) while (i < raio.length && !b[raio[i]]) i++;
          const alvo = raio[i];
          if (alvo === undefined || b[alvo] * vez >= 0 || tomadas.includes(alvo)) return;
          for (let j = i + 1; j < raio.length && !b[raio[j]]; j++) {
            seguiu = true;
            anda(raio[j], tomadas.concat(alvo), cam.concat(raio[j]));
            if (!dama) break;
          }
        });
        if (!seguiu && tomadas.length) { caps.push({ cam, cap: tomadas }); max = Math.max(max, tomadas.length); }
      };
      anda(s, [], [s]);
      RAIO[s].forEach((raio, d) => {
        if (!dama && (vez === 1 ? d > 1 : d < 2)) return;
        for (const t of raio) { if (p[t]) break; simples.push({ cam: [s, t], cap: [] }); if (!dama) break; }
      });
    }
    if (!max) return simples;
    // Lei da maioria; caminhos com a mesma origem, destino e pecas tomadas sao o mesmo lance.
    const visto = new Set();
    return caps.filter((m) => {
      if (m.cap.length < max) return false;
      const k = m.cam[0] + '/' + m.cam[m.cam.length - 1] + '/' + m.cap.slice().sort((a, b) => a - b);
      return visto.has(k) ? false : visto.add(k);
    });
  }

  const nota = (m) => m.cam.map((s) => NOME[s]).join(m.cap.length ? 'x' : '-');
  const chave = (pos) => pos.p.join() + pos.vez;

  // Contagem oficial de empate (mesma regra do arbitro em web/rules.py).
  function fatos(p) {
    const f = { wp: 0, wk: 0, bp: 0, bk: 0 };
    for (const v of p) { if (v > 0) { f.wp++; if (v === 2) f.wk++; } else if (v < 0) { f.bp++; if (v === -2) f.bk++; } }
    return f;
  }
  const naGrande = (s) => RC[s][0] + RC[s][1] === 7;
  const damaNaGrande = (p, cor) => { const s = p.indexOf(2 * cor); return s >= 0 && naGrande(s); };
  const qtdGrande = (p) => p.reduce((n, v, s) => n + (v && naGrande(s) ? 1 : 0), 0);
  function contagem(pos, promo, cor) {
    const { p, km } = pos, { wp, wk, bp, bk } = fatos(p), prim = promo && (cor === 1 ? wk === 1 : bk === 1);
    const so = (fp, fk, fraco) => {
      if (fp <= 2 && fk >= 1) return [10, false, true, prim];
      if (fp === 3 && fk >= 1 && damaNaGrande(p, fraco) && qtdGrande(p) === 1) return [km[fraco] >= 10 ? 10 : 30, false, true, prim];
      if (fp >= 3 && fk === fp) return [30, false, false, false];
      return null;
    };
    let u = null;
    if (wk === 1 && wp === 1 && bk >= 1) u = so(bp, bk, 1);
    else if (bk === 1 && bp === 1 && wk >= 1) u = so(wp, wk, -1);
    if (u) return u;
    if (!bk || !wk) return null;
    const t = wp + bp;
    return t === 6 || t === 7 ? [120, false, false, false] : t === 4 || t === 5 ? [60, false, false, false] : [30, true, false, false];
  }

  function aplica(pos, m) {
    const p = pos.p.slice(), de = m.cam[0], ate = m.cam[m.cam.length - 1], v = p[de], dama = Math.abs(v) === 2;
    p[de] = 0; m.cap.forEach((s) => { p[s] = 0; });
    const promo = promove(ate, v); p[ate] = promo ? v * 2 : v;
    const n = { p, vez: -pos.vez, rel: 0, km: {} }, f = fatos(p);
    for (const cor of [1, -1]) {
      const [a, ak, b, bk] = cor === 1 ? [f.wp, f.wk, f.bp, f.bk] : [f.bp, f.bk, f.wp, f.wk];
      n.km[cor] = a === 1 && ak === 1 && b === 3 && bk >= 1 && damaNaGrande(p, cor) && qtdGrande(p) === 1 ? pos.km[cor] + 1 : 0;
    }
    const c = contagem(n, promo, pos.vez);
    if (c) {
      const [lim, resetPedra, permitePromo, prim] = c, tomou = m.cap.length, total = f.wp + f.bp;
      let zera = false;
      if (lim === 30 && (tomou || (!permitePromo && promo) || (resetPedra && !dama))) zera = true;
      else if (prim || (lim >= 60 && (tomou || promo))) zera = true;
      else if (lim === 10 && tomou && total <= 3 && total + tomou > 3) zera = true;
      n.rel = zera ? 0 : pos.rel + 1;
    }
    return n;
  }

  // historico: posicoes da partida, com a atual por ultimo. null = segue o jogo.
  function fim(historico) {
    const pos = historico[historico.length - 1];
    if (!lances(pos).length) return { vence: -pos.vez, motivo: pos.p.some((v) => v * pos.vez > 0) ? 'sem lances' : 'sem peças' };
    const k = chave(pos);
    if (historico.filter((x) => chave(x) === k).length >= 3) return { vence: 0, motivo: 'a posição se repetiu três vezes' };
    const c = contagem(pos, false, pos.vez);
    return c && pos.rel >= c[0] ? { vence: 0, motivo: 'contagem de lances sem progresso' } : null;
  }

  // Aceita 'c3xe5xg7', 'c3xg7', '22-17' e '22x15' (numeracao de 1 a 32).
  function acha(pos, txt) {
    const cs = txt.toLowerCase().split(/[-x:]/).map((t) => (/^\d+$/.test(t) ? +t - 1 : casa(t)));
    if (cs.length < 2 || cs.some((s) => !(s >= 0 && s < 32))) return null;
    const ls = lances(pos), igual = (m) => m.cam.join() === cs.join();
    return ls.find(igual) || ls.find((m) => m.cam[0] === cs[0] && m.cam[m.cam.length - 1] === cs[cs.length - 1]) || null;
  }

  function fen(pos) {
    const l = (cor) => pos.p.map((v, s) => (v * cor > 0 ? (Math.abs(v) === 2 ? 'K' : '') + (s + 1) : '')).filter(Boolean).join(',');
    return (pos.vez === 1 ? 'W' : 'B') + ':W' + l(1) + ':B' + l(-1);
  }
  function deFen(t) {
    const m = t.trim().replace(/[."\s]/g, '').match(/^([WB]):([WB])([^:]*):([WB])([^:]*)$/i);
    if (!m || m[2].toUpperCase() === m[4].toUpperCase()) return null;
    const pos = { p: Array(32).fill(0), vez: m[1].toUpperCase() === 'W' ? 1 : -1, rel: 0, km: { 1: 0, '-1': 0 } };
    for (const [cor, lista] of [[m[2], m[3]], [m[4], m[5]]]) for (const x of lista.split(',').filter(Boolean)) {
      const k = /^k/i.test(x), n = k ? x.slice(1) : x, s = /^\d+$/.test(n) ? +n - 1 : casa(n.toLowerCase());
      if (!(s >= 0 && s < 32) || pos.p[s]) return null;
      pos.p[s] = (cor.toUpperCase() === 'W' ? 1 : -1) * (k ? 2 : 1);
    }
    return pos.p.some((v) => v > 0) && pos.p.some((v) => v < 0) ? pos : null;
  }

  const R = { RC, SQ, NOME, inicial, lances, aplica, nota, fim, acha, fen, deFen, chave, casa, fatos, promove };
  if (typeof module !== 'undefined') module.exports = R; else raiz.Regras = R;
})(this);
