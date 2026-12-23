# Soberana 3: quanto ela ganhou da Soberana 2

A Soberana 3 vence a Soberana 2 por **+32 Elo no ritmo lento** (240 ms por lance) e **+52 Elo no ritmo rápido** (60 ms por lance), nas aberturas de teste que nunca foram usadas no ajuste. Os intervalos de 95% ficam inteiros acima de zero nos dois ritmos.

A meta era +45 Elo nos dois ritmos. O ritmo rápido passou da meta, o lento não. Ela foi lançada assim mesmo, com +32 no ritmo lento, por falta de tempo para continuar o trabalho. A última tentativa, uma rede com o dobro do tamanho, rendeu o mesmo que a rede escolhida e ficou de fora.

Este documento traz todos os números, como os testes foram feitos e os arquivos brutos, para quem quiser conferir.

## Resultados

Cada linha é um duelo da Soberana 3 contra a Soberana 2 publicada (o programa da versão 0.6.7). Cada abertura é jogada duas vezes, uma com cada cor. V/E/D é contado do lado da Soberana 3.

### Ritmo lento, 240 ms por lance

| Aberturas | Pares | V / E / D | Pentanomial | Elo | Intervalo de 95% |
|---|---|---|---|---|---|
| tensas3 (teste) | 283 | 174 / 270 / 122 | 0, 15, 201, 67, 0 | **+32,0** | +21,7 a +42,4 |
| tensas2 | 343 | 220 / 311 / 155 | 0, 26, 226, 91, 0 | +33,0 | +22,8 a +43,3 |
| equilibradas | 480 | 8 / 950 / 2 | 0, 1, 472, 7, 0 | +2,2 | +0,2 a +4,2 |

### Ritmo rápido, 60 ms por lance

| Aberturas | Pares | V / E / D | Pentanomial | Elo | Intervalo de 95% |
|---|---|---|---|---|---|
| tensas3 (teste) | 283 | 194 / 263 / 109 | 0, 17, 164, 102, 0 | **+52,6** | +40,7 a +64,5 |
| tensas2 | 343 | 238 / 308 / 140 | 0, 16, 213, 114, 0 | +50,0 | +39,8 a +60,3 |
| tensas | 440 | 295 / 403 / 182 | 0, 29, 270, 140, 1 | +44,9 | +35,5 a +54,3 |
| equilibradas | 480 | 22 / 933 / 5 | 0, 3, 457, 20, 0 | +6,2 | +2,8 a +9,5 |

O pentanomial conta os pares pelo total de pontos nas duas partidas: 0, ½, 1, 1½ e 2 pontos para a Soberana 3. O Elo e o intervalo saem dessa contagem, que é o método usado pelo Stockfish no fishtest. Contar par a par é mais correto do que contar partida a partida, porque as duas partidas de uma abertura não são independentes.

### Por que o ganho cai no ritmo lento

Com mais tempo os dois lados erram menos, e mais partidas terminam empatadas. Isso é comum entre engines fortes. É por isso que o Stockfish testa cada mudança em dois ritmos e publica os dois.

### Por que aberturas tensas

Em damas brasileiras, quando duas engines fortes saem de aberturas equilibradas, quase todas as partidas empatam. Sem vitórias, a diferença de força quase não aparece no placar.

Nas aberturas tensas, um dos lados já começa em desvantagem clara. Cada abertura é jogada com as duas cores, então ninguém leva vantagem por sorteio. Ganha o par quem aproveita melhor a vantagem e defende melhor a desvantagem. É a mesma ideia dos livros desequilibrados que o fishtest usa.

As aberturas equilibradas aparecem na tabela para mostrar o outro lado: nelas quase tudo empata, e a Soberana 3 não perde força.

## Como os testes foram feitos

- **Adversário:** o executável da Soberana 2 publicado no programa 0.6.7, com a rede dele (`soberana.snn3`) e os parâmetros de fábrica. SHA-256 do executável: `2099e125eaadc25120bdebeeab065b6175aa232644e0b185ef2e1b95f17f2a4b`.
- **Soberana 3:** o executável de testes, com o mesmo código de busca, a mesma rede e os mesmos parâmetros que vão no programa. No `bench 13`, com a base de finais, o executável de testes, o do programa e o compilado a partir deste repositório fazem os mesmos 2.229.292 nós.
- **Tempo:** limite fixo por lance (60 ou 240 ms), sem gestão de relógio, igual para os dois lados.
- **Recursos:** 1 thread e 16 MB de tabela de transposição por engine, base de finais de 6 peças nos dois lados, 8 partidas em paralelo num PC de mesa.
- **Fim de partida:** pelas regras, pela base de finais, ou por empate no limite de 400 meios-lances. Nenhuma partida chegou a esse limite.
- **Aberturas tensas:** sequências de 6, 8 ou 10 meios-lances sorteadas, sem posição repetida. Ficaram só as que a rede da Soberana 2 avalia com nota entre 160 e 300 a favor de um dos lados.
  - tensas e tensas2 foram usadas no desenvolvimento: na escolha da rede e no ajuste da busca.
  - **tensas3 ficou fora de todo ajuste.** Foi usada apenas para a medida final de algumas candidatas, por isso é o número principal deste documento.
- **Aberturas equilibradas:** posições que a Soberana 2 avalia perto de zero (nota até 65). Esse lote foi usado no ajuste dos parâmetros de tempo.

## O que mudou da Soberana 2 para a 3

- **Rede neural nova:** a parte que reconhece formações de pedras dobrou, de 32 para 64 canais, e a rede foi treinada com uma geração nova de partidas da própria engine contra si mesma.
- **Busca:**
  - o histórico de lances envelhece entre um lance e outro, em vez de ser apagado;
  - as reduções tardias podem chegar até a busca de capturas;
  - as ofertas de captura são tratadas de outra forma;
  - os parâmetros de redução, poda e extensão foram recalibrados.

### O que foi testado e ficou de fora

- Uma rede com camada oculta de 512 neurônios.
  - Contra a rede escolhida, com profundidade fixa: 0,0 Elo (−15,9 a +15,9).
  - Contra a rede escolhida, a 240 ms: −3,5 Elo (−12,1 a +5,0).
  - Contra a Soberana 2 em tensas3, a 240 ms: +32,0 Elo, o mesmo da rede escolhida.
- Um reajuste automático (SPSA) feito a 240 ms: deu +32,0 no ritmo lento, o mesmo valor, e caiu para +45,1 no ritmo rápido. Os parâmetros anteriores foram mantidos.
- Várias outras mudanças de busca e de rede, sem ganho medido.

## Arquivos brutos

Os resultados de cada duelo estão em [soberana3/](soberana3/), um JSON por linha das tabelas, mais os duelos das candidatas que ficaram de fora. As aberturas usadas estão nos arquivos `aberturas_*.json`. Nos nomes, `g7g` é a rede da Soberana 3, `g7h` é a de 512 neurônios, `t240` é o reajuste SPSA, `eqrep` são as equilibradas e `app` indica duelo contra a Soberana 2 publicada. Cada arquivo de duelo traz:

- o resumo: V/E/D, pentanomial, Elo, intervalo e valor-p;
- o ritmo e os parâmetros da busca;
- o SHA-256 do executável, das redes e do livro de aberturas;
- par a par, o placar, o número de meios-lances e as profundidades alcançadas.
