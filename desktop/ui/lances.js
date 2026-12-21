'use strict';
function htmlLances(a) {
  const corta = escondeFuturo() ? new Set(caminho(a.atual)) : null; // na leitura, não entrega os próximos lances
  function linha(n, k) {
    let h = '', inicio = true;
    for (; n; n = n.filhos[0], k++) {
      if (corta && !corta.has(n)) break;
      nos.set(n.id, n);
      const cl = S.aba === 'analisar' && cfg.guia === 'relatorio' && !S.tenta ? n.cl : '';
      if (!(k % 2) || inicio) h += '<span class="n">' + (1 + (k >> 1)) + (k % 2 ? '…' : '.') + '</span>';
      h += `<a tabindex="0" role="button" data-no="${n.id}" class="${cl || ''} ${n === a.atual ? 'aqui' : ''}" style="grid-column:${2 + k%2}"><span>${verLance(n.txt).replaceAll('x', '<wbr>x')}${SIMB[cl] ? selo(cl) : ''}${simbolos(n)}</span><small>${notaExibida(n) == null ? '' : fmt(notaExibida(n), n.pos)}</small></a>`;
      inicio = false;
      if (n.com) { h += `<p class="coment">${esc(n.com)}</p>`; inicio = true; }
      if (n.pai.filhos[0] === n && !corta) for (const v of n.pai.filhos.slice(1)) {
        h += '<div class="var lances">' + linha(v, k) + '</div>'; inicio = true;
      }
    }
    return h;
  }
  return '<div class="lances">' + (a.raiz.com ? `<p class="coment">${esc(a.raiz.com)}</p>` : '') + linha(a.raiz.filhos[0], a.raiz.pos.vez === 1 ? 0 : 1) + '</div>';
}
function editaLinha(n, acao) {
  const a = ctx().arv, fim = ultimo(a.raiz);
  if (acao === 'excluir') {
    if (caminho(a.atual).includes(n)) a.atual = n.pai;
    n.pai.filhos = n.pai.filhos.filter(x => x !== n);
    const remove = x => { nos.delete(x.id); x.filhos.forEach(remove); };
    remove(n);
  } else {
    for (const v of caminho(n).slice(1).reverse()) {
      const l = v.pai.filhos, i = l.indexOf(v);
      if (!i) continue;
      l.splice(i, 1); l.splice(acao === 'promover' ? i-1 : 0, 0, v);
      if (acao === 'promover') break;
    }
  }
  if (S.aba === 'analisar' && ultimo(a.raiz) !== fim) {
    delete a.cab.Result;
    for (const x of S.a.resumo?.L || []) x.cl = x.rv = null;
    S.a.resumo = null;
  }
  S.tenta = null; vai(a.atual);
}
function pdnLinha(n, variante) {
  const a = ctx().arv, l = caminho(ultimo(n));
  const cab = { ...a.cab };
  if (variante) delete cab.Result;
  const raiz = { ...a.raiz, filhos: [] };
  let p = raiz;
  for (const x of l.slice(1)) {
    const filho = { ...x, pai: p, filhos: [] };
    p.filhos.push(filho); p = filho;
  }
  return pdn({ ...a, raiz, cab });
}
function menuPartida(i, x, y) {
  const partida = dado('partidas')?.[i];
  if (!partida) return;
  menu.innerHTML = '<button>Abrir na análise</button><button class="excluir">Excluir partida</button>';
  menu.firstChild.onclick = () => {
    menu.hidden = true;
    cfg.virado = partida.eu === -1;
    abreTexto(partida.t);
  };
  const excluir = menu.lastChild;
  excluir.onclick = () => {
    menu.firstChild.textContent = 'Cancelar';
    menu.firstChild.onclick = () => { menu.hidden = true; };
    excluir.textContent = 'Confirmar exclusão';
    excluir.onclick = () => {
      menu.hidden = true;
      const lista = dado('partidas');
      if (JSON.stringify(lista?.[i]) !== JSON.stringify(partida)) return avisa('A lista mudou. Escolha a partida de novo.');
      lista.splice(i, 1);
      dado('partidas', lista);
      pinta(false);
      avisa('Partida excluída.');
    };
    posiciona(menu, x, y);
    menu.firstChild.focus({preventScroll:true});
  };
  posiciona(menu, x, y);
  menu.firstChild.focus({preventScroll:true});
}
const menu = document.createElement('div');
menu.id = 'menu'; menu.hidden = true; document.body.append(menu);
function posiciona(el, x, y) {
  el.hidden = false;
  el.style.left = Math.max(5, Math.min(x, innerWidth - el.offsetWidth - 6)) + 'px';
  el.style.top = Math.max(5, Math.min(y, innerHeight - el.offsetHeight - 6)) + 'px';
}
document.addEventListener('contextmenu', e => {
  const jogo = e.target.closest('[data-partida],[data-opcoes]');
  if (jogo) {
    e.preventDefault();
    return menuPartida(+(jogo.dataset.partida ?? jogo.dataset.opcoes), e.clientX, e.clientY);
  }
  const a = e.target.closest('[data-no]');
  if (!a) return;
  e.preventDefault();
  const n = nos.get(+a.dataset.no), editar = emAnalise() && !lendo() && !S.rev && !S.tenta;
  const desvios = caminho(n).filter(x => x.pai && x !== x.pai.filhos[0]);
  menu.replaceChildren();
  function opcao(nome, acao) {
    const b = document.createElement('button');
    b.textContent = nome;
    b.onclick = () => { menu.hidden = true; acao(); };
    menu.append(b);
  }
  if (editar && S.aba === 'estudos') menuMarcas(n, opcao);
  if (editar && desvios.length) {
    opcao('Promover variante', () => editaLinha(n,'promover'));
    opcao('Transformar em linha principal', () => editaLinha(n,'principal'));
  }
  opcao('Copiar PDN da ' + (desvios.length ? 'variante' : 'linha principal'), async () => {
    try { await navigator.clipboard.writeText(pdnLinha(n, desvios.length)); avisa('PDN copiado.'); }
    catch { avisa('Não foi possível copiar o PDN.'); }
  });
  if (editar && ['analisar','estudos'].includes(S.aba) && Regras.lances(n.pos).length) opcao('Jogar daqui contra a Soberana', () => jogaDaqui(n.pos));
  if (editar) opcao('Excluir a partir daqui', () => editaLinha(n,'excluir'));
  posiciona(menu,e.clientX,e.clientY);
  menu.firstChild.focus({preventScroll:true});
});
document.addEventListener('pointerdown', e => { if (!menu.contains(e.target)) menu.hidden = true; });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') menu.hidden = true;
  if (e.target.matches('[data-no],[data-pv]') && ['Enter',' '].includes(e.key)) {
    e.preventDefault(); e.stopImmediatePropagation(); e.target.click();
  }
});
const previa = document.querySelector('#previa');
const mini = new Tabuleiro(previa.firstChild, { lances: () => [] });
for (const g of mini.svg.children) g.removeAttribute('id');
function oculta() { menu.hidden = previa.hidden = true; }
addEventListener('scroll', oculta, true);
addEventListener('resize', oculta);
// Miniatura das linhas da engine: fica parada ao lado do quadro das linhas enquanto o mouse anda por ele.
// Ao passar para o lance seguinte, a peça anda na miniatura; ela só some quando o mouse sai do quadro.
document.addEventListener('pointermove', e => {
  const l = e.target.closest('#linhas'), a = e.target.closest('[data-pv]');
  if (!a) { if (!l) previa.hidden = true; return; }
  const v = l.exibida, [i,k] = a.dataset.pv.split(',').map(Number), chave = i + ',' + k + ':' + v.linhas[i]?.pv.join(' ');
  if (!previa.hidden && previa.chave === chave) return;
  let p = v.pos, m, antes;
  for (const t of v.linhas[i].pv.slice(0,k+1)) {
    m = Regras.acha(p,t); if (!m) { previa.hidden = true; return; }
    antes = p; p = Regras.aplica(p,m);
  }
  const seguinte = !previa.hidden && previa.linha === i + ':' + v.linhas[i].pv.join(' ') && previa.k === k - 1;
  mini.virado = tab.virado;
  if (seguinte) mini.anima(antes, m, p); else mini.mostra(p, m);
  const abrindo = previa.hidden;
  Object.assign(previa, { chave, linha: i + ':' + v.linhas[i].pv.join(' '), k });
  if (abrindo) { previa.hidden = false; const r = l.getBoundingClientRect(); posiciona(previa, r.left - previa.offsetWidth - 12, r.top); }
});
document.addEventListener('pointerout', e => {
  const l = e.target.closest('#linhas');
  if (l && !l.contains(e.relatedTarget)) requestAnimationFrame(() => { if (l.isConnected) pintaMotor(); });
});
