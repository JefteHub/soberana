"""Baixa a base de finais de verdade, de um servidor local, para uma pasta temporária. uso: python ferramentas/teste_baixa_base.py <pasta dos pacotes>  (antes: cargo build)"""
import http.server, os, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent))
D = Path(__file__).resolve().parents[1]; PAC = Path(sys.argv[1]); pedidos, lento = [], [True]


class S(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        a = PAC / self.path.strip('/'); r = self.headers.get('Range'); de = int(r[6:-1]) if r else 0; pedidos.append((a.name, de)); n = a.stat().st_size
        self.send_response(206 if r else 200); self.send_header('Content-Length', str(n - de)); self.end_headers()
        with a.open('rb') as f:
            f.seek(de)
            try:
                while b := f.read(1 << 20):
                    self.wfile.write(b)
                    if lento[0]: time.sleep(.05)
            except OSError: pass


def espera(g, js, s=40):
    fim = time.monotonic() + s
    def vale():
        try: return g.evaluate(js)
        except Exception as e:
            if 'navigation' in str(e) or 'not defined' in str(e): return False  # página ainda abrindo
            raise
    while not vale():
        assert time.monotonic() < fim, 'não aconteceu: ' + js + ' | ' + g.evaluate("document.querySelector('#aj-base').innerText+' | '+document.querySelector('#aviso').innerText")
        time.sleep(.2)


with tempfile.TemporaryDirectory(ignore_cleanup_errors=True, dir=D / 'fotos') as t:
    t = Path(t); prog = t / 'prog'; shutil.copytree(D / 'engine', prog / 'engine'); shutil.copy2(D / 'src-tauri/target/debug/soberana-desktop.exe', prog / 'Soberana.exe')
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=s.serve_forever, daemon=True).start()
    env = dict(os.environ, LOCALAPPDATA=str(t / 'dados'), SOBERANA_DADOS=str(t / 'dados'), WEBVIEW2_USER_DATA_FOLDER=str(t / 'web'), SOBERANA_BASE_URL=f'http://127.0.0.1:{s.server_port}',
               WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0 --remote-debugging-address=127.0.0.1')
    (t / 'dados').mkdir(); p = subprocess.Popen([prog / 'Soberana.exe'], env=env, cwd=prog)
    try:
        with sync_playwright() as pw:
            while not ((a := next((t / 'web').rglob('DevToolsActivePort'), None)) and a.stat().st_size): time.sleep(.3)
            g = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{int(a.read_text().splitlines()[0])}').contexts[0].pages[0]
            espera(g, 'typeof baseFinais!=="undefined"&&motor.ligado'); g.evaluate("boas.open&&boas.close()")
            espera(g, "document.querySelector('#nova-versao').open"); g.screenshot(path=D / 'fotos/base-oferta.png'); print(g.inner_text('#nova-versao')); g.click('#nova-versao .forte')
            time.sleep(4); g.screenshot(path=D / 'fotos/base-baixando.png'); print(g.inner_text('#base-baixa'))
            g.click('#bb-para'); espera(g, '!baseFinais.rodando'); print(g.inner_text('#base-baixa')); g.screenshot(path=D / 'fotos/base-parada.png'); assert g.evaluate('motor.base.pieces') == 4
            g.evaluate("$('#ajustes').close()"); lento[0] = False; t0 = time.time(); g.evaluate("$('#abre-ajustes').click()"); g.click('#bb-vai'); fim = time.time() + 20
            while len(pedidos) < 2 and time.time() < fim: time.sleep(.2)
            assert len(pedidos) > 1 and pedidos[1][1] > 0, pedidos  # continuou de onde parou
            g.evaluate("$('#ajustes').close()"); espera(g, '!baseFinais.rodando', 500); print('terminou em', round(time.time() - t0), 's', pedidos, g.evaluate('baseFinais.erro'))
            espera(g, 'motor.ligado&&motor.base?.pieces===6', 30); print('base ativa:', g.evaluate('[cfg.baseLimite,motor.base.pieces]'))
            l = list((t / 'dados/base').iterdir()); assert len(l) == 244 and all(x.suffix == '.bin' for x in l), len(l); print('arquivos', len(l), round(sum(x.stat().st_size for x in l) / 1e9, 2), 'GB')
            g.reload(); espera(g, 'typeof baseFinais!=="undefined"&&motor.ligado&&motor.base?.pieces===6'); print('continua ativa depois de reabrir')
    finally: p.terminate(); p.wait(); time.sleep(1)
