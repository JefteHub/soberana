"""Abre a interface no navegador, sem a casca nativa, ligada a engine real. Serve para testar e tirar fotos.
from ponte import abre  ->  with abre() as (pagina, erros): ..."""
import contextlib, functools, http.server, os, subprocess, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

D = Path(__file__).resolve().parents[1]
JS = """(() => { const ouv = {}, fila = []; window.__fila = fila;
window.__TAURI__ = { core: { invoke: (c, a) => window.__falha?.[c] ? Promise.reject(window.__falha[c]) : window.__invoca(c, a || {}) }, event: { listen: async (n, f) => { ouv[n] = f; } } };
setInterval(async () => { if (!ouv.engine) return; for (const l of await window.__linhas()) ouv.engine({ payload: l }); }, 15); })()"""


@contextlib.contextmanager
def abre(w=1280, h=820, inicio=""):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(D / 'ui')))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    E = D / 'engine'
    p = subprocess.Popen([E / 'soberana.exe'], cwd=E, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1,
                         env={**os.environ, 'SOBERANA_NNUE_FILE': str(E / 'soberana.snn3'), 'SOBERANA_TB_DIR': str(E / 'tb')})
    linhas, trava, erros, enviado = [], threading.Lock(), [], []

    def le():
        for l in p.stdout:
            with trava: linhas.append(l.rstrip('\n'))
    threading.Thread(target=le, daemon=True).start()

    def pega():
        with trava: r = linhas[:]; linhas.clear()
        return r

    def invoca(c, a):
        if c == 'verifica_dados':
            arquivos = [E / 'soberana.snn3'] if a['rede'] else list((E / 'tb').glob('*.bin'))
            assert len(arquivos) == (1 if a['rede'] else 82) and all(x.stat().st_size for x in arquivos)
        if c == 'engine_liga': return 24
        if c == 'engine_envia': enviado.append(a['texto']); p.stdin.write(a['texto'] + '\n'); p.stdin.flush()
        return None
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(channel='msedge'); g = b.new_page(viewport={'width': w, 'height': h})
            g.on('pageerror', lambda e: erros.append(str(e))); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and erros.append(m.text))
            g.expose_function('__invoca', invoca); g.expose_function('__linhas', pega); g.add_init_script(JS)
            if inicio: g.add_init_script(inicio)
            g.enviado = enviado
            g.goto(f'http://127.0.0.1:{s.server_port}/')
            yield g, erros
            b.close()
    finally:
        p.kill(); s.shutdown()
