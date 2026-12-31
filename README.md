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
[lidraughts-badge]: https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flidraughts.org%2Fapi%2Fuser%2FSoberana&query=%24.perfs.brazilian.rating&label=lidraughts&style=for-the-badge&color=brightgreen
[lidraughts-link]: https://lidraughts.org/@/Soberana

---

## Programa para Windows

Jogue, analise, revise as suas partidas, aprenda aberturas e resolva puzzles, tudo em português e sem depender da internet. É de graça e não tem anúncios.

<div align="center">

### [⬇ Baixar para Windows](https://github.com/JefteHub/soberana/releases/latest) &nbsp;&nbsp; [📖 Guia com fotos](docs/GUIA.md)

</div>

![Revisão de uma partida](assets/programa-revisao.png)

As brancas estão quase na dama, mas são as pretas que ganham. Um golpe de uma partida real, guardado num estudo:

![Um golpe brilhante num estudo](assets/programa-estudo.png)

| | |
|---|---|
| **Revisar a partida inteira**<br>Cada lance recebe uma nota, do brilhante ao erro grave, e uma explicação. | **Jogar**<br>Do nível 1 até a força total, com ou sem relógio. |
| **Analisar**<br>Vários lances comparados, com setas no tabuleiro. | **Puzzles**<br>Golpes de partidas reais, por tema, dificuldade e abertura. |
| **Treinador de aberturas**<br>24 cursos com o motivo de cada lance, conferidos com a Soberana, e revisão no dia certo. | **Meu treino**<br>O seu progresso nos puzzles e onde você mais erra. |
| **Estudos**<br>Capítulos, comentários, setas e lições. Escreva o seu livro e salve em PDF ou Word. | **Busca avançada**<br>Dezenas de milhares de partidas, com filtro por posição, por capturas e por sorteio. |
| **Vídeo e GIF**<br>Transforme a partida em vídeo para o WhatsApp ou em GIF. | **Abrir e salvar**<br>Partidas em PDN e posições em FEN ou em imagem. |
| **Sósia**<br>Jogue contra a cópia de um jogador, feita com as partidas dele. | **Personalizar a partida**<br>Escolha a abertura ou a posição em que a Soberana começa. |
| **Perfil de jogo**<br>Digite um apelido do Lidraughts e veja resultados, aberturas e erros mais comuns. | **Finais perfeitos**<br>O programa baixa a base de 6 peças para você, se quiser. |
| **Torneios**<br>Mata-mata, grupos, suíço e times, com a Soberana, os sósias dos mestres, você e seus amigos. | **Autojogo**<br>Ponha a Soberana e os sósias para jogar entre si e assista. |
| **Ranking mundial**<br>A lista oficial das damas de 64 casas, com a página de cada jogador. | **Partidas de campeonato**<br>Mais de 22 mil, de mundiais, europeus e Campeonatos Brasileiros. |

<details>
<summary><strong>Ver mais telas</strong></summary>
<br>

| Análise | Puzzles |
|---|---|
| ![Análise](assets/programa-analise.png) | ![Puzzle](assets/programa-puzzle.png) |
| **Temas dos puzzles** | **Busca avançada** |
| ![Temas](assets/programa-temas.png) | ![Busca](assets/programa-busca.png) |
| **Perfil de jogo** | **Ajustes e base de finais** |
| ![Perfil](assets/programa-perfil.png) | ![Ajustes](assets/programa-ajustes.png) |

</details>

### Como baixar e usar

Há dois jeitos. Os dois têm o programa completo.

**Sem instalar (ZIP)**

1. Baixe `Soberana_0.9.5_sem_instalar.zip` em [Releases](../../releases/latest).
2. Clique nele com o botão direito e escolha **Extrair tudo**.
3. Abra a pasta `Soberana` e dê dois cliques em `Soberana.exe`.

**Com instalador**

1. Baixe `Soberana_0.9.5_x64-setup.exe` em [Releases](../../releases/latest).
2. Abra o arquivo.
3. Clique em **Próximo** até o fim. Ele cria o atalho e abre o programa.

Nos dois casos, se aparecer "O Windows protegeu o computador", clique em **Mais informações** e em **Executar assim mesmo**. O aviso existe porque o programa ainda não tem assinatura digital paga.

**Já tem a 0.4?** Baixe o instalador e abra. Ele atualiza a sua Soberana e mantém partidas, estudos e ajustes. Da 0.5 em diante, o programa avisa quando sai uma versão nova e atualiza sozinho, se você quiser.

Funciona no Windows 10 e 11 de 64 bits, e não precisa de senha de administrador. Em computadores mais antigos, o programa usa sozinho uma versão compatível da engine. Ficou com dúvida? O [guia](docs/GUIA.md) mostra tudo passo a passo. Achou um problema? [Conte aqui](../../issues).

## Desenvolvimento e sugestões

A Soberana é um projeto independente, gratuito e de código aberto. O desenvolvimento ocorre conforme a disponibilidade do autor e as prioridades técnicas do projeto. Sugestões são bem-vindas, mas não implicam compromisso de implementação ou prazo.

## Visão geral

A Soberana joga damas brasileiras: o jogo de damas internacionais (captura obrigatória da maior quantidade de peças, dama voadora, peão captura para trás) num tabuleiro 8x8.

- **Avaliação:** rede neural NNUE própria, treinada só com partidas da própria Soberana contra si mesma. A rede da Soberana 3 (`nets/soberana-3.snn5`) vai **embutida** no executável: a parte principal tem 256 neurônios e, ao lado dela, uma parte com 64 canais reconhece formações de pedras (o dobro da Soberana 2). A rede da Soberana 2 continua em `nets/soberana-p2.snn5`.
- **Busca:** alfa-beta com PVS, janelas de aspiração, tabela de transposição, LMR, reverse futility pruning, extensão singular com multi-cut, IIR, históricos de lances e Lazy SMP (vários núcleos).
- **Tablebases:** finais de até 6 peças resolvidos com perfeição, incluindo distância até a vitória e as **regras de contagem de empate** da FMJD (que a rede neural nunca vê).
- **Sem livro de aberturas:** cada lance é calculado do zero.

Cada versão nova só sai depois de ser medida contra a anterior em milhares de partidas, com os resultados contados por pares de partidas, como faz o Stockfish.

**Soberana 3:** +32 Elo sobre a Soberana 2 no ritmo lento e +52 no rápido. [Veja todos os testes e os resultados brutos](docs/SOBERANA3.md).

### Resultados

No [Lidraughts](https://lidraughts.org/@/Soberana), jogando como bot:

- rating **~2260** em damas brasileiras ("melhor que 99,9% dos jogadores" segundo o site);
- vitórias sobre os bots mais fortes do site, como o **TOPGMI** (2474) e o **coletteBOT**, que perdeu menos de 1% das suas partidas;
- nenhuma derrota no tabuleiro contra os bots de elite nas séries de teste.

Entre engines fortes as damas brasileiras são extremamente empatadas: a maioria das partidas termina empatada, e as vitórias vêm de erros de avaliação do adversário.

## Arquivos

- `desktop/` – o programa para Windows (Tauri; a interface é HTML, CSS e JavaScript puros).
- `src/` – código-fonte da Soberana 3 (C++17) e o `Makefile`. O da Soberana 2, que também vai no programa, está na [versão 0.6.7](../../tree/v0.6.7-windows/src).
- `src/embedded_net.h` – a rede embutida. A compilação gera esse arquivo a partir de `nets/soberana-3.snn5`.
- `nets/` – as redes: `soberana-3.snn5` (Soberana 3, embutida no código), `soberana-p2.snn5` (Soberana 2) e `soberana-v6a.snn3` (Soberana 2.0 de linha de comando).
- `scripts/` – compilação no Windows e geração do cabeçalho da rede.
- `tools/train/` – o treinador da rede (PyTorch) e a auditoria dos dados de treino.
- `docs/SOBERANA3.md` – os testes que medem o ganho da Soberana 3; os arquivos brutos estão em `docs/soberana3/`.
- `Copying.txt` – a licença (GPL-3.0).

## Como usar só a engine

Baixe o executável da [versão 2.0](../../releases/tag/v2.0) e a tablebase dela (`soberana-tablebase-5pecas.zip`, opcional mas recomendada). A Soberana 3 está no programa para Windows (pasta `engine/s3`) e no código desta página. Descompacte-a **na mesma pasta do executável**: ela cria a pasta `tb`, que a Soberana encontra sozinha.

Para jogar e analisar com tabuleiro, use o [programa para Windows](#programa-para-windows). A engine sozinha fala um subconjunto do protocolo **UCI**, e pode ser ligada a interfaces e scripts:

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

A compilação embute a rede da Soberana 3; é preciso ter Python instalado. Para usar outra rede sem recompilar, aponte a opção UCI `EvalFile` para o arquivo dela.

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

Soberana is a Brazilian draughts engine (international draughts rules on an 8x8 board). Soberana 3 is +32 Elo over Soberana 2 at slow time control and +52 at fast, see [docs/SOBERANA3.md](docs/SOBERANA3.md). It uses its own NNUE network (embedded in the binary, trained purely from self-play), a Stockfish-style alpha-beta search (PVS, LMR, singular extensions, IIR, Lazy SMP) and endgame tablebases of up to 6 pieces with distance-to-win that honour the official FMJD draw-counting rules. It has no opening book. Every new version is measured against the previous one in thousands of paired games.

There is also a free Windows app (interface in Portuguese): play against the engine, analyse, get a move-by-move game review, learn openings with an explanation for every move, solve puzzles from real games, build studies and export them as a PDF or Word book, play against a copy of a real player built from their games, run tournaments between the engine, those copies and people, search a game database that includes over 22,000 championship games, browse the official world ranking of 64-square draughts and see a profile of any Lidraughts player. It can download the 6-piece endgame base and update itself. Download `Soberana_0.9.5_x64-setup.exe` from [Releases](../../releases). Windows may warn about an unsigned app: choose "More info", then "Run anyway".

On Lidraughts it is rated about 2260 in Brazilian draughts and has beaten the strongest bots on the site. It speaks a subset of UCI (see *Como usar*). Build with `make` in `src/` (Linux/macOS) or `scripts/build_windows.ps1` (Windows). Licensed under GPL-3.0.
