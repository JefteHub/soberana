"""Regressões de arraste, reprodução de PDN e resposta da engine."""
from ponte import D, abre

inicio = """localStorage.setItem('sob.cfg', JSON.stringify({versao:3, threads:1, hash:16,
    motorOn:false, buscaAtualizacoes:false, unico:false, nivel:0, cor:'b'}));
const original = window.fetch;
window.fetch=(url,...args)=>/^https:|novidades\.json/.test(String(url))?Promise.reject(Error('offline')):original(url,...args);"""

with abre(1262, 838, inicio) as (g, erros):
    js = g.evaluate
    def xy(casa):
        return js("""c=>{const b=$('#tab').getBoundingClientRect(),[x,y]=tab.xy(Regras.casa(c));
            return [b.left+x*b.width/800,b.top+y*b.height/800]}""", casa)

    def arrasta(a,b):
        g.wait_for_function('podeJogar()')
        g.mouse.move(*xy(a))
        g.mouse.down()
        g.mouse.move(*xy(b), steps=5)
        g.mouse.up()

    g.wait_for_function('motor.ligado')
    js("baseFinais.oferece=()=>{}; abreTexto('1. c3-d4 f6-g5')")
    arrasta('e3','f4')
    assert js("agora().txt==='e3-f4' && S.a.arv.raiz.filhos.length===2")
    g.screenshot(path=D/'fotos/wdl/voltar.png')
    g.click('[data-acao=desfaz]')
    assert js("!agora().pai && agora().filhos.length===1 && ultimo(agora()).txt==='f6-g5'")
    arrasta('c3','d4')
    g.keyboard.press('Control+z')
    assert js("!agora().pai && ultimo(agora()).txt==='f6-g5'")
    js("cfg.unico=true; abreTexto('1. c3-b4'); vai(ultimo(S.a.arv.raiz),{livre:true})")
    arrasta('d6','c5')
    g.wait_for_function('caminho(agora()).length>=4 && podeJogar()')
    g.keyboard.press('Control+z')
    assert js("agora().txt==='c3-b4' && !agora().filhos.length")
    js("cfg.unico=false; abreTexto('W:Wa1:Bb2,d4')")
    arrasta('a1','c3')
    assert js("tab.sel.cam.length===2")
    g.keyboard.press('Control+z')
    assert js("!tab.sel && !agora().pai")
    arrasta('a1','e5')
    assert js("!!acabou(agora())")
    g.keyboard.press('Control+z')
    assert js('podeJogar() && !agora().filhos.length')

    js("cfg.cronometro=true; cfg.minutos=1; cfg.incremento=2; troca('jogar'); comeca()")
    arrasta('c3','d4')
    assert js("S.j.pensando")
    g.keyboard.press('Control+z')
    g.wait_for_timeout(750)
    assert js("!S.j.pensando && !agora().filhos.length && restante(S.j,1)===60000")
    arrasta('e3','f4')
    g.wait_for_function('!S.j.pensando && podeJogar() && S.j.relogio.desde')
    g.click('[data-acao=desfaz]')
    assert js('!agora().pai && !S.j.relogio.desde && S.j.relogio[-1]===60000 && restante(S.j,1)===60000')
    js("cfg.cronometro=false; S.j=montagem(lePdn('W:Wa1:Bb2,d4')); comeca()")
    arrasta('a1','e5')
    assert js("S.j.fim?.vence===1")
    g.click('[data-acao=desfaz]')
    assert js("!S.j.fim && !S.j.arv.cab.Result && podeJogar() && dado('partidas').length===1")
    js("cfg.cor='p'; S.j=montagem(); comeca()")
    g.wait_for_function('podeJogar()')
    assert g.is_disabled('[data-acao=desfaz]')
    js("lanceHumano(Regras.lances(agora().pos)[0],false)")
    g.keyboard.press('Control+z')
    assert js("agora().pai===S.j.arv.raiz && agora().pos.vez===-1 && podeJogar()")
    assert not erros, erros
    print('Desfazer OK')
