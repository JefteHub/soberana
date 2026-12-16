# Soberana Desktop: regras para quem programa aqui

Programa de Windows para jogar, analisar, revisar partidas e resolver puzzles de **damas brasileiras (8x8)** com a engine **Soberana**. [TAREFA_V03.md](TAREFA_V03.md) guarda a tarefa da versão 0.3, já concluída.

Trabalhe só dentro de `desktop/`. O resto do repositório é a engine, tem mudanças não commitadas e não faz parte deste trabalho.

## Mapa

| Arquivo | O que faz |
|---|---|
| `ui/index.html`, `ui/estilo.css` | Estrutura e visual |
| `ui/regras.js` | Regras do jogo (`Regras`). Conferido contra a engine em 25.125 posições, sem diferença. **Não mude a lógica** |
| `ui/motor.js` | Classe `Motor`: conversa UCI com a engine |
| `ui/tabuleiro.js` | Classe `Tabuleiro`: SVG, peças, arrastar, setas, animação, selos |
| `ui/app.js` | Estado, árvore de lances, PDN, abas Jogar, Analisar e Puzzles, ajustes |
| `ui/revisao.js` | Revisão da partida: classificação, explicações, "Tentar de novo" |
| `ui/lances.js`, `ui/relogio.js`, `ui/boas.js` | Lista de lances, menus e prévia; relógio; tela de boas-vindas |
| `ui/estudos.js`, `ui/editor.js` | Estudos (capítulos, símbolos, lições; guardados no IndexedDB) e editor de posição |
| `ui/busca.js`, `ui/partidas.js` | Busca avançada e o formato compacto das partidas |
| `ui/aberturas.js`, `ui/partidas/banco.txt` | Nomes das aberturas e partidas da busca. São gerados; veja `ferramentas/DADOS.md` |
| `ui/sobre.js`, `ui/telas.css` | Tela Informações; visual das telas da versão 0.4 |
| `ui/puzzles/banco.json`, `ui/analises.json` | Puzzles e análises prontas. São gerados; veja `ferramentas/DADOS.md` |
| `ui/soberana.png`, `src-tauri/icons/` | Logo oficial |
| `src-tauri/src/main.rs` | Casca Tauri v2: liga a engine, abre e salva arquivos |
| `ferramentas/ponte.py` | Abre a interface no Edge (Playwright), ligada à engine real |
| `ferramentas/teste_ui.py` | Teste completo da interface, com fotos |
| `ferramentas/teste_nativo.py` | Teste do programa já compilado |
| `engine/` | `soberana.exe` (AVX2), `soberana-compat.exe` (PCs antigos; o programa escolhe sozinho), rede e tablebase. **Não altere** |

## Comandos (a partir de `desktop/`)

```
python ferramentas/teste_ui.py <pasta das fotos>     teste completo; tem que terminar em FALHAS []
npx --yes @tauri-apps/cli@2 build                    gera o programa e o instalador (alguns minutos)
```

- O programa sai em `src-tauri/target/release/soberana-desktop.exe` e o instalador em `src-tauri/target/release/bundle/nsis/`.
- O build falha se o programa estiver aberto. Peça ao usuário para fechar; não encerre processos que você não abriu.
- Para ver uma tela, use `ponte.py` e tire fotos. Olhe as fotos: teste verde não garante tela bonita.

`app.js` é o último script a carregar. Os outros só podem usar o que é dele (`S`, `cfg`, `$`) dentro de funções.

## Regras do projeto

1. **JavaScript, HTML e CSS puros.** Sem framework, sem etapa de build na interface e sem dependência baixada da internet em tempo de uso. O programa funciona sem internet.
2. **Só a Soberana.** Não crie tela nem opção para carregar outra engine.
3. **Não copie código nem arquivos** do Lichess e do Lidraughts (AGPL-3), do En Croissant e do Lucas Chess (GPL), nem do chess.com (proprietário). Estude o comportamento e escreva do zero. As peças já foram redesenhadas como geometria simples.
4. **Português do Brasil** em todo texto de tela, curto e direto, sem jargão. O código também usa nomes em português.
5. **Sem livro de aberturas** por enquanto.
6. **Não faça commit, push nem publique nada.** Só o usuário decide isso.
7. **Não use mais de 8 threads** em testes ou tarefas longas. O PC é de uso diário.
8. Não escreva dados pessoais, tokens ou caminhos com nome de usuário em arquivos do projeto.
9. Configurações e progresso ficam em `localStorage`, com o prefixo `sob.`. Uma versão nova não pode apagar partidas, puzzles feitos ou ajustes do usuário.

## Visual já aprovado (mantenha)

- Tema escuro no espírito do En Croissant, peças chapadas e minimalistas, tabuleiro cinza-azulado com as coordenadas dentro das casas escuras.
- Botões sem contorno. O usuário rejeitou botões contornados e o visual antigo verde e marfim.
- Setas da engine em azul.
- O azul-esverdeado no último lance é reservado ao lance **brilhante**.
- O mesmo tamanho de tabuleiro em todas as abas, com o puxador no canto.
- Os sons atuais das peças.

Refinar espaçamento, tipografia, hierarquia, animações e estados vazios é bem-vindo. Trocar a identidade, não.

## Coisas da engine que enganam

- As notas (`cp`) que a interface guarda são sempre **do ponto de vista das brancas**.
- `score mate N` significa N lances. A interface converte para `21000 − 2N`. Notas da tablebase também ficam perto de 21000. `decisivo(cp)` é `|cp| >= 20000`.
- `go movetime` com **um só lance possível** para na profundidade 4, e a nota engana. Por isso `Motor.busca` tem a opção `ms`: manda `go` infinito e depois `stop`.
- `go nodes N` tem um piso de cerca de 570 nós, então N menor que isso não enfraquece a engine.
- `go wtime X btime X winc Y binc Y` funciona.
- Só uma busca roda por vez. Uma busca nova cancela a anterior, e a cancelada devolve `null`: todo `await motor.busca(...)` precisa tratar isso e conferir se a tela ainda é a mesma. A partida contra a engine tem prioridade (`daVezDaPartida()`).
- O Tauri devolve caminhos com `\\?\`, que quebram a tablebase. `pasta_engine` remove esse prefixo; mantenha.
- `pontos(cp, nPeças)` converte nota em pontos esperados, calibrado em 143,9 milhões de posições de damas. Use para **classificar erros**. Não serve para a barra, porque depende do número de peças e causa saltos.
