# Contribuindo com a Soberana

Contribuições são bem-vindas: correções, ideias de busca, redes novas, ferramentas.

## Regra de ouro: tudo passa por teste

Mudanças que alteram a força da engine (busca, avaliação, rede) só entram com **evidência estatística**,
no estilo do Stockfish: um **SPRT** contra a versão atual, com milhares de partidas e posições iniciais variadas.
Inclua no pull request o resultado (Elo estimado, intervalo de confiança, número de partidas e o ritmo usado).

Mudanças que **não** deveriam alterar o jogo (refatorações, otimizações de velocidade) devem manter o mesmo
número de nós no comando `bench`.

## Estilo

- C++17, sem dependências externas.
- Comentários podem ser em português ou inglês.
- A rede neural **nunca** recebe o relógio de empate nem informação de tempo: as regras de contagem ficam na
  busca e nas tablebases.

## Dados de treino

Antes de treinar uma rede, rode `tools/train/audit_data.py` contra um conjunto de referência. Dados com fases do
jogo faltando (por exemplo, sem finais com dama) já produziram redes mais fracas, mesmo com mais posições.
