"""Torneios na tela: modelos, criação, partidas de verdade na engine, assistir, pausar, desempate, partida da pessoa, times, resultado anotado, guardar.
   python ferramentas/teste_torneio.py [parte]   partes: telas, joga, pessoa"""
import sys
from ponte import abre, D
F = D / 'fotos/torneio'; F.mkdir(parents=True, exist_ok=True)
INICIO = """localStorage.setItem('sob.boas','true');localStorage.getItem('sob.cfg')||localStorage.setItem('sob.cfg','{"baseOferta":true,"threads":2,"motorOn":false,"autoRitmo":"r"}')"""
SIMULA = """(t, ate) => { let k = 0; for (let v; k < ate && (v = TR.proximo(t)); k++) { const z = Math.random(); v.x.motivo = 'teste'; TR.anota(t, v.c, v.i, z < .45 ? 0 : z < .74 ? 1 : -1); } pinta(); return k; }"""


def entra(g):
    g.set_default_timeout(9000); g.wait_for_function('motor.ligado'); g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    g.click('.trilho [data-aba=torneios]'); g.wait_for_selector('.tn-modelos')
    return lambda n: (g.wait_for_timeout(180), g.screenshot(path=F / (n + '.png')))


def telas():
    with abre(1500, 900, inicio=INICIO) as (g, erros):
        foto = entra(g); g.screenshot(path=F / '1-lista.png', full_page=True)
        g.click('[data-tn=sorteia]'); ord0 = g.evaluate('vitrine().ordem.join()'); foto('1-lista'); g.evaluate("$('#pagina').scrollTop=9999"); foto('1-lista-fim')
        def sem_sobra(): assert g.evaluate("$('#pagina').scrollWidth<=$('#pagina').clientWidth"), 'sobra na largura'
        for i, n in enumerate(['lendas', 'duelo', 'copa', 'times', 'eu']):
            g.evaluate("Torneios.cria=Torneios.ver=null;pinta()"); g.click(f'[data-tn-modelo="{i}"]'); foto(f'2-cria-{n}'); sem_sobra(); assert g.locator('.tn-resumo button').is_enabled(), n
            g.click('[data-tn=cria]'); foto(f'3-{n}-novo'); g.evaluate(f"({SIMULA})(Torneios.ver, {[7, 4, 20, 3, 3][i]})"); foto(f'4-{n}-meio'); sem_sobra()
            g.evaluate(f"({SIMULA})(Torneios.ver, 999)"); assert g.evaluate("Torneios.ver.fim"); foto(f'5-{n}-fim'); sem_sobra()
            for k in g.evaluate("[...$$('[data-tn-guia]')].map(b=>b.dataset.tnGuia)"): g.click(f'[data-tn-guia={k}]'); foto(f'6-{n}-{k}'); sem_sobra()
        # todos contra todos e suíço, montados na mão
        for fmt, n in (('todos', 'liga'), ('suico', 'suico')):
            g.evaluate("Torneios.cria=Torneios.ver=null;pinta()"); g.click('[data-tn=novo]'); assert g.locator('.tn-resumo button').is_disabled(); g.click(f'[data-tn-formato={fmt}]'); g.click('[data-tn-lista=m]'); g.fill('#tn-busca', 'brasil'); g.click('[data-tn=todos]'); assert g.locator('.tn-escolhidos li').count() == 12
            g.click('[data-tn-tira="0"]'); g.click('[data-tn=soberana]'); g.fill('#tn-nome', 'Copa ' + n); g.select_option('[data-tn-op=ritmo]', 'm3,2'); foto(f'2-cria-{n}'); g.click('[data-tn=cria]'); g.evaluate(f"({SIMULA})(Torneios.ver, 30)")
            for k in g.evaluate("[...$$('[data-tn-guia]')].map(b=>b.dataset.tnGuia)"): g.click(f'[data-tn-guia={k}]'); foto(f'6-{n}-{k}'); sem_sobra()
        # chave grande, com quem passa direto
        g.evaluate("(()=>{const o=Torneios.novo({nome:'Vinte e um',jogosPor:1});for(const m of sosias.mestres.slice(0,21))o.jog.push(fichaMestre(m,o));Torneios.comeca(o);})()"); g.evaluate(f"({SIMULA})(Torneios.ver, 12)"); foto('7-chave21'); sem_sobra()
        g.set_viewport_size(dict(width=1024, height=700)); g.evaluate("pinta()"); foto('8-menor'); g.evaluate("Torneios.ver=null;Torneios.cria=deModelo(0);pinta()"); foto('8-menor-cria'); sem_sobra()
        g.evaluate("Torneios.cria=null;pinta()"); foto('9-lista'); g.set_viewport_size(dict(width=1500, height=900)); g.evaluate('pinta()'); foto('9-lista-cheia'); g.evaluate("$('#pagina').scrollTop=9999"); foto('9-lista-fim'); n = g.locator('.tn-item').count(); assert n == 8, n
        g.reload(); g.wait_for_function('motor.ligado'); g.wait_for_selector('.tn-item'); assert g.locator('.tn-item').count() == n
        assert not erros, erros
    print('Telas dos torneios OK')


def joga():
    with abre(1500, 900, inicio=INICIO) as (g, erros):
        foto = entra(g)
        # quatro jogadores no nível 1 a 3: partidas curtas, do começo ao campeão
        g.evaluate("(()=>{const o=Torneios.novo({nome:'Rápido',jogosPor:2,terceiro:true,ritmo:{seg:1}});for(const [n,v] of [['Alexander Shvartsman',2],['Vasily Sokov',1],['Boris Blinder',0]])o.jog.push({...fichaMestre(sosias.mestres.find(m=>m.nome===n),o),nivel:v});o.jog.push({tipo:'e',nome:'Soberana',nivel:3,time:0});Torneios.comeca(o);pinta()})()")
        cfg0 = g.evaluate("JSON.stringify([cfg.sosia,cfg.rival,cfg.nivel])")
        g.click('[data-tn=liga]'); g.wait_for_function("Torneios.mesa?.ponta.pai", timeout=30000); foto('a-vivo'); g.click('#tn-vivo [data-tn=assiste]'); g.wait_for_function("caminho(S.t.ponta).length>8"); foto('a-mesa'); assert g.locator('.tn-lado').count() == 2 and g.locator('.pe-tab').is_hidden(); g.set_viewport_size(dict(width=1100, height=720)); foto('a-mesa-menor'); g.set_viewport_size(dict(width=1920, height=1080)); foto('a-mesa-grande'); g.set_viewport_size(dict(width=1500, height=900))
        assert g.evaluate("S.t.arv.atual===S.t.ponta||!!S.t.ponta.pai"); g.click('.tn-comando [data-tn=para]'); g.wait_for_timeout(400); n = g.evaluate("caminho(S.t.ponta).length"); g.wait_for_timeout(500); assert g.evaluate("caminho(S.t.ponta).length") == n and not g.evaluate("!!Torneios.rodando")
        g.click('.tn-comando [data-tn=liga]'); g.wait_for_function(f"caminho(S.t.ponta).length>{n}", timeout=8000); assert g.evaluate("S.t===Torneios.mesa")
        g.wait_for_function("$('#tn-vs')", timeout=60000); g.wait_for_timeout(700); foto('a-frente')
        # fora da aba continua, e uma revisão passa na frente sem estragar a partida
        g.click('.tn-mesa [data-tn=sai]'); g.click('.trilho [data-aba=analisar]'); k = "Torneios.rodando?.confs.flatMap(c=>c.jogos).filter(x=>x.r!==null).length"; a = g.evaluate(k); g.wait_for_function(f"!Torneios.rodando||({k})>{a}", timeout=60000)
        g.click('.trilho [data-aba=torneios]'); g.wait_for_function("Torneios.l[0].fim", timeout=100000); g.wait_for_timeout(300); foto('a-fim'); assert g.locator('.tn-centro.tem .tn-alto strong').count() == 1
        L = g.evaluate("Torneios.l[0].confs.flatMap(c=>c.jogos).map(x=>{const a=lePdn(x.t),n=ultimo(a.raiz),f=acabou(n);return [x.r,a.cab.Result,f?f.vence:null,caminho(n).length,a.cab.White,x.des||0]})"); print(len(L), 'partidas', [x[3] for x in L])
        for r, res, f, n, w, d in L: assert f == r and res == {1: '2-0', 0: '1-1', -1: '0-2'}[r], (r, res, f)
        assert g.evaluate("JSON.stringify([cfg.sosia,cfg.rival,cfg.nivel])") == cfg0 and g.evaluate("(dado('partidas')||[]).length") == 0
        g.locator('.tn-conf.fim').first.click(); foto('a-confronto'); g.locator('[data-tn-ve]').first.click(); g.wait_for_selector('.tn-mesa'); g.click('.navega [data-acao=final]'); foto('a-rever'); g.click('.tn-comando [data-tn-revisa]'); g.wait_for_function("S.aba==='analisar'&&S.a.rev"); g.evaluate("fundo.para(S.a.rev)")
        assert not erros, erros
    print('Partidas dos torneios OK')


def pessoa():
    with abre(1500, 900, inicio=INICIO) as (g, erros):
        foto = entra(g)
        g.click('[data-tn=novo]'); g.click('[data-tn-formato=duelo]'); g.select_option('[data-tn-op=jogosPor]', '2'); g.select_option('[data-tn-op=nivel]', '0'); g.select_option('[data-tn-op=ritmo]', 'm5,0'); g.click('[data-tn=eu]'); assert g.locator('[data-tn=eu]').is_disabled(); g.click('[data-tn-gente="0"]'); g.click('[data-tn=cria]'); foto('p-duelo')
        g.click('[data-tn=minha]'); g.wait_for_function("S.aba==='jogar'&&S.j.torneio&&!S.j.pensando&&S.j.ponta.pos.vez===S.j.eu", timeout=30000); foto('p-jogo'); assert g.evaluate("S.j.relogio[1]") <= 300000 and g.locator('[data-acao=dica]').is_hidden() and g.locator('[data-acao=desfaz]').count() == 0
        g.keyboard.press('Control+z'); g.evaluate("fecha(S.j,{vence:S.j.eu,motivo:'teste'});pinta()"); foto('p-venci'); g.click('[data-tn=volta-minha]'); assert g.evaluate("TR.placar(Torneios.ver,Torneios.ver.confs[0]).faltam") == 1
        # torneio de gente de verdade: o resultado é anotado
        g.evaluate("Torneios.ver=null;Torneios.cria=Torneios.novo({formato:'todos',jogosPor:1});pinta()")
        for n in ('Ana', 'Bruno', 'Caio'): g.click('[data-tn=pessoa]'); g.fill('#tn-pessoa', n); g.keyboard.press('Enter')
        g.click('[data-tn=cria]'); assert g.locator('[data-tn=liga]').count() == 0; g.click('[data-tn-guia=rodadas]')
        for i in range(3): g.locator('.tn-linha').nth(i).click(); i == 0 and foto('p-anota'); g.locator('[data-tn-anota="1"]').first.click(); g.keyboard.press('Escape')
        assert g.evaluate("Torneios.ver.fim"); foto('p-gente')
        # opções: excluir pede certeza
        g.click('[data-tn=opcoes]'); b = g.locator('#menu .excluir'); b.click(); b.click(); g.wait_for_selector('.tn-modelos'); assert g.locator('.tn-item').count() == 1
        assert not erros, erros
    print('Pessoa e resultado anotado OK')


if __name__ == '__main__':
    for p in sys.argv[1:] or ['telas', 'joga', 'pessoa']: globals()[p]()
