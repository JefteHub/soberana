'use strict';
// Aviso de versão nova. Só consulta a lista pública de versões no GitHub; não envia nada.
// O download só começa com um clique, ou sozinho se a pessoa ligar "Atualizar automaticamente".
const VERSAO = '0.9.2';
// A tela de preparar a partida também usa S.j, mas ainda não é uma partida.
const emPartida = () => S.aba === 'jogar' && !!S.j && !S.j.fim && !S.j.montando;
const atualiza = {
  maior(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; },
  // A versão atual vem de um arquivo público do projeto, sem o limite de consultas por conexão do GitHub.
  // A lista de versões só é consultada quando há versão nova (textos e tamanhos) ou se o arquivo não vier.
  // na hora: a pessoa clicou em "Buscar agora". O arquivo pode atrasar uns 5 minutos depois de um lançamento; a lista, não.
  async consulta(naHora = false) {
    let v = null, erro = null;
    if (naHora) { try { return await this.lista(); } catch (e) { erro = e; } }
    try {
      const r = await fetch('https://raw.githubusercontent.com/JefteHub/soberana/main/desktop/ui/novidades/novidades.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (r.ok) v = String((await r.json()).versao || '');
      if (!/^\d+(\.\d+){1,2}$/.test(v)) v = null;
    } catch { v = null; }
    if (v && !this.maior(v, VERSAO)) return null;
    try { if (erro) throw erro; return await this.lista(); } catch (e) { if (v) return { v, texto: '', arquivos: [] }; throw e; }
  },
  async lista() {
    const r = await fetch('https://api.github.com/repos/JefteHub/soberana/releases?per_page=20', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!r.ok) {
      const hora = +r.headers.get('x-ratelimit-reset'), limite = r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0');
      throw Object.assign(Error('sem resposta'), { aviso: limite && hora ? `O GitHub limitou as consultas da sua rede. Tente de novo às ${new Date(hora * 1000 + 6e4).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`
        : 'O GitHub não respondeu agora. Tente de novo em alguns minutos.' });
    }
    // O mesmo endereço também guarda as versões só da engine, sem "-windows" no nome.
    let melhor = null;
    for (const x of await r.json()) {
      const v = /^v(\d+(?:\.\d+){1,2})-windows$/.exec(x.tag_name || '')?.[1];
      if (v && !x.draft && !x.prerelease && this.maior(v, melhor ? melhor.v : VERSAO)) melhor = { v, texto: String(x.body || ''), arquivos: x.assets || [] };
    }
    return melhor;
  },
  ocupado: () => !!document.querySelector('dialog[open]') || emPartida(),
  // Tela única do aviso: título, texto em HTML e botões [nome, ação, destaque].
  tela(titulo, html, botoes) {
    const d = $('#nova-versao');
    d.innerHTML = `<form method="dialog"><h2 id="at-titulo">${esc(titulo)}</h2>${html}<div class="botoes">${botoes.map(([t, , forte], i) => `<button type="button" data-at="${i}" class="${forte ? 'forte' : ''}">${t}</button>`).join('')}</div></form>`;
    for (const b of $$('[data-at]', d)) b.onclick = () => { d.close(); botoes[+b.dataset.at][1]?.(); };
    if (!d.open) d.showModal();
  },
  // Tamanho pela lista do GitHub e espaço no disco do programa. Sem esses dados, o aviso aparece sem a tabela.
  async espaco(n) {
    try {
      const [livre, disco, instalada, usa] = await motor.invoke('atualizacao_espaco'), a = n.arquivos?.find((x) => x.name.endsWith(instalada ? '-setup.exe' : '_sem_instalar.zip'));
      return a ? { baixa: a.size, ocupa: 0, precisa: a.size + usa, livre, disco } : null;
    } catch { return null; }
  },
  async mostra(n) {
    const antes = this.ocupado(); // quem procurou a versão pelos Ajustes já está numa tela e espera a resposta na hora
    const [e, fotos] = await Promise.all([this.espaco(n), novidades.daVersao(n.v)]);
    if (!antes && this.ocupado()) return void setTimeout(() => this.mostra(n), 5000); // outra tela foi aberta enquanto as fotos vinham
    const itens = n.texto.split(/\r?\n/).map((l) => /^\s*[-*] (?!\*\*`)(.+)/.exec(l)?.[1].replace(/[*`]|\[([^\]]*)\]\([^)]*\)/g, '$1')).filter(Boolean).slice(0, 6);
    this.tela(`Soberana ${n.v} disponível`, `${fotos.length ? novidades.html(fotos) : itens.length ? `<ul>${itens.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <p>A nova versão entra no lugar da atual. Suas partidas, estudos e ajustes continuam aqui.</p>${e ? htmlEspaco(e) : ''}`,
    [['Mais tarde', () => { cfg.adiada = { v: n.v, ate: Date.now() + 3 * 864e5 }; salvaCfg(); }], ['Atualizar agora', () => this.agora(n), true]]);
  },
  falha(n, x) {
    this.tela('A atualização não terminou', `<p>${esc(String(x.message || x))}</p>`, [['Fechar'], ['Abrir página de download', () => motor.abreVersao(n.v).catch((e) => avisa(String(e.message || e))), true]]);
  },
  // Um download por vez, mesmo que o automático já tenha começado.
  baixa(n) {
    if (!this.baixando) this.and = new Andamento();
    this.baixando ??= motor.baixaVersao(n.v, (feito, total) => { this.and.nota('baixa', feito, total); this.and.pinta($('#nova-versao')); })
      .then(() => { this.pronta = n.v; }).finally(() => { this.baixando = null; });
    return this.baixando;
  },
  async agora(n) {
    let segue = true;
    this.tela(`Baixando a Soberana ${n.v}`, new Andamento().html(), [['Continuar usando a Soberana', () => { segue = false; }]]);
    try { if (this.pronta !== n.v) await this.baixa(n); } catch (x) { if (segue) this.falha(n, x); else avisa(String(x.message || x)); return; }
    if (segue) await this.instala(n); else this.avisaPronta(n);
  },
  avisaPronta(n) { avisa(`Soberana ${n.v} baixada. Ela será instalada na próxima vez que você abrir o programa.`); },
  async instala(n) {
    this.tela('Atualizando a Soberana', '<progress></progress><p>O programa vai fechar e abrir de novo em alguns segundos.</p>', []);
    motor.ligado = false; // a engine fecha de propósito, sem aviso de erro
    try { await guardadas.grava(); await motor.instalaVersao(); } catch (x) { this.pronta = null; this.falha(n, x); ligaMotor(); }
  },
  // Ao iniciar: em silêncio quando não há internet ou novidade, e nunca por cima de uma partida.
  async inicio() {
    if (cfg.buscaAtualizacoes === false) return;
    const n = await this.consulta().catch(() => null);
    if (!n) return;
    if (cfg.atualizarAutomaticamente) {
      // Baixa em segundo plano. A instalação fica para a próxima abertura, antes de a janela aparecer.
      try { await this.baixa(n); this.avisaPronta(n); return; } catch { /* segue para o aviso comum */ }
    }
    if (cfg.adiada?.v === n.v && cfg.adiada.ate > Date.now()) return;
    const tenta = () => { if (cfg.buscaAtualizacoes === false) return; if (this.ocupado()) setTimeout(tenta, 5000); else this.mostra(n); };
    tenta();
  },
};
document.getElementById('abre-atualizacoes').onclick = () => {
  const d = $('#atualizacoes'), b = $('#at-buscar'), a = $('#at-auto');
  $('#at-versao').textContent = `Você usa a versão ${VERSAO}.`;
  b.checked = cfg.buscaAtualizacoes !== false;
  const mostra = () => { a.disabled = !b.checked; a.checked = b.checked && cfg.atualizarAutomaticamente === true; };
  mostra();
  b.onchange = () => { cfg.buscaAtualizacoes = b.checked; if (!b.checked) cfg.atualizarAutomaticamente = false; mostra(); salvaCfg(); };
  a.onchange = () => { cfg.atualizarAutomaticamente = a.checked; salvaCfg(); };
  d.showModal();
};
document.getElementById('at-novidades').onclick = () => { $('#atualizacoes').close(); novidades.mostra(); };
document.getElementById('at-agora').onclick = async () => {
  const b = $('#at-agora'); b.disabled = true; $('#at-versao').textContent = 'Buscando atualizações…';
  try {
    const n = await atualiza.consulta(true);
    if (n) { $('#atualizacoes').close(); atualiza.mostra(n); } else $('#at-versao').textContent = `A Soberana está atualizada (versão ${VERSAO}).`;
  } catch (e) { $('#at-versao').textContent = e.aviso || 'Não foi possível buscar atualizações. Confira a conexão.'; }
  b.disabled = false;
};
addEventListener('load', () => setTimeout(() => { novidades.inicio(); atualiza.inicio(); baseFinais.oferece(); }, 4000));
