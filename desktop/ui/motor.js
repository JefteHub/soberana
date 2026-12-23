// Conversa com a engine (UCI). Uma busca por vez: pedir outra cancela a atual.
class Motor {
  // canal 0: a engine principal. canal 1: a do trabalho em segundo plano (fundo.js).
  constructor(canal = 0) { this.canal = canal; this.seq = 0; this.atual = null; this.ligado = false; this.ultimas = {}; this.sondas = []; this.filaSonda = Promise.resolve(); }

  async liga(aoCair, limite = 4) {
    const { invoke } = window.__TAURI__.core, { listen } = window.__TAURI__.event;
    this.invoke = invoke;
    if (!this.ouvindo) {
      this.ouvindo = true;
      await listen(this.canal ? 'engine-fundo' : 'engine', (e) => this.recebe(e.payload));
      await listen('engine-fim', (e) => {
        if (!this.ligado || e.payload !== this.pid) return;
        this.ligado = false;
        if (this.atual) this.termina(null);
        this.soltaSondas();
        aoCair();
      });
    }
    this.ligado = false;
    this.ultimas = {};
    this.soltaSondas();
    this.avisoBase = '';
    // A engine pode carregar só parte da pasta. Nunca use essa cobertura parcial.
    for (;;) {
      const [cpus, pid, previsto, aviso] = await invoke('engine_liga', { limite, canal: this.canal, versao: cfg.engine === 2 ? 2 : 3 });
      this.cpus = cpus; this.pid = pid; this.base = null;
      this.nome = 'Soberana';
      if (aviso) this.avisoBase = aviso;
      let prazo;
      const pronto = new Promise((ok, ruim) => {
        this.uciok = ok;
        prazo = setTimeout(() => ruim(new Error('A engine não respondeu.')), 15000);
      });
      try {
        await this.envia('tbinfo');
        await this.envia('uci');
        await pronto;
      } finally { clearTimeout(prazo); this.uciok = null; }
      if (this.base?.pieces === previsto && this.base.enabled === !!previsto &&
          (previsto <= 4 || this.base.format === 4)) break;
      if (previsto > 4) {
        this.avisoBase = 'A engine não abriu a base externa. Confira se a versão instalada aceita STB4.';
        limite = 4;
      } else if (previsto === 4) {
        this.avisoBase = 'A base de 4 peças não abriu. Confira a instalação da Soberana.';
        limite = 0;
      } else throw Error('A engine não confirmou o estado da base de finais.');
    }
    this.ligado = true;
  }

  async baixaVersao(versao, aoAvancar) {
    const solta = await window.__TAURI__.event.listen('atualizacao', (e) => aoAvancar(...e.payload));
    try { await window.__TAURI__.core.invoke('atualizacao_baixa', { versao }); } finally { solta?.(); }
  }
  instalaVersao() { return window.__TAURI__.core.invoke('atualizacao_instala'); }
  abreVersao(versao) { return window.__TAURI__.core.invoke('abre_versao', { versao }); }
  abreLink(nome) { return window.__TAURI__.core.invoke('abre_link', { nome }); }
  envia(t) { return this.invoke('engine_envia', { texto: t, canal: this.canal }); }
  async opcao(n, v) { if (this.ultimas[n] !== v) { this.ultimas[n] = v; await this.envia(`setoption name ${n} value ${v}`); } }

  recebe(l) {
    if (this.uciok && l.startsWith('id name ')) {
      this.nome = l.slice(8).trim().replace(/^(Soberana \d+)\.0$/, '$1') || 'Soberana';
      return;
    }
    if (this.uciok && l.startsWith('{')) {
      const info = JSON.parse(l);
      if ('pieces' in info) this.base = info;
      return;
    }
    if (l.startsWith('uciok')) return this.uciok && this.uciok();
    if (l.startsWith('{"result"')) { const ok = this.sondas.shift(); if (ok) ok(JSON.parse(l)); return; }
    const b = this.atual;
    if (!b) return;
    if (l.startsWith('bestmove')) return this.termina(l.split(/\s+/)[1]);
    if (!l.startsWith('info ') || !l.includes(' pv ')) return;
    const [cab, pv] = l.split(' pv '), t = cab.split(' '), v = (k) => +t[t.indexOf(k) + 1], i = t.indexOf('score');
    if (i < 0 || t.includes('lowerbound') || t.includes('upperbound')) return;
    const x = +t[i + 2], cp = t[i + 1] === 'mate' ? (x > 0 ? 21000 - 2 * x : -21000 - 2 * x) : x;
    const k = t.includes('multipv') ? v('multipv') : 1, d = v('depth');
    b.linhas[k - 1] = { cp: cp * b.vez, d, pv: pv.trim().split(/\s+/) }; // nota sempre do ponto de vista das brancas
    b.nos = v('nodes'); b.nps = v('nps');
    if (b.aoInfo && !b.cancelada) b.aoInfo(b);
  }

  termina(m) { const b = this.atual; this.atual = null; b.melhor = m === 'none' || m === '(none)' ? null : m; b.resolve(); }

  // pos: {base: fen|null, lances: [notas], vez}. go: 'movetime 300', 'depth 5' ou '' (sem limite).
  // ms: para depois desse tempo. Com 'movetime' a engine desiste cedo quando so ha um lance, e a nota sai rasa.
  // Devolve null se outra busca tomou o lugar desta.
  async busca(pos, { go = '', ms = 0, multi = 1, aoInfo = null, limpa = false, base = 6 } = {}) {
    const id = ++this.seq;
    while (this.atual) {
      const b = this.atual;
      if (!b.cancelada) { b.cancelada = true; this.envia('stop'); }
      await b.fim;
    }
    if (id !== this.seq || !this.ligado) return null;
    const b = this.atual = { linhas: [], vez: pos.vez, aoInfo, t0: Date.now() };
    b.fim = new Promise((r) => { b.resolve = r; });
    await this.opcao('MultiPV', multi);
    await this.opcao('TablebaseProbeLimit', base); // os níveis mais fracos não usam a base grande
    await this.antes?.();
    if (limpa) await this.envia('ucinewgame');
    await this.envia(`position ${pos.base ? 'fen ' + pos.base : 'startpos'}${pos.lances.length ? ' moves ' + pos.lances.join(' ') : ''}`);
    await this.envia(('go ' + go).trim());
    if (b.cancelada) this.envia('stop'); // o cancelamento chegou antes do "go"
    const fim = ms && setTimeout(() => { if (this.atual === b && !b.cancelada) this.envia('stop'); }, ms);
    await b.fim; clearTimeout(fim);
    return b.cancelada || id !== this.seq ? null : b;
  }

  // Consulta direta à base de finais: só lê a base, sem busca, e funciona com a análise rodando.
  // pos no formato de Regras. Devolve {result: 'win'|'loss'|'draw'|'none', dtw} para quem joga, ou null.
  // Os pedidos saem em fila (o "kmoves" precisa ficar colado ao seu "tbprobe"), mas não esperam a resposta do anterior.
  sonda(pos) {
    let resposta = null;
    const enviado = this.filaSonda.then(async () => { [resposta] = await this.pedeSonda(pos); });
    this.filaSonda = enviado.catch(() => null);
    return enviado.then(() => resposta, () => null); // resposta é a promessa da linha da engine
  }
  async pedeSonda(pos) {
    if (!this.ligado) return [null];
    const b = [0, 0, 0, 0];
    pos.p.forEach((v, s) => { if (v) b[{ 1: 0, 2: 1, '-1': 2, '-2': 3 }[v]] += 2 ** s; });
    const km = [pos.km?.[1] || 0, pos.km?.[-1] || 0];
    // As respostas chegam na ordem dos pedidos. Uma resposta atrasada cai no pedido que já desistiu, sem bagunçar a fila.
    const r = new Promise((ok) => { const t = setTimeout(() => ok(null), 5000); this.sondas.push((x) => { clearTimeout(t); ok(x); }); });
    if (km[0] || km[1]) await this.envia(`kmoves ${km[0]} ${km[1]}`);
    await this.envia(`tbprobe ${b.join(' ')} ${pos.vez === 1 ? 0 : 1} ${pos.rel || 0}`);
    return [r]; // dentro de uma lista, para o await de quem envia não esperar a resposta
  }
  soltaSondas() { for (const ok of this.sondas.splice(0)) ok(null); }

  async desliga() { this.ligado = false; this.seq++; if (this.atual) this.termina(null); this.soltaSondas(); await this.invoke('engine_desliga', { canal: this.canal }); }
  async para() { this.seq++; if (this.atual && !this.atual.cancelada) { this.atual.cancelada = true; this.envia('stop'); } }
}

if (typeof module !== 'undefined') module.exports = Motor;
