'use strict';

// DamExchange 01, damas brasileiras, posições A e B (32 casas).
// O transporte acrescenta o NUL. Os números de casa começam em 1 (b8).
const DXP = (() => {
  const num = (n, casas = 2) => String(n).padStart(casas, '0');
  const nome = 'Soberana'.padEnd(32);
  const resposta = codigo => 'A' + nome + codigo;
  const tabuleiro = pos => (pos.vez === 1 ? 'W' : 'Z') + pos.p.map(v => 'ZzewW'[v+2]).join('');
  function lerTabuleiro(s) {
    if (!/^[WZ][wWzZe]{32}$/.test(s)) return null;
    const pos = Regras.inicial();
    pos.vez = s[0] === 'W' ? 1 : -1;
    pos.p = Array.from(s.slice(1), x => 'ZzewW'.indexOf(x) - 2);
    if (pos.p.slice(0,4).includes(1) || pos.p.slice(-4).includes(-1)) return null;
    for (const cor of [1,-1]) {
      const n = pos.p.filter(v => v*cor > 0).length;
      if (!n || n > 12) return null;
    }
    return Regras.lances(pos).length ? pos : null;
  }
  function convite(d) {
    if (d.rodada % 2 === 1) {
      d.abertura = null;
      if (d.sortear) {
        const a = sorteiaTablita();
        let pos = Regras.inicial();
        for (const t of a.lances) pos = Regras.aplica(pos, Regras.acha(pos, t));
        d.abertura = { nome: a.nome, pos };
      }
    }
    d.cor = d.rodada % 2 ? d.primeira : -d.primeira;
    return 'R01' + nome + (d.cor === 1 ? 'Z' : 'W') + num(d.minutos, 3) + num(d.limite, 3)
      + (d.abertura ? 'B' + tabuleiro(d.abertura.pos) : 'A');
  }

  // Cada unidade é a média de duas partidas com posição e ritmo iguais e cores trocadas.
  // Intervalo conservador de Hoeffding para médias em [0,1], no tamanho planejado.
  function estimativa(resultados) {
    let soma = 0, pares = 0;
    for (let i = 1; i < resultados.length; i += 2) {
      const a = resultados[i-1], b = resultados[i];
      if (a.chave !== b.chave || a.cor !== -b.cor || a.ponto == null || b.ponto == null) continue;
      soma += (a.ponto + b.ponto) / 2;
      pares++;
    }
    if (!pares) return null;
    const p = soma / pares, erro = Math.sqrt(Math.log(40) / (2 * pares));
    const elo = x => x <= 0 ? -Infinity : x >= 1 ? Infinity : Math.round(400 * Math.log10(x/(1-x)));
    return { pares, elo: elo(p), min: elo(p-erro), max: elo(p+erro) };
  }
  function placar(d) {
    if (d.total === 1) return '';
    const r = d.resultados, e = estimativa(r);
    const valor = n => !Number.isFinite(n) ? n < 0 ? '−∞' : '+∞' : n > 0 ? '+'+n : String(n);
    const v = r.filter(x => x.ponto === 1).length, emp = r.filter(x => x.ponto === .5).length;
    const p = r.filter(x => x.ponto === 0).length, sem = r.length - v - emp - p;
    const delta = e && Number.isFinite(e.elo) ? 'Δ Elo ' + valor(e.elo) : 'Elo inconclusivo';
    let faixa = '';
    if (e && r.length === d.total && 2*e.pares === d.total) {
      faixa = e.min === -Infinity && e.max === Infinity ? ' · Amostra insuficiente para limitar a diferença'
        : ' · IC 95% de ' + valor(e.min) + ' a ' + valor(e.max);
    }
    return `<div class="dxp-serie"><strong>Partida ${d.rodada} de ${d.total}</strong>
      <div class="dxp-placar"><span><b>${v}</b>Vitórias</span><span><b>${emp}</b>Empates</span><span><b>${p}</b>Derrotas</span></div>
      ${sem ? `<div>Sem resultado · ${sem}</div>` : ''}
      <div class="fraco">${e ? delta + faixa + ' · ' + e.pares + (e.pares === 1 ? ' par' : ' pares') : 'Elo disponível após um par válido.'}</div></div>`;
  }
  // A numeração dos lances pode partir de a1. O diagrama B continua de cima para baixo.
  const casa = (s, baixo) => num((baixo ? s ^ 28 : s) + 1);
  const lance = (m, ms, baixo = false) => 'M' + num(Math.min(9999, Math.round(ms / 1000)), 4)
    + casa(m.cam[0], baixo) + casa(m.cam.at(-1), baixo) + num(m.cap.length) + m.cap.map(s => casa(s, baixo)).join('');
  function legal(pos, t, baixo = false) {
    if (!/^M\d{10}(?:\d\d){0,12}$/.test(t) || t.length !== 11 + 2 * Number(t.slice(9, 11))) return;
    const cap = (t.slice(11).match(/../g) || []).sort().join('');
    return Regras.lances(pos).find(m => casa(m.cam[0], baixo) + casa(m.cam.at(-1), baixo) === t.slice(5, 9)
      && m.cap.map(s => casa(s, baixo)).sort().join('') === cap);
  }

  let seq = 0, escuta;
  const op = { ouvir: false, iniciar: true, ip: '127.0.0.1', porta: 27531, cor: 1, minutos: 5, limite: 0, total: 1, sortear: false, baixo: false };
  function painel(P, j) {
    const d = j.dxp;
    if (d.config) {
      P.innerHTML = `<div class="cartao preparar-jogo dxp">
        <div class="linha"><h2>Duelo de engines</h2><button data-acao="nova">Voltar</button></div>
        <p class="fraco">DXP · Damas brasileiras · 8 × 8</p>
        <label>Conexão<select id="dxp-modo"><option value="0">Conectar ao adversário</option><option value="1">Aguardar neste PC</option><option value="2">Aguardar na rede local</option></select></label>
        <div class="dxp-par"><label>Endereço IP<input id="dxp-ip" maxlength="15"></label>
          <label>Porta<input id="dxp-porta" type="number" min="1" max="65535" value="${op.porta}"></label></div>
        <div class="dxp-par dxp-conv"><label>Convite<select id="dxp-inicio"><option value="1">A Soberana convida</option><option value="0">O adversário convida</option></select></label>
        <label>Casa 1 nos lances<select id="dxp-casas"><option value="0">b8 · Padrão</option><option value="1">a1 · pydraughts</option></select></label></div>
        <div class="dxp-total"><label>Partidas na série<input id="dxp-total" type="number" min="1" max="1000" value="${op.total}"></label>
        <div class="dxp-quantidade">${[1,10,50,100].map(n => `<button data-total-dxp="${n}">${n}</button>`).join('')}</div></div>
        <div id="dxp-opcoes">
          <label>Abertura<select id="dxp-abertura"><option value="0">Posição inicial</option><option value="1">Tablita sorteada · DXP de 32 casas</option></select></label>
          <label>Cor na primeira partida<select id="dxp-cor"><option value="1">Brancas</option><option value="-1">Pretas</option></select></label>
          <div class="dxp-par"><label>Minutos por lado<input id="dxp-min" type="number" min="1" max="999" value="${op.minutos}"></label>
          <label>Limite de lances<input id="dxp-lim" type="number" min="0" max="999" value="${op.limite}"></label></div>
          <small class="fraco">Use 0 para jogar sem limite de lances.</small>
        </div>
        <p class="fraco" id="dxp-guia"></p>
        <button class="forte" data-acao="dxpLiga"></button></div>`;
      const modo = $('#dxp-modo'), ip = $('#dxp-ip'), inicio = $('#dxp-inicio');
      modo.value = String(+op.ouvir); inicio.value = String(+op.iniciar); $('#dxp-cor').value = String(op.cor);
      const quant = $('#dxp-total'), abertura = $('#dxp-abertura');
      $('#dxp-casas').value = String(+op.baixo);
      $('#dxp-casas').onchange = e => op.baixo = !!+e.target.value;
      abertura.value = String(+op.sortear);
      abertura.onchange = () => op.sortear = !!+abertura.value;
      function quantia() {
        P.querySelectorAll('[data-total-dxp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.totalDxp === quant.value));
      }
      quant.oninput = quantia;
      P.querySelectorAll('[data-total-dxp]').forEach(b => b.onclick = () => { quant.value = b.dataset.totalDxp; quantia(); });
      quantia();
      function exibe() {
        ip.disabled = !!op.ouvir;
        ip.value = op.ouvir ? (op.ouvir === 2 ? 'Rede local' : '127.0.0.1') : op.ip;
        $('#dxp-opcoes').hidden = !op.iniciar;
        $('[data-acao=dxpLiga]').textContent = op.ouvir ? 'Aguardar conexão' : 'Conectar';
        $('#dxp-guia').textContent = (op.ouvir === 2 ? 'Use uma rede de confiança. O primeiro programa que conectar será o adversário. ' : '') +
          'No outro programa, escolha damas brasileiras, use a mesma porta e ' + (op.ouvir ? 'conecte à Soberana' : 'aguarde a conexão') + '. ' +
          (op.iniciar ? 'A cada par, a posição se repete com as cores trocadas.' : 'O adversário escolhe as cores e as posições. Combine a quantidade de partidas.');
      }
      ip.oninput = () => op.ip = ip.value.trim();
      modo.onchange = () => { op.ouvir = +modo.value; op.iniciar = !op.ouvir; inicio.value = String(+op.iniciar); exibe(); };
      inicio.onchange = () => { op.iniciar = !!+inicio.value; exibe(); };
      $('#dxp-cor').onchange = e => op.cor = +e.target.value;
      exibe();
      return;
    }
    const titulo = j.fim && !d.cancelado && d.total > 1 ? 'Série concluída' : j.fim ? (d.cancelado ? 'Duelo interrompido' : j.fim.vence ? (j.fim.vence === j.eu ? esc(d.rival) : 'Soberana') + ' venceu' : 'Empate')
      : d.jogando ? (j.ponta.pos.vez === j.eu ? 'Vez de ' + esc(d.rival) : 'A Soberana está pensando') : esc(d.estado);
    P.innerHTML = `<div class="cartao jogo-atual dxp"><div class="fraco">DXP · ${d.jogando ? d.minutos + ' min por lado' + (d.limite ? ' · ' + d.limite + ' lances' : '') : 'Porta ' + op.porta}</div>
      ${placar(d)}<h2>${titulo}</h2><p>${esc(j.fim ? j.fim.motivo : d.jogando ? 'Soberana × ' + d.rival : 'Confira a conexão e o convite no outro programa.')}</p>
      ${d.abertura?.nome ? `<p class="fraco">${esc(d.abertura.nome)}</p>` : ''}
      ${d.jogando && !j.fim ? `<p class="fraco" id="dxp-nota">${textoNota(d.nota)}</p>` : ''}
      <div class="botoes">${j.fim ? `<button class="forte" data-acao="dxp">Novo duelo</button>${j.ponta.pai ? '<button data-acao="dxpAnalisa">Analisar</button>' : ''}${d.total > 1 && d.registros.length ? '<button data-acao="dxpSalvar">Salvar série</button>' : ''}<button data-acao="nova">Voltar</button>`
      : '<button data-acao="dxpPara">Encerrar conexão</button>'}</div></div>${d.jogando ? htmlPartida(j.arv, 'Aguardando o primeiro lance.') : ''}`;
  }

  function configurar() {
    motor.para(); S.vivo = S.dica = null;
    S.j = { ...montagem(), dxp: { config: true } };
    pinta(); $('#painel').scrollTop = 0;
  }
  const ativo = j => S.j === j && !j.fim;
  // Avaliação da própria Soberana: alimenta a barra (n.cp) e a linha do painel.
  const textoNota = a => a ? `Avaliação da Soberana: ${fmt(a.cp, a.pos)} · profundidade ${a.d}` : 'Avaliação da Soberana: aguardando o primeiro cálculo';
  let quadroNota = 0;
  function anota(j, n, l) {
    if (!l || !ativo(j)) return;
    n.cp = l.cp;
    j.dxp.nota = { cp: l.cp, d: l.d, pos: n.pos };
    if (quadroNota || S.aba !== 'jogar' || S.j !== j) return;
    quadroNota = requestAnimationFrame(() => {
      quadroNota = 0;
      const el = $('#dxp-nota');
      if (el) el.textContent = textoNota(j.dxp.nota);
      pintaMotor();
    });
  }
  function mostrar(j) {
    if (S.aba === 'jogar' && S.j === j) pinta();
    else if (j.fim) avisa('Duelo DXP encerrado. Veja a aba Jogar.');
  }
  // Um lance decisivo precisa sair antes do encerramento, mesmo com IPC assíncrona.
  function envia(j, texto) {
    const d = j.dxp;
    d.saida = (d.saida || Promise.resolve()).then(() => motor.invoke('dxp_enviar', { id: d.id, texto }));
    return d.saida;
  }
  async function encerrar(j, texto) {
    clearTimeout(j.dxp.espera);
    const id = j.dxp.id;
    try { if (texto) await envia(j, texto); }
    catch { avisa('O adversário não recebeu o encerramento.'); }
    finally { await motor.invoke('dxp_fechar', { id }); }
  }
  function parar(j, motivo, texto) {
    if (!ativo(j)) return;
    if (j.pensando) motor.para();
    j.pensando = false;
    j.dxp.cancelado = true;
    j.fim = { motivo, vence: 0 };
    j.relogio = null;
    encerrar(j, texto);
    mostrar(j);
  }
  async function ligar() {
    if (!motor.ligado) return avisa('Aguarde a Soberana ficar pronta.');
    for (const [campo, chave] of [['porta','porta'], ['total','total'], ['min','minutos'], ['lim','limite']]) {
      if (!op.iniciar && !['porta','total'].includes(campo)) continue;
      const el = $('#dxp-' + campo);
      if (!el.value || !el.reportValidity()) return el.focus();
      op[chave] = +el.value;
    }
    const id = ++seq, ouvir = !!op.ouvir, ip = ouvir ? (op.ouvir === 2 ? '0.0.0.0' : '127.0.0.1') : op.ip;
    const d = { ...op, id, primeira: op.cor, rodada: 1, resultados: [], registros: [], estado: ouvir ? 'Aguardando conexão' : 'Conectando…' };
    const j = S.j = { ...montagem(), montando: false, dxp: d };
    mostrar(j);
    try {
      escuta ??= window.__TAURI__.event.listen('dxp', ({payload: [sessao, tipo, texto]}) => {
        const atual = S.j;
        if (atual?.dxp?.id !== sessao || atual.fim) return;
        const canal = atual.dxp;
        canal.fila = (canal.fila || Promise.resolve())
          .then(() => S.j?.dxp === canal && !S.j.fim && receber(S.j, tipo, texto))
          .catch(() => { if (S.j?.dxp === canal) parar(S.j, 'Falha na comunicação DXP.'); });
      });
      await escuta;
      if (ativo(j)) await motor.invoke('dxp_abrir', { id, ouvir, ip, porta: op.porta });
    } catch (e) { parar(j, String(e)); }
  }

  async function receber(j, tipo, t) {
    const d = j.dxp;
    if (tipo === 'erro') return parar(j, t);
    if (tipo === 'conectado') {
      d.estado = d.iniciar ? 'Aguardando resposta' : 'Aguardando convite';
      d.espera = setTimeout(() => {
        if (ativo(j) && !d.jogando) {
          d.estado = 'Confira quem envia o convite';
          mostrar(j);
        }
      }, 15000);
      mostrar(j);
      if (d.iniciar) await envia(j, convite(d));
      return;
    }
    if (t.startsWith('C')) { if (!d.jogando) d.chat = t.slice(1, 33); return; }
    if (d.aguarda) {
      if (t.startsWith('R') && !d.iniciar) { // confirmou pulando direto para o próximo convite (Águia Draughts)
        await concluir(j, d.aguarda, false);
        return S.j !== j && S.j?.dxp === d && receber(S.j, tipo, t);
      }
      if (!/^E[0-3][01]$/.test(t)) return parar(j, 'O adversário não confirmou o fim da partida.');
      if (t[1] !== '0' && d.aguarda.vence !== j.eu * (+t[1] - 2))
        return parar(j, 'Os programas discordaram do resultado. Série interrompida.');
      return concluir(j, d.aguarda, t[2] === '1');
    }
    if (t.startsWith('B')) return envia(j, 'K1');
    if (!d.jogando) {
      if (t.startsWith('R') && d.iniciar) return parar(j, 'Os dois programas enviaram convite. Escolha quem convida.', resposta(2));
      if (!d.iniciar) {
        // O Águia Draughts manda o diagrama com 50 casas também no 8x8: as 18 a mais vêm vazias.
        const pedido = /^R01(.{32})([WZ])(\d{3})(\d{3})(A|B([WZ][wWzZe]{32})(?:e{18})?)$/.exec(t);
        d.abertura = pedido?.[6] ? { pos: lerTabuleiro(pedido[6]) } : null;
        if (!pedido || !+pedido[3] || (d.abertura && !d.abertura.pos)) return parar(j, 'Use DXP 01, posição inicial ou 32 casas e pelo menos um minuto por lado.', resposta(t.startsWith('R01') ? 3 : 1));
        d.cor = pedido[2] === 'W' ? 1 : -1;
        d.minutos = +pedido[3]; d.limite = +pedido[4];
        d.rival = pedido[1];
        await envia(j, resposta(0));
        if (!ativo(j)) return;
      } else {
        // O Águia Draughts responde "A0", sem o nome de 32 caracteres.
        if (!/^A.{0,32}0$/.test(t)) return parar(j, 'O adversário não aceitou o convite. Confira o modo DXP e o tempo.');
        d.rival = t.slice(1, -1) || d.chat || '';
      }
      d.rival = d.rival.replace(/[^a-zA-ZÀ-ÿ0-9 ._+-]/g, '').trim() || 'Adversário';
      if (d.adversario && d.rival !== d.adversario) return parar(j, 'O adversário mudou durante a série.', 'E00');
      d.adversario = d.rival;
      if (d.abertura) {
        const pos = d.abertura.pos;
        j.arv = arvore(pos, Regras.fen(pos));
        j.ponta = j.arv.raiz;
      }
      d.jogando = true;
      clearTimeout(d.espera);
      j.eu = -d.cor;
      j.nivel = NIVEIS.length - 1;
      const ms = d.minutos * 60000;
      j.relogio = { 1: ms, '-1': ms, inc: 0, desde: Date.now() };
      d.real = 0;
      d.nota = null;
      Object.assign(j.arv.cab, { Event: 'Duelo DXP', Round: String(d.rodada), White: j.eu === 1 ? d.rival : 'Soberana',
        Black: j.eu === -1 ? d.rival : 'Soberana', TimeControl: (ms / 1000) + '+0' });
      turno(j);
      return;
    }
    if (/^E[0-3][01]$/.test(t)) {
      if (t[1] === '0') return finalizar(j, { sem: true, motivo: 'O adversário encerrou sem informar resultado.' }, 'E0' + t[2]);
      return finalizar(j, { vence: j.eu * (+t[1] - 2), motivo: 'Resultado informado pelo adversário.' }, 'E0' + t[2]);
    }
    // O Águia Draughts, quando o próprio relógio zera, pula o fim de partida e já manda o próximo convite.
    // A partida atual fica sem resultado e o convite novo é tratado normalmente.
    if (t.startsWith('R') && !d.iniciar) {
      if (j.pensando) motor.para();
      j.pensando = false;
      j.relogio.desde = 0;
      if (d.rodada >= d.total) return parar(j, 'O adversário encerrou a partida sem informar o resultado e pediu outra.', resposta(1));
      d.jogando = false;
      await concluir(j, { sem: true, motivo: 'O adversário passou para a próxima partida sem informar o resultado.' }, false);
      return S.j !== j && S.j?.dxp === d && receber(S.j, tipo, t);
    }
    const n = j.ponta, m = legal(n.pos, t, d.baixo);
    if (!m || n.pos.vez !== j.eu) return parar(j, 'Lance incompatível. Confira a variante brasileira e a casa 1 dos lances (b8 ou a1).', 'E00');
    aplicar(j, m, +t.slice(1, 5) * 1000);
  }

  function aplicar(j, m, informado) {
    const n = j.ponta, cor = n.pos.vez, r = j.relogio, agora = Date.now();
    const tempo = agora - r.desde;
    // O relógio do adversário usa o tempo real, como o dele mesmo conta. O tempo que ele informa
    // no lance não serve: o Águia Draughts informa 1 s mesmo quando gasta 12 s.
    r[cor] = restante(j, cor, agora);
    if (informado != null && r.desde) j.dxp.real = (j.dxp.real || 0) + tempo; // relogio.js: folga antes de declarar tempo
    if (!r[cor] && (informado == null || j.dxp.real > j.dxp.minutos * 60000 + 3000)) return finalizar(j, { vence: -cor, motivo: 'Tempo esgotado.' });
    r.desde = agora;
    if (cor !== j.eu) envia(j, lance(m, tempo, j.dxp.baixo)).catch(() => parar(j, 'Falha ao transmitir o lance.'));
    j.ponta = joga(n, m);
    if (cor !== j.eu && n.cp !== undefined) j.ponta.cp ??= n.cp; // a barra segue com a nota do lance escolhido
    if (j.arv.atual === n) {
      j.arv.atual = j.ponta;
      if (S.aba === 'jogar') som(m.cap.length);
    }
    const f = acabou(j.ponta);
    if (f) return finalizar(j, f);
    if (j.dxp.limite && plyDe(j.ponta) >= j.dxp.limite * 2)
      return finalizar(j, { sem: true, motivo: 'Limite de lances atingido. Partida sem resultado.' });
    turno(j);
  }

  async function turno(j) {
    const n = j.ponta;
    j.pensando = n.pos.vez !== j.eu;
    mostrar(j);
    if (!j.pensando) return;
    fundo.cede();
    try {
      const ls = Regras.lances(n.pos);
      let m = ls[0];
      if (ls.length > 1) {
        const b = await motor.busca(posUci(j.arv, n), { go: comandoTempo(j), multi: 1, base: 6,
          aoInfo: x => anota(j, n, x.linhas[0]) });
        if (!ativo(j) || j.ponta !== n || j.dxp.aguarda) return;
        m = b && Regras.acha(n.pos, b.melhor || '');
      }
      if (!m) return parar(j, 'A Soberana não conseguiu calcular o lance.', 'E00');
      aplicar(j, m);
    } catch { parar(j, 'Falha durante a partida.', 'E00'); }
  }

  async function finalizar(j, f, resposta) {
    if (!ativo(j) || j.dxp.aguarda) return;
    const d = j.dxp;
    if (j.pensando) motor.para();
    j.pensando = false;
    const r = j.relogio, cor = j.ponta.pos.vez;
    r[cor] = restante(j, cor); r.desde = 0;
    const fim = resposta || (f.sem ? 'E00' : 'E' + (2 + f.vence * d.cor) + '0');
    if (d.total === 1) {
      if (f.sem) return parar(j, f.motivo, fim);
      encerrar(j, fim);
      return concluir(j, f, false);
    }
    d.aguarda = f;
    d.jogando = false;
    d.estado = 'Confirmando o resultado';
    mostrar(j);
    if (!resposta) d.espera = setTimeout(() => {
      if (ativo(j) && d.aguarda) parar(j, 'O adversário não confirmou o resultado em 15 segundos.');
    }, 15000);
    try {
      await envia(j, fim);
      if (resposta && ativo(j)) await concluir(j, f, resposta[2] === '1');
    } catch { parar(j, 'Não foi possível concluir a rodada.'); }
  }

  async function concluir(j, f, stop) {
    const d = j.dxp;
    clearTimeout(d.espera);
    d.aguarda = null;
    const chave = [d.rival, d.minutos, d.limite, tabuleiro(j.arv.raiz.pos)].join('/');
    d.resultados.push({ chave, cor: d.cor, ponto: f.sem ? null : (1 + f.vence * d.cor) / 2 });
    const hoje = new Date();
    Object.assign(j.arv.cab, { Date: hoje.toLocaleDateString('sv-SE').replaceAll('-', '.'),
      Result: f.sem ? '*' : f.vence === 1 ? '2-0' : f.vence ? '0-2' : '1-1' });
    if (j.ponta.pai) d.registros.push(pdn(j.arv));
    if (j.ponta.pai && !f.sem) {
      const g = dado('partidas') || [];
      g.unshift({ dxp: true, r: f.vence ? f.vence === j.eu ? 'Derrota' : 'Vitória' : 'Empate',
        n: 'DXP · ' + d.rival, eu: d.cor, d: hoje.toLocaleDateString('pt-BR'), t: d.registros.at(-1) });
      // Uma série longa não deve expulsar as partidas manuais do histórico.
      if (g.length > 200) g.splice(g.findLastIndex(x => x.dxp), 1);
      dado('partidas', g);
    }
    if (stop || d.rodada >= d.total) {
      d.jogando = true;
      if (stop && d.rodada < d.total) return parar(j, 'O adversário encerrou a série.');
      j.fim = f;
      if (d.total > 1) encerrar(j);
      mostrar(j);
      return;
    }
    d.rodada++;
    d.estado = d.iniciar ? 'Aguardando resposta' : 'Aguardando convite';
    const nova = S.j = { ...montagem(), montando: false, dxp: d };
    mostrar(nova);
    if (d.iniciar) {
      try { await envia(nova, convite(d)); }
      catch { parar(nova, 'Não foi possível iniciar a próxima partida.'); }
    }
  }
  return { configurar, painel, ligar, finalizar, cancelar: () => parar(S.j, 'Conexão encerrada.', S.j.dxp.jogando ? 'E00' : null), legal, lance, estimativa, tabuleiro, lerTabuleiro, convite };
})();
