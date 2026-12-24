"""Sósia, abertura escolhida e posição, com a engine real e partidas de mentira do Lidraughts."""
from ponte import abre, D
F = D / 'fotos/sosia'; F.mkdir(parents=True, exist_ok=True)
with abre(1366, 768, inicio="""localStorage.setItem('sob.boas','true');localStorage.getItem('sob.cfg')||localStorage.setItem('sob.cfg','{"baseOferta":true,"threads":2,"som":false}');""") as (g, erros):
    g.set_default_timeout(20000); g.wait_for_function('motor.ligado')
    g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    g.evaluate("troca('jogar')"); g.click('[data-acao=personaliza]'); g.click('[data-ps-rival=c]'); g.wait_for_selector('[data-ps-mestre]')
    g.screenshot(path=F / 'mestres.png')
    g.click('[data-ps-mestre="Isidor Shapiro"]') if g.locator('[data-ps-mestre="Isidor Shapiro"]').count() else g.locator('[data-ps-mestre]').first.click()
    g.wait_for_selector('.ficha-sosia', timeout=60000); g.wait_for_timeout(300); g.screenshot(path=F / 'ficha.png')
    print(g.evaluate("(({nome,jogos,posicoes,medida,brancas})=>JSON.stringify({nome,jogos,posicoes,medida,brancas}))(sosiaAtivo())"))
    # abertura forçada: o adversário segue a linha
    g.click('[data-ps-guia=comeco]'); g.click('[data-ps-comeco=a]'); nome = g.evaluate("ABERTURAS.find(a=>a[1].split(' ').length===6)[0]")
    g.select_option('#ps-ab', nome); g.wait_for_timeout(200); g.screenshot(path=F / 'abertura.png')
    g.click('.ps-topo button'); g.click('[data-cor=b]'); g.screenshot(path=F / 'jogar.png')
    for w, h in ((960, 640), (960, 820), (1920, 1080)):
        g.set_viewport_size(dict(width=w, height=h)); g.wait_for_timeout(300)
        assert g.evaluate("$('#painel').scrollWidth <= $('#painel').clientWidth && $('.partida-nova .forte').getBoundingClientRect().bottom <= $('#painel').getBoundingClientRect().bottom"), (w, h)
        g.screenshot(path=F / f'jogar-{w}-{h}.png')
    g.set_viewport_size(dict(width=1366, height=768)); g.click('.partida-nova [data-acao=comeca]'); g.wait_for_timeout(300)
    for i in range(3):
        g.evaluate("(()=>{const p=proximosForca(S.j,S.j.ponta);lanceHumano(Regras.acha(S.j.ponta.pos,p[0]),false)})()")
        g.wait_for_function(f"plyDe(S.j.ponta)==={2*i+2} && !S.j.pensando")
    l = g.evaluate("caminho(S.j.ponta).slice(1).map(x=>x.txt).join(' ')"); assert g.evaluate("([n,l])=>S.j.forca.linhas.some(x=>x.join(' ')===l)", [nome, l]), l
    # depois dela, o sósia joga sozinho; meus lances são ao acaso
    for _ in range(6):
        if g.evaluate("!!S.j.fim"): break
        g.evaluate("lanceHumano(Regras.lances(S.j.ponta.pos)[0],false)"); g.wait_for_function("S.j.fim || (!S.j.pensando && S.j.ponta.pos.vez===S.j.eu)", timeout=15000)
    g.screenshot(path=F / 'partida.png'); assert g.evaluate("nomes()[-S.j.eu]").startswith('Sósia de')
    g.evaluate("ACAO.desiste()"); g.wait_for_timeout(500); print(g.evaluate("$('#painel h2')?.innerText"), g.evaluate("document.querySelector('dialog[open]')?.innerText"))
    # nível: aparece no nome, na ficha da partida e na janela
    assert g.evaluate("nomes()") is not None
    # a linha dele: contra os lances de uma partida guardada, o sósia fica nas partidas dele enquanto eu sigo
    g.evaluate("ACAO.nova();Object.assign(cfg,{comeco:'n',cor:'p',nivel:3,sosiaRitmo:false});abrePersonaliza('rival')"); g.click('#personaliza [data-nivel="0"]')
    assert g.evaluate("cfg.nivel") == 0 and 'nível 1' in g.inner_text('.ps-resumo'); g.click('#personaliza [data-nivel="3"]'); g.screenshot(path=F / 'nivel.png'); g.click('.ps-topo button'); g.screenshot(path=F / 'jogar-sosia.png')
    g.evaluate("ACAO.comeca()"); VEZ = "S.j.fim || (!S.j.pensando && S.j.ponta.pos.vez===S.j.eu)"; dele = 0
    for _ in range(12):
        g.wait_for_function(VEZ, timeout=15000)
        assert g.evaluate("sosias.conta(S.j.sosia.id).then(E=>{const n=S.j.ponta,l=Conta.noLivro(E,n.pai.pos);return !n.fonte||(n.fonte.vezes?l[n.txt]===n.fonte.vezes:true)})")
        dele += g.evaluate("S.j.ponta.fonte?.vezes?1:0")
        if dele == 3: g.screenshot(path=F / 'lance-dele.png')
        # responde com um lance que leve a uma posição conhecida, se houver
        r = g.evaluate("sosias.conta(S.j.sosia.id).then(E=>{const p=S.j.ponta.pos,l=Regras.lances(p),b=l.find(m=>Conta.noLivro(E,Regras.aplica(p,m)));lanceHumano(b||l[0],false);return !!b})")
        if not r: break
    g.wait_for_function(VEZ, timeout=15000); print('lances seguidos das partidas dele', dele, '|', g.evaluate("$('.jogo-atual .tablita')?.innerText")); assert dele >= 1
    g.screenshot(path=F / 'fora.png'); assert 'Nível 4' in g.evaluate("nomes()[-S.j.eu]")
    # quem escolhe a abertura
    for q in 'srf':
        g.evaluate(f"motor.para();ACAO.nova();Object.assign(cfg,{{comeco:'a',abQuem:'{q}',abModo:'segue',cor:'b'}});pinta()")
        if q == 's': g.evaluate("abrePersonaliza('comeco')"); g.screenshot(path=F / 'quem.png'); g.click('.ps-topo button')
        t = g.evaluate("performance.now()"); g.evaluate("ACAO.comeca()"); g.wait_for_function("!!S.j.forca"); print(q, g.evaluate("[S.j.forca.nome,S.j.forca.linhas[0].join(' ')]"), round(g.evaluate("performance.now()") - t), 'ms'); assert g.evaluate("S.j.forca.linhas[0].length>1")
    # sem abertura escolhida, a partida não começa calada
    g.evaluate("motor.para();ACAO.nova();Object.assign(cfg,{abQuem:'eu',abNome:''});pinta()"); g.click('.partida-nova [data-acao=comeca]'); assert g.evaluate("$('#personaliza').open && S.j.montando"); assert 'Escolha uma abertura' in g.inner_text('.ps-resumo'); g.click('.ps-topo button')
    g.evaluate("Object.assign(cfg,{abQuem:'eu',cor:'b'})"); g.evaluate("n=>{cfg.abNome=n}", nome)
    # começar com a abertura pronta, e cada jeito da Soberana
    g.evaluate("ACAO.nova();Object.assign(cfg,{rival:'s',abModo:'depois',cor:'p',nivel:8,tempoJogo:1});ACAO.comeca()")
    g.wait_for_function("plyDe(S.j.ponta)>=6"); assert g.evaluate("S.j.tablita.escolhida")
    for k in 'tcav':
        g.evaluate(f"motor.para();S.j=null;cfg.comeco='n';cfg.jeito='{k}';S.j=montagem();comeca()"); g.wait_for_function("plyDe(S.j.ponta)===1 && !S.j.pensando")
        print(k, g.evaluate("S.j.ponta.txt"))
    # posição por FEN
    g.evaluate("cfg.jeito='n';ACAO.nova();abrePersonaliza('comeco')"); g.click('[data-ps-comeco=p]'); g.fill('#ps-fen', 'W:WK21,K28,K30:BK1'); g.wait_for_selector('#ps-mini'); g.screenshot(path=F / 'posicao.png')
    g.click('.ps-topo button'); assert g.evaluate("S.j.arv.base").startswith('W:')
    # filtros: mestres por país e jogadores do Lidraughts (de mentira) por país e título; o erro só entra quando é a maioria
    g.evaluate("lid.gente=async()=>[['Ana_1','GMN-64','BR',2200,900],['Boris','','RU',2150,3000],['Caio','','BR',2100,5000],['Dani','','',2000,40]].map(([nome,titulo,pais,pontos,jogos])=>({nome,titulo,pais,pontos,jogos}));ACAO.nova();abrePersonaliza('rival')"); g.click('[data-ps-rival=c]')
    CARTAS = "$$('.ps-gente .carta-sosia strong').map(x=>x.textContent).join()"
    g.select_option('[data-ps-filtro=pais]', 'Ucrânia'); assert g.evaluate("$$('.ps-gente .carta-sosia').length") == 3
    g.click('[data-ps-lista=l]'); g.wait_for_selector('[data-ps-gente=Boris]'); g.select_option('[data-ps-filtro=pais]', 'Brasil'); assert g.evaluate(CARTAS) == 'Ana_1,Caio', g.evaluate(CARTAS)
    g.select_option('[data-ps-filtro=ordem]', 'jogos'); assert g.evaluate(CARTAS) == 'Caio,Ana_1'; g.select_option('[data-ps-filtro=titulo]', 't'); assert g.evaluate(CARTAS) == 'Ana_1'
    assert g.evaluate("!lid.linha({variant:'russian',status:'draw',moves:'c3-d4',players:{white:{},black:{}}})")
    assert g.evaluate("(()=>{const p=Regras.inicial(),ls=Regras.lances(p),d={pos:p,ls},t=ls.map(Regras.nota),E=Conta.nova(),perde=ls.map((m,i)=>i===0?.3:0),k=(o,l)=>{E.livro.set(Conta.chavePos(p),o);return Conta.daLinha(E,d,perde,{sorte:0,...l}).i};return [k({[t[0]]:2,[t[1]]:3}),k({[t[0]]:3,[t[1]]:2}),k({[t[0]]:1}),k({[t[0]]:3},{repete:false})].join()})()") == '1,0,-1,-1'
    # fica guardado ao reabrir
    g.reload(); g.wait_for_function('motor.ligado'); assert g.evaluate("sosias.l.length") == 1 and g.evaluate("sosias.conta(sosias.l[0].id).then(E=>E.livro.size>50)")
    assert not erros, erros
    print('Sósia OK')
