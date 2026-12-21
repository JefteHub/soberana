"""Capturas da preparação da partida no perfil temporário da ponte."""
from ponte import abre, D

with abre(inicio="""localStorage.setItem('sob.boas','true');
localStorage.setItem('sob.cfg','{"baseOferta":true,"threads":2}');""") as (g, erros):
    g.set_default_timeout(9000); g.wait_for_function('motor.ligado')
    g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(400); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    g.evaluate("troca('jogar')")
    def foto(nome, w=1280, h=820):
        g.set_viewport_size(dict(width=w, height=h))
        g.wait_for_timeout(400)
        assert g.evaluate("$('#painel').scrollWidth <= $('#painel').clientWidth")
        assert g.evaluate("$('.partida-nova .forte').getBoundingClientRect().bottom <= $('#painel').getBoundingClientRect().bottom"), nome
        g.screenshot(path=D / 'fotos/jogar-v2' / (nome + '.png'))

    foto('jogar')
    g.click('[data-nivel="8"]')
    g.click('[data-cor=p]')
    g.check('#cronometro')
    g.click('[data-ritmo-jogo="3,2"]')
    assert g.evaluate("cfg.minutos===3 && cfg.incremento===2")
    g.check('#com-setas')
    foto('relogio')
    g.fill('#minutos', '15')
    g.fill('#incremento', '10')
    assert g.evaluate("!$('.tempo-jogo [aria-pressed=true]') && cfg.minutos===15 && cfg.incremento===10")
    g.click('[data-comeco=t]')
    foto('compacto-relogio', 960, 640)
    foto('notebook', 1366, 768)
    foto('estreito', 960, 820)
    g.uncheck('#cronometro')
    g.click('[data-nivel="5"]')
    g.click('[data-cor=s]')
    g.click('[data-comeco=n]')
    foto('compacto', 960, 640)
    g.evaluate("""dado('partidas',['Vitória','Empate','Derrota'].map((r,i)=>({r,eu:i===1?-1:1,n:4+i,d:'20/12/2026',t:['[TimeControl "60+0"] ','[TimeControl "180+2"] ',''][i]+'1. c3-d4'})).concat([
        {r:'Vitória',eu:1,n:'Força total',d:'20/12/2026',t:'[TimeControl "600+5"] 1. c3-d4'},
        {r:'Derrota',eu:-1,n:'DXP · Uma engine de nome comprido',dxp:true,d:'20/12/2026',t:'[TimeControl "7200+0"] 1. c3-d4'}]));pinta()""")
    assert g.evaluate("[...$$('.historico .lp-ritmo')].map(x=>x.title+x.innerText.trim()).join('|')") == 'Bala1 min|Blitz3 + 2|Sem relógio|Rápida10 + 5|Clássica120 min'
    assert g.evaluate("[...$$('.historico .lp-fim')].map(x=>x.classList[1]).join()") == 'ganhou,empatou,perdeu,ganhou,perdeu'
    foto('historico', 1920, 1080)
    g.set_viewport_size(dict(width=960, height=640)); g.wait_for_timeout(300); g.evaluate("$('.historico').scrollIntoView()")
    assert g.evaluate("$('#painel').scrollWidth <= $('#painel').clientWidth")
    g.screenshot(path=D / 'fotos/jogar-v2/historico-960.png'); g.evaluate("$('#painel').scrollTop=0")
    g.click('[data-acao=dxp]')
    g.click('[data-acao=nova]')
    g.click('[data-cor=b]')
    g.click('[data-acao=comeca]')
    assert g.evaluate("S.j.eu===1 && S.j.nivel===5 && S.j.ajuda")
    g.wait_for_timeout(500); assert g.locator('.jogo-atual .botoes svg').count() == 4
    g.screenshot(path=D / 'fotos/jogar-v2/partida-960.png')
    assert not erros, erros
    print('Jogar OK')
