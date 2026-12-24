"""Treinador de aberturas do começo ao fim. Perfil descartável, sem janela.
uso: python ferramentas/teste_aberturas.py <pasta das fotos>"""
import sys
from pathlib import Path
from ponte import abre
SAI = Path(sys.argv[1]); SAI.mkdir(parents=True, exist_ok=True)
INICIO = """localStorage.setItem('sob.boas','true');
if(!localStorage.getItem('sob.cfg'))localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:1,hash:16,vista:'x',som:false,buscaAtualizacoes:false}))"""
CERTO = "lanceHumano(Regras.acha(S.o.ponta.pos,S.o.lances[S.o.k]),true);0"
with abre(1280, 820, INICIO) as (g, erros):
    j = g.evaluate; g.set_default_timeout(15000)
    def foto(n): g.wait_for_timeout(250); g.screenshot(path=SAI / f'{n}.png')
    def vez(): g.wait_for_function("['vez','fim','parou'].includes(S.o?.estado)")
    def linha():
        vez(); n = 0
        while j("S.o.estado") == 'vez': j(CERTO); g.wait_for_timeout(20); vez(); n += 1
        return n
    g.wait_for_function('motor.ligado')
    j("novidades.mostra=async()=>{};baseFinais.oferece=()=>{};0"); g.wait_for_timeout(400); j("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    g.click('.trilho [data-aba=aberturas]'); assert g.locator('.curso-ab').count() == 15; foto('1-cursos')
    g.hover('[data-ab-curso=g5].curso-ab'); g.wait_for_timeout(5200); assert g.locator('[data-ab-curso=g5] .pecas-mini > g').count() < 24 or j("!!previaAb"); foto('1b-previa'); g.mouse.move(700, 15)
    g.wait_for_timeout(200); assert j("previaAb===null")
    j("document.querySelector('.pag-ab').parentElement.scrollTop=9999"); foto('1c-fim')
    g.click('.curso-ab[data-ab-curso=alma]'); vez(); foto('2-explica')
    assert j("S.o.motivo && tab.setas.length===1") and 'Jogue' in g.inner_text('.ab-fala h2')
    j("lanceHumano(Regras.acha(S.o.ponta.pos,'g3-h4'),true);0"); g.wait_for_function("S.o.estado==='erro' && !S.o.msg[1].startsWith('Conf')"); foto('3-erro'); print(g.inner_text('.ab-fala'))
    g.keyboard.press('Enter'); assert j("S.o.estado") == 'vez'
    ruim = False
    for _ in range(3):  # um lance ruim de verdade mostra a resposta do adversário
        j(CERTO); g.wait_for_timeout(20); vez()
        for m in j("Regras.lances(S.o.ponta.pos).map(Regras.nota).filter(t=>t!==S.o.lances[S.o.k])"):
            j(f"lanceHumano(Regras.acha(S.o.ponta.pos,'{m}'),true);0"); g.wait_for_function("S.o.estado==='erro' && !S.o.msg[1].startsWith('Conf')")
            if j("S.o.msg[0]==='errado' && !!S.o.erro.resposta"): ruim = True; foto('3b-castigado'); print(g.inner_text('.ab-fala'))
            j("voltaAb()")
            if ruim: break
        if ruim: break
    assert ruim and j("S.o.limpo===false"); j("proximaAb(S.o,0)"); vez()
    n = linha(); assert n >= 4 and j("S.o.estado") == 'fim' and j("feitas(S.o.c)") == 1; foto('4-fim'); print('lances', n, g.inner_text('.ab-fala'))
    g.click('[data-ab=proxima]'); vez(); assert j("S.o.i===1 && S.o.k>0"), 'a parte conhecida passa sozinha'; foto('5-segunda')
    g.click('[data-ab-modo=praticar]'); assert j("S.o.parou") in ('nada', None)
    j("for(const k in ab.cursos.alma)ab.cursos.alma[k].t=1;0"); g.click('[data-ab-modo=praticar]'); vez(); assert j("S.o.estado==='vez'"); g.click('[data-ab=dica]'); assert j("tab.setas[0].cam.length") == 1; linha()
    j("S.o.c.linhas.length"); g.click('[data-ab-modo=castigar]'); vez(); foto('6-castigo'); linha(); assert j("nCastigos(S.o.c)") == 1, g.inner_text('.ab-fala')
    g.click('[data-ab-modo=sequencia]'); vez(); j("lanceHumano(Regras.lances(S.o.ponta.pos).find(m=>Regras.nota(m)==='a3-b4')||Regras.lances(S.o.ponta.pos)[0],true);0"); g.wait_for_timeout(2500); print('sequência', g.inner_text('.ab-fala'))
    g.click('[data-ab-modo=relogio]'); vez(); foto('7-relogio'); j("S.o.fim=Date.now()"); g.wait_for_function("S.o.parou==='relogio'")
    g.click('[data-ab=ajustes]'); foto('8-ajustes'); g.select_option('[data-ab-cfg=abNotas]', 'sempre'); assert j("cfg.abNotas") == 'sempre'
    # todas as linhas de todos os cursos, até o fim, sem erro
    j("cfg.abFesta=false;window.espera0=espera;0")
    r = j("""()=>{for(const c of CURSOS)for(const [i,l] of c.linhas.entries()){let p=Regras.inicial();for(const [k,t] of l.split(' ').entries()){const m=Regras.acha(p,t);if(!m)return c.id+' '+t;if(p.vez===c.lado&&Regras.lances(p).length>1&&k>=c.base&&!notaAb(p))return 'sem nota '+c.id+' '+i+' '+k;p=Regras.aplica(p,m)}}
      for(const c of CURSOS)for(const x of c.castigos){let p=Regras.inicial();for(const t of x.q.split(' ').concat(x.s)){const m=Regras.acha(p,t);if(!m)return 'castigo '+x.q;p=Regras.aplica(p,m)}} return ''}"""); assert not r, r
    g.click('[data-ab=cursos]'); g.set_viewport_size({'width':940,'height':640}); j("document.querySelector('.pag-ab').parentElement.scrollTop=0"); foto('1e-pequena'); g.set_viewport_size({'width':1120,'height':720}); foto('1f-media'); g.set_viewport_size({'width':1280,'height':820}); foto('1d-andamento'); g.click('.curso-ab[data-ab-curso=retomada]'); vez(); assert j("tab.virado && S.o.ponta.pos.vez===-1"); foto('9-pretas'); linha()
    g.click('[data-ab=jogar]'); g.wait_for_timeout(300); assert j("S.aba") == 'jogar'
    g.reload(); g.wait_for_function('motor.ligado'); assert j("feitas(cursoDe('alma'))>=1 && feitas(cursoDe('retomada'))===1"), 'progresso guardado'
    print('ERROS', erros); assert not erros
    print('Aberturas OK')
