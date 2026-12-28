'use strict';
// Sósia: a cópia de um jogador, feita só com a estatística das partidas dele (sosia_conta.js).
// Nas posições em que ele já esteve, joga o que ele costuma jogar. Nas outras, a Soberana separa os lances que não perdem
// e os hábitos dele escolhem entre esses. A rede da engine não muda.
const sosias = {
  l: [], mestres: null, contas: new Map(), obra: null, erro: '',
  banco() { return this.p ??= new Promise((ok, ruim) => { const r = indexedDB.open('soberana-sosias', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fichas', { keyPath: 'id' }); r.result.createObjectStore('contas', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => ruim(r.error); }); },
  async faz(t, modo, f) { const db = await this.banco(); return new Promise((ok, ruim) => { const x = db.transaction(t, modo), r = f(x.objectStore(t)); x.oncomplete = () => ok(r && r.result); x.onerror = x.onabort = () => ruim(x.error); }); },
  async abre() { this.l = (await this.faz('fichas', 'readonly', (o) => o.getAll()).catch(() => [])).sort((a, b) => b.criado - a.criado); },
  acha(id) { return this.l.find((x) => x.id === id); },
  async conta(id) {
    if (!this.contas.has(id)) { const c = await this.faz('contas', 'readonly', (o) => o.get(id)); if (!c) throw Error('Este sósia não está mais guardado. Crie de novo.'); await this.completa(id, c); while (this.contas.size > 2) this.contas.delete(this.contas.keys().next().value); this.contas.set(id, c.E); } // três de cada vez: dois do autojogo ou do torneio e o da partida da pessoa
    return this.contas.get(id);
  },
  // Sósia de mestre feito numa versão antiga: ganha o estilo na primeira vez que joga.
  async completa(id, c) {
    const f = this.acha(id), m = !c.E.jeito && f?.mestre && (await this.listaMestres()).find((x) => x.nome === f.nome); if (!m) return;
    const { E, medida, marcas } = await trabalhaSosia(m.jogos, () => {}, new AbortController().signal); c.E = E; Object.assign(f, { medida, marcas });
    await this.faz('contas', 'readwrite', (o) => o.put({ id, E })); await this.faz('fichas', 'readwrite', (o) => o.put(f));
  },
  // Deixa um mestre pronto sem mudar o adversário escolhido (torneios).
  async preparaMestre(nome) {
    const m = (await this.listaMestres()).find((x) => x.nome === nome); if (!m) return null;
    const { E, medida, marcas } = await trabalhaSosia(m.jogos, () => {}, new AbortController().signal), id = 'mestre:' + nome.toLowerCase(), ficha = { id, nome, mestre: true, pais: m.pais, titulo: m.titulo, quantas: 0, criado: Date.now(), jogos: m.jogos.length, posicoes: E.livro.size, medida, marcas, ...fichaSosia(m.jogos) };
    await this.faz('contas', 'readwrite', (b) => b.put({ id, E })); await this.faz('fichas', 'readwrite', (b) => b.put(ficha)); this.l = [...this.l.filter((x) => x.id !== id), ficha]; return ficha;
  },
  async apaga(id) { await this.faz('fichas', 'readwrite', (o) => o.delete(id)); await this.faz('contas', 'readwrite', (o) => o.delete(id)); this.contas.delete(id); this.l = this.l.filter((x) => x.id !== id); for (const c of [1, -1]) if (cfg.auto?.[c].quem === id) cfg.auto[c].quem = ''; if (cfg.sosia === id) { cfg.sosia = ''; if (cfg.rival === 'c') cfg.rival = 's'; } salvaCfg(); },
  // Os mestres vêm em mestres.txt: só as partidas. As contas são feitas quando a pessoa escolhe um deles.
  async listaMestres() {
    if (this.mestres) return this.mestres;
    const l = []; for (const x of (await fetch('mestres.txt').then((r) => r.text())).split('\n')) {
      if (x[0] === '#') { const [nome, pais, titulo, lenda] = x.slice(1).split('\t'); l.push({ nome, pais, titulo, lenda: lenda === 'L', jogos: [] }); }
      else if (x) { const [k, res, ano, s] = x.split('\t'), m = l.at(-1); m.jogos.push({ id: 'T' + m.jogos.length + s.slice(0, 12), fen: '', s, lado: k === 'b' ? 1 : -1, res, ano: +ano }); }
    }
    return this.mestres = l;
  },
};
const MIN_SOSIA = 10;
const mostraNoCorpo = (s) => { if ($('#personaliza').open) $(s, $('#personaliza'))?.scrollIntoView({ block: 'nearest' }); };
const iniciais = (n) => { const p = n.replace(/[_-]+/g, ' ').trim().split(/\s+/); return (p.length > 1 ? p[0][0] + p.at(-1)[0] : p[0].slice(0, 2)).toUpperCase(); };
const TONS = ['#3E6C93', '#7A5C99', '#4B7F61', '#9A5B4C', '#86713B', '#47808A', '#8A5273', '#5D6B96'];
// Retratos de licença livre, com os créditos em mestres_fotos.txt e em Informações.
const RETRATO = { 'Alexander Shvartsman': 'shvartsman', 'Gavril Kolesov': 'kolesov', 'Murodoullo Amrilloev': 'amrilloev', 'Vladimir Vigman': 'vigman', 'Iser Kuperman': 'kuperman' };
const pedraSosia = (n) => { if (RETRATO[n]) return `<img class="pedra-sosia" src="mestres/${RETRATO[n]}.webp" alt="">`; let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `<svg class="pedra-sosia" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="${TONS[h % TONS.length]}"/><circle cx="24" cy="24" r="18.500" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.600"/><text x="24" y="30" text-anchor="middle">${esc(iniciais(n))}</text></svg>`; };

// Partidas da busca -> o que as contas precisam.
function partidasDe(nome) {
  const k = nome.toLowerCase(), l = [];
  for (const x of S.b.todas) { if (x.c[0][0] === 'M') continue; const lado = x.b === k ? 1 : x.p === k ? -1 : 0; if (lado && x.q >= 8) l.push({ id: x.c[0], fen: x.c[11], s: x.c[12], lado, res: x.c[5], d: x.d, seg: x.c[0][0] === 'L' && +x.c[10] ? x.c[10] / x.q : 0 }); }
  return l.sort((a, b) => b.d - a.d);
}
function fichaSosia(L) {
  const placar = [0, 0, 0], ab = { 1: new Map(), '-1': new Map() }; let seg = 0, ns = 0;
  for (const x of L) {
    if (x.res !== '' && x.res !== undefined) placar[+x.res === 0 ? 1 : (+x.res === 1) === (x.lado === 1) ? 0 : 2]++;
    if (x.seg && ns < 300) { seg += x.seg; ns++; }
    if (x.fen) continue;
    const l = decodifica('', x.s.slice(0, 14)).lances.map(Regras.nota), n = nomeAbertura(l.join(' ')) || l.slice(0, 2).join(' ');
    ab[x.lado].set(n, (ab[x.lado].get(n) || 0) + 1);
  }
  const topo = (m) => { const t = [...m.values()].reduce((a, b) => a + b, 0) || 1; return [...m].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, q]) => [n, Math.round(100 * q / t)]); };
  return { placar, brancas: topo(ab[1]), pretas: topo(ab[-1]), ritmo: ns ? seg / ns : 0 };
}
function trabalhaSosia(L, avanca, sinal) {
  return new Promise((ok, ruim) => {
    const w = new Worker('sosia_trabalho.js'), sai = (f, v) => { w.terminate(); f(v); };
    w.onmessage = ({ data }) => { if (data.feito) avanca(data.feito); else if (data.pronto) sai(ok, data.pronto); else sai(ruim, Error(data.falha)); };
    w.onerror = () => sai(ruim, Error('Não foi possível fazer as contas do sósia.'));
    sinal.addEventListener('abort', () => sai(ruim, new DOMException('', 'AbortError')));
    w.postMessage(L.map(({ id, fen, s, lado }) => ({ id, fen, s, lado })));
  });
}
// Uma criação por vez. Continua com a janela fechada.
async function criaSosia({ nome, mestre = null, quantas = 1000 }) {
  if (sosias.obra) return avisa('Espere o outro sósia ficar pronto.');
  const lado = Autojogo.ligado() ? pers.lado : 0, c = new AbortController(), o = sosias.obra = { nome, c, etapa: 'Procurando as partidas', f: 0 }; sosias.erro = '';
  const mostra = (etapa, f) => { o.etapa = etapa; o.f = f; pintaObra(); }; pintaPersonaliza(); mostraNoCorpo('.obra-sosia');
  try {
    let L, dados = {};
    if (mestre) { L = mestre.jogos; dados = { pais: mestre.pais, titulo: mestre.titulo }; }
    else {
      await abreBancoLocal(); juntaPartidas(); L = partidasDe(nome);
      if (lid.valido(nome)) try {
        const j = await lid.jogador(nome, c.signal); o.nome = nome = j.nome; dados.pontos = j.pontos;
        if (j.jogos) {
          const meta = Math.min(quantas || Infinity, j.jogos), daqui = L.filter((x) => x.id[0] === 'L'), anda = (n) => mostra(`Recebendo partidas: ${num(Math.min(n, meta))} de ${num(meta)}`, n / meta * .8);
          const para = () => lid.para(); c.signal.addEventListener('abort', para); mostra('Recebendo partidas', 0);
          try {
            if (daqui.length >= meta * .8) { let n = 0; await lid.trecho(nome, `since=${daqui[0].d * 1000 + 60000}&max=${Math.min(meta, 2000)}`, c.signal, (l) => anda(n += l.length)); } // quase tudo já está aqui
            else await lid.traz(nome, quantas, anda);
          } finally { c.signal.removeEventListener('abort', para); }
        }
      } catch (e) { if (e.name === 'AbortError') throw e; if (L.length < MIN_SOSIA) throw e; } // sem internet: usa as que já estão aqui
      if (c.signal.aborted) throw new DOMException('', 'AbortError');
      juntaPartidas(); L = partidasDe(nome); if (quantas) L = L.slice(0, quantas);
    }
    if (L.length < MIN_SOSIA) throw Error(`Achei só ${L.length} ${L.length === 1 ? 'partida' : 'partidas'} de ${nome}. O sósia precisa de pelo menos ${MIN_SOSIA}.`);
    mostra(`Estudando ${num(L.length)} partidas`, .82);
    const { E, medida, marcas } = await trabalhaSosia(L, (f) => mostra(`Estudando ${num(L.length)} partidas`, .82 + f * .18), c.signal);
    const id = (mestre ? 'mestre:' : 'jogador:') + nome.toLowerCase(), ficha = { id, nome, mestre: !!mestre, ...dados, quantas, criado: Date.now(), jogos: L.length, posicoes: E.livro.size, medida, marcas, ...fichaSosia(L) };
    await sosias.faz('contas', 'readwrite', (b) => b.put({ id, E })); await sosias.faz('fichas', 'readwrite', (b) => b.put(ficha));
    sosias.contas.clear(); sosias.contas.set(id, E); sosias.l = [ficha, ...sosias.l.filter((x) => x.id !== id)]; if (lado) Autojogo.escolha(lado).quem = id; else { cfg.sosia = id; cfg.rival = 'c'; } salvaCfg();
    if (!$('#personaliza').open) avisa(`${nomeSosia(ficha)}: pronto para jogar.`);
  } catch (e) { if (e.name !== 'AbortError') { sosias.erro = String(e.message || e); if (!$('#personaliza').open) avisa(sosias.erro); } }
  sosias.obra = null; pintaPersonaliza(); mostraNoCorpo(sosias.erro ? '.ps-corpo .errado' : '.ficha-sosia'); if (S.aba === 'jogar' && S.j?.montando) pinta(false);
}

// ---------- na partida ----------
// O símbolo só marca, durante a partida, o lance que está nas partidas dele. Quando a Soberana assume, não há marca nem aviso.
const seloSosia = (n) => (S.aba === 'jogar' && n?.fonte?.vezes ? 's' : null);
const nomeSosia = (x) => 'Sósia de ' + x.nome;
const sosiaAtivo = () => (cfg.rival === 'c' ? sosias.acha(cfg.sosia) : null);
const esperado = (cp, pos) => { const w = WDL.posicao(cp, pos); return w.vitoria + w.empate / 2; };
const perdas = (cps, pos) => { const m = esperado(Math.max(...cps), pos); return cps.map((cp) => Math.max(0, m - esperado(cp, pos))); };
// Nos duelos (autojogo e torneios) o sósia varia entre os lances dele, para as partidas não saírem iguais.
// Guarda os últimos seis lances de cada posição do começo; vale de um torneio para o outro.
const variaSosia = {
  chave: (j, n) => j.sosia.id + '|' + Regras.fen(n.pos), vale: (j, n) => !!j.auto && caminho(n).length <= 20,
  usos(j, n, ls) { this.l ??= new Map(dado('variaSosia') || []); const u = this.l.get(this.chave(j, n)) || []; return ls.map((m) => u.filter((x) => x === Regras.nota(m)).length); },
  anota(j, n, m) { const k = this.chave(j, n), u = this.l.get(k) || []; this.l.delete(k); this.l.set(k, [...u, Regras.nota(m)].slice(-6)); while (this.l.size > 1500) this.l.delete(this.l.keys().next().value); dado('variaSosia', [...this.l]); },
};
// Posição em que ele já esteve: joga o que ele jogou. Fora disso, a Soberana no nível escolhido, com os hábitos dele.
// Devolve o lance e de onde ele veio, ou null quando a busca foi interrompida.
async function lanceSosia(j, n, ls, M = motor) {
  const E = await sosias.conta(j.sosia.id), c = caminho(n), k = n.pos.vez, N = NIVEIS[j.nivel], d = { pos: n.pos, ls, ant: c.at(-1).m, meu: c.at(-2)?.m || null };
  const olha = async (o) => {
    const b = await M.busca(posUci(j.arv, n), o); if (!b) return null; if (j.auto && b.linhas[0]) n.cp = b.linhas[0].cp;
    const nota = new Map(b.linhas.filter(Boolean).map((l) => [Regras.nota(Regras.acha(n.pos, l.pv[0]) || ls[0]), l.cp * k]));
    return ls.map((m) => nota.get(Regras.nota(m)) ?? -21000);
  };
  if (Conta.noLivro(E, n.pos)) {
    const cps = await olha({ ms: j.auto && !j.relogio && !N.go ? Math.max(500, (j.segundos || cfg.tempoJogo) * 500) : j.relogio ? Math.min(500, restante(j, k) / 40) : 500, multi: Math.min(32, ls.length), base: 6 }); if (!cps) return null;
    const r = Conta.daLinha(E, d, perdas(cps, n.pos), { usos: variaSosia.vale(j, n) ? variaSosia.usos(j, n, ls) : null, melhor: cfg.sosiaModo === 'm' && !j.torneio, ...(j.sosia.mestre ? { repete: false } : { repete: cfg.sosiaErros !== false, limite: .1 + .015 * (NIVEIS.length - 1 - j.nivel) }) }); // quanto mais alto o nível, menos ele perdoa
    if (r.i >= 0 && variaSosia.vale(j, n)) variaSosia.anota(j, n, ls[r.i]);
    if (r.i >= 0) return { m: ls[r.i], fonte: { vezes: r.vezes, de: r.de, erro: r.erro } };
  }
  const cps = await olha({ go: N.go || comandoTempo(j), ms: N.ms, multi: Math.min(N.go ? 8 : 5, ls.length), limpa: j.nivel < 6, base: N.go ? 4 : 6 }); if (!cps) return null;
  const melhor = Math.max(...cps); if (melhor >= 19755) return { m: ls[cps.indexOf(melhor)], fonte: {} }; // final ganho: sem passeio de damas
  const i = Conta.porHabito(E, d, perdas(cps, n.pos), N.m ? esperado(N.m, n.pos) - esperado(0, n.pos) : 0);
  return { m: ls[Math.max(0, i)], fonte: {} };
}
const nomeNivel = (i) => (NIVEIS[i].go ? 'nível ' + NIVEIS[i].n : 'força total');
// Pausa parecida com a dele, sem fazer a pessoa esperar mais de 4 segundos.
const pausaSosia = (j) => (cfg.sosiaRitmo === false || !j.sosia.ritmo ? 550 : Math.max(450, Math.min(4000, j.sosia.ritmo * 1000 * (.35 + Math.random() * .9))));

// ---------- abertura escolhida ----------
const linhasAbertura = () => {
  if (cfg.abNome === '*') { const l = (cfg.abLances || '').match(LANCE_SOLTO) || []; return l.length ? [l] : []; }
  return linhasDe(cfg.abNome);
};
const ruimPara = (nome) => { const l = ABERTURAS.filter((a) => a[0] === nome); return l.every((a) => a[2]) ? ` (ruim para as ${l[0][2] > 0 ? 'pretas' : 'brancas'})` : ''; };
// O terceiro campo marca as linhas em que um lado já sai perdendo: só valem para quem pede a abertura pelo nome e não há outra.
const linhasDe = (nome) => { const l = ABERTURAS.filter((a) => a[0] === nome), boas = l.filter((a) => !a[2]); return (boas.length ? boas : l).map((a) => a[1].split(' ')); };
// A Soberana joga do jeito dela e o sósia joga as aberturas dele. Outra abertura, só se a pessoa pedir pelo nome ou por sorteio.
const quemAbre = () => (cfg.abQuem === 'r' && !sosiaAtivo() ? 'r' : 'eu');
function acertaComeco() {
  if (cfg.comeco !== 'a' || cfg.abQuem === 'eu' || !cfg.abQuem || quemAbre() === 'r') return;
  if (cfg.abQuem === 's' && sosiaAtivo()) cfg.sosiaModo = 'm';
  cfg.comeco = 'n'; cfg.abQuem = 'eu'; salvaCfg();
}
const sorteiaDe = (l) => l[Math.floor(Math.random() * l.length)];
// O que ainda falta escolher, ou nada.
const faltaAbertura = () => (cfg.comeco !== 'a' || S.j?.arv?.base || quemAbre() !== 'eu' ? '' : !linhasAbertura().length ? 'Escolha uma abertura.' : cfg.abNome === '*' ? erroLances() : '');
const fraseAbertura = () => ((quemAbre() === 'r' && 'Abertura sorteada') || (cfg.abNome === '*' ? 'Sua linha' : cfg.abNome) || 'Escolha a abertura');
// Decide a abertura desta partida.
function decideAbertura() {
  if (quemAbre() === 'eu') return { nome: cfg.abNome === '*' ? 'Sua linha' : cfg.abNome, linhas: linhasAbertura() };
  const nome = sorteiaDe([...new Set(ABERTURAS.filter((a) => !a[2]).map((a) => a[0]))]); return { nome, linhas: linhasDe(nome) };
}
function abreForcada(j, { nome, linhas: L }) { // devolve o nó de onde a partida começa
  if (!L.length) return j.arv.raiz;
  if (cfg.abModo === 'depois') { let n = j.arv.raiz; for (const t of L[Math.floor(Math.random() * L.length)]) { const m = Regras.acha(n.pos, t); if (!m) break; n = joga(n, m); } j.tablita = { nome, linha: caminho(n).slice(1).map((x) => x.txt).join(' '), escolhida: true }; return n; }
  // Só o adversário segue a abertura, e por posição: a pessoa joga o que quiser, em qualquer ordem, sem aviso nenhum.
  const lances = new Map();
  for (const l of L) { let p = Regras.inicial(); for (const t of l) { const m = Regras.acha(p, t); if (!m) break; if (p.vez !== j.eu) { const k = Conta.chavePos(p); if (!lances.has(k)) lances.set(k, new Set()); lances.get(k).add(Regras.nota(m)); } p = Regras.aplica(p, m); } }
  j.forca = { nome, linhas: L, lances };
  return j.arv.raiz;
}
function lanceForcado(j, n) { const p = j.forca?.lances.get(Conta.chavePos(n.pos)); return p ? Regras.acha(n.pos, sorteiaDe([...p])) : null; }

// ---------- jeito da Soberana ----------
const JEITO = { n: ['Natural', 'O melhor lance que ela achar.'], t: ['Trocadora', 'Gosta de trocar peças e simplificar.'], c: ['Fechada', 'Evita trocas e segura as peças.'], a: ['Avança', 'Vai para a frente sempre que dá.'], v: ['Variada', 'Muda de caminho a cada partida.'] };
// Entre lances quase iguais ao melhor (a nota já foi filtrada), fica com os que combinam com o jeito.
function porJeito(pos, l, jeito = cfg.jeito) {
  const nota = (m) => { const r = Regras.lances(Regras.aplica(pos, m)), toma = r.length && r[0].cap.length ? 1 : 0; return jeito === 't' ? m.cap.length + toma : jeito === 'c' ? -m.cap.length - toma : jeito === 'a' ? (Regras.RC[m.cam[0]][0] - Regras.RC[m.cam.at(-1)][0]) * pos.vez * 2 + (pos.vez === 1 ? 7 - Regras.RC[m.cam.at(-1)][0] : Regras.RC[m.cam.at(-1)][0]) : 0; };
  const x = l.map((m) => [nota(m), m]), m = Math.max(...x.map((y) => y[0])), b = x.filter((y) => y[0] === m); return b[Math.floor(Math.random() * b.length)][1];
}

// ---------- janela Personalizar ----------
const pers = { lista: 'g', f: { pais: '', titulo: '', ordem: 'pontos' }, gente: null, falhaGente: '', guia: 'rival', busca: '', quantas: 1000, lado: 1 };
// O sósia que a janela está mostrando: o adversário ou, no autojogo, o do lado marcado.
const sosiaNaJanela = () => (Autojogo.ligado() ? Autojogo.lado(pers.lado).sosia : sosiaAtivo());
const temPersonal = () => cfg.comeco === 'a' || !!S.j?.arv?.base;
const htmlNiveis = (v = cfg.nivel) => `<div class="niveis" role="group" aria-label="Nível">${NIVEIS.map((x, i) => `<button type="button" data-nivel="${i}" title="${x.go ? 'Nível ' + x.n : x.n} · ${x.d}" aria-label="${x.go ? 'Nível ' + x.n : x.n}" aria-pressed="${i === v}">${x.go ? x.n : IC('<path d="M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c4 0 8-10 12-10a5 5 0 0 1 0 10c-2 0-3-1-6-5Z"/>')}</button>`).join('')}</div>`;
const rotuloNivel = (v = cfg.nivel) => (NIVEIS[v].go ? 'Nível ' + NIVEIS[v].n : 'Força total');
// Uma frase com tudo o que está escolhido, no pé da janela.
function resumoPersonal() {
  const x = sosiaAtivo(), jeito = cfg.jeito && cfg.jeito !== 'n' ? `, jeito ${JEITO[cfg.jeito][0].toLowerCase()}` : '', auto = Autojogo.ligado(), falta = auto && Autojogo.falta() ? Autojogo.falta() : cfg.rival === 'c' && !x ? 'Escolha um jogador para o sósia.' : pers.posicao && !S.j?.arv?.base ? 'Escolha a posição.' : faltaAbertura();
  const comeco = S.j?.arv?.base ? 'Posição personalizada' : cfg.comeco === 'a' ? `${fraseAbertura()}${cfg.abModo === 'depois' ? ', com os lances já feitos' : ''}` : { t: 'Tablita', l: 'Meu livro' }[cfg.comeco] || 'Começo normal';
  return falta ? `<span class="falta">${esc(falta)}</span>` : auto ? `<strong>${esc(Autojogo.frase())}</strong><span>${esc(comeco)}</span>` : `<strong>${x ? esc(nomeSosia(x)) : 'Soberana'}, ${nomeNivel(cfg.nivel)}${x ? '' : jeito}</strong><span>${esc(comeco)}</span>`;
}
const tituloCurto = (t) => { const n = (t.match(/\b(?:19|20)\d\d\b/g) || []).length; return /^(Vice-c|C)ampeão mundial/.test(t) ? `${n > 1 ? n + ' vezes ' + t[0].toLowerCase() + t.slice(1, t.indexOf(' em ')) : t.slice(0, t.indexOf(' em '))}` : /^Campeão do/.test(t) ? 'Primeiro campeão mundial' : t; };
function abrePersonaliza(guia) { if (guia) pers.guia = guia; sosias.erro = ''; $('#personaliza').showModal(); pintaPersonaliza(); sosias.listaMestres().then(pintaPersonaliza).catch(() => {}); }
const pcS = (v) => Math.round(100 * v) + '%';
const TRACO = { troca: 'troca peças', borda: 'joga pela borda', centro: 'ocupa o centro', avanca: 'avança as pedras', mesma: 'joga de novo com a mesma pedra', base: 'solta a base', juntas: 'deixa as pedras juntas', contato: 'encosta nas pedras do outro', amparo: 'protege a pedra que jogou' };
function htmlMarcas(l) {
  const t = [[1, 'Mais que os outros jogadores'], [-1, 'Menos que os outros jogadores']].map(([s, r]) => [r, (l || []).filter((x) => x[1] === s).map((x) => TRACO[x[0]])]).filter((x) => x[1].length);
  return t.length ? `<div class="marcas-sosia"><h4>O estilo dele</h4>${t.map(([r, m]) => `<p><b>${r}:</b> ${m.join(', ')}.</p>`).join('')}</div>` : '';
}
function htmlFichaSosia(x) {
  const t = x.placar.reduce((a, b) => a + b, 0) || 1, ab = (n, l) => `<div><h4><i class="pedrinha ${n === 'b' ? 'clara' : ''}"></i>${n === 'b' ? 'De brancas' : 'De pretas'}</h4>${l.length ? `<ul>${l.map(([a, p]) => `<li><span>${esc(verLance(a))}</span><i style="--p:${p}%"></i><b>${p}%</b></li>`).join('')}</ul>` : '<p class="fraco">Sem partidas.</p>'}</div>`;
  return `<div class="ficha-sosia"><header>${pedraSosia(x.nome)}<div><h3>${esc(x.nome)}</h3><p>${esc(x.titulo || (x.pontos ? `${num(x.pontos)} pontos no Lidraughts` : 'Partidas deste computador'))}</p></div>
      <button type="button" data-ps="apaga" title="Apagar sósia" aria-label="Apagar sósia">${IC('<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>')}</button></header>
    <div class="placar-busca" role="img" aria-label="${x.placar[0]} vitórias, ${x.placar[1]} empates, ${x.placar[2]} derrotas"><i class="br" style="flex:${x.placar[0]}">${x.placar[0] / t > .14 ? pcS(x.placar[0] / t) : ''}</i><i class="em" style="flex:${x.placar[1]}">${x.placar[1] / t > .14 ? pcS(x.placar[1] / t) : ''}</i><i class="pr" style="flex:${x.placar[2]}">${x.placar[2] / t > .14 ? pcS(x.placar[2] / t) : ''}</i></div>
    <div class="ab-sosia">${ab('b', x.brancas)}${ab('p', x.pretas)}</div>
    ${htmlMarcas(x.marcas)}
    <p>${num(x.jogos)} partidas estudadas, ${num(x.posicoes)} posições conhecidas.${x.mestre ? x.pais === 'Brasil' ? ' São partidas de torneio, em damas brasileiras.' : ' São de damas russas. Cada uma entra só até onde os lances valem também na regra brasileira.' : x.jogos < 200 ? ' Com mais partidas, ele conhece mais posições.' : ''}</p>
    <h4>Quando ele já jogou mais de um lance na mesma posição</h4><div class="ps-dois">${[['c', 'Como ele joga', 'Sai mais o que ele joga mais.'], ['m', 'A Soberana escolhe', 'O melhor entre os que ele costuma jogar.']].map(([k, a, b]) => `<button type="button" data-ps-modo-sosia="${k}" aria-pressed="${(cfg.sosiaModo || 'c') === k}"><strong>${a}</strong><small>${b}</small></button>`).join('')}</div>
    ${x.mestre ? '' : `<label class="linha">Repetir os erros dele<input type="checkbox" role="switch" data-ps-liga="sosiaErros" ${cfg.sosiaErros !== false ? 'checked' : ''}></label><p class="fraco">Só o erro que ele joga na maioria das vezes naquela posição. Os outros a Soberana corta, com mais rigor nos níveis altos.</p>`}
    ${x.ritmo ? `<label class="linha">Jogar no ritmo dele<input type="checkbox" role="switch" data-ps-liga="sosiaRitmo" ${cfg.sosiaRitmo !== false ? 'checked' : ''}></label>` : ''}
    ${x.mestre ? '' : `<div class="botoes"><button type="button" data-ps="renova" ${sosias.obra ? 'disabled' : ''}>Atualizar com partidas novas</button></div>`}</div>`;
}
const htmlObra = (o) => `<div class="obra-sosia">${pedraSosia(o.nome)}<div><strong>${esc(o.nome)}</strong><span id="obra-etapa">${esc(o.etapa)}</span><progress id="obra-f" max="1" value="${o.f}"></progress></div><button type="button" data-ps="para">Parar</button></div>`;
const nomesPais = new Intl.DisplayNames('pt-BR', { type: 'region' });
const paisDe = (c) => { try { return /^[A-Z]{2}$/.test(c) && c !== 'EU' ? nomesPais.of(c) : ''; } catch { return ''; } };
function buscaGente() { if (pers.gente || pers.pedindo) return; pers.pedindo = true; pers.falhaGente = ''; lid.gente().then((l) => { pers.gente = l.map((x) => ({ ...x, pais: paisDe(x.pais) })); }).catch((e) => { pers.falhaGente = String(e.message || e); }).then(() => { pers.pedindo = false; pintaPersonaliza(); }); }
// Quem dá para copiar: mestres que vêm no programa ou os melhores do Lidraughts, com filtros.
function htmlGente(prontos) {
  const online = pers.lista === 'l', f = pers.f, todos = online ? pers.gente || [] : (sosias.mestres || []).filter((x) => pers.lista !== 'g' || x.lenda), conta = new Map(); for (const x of todos) if (x.pais) conta.set(x.pais, (conta.get(x.pais) || 0) + 1);
  if (f.pais && !conta.has(f.pais)) f.pais = '';
  const sel = (k, nome, l) => `<select data-ps-filtro="${k}" aria-label="${nome}">${l.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const l = todos.filter((x) => (!f.pais || x.pais === f.pais) && (!online || !f.titulo || x.titulo)); if (online) l.sort((a, b) => b[f.ordem] - a[f.ordem]);
  return `<div class="ps-gente"><div class="ps-dois tres curtos">${[['g', 'Lendas'], ['m', 'Mestres'], ['l', 'Lidraughts']].map(([k, t]) => `<button type="button" data-ps-lista="${k}" aria-pressed="${pers.lista === k}"><strong>${t}</strong></button>`).join('')}</div>
    ${online && !pers.gente ? `<p class="fraco">${pers.falhaGente ? esc(pers.falhaGente) : 'Buscando os melhores do Lidraughts em damas brasileiras.'}</p>${pers.falhaGente ? '<div class="botoes"><button type="button" data-ps="gente">Tentar de novo</button></div>' : ''}`
    : `<div class="filtros-gente">${sel('pais', 'País', [['', 'Todos os países'], ...[...conta].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([p, n]) => [p, `${p} (${n})`])])}${online ? sel('titulo', 'Título', [['', 'Com ou sem título'], ['t', 'Só com título']]) + sel('ordem', 'Ordem', [['pontos', 'Mais fortes primeiro'], ['jogos', 'Mais partidas primeiro']]) : ''}<span class="fraco">${l.length} ${l.length === 1 ? 'jogador' : 'jogadores'}</span></div>
    ${l.length ? `<div class="cartas-sosia">${l.map((m) => { const pronto = prontos.has((online ? 'jogador:' : 'mestre:') + m.nome.toLowerCase()); return `<button type="button" class="carta-sosia" ${pronto ? `data-ps-sosia="${esc((online ? 'jogador:' : 'mestre:') + m.nome.toLowerCase())}"` : online ? `data-ps-gente="${esc(m.nome)}"` : `data-ps-mestre="${esc(m.nome)}"`} title="${esc(online ? `${m.nome}${m.pais ? ', ' + m.pais : ''}` : `${m.titulo} (${m.pais})`)}" ${sosias.obra && !pronto ? 'disabled' : ''}>${pedraSosia(m.nome)}<span><strong>${esc(m.nome)}</strong><small>${online ? `${m.titulo ? esc(m.titulo) + ', ' : ''}${num(m.pontos)} pontos<br>${m.pais ? esc(m.pais) + ', ' : ''}${num(m.jogos)} partidas` : `${esc(tituloCurto(m.titulo))}<br>${esc(m.pais)}`}</small></span></button>`; }).join('')}</div>` : '<p class="fraco">Ninguém com esses filtros.</p>'}`}</div>`;
}
function pintaObra() { const o = sosias.obra, e = $('#obra-etapa'); if (!o || !e) return; e.textContent = o.etapa; $('#obra-f').value = o.f; }
function pintaPersonaliza() {
  const d = $('#personaliza'); if (!d.open) return; acertaComeco();
  const campo = document.activeElement?.id === 'ps-nome' ? document.activeElement.selectionStart : -1, topo = $('.ps-corpo', d)?.scrollTop || 0, auto = Autojogo.ligado(), x = sosiaNaJanela(), lado = auto ? Autojogo.lado(pers.lado) : { nivel: cfg.nivel, jeito: cfg.jeito || 'n' }, comSosia = auto ? !!Autojogo.escolha(pers.lado).quem || pers.copia : cfg.rival === 'c', linhas = linhasAbertura();
  const opcoes = (k, l, v) => l.map(([id, t, s]) => `<button type="button" data-ps-${k}="${id}" aria-pressed="${v === id}"><strong>${t}</strong>${s ? `<small>${s}</small>` : ''}</button>`).join('');
  const cartao = (y) => `<button type="button" class="carta-sosia" data-ps-sosia="${esc(y.id)}" aria-pressed="${auto ? Autojogo.escolha(pers.lado).quem === y.id : cfg.rival === 'c' && cfg.sosia === y.id}">${pedraSosia(y.nome)}<span><strong>${esc(y.nome)}</strong><small>${num(y.jogos)} partidas</small></span></button>`;
  const prontos = new Set(sosias.l.map((y) => y.id));
  const corpo = {
    rival: () => `<div class="ps-dois tres">${opcoes('rival', [['s', 'Soberana', 'Escolha o nível e o jeito dela.'], ['c', 'Sósia', 'Joga o que um jogador de verdade costuma jogar.'], ['a', 'Autojogo', 'Eles jogam sozinhos e você assiste.']], cfg.rival)}</div>
      ${auto ? `${Autojogo.htmlPersonaliza()}<div class="ps-dois curtos">${opcoes('copia', [['', 'Soberana'], ['1', 'Sósia']], comSosia ? '1' : '')}</div>` : ''}
      <div class="ps-nivel"><div class="linha"><h3>${rotuloNivel(lado.nivel)}</h3><span class="fraco">${comSosia ? 'Vale fora das partidas dele.' : NIVEIS[lado.nivel].d}</span></div>${htmlNiveis(lado.nivel)}</div>
      ${comSosia ? `<form class="cria-sosia" id="ps-cria"><label for="ps-nome">Criar um sósia: o seu, o de um amigo ou o de qualquer jogador do Lidraughts</label><div><input id="ps-nome" list="bu-nomes-ps" value="${esc(pers.busca)}" placeholder="Apelido" maxlength="60" autocomplete="off" spellcheck="false"><datalist id="bu-nomes-ps"></datalist>
          <select id="ps-quantas" aria-label="Quantas partidas">${[[200, '200 partidas'], [500, '500 partidas'], [1000, '1.000 partidas'], [3000, '3.000 partidas'], [0, 'Todas']].map(([v, t]) => `<option value="${v}" ${pers.quantas === v ? 'selected' : ''}>${t}</option>`).join('')}</select><button class="forte" ${sosias.obra ? 'disabled' : ''}>Criar sósia</button></div>
          <p class="fraco">Quanto mais partidas, mais posições ele conhece. O Lidraughts manda umas 5 por segundo. Pode fechar esta janela enquanto isso.</p></form>
        ${sosias.obra ? htmlObra(sosias.obra) : ''}${sosias.erro ? `<p class="errado" role="alert">${esc(sosias.erro)}</p>` : ''}
        ${sosias.l.length ? `<div class="linha"><h3>Sósias salvos</h3><span class="fraco">Ficam guardados neste computador</span></div><div class="cartas-sosia">${sosias.l.map(cartao).join('')}</div>` : ''}${x ? htmlFichaSosia(x) : ''}
        <h3>Escolher um jogador</h3>${htmlGente(prontos)}`
      : `<h3>Jeito de jogar</h3><div class="ps-lista">${opcoes('jeito', Object.entries(JEITO).map(([k, v]) => [k, ...v]), lado.jeito)}</div><p class="fraco">Vale para qualquer nível. A Soberana só escolhe pelo jeito entre lances quase tão bons quanto o melhor.</p>`}`,
    comeco: () => `<div class="ps-lista duas">${opcoes('comeco', [['n', 'Normal', x && !auto ? 'O sósia joga as aberturas que costuma jogar.' : 'A posição inicial de sempre.'], ['a', 'Uma abertura', auto ? 'Os dois jogam a abertura escolhida.' : 'O adversário joga a abertura escolhida.'], ['p', 'Uma posição', 'Monte, cole ou use a que está na análise.'], ['t', 'Tablita', 'Os três primeiros lances são sorteados.'], ['l', 'Meu livro', auto ? 'Os dois seguem o livro que você montou.' : 'O adversário segue o livro que você montou.']], S.j?.arv?.base ? 'p' : pers.posicao ? 'p' : cfg.comeco)}</div>
      ${S.j?.arv?.base || pers.posicao ? `<div class="ps-posicao">${S.j?.arv?.base ? `<svg viewBox="0 0 800 800" id="ps-mini"></svg>` : ''}<div><h3>${S.j?.arv?.base ? 'A partida começa nesta posição' : 'De onde vem a posição?'}</h3><div class="botoes"><button type="button" data-ps="monta">Montar no editor</button><button type="button" data-ps="daanalise">Usar a da análise</button></div><label for="ps-fen">Ou cole uma FEN</label><input id="ps-fen" spellcheck="false" autocomplete="off" placeholder="W:W21,22,23:B1,2,3" value="${esc(S.j?.arv?.base || '')}"><p class="errado" id="ps-fen-erro" role="alert"></p></div></div>`
      : cfg.comeco === 'a' ? `<div class="ps-abertura">${x && !auto ? '' : `<h3>Quem escolhe a abertura?</h3><div class="ps-lista duas">${opcoes('quem', [['eu', 'Eu escolho', 'Pelo nome ou escrevendo os lances.'], ['r', 'Sorteio', 'Uma diferente a cada partida.']], quemAbre())}</div>`}
        ${quemAbre() !== 'eu' ? '' : `<label for="ps-ab">Abertura</label><select id="ps-ab"><option value="">Escolha</option><option value="*" ${cfg.abNome === '*' ? 'selected' : ''}>Escrever os lances</option>${aberturasEmOrdem().map(([n]) => `<option value="${esc(n)}" ${cfg.abNome === n ? 'selected' : ''}>${esc(n)}${ruimPara(n)}</option>`).join('')}</select>
        ${cfg.abNome === '*' ? `<label for="ps-lances">Lances</label><input id="ps-lances" spellcheck="false" autocomplete="off" value="${esc(cfg.abLances || '')}" placeholder="c3-d4 d6-c5 b2-c3"><p class="errado" id="ps-lances-erro" role="alert">${esc(erroLances())}</p>` : ''}
        ${linhas.length && cfg.abNome !== '*' ? `<p class="linha-ab">${linhas.slice(0, 3).map((l) => esc(verLance(l.join(' ')))).join('<br>')}</p>` : ''}`}
        <h3>Como ela aparece</h3>
        <div class="ps-dois">${opcoes('modo', [['segue', 'Jogar desde o começo', auto ? 'Os lances da abertura são jogados um a um.' : 'Você joga o que quiser. O adversário vai para a abertura quando der.'], ['depois', 'Começar com ela pronta', 'Os lances da abertura já aparecem feitos.']], cfg.abModo || 'segue')}</div></div>` : ''}`,
  };
  d.innerHTML = `<form method="dialog" class="ps-topo"><h2>Personalizar a partida</h2><button class="forte">Pronto</button></form><div class="guias" role="tablist">${[['rival', auto ? 'Quem joga' : 'Adversário'], ['comeco', 'Começo']].map(([k, t]) => `<button type="button" role="tab" data-ps-guia="${k}" aria-selected="${pers.guia === k}">${t}</button>`).join('')}</div><div class="ps-corpo">${corpo[pers.guia]()}</div><footer class="ps-resumo" aria-live="polite">${resumoPersonal()}</footer>`;
  $('.ps-corpo', d).scrollTop = topo;
  if (S.j?.arv?.base && $('#ps-mini')) $('#ps-mini').innerHTML = desenhoPosicao(Regras.deFen(S.j.arv.base));
  if (campo >= 0) { const e = $('#ps-nome'); if (e) { e.focus(); e.setSelectionRange(campo, campo); } }
}
const erroLances = () => { let p = Regras.inicial(); const l = (cfg.abLances || '').match(LANCE_SOLTO) || []; for (const t of l) { const m = Regras.acha(p, t); if (!m) return `${t} não é possível depois dos lances anteriores.`; p = Regras.aplica(p, m); } return cfg.abLances && !l.length ? 'Escreva os lances assim: c3-d4 d6-c5' : ''; };
// Um tabuleiro parado, com as cores do programa.
function desenhoPosicao(pos, virado = false) {
  let h = ''; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) h += `<rect x="${c * 100}" y="${r * 100}" width="100.5" height="100.5" style="fill:var(--${(r + c) % 2 ? 'casa,var(--escura)' : 'clara'})"/>`;
  pos?.p.forEach((v, s) => { if (v) { const [r, c] = Regras.RC[s]; h += `<g transform="translate(${virado ? 750 - c * 100 : c * 100 + 50} ${virado ? 750 - r * 100 : r * 100 + 50})">${Tabuleiro.peca(v)}</g>`; } });
  return h;
}
function posicaoDaPartida(p) { const f = Regras.fen(p); if (f === Regras.fen(Regras.inicial())) S.j = montagem(); else S.j = montagem(arvore(Regras.deFen(f), f)); pers.posicao = false; pinta(); pintaPersonaliza(); }
document.addEventListener('click', (e) => {
  const t = e.target.closest('#personaliza button'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.psGuia) pers.guia = d.psGuia;
  else if (d.psLado) { pers.lado = +d.psLado; pers.copia = false; }
  else if (d.psCopia !== undefined) { pers.copia = !!d.psCopia; if (!d.psCopia) Autojogo.escolha(pers.lado).quem = ''; }
  else if (d.psRival) { if (d.psRival === 'a' && cfg.rival !== 'a') cfg.rivalAntes = cfg.rival; cfg.rival = d.psRival; if (d.psRival === 'a') Autojogo.escolha(1); if (d.psRival === 'c' && !sosias.acha(cfg.sosia)) cfg.sosia = sosias.l[0]?.id || ''; }
  else if (d.psSosia && Autojogo.ligado()) Autojogo.escolha(pers.lado).quem = d.psSosia;
  else if (d.psSosia) { cfg.sosia = d.psSosia; cfg.rival = 'c'; }
  else if (d.psMestre) { const m = sosias.mestres.find((x) => x.nome === d.psMestre); criaSosia({ nome: m.nome, mestre: m }); return; }
  else if (d.psGente) { criaSosia({ nome: d.psGente, quantas: pers.quantas }); return; }
  else if (d.psLista) { pers.lista = d.psLista; pers.f.pais = ''; if (d.psLista === 'l') buscaGente(); return pintaPersonaliza(); }
  else if (d.ps === 'gente') { buscaGente(); return pintaPersonaliza(); }
  else if (d.psJeito) { if (Autojogo.ligado()) Autojogo.escolha(pers.lado).jeito = d.psJeito; else cfg.jeito = d.psJeito; }
  else if (d.psModo) cfg.abModo = d.psModo;
  else if (d.psQuem) cfg.abQuem = d.psQuem;
  else if (d.psModoSosia) cfg.sosiaModo = d.psModoSosia;
  else if (d.nivel) { if (Autojogo.ligado()) Autojogo.escolha(pers.lado).nivel = +d.nivel; else cfg.nivel = +d.nivel; }
  else if (d.psComeco) { pers.posicao = d.psComeco === 'p'; if (d.psComeco !== 'p') { cfg.comeco = d.psComeco; if (S.j?.arv?.base) S.j = montagem(); } }
  else if (d.ps === 'para') { sosias.obra?.c.abort(); return; }
  else if (d.ps === 'renova') { const x = sosiaNaJanela(); criaSosia({ nome: x.nome, quantas: x.quantas }); return; }
  else if (d.ps === 'apaga') { if (!d.certeza) { d.certeza = 1; t.textContent = 'Apagar mesmo?'; return; } sosias.apaga(sosiaNaJanela().id).then(() => { pintaPersonaliza(); pinta(false); }); return; }
  else if (d.ps === 'monta') { $('#personaliza').close(); abreEditor(null, S.j?.arv?.atual?.pos || Regras.inicial()); return; }
  else if (d.ps === 'daanalise') { const n = noDaAnalise(); if (!n) return avisa('A análise está vazia. Abra uma partida ou mova as peças lá primeiro.'); return posicaoDaPartida(n.pos); }
  else return;
  salvaCfg(); pintaPersonaliza(); pinta(false);
});
document.addEventListener('submit', (e) => { if (e.target.id !== 'ps-cria') return; e.preventDefault(); const nome = $('#ps-nome').value.trim(); if (!nome) return $('#ps-nome').focus(); pers.busca = ''; criaSosia({ nome, quantas: pers.quantas }); });
document.getElementById('personaliza').addEventListener('close', () => { pers.posicao = pers.copia = false; });
let timerPs;
document.addEventListener('input', (e) => {
  const t = e.target; if (!t.closest?.('#personaliza')) return;
  if (t.dataset.psLiga) { cfg[t.dataset.psLiga] = t.checked; salvaCfg(); }
  if (t.dataset.psFiltro) { pers.f[t.dataset.psFiltro] = t.value; pintaPersonaliza(); $(`[data-ps-filtro=${t.dataset.psFiltro}]`)?.focus(); return; }
  if (t.id === 'ps-quantas') pers.quantas = +t.value;
  if (t.id === 'ps-ab') { cfg.abNome = t.value; salvaCfg(); pintaPersonaliza(); pinta(false); }
  if (t.id === 'ps-lances') { cfg.abLances = t.value; salvaCfg(); $('#ps-lances-erro').textContent = erroLances(); $('.ps-resumo').innerHTML = resumoPersonal(); }
  if (t.id === 'ps-fen') { const p = Regras.deFen(t.value); $('#ps-fen-erro').textContent = p || !t.value ? '' : 'Essa FEN não é válida.'; if (p) posicaoDaPartida(p); }
  if (t.id === 'ps-nome') { pers.busca = t.value; clearTimeout(timerPs); const q = t.value.trim(); if (q.length >= 3 && lid.valido(q)) timerPs = setTimeout(async () => { try { const l = await lid.sugere(q), dl = $('#bu-nomes-ps'); if (dl) dl.innerHTML = l.map((n) => `<option value="${esc(n)}">`).join(''); } catch { /* sem internet */ } }, 300); }
});
