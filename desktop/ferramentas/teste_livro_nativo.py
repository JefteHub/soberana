"""Programa compilado: cria um sósia, monta um livro e salva em PDF e Word pela janela do Windows. Abre janelas.
uso: python ferramentas/teste_livro_nativo.py [executável]"""
import ctypes as C
import ctypes.wintypes as W
import os, subprocess, sys, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[1]
exe = Path(sys.argv[1]) if len(sys.argv) > 1 else base / 'src-tauri/target/release/soberana-desktop.exe'
u = C.WinDLL('user32')
u.SendMessageW.argtypes = [W.HWND, W.UINT, W.WPARAM, C.c_void_p]
TIPO = C.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)


def janelas(pai=None):
    l = []
    f = TIPO(lambda h, _: l.append(h) or True)
    u.EnumChildWindows(pai, f, 0) if pai else u.EnumWindows(f, 0)
    return l


def classe(h):
    b = C.create_unicode_buffer(64)
    u.GetClassNameW(h, b, 64)
    return b.value


def salva_como(pid, destino):
    """Escreve o nome na janela Salvar como e confirma."""
    fim = time.monotonic() + 40
    while time.monotonic() < fim:
        for h in janelas():
            d = W.DWORD()
            u.GetWindowThreadProcessId(h, C.byref(d))
            if d.value == pid and classe(h) == '#32770' and u.IsWindowVisible(h):
                campo = next((x for x in janelas(h) if classe(x) == 'Edit'), None)
                if campo:
                    time.sleep(1)
                    u.SendMessageW(campo, 0x0C, 0, C.cast(C.c_wchar_p(str(destino)), C.c_void_p))
                    time.sleep(.3)
                    u.PostMessageW(u.GetDlgItem(h, 1), 0xF5, 0, 0)
                    return
        time.sleep(.2)


with tempfile.TemporaryDirectory(dir=base / 'fotos', ignore_cleanup_errors=True) as pasta:
    p = Path(pasta)
    env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=str(p / 'perfil'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0 --remote-debugging-address=127.0.0.1')
    app = subprocess.Popen([exe], env=env, cwd=exe.parent)
    try:
        with sync_playwright() as pw:
            for _ in range(150):
                porta = next(p.rglob('DevToolsActivePort'), None)
                if porta and porta.stat().st_size:
                    break
                time.sleep(.2)
            ctx = pw.chromium.connect_over_cdp('http://127.0.0.1:' + porta.read_text().splitlines()[0]).contexts[0]
            g = ctx.pages[0] if ctx.pages else ctx.wait_for_event('page')
            g.wait_for_selector('#boas.concluido, #causa:visible', timeout=30000)
            g.evaluate('cfg.baseOferta=true')
            g.click('[data-destino=analisar]')
            r = g.evaluate("sosias.listaMestres().then(l=>criaSosia({nome:l[0].nome,mestre:l[0]})).then(()=>[sosias.erro,sosiaAtivo()?.jogos])")
            print('sósia', r, flush=True)
            assert not r[0] and r[1] > 100
            g.evaluate("""async () => {
                const x = sosias.mestres[0].jogos[0], a = arvore(); let n = a.raiz; for (const m of decodifica('', x.s).lances) n = joga(n, m);
                const e = novoEstudo({ nome: 'Livro de teste', caps: [novoCap({ nome: 'Um', texto: 'Olá, *mundo*.', pdn: pdn(a) })] }); S.e.lista.push(e); await salvaEstudo(e); abreEstudo(e); abreEditora(e);
            }""")
            for acao, ext, cabeca in (('pdf', '.pdf', b'%PDF'), ('word', '.docx', b'PK')):
                destino = p / ('livro' + ext)
                t = threading.Thread(target=salva_como, args=(app.pid, destino))
                t.start()
                g.evaluate("a => { window.__fim = null; acaoEditora(a).then(() => { window.__fim = $('#ed-info').textContent }); }", acao)
                for _ in range(400):
                    if g.evaluate('window.__fim'):
                        break
                    g.wait_for_timeout(100)
                t.join()
                print(acao, g.evaluate('window.__fim'), destino.stat().st_size if destino.exists() else 'sem arquivo', flush=True)
                assert destino.read_bytes().startswith(cabeca)
            from pypdfium2 import PdfDocument
            d = PdfDocument(p / 'livro.pdf')
            n = g.evaluate('ED.R.total')
            print('páginas', len(d), n, [round(v / 72 * 25.4) for v in d[0].get_size()], d[len(d) - 1].get_textpage().get_text_range()[:60].encode('ascii', 'replace'))
            assert len(d) == n
            d[min(3, n - 1)].render(scale=1.5).to_pil().save(base / 'fotos/livro-nativo.png')
            d.close()
            g.wait_for_timeout(300)
            g.screenshot(path=base / 'fotos/editora-nativa.png')
            print('Livro nativo OK')
    finally:
        if app.poll() is None:
            app.terminate()
            app.wait()
        time.sleep(1)
