'use strict';
// Base de finais na análise. Com poucas peças no tabuleiro, consulta a base para a posição e para cada lance possível
// e mostra numa tabela quais lances ganham, empatam e perdem com jogo perfeito. Só lê a base, sem calcular: não pesa na engine
// e roda junto com a análise. Fora do alcance da base, o cartão fica escondido.
const finais = { cache: new Map(), filtro: 'todos' };
const INVERTE = { win: 'perde', loss: 'ganha', draw: 'empata' };
// dtw = lances simples (das duas cores) até o fim. Conta só os lances de quem vence.
const lancesAteFim = (dtw) => (dtw >= 0 ? Math.ceil(dtw / 2) : null);
const chaveFinal = (pos) => `${Regras.fen(pos)}|${pos.rel || 0}|${pos.km?.[1] || 0},${pos.km?.[-1] || 0}`;
const alcanceBase = () => (motor.ligado && motor.base?.enabled ? motor.base.pieces : 0);

async function consultaFinal(pos) {
  const k = chaveFinal(pos);
  if (finais.cache.has(k)) return finais.cache.get(k);
  // Todas as consultas saem juntas; a engine responde na ordem.
  const aquiP = motor.sonda(pos), lances = await Promise.all(Regras.lances(pos).map(async (m) => {
    const f = Regras.aplica(pos, m), fim = Regras.fim([f]);
    if (fim) return { t: Regras.nota(m), res: fim.vence ? 'ganha' : 'empata', em: fim.vence ? 1 : null };
    const x = await motor.sonda(f);
    if (!x || !INVERTE[x.result]) return { t: Regras.nota(m), res: null, em: null };
    const res = INVERTE[x.result];
    return { t: Regras.nota(m), res, em: res === 'empata' || x.dtw < 0 ? null : res === 'ganha' ? Math.ceil((x.dtw + 1) / 2) : lancesAteFim(x.dtw) };
  })), aqui = await aquiP;
  const ordem = { ganha: 0, empata: 1, perde: 2 };
  // Vitórias mais rápidas primeiro; derrotas que resistem mais primeiro.
  lances.sort((a, b) => (ordem[a.res] ?? 3) - (ordem[b.res] ?? 3) || (a.res === 'ganha' ? (a.em ?? 999) - (b.em ?? 999) : (b.em ?? 0) - (a.em ?? 0)));
  const v = { aqui: aqui && aqui.result !== 'none' ? aqui : null, lances, ok: lances.some((l) => l.res) };
  if (!motor.ligado || (!aqui && lances.length)) return v; // engine caiu ou não respondeu: não guarda
  if (finais.cache.size > 300) finais.cache.clear();
  finais.cache.set(k, v);
  return v;
}

const htmlFinais = () => '<div class="cartao finais" id="finais" hidden></div>';
const RES_TXT = { ganha: 'Vitória', empata: 'Empate', perde: 'Derrota' };
const FILTROS = [['todos', 'Todos'], ['ganha', 'Ganham'], ['empata', 'Empatam'], ['perde', 'Perdem']];
function textoFinal(pos, v) {
  const a = v.aqui;
  if (!a) return '';
  const n = lancesAteFim(a.dtw), em = n ? ` em ${n} ${n === 1 ? 'lance' : 'lances'}` : '';
  return a.result === 'draw' ? 'Empate com jogo perfeito' : `Vitória das ${COR[a.result === 'win' ? pos.vez : -pos.vez].toLowerCase()}${em}`;
}
// Tabela com todos os lances da posição e o resultado de cada um pela base, com filtro por resultado.
function htmlConteudoFinais(pos, v) {
  const conta = { todos: v.lances.length, ganha: 0, empata: 0, perde: 0 };
  for (const l of v.lances) if (l.res) conta[l.res]++;
  const f = conta[finais.filtro] ? finais.filtro : 'todos', melhor = v.lances[0]?.res ? v.lances[0].t : null;
  const linhas = v.lances.filter((l) => f === 'todos' || l.res === f);
  const dist = (l) => (l.em ? `${l.em} ${l.em === 1 ? 'lance' : 'lances'}` : l.res === 'empata' ? '=' : '—');
  return `<div class="finais-topo"><strong>Base de finais${textoFinal(pos, v) ? `: <span class="${v.aqui.result}">${textoFinal(pos, v)}</span>` : ''}</strong>
      <small>${pecas(pos)} peças · vez das ${COR[pos.vez].toLowerCase()}${melhor ? ` · melhor lance: <b>${esc(verLance(melhor))}</b>` : ''}</small></div>
    <div class="finais-filtros" role="group" aria-label="Filtrar lances">${FILTROS.map(([k, t]) => `<button data-final-filtro="${k}" aria-pressed="${f === k}" ${conta[k] ? '' : 'disabled'}>${t} <span>${conta[k]}</span></button>`).join('')}</div><p class="fraco finais-nota">O resultado de cada lance se os dois jogarem perfeito depois dele.</p>
    <div class="finais-rola"><table class="finais-tabela"><thead><tr><th>Lance</th><th>Resultado</th><th>Fim em</th></tr></thead><tbody>${linhas.map((l) =>
      `<tr class="${l.res || ''}"><td><button data-final="${esc(l.t)}" title="Jogar ${esc(verLance(l.t))}">${esc(verLance(l.t))}${l.t === melhor ? ' <i title="Melhor lance">★</i>' : ''}</button></td><td>${RES_TXT[l.res] || 'Fora da base'}</td><td>${dist(l)}</td></tr>`).join('')}</tbody></table></div>`;
}
// Chamada a cada pintura do motor. Só consulta quando a posição muda.
function pintaFinais() {
  const el = $('#finais'); if (!el) return;
  const n = agora(), pos = n?.pos, lim = alcanceBase();
  if (!pos || S.edit || lendo() || !lim || pecas(pos) > lim || acabou(n)) { el.hidden = true; el.dataset.k = ''; return; }
  const k = chaveFinal(pos);
  if (el.dataset.k === k) return;
  el.dataset.k = k;
  const mostra = (v) => { if (!el.isConnected || el.dataset.k !== k) return; el.hidden = !v.ok; el.innerHTML = v.ok ? htmlConteudoFinais(pos, v) : ''; };
  const pronto = finais.cache.get(k);
  if (pronto) return mostra(pronto);
  consultaFinal(pos).then(mostra, () => { el.hidden = true; });
}
function cliqueFinais(t) {
  const fl = t.closest('[data-final-filtro]');
  if (fl) { finais.filtro = fl.dataset.finalFiltro; const el = $('#finais'); if (el) el.dataset.k = ''; pintaFinais(); return true; }
  const b = t.closest('[data-final]'); if (!b) return false;
  const m = Regras.acha(agora().pos, b.dataset.final); if (m) lanceHumano(m, false);
  return true;
}
