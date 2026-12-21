'use strict';
// Erros típicos de um jogador: a engine passa pelas partidas da amostra e guarda os erros dos dois lados de cada uma.
// Na próxima vez só as partidas novas são analisadas.
const ERROS = {
  golpe: ['Caiu em golpe', 'O adversário entrega peça e recupera com lucro.'],
  peca: ['Perdeu peça', 'A resposta ganha peça sem precisar de sacrifício.'],
  dama: ['Deixou fazer dama', 'A resposta leva uma pedra até a dama ou vence.'],
  chance: ['Deixou passar um ganho', 'Havia um lance que ganhava peça, dama ou a partida.'],
  posicao: ['Piorou a posição', 'Sem perda imediata, mas a chance de pontuar caiu.'],
};
const FASES = ['Abertura', 'Meio-jogo', 'Final'];
const erros = {
  feitas: new Map(), rodando: null, ms: 100, amostra: 25,
  // As partidas jogadas aqui mudam de número com o tempo; a data e os lances não mudam.
  chave: (x) => 'jogo|' + (x.c[0][0] === 'M' ? x.c[9] + x.c[12] : x.c[0]),
  fase: (pos) => { const n = pecas(pos); return n >= 18 ? 0 : n > 8 ? 1 : 2; },
  abre() {
    return this.pronto ??= guardadas.faz('readonly', (o) => o.getAll(IDBKeyRange.bound('jogo|', 'jogo|￿'))).then((l) => { for (const x of l) if (x.v === ENGINE_ANALISE) this.feitas.set(x.id, x.r); }).catch(() => {});
  },
  tipo(a, n, melhor, resposta) {
    const eu = a.pos.vez, r = balanco(n.pos, resposta, -eu), bom = balanco(a.pos, melhor, eu);
    if (r.s > 0 || r.coroa > 0 || r.vence > 0) return sacrificio(n.pos, resposta, true) > 0 ? 'golpe' : r.s > 0 ? 'peca' : 'dama';
    return bom.vence > 0 || bom.s > 0 || bom.coroa > 0 ? 'chance' : 'posicao';
  },
  // null = interrompida. n: lances com escolha por cor e fase. e: erros. m: melhor chance que cada cor teve.
  async partida(x, passo) {
    const eu = this.rodando, arv = arvoreDe(x), L = caminho(ultimo(arv.raiz)), q = [], r = { n: { 1: [0, 0, 0], '-1': [0, 0, 0] }, e: [], m: { 1: 0, '-1': 0 } };
    const ve = async (n, ms) => {
      if (!Regras.lances(n.pos).length || (n === L.at(-1) && acabou(n))) return { cp: acabou(n).vence * 21000, pv: [], fixa: true };
      const a = guardadas.acha(arv, n, 1) || await fundo.busca(eu, posUci(arv, n), { ms });
      return a?.linhas[0] ? { cp: a.linhas[0].cp, pv: a.linhas[0].pv } : null;
    };
    for (const n of L) { const v = this.rodando?.para ? null : await ve(n, this.ms); if (!v) return null; q.push(v); passo?.(.7 * q.length / L.length); }
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], n = L[i], k = a.pos.vez, t = pecas(a.pos), pt = (v) => pontos(v.cp * k, t);
      r.m[k] = Math.max(r.m[k], pt(q[i - 1]));
      if (Regras.lances(a.pos).length < 2) continue;
      const f = this.fase(a.pos); r.n[k][f]++;
      const perda = () => (q[i - 1].pv[0] === n.txt ? 0 : pt(q[i - 1]) - pt(q[i]));
      if (perda() <= .1) continue;
      for (const j of [i - 1, i]) if (this.rodando?.para) return null; else if (!q[j].fixa && !q[j].certa) { const v = await ve(L[j], 6 * this.ms); if (!v) return null; q[j] = { ...v, certa: true }; }
      const p = perda(); if (p > .1) r.e.push([i, k, f, Math.round(100 * p), this.tipo(a, n, q[i - 1].pv, q[i].pv), q[i - 1].pv[0]]);
    }
    return r;
  },
  async analisa(lista, avanca) {
    const eu = this.rodando = { para: false }, falta = lista.filter((x) => !this.feitas.has(this.chave(x))), t0 = Date.now(); let i = 0, ok = true;
    for (const x of falta) {
      avanca(i, falta.length, i ? (Date.now() - t0) / i * (falta.length - i) : 0);
      const r = await this.partida(x, (f) => avanca(i + f, falta.length, i + f > .3 ? (Date.now() - t0) / (i + f) * (falta.length - i - f) : 0));
      if (!r || this.rodando !== eu) { ok = false; break; }
      const id = this.chave(x); this.feitas.set(id, r); i++;
      guardadas.faz('readwrite', (o) => { o.put({ id, r, v: ENGINE_ANALISE, q: Date.now() }); }).catch(() => {});
    }
    if (this.rodando === eu) this.rodando = null;
    fundo.descansa();
    return ok;
  },
  para() { fundo.para(this.rodando); },
};

// el: quadro da tela. lista: [{x, lado}] com lado 1 = brancas, 2 = pretas. abre(i, ply) mostra a partida i no lance.
function quadroErros(el, lista, nome, abre) {
  let tipo = '', mostra = 8;
  const cor = (lado) => (lado === 1 ? 1 : -1), vg = (n, c = 1) => n.toFixed(c).replace('.', ',');
  function desenha() {
    if (!el.isConnected) return;
    const alvo = lista.slice(0, erros.amostra), feitas = lista.map(({ x, lado }, i) => ({ x, lado, i, r: erros.feitas.get(erros.chave(x)) })).filter((j) => j.r);
    const falta = alvo.filter(({ x }) => !erros.feitas.has(erros.chave(x))).length, roda = !!erros.rodando;
    const topo = `<h2>Erros típicos</h2>${roda ? `<div class="linha"><p id="er-anda">Analisando…</p><button type="button" id="er-para">Parar</button></div><progress id="er-barra" max="1" value="0"></progress>`
      : `<div class="linha er-pede"><label>Analisar <select id="er-n" aria-label="Quantas partidas analisar">${[10, 25, 50, 100, 250].map((n) => `<option ${n === erros.amostra ? 'selected' : ''}>${n}</option>`).join('')}</select> partidas recentes</label>${falta ? `<button type="button" class="forte" id="er-vai">${feitas.length ? `Analisar mais ${falta}` : 'Encontrar erros'}</button>` : ''}</div>`}`;
    if (!feitas.length) {
      el.innerHTML = topo + `<p>A Soberana confere cada lance ${nome === 'Você' ? 'das suas partidas' : 'das partidas de ' + esc(nome)} e mostra que tipo de erro mais se repete, em que fase e em quais aberturas.</p>`;
    } else {
      const todos = [], n = [0, 0, 0], porAb = new Map(); let escapou = 0, ganhas = 0;
      for (const j of feitas) {
        const k = cor(j.lado), meus = j.r.e.filter((e) => e[1] === k);
        j.r.n[k].forEach((v, f) => { n[f] += v; });
        for (const e of meus) todos.push({ j, ply: e[0], fase: e[2], perda: e[3], tipo: e[4], melhor: e[5] });
        if (j.r.m[k] >= .9) { ganhas++; if (String(j.x.c[5]) !== String(j.lado)) escapou++; }
        const ab = aberturaDe(j.x); if (ab) { const a = porAb.get(ab) || [0, 0]; a[0]++; a[1] += meus.filter((e) => e[2] < 2).length; porAb.set(ab, a); }
      }
      const tipos = Object.keys(ERROS).map((t) => [t, todos.filter((e) => e.tipo === t).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
      const taxas = n.map((v, f) => (v >= 30 ? 100 * todos.filter((e) => e.fase === f).length / v : null)), maior = Math.max(...taxas, 1);
      const pior = [...porAb].filter(([, a]) => a[0] >= 3 && a[1]).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).slice(0, 3);
      const vistos = todos.filter((e) => !tipo || e.tipo === tipo).sort((a, b) => b.perda - a.perda);
      el.innerHTML = topo + `<div class="er-indices"><div><b>${vg(todos.length / feitas.length)}</b>erros por partida</div><div><b>${ganhas ? `${escapou} de ${ganhas}` : '–'}</b>posições ganhas não vencidas</div><div><b>${feitas.length}</b>${feitas.length === 1 ? 'partida analisada' : 'partidas analisadas'}</div></div>
        <div class="er-colunas"><div><h3>Que tipo de erro</h3>${tipos.map(([t, q]) => `<button type="button" data-er="${t}" aria-pressed="${tipo === t}" title="${ERROS[t][1]}"><span>${ERROS[t][0]}</span><i style="--p:${100 * q / tipos[0][1]}%"></i><b>${q}</b></button>`).join('') || '<p>Nenhum erro grande nesta amostra.</p>'}</div>
        <div><h3>Em que fase, a cada 100 lances</h3>${FASES.map((f, i) => `<div class="er-fase"><span>${f}</span><i style="--p:${taxas[i] === null ? 0 : 100 * taxas[i] / maior}%"></i><b>${taxas[i] === null ? '–' : vg(taxas[i])}</b></div>`).join('')}
        <h3>Aberturas com mais erros</h3>${pior.length ? pior.map(([a, [p, e]]) => `<div class="er-ab"><span>${esc(a)}</span><b>${vg(e / p)}</b><span>por partida, em ${p}</span></div>`).join('') : '<p>Faltam ao menos 3 partidas na mesma abertura.</p>'}</div></div>
        ${vistos.length ? `<h3>${tipo ? ERROS[tipo][0] : 'Os maiores erros'}</h3>${tipo ? `<p>${ERROS[tipo][1]}</p>` : ''}<div class="pf-mini">${vistos.slice(0, mostra).map((e, i) => {
          const L = caminho(ultimo(arvoreDe(e.j.x).raiz)), a = L[e.ply - 1];
          return `<button type="button" data-er-ver="${i}">${a.pai ? miniPerfil({ f: Regras.fen(a.pai.pos), u: a.txt }) : ''}<b>${numeroLance(e.j.x, e.ply - 1)} ${esc(L[e.ply].txt)}</b><span>Melhor: ${esc(e.melhor)}</span></button>`;
        }).join('')}</div>${vistos.length > mostra ? `<button type="button" id="er-mais">Mostrar mais</button>` : ''}` : ''}`;
      for (const b of $$('[data-er]', el)) b.onclick = () => { tipo = tipo === b.dataset.er ? '' : b.dataset.er; mostra = 8; desenha(); };
      for (const b of $$('[data-er-ver]', el)) b.onclick = () => { const e = vistos[+b.dataset.erVer]; abre(e.j.i, e.ply); };
      if ($('#er-mais')) $('#er-mais').onclick = () => { mostra += 12; desenha(); };
    }
    if ($('#er-n')) $('#er-n').onchange = (e) => { erros.amostra = +e.target.value; desenha(); };
    if ($('#er-para')) $('#er-para').onclick = () => erros.para();
    if ($('#er-vai')) $('#er-vai').onclick = async () => {
      if (!motor.ligado) return avisa('Espere a engine ligar.');
      erros.rodando = { para: false }; desenha();
      let ok, falha = ''; try { ok = await erros.analisa(alvo.map((j) => j.x), (i, t, ms) => {
        const p = $('#er-anda'); if (!p) return;
        p.textContent = `Analisando a partida ${Math.min(t, Math.floor(i) + 1)} de ${t}${ms ? `, faltam cerca de ${duracao(ms, 1)}` : ''}`; $('#er-barra').value = i / t;
      }); } catch (e) { erros.rodando = null; falha = String(e.message || e); }
      if (!ok) avisa(falha || 'Análise interrompida. As partidas já conferidas ficaram guardadas.');
      else if (S.aba !== 'perfil') avisa('Análise dos erros pronta no Perfil.');
      erros.redesenha?.();
    };
  }
  erros.redesenha = desenha; erros.abre().then(desenha); desenha();
}
