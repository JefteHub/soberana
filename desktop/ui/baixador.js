'use strict';
// Painel comum dos downloads (atualização e base de finais): espaço em disco antes, andamento durante.
// Contas como as do Windows (1 GB = 1024 MB), para bater com o que a pessoa vê no disco.
const tamanhoTexto = (n) => { const m = n / 2 ** 20, v = (x) => x.toFixed(1).replace('.', ','); return m >= 1000 ? (m / 1024 >= 100 ? Math.round(m / 1024) : v(m / 1024)) + ' GB' : (m >= 100 || !n ? Math.round(m) : v(m)) + ' MB'; };
// e: { baixa, ocupa, precisa, livre, disco }. precisa = pico durante a instalação (pacote + arquivos abertos).
const cabe = (e) => !e.livre || e.livre > e.precisa + 2e8;
function htmlEspaco(e, extra = '') {
  const linha = (a, b, c = '') => `<div class="${c}"><dt>${a}</dt><dd>${b}</dd></div>`;
  return `<dl class="espaco">${linha('Download', tamanhoTexto(e.baixa))}${e.ocupa ? linha('Depois de instalar ocupa', tamanhoTexto(e.ocupa)) : ''}${e.livre ? linha(`Livre no disco ${esc(e.disco)}`, tamanhoTexto(e.livre)) +
    (cabe(e) ? (e.ocupa ? linha('Vai sobrar', tamanhoTexto(e.livre - e.ocupa)) : '') : linha('Falta espaço', `libere mais ${tamanhoTexto(e.precisa + 2e8 - e.livre)}`, 'falta')) : ''}</dl>${extra}`;
}
// Velocidade pelos últimos 5 segundos: segue a conexão sem ficar pulando.
class Andamento {
  constructor() { this.l = []; }
  nota(fase, feito, total) {
    const t = performance.now();
    if (fase !== this.fase) { this.fase = fase; this.l = []; }
    this.l.push([t, feito]); while (this.l.length > 2 && t - this.l[0][0] > 5000) this.l.shift();
    const [t0, f0] = this.l[0], vel = t - t0 > 700 ? (feito - f0) / (t - t0) * 1000 : 0;
    Object.assign(this, { feito, total, vel, falta: vel > 0 ? (total - feito) / vel : 0 });
  }
  html() { return `<progress class="an-barra" max="1"></progress><div class="andamento"><b class="an-pct"></b><span class="an-feito"></span><span class="an-vel"></span><span class="an-falta"></span></div>`; }
  pinta(el) {
    const b = $('.an-barra', el); if (!b || !this.total) return;
    const p = this.feito / this.total, s = this.falta, tempo = s < 1 ? '' : s < 60 ? `faltam ${Math.ceil(s / 5) * 5} s` : s < 3600 ? `faltam ${Math.ceil(s / 60)} min` : `faltam ${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
    b.value = p; $('.an-pct', el).textContent = `${Math.floor(100 * p)}%`; $('.an-feito', el).textContent = `${tamanhoTexto(this.feito)} de ${tamanhoTexto(this.total)}`;
    $('.an-vel', el).textContent = this.vel ? `${(this.vel / 2 ** 20).toFixed(1).replace('.', ',')} MB/s` : ''; $('.an-falta', el).textContent = tempo;
  }
}
