'use strict';
// Cartões de novidades, com uma foto de cada mudança. Aparecem no aviso de versão nova e na primeira abertura depois de atualizar.
const novidades = {
  async daqui() {
    const d = await fetch('novidades/novidades.json').then((r) => r.json());
    return d.itens.map((x) => ({ ...x, img: 'novidades/' + x.img }));
  },
  // Da versão nova, antes de instalar: lê os mesmos arquivos no endereço público do projeto. Sem eles, fica a lista de texto.
  async daVersao(v) {
    const le = async (nome) => {
      const r = await fetch(`https://raw.githubusercontent.com/JefteHub/soberana/v${v}-windows/desktop/ui/novidades/${nome}`,
        { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw Error('sem novidades');
      return r;
    };
    try {
      const d = await (await le('novidades.json')).json();
      if (d.versao !== v) return [];
      const itens = d.itens.filter((x) => /^[\w-]+\.webp$/.test(x.img)).slice(0, 6);
      return await Promise.all(itens.map(async (x) => ({
        titulo: String(x.titulo), texto: String(x.texto), link: String(x.link || ''), linkTexto: String(x.linkTexto || ''), img: URL.createObjectURL(await (await le(x.img)).blob()),
      })));
    } catch { return []; }
  },
  html(l) {
    // link: só um nome da lista de abre_link no main.rs, nunca um endereço.
    const link = (x) => /^[\w-]+$/.test(x.link || '') && x.linkTexto ? `<a href="#" data-link="${esc(x.link)}">${esc(x.linkTexto)}</a>` : '';
    const figura = (x, i) => `<figure ${i ? 'hidden' : ''}><img src="${esc(x.img)}" alt=""><figcaption><strong>${esc(x.titulo)}</strong><p>${esc(x.texto)}</p>${link(x)}</figcaption></figure>`;
    const passos = `<div class="nv-passos"><button type="button" data-nv="-1" aria-label="Anterior" disabled>${IC('<path d="M15 5l-7 7 7 7"/>')}</button>
      <span>${l.map((_, i) => `<i class="${i ? '' : 'aqui'}"></i>`).join('')}</span>
      <button type="button" data-nv="1" aria-label="Próxima">${IC('<path d="M9 5l7 7-7 7"/>')}</button></div>`;
    return `<div class="novidades" data-i="0" role="group" aria-label="Novidades da versão"><div class="nv-fotos">${l.map(figura).join('')}</div>${l.length > 1 ? passos : ''}</div>`;
  },
  anda(q, passo) {
    const f = $$('figure', q), i = Math.max(0, Math.min(f.length - 1, +q.dataset.i + passo));
    q.dataset.i = i;
    f.forEach((x, k) => { x.hidden = k !== i; });
    $$('.nv-passos i', q).forEach((x, k) => x.classList.toggle('aqui', k === i));
    const [a, b] = $$('[data-nv]', q);
    if (a) { a.disabled = !i; b.disabled = i === f.length - 1; }
  },
  async mostra() {
    const l = await this.daqui().catch(() => []);
    if (l.length) atualiza.tela(`Novidades da Soberana ${VERSAO}`, this.html(l), [['Entendi', null, true]]);
    $('#nova-versao .forte')?.focus();
  },
  // Uma vez por versão. Nunca para quem acabou de instalar pela primeira vez, nem por cima de uma partida.
  inicio() {
    if (cfg.vista === VERSAO) return;
    cfg.vista = VERSAO; salvaCfg();
    if (primeiraVez) return;
    const tenta = () => { if (atualiza.ocupado()) setTimeout(tenta, 5000); else this.mostra(); };
    tenta();
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nv]');
  if (b) novidades.anda(b.closest('.novidades'), +b.dataset.nv);
});
document.addEventListener('keydown', (e) => {
  const q = $('dialog[open] .novidades'), p = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (q && p) { e.preventDefault(); e.stopImmediatePropagation(); novidades.anda(q, p); }
}, true);
