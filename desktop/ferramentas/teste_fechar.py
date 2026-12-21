"""O X da janela real pede confirmação. Usa o executável compilado com um perfil temporário."""
import ctypes, os, subprocess, tempfile, time
from ctypes import wintypes
from pathlib import Path
from playwright.sync_api import sync_playwright
base = Path(__file__).resolve().parents[1]
exe = base / 'src-tauri/target/release/soberana-desktop.exe'
u = ctypes.windll.user32


def clica_x(pid):
    achadas = []
    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def ve(h, _):
        p = wintypes.DWORD(); u.GetWindowThreadProcessId(h, ctypes.byref(p))
        if p.value == pid and u.IsWindowVisible(h) and u.GetWindowTextLengthW(h): achadas.append(h)
        return True
    u.EnumWindows(ve, 0); assert achadas, 'janela não encontrada'
    u.PostMessageW(wintypes.HWND(achadas[0]), 0x0112, 0xF060, 0)  # SC_CLOSE, o mesmo do botão X


with tempfile.TemporaryDirectory(dir=base / 'fotos', ignore_cleanup_errors=True) as perfil:
    env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=perfil,
               WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0 --remote-debugging-address=127.0.0.1')
    p = subprocess.Popen([exe], env=env, cwd=exe.parent)
    try:
        with sync_playwright() as pw:
            porta, fim = None, time.monotonic() + 25
            while time.monotonic() < fim and not (porta and porta.stat().st_size):
                porta = next(Path(perfil).rglob('DevToolsActivePort'), None); time.sleep(.2)
            c = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{porta.read_text().splitlines()[0]}').contexts[0]
            g = c.pages[0] if c.pages else c.wait_for_event('page')
            g.wait_for_selector('#boas.concluido', timeout=30000)
            g.click('[data-destino=analisar]'); g.wait_for_timeout(800)
            assert g.evaluate("[...document.fonts].filter(f=>f.status==='loaded').length") == 2, 'fontes bloqueadas'
            clica_x(p.pid); g.wait_for_selector('#sair[open]', timeout=5000)
            assert p.poll() is None; g.screenshot(path=base / 'fotos/v064/fechar-nativo.png')
            g.click('#sair button:not(.forte)'); g.wait_for_timeout(500)
            assert p.poll() is None and not g.locator('#sair[open]').count()
            clica_x(p.pid); g.wait_for_selector('#sair[open]', timeout=5000)
            try: g.click('#sair .forte', timeout=3000)
            except Exception: pass
            assert p.wait(10) == 0
            print('X da janela: OK')
    finally:
        if p.poll() is None: p.kill()
