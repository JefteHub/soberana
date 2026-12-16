"""Monta GIFs pela interface e confere quadro a quadro com outro leitor. uso: python ferramentas/teste_gif.py <pasta de saída>  (precisa de Pillow)"""
import base64, sys, time
from io import BytesIO
from pathlib import Path
from PIL import Image
from ponte import abre
D = Path(sys.argv[1]); D.mkdir(parents=True, exist_ok=True)
BRINCADEIRA = '''[FEN "W:WKa3,Kc3,Ke3,Kg3,Kb2,Kd2,Kf2,Kh2,Kb8,Kd8,Kf8,Kh8:BKa1,Kc1,Ke1,Kg1,Ka7,Kc7,Ke7,Kg7,Kb6,Kd6,Kf6,Kh6"]

1. g3-h4 e1xg3 2. h2xe5 f6xd4xf2 3. h4xe1 c1xe3 4. h8xd4xf2 g1xc5 5. d8xh4 d6-h2 6. b8xd6xb4 b6-f2 7. e1xg3 h2xd6 8. b4xe7 h6-d2 9. c3xe1 a1xf6xd8 10. f8-e7 d8xf6 11. h4xe7 a7-d4 *'''
with abre(1280, 800) as (g, er):
    g.wait_for_selector('#boas.concluido', timeout=60000); g.click('[data-destino=analisar]'); g.evaluate("cfg.motorOn=false;motor.para()")
    g.click('[data-acao=gif]'); assert not g.evaluate("document.querySelector('#gif').open")  # sem lances, só avisa

    def confere(nome, passo=50):
        t = time.time(); g.click('[data-acao=gif]') if not g.evaluate("$('#gif').open") else None
        g.wait_for_function("!$('#gif-salva').disabled", timeout=60000); ms = round((time.time() - t) * 1000)
        b = base64.b64decode(g.evaluate("new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.readAsDataURL(gif.blob)})"))
        (D / f'{nome}.gif').write_bytes(b); im = Image.open(BytesIO(b)); assert im.size == (640, 728) and im.info.get('loop') == 0
        # Cada quadro lido pelo Pillow tem que ser igual ao desenho original, fora as cores aproximadas.
        n = g.evaluate("(()=>{const a=ctx().arv,l=caminho(ultimo(a.atual));window.C=gif.cenas(l,50);return C.length})()"); assert im.n_frames == n, (im.n_frames, n)
        pior = 0
        for i in range(0, n, max(1, n // 12)):
            im.seek(i); q = im.convert('RGB')
            for s in range(32):
                x, y = g.evaluate("([s,v])=>{const [r,c]=Regras.RC[s];return v?[7-c,7-r]:[c,r]}", [s, False]); v = g.evaluate("([i,s])=>C[i].pos.p[s]", [i, s])
                p = q.getpixel((x * 80 + 40 - 24, 44 + y * 80 + 40)); cor = (255, 255, 255) if v > 0 else (0, 0, 0) if v < 0 else None
                if cor: pior = max(pior, max(abs(a - b) for a, b in zip(p, cor)))
                else: assert p not in ((255, 255, 255), (0, 0, 0)), (i, s, p)
        assert pior < 6, pior
        print(nome, n, 'quadros', round(len(b) / 1024), 'KB', ms, 'ms', g.inner_text('#gif-info')); return n
    g.evaluate("t=>abreTexto(t)", BRINCADEIRA); g.evaluate("vai(S.a.arv.raiz)"); confere('brincadeira'); g.wait_for_timeout(500); g.screenshot(path=D / 'janela.png')
    assert g.is_disabled('#gif-daqui'); g.select_option('#gif-ritmo', '25'); g.wait_for_timeout(50); confere('brincadeira-rapido')
    g.evaluate("window.__falha={gif_salva:'x'}"); g.click('#gif-salva'); g.wait_for_timeout(300); assert g.evaluate("$('#gif').open"); g.evaluate("window.__falha={}"); g.keyboard.press('Escape')
    g.evaluate("abreBancoLocal().then(()=>{window.M=S.b.banco.filter(x=>!x.c[11]).sort((a,b)=>b.c.at(-1).length-a.c.at(-1).length);const x=S.b.banco.find(x=>!x.c[11]);const a=arvoreDe(x);a.atual=a.raiz;abreAnalise(a)})"); g.wait_for_timeout(1500)
    total = confere('partida'); g.keyboard.press('Escape')
    g.evaluate("vai(caminho(ultimo(S.a.arv.raiz))[10])"); g.click('[data-acao=gif]'); g.check('#gif-daqui'); g.wait_for_timeout(50); g.wait_for_function("!$('#gif-salva').disabled"); print('do lance atual:', g.inner_text('#gif-info'))
    g.keyboard.press('Escape'); g.evaluate("t=>abreTexto(t)", BRINCADEIRA); g.evaluate("vai(S.a.arv.raiz)"); g.click('[data-acao=gif]'); g.wait_for_function("!$('#gif-video').disabled"); g.screenshot(path=D / 'janela.png')
    g.evaluate("window.__V=null;motor.invoke=async(c,a)=>{if(c==='gif_salva')window.__V=a;return true}"); t = time.time(); g.click('#gif-video'); g.wait_for_function('__V', timeout=60000); v = g.evaluate('__V')
    (D / 'video.mp4').write_bytes(base64.b64decode(v['dados'])); print(v['nome'], round((D / 'video.mp4').stat().st_size / 1024), 'KB', round(time.time() - t, 1), 's')
    print('erros', er)
