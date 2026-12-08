<div align="center">

  <img src="assets/soberana-logo.png" width="160" alt="Soberana">

  <h3>Soberana</h3>

  Engine de damas brasileiras (8x8) com rede neural NNUE, busca no estilo Stockfish e tablebases com a contagem oficial de empate.
  <br>
  <em>Brazilian draughts engine (8x8, international rules) with NNUE evaluation, Stockfish-style search and FMJD-compliant endgame tablebases.</em>
  <br><br>
  <a href="https://github.com/JefteHub/soberana/releases/latest"><strong>Baixar / Download »</strong></a>
  <br><br>
  <a href="https://lidraughts.org/@/Soberana">Lidraughts</a> ·
  <a href="https://github.com/JefteHub/soberana/issues">Reportar problema / Report bug</a>
  <br><br>

  [![Release][release-badge]][release-link]
  [![License][license-badge]][license-link]
  [![Lidraughts][lidraughts-badge]][lidraughts-link]

</div>

[release-badge]: https://img.shields.io/github/v/release/JefteHub/soberana?style=for-the-badge&label=vers%C3%A3o
[release-link]: https://github.com/JefteHub/soberana/releases/latest
[license-badge]: https://img.shields.io/github/license/JefteHub/soberana?style=for-the-badge&label=licen%C3%A7a
[license-link]: https://github.com/JefteHub/soberana/blob/main/Copying.txt
[lidraughts-badge]: https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flidraughts.org%2Fapi%2Fuser%2FSoberana&query=%24.perfs.brazilian.rating&label=lidraughts&style=for-the-badge&color=brightgreen&cacheSeconds=3600
[lidraughts-link]: https://lidraughts.org/@/Soberana

---

## Visão geral

A Soberana joga damas brasileiras: o jogo de damas internacionais (captura obrigatória da maior quantidade de peças, dama voadora, peão captura para trás) num tabuleiro 8x8.

- **Avaliação:** rede neural NNUE própria (128 entradas → 256 neurônios → saída por fase do jogo), treinada só com partidas da própria Soberana contra si mesma. A rede vem **embutida no executável**.
- **Busca:** alfa-beta com PVS, janelas de aspiração, tabela de transposição, LMR, reverse futility pruning, extensão singular com multi-cut, IIR, históricos de lances e Lazy SMP (vários núcleos).
- **Tablebases:** finais de até 5 peças resolvidos com perfeição, incluindo distância até a vitória e as **regras de contagem de empate** da FMJD (que a rede neural nunca vê).
- **Sem livro de aberturas:** cada lance é calculado do zero.

Toda mudança na engine só entra depois de passar num **SPRT** (teste estatístico sequencial com milhares de partidas da Soberana contra a versão anterior), o mesmo método usado pelo Stockfish.

### Resultados

No [Lidraughts](https://lidraughts.org/@/Soberana), jogando como bot:

- rating **~2260** em damas brasileiras ("melhor que 99,9% dos jogadores" segundo o site);
- vitórias sobre os bots mais fortes do site, como o **TOPGMI** (2474) e o **coletteBOT**, que perdeu menos de 1% das suas partidas;
- nenhuma derrota no tabuleiro contra os bots de elite nas séries de teste.

Entre engines fortes as damas brasileiras são extremamente empatadas: a maioria das partidas termina empatada, e as vitórias vêm de erros de avaliação do adversário.

## Arquivos

- `src/` – código-fonte da engine (C++17) e o `Makefile`.
- `src/embedded_net.h` – a rede padrão embutida (gerada a partir de `nets/`).
- `nets/` – a rede NNUE padrão (`soberana-v6a.snn3`).
- `scripts/` – compilação no Windows e geração do cabeçalho da rede.
- `tools/train/` – o treinador da rede (PyTorch) e a auditoria dos dados de treino.
- `Copying.txt` – a licença (GPL-3.0).

## Como usar

Baixe o executável na página de [Releases](../../releases) e a tablebase (`soberana-tablebase-5pecas.zip`, opcional mas recomendada). Descompacte-a **na mesma pasta do executável**: ela cria a pasta `tb`, que a Soberana encontra sozinha.

A Soberana não tem interface gráfica. Ela fala um subconjunto do protocolo **UCI**, então pode ser ligada a interfaces e scripts:

```
uci
setoption name Threads value 4
setoption name Hash value 256
position startpos moves c3-b4 f6-g5
go movetime 5000
```

Lances em notação algébrica (`c3-b4`, capturas `d6xb4`). Opções UCI: `Hash`, `Threads`, `MultiPV`, `EvalFile` (outra rede) e `TablebasePath`.

Outros comandos úteis:

- `bench` – busca de referência em posições fixas (mede a velocidade);
- `soberana tbgen tb 5 8` – gera a tablebase de 5 peças na pasta `tb` com 8 threads (~10 minutos).

## Compilando

Linux / macOS (g++ ou clang++):

```
cd src
make                    # otimizado para o seu processador
make ARCH=x86-64-v3     # AVX2
make ARCH=x86-64-v2     # compatível
```

Windows (clang++, g++/MinGW ou [zig](https://ziglang.org)):

```
powershell -File scripts\build_windows.ps1 -Arch x86-64-v3
```

Para embutir outra rede: `python scripts/embed_net.py nets/minha-rede.snn3` e compile de novo.

## Treinando a rede

`tools/train/train.py` treina a rede a partir de posições geradas com o comando `datagen` da engine (registros de 20 bytes: posição, resultado da partida e nota da busca). O treino usa GPU quando disponível. Antes de treinar, `tools/train/audit_data.py` compara a distribuição dos dados novos (fases do jogo, finais com dama, calibração dos resultados) com um conjunto de referência e recusa dados com defeito.

## Licença

Soberana é software livre, distribuído sob a **GNU General Public License v3.0** (veja `Copying.txt`). Você pode usar, estudar, modificar e redistribuir; versões modificadas distribuídas devem manter o código aberto sob a mesma licença.

## Agradecimentos

- Ao **Stockfish** e à comunidade de programação de xadrez, pelas técnicas de busca e de NNUE (estudadas e reimplementadas; nenhum código copiado).
- Ao **Scan** (Fabien Letouzey) e ao fórum **damforum.nl**, pelo conhecimento público sobre engines de damas.
- Ao **Lidraughts**, por hospedar bots e permitir testes contra humanos e outras engines.

---

## English summary

Soberana is a Brazilian draughts engine (international draughts rules on an 8x8 board). It uses its own NNUE network (embedded in the binary, trained purely from self-play), a Stockfish-style alpha-beta search (PVS, LMR, singular extensions, IIR, Lazy SMP) and 5-piece endgame tablebases with distance-to-win that honour the official FMJD draw-counting rules. It has no opening book. Every change is validated by SPRT self-play testing.

On Lidraughts it is rated about 2260 in Brazilian draughts and has beaten the strongest bots on the site. It speaks a subset of UCI (see *Como usar*). Build with `make` in `src/` (Linux/macOS) or `scripts/build_windows.ps1` (Windows). Licensed under GPL-3.0.
