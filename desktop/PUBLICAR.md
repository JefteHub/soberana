# Atualizações da Soberana para Windows

## Para JefteHub

- Com o pacote preparado, dê dois cliques em **PUBLICAR.bat**. Confira versão, conta e notas. Digite **S** para publicar. Enter cancela.
- Use **ENTRAR-GITHUB.bat** na primeira vez ou quando o GitHub pedir uma nova autorização. Escolha **JefteHub** no navegador. O Git Credential Manager guarda o acesso no Windows. Não envie credenciais à IA.
- Para verificar o pacote sem rede, rode `py -3.11 -B ferramentas/publicar.py --conferir` na pasta desktop.
- Se a conexão cair, repita a publicação com o mesmo pacote. O programa confere os hashes dos anexos antes de aproveitar um rascunho. Se houver arquivo diferente ou incompleto, confira o rascunho manualmente. Nunca sobrescreva uma versão publicada.

## Para quem prepara a versão, inclusive assistentes

Execute os comandos em desktop. O projeto de trabalho usa Git for Windows com Git Credential Manager, Python 3.11, Node, Rust e Tauri 2. Não instale programas automaticamente.

1. Confira a última tag pública de Windows. Atualize a versão em ui/atualizacoes.js, src-tauri/tauri.conf.json, src-tauri/Cargo.toml, entrada soberana-desktop em Cargo.lock e ferramentas/empacota.py. Mantenha o identifier. Não altere a engine por conta própria.
2. Rode os testes da alteração, confira as imagens e execute `py -3.11 -B ferramentas/teste_publicar.py`. Gere o NSIS com o Tauri CLI 2 já disponível, `tauri build --bundles nsis --ci -- --locked`. Se usar CARGO_TARGET_DIR, mantenha o mesmo valor absoluto até o fim. Teste o executável com `py -3.11 -B ferramentas/teste_nativo.py` passando o caminho absoluto se o destino for alternativo.
3. Crie na pasta pessoal SoberanaData/app_X.Y.Z. Rode `py -3.11 -B ferramentas/empacota.py PASTA`. A variável TAURI_CLI_JS pode apontar para tauri.js já instalado. A assinatura usa a chave local existente fora do projeto. Não leia, exiba, copie ou envie a chave. Escreva NOTAS_X.Y.Z.md em UTF-8 nessa pasta com os dois nomes de download, novidades e links úteis. Entregue também as notas na conversa.
4. Ao lado da raiz do projeto crie soberana-envio-X.Y.Z com somente os arquivos públicos novos ou alterados, mantendo os caminhos desktop/, README.md e docs/GUIA.md. Quando a engine mudar, inclua também o código dela em src/, os scripts de compilação em scripts/, a rede publicada em nets/ (formato SNN, até 20 MB) e os testes em docs/. A GPL exige o código da engine que vai no programa. Confira a main antes de preparar. Revise a lista e o conteúdo. Nunca copie o workspace inteiro, dados pessoais, fotos de teste, credenciais, redes de treino que não vão no programa ou arquivos locais de partidas. Exclusões e mudanças fora da lista permitida exigem revisão separada.
5. Rode `py -3.11 -B ferramentas/publicar.py --preparar`. Isso verifica o ZIP, o instalador, ambas as assinaturas com o verificador Rust e os arquivos da interface. Salva um manifesto local em fotos. Não publica. Rode `py -3.11 -B ferramentas/publicar.py --conferir` para testar o manifesto sem rede.
6. Somente se o usuário autorizou o lançamento desta versão e os testes passaram, rode `py -3.11 -B ferramentas/publicar.py --ia X.Y.Z`. O comando publica sem diálogo usando a identidade GitHub verificada de JefteHub. Sem autorização, entregue o pacote preparado para PUBLICAR.bat. Não use git push, commits diretos ou contas do editor.
7. Confira no GitHub a tag vX.Y.Z-windows, os quatro anexos e a autoria. O usuário atualiza a própria cópia. Não execute o instalador.

O publicador só envia os arquivos revisados e usa a API de commits do GitHub com controle da revisão da main. Se houver divergência, compare novamente antes de preparar outro manifesto. O login do navegador pode exigir reconfirmação se a autorização expirar.
