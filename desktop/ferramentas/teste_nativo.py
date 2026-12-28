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
            def espera(condicao):
                # O aplicativo bloqueia eval. Repetir a consulta pelo lado do teste.
                for _ in range(200):
                    if pagina.evaluate(condicao):
                        return
                    pagina.wait_for_timeout(100)
                raise AssertionError(condicao)
            pagina.wait_for_selector('#boas.concluido, #causa:visible', timeout=30000)
            pagina.screenshot(path=base / 'fotos/nativo.png')
            assert pagina.is_visible('#boas.concluido'), pagina.inner_text('#causa')
            print(pagina.get_attribute('#etapa', 'title'), flush=True)
            pagina.evaluate('cfg.baseOferta=true')  # a oferta da base tem teste próprio
            pagina.click('[data-destino=analisar]')
            pagina.wait_for_selector('[data-pv]')
            assert pagina.evaluate("motor.ligado && cfg.threads<=8 && S.banco.length>=4000")
            assert pagina.evaluate("motor.nome") == 'Soberana 3', pagina.evaluate("motor.nome")
            assert pagina.evaluate("tab.setas.length>=1")
            pagina.screenshot(path=base / 'fotos/nativo-analise.png')
            pagina.click('#aprofundar')
            espera('S.vivo?.profunda && !!motor.atual')
            pagina.click('#aprofundar')
            espera('!motor.atual && !S.vivo')
            if '--primeiro-lance' in sys.argv or '--medir-anterior' in sys.argv:
                pagina.evaluate("""() => {
                    window.contextoInicial = audio;
                    const soltar = tab.sobe;
                    tab.sobe = function(e) {
                        const t = performance.now();
                        soltar.call(this,e);
                        window.custoSoltar = performance.now() - t;
                    };
                }""")
                def centro(casa):
                    return pagina.evaluate("""n => {
                        const b=tab.svg.getBoundingClientRect(), [x,y]=tab.xy(Regras.casa(n));
                        return [b.left+x*b.width/800,b.top+y*b.height/800];
                    }""",casa)
                pagina.mouse.move(*centro('c3'))
                pagina.mouse.down()
                pagina.mouse.move(*centro('d4'),steps=4)
                pagina.mouse.up()
                espera("agora().txt==='c3-d4' && audio?.state==='running'")
                print('Primeiro lance (ms), contexto reutilizado',pagina.evaluate('[custoSoltar,contextoInicial===audio]'),flush=True)
                if '--primeiro-lance' in sys.argv:
                    assert pagina.evaluate('contextoInicial===audio')
            pagina.click('[data-aba=puzzles]')
            assert pagina.locator('.pares [data-tema]').count()>=48
            n = pagina.locator('.nomes-abertura [data-tema]').count(); print(n, 'aberturas,', pagina.evaluate('S.banco.length'), 'puzzles'); assert n >= 73
            pagina.screenshot(path=base / 'fotos/nativo-aberturas.png')
            pagina.evaluate("""() => {
                S.temas = false;
                cfg.tp = 'brilhante';
                return abrePuzzle(S.banco.find(z => z.g === 'gYqDn6To' && z.u === 'a5-b6'));
            }""")
            espera('podeJogar() && !tab.animando')
            assert pagina.evaluate("tab.virado && agora().txt === 'a5-b6'")
            pagina.screenshot(path=base / 'fotos/nativo-puzzle.png')
            pagina.click('[data-acao=p-dica]')
            pagina.click('[data-acao=p-dica]')
            assert pagina.evaluate("tab.setas[0].cam.length === 2 && tab.setas[0].motor")
            # usa a internet: a política de segurança do programa precisa liberar o arquivo da versão atual
            assert pagina.evaluate("fetch('https://raw.githubusercontent.com/JefteHub/soberana/main/desktop/ui/novidades/novidades.json').then(r=>r.json()).then(d=>!!d.versao)")
            pagina.evaluate("cfg.revisao=300; revisa(lePdn('1. c3-b4'))")
            espera('S.a.resumo && !S.rev')
            pagina.evaluate('vai(S.a.resumo.L[1],{livre:true})')
            assert pagina.evaluate("!agora().rv.ruim && typeof WDL.posicao==='function'")
            pagina.screenshot(path=base / 'fotos/nativo-relatorio.png')
            pagina.evaluate("cfg.cronometro=true; cfg.minutos=1; cfg.incremento=2; cfg.nivel=0; cfg.cor='b'; troca('jogar'); comeca()")
            pagina.evaluate("lanceHumano(Regras.acha(agora().pos,'c3-d4'),true)")
            espera('podeJogar() && !!S.j.relogio.desde')
            pagina.click('[data-acao=desfaz]')
            assert pagina.evaluate('!agora().pai && !S.j.pensando && restante(S.j,1)===60000 && restante(S.j,-1)===60000')
            # partes que dependem da política de segurança do programa: trabalhadores em segundo plano, fotos e imagem no livro
            barrados = []; pagina.on('console', lambda m: barrados.append(m.text) if 'Content Security' in m.text else None)
            pagina.evaluate("S.j=null; troca('torneios')"); pagina.wait_for_selector('.tn-modelos')
            assert pagina.evaluate("[...document.querySelectorAll('#pagina img')].every(i=>i.complete&&i.naturalWidth)")
            pagina.wait_for_timeout(500); pagina.screenshot(path=base / 'fotos/nativo-torneios.png')
            pagina.evaluate("troca('analisar'); carregaBusca().then(()=>posicoes.prepara())"); espera('posicoes.pronto()')
            pagina.evaluate("(async()=>{const c=document.createElement('canvas');c.width=c.height=40;const b=await new Promise(o=>c.toBlob(o,'image/jpeg'));const i=new Image();i.src=urlFoto(await fotoMenor(b));await i.decode();window.imagemLivro=i.naturalWidth})()")
            espera('window.imagemLivro===40')
            assert pagina.evaluate("document.querySelectorAll('.conta-pecas').length") == 2 and not barrados, barrados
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

