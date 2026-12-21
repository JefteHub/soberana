"""Perfil descartável e sem conexão."""
from ponte import D, abre
import json
inicio="""localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:1,hash:16,motorOn:false,buscaAtualizacoes:false}));
const nativa=window.fetch;
window.fetch=(url,...args)=>String(url).startsWith('https:')?Promise.reject(Error('offline')):nativa(url,...args);"""
pasta=D/'fotos/revisao'
pasta.mkdir(exist_ok=True)
with abre(1262,838,inicio) as (g,erros):
    j=g.evaluate
    g.wait_for_function('motor.ligado')
    j("novidades.mostra=async()=>{}"); g.wait_for_timeout(500); j("$('#nova-versao').open&&$('#nova-versao').close()")
    j("baseFinais.oferece=()=>{};cfg.revisao=300;revisa(lePdn('1. c3-b4 f6-e5'))")
    g.wait_for_function("S.a.resumo&&!S.rev")
    j("""()=>{vai(S.a.resumo.L[1]);
        const casas=[...tab.g.marcas.querySelectorAll('.ult.l')];
        if(!tab.animando || casas.length!==2 || casas.some(c=>getComputedStyle(c).fill!=='rgb(191, 150, 88)'))
            throw Error('Cor atrasada ou sem teoria')}""")
    g.wait_for_function('!tab.animando')
    assert j("agora().cl==='l' && agora().rv.pessoas>0")
    assert j("['#selos','.treino'].every(s=>document.querySelector(s+' path.livro'))")
    g.screenshot(path=pasta/'teorico.png')
    j("""()=>{const p=Regras.deFen('B:Wa3,g3,h4,b2,d2,e1:Bd6,h6,a5,c5,e5,f8'),a=arvore(p,Regras.fen(p));
      const n=joga(a.raiz,Regras.acha(p,'f8-e7'));joga(n,Regras.acha(n.pos,'g3-f4'));return revisa(a)}""")
    j("vai(S.a.resumo.L[1],{livre:true})")
    print(j('[agora().cl,explica(agora()),agora().rv.resposta]'))
    assert j("agora().cl!=='b'")
    g.screenshot(path=pasta/'preparacao.png')
    j("""()=>{const p=Regras.deFen('W:W14,15,18,23,25,26,27,28,30,31,32:B1,3,4,5,6,7,9,12,13,16,20'),a=arvore(p,Regras.fen(p));
      const n=joga(a.raiz,Regras.acha(p,'b2-a3'));abreAnalise(a);
      resume(S.a,[a.raiz,n],[{cp:0,l:[{pv:['b2-a3'],cp:0}]},{cp:-50,l:[{pv:'e7-d6 c5xe7 f8xd6xf4 f2-g3 h4xf2 e1xg3xe5'.split(' '),cp:-50}]}],0);
      return vai(n,{livre:true})}""")
    assert j("agora().cl==='b'")
    antes=j('[agora().id,pdn(S.a.arv)]')
    g.click('[data-acao=rv-explica]')
    g.wait_for_function('S.explicando.i===1')
    g.click('[data-acao=rv-play]')
    g.click('[data-acao=rv-passo]')
    g.wait_for_function('!tab.animando')
    g.screenshot(path=pasta/'explicar.png')
    g.click('[data-acao=rv-entendi]')
    assert j('[agora().id,pdn(S.a.arv)]')==antes
    assert j('!S.explicando && tab.pos===agora().pos')
    if (pasta/'amostra.jsonl').exists():
        with open(pasta/'amostra.jsonl',encoding='utf8') as f:
            a=next(x for x in map(json.loads,f) if len(x['l'].split())>55)
        j("""g=>{const a=lePdn(g.l),L=caminho(ultimo(a.raiz));abreAnalise(a);
        const q=g.q.map((v,i)=>{const l=v.filter(Boolean).map(([cp,d,t])=>({cp:cp*L[i].pos.vez,d,pv:t.split(' ')}));return {cp:l[0]?.cp||0,l}});
        resume(S.a,L,q,0);return vai(L[0],{livre:true})}""",{'l':a['l'],'q':a['q']})
        assert bool(g.locator('.rv-tabela').count()) and bool(g.locator('.rv-nivel').count())==j('!!MODELO_PARTIDA?.tabelas?.todos')
        g.set_viewport_size({'width':960,'height':640})
        g.screenshot(path=pasta/'nivel.png')
    assert not erros,erros
    print('Revisão OK')
