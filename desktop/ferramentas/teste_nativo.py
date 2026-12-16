"""Abre apenas o executável compilado, com um perfil WebView2 temporário."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[1]
exe = Path(sys.argv[1]) if len(sys.argv) > 1 else base / 'src-tauri/target/release/soberana-desktop.exe'
with tempfile.TemporaryDirectory(dir=base / 'fotos', ignore_cleanup_errors=True) as perfil:
    env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=perfil,
               WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0 --remote-debugging-address=127.0.0.1')
    processo = subprocess.Popen([exe], env=env, cwd=exe.parent)
    try:
        with sync_playwright() as pw:
            limite = time.monotonic() + 25
            porta = None
            while time.monotonic() < limite:
                porta = next(Path(perfil).rglob('DevToolsActivePort'), None)
                if porta and porta.stat().st_size:
                    break
                time.sleep(.2)
            assert porta, 'WebView2 não abriu a porta de teste'
            numero = int(porta.read_text().splitlines()[0])
            navegador = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{numero}')
            contexto = navegador.contexts[0]
            pagina = contexto.pages[0] if contexto.pages else contexto.wait_for_event('page')
            pagina.wait_for_selector('#boas.concluido, #causa:visible', timeout=30000)
            pagina.screenshot(path=base / 'fotos/nativo.png')
            assert pagina.is_visible('#boas.concluido'), pagina.inner_text('#causa')
            print(pagina.get_attribute('#etapa', 'title'), flush=True)
            pagina.evaluate('cfg.baseOferta=true')  # a oferta da base tem teste próprio
            pagina.click('[data-destino=analisar]')
            pagina.wait_for_selector('[data-pv]')
            assert pagina.evaluate("motor.ligado && cfg.threads<=8 && S.banco.length>=4000")
            assert pagina.evaluate("tab.setas.length>=1")
            pagina.screenshot(path=base / 'fotos/nativo-analise.png')
            pagina.click('#aprofundar')
            pagina.wait_for_function('S.vivo?.profunda && !!motor.atual')
            pagina.click('#aprofundar')
            pagina.wait_for_function('!motor.atual && !S.vivo')
            pagina.click('[data-aba=puzzles]')
            assert pagina.locator('.pares [data-tema]').count()>=48
            n = pagina.locator('.nomes-abertura [data-tema]').count(); print(n, 'aberturas,', pagina.evaluate('S.banco.length'), 'puzzles'); assert n >= 73
            pagina.screenshot(path=base / 'fotos/nativo-aberturas.png')
            pagina.evaluate("""() => {
                S.temas = false;
                cfg.tp = 'brilhante';
                return abrePuzzle(S.banco.find(z => z.g === 'gYqDn6To' && z.u === 'a5-b6'));
            }""")
            pagina.wait_for_function('podeJogar() && !tab.animando')
            assert pagina.evaluate("tab.virado && agora().txt === 'a5-b6'")
            pagina.screenshot(path=base / 'fotos/nativo-puzzle.png')
            pagina.click('[data-acao=p-dica]')
            pagina.click('[data-acao=p-dica]')
            assert pagina.evaluate("tab.setas[0].cam.length === 2 && tab.setas[0].motor")
            print('Teste nativo OK')
    finally:
        if processo.poll() is None:
            import ctypes
            from ctypes import wintypes
            user = ctypes.windll.user32

            @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
            def fechar(hwnd, _):
                pid = wintypes.DWORD()
                user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
                if pid.value == processo.pid:
                    user.PostMessageW(hwnd, 0x10, 0, 0)
                return True

            user.EnumWindows(fechar, 0)
            try:
                processo.wait(timeout=5)
            except subprocess.TimeoutExpired:
                processo.terminate()
                processo.wait()
            time.sleep(1)

