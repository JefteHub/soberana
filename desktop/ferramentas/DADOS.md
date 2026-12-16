# Dados locais da Soberana

O Tauri inclui a pasta `ui` no executável. O instalador distribui a engine, a rede e a base de finais junto com o aplicativo. Não há download de puzzles na primeira abertura.

## Puzzles

### Seleção para a próxima versão

Na pasta `desktop`, rode `node ferramentas/filtra_puzzles.js` para medir a seleção de `SoberanaData/puzzles/todos.jsonl` sem gravar arquivos. O cruzamento usa a partida e o número de lances anteriores à posição. Os identificadores dos jogadores ficam na memória. Rode `node ferramentas/teste_filtro.js` para conferir os critérios.

Cada jogador pode aparecer até 80 vezes, com qualquer cor. Cada partida fornece até dois exercícios. Excluímos partidas sem identificação dos dois lados e soluções de até dois lances sem sacrifício que tanto o jogador quanto a busca rasa encontraram. A seleção prioriza soluções escondidas e longas. A dificuldade considera apenas os lances de quem resolve, com peso menor para respostas obrigatórias. A estimativa de pontos ainda precisa de calibração com resultados de jogadores.

Use `py -3.11 ferramentas/minera_variadas.py` para contar a fila sem abrir a engine. Só acrescente `--executar` com o PC livre no registro de coordenação. O lote lê `variadas/partidas.ndjson`, pula partidas marcadas em `desktop.done` e `variadas.done` e retoma a saída separada `puzzles/variadas_v05.jsonl`. São três pares (até sete com `--processos`) de trabalhador e engine com prioridade baixa e um coordenador. A mineração guarda os candidatos para o filtro aplicar os limites aos dois lotes juntos.

Depois da liberação, `node ferramentas/gera_puzzles.js --previa <SoberanaData> <variadas_v05.jsonl>` aplica a seleção conjunta, confere as sequências pelas regras e elimina posições repetidas. A prévia fica em `fotos/puzzles/previa.json`. Compare as chaves antigas antes de distribuir. A prévia nunca substitui a coleção do programa.

### Banco distribuído

Execute `node ferramentas/gera_puzzles.js <desktop.jsonl>` dentro de `desktop` para gerar `ui/puzzles/banco.json`. O arquivo de entrada contém os resultados da mineração de partidas do Lidraughts. Preserve o arquivo distribuído ao regenerar. O gerador verifica se as chaves de progresso anteriores, formadas por `f` e `u`, continuam presentes.

A coleção inclui golpes de um lance com mais de uma opção legal, avaliação de pelo menos 500 para quem resolve e segunda opção abaixo de 200. São avaliações da mineração. Uma vantagem alta não garante vitória teórica.

A seção **Por abertura** usa o começo da partida original. Há filtros pelo primeiro par de lances e por sequências de aberturas nomeadas. A opção **Só golpes na abertura** limita os resultados a posições com pelo menos 19 peças. Um puzzle pode aparecer em mais de uma categoria e tem um único progresso.

As referências de nomenclatura incluem [Damas Brasileiras](https://sites.google.com/view/damasbrasileiras/aberturas), [Abertura Alma](https://www.damasciencias.com.br/biblioteca_virtual/livros-pdf/abertura_alma.pdf), [Abertura Clássica](https://www.damasciencias.com.br/biblioteca_virtual/livros-pdf/abertura_classica.pdf) e [As 48 aberturas do jogo de damas](https://www.youtube.com/watch?v=29azh7MvLVg). O filtro reconhece as sequências cadastradas, sem inferir transposições.

## Análises

Cada posição analisada fica guardada e reaparece na hora, por qualquer ordem de lances que leve a ela. É a mesma ideia do Lichess, sem servidor. Há dois conjuntos:

- **Prontas**, em `ui/analises.txt`, incluídas no programa. Gere com `node ferramentas/gera_analises.js <engine.exe> <rede> <pasta da base> [posições] [processos]`. O script usa as posições mais jogadas do banco de partidas: 300 s para as 50 primeiras, 90 s até a milésima e 35 s nas demais. Pode ser interrompido e retomado. Cada rede tem o seu arquivo em `~/SoberanaData/analises`.
- **Salvas**, feitas no computador da pessoa, no IndexedDB `soberana-analises`, até 20.000. Uma busca é guardada, mesmo interrompida, se chegou à profundidade 20 ou a 3 milhões de posições.

A chave é a posição quando o histórico não pode mudar a nota: sem damas, ou logo depois de captura ou lance de pedra com a contagem zerada. Nos outros casos, a chave leva o caminho inteiro. Ao trocar a rede, gere as prontas de novo e mude `ENGINE_ANALISE` em `ui/prontas.js`.

O botão **+** aprofunda sem limite de tempo até 75 na posição inicial e até 245 nas outras. Pausar conserva o que foi calculado. As análises guardadas não escolhem jogadas nas partidas contra a Soberana.

## Aberturas

Execute `node ferramentas/gera_aberturas.js` para gerar `ui/aberturas.js`: 81 nomes e 99 sequências, todas conferidas pelas regras. A maior parte vem da lista de aberturas das damas russas, com nomes traduzidos por nós.

## Partidas da busca

Execute `node ferramentas/gera_partidas.js <pasta do Lidraughts> <pasta do PlayOK>` para gerar `ui/partidas/banco.txt`. O formato está descrito no gerador. Se a ordem de `Regras.lances` mudar, gere de novo.

São 85.812 partidas, 183 delas do PlayOK.
