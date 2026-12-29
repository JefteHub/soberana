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
    assert j("explica(agora()).startsWith('c3-b4')")
    assert 'c3-b4' in g.inner_text('.treino .teoria p:not(.nome-teoria):not(.fraco)')
    # Fora da MultiPV, a linha real e a alternativa começam em casas diferentes.
    j("""()=>{const p=Regras.deFen('W:Wc3,d4:Be5,f6'),a=arvore(p,Regras.fen(p));
      const n=joga(a.raiz,Regras.acha(p,'c3-b4'));abreAnalise(a);
      resume(S.a,[a.raiz,n],[{cp:0,l:[{pv:['d4-c5'],cp:0}]},{cp:-21000,l:[{pv:['e5xc3xa5'],cp:-21000}]}],0);
      return vai(n,{livre:true})}""")
    assert j("agora().rv.linha.join()==='c3-b4' && agora().rv.ruim")
    texto = j("explica(agora())")
    assert all(t in texto for t in ['c3-b4','e5xc3xa5','d4-c5','d4 e b4']), texto
    g.wait_for_function('!tab.animando')
    g.screenshot(path=pasta/'salto.png')
    j("iniciaExplicacao()")
    assert j("S.explicando.passos.map(p=>p.t).join()==='c3-b4,e5xc3xa5,d4-c5'")
    assert j("S.explicando.passos[2].pos===agora().pai.pos")
    g.wait_for_function('!tab.animando')
    j("encerraExplicacao()")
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
    assert j("""()=>{const el=$('#selos .entra-brilhante');tab.pintaSelo();
      return el && el===$('#selos .entra-brilhante') && getComputedStyle(el).animationName==='brilhante-entra'
        && !document.querySelector('.treino .entra-brilhante')}""")
    g.emulate_media(reduced_motion='reduce')
    assert j("getComputedStyle($('#selos .entra-brilhante')).animationName==='none'")
    g.emulate_media(reduced_motion='no-preference')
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
    # A mesma resposta passa a admitir um salto. O ensaio não é parte do PDN.
    j("""()=>{const a=lePdn('g3-h4 f6-g5 h4xf6 e7xg5 a3-b4 b6-a5 b2-a3 c7-b6 h2-g3 g5-h4 g3-f4');
        const L=caminho(ultimo(a.raiz)),q=L.map(()=>({cp:0,l:[]}));
        q[10]={cp:0,l:[{cp:0,pv:['e3-d4','d8-c7']}]};
        q[11]={cp:-900,l:[{cp:-900,pv:['b6-c5']}]};
        abreAnalise(a); resume(S.a,L,q,0);return vai(L[11],{livre:true})}""")
    g.wait_for_function('!tab.animando')
    assert 'b4 fica sem saída' in j('explica(agora())')
    pdn_antes=j('pdn(S.a.arv)')
    g.screenshot(path=pasta/'comparacao.png')
    j("iniciaExplicacao();S.explicando.auto=false")
    g.wait_for_function('!tab.animando')
    j("passoExplicacao(1)")
    g.wait_for_function("!tab.animando && tab.setas[0]?.cam[0]===Regras.casa('b4')")
    g.screenshot(path=pasta/'bloqueio.png')
    j("passoExplicacao(2)")
    g.wait_for_function("!tab.animando && tab.setas[0]?.cam[0]===Regras.casa('d4')")
    g.screenshot(path=pasta/'defesa.png')
    j("passoExplicacao(2)")
    g.wait_for_function("!tab.animando && tab.setas[0]?.cam[0]===Regras.casa('b4')")
    assert 'continua bloqueada' in g.inner_text('.treino')
    g.screenshot(path=pasta/'recaptura.png')
    j("encerraExplicacao()")
    assert j('pdn(S.a.arv)')==pdn_antes
    assert j("""()=>qualidadeNormal(true,0)==='t' && qualidadeNormal(false,0)==='p'
      && qualidadeNormal(false,.52-.5)==='p' && qualidadeNormal(false,.02001)==='o'
      && qualidadeNormal(false,.05)==='o'""")
    j("""()=>{const a=lePdn('c3-b4'),n=a.raiz.filhos[0];a.base=Regras.fen(a.raiz.pos);abreAnalise(a);
      resume(S.a,[a.raiz,n],[{cp:0,l:[{cp:0,pv:['c3-d4']},{cp:-1,pv:['c3-b4']}]},{cp:-1,l:[]}],0);
      return vai(n,{livre:true})}""")
    assert j("""agora().cl==='p' && S.a.resumo.cont[1].p===1 && S.a.resumo.cont[1].o===0 &&
        ['#selos','.veredito','.lances'].every(x=>document.querySelector(x+' path.otimo')) &&
        !$('#selos').getAnimations({subtree:true}).length && !pdn(S.a.arv).includes('👍')""")
    g.screenshot(path=pasta/'otimo.png')
    if (pasta/'amostra.jsonl').exists():
        with open(pasta/'amostra.jsonl',encoding='utf8') as f:
            a=next(x for x in map(json.loads,f) if len(x['l'].split())>55)
        j("""g=>{const a=lePdn(g.l),L=caminho(ultimo(a.raiz));abreAnalise(a);
        const q=g.q.map((v,i)=>{const l=v.filter(Boolean).map(([cp,d,t])=>({cp:cp*L[i].pos.vez,d,pv:t.split(' ')}));return {cp:l[0]?.cp||0,l}});
        resume(S.a,L,q,0);return vai(L[0],{livre:true})}""",{'l':a['l'],'q':a['q']})
        assert bool(g.locator('.rv-tabela').count()) and bool(g.locator('.rv-nivel').count())==j('!!MODELO_PARTIDA?.tabelas?.todos')
        g.set_viewport_size({'width':960,'height':640})
        g.screenshot(path=pasta/'nivel.png')
        # Somente lances e análises. Nenhuma identificação de jogador vai para o relatório.
        from itertools import islice
        with open(pasta/'amostra.jsonl',encoding='utf8') as f:
            amostra = [{k:x[k] for k in ('l','q')} for x in islice(map(json.loads,f),30)]
        print('Comentários conferidos', j("""gs=>{
          let total=0;
          for(const g of gs){
            const arv=lePdn(g.l), L=caminho(ultimo(arv.raiz));
            const q=g.q.map((v,i)=>{const l=v.filter(Boolean).map(([cp,d,t])=>({cp:cp*L[i].pos.vez,d,pv:t.split(' ')}));return {cp:l[0]?.cp||0,l}});
            resume({arv},L,q,0);
            for(const n of L.slice(1)){
              if(!n.rv)continue;
              const texto=explica(n);
              if(!texto.includes(n.txt)||n.rv.linha[0]!==n.txt||/undefined|NaN|sem continuação verificável/.test(texto))
                throw Error(n.txt+' '+texto);
              total++;
            }
          }
          return total;
        }""",amostra))
    assert not erros,erros
    print('Revisão OK')
