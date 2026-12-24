'use strict';
// O livro em Word (.docx): texto de verdade, com estilos, sumário, colunas, cabeçalho e número de página, para a pessoa continuar editando.
const TABELA_CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xFFFFFFFF; for (const b of u) c = TABELA_CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// arquivos: [nome, texto ou bytes]. Os textos vão comprimidos; as imagens PNG já são comprimidas.
async function fazZip(arquivos) {
  const E = new TextEncoder(), partes = [], indice = []; let pos = 0;
  for (const [nome, v] of arquivos) {
    const u = typeof v === 'string' ? E.encode(v) : v, texto = typeof v === 'string', n = E.encode(nome), d = texto ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : u;
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, texto ? 8 : 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc32(u), true); h.setUint32(18, d.length, true); h.setUint32(22, u.length, true); h.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); new Uint8Array(c.buffer).set(new Uint8Array(h.buffer, 4, 26), 6); c.setUint32(42, pos, true);
    partes.push(h.buffer, n, d); indice.push(c.buffer, n); pos += 30 + n.length + d.length;
  }
  const tam = indice.reduce((a, b) => a + (b.byteLength ?? b.length), 0), f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, arquivos.length, true); f.setUint16(10, arquivos.length, true); f.setUint32(12, tam, true); f.setUint32(16, pos, true);
  return new Blob([...partes, ...indice, f.buffer]);
}
async function pngDoSvg(svg, w, h, foto = '') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), poe = async (url) => { const i = new Image(); i.src = url; await i.decode(); return i; };
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  if (foto) { const i = await poe(foto), H = h * .65, k = Math.max(w / i.naturalWidth, H / i.naturalHeight), a = w / k, b = H / k; x.drawImage(i, (i.naturalWidth - a) / 2, (i.naturalHeight - b) / 2, a, b, 0, 0, w, H); }
  const u = URL.createObjectURL(new Blob([svg.replace('<svg ', `<svg width="${w}" height="${h}" `)], { type: 'image/svg+xml' }));
  try { x.drawImage(await poe(u), 0, 0, w, h); } finally { URL.revokeObjectURL(u); }
  return new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer());
}
const xml = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
async function livroWord(x, o, R, avanca = () => {}) {
  const M = medidasFolha(o), tw = (mm) => Math.round(mm * 56.6929), emu = (mm) => Math.round(mm * 36000), T = o.fonteT || o.fonte, pt2 = (v) => Math.round(v * 2), cor = (claroDe(o.capaCor) ? '#222222' : o.capaCor).slice(1);
  const imgs = [], S = [], larg = (M.W - M.dentro - M.fora - (o.col - 1) * o.vao) / o.col; let idImg = 0, marca = 0;
  const run = (t, p = '') => `<w:r>${p ? `<w:rPr>${p}</w:rPr>` : ''}<w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
  const runs = (A) => A.map((a, i) => (i && !a.cola ? ' ' : '') === ' ' ? run(' ' + a.x, prop(a)) : run(a.x, prop(a))).join('');
  const prop = (a) => (a.b || a.m ? '<w:b/>' : '') + (a.i ? '<w:i/>' : '') + (a.l || a.m ? '<w:noProof/>' : '') + (a.m && MARCA[a.m].cor ? `<w:color w:val="${MARCA[a.m].cor.slice(1)}"/>` : '');
  const P = (est, dentro, extra = '') => `<w:p><w:pPr><w:pStyle w:val="${est}"/>${extra}</w:pPr>${dentro}</w:p>`;
  const imagem = (png, w, h, fundo) => {
    const id = ++idImg; let k = imgs.indexOf(png); if (k < 0) k = imgs.push(png) - 1;
    const g = `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Diagrama ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="img${k}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
    const meio = `<wp:docPr id="${id}" name="Imagem ${id}"/><wp:cNvGraphicFramePr/>${g}`;
    return `<w:r><w:drawing>${fundo ? `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>${meio}</wp:anchor>` : `<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${emu(w)}" cy="${emu(h)}"/>${meio}</wp:inline>`}</w:drawing></w:r>`;
  };
  // Uma seção guarda o papel, as margens, as colunas e se tem cabeçalho.
  let primeira = true;
  const secao = (tipo, col, texto) => { const inicio = primeira; primeira = false; return `<w:sectPr>${texto ? '<w:headerReference w:type="default" r:id="cab1"/><w:headerReference w:type="even" r:id="cab2"/><w:footerReference w:type="default" r:id="pe1"/><w:footerReference w:type="even" r:id="pe2"/>' : '<w:headerReference w:type="default" r:id="vazio"/><w:headerReference w:type="even" r:id="vazio"/><w:footerReference w:type="default" r:id="vaziope"/><w:footerReference w:type="even" r:id="vaziope"/>'}<w:type w:val="${tipo}"/><w:pgSz w:w="${tw(M.W)}" w:h="${tw(M.H)}"/><w:pgMar w:top="${tw(M.topo)}" w:right="${tw(M.fora)}" w:bottom="${tw(M.pe)}" w:left="${tw(M.dentro)}" w:header="${tw(M.topo * .5)}" w:footer="${tw(M.pe * .42)}" w:gutter="0"/>${inicio ? `<w:pgNumType w:start="${Math.max(0, (+o.numIni || 1) - (o.capa === 'nao' ? 0 : 1))}"/>` : ''}<w:cols w:num="${col}" w:space="${tw(o.vao)}"${o.fio && col > 1 ? ' w:sep="1"' : ''}/></w:sectPr>`; };
  const quebra = (s) => S.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${s}</w:pPr></w:p>`), pagina = '<w:r><w:br w:type="page"/></w:r>';
  if (o.capa !== 'nao') { const w = Math.round(M.W * 7), h = Math.round(M.H * 7); S.push(`<w:p><w:pPr>${secao('nextPage', 1, false)}</w:pPr>${imagem(await pngDoSvg(capaLivro(x, o, M.W * 10, M.H * 10), w, h, o.capa === 'foto' && o.foto ? urlFoto(o.foto) : ''), M.W, M.H, true)}</w:p>`); }
  let frente = false;
  if (o.rosto) { S.push(P('Autor', run(o.autor)), P('Title', run(o.titulo)), P('Subtitle', run(o.sub)), P('Autor', run(o.ano))); frente = true; }
  if (o.ded) { S.push(P('Dedicatoria', o.ded.split('\n').map((t, i) => (i ? '<w:r><w:br/></w:r>' : frente ? pagina : '') + run(t, '<w:i/>')).join(''))); frente = true; }
  if (o.sumario && R.caps.length) {
    S.push(P('TituloSumario', (frente ? pagina : '') + run('Sumário')));
    R.caps.forEach(([b, n], i) => S.push(P('TOC1', (i ? '' : '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h \\z </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>') + `<w:hyperlink w:anchor="cap${i}">${run((b.num ? b.num + '  ' : '') + b.nome)}<w:r><w:tab/></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGEREF cap${i} \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run(String(n))}<w:r><w:fldChar w:fldCharType="end"/></w:r></w:hyperlink>` + (i === R.caps.length - 1 ? '<w:r><w:fldChar w:fldCharType="end"/></w:r>' : '')))); frente = true;
  }
  if (frente) quebra(secao('nextPage', 1, false));
  const col = +o.col, dias = R.B.filter((b) => b.t === 'dia' || b.t === 'ex').length || 1; let feitos = 0, abertoEm2 = false, corpo = false;
  for (const [ib, b] of R.B.entries()) {
    if (b.t === 'cap') {
      const nova = !corpo || o.capNova || b.nova || b.solo, m = marca++;
      if (nova && col > 1) { if (abertoEm2) quebra(secao('continuous', col, true)); abertoEm2 = true; }
      S.push(P('Heading1', `<w:bookmarkStart w:id="${m}" w:name="cap${m}"/>${b.num ? run(b.num + '  ', `<w:color w:val="${cor}"/>`) : ''}${run(b.nome)}<w:bookmarkEnd w:id="${m}"/>`, nova && corpo && col < 2 ? '<w:pageBreakBefore/>' : ''));
      if (nova && col > 1) quebra(secao('nextPage', 1, true)); corpo = true;
    }
    if (b.t === 'p') S.push(P({ com: 'BodyText', aviso: 'Aviso', var: 'Variante', sol: 'Solucao' }[b.cls.split(' ')[0]] || 'Lances', runs(b.A)));
    if (b.t === 'sub') S.push(P('Heading2', runs(b.A)));
    if (b.t === 'ficha') { const f = b.f; S.push(P('Ficha', run('○ ' + f.brancas) + (f.elo[0] ? run(' ' + f.elo[0], '<w:b w:val="0"/>') : '') + run('  ×  ', '<w:b w:val="0"/>') + run('● ' + f.pretas) + (f.elo[1] ? run(' ' + f.elo[1], '<w:b w:val="0"/>') : ''))); const l = [f.onde, f.ab && 'Abertura: ' + f.ab, f.quem && 'Comentários: ' + f.quem].filter(Boolean).join('. '); if (l) S.push(P('FichaDados', run(l))); }
    if (b.t === 'dia' || b.t === 'ex') {
      if (b.t === 'ex') S.push(P('Exercicio', run(`${b.n}. `, '<w:b/>') + run(b.nome ? b.nome + '. ' : '', '<w:b/>') + run(b.pos.vez === 1 ? 'Brancas jogam' : 'Pretas jogam')));
      const svg = diagramaLivro(b.pos, o, b), [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), L = larg * o.diaTam / 100, png = await pngDoSvg(svg, 900, Math.round(900 * h / w));
      S.push(P('Diagrama', imagem(png, L, L * h / w), b.legenda || b.t === 'ex' ? '<w:keepNext/>' : '')); if (b.legenda) S.push(P('Caption', run(b.legenda)));
      if (b.t === 'ex') for (let i = 0; i < b.linhas; i++) S.push(P('Resposta', '<w:r><w:tab/></w:r>', i < b.linhas - 1 ? '<w:keepNext/>' : '')); avanca(++feitos / dias);
    }
    if (b.t === 'indice') { const m = new Map(); for (const [n, q] of b.jogadores) m.set(n, [...new Set([...(m.get(n) || []), R.paginaDo.get(q)])]); for (const [n, l] of [...m].sort((a, c) => a[0].localeCompare(c[0], 'pt-BR'))) S.push(P('BodyText', run(`${n}: ${l.join(', ')}`))); }
  }
  const fim = secao(col > 1 ? 'continuous' : 'nextPage', col, true), NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const est = (id, nome, base, p, r) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/>${base ? `<w:basedOn w:val="${base}"/>` : ''}<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
  const fT = `<w:rFonts w:ascii="${xml(T)}" w:hAnsi="${xml(T)}" w:cs="${xml(T)}"/>`, tam = (v) => `<w:sz w:val="${pt2(v)}"/><w:szCs w:val="${pt2(v)}"/>`, just = o.just ? '<w:jc w:val="both"/>' : '', centro = '<w:jc w:val="center"/>', esp = (a, d, l = '') => `<w:spacing w:before="${a * 20}" w:after="${d * 20}"${l}/>`, C = o.corpo, corrido = o.com === 'corrido';
  const estilos = H + `<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${xml(o.fonte)}" w:hAnsi="${xml(o.fonte)}" w:cs="${xml(o.fonte)}"/>${tam(C)}<w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:line="${Math.round(o.entre * 210)}" w:lineRule="auto"/></w:pPr></w:style>` + [
    est('Lances', 'Lances', 'Normal', esp(corrido ? 0 : 4, corrido ? 3 : 4) + just, ''), est('BodyText', 'Body Text', 'Normal', esp(0, corrido ? 2 : 5) + just, ''), est('Variante', 'Variante', 'Normal', esp(0, 4) + '<w:ind w:left="280"/>' + just, tam(C * .92) + ''), est('Aviso', 'Aviso', 'Normal', esp(2, 6) + centro, '<w:i/>'), est('Solucao', 'Solucao', 'Normal', esp(0, 5) + just, ''),
    est('Heading1', 'heading 1', 'Normal', '<w:keepNext/>' + esp(o.capNova ? 6 : 16, 10) + (o.modelo === 'classico' ? centro : '') + '<w:outlineLvl w:val="0"/>', fT + '<w:b/>' + tam(C * 1.9)), est('Heading2', 'heading 2', 'Normal', '<w:keepNext/>' + esp(10, 4) + '<w:outlineLvl w:val="1"/>', fT + '<w:b/>' + tam(C * 1.2)),
    est('Title', 'Title', 'Normal', esp(M.H * .55, 10) + centro, fT + '<w:b/>' + tam(C * 2.9)), est('Subtitle', 'Subtitle', 'Normal', esp(0, M.H * .6) + centro, '<w:i/>' + tam(C * 1.3)), est('Autor', 'Autor', 'Normal', centro, tam(C * 1.2)), est('Dedicatoria', 'Dedicatoria', 'Normal', '<w:ind w:left="1800"/><w:jc w:val="right"/>', '<w:i/>'), est('TituloSumario', 'Titulo do sumario', 'Normal', esp(6, 14), fT + '<w:b/>' + tam(C * 1.9)),
    est('TOC1', 'toc 1', 'Normal', `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${tw(M.W - M.dentro - M.fora)}"/></w:tabs>` + esp(0, 4), ''), est('Ficha', 'Ficha', 'Normal', '<w:keepNext/>' + (o.modelo === 'moderno' ? `<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="3" w:color="${cor}"/></w:pBdr>` : '') + esp(6, 2) + (o.modelo === 'moderno' ? '' : centro), fT + '<w:b/>' + tam(C * 1.12)), est('FichaDados', 'Dados da partida', 'Normal', '<w:keepNext/>' + esp(0, 7) + (o.modelo === 'moderno' ? '' : centro), '<w:i/>' + tam(C * .9)),
    est('Diagrama', 'Diagrama', 'Normal', '<w:keepLines/><w:spacing w:before="120" w:after="60" w:line="240" w:lineRule="auto"/>' + centro, ''), est('Caption', 'caption', 'Normal', esp(0, 8) + centro, '<w:i/>' + tam(C * .86)), est('Exercicio', 'Exercicio', 'Normal', '<w:keepNext/>' + esp(8, 2), tam(C)), est('Resposta', 'Resposta', 'Normal', `<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="888888"/></w:pBdr>` + esp(4, 4), ''),
    est('Header', 'header', 'Normal', `<w:tabs><w:tab w:val="right" w:pos="${tw(M.W - M.dentro - M.fora)}"/></w:tabs>`, fT + tam(C * .82) + ''), est('Footer', 'footer', 'Normal', `<w:tabs><w:tab w:val="center" w:pos="${tw((M.W - M.dentro - M.fora) / 2)}"/><w:tab w:val="right" w:pos="${tw(M.W - M.dentro - M.fora)}"/></w:tabs>`, fT + tam(C * .86))].join('') + '</w:styles>';
  // Dentro de pPr e rPr o Word exige uma ordem fixa dos itens.
  const ordem = (t) => t.replace(/<w:pPr>(.*?)<\/w:pPr>/gs, (_, d) => { const pos = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'pBdr', 'tabs', 'spacing', 'ind', 'jc', 'outlineLvl', 'rPr', 'sectPr'], l = []; let r = d; for (let m; (m = r.match(/^<w:(\w+)(?:[^>]*\/>|[^>]*>.*?<\/w:\1>)/s)); r = r.slice(m[0].length)) l.push([pos.indexOf(m[1]), m[0]]); return `<w:pPr>${l.sort((a, b) => a[0] - b[0]).map((q) => q[1]).join('')}${r}</w:pPr>`; });
  const campo = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>', tab = '<w:r><w:tab/></w:r>', nomeCap = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> STYLEREF 1 </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t></w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>';
  const cab = (par) => { const t = o.cab === 'nao' ? '' : o.cab === 'texto' ? run(o.cabTexto) : o.cab === 'livro' || par ? run(o.titulo) : nomeCap, n = o.numPag === 'topo' ? campo : ''; return H + `<w:hdr ${NS}>${P('Header', par ? n + (n ? tab : '') + t : t + (n ? tab + n : ''))}</w:hdr>`; };
  const pe = (par) => { const t = run(o.pe); return H + `<w:ftr ${NS}>${P('Footer', o.numPag === 'centro' ? t + tab + campo : o.numPag === 'fora' ? (par ? campo + tab + tab + t : t + tab + tab + campo) : t)}</w:ftr>`; };
  const rel = (id, tipo, alvo) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${tipo}" Target="${alvo}"/>`, RN = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"', ct = (p, t) => `<Override PartName="/word/${p}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${t}+xml"/>`;
  return fazZip([['[Content_Types].xml', H + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${ct('document', 'document.main')}${ct('styles', 'styles')}${ct('settings', 'settings')}${['cab1', 'cab2', 'vazio'].map((k) => ct(k, 'header')).join('')}${['pe1', 'pe2', 'vaziope'].map((k) => ct(k, 'footer')).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', H + `<Relationships ${RN}>${rel('r1', 'officeDocument', 'word/document.xml')}<Relationship Id="r2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', H + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(o.titulo)}</dc:title><dc:creator>${xml(o.autor)}</dc:creator><dc:language>pt-BR</dc:language></cp:coreProperties>`],
    ['word/document.xml', H + `<w:document ${NS}><w:body>${ordem(S.join(''))}${fim}</w:body></w:document>`], ['word/styles.xml', ordem(estilos)],
    ['word/settings.xml', H + `<w:settings ${NS}>${o.espelha ? '<w:mirrorMargins/>' : ''}${o.hifen ? '<w:autoHyphenation/>' : ''}<w:evenAndOddHeaders/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/cab1.xml', cab(false)], ['word/cab2.xml', cab(true)], ['word/pe1.xml', pe(false)], ['word/pe2.xml', pe(true)], ['word/vazio.xml', H + `<w:hdr ${NS}><w:p/></w:hdr>`], ['word/vaziope.xml', H + `<w:ftr ${NS}><w:p/></w:ftr>`],
    ['word/_rels/document.xml.rels', H + `<Relationships ${RN}>${rel('est', 'styles', 'styles.xml')}${rel('aju', 'settings', 'settings.xml')}${['cab1', 'cab2', 'vazio'].map((k) => rel(k, 'header', k + '.xml')).join('')}${['pe1', 'pe2', 'vaziope'].map((k) => rel(k, 'footer', k + '.xml')).join('')}${imgs.map((_, i) => rel('img' + i, 'image', `media/i${i}.png`)).join('')}</Relationships>`], ...imgs.map((u, i) => [`word/media/i${i}.png`, u])]);
}
