"""Exercita a P2 real com uma thread, sem atualização ou escrita no perfil do usuário."""
from ponte import D, abre

inicio = """localStorage.setItem('sob.cfg',JSON.stringify({versao:3,tempo:2,hash:16,threads:1,linhas:3,buscaAtualizacoes:false}));
const nativa=window.fetch;
window.fetch=(url,...args)=>String(url).startsWith('https:')?Promise.reject(Error('offline')):nativa(url,...args);"""
with abre(1262,838,inicio) as (g,erros):
    g.wait_for_function('motor.ligado')
    g.evaluate("novidades.mostra=async()=>{}; document.querySelectorAll('dialog[open]').forEach(d=>d.close()); 0")
    g.evaluate("baseFinais.oferece=()=>{}; abreTexto('1. e3-f4')")
    g.keyboard.press('ArrowDown')
    g.wait_for_function("agora()?.txt==='e3-f4' && !!agora().av")
    g.wait_for_function("!motor.atual && !S.vivo")
    assert g.evaluate("motor.nome.startsWith('Soberana ') && $('.motor-topo strong').textContent===motor.nome")
    assert g.evaluate("""() => {
        const m = new Motor();
        m.uciok = () => {};
        return [['2.0','2'],['3.0','3'],['2.1','2.1'],['3.1.0','3.1.0']].every(([a,b]) => {
            m.recebe('id name Soberana ' + a);
            return m.nome === 'Soberana ' + b;
        });
    }""")
    g.locator('.motor-topo').screenshot(path=D/'fotos/wdl/topo.png')
    print(g.inner_text('#motor-nota'),g.text_content('#barra-dica'))
    assert g.evaluate("agora().av.linhas[0].d>=1 && $('#motor-nota').textContent === $('#linhas b').textContent")
    g.screenshot(path=D/'fotos/wdl/abertura.png')
    g.click('[data-acao=mais]')
    g.wait_for_function('!motor.atual && !S.vivo')
    assert g.evaluate("agora().av.linhas[0].d>=1 && $$('#linhas .pv').length===4")
    g.click('#aprofundar')
    g.wait_for_function('S.vivo?.profunda && motor.atual!==null')
    g.click('#aprofundar')
    g.wait_for_function('!motor.atual')
    assert g.evaluate("""() => {
      const p = Regras.inicial();
      const a = 1 / WDL.posicao(1,p).nota;
      return fmt(a,p)==='+1,00' && fmt(-a,p)==='−1,00'
        && fmtLongo(a,p).includes('Brancas 50,0%') && fmtLongo(-a,p).includes('Pretas 50,0%')
        && fmt(0,p)==='0,00' && fmt(20996,p)==='+V2' && fmt(-20000,p)==='−V'
        && chanceBarra(0,p)===.5 && Math.abs(chanceBarra(51,p)+chanceBarra(-51,p)-1)<1e-9;
    }""")
    g.evaluate("cfg.revisao=300; revisa(lePdn('1. e3-f4 f6-g5 2. c3-b4'))")
    g.wait_for_function('S.a.resumo && !S.rev')
    assert g.evaluate("S.a.resumo.v.every((v,i)=>v===chanceBarra(S.a.resumo.notas[i],S.a.resumo.L[i].pos))")
    g.evaluate("revisa(lePdn('1. c3-b4'))")
    g.wait_for_function('S.a.resumo && !S.rev')
    g.evaluate('vai(S.a.resumo.L[1],{livre:true})')
    print(g.evaluate("[S.a.resumo.notas, agora().rv.tipo, agora().rv.A, agora().rv.B, explica(agora())]"))
    g.screenshot(path=D/'fotos/wdl/relatorio.png')
    assert g.evaluate("!agora().rv.ruim && !explica(agora()).includes('A chance')")
    assert g.evaluate("""() => {
        const n=agora(), original=notaExibida(n);
        n.cp=500; pinta();
        return notaExibida(n)===original && $('.aqui small').textContent===fmt(original,n.pos)
          && barraP===chanceBarra(original,n.pos) && Math.abs(valorRevisao(0,n.pos)-.5)<1e-12;
    }""")
    assert not erros, erros
    print('Interface OK')
