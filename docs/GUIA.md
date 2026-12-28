<div align="center">
  <img src="../assets/soberana-logo.png" width="110" alt="Soberana">
  <h1>Guia da Soberana</h1>
  Instale em poucos cliques e faça a sua primeira revisão de partida.
  <br><br>
  <a href="https://github.com/JefteHub/soberana/releases/latest"><strong>Baixar a Soberana</strong></a>
</div>

## Neste guia

1. [Instalar](#1-instalar)
2. [Primeira abertura](#2-primeira-abertura)
3. [Jogar](#3-jogar)
4. [Revisar uma partida](#4-revisar-uma-partida)
5. [Analisar uma posição](#5-analisar-uma-posição)
6. [Resolver puzzles](#6-resolver-puzzles)
7. [Montar estudos](#7-montar-estudos)
8. [Procurar partidas](#8-procurar-partidas)
9. [Ver o perfil de um jogador](#9-ver-o-perfil-de-um-jogador)
10. [Ver o ranking mundial](#ver-o-ranking-mundial)
11. [Fazer um torneio](#fazer-um-torneio)
12. [Baixar a base de 6 peças](#10-baixar-a-base-de-6-peças)
13. [Atualizar](#11-atualizar)
14. [Atalhos do teclado](#atalhos-do-teclado)
15. [Se algo der errado](#se-algo-der-errado)

Você precisa de um computador com **Windows 10 ou 11 de 64 bits**. Não precisa ter senha de administrador.

---

## 1. Instalar

**Passo 1. Baixe o instalador.** Na [página de downloads](https://github.com/JefteHub/soberana/releases/latest), clique em `Soberana_0.9.5_x64-setup.exe`. É um arquivo só, com tudo dentro.

**Passo 2. Abra o arquivo.** Ele fica na sua pasta Downloads.

> **O Windows mostrou "O Windows protegeu o computador"?**
> Isso acontece porque o programa é novo e ainda não tem uma assinatura digital paga. Clique em **Mais informações** e depois em **Executar assim mesmo**. O código do programa é aberto: qualquer pessoa pode conferir.

**Passo 3. Clique em Próximo** até a instalação começar. Não precisa mudar nada.

![Tela inicial do instalador](../assets/instalar-1.png)

**Passo 4. Clique em Concluir.** Deixe marcada a opção de criar o atalho na área de trabalho. O programa abre em seguida.

---

### Prefere não instalar?

1. Na [página de downloads](https://github.com/JefteHub/soberana/releases/latest), baixe `Soberana_0.9.5_sem_instalar.zip`.
2. Clique no arquivo com o botão direito e escolha **Extrair tudo**. Não precisa de WinRAR.
3. Abra a pasta `Soberana` e dê dois cliques em `Soberana.exe`.

Não abra o programa de dentro do ZIP e não separe o `Soberana.exe` da pasta `engine`: ele precisa dela para pensar.

---

## 2. Primeira abertura

Na primeira vez, a Soberana mede a velocidade do seu computador e se ajusta sozinha. Isso leva alguns segundos. Enquanto isso, escolha a cor do tabuleiro e o nível.

![Primeira abertura](../assets/programa-inicio.png)

Depois, clique em **Jogar**, **Analisar** ou **Resolver puzzles**. Dá para mudar tudo mais tarde em **Ajustes**, o último ícone da barra da esquerda.

A barra da esquerda leva a cada parte do programa: Jogar, Analisar, Puzzles, Estudos, Busca avançada, Perfil de jogo, Informações e Ajustes. Pare o mouse em cima de um ícone para ver o nome.

---

## 3. Jogar

1. Abra **Jogar**.
2. Escolha o nível (de 1 a 8, ou **Força total**) e a sua cor.
3. Se quiser, ligue o relógio.
4. Clique em **Começar partida**.

Para mover, arraste a pedra ou clique nela e depois na casa. Durante a partida você pode pedir uma **Dica** ou **Voltar lance**. Use **Voltar lance** ou **Ctrl+Z** mesmo com o relógio ligado. A Soberana volta à sua última decisão e restaura o tempo anterior à jogada. Funciona também se a partida acabou de terminar.

No fim, clique em **Revisar partida** para ver onde o jogo foi decidido.

### Escolher a abertura ou a posição

Clique em **Personalizar**. Você pode obrigar o adversário a jogar uma abertura (escolhida por você ou sorteada), começar de uma posição montada por você e escolher o jeito dela de jogar.

### Assistir a um autojogo

Clique em **Autojogo**. Escolha quem joga de cada lado: a Soberana, em qualquer nível, ou um sósia. Você pode assistir devagar, pausar e fazer uma série de partidas.

### Jogar contra o sósia de um jogador

![Sósia](../desktop/ui/novidades/sosia.webp)

O sósia joga o que uma pessoa costuma jogar. Digite o seu apelido do Lidraughts, o de um amigo, escolha um dos 200 melhores do site (com filtro por país) ou um dos 36 mestres que já vêm no programa, 12 deles brasileiros. Você joga o que quiser. A cada lance seu, ele procura a posição nas partidas do jogador e responde com o que ele jogou ali. Se preferir, a Soberana escolhe o melhor entre os lances que ele costuma jogar. Nas posições novas, ele segue o estilo do jogador: se troca muito, se vai para o centro ou para a borda. Quando sai disso, continua a Soberana no nível que você escolheu, com os hábitos dele. Os sósias ficam salvos no seu computador.

---

## 4. Revisar uma partida

Na aba **Relatório**, clique em **Explicar** para acompanhar a sequência no tabuleiro. Você pode pausar, voltar e avançar. Clique em **Entendi** para voltar à partida sem alterar seus lances.

O livro aberto identifica lances teóricos de aberturas conhecidas ou sequências frequentes no banco de partidas. Abaixo da precisão, o desempenho estimado usa a escala do Lidraughts e aparece a partir de oito decisões de cada jogador. O erro médio no teste foi de 156 pontos.

![Revisão de uma partida](../assets/programa-revisao.png)

Para revisar uma partida sua jogada em outro lugar:

1. Copie a partida em formato PDN.
2. Abra **Analisar** e clique em **Colar partida ou posição**. Se a partida estiver num arquivo, use **Abrir PDN**.
3. Na guia **Relatório**, escolha a velocidade e comece a revisão.
4. Use **Próximo momento** para ir direto aos lances que decidiram, e **Tentar de novo** para achar o lance certo.

| Símbolo | Nome | O que quer dizer |
|:---:|---|---|
| !! | Brilhante | Faz um bom sacrifício em pelo menos três tempos de entrega ou permite um golpe e encontra um contragolpe difícil. Cada captura múltipla conta como um tempo |
| ! | Excelente | O único lance bom, ou o que aproveita o erro do adversário |
| ★ | Melhor lance | O lance que a engine escolheria |
| ✓ | Bom | Quase tão bom quanto o melhor |
| → | Forçado | Só havia esse lance |
| ?! | Imprecisão | Piora um pouco a posição |
| × | Chance perdida | O adversário errou e a resposta certa passou |
| ? | Erro | Piora bastante a posição |
| ?? | Erro grave | Entrega a vantagem ou a partida |

---

## 5. Analisar uma posição

Em **Analisar**, a Soberana mostra os melhores lances com setas no tabuleiro e a avaliação de cada um.

![Análise](../assets/programa-analise.png)

- A nota é do ponto de vista das brancas. **+1,00** indica cerca de 50% de vitória das brancas no modelo da Soberana. **−1,00** indica o mesmo para as pretas. A referência são partidas da própria Soberana com 20 mil nós por lance. A frequência real pode variar.
- A altura da barra mostra a vantagem. Passe o mouse sobre ela para ver as estimativas de vitória de cada lado e de empate. Na revisão, o empate vale meio ponto para calcular a perda de cada lance.
- Para corrigir uma jogada na análise, use **Ctrl+Z** ou o botão **Voltar lance**. A continuação original de uma partida importada fica preservada. Para cancelar uma captura em andamento, pressione **Esc**.
- **V** quer dizer vitória certa. **V5** é vitória em 5 lances. Só **V** quer dizer que a vitória é certa, mas a Soberana ainda não contou os lances.
- Em **Linhas**, escolha quantos lances ela compara. Três é o padrão. Com menos linhas, ela analisa mais fundo no mesmo tempo. O lance muito pior que o melhor aparece na lista, com a nota, mas sem seta.
- O número ao lado de cada nome é a quantidade de peças. Pare o mouse nele para ver quantas são pedras e quantas são damas.
- Para mandar a partida a alguém, clique em **Salvar GIF ou vídeo da partida**. No WhatsApp, use o vídeo. Para mostrar só um golpe, vá até o lance e marque **Só a partir do lance atual**.
- Para montar uma posição no tabuleiro, clique em **Montar posição**.

![Salvar em vídeo ou GIF](../assets/programa-video.png)

---

## 6. Resolver puzzles

São milhares de golpes tirados de partidas reais e conferidos pela engine. Escolha por tema, por tamanho ou pela abertura que você joga. Em **Coleção**, fique com os **Selecionados**, mais longos e variados, ou veja **Todos**.

![Temas de puzzles](../assets/programa-temas.png)

Ache o lance vencedor e siga até o fim da combinação. Travou? Use **Dica** ou **Ver solução**.

![Um puzzle](../assets/programa-puzzle.png)

---

## 7. Montar estudos

Estudos servem para guardar aulas, aberturas e finais. Cada estudo tem capítulos, e cada lance pode ter comentário, símbolo e desenhos.

![Um estudo](../assets/programa-estudo.png)

1. Abra **Estudos** e clique em **Novo estudo**.
2. Faça os lances no tabuleiro. Se você voltar e jogar outro lance, ele vira uma variação.
3. Escreva na guia **Comentário** e marque o lance na guia **Símbolos**.
4. Desenhe setas e círculos com o **botão direito** do mouse. Shift, Ctrl e Alt mudam a cor.
5. Na guia **Lição**, transforme o capítulo num exercício para o aluno resolver.

Para mandar o estudo a alguém, use a guia **Enviar**. A outra pessoa abre o arquivo em **Importar PDN**.

### Fazer um livro

![Livro](../desktop/ui/novidades/livro.webp)

Com o estudo aberto, transforme-o em livro. Escolha o modelo, a capa, as fontes, o papel e os diagramas, e veja as páginas na hora. Em **Escrever**, digite os textos com títulos, listas, diagramas e imagens. Salve em **PDF**, igual à prévia, ou em **Word**, para continuar editando.

---

## 8. Procurar partidas

A **Busca avançada** tem dezenas de milhares de partidas. Filtre por jogador, resultado, abertura, pontos, data e relógio, e clique numa partida para abrir. Também dá para filtrar por **capturas**: por exemplo, 4 peças tomadas em até 2 tempos. Em **Abertura e lances**, separe as partidas de começo sorteado e escolha um sorteio pelo número da tabela oficial.

![Busca avançada](../assets/programa-busca.png)

Também dá para trazer as suas partidas com **Importar PDN**.

### Buscar por posição

![Busca por posição](../desktop/ui/novidades/posicao.webp)

A posição fica no alto da **Busca avançada**. Clique em **Buscar esta** para usar a que está aberta na análise, ou em **Montar outra** para pôr as peças no tabuleiro. A lista mostra quem chegou àquela posição em qualquer ordem de lances, e cada partida abre direto nela.

Você também pode abrir a guia **Partidas** em **Analisar** e clicar em **Ver todas**.

Não quer ver uma partida ou um jogador? Clique na partida com o botão direito e escolha **Esconder ou excluir**.

---

## 9. Ver o perfil de um jogador

1. Abra **Perfil de jogo**.
2. Digite o apelido do Lidraughts e clique em **Ver perfil**. O programa baixa as partidas dessa pessoa.
3. Veja os resultados e as aberturas mais jogadas.
4. Em **Erros típicos**, mande a Soberana procurar os erros que mais se repetem.

![Perfil de jogo](../assets/programa-perfil.png)

O programa usa a internet aqui para buscar partidas novas. As que já baixou ficam guardadas no seu computador.

---

## Ver o ranking mundial

1. Abra **Ranking mundial**, o troféu na barra da esquerda.
2. Escolha homens ou mulheres e, se quiser, um país. A contagem começa no 1º lugar daquele país.
3. Clique num jogador para ver a página dele: posição, evolução do rating, resultados, aberturas e partidas.
4. Clique numa partida para analisar com a Soberana. **Comparar** mostra quantos pontos cada jogador deve fazer contra o outro.

![Página de um jogador](../desktop/ui/novidades/jogador.webp)

A lista é a oficial da federação internacional (IDF) para damas de 64 casas. Nem todos os jogadores têm partidas no programa. Muitas são de damas russas: nessas, os lances param onde a regra brasileira não permite.

---

## Fazer um torneio

![Torneio](../desktop/ui/novidades/chave.webp)

1. Abra **Torneios**, na barra da esquerda.
2. Escolha um modelo pronto ou clique em **Criar torneio**. Os modelos podem ser mudados antes de começar.
3. Escolha o formato: mata-mata, todos contra todos, grupos, suíço, duelo ou times.
4. Junte a Soberana, os sósias, você e outras pessoas. Nas partidas entre pessoas, você anota o resultado.
5. Clique em **Começar** e assista às partidas na mesa. Dá para pausar e continuar depois.

![Mesa](../desktop/ui/novidades/mesa.webp)

---

## 10. Baixar a base de 6 peças

Com a base, a Soberana sabe o resultado exato de qualquer final com até 6 peças. Ela é opcional: são 1,2 GB de download e 5,9 GB no disco.

1. Abra **Ajustes**. A base fica na parte **Base de finais**.
2. Confira o espaço livre. Se o disco estiver cheio, use **Mudar o disco**.
3. Clique em **Baixar**. Pode pausar e continuar depois.

![Ajustes](../assets/programa-ajustes.png)

---

## 11. Atualizar

**Se você tem a 0.4**, baixe o instalador da versão nova e abra. Ele atualiza a sua Soberana e mantém partidas, estudos e ajustes. Se usa o ZIP, extraia o novo e apague a pasta antiga.

**Da 0.5 em diante**, o programa avisa quando sai uma versão nova. Para ele atualizar sozinho, abra **Ajustes > Atualizações** e ligue a atualização automática. Ela nunca interrompe uma partida.

---

## Atalhos do teclado

| Tecla | O que faz |
|:---:|---|
| ← e → | Lance anterior e próximo lance |
| ↑ e ↓ | Começo e fim da partida |
| Espaço | Liga e pausa a engine |
| F | Gira o tabuleiro |
| S | Mostra ou esconde as setas |
| T | Mostra a ameaça do adversário |

## Se algo der errado

- **O antivírus bloqueou ou apagou um arquivo.** Abra o histórico do antivírus, restaure o arquivo e instale de novo.
- **A instalação pediu internet.** Isso pode acontecer se o Windows não tiver o WebView2, um componente gratuito da Microsoft. O instalador busca esse componente sozinho. Depois disso, o programa funciona sem internet.
- **A engine está lenta.** Feche outros programas. Em computadores antigos a Soberana usa uma versão compatível da engine, que joga igual, mas pensa mais devagar.
- **Outro problema?** [Conte aqui](https://github.com/JefteHub/soberana/issues) o que você fez e o que apareceu na tela. Uma foto ajuda muito.

Para remover o programa, abra **Configurações > Aplicativos** no Windows, procure Soberana e clique em **Desinstalar**.
