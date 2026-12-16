'use strict';
// GIF da partida. Feito do zero: cada quadro guarda só o retângulo que mudou, e o que não mudou dentro dele fica transparente.
const GIF_TRANSP = 255;

// Desenha o tabuleiro no canto (0,0) do contexto, com casas de 100 unidades. Serve também para a imagem da posição.
function desenhaTabuleiro(x, pos, virado, marcas = []) {
  const st = getComputedStyle(document.body), cor = (k) => st.getPropertyValue(k).trim(), xy = (s) => { const [r, k] = Regras.RC[s]; return virado ? [750 - k * 100, 750 - r * 100] : [k * 100 + 50, r * 100 + 50]; };
  const disco = (a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) { x.fillStyle = cor((r + k) % 2 ? '--escura' : '--clara'); x.fillRect(k * 100, r * 100, 100, 100); }
  for (const s of new Set(marcas)) { const [a, b] = xy(s); x.globalAlpha = .41; x.fillStyle = '#9BC700'; x.fillRect(a - 50, b - 50, 100, 100); x.globalAlpha = 1; }
  x.font = '600 13px "Segoe UI"'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  pos.p.forEach((v, s) => {
    const [a, b] = xy(s); x.fillStyle = cor('--coord'); x.fillText(Regras.NOME[s], a + 46, b - 37);
    if (!v) return;
    disco(a, b, 39, v > 0 ? '#fff' : '#000');
    if (Math.abs(v) === 2) { x.strokeStyle = v > 0 ? '#000' : '#fff'; x.lineWidth = 11; x.beginPath(); x.arc(a, b, 11, 0, 7); x.stroke(); }
  });
}

// Compressão LZW do formato GIF, em blocos de até 255 bytes.
function lzwGif(px) {
  const LIMPA = 256, FIM = 257, sai = []; let bloco = [], acum = 0, bits = 0, larg = 9, prox = 258, mapa = new Map();
  const byte = (b) => { bloco.push(b); if (bloco.length === 255) { sai.push(255, ...bloco); bloco = []; } };
  const poe = (c) => { acum |= c << bits; bits += larg; while (bits >= 8) { byte(acum & 255); acum >>>= 8; bits -= 8; } };
  poe(LIMPA); let atual = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = atual * 256 + px[i], c = mapa.get(k);
    if (c !== undefined) { atual = c; continue; }
    poe(atual);
    if (prox < 4096) { mapa.set(k, prox); if (prox === 1 << larg) larg++; prox++; } else { poe(LIMPA); mapa = new Map(); larg = 9; prox = 258; }
    atual = px[i];
  }
  poe(atual); poe(FIM); if (bits) byte(acum & 255);
  if (bloco.length) sai.push(bloco.length, ...bloco);
  return [8, ...sai, 0];
}

class Gif {
  constructor(w, h) { Object.assign(this, { w, h, partes: [], antes: null }); }
  // As cores vêm de alguns quadros de amostra: as mais usadas entram exatas, as outras usam a mais parecida.
  paleta(amostras) {
    const n = new Map(); // cor quase igual -> { cor exata: vezes }
    for (const a of amostras) for (const c of a) { const k = c & 0xF8F8F8; let m = n.get(k); if (!m) n.set(k, m = new Map()); m.set(c, (m.get(c) || 0) + 1); }
    this.cores = [...n.values()].map((m) => [[...m].sort((a, b) => b[1] - a[1])[0][0], [...m.values()].reduce((a, b) => a + b)]).sort((a, b) => b[1] - a[1]).slice(0, 255).map((c) => c[0]);
    this.indice = new Map(this.cores.map((c, i) => [c, i]));
    const tab = []; for (let i = 0; i < 256; i++) { const c = this.cores[i] || 0; tab.push(c & 255, c >> 8 & 255, c >> 16 & 255); }
    const b16 = (v) => [v & 255, v >> 8];
    this.partes.push([...'GIF89a'].map((c) => c.charCodeAt(0)), [...b16(this.w), ...b16(this.h), 0xF7, 0, 0], tab, [0x21, 0xFF, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0]);
  }
  cor(c) {
    let i = this.indice.get(c); if (i !== undefined) return i;
    let melhor = Infinity; const d = (a, b, s) => ((a >> s) & 255) - ((b >> s) & 255);
    this.cores.forEach((x, j) => { const e = d(x, c, 0) ** 2 + d(x, c, 8) ** 2 + d(x, c, 16) ** 2; if (e < melhor) { melhor = e; i = j; } });
    this.indice.set(c, i); return i;
  }
  // px: cores de 24 bits. cs: duração em centésimos de segundo.
  quadro(px, cs) {
    const { w, h, antes } = this; let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
    if (antes) {
      x0 = w; y0 = h; x1 = y1 = -1;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (px[i] !== antes[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
      if (x1 < 0) x0 = y0 = x1 = y1 = 0;
    }
    const lw = x1 - x0 + 1, lh = y1 - y0 + 1, ind = new Uint8Array(lw * lh);
    for (let y = 0, k = 0; y < lh; y++) for (let x = 0; x < lw; x++, k++) { const i = (y + y0) * w + x + x0; ind[k] = antes && px[i] === antes[i] ? GIF_TRANSP : this.cor(px[i]); }
    const b = (v) => [v & 255, v >> 8];
    this.partes.push([0x21, 0xF9, 4, 5, ...b(cs), GIF_TRANSP, 0, 0x2C, ...b(x0), ...b(y0), ...b(lw), ...b(lh), 0], lzwGif(ind)); this.antes = px;
  }
  fim() { return new Blob([...this.partes.map((p) => Uint8Array.from(p)), Uint8Array.of(0x3B)], { type: 'image/gif' }); }
}

const gif = {
  L: 640, barra: 44, vez: 0, blob: null,
  // Um quadro por lance. Na captura em sequência, um quadro curto por salto; as pedras tomadas saem no fim, como manda a regra.
  cenas(linha, passo) {
    const l = [{ pos: linha[0].pos, marcas: linha[0].m ? [linha[0].m.cam[0], linha[0].m.cam.at(-1)] : [], cs: Math.max(passo, 80) }];
    for (const n of linha.slice(1)) {
      const { cam } = n.m, antes = n.pai.pos;
      for (let i = 1; i < cam.length - 1; i++) { const p = antes.p.slice(); p[cam[0]] = 0; p[cam[i]] = antes.p[cam[0]]; l.push({ pos: { p }, marcas: [cam[0], cam[i]], cs: Math.max(12, Math.round(passo * .6)) }); }
      l.push({ pos: n.pos, marcas: [cam[0], cam.at(-1)], cs: passo });
    }
    l.at(-1).cs = 300; l.at(-1).fim = true; return l;
  },
  // Devolve a função que desenha uma cena inteira: nomes, tabuleiro e a marca da Soberana.
  async pintor(nm, placar, virado) {
    const { L, barra } = this, H = L + 2 * barra, c = document.createElement('canvas'); c.width = L; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }), logo = new Image(); logo.src = 'soberana.png'; await logo.decode();
    const nome = (cor, y, fim) => {
      x.fillStyle = cor > 0 ? '#fff' : '#000'; x.strokeStyle = '#8A9099'; x.lineWidth = 1.5; x.beginPath(); x.arc(22, y, 8, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#F1F3F5'; x.font = '600 18px "Segoe UI"'; x.textAlign = 'left'; x.textBaseline = 'middle';
      let t = nm[cor]; while (x.measureText(t).width > 400 && t.length > 4) t = t.slice(0, -2) + '…';
      x.fillText(t, 40, y); if (fim && placar) { const w = x.measureText(t).width; x.fillStyle = '#7FB4FF'; x.fillText(placar[cor], 54 + w, y); }
    };
    const desenha = (q) => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1B1D21'; x.fillRect(0, 0, L, H);
      nome(virado ? 1 : -1, barra / 2, q.fim); nome(virado ? -1 : 1, H - barra / 2, q.fim);
      x.fillStyle = '#A9B0B8'; x.font = '600 14px "Segoe UI"'; x.textAlign = 'right'; x.fillText('Soberana', L - 12, H - barra / 2);
      x.drawImage(logo, L - 18 - x.measureText('Soberana').width - 26, H - barra / 2 - 13, 26, 26);
      x.setTransform(L / 800, 0, 0, L / 800, 0, barra); desenhaTabuleiro(x, q.pos, virado, q.marcas); return c;
    };
    return [desenha, x, L, H];
  },
  async faz(linha, passo, nm, placar, virado) {
    const eu = ++this.vez, [pinta, x, L, H] = await this.pintor(nm, placar, virado);
    const desenha = (q) => {
      pinta(q); const px = new Uint32Array(x.getImageData(0, 0, L, H).data.buffer); for (let i = 0; i < px.length; i++) px[i] &= 0xFFFFFF; return px;
    };
    const cenas = this.cenas(linha, passo), g = new Gif(L, H);
    g.paleta([0, cenas.length >> 1, cenas.length - 1].map((i) => desenha(cenas[i])));
    for (let i = 0; i < cenas.length; i++) {
      g.quadro(desenha(cenas[i]), cenas[i].cs);
      if (i % 6 === 5) { await new Promise((r) => setTimeout(r)); if (eu !== this.vez) return null; }
    }
    return g.fim();
  },
  async monta() {
    const a = ctx().arv, n = a.atual, todo = !$('#gif-daqui').checked, fim = ultimo(n), linha = caminho(fim).slice(todo ? 0 : caminho(n).length - 1);
    const r = acabou(fim), principal = ultimo(a.raiz) === fim, res = principal && /^(\d)-(\d)$/.exec(a.cab.Result || '');
    const placar = r ? { 1: String(r.vence + 1), '-1': String(1 - r.vence) } : res ? { 1: res[1], '-1': res[2] } : null;
    this.pedido = [linha, +$('#gif-ritmo').value, placar];
    $('#gif-salva').disabled = $('#gif-video').disabled = true; $('#gif-info').textContent = 'Montando…'; this.blob = null;
    const b = await this.faz(linha, +$('#gif-ritmo').value, nomes(), placar, cfg.virado); if (!b) return;
    this.blob = b; URL.revokeObjectURL($('#gif-img').src); $('#gif-img').src = URL.createObjectURL(b);
    $('#gif-info').textContent = `${linha.length - 1} lances, ${b.size < 1e6 ? Math.ceil(b.size / 1024) + ' KB' : tamanhoTexto(b.size)}`; $('#gif-salva').disabled = $('#gif-video').disabled = false;
  },
  abre() {
    const a = ctx()?.arv; if (!a || !a.raiz.filhos.length) return avisa('Faça ou abra uma partida primeiro.');
    const d = $('#gif'), q = $('#gif-daqui'); q.checked = false; q.disabled = !a.atual.pai || !a.atual.filhos.length;
    $('#gif-ritmo').onchange = q.onchange = () => this.monta().catch(() => { $('#gif-info').textContent = 'Não foi possível montar o GIF.'; });
    $('#gif-salva').onclick = () => this.salva(this.blob, 'gif'); $('#gif-video').onclick = () => this.filma(); d.onclose = () => { this.vez++; URL.revokeObjectURL($('#gif-img').src); $('#gif-img').removeAttribute('src'); this.blob = null; };
    d.showModal(); q.onchange();
  },
  async filma() {
    const info = $('#gif-info'), antes = info.textContent, eu = this.vez, [linha, passo, placar] = this.pedido;
    $('#gif-video').disabled = $('#gif-salva').disabled = true; info.textContent = 'Montando o vídeo…';
    try {
      const [desenha, , w, h] = await this.pintor(nomes(), placar, cfg.virado), b = await video.faz(this.cenas(linha, passo), desenha, w, h);
      if (eu === this.vez) await this.salva(b, 'mp4');
    } catch { avisa('Este computador não conseguiu montar o vídeo. Use o GIF.'); }
    if (eu === this.vez) { info.textContent = antes; $('#gif-video').disabled = $('#gif-salva').disabled = false; }
  },
  async salva(blob, ext) {
    const dados = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(blob); });
    const nm = nomes(), limpa = (t) => t.replace(/[^\p{L}\p{N}_-]+/gu, ' ').trim().slice(0, 30);
    try { if (await motor.invoke('gif_salva', { nome: `${limpa(nm[1])} x ${limpa(nm[-1])}.${ext}`, dados })) { avisa(ext === 'gif' ? 'GIF salvo.' : 'Vídeo salvo.'); $('#gif').close(); } } catch { avisa('Não foi possível salvar o arquivo.'); }
  },
};
