// Conversa com a engine (UCI). Uma busca por vez: pedir outra cancela a atual.
class Motor {
  constructor() { this.seq = 0; this.atual = null; this.ligado = false; this.ultimas = {}; }

  async liga(aoCair) {
    const { invoke } = window.__TAURI__.core, { listen } = window.__TAURI__.event;
    this.invoke = invoke;
    if (!this.ouvindo) {
      this.ouvindo = true;
      await listen('engine', (e) => this.recebe(e.payload));
      await listen('engine-fim', () => {
        if (!this.ligado) return;
        this.ligado = false;
        if (this.atual) this.termina(null);
        aoCair();
      });
    }
    this.ligado = false;
    this.ultimas = {};
    this.cpus = await invoke('engine_liga');
    const pronto = new Promise((ok, ruim) => { this.uciok = ok; setTimeout(() => ruim(new Error('A engine não respondeu.')), 15000); });
    await this.envia('uci');
    await pronto;
    this.ligado = true;
  }

  abreLink(nome) { return window.__TAURI__.core.invoke('abre_link', { nome }); }
  envia(t) { return this.invoke('engine_envia', { texto: t }); }
  async opcao(n, v) { if (this.ultimas[n] !== v) { this.ultimas[n] = v; await this.envia(`setoption name ${n} value ${v}`); } }

  recebe(l) {
    if (l.startsWith('uciok')) return this.uciok && this.uciok();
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
  async busca(pos, { go = '', ms = 0, multi = 1, aoInfo = null, limpa = false } = {}) {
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
    if (limpa) await this.envia('ucinewgame');
    await this.envia(`position ${pos.base ? 'fen ' + pos.base : 'startpos'}${pos.lances.length ? ' moves ' + pos.lances.join(' ') : ''}`);
    await this.envia(('go ' + go).trim());
    if (b.cancelada) this.envia('stop'); // o cancelamento chegou antes do "go"
    const fim = ms && setTimeout(() => { if (this.atual === b && !b.cancelada) this.envia('stop'); }, ms);
    await b.fim; clearTimeout(fim);
    return b.cancelada || id !== this.seq ? null : b;
  }

  async para() { this.seq++; if (this.atual && !this.atual.cancelada) { this.atual.cancelada = true; this.envia('stop'); } }
}

if (typeof module !== 'undefined') module.exports = Motor;
