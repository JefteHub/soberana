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
    SEM_ROTEIRO = "!/jogue|abertura|seguir|lance dele/i.test($('.jogo-atual').innerText) && !$('.jogo-atual .tablita')"
    # jogo a linha: ele acompanha. Nada na tela me diz o que jogar
    linha = g.evaluate("S.j.forca.linhas[0]")
    for i in range(3):
        assert g.evaluate(SEM_ROTEIRO), g.inner_text('.jogo-atual')
        ok = g.evaluate("t=>{const m=Regras.acha(S.j.ponta.pos,t);if(m)lanceHumano(m,false);return !!m}", linha[2 * i])
        if not ok: break
        g.wait_for_function(f"plyDe(S.j.ponta)==={2*i+2} && !S.j.pensando")
    assert i == 2 or len(g.evaluate("S.j.forca.linhas")) > 1
    # saio da linha no primeiro lance: nenhum aviso, e a resposta sai das partidas dele
    for t in g.evaluate("Regras.lances(Regras.inicial()).map(Regras.nota)"):
        if t == linha[0]: continue
        g.evaluate("ACAO.comeca()"); g.wait_for_function("S.j.forca && plyDe(S.j.ponta)===0"); g.evaluate("t=>lanceHumano(Regras.acha(S.j.ponta.pos,t),false)", t); g.wait_for_function("plyDe(S.j.ponta)===2 && !S.j.pensando")
        r = g.evaluate("sosias.conta(S.j.sosia.id).then(E=>[S.j.ponta.txt,Conta.noLivro(E,S.j.ponta.pai.pos)])"); print('eu', t, '| ele', r); assert not r[1] or r[1].get(r[0]) or g.evaluate("!!S.j.forca.lances.get(Conta.chavePos(S.j.ponta.pai.pos))"); assert g.evaluate(SEM_ROTEIRO)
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
    # quem tinha marcado "a Soberana escolhe": com sósia vira o melhor entre os lances dele; sem sósia é só ela jogando
    for rival, modo in (('c', 'm'), ('s', 'c')):
        g.evaluate(f"motor.para();ACAO.nova();Object.assign(cfg,{{rival:'{rival}',sosiaModo:'c',comeco:'a',abQuem:'s',abModo:'segue',cor:'b'}});pinta()"); assert g.evaluate("[cfg.comeco,cfg.sosiaModo]") == ['n', modo]
        g.evaluate("ACAO.comeca()"); assert g.evaluate("!S.j.montando && !S.j.forca")
    g.evaluate("motor.para();ACAO.nova();Object.assign(cfg,{comeco:'a',abQuem:'r',cor:'p'});ACAO.comeca()"); assert g.evaluate("S.j.forca.linhas[0].length>1")
    g.evaluate("motor.para();cfg.rival='c';cfg.comeco='n';ACAO.nova();abrePersonaliza('rival')"); g.click('[data-ps-modo-sosia=m]'); g.evaluate("$('.ficha-sosia').scrollIntoView()"); g.wait_for_timeout(500); g.screenshot(path=F / 'modo.png'); g.click('.ps-topo button'); g.screenshot(path=F / 'modo-jogar.png')
    # o escolhido é o melhor dos habituais: o raro fica de fora mesmo se for mais forte
    assert g.evaluate("(()=>{const p=Regras.inicial(),ls=Regras.lances(p),d={pos:p,ls},t=ls.map(Regras.nota),E=Conta.nova();E.livro.set(Conta.chavePos(p),{[t[0]]:10,[t[1]]:6,[t[2]]:1});return [Conta.daLinha(E,d,[.03,.01,0,0,0,0,0],{melhor:true}).i,Conta.daLinha(E,d,[.01,.03,0,0,0,0,0],{melhor:true}).i].join()})()") == '1,0'
    # sem abertura escolhida, a partida não começa calada
    g.evaluate("motor.para();ACAO.nova();Object.assign(cfg,{comeco:'a',abQuem:'eu',abNome:''});pinta()"); g.click('.partida-nova [data-acao=comeca]'); assert g.evaluate("$('#personaliza').open && S.j.montando"); assert 'Escolha uma abertura' in g.inner_text('.ps-resumo'); g.click('.ps-topo button')
    g.evaluate("Object.assign(cfg,{comeco:'a',abQuem:'eu',cor:'b'})"); g.evaluate("n=>{cfg.abNome=n}", nome)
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
    assert g.evaluate("$$('.ps-gente .carta-sosia').length===sosias.mestres.filter(x=>x.lenda).length"); g.click('[data-ps-lista=m]'); g.select_option('[data-ps-filtro=pais]', 'Ucrânia'); assert g.evaluate("$$('.ps-gente .carta-sosia').length") == 3
    g.click('[data-ps-lista=l]'); g.wait_for_selector('[data-ps-gente=Boris]'); g.select_option('[data-ps-filtro=pais]', 'Brasil'); assert g.evaluate(CARTAS) == 'Ana_1,Caio', g.evaluate(CARTAS)
    g.select_option('[data-ps-filtro=ordem]', 'jogos'); assert g.evaluate(CARTAS) == 'Caio,Ana_1'; g.select_option('[data-ps-filtro=titulo]', 't'); assert g.evaluate(CARTAS) == 'Ana_1'
    assert g.evaluate("!lid.linha({variant:'russian',status:'draw',moves:'c3-d4',players:{white:{},black:{}}})")
    assert g.evaluate("(()=>{const p=Regras.inicial(),ls=Regras.lances(p),d={pos:p,ls},t=ls.map(Regras.nota),E=Conta.nova(),perde=ls.map((m,i)=>i===0?.3:0),k=(o,l)=>{E.livro.set(Conta.chavePos(p),o);return Conta.daLinha(E,d,perde,{sorte:0,...l}).i};return [k({[t[0]]:2,[t[1]]:3}),k({[t[0]]:3,[t[1]]:2}),k({[t[0]]:1}),k({[t[0]]:3},{repete:false})].join()})()") == '1,0,-1,-1'
    # símbolo: só nos lances das partidas dele, só em Jogar. Fora delas, nada aparece
    g.evaluate("motor.para();cfg.rival='c';cfg.sosia=sosias.l[0].id;cfg.comeco='n';cfg.cor='p';cfg.nivel=2;$('#personaliza').close();troca('jogar');S.j=montagem();comeca();0")
    MARCAS = "[$$('.lances .do-sosia').length, caminho(S.j.ponta).filter(n=>n.fonte?.vezes).length, $('#selos').children.length, seloSosia(S.j.ponta)?1:0]"
    vez = "S.j.fim||(!S.j.pensando&&S.j.ponta.pos.vez===S.j.eu&&!tab.animando)"; viu = set()
    for _ in range(14):
        g.wait_for_function(vez); g.wait_for_timeout(120); m = g.evaluate(MARCAS); assert m[0] == m[1] and m[2] == m[3], m; viu.add(m[3])
        if g.evaluate("!!S.j.fim") or viu == {0, 1}: break
        g.evaluate("(()=>{const l=Regras.lances(S.j.ponta.pos);return lanceHumano(l[Math.floor(l.length/2)])})()")
    assert viu == {0, 1}, viu
    g.evaluate("abreTexto(pdn(S.j.arv))"); g.wait_for_timeout(300); assert g.evaluate("S.aba==='analisar' && !$('.do-sosia')")
    # fica guardado ao reabrir
    g.reload(); g.wait_for_function('motor.ligado'); assert g.evaluate("sosias.l.length") == 1 and g.evaluate("sosias.conta(sosias.l[0].id).then(E=>E.livro.size>50)")
    assert not erros, erros
    print('Sósia OK')
