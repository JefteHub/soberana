# Dados locais da Soberana

O Tauri inclui a pasta `ui` no executável. O instalador distribui a engine, a rede e a base de finais junto com o aplicativo. Não há download de puzzles na primeira abertura.

## Puzzles

Execute `node ferramentas/gera_puzzles.js <desktop.jsonl>` dentro de `desktop` para gerar `ui/puzzles/banco.json`. O arquivo de entrada contém os resultados da mineração de partidas do Lidraughts. Preserve o arquivo distribuído ao regenerar. O gerador verifica se as chaves de progresso anteriores, formadas por `f` e `u`, continuam presentes.

A coleção inclui golpes de um lance com mais de uma opção legal, avaliação de pelo menos 500 para quem resolve e segunda opção abaixo de 200. São avaliações da mineração. Uma vantagem alta não garante vitória teórica.

A seção **Por abertura** usa o começo da partida original. Há filtros pelo primeiro par de lances e por sequências de aberturas nomeadas. A opção **Só golpes na abertura** limita os resultados a posições com pelo menos 19 peças. Um puzzle pode aparecer em mais de uma categoria e tem um único progresso.

As referências de nomenclatura incluem [Damas Brasileiras](https://sites.google.com/view/damasbrasileiras/aberturas), [Abertura Alma](https://www.damasciencias.com.br/biblioteca_virtual/livros-pdf/abertura_alma.pdf), [Abertura Clássica](https://www.damasciencias.com.br/biblioteca_virtual/livros-pdf/abertura_classica.pdf) e [As 48 aberturas do jogo de damas](https://www.youtube.com/watch?v=29azh7MvLVg). O filtro reconhece as sequências cadastradas, sem inferir transposições.

## Análises

Execute `node ferramentas/precalcula.js 300 60`: 300 segundos na posição inicial e depois de cada um dos 7 primeiros lances, e 60 segundos depois de cada resposta das pretas. Usa seis threads em prioridade baixa, 1 GB de memória e três linhas. O comando envia `go depth 75` e interrompe a busca no limite de tempo, então a profundidade guardada é a que o tempo permitiu. Pode ser interrompido: cada posição é salva ao terminar, e as que já tiveram esse tempo são puladas. O arquivo `ui/analises.json` guarda apenas iterações completas, com todas as linhas na mesma profundidade, e o script confere a legalidade delas. Ao mudar a engine ou a rede, apague o arquivo, gere de novo e atualize a chave de armazenamento local.

O botão **+** inicia uma nova busca local com alvo 75, sem limite de tempo. A posição e o histórico são reenviados à engine. A interface mantém o resultado anterior enquanto a nova busca ainda está mais rasa. Pausar conserva a avaliação alcançada. O aplicativo guarda até 60 análises em `sob.analises.2.0`, diferenciadas pela posição inicial, pelos lances e pelo número de linhas solicitado. A árvore interna de busca da engine não é salva. As avaliações prontas não escolhem jogadas em partidas contra a Soberana.

## Aberturas

Execute `node ferramentas/gera_aberturas.js` para gerar `ui/aberturas.js`: 81 nomes e 99 sequências, todas conferidas pelas regras. A maior parte vem da lista de aberturas das damas russas, com nomes traduzidos por nós.

## Partidas da busca

Execute `node ferramentas/gera_partidas.js <pasta do Lidraughts> <pasta do PlayOK>` para gerar `ui/partidas/banco.txt`. O formato está descrito no gerador. Se a ordem de `Regras.lances` mudar, gere de novo.

São 85.812 partidas, 183 delas do PlayOK.
