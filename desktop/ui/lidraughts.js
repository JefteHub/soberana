'use strict';
// Partidas públicas do Lidraughts, pedidas pelo apelido. Chegam aos poucos (cerca de 5 por segundo) e ficam guardadas
// neste computador, então o perfil e a busca também as usam sem internet. Um pedido por vez, como o site espera.
const lid = {
  url: 'https://lidraughts.org/api/', ativo: null, nomes: new Map(),
  valido: (nome) => /^[\w-]{2,30}$/.test(nome),
  para() { this.ativo?.abort(); },

  async pede(caminho, aceita, sinal) {
    let r;
    try { r = await fetch(this.url + caminho, { headers: { Accept: aceita }, signal: sinal, credentials: 'omit' }); }
    catch (e) { if (e.name === 'AbortError') throw e; throw Error('Sem conexão com o Lidraughts.'); }
    if (r.status === 404) throw Error('Este apelido não existe no Lidraughts.');
    if (r.status === 429) throw Error('O Lidraughts pediu uma pausa. Tente de novo em um minuto.');
    if (!r.ok) throw Error('O Lidraughts não respondeu agora. Tente mais tarde.');
    return r;
  },
  async jogador(nome, sinal) {
    const u = await (await this.pede('user/' + encodeURIComponent(nome), 'application/json', sinal)).json(), p = u.perfs?.brazilian;
    return { nome: u.username || nome, jogos: p?.games || 0, pontos: p?.games ? p.rating : 0, provisorio: !!p?.prov };
  },
  // O site não libera estas duas consultas para páginas, por isso passam pela casca do programa.
  async sugere(termo) {
    if (!/^[\w-]{3,30}$/.test(termo)) return [];
    const k = termo.toLowerCase();
    if (!this.nomes.has(k)) this.nomes.set(k, JSON.parse(await motor.invoke('lidraughts_nomes', { termo })).result.map((x) => x.name));
    return this.nomes.get(k);
  },
  melhores() {
    return this.topo ??= motor.invoke('lidraughts_melhores').then((t) => JSON.parse(t).users.map((u) => [u.username, u.perfs.brazilian.rating])).catch((e) => { this.topo = null; throw e; });
  },

  // Os 200 melhores em damas brasileiras, com país, título e número de partidas. A pessoa filtra na tela.
  gente() {
    return this.lista ??= (async () => {
      const l = await this.melhores(); let r;
      try { r = await fetch(this.url + 'users', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: l.map((x) => x[0]).join(','), credentials: 'omit', signal: AbortSignal.timeout(20000) }); } catch { throw Error('Sem conexão com o Lidraughts.'); }
      if (!r.ok) throw Error('O Lidraughts não respondeu agora. Tente mais tarde.');
      return (await r.json()).filter((u) => u.perfs?.brazilian?.games).map((u) => ({ nome: u.username, titulo: u.title || '', pais: u.profile?.country || '', pontos: u.perfs.brazilian.rating, jogos: u.perfs.brazilian.games }));
    })().catch((e) => { this.lista = null; throw e; });
  },

  linha(g) {
    if (g.variant !== 'brazilian' || g.status === 'noStart' || g.status === 'started' || !g.moves) return null;
    const p = g.initialFen ? Regras.deFen(g.initialFen) : Regras.inicial(), s = p && codifica(p, g.moves.split(' '));
    if (!s) return null;
    const { white: b, black: n } = g.players, limpa = (t) => String(t || 'Anônimo').replace(/[\t\n]/g, ' ');
    return ['L' + g.id, limpa(b.user?.name), limpa(n.user?.name), b.rating || '', n.rating || '', { white: 1, black: 2 }[g.winner] ?? 0,
      { resign: 'd', outoftime: 't', timeout: 't', draw: 'e', mate: 'm' }[g.status] || '', g.clock ? g.clock.initial + '+' + g.clock.increment : '', g.rated ? 1 : 0,
      Math.round(g.createdAt / 1000).toString(36), Math.round((g.lastMoveAt - g.createdAt) / 1000), Regras.fen(p) === Regras.fen(Regras.inicial()) ? '' : Regras.fen(p), s].join('\t');
  },
  async guarda(linhas) {
    const b = S.b, novas = linhas.map(lePartida).filter((x) => !b.idsL.has(x.c[0]));
    if (!novas.length) return;
    await bancoLocal.guarda('partidas', ...novas.map((x) => ({ id: x.c[0], l: x.c.join('\t') })));
    for (const x of novas) { b.idsL.add(x.c[0]); b.nomes.add(x.b); b.nomes.add(x.p); }
    b.minhas.unshift(...novas); juntaPartidas(); b.velha = true;
  },
  // Pede um trecho, da partida mais nova para a mais velha. `aoGuardar` recebe cada grupo já gravado.
  async trecho(nome, filtro, sinal, aoGuardar) {
    const r = await this.pede(`games/user/${encodeURIComponent(nome)}?perfType=brazilian&${filtro}`, 'application/x-ndjson', sinal);
    const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let resto = '', jogos = [], hora = Date.now();
    const solta = async () => { if (!jogos.length) return; const l = jogos; jogos = []; await this.guarda(l.map((g) => this.linha(g)).filter(Boolean)); aoGuardar(l); hora = Date.now(); };
    try {
      for (;;) {
        const { value, done } = await leitor.read(), partes = (resto + (value || (done ? '\n' : ''))).split('\n');
        resto = partes.pop();
        for (const t of partes) if (t.trim()) jogos.push(JSON.parse(t));
        if (done) break;
        if (Date.now() - hora > 1500) await solta();
      }
    } catch (e) {
      await solta(); // o que já chegou não se perde
      if (e.name === 'AbortError') throw e;
      throw Error('A conexão caiu. As partidas recebidas foram guardadas.');
    }
    await solta();
  },
  // Traz as partidas mais recentes até `quantas` (0 = todas). Na segunda vez, pede só o que falta.
  async traz(nome, quantas, avanca) {
    this.para();
    const c = this.ativo = new AbortController(), chave = 'lid.' + nome.toLowerCase();
    let m = dado(chave) || { n: 0 }; // n = quantas já vieram em sequência; novo e velho = datas das pontas; fim = chegou à primeira
    const total = quantas || Infinity;
    try {
      if (m.n) {
        // Enquanto este trecho não termina, as pontas antigas continuam valendo: uma queda aqui não deixa buraco.
        let n = 0, novo = 0, velho = 0;
        await this.trecho(nome, `since=${m.novo + 1}${quantas ? '&max=' + quantas : ''}`, c.signal, (l) => { novo ||= l[0].createdAt; velho = l.at(-1).createdAt; n += l.length; avanca(Math.min(n, total)); });
        if (n) { m = quantas && n >= quantas ? { n, novo, velho } : { ...m, n: m.n + n, novo }; dado(chave, m); }
      }
      if (!m.fim && m.n < total) {
        const antes = m.n, falta = total - m.n;
        await this.trecho(nome, [m.velho && 'until=' + (m.velho - 1), quantas && 'max=' + falta].filter(Boolean).join('&'), c.signal, (l) => {
          m.novo ||= l[0].createdAt; m.velho = l.at(-1).createdAt; m.n += l.length; dado(chave, m); avanca(m.n);
        });
        if (m.n - antes < falta) { m.fim = true; dado(chave, m); }
      }
    } finally { if (this.ativo === c) this.ativo = null; }
  },
};
