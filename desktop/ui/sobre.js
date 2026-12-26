'use strict';
const LINK = (k, t) => `<a href="#" data-link="${k}">${t}</a>`;
// Cada guia: nome e itens [título, texto em HTML].
const SOBRE = [
  ['Programa', [
    ['Soberana', 'Programa para jogar, analisar e estudar damas brasileiras (8x8). Foi feito especialmente para a engine Soberana e funciona sem internet. Só a busca de partidas no Lidraughts e o aviso de versão nova usam a conexão.'],
    ['Autor', `${LINK('perfil', 'JefteHub')}, criador da engine e do programa.`],
    ['Código da engine', `${LINK('codigo', 'github.com/JefteHub/soberana')}`],
    ['Achou um problema?', `${LINK('problema', 'Conte no GitHub')}, dizendo o que você fez e o que apareceu na tela.`],
    ['Seus dados', 'Partidas, estudos e progresso ficam só neste computador. O programa não envia suas partidas nem seus dados. Ao buscar um perfil, ele consulta o apelido no Lidraughts. Ao iniciar, vê no GitHub se há versão nova (dá para desligar em Ajustes).']]],
  ['Engine', [
    ['Avaliação', 'Rede neural própria (NNUE), treinada com partidas da Soberana contra ela mesma. Além das peças, ela avalia padrões do tabuleiro.'],
    ['Busca', 'Alfa-beta com vários núcleos, no estilo das engines modernas.'],
    ['Finais', 'Base com todas as posições de até quatro peças resolvidas, com a contagem oficial de empate. Em Ajustes dá para baixar a de seis.'],
    ['Aberturas', 'Ela não usa livro: pensa desde o primeiro lance.'],
    ['No Lidraughts', `Ela joga no site como ${LINK('bot', '@Soberana')}.`],
    ['Licença', `GNU GPL 3.0. Você pode usar, estudar, modificar e distribuir a engine, mantendo o código aberto. ${LINK('gpl', 'Ler a licença')}`]]],
  ['Puzzles e partidas', [
    ['Puzzles', () => `${S.banco.length.toLocaleString('pt-BR')} exercícios tirados de partidas reais e conferidos pela Soberana.`],
    ['Partidas', `Jogadas no ${LINK('lidraughts', 'Lidraughts')}, e algumas no PlayOK. Os nomes são os apelidos que cada pessoa usa nesses sites. As de campeonatos foram publicadas pela federação internacional, ${LINK('idf', 'IDF')}, pelos organizadores e em coleções públicas brasileiras e russas.`],
    ['Ranking', `Lista oficial da ${LINK('idf', 'IDF')}.`],
    ['Nomes das aberturas', `A maior parte vem da ${LINK('aberturas', 'lista de aberturas das damas russas')}, que usam o mesmo tabuleiro e a mesma posição inicial. Alguns nomes foram traduzidos por nós e podem ser diferentes no seu clube.`],
    ['Números dos sorteios', 'Das tabelas oficiais de damas 64 da FMJD e da IDF, as mesmas usadas no Lidraughts.']]],
  ['Agradecimentos', [
    ['Lidraughts', 'Por manter um site livre de damas, receber bots e oferecer as partidas.'],
    ['Stockfish', 'Pelas técnicas de busca e de rede neural, estudadas e reescritas do zero.'],
    ['Scan, de Fabien Letouzey', 'Pelo conhecimento público sobre engines de damas.'],
    ['Lichess, En Croissant e Lucas Chess', 'Pelas ideias de interface. Nenhum código foi copiado.'],
    ['Quicksand e Nunito', 'Fontes do programa, livres sob a licença OFL.'],
    ['Partidas dos mestres', 'Dos brasileiros, partidas públicas de torneios. Dos outros, coleção de damas russas do programa RU64 (ru64.sibhost.ru).'],
    ['Fotos dos mestres', 'Do Wikimedia Commons, recortadas. Shvartsman: Villem Lüüs, CC BY-SA 3.0. Kolesov: НВК Саха, CC BY 3.0. Amrilloev: Rustam Shayakhmetov, CC BY-SA 3.0. Vigman: DamEditor, CC BY-SA 4.0. Kuperman: Harry Pot, Anefo, Nationaal Archief, CC BY 4.0.'],
    ['Tauri', 'Base da janela do programa.']]],
  ['Atalhos', [
    ['← e →', 'Lance anterior e próximo lance.'], ['↑ e ↓', 'Começo e fim da partida.'], ['Espaço', 'Liga e pausa a engine.'],
    ['F', 'Gira o tabuleiro.'], ['S', 'Mostra ou esconde as setas da engine.'], ['T', 'Mostra a ameaça do adversário.'],
    ['Botão direito no tabuleiro', 'Desenha setas e círculos. Shift, Ctrl e Alt mudam a cor.'], ['Botão direito num lance', 'Abre as opções daquele lance.']]]];
function paginaSobre(P) {
  const g = SOBRE[S.sobre || 0];
  P.innerHTML = `<div class="sobre"><header><img src="soberana.png" alt=""><div><h1>Soberana</h1><p>Versão ${VERSAO.replace(/\.0$/, '')} · ${LINK('codigo', 'GitHub')} · ${LINK('bot', 'Lidraughts')}</p></div></header>
    <div class="guias" role="tablist">${SOBRE.map(([n], i) => `<button role="tab" data-sobre="${i}" aria-selected="${g[0] === n}">${n}</button>`).join('')}</div>
    <dl>${g[1].map(([t, x]) => `<div><dt>${t}</dt><dd>${typeof x === 'function' ? x() : x}</dd></div>`).join('')}</dl></div>`;
}
const ACAO_SOBRE = {};
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-link]'), g = e.target.closest('[data-sobre]');
  if (a) { e.preventDefault(); motor.abreLink(a.dataset.link).catch((x) => avisa(String(x.message || x))); }
  if (g) { S.sobre = +g.dataset.sobre; paginaSobre($('#pagina')); }
});
