'use strict';
// Download da base de finais de 5 ou 6 peças. Pode continuar com o programa em uso e depois de uma queda.
const baseFinais = {
  limite: 0, falta: null, rodando: false, erro: '', and: null,
  consulta: (limite) => motor.invoke('base_falta', { limite }), // null: já está pronta
  // true quando a base deste limite já pode ser usada. Senão, deixa o pedido de download na tela.
  async pronta(limite) {
    if (this.rodando) return limite <= 4;
    if (limite <= 4) { this.falta = null; this.limite = 0; return true; }
    this.erro = ''; const f = await this.consulta(limite);
    this.falta = f; this.limite = f ? limite : 0; this.desenha();
    return !f;
  },
  desenha() {
    const el = $('#base-baixa'), bt = (id, t, c = '', off = '') => `<button type="button" id="${id}" class="${c}" ${off}>${t}</button>`;
    el.hidden = !this.rodando && !this.falta;
    for (const b of $$('#base-pasta, #base-confere')) b.hidden = !el.hidden;
    if (el.hidden) return;
    if (this.rodando) {
      if (!$('#bb-para')) { el.innerHTML = `<p id="bb-texto"></p>${this.and.html()}${bt('bb-para', 'Pausar')}`; $('#bb-para').onclick = () => motor.invoke('base_para'); }
      $('#bb-texto').textContent = `${this.and.fase === 'extrai' ? 'Instalando' : 'Baixando'} a base de ${this.limite} peças`; this.and.pinta(el);
      return;
    }
    el.innerHTML = `${this.erro ? `<p class="${this.erro.startsWith('Download pausado') ? '' : 'bb-erro'}">${esc(this.erro)}</p>` : ''}${htmlEspaco(this.falta)}
      <div class="botoes">${bt('bb-vai', this.falta.ja ? 'Continuar download' : 'Baixar', 'forte', cabe(this.falta) ? '' : 'disabled')}${bt('bb-disco', 'Mudar o disco')}${bt('bb-pasta', 'Já tenho os arquivos')}</div>`;
    $('#bb-vai').onclick = () => this.baixa(this.limite); $('#bb-pasta').onclick = () => trocaBase('pasta'); $('#bb-disco').onclick = () => this.disco();
  },
  async disco() {
    try { if (await motor.invoke('base_destino')) await this.pronta(this.limite); } catch (x) { this.erro = String(x.message || x); this.desenha(); }
  },
  async baixa(limite) {
    if (this.rodando) return;
    Object.assign(this, { rodando: true, limite, erro: '', and: new Andamento() }); $('#base-baixa').innerHTML = ''; this.desenha();
    const solta = await window.__TAURI__.event.listen('base', (e) => { this.and.nota(...e.payload); this.desenha(); });
    let erro = '';
    try { await motor.invoke('base_baixa', { limite }); } catch (x) { erro = String(x.message || x); }
    solta?.(); this.rodando = false;
    if (erro) {
      this.falta = await this.consulta(limite).catch(() => null) || this.falta || { baixa: 0, ocupa: 0, precisa: 0, livre: 0, disco: '', ja: 0 };
      this.erro = erro; this.desenha(); if (!$('#ajustes').open) avisa(erro); return;
    }
    this.falta = null; this.limite = 0; this.desenha();
    cfg.baseOn = true; cfg.baseLimite = limite; salvaCfg();
    this.liga();
  },
  // Trocar a base reinicia a engine: espera a partida, a revisão ou o puzzle em curso.
  liga() {
    if (baseOcupada() || trocandoBase || ligando || emPartida()) return void setTimeout(() => this.liga(), 1500);
    reiniciaComBase().then(() => avisa(motor.avisoBase || `Base de ${motor.base.pieces} peças ativa.`));
  },
  // Uma vez só, para quem ainda usa a de 4 peças.
  async oferece() {
    if (cfg.baseOferta || cfg.baseOn === false || (cfg.baseLimite || 4) > 4) return;
    if (!motor.ligado) return void setTimeout(() => this.oferece(), 3000); // engine ainda abrindo, ou boas-vindas na tela
    const f = await this.consulta(6).catch(() => undefined);
    if (f === undefined) return;
    if (atualiza.ocupado()) return void setTimeout(() => this.oferece(), 8000);
    cfg.baseOferta = true; salvaCfg();
    if (!f) { cfg.baseLimite = 6; salvaCfg(); return this.liga(); }
    atualiza.tela('Base de finais de 6 peças', `<p>Com ela, a Soberana sabe o resultado exato de qualquer final com até 6 peças, na análise e no jogo. Você pode usar o programa enquanto baixa.</p>${htmlEspaco(f)}`,
      [['Agora não'], [cabe(f) ? 'Baixar' : 'Escolher outro disco', async () => { this.falta = f; this.limite = 6; if (cabe(f)) this.baixa(6); $('#abre-ajustes').click(); if (!cabe(f)) this.disco(); }, true]]);
  },
};
