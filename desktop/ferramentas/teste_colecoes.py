"""Bases de partidas. Cliques reais em sessão isolada, sem tocar no perfil do usuário."""
from ponte import abre

inicio = """localStorage.setItem('sob.boas','true');
localStorage.setItem('sob.cfg',JSON.stringify({motorOn:false,threads:1,hash:16,
  buscaAtualizacoes:false,baseOferta:true}));"""

with abre(960, 640, inicio) as (g, erros):
    g.set_default_timeout(30000)
    j = g.evaluate

    def busca():
        g.wait_for_function('motor.ligado')
        j("novidades.mostra=async()=>{};baseFinais.oferece=()=>{}")
        g.wait_for_timeout(500)
        j("$('#nova-versao').open && $('#nova-versao').close()")
        j("troca('busca')")
        g.wait_for_selector('#bu-form')

    def acao(texto):
        g.locator('#form').get_by_role('button', name=texto, exact=True).click(timeout=5000)

    def opcoes(i=0):
        g.locator('[data-base-menu]').nth(i).click(timeout=5000)

    busca()
    total = j('S.b.todas.length')
    bases = j("""()=>{poeNaBase(criaBase('Minha base'),S.b.todas.slice(0,5));
      poeNaBase(criaBase('Finais'),S.b.todas.slice(0,2));
      redesenhaBusca();return dado('bases')}""")
    abrir = '[data-acao=bu-bases]'
    assert g.is_visible(abrir)
    g.select_option('#bu-base', bases[0]['id'])
    g.wait_for_function('S.b.achadas.length===5')
    g.click(abrir)
    opcoes()
    acao('Excluir base')
    assert 'Minha base' in g.inner_text('#form h2')
    g.keyboard.press('Enter')
    assert j("dado('bases')") == bases
    opcoes()
    acao('Excluir base')
    acao('Excluir base')
    assert j("dado('bases')") == bases[1:]
    assert j("S.b.achadas.length") == total and not g.input_value('#bu-base')
    acao('Fechar')
    g.reload()
    busca()
    assert j("dado('bases')") == bases[1:] and j('S.b.todas.length') == total
    g.click(abrir)
    opcoes()
    acao('Ver na busca')
    assert j("S.b.achadas.map(chaveBase).sort()") == sorted(bases[1]['ids'])
    g.click(abrir)
    acao('Nova base')
    g.fill('#form input', 'Finais')
    acao('Criar')
    opcoes(1)
    assert g.inner_text('#form h2') == 'Finais (2)'
    acao('Renomear')
    g.fill('#form input', 'Treino')
    acao('Salvar')
    opcoes(1)
    acao('Juntar com outra base…')
    g.select_option('#form [name=apaga]', '1')
    acao('Juntar')
    opcoes()
    assert g.inner_text('#form h2') == 'Treino'
    assert j("S.b.f.base === listaBases()[0].id && S.b.achadas.length === 2")
    acao('Compactar e tirar repetidas')
    opcoes()
    acao('Voltar às bases')
    g.keyboard.press('Escape')
    g.wait_for_selector('#form', state='hidden')
    assert not erros, erros
    print('OK: exclusão, cancelamento, persistência, filtro, criação, renomeação e junção')
