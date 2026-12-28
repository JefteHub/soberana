'use strict';
// Guia "Partidas" da análise: os lances jogados a partir da posição na tela, com a frequência e o resultado de cada um,
// e as partidas do banco que passaram por ela. Usa as partidas da Busca avançada (S.b.todas).
// Vale sempre a posição, por qualquer ordem de lances (posicoes.js).
const explorador = { cache: new Map() };
// Cada lance vira o seu índice na lista de lances possíveis, como no formato compacto das partidas.
function codigoAte(n) {
  let s = '';
  for (const x of caminho(n).slice(1)) { const i = Regras.lances(x.pai.pos).findIndex((m) => Regras.nota(m) === x.txt); if (i < 0) return null; s += String.fromCharCode(40 + i); }
  return s;
}
const RES = { 1: 'b', 2: 'p', 0: 'e' };
function contaLances(base, cod) {
  const k = base + '|' + cod;
  if (explorador.cache.has(k)) return explorador.cache.get(k);
  const por = new Map(), jogos = []; let total = { n: 0, b: 0, e: 0, p: 0 };
  for (const x of S.b.todas) {
    if ((x.c[11] || '') !== base || !x.c[12].startsWith(cod)) continue;
    const r = RES[x.c[5]]; jogos.push(x); total.n++; if (r) total[r]++;
    const prox = x.c[12][cod.length]; if (!prox) continue;
    const s = por.get(prox) || por.set(prox, { n: 0, b: 0, e: 0, p: 0 }).get(prox); s.n++; if (r) s[r]++;
  }
  const v = { total, por, jogos };
  if (explorador.cache.size > 400) explorador.cache.clear();
  explorador.cache.set(k, v); return v;
}
const chave = (pos) => Regras.fen(pos);
// A mesma posição por qualquer ordem de lances. Os índices dos lances valem para a posição, não para o caminho.
function contaPosicao(n) {
  const k = 'p|' + chave(n.pos); if (explorador.cache.has(k)) return explorador.cache.get(k);
  const por = new Map(), jogos = [], total = { n: 0, b: 0, e: 0, p: 0 };
  for (const [x, q] of posicoes.acha(n.pos)) {
    const r = RES[x.c[5]], prox = x.c[12][q]; jogos.push(x); total.n++; if (r) total[r]++;
    if (prox) { const s = por.get(prox) || por.set(prox, { n: 0, b: 0, e: 0, p: 0 }).get(prox); s.n++; if (r) s[r]++; }
  }
  const v = { total, por, jogos }; if (explorador.cache.size > 400) explorador.cache.clear(); explorador.cache.set(k, v); return v;
}
const pct = (a, t) => (t ? Math.round(100 * a / t) : 0);
function barraWdl(s) {
  const b = pct(s.b, s.n), p = pct(s.p, s.n), e = Math.max(0, 100 - b - p);
  return `<div class="wdl" title="Brancas ${b}% · Empate ${e}% · Pretas ${p}%"><i class="b" style="width:${b}%">${b >= 14 ? b + '%' : ''}</i><i class="e" style="width:${e}%">${e >= 14 ? e + '%' : ''}</i><i class="p" style="width:${p}%">${p >= 14 ? p + '%' : ''}</i></div>`;
}
const numero = (n) => n.toLocaleString('pt-BR');
function htmlExplorador(a) {
  if (!S.b?.todas) {
    if (!explorador.carregando) explorador.carregando = carregaBusca().then(() => { explorador.carregando = null; if (S.aba === 'analisar' && cfg.guia === 'banco') pinta(false); }).catch((x) => { explorador.carregando = null; avisa(String(x.message || x)); });
    return '<div class="cartao explorador"><p class="fraco">Carregando as partidas…</p></div>';
  }
  const n = a.atual, cod = codigoAte(n), pronto = posicoes.pronto();
  if (!pronto) posicoes.prepara().then(() => { if (S.aba === 'analisar' && cfg.guia === 'banco') pinta(false); }).catch((x) => avisa(String(x.message || x)));
  // Enquanto o índice não fica pronto, valem as partidas que chegaram aqui pelos mesmos lances.
  const { total, por, jogos } = pronto ? contaPosicao(n) : cod === null ? { total: { n: 0, b: 0, e: 0, p: 0 }, por: new Map(), jogos: [] } : contaLances(a.base || '', cod);
  const ls = Regras.lances(n.pos), linhas = [...por].map(([c, s]) => ({ t: ls[c.charCodeAt(0) - 40] ? Regras.nota(ls[c.charCodeAt(0) - 40]) : '?', s }));
  linhas.sort((x, y) => y.s.n - x.s.n);
  const topo = jogos.slice().sort((x, y) => ((+y.c[3] || 0) + (+y.c[4] || 0)) - ((+x.c[3] || 0) + (+x.c[4] || 0))).slice(0, 30);
  return `<div class="cartao explorador">
    <div class="ex-topo"><div><strong>${numero(total.n)} ${total.n === 1 ? 'partida' : 'partidas'}</strong><small>${pronto ? 'Em qualquer ordem de lances' : 'Juntando as outras ordens de lances…'}</small></div>${total.n ? '<button data-acao="ex-todas">Ver todas</button>' : ''}</div>
    ${total.n ? barraWdl(total) : ''}
    ${linhas.length ? `<table class="ex-lances"><thead><tr><th>Lance</th><th>Partidas</th><th>Resultado</th></tr></thead><tbody>${linhas.map(({ t, s }) => `<tr><td><button data-ex-lance="${esc(t)}">${esc(t)}</button></td><td>${numero(s.n)} <small>${pct(s.n, total.n)}%</small></td><td>${barraWdl(s)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="fraco">${total.n ? 'As partidas terminaram nesta posição.' : 'Nenhuma partida do banco chegou a esta posição.'}</p>`}
  </div>
  ${topo.length ? `<div class="cartao ex-partidas"><h3>Partidas mais fortes</h3><ul>${topo.map((x) => `<li><button data-ex-jogo="${esc(x.c[0])}"><span class="ex-nomes">${esc(x.c[1])} <small>${x.c[3] || ''}</small> × ${esc(x.c[2])} <small>${x.c[4] || ''}</small></span><b>${{ 1: '2-0', 2: '0-2', 0: '1-1' }[x.c[5]] || '*'}</b><small>${x.d ? new Date(x.d * 1000).getFullYear() : ''}</small></button></li>`).join('')}</ul></div>` : ''}`;
}
function cliqueExplorador(t) {
  const d = t.dataset;
  if (d.exLance) { const n = agora(), m = Regras.acha(n.pos, d.exLance); if (m) vai(joga(n, m)); return true; }
  if (d.exJogo) {
    const x = S.b.todas.find((y) => y.c[0] === d.exJogo); if (!x) return true;
    const a = arvoreDe(x), alvo = chave(S.a.arv.atual.pos);
    let m = a.raiz; for (const y of caminho(ultimo(a.raiz))) { m = y; if (chave(y.pos) === alvo) break; }
    abreAnalise(a); a.atual = m; pinta(); pensa(); return true;
  }
  return false;
}
