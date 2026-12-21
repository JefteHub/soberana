'use strict';
// Confirmação antes de fechar o programa. A janela avisa pelo evento "fechar"; responder com "fechar_visto" segura o fechamento.
const fechar = {
  // Diz o que se perde. Análises, estudos e ajustes já ficam guardados sozinhos.
  perde() {
    if (S.j && !S.j.fim && !S.j.montando && S.j.arv.raiz.filhos.length) return 'Sua partida contra a Soberana ainda não terminou e não fica guardada.';
    if (fundo.revisoes.size) return 'A revisão ainda não terminou. Se sair agora, ela começa do zero na próxima vez.';
    if (atualiza.baixando) return 'A atualização ainda está sendo baixada. Se sair agora, o download recomeça depois.';
    return '';
  },
  sai() { motor.ligado = false; return Promise.race([guardadas.grava().catch(() => {}), espera(1500)]).then(() => motor.invoke('sair')); },
  pede() {
    const d = $('#sair'), perde = this.perde();
    if (cfg.confirmaSair === false && !perde) return this.sai();
    if (d.open) return;
    $('#sair-texto').textContent = perde || 'Suas análises, seus estudos e seus ajustes já estão guardados.';
    $('#sair-texto').classList.toggle('perde', !!perde);
    $('#sair-nao').checked = false; $('#sair-nao').parentElement.hidden = !!perde;
    d.returnValue = ''; d.showModal(); $('#sair-fica').focus();
  },
};
$('#sair').addEventListener('close', () => {
  if ($('#sair').returnValue !== 'sair') return;
  if ($('#sair-nao').checked) { cfg.confirmaSair = false; salvaCfg(); }
  fechar.sai();
});
window.__TAURI__?.event.listen('fechar', () => { motor.invoke?.('fechar_visto'); fechar.pede(); });
