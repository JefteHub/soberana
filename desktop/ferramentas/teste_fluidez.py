"""Fluidez das animações com o processador simulado N vezes mais lento e a engine calculando.
uso: python ferramentas/teste_fluidez.py [lentidão=6]"""
import statistics as st, sys
from ponte import abre
N = float(sys.argv[1]) if len(sys.argv) > 1 else 6
INICIO = """localStorage.setItem('sob.boas','true');
localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:2,hash:32,revisao:300,tempo:0,vista:'x',baseLimite:4,buscaAtualizacoes:false}))"""
MEDE = """()=>{window.__q=[];window.__l=[];window.__on=true;let a=performance.now();
 window.__po?.disconnect();window.__po=new PerformanceObserver(x=>x.getEntries().forEach(e=>__l.push(Math.round(e.duration))));__po.observe({entryTypes:['longtask']});
 const f=t=>{__q.push(t-a);a=t;if(__on)requestAnimationFrame(f)};requestAnimationFrame(t=>{a=t;requestAnimationFrame(f)})}"""
with abre(1280, 820, INICIO) as (g, erros):
    j = g.evaluate
    g.wait_for_function('motor.ligado')
    j("novidades.mostra=async()=>{};baseFinais.oferece=()=>{}"); g.wait_for_timeout(500); j("$('#nova-versao').close()")
    c = g.context.new_cdp_session(g); c.send('Performance.enable'); c.send('Emulation.setCPUThrottlingRate', {'rate': N})
    custo = lambda: {m['name']: m['value'] for m in c.send('Performance.getMetrics')['metrics']}

    def mede(nome, acao, ms=700):
        g.wait_for_timeout(400); a = custo(); j(MEDE); acao(); g.wait_for_timeout(ms); j('__on=false'); q = j('__q'); b = custo()
        q = q or [0]; lentos = sum(x > 50 for x in q)
        print(f"{nome:22} quadros {len(q):3}  mediana {st.median(q):5.1f} ms  pior {max(q):5.0f} ms  acima de 50 ms: {lentos}  estilo+layout {1000*(b['RecalcStyleDuration']+b['LayoutDuration']-a['RecalcStyleDuration']-a['LayoutDuration']):4.0f} ms  tarefas {j('__l')}", flush=True)

    areas = ['jogar', 'analisar', 'puzzles', 'estudos', 'busca', 'perfil']
    def passeia():
        for a in areas + areas[::-1]: g.hover(f'.trilho [data-aba={a}]'); g.wait_for_timeout(50)
    g.mouse.move(600, 400); mede('parado, engine ligada', lambda: None)
    mede('mouse pela barra', passeia)
    for a in ('jogar', 'puzzles', 'analisar', 'perfil', 'analisar'): mede('troca para ' + a, lambda: g.click(f'.trilho [data-aba={a}]'))
    mede('abre Ajustes', lambda: g.click('#abre-ajustes')); g.click('#ajustes .forte')
    print('modo leve:', j("document.body.classList.contains('leve')"))
    assert not erros, erros
