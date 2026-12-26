"""Busca por começo e por número do sorteio, na lista, na partida aberta e na Tablita jogada aqui."""
from ponte import abre, D
F = D / 'fotos/sorteios'; F.mkdir(parents=True, exist_ok=True)
with abre(1366, 900, inicio="localStorage.setItem('sob.boas','true');localStorage.getItem('sob.cfg')||localStorage.setItem('sob.cfg','{\"baseOferta\":true,\"threads\":2,\"som\":false}')") as (g, erros):
    g.set_default_timeout(30000); g.wait_for_function('motor.ligado'); g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    g.evaluate("troca('busca')"); g.wait_for_selector('#bu-form')
    n = lambda: g.evaluate("S.b.achadas.length"); tudo = n(); r = {}
    g.click('[data-grupo-busca=abl] summary'); assert g.locator('#bu-sorteio').is_hidden()
    for k in 'nsp': g.select_option('#bu-comeco', k); g.wait_for_timeout(500); r[k] = n()
    print(tudo, r); assert sum(r.values()) == tudo and r['s'] > 51000
    g.select_option('#bu-comeco', 's'); g.wait_for_timeout(400); assert g.locator('#bu-sorteio').is_visible(); g.screenshot(path=F / 'busca.png')
    g.select_option('#bu-sorteio', 'F:9-III'); g.wait_for_timeout(500); q = n(); print('9-III', q)
    assert q > 10 and g.evaluate("S.b.achadas.every(x=>sorteios.de(x).ks.includes('F:9-III'))"); assert 'Sorteio 9-III' in g.inner_text('#bu-lista article'); g.screenshot(path=F / 'filtro.png')
    # abre a partida: diz qual foi e leva às outras
    g.locator('[data-jogada]').first.click(); g.wait_for_selector('.sorteada'); print(g.inner_text('.sorteada')); g.screenshot(path=F / 'partida.png')
    g.click('.elo-sorteio'); g.wait_for_function("S.aba==='busca'&&S.b.f.sorteio==='F:9-III'"); assert n() == q
    g.click('[data-tira="comeco,sorteio"]'); g.wait_for_timeout(300); assert n() == tudo
    # Tablita jogada aqui: o sorteio vai no PDN e a busca separa
    linha = g.evaluate("(()=>{cfg.comeco='t';cfg.rival='s';cfg.cor='b';troca('jogar');S.j=montagem();comeca();motor.para();return S.j.arv.cab.Tablita})()"); print(linha, '|', g.inner_text('.tablita'))
    assert g.evaluate("(()=>{const t=pdn(S.j.arv),l=linhaDe(t,'M0'),x=Object.assign(lePartida(l),{pdn:t});return comecoDe(x)==='s'&&nomeComeco(x)})()")
    assert not erros, erros; print('Sorteios OK')
