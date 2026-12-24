"""Monta o ZIP que funciona sem instalar. Rode depois do build. uso: python ferramentas/empacota.py <pasta de saída>"""
import os, shutil, subprocess, sys, zipfile
from pathlib import Path
D = Path(__file__).resolve().parents[1]; V = '0.9.1'
release = Path(os.environ.get('CARGO_TARGET_DIR', D / 'src-tauri/target')) / 'release'
LEIA = """SOBERANA - DAMAS BRASILEIRAS

COMO USAR
1. Clique no arquivo ZIP com o botão direito e escolha "Extrair tudo".
2. Abra a pasta Soberana que apareceu.
3. Dê dois cliques em Soberana.exe.

Não abra o programa de dentro do ZIP e não tire o Soberana.exe de perto da pasta "engine".
Para ter um atalho: botão direito em Soberana.exe > Enviar para > Área de trabalho.

O WINDOWS MOSTROU UM AVISO?
Clique em "Mais informações" e depois em "Executar assim mesmo".
O aviso aparece porque o programa é novo e não tem assinatura digital paga.

O PROGRAMA NÃO ABRIU?
Precisa de Windows 10 ou 11 de 64 bits. Se mesmo assim não abrir, instale o WebView2, da Microsoft (grátis):
https://go.microsoft.com/fwlink/p/?LinkId=2124703
Ou use o instalador, que cuida disso sozinho.

GUIA COM FOTOS
https://github.com/JefteHub/soberana/blob/main/docs/GUIA.md

PROBLEMAS E SUGESTÕES
https://github.com/JefteHub/soberana/issues

Software livre e gratuito, licença GPL 3.0 (veja LICENCA.txt).
"""
sai = Path(sys.argv[1]) / f'Soberana_{V}_sem_instalar.zip'
with zipfile.ZipFile(sai, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.write(release / 'soberana-desktop.exe', 'Soberana/Soberana.exe')
    z.writestr('Soberana/LEIA-ME.txt', ('\ufeff' + LEIA).replace('\n', '\r\n').encode('utf8'))
    z.write(Path(sys.argv[2]) if len(sys.argv) > 2 else D / 'LICENCA.txt', 'Soberana/LICENCA.txt')
    for a in sorted((D / 'engine').rglob('*')):
        if a.is_file(): z.write(a, 'Soberana/engine/' + a.relative_to(D / 'engine').as_posix())
print(sai, round(sai.stat().st_size / 1e6, 1), 'MB')
# Copia o instalador para a mesma pasta e assina os dois. Sem a assinatura (.sig), a atualização automática recusa o arquivo.
# A chave fica fora do projeto e nunca vai para o GitHub. Publique os quatro arquivos na versão v<número>-windows.
ins = sai.with_name(f'Soberana_{V}_x64-setup.exe')
shutil.copy2(release / 'bundle/nsis' / ins.name, ins)
chave = Path(os.environ.get('SOBERANA_CHAVE', Path.home() / 'SoberanaData/chave_atualizacao/soberana.key'))
cli = ['node', os.environ['TAURI_CLI_JS']] if os.environ.get('TAURI_CLI_JS') else ['npx.cmd', '--yes', '@tauri-apps/cli@2']
for a in (sai, ins):
    r = subprocess.run([*cli, 'signer', 'sign', '-f', str(chave), '-p', '', str(a)], capture_output=True, text=True)
    assert r.returncode == 0 and Path(f'{a}.sig').exists(), 'não assinou ' + a.name
    print('assinado', a.name, round(a.stat().st_size / 1e6, 1), 'MB')
