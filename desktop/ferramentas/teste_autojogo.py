"""Autojogo: Soberana e sósias jogando entre si, com a engine real."""
from ponte import abre, D
F = D / 'fotos/autojogo'; F.mkdir(parents=True, exist_ok=True)
with abre(1366, 768, inicio="""localStorage.setItem('sob.boas','true');localStorage.getItem('sob.cfg')||localStorage.setItem('sob.cfg','{"baseOferta":true,"threads":2,"som":false}');""") as (g, erros):
    g.set_default_timeout(20000); g.wait_for_function('motor.ligado')
    g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    foto = lambda n: (g.wait_for_timeout(250), g.screenshot(path=F / (n + '.png')))
    ply = "plyDe(S.j.ponta)"
    g.evaluate("troca('jogar')"); foto('0-normal'); g.click('[data-acao=autojogo]'); foto('1-nova')
    for w, h in ((960, 640), (1920, 1080), (1366, 768)):
        g.set_viewport_size(dict(width=w, height=h)); g.wait_for_timeout(250); foto(f'1-nova-{w}')
        assert g.evaluate("$('#painel').scrollWidth<=$('#painel').clientWidth && $('.partida-nova [data-acao=comeca]').getBoundingClientRect().bottom<=$('#painel').getBoundingClientRect().bottom"), (w, h)
    # dois mestres já falecidos, um de cada lado: criar o segundo não mexe no primeiro nem no adversário comum
    g.click('[data-acao=auto-brancas]'); g.click('[data-ps-copia="1"]'); g.click('[data-ps-mestre="Viktor Litvinovich"]')
    g.wait_for_function("cfg.auto[1].quem==='mestre:viktor litvinovich'", timeout=60000); foto('2-brancas')
    g.click('[data-ps-lado="-1"]'); g.click('[data-ps-copia="1"]'); g.click('[data-ps-mestre="Iser Kuperman"]')
    g.wait_for_function("cfg.auto[-1].quem==='mestre:iser kuperman'", timeout=60000)
    g.click('#personaliza [data-nivel="1"]'); print(g.evaluate('[cfg.auto,cfg.nivel,cfg.rival,cfg.sosia]')); assert g.evaluate("[cfg.auto[1].quem,cfg.auto[-1].nivel,cfg.auto[1].nivel,cfg.nivel,cfg.rival,cfg.sosia]") == ['mestre:viktor litvinovich', 1, 8, 3, 'a', '']
    g.evaluate("$('.ps-corpo').scrollTop=0"); foto('3-pretas'); g.click('.ps-topo button'); foto('4-pronta')
    g.select_option('#tempoJogo', '1'); assert g.evaluate('cfg.tempoJogo') == 1 # o tempo por lance aparece no autojogo
    g.evaluate("cfg.autoRitmo='r'"); g.click('.partida-nova [data-acao=comeca]'); g.wait_for_function(ply + ">=6")
    foto('5-jogando'); assert g.evaluate("sosias.contas.size") == 2
    n = g.evaluate("nomes()"); assert 'Litvinovich' in n['1'] and 'Kuperman' in n['-1'], n
    assert g.evaluate("S.j.eu===0 && !podeJogar() && !$('#barra').classList.contains('sumida')")
    # quem joga cada lance é o dono daquele lado
    assert g.evaluate("""Promise.all([1,-1].map(c=>sosias.conta(S.j.auto[c].sosia.id))).then(E=>caminho(S.j.ponta).slice(1).every(n=>{const l=Conta.noLivro(E[n.pai.pos.vez===1?0:1],n.pai.pos);return !n.fonte?.vezes||!l||l[n.txt]===n.fonte.vezes}))""")
    # pausa de verdade, um lance, e pausar e continuar depressa não cria dois jogos paralelos
    g.keyboard.press(' '); p = g.evaluate(ply); g.wait_for_timeout(1500); assert g.evaluate(ply) == p and g.evaluate("S.j.auto.pausado"); foto('6-pausa')
    g.click('[data-acao=auto-um]'); g.wait_for_function(f"{ply}==={p+1} && S.j.auto.pausado"); g.wait_for_timeout(900); assert g.evaluate(ply) == p + 1
    g.evaluate("window.__n=0;const v=vai;vezDaEngine=(f=>()=>{window.__n++;return f()})(vezDaEngine);for(let i=0;i<5;i++){Autojogo.segue(S.j);Autojogo.para(S.j)}Autojogo.segue(S.j)")
    g.wait_for_function(f"{ply}>={p+5}||S.j.fim"); assert g.evaluate("caminho(S.j.ponta).every(n=>n.filhos.length<=1)")
    # outra aba: espera e volta sozinho
    g.evaluate("troca('analisar')"); g.wait_for_function("S.j.auto.pausado||S.j.fim"); a = g.evaluate(ply); g.wait_for_timeout(1200); assert g.evaluate(ply) == a
    g.evaluate("troca('jogar')"); g.wait_for_function(f"{ply}>{a}||S.j.fim")
    g.click('[data-acao=auto-encerra]') if not g.evaluate("!!S.j.fim") else None
    foto('7-encerrada'); assert g.evaluate("(dado('partidas')||[]).filter(x=>x.r==='Interrompida').length") == 0
    # série completa com as cores trocadas, até o fim de verdade; uma posição curta termina logo
    g.evaluate("""motor.para();localStorage.removeItem('sob.partidas');ACAO.nova();Object.assign(cfg,{autoTotal:2,autoRitmo:'r'});cfg.auto={1:{quem:'mestre:viktor litvinovich',nivel:8,jeito:'n'},'-1':{quem:'',nivel:0,jeito:'t'}};
      const f='W:WK30,K31,22,18:B9';S.j=montagem(arvore(Regras.deFen(f),f));cfg.tempoJogo=1;pinta();comeca()""")
    g.wait_for_function("S.j.auto.serie.n===2", timeout=60000); assert g.evaluate("!S.j.auto[1].sosia && !!S.j.auto[-1].sosia")
    foto('8-segunda'); g.wait_for_function("!!S.j.fim", timeout=60000); foto('9-fim')
    s = g.evaluate("(({n,pontos,empates})=>[n,pontos,empates])(S.j.auto.serie)"); G = g.evaluate("dado('partidas')"); print(s, [(x['r'], x['n'], x['eu']) for x in G])
    assert s[0] == 2 and sum(s[1]) + s[2] == 2 and len(G) == 2 and all(x['auto'] and x['eu'] == 0 for x in G)
    assert '[White "Sósia de Viktor Litvinovich' in G[1]['t'] and '[Black "Sósia' in G[0]['t'] and 'Você' not in G[0]['t'] + G[1]['t']
    g.wait_for_timeout(4500); assert g.evaluate("!!S.j.fim") # acabou a série: não começa outra
    # Soberana contra ela mesma, com relógio: o tempo para na pausa; trocar as cores; duas partidas não saem iguais
    g.evaluate("ACAO.nova();Object.assign(cfg,{autoTotal:1,cronometro:true,minutos:1,incremento:0});S.j=montagem();cfg.auto={1:{quem:'',nivel:8,jeito:'n'},'-1':{quem:'',nivel:2,jeito:'n'}};comeca()")
    g.wait_for_function(ply + ">=6"); g.evaluate("Autojogo.para(S.j)"); t = g.evaluate("[restante(S.j,1),restante(S.j,-1)]"); g.wait_for_timeout(1300); assert g.evaluate("[restante(S.j,1),restante(S.j,-1)]") == t; foto('10-relogio')
    # a pausa para assistir não gasta o relógio de ninguém
    g.evaluate("cfg.autoRitmo='c';Autojogo.segue(S.j)"); g.wait_for_function("S.j.auto.espera", polling=30); t = g.evaluate("[restante(S.j,1),restante(S.j,-1)]"); g.wait_for_timeout(1200); assert g.evaluate("S.j.auto.espera") and g.evaluate("[restante(S.j,1),restante(S.j,-1)]") == t; g.evaluate("cfg.autoRitmo='r'")
    g.evaluate("ACAO['auto-encerra']()"); g.evaluate("ACAO['auto-inverte']()"); assert g.evaluate("[S.j.auto[1].nivel,S.j.auto[-1].nivel]") == [2, 8]
    vistas = set()
    for _ in range(5):
        g.evaluate("motor.para();cfg.cronometro=false;cfg.tempoJogo=1;cfg.auto={1:{quem:'',nivel:3,jeito:'n'},'-1':{quem:'',nivel:3,jeito:'n'}};comeca()"); g.wait_for_function(ply + ">=5"); vistas.add(g.evaluate("caminho(S.j.ponta).slice(1,6).map(x=>x.txt).join(' ')"))
    print('começos diferentes', len(vistas), 'de 5'); assert len(vistas) > 1
    # abertura escolhida: os dois seguem
    g.evaluate("motor.para();Object.assign(cfg,{comeco:'a',abQuem:'eu',abModo:'segue',abNome:ABERTURAS.find(a=>a[1].split(' ').length===6)[0]});ACAO.nova();comeca()"); g.wait_for_function(ply + ">=6")
    assert g.evaluate("S.j.forca.linhas.some(l=>l.join(' ')===caminho(S.j.ponta).slice(1,l.length+1).map(x=>x.txt).join(' '))"); foto('11-abertura')
    # volta ao jogo normal como estava, e a lista de partidas e o início mostram o autojogo
    g.evaluate("motor.para();cfg.comeco='n';ACAO.nova()"); g.evaluate("$('.historico').scrollIntoView()"); foto('12-historico'); g.evaluate("troca('inicio')"); foto('13-inicio')
    g.evaluate("troca('jogar')"); g.click('[data-acao=autojogo]'); assert g.evaluate("cfg.rival") == 's'; g.click('.partida-nova [data-acao=comeca]'); assert g.evaluate("!S.j.auto && S.j.eu!==0")
    g.reload(); g.wait_for_function('motor.ligado'); assert g.evaluate("cfg.auto[1].nivel") == 3
    assert not erros, erros
    print('Autojogo OK')
