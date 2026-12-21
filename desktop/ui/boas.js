'use strict';
// Detectar perfis anteriores antes de migrar as preferências.
const primeiraVez = localStorage.getItem('sob.boas') === 'false' || !Object.keys(localStorage).some(k => k.startsWith('sob.'));
let preparacao = null;
const boas = document.querySelector('#boas');
function passo(t, i) {
  if (preparacao !== t) return false;
  $('#andamento').value = i;
  poePecas(i);
  $('#etapa').textContent = ['Processador', 'Iniciando engine', 'Verificando rede de avaliação',
    'Verificando base de finais', 'Medindo desempenho', 'Engine pronta'][i];
  return true;
}
// Seis etapas, seis fileiras: cada verificação concluída põe a próxima no tabuleiro.
function poePecas(i) { for (const g of $$('#amostra .entrada-peca')) g.classList.toggle('posta', +g.dataset.fila <= i); }
function fraseNivel() { $('#nivel-frase').textContent = NIVEIS[+$('#nivel-inicial input:checked').value].d; }
// Um lance em miniatura: a branca captura ao passar o mouse e vira dama no tabuleiro escolhido.
function miniatura() {
  let s = '';
  for (let y = 0; y < 3; y++) for (let x = y % 2; x < 4; x += 2) s += `<rect x="${x * 100}" y="${y * 100}" width="100" height="100"/>`;
  const peca = (x, y, v, c) => `<g class="${c}"><g transform="translate(${x * 100 + 50} ${y * 100 + 50})">${v}</g></g>`;
  return `<svg viewBox="0 0 400 300" aria-hidden="true">${s}${peca(3, 1, Tabuleiro.peca(-1), '')}${peca(2, 2, Tabuleiro.peca(1), '')}${peca(1, 1, Tabuleiro.peca(-1), 'presa')}${peca(0, 2, `<g class="pedra">${Tabuleiro.peca(1)}</g><g class="dama">${Tabuleiro.peca(2)}</g>`, 'salta')}</svg>`;
}
function poeMoldura() {
  if (!boas.open) return;
  const i = $('#tema-inicial label:has(:checked) i'), m = $('#tema-inicial .moldura');
  if (i && m) Object.assign(m.style, { width: i.offsetWidth + 10 + 'px', height: i.offsetHeight + 10 + 'px', translate: `${i.parentElement.offsetLeft + i.offsetLeft - 5}px ${i.parentElement.offsetTop + i.offsetTop - 5}px` });
}
function previaTema() {
  const el = $('#amostra');
  el.dataset.tema = $('#tema-inicial input:checked').value;
  if (el.childElementCount) return;
  el.innerHTML = Regras.inicial().p.map((v,s) => {
    const [r,c] = Regras.RC[s];
    return `<g transform="translate(${50+c*100} ${50+r*100})"><rect class="e" style="--onda:${(r+c)*22}ms" x="-50" y="-50" width="100" height="100"/>${v ? `<g class="entrada-peca" data-fila="${r > 4 ? 7 - r : 3 + r}" style="--vez:${c*28}ms">${Tabuleiro.peca(v)}</g>` : ''}<text class="coord" x="46" y="-37" text-anchor="end">${Regras.NOME[s]}</text></g>`;
  }).join('');
}
async function configuraInicio(primeira = false) {
  const t = preparacao = { primeira };
  if (primeira) dado('boas', false);
  $('#falha-inicial').hidden = true;
  $('#etapa').title = '';
  boas.classList.remove('concluido','interrompido');
  if (!boas.open) {
    $('#tema-inicial').innerHTML = [...$('#aj-tema').options].filter((o) => TEMAS_INICIO.has(o.value) || o.value === cfg.tema).map(({value,text}) =>
      `<label><input type="radio" name="tab-inicial" value="${value}" ${value === cfg.tema ? 'checked' : ''}>
      <i data-tema="${value}">${miniatura()}</i>${text}</label>`).join('') + '<b class="moldura" aria-hidden="true"></b>';
    $('#nivel-inicial').innerHTML = NIVEIS.map((n,i) =>
      `<label title="${n.d}"><input type="radio" name="forca-inicial" value="${i}" ${i === cfg.nivel ? 'checked' : ''} aria-label="${n.go ? 'Nível ' + n.n : n.n}">${n.go ? n.n : IC('<path d="M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c4 0 8-10 12-10a5 5 0 0 1 0 10c-2 0-3-1-6-5Z"/>')}</label>`).join('');
    previaTema(); poePecas(-1); fraseNivel();
    boas.showModal(); poeMoldura();
  }
  const invoca = window.__TAURI__.core.invoke;
  try {
    passo(t,0);
    await invoca('verifica_processador');
    if (!passo(t,1)) return;
    if (!motor.ligado) await ligaMotor();
    if (!motor.ligado) throw Error(S.falha || 'A engine não respondeu. Verifique a instalação e tente novamente.');
    if (!passo(t,2)) return;
    await invoca('verifica_dados', { rede: true });
    if (!passo(t,3)) return;
    await invoca('verifica_dados', { rede: false });
    if (!passo(t,4)) return;
    const ocupada = fundo.ativo() || S.j?.pensando || S.p?.estado === 'confere' || S.tenta;
    if (!ocupada) {
      t.medindo = true;
      const maximo = Math.min(8, Math.max(1, Math.floor(motor.cpus / 2)));
      let melhor = 0;
      for (const threads of new Set([1,maximo])) {
        await motor.opcao('Threads', threads);
        if (preparacao !== t) return;
        const b = await motor.busca({ lances: [], vez: 1 }, { ms: 1000, limpa: true });
        if (preparacao !== t) return;
        if (!b?.nps) throw Error('Não foi possível medir a velocidade. Feche outros programas e tente novamente.');
        if (b.nps > melhor) { melhor = b.nps; t.threads = threads; }
      }
      t.medindo = false;
      t.hash = Math.min((navigator.deviceMemory || 4) * 32, melhor >= 2000000 ? 256 : 128);
      if (primeira) { cfg.threads = t.threads; cfg.hash = Math.max(32,t.hash); salvaCfg(); }
      await aplicaCfg();
      if (preparacao !== t) return;
      $('#etapa').title = Math.round(melhor).toLocaleString('pt-BR') + ' posições/s · ' + cfg.threads + ' processadores · ' + cfg.hash + ' MB';
    } else {
      $('#etapa').title = 'Configuração mantida durante a partida ou análise.';
    }
    passo(t,5);
    boas.classList.add('concluido');
  } catch (erro) {
    if (preparacao !== t) return;
    boas.classList.add('interrompido');
    $('#etapa').textContent = '';
    $('#causa').textContent = String(erro.message || erro);
    $('#falha-inicial').hidden = false;
    if (t.medindo && motor.ligado) await aplicaCfg();
  }
}
async function saiInicio(destino) {
  const t = preparacao;
  if (!t) return;
  preparacao = null;
  dado('boas',true);
  if (destino) {
    cfg.tema = $('#tema-inicial input:checked').value;
    cfg.nivel = +$('#nivel-inicial input:checked').value;
    document.body.dataset.tema = cfg.tema; salvaCfg();
  }
  const origem = $('#amostra').getBoundingClientRect();
  if (t.medindo) { await motor.para(); await aplicaCfg(); }
  boas.close();
  if (destino) {
    troca(destino);
    if (!motor.ligado && !S.falha) ligaMotor();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const tabuleiro = $('#tab'), alvo = tabuleiro.getBoundingClientRect();
      const transicao = {duration:300, easing:'cubic-bezier(.2,.75,.2,1)'};
      if (alvo.width && !agora()?.pai && !tab.virado) {
        const dx = origem.x - alvo.x + (origem.width - alvo.width)/2;
        const dy = origem.y - alvo.y + (origem.height - alvo.height)/2;
        tabuleiro.animate([{transform:`translate(${dx}px,${dy}px) scale(${origem.width/alvo.width})`},{transform:'none'}], transicao);
      }
      $(S.temas && destino === 'puzzles' ? '#temas' : '.direita').animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}], transicao);
    }
  }
  else if (!motor.ligado && !S.falha) await ligaMotor();
  else if (!S.j?.pensando && S.p?.estado !== 'confere') pensa();
}
document.querySelector('#tema-inicial').onchange = () => { previaTema(); poeMoldura(); };
new ResizeObserver(poeMoldura).observe(document.querySelector('#tema-inicial'));
document.querySelector('#nivel-inicial').onchange = fraseNivel;
document.querySelector('#pula').onclick = () => saiInicio();
boas.oncancel = e => { e.preventDefault(); saiInicio(); };
document.querySelector('#repete').onclick = () => configuraInicio(preparacao.primeira);
for (const el of document.querySelectorAll('[data-destino]')) el.onclick = () => saiInicio(el.dataset.destino);

