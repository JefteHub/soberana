"""Lance testado na revisão, ícones, novidades e confirmação ao fechar. Perfil descartável, sem internet.
uso: python ferramentas/teste_variante.py <pasta das fotos>"""
import json, sys
from pathlib import Path
from ponte import D, abre
CARTOES = json.loads((D / 'ui/novidades/novidades.json').read_text(encoding='utf-8'))['itens']
SAI = Path(sys.argv[1]); SAI.mkdir(parents=True, exist_ok=True)
INICIO = """localStorage.setItem('sob.boas','true');
if(!localStorage.getItem('sob.cfg'))localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:2,hash:32,revisao:300,som:false,baseLimite:4,buscaAtualizacoes:false}));
const nativa=window.fetch;window.__pedidos=[];
window.fetch=(u,o)=>{u=String(u);if(!u.startsWith('https:'))return nativa(u,o);__pedidos.push(u);
 const m=/soberana\\/v(.*)-windows\\/desktop\\/ui\\/novidades\\/([\\w-]+\\.(?:json|webp))$/.exec(u);if(m)[m[1],m[2]]=[m[2],m[1]];
 if(!m||window.__semFotos)return Promise.reject(Error('offline'));
 return m[1].endsWith('json')?nativa('novidades/'+m[1]).then(r=>r.text()).then(t=>new Response(t.replace(/"versao": *"[^"]*"/,'"versao":"'+m[2]+'"'))):nativa('novidades/'+m[1])};"""
with abre(1280, 820, INICIO) as (g, erros):
    j = g.evaluate
    def ate(c, s=20): g.wait_for_function(c, timeout=s * 1000)
    ate('motor.ligado', 30)
    # quem atualizou vê os cartões uma vez
    ate("$('#nova-versao').open"); quantas = j("$$('.novidades figure').length"); assert quantas == len(CARTOES)
    ate("[...$$('.novidades img')].every(i=>i.complete&&i.naturalWidth===1280)")
    g.screenshot(path=SAI / 'novidades.png')
    g.keyboard.press('ArrowRight'); assert j("+$('.novidades').dataset.i") == 1
    [g.click('[data-nv="1"]') for _ in range(quantas - 2)]; assert j("$('[data-nv=\"1\"]').disabled")
    g.click('#nova-versao .forte'); assert j('cfg.vista===VERSAO && !novidades.inicio() && !document.querySelector("dialog[open]")')
    # aviso de uma versão futura: com fotos, e só com texto quando elas não chegam
    j("atualiza.mostra({v:'0.6.9',texto:'- Um\\n- Dois'})"); ate("$('#nova-versao').open"); assert j("n=>$$('.novidades img').length===n && $('.novidades img').src.startsWith('blob:')", min(6, quantas))
    ate("[...$$('.novidades img')].every(i=>i.naturalWidth===1280)"); g.screenshot(path=SAI / 'aviso.png'); j("$('#nova-versao').close();window.__semFotos=true")
    j("atualiza.mostra({v:'0.6.9',texto:'- Um\\n- Dois'})"); ate("$('#nova-versao').open"); assert j("!$('.novidades') && $$('#nova-versao li').length===2"); j("$('#nova-versao').close()")
    # revisão de uma partida com erros
    j("""()=>{baseFinais.oferece=()=>{};let s=11;const r=k=>(s=(s*1103515245+12345)%2147483648)%k;const a=arvore();let n=a.raiz;
      for(const t of 'c3-b4 b6-a5 b2-c3 f6-g5 c3-d4'.split(' '))n=joga(n,Regras.acha(n.pos,t));
      for(let k=0;k<22;k++){const l=Regras.lances(n.pos);if(!l.length)break;n=joga(n,l[r(l.length)])}
      a.cab={White:'Ana',Black:'Bruno'};window.__a=a;revisa(a,0)}""")
    ate('S.a.resumo&&!S.rev', 60); g.wait_for_timeout(300); g.screenshot(path=SAI / 'resumo.png')
    # a classificação é a mesma da versão publicada para as mesmas análises (copie o revisao.js dela para fotos/antes)
    velho = D / 'fotos/antes/revisao.js'
    if velho.exists():
        t = velho.read_text('utf8'); t = t[t.index('function resume('):t.index('const sozinho')].replace('nomeAbertura(livro.sequencia)', 'aberturaNo(n)')
        igual = j("""t=>{const L=S.a.resumo.L,q=L.map(n=>S.a.resumo.an.get(n)),foto=()=>JSON.stringify([L.map(n=>[n.cl,n.rv&&{...n.rv}]),S.a.resumo.cont]);
          const novo=foto(),guarda=S.a.resumo;const f=new Function('return ('+t.trim()+')')();f(S.a,L,q,0);const antigo=foto();S.a.resumo=guarda;return [novo===antigo,L.length]}""", t)
        assert igual[0], igual; print('classificação idêntica em', igual[1] - 1, 'lances')
    # ícone no mesmo quadro do clique, em todos os lances
    r = j("""async()=>{const L=S.a.resumo.L,ruins=[];S.a.arv.atual=L[0];pinta();
      for(let i=1;i<L.length;i++){document.querySelector('.navega [data-acao=frente], .navega [data-acao=prox]')?.click();if(agora()!==L[i])vai(L[i]);
        if(!document.querySelector('#selos').childElementCount)ruins.push(i);while(tab.animando)await espera(10);if(!document.querySelector('#selos').childElementCount)ruins.push(-i)}
      return ruins}"""); assert not r, r
    # lance testado
    j("cfg.revisao=1500;vai(S.a.resumo.L[4])"); g.wait_for_timeout(400)
    j("lanceHumano(Regras.acha(agora().pos,'b4-c5'))")
    ate("!!$('.calculando')", 2); ate("!!S.teste?.pv && $('.linha-viva span') && tab.setas.length===1"); g.screenshot(path=SAI / 'calculando.png')
    ate('!!agora().rv && !!$("#selos").childElementCount && !$(".calculando")'); g.screenshot(path=SAI / 'veredito.png')
    # sair no meio do cálculo e voltar: recomeça e termina
    j("(()=>{const n=agora();n.rv=n.cl=null;S.a.resumo.an.delete(n);window.__n=n;vai(n.pai)})()"); g.wait_for_timeout(400)
    j("vai(__n)"); g.wait_for_timeout(300); j("vai(__n.pai)"); g.wait_for_timeout(1900); assert j('!__n.rv && !S.teste && !motor.atual')
    j("vai(__n)"); ate('!!__n.rv')
    # variante da variante, melhor lance e volta
    j("cfg.revisao=300;lanceHumano(Regras.lances(agora().pos)[0])"); ate('!!agora().rv && agora()!==__n')
    g.click('[data-acao=rv-volta]'); assert j('S.a.resumo.L.includes(agora())')
    j("vai(S.a.resumo.L.find(n=>n.rv?.ruim).pai)"); g.wait_for_timeout(400)
    # jogar depois do fim da partida mantém o relatório
    j("vai(S.a.resumo.L.at(-1))"); g.wait_for_timeout(400)
    j("(()=>{const l=Regras.lances(agora().pos);l.length&&lanceHumano(l[0])})()"); ate('!!agora().rv'); assert j('!!S.a.resumo && !!S.a.arv')
    j("cfg.guia='analise';pinta();pensa()"); ate('!!agora().av'); assert j('!S.teste && !tab.cl')
    j("cfg.guia='relatorio';pinta();pensa()"); assert j('!!tab.cl')
    # fechar pelo X
    j("fechar.pede()"); assert j("$('#sair').open && !$('#sair-texto').classList.contains('perde')"); g.wait_for_timeout(200); g.screenshot(path=SAI / 'fechar.png')
    j("window.__saiu=0;const antes=motor.invoke;motor.invoke=(c,a)=>c==='sair'?(__saiu++,Promise.resolve()):antes(c,a)")
    g.click('#sair-fica'); assert j("!__saiu && !$('#sair').open")
    j("S.j={arv:S.a.arv,fim:null,montando:false};fechar.pede()"); assert j("$('#sair-texto').classList.contains('perde') && $('#sair-nao').parentElement.hidden"); g.keyboard.press('Escape'); assert not j('__saiu')
    j("S.j=null;fechar.pede()"); g.check('#sair-nao'); g.click('#sair .forte'); ate('__saiu===1'); assert j("cfg.confirmaSair===false && dado('cfg').confirmaSair===false")
    for w, h in ((960, 640), (1920, 1080)):
        g.set_viewport_size(dict(width=w, height=h)); j("vai(S.a.resumo.L[0])"); g.wait_for_timeout(300); g.screenshot(path=SAI / f'resumo{w}.png')
        j("vai(S.a.resumo.L[5])"); g.wait_for_timeout(500); g.screenshot(path=SAI / f'lance{w}.png')
        assert j("document.documentElement.scrollWidth<=innerWidth && ![...$$('.direita,#painel')].some(x=>x.scrollWidth>x.clientWidth+1)"), w
    assert not erros, erros
    print('Variante, ícones, novidades e fechar: OK')
