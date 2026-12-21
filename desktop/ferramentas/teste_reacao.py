"""Dicas com atalho, fonte e reações. Perfil descartável.
uso: python ferramentas/teste_reacao.py <pasta das fotos>"""
import sys
from pathlib import Path
from ponte import abre
SAI = Path(sys.argv[1]); SAI.mkdir(parents=True, exist_ok=True)
INICIO = """localStorage.setItem('sob.boas','true');window.__osc=0;
const o=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){__osc++;return o.call(this)};
localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:1,hash:16,vista:'x',buscaAtualizacoes:false}))"""
with abre(1280, 820, INICIO) as (g, erros):
    j = g.evaluate
    g.set_default_timeout(9000)
    g.wait_for_function('motor.ligado')
    j("novidades.mostra=async()=>{};baseFinais.oferece=()=>{}"); g.wait_for_timeout(400); j("$('#nova-versao').close()")
    assert j("[...document.fonts].filter(f=>f.status==='loaded').length") == 2, 'fontes'
    j("window.__sons=0;const s=som;som=(c)=>{__sons++;s(c)};0")
    g.click('.trilho [data-aba=jogar]'); g.hover('[data-nivel="2"]'); g.click('[data-nivel="4"]'); g.click('#cronometro')
    assert j('cfg.nivel===4&&cfg.cronometro')
    g.hover('.trilho [data-aba=puzzles]'); g.wait_for_timeout(700)
    assert j("$('#dica-ui').matches(':popover-open')") and g.inner_text('#dica-ui') == 'Puzzles'
    g.click('.trilho [data-aba=analisar]'); g.wait_for_timeout(300); assert not j("$('#dica-ui').matches(':popover-open')")
    g.hover('.navega [data-acao=setas]'); g.wait_for_timeout(700)
    assert j("$('#dica-ui kbd').textContent") == 'S', g.inner_text('#dica-ui')
    g.click('#abre-ajustes'); g.wait_for_timeout(300); assert not g.locator('#aj-som-ui').count(); g.click('#ajustes .forte')
    assert j('__sons') == 0 and j('__osc') == 0, 'os botões não têm som'
    j("lanceHumano(Regras.acha(agora().pos,'c3-d4'))"); g.wait_for_timeout(700); assert j('__sons') == 1, 'a peça tem som'
    assert not erros, erros
    print('Reações OK')
