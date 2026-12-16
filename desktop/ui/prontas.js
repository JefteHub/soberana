'use strict';
// Análises guardadas por posição. Há dois conjuntos: as prontas, que vêm com o programa (analises.txt), e as daqui,
// feitas pela engine neste computador. Uma posição já analisada aparece na hora, por qualquer caminho que se chegue a ela.
// Linha: chave, profundidade, tempo (ms), e para cada lance sugerido a nota e os lances (no formato de partidas.js).
const ENGINE_ANALISE = 'p2'; // mude ao trocar a rede: as análises antigas deixam de valer
const guardadas = {
  prontas: new Map(), daqui: new Map(), limite: 20000,
  // Sem damas não há como repetir uma posição anterior, e depois de captura ou lance de pedra a contagem recomeça.
  // Nesses casos a posição basta. Nos outros, o histórico muda a nota e a chave leva o caminho inteiro.
  chave(arv, n) {
    const p = n.pos, zerada = !p.rel && !p.km[1] && !p.km[-1];
    const livre = !p.p.some((v) => Math.abs(v) === 2) || (zerada && (!n.pai || n.m.cap.length || Math.abs(n.pai.pos.p[n.m.cam[0]]) === 1));
    return livre ? Regras.fen(p) : [arv.base || '', ...caminho(n).slice(1).map((x) => x.txt)].join(' ');
  },
  escreve(chave, pos, a) {
    const l = [];
    for (const x of a.linhas) {
      let s = null; for (const k of [24, 12, 6, 1]) if ((s = codifica(pos, x.pv.slice(0, k)))) break;
      if (!s) return null;
      l.push(x.cp, s);
    }
    return [chave, a.linhas[0].d, Math.round(a.ms), ...l].join('\t');
  },
  le(linha, pos) {
    const [, d, ms, ...r] = linha.split('\t'), fen = Regras.fen(pos), linhas = [];
    for (let i = 0; i + 1 < r.length; i += 2) linhas.push({ cp: +r[i], d: +d, pv: decodifica(fen, r[i + 1]).lances.map(Regras.nota) });
    return linhas.length && linhas.every((x) => x.pv.length) ? { linhas, multi: linhas.length, ms: +ms } : null;
  },
  quantas: (linha) => (linha.split('\t').length - 3) / 2,
  // A mais funda que tenha as linhas pedidas. Sem nenhuma, a que tiver mais linhas, enquanto a engine calcula o resto.
  acha(arv, n, multi) {
    const k = this.chave(arv, n), l = [];
    if (this.prontas.has(k)) l.push([this.prontas.get(k), true]);
    for (let m = 1; m <= 5; m++) if (this.daqui.has(k + '|' + m)) l.push([this.daqui.get(k + '|' + m), false]);
    const nota = ([x]) => (this.quantas(x) >= multi ? 1e6 : 1e3 * this.quantas(x)) + +x.split('\t')[1];
    // As prontas usaram um processador só. O tempo delas conta pelo que este computador levaria para calcular o mesmo tanto:
    // num PC rápido a busca continua depois de mostrar a pronta; num PC lento, ela já basta.
    const tempo = ([x, pronta]) => (this.quantas(x) >= multi ? +x.split('\t')[2] * (pronta && cfg.nps ? 1.98e6 / cfg.nps : 1) : 0), ms = Math.max(0, ...l.map(tempo));
    for (const [x, pronta] of l.sort((a, b) => nota(b) - nota(a))) {
      const a = this.le(x, n.pos);
      if (a) return { ...a, linhas: a.linhas.slice(0, multi), multi: Math.min(a.multi, multi), ms: ms || a.ms, salva: pronta ? 'pronta' : 'daqui', t0: 0 };
    }
    return null;
  },
  // Como no Lichess, só vale guardar busca longa: antes disso a nota ainda muda muito. Vitória certa vale sempre.
  presta: (a) => a.linhas[0].d >= 20 || a.nos >= 3e6 || Math.abs(a.linhas[0].cp) > 19000,
  guarda(arv, n, a) {
    if (!this.presta(a)) return;
    const k = this.chave(arv, n), id = k + '|' + a.linhas.length, antes = this.daqui.get(id)?.split('\t'), d = a.linhas[0].d;
    if (antes && (+antes[1] > d || (+antes[1] === d && +antes[2] >= a.ms))) return;
    const l = this.escreve(k, n.pos, a); if (!l) return;
    this.daqui.set(id, l); this.pendentes.set(id, l);
    this.timer ??= setTimeout(() => this.grava(), 1500);
  },
  pendentes: new Map(),
  // Banco separado do de estudos: perder este arquivo nunca custa um estudo.
  banco() { return this.p ??= new Promise((ok, ruim) => { const r = indexedDB.open('soberana-analises', 1); r.onupgradeneeded = () => r.result.createObjectStore('a', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ruim(r.error); }); },
  async faz(modo, f) { const db = await this.banco(); return new Promise((ok, ruim) => { const x = db.transaction('a', modo), r = f(x.objectStore('a')); x.oncomplete = () => ok(r?.result); x.onerror = x.onabort = () => ruim(x.error); }); },
  async grava() {
    clearTimeout(this.timer); this.timer = null;
    const l = [...this.pendentes]; this.pendentes.clear(); if (!l.length) return;
    await this.faz('readwrite', (o) => { for (const [id, t] of l) o.put({ id, l: t, v: ENGINE_ANALISE, q: Date.now() }); }).catch(() => { for (const [id, t] of l) if (!this.pendentes.has(id)) this.pendentes.set(id, t); });
  },
  async abre() {
    const [texto, todas] = await Promise.all([fetch('analises.txt').then((r) => (r.ok ? r.text() : '')).catch(() => ''), this.faz('readonly', (o) => o.getAll()).catch(() => [])]);
    for (const l of texto.split('\n')) if (l) this.prontas.set(l.slice(0, l.indexOf('\t')), l);
    const valem = todas.filter((x) => x.l && x.v === ENGINE_ANALISE).sort((a, b) => b.q - a.q), fora = [...todas.filter((x) => x.v !== ENGINE_ANALISE), ...valem.splice(this.limite)];
    for (const x of valem) this.daqui.set(x.id, x.l);
    if (fora.length) this.faz('readwrite', (o) => { for (const x of fora) o.delete(x.id); }).catch(() => {});
    localStorage.removeItem('sob.analises.2.0'); // até 60 análises da versão 0.4, feitas com a rede anterior
  },
};
addEventListener('pagehide', () => guardadas.grava());
