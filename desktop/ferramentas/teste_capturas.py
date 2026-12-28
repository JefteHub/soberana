"""Busca avançada: filtros de captura, dama e peças no fim."""
from ponte import abre, D
F = D / 'fotos/sosia'; F.mkdir(parents=True, exist_ok=True)
with abre(1366, 900, inicio="localStorage.setItem('sob.boas','true');localStorage.setItem('sob.cfg','{\"baseOferta\":true,\"threads\":2,\"som\":false}')") as (g, erros):
    g.set_default_timeout(30000); g.wait_for_function('motor.ligado'); g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    g.evaluate("troca('busca')"); g.wait_for_selector('#bu-form')
    def filtra(**k):
        g.evaluate("k=>{S.b.f={...VAZIA,...k};procura();desenhaBusca($('#pagina'))}", k); g.wait_for_function("!S.b.capFalta && $('#bu-conta h2')"); return g.evaluate("S.b.achadas.length")
    ab = max(g.evaluate("aberturasEmOrdem().slice(0,12).map(([n])=>n)"), key=lambda n: filtra(abertura=n)); tudo = filtra(abertura=ab)
    r = [tudo] + [filtra(abertura=ab, cn='4', ct=t) for t in ('1', '2', '3', 'p')] + [filtra(abertura=ab, cn='4', ct='2', cs='1')]; print(ab, r)
    assert r[1] <= r[2] <= r[3] <= r[4] <= tudo and r[5] <= r[2]
    print('dama', filtra(abertura=ab, dm='15'), 'fim', filtra(abertura=ab, pf2='4'))
    filtra(abertura=ab, cn='5', ct='2'); g.evaluate("$('[data-grupo-busca=cap]').scrollIntoView()"); g.screenshot(path=F / 'busca.png')
    m = g.evaluate("(()=>{const x=S.b.achadas[0],m=S.b.momento.get(x);return [m.i,m.n]})()"); g.locator('[data-jogada]').first.click()
    assert g.evaluate("plyDe(S.a.arv.atual)") == m[0], m
    assert g.evaluate("S.a.arv.atual.filhos[0].mov?.cap?.length ?? S.a.arv.atual.filhos[0].m.cap.length") >= 0
    g.evaluate("troca('busca')"); g.click('[data-tira="cn"]'); assert g.evaluate("S.b.f.cn") == ''
    assert not erros, erros; print('Capturas OK')
