"""Abre a interface no navegador, sem a casca nativa, ligada a engine real. Serve para testar e tirar fotos.
from ponte import abre  ->  with abre() as (pagina, erros): ..."""
import contextlib, functools, http.server, os, subprocess, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

D = Path(__file__).resolve().parents[1]
JS = """(() => { const ouv = {}, fila = []; window.__fila = fila;
window.__TAURI__ = { core: { invoke: (c, a) => window.__falha?.[c] ? Promise.reject(window.__falha[c]) : window.__invoca(c, a || {}) }, event: { listen: async (n, f) => { ouv[n] = f; } } };
setInterval(async () => { if (!ouv.engine) return; for (const [c, l] of await window.__linhas()) ouv[c ? 'engine-fundo' : 'engine']?.({ payload: l }); }, 15); })()"""

EXTRA = {}  # comandos da casca que a prévia responde de verdade (Lidraughts); nos testes fica vazio


@contextlib.contextmanager
def abre(w=1280, h=820, inicio="", candidata=None, base=None, visivel=False):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.environ.get('SOB_UI') or str(D / 'ui')))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    E = D / 'engine'
    ps = [None, None]  # engine principal e a do trabalho em segundo plano
    linhas, trava, erros, enviado, fundo = [], threading.Lock(), [], [], []

    def le(filho, canal):
        for l in filho.stdout:
            with trava: linhas.append((canal, l.rstrip('\n')))

    def fecha(canal):
        if ps[canal]: ps[canal].kill(); ps[canal].wait(); ps[canal] = None

    def pega():
        with trava: r = linhas[:]; linhas.clear()
        return r

    def invoca(c, a):
        if c in EXTRA: return EXTRA[c](a)
        canal = a.get('canal', 0)
        if c == 'verifica_dados':
            arquivos = [E / 'soberana.snn3'] if a['rede'] else list((E / 'tb').glob('*.bin'))
            assert len(arquivos) == (1 if a['rede'] else 82) and all(x.stat().st_size for x in arquivos)
        if c == 'escolhe_base' and base:
            return base(6)[1]
        if c == 'engine_liga':
            fecha(canal)
            n = a['limite']
            pasta, aviso = E / ('tb' if n else 'sem-base'), ''
            if n > 4 and base:
                pasta, n, aviso = base(n)
            tres = a.get('versao') != 2 and (E / 's3/soberana.exe').is_file() and not candidata  # como o programa: Soberana 3 em engine/s3
            amb = {k: v for k, v in os.environ.items() if k != 'SOBERANA_NNUE_FILE'}
            if not tres: amb['SOBERANA_NNUE_FILE'] = str(E / 'soberana.snn3')
            p = ps[canal] = subprocess.Popen([candidata or E / ('s3/soberana.exe' if tres else 'soberana.exe')], cwd=E, stdin=subprocess.PIPE,
                                 stdout=subprocess.PIPE, text=True, bufsize=1,
                                 env={**amb, 'SOBERANA_TB_DIR': str(pasta), 'SOBERANA_TB_PIECES': str(n)})
            threading.Thread(target=le, args=(p, canal), daemon=True).start()
            return [24, p.pid, n, aviso]
        if c == 'engine_desliga': fecha(canal)
        if c == 'engine_envia': p = ps[canal]; (enviado if canal == 0 else fundo).append(a['texto']); p.stdin.write(a['texto'] + '\n'); p.stdin.flush()
        return None
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(channel='msedge', headless=not visivel, args=['--start-maximized'] if visivel else [])
            g = b.new_page(no_viewport=True) if visivel else b.new_page(viewport={'width': w, 'height': h})
            g.on('pageerror', lambda e: erros.append(str(e))); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and erros.append(m.text))
            g.expose_function('__invoca', invoca); g.expose_function('__linhas', pega); g.add_init_script(JS)
            if inicio: g.add_init_script(inicio)
            g.enviado = enviado; g.fundo = fundo
            g.goto(f'http://127.0.0.1:{s.server_port}/')
            yield g, erros
            b.close()
    finally:
        fecha(0); fecha(1)
        s.shutdown()
