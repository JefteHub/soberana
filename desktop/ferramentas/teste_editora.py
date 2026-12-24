"""Livro: monta os cinco modelos, confere que nada vaza das páginas, gera PDF e Word. Fotos em fotos/editora."""
import base64, sys, zipfile, io, xml.dom.minidom as md
from ponte import abre, D
F = D / 'fotos/editora'; F.mkdir(parents=True, exist_ok=True)
MONTA = r"""async () => {
  await abreBancoLocal(); const L = S.b.banco.filter(x => x.q > 50 && x.q < 90 && +x.c[3] > 2100 && !x.c[11]).slice(0, 5), caps = [];
  const frases = ['As brancas entram na troca com a ideia de abrir o flanco esquerdo e ganhar tempos. Depois disso o jogo fica difícil para quem não conhece o plano.', 'O melhor. **Atenção** ao golpe em *e5*.', 'Um erro comum neste tipo de posição: a pedra avançada fica sem apoio e as pretas ganham a casa central.\nVale comparar com a partida anterior, em que o mesmo lance funcionou por causa da pedra em h4.'];
  for (const [i, x] of L.entries()) {
    const a = arvoreDe(x); a.cab.Event = 'Torneio de teste'; let n = a.raiz, k = 0;
    while (n.filhos[0]) {
      n = n.filhos[0]; k++; if (k % 7 === 3) n.com = frases[k % 3]; if (k % 9 === 4) marcaNo(n, [3, 2, 1, 5, 4][k % 5]);
      if (k % 11 === 5) { const o = Regras.lances(n.pai.pos).filter(m => Regras.nota(m) !== n.txt)[0]; if (o) { let v = joga(n.pai, o); for (let q = 0; q < 4; q++) { const l = Regras.lances(v.pos); if (!l.length) break; v = joga(v, l[0]); } v.com = 'e as brancas ficam melhor'; } }
      if (k === 21) n.des = [{ cam: [Regras.casa('c3'), Regras.casa('e5')], cor: '#1C5FC4' }];
    }
    caps.push(novoCap({ nome: i ? `${x.c[1]} x ${x.c[2]}` : 'A luta pelo centro', texto: i ? '' : 'Este capítulo mostra **como** disputar as casas centrais.\n# O plano\nTrocar cedo, avançar a pedra de c3 e manter a reserva em casa.', pdn: pdn(a) }));
  }
  for (const f of ['W:W21,22,27,K30:B5,12,13,K3', 'B:W21,25,26,31:B6,10,11,15', 'W:WK21,K28,K30:BK1']) {
    const a = arvore(Regras.deFen(f), f); let n = a.raiz; for (let i = 0; i < 5; i++) { const l = Regras.lances(n.pos); if (!l.length) break; n = joga(n, l[0]); }
    caps.push(novoCap({ nome: 'Posição de estudo', pdn: pdn(a) }));
  }
  const e = novoEstudo({ nome: 'Damas de verdade', sobre: 'Partidas comentadas para quem quer melhorar', caps });
  e.livro = { autor: 'Autor de Teste', ano: 'São Paulo, 2026', pref: 'Este livro nasceu de um caderno de anotações.\nEspero que ajude.', indice: true };
  S.e.lista.push(e); await salvaEstudo(e); abreEstudo(e);
}"""
so = [a for a in sys.argv[1:] if not a.isdigit()]; FOLHAS = [int(a) for a in sys.argv[1:] if a.isdigit()]
INICIO = """localStorage.setItem('sob.boas','true');localStorage.setItem('sob.cfg','{"baseOferta":true,"threads":1,"motorOn":false}')"""
with abre(1500, 900, inicio=INICIO) as (g, erros):
    g.set_default_timeout(9000); g.wait_for_function('motor.ligado'); g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300)
    g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    g.evaluate(MONTA); g.wait_for_timeout(300); g.screenshot(path=F / 'estudo.png'); g.click('.cab-estudo [data-acao=es-livro]')
    pronto = "ED.R && $('#ed-rolo .prensa')?.dataset.pronto && /página/.test($('#ed-info').textContent) && !/Mont/.test($('#ed-info').textContent)"
    try: g.wait_for_function(pronto, timeout=9000)
    except Exception: print(g.evaluate("[$('#ed-info').textContent,!!ED.R,$('#ed-rolo .prensa')?.dataset.pronto,$('#ed-palco').children.length].join()"), erros); g.screenshot(path=F / 'erro.png'); raise SystemExit(1)
    for m in so or ['classico', 'revista', 'moderno', 'soberana', 'caderno']:
        g.evaluate("ED.R=null"); g.click(f'[data-ed-modelo={m}]')
        try: g.wait_for_function(pronto)
        except Exception: print(m, g.evaluate("$('#ed-info').textContent"), erros); raise
        vaza = g.evaluate("[...$$('#ed-rolo .col')].filter(c=>c.scrollHeight>c.clientHeight+2||c.scrollWidth>c.clientWidth+2).length"); n = g.evaluate("ED.R.total")
        brancas = g.evaluate("[...$$('#ed-rolo .folha:not(.capa)')].filter(f=>!f.innerText.trim()&&!f.querySelector('svg')).length")
        falta = g.evaluate("(()=>{const t=$('#ed-rolo').textContent;return ED.o.exer?0:ED.x.caps.flatMap(c=>caminho(ultimo(arvoreCap(c).raiz)).slice(1).map(n=>n.txt)).filter(x=>!t.includes(x)).length})()")
        g.screenshot(path=F / f'{m}.png'); print(m, 'páginas', n, 'vaza', vaza, 'em branco', brancas, 'faltam', falta, flush=True)
        assert not vaza and not brancas and not falta
        g.evaluate("()=>{const p=$('#ed-rolo .prensa');$('#ed-rolo').style.transform='none';$('#editora').style.gridTemplateColumns='0 1fr'}")
        for i in FOLHAS: g.locator('#ed-rolo .folha').nth(i if i < n else n - 1).screenshot(path=F / f'{m}-{i}.png')
        g.evaluate("()=>{$('#editora').style.gridTemplateColumns='';escalaLivro()}")
        g.evaluate("()=>{window.__pdf=comImpressao(()=>new Promise(r=>window.__solta=r))}"); g.wait_for_function('!!window.__solta')
        g.pdf(path=F / f'{m}.pdf', prefer_css_page_size=True, print_background=True); g.evaluate("__solta();window.__solta=null"); g.wait_for_timeout(100)
        d = base64.b64decode(g.evaluate("livroWord(ED.x,ED.o,ED.R).then(base64De)")); (F / f'{m}.docx').write_bytes(d); z = zipfile.ZipFile(io.BytesIO(d)); assert z.testzip() is None
        for k in z.namelist():
            if k.endswith(('.xml', '.rels')): md.parseString(z.read(k))
    # ida e volta: diagrama marcado e texto do capítulo sobrevivem ao PDN
    assert g.evaluate("(()=>{const c=S.e.est.caps[0],a=lerCap(c.pdn);a.raiz.filhos[0].dia=true;const b=lerCap(pdn(a));const y=capsDe(textoEstudo({...S.e.est,caps:[c]}))[0];return b.raiz.filhos[0].dia===true&&y.texto===c.texto})()")
    g.click('[data-ed-acao=fecha]'); g.evaluate("fechaEstudo()"); g.wait_for_timeout(200); g.screenshot(path=F / 'lista.png')
    assert not erros, erros
    print('Editora OK')
