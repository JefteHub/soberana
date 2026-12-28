"""Escrever o livro: capítulos, formatação, colar do Word, diagrama, imagem, página nova, lances no meio do texto, PDF e Word."""
import base64, io, zipfile, xml.dom.minidom as md
from ponte import abre, D
F = D / 'fotos/escreve'; F.mkdir(parents=True, exist_ok=True)
INICIO = """localStorage.setItem('sob.boas','true');localStorage.getItem('sob.cfg')||localStorage.setItem('sob.cfg','{"baseOferta":true,"threads":1,"motorOn":false}')"""
with abre(1500, 900, inicio=INICIO) as (g, erros):
    g.set_default_timeout(9000); g.wait_for_function('motor.ligado'); g.evaluate("novidades.mostra=async()=>{}"); g.wait_for_timeout(300); g.evaluate("$('#nova-versao').open&&$('#nova-versao').close()")
    pronto = "ED.R && !timerEscrita && $('#ed-rolo .prensa')?.dataset.pronto && /^\\d+ página/.test($('#ed-info').textContent)"
    foto = lambda n: (g.wait_for_timeout(200), g.screenshot(path=F / (n + '.png')))
    T = lambda: g.evaluate("capEscrita().texto")
    # um livro novo já abre na folha de escrever
    g.evaluate("troca('estudos')"); g.evaluate("editaEstudo()"); g.fill('#form [name=nome]', 'Meu livro de damas'); g.select_option('#form [name=molde]', 'livro'); g.click('#form .forte')
    g.wait_for_selector('#es-texto'); g.wait_for_function(pronto); foto('1-novo'); assert g.locator('#ed-caps li').count() == 4
    g.click('[data-es-cap]:has-text("Capítulo 1")'); g.fill('#es-nome', 'A pedra de c5'); g.click('#es-texto')
    g.keyboard.type('A casa c5 decide '); g.keyboard.press('Control+b'); g.keyboard.type('muitas partidas'); g.keyboard.press('Control+b'); g.keyboard.type('. Veja o motivo.'); g.keyboard.press('Enter')
    g.select_option('#es-estilo', 'h3'); g.keyboard.type('O plano'); g.keyboard.press('Enter'); g.select_option('#es-estilo', 'p')
    g.click('[data-es=insertUnorderedList]'); g.keyboard.type('Trocar cedo'); g.keyboard.press('Enter'); g.keyboard.type('Guardar a base'); g.keyboard.press('Enter'); g.keyboard.press('Enter'); g.keyboard.type('Fim da lista.')
    print(repr(T())); assert T() == 'A casa c5 decide **muitas partidas**. Veja o motivo.\n# O plano\n- Trocar cedo\n- Guardar a base\nFim da lista.', T()
    # desfazer de verdade
    g.keyboard.press('Home'); g.keyboard.press('End'); g.keyboard.type(' Errado aqui'); g.keyboard.press('Control+z'); assert T().endswith('Fim da lista.'), T()
    # diagrama por abertura, com legenda; depois muda a largura; depois imagem e página nova
    g.click('[data-es=diagrama]'); g.select_option('#form [data-de=ab]', label='Alma'); foto('2-diagrama'); g.click('#form .forte'); assert '[diagrama ' in T() and '|Alma|' in T(), T()
    g.click('#es-texto figure'); g.evaluate("(()=>{const r=$('#form [data-de=larg]');r.value=45;r.dispatchEvent(new Event('input',{bubbles:true}))})()"); g.click('#form .forte'); assert '|Alma|45]' in T()
    png = base64.b64decode(g.evaluate("(()=>{const c=document.createElement('canvas');c.width=900;c.height=500;const x=c.getContext('2d');x.fillStyle='#357';x.fillRect(0,0,900,500);x.fillStyle='#fc5';x.fillRect(300,100,300,300);return c.toDataURL().split(',')[1]})()"))
    g.set_input_files('#es-arquivo', {'name': 'foto.png', 'mimeType': 'image/png', 'buffer': png}); g.wait_for_function("/\\[imagem /.test(capEscrita().texto)"); g.click('[data-es=pagina]'); assert T().rstrip().endswith('---'), T()
    # colar do Word: fica a formatação, some o lixo
    g.evaluate("""()=>{const f=$('#es-texto');f.focus();getSelection().selectAllChildren(f.lastElementChild);getSelection().collapseToEnd();const d=new DataTransfer();d.setData('text/html','<html><head><style>p{color:red}</style></head><body><h1>Do Word</h1><p class=MsoNormal><span style="font-weight:bold">Negrito</span> e <i>itálico</i><o:p></o:p></p><ul><li>um</li><li>dois</li></ul></body></html>');d.setData('text/plain','Do Word');f.lastElementChild.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))}""")
    print(repr(T()[-90:])); assert T().endswith('# Do Word\n**Negrito** e *itálico*\n- um\n- dois'), T()
    # o texto salvo volta igual para a folha
    a = T(); assert g.evaluate("(()=>{const d=document.createElement('div');d.innerHTML=htmlTexto(capEscrita().texto);return textoDaFolha(d)})()") == a
    g.wait_for_function(pronto); foto('3-escrito')
    assert g.evaluate("[...$$('#ed-rolo .col')].filter(c=>c.scrollHeight>c.clientHeight+2).length") == 0 and g.locator('#ed-rolo figure img').count() == 1
    # lances: comentário e diagrama; a partida no meio do texto
    g.evaluate("""()=>{const c=capEscrita(),a=arvore();let n=a.raiz;for(const t of 'c3-d4 d6-c5 b2-c3 f6-g5 c3-b4 g5-h4'.split(' '))n=joga(n,Regras.acha(n.pos,t));c.pdn=pdn(a);c.texto='Antes da partida.\\n[partida]\\nDepois da partida.';pintaEscrita()}""")
    g.click('[data-es-lance="4"]'); g.fill('#es-com', 'Aqui está a Alma.'); g.check('#es-dia'); g.wait_for_timeout(100); g.wait_for_function(pronto); foto('4-lances')
    o = g.evaluate("$('#ed-rolo').textContent"); assert o.index('Antes da partida') < o.index('Aqui está a Alma') < o.index('Depois da partida')
    # capítulos: novo, ordem, página nova ou na mesma, excluir pede certeza
    g.click('[data-es=novo]'); assert g.locator('#ed-caps li').count() == 5; g.fill('#es-nome', 'Outro'); n0 = g.evaluate("ED.x.caps.findIndex(c=>c.nome==='Outro')")
    g.locator('#ed-caps [data-es-menu]').nth(n0).click(); foto('5-menu'); g.click('#menu button:has-text("Mover para cima")'); assert g.evaluate("ED.x.caps.findIndex(c=>c.nome==='Outro')") == n0 - 1
    g.wait_for_function(pronto); p = g.evaluate("ED.R.total"); g.evaluate("ED.x.caps.forEach((c,i)=>{if(i)c.pagina='nao'});ED.R=null;montaLivro()"); g.wait_for_function(pronto); assert g.evaluate("ED.R.total") < p, p
    g.locator('#ed-caps [data-es-menu]').nth(n0 - 1).click(); b = g.locator('#menu .excluir'); b.click(); b.click(); assert g.locator('#ed-caps li').count() == 4
    # Word válido com imagem, lista e quebra; aparência continua igual; tela menor
    g.wait_for_function(pronto); g.evaluate("(()=>{const c=ED.x.caps[0],k=Object.keys(ED.x.imagens)[0];c.texto='- item\\n> citado\\n>< no meio\\n[imagem '+k+'|Legenda|60]\\n---\\nFim';pintaEscrita();ED.R=null;return montaLivro()})()"); g.wait_for_function(pronto)
    z = zipfile.ZipFile(io.BytesIO(base64.b64decode(g.evaluate("livroWord(ED.x,ED.o,ED.R).then(base64De)")))); assert z.testzip() is None; x = z.read('word/document.xml').decode(); md.parseString(x); assert 'Legenda' in x and 'w:type="page"' in x
    g.click('[data-ed-modo=visual]'); foto('6-aparencia'); assert g.locator('#ed-opcoes').is_visible() and not g.locator('#ed-caps').is_visible(); g.click('[data-ed-modo=escreve]')
    g.set_viewport_size(dict(width=1024, height=700)); foto('7-menor'); assert g.evaluate("$('#ed-escreve').scrollWidth<=$('#ed-escreve').clientWidth"); g.set_viewport_size(dict(width=1500, height=900))
    # fechar e abrir de novo guarda tudo, e a leitura no estudo mostra o mesmo
    nomes = g.evaluate("ED.x.caps.map(c=>c.nome).join()"); g.click('[data-ed-acao=fecha]'); foto('8-estudo'); g.evaluate("modoLeitura(true)"); foto('9-leitura'); assert g.locator('.leitura figure img').count() == 1 or g.evaluate("S.e.cap!==S.e.est.caps[0]")
    g.reload(); g.wait_for_function('motor.ligado'); g.evaluate("carregaEstudos()"); g.wait_for_function("S.e.lista?.length"); assert g.evaluate("S.e.lista.at(-1).caps.map(c=>c.nome).join()") == nomes
    assert not erros, erros
    print('Escrever OK')
