"""Atualiza de verdade uma cópia do programa, com servidor e pasta de dados temporários. Nada do PC é alterado.
uso: python ferramentas/teste_atualizacao.py <pasta com o ZIP assinado>   (antes: cargo build e empacota.py)"""
import functools, hashlib, http.server, os, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).resolve().parents[1]
zip_ = next(Path(sys.argv[1]).glob('*_sem_instalar.zip'))
V = zip_.name.split('_')[1]
soma = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()


def espera(g, js, s=40):  # a página proíbe avaliar texto, e wait_for_function depende disso
    fim = time.monotonic() + s
    def vale():
        try: return g.evaluate(js)
        except Exception as e:
            if 'navigation' in str(e) or 'not defined' in str(e): return False  # página ainda abrindo
            raise
    while not vale():
        assert time.monotonic() < fim, 'não aconteceu: ' + js
        time.sleep(.2)


def abre(exe, env, dados):
    for p in dados.rglob('DevToolsActivePort'): p.unlink(missing_ok=True)
    return subprocess.Popen([exe], env=env, cwd=exe.parent)


def pagina(pw, dados):
    fim = time.monotonic() + 40
    while time.monotonic() < fim:
        p = next(dados.rglob('DevToolsActivePort'), None)
        try:
            if p and p.stat().st_size:
                n = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{int(p.read_text().splitlines()[0])}')
                g = n.contexts[0].pages[0]; espera(g, 'typeof motor!=="undefined"&&typeof atualiza!=="undefined"'); return g
        except Exception: pass
        time.sleep(.3)
    raise SystemExit('a janela não abriu')


def mata(pasta):  # só os processos abertos a partir da pasta do teste
    subprocess.run(['powershell', '-NoProfile', '-Command', f"Get-Process | Where-Object {{ $_.Path -like '{pasta}*' }} | Stop-Process -Force"])


with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    t = Path(t).resolve(); web, prog, dados = t / 'web', t / 'prog', t / 'dados'
    alvo = web / f'v{V}-windows'; alvo.mkdir(parents=True); dados.mkdir()
    for a in (zip_, Path(f'{zip_}.sig')): shutil.copy2(a, alvo)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(web))); threading.Thread(target=s.serve_forever, daemon=True).start()
    env = dict(os.environ, LOCALAPPDATA=str(dados), WEBVIEW2_USER_DATA_FOLDER=str(dados / 'web'), SOBERANA_VERSAO='0.0.1', SOBERANA_ATUALIZA_URL=f'http://127.0.0.1:{s.server_port}',
               WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0 --remote-debugging-address=127.0.0.1')
    def monta():
        shutil.rmtree(prog, ignore_errors=True); shutil.copytree(D / 'engine', prog / 'engine'); shutil.copy2(D / 'src-tauri/target/debug/soberana-desktop.exe', prog / 'Soberana.exe')
        (prog / 'engine/soberana-compat.exe').write_bytes(b'velho'); (prog / 'minha partida.pdn').write_text('minha'); return soma(prog / 'Soberana.exe')
    try:
        with sync_playwright() as pw:
            velho = monta(); p = abre(prog / 'Soberana.exe', env, dados); g = pagina(pw, dados)
            g.evaluate("localStorage.setItem('sob.teste','guardado')"); espera(g, 'motor.ligado')
            g.evaluate(f"document.querySelectorAll('dialog[open]').forEach(d=>d.close());atualiza.mostra({{v:'{V}',texto:'- Teste'}})")
            p_web = list(dados.rglob('DevToolsActivePort'))
            g.click('#nova-versao .forte'); p.wait(60)
            for x in p_web: x.exists() and time.time() - x.stat().st_mtime > 30 and x.unlink()
            time.sleep(6); assert soma(prog / 'Soberana.exe') != velho, 'o programa não foi trocado'
            assert (prog / 'engine/soberana-compat.exe').stat().st_size > 1e6 and (prog / 'minha partida.pdn').exists()
            g = pagina(pw, dados); espera(g, 'motor.ligado')
            assert g.evaluate("localStorage.getItem('sob.teste')") == 'guardado' and g.evaluate('VERSAO') == V
            time.sleep(9); assert not list(prog.glob('.atualizacao*')), 'sobraram restos'; assert len(list(prog.glob('*.exe'))) == 1
            print('botão: trocou, reabriu, dados guardados, uma Soberana só', flush=True); mata(prog); time.sleep(8)
            # Modo automático: baixa, fecha, e a abertura seguinte instala.
            velho = monta(); p = abre(prog / 'Soberana.exe', env, dados); g = pagina(pw, dados); g.evaluate(f"atualiza.baixa({{v:'{V}'}})"); assert soma(prog / 'Soberana.exe') == velho
            p2 = subprocess.Popen([prog / 'Soberana.exe'], env=env, cwd=prog); time.sleep(5)
            assert p.poll() is None, f'a primeira janela foi fechada durante o teste (código {p.poll()}); repita sem mexer nas janelas'
            assert soma(prog / 'Soberana.exe') == velho, 'instalou com outra janela aberta'
            mata(prog); time.sleep(3); p = abre(prog / 'Soberana.exe', env, dados); p.wait(40); time.sleep(5)
            assert soma(prog / 'Soberana.exe') != velho; g = pagina(pw, dados); assert g.evaluate('VERSAO') == V
            print('automático: instalou só na abertura seguinte, e não com outra janela aberta', flush=True); mata(prog); time.sleep(8)
            # Arquivo adulterado: recusa e continua na versão atual.
            z = alvo / zip_.name; b = bytearray(z.read_bytes()); b[1000] ^= 1; z.write_bytes(b)
            velho = monta(); p = abre(prog / 'Soberana.exe', env, dados); g = pagina(pw, dados)
            r = g.evaluate(f"motor.baixaVersao('{V}',()=>{{}}).then(()=>'aceitou',String)"); assert 'não confere' in r, r; assert soma(prog / 'Soberana.exe') == velho
            print('adulterado: recusado')
    finally: mata(t)
