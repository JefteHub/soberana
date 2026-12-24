# Dados locais da Soberana

O Tauri inclui a pasta `ui` no executável. O instalador distribui a engine, a rede e a base de finais junto com o aplicativo. Não há download de puzzles na primeira abertura.

## Avaliação da P2

O programa guarda os valores originais da busca. A revisão usa a expectativa de pontos da P2 (vitória mais meio empate). Se a jogada estiver entre as alternativas da mesma busca, a comparação usa essa avaliação, salvo resolução exata posterior. O relatório guarda suas notas separadas da análise ao vivo. A interface converte a nota da posição para a escala de `ui/escala.js`.

## Revisão de partidas

Para um sacrifício direto receber o selo brilhante, a linha precisa demonstrar pelo menos três tempos de entrega na mesma combinação. Cada turno de captura do adversário conta uma vez, mesmo quando ele toma várias peças. A recuperação de material, a promoção de quem entrega ou uma resposta sem captura do adversário encerra a contagem. O contragolpe difícil tem critério próprio.

O selo brilhante exige uma decisão voluntária, perda de até 0,05 ponto esperado e expectativa final de pelo menos 0,45. Uma alternativa sem sacrifício avaliada em 0,95 ou mais impede o selo. A entrega é verificada a partir do próprio lance. Em cada captura obrigatória, os dois lados escolhem o melhor saldo material. Uma dama conta como três pedras apenas nessa verificação. A outra possibilidade é permitir uma combinação adversária e encontrar uma resposta entre várias que recupere o material. O programa examina as variantes disponíveis na revisão. Pode deixar de reconhecer uma ideia que ficou fora delas. Cada lance é julgado separadamente.

Rode `node ferramentas/teste_tatica.js` para conferir os exemplos e `py -3.11 ferramentas/teste_revisao.py` para conferir as telas. Com a amostra local em `fotos/revisao/amostra.jsonl`, use `node ferramentas/confere_tatica.js --mostrar` para inspecionar as variantes e `node ferramentas/ajusta_nivel.js` para ajustar o desempenho. A regressão prevê o rating do jogador a partir das decisões dessa partida. Para validar, separamos partidas pelo identificador e excluímos do treino os jogadores presentes no teste. O erro médio compara a estimativa arredondada com o rating registrado. A escala é uma aproximação e tem pouca cobertura nos extremos. Abaixo de oito decisões por lado, omitimos o número daquele lado.

O comando `node ferramentas/gera_teoria.js` reúne sequências de até 24 meios-lances jogadas por pelo menos 20 jogadores distintos no banco local e prefixos das aberturas cadastradas. Só a revisão consulta esse arquivo.

Para reproduzir a calibração, use a pasta `desktop` com a rede P2, a base de quatro peças, o arquivo local `SoberanaData/starts_lidraughts.txt` e as aberturas de quatro meios-lances do projeto. Os seis processos de prioridade baixa gravam em `fotos/wdl` e recusam sobrescrever lotes. Para conferir um lote existente, comece pelo segundo comando.

```
node ferramentas/amostra_wdl.js --longa
node ferramentas/ajusta_wdl.js --longa --cruzada
node ferramentas/ajusta_wdl.js --longa --gravar
node ferramentas/teste_escala.js
py -3.11 ferramentas/teste_wdl.py
```

Cada lote usa uma semente e uma lista de posições iniciais distintas. Os lotes p0 a p3 ajustam o modelo. Os lotes p4 e p5 medem o erro em partidas separadas, descartando tabuleiros com a mesma vez já vistos no ajuste. Uma partida pode fornecer várias observações correlacionadas. A referência é P2 contra P2 com orçamento de 20 mil nós por lance. O gerador registra posições sem captura pendente e sem vitória provada, corta a sequência final de empates por contagem e pode adjudicar vantagem sustentada. Isso limita a extrapolação a capturas, outras velocidades, jogadores humanos e redes futuras.

Como o arquivo binário não registra o identificador da partida, o leitor inicia outro trecho quando aumenta o número de peças ou muda o resultado. Isso pode juntar partidas consecutivas. Ele inclui só a primeira observação de cada faixa de 50 unidades internas em cada trecho. Para medir a taxa de vitória entre 0,90 e 1,10 em módulo, conta uma ocorrência por trecho e por recorte. Os subtotais por fase podem se sobrepor.

Na rodada de 4.800 partidas, o modelo de p0 a p3 usou 20.489 observações. Em p4 e p5 houve 99 vitórias em 188 casos perto de uma unidade. Esse conjunto orientou a correção das repetições. Na validação cruzada, cada lote foi avaliado por um modelo ajustado nos outros cinco. Foram 252 vitórias em 513 casos, com apenas 42 casos nos finais de até oito peças. A validação cruzada avalia o método. Depois de congelar a curva, geramos mais 1.200 partidas com sementes novas e os mesmos conjuntos de posições iniciais de p4 e p5. O controle teve 60 vitórias em 137 casos (43,8%). Para reproduzir esse controle, rode `node ferramentas/amostra_wdl.js --controle` e depois `node ferramentas/ajusta_wdl.js --controle`. O segundo comando lê a curva instalada sem reajustá-la. A marca de uma unidade representa 50% no modelo, com incerteza na frequência observada.

Para cada faixa de material, a regressão isotônica estima a nota interna A em que o lado favorecido vence metade das vezes. Empate conta como resultado próprio. A inclinação B minimiza o erro quadrático das três probabilidades (Brier). Com a nota interna x das brancas, a interface mostra x/A. A vitória das brancas usa 1/(1+exp((A−x)/B)), a das pretas troca x por −x e o restante é empate. A altura da barra usa a curva visual do Lichess sobre a nota normalizada. Passe o mouse para ver as três estimativas. Uma nota arredondada pode ocultar diferenças pequenas.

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

- **Prontas**: saíram na versão 0.6.1 (eram curtas demais: 35 a 300 s). O gerador antigo continua aqui se um dia voltarem com busca bem mais funda: `node ferramentas/gera_analises.js <engine.exe> <rede> <pasta da base> [posições] [processos]`. O script usa as posições mais jogadas do banco de partidas: 300 s para as 50 primeiras, 90 s até a milésima e 35 s nas demais. Pode ser interrompido e retomado. Cada rede tem o seu arquivo em `~/SoberanaData/analises`.
- **Salvas**, feitas no computador da pessoa, no IndexedDB `soberana-analises`, até 20.000. Uma busca é guardada, mesmo interrompida, se chegou à profundidade 20 ou a 3 milhões de posições.

A chave é a posição quando o histórico não pode mudar a nota: sem damas, ou logo depois de captura ou lance de pedra com a contagem zerada. Nos outros casos, a chave leva o caminho inteiro. Ao trocar a rede, gere as prontas de novo e mude `ENGINE_ANALISE` em `ui/prontas.js`.

O botão **+** aprofunda sem limite de tempo até 75 na posição inicial e até 245 nas outras. Pausar conserva o que foi calculado. As análises guardadas não escolhem jogadas nas partidas contra a Soberana.

## Aberturas

Execute `node ferramentas/gera_aberturas.js` para gerar `ui/aberturas.js`: 81 nomes e 99 sequências, todas conferidas pelas regras. A maior parte vem da lista de aberturas das damas russas, com nomes traduzidos por nós.

## Cursos de abertura

`ui/cursos.js` é gerado. `gera_cursos.js` monta as linhas: as respostas do adversário são as mais jogadas no banco e os lances de quem estuda são escolhidos entre os aprovados pela Soberana 3. As explicações são escritas à mão em `ferramentas/cursos/textos_*.txt`. `avalia_cursos.js` calcula a nota de cada posição e `junta_cursos.js` junta tudo e falha se faltar texto. Teste com `teste_aberturas.py`.

## Mestres do sósia

`ui/mestres.txt` tem as partidas de 18 mestres, até 600 de cada, e é gerado por `node ferramentas/gera_mestres.js <russian2012.pdn>`. O arquivo de origem é a coleção de damas russas distribuída pelo site RU64. Como a regra russa difere da brasileira em alguns pontos, cada partida é cortada no primeiro lance que a regra brasileira não permite. O sósia de cada mestre só é montado quando a pessoa escolhe.

O sósia é estatística das partidas do jogador (`ui/sosia_conta.js`): o que ele jogou em cada posição e a frequência de cada tipo de lance. Não há treino nem rede nova, e a rede da Soberana não muda. `node ferramentas/teste_sosia.js <apelido>` mede o acerto em partidas que ficaram fora das contas: de 35% a 45% de lances iguais com 1.000 partidas, contra cerca de 17% ao acaso.

## Partidas da busca

Execute `node ferramentas/gera_partidas.js <pasta do Lidraughts> <pasta do PlayOK>` para gerar `ui/partidas/banco.txt`. O formato está descrito no gerador. Se a ordem de `Regras.lances` mudar, gere de novo.

São 85.812 partidas, 183 delas do PlayOK.
