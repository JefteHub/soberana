'use strict';
function opcoesTempo() {
  const icone = IC('<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>');
  return `<label>${icone}Jogar com relógio<input id="cronometro" role="switch" type="checkbox" ${cfg.cronometro ? 'checked' : ''}></label>
    <div class="tempo-jogo" ${cfg.cronometro ? '' : 'hidden'}>
      <div role="group" aria-label="Ritmos rápidos">${[[1,0],[3,2],[5,0],[10,5]].map(([m,s]) =>
        `<button data-ritmo-jogo="${m},${s}" aria-pressed="${cfg.minutos === m && cfg.incremento === s}" title="${m} min e ${s} s de incremento">${icRitmo(tipoRitmo(m * 60, s))}${m} + ${s}</button>`).join('')}</div>
      <label>Minutos<input id="minutos" type="number" min="1" max="180" value="${cfg.minutos}"></label>
      <label>Incremento (s)<input id="incremento" type="number" min="0" max="120" value="${cfg.incremento}"></label>
    </div>`;
}
function marcaRitmo() {
  document.querySelectorAll('[data-ritmo-jogo]').forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.ritmoJogo === [cfg.minutos, cfg.incremento].join(',')));
}
function criaRelogio() {
  const ms = cfg.minutos * 60000;
  return cfg.cronometro ? { 1: ms, '-1': ms, iniciou: {}, inc: cfg.incremento * 1000, desde: 0 } : null;
}
function restante(j, cor, agora = Date.now()) {
  const r = j.relogio;
  return Math.max(0, r[cor] - (r.desde && j.ponta.pos.vez === cor ? agora - r.desde : 0));
}
function textoTempo(ms) {
  const t = Math.ceil(ms / 1000);
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
function atualizaTempo() {
  const j = S.j, r = j?.relogio;
  if (!r || j.fim) return;
  const cor = j.ponta.pos.vez, ms = restante(j, cor);
  // No DXP, o relógio do adversário corre em tempo real; 3 s de folga cobrem o atraso da rede.
  if (j.dxp && cor === j.eu) { // no DXP, j.eu é o lado do adversário
    const d = j.dxp, real = (d.real || 0) + (r.desde ? Date.now() - r.desde : 0);
    if (real > d.minutos * 60000 + 3000) return DXP.finalizar(j, { vence: -cor, motivo: 'Tempo esgotado.' });
    if (ms <= 0) return;
  }
  if (ms <= 0) {
    if (j.dxp) return DXP.finalizar(j, { vence: -cor, motivo: 'Tempo esgotado.' });
    if (j.pensando || S.aba === 'jogar') motor.para();
    fecha(j, { vence: -cor, motivo: 'tempo esgotado' });
    if (S.aba === 'jogar') pinta(); else avisa('Tempo esgotado na partida.');
    pensa();
  } else if (S.aba === 'jogar') {
    const el = document.querySelector('[data-relogio="' + cor + '"]');
    if (el && el.textContent !== textoTempo(ms)) el.textContent = textoTempo(ms);
  }
}
function registraTempo(j) {
  const r = j.relogio, cor = j.ponta.pos.vez, t = Date.now();
  if (!r) return true;
  if (!restante(j, cor, t)) { atualizaTempo(); return false; }
  r[cor] = restante(j, cor, t) + r.inc;
  r.iniciou[cor] = true;
  r.desde = r.iniciou[-cor] ? t : 0;
  return true;
}
function comandoTempo(j) {
  const r = j.relogio;
  if (!r) return 'movetime ' + (j.segundos || cfg.tempoJogo) * 1000; // no torneio, o tempo é o dele
  return `wtime ${restante(j,1)} btime ${restante(j,-1)} winc ${r.inc} binc ${r.inc}`;
}
addEventListener('load', () => setInterval(atualizaTempo, 100)); // app.js ainda não existe quando este arquivo carrega

