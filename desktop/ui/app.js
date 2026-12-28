'use strict';
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dado = (k, v) => {
  if (v === undefined) { try { return JSON.parse(localStorage.getItem('sob.' + k)); } catch { return null; } }
  try { localStorage.setItem('sob.' + k, JSON.stringify(v)); } catch { /* armazenamento cheio */ }
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ROSTO = '<img class="rosto" src="soberana.png" alt="">';
const COR = { 1: 'Brancas', '-1': 'Pretas' };
let tAviso; // aviso rapido no rodape
const avisa = (t) => { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 3200); };

// ---------- notas: centesimos de pedra -> pontos esperados (calibrado em 143,9 M posicoes) ----------
const CX = [0, 25, 75, 150, 250, 400, 800, 1500];
const CY = [[.5, .5, .501, .503, .505, .505, .9, 1], [.5, .501, .502, .506, .573, .765, .95, 1],
  [.5, .502, .508, .528, .627, .852, .97, 1], [.5, .508, .534, .604, .734, .913, .98, 1],
  [.5, .515, .554, .656, .78, .919, .98, 1], [.5, .524, .577, .68, .826, .934, .98, 1],
  [.5, .528, .614, .743, .892, .956, .99, 1], [.5, .539, .613, .726, .877, .957, .99, 1]];
function pontos(cp, n) {
  const x = Math.min(1500, Math.abs(cp)), y = CY[Math.min(7, Math.floor((n - 1) * 8 / 24))];
  let i = 1; while (x > CX[i]) i++;
  const p = y[i - 1] + (y[i] - y[i - 1]) * (x - CX[i - 1]) / (CX[i] - CX[i - 1]);
  return cp >= 0 ? p : 1 - p;
}
const pecas = (pos) => pos.p.filter(Boolean).length;
const faltam = (cp) => Math.max(1, Math.ceil((21000 - Math.abs(cp)) / 2));
// Dentro da busca, o final de 6 peças diz quem ganha, mas não em quantos lances: a nota fica entre 19755 e 20200.
const decisivo = (cp) => Math.abs(cp) >= 19755;
const contado = (cp) => Math.abs(cp) >= 20500;
const vitoria = (cp) => 'V' + (contado(cp) ? faltam(cp) : '');
// O cache, a busca e a classificação dos lances usam a nota interna. Converter só para exibir.
function fmt(cp, pos) {
  const sinal = cp > 0 ? '+' : cp < 0 ? '−' : '';
  if (decisivo(cp)) return sinal + vitoria(cp);
  const valor = Math.abs(WDL.posicao(cp,pos).nota).toFixed(2);
  return (valor === '0.00' ? '' : sinal) + valor.replace('.', ',');
}
function fmtLongo(cp, pos) {
  if (decisivo(cp)) return `${COR[Math.sign(cp)]} vencem${contado(cp) ? ` em ${faltam(cp)} lances` : ''}`;
  const a = WDL.posicao(cp,pos);
  const pc = p => (p<.0005?'menos de 0,1':p>.9995?'mais de 99,9':(p*100).toFixed(1).replace('.',','))+'%';
  return `Brancas ${pc(a.vitoria)} · Empate ${pc(a.empate)} · Pretas ${pc(a.derrota)}`;
}

// ---------- arvore de lances ----------
let ids = 0;
const nos = new Map(); // Apenas os lances visíveis precisam de acesso por id.
function no(pai, m, pos) { const n = { id: ++ids, pai, m, pos, filhos: [], txt: m ? Regras.nota(m) : '' }; return n; }
function arvore(pos = Regras.inicial(), base = null) { const raiz = no(null, null, pos); return { raiz, atual: raiz, base, cab: {} }; }
function joga(n, m) {
  const t = Regras.nota(m), f = n.filhos.find((x) => x.txt === t);
  if (f) return f;
  const novo = no(n, m, Regras.aplica(n.pos, m)); n.filhos.push(novo); return novo;
}
const caminho = (n) => { const l = []; for (; n; n = n.pai) l.unshift(n); return l; };
const ultimo = (n) => { while (n.filhos[0]) n = n.filhos[0]; return n; };
const posUci = (a, n) => ({ base: a.base, lances: caminho(n).slice(1).map((x) => x.txt), vez: n.pos.vez });
const acabou = (n) => Regras.fim(caminho(n).map((x) => x.pos));

// ---------- PDN ----------
const SIMB = { u: '!', m: '?!', b: '!!', i: '?!', e: '?', g: '??' };
// Além dos lances, o PDN guarda comentários {…}, símbolos $n (a tabela está em estudos.js), desenhos
// [%cal] e [%csl] como nos sites de xadrez, e os textos das lições: [%dica …] e [%errado …].
const TINTA = { G: '#2B8A3E', R: '#D6336C', B: '#1C5FC4', Y: '#E8730C' };
const semChave = (t) => t.replace(/[{}]/g, (c) => (c === '{' ? '(' : ')')), semColchete = (t) => semChave(t).replace(/[[\]]/g, (c) => (c === '[' ? '(' : ')'));
function escreveNotas(n) {
  const d = n.des || [], letra = (x) => Object.keys(TINTA).find((k) => TINTA[k] === x.cor) || 'Y', nome = (s) => Regras.NOME[s];
  const c = d.filter((x) => x.cam.length < 2).map((x) => letra(x) + nome(x.cam[0])), s = d.filter((x) => x.cam.length > 1).map((x) => letra(x) + x.cam.map(nome).join(''));
  const t = [n.com && semChave(n.com), c.length && `[%csl ${c}]`, s.length && `[%cal ${s}]`, n.dica && `[%dica ${semColchete(n.dica)}]`, n.errado && `[%errado ${semColchete(n.errado)}]`, n.dia && '[%diagrama]'].filter(Boolean).join(' ');
  return (n.gl || []).map((g) => ' $' + g).join('') + (t ? ` {${t}}` : '');
}
function leNotas(n, t) {
  const resto = t.replace(/\[%(\w+)\s*([^\]]*)\]/g, (_, k, v) => {
    if (k === 'cal' || k === 'csl') {
      n.des = n.des || [];
      for (const x of v.split(',')) {
        const m = x.trim().match(/^([A-Z])([a-h][1-8])([a-h][1-8])?$/), cam = m && m.slice(2).filter(Boolean).map(Regras.casa);
        if (m && cam.every((s) => s >= 0)) n.des.push({ cam, cor: TINTA[m[1]] || TINTA.Y, larg: 16, op: .9 });
      }
    } else if (k === 'dica' || k === 'errado') n[k] = v.trim(); else if (k === 'diagrama') n.dia = true;
    return '';
  }).trim();
  if (resto) n.com = n.com ? n.com + '\n' + resto : resto;
}
function pdn(a) {
  const c = { GameType: '26', ...a.cab }; if (a.base) c.FEN = a.base;
  const ini = a.raiz.pos.vez === 1 ? 0 : 1;
  const linha = (n, forca) => {
    let s = '', k = caminho(n).length - 2 + ini;
    for (; n; n = n.filhos[0], k++) {
      const x = escreveNotas(n);
      s += (k % 2 ? (forca ? `${(k >> 1) + 1}... ` : '') : `${(k >> 1) + 1}. `) + n.txt + (n.gl?.length ? '' : SIMB[n.cl] || '') + x + ' '; forca = x.includes('{');
      const irmaos = n.pai.filhos;
      if (irmaos[0] === n) for (const v of irmaos.slice(1)) { s += `(${linha(v, true).trim()}) `; forca = true; }
    }
    return s;
  };
  return Object.entries(c).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n' + (escreveNotas(a.raiz) + ' ').trimStart() + (a.raiz.filhos[0] ? linha(a.raiz.filhos[0], true) : '') + (a.cab.Result || '*') + '\n';
}
// Separa um arquivo com várias partidas.
const dividePdn = (t) => t.replace(/^﻿/, '').replace(/\r/g, '').split(/\n\s*\n(?=\s*\[\w+\s+")/).map((x) => x.trim()).filter(Boolean);
// marcas: também lê !, ? e parecidos colados no lance. vazio: aceita texto sem nenhum lance.
function lePdn(txt, { marcas = false, vazio = false } = {}) {
  const direto = Regras.deFen(txt); if (direto) return arvore(direto, Regras.fen(direto));
  const cab = {}; let corpo = txt.replace(/^﻿/, '');
  const ini = corpo.search(/^\s*\[\w+\s+"/m);
  if (ini >= 0) {
    corpo = corpo.slice(ini);
    const b = corpo.match(/^(\s*\[\w+\s+"[^"]*"\]\s*)+/);
    if (b) { for (const h of b[0].matchAll(/\[(\w+)\s+"([^"]*)"\]/g)) cab[h[1]] = h[2]; corpo = corpo.slice(b[0].length); }
  }
  const prox = corpo.search(/\n\s*\[\w+\s+"/); if (prox >= 0) corpo = corpo.slice(0, prox); // so a primeira partida
  const k = Object.keys(cab).find((x) => x.toUpperCase() === 'FEN'), p0 = k && Regras.deFen(cab[k]);
  if (k && !p0) throw new Error('A posição (FEN) desta partida não é válida.');
  const inicial = p0 && Regras.fen(p0) === Regras.fen(Regras.inicial());
  const a = p0 && !inicial ? arvore(p0, Regras.fen(p0)) : arvore(); if (k) delete cab[k];
  delete cab.GameType; a.cab = cab;
  const pilha = []; let n = a.raiz, lidos = 0, guarda = '';
  for (const t of corpo.match(/\{[^}]*\}|;[^\n]*|[()]|[^\s(){};]+/g) || []) {
    if (t[0] === '{' || t[0] === ';') { const c = t.replace(/^[{;]|\}$/g, '').trim(); if (guarda !== null && pilha.length && pilha.nova) guarda += ' ' + c; else leNotas(n, c); continue; }
    if (t === '(') { pilha.push(n); pilha.nova = true; guarda = ''; n = n.pai || n; continue; }
    if (t === ')') { n = pilha.pop() || n; pilha.nova = false; continue; }
    if (/^(\*|2-0|1-1|0-2|1-0|0-1|0-0|1\/2-1\/2)$/.test(t)) continue;
    const nag = t.match(/^\$(\d+)$/);
    if (nag) { if (n.pai) marcaNo(n, +nag[1], true); continue; }
    const m0 = t.replace(/^\d+\.+/, '').match(/^(.*?)([!?*+#]*)$/), l = m0[1];
    if (!l || /^(\d+|\.+)$/.test(l)) continue;
    const m = Regras.acha(n.pos, l);
    if (!m) throw new Error(lidos ? `Parei depois de ${lidos} lances: "${l}" não é possível nessa posição.` : `"${l}" não é um lance possível nessa posição.`);
    n = joga(n, m); lidos++;
    if (marcas && SUFIXO[m0[2]]) marcaNo(n, SUFIXO[m0[2]], true);
    if (pilha.nova) { pilha.nova = false; if (guarda.trim()) leNotas(n, guarda.trim()); guarda = ''; }
  }
  if (!lidos && !p0 && !vazio) throw new Error('Não achei lances nem posição nesse texto.');
  return a;
}

// ---------- estado ----------
const NIVEIS = [1,2,3,4,6,8,11,21].map((prof, i) => ({
  n: String(i+1), go: 'depth ' + prof, ms: [50,100,150,200,300,400,500,1000][i],
  m: [60,45,30,20,10,0,0,0][i], d: ['Primeiros passos.', 'Vê capturas simples.', 'Calcula trocas curtas.', 'Arma golpes pequenos.', 'Aproveita descuidos.', 'Vê combinações longas.', 'Calcula em profundidade.', 'Desafio avançado.'][i]
})).concat({ n: 'Força total', m: 0, d: 'A Soberana usa o tempo disponível.' });
const CFG_PADRAO = { meuNome: '', abNotas: 'auto', abSetas: 'notas', abBarra: true, abFesta: true, ranqueada: true, automatico: false, minutos: 5, incremento: 0, cronometro: false, tema: 'lidraughts', threads: 0, hash: 256, tempo: 8, tempoJogo: 2, zoom: 100, tp: 'todos', revisao: 300, som: true, obriga: true, unico: false, confirmaSair: true, nivel: 3, cor: 'b', ajuda: false, setas: true, ameaca: false, linhas: 3, motorOn: true, dif: 0, virado: false, comeco: 'n', rival: 's', sosia: '', auto: null, autoTotal: 1, autoRitmo: 'n', autoBarra: true, sosiaErros: true, sosiaRitmo: true, sosiaModo: 'c', jeito: 'n', abQuem: 'eu', abNome: '', abLances: '', abModo: 'segue', pMin: 0, pMax: 0, pAdapta: false, pEsconde: true, pOrdem: false, pecas: 'chapada', destaque: 'verde', coords: true, alvos: true, notacao: 'alg', somTipo: 'madeira', volume: 100 };
const cfg = { ...CFG_PADRAO, ...dado('cfg') };
// j: partida contra a engine; a: analise; p: puzzle. Cada um tem a sua arvore.
const S = { aba: dado('aba') || 'jogar', j: null, a: { arv: arvore() }, p: null, vivo: null, ameaca: null, ameacaDe: null, dica: null, edit: null, tenta: null, teste: null, get rev() { return this.aba === 'analisar' ? this.a?.rev || null : null; }, banco: [], e: { lista: [], est: null, arv: null }, b: null, o: null };
if (cfg.revisao < 300) cfg.revisao = 300;
if (cfg.versao !== 3) {
  cfg.nivel = [0,1,2,3,4,6,7,8][cfg.nivel] ?? 3;
  cfg.versao = 3; dado('cfg', cfg);
}
const salvaCfg = () => dado('cfg', cfg);
const motor = new Motor(); motor.antes = divideMotor;
const ctx = () => (S.aba === 'jogar' ? S.j : S.aba === 'analisar' ? S.a : S.aba === 'estudos' ? S.e : S.aba === 'puzzles' ? S.p : S.aba === 'aberturas' ? S.o : S.aba === 'torneios' ? S.t : null);
// Telas em que os lances podem ser mexidos à vontade.
const emAnalise = () => S.aba === 'analisar' || (S.aba === 'estudos' && !!S.e.arv);
const agora = () => { const c = ctx(); return c && c.arv ? c.arv.atual : null; };
carregaDocs();
// O nome da pessoa nas partidas. Por dentro continua 'Você': só a tela, a busca e os arquivos salvos mudam.
const nomeMeu = () => cfg.meuNome || 'Você', deMim = (n) => (n === 'Você' ? nomeMeu() : n);
const comMeuNome = (t) => t.replace(/\[(White|Black) "Você"\]/g, (_, k) => `[${k} "${nomeMeu().replace(/["\]]/g, "'")}"]`);
const guardaAnalise = () => { dado('analise', S.a.arv.raiz.filhos.length || S.a.arv.base ? pdn(S.a.arv) : null); guardaDocs(); };
// A partida contra a engine tem prioridade sobre qualquer outra busca.
const daVezDaPartida = async () => { while (S.j && S.j.pensando) await espera(60); };

const tab = new Tabuleiro($('#tab'), { lances: () => (podeJogar() ? Regras.lances(agora().pos) : []), aoJogar: lanceHumano, aoBloquear: avisa, aoPintar: pintaCasa, aoDesenhar: (l) => { guardaDesenho(l); pintaFerrTab(); } });

function podeJogar() {
  const n = agora(); if (!n || S.edit || S.rev || S.explicando || tab.animando) return false;
  if (S.tenta) return n === S.tenta.de && !S.tenta.confere && !S.tenta.feito;
  if (S.aba === 'torneios') return false;
  if (S.aba === 'jogar') return !S.j.dxp && !S.j.fim && n === S.j.ponta && n.pos.vez === S.j.eu;
  if (S.aba === 'puzzles') return S.p.estado === 'vez' && n === S.p.ponta;
  if (S.aba === 'aberturas') return S.o?.estado === 'vez' && n === S.o.ponta;
  if (lendo()) return podeNaLeitura(n);
  return !acabou(n);
}

let audio;
function preparaAudio() {
  if (!cfg.som || audio) return;
  try { audio = new AudioContext({ sampleRate: 48000 }); } catch {
    try { audio = new AudioContext(); } catch { /* dispositivo indisponível */ }
  }
}
function som(cap) { // batida de madeira sintetizada
  if (!cfg.som) return;
  try {
    if (!audio) preparaAudio();
    if (!audio) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const z = SONS[cfg.somTipo] || SONS.madeira;
    const t = audio.currentTime, b = audio.createBuffer(1, audio.sampleRate * .06, audio.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * z.decai));
    for (let k = 0; k < (cap ? 2 : 1); k++) {
      const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
      s.buffer = b; f.type = z.filtro; f.frequency.value = z.f[k ? 1 : 0]; f.Q.value = z.q; g.gain.value = z.ganho * (cfg.volume ?? 100) / 100;
      s.connect(f).connect(g).connect(audio.destination); s.start(t + k * .05);
    }
  } catch { /* sem audio */ }
}

// Vai para um no; anima quando ele vem logo depois do que esta na tela.
async function vai(n, { livre = false, jogado = false } = {}) {
  if (S.explicando) encerraExplicacao(false);
  const c = ctx(), antes = c.arv.atual; c.arv.atual = n; S.vivo = null;
  if (S.aba === 'analisar' && !S.tenta) {
    if (S.a.resumo && !caminho(ultimo(c.arv.raiz)).includes(S.a.resumo.L.at(-1))) {
      for (const x of S.a.resumo.L) x.cl = x.rv = null;
      S.a.resumo = null; delete c.arv.cab.Result;
    }
    guardaAnalise();
  }
  if (S.aba === 'estudos') guardaCap();
  if (n !== antes && n.m) som(n.m.cap.length);
  if (n.pai === antes && !livre) { tab.setas = []; pinta(false); if (!await tab.anima(antes.pos, n.m, n.pos, emRevisao() && !S.tenta ? n.cl : seloSosia(n)) || agora() !== n) return; }
  pinta();
  if (!jogaUnico(jogado)) pensa();
}

// Na análise só avançamos após uma jogada manual, nunca ao percorrer o histórico.
function jogaUnico(analise) {
  if (!cfg.unico || boas.open || $('#ajustes').open || S.tenta || !podeJogar()) return false;
  if (lendo() || (emAnalise() && (!analise || (emRevisao() && !emVariante())))) return false;
  if (S.aba === 'aberturas' || (S.aba === 'puzzles' && S.temas)) return false;
  const legais = Regras.lances(agora().pos);
  if (legais.length !== 1) return false;
  lanceHumano(legais[0], true, true);
  return true;
}

// ---------- analise ao vivo ----------
function quer() {
  const n = agora(); if (!n || S.edit || S.rev || S.tenta || emRevisao() || !motor.ligado || (S.aba === 'puzzles' && S.temas) || acabou(n)) return false;
  if (S.aba === 'aberturas' || S.aba === 'torneios') return false; // a avaliação das linhas já vem pronta
  if (emAnalise()) return cfg.motorOn && !lendo();
  if (S.aba === 'puzzles') return S.p.estado === 'fim' && cfg.motorOn;
  return S.j.dxp ? false : S.j.fim ? cfg.motorOn : S.j.ajuda && n.pos.vez === S.j.eu;
}
// Telas em que a analise aparece (na partida em andamento e no puzzle aberto, nao).
const temAnalise = () => !S.edit && S.aba !== 'aberturas' && S.aba !== 'torneios' && (emAnalise() ? !lendo() : (S.aba === 'jogar' ? !!S.j.fim && !S.j.dxp : !!S.p && S.p.estado === 'fim'));
let quadro = 0;
// Até onde o botão + vai. Na posição inicial 75 já levaria meses; nos finais dá para chegar ao teto da engine.
const alvoDe = (pos) => (pos && Regras.fen(pos) === Regras.fen(Regras.inicial()) ? 75 : 245);
async function pensa(profunda = false) {
  if (boas.open || S.tenta || (S.j && S.j.pensando)) return;
  if (S.rev) return motor.para(); // a revisão tem a engine dela
  if (emVariante()) return avaliaVariante(agora());
  S.teste = null;
  if (!quer()) { if (!(S.aba === 'puzzles' && S.p?.estado === 'confere') && !(S.aba === 'aberturas' && S.o?.estado === 'erro')) motor.para(); pintaMotor(); return; }
  const n = agora(), c = ctx();
  const ameaca = cfg.ameaca && temAnalise();
  const pos = ameaca ? { ...n.pos, vez: -n.pos.vez } : n.pos;
  if (!profunda) S.vivo = null;
  const T = profunda ? 0 : cfg.tempo * 1000, multi = cfg.linhas;
  const raiz = posUci(c.arv, n);
  const quantidade = Math.min(multi, Regras.lances(pos).length);
  if (!ameaca && temAnalise()) {
    const a = guardadas.acha(c.arv, n, quantidade);
    if (a && (!n.av || a.linhas[0].d > n.av.linhas[0].d ||
        (a.linhas[0].d === n.av.linhas[0].d && a.multi > n.av.multi))) n.av = a;
    if (n.av) n.cp = n.av.linhas[0].cp;
  }
  const atual = () => agora() === n && quer() && !(S.j?.pensando) && ameaca === (cfg.ameaca && temAnalise());
  if (ameaca) {
    S.ameacaDe = n; S.ameaca = null;
    if (!n.av || (n.av.linhas[0].d < 12 && Date.now() - n.av.t0 < 700)) {
      const base = await motor.busca(posUci(c.arv, n), { ms: 700 });
      if (!base || !atual()) return;
      if (base.linhas[0]) {
        n.av = { linhas: base.linhas, multi: 1, ms: 700, t0: base.t0, nps: base.nps };
        n.cp = base.linhas[0].cp;
      }
    }
    if (!Regras.lances(pos).length) {
      S.ameaca = { semLance: true }; S.vivo = null; motor.para(); pintaMotor(); return;
    }
  }
  const av = n.av;
  if (!ameaca && av && av.multi >= quantidade && (av.linhas[0].d >= alvoDe(pos) || (T && av.ms >= T))) {
    motor.para(); S.vivo = null; pintaMotor(); return;
  }
  let ult = 0, completa = null; // a última profundidade com todas as linhas prontas
  const chega = (b, fim) => {
    if (!atual()) return;
    const l = b.linhas;
    const a = { linhas: l.slice(), nps: b.nps, t0: b.t0, multi: l.length, ms: fim ? Math.max(T, Date.now() - b.t0) : 0 };
    // So troca a nota guardada quando a busca nova chega pelo menos tao fundo.
    if (ameaca) S.ameaca = { ...a, pos };
    else if (!n.av || l[0].d >= n.av.linhas[0].d) { n.av = a; n.cp = l[0].cp; }
    else if (l.length > n.av.multi) {
      // Linhas extras podem chegar antes de a busca alcançar a posição guardada.
      const principais = new Set(n.av.linhas.map(x=>x.pv[0]));
      n.av.extras = l.filter(x=>!principais.has(x.pv[0]));
    }
    if (profunda && n.av === a) a.ms = Math.max(cfg.tempo * 1000, Date.now() - b.t0);
    if (agora() !== n) return;
    S.vivo = fim ? null : { n, profunda, d: l[0].d, t0: S.vivo ? S.vivo.t0 : b.t0 };
    if (!quadro && (fim || Date.now() - ult > 120)) { ult = Date.now(); quadro = requestAnimationFrame(() => { quadro = 0; pintaMotor(); }); }
  };
  S.vivo = { n, profunda, t0: Date.now() };
  pintaMotor();
  const b = await motor.busca(ameaca ? { base: Regras.fen(pos), lances: [], vez: pos.vez } : raiz, {
    go: profunda ? 'depth ' + alvoDe(pos) : '', ms: T, multi, aoInfo(x) {
      // A engine envia uma linha por vez. Só publicar uma iteração completa.
      if (x.linhas.length !== quantidade || !x.linhas[0] ||
          x.linhas.filter(l=>l?.d === x.linhas[0].d).length !== quantidade) return;
      completa = { linhas: x.linhas.slice(), t0: x.t0, nos: x.nos, nps: x.nps };
      if (profunda || Date.now()-x.t0 > 180) chega(completa);
    }
  });
  // Interrompida também vale: o que já foi calculado não se perde.
  if (!ameaca && completa) guardadas.guarda(c.arv, n, { ...completa, ms: b && T ? T : Date.now() - completa.t0 });
  if (b && atual()) {
    if (completa) chega(completa, true);
    S.vivo = null;
    pintaMotor();
  }
}
// ---------- pintura ----------
function pinta(tabuleiro = true) {
  if (S.explicando) encerraExplicacao(false);
  pintaDocs();
  oculta(); nos.clear();
  const pag = S.aba === 'puzzles' && S.temas, paginas = ['busca', 'perfil', 'ranking', 'treino', 'sobre', 'inicio'].includes(S.aba) || (S.aba === 'estudos' && !S.e.arv) || (S.aba === 'aberturas' && !S.o?.c) || (S.aba === 'torneios' && !S.t);
  $('#pagina').hidden = !paginas; if (!paginas) $('#pagina').textContent = '';
  if (document.body.classList.toggle('montando', !!S.edit) !== !!pinta.montando) { pinta.montando = !!S.edit; mede(); }
  document.body.classList.toggle('estudando', S.aba === 'estudos' && !paginas && !S.edit); $('#temas').hidden = !pag; $('.palco').hidden = $('.direita').hidden = pag || paginas;
  $$('.trilho [data-aba]').forEach((b) => b.setAttribute('aria-selected', b.dataset.aba === S.aba));
  document.body.classList.toggle('resolvendo', S.aba === 'puzzles' && !pag && !!S.p?.z);
  if (document.body.classList.toggle('assistindo', S.aba === 'torneios' && !!S.t) !== !!pinta.assistindo) { pinta.assistindo = !pinta.assistindo; mede(); }
  $('#origem').hidden = !/resolvendo|estudando|assistindo/.test(document.body.className);
  if (pag) return paginaTemas();
  if (paginas) return ({ busca: paginaBusca, perfil: paginaPerfil, ranking: paginaRanking, treino: paginaTreino, sobre: paginaSobre, estudos: paginaEstudos, aberturas: paginaAberturas, torneios: paginaTorneios, inicio: paginaInicio })[S.aba]($('#pagina'));
  document.body.classList.toggle('relatando', S.aba === 'analisar' && cfg.guia === 'relatorio' && !!S.a.resumo && !S.rev && !S.edit);
  const n = agora(), analisa = temAnalise();
  if (tabuleiro && n) { tab.virado = cfg.virado; tab.obriga = cfg.obriga; tab.mostra(S.edit ? S.edit.pos : n.pos, S.edit ? null : n.m, false, S.edit ? null : S.aba === 'aberturas' ? null : emRevisao() ? (S.tenta ? null : n.cl) : seloSosia(n) || seloDe(n)); tab.fixas = S.aba === 'estudos' && !lendo(); if (!S.edit) { tab.minhas = (n.des || []).slice(); tab.pintaSetas(); } }
  for (const [k, v] of [['setas', cfg.setas], ['ameaca', cfg.ameaca]]) { const b = $(`.navega [data-acao=${k}]`); b.hidden = !analisa; b.setAttribute('aria-pressed', v); }
  $('.navega [data-acao=gira]').hidden = S.aba === 'puzzles';
  pintaLados(); pintaFerrTab();
  const P = $('#painel'), topo = P.scrollTop;
  (S.edit ? painelEditor : { jogar: painelJogar, analisar: painelAnalisar, puzzles: painelPuzzles, estudos: painelEstudo, aberturas: painelAberturas, torneios: painelTorneio }[S.aba])(P);
  P.scrollTop = topo;
  centralizaLance();
  pintaMotor();
}
function centralizaLance() {
  const aq = $('.lances .aqui'), q = aq?.closest('.cresce');
  if (!q) return;
  const r = aq.getBoundingClientRect();
  q.scrollTop += r.top - q.getBoundingClientRect().top + (r.height - q.clientHeight) / 2;
}
const tamanhoLista = new ResizeObserver(() => centralizaLance());
tamanhoLista.observe($('#painel'));
function nomes() {
  if (S.aba === 'torneios') { const { t, x } = S.t.torneio, nm = (id) => Torneios.nome(Torneios.jogador(t, id)); return { 1: nm(x.b), '-1': nm(x.p) }; }
  if (S.aba === 'jogar' && S.j.dxp?.jogando) return { [S.j.eu]: S.j.dxp.rival, [-S.j.eu]: 'Soberana' };
  if (S.aba === 'jogar' && S.j.auto) { const t = (c) => { const l = S.j.auto[c]; return `${Autojogo.nome(l)} · ${NIVEIS[l.nivel].go ? 'Nível ' + NIVEIS[l.nivel].n : 'Força total'}`; }; return { 1: t(1), '-1': t(-1) }; }
  if (S.aba === 'jogar' && S.j.sosia) return { [S.j.eu]: nomeMeu(), [-S.j.eu]: `${nomeSosia(S.j.sosia)} · ${NIVEIS[S.j.nivel].go ? 'Nível ' + NIVEIS[S.j.nivel].n : 'Força total'}` };
  if (S.aba === 'jogar' && S.j.eu) { const e = `Soberana · ${S.j.nivel === 8 ? 'Força total' : 'Nível ' + NIVEIS[S.j.nivel].n}`; return { [S.j.eu]: nomeMeu(), [-S.j.eu]: e }; }
  if (emAnalise()) return { 1: deMim(ctx().arv.cab.White) || 'Brancas', '-1': deMim(ctx().arv.cab.Black) || 'Pretas' };
  return COR;
}
// Quantas peças o lado ainda tem; ao parar o mouse, pedras e damas separadas.
function contaPecas(f, cor) {
  const n = cor === 1 ? f.wp : f.bp, k = cor === 1 ? f.wk : f.bk, d = n - k;
  return `<b class="conta-pecas" title="${COR[cor]}: ${d} ${d === 1 ? 'pedra' : 'pedras'}${k ? ` e ${k} ${k === 1 ? 'dama' : 'damas'}` : ''}">${n}</b>`;
}
function pintaLados() {
  if (S.edit) return paletas(); if (S.aba === 'torneios') return pintaPlateia();
  const n = agora(), nm = nomes(), f = n && Regras.fatos(n.pos.p), topo = cfg.virado ? 1 : -1, jogo = S.aba === 'jogar' ? S.j : S.aba === 'torneios' && S.t;
  for (const [id, cor] of [['#lado-cima', topo], ['#lado-baixo', -topo]]) {
    const falta = f && !(ctx().arv.base) ? Math.max(0, 12 - (cor === 1 ? f.bp : f.wp)) : 0;
    const ativo = !S.edit && (jogo ? (jogo.eu || jogo.auto) && !jogo.fim && jogo.ponta.pos.vez === cor : n?.pos.vez === cor && !acabou(n));
    $(id).classList.toggle('ativo', !!ativo);
    $(id).innerHTML = `<i class="disco ${cor < 0 ? 'p' : ''}" title="${ativo ? 'Vez de jogar' : COR[cor]}"></i>${jogo?.auto ? Autojogo.rosto(jogo.auto[cor]) : jogo && jogo.eu && cor !== jogo.eu ? (jogo.sosia ? pedraSosia(jogo.sosia.nome) : ROSTO) : ''}<span>${esc(nm[cor])}</span>`
      + `${jogo && jogo.pensando && (jogo.auto ? cor === jogo.ponta.pos.vez : cor !== jogo.eu) ? '<small>pensando</small>' : ''}<span class="tomadas" title="${falta} capturadas">${`<i class="${cor === 1 ? 'p' : ''}"></i>`.repeat(falta)}</span>${f ? contaPecas(f, cor) : ''}`
      + (jogo?.relogio ? `<time data-relogio="${cor}">${textoTempo(restante(jogo, cor))}</time>` : '');
  }
}
function chanceBarra(cp, pos) {
  // A altura são os pontos esperados pelas brancas: vitória vale 1 e empate vale meio, segundo as partidas medidas.
  return valorRevisao(cp, pos);
}
let barraP = .5, exibida = .5, quadroBarra = 0, anterior = 0;
function desliza(t) {
  const dt = Math.min(64, t - anterior || 16);
  anterior = t;
  exibida += (barraP - exibida) * (1 - Math.exp(-dt / 215));
  if (Math.abs(barraP - exibida) < .001 || matchMedia('(prefers-reduced-motion: reduce)').matches) exibida = barraP;
  $('#barra-nivel').style.height = exibida * 100 + '%';
  quadroBarra = exibida === barraP ? 0 : requestAnimationFrame(desliza);
}
function pintaMotor() {
  pintaFinais();
  const n = agora(), f = n && !S.edit && acabou(n);
  const emJogo = S.aba === 'jogar' && !S.j.fim, duelo = emJogo && (!!S.j.dxp || (!!S.j.auto && cfg.autoBarra !== false)); // no duelo DXP a barra mostra a avaliação da própria Soberana
  const ve = !S.tenta && !S.edit && !lendo() && (emJogo ? S.j.ajuda || duelo : S.aba === 'puzzles' ? S.p && S.p.estado === 'fim' : S.aba === 'aberturas' ? S.o?.c && cfg.abBarra && S.o.modo !== 'castigar' : true);
  const alerta = cfg.ameaca && temAnalise() && cfg.motorOn && !f && !S.rev && !emRevisao();
  const perigo = alerta && S.ameacaDe === n && S.ameaca;
  let v = ve && n && n.av && !f ? { ...n.av, linhas: n.av.linhas.concat(n.av.extras || []).slice(0, cfg.linhas) } : null;
  const cp = f ? f.vence * 21000 : n ? notaExibida(n) : undefined, tem = !!ve && cp !== undefined, mostra = tem || (!!ve && (quer() || !!testando(n))), barra = $('#barra');
  barra.classList.toggle('sumida', !!((emJogo && !duelo) || S.edit || lendo())); barra.classList.toggle('desligada', !mostra); barra.classList.toggle('virada', cfg.virado);
  // Sem nota ainda, manter a altura, sem atribuir o número antigo à posição nova.
  const madura = tem && (f || emRevisao() || !n.av || n.av.linhas[0].d >= 12 || Date.now() - n.av.t0 >= 700);
  if (madura) barraP = f ? (f.vence + 1) / 2 : chanceBarra(cp,n.pos);
  if (!quadroBarra && exibida !== barraP) quadroBarra = requestAnimationFrame(desliza);
  const p = barraP, ganha = p >= .5, nota = $('#barra-nota');
  nota.textContent = madura && !f ? (decisivo(cp) ? vitoria(cp) : Math.abs(WDL.posicao(cp,n.pos).nota).toFixed(1).replace('.', ',')) : '';
  const curto = f ? (f.vence ? `${COR[f.vence]} vencem` : 'Empate') : madura ? fmt(cp,n.pos) : mostra ? '…' : '', balao = $('#barra-dica');
  if (balao.textContent !== curto) balao.textContent = curto;
  balao.style.top = Math.max(4, Math.min(96, (cfg.virado ? p : 1 - p) * 100)) + '%';
  barra.setAttribute('aria-label', curto === '…' ? 'Calculando' : curto ? 'Avaliação ' + curto : 'Sem avaliação');
  nota.style.cssText = `${ganha === !cfg.virado ? 'bottom' : 'top'}:2px;color:${ganha ? '#23262B' : '#F7F4EA'}`;

  // Como no Lichess: a seta afina conforme o lance piora e some quando ele perde 0,2 ponto esperado para o melhor.
  const queda = (L, l, pos) => Math.abs(valorRevisao(l.cp, pos) - valorRevisao(L[0].cp, pos));
  const s = [], ligadas = ve && !duelo && (emJogo || cfg.setas);
  if (S.dica && S.dica.n === n) s.push({ cam: S.dica.cam, motor: true, larg: 21, op: S.dica.cam.length === 1 ? .95 : .52 });
  else if ((ligadas || alerta) && v && !f) {
    const vistas = new Set();
    v.linhas.forEach((l, i) => {
      if (i && alerta) return;
      const q = i ? queda(v.linhas, l, n.pos) : 0; if (q >= .2) return;
      const m = Regras.acha(n.pos, l.pv[0]); if (!m || vistas.has(Regras.nota(m))) return;
      vistas.add(Regras.nota(m));
      s.push({ cam: m.cam, motor: true, cor: i ? '#314966' : '#1C5FC4',
        larg: i ? 19 * (1 - q / .24) : 22, op: i ? Math.max(.31, .44 - .04*i) : .46 });
    });
  }
  if (alerta) {
    v = perigo?.linhas ? perigo : null;
    v?.linhas.forEach((l, i) => {
      const m = Regras.acha(v.pos, l.pv[0]), q = i ? queda(v.linhas, l, v.pos) : 0;
      if (m && q < .2) s.push({ cam: m.cam, motor: true, cor: '#D6383D', larg: 19 * (1 - q / .24), op: .56 });
    });
  }
  tab.setas = S.tenta ? [] : S.aba === 'aberturas' ? (S.o?.c && n ? setasCurso(n) : []) : emRevisao() ? setasRevisao(n) : s; if (!tab.animando) tab.pintaSetas();

  const celula = $('.aqui small');
  if (celula && n && cp != null && !f && celula.textContent !== fmt(cp,n.pos)) celula.textContent = fmt(cp,n.pos);
  const e = $('#linhas'); if (!e) return;
  e.closest('.motor').classList.toggle('alerta', alerta);
  $('.motor-topo strong').textContent = (alerta ? 'Ameaça · ' : '') + (motor.nome || 'Soberana');
  const info = $('#motor-info'), vivo = S.vivo && S.vivo.n === n && motor.atual, pg = $('.prog i');
  const mais = $('#aprofundar'), longa = !!S.vivo?.profunda && S.vivo.n === n && !alerta;
  mais.hidden = !!(f || alerta || !motor.ligado || !cfg.motorOn || S.rev || S.j?.pensando || (!longa && (S.vivo?.n === n || v?.linhas[0].d >= alvoDe(n?.pos))));
  mais.textContent = longa ? 'Ⅱ' : '+';
  mais.title = longa ? 'Parar e guardar análise' : `Aprofundar até ${alvoDe(n?.pos)} neste computador`;
  mais.setAttribute('aria-label', mais.title);
  const id = vivo && !longa && cfg.tempo ? `${S.vivo.t0}/${cfg.tempo}` : '';
  if (pg.dataset.id !== id) { pg.dataset.id = id; pg.style.animation = id ? `enche ${cfg.tempo}s linear ${S.vivo.t0 - Date.now()}ms both` : 'none'; }
  pg.style.opacity = vivo || v ? 1 : 0;
  const posNota = v?.pos || n?.pos;
  $('#motor-nota').title = v ? fmtLongo(v.linhas[0].cp,posNota) : '';
  if (f) { e.innerHTML = `<p>${esc(textoFim(f))}</p>`; info.textContent = $('#motor-nota').textContent = ''; return; }
  $('#motor-nota').textContent = v ? fmt(v.linhas[0].cp,posNota) : '';
  const ritmo = v?.nps ? ((v.nps / 1e6).toFixed(1).replace('.', ',') + ' M posições/s') :
    S.vivo?.n === n ? 'Calculando' + (S.vivo.d ? ' ' + S.vivo.d : '…') : 'Salva';
  info.title = !v?.salva || v.nps ? '' : 'Análise feita antes neste computador';
  const progresso = longa && S.vivo.d ? `busca ${S.vivo.d}/${alvoDe(n?.pos)}` : 'até ' + alvoDe(n?.pos);
  info.textContent = v ? `Profundidade ${v.linhas[0].d} · ${longa ? progresso : ritmo}` : '';
  if (perigo?.semLance) { e.textContent = 'O adversário não teria lance.'; return; }
  if (!v) { e.innerHTML = `<p class="fraco">${!motor.ligado ? 'Engine desligada.' : S.rev ? 'Analisando lance por lance.' : quer() ? 'Calculando' : 'Engine pausada. Ligue para ver notas e setas.'}</p>`; return; }
  if (vivo && e.querySelector("[data-pv]:hover,[data-pv]:focus-visible") && e.exibida && e.exibida.alerta === alerta && e.exibida.n === n) return;
  e.exibida = { n, alerta, pos: v.pos || n.pos, linhas: v.linhas };
  e.innerHTML = v.linhas.map((l, i) => `<div class="pv"><b class="${l.cp < 0 ? 'preta' : ''}" title="${esc(fmtLongo(l.cp,posNota))}">${fmt(l.cp,posNota)}</b><div>${l.d < v.linhas[0].d ? 'Prof. '+l.d+' · ' : ''}${l.pv.map((m, k) => `<a tabindex="0" role="button" data-pv="${i},${k}">${esc(m)}</a>`).join('')}</div></div>`).join('');
}
const textoFim = (f) => (f.motivo === 'tempo esgotado' ? COR[f.vence] + ' venceram por tempo esgotado.' : f.vence ? `${COR[f.vence]} venceram: ${COR[-f.vence].toLowerCase()} ${f.motivo === 'sem peças' ? 'ficaram sem peças' : 'ficaram sem lances'}.` : `Empate: ${f.motivo}.`);

// ---------- jogar ----------
// Os textos falam da Soberana; contra um sósia, falam dele.
const doRival = (j, t) => (j?.sosia ? t.replace(/A Soberana/g, 'O sósia').replace(/a Soberana/g, 'o sósia').replace(/\bela\b/g, 'ele').replace(/\bEla\b/g, 'Ele') : t);
const montagem = (arv = arvore()) => { return { arv, ponta: arv.raiz, eu: 0, montando: true, fim: null, nivel: cfg.nivel }; };
function painelJogar(P) {
  if (S.j.dxp) return DXP.painel(P, S.j);
  Autojogo.voltou();
  const j = S.j;
  if (j.montando) {
    acertaComeco();
    const N = NIVEIS[cfg.nivel], g = dado('partidas') || [], sosia = sosiaAtivo(), jeito = JEITO[cfg.jeito] || JEITO.n, auto = Autojogo.ligado();
    const inicio = { t: 'Os três primeiros lances vêm de uma abertura sorteada.',
      n: auto ? '' : sosia ? 'O sósia joga as aberturas que costuma jogar.' : '',
      a: faltaAbertura() || `${esc(fraseAbertura())}, ${cfg.abModo === 'depois' ? 'com os lances já feitos.' : auto ? 'os dois seguem a linha.' : 'desde o primeiro lance.'}`,
      l: posicoesNoLivro() ? (auto ? 'Os dois seguem seu livro enquanto ele tiver lances.' : sosia ? 'O sósia segue seu livro e depois joga do jeito dele.' : 'A Soberana segue seu livro e joga com força total ao sair dele.') : 'Seu livro está vazio. Adicione lances na guia Livro da análise.' }[cfg.comeco];
    const escolha = (chave, opcoes) => opcoes.map(([k,t]) =>
      `<button data-${chave}="${k}" aria-pressed="${cfg[chave] === k}">${t}</button>`).join('');
    P.innerHTML = `<div class="cartao partida-nova">
      <header class="linha"><h2>${auto ? 'Autojogo' : 'Nova partida'}</h2>
        <button data-acao="autojogo" aria-pressed="${auto}" title="A Soberana e os sósias jogam sozinhos">${IC('<path d="M4 10a8 8 0 0 1 14-4l2 2m0-5v5h-5M20 14a8 8 0 0 1-14 4l-2-2m0 5v-5h5"/>')}Autojogo</button>
        <button data-acao="dxp" title="Duelo entre engines" aria-label="DXP · Duelo entre engines">${IC('<rect x="2" y="4" width="8" height="7" rx="1"/><rect x="14" y="4" width="8" height="7" rx="1"/><path d="M6 11v5h12v-5m-6 5v4"/>')}DXP</button>
      </header>
      ${auto ? Autojogo.htmlNova() : `<section class="rival-sosia">${sosia ? pedraSosia(sosia.nome) : ROSTO}<div><h3>${sosia ? esc(nomeSosia(sosia)) : 'Soberana'}</h3><span class="fraco">${sosia ? `${num(sosia.jogos)} partidas${cfg.sosiaModo === 'm' ? ', a Soberana escolhe entre os lances dele' : ' estudadas'}` : (cfg.jeito || 'n') === 'n' ? 'Ou jogue contra um sósia' : 'Jeito: ' + jeito[0].toLowerCase()}</span></div><button data-acao="personaliza" data-guia="rival" title="Escolher um sósia ou o jeito de jogar">Trocar</button></section>
      <section>
        <div class="linha"><h3>${rotuloNivel()}</h3><span class="fraco">${sosia ? 'Vale fora das partidas dele' : N.d}</span></div>
        ${htmlNiveis()}
      </section>
      <section><h3>Sua cor</h3><div class="cores-jogo" role="group" aria-label="Sua cor">${escolha('cor', [['b','Brancas'],['p','Pretas'],['s','Sortear']])}</div></section>`}
      ${j.arv.base ? '<div class="linha daqui"><span>Posição personalizada</span><span class="botoes"><button data-acao="personaliza" data-guia="comeco">Personalizar</button><button data-acao="nova">Usar a inicial</button></span></div>' :
        `<section><h3>Posição inicial</h3><div class="inicio-jogo" role="group" aria-label="Começo">${escolha('comeco', [['n',IC_JOGO.n+'Normal'],['t',IC_JOGO.t+'Tablita'],['l',IC_JOGO.l+'Meu livro']])}<button data-acao="personaliza" aria-pressed="${temPersonal()}" title="Escolher a abertura ou a posição" data-guia="comeco">${IC_JOGO.p}Personalizar</button></div>
          ${inicio ? `<p class="fraco">${inicio}</p>` : ''}</section>`}
      <section class="opcoes-jogo">
        ${opcoesTempo()}
        ${auto ? Autojogo.htmlOpcoes() : ''}${auto || N.go || cfg.cronometro ? '' : `<div class="linha"><label for="tempoJogo">Tempo da Soberana por lance</label>${seletor('tempoJogo', [1, 2, 5, 8, 15, 30], cfg.tempoJogo)}</div>`}
        <label ${auto ? 'hidden' : ''}>${IC('<path d="M9 18h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7Z"/>')}Sugestões de lance<input type="checkbox" role="switch" id="com-setas" ${cfg.ajuda ? 'checked' : ''}></label>
      </section>
      <button class="forte" data-acao="comeca" >${IC('<path d="M6 4v16l14-8Z" fill="currentColor"/>')}Começar partida</button>
    </div>
    <div class="cartao historico"><div class="linha"><h3>Suas partidas</h3>${g.length ? `<span class="fraco">${g.length}</span>` : ''}</div>
      ${g.length ? `<ul class="lista">${g.map((x,i) => `<li>
        ${linhaPartida(x, i)}
        <button data-opcoes="${i}" aria-label="Opções da partida ${i+1}" title="Opções">•••</button>
      </li>`).join('')}</ul>` : '<p class="fraco">Depois de jogar, abra uma partida aqui para revisar seus lances.</p>'}</div>`;
    return;
  }
  if (j.auto) { P.innerHTML = `${Autojogo.htmlJogo(j)}${j.fim ? htmlMotor() : ''}${htmlPartida(j.arv, 'Os lances aparecem aqui.')}`; return; }
  P.innerHTML = `<div class="cartao jogo-atual">${j.fim ? `<h2>${j.fim.vence ? (j.fim.vence === j.eu ? 'Você venceu' : doRival(j, 'A Soberana venceu')) : 'Empate'}</h2><p>${esc(j.fim.motivo === 'desistência' ? 'Você desistiu.' : textoFim(j.fim))}</p>
      <div class="botoes"><button class="forte" data-acao="revisa-partida" ${j.arv.raiz.filhos.length ? '' : 'disabled'}>Revisar partida</button>${j.torneio ? '<button data-tn="volta-minha">Voltar ao torneio</button>' : botaoDesfaz(j) + '<button data-acao="comeca">Jogar de novo</button>'}<button data-acao="gif" ${j.arv.raiz.filhos.length ? '' : 'disabled'}>GIF ou vídeo</button><button data-acao="nova">Mudar partida</button></div>`
    : `<h2>${j.pensando ? doRival(j, 'A Soberana está pensando') : 'Sua vez'}</h2>${j.tablita ? `<p class="tablita">${j.tablita.escolhida ? 'Abertura' : 'Tablita'}: <b>${esc(j.tablita.nome)}</b>, ${esc(j.tablita.linha)}${j.tablita.numero ? ` (sorteio ${j.tablita.numero})` : ''}</p>` : ''}${j.sparring ? `<p class="tablita">${j.sosia && !j.sparring.dentro ? '<b>Fora do livro.</b>' : j.sparring.dentro ? '<b>No livro.</b> A Soberana joga só a sua teoria.' : j.sparring.saiu ? `<b>Fora do livro</b> com ${esc(verLance(j.sparring.saiu))}. A Soberana joga com força total.` : '<b>Fim do livro.</b> Daqui em diante é partida normal.'}</p>` : ''}<div class="botoes"><button data-acao="dica" ${j.torneio ? 'hidden' : ''} ${j.pensando ? 'disabled' : ''}>${IC_JOGO.dica}Dica</button>${j.torneio ? '' : botaoDesfaz(j)}${botaoEmpate(j)}<button data-acao="desiste">${IC_JOGO.desiste}Desistir</button></div>`}</div>
    ${j.fim ? `${htmlMotor()}` : ''}
    ${htmlPartida(j.arv, 'Os lances aparecem aqui.')}`;
}
function comeca(serie = null) {
  const auto = Autojogo.ligado() || !!serie;
  if (auto && !serie && Autojogo.falta()) { if (!S.j?.montando) ACAO.nova(); return abrePersonaliza('rival'); }
  if (cfg.rival === 'c' && !sosiaAtivo()) { if (!S.j?.montando) ACAO.nova(); return abrePersonaliza('rival'); }
  acertaComeco();
  if (faltaAbertura()) { if (!S.j?.montando) ACAO.nova(); return abrePersonaliza('comeco'); }
  const eu = auto ? 0 : cfg.cor === 'b' ? 1 : cfg.cor === 'p' ? -1 : Math.random() < .5 ? 1 : -1, base = S.j?.arv.base, arv = base ? arvore(Regras.deFen(base), base) : arvore();
  motor.para();
  const abertura = cfg.comeco === 'a' && !base ? decideAbertura() : null;
  S.j = { arv, relogio: criaRelogio(), ponta: arv.raiz, eu, nivel: cfg.nivel, sosia: auto ? null : sosiaAtivo(), ajuda: !auto && cfg.ajuda, fim: null, pensando: false };
  if (auto) S.j.auto = Autojogo.comeca(serie);
  if (cfg.comeco === 'a' && !base) arv.atual = S.j.ponta = abreForcada(S.j, abertura);
  if (cfg.comeco === 'l' && !base) S.j.sparring = { dentro: true };
  if (cfg.comeco === 't' && !base) { // sorteio da abertura: os lances entram na partida e no PDN
    const t = sorteiaTablita(); let n = arv.raiz;
    for (const x of t.lances) n = joga(n, Regras.acha(n.pos, x));
    arv.atual = S.j.ponta = n; S.j.tablita = { nome: t.nome, linha: t.lances.join(' '), numero: sorteios.daLinha(t.lances.join(' '))?.nome }; arv.cab.Tablita = t.lances.join(' ');
  }
  if (!serie) cfg.virado = eu === -1; salvaCfg(); S.vivo = S.dica = null; pinta();
  if (S.j.ponta.pos.vez !== eu) vezDaEngine(); else pensa();
}
// O lance da Soberana no nível e no jeito pedidos, ou null se a busca foi interrompida. dono: o lado, quando ninguém joga pela tela.
async function lanceSoberana(j, n, ls, dono, M = motor) {
  const N = NIVEIS[j.nivel], jt = dono ? dono.jeito : cfg.jeito, jeito = JEITO[jt] && jt !== 'n', margem = Math.max(N.m, jeito || (dono && plyDe(n) < 10) ? 15 : 0); // sem ninguém na tela, o começo varia entre lances quase iguais
  const b = await M.busca(posUci(j.arv, n), { go: N.go || comandoTempo(j), ms: N.ms, multi: jeito ? 6 : margem ? 4 : 1, limpa: j.nivel < 6, base: N.go ? 4 : 6 });
  if (!b) return null;
  let m = Regras.acha(n.pos, b.melhor || '') || ls[0]; if (dono && b.linhas[0]) n.cp = b.linhas[0].cp;
  if (margem && b.linhas[0] && !(jeito && Math.abs(b.linhas[0].cp) >= 19755)) {
    const k = n.pos.vez, bons = b.linhas.filter((l) => l && l.cp * k >= b.linhas[0].cp * k - margem);
    // Nunca sortear uma alternativa que deixe uma captura imediata.
    const opcoes = bons.map(l => Regras.acha(n.pos, l.pv[0])).filter(x =>
      x && (jt === 't' || !Regras.lances(Regras.aplica(n.pos, x))[0]?.cap.length));
    if (opcoes.length) m = jeito && jt !== 'v' ? porJeito(n.pos, opcoes, jt) : opcoes[Math.floor(Math.random() * opcoes.length)];
  }
  return m;
}
async function vezDaEngine() {
  const j = S.j, n = j.ponta, dono = j.auto?.[n.pos.vez], passo = j.passo = {};
  if (dono) { j.sosia = dono.sosia; j.nivel = dono.nivel; } // no autojogo, cada lado tem o seu
  const N = NIVEIS[j.nivel], ls = Regras.lances(n.pos), t0 = Date.now(), vale = () => S.j === j && j.ponta === n && !j.fim && j.passo === passo;
  j.pensando = true; fundo.cede(); if (S.aba === 'jogar') pinta(false);
  let m = ls[0], fonte = null;
  const forcado = lanceForcado(j, n), doLivro = forcado || (j.sparring?.dentro ? lanceDoLivro(n.pos) : null);
  if (j.sparring?.dentro && !doLivro) j.sparring.dentro = false; // o livro acabou do lado da Soberana
  if (doLivro) m = doLivro;
  else if (j.sosia && ls.length > 1) {
    let r; try { r = await lanceSosia(j, n, ls); } catch (e) { if (!vale()) return; avisa(String(e.message || e)); j.sosia = null; if (dono) dono.sosia = null; return vezDaEngine(); }
    if (!vale()) return;
    if (!r) { if (motor.ligado) vezDaEngine(); return; }
    m = r.m; fonte = r.fonte;
  }
  else if (ls.length > 1) {
    const r = await lanceSoberana(j, n, ls, dono);
    if (!vale()) return;
    if (!r) { if (motor.ligado) vezDaEngine(); return; } // engine caiu: continua quando ela religar
    m = r;
  }
  const quer = dono ? 0 : j.sosia && !doLivro ? pausaSosia(j) : 550, pausa = j.relogio ? Math.min(quer, restante(j,n.pos.vez) / 20) : quer;
  const instantaneo = !dono && cfg.unico && ls.length === 1;
  if (!instantaneo) await espera(Math.max(0, pausa - (Date.now() - t0)));
  if (!vale() || !registraTempo(j)) return;
  const naPonta = j.arv.atual === n, novo = j.ponta = joga(n, m); if (!fonte && j.sosia && ls.length === 1 && n.pai?.fonte?.vezes) fonte = { vezes: 1 }; if (fonte) novo.fonte = fonte; // lance único: ele também jogaria
  if (dono && n.cp !== undefined) novo.cp = n.cp; // a barra segue com a nota do lance escolhido
  j.pensando = false; fecha(j);
  if (dono) { if (naPonta && S.aba === 'jogar') await vai(novo); else { if (naPonta) j.arv.atual = novo; if (S.aba === 'jogar') pinta(false); } return j.passo === passo && Autojogo.proximo(j); }
  if (naPonta && S.aba === 'jogar') return vai(novo, {livre: instantaneo});
  if (naPonta) j.arv.atual = novo; else if (S.aba === 'jogar') pinta(false);
  pensa();
}
function fecha(j, f = acabou(j.ponta)) {
  if (!f || j.fim) return;
  if (j.relogio) {
    const r = j.relogio, cor = j.ponta.pos.vez;
    r[cor] = restante(j, cor); r.desde = 0;
    j.arv.cab.TimeControl = ((j.ritmo?.min || cfg.minutos) * 60) + '+' + (r.inc / 1000);
    if (f.motivo === 'tempo esgotado') j.arv.cab.Termination = 'time forfeit';
  }
  j.fim = f; j.pensando = false; if (j.auto) return Autojogo.fecha(j, f);
  const e = j.sosia ? `${nomeSosia(j.sosia)} (${nomeNivel(j.nivel)})` : `Soberana (${NIVEIS[j.nivel].n})`, hoje = new Date();
  Object.assign(j.arv.cab, { Event: 'Partida no Soberana', Date: `${hoje.getFullYear()}.${String(hoje.getMonth() + 1).padStart(2, '0')}.${String(hoje.getDate()).padStart(2, '0')}`, White: j.eu === 1 ? 'Você' : e, Black: j.eu === 1 ? e : 'Você', Result: f.vence === 1 ? '2-0' : f.vence ? '0-2' : '1-1' });
  if (j.torneio) Torneios.fechaMinha(j, f);
  if (!j.arv.raiz.filhos.length) return;
  const g = dado('partidas') || [];
  g.unshift({ r: f.vence ? (f.vence === j.eu ? 'Vitória' : 'Derrota') : 'Empate', n: j.sosia ? `${nomeSosia(j.sosia)}, ${nomeNivel(j.nivel)}` : NIVEIS[j.nivel].n, sosia: !!j.sosia, d: hoje.toLocaleDateString('pt-BR'), eu: j.eu, t: pdn(j.arv) });
  dado('partidas', g.slice(0, 200));
}
// Somente as jogadas criadas à mão podem ser removidas por Ctrl+Z.
const edicoes = new WeakMap();
async function lanceHumano(m, livre, automatico = false) {
  S.dica = null;
  if (S.tenta) return tentativa(m, livre);
  if (S.aba === 'puzzles') return lancePuzzle(m, livre);
  if (S.aba === 'aberturas') return lanceCurso(m, livre);
  if (emAnalise()) {
    if (lendo()) return lanceNaLeitura(m, livre);
    const pai = agora(), total = pai.filhos.length, n = joga(pai, m);
    if (pai.filhos.length > total) edicoes.set(n, { automatico });
    return vai(n, { livre, jogado: true });
  }
  const j = S.j, r = j.relogio, cor = j.eu;
  const tempo = r && { ...r, [cor]: restante(j, cor), iniciou: { ...r.iniciou } };
  if (!registraTempo(j)) return;
  if (j.sparring?.dentro) { // sparring: sair da teoria liga a força total
    const l = lancesLivro(j.ponta.pos), t = Regras.nota(m);
    if (!l.length) j.sparring.dentro = false;
    else if (!l.some((x) => x.t === t)) { j.sparring = { dentro: false, saiu: t }; if (j.sosia) avisa(`Você saiu do livro com ${verLance(t)}. O sósia segue do jeito dele.`); else { j.nivel = NIVEIS.length - 1; avisa(`Você saiu do livro com ${verLance(t)}. A Soberana agora joga com força total.`); } }
  }
  const n = j.ponta = joga(j.ponta, m);
  if (!automatico) n.decisao = { tempo };
  fecha(j); j.pensando = !j.fim;
  await vai(n, { livre });
  if (!j.fim && S.j === j && j.ponta === n) vezDaEngine();
}
// Proposta de empate: a Soberana olha a posição com força total (1,5 s, base de finais de até 6 peças).
// Aceita quando a base diz que é empate, ou quando a nota está perto de zero a partir do lance 20.
const plyDe = (n) => caminho(n).length - 1;
function botaoEmpate(j) {
  const espera = j.empate?.recusado !== undefined && plyDe(j.ponta) - j.empate.recusado < 6, off = j.pensando || j.empate?.pensa || espera;
  return `<button data-acao="empate" ${off ? 'disabled' : ''} title="${espera ? 'Depois de uma recusa, espere 3 lances para propor de novo.' : doRival(j, 'A Soberana aceita se a posição for empate.')}">${j.empate?.pensa ? 'Avaliando…' : IC_JOGO.empate + 'Propor empate'}</button>`;
}
async function propoeEmpate(j) {
  const n = j.ponta, ply = plyDe(n);
  j.empate = { pensa: true }; pinta(false);
  const r = await motor.busca(posUci(j.arv, n), { ms: 1500, base: 6 });
  if (S.j !== j || j.ponta !== n || j.fim) { if (S.j === j) j.empate = null; return; }
  const cp = r?.linhas[0]?.cp;
  if (cp === undefined) { j.empate = null; avisa('A Soberana não conseguiu avaliar a posição agora. Tente de novo.'); pinta(false); return pensa(); }
  const exato = cp === 0 && pecas(n.pos) <= (motor.base?.pieces || 0), perto = Math.abs(cp) <= 20;
  if (exato || (perto && ply >= 40)) {
    j.empate = null; fecha(j, { vence: 0, motivo: doRival(j, 'a Soberana aceitou a proposta') });
    avisa(doRival(j, exato ? 'A Soberana aceitou: a base de finais mostra que é empate.' : 'A Soberana aceitou o empate.')); pinta(); return pensa();
  }
  j.empate = { recusado: ply };
  avisa(doRival(j, perto ? 'A Soberana recusou: ainda é cedo. Ela aceita empate a partir do lance 20.' : cp * j.eu < 0 ? 'A Soberana recusou: ela acha que está melhor.' : 'A Soberana recusou: ela ainda vê jogo na posição.'));
  pinta(false); pensa();
}
async function dica() {
  const c = ctx(), n = agora(), b = await motor.busca(posUci(c.arv, n), { go: 'movetime 900' }), m = b && b.melhor && Regras.acha(n.pos, b.melhor);
  if (m && agora() === n) { S.dica = { n, cam: m.cam }; pintaMotor(); }
}
function ultimaDecisao(j) {
  for (let n = j.ponta; n; n = n.pai) if (n.decisao) return n;
}
function botaoDesfaz(j) {
  return `<button data-acao="desfaz" title="Desfazer sua última jogada e a resposta (Ctrl+Z)" ${ultimaDecisao(j) ? '' : 'disabled'}>${IC_JOGO.volta}Voltar lance</button>`;
}
function desfaz() {
  if (S.edit || S.rev || S.tenta || lendo()) return;
  if (tab.sel?.cam.length > 1) return pinta();
  if (S.aba === 'torneios' || (S.aba === 'jogar' && S.j.torneio)) return; // no torneio, lance jogado é lance jogado
  if (emAnalise()) {
    let n = agora();
    if (!n?.pai) return;
    // Preserva linhas importadas, variações e anotações. Nesse caso, apenas recua.
    if (n.filhos.length) return vai(n.pai);
    while (edicoes.has(n) && !escreveNotas(n)) {
      const pai = n.pai;
      pai.filhos = pai.filhos.filter(x => x !== n);
      if (!edicoes.get(n).automatico || pai.filhos.length) return vai(pai);
      n = pai;
    }
    return vai(n === agora() ? n.pai : n);
  }
  const j = S.j;
  if (S.aba !== 'jogar' || !j?.ponta) return;
  const lance = ultimaDecisao(j);
  if (!lance) return;
  motor.para();
  j.pensando = false;
  j.fim = null;
  delete j.arv.cab.Result;
  delete j.arv.cab.Termination;
  // Retoma o tempo imediatamente anterior ao lance, sem acumular incrementos.
  j.relogio = lance.decisao.tempo;
  if (j.relogio?.desde) j.relogio.desde = Date.now();
  const n = lance.pai;
  n.filhos = []; j.ponta = j.arv.atual = n; S.vivo = S.dica = null;
  pinta(); pensa();
}

// ---------- analisar ----------
const IC = (d) => `<svg class="ic" viewBox="0 0 24 24">${d}</svg>`;
const htmlMotor = () => `<div class="cartao motor"><div class="motor-topo"><button class="liga" data-acao="motor" aria-pressed="${cfg.motorOn}" title="${cfg.motorOn ? 'Pausar' : 'Ligar'} a engine (Espaço)" aria-label="${cfg.motorOn ? 'Pausar' : 'Ligar'} a engine"><span></span></button><output id="motor-nota"></output>
  <div class="identidade-motor"><strong>${esc(motor.nome || 'Soberana')}</strong><div class="dados-motor"><button data-acao="aprofundar" id="aprofundar" hidden></button><span class="fraco" id="motor-info"></span></div></div>
  </div><div class="prog"><i></i></div><div id="linhas" style="min-height:${cfg.linhas * 40}px"></div>
  <div class="motor-pe"><label for="tempo">Tempo por lance</label>${seletor('tempo', [2, 5, 8, 15, 30, 60, 0], cfg.tempo)}<span class="vao"></span>Linhas <button class="mini" data-acao="menos" aria-label="Menos linhas" ${cfg.linhas < 2 ? 'disabled' : ''}>−</button><b>${cfg.linhas}</b><button class="mini" data-acao="mais" aria-label="Mais linhas" ${cfg.linhas > 6 ? 'disabled' : ''}>+</button></div></div>`;
function seletor(id, l, v) { return `<select id="${id}">${l.map((x) => `<option value="${x}" ${x === v ? 'selected' : ''}>${x ? x + ' s' : 'infinita'}</option>`).join('')}</select>`; }
const FERR = [['desfaz', 'Voltar lance (Ctrl+Z)', '<path d="M9 5 3 11l6 6M4 11h10a7 7 0 0 1 7 7"/>'], ['abre', 'Abrir PDN', '<path d="M3 18V6h6l2 2h10v10z"/>'], ['salva', 'Salvar PDN', '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>'], ['guarda-busca', 'Guardar na busca', '<path d="M4 6c0-3 16-3 16 0v12c0 3-16 3-16 0zM4 6c0 3 16 3 16 0M4 12c0 3 16 3 16 0"/>'], ['gif', 'Salvar GIF ou vídeo da partida', '<path d="M4 5h16v14H4zM10 9l5 3-5 3z"/>'], ['cola', 'Colar partida ou posição', '<path d="M8 5H5v16h14V5h-3M9 3h6v4H9z"/>'], ['copia', 'Copiar posição (FEN)', '<path d="M9 9h11v12H9zM5 15H4V3h11v2"/>'], ['monta', 'Montar posição', '<path d="M4 20l1-5L16 4l4 4L9 19z"/>'], ['apaga', 'Apagar deste lance em diante', '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>'], ['estuda', 'Guardar em um estudo', '<path d="M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM13 6a2 2 0 0 1 2-2h5v14h-5a2 2 0 0 0-2 2"/>'], ['zera', 'Nova aba (Ctrl+T)', '<path d="M12 5v14M5 12h14"/>']];
// Torneios do Lidraughts podem sortear a posição inicial: 12 pedras de cada lado, fora do lugar de sempre.
const sorteada = (a) => a.base && !a.base.includes('K') && a.base.split(',').length === 23 && a.base.slice(2) !== INICIAL.slice(2);
const INICIAL = Regras.fen(Regras.inicial());
const htmlPartida = (a, vazio, ferr = '') => `<div class="cartao partida ${ferr ? '' : 'so'}">${ferr}<div class="cresce">${ferr ? htmlNomeAbertura(a) : ''}${htmlSorteio(a)}${a.raiz.filhos.length ? htmlLances(a) : `<p class="fraco">${vazio}</p>`}</div></div>`;
function htmlNomeAbertura(a) { const n = !a.base && a.raiz.filhos.length && aberturaNo(a.atual.pai ? a.atual : ultimo(a.raiz)); return n ? `<p class="nome-abertura">${esc(n)}</p>` : ''; }
function painelAnalisar(P) {
  const a = S.a.arv;
  const r = S.rev, v = S.a.resumo, rel = cfg.guia === 'relatorio' || r, banco = !rel && cfg.guia === 'banco', liv = !rel && cfg.guia === 'livro', off = { desfaz: !a.atual.pai || r || S.tenta, apaga: !a.atual.pai || r, monta: r, estuda: r };
  const ferr = `<div class="ferr">${FERR.map(([k, t, d]) => `<button data-acao="${k}" title="${t}" aria-label="${t}" ${off[k] ? 'disabled' : ''}>${IC(d)}</button>`).join('')}</div>`;
  P.innerHTML = `<div class="guias" role="tablist"><button role="tab" data-guia="analise" aria-selected="${!rel && !banco && !liv}">Análise</button><button role="tab" data-guia="banco" aria-selected="${banco}">Partidas</button><button role="tab" data-guia="livro" aria-selected="${liv}">Livro</button><button role="tab" data-guia="relatorio" aria-selected="${!!rel}">Relatório</button></div>
    ${banco ? htmlExplorador(a) : liv ? htmlLivro(a) : !rel ? htmlMotor() + htmlFinais() : htmlRelatorio(a)}
    ${htmlSequencia(a)}${htmlPartida(a, 'Mova as peças para começar, ou abra uma partida em PDN.', ferr)}`;
}
function abreAnalise(a, como) { colocaNaAba(a, como); S.tenta = S.edit = S.vivo = S.dica = null; S.aba = 'analisar'; dado('aba', S.aba); guardaAnalise(); pinta(); pensa(); }
function abreTexto(t) { try { abreAnalise(lePdn(t)); } catch (e) { avisa(e.message); } }
// ---------- puzzles ----------
// Banco: f = FEN antes do ultimo lance do adversario, u = esse lance, s = solucao, d = dificuldade, g = partida, r = pontuacoes, b = sacrificio, h = 1 se foi achado na partida.
const DIF = ['Todas', 'Fácil', 'Médio', 'Difícil', 'Mestre'];
const prog = { elo: 1500, feitos: {}, certos: 0, seq: 0, recorde: 0, ...dado('puzzles') };
function idP(z) { return z.f + z.u; }
const D = (x, y, r = 5.5, cheio = 1) => `<circle cx="${x}" cy="${y}" r="${r}" ${cheio ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2"'}/>`;
const R_ = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
const LIN = (y, c) => [8, 18.7, 29.3, 40].map((x) => D(x, y, 4, c)).join('');
const passos = (n) => [...Array(n)].map((_, i) => D(24 + (i - (n - 1) / 2) * 9.5, 33 - (i % 2) * 18, 4.2)).join('') + R_('M' + [...Array(n)].map((_, i) => `${24 + (i - (n - 1) / 2) * 9.5} ${33 - (i % 2) * 18}`).join('L'));
const GRUPOS = [
  ['Para começar', [['todos', 'Todos os temas', 'Um pouco de tudo, sem aviso do que vem.', D(14, 14, 8) + D(34, 14, 8, 0) + D(14, 34, 8, 0) + D(34, 34, 8)],
    ['meus', 'Meus erros', 'Posições em que você errou nas partidas que revisou.', R_('M12 18a15 15 0 1 1-2 12M10 10v9h9') + D(25, 25, 5)],
    ['batido', 'Passou batido', 'O golpe estava na partida e ninguém viu.', R_('M5 24c9-14 29-14 38 0c-9 14-29 14-38 0z') + D(24, 24, 5) + R_('M9 40L39 8')],
    ['fortes', 'Jogadores fortes', 'De partidas em que os dois tinham 2000 pontos ou mais.', R_('M14 8h20v10c0 14-20 14-20 0zM24 29v8M15 40h18M14 12H7c0 8 3 11 8 11M34 12h7c0 8-3 11-8 11')]]],
  ['Fases da partida', [['abertura', 'Abertura', 'Golpes com quase todas as peças no tabuleiro.', LIN(9, 0) + LIN(19, 0) + LIN(32, 1) + LIN(42, 1)],
    ['meio', 'Meio-jogo', 'Tática durante a segunda fase do jogo.', D(10, 10, 5, 0) + D(30, 14, 5, 0) + D(20, 25, 5) + D(38, 30, 5, 0) + D(11, 38, 5) + D(30, 40, 5)],
    ['final', 'Finais', 'Menos de dez peças: cada lance pesa.', D(12, 36, 6) + D(36, 12, 6, 0) + R_('M18 30L29 19')],
    ['fpedras', 'Finais de pedras', 'Só pedras dos dois lados.', D(14, 32, 8) + D(34, 32, 8) + D(24, 13, 8, 0)],
    ['fdamas', 'Finais com dama', 'Pelo menos uma dama no tabuleiro.', D(24, 24, 17) + '<circle cx="24" cy="24" r="6.5" fill="none" stroke="#1A1B1E" stroke-width="5"/>']]],
  ['Sacrifícios', [['s1', 'Entregar uma peça', 'Dê uma para ganhar mais adiante.', D(16, 30, 8) + R_('M27 19L40 6M30 6h10v10')],
    ['s2', 'Entregar duas peças', 'Duas na mesa antes da resposta.', D(11, 34, 7) + D(26, 34, 7) + R_('M27 19L40 6M30 6h10v10')],
    ['s3', 'Entregar três ou mais', 'Parece loucura, mas a conta fecha.', D(9, 36, 6) + D(22, 36, 6) + D(35, 36, 6) + R_('M27 20L40 7M30 7h10v10')],
    ['brilhante', 'Brilhantes', 'Sacrifício grande, e difícil de enxergar.', R_('M15 8h18l9 12-18 21L6 20zM6 20h36M18 20l6 21 6-21M15 8l3 12 6-12 6 12 3-12')]]],
  ['Motivos táticos', [['coroa', 'Coroação', 'Leve uma pedra até virar dama.', R_('M9 34L6 14l10 8 8-13 8 13 10-8-3 20zM9 40h30')],
    ['tripla', 'Captura de três ou mais', 'Uma captura só, muitas peças.', R_('M6 40L17 29L28 40L42 26') + D(11, 35, 0) + D(12, 22, 4.5, 0) + D(24, 22, 4.5, 0) + D(36, 15, 4.5, 0)],
    ['tras', 'Captura para trás', 'A pedra anda para a frente, mas captura para trás.', R_('M38 10L26 22M10 38h0M26 22L12 36M12 25v11h11') + D(38, 10, 6) + D(27, 34, 4.5, 0)],
    ['dama', 'Dama em ação', 'A sua dama captura duas ou mais de uma vez.', R_('M6 42L42 6M31 6h11v11') + D(16, 32, 8) + D(36, 34, 4.5, 0) + D(14, 12, 4.5, 0)],
    ['caca', 'Caça à dama', 'Capture a dama do adversário.', D(24, 24, 9) + '<circle cx="24" cy="24" r="3.2" fill="none" stroke="#1A1B1E" stroke-width="2.6"/>' + D(24, 24, 17, 0) + R_('M24 3v8M24 37v8M3 24h8M37 24h8')],
    ['forcada', 'Vitória até o fim', 'A engine já enxerga o fim da partida.', R_('M10 44V6h26l-6 9 6 9H10')]]],
  ['Tamanho da solução', [['l1', 'Um lance', 'Encontre a jogada que decide.', passos(1)], ['l2', 'Dois lances', 'Rápido, para aquecer.', passos(2)], ['l3', 'Três lances', 'Calcule até o terceiro.', passos(3)], ['l4', 'Quatro lances', 'Já pede paciência.', passos(4)], ['l5', 'Cinco ou mais', 'Para resolver sem pressa.', passos(5)]]]];
const TEMAS = Object.fromEntries(GRUPOS.flatMap((g) => g[1]).map((t) => [t[0], t]));
const aberturas = new Map();
function indexaAberturas() {
  // Os pares cobrem todas as partidas. Os nomes exigem a continuação exata e vêm de aberturas.js.
  const nomes = {};
  for (const [n, t] of ABERTURAS) (nomes[n] ??= ['ab-' + n, n, []])[2].push(t.split(' '));
  function inclui(k,n,d,z) {
    if (!aberturas.has(k)) {
      aberturas.set(k, []);
      TEMAS[k] = [k,n,d,LIN(12,0)+LIN(36,1)+R_('M16 29l10-10m-8 0h8v8')];
    }
    aberturas.get(k).push(z);
  }
  const padroes = Object.values(nomes);
  for (const z of S.banco) {
    const inicio = [...z.prefix,z.u], par = inicio.slice(0,2).join(' ');
    inclui('par-'+par.replace(' ','_'),par,'Partidas que começaram com esses dois lances.',z);
    for (const [k,n,linhas] of padroes) {
      if (linhas.some(l=>l.every((m,i)=>inicio[i]===m))) inclui(k,n,'Exercícios de partidas com essa abertura.',z);
    }
  }
}
function porAbertura() {
  const linhas = [...aberturas.keys()].map(k=>[k,banco(k).length]);
  const botoes = (pares) => linhas.filter(([k])=>k.startsWith('par-')===pares)
    .sort((a,b)=>b[1]-a[1]).map(([k,q])=>`<button data-tema="${k}" ${q?'':'disabled'}>${TEMAS[k][1]}<small>${q.toLocaleString('pt-BR')}</small></button>`).join('');
  return `<section class="aberturas"><div class="linha"><h2>Por abertura</h2>
    <label>Só golpes na abertura <input type="checkbox" id="so-inicio" ${cfg.soInicio?'checked':''}></label></div>
    <div class="nomes-abertura">${botoes(false)}</div><div class="pares">${botoes(true)}</div>
    <button data-acao="expandir" aria-expanded="${!!S.expandir}">${S.expandir?'Mostrar menos':'Ver todas as aberturas'}</button></section>`;
}
// x: fora da seleção principal (curtos ou de jogadores que já aparecem muito).
const naColecao = (z) => cfg.puzzlesTodos || !z.x;
const banco = (tp = cfg.tp) => (tp === 'meus' ? dado('meus') || [] : aberturas.has(tp) ? aberturas.get(tp).filter(z=>naColecao(z) && (!cfg.soInicio || z.t.includes('abertura')) && (!cfg.dif || z.d===cfg.dif)) : S.banco.filter((z) => naColecao(z) && (!cfg.dif || z.d === cfg.dif) && (tp === 'todos' || z.t.includes(tp))));
const htmlDif = () => `<div class="escolha" role="group" aria-label="Dificuldade">${DIF.map((t, i) => `<button data-dif="${i}" aria-pressed="${cfg.dif === i}">${t}</button>`).join('')}</div>`;
const htmlColecao = () => { const n = S.banco.filter((z) => !z.x).length; return `<div class="escolha" role="group" aria-label="Coleção">${[[0, 'Selecionados', n, 'Os mais longos e variados'], [1, 'Todos', S.banco.length, 'Inclui também os curtos e os de jogadores que se repetem']].map(([v, t, q, d]) => `<button data-colecao="${v}" title="${d}" aria-pressed="${+!!cfg.puzzlesTodos === v}">${t} <small>${q.toLocaleString('pt-BR')}</small></button>`).join('')}</div>`; };
const htmlNumeros = () => `<div class="numeros"><div><b>${prog.certos}</b>de primeira</div><div><b>${prog.seq}</b>em sequência</div><div><b>${prog.recorde}</b>recorde</div></div>`;
function paginaTemas() {
  const e = $('#temas'), topo = e.scrollTop;
  e.innerHTML = `<div><div class="pg-topo"><h1>Puzzles</h1>${htmlNumeros()}</div><div class="pg-filtro"><span>Dificuldade</span>${htmlDif()}<span class="colecao">Coleção</span>${htmlColecao()}</div>${porAbertura()}${GRUPOS.map(([g, l]) => `<h2>${g}</h2><div class="temas">${l.map(([k, n, d, ic]) => { const q = banco(k).length; return `<button data-tema="${k}" ${q || k === 'meus' ? '' : 'disabled'}><svg viewBox="0 0 48 48" aria-hidden="true">${ic}</svg><div><strong>${n}</strong><em>${q.toLocaleString('pt-BR')}</em><span>${d}</span></div></button>`; }).join('')}</div>`).join('')}</div>`;
  e.scrollTop = topo;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-colecao]'); if (!b) return;
  cfg.puzzlesTodos = b.dataset.colecao === '1'; salvaCfg(); paginaTemas();
});
function abreTema(k) { cfg.tp = k; salvaCfg(); S.temas = false; novoPuzzle(); }
// Faixa de pontos e modo adaptativo (perto dos seus pontos; abre a janela se faltar puzzle).
function naFaixa(l) {
  if (cfg.tp === 'meus') return l;
  let r = l.filter((z) => !z.elo || ((!cfg.pMin || z.elo >= cfg.pMin) && (!cfg.pMax || z.elo <= cfg.pMax)));
  if (cfg.pAdapta) for (const w of [150, 300, 600]) { const a = r.filter((z) => !z.elo || Math.abs(z.elo - prog.elo) <= w); if (a.length) { r = a; break; } }
  return r;
}
function novoPuzzle() {
  const todos = naFaixa(banco()); let l = todos.filter((z) => !prog.feitos[idP(z)]); if (!l.length) l = todos;
  if (!(S.j && S.j.pensando)) motor.para();
  S.vivo = S.dica = null;
  if (!l.length) { S.p = { arv: arvore(), estado: 'vazio', faixa: banco().length > 0 }; return pinta(); }
  if (S.p && l.length > 1) l = l.filter((z) => z !== S.p.z);
  abrePuzzle(cfg.pOrdem ? l[0] : l[Math.floor(Math.random() * l.length)]);
}
async function abrePuzzle(z) {
  const arv = z.prefix ? arvore() : arvore(Regras.deFen(z.f), z.f);
  for (const t of z.prefix || []) arv.atual = joga(arv.atual, Regras.acha(arv.atual.pos, t));
  const p = S.p = { z, arv, i: 0, estado: 'entra', limpo: true };
  const n = p.ponta = joga(arv.atual, Regras.acha(arv.atual.pos, z.u));
  p.eu = n.pos.vez; cfg.virado = p.eu === -1; pinta(); await espera(650);
  if (S.p !== p) return;
  p.estado = 'vez'; if (S.aba === 'puzzles') await vai(n); else arv.atual = n;
}
async function lancePuzzle(m, livre) {
  const p = S.p, n = p.ponta, t = Regras.nota(m), certo = Regras.acha(n.pos, p.z.s[p.i]), novo = joga(n, m), mudou = () => S.p !== p;
  p.msg = null;
  if (t !== Regras.nota(certo) && Regras.lances(novo.pos).length) {
    p.estado = 'confere'; await vai(novo, { livre });
    const ok = await serve(p, novo); if (mudou()) return;
    if (ok) { p.ponta = novo; return acerta(p, 'Outra solução encontrada.'); }
    if (ok !== null && p.limpo) erra(p);
    p.msg = ok === null ? ['', 'Análise interrompida. Tente novamente.'] : ['errado', p.z.meu ? `${t} perde vantagem. Tente outro.` : `Esse não é o lance. Tente de novo.`];
    n.filhos = n.filhos.filter((x) => x !== novo); p.estado = 'vez'; p.arv.atual = n; if (S.aba === 'puzzles') pinta();
    return;
  }
  p.ponta = novo; p.i++; p.estado = 'entra'; await vai(novo, { livre });
  if (mudou()) return;
  if (p.i >= p.z.s.length || !Regras.lances(novo.pos).length) return acerta(p);
  const instantaneo = cfg.unico && Regras.lances(novo.pos).length === 1;
  if (!instantaneo) await espera(380);
  if (mudou()) return;
  const r = p.ponta = joga(novo, Regras.acha(novo.pos, p.z.s[p.i++])); p.estado = 'vez'; p.msg = ['certo', 'Certo. Continue.'];
  if (S.aba === 'puzzles') vai(r, {livre: instantaneo}); else p.arv.atual = r;
}
// A nota é das brancas. Julgue o resultado para quem resolve, mesmo que
// outra linha ganhe mais rápido ou tenha avaliação muito superior.
function mantemVitoria(cp, pos) {
  return cp > 0 && (decisivo(cp) || pontos(cp, pecas(pos)) >= .95);
}
async function serve(p, novo) {
  const valida = () => S.p === p && S.aba === 'puzzles' && !S.temas && agora() === novo && !S.j?.pensando;
  await daVezDaPartida();
  if (!valida()) return null;
  const fim = acabou(novo);
  if (fim) return fim.vence === p.eu;
  const b = await motor.busca(posUci(p.arv, novo), { ms: 2200 });
  if (!valida() || !b?.linhas[0]) return null;
  const cp = b.linhas[0].cp * p.eu;
  if (mantemVitoria(cp, novo.pos)) return true;
  if (!p.z.meu) return false;
  // Em “Meus erros”, segurar um empate pode ser o objetivo.
  const a = await motor.busca(posUci(p.arv, novo.pai), { ms: 900 });
  if (!valida() || !a?.linhas[0]) return null;
  const q = pecas(novo.pai.pos), melhor = a.linhas[0].cp * p.eu;
  return !mantemVitoria(melhor, novo.pai.pos) && pontos(melhor, q) - pontos(cp, q) < .05;
}
function marca(p, ok) {
  S.histP = [...(S.histP || []).filter((h) => h.z !== p.z), { z: p.z, ok }].slice(-24);
  if (cfg.ranqueada && p.z.elo && !prog.feitos[idP(p.z)]) {
    const esperado = 1 / (1 + 10 ** ((p.z.elo - prog.elo) / 400));
    p.delta = Math.round(32 * (Number(ok) - esperado));
    prog.elo += p.delta;
  }
  prog.feitos[idP(p.z)] = ok ? 1 : 2; dado('puzzles', prog);
  // Meu treino: data, acerto e pontos depois do puzzle, para o gráfico de evolução.
  dado('histTreino', [...(dado('histTreino') || []), [Date.now(), ok ? 1 : 0, Math.round(prog.elo)]].slice(-5000));
  if (p.z.g) {
    const datas = dado('datasPuzzles') || {};
    datas[idP(p.z)] = Date.now();
    dado('datasPuzzles', datas);
  }
}
function erra(p) { p.limpo = false; prog.seq = 0; marca(p, false); }
function acerta(p, msg) {
  p.estado = 'fim';
  if (p.limpo) { prog.certos++; prog.seq++; prog.recorde = Math.max(prog.recorde, prog.seq); marca(p, true); }
  p.msg = ['certo', msg || (p.limpo ? 'Resolvido de primeira.' : 'Resolvido.')];
  if (S.aba === 'puzzles') {
    pinta(false); pensa();
    if (cfg.automatico) setTimeout(() => {
      if (cfg.automatico && S.aba === 'puzzles' && !S.temas && S.p === p && agora() === p.ponta) novoPuzzle();
    }, 1500);
  }
}
async function solucao() {
  const p = S.p; if (p.limpo) erra(p); p.estado = 'entra'; p.msg = null; S.dica = null; p.arv.atual = p.ponta;
  for (; p.i < p.z.s.length; p.i++) {
    const m = Regras.acha(p.ponta.pos, p.z.s[p.i]); if (!m) break;
    p.ponta = joga(p.ponta, m); if (S.aba !== 'puzzles') { p.arv.atual = p.ponta; continue; }
    await vai(p.ponta); await espera(420); if (S.p !== p) return;
  }
  p.estado = 'fim'; p.msg = ['', 'Essa é a solução. Volte os lances para estudar.']; if (S.aba === 'puzzles') { pinta(); pensa(); }
}
function painelPuzzles(P) {
  const p = S.p, b = banco(), feitos = b.filter((z) => prog.feitos[idP(z)]).length;
  const filtros = `<div class="cartao"><div class="trilha"><button data-acao="p-temas">Temas</button><strong>${TEMAS[cfg.tp][1]}</strong><span class="fraco">${feitos} de ${b.length} feitos</span></div>${cfg.tp === 'meus' ? '' : htmlDif()}</div>`;
  if (p.estado === 'vazio') { P.innerHTML = filtros + `<div class="cartao"><p>${p.faixa ? 'Nenhum puzzle nessa faixa de pontos.</p><div class="botoes"><button class="forte" data-acao="p-faixa">Limpar faixa</button></div><p hidden>' : cfg.tp === 'meus' ? 'Nenhum erro guardado ainda. Jogue uma partida e use “Revisar partida”: seus erros viram puzzles.' : 'Nenhum puzzle desse tema nessa dificuldade.'}</p></div>`; return; }
  const z = p.z, fim = p.estado === 'fim', vez = p.estado === 'vez' ? '' : 'disabled';
  const [, tema, descricao, icone] = TEMAS[cfg.tp];
  const delta = fim && p.delta ? `<small class="${p.delta > 0 ? 'certo' : 'errado'}">${p.delta > 0 ? '+' : ''}${p.delta}</small>` : '';
  const foco = document.activeElement;
  if (!($('#origem').contains(foco) && foco.type === 'number')) $('#origem').innerHTML = `<div class="cartao tema-atual">
    <button data-acao="p-temas">‹ Todos os temas</button>
    <div class="titulo-tema"><svg viewBox="0 0 48 48" aria-hidden="true">${icone}</svg><h2>${tema}</h2></div>
    <p class="descricao">${descricao}</p>
    <div class="progresso-tema"><progress value="${feitos}" max="${b.length}" aria-label="Progresso no tema"></progress>
      <span>${feitos} de ${b.length} feitos</span></div>
    ${z.g ? `<div class="partida-fonte"><button class="fonte" data-jogo="${esc(z.g)}">Partida no Lidraughts ↗</button>
      <div class="jogadores-fonte">${z.r.map((r,i) => `<span><i class="disco ${i ? 'p' : ''}"></i>${r || '–'}</span>`).join('')}</div></div>` : ''}
    </div>
    <div class="cartao classificacao">
      <div class="pontuacao"><span>Seus pontos</span><strong>${prog.elo} ${delta}</strong></div>
      ${z.elo ? `<div class="pontos-puzzle"><span>Pontos do puzzle</span>${fim || !cfg.pEsconde ? `<strong id="nota-puzzle">≈ ${z.elo}</strong>` : '<strong class="escondido">no fim</strong>'}</div>` : ''}
      ${z.elo ? `<label class="linha">Ranqueada<input type="checkbox" role="switch" id="ranqueada" ${cfg.ranqueada ? 'checked' : ''}></label>` : ''}
      ${z.meu ? '' : `<div class="faixa-pontos"><span>Faixa de pontos</span><span><input id="p-min" type="number" min="0" max="3000" step="50" placeholder="de" aria-label="Pontos, de" value="${cfg.pMin || ''}"> a <input id="p-max" type="number" min="0" max="3000" step="50" placeholder="até" aria-label="Pontos, até" value="${cfg.pMax || ''}"></span></div>
      <label class="linha" title="Puzzles perto dos seus pontos">Adaptativo<input type="checkbox" role="switch" id="p-adapta" ${cfg.pAdapta ? 'checked' : ''}></label>
      <label class="linha" title="Mostra os pontos do puzzle só no fim">Esconder pontos do puzzle<input type="checkbox" role="switch" id="p-esconde" ${cfg.pEsconde ? 'checked' : ''}></label>
      <label class="linha" title="Na ordem da coleção, em vez de sorteados">Em ordem<input type="checkbox" role="switch" id="p-ordem" ${cfg.pOrdem ? 'checked' : ''}></label>`}
      <label class="linha">Avançar ao resolver<input type="checkbox" role="switch" id="automatico" ${cfg.automatico ? 'checked' : ''}></label>
      ${z.meu ? '' : `<label class="linha dificuldade">Dificuldade<select id="dificuldade">${DIF.map((t,i) => `<option value="${i}" ${cfg.dif === i ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
      ${S.histP?.length ? `<div class="hist-puzzles" aria-label="Últimos puzzles">${S.histP.map((h, i) => `<button data-hist="${i}" class="${h.ok ? 'certo' : 'errado'} ${h.z === z ? 'atual' : ''}" title="${h.ok ? 'Resolvido de primeira' : 'Errado'}${h.z.elo && (!cfg.pEsconde || h.z !== z || fim) ? ' · ' + h.z.elo : ''}" aria-label="${h.ok ? 'Acerto' : 'Erro'} ${i + 1}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${h.ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M7 7l10 10M17 7L7 17'}"/></svg></button>`).join('')}</div>` : ''}
    </div>`;
  const historico = agora() !== p.ponta && p.estado === 'vez';
  const titulo = fim ? 'Fim do puzzle' : historico ? 'Partida de origem' : p.estado === 'vez' ? 'Sua vez' : p.estado === 'confere' ? 'Conferindo o lance' : 'Aguarde';
  const instrucao = z.meu ? `Na partida você jogou ${esc(z.meu)}. Encontre uma alternativa.` : `Encontre um lance vencedor para as ${COR[p.eu].toLowerCase()}.`;
  const texto = historico ? 'Volte à posição do puzzle para jogar.' : p.msg ? esc(p.msg[1]) : p.estado === 'confere' ? 'Analisando a resposta do adversário…' : instrucao;
  P.innerHTML = `<div class="cartao partida so">
    <div class="cab-lances"><span></span><span>Brancas</span><span>Pretas</span></div>
    <div class="cresce">${htmlLances(p.arv)}</div>
    </div>
    <div class="cartao tarefa-puzzle">
      <div class="fala"><i class="disco ${p.eu < 0 ? 'p' : ''}"></i><div><h2>${titulo}</h2>
        <p role="status" class="${historico ? '' : p.msg?.[0] || ''}">${texto}</p></div></div>
      <div class="botoes">${fim ? '<button class="forte" data-acao="proximo">Próximo puzzle</button><button data-acao="p-analisa">Abrir na análise</button>' : historico ? '<button data-acao="final">Voltar ao puzzle</button>' : `<button data-acao="p-dica" ${vez}>Dica</button><button data-acao="p-solucao" ${vez}>Ver solução</button><button data-acao="proximo">Pular</button>`}</div>
    </div>${fim ? htmlMotor() : ''}`;
}

// ---------- acoes ----------
function navega(f) {
  const n = agora(), d = n && !(S.aba === 'puzzles' && S.temas) && f(n);
  if (!d || d === n || S.edit || S.rev || (S.aba === 'puzzles' && S.p.estado !== 'fim' && S.p.estado !== 'vez') || (S.aba === 'aberturas' && !['fim', 'vez'].includes(S.o?.estado))) return;
  S.tenta = null; vai(d);
}
const ACAO = {
  dxp: DXP.configurar, dxpLiga: DXP.ligar, dxpPara: DXP.cancelar,
  dxpAnalisa() { abreAnalise(lePdn(pdn(S.j.arv))); },
  async dxpSalvar() {
    const texto = S.j.dxp.registros.join('\n');
    try { await motor.invoke('arquivo_salva', { nome: 'serie-dxp.pdn', texto }); }
    catch { avisa('Não foi possível salvar a série. Escolha outra pasta.'); }
  },
  inicio: () => navega((n) => caminho(n)[0]), volta: () => navega((n) => n.pai), avanca: () => navega((n) => n.filhos[0]), final: () => navega(ultimo),
  gira() { if (S.aba === 'puzzles') return; cfg.virado = !cfg.virado; salvaCfg(); pinta(); },
  setas() { if (!temAnalise()) return; cfg.setas = !cfg.setas; salvaCfg(); pinta(false); },
  ameaca() { if (!temAnalise()) return; cfg.ameaca = !cfg.ameaca; S.ameacaDe = S.ameaca = null; salvaCfg(); pinta(false); pensa(); if (cfg.ameaca && !quer()) avisa('A ameaça aparece quando a engine está ligada.'); },
  expandir() { S.expandir = !S.expandir; paginaTemas(); },
  aprofundar() {
    if (S.vivo?.profunda && S.vivo.n === agora()) {
      motor.para(); S.vivo = null;
      pintaMotor();
    } else if (quer() && !cfg.ameaca) pensa(true);
  },
  motor() { cfg.motorOn = !cfg.motorOn; salvaCfg(); if (!cfg.motorOn) S.vivo = null; pinta(false); pensa(); },
  mais() { cfg.linhas = Math.min(7, cfg.linhas + 1); salvaCfg(); pinta(false); pensa(); },
  menos() { cfg.linhas = Math.max(1, cfg.linhas - 1); salvaCfg(); S.vivo = null; pinta(false); pensa(); },
  ...ACAO_EDITOR, ...ACAO_ESTUDOS, ...ACAO_BUSCA, ...ACAO_POSICAO, ...ACAO_SOBRE, ...ACAO_LIVRO, ...ACAO_AUTO,
  comeca: () => comeca(), personaliza(guia) { if (S.j?.montando) abrePersonaliza(guia); }, nova() { motor.para(); S.j = montagem(); cfg.virado = cfg.cor === 'p' && !Autojogo.ligado(); S.vivo = null; pinta(); }, dica, desfaz,
  empate() {
    const j = S.j, b = $('[data-acao=empate]'); if (!j || j.fim || j.pensando || j.empate?.pensa || !b || b.disabled) return;
    if (!b.dataset.certeza) { // confirma, para um clique sem querer não oferecer empate
      b.dataset.certeza = 1; b.textContent = 'Confirmar empate?'; b.classList.add('forte');
      setTimeout(() => { if (b.isConnected && b.dataset.certeza) { delete b.dataset.certeza; b.textContent = 'Propor empate'; b.classList.remove('forte'); } }, 4000);
      return;
    }
    return propoeEmpate(j);
  },
  desiste() { motor.para(); fecha(S.j, { vence: -S.j.eu, motivo: 'desistência' }); pinta(); pensa(); },
  'revisa-partida'() { revisa(lePdn(pdn(S.j.arv)), S.j.eu); },
  ...ACAO_REVISAO,
  'p-temas'() { S.temas = true; if (!(S.j && S.j.pensando)) motor.para(); pinta(); },
  async abre() { const t = await motor.invoke('arquivo_abre'); if (t) abreTexto(t); },
  cola() { $('#colar-texto').value = ''; $('#colar').showModal(); },
  async salva() { if (await motor.invoke('arquivo_salva', { nome: 'partida.pdn', texto: comMeuNome(pdn(S.a.arv)) })) avisa('Partida salva.'); },
  gif() { gif.abre(); },
  async copia() { await navigator.clipboard.writeText(Regras.fen(agora().pos)); avisa('Posição copiada em FEN.'); },
  apaga() { editaLinha(agora(), 'excluir'); },
  zera() { novaAba(); },
  proximo: novoPuzzle, 'p-solucao': solucao,
  'p-dica'() {
    const p = S.p, m = Regras.acha(p.ponta.pos, p.z.s[p.i]), segunda = S.dica?.n === p.ponta;
    if (p.limpo) erra(p);
    S.dica = { n: p.ponta, cam: segunda ? m.cam : [m.cam[0]] };
    p.msg = ['', segunda ? 'Siga a seta.' : 'Comece pela peça marcada.'];
    vai(p.ponta);
  },
  'p-faixa'() { cfg.pMin = cfg.pMax = 0; cfg.pAdapta = false; salvaCfg(); novoPuzzle(); },
  'p-analisa'() { cfg.guia = 'analise'; abreAnalise(lePdn(pdn(S.p.arv))); },
};
function troca(a) {
  guardaCapJa();
  if (S.aba === 'jogar' && S.j && S.j.pensando) avisa('A partida continua na aba Jogar.');
  S.tenta = S.edit = S.vivo = S.dica = null; S.aba = a; dado('aba', a); docDaArea(a); abrePronta(); marcaFundo();
  if (a === 'jogar' && !S.j) S.j = montagem();
  if (a === 'estudos' && S.e.cap) cfg.virado = ladoCap(S.e.cap) === -1;
  if (a === 'puzzles' && !S.p) S.temas = true;
  if (a === 'puzzles' && S.p && S.p.z) cfg.virado = S.p.eu === -1; else if (a === 'jogar') cfg.virado = S.j.eu ? S.j.eu === -1 : cfg.cor === 'p' && !S.j.auto && !Autojogo.ligado();
  if (a === 'aberturas' && S.o?.c) { cfg.virado = S.o.c.lado < 0; if (S.o.estado === 'anda') proximaAb(S.o, S.o.modo === 'castigar' ? undefined : S.o.i); if (S.o.estado === 'erro') voltaAb(); }
  pinta(); if (!jogaUnico(false)) pensa();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a, #grafico'); if (!t || t.disabled) return;
  const d = t.dataset, L = S.a.resumo && S.a.resumo.L;
  if (d.aba) { if (d.aba !== S.aba) troca(d.aba); }
  else if (d.acao) Promise.resolve(d.acao === 'personaliza' ? ACAO.personaliza(d.guia) : ACAO[d.acao]()).catch((x) => avisa(String(x.message || x)));
  else if (d.no) navega(() => nos.get(+d.no));
  else if (d.pv) {
    if (cfg.ameaca) return;
    if (!emAnalise()) return avisa('Abra na análise para seguir esta linha.');
    const [i, k] = d.pv.split(',').map(Number), l = $('#linhas').exibida?.linhas[i]; if (!l) return;
    let n = agora(); for (const s of l.pv.slice(0, k + 1)) { const m = Regras.acha(n.pos, s); if (!m) break; n = joga(n, m); }
    vai(n);
  } else if (d.guia) { if (!S.rev) { S.tenta = null; cfg.guia = d.guia; salvaCfg(); pinta(); pensa(); } }
  else if (d.revisao) { cfg.revisao = +d.revisao; salvaCfg(); pinta(false); }
  else if (cliqueEstudos(d, t) || cliqueBusca(d, t) || cliqueExplorador(t) || (S.aba === 'analisar' && (cliqueLivro(t) || cliqueFinais(t)))) return;
  else if (d.ritmoJogo) {
    [cfg.minutos, cfg.incremento] = d.ritmoJogo.split(',').map(Number);
    $('#minutos').value = cfg.minutos; $('#incremento').value = cfg.incremento;
    marcaRitmo(); salvaCfg();
  }
  else if (d.nivel && t.isConnected && !t.closest('#personaliza')) { cfg.nivel = +d.nivel; salvaCfg(); pinta(false); }
  else if (d.comeco) { cfg.comeco = d.comeco; salvaCfg(); pinta(); }
  else if (d.cor) { cfg.cor = d.cor; cfg.virado = d.cor === 'p'; salvaCfg(); pinta(); }
  else if (d.dif) { cfg.dif = +d.dif; salvaCfg(); if (S.temas) pinta(); else novoPuzzle(); }
  else if (d.tema) abreTema(d.tema);
  else if (d.peca) { S.edit.v = /\d/.test(d.peca) ? +d.peca : d.peca; pintaLados(); }
  else if (d.vez) { S.edit.pos.vez = +d.vez; pinta(false); }
  else if (d.opcoes != null) {
    const r = t.getBoundingClientRect();
    menuPartida(+d.opcoes, r.left, r.bottom);
  }
  else if (d.hist && S.histP?.[+d.hist]) abrePuzzle(S.histP[+d.hist].z);
  else if (d.partida) { const g = dado('partidas')[+d.partida]; cfg.virado = g.eu === -1; abreTexto(g.t); }
  else if (d.jogo) motor.invoke('abre_jogo', { id: d.jogo }).catch((x) => avisa(String(x)));
  else if (t.id === 'grafico') navega(() => L[indiceGrafico(t, e.clientX, L)]);
});
document.addEventListener('change', (e) => {
  if (e.target.matches('.tempo-jogo input')) e.target.value = cfg[e.target.id];
});
document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'so-inicio') { cfg.soInicio = e.target.checked; salvaCfg(); paginaTemas(); }
  if (id === 'ranqueada' || id === 'automatico') { cfg[id] = e.target.checked; salvaCfg(); }
  if (id === 'p-min' || id === 'p-max') { cfg[id === 'p-min' ? 'pMin' : 'pMax'] = Math.max(0, Math.round(+e.target.value) || 0); salvaCfg(); }
  if (id === 'p-adapta' || id === 'p-esconde' || id === 'p-ordem') { cfg[{ 'p-adapta': 'pAdapta', 'p-esconde': 'pEsconde', 'p-ordem': 'pOrdem' }[id]] = e.target.checked; salvaCfg(); if (id === 'p-esconde') pinta(false); }
  if (id === 'dificuldade') { cfg.dif = +e.target.value; salvaCfg(); novoPuzzle(); }
  if (id === 'cronometro') { cfg.cronometro = e.target.checked; salvaCfg(); pinta(false); }
  if (id === 'minutos' || id === 'incremento') {
    cfg[id] = Math.min(+e.target.max, Math.max(+e.target.min, Math.round(+e.target.value))); marcaRitmo(); salvaCfg();
  }
  if (e.target.id === 'tempo') { cfg.tempo = +e.target.value; salvaCfg(); pensa(); }
  if (e.target.id === 'tempoJogo') { cfg.tempoJogo = +e.target.value; salvaCfg(); }
  if (e.target.id === 'com-setas') { cfg.ajuda = e.target.checked; salvaCfg(); }
});
document.addEventListener('keydown', (e) => {
  if ($('dialog[open]') || e.altKey || e.target.isContentEditable || e.target.matches('input, textarea, select')) return;
  if (e.key === 'Escape' && S.explicando) return encerraExplicacao();
  if (e.key === 'Escape' && tab.sel && !S.edit) { e.preventDefault(); pinta(); return; }
  if (e.ctrlKey || e.metaKey) {
    if (!e.shiftKey && e.key.toLowerCase() === 'z' && (emAnalise() || S.aba === 'jogar')) {
      e.preventDefault();
      if (!e.repeat) desfaz();
    }
    return;
  }
  const k = { ArrowLeft: 'volta', ArrowRight: 'avanca', ArrowUp: 'inicio', ArrowDown: 'final', ...(S.a?.arv.seq && S.aba === 'analisar' && { PageUp: 'seq-volta', PageDown: 'seq-proxima' }), f: 'gira', s: 'setas', t: 'ameaca' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (k) { e.preventDefault(); ACAO[k](); } else if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); if (S.aba === 'jogar' && S.j?.auto && !S.j.fim) S.j.auto.pausado ? Autojogo.segue(S.j) : Autojogo.para(S.j); else ACAO.motor(); }
});
document.addEventListener('paste', (e) => { if ((S.aba === 'analisar' || S.aba === 'inicio') && !$('dialog[open]')) abreTexto(e.clipboardData.getData('text')); });
$('#colar').addEventListener('close', () => { const d = $('#colar'), t = $('#colar-texto').value.trim(); if (d.returnValue === 'ok' && t) abreTexto(t); d.returnValue = ''; });

// ---------- ajustes e partida do programa ----------
const AJ_TEXTO = new Set(['abNotas', 'abSetas', 'tema', 'pecas', 'destaque', 'notacao', 'somTipo', 'meuNome']);
const AJ = { abNotas: '#aj-ab-notas', abSetas: '#aj-ab-setas', abBarra: '#aj-ab-barra', abFesta: '#aj-ab-festa', pecas: '#aj-pecas', destaque: '#aj-destaque', coords: '#aj-coords', alvos: '#aj-alvos', notacao: '#aj-notacao', somTipo: '#aj-som-tipo', volume: '#aj-volume', tema: '#aj-tema', threads: '#aj-threads', hash: '#aj-hash', revisao: '#aj-revisao', som: '#aj-som', obriga: '#aj-obriga', unico: '#aj-unico', confirmaSair: '#aj-sair', meuNome: '#aj-nome' };
let trocandoBase = false;
const baseOcupada = () => fundo.ativo() || S.j?.pensando || S.p?.estado === 'confere' || S.tenta;
function mostraBase() {
  const ocupada = baseOcupada();
  const bloqueada = !!(ocupada || trocandoBase || ligando || !motor.ligado);
  const pecas = motor.base?.pieces || 0;
  if (!trocandoBase) {
    $('#base-ligada').checked = cfg.baseOn !== false;
    $('#base-limite').value = baseFinais.limite || cfg.baseLimite || 4;
  }
  $('#base-ligada').disabled = bloqueada;
  for (const el of $$('#aj-base select, #aj-base button')) el.disabled = bloqueada || cfg.baseOn === false;
  for (const el of $$('#ajustes button[type=submit], #ajustes .forte')) el.disabled = trocandoBase;
  $('#base-estado').textContent = trocandoBase || ligando ? 'Conferindo a base…' :
    !motor.ligado ? 'Engine indisponível' : pecas ? 'Base de ' + pecas + ' peças ativa' : 'Base desligada';
  $('#base-aviso').textContent = trocandoBase ? '' : ocupada ? 'Aguarde a engine terminar para mudar a base.' : motor.avisoBase || '';
  baseFinais.desenha();
  clearTimeout(mostraBase.timer);
  if (ocupada) mostraBase.timer = setTimeout(() => { if ($('#ajustes').open) mostraBase(); }, 500);
}
async function religaMotor() {
  await fundo.desliga(); // a base pode mudar
  await motor.para();
  if (motor.atual) await motor.atual.fim;
  S.vivo = S.ameaca = S.ameacaDe = null;
  await ligaMotor();
}
async function reiniciaComBase() {
  trocandoBase = true; mostraBase();
  try { await religaMotor(); } finally { trocandoBase = false; mostraBase(); }
}
async function trocaBase(acao) {
  if (trocandoBase || ligando) return;
  const ligada = $('#base-ligada').checked;
  let limite = +$('#base-limite').value, aviso = '';
  trocandoBase = true;
  mostraBase();
  try {
    if (acao === 'pasta') {
      try { limite = await motor.invoke('escolhe_base'); }
      catch (erro) { aviso = String(erro); limite = 4; }
      if (!limite) return;
      baseFinais.falta = null; baseFinais.limite = 0;
    } else if (ligada && !(await baseFinais.pronta(limite))) return; // fica a atual até o download terminar
    cfg.baseOn = ligada; cfg.baseLimite = limite; salvaCfg();
    await religaMotor();
    if (aviso && !motor.avisoBase) motor.avisoBase = aviso;
  } finally { trocandoBase = false; mostraBase(); }
}
$('#base-ligada').onchange = $('#base-limite').onchange = $('#base-confere').onclick = () => trocaBase();
$('#base-pasta').onclick = () => trocaBase('pasta');
// Volta os ajustes ao padrão. Fica o que é do computador (processadores, memória, base de finais) e o controle interno.
// Partidas, puzzles feitos, estudos e abas não são ajustes e não mudam.
const CFG_FICA = ['meuNome', 'threads', 'hash', 'baseOn', 'baseLimite', 'baseOferta', 'versao', 'adiada'];
function voltaPadrao() {
  const fica = Object.fromEntries(CFG_FICA.filter((k) => k in cfg).map((k) => [k, cfg[k]]));
  for (const k of Object.keys(cfg)) delete cfg[k];
  Object.assign(cfg, CFG_PADRAO, fica); salvaCfg();
  for (const k in AJ) { const e = $(AJ[k]); if (e.type === 'checkbox') e.checked = cfg[k]; else e.value = cfg[k]; }
  marcaEscolhas(); document.body.dataset.tema = cfg.tema; aplicaAparencia();
  mede(); pinta(); avisa('Ajustes de fábrica restaurados.');
}
$('#aj-fabrica').onclick = (e) => {
  const b = e.currentTarget;
  if (!b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = 'Confirmar'; b.classList.add('perigo'); setTimeout(() => { delete b.dataset.certeza; b.textContent = 'Restaurar'; b.classList.remove('perigo'); }, 4000); return; }
  delete b.dataset.certeza; b.textContent = 'Restaurar'; b.classList.remove('perigo'); voltaPadrao();
};
$('#aj-som-tipo').onchange = $('#aj-volume').onchange = () => { // deixa ouvir antes de fechar
  const antes = [cfg.som, cfg.somTipo, cfg.volume];
  [cfg.som, cfg.somTipo, cfg.volume] = [true, $('#aj-som-tipo').value, +$('#aj-volume').value];
  som(false); [cfg.som, cfg.somTipo, cfg.volume] = antes;
};
$('#ajustes').oncancel = e => { if (trocandoBase) e.preventDefault(); };
// Versão da engine: troca na hora, como a base de finais. A Soberana 3 é o padrão.
$('#aj-engine').onchange = async (e) => {
  if (baseOcupada() || trocandoBase || ligando) { e.target.value = cfg.engine === 2 ? '2' : '3'; return avisa('Aguarde a engine terminar para trocar de versão.'); }
  cfg.engine = +e.target.value; salvaCfg(); await reiniciaComBase();
  avisa(`${motor.nome || 'Soberana'} pronta.`);
};
$('#abre-ajustes').onclick = () => {
  $('#aj-engine').value = cfg.engine === 2 ? '2' : '3';
  for (const k in AJ) { const e = $(AJ[k]); if (e.type === 'checkbox') e.checked = cfg[k]; else e.value = cfg[k]; }
  marcaEscolhas(); mostraBase(); $('#ajustes').showModal();
};
$('#ajustes').addEventListener('close', async () => {
  for (const k in AJ) { const e = $(AJ[k]); cfg[k] = e.type === 'checkbox' ? e.checked : AJ_TEXTO.has(k) ? e.value : k === 'volume' ? +e.value : +e.value || cfg[k]; }
  cfg.threads = Math.min(Math.max(1, cfg.threads), motor.cpus || 64); cfg.hash = Math.min(4096, Math.max(16, cfg.hash));
  cfg.meuNome = cfg.meuNome.replace(/[\t\n"\\]/g, ' ').trim(); if (S.b?.todas) { juntaPartidas(); S.b.velha = true; }
  salvaCfg(); document.body.dataset.tema = cfg.tema; aplicaAparencia(); pinta();
  if (cfg.som && !audio) requestIdleCallback(preparaAudio, { timeout: 150 });
  if ($('#ajustes').returnValue === 'boas') {
    $('#ajustes').returnValue = '';
    return configuraInicio();
  }
  await daVezDaPartida(); motor.para(); try { await aplicaCfg(); } catch { return; } /* engine desligada: vale quando ela ligar */ if (!jogaUnico(false)) pensa();
});
async function aplicaCfg() { if (motor.atual) await motor.atual.fim; await motor.opcao('Threads', cfg.threads); await motor.opcao('Hash', cfg.hash); }
let ligando;
function ligaMotor() {
  return ligando ??= iniciaMotor().finally(() => { ligando = null; if ($('#ajustes').open) mostraBase(); });
}
async function iniciaMotor() {
  S.falha = null;
  const estado = $('#estado'); estado.textContent = 'Ligando a engine';
  const falhou = (t) => { S.falha = t; estado.innerHTML = `${esc(t)} <button>Religar</button>`; $('button', estado).onclick = ligaMotor; if (agora()) pintaMotor(); };
  try {
    await motor.liga(() => falhou('A engine parou. Verifique o histórico do antivírus e tente ligar novamente.'),
      cfg.baseOn === false ? 0 : cfg.baseLimite || 4);
    if (!cfg.threads) cfg.threads = Math.max(1, Math.min(8, motor.cpus >> 1));
    await aplicaCfg(); estado.textContent = 'Engine pronta';
    if ($('#motor-info')) pintaMotor();
    if (motor.avisoBase && !$('#ajustes').open) avisa(motor.avisoBase + (motor.base.pieces === 4 ? ' Base de 4 peças ativa.' : ''));
    if (S.j && S.j.pensando && !S.j.dxp) vezDaEngine(); else if (!boas.open && !trocandoBase) pensa();
  } catch (e) { falhou(String(e.message || e)); }
}
// Tamanho do tabuleiro: de 0 (menor) a 100 (o maior que cabe), o mesmo em todas as abas.
// A barra de menus e a das abas descontam a mesma altura em todas as telas, para o tabuleiro não mudar de tamanho.
const limites = () => { const topo = 30 + (cfg.semAbas ? 0 : 44), ve = document.body.classList.contains('assistindo'), max = Math.max(320, Math.min(innerHeight - topo - (S.edit ? 152 : ve ? 40 : 96), innerWidth - (cfg.semTrilho ? 0 : 52) - 52 - (ve && innerWidth >= 1240 ? 560 : 400))); return [Math.min(320, max), max]; };
function mede() { const [a, b] = limites(); document.documentElement.style.setProperty('--lado', Math.round(a + (b - a) * cfg.zoom / 100) + 'px'); }
addEventListener('resize', mede);
{
  const h = $('#puxador'); let ini = null;
  h.onpointerdown = (e) => { e.preventDefault(); h.setPointerCapture(e.pointerId); ini = [e.clientX, e.clientY, $('#tab').getBoundingClientRect().width]; document.body.classList.add('puxando'); };
  h.onpointermove = (e) => {
    if (!ini) return;
    const [a, b] = limites(), dx = e.clientX - ini[0], dy = e.clientY - ini[1], lado = ini[2] + (Math.abs(dx) > Math.abs(dy) ? dx : dy);
    cfg.zoom = b > a ? Math.min(100, Math.max(0, 100 * (lado - a) / (b - a))) : 100; mede();
  };
  h.onpointerup = h.onpointercancel = () => { ini = null; document.body.classList.remove('puxando'); salvaCfg(); };
  h.ondblclick = () => { cfg.zoom = 100; mede(); salvaCfg(); };
  h.onkeydown = (e) => { const d = { ArrowUp: -5, ArrowLeft: -5, ArrowDown: 5, ArrowRight: 5 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); cfg.zoom = Math.min(100, Math.max(0, cfg.zoom + d)); mede(); salvaCfg(); } };
  mede();
}
montaEscolhas(); iniciaAbas(); iniciaFerrTab(); iniciaAjustes();
const carrega = (f, v) => fetch(f).then((r) => (r.ok ? r.json() : v)).catch(() => v);
(async () => {
  document.body.dataset.tema = cfg.tema; aplicaAparencia();
  const inicio = performance.now();
  // Abrir o dispositivo enquanto os dados carregam, fora do gesto no tabuleiro.
  requestIdleCallback(preparaAudio, { timeout: 150 });
  [S.banco] = await Promise.all([carrega('puzzles/banco.json', []), guardadas.abre(), sosias.abre(), Torneios.abre()]);
  indexaAberturas(); if (!TEMAS[cfg.tp]) cfg.tp = 'todos';
  await carregaEstudos();
  troca(S.aba); S.abertura = { banco: performance.now() - inicio, total: performance.now() };
  if (primeiraVez) configuraInicio(true); else ligaMotor();
  document.body.classList.remove('iniciando');
})();
