'use strict';
// Vídeo MP4 (H.264) da partida, para lugares que não aceitam GIF, como o WhatsApp. O Windows comprime; aqui só montamos o arquivo.
const video = {
  FPS: 20,
  // Converte para o formato de cor dos vídeos (BT.709, faixa de 16 a 235). Deixar por conta do navegador clareava a imagem.
  cores(c, w, h) {
    const p = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 3 / 2), cu = w * h, cv = cu + cu / 4;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2]; d[i] = 16.5 + .1826 * r + .6142 * g + .062 * b;
      if (!(x & 1 || y & 1)) {
        let R = 0, G = 0, B = 0; for (const k of [i, i + 1, i + w, i + w + 1]) { R += p[k * 4]; G += p[k * 4 + 1]; B += p[k * 4 + 2]; }
        const j = (y >> 1) * (w >> 1) + (x >> 1); d[cu + j] = 128.5 + (-.1006 * R - .3386 * G + .4392 * B) / 4; d[cv + j] = 128.5 + (.4392 * R - .3989 * G - .0403 * B) / 4;
      }
    }
    return d;
  },
  async faz(cenas, desenha, w, h) {
    const dados = [], chaves = []; let avcC = null, falha = null;
    const cod = new VideoEncoder({
      output(p, meta) { const b = new Uint8Array(p.byteLength); p.copyTo(b); dados.push(b); if (p.type === 'key') chaves.push(dados.length); const d = meta?.decoderConfig?.description; if (d) avcC = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); },
      error(e) { falha = e; },
    });
    cod.configure({ codec: 'avc1.42E01F', width: w, height: h, framerate: this.FPS, bitrate: 1_500_000, avc: { format: 'avc' } });
    let n = 0;
    for (const q of cenas) {
      const c = this.cores(desenha(q), w, h), vezes = Math.max(2, Math.round(q.cs * this.FPS / 100));
      for (let i = 0; i < vezes; i++, n++) {
        const f = new VideoFrame(c, { format: 'I420', codedWidth: w, codedHeight: h, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false }, timestamp: n * 1e6 / this.FPS, duration: 1e6 / this.FPS }); cod.encode(f, { keyFrame: n % 60 === 0 }); f.close();
        if (cod.encodeQueueSize > 20) await new Promise((r) => setTimeout(r, 5));
      }
      if (falha) throw falha;
    }
    await cod.flush(); cod.close(); if (falha || !avcC) throw falha || Error('Sem dados do vídeo.');
    return new Blob(this.arquivo(dados, chaves, avcC, w, h), { type: 'video/mp4' });
  },
  // Caixas do MP4: ftyp, mdat com todos os quadros seguidos e moov com as tabelas.
  arquivo(dados, chaves, avcC, w, h) {
    const n = dados.length, ESC = 1000, dq = ESC / this.FPS, dur = n * dq;
    const u32 = (...v) => v.flatMap((x) => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255]), u16 = (...v) => v.flatMap((x) => [x >> 8, x & 255]), zeros = (k) => Array(k).fill(0), txt = (t) => [...t].map((c) => c.charCodeAt(0));
    const cx = (tipo, ...p) => { const c = p.flat(); return [...u32(c.length + 8), ...txt(tipo), ...c]; };
    const matriz = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000), ftyp = cx('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), tam = dados.reduce((s, d) => s + d.length, 0);
    const avc1 = cx('avc1', zeros(6), u16(1), zeros(16), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), zeros(32), u16(24, 0xFFFF), cx('avcC', [...avcC]), cx('colr', txt('nclx'), u16(1, 1, 1), [0]));
    const stbl = cx('stbl', cx('stsd', u32(0, 1), avc1), cx('stts', u32(0, 1, n, dq)), cx('stss', u32(0, chaves.length, ...chaves)), cx('stsc', u32(0, 1, 1, n, 1)), cx('stsz', u32(0, 0, n, ...dados.map((d) => d.length))), cx('stco', u32(0, 1, ftyp.length + 8)));
    const minf = cx('minf', cx('vmhd', u32(1, 0, 0)), cx('dinf', cx('dref', u32(0, 1), cx('url ', u32(1)))), stbl);
    const mdia = cx('mdia', cx('mdhd', u32(0, 0, 0, ESC, dur), u16(0x55C4, 0)), cx('hdlr', u32(0, 0), txt('vide'), zeros(12), txt('Soberana\0')), minf);
    const trak = cx('trak', cx('tkhd', u32(3, 0, 0, 1, 0, dur, 0, 0, 0, 0), matriz, u32(w << 16, h << 16)), mdia);
    const moov = cx('moov', cx('mvhd', u32(0, 0, 0, ESC, dur, 0x10000), u16(0x100, 0), u32(0, 0), matriz, zeros(24), u32(2)), trak);
    return [Uint8Array.from([...ftyp, ...u32(tam + 8), ...txt('mdat')]), ...dados, Uint8Array.from(moov)];
  },
};
