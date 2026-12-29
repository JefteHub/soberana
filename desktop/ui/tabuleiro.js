// Tabuleiro em SVG: pecas, arraste, clique, animacao e setas.
class Tabuleiro {
  constructor(svg, { lances, aoJogar, aoBloquear, aoPintar, aoDesenhar }) {
    Object.assign(this, { svg, lances, aoJogar, aoBloquear, aoPintar, aoDesenhar });
    this.fixas = false; this.traco = null; // desenhos que ficam guardados; pintura contínua no editor
    this.virado = false; this.pos = null; this.sel = null; this.ultimo = null;
    this.setas = []; this.minhas = []; this.rascunho = null; this.obriga = true; this.anim = 0;
    let h = '<g id="casas">';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) h += `<rect x="${c * 100}" y="${r * 100}" width="100" height="100" class="${(r + c) % 2 ? 'e' : 'c'}"/>`;
    svg.innerHTML = h + '</g><g id="coords"></g><g id="marcas"></g><g id="pecas"></g><g id="setas" pointer-events="none"></g><g id="selos" pointer-events="none"></g>';
    this.g = Object.fromEntries(['coords', 'marcas', 'pecas', 'setas', 'selos'].map((k) => [k, svg.querySelector('#' + k)]));
    svg.addEventListener('contextmenu', (e) => e.preventDefault());
    svg.addEventListener('pointerdown', (e) => this.desce(e));
    svg.addEventListener('pointermove', (e) => this.move(e));
    svg.addEventListener('pointerup', (e) => this.sobe(e));
    svg.addEventListener('pointercancel', () => { this.arrasta = this.rascunho = this.traco = null; this.pinta(); });
  }

  xy(s) { const [r, c] = Regras.RC[s]; return this.virado ? [750 - c * 100, 750 - r * 100] : [c * 100 + 50, r * 100 + 50]; }
  ponto(e) { const b = this.svg.getBoundingClientRect(); return [(e.clientX - b.left) * 800 / b.width, (e.clientY - b.top) * 800 / b.height]; }
  casaEm([x, y]) {
    let c = Math.floor(x / 100), r = Math.floor(y / 100);
    if (this.virado) { c = 7 - c; r = 7 - r; }
    return r >= 0 && r < 8 && c >= 0 && c < 8 ? Regras.SQ[r][c] : -1;
  }

  // O desenho depende do estilo escolhido nos ajustes (aparencia.js).
  static peca(v) { return desenhaPeca(v); }

  mostra(pos, ultimo = null, animando = false, cl = null) { this.cl = ultimo && cl; this.anim++; this.animando = animando; this.pos = pos; this.ultimo = ultimo; this.sel = null; this.arrasta = null; this.minhas = []; this.rascunho = null; this.pinta(); }

  // Mostra o lance saindo de "antes" e termina em "depois".
  async anima(antes, m, depois, cl = null) {
    this.mostra(antes, cl ? m : null, true, cl);
    const id = this.anim, el = this.g.pecas.querySelector(`[data-s="${m.cam[0]}"]`);
    if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.g.pecas.append(el);
      const ms = m.cam.length > 2 ? 190 : 150;
      const q = m.cam.map((s) => { const [x, y] = this.xy(s); return { transform: `translate(${x}px,${y}px)`, easing: 'ease-in-out' }; });
      const a = el.animate(q, { duration: ms * (m.cam.length - 1), fill: 'forwards' });
      await Promise.race([a.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms * m.cam.length + 250))]);
    }
    if (id === this.anim) { this.mostra(depois, m, false, cl); return true; }
    return false;
  }

  pinta() {
    const { pos, sel } = this; if (!pos) return;
    let h = '';
    for (let s = 0; s < 32; s++) { const [x, y] = this.xy(s); h += `<text class="coord" x="${x + 46}" y="${y - 37}" text-anchor="end">${coordDe(s)}</text>`; }
    this.g.coords.innerHTML = h;
    const q = (s, k) => { const [x, y] = this.xy(s); return `<rect class="${k}" x="${x - 50}" y="${y - 50}" width="100" height="100"/>`; };
    h = this.ultimo ? [this.ultimo.cam[0], this.ultimo.cam[this.ultimo.cam.length - 1]].map((s) => q(s, 'ult ' + (this.cl || ''))).join('') : '';
    const ls = this.animando ? [] : this.lances();
    if (sel) {
      h += q(sel.cam[sel.cam.length - 1], 'sel');
      for (const s of this.alvos()) { const [x, y] = this.xy(s); h += `<circle class="alvo" cx="${x}" cy="${y}" r="17"/>`; }
    } else if (this.obriga && ls.length && ls[0].cap.length) {
      for (const s of new Set(ls.map((m) => m.cam[0]))) { const [x, y] = this.xy(s); h += `<circle class="obriga" cx="${x}" cy="${y}" r="45"/>`; }
    }
    this.g.marcas.innerHTML = h;
    h = '';
    pos.p.forEach((v, s) => {
      if (!v) return;
      const [x, y] = this.xy(sel && sel.cam[0] === s ? sel.cam[sel.cam.length - 1] : s);
      h += `<g class="peca" opacity="${sel?.cap?.includes(s) ? .32 : 1}" data-s="${s}" style="transform:translate(${x}px,${y}px)">${Tabuleiro.peca(v)}</g>`;
    });
    this.g.pecas.innerHTML = h;
    this.pintaSelo();
    this.pintaSetas();
  }
  // Símbolo da revisão no canto da casa de chegada. Aparece junto com o lance, antes de a peça terminar de andar.
  pintaSelo() {
    // Preserva o nó entre repinturas para não reiniciar a animação.
    const novo = this.ultimo !== this.seloLance || this.cl !== this.seloClasse;
    if (!novo && this.seloVirado === this.virado) return;
    this.seloLance = this.ultimo;
    this.seloClasse = this.cl;
    this.seloVirado = this.virado;
    let h = '';
    if (this.cl && this.ultimo) {
      const brilho = novo && this.cl === 'b';
      const [x, y] = this.xy(this.ultimo.cam.at(-1));
      h = `<g pointer-events="none" transform="translate(${Math.min(x+40,778)} ${Math.max(y-40,22)})">${brilho ? '<circle class="onda-brilhante" r="20" fill="none" stroke="#53e0d8" stroke-width="3"/>' : ''}<g class="${brilho ? 'entra-brilhante' : ''}">${desenhoSelo(this.cl)}</g></g>`;
    }
    this.g.selos.innerHTML = h;
  }
  // O veredito chegou depois do lance: troca só o símbolo e a cor das casas, sem mexer nas peças.
  marcaLance(cl) {
    if (!this.ultimo) return;
    this.cl = cl;
    for (const e of this.g.marcas.querySelectorAll('.ult')) e.setAttribute('class', 'ult ' + (cl || ''));
    this.pintaSelo();
  }

  // cam: casas do caminho; larg e cor definem a importancia.
  seta({ cam, motor = false, cor = '#1C5FC4', larg = 20, op = .85 }) {
    const p = cam.map((s) => this.xy(s));
    if (p.length < 2) return `<circle cx="${p[0][0]}" cy="${p[0][1]}" r="43" fill="none" stroke="${cor}" stroke-width="7" opacity="${op}"/>`;
    const [ax, ay] = p[p.length - 2], [bx, by] = p[p.length - 1], d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d;
    const t = larg * (motor ? 3.05 : 2.1), fx = bx - ux * t, fy = by - uy * t, w = larg * (motor ? 2.1 : 1.35), [ox, oy] = p[0], d0 = Math.hypot(p[1][0] - ox, p[1][1] - oy);
    const ini = motor ? p[0] : [ox + (p[1][0] - ox) / d0 * 26, oy + (p[1][1] - oy) / d0 * 26], meio = p.slice(1, -1);
    return `<g opacity="${op}"><polyline stroke-linecap="${motor ? 'round' : 'butt'}" points="${[ini, ...meio, [fx + ux, fy + uy]].join(' ')}" fill="none" stroke="${cor}" stroke-width="${larg}" stroke-linejoin="round"/><polygon points="${bx},${by} ${fx - uy * w},${fy + ux * w} ${fx + uy * w},${fy - ux * w}" fill="${cor}"/></g>`;
  }
  pintaSetas() { this.g.setas.innerHTML = [...this.setas].reverse().concat(this.minhas, this.rascunho || []).map((x) => this.seta(x)).join(''); }

  candidatos() { const { cam } = this.sel; return this.lances().filter((m) => cam.every((s, i) => m.cam[i] === s)); }
  // Proximos passos, mais as casas finais que nao deixam duvida.
  alvos() {
    const c = this.candidatos(), n = this.sel.cam.length, r = new Set(c.map((m) => m.cam[n]).filter((s) => s !== undefined)), fins = {};
    c.forEach((m) => { const f = m.cam[m.cam.length - 1]; fins[f] = (fins[f] || 0) + 1; });
    for (const f in fins) if (fins[f] === 1) r.add(+f);
    return r;
  }
  tenta(s) {
    if (!this.sel || !this.alvos().has(s)) return false;
    const c = this.candidatos(), cam = this.sel.cam.concat(s);
    const passo = c.filter((m) => cam.every((x, i) => m.cam[i] === x)), fim = c.filter((m) => m.cam[m.cam.length - 1] === s);
    const pronto = passo.find((m) => m.cam.length === cam.length) || (!passo.length && fim.length === 1 && fim[0]) || (fim.length === 1 && passo.length === 1 && passo[0]);
    const livre = this.sel.cam.length > 1 || this.arrasta?.mexeu;
    if (pronto && (pronto.cam.length === cam.length || pronto.cam[pronto.cam.length - 1] === s)) { this.sel = null; this.arrasta = null; this.aoJogar(pronto, livre); return true; }
    if (passo.length) { this.sel = { cam, cap: passo[0].cap.slice(0, cam.length - 1) }; this.arrasta = null; this.pinta(); return true; }
    return false;
  }

  desce(e) {
    const p = this.ponto(e), s = this.casaEm(p);
    this.svg.setPointerCapture(e.pointerId);
    if (e.button === 2) { // seta propria: acompanha o mouse ate soltar
      const cor = e.shiftKey ? '#D6336C' : e.ctrlKey ? '#2B8A3E' : e.altKey ? '#1C5FC4' : '#E8730C';
      this.rascunho = s < 0 ? null : { cam: [s], cor, larg: 16, op: .75 }; return this.pintaSetas();
    }
    if (e.button !== 0) return;
    if (this.minhas.length && !this.fixas) { this.minhas = []; this.pintaSetas(); }
    // A posição só muda ao completar o lance. O disco ainda pertence à origem.
    if (this.sel?.cam.length > 1) {
      if (s !== this.sel.cam.at(-1)) return this.tenta(s);
      return this.iniciaArraste(this.sel.cam[0], p, false);
    }
    if (s < 0) { this.sel = null; return this.pinta(); }
    if (this.aoPintar && this.aoPintar(s, p)) { if (!this.arrasta) this.traco = s; return; }
    if (this.tenta(s)) return;
    const ls = this.lances();
    if (ls.some((m) => m.cam[0] === s)) {
      const ja = this.sel && this.sel.cam.length === 1 && this.sel.cam[0] === s;
      this.sel = { cam: [s] }; this.pinta();
      this.iniciaArraste(s, p, ja);
    } else {
      this.sel = null; this.pinta();
      if (ls.length && this.pos.p[s] * this.pos.vez > 0) this.aoBloquear(ls[0].cap.length ? 'Captura obrigatória: jogue com uma das peças marcadas.' : 'Essa peça não tem lance.');
    }
  }
  iniciaArraste(s, ini, ja) {
    const el = this.g.pecas.querySelector('[data-s="' + s + '"]');
    this.arrasta = { ja, ini, el, mexeu: false };
    this.g.pecas.append(el);
  }
  move(e) {
    if (this.rascunho) {
      const s = this.casaEm(this.ponto(e)), r = this.rascunho, cam = s === r.cam[0] ? [s] : [r.cam[0], s];
      if (s >= 0 && cam.join() !== r.cam.join()) { r.cam = cam; this.pintaSetas(); }
      return;
    }
    if (this.traco !== null) { const s = this.casaEm(this.ponto(e)); if (s >= 0 && s !== this.traco) { this.traco = s; this.aoPintar(s, null); } return; }
    const a = this.arrasta; if (!a) return;
    const [x, y] = this.ponto(e);
    if (!a.mexeu && Math.hypot(x - a.ini[0], y - a.ini[1]) < 12) return;
    a.mexeu = true; a.el.style.transform = `translate(${x}px,${y}px) scale(1.08)`;
  }
  sobe(e) {
    const s = this.casaEm(this.ponto(e));
    if (e.button === 2) {
      const r = this.rascunho; this.rascunho = null; if (!r) return;
      const i = this.minhas.findIndex((x) => x.cam.join() === r.cam.join()), igual = i >= 0 && this.minhas[i].cor === r.cor;
      if (i >= 0) this.minhas.splice(i, 1);
      if (!igual) this.minhas.push({ ...r, op: .9 });
      this.pintaSetas(); if (this.aoDesenhar) this.aoDesenhar(this.minhas); return;
    }
    this.traco = null;
    const a = this.arrasta; if (!a) return;
    if (a.solta) { this.arrasta = null; return a.solta(a.mexeu ? s : null); }
    if (a.mexeu && this.tenta(s)) return;
    if (!a.mexeu && a.ja) this.sel = null;
    this.arrasta = null;
    this.pinta();
  }
}
