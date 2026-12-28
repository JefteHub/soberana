"""Busca por posição em qualquer ordem de lances: o índice tem de dar o mesmo que repassar as partidas uma por uma."""
from ponte import abre, D
F = D / 'fotos/posicoes'; F.mkdir(parents=True, exist_ok=True)
with abre(1400, 900, inicio="localStorage.setItem('sob.boas','true');localStorage.getItem('sob.cfg')||localStorage.setItem('sob.cfg','{\"baseOferta\":true,\"threads\":1,\"motorOn\":false,\"guia\":\"banco\"}')") as (g, erros):
    g.set_default_timeout(60000); g.wait_for_function('motor.ligado'); g.evaluate("novidades.mostra=async()=>{}"); g.evaluate("carregaBusca()")
    t = g.evaluate("(async()=>{const t=performance.now();await posicoes.prepara();return Math.round(performance.now()-t)})()"); print('índice de', g.evaluate('posicoes.l.length'), 'partidas em', t, 'ms;', g.evaluate("posicoes.pedacos.reduce((s,x)=>s+x.a.length,0)"), 'posições')
    r = g.evaluate("""() => { // 12 posições tiradas das próprias partidas, do começo ao final, contra a leitura com regras.js numa amostra
      const L = S.b.todas.filter((_, i) => i % 9 === 0), dentro = new Set(L), out = [];
      const alvos = []; for (let i = 0; i < 12; i++) { const x = L[(i * 997) % L.length], k = Math.min(x.c[12].length, [2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 30, 60][i]); let p = x.c[11] ? Regras.deFen(x.c[11]) : Regras.inicial(); for (let j = 0; j < k; j++) p = Regras.aplica(p, Regras.lances(p)[x.c[12].charCodeAt(j) - 40]); alvos.push([p, Regras.fen(p), 0]); }
      for (const x of L) { let p = x.c[11] ? Regras.deFen(x.c[11]) : Regras.inicial(); const viu = new Set(); for (let j = 0; ; j++) { const f = Regras.fen(p); for (const a of alvos) if (a[1] === f && !viu.has(a)) { viu.add(a); a[2]++; } const c = x.c[12][j]; if (!c) break; p = Regras.aplica(p, Regras.lances(p)[c.charCodeAt(0) - 40]); } }
      for (const [p, f, n] of alvos) { const t = performance.now(), q = posicoes.acha(p); out.push([n, q.filter(([x]) => dentro.has(x)).length, q.length, Math.round(performance.now() - t)]); } return out; }"""); print(r)
    assert all(a == b and a >= 1 and ms < 400 for a, b, c, ms in r), r
    # na tela: as duas ordens dão o mesmo número, e mais do que a ordem dos lances sozinha
    def poe(s): return g.evaluate("s=>{const a=arvore();let n=a.raiz;for(const t of s.split(' '))n=joga(n,Regras.acha(n.pos,t));abreAnalise(a);a.atual=n;cfg.guia='banco';pinta();return [contaLances('',codigoAte(n)).total.n,contaPosicao(n).total.n]}", s)
    a, b = poe('c3-d4 d6-c5 b2-c3 f6-g5 g3-h4'), poe('c3-d4 f6-g5 b2-c3 d6-c5 g3-h4'); print(a, b); assert a[1] == b[1] >= max(a[0], b[0])
    g.wait_for_selector('.explorador'); assert 'qualquer ordem' in g.inner_text('.ex-topo') and g.locator('[data-ex]').count() == 0; assert g.inner_text('.ex-topo strong').split()[0].replace('.', '') == str(b[1]); g.screenshot(path=F / 'explorador.png')
    soma = g.evaluate("[...contaPosicao(S.a.arv.atual).por.keys()].every(c=>Regras.lances(S.a.arv.atual.pos)[c.charCodeAt(0)-40])"); assert soma
    # partida guardada depois entra; escondida sai
    g.evaluate("lid.guarda([S.b.todas.find(x=>x.c[0][0]==='L').c.map((v,i)=>i?v:'Lteste1').join('\\t')])"); g.wait_for_timeout(200); assert not g.evaluate('posicoes.pronto()'); n = g.evaluate("posicoes.prepara().then(()=>[posicoes.pronto(),posicoes.l.filter(x=>x.c[0]==='Lteste1').length])"); assert n == [True, 1], n
    # busca avançada
    g.evaluate("troca('busca')"); g.screenshot(path=F / 'busca-antes.png'); g.click('[data-acao=bu-pos-usa]'); g.wait_for_function("S.b.pos?.ids"); g.wait_for_timeout(400); assert g.evaluate("S.b.pos.ids.size") >= b[1]; g.screenshot(path=F / 'busca.png')
    # abrir uma partida achada já cai na posição; Ver todas e o editor levam à mesma lista; cancelar volta à busca
    fen = g.evaluate('S.b.posFen'); n = g.evaluate('S.b.achadas.length'); g.locator('[data-jogada]').first.click(); assert g.evaluate('Regras.fen(S.a.arv.atual.pos)') == fen
    g.evaluate("cfg.guia='banco';pinta()"); g.screenshot(path=F / 'ver-todas.png'); g.click('[data-acao=ex-todas]'); g.wait_for_function(f"S.aba==='busca'&&S.b.achadas.length==={n}&&S.b.posFen==='{fen}'")
    g.click('[data-acao=bu-pos-monta]'); g.screenshot(path=F / 'monta.png'); g.click('[data-acao=ed-cancela]'); g.wait_for_selector('.posicao-busca.ligada'); g.click('[data-acao=bu-pos-monta]'); g.click('[data-acao=ed-inicial]'); g.click('[data-acao=ed-estuda]'); g.wait_for_function(f"S.aba==='busca'&&S.b.pos?.ids&&S.b.achadas.length>{n}")
    g.click('.posicao-busca [data-tira=posicao]'); assert g.evaluate("!temFiltro()&&S.b.achadas.length===S.b.todas.length")
    g.evaluate("abreEditor()"); g.click('[data-acao=ed-busca]'); g.wait_for_selector('.posicao-busca.ligada'); g.evaluate("ACAO['bu-limpa']()")
    # arquivo do PlayOK, como o site entrega
    p = g.evaluate("""(()=>{const a=lePdn('[Event "?"]\\n[Site "PlayOK"]\\n[Date "2025.12.23"]\\n[Round "-"]\\n[White "um"]\\n[Black "dois"]\\n[Result "0-1"]\\n[Time "00:00:16"]\\n[TimeControl "60"]\\n[GameType "26,W,8,8,A0,0"]\\n[WhiteElo "1176"]\\n[BlackElo "1305"]\\n\\n1. a3-b4 b6-a5 2. b2-a3 c7-b6 3. c1-b2 b6-c5 4. g3-f4 f6-e5 5. c3-d4 e5xc3 6.\\nb2xd4xb6 a7xc5 7. f2-g3 a5xc3 8. d2xb4 g7-f6 9. e1-d2 f6-g5 0-1');return caminho(ultimo(a.raiz)).length-1})()"""); assert p == 18, p
    assert not erros, erros
print('Posições OK')
