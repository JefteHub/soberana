[Índice do guia](../GUIA.md)

# Analisar

**Nesta página:** [Entender a tela](#entender-a-tela) · [Voltar e avançar](#voltar-e-avançar) · [A coluna de ferramentas](#a-coluna-de-ferramentas) · [Abrir uma partida sua](#abrir-uma-partida-sua) · [Testar outro lance](#testar-outro-lance) · [Os três pontinhos embaixo do tabuleiro](#os-três-pontinhos-embaixo-do-tabuleiro) · [Desenhar no tabuleiro](#desenhar-no-tabuleiro) · [O que outros jogaram aqui](#o-que-outros-jogaram-aqui) · [Finais com poucas peças](#finais-com-poucas-peças) · [Salvar em vídeo ou GIF](#salvar-em-vídeo-ou-gif)

Aqui a Soberana mostra os melhores lances de qualquer posição. Clique em **Analisar**, o segundo ícone da barra da esquerda, e mova as peças dos dois lados.

## Entender a tela

![Tela de análise com cada parte numerada](../../assets/guia/analise.webp)

1. **Liga e pausa** a engine, o programa que calcula os lances. O atalho é a barra de **Espaço**. Ao lado fica a nota da posição.
2. **Barra de avaliação.** Mais branco quer dizer que as brancas estão melhor. Pare o mouse nela para ver a chance de vitória de cada lado e a de empate.
3. **Melhores lances**, do melhor para o pior, com a nota e a continuação. Clique num lance da continuação para ir até ele.
4. **Tempo por lance.** Mais tempo, análise mais funda. Em **infinita**, ela só para quando você mandar.
5. **Linhas.** Quantos lances ela compara. Com menos linhas, ela vai mais fundo no mesmo tempo.
6. **Lances da partida.** Clique num lance para ir até ele.
7. **Número de peças** de cada lado. Pare o mouse para ver quantas são pedras e quantas são damas.

### O que quer dizer a nota

| Nota | Quer dizer |
|:---:|---|
| **0,00** | Posição igual |
| **+1,00** | As brancas têm cerca de 50% de chance de ganhar |
| **−1,00** | O mesmo para as pretas |
| **V5** | Vitória certa em 5 lances |
| **V** | Vitória certa, ainda sem a conta dos lances |

A nota é sempre do ponto de vista das brancas. A porcentagem vem de partidas da Soberana contra ela mesma; entre pessoas, ela varia.

### As setas no tabuleiro

A seta azul é o melhor lance. As cinzas são as outras opções. Um lance muito pior que o melhor aparece na lista, mas sem seta.

## Voltar e avançar

<img src="../../assets/guia/navegacao.webp" width="514" alt="Botões de navegação numerados">

1. Início da partida (**↑**)
2. Lance anterior (**←**)
3. Próximo lance (**→**)
4. Fim da partida (**↓**)
5. Mostrar ou esconder as setas da engine (**S**)
6. Mostrar a ameaça do adversário (**T**)
7. Girar o tabuleiro (**F**)

## A coluna de ferramentas

Ela fica ao lado dos lances.

<table><tr><td valign="top">

<img src="../../assets/guia/ferramentas.webp" width="162" alt="Coluna de ferramentas numerada">

</td><td valign="top">

1. **Voltar lance** (Ctrl+Z)
2. **Abrir PDN**: abre um arquivo de partida
3. **Salvar PDN**: salva a partida num arquivo
4. **Guardar na busca**: a partida passa a aparecer na [Busca avançada](busca.md)
5. **Salvar GIF ou vídeo**
6. **Colar partida ou posição**
7. **Copiar posição (FEN)**
8. **[Montar posição](posicao.md)**: põe as peças onde você quiser
9. **Apagar deste lance em diante**
10. **Guardar em um [estudo](estudos.md)**
11. **Nova aba** (Ctrl+T)

</td></tr></table>

## Abrir uma partida sua

**Se ela está num site**, copie a partida em PDN, clique em **Colar partida ou posição** e cole o texto. Com a análise aberta, **Ctrl+V** também funciona.

<img src="../../assets/guia/colar.webp" width="448" alt="Janela para colar uma partida">

**Se ela está num arquivo**, clique em **Abrir PDN**.

## Testar outro lance

Volte até o lance e jogue outro no tabuleiro. Ele vira uma variante e a partida original continua guardada. Para organizar, clique no lance com o **botão direito**:

<img src="../../assets/guia/menu-lance.webp" width="428" alt="Menu do botão direito num lance">

Dali dá para copiar a linha, jogar daquela posição contra a Soberana ou apagar o resto. Numa variante, aparecem também **Promover variante** e **Transformar em linha principal**.

## Os três pontinhos embaixo do tabuleiro

<img src="../../assets/guia/mais.webp" width="273" alt="Menu dos três pontinhos">

Clique nos três pontinhos (**1**). As opções mais usadas estão ali, entre elas **Montar posição** e **Jogar daqui contra a Soberana**.

## Desenhar no tabuleiro

<img src="../../assets/guia/desenho.webp" width="560" alt="Setas e círculos desenhados">

Segure o **botão direito** e arraste para fazer uma seta. Clique com o botão direito numa casa para fazer um círculo. A tecla muda a cor:

| Tecla | Cor |
|:---:|---|
| nenhuma | Laranja |
| **Shift** | Rosa |
| **Ctrl** | Verde |
| **Alt** | Azul |

A borracha embaixo do tabuleiro apaga os desenhos.

## O que outros jogaram aqui

<img src="../../assets/guia/partidas.webp" width="482" alt="Guia Partidas">

1. Abra a guia **Partidas**.
2. **Ver todas** abre a lista completa na busca.
3. Cada linha é um lance que já jogaram, com o número de partidas e o resultado. Clique para jogar o lance.
4. **Partidas mais fortes.** Clique para abrir.

## Finais com poucas peças

<img src="../../assets/guia/finais.webp" width="498" alt="Tabela da base de finais">

Com poucas peças no tabuleiro, aparece uma tabela com o resultado exato de cada lance.

1. Filtre por lances que ganham, empatam ou perdem.
2. Clique num lance para jogar. O de estrela é o melhor.

A base de 4 peças já vem no programa. A de 6 é um [download à parte](ajustes.md#base-de-finais).

## Salvar em vídeo ou GIF

<img src="../../assets/guia/video.webp" width="448" alt="Janela de GIF ou vídeo">

Clique em **Salvar GIF ou vídeo**, escolha o ritmo e salve. **Para o WhatsApp, use o vídeo**, porque ele mostra GIF como foto parada. Para mostrar só um golpe, vá até o lance e marque **Só a partir do lance atual**.

---

← [Jogar](jogar.md) &nbsp;|&nbsp; [Índice do guia](../GUIA.md) &nbsp;|&nbsp; [Montar uma posição](posicao.md) →
