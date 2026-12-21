"""Mede o custo síncrono de arrastar, soltar e tocar o som com perfil limpo."""
from ponte import D, abre
import sys

inicio = """
localStorage.setItem('sob.cfg', JSON.stringify({versao:3,threads:1,hash:16,tempo:2,buscaAtualizacoes:false}));
window.medidas=[];
window.AudioContext=new Proxy(window.AudioContext,{construct(alvo,args) {
  const t=performance.now(), a=new alvo(...args);
  medidas.push(['audio',performance.now()-t]);
  return a;
}});
"""
with abre(1262,838,inicio) as (g,erros):
    g.wait_for_function("motor.ligado")
    g.evaluate("""() => {
        baseFinais.oferece=()=>{};
        abreAnalise(arvore());
        for(const k of ['desce','sobe']) {
          const original=tab[k];
          tab[k]=function(...args) {
            const t=performance.now();
            try {return original.apply(this,args)}
            finally {medidas.push([k,performance.now()-t])}
          }
        }
    }""")
    def xy(casa):
        return g.evaluate("""n=>{ const b=tab.svg.getBoundingClientRect(),[x,y]=tab.xy(Regras.casa(n));
          return [b.left+x*b.width/800,b.top+y*b.height/800]}""",casa)
    for a,b in [('c3','d4'),('f6','e5'),('d4','f6')]:
        g.mouse.move(*xy(a))
        g.mouse.down()
        g.mouse.move(*xy(b),steps=4)
        g.mouse.up()
        g.wait_for_timeout(200)
        assert g.evaluate('n=>agora()?.m?.cam.at(-1)===Regras.casa(n)',b)
    dados=g.evaluate('medidas')
    print(dados,g.evaluate('[S.abertura,audio?.state]'),flush=True)
    if 'antes' not in sys.argv:
        assert sum(k=='audio' for k,_ in dados)==1
        assert dados[0][0]=='audio' and g.evaluate("audio.state==='running'")
        g.screenshot(path=D/'fotos/primeiro-lance.png')
    assert not erros,erros
