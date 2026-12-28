'use strict';
// Trabalho em segundo plano: a revisão de partidas e a análise dos erros usam uma engine só delas.
// Sair da aba não interrompe nada. As duas engines juntas não passam do limite de processadores dos Ajustes,
// e este trabalho espera enquanto a Soberana pensa numa partida.
const fundo = {
  motor: new Motor(1), revisoes: new Set(), dono: null, ligando: null, sono: 0,
  ativo() { return this.revisoes.size > 0 || !!erros.rodando || !!Torneios.rodando; },
  partida: () => !!S.j?.pensando || !!(S.j?.dxp?.jogando && !S.j.fim),
  liga() {
    clearTimeout(this.sono);
    if (this.motor.ligado) return;
    return this.ligando ??= this.motor.liga(() => {}, cfg.baseOn === false ? 0 : motor.base?.pieces ?? 4).finally(() => { this.ligando = null; });
  },
  async desliga() { clearTimeout(this.sono); if (this.ligando) await this.ligando.catch(() => {}); if (this.motor.ligado) await this.motor.desliga(); },
  // Sem trabalho por um tempo, a segunda engine fecha e devolve a memória.
  descansa() { clearTimeout(this.sono); if (!this.ativo()) this.sono = setTimeout(() => { if (!this.ativo()) this.desliga(); }, 30000); },
  cede() { if (this.motor.atual) this.motor.para(); },
  para(t) { if (!t) return; t.para = true; if (this.dono === t) this.cede(); },
  espera(t, sim) { if (!!t.espera !== sim) { t.espera = sim; t.aoEsperar?.(); } },

  // t: o trabalho que pede, com a marca "para". Uma busca interrompida pela partida recomeça depois.
  // Devolve null só quando o trabalho foi parado ou a engine não volta.
  async busca(t, pos, { ms, multi = 1 }) {
    for (let falhas = 0; falhas < 3;) {
      while (!t.para && (this.partida() || trocandoBase || ligando || (this.revisoes.size && t !== [...this.revisoes][0]))) { this.espera(t, true); await espera(100); }
      this.espera(t, false);
      if (t.para) return null;
      await this.liga();
      if (t.para) return null;
      const threads = motor.atual && !motor.atual.cancelada ? Math.max(1, cfg.threads >> 1) : cfg.threads;
      this.dono = t;
      this.motor.antes = async () => { await this.motor.opcao('Threads', threads); await this.motor.opcao('Hash', Math.min(128, cfg.hash)); };
      // Com menos processadores, pensa mais tempo: a revisão não perde qualidade.
      const b = await this.motor.busca(pos, { ms: Math.round(ms * cfg.threads / threads), multi });
      if (this.dono === t) this.dono = null;
      if (t.para) return null;
      if (b?.linhas[0]) return b;
      if (!this.motor.ligado || b) falhas++;
    }
    return null;
  },
};
// A engine principal divide os processadores só quando há trabalho em segundo plano, nunca durante uma partida.
function divideMotor() {
  if (typeof preparacao !== 'undefined' && preparacao?.medindo) return;
  return motor.opcao('Threads', fundo.ativo() && !fundo.partida() ? Math.max(1, cfg.threads >> 1) : cfg.threads);
}
// Andamento na aba da partida e no ícone da barra lateral.
function marcaFundo() {
  const r = [...fundo.revisoes][0], pronta = docs.l.some((d) => d.a?.pronta), b = $('.trilho [data-aba=analisar]');
  for (const d of docs.l) if (d.a?.rev) {
    const c = $(`#abas [data-doc="${d.id}"] .anel circle + circle`); if (c) c.style.strokeDashoffset = 100 - 100 * d.a.rev.i / d.a.rev.total;
  }
  if (!b) return;
  if (r && !S.rev) { b.dataset.fundo = 'anda'; b.style.setProperty('--feito', 100 * r.i / r.total + '%'); }
  else if (pronta) b.dataset.fundo = 'pronta'; else delete b.dataset.fundo;
}
// Uma revisão que terminou longe da vista abre no relatório quando a aba dela aparece.
function abrePronta() { if (S.aba === 'analisar' && S.a.pronta) { S.a.pronta = false; cfg.guia = 'relatorio'; marcaFundo(); } }
