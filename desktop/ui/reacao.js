'use strict';
// A tela responde: barra lateral animada, troca de área com movimento e dicas com o atalho.
(() => {
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  const calmo = { get matches() { return semMovimento.matches || document.body.classList.contains('leve'); } };
  // Modo leve: se o computador não acompanha três animações, os efeitos ficam desligados até fechar o programa.
  let pesadas = 0, medindo = false;
  function mede() {
    if (medindo || calmo.matches || document.hidden) return;
    medindo = true; let n = 0; const t0 = performance.now();
    const quadro = (t) => {
      if (document.hidden) { medindo = false; return; }
      n++;
      if (t - t0 < 360) return void requestAnimationFrame(quadro);
      medindo = false; pesadas = n < 9 ? pesadas + 1 : 0; // menos de 25 quadros por segundo
      if (pesadas >= 3) document.body.classList.add('leve');
    };
    requestAnimationFrame(quadro);
  }
  // ---------- barra lateral ----------
  // Um realce acompanha o mouse, a marca azul desliza até a área escolhida e cada ícone tem o seu movimento.
  const barra = $('.trilho'), marca = document.createElement('i'), realce = document.createElement('i');
  marca.className = 'marca-area'; realce.className = 'realce-area'; barra.append(realce, marca);
  const ALTURA = 24, topos = new Map(); // posições guardadas: passar o mouse não obriga a tela a se medir de novo
  let onde = null, corre = null, parou;
  const confereTopos = () => { for (const b of $$('button', barra)) topos.set(b, b.offsetHeight ? b.offsetTop + b.offsetHeight / 2 : null); };
  function marcaArea() {
    const b = $('[aria-selected=true]', barra), m = topos.get(b) ?? null, y = m === null ? null : m - ALTURA / 2;
    if (y === onde) return;
    const de = onde; onde = y;
    marca.style.opacity = y === null ? 0 : 1;
    if (y === null) return;
    marca.style.transform = `translateY(${y}px)`;
    corre?.cancel();
    if (de === null || calmo.matches) return;
    const estica = (Math.abs(y - de) + ALTURA) / ALTURA; // estica até o destino e depois recolhe
    corre = marca.animate([
      { transform: `translateY(${de}px) scaleY(1)`, easing: 'cubic-bezier(.4,0,.9,.6)' },
      { transform: `translateY(${Math.min(y, de)}px) scaleY(${estica})`, offset: .42, easing: 'cubic-bezier(.1,.6,.2,1)' },
      { transform: `translateY(${y}px) scaleY(1)` }], { duration: Math.min(460, 280 + Math.abs(y - de) * .35) });
  }
  new MutationObserver(marcaArea).observe(barra, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  new ResizeObserver(() => { confereTopos(); marcaArea(); }).observe(barra);
  confereTopos(); marcaArea();
  function mexe(b, confere = true) {
    if (calmo.matches || b.classList.contains('mexe')) return;
    if (confere) mede(); b.classList.add('mexe'); setTimeout(() => b.classList.remove('mexe'), 720);
  }
  for (const b of $$('button', barra)) {
    b.addEventListener('pointerenter', () => {
      const y = topos.get(b) - 20;
      if (realce.style.opacity !== '1') { realce.style.transition = 'none'; realce.style.translate = `0 ${y}px`; realce.offsetWidth; realce.style.transition = ''; }
      realce.style.opacity = '1'; realce.style.translate = `0 ${y}px`;
      clearTimeout(parou); parou = setTimeout(mexe, 60, b); // passar direto não anima cada ícone do caminho
    });
    b.addEventListener('pointerdown', () => { realce.style.scale = '.88'; });
    b.addEventListener('click', () => mexe(b, false)); // trocar de área carrega dados: não serve para medir
  }
  barra.addEventListener('pointerover', (e) => { if (!e.target.closest('button')) realce.style.opacity = '0'; });
  barra.addEventListener('pointerleave', () => { clearTimeout(parou); realce.style.opacity = '0'; realce.style.scale = ''; });
  addEventListener('pointerup', () => { realce.style.scale = ''; });

  // ---------- dicas ----------
  const dica = document.createElement('div'); dica.id = 'dica-ui'; dica.popover = 'manual'; dica.setAttribute('aria-hidden', 'true');
  document.body.append(dica);
  const TECLA = { 'seta para cima': '↑', 'seta para baixo': '↓', 'seta para a esquerda': '←', 'seta para a direita': '→' };
  let espera, some, dono = null, alvo = null, fechou = 0, clicado = null; // depois do clique, a dica só volta quando o mouse sair e voltar
  function guardaTitulo(b) { // sem o title, o Windows não abre a dica dele por cima
    const t = b.getAttribute('title');
    if (!t) return b.dataset.dica || '';
    if (!b.getAttribute('aria-label') && !b.textContent.trim()) b.setAttribute('aria-label', t);
    b.dataset.dica = t; b.removeAttribute('title');
    return t;
  }
  function abreDica(b, texto) {
    if (!b.isConnected) return;
    const m = /^(.*?)\s*\((Ctrl\+.+|[A-Z]|F\d+|Espaço|seta para .+)\)$/.exec(texto);
    dica.innerHTML = esc(m ? m[1] : texto) + (m ? `<kbd>${esc(TECLA[m[2]] || m[2])}</kbd>` : '');
    // Com a dica já aberta, só o texto e o lugar mudam: fechar e abrir de novo fazia a tela piscar.
    if (!dica.matches(':popover-open')) dica.showPopover();
    const r = b.getBoundingClientRect(), w = dica.offsetWidth, h = dica.offsetHeight, lado = !!b.closest('.trilho,.ferr');
    let x = lado ? r.right + 9 : r.left + r.width / 2 - w / 2, y = lado ? r.top + r.height / 2 - h / 2 : r.top - h - 9;
    if (!lado && y < 6) y = r.bottom + 9;
    dica.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + 'px'; dica.style.top = Math.max(6, Math.min(innerHeight - h - 6, y)) + 'px';
    dono = b; vigia.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });
  }
  // A tela pode ser refeita com o mouse parado: a dica acompanha o texto novo ou some junto com o botão.
  const vigia = new MutationObserver(() => {
    if (!dono?.isConnected) return fechaDica();
    if (dono.hasAttribute('title')) { const t = guardaTitulo(dono); if (t) abreDica(dono, t); else fechaDica(); }
  });
  function fechaDica() {
    clearTimeout(espera); clearTimeout(some); some = 0; alvo = null; vigia.disconnect();
    if (dica.matches(':popover-open')) { dica.hidePopover(); fechou = Date.now(); }
    dono = null;
  }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const comTitulo = e.target.closest?.('[title],[data-dica]');
    if (comTitulo === clicado) { if (comTitulo) return; } else clicado = null;
    if (comTitulo === alvo && !some) return;
    clearTimeout(espera); clearTimeout(some); some = 0; alvo = comTitulo;
    const texto = comTitulo && guardaTitulo(comTitulo), aberta = dica.matches(':popover-open');
    if (texto && aberta) abreDica(comTitulo, texto); // de um botão para o outro, a mesma dica anda junto
    else if (texto) espera = setTimeout(abreDica, Date.now() - fechou < 300 ? 0 : 420, comTitulo, texto);
    else if (aberta) some = setTimeout(fechaDica, 90); // o vão entre dois botões não apaga a dica
  });
  document.documentElement.addEventListener('pointerleave', () => fechaDica());
  document.addEventListener('pointerdown', (e) => { clicado = e.target.closest?.('[title],[data-dica]') || null; fechaDica(); }, true);
  document.addEventListener('keydown', fechaDica, true);
  document.addEventListener('scroll', fechaDica, true);

  document.addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    const b = e.target.closest?.('.trilho button'), area = b?.dataset.aba;
    if (!area) return;
    const desce = area && topos.get(b) >= (onde ?? 0) ? 12 : -12; // a tela entra pelo mesmo lado para onde a marca foi
    requestAnimationFrame(() => {
      if (area && !calmo.matches && !$('dialog[open]')) $('#painel').animate([{ opacity: .35, translate: `0 ${desce}px` }, { opacity: 1, translate: '0 0' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
  }, true);
})();
