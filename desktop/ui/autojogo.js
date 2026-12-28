'use strict';
// Autojogo: a Soberana e os sósias jogam entre si e a pessoa assiste. Cada lado tem quem joga, nível e jeito.
// S.j.auto guarda a partida em andamento: { 1: lado, '-1': lado, pausado, um, serie }. S.j.eu fica 0: ninguém joga pela tela.
const Autojogo = {
  ligado: () => cfg.rival === 'a',
  // cfg.auto[cor] = { quem: '' (Soberana) ou id do sósia, nivel, jeito }
  escolha(cor) {
    if (!cfg.auto) { const s = sosias.acha(cfg.sosia); cfg.auto = { 1: { quem: s?.id || '', nivel: NIVEIS.length - 1, jeito: 'n' }, '-1': { quem: '', nivel: NIVEIS.length - 1, jeito: 'n' } }; }
    return cfg.auto[cor];
  },
  lado(cor) { const e = this.escolha(cor); return { quem: e.quem, sosia: e.quem ? sosias.acha(e.quem) || null : null, nivel: NIVEIS[e.nivel] ? e.nivel : NIVEIS.length - 1, jeito: JEITO[e.jeito] ? e.jeito : 'n' }; },
  falta() { for (const c of [1, -1]) { const l = this.lado(c); if (l.quem && !l.sosia) return `Escolha quem joga de ${COR[c].toLowerCase()}.`; } return ''; },
  nome: (l) => (l.sosia ? nomeSosia(l.sosia) : 'Soberana'),
  // Na lista e na aba cabe pouco: mestre pelo sobrenome, os outros pelo apelido.
  curto: (l) => (!l.sosia ? 'Soberana' : l.sosia.mestre ? l.sosia.nome.split(' ').at(-1) : l.sosia.nome),
  comNivel(l) { return `${this.nome(l)} (${nomeNivel(l.nivel)})`; },
  rosto: (l) => (l.p ? Torneios.rosto(l.p) : l.sosia ? pedraSosia(l.sosia.nome) : ROSTO),
  frase() { return [1, -1].map((c) => this.nome(this.lado(c))).join(' × '); },
  troca() { const a = cfg.auto; this.escolha(1); [a[1], a[-1]] = [a[-1], a[1]]; salvaCfg(); },

  // ---------- partida ----------
  // Série: a cada partida as cores se trocam. pontos[0] é de quem começou de brancas.
  comeca(serie) {
    const l = [this.lado(1), this.lado(-1)], total = cfg.autoTotal || 1;
    serie ||= { n: 1, total, lados: l, pontos: [0, 0], empates: 0 };
    const inv = serie.n % 2 === 0;
    return { 1: serie.lados[inv ? 1 : 0], '-1': serie.lados[inv ? 0 : 1], pausado: false, serie };
  },
  // Quanto o lance fica na tela antes do próximo. É só para assistir: a engine pensa o mesmo tempo nos três, e o relógio não anda na pausa.
  ritmos: { r: ['Curta', 250], n: ['Normal', 1100], c: ['Longa', 3000] },
  pausa: () => Autojogo.ritmos[cfg.autoRitmo]?.[1] ?? 1100,
  para(j, fora = false) {
    if (!j?.auto || j.fim || j.auto.pausado) return;
    const r = j.relogio; if (r) { const c = j.ponta.pos.vez; r[c] = restante(j, c); j.auto.corria = !!r.desde || !!j.auto.espera; j.auto.espera = false; r.desde = 0; }
    Object.assign(j.auto, { pausado: true, fora, um: false }); j.passo = null; j.pensando = false; motor.para();
    if (S.aba === 'jogar') pinta(false);
  },
  segue(j, um = false) {
    if (!j?.auto || j.fim || !j.auto.pausado) return;
    Object.assign(j.auto, { pausado: false, fora: false, um }); if (j.relogio && j.auto.corria) j.relogio.desde = Date.now();
    if (j.arv.atual !== j.ponta) { j.arv.atual = j.ponta; pinta(); }
    vezDaEngine();
  },
  // Chamada depois de cada lance. Com a pessoa em outra aba, a partida espera por ela.
  // Depois vem a pausa para assistir, com o relógio parado: ela não tira tempo de ninguém.
  async proximo(j) {
    if (S.j !== j || j.fim || j.auto.pausado) return;
    if (S.aba !== 'jogar') return this.para(j, true);
    if (j.auto.um) return this.para(j);
    const r = j.relogio, passo = j.passo, corre = !!r?.desde; if (corre) { r.desde = 0; j.auto.corria = j.auto.espera = true; }
    await espera(this.pausa()); if (S.j !== j || j.fim || j.passo !== passo || j.auto.pausado) return;
    j.auto.espera = false; if (corre) r.desde = Date.now();
    vezDaEngine();
  },
  voltou() { const j = S.j; if (j?.auto?.fora && j.auto.pausado && !j.fim) setTimeout(() => { if (S.j === j && S.aba === 'jogar') this.segue(j); }); },
  encerra(j) { // sem resultado, fora das partidas guardadas
    motor.para(); j.passo = null; j.pensando = false; if (j.relogio) j.relogio.desde = 0;
    j.fim = { vence: 0, motivo: 'interrompida', sem: true }; j.auto.serie.total = j.auto.serie.n;
    this.cabecalho(j, '*'); pinta(); pensa();
  },
  cabecalho(j, res) {
    const h = new Date();
    Object.assign(j.arv.cab, { Event: 'Autojogo no Soberana', Date: `${h.getFullYear()}.${String(h.getMonth() + 1).padStart(2, '0')}.${String(h.getDate()).padStart(2, '0')}`, White: this.comNivel(j.auto[1]), Black: this.comNivel(j.auto[-1]), Result: res });
    if (j.auto.serie.total > 1) j.arv.cab.Round = String(j.auto.serie.n);
  },
  fecha(j, f) {
    const s = j.auto.serie; this.cabecalho(j, f.vence === 1 ? '2-0' : f.vence ? '0-2' : '1-1');
    if (f.vence) s.pontos[(f.vence === 1) === (s.n % 2 === 1) ? 0 : 1]++; else s.empates++;
    if (j.arv.raiz.filhos.length) {
      const g = dado('partidas') || [];
      g.unshift({ auto: true, r: f.vence ? COR[f.vence] : 'Empate', n: `${this.curto(j.auto[1])} × ${this.curto(j.auto[-1])}`, d: new Date().toLocaleDateString('pt-BR'), eu: 0, t: pdn(j.arv) });
      if (g.length > 200) g.splice(g.findLastIndex((x) => x.auto), 1); // não tira do histórico as partidas da pessoa
      dado('partidas', g);
    }
    if (s.n < s.total) j.auto.timer = setTimeout(() => { if (S.j === j && S.aba === 'jogar' && !$('dialog[open]')) this.outra(j); }, 4000);
  },
  outra(j) { const s = j.auto.serie; clearTimeout(j.auto.timer); if (S.j === j && s.n < s.total) comeca({ ...s, n: s.n + 1 }); },

  // ---------- telas ----------
  // Na tela de nova partida, no lugar do adversário, do nível e da cor.
  htmlNova() {
    const l = (c) => { const x = this.lado(c), some = x.quem && !x.sosia; return `<button data-acao="${c === 1 ? 'auto-brancas' : 'auto-pretas'}" title="Escolher quem joga de ${COR[c].toLowerCase()}">${this.rosto(x)}<span><strong>${some ? 'Escolher jogador' : esc(this.nome(x))}</strong><small><i class="pedrinha ${c === 1 ? 'clara' : ''}"></i>${COR[c]}, ${nomeNivel(x.nivel)}</small></span></button>`; };
    return `<section class="auto-lados">${l(1)}<button class="auto-gira" data-acao="auto-gira" title="Trocar as cores" aria-label="Trocar as cores">${IC('<path d="M8 4v15m0 0-4-4m4 4 4-4M16 20V5m0 0-4 4m4-4 4 4"/>')}</button>${l(-1)}</section>`;
  },
  htmlOpcoes() {
    const cheia = [1, -1].filter((c) => !NIVEIS[this.lado(c).nivel].go), T = [1, 2, 3, 5, 8, 15, 30, 60];
    const tempo = cfg.cronometro ? '' : `<div class="linha auto-tempo"><label for="tempoJogo">Tempo para pensar em cada lance</label>${cheia.length ? seletor('tempoJogo', T, T.includes(cfg.tempoJogo) ? cfg.tempoJogo : 2) : '<span class="fraco">Fixo nos níveis 1 a 8</span>'}</div>${cheia.length === 1 ? `<p class="fraco">Vale para as ${COR[cheia[0]].toLowerCase()}, que jogam com força total. Os níveis 1 a 8 têm força fixa.</p>` : ''}`;
    const s = (id, l, v) => `<select id="${id}">${l.map(([k, t]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    return `${tempo}<div class="linha"><label for="auto-total">Partidas</label>${s('auto-total', [[1, '1'], [2, '2, trocando as cores'], [4, '4, trocando as cores'], [10, '10, trocando as cores']], cfg.autoTotal || 1)}</div>
      <label>${IC('<path d="M5 4v16h5V4zM14 9v11h5V9z"/>')}Barra de avaliação<input type="checkbox" role="switch" id="auto-barra" ${cfg.autoBarra !== false ? 'checked' : ''}></label>`;
  },
  htmlRitmo() { return `<p class="auto-rot"><b>Pausa entre os lances</b><span>Não muda a força do jogo</span></p><div class="auto-ritmo" role="group" aria-label="Pausa entre os lances">${Object.entries(this.ritmos).map(([k, [t]]) => `<button data-auto-ritmo="${k}" aria-pressed="${(cfg.autoRitmo || 'n') === k}">${t}</button>`).join('')}</div>`; },
  htmlPlacar(j) {
    const s = j.auto.serie, [a, b] = s.lados; if (s.total < 2) return '';
    const v = (n) => `${n} ${n === 1 ? 'vitória' : 'vitórias'}`, iguais = this.comNivel(a) === this.comNivel(b);
    return `<div class="auto-placar"><p class="fraco">Partida ${s.n} de ${s.total}</p>${iguais ? '' : `<p><span>${esc(this.nome(a))}</span><b>${v(s.pontos[0])}</b></p><p><span>${esc(this.nome(b))}</span><b>${v(s.pontos[1])}</b></p>`}<p><span>Empates</span><b>${s.empates}</b></p></div>`;
  },
  htmlJogo(j) {
    const a = j.auto, f = j.fim, tem = j.arv.raiz.filhos.length, ic = (d) => IC(d);
    const topo = f ? `<h2>${f.sem ? 'Partida interrompida' : f.vence ? esc(this.nome(a[f.vence])) + ' venceu' : 'Empate'}</h2>${f.sem ? '' : `<p>${esc(textoFim(f))}</p>`}`
      : `<h2>${a.pausado ? 'Autojogo pausado' : `Vez das ${COR[j.ponta.pos.vez].toLowerCase()}`}</h2>${j.tablita ? `<p class="tablita">${j.tablita.escolhida ? 'Abertura' : 'Tablita'}: <b>${esc(j.tablita.nome)}</b>, ${esc(j.tablita.linha)}</p>` : ''}${j.sparring ? `<p class="tablita"><b>${j.sparring.dentro ? 'No livro.' : 'Fora do livro.'}</b></p>` : ''}`;
    const serie = a.serie.n < a.serie.total, botoes = f
      ? `${serie ? '<button class="forte" data-acao="auto-outra">Próxima partida</button>' : ''}<button class="${serie ? '' : 'forte'}" data-acao="revisa-partida" ${tem ? '' : 'disabled'}>Revisar partida</button>${serie ? '' : '<button data-acao="comeca">Jogar de novo</button><button data-acao="auto-inverte">Trocar as cores</button>'}<button data-acao="gif" ${tem ? '' : 'disabled'}>GIF ou vídeo</button><button data-acao="nova">Mudar partida</button>`
      : `${a.pausado ? `<button class="forte" data-acao="auto-segue">${ic('<path d="M6 4v16l14-8Z" fill="currentColor"/>')}Continuar</button><button data-acao="auto-um">${ic('<path d="M5 4v16l10-8ZM19 4v16"/>')}Um lance</button>` : `<button class="forte" data-acao="auto-para" title="Pausar (Espaço)">${ic('<path d="M8 5v14M16 5v14"/>')}Pausar</button>`}<button data-acao="auto-encerra">Encerrar</button>`;
    return `<div class="cartao jogo-atual auto">${topo}${this.htmlPlacar(j)}<div class="botoes">${botoes}</div>${f ? '' : this.htmlRitmo()}</div>`;
  },
  // Na janela Personalizar: os dois lados. A escolha de baixo vale para o lado marcado.
  htmlPersonaliza() {
    return `<div class="auto-ps" role="group" aria-label="Lado que você está escolhendo">${[1, -1].map((c) => { const x = this.lado(c); return `<button type="button" data-ps-lado="${c}" aria-pressed="${pers.lado === c}">${this.rosto(x)}<span><small><i class="pedrinha ${c === 1 ? 'clara' : ''}"></i>${COR[c]}</small><strong>${x.quem && !x.sosia ? 'Escolher jogador' : esc(this.nome(x))}</strong><small>${NIVEIS[x.nivel].go ? 'Nível ' + NIVEIS[x.nivel].n : 'Força total'}</small></span></button>`; }).join('')}</div>`;
  },
};
const ACAO_AUTO = {
  autojogo() {
    if (cfg.rival === 'a') cfg.rival = cfg.rivalAntes === 'c' && sosias.acha(cfg.sosia) ? 'c' : 's';
    else { cfg.rivalAntes = cfg.rival; cfg.rival = 'a'; Autojogo.escolha(1); }
    salvaCfg(); pinta(false);
  },
  'auto-brancas'() { pers.lado = 1; abrePersonaliza('rival'); },
  'auto-pretas'() { pers.lado = -1; abrePersonaliza('rival'); },
  'auto-gira'() { Autojogo.troca(); pinta(false); },
  'auto-para'() { Autojogo.para(S.j); },
  'auto-segue'() { Autojogo.segue(S.j); },
  'auto-um'() { Autojogo.segue(S.j, true); },
  'auto-encerra'() { Autojogo.encerra(S.j); },
  'auto-outra'() { Autojogo.outra(S.j); },
  'auto-inverte'() { Autojogo.troca(); comeca(); },
};
document.addEventListener('click', (e) => { const r = e.target.closest?.('[data-auto-ritmo]'); if (r) { cfg.autoRitmo = r.dataset.autoRitmo; salvaCfg(); for (const b of $$('[data-auto-ritmo]')) b.setAttribute('aria-pressed', b === r); } });
document.addEventListener('input', (e) => { const t = e.target; if (t.id === 'auto-total') cfg.autoTotal = +t.value; else if (t.id === 'auto-barra') cfg.autoBarra = t.checked; else return; salvaCfg(); });
