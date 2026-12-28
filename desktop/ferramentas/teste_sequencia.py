"""Busca em sequência, esconder, guardar na busca, nome próprio e 7 linhas. Sem engine e sem internet. uso: teste_sequencia.py <pasta das fotos>"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ui = Path(__file__).resolve().parents[1] / 'ui'; fotos = Path(sys.argv[1]); fotos.mkdir(parents=True, exist_ok=True)
with (ui / 'partidas/banco.txt').open(encoding='utf8') as f:
    amostra = [next(f).rstrip('\n') for _ in range(60)]


def local(r):
    url = r.request.url
    if not url.startswith('http://localhost/'): return r.abort()
    nome = url.split('localhost/')[1]
    if nome == 'partidas/banco.txt': return r.fulfill(body='\n'.join(amostra))
    if nome == 'partidas/campeonatos.txt': return r.fulfill(body='')
    if nome.endswith('.json'): return r.fulfill(body='[]')
    r.fulfill(path=ui / nome)


with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', args=['--disable-gpu']); g = b.new_page(viewport={'width': 1280, 'height': 760}); g.set_default_timeout(5000); erros = []
    g.on('pageerror', lambda e: erros.append((e.stack or str(e))[:600])); g.route('**/*', local)
    g.add_init_script("""if(!localStorage.getItem('sob.cfg'))localStorage.setItem('sob.cfg','{"motorOn":false,"threads":1}');window.salvo=[];
    window.__TAURI__={event:{listen:async()=>{}},core:{invoke:async(n,a)=>{if(n==='arquivo_salva'){salvo.push(a.texto);return true}throw Error('Sem engine no teste')}}};""")
    j = g.evaluate; foto = lambda n: g.screenshot(path=fotos / f'{n}.png')
    def abre():
        g.goto('http://localhost/index.html'); g.wait_for_timeout(700); j("document.querySelectorAll('dialog[open]').forEach(d=>d.close());novidades.mostra=async()=>{};troca('busca')"); g.wait_for_selector('[data-jogada]')
    abre(); total = j('S.b.todas.length'); assert total == 60
    # uma depois da outra, na mesma aba
    g.click('[data-jogada="0"]'); g.wait_for_selector('.sequencia'); abas = j('docs.l.length'); foto('1-sequencia')
    assert '1 de 60' in g.inner_text('.sequencia'); assert g.locator('[data-acao=seq-volta]').is_disabled()
    nome = lambda i: j(f"[S.b.achadas[{i}].c[1],S.b.achadas[{i}].c[2]]")
    for i in range(1, 6):
        g.click('[data-acao=seq-proxima]'); assert j('[S.a.arv.cab.White,S.a.arv.cab.Black]') == nome(i) and j('docs.l.length') == abas
        assert g.inner_text('#lado-baixo span') in nome(i)
    g.keyboard.press('PageUp'); assert '5 de 60' in g.inner_text('.sequencia')
    # o que a pessoa mudou numa partida fica quando ela volta
    j("S.a.arv.raiz.filhos[0].com='minha nota';0"); g.keyboard.press('PageDown'); assert j("S.a.arv.raiz.filhos[0].com") != 'minha nota'
    g.keyboard.press('PageUp'); assert j("S.a.arv.raiz.filhos[0].com") == 'minha nota'
    # mudou: outra busca abre aba nova; não mudou: aproveita a mesma
    g.click('[data-acao=seq-lista]'); g.wait_for_selector('#lista-seq'); foto('1b-lista'); assert g.locator('#lista-seq [data-seq]').count() == 60
    g.keyboard.press('Escape'); assert g.locator('#lista-seq').count() == 0; g.click('[data-acao=seq-lista]'); g.click('#lista-seq .volta-seq'); g.wait_for_selector('[data-jogada]'); g.click('[data-jogada="9"]'); g.wait_for_selector('.sequencia'); assert j('docs.l.length') == abas + 1
    j("troca('busca')"); g.click('[data-jogada="12"]'); g.wait_for_selector('.sequencia'); assert j('docs.l.length') == abas + 1 and '13 de 60' in g.inner_text('.sequencia')
    # sete linhas
    for _ in range(8):
        if g.locator('[data-acao=mais]').is_enabled(): g.click('[data-acao=mais]')
    assert j('cfg.linhas') == 7; foto('2-sete')
    # tirar da busca: esconder e excluir, pela lista e pelo tabuleiro
    j("troca('busca')"); quem = nome(0)[0]; conta = lambda q: j("q=>S.b.completas.filter(x=>x.b===q.toLowerCase()||x.p===q.toLowerCase()).length", q); n = conta(quem)
    def tira(que, como, *cliques):
        g.wait_for_selector('.tira-busca'); g.locator(f'.tira-busca [name=que][value="{que}"]').check(); g.locator(f'.tira-busca [value={como}]').check()
        if cliques: foto(cliques[0])
        g.click('.tira-busca .forte')
        if como == 'exclui': assert 'Confirmar' in g.inner_text('.tira-busca .forte'); g.click('.tira-busca .forte')
        g.wait_for_function("!$('#form').open")
    g.click('[data-menu-jogada="0"]'); foto('3-menu'); g.get_by_text('Esconder ou excluir…').click(); g.wait_for_selector('.tira-busca'); g.click('.tira-busca [data-fecha]'); assert j('S.b.todas.length') == 60, 'cancelar não tira nada'
    g.click('[data-menu-jogada="0"]'); g.get_by_text('Esconder ou excluir…').click(); tira(0, 'esconde', '3b-tira'); assert j('S.b.todas.length') == 59
    j("tiraDaBusca(S.b.completas.find(x=>x.b===%r||x.p===%r))" % (quem.lower(), quem.lower())); k = j("q=>[...document.querySelectorAll('.opcao-tira b')].findIndex(b=>b.textContent==='Todas de '+q)", quem); tira(k, 'esconde'); assert j('S.b.todas.length') == 60 - n
    foto('4-busca'); g.click('#bu-escondidas'); foto('5-fora'); g.click('[data-salva-fora]'); g.wait_for_timeout(100); assert j('salvo.length') == 1 and j('dividePdn(salvo[0]).length') == n; j('salvo.length=0'); g.click('#form [data-fecha]')
    abre(); assert j('S.b.todas.length') == 60 - n, 'continua escondida ao reabrir'
    g.click('#bu-escondidas'); g.click('[data-volta-tudo]'); assert j('S.b.todas.length') == 60; g.click('#form [data-fecha]'); assert g.locator('#bu-escondidas').is_hidden()
    g.click('[data-jogada="3"]'); g.wait_for_selector('.sequencia'); prox = nome(4); g.click('[data-acao=seq-mais]'); foto('5b-mais'); g.get_by_text('Esconder ou excluir…').click(); tira(0, 'exclui', '5c-exclui')
    assert j('[S.a.arv.cab.White,S.a.arv.cab.Black]') == prox and '4 de 59' in g.inner_text('.sequencia') and j('S.b.todas.length') == 59, 'do tabuleiro vai para a seguinte'
    abre(); assert j('S.b.todas.length') == 59; g.click('#bu-escondidas'); g.click('[data-volta-excluidas]'); assert j('S.b.todas.length') == 60; g.click('#form [data-fecha]')
    # uma partida importada é apagada de verdade
    j("importaPartidas('[White \"Zeca\"]\\n[Black \"Tonho\"]\\n\\n1. c3-d4 f6-g5 *')"); g.wait_for_function('S.b.todas.length===61'); j("S.b.f={...VAZIA};procura();tiraDaBusca(S.b.minhas[0])"); tira(0, 'exclui'); assert j('S.b.todas.length') == 60; abre(); assert j('S.b.minhas.length') == 0
    # excluir por regra: conta certo, uma ou todas as regras, só some depois de confirmar, e o que é da pessoa é apagado
    j("importaPartidas('[White \"Zeca\"]\\n[Black \"Tonho\"]\\n[WhiteElo \"1200\"]\\n[BlackElo \"1300\"]\\n\\n1. c3-d4 f6-g5 *')"); g.wait_for_function('S.b.todas.length===61'); j("S.b.f={...VAZIA};S.b.velha=true;troca('busca')")
    g.click('[data-acao=bu-exclui]'); regra = lambda k, v: (g.fill(f'[data-regra-v={k}]', str(v)), g.wait_for_timeout(200)); sai = lambda: j("+($('.limpa-busca .forte').textContent.match(/\\d+/)||[0])[0]")
    curtas = lambda n: j('n=>S.b.todas.filter(x=>Math.ceil(x.q/2)<=n).length', n); fracas = lambda n: j('n=>S.b.todas.filter(x=>x.c[3]&&x.c[4]&&(+x.c[3]+ +x.c[4])/2<n).length', n)
    regra('curta', 30); assert sai() == curtas(30) > 1; regra('fraca', 1700); foto('5d-regras'); uma = sai(); g.select_option('#limpa-junta', 'todas'); g.wait_for_timeout(200); ambas = sai()
    assert uma + ambas == curtas(30) + fracas(1700) and uma > ambas, (uma, ambas, curtas(30), fracas(1700))
    g.uncheck('[data-regra=fraca]'); g.check('.limpa-busca [value=exclui]'); regra('curta', 30); n = sai(); g.click('.limpa-busca .forte'); assert j('S.b.todas.length') == 61 and 'Confirmar' in g.inner_text('.limpa-busca .forte'); g.click('.amostra-limpa summary'); foto('5e-confirma')
    regra('curta', 29); assert 'Confirmar' not in g.inner_text('.limpa-busca .forte'), 'mudar a regra pede confirmação de novo'; regra('curta', 30); g.click('.limpa-busca .forte'); g.click('.limpa-busca .forte'); g.wait_for_function("!$('#form').open"); assert j('S.b.todas.length') == 61 - n
    foto('5f-depois'); abre(); assert j('S.b.todas.length') == 61 - n and j('S.b.minhas.length') == 0; g.click('#bu-escondidas'); g.click('[data-volta-excluidas]'); assert j('S.b.todas.length') == 60; g.click('#form [data-fecha]')
    # abre na análise, com o nome da abertura; a teoria vale em outra ordem de lances
    j("cfg.guia='relatorio'"); g.click('[data-jogada="0"]'); g.wait_for_selector('.sequencia'); assert j('cfg.guia') == 'analise'
    assert j("aberturaNo(ultimo(lePdn('1. c3-b4 b6-a5 2. b4-c5 *').raiz))") == 'Defesa Russa'
    j("abreAnalise(lePdn('1. c3-d4 f6-e5 *'))"); assert g.inner_text('.nome-abertura') == 'Kelso'
    assert j("!!livroDe(S.a.arv,ultimo(S.a.arv.raiz)) && !livroDe(S.a.arv,ultimo(lePdn('1. c3-d4 f6-e5 2. d4xf6 g7xe5 3. a3-b4 h8-g7 *').raiz))"), 'h8-g7 não é teoria'
    # guardar na busca, com comentário, e atualizar sem repetir
    j("abreAnalise(lePdn('1. c3-d4 {boa} f6-g5 (1... d6-c5) 2. b2-c3 *'))"); g.click('[data-acao=guarda-busca]'); g.wait_for_selector('#form [name=w]'); foto('6-guarda')
    g.fill('#form [name=w]', 'Fulano'); g.fill('#form [name=b]', 'Beltrano'); g.select_option('#form [name=res]', '2-0'); g.click('#form .forte'); g.wait_for_function("S.b.todas.length===61")
    j("S.a.arv.raiz.filhos[0].com='melhor';0"); g.click('[data-acao=guarda-busca]'); g.wait_for_selector('#form [name=w]'); g.click('#form .forte'); g.wait_for_function("S.b.minhas[0].pdn.includes('melhor')"); assert j('S.b.todas.length') == 61
    abre(); assert j("S.b.minhas.length===1 && S.b.minhas[0].pdn.includes('melhor') && S.b.minhas[0].pdn.includes('d6-c5')"); j("S.b.f.j1='fulano';procura()"); assert j('S.b.achadas.length') == 1
    # nome próprio: na busca, no tabuleiro e no arquivo salvo
    j("""dado('partidas',[{eu:1,t:'[White "Você"]\\n[Black "Soberana (8)"]\\n[Date "2026.12.28"]\\n[Result "0-2"]\\n\\n1. c3-d4 f6-g5 2. b2-c3 0-2'}]);0""")
    j("$('#abre-ajustes').click()"); g.click('[data-aj=aj-s-sistema]'); g.fill('#aj-nome', 'Marcos'); foto('7-nome'); j("$('#ajustes').close()"); g.wait_for_timeout(200); assert j('cfg.meuNome') == 'Marcos'
    j("S.b.f={...VAZIA,j1:'marcos'};troca('inicio');troca('busca')"); g.wait_for_timeout(200); j("procura();listaBusca()"); assert j('S.b.achadas.length') == 1 and 'Marcos' in g.inner_text('#bu-lista')
    g.click('[data-jogada="0"]'); g.wait_for_timeout(200); assert 'Marcos' in g.inner_text('#lado-baixo') and j("nomeDoc(docAtual())").startswith('Marcos'); assert j("S.a.arv.cab.White") == 'Você'
    j("ACAO.salva()"); g.wait_for_timeout(100); assert '[White "Marcos"]' in j('salvo[0]')
    j("voltaPadrao()"); assert j('cfg.meuNome') == 'Marcos'
    assert not erros, erros; print('Sequência OK'); b.close()
