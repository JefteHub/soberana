"""Verifica o mesmo puzzle em janelas de tamanhos diferentes."""
from ponte import abre

with abre(inicio="localStorage.setItem('sob.boas','true')") as (g, erros):
    g.wait_for_function("motor.ligado")
    g.evaluate("troca('puzzles'); S.temas=false; cfg.tp='brilhante'; abrePuzzle(S.banco.find(z=>z.g==='gYqDn6To'&&z.u==='a5-b6'))")
    for w,h in [(1920,1006),(1280,820),(960,640),(1481,1080)]:
        g.set_viewport_size({'width':w,'height':h})

        g.wait_for_timeout(120)
        g.screenshot(path=f'fotos/puzzle-{w}.png')
        excesso = g.evaluate("""[...document.querySelectorAll('#origem, .direita, .botoes, .lances, .cab-lances, .tarefa-puzzle')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)""")
        assert g.evaluate("""() => {
            const a=document.querySelector('.aqui').getBoundingClientRect(), r=document.querySelector('.cresce').getBoundingClientRect();
            return a.top >= r.top - 1 && a.bottom <= r.bottom + 1;
        }"""), w
        assert not excesso, (w, excesso)
        assert g.evaluate("parseFloat(getComputedStyle(document.querySelector('.lances a')).fontSize)>=16")
    assert not erros, erros
