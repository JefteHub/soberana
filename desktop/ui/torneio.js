'use strict';
// Torneios: guarda, prepara os sósias e joga as partidas na segunda engine (fundo.motor), com a pessoa em qualquer aba.
// As regras (chaves, suíço, desempate) ficam em torneio_regras.js e as telas em torneio_tela.js.
// Tipos de jogador: m mestre, s sósia do Lidraughts, e Soberana, eu a pessoa, p alguém de verdade (só se anota o resultado).
const Torneios = {
  l: [], ver: null, cria: null, passe: null, mesa: null, rodando: null, obra: '', erro: '', PLIES: 62,
  banco() { return this.p ??= new Promise((ok, ruim) => { const r = indexedDB.open('soberana-torneios', 1); r.onupgradeneeded = () => r.result.createObjectStore('torneios', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ruim(r.error); }); },
  async faz(modo, f) { const db = await this.banco(); return new Promise((ok, ruim) => { const x = db.transaction('torneios', modo), r = f(x.objectStore('torneios')); x.oncomplete = () => ok(r && r.result); x.onerror = x.onabort = () => ruim(x.error); }); },
  async abre() { this.l = (await this.faz('readonly', (o) => o.getAll()).catch(() => [])).sort((a, b) => b.criado - a.criado); },
  guarda(t) { return this.faz('readwrite', (o) => { o.put(t); }).catch(() => avisa('Não consegui guardar o torneio.')); },
  async apaga(t) { if (this.rodando === t) this.para(); this.l = this.l.filter((x) => x !== t); this.ver = null; await this.faz('readwrite', (o) => { o.delete(t.id); }); },

  // ---------- jogadores ----------
  jogador: (t, id) => t.jog.find((x) => x.id === id),
  nome: (p) => (p.tipo === 'eu' ? nomeMeu() : p.tipo === 'e' ? (NIVEIS[p.nivel].go ? `Soberana, nível ${NIVEIS[p.nivel].n}` : 'Soberana') : p.nome),
  noPdn: (p) => (p.tipo === 'eu' ? 'Você' : p.tipo === 'e' ? `Soberana (${nomeNivel(p.nivel)})` : p.tipo === 'p' ? p.nome : `Sósia de ${p.nome} (${nomeNivel(p.nivel)})`),
  rosto: (p) => (p.tipo === 'e' ? ROSTO : pedraSosia(Torneios.nome(p))),
  humano: (p) => p.tipo === 'eu' || p.tipo === 'p',
  daEngine(t, x) { return !this.humano(this.jogador(t, x.b)) && !this.humano(this.jogador(t, x.p)); },
  nomeLado(t, l) { return !l ? '' : l[0] === 't' ? t.times[+l.slice(1)].nome : this.nome(this.jogador(t, l)); },
  idSosia: (p) => (p.tipo === 'm' ? 'mestre:' + p.nome.toLowerCase() : p.quem),
  // O lado como o Autojogo entende: { sosia, nivel, jeito }.
  async lado(p) {
    if (p.tipo === 'e' || this.humano(p)) return { p, sosia: null, nivel: p.nivel, jeito: p.jeito || 'n' };
    const id = this.idSosia(p); let f = sosias.acha(id);
    if (!f && p.tipo === 'm') { this.obra = `Estudando as partidas de ${p.nome}`; this.pinta(); f = await sosias.preparaMestre(p.nome); this.obra = ''; }
    if (!f) throw Error(`O sósia de ${p.nome} não está mais neste computador. Crie de novo em Jogar, Personalizar.`);
    return { p, sosia: f, nivel: p.nivel, jeito: 'n' };
  },

  // ---------- andamento ----------
  anda(t) { return this.rodando === t; },
  liga(t) {
    if (this.rodando && this.rodando !== t) this.para();
    if (this.rodando === t) return; this.rodando = t; this.erro = ''; this.roda(t, this.passe = {});
  },
  para() { const m = this.mesa; this.passe = null; this.rodando = null; if (m) { if (m.relogio) m.relogio.desde = 0; m.pensando = false; this.salvaMeio(m); this.guarda(m.torneio.t); } if (fundo.motor.atual && !fundo.revisoes.size) fundo.motor.para(); fundo.descansa(); this.pinta(); },
  async roda(t, passe) {
    const vale = () => this.passe === passe;
    try {
      while (vale()) {
        const v = TR.proximo(t, (x) => this.daEngine(t, x)); if (!v) break;
        if (!await this.joga(t, v, vale)) break;
      }
    } catch (e) { if (vale()) this.erro = String(e.message || e); }
    if (!vale()) return;
    this.passe = this.rodando = null; if (!this.assiste()) this.mesa = null; fundo.descansa(); this.pinta();
    if (S.aba !== 'torneios') avisa(this.erro || (t.fim ? `${t.nome}: ${t.campeao ? this.nomeLado(t, t.campeao) + ' é campeão' : 'terminou empatado'}.` : `${t.nome}: agora é a sua vez de jogar.`));
  },
  assiste: () => S.aba === 'torneios' && !!S.t,
  // Os lances de abertura desta partida. O par de partidas com cores trocadas usa a mesma.
  abertura(t, c, x) {
    if (t.abertura === 'n' && !x.des) return null;
    c.ab ||= {}; if (c.ab[x.par]) return c.ab[x.par];
    const l = t.abertura !== 'n' && t.abertura !== 't' ? linhasDe(t.abertura) : []; // desempate sempre com abertura sorteada
    if (l.length) return c.ab[x.par] = { nome: t.abertura, l: sorteiaDe(l) };
    const s = sorteiaTablita(); return c.ab[x.par] = { nome: s.nome, l: s.lances };
  },
  // Desempate com metade do tempo, como nas partidas rápidas de um torneio.
  ritmo(t, x) { const r = t.ritmo, k = x.des ? 2 : 1; return r.min ? { min: Math.max(1, r.min / k), inc: Math.round(r.inc / k) } : { seg: Math.max(1, r.seg / k) }; },
  monta(t, { c, i, x }, lados) {
    const arv = arvore(), r = this.ritmo(t, x), ab = this.abertura(t, c, x); let n = arv.raiz;
    for (const s of x.parcial?.l || ab?.l || []) { const m = Regras.acha(n.pos, s); if (!m) break; n = joga(n, m); }
    const ms = r.min * 60000; arv.atual = n;
    return { arv, ponta: n, eu: 0, auto: lados, fim: null, pensando: false, segundos: r.seg, abertura: ab?.nome, relogio: r.min ? { 1: x.parcial?.ms?.[0] ?? ms, '-1': x.parcial?.ms?.[1] ?? ms, iniciou: { 1: true, '-1': true }, inc: r.inc * 1000, desde: 0 } : null, ritmo: r, torneio: { t, c, i, x } };
  },
  salvaMeio(j) { if (j.fim) return; const x = j.torneio.x; x.parcial = { l: caminho(j.ponta).slice(1).map((n) => n.txt), ...(j.relogio && { ms: [j.relogio[1], j.relogio[-1]] }) }; },
  // Uma partida entre duas engines. A busca é sempre com o mesmo número de processadores, então assistir ou não assistir não muda a força.
  async joga(t, v, vale) {
    const { x } = v, L = { 1: await this.lado(this.jogador(t, x.b)), '-1': await this.lado(this.jogador(t, x.p)) }; if (!vale()) return false;
    const via = this.assiste() && !!S.t.segue && S.t.torneio.t === t, j = this.mesa = this.monta(t, v, L); let salvo = Date.now(), quando = 0;
    if (via) { S.t = j; j.segue = true; } this.pinta(); if (via && !x.parcial) { this.apresenta(j); await espera(2600); }
    if (!vale()) return false;
    for (let falhas = 0; ;) {
      const n = j.ponta, f = acabou(n); if (f) { j.fim = f; break; }
      const ls = Regras.lances(n.pos), cor = n.pos.vez, r = j.relogio; let m = ls[0];
      if (ls.length > 1) {
        await this.livre(vale); if (!vale()) return false; await fundo.liga(); if (!vale()) return false;
        fundo.motor.antes = async () => { await fundo.motor.opcao('Threads', Math.max(1, cfg.threads >> 1)); await fundo.motor.opcao('Hash', Math.min(128, cfg.hash)); };
        const resta = r?.[cor], t0 = Date.now(); if (r) r.desde = t0; j.pensando = true; this.vez(j);
        m = await this.pensa(j, n, ls); j.pensando = false; if (r) r.desde = 0; if (!vale()) return false;
        if (!m) { if (r) r[cor] = resta; if (!fundo.motor.ligado && ++falhas > 3) throw Error('A engine não respondeu. Tente continuar o torneio.'); await espera(60); continue; } // outra partida ou revisão precisou da engine
        falhas = 0; if (r) { r[cor] = resta - (Date.now() - t0); if (r[cor] <= 0) { r[cor] = 0; j.fim = { vence: -cor, motivo: 'tempo esgotado' }; break; } r[cor] += r.inc; }
      }
      // Com alguém assistindo, cada lance fica um pouco na tela. O relógio não anda nessa pausa.
      if (this.assiste() && S.t === j) await espera(Math.max(0, Autojogo.pausa() - (Date.now() - quando))); if (!vale()) return false; quando = Date.now();
      const naPonta = j.arv.atual === n, novo = j.ponta = joga(n, m); if (n.cp !== undefined) novo.cp = n.cp;
      if (naPonta && this.assiste() && S.t === j) await vai(novo); else if (naPonta) j.arv.atual = novo;
      this.vez(j); if (Date.now() - salvo > 15000) { salvo = Date.now(); this.salvaMeio(j); this.guarda(t); }
    }
    this.anota(j, j.fim); if (this.assiste() && S.t === j) await espera(3500); return true;
  },
  async pensa(j, n, ls) {
    const d = j.auto[n.pos.vez]; j.sosia = d.sosia; j.nivel = d.nivel;
    if (d.sosia) { const r = await lanceSosia(j, n, ls, fundo.motor); return r && r.m; }
    return lanceSoberana(j, n, ls, d, fundo.motor);
  },
  // A partida da pessoa, a revisão e a troca de base passam na frente.
  async livre(vale) { while (vale() && (fundo.partida() || trocandoBase || ligando || fundo.revisoes.size || erros.rodando)) await espera(120); },
  anota(j, f) {
    const { t, c, i, x } = j.torneio, res = f.vence, a = this.jogador(t, x.b), b = this.jogador(t, x.p), h = new Date(), r = j.ritmo;
    Object.assign(j.arv.cab, { Event: t.nome.replace(/["\]]/g, "'"), Date: `${h.getFullYear()}.${String(h.getMonth() + 1).padStart(2, '0')}.${String(h.getDate()).padStart(2, '0')}`, Round: String(c.rod + 1), White: this.noPdn(a), Black: this.noPdn(b), Result: res === 1 ? '2-0' : res ? '0-2' : '1-1', ...(r?.min && { TimeControl: `${r.min * 60}+${r.inc}` }), ...(f.motivo === 'tempo esgotado' && { Termination: 'time forfeit' }) });
    delete x.parcial; x.t = pdn(j.arv); x.motivo = f.motivo; x.ab = nomeAbertura(caminho(ultimo(j.arv.raiz)).slice(1).map((n) => n.txt).join(' ')) || j.abertura || ''; TR.anota(t, c, i, res); j.arv.cab.Round = String(c.rod + 1);
    this.guarda(t); this.pinta();
  },
  // Resultado de uma partida jogada fora do programa.
  anotaFora(t, c, i, r) { c.jogos[i].motivo = 'resultado anotado'; TR.anota(t, c, i, r); this.guarda(t); this.pinta(); },
  // A partida da pessoa acontece na aba Jogar, com o ritmo e a abertura do torneio.
  async minha(t, c, i) {
    if (S.j && S.j.eu && !S.j.fim && !S.j.montando && S.j.arv.raiz.filhos.length) return avisa('Termine antes a partida que está na aba Jogar.');
    const x = c.jogos[i], eu = this.jogador(t, x.b).tipo === 'eu' ? 1 : -1, rival = await this.lado(this.jogador(t, eu === 1 ? x.p : x.b)); this.pinta();
    const j = this.monta(t, { c, i, x }, null); motor.para(); if (j.relogio) j.relogio.iniciou = {};
    S.j = Object.assign(j, { auto: undefined, eu, nivel: rival.nivel, sosia: rival.sosia, ajuda: false }); cfg.virado = eu === -1; S.vivo = S.dica = null;
    troca('jogar'); if (j.ponta.pos.vez !== eu) vezDaEngine();
  },
  minhaVez(t) { return t.jog.some((p) => p.tipo === 'eu') ? TR.proximo(t, (x) => [x.b, x.p].some((k) => this.jogador(t, k).tipo === 'eu') && ![x.b, x.p].some((k) => this.jogador(t, k).tipo === 'p')) : null; },
  fechaMinha(j, f) { this.anota(j, f); },

  // ---------- criar ----------
  novo(o = {}) {
    return { nome: '', formato: 'chave', equipes: false, jog: [], times: [], jogosPor: 2, voltas: 1, rodadas: 5, grupos: 2, passam: 2, terceiro: false, sorteia: true, desempata: true, ritmo: { seg: 2 }, abertura: 'n', nivel: 6, ...o };
  },
  comeca(o) { return this.adota(this.prepara(o)); },
  prepara(o) {
    const t = { ...structuredClone(o), id: novoId(), criado: Date.now(), semente: 1 + Math.floor(Math.random() * 2e9), nome: o.nome.trim() || this.nomePadrao(o) }; delete t.nivel;
    t.jog = t.jog.map((p, i) => ({ ...p, id: 'j' + i })); if (!t.equipes) t.times = [];
    return TR.comeca(t);
  },
  adota(t) {
    this.l.unshift(t); this.guarda(t); this.cria = null; this.ver = t; this.guia = null; return t;
  },
  nomePadrao(o) { return o.formato === 'duelo' && !o.equipes && o.jog.length === 2 ? o.jog.map((p) => this.nome(p)).join(' × ') : o.formato === 'duelo' && o.equipes ? o.times.map((x) => x.nome).join(' × ') : 'Torneio'; },
  // Quanto demora, em minutos: { min, ate }. Com relógio, só dá para dizer o máximo.
  duracao(t, jogos = TR.total(t)) {
    if (t.ritmo.min) return { min: jogos * 2 * (t.ritmo.min + t.ritmo.inc * this.PLIES / 120), ate: true };
    const s = t.jog.map((p) => (NIVEIS[p.nivel].go ? Math.min(t.ritmo.seg, NIVEIS[p.nivel].ms / 1000) : t.ritmo.seg)), m = s.reduce((a, b) => a + b, 0) / (s.length || 1); return { min: jogos * this.PLIES * (m + .05) / 60 };
  },
  // Relógios da mesa ao vivo e do quadro ao vivo na página do torneio.
  vez(j) { if (this.assiste() && S.t === j) pintaLados(); pintaAoVivo(); },
  tique() { const j = Torneios.mesa; if (!j?.relogio || !j.relogio.desde || S.aba !== 'torneios') return; for (const c of [1, -1]) for (const e of $$(`[data-relogio="${c}"]`)) { const x = textoTempo(restante(j, c)); if (e.textContent !== x) e.textContent = x; } },
  pinta() { if (S.aba === 'torneios' && !(this.cria && !S.t)) pinta(); else marcaTorneio(); },
};
addEventListener('load', () => setInterval(Torneios.tique, 200));
