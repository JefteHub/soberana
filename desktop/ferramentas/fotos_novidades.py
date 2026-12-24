"""Fotos dos cartões de novidades (ui/novidades/), tiradas da interface com a engine real. Refaça a cada versão.
uso: python ferramentas/fotos_novidades.py        Depois ajuste os textos em ui/novidades/novidades.json."""
import io
from PIL import Image
from ponte import D, abre
SAI = D / 'ui/novidades'
CFG = "localStorage.setItem('sob.boas','true');localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:4,hash:64,revisao:1000,som:false,baseLimite:4,buscaAtualizacoes:false}))"
MONTA = """()=>{baseFinais.oferece=()=>{};novidades.inicio=()=>{};let s=11;const r=k=>(s=(s*1103515245+12345)%2147483648)%k;
 const a=arvore();let n=a.raiz;for(const t of 'c3-b4 b6-a5 b2-c3 f6-g5'.split(' '))n=joga(n,Regras.acha(n.pos,t));
 n=joga(n,Regras.acha(n.pos,'c3-d4'));
 for(let k=0;k<22;k++){const l=Regras.lances(n.pos);if(!l.length)break;n=joga(n,l[r(l.length)])}
 a.cab={White:'Ana',Black:'Bruno'};revisa(a,0)}"""


def foto(g, nome, x, y, w):  # recorte 16:9 da tela, em WebP sem metadados
    im = Image.open(io.BytesIO(g.screenshot(clip=dict(x=x, y=y, width=w, height=w * 9 / 16)))).convert('RGB')
    im = im.resize((1280, 720), Image.LANCZOS)
    im.save(SAI / f'{nome}.webp', quality=86, method=6)
    print(nome, (SAI / f'{nome}.webp').stat().st_size, flush=True)


with abre(1280, 800, CFG) as (g, erros):
    j = g.evaluate
    j("baseFinais.oferece=()=>{};novidades.inicio=()=>{};document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    g.wait_for_timeout(1500)
    # a lista de aberturas, com um pouco de progresso
    j("""()=>{const g=(id,l)=>{const c=cursoDe(id);ab.cursos[id]={};l.forEach((n,i)=>{ab.cursos[id][c.linhas[i]]={n,t:Date.now()+n*2*DIA}})};
     g('almapura',[3,3,2,1,1]);g('bodyanskiy',[2,1]);g('russa',[1]);ab.ultimo='almapura';troca('aberturas')}""")
    g.wait_for_timeout(700); foto(g, 'aberturas', 52, 30, 1228)
    # a explicação do lance e o mapa da abertura
    j("abreCurso('almapura','aprender',5);0"); j("ab.vistas={};0"); g.wait_for_function("S.o.estado==='vez'"); g.wait_for_timeout(500)
    foto(g, 'treinador', 52, 30, 1228)
    # o erro mostrado no tabuleiro
    j("abreCurso('alma','praticar',0);0"); g.wait_for_function("S.o.estado==='vez'")
    j("lanceHumano(Regras.acha(S.o.ponta.pos,S.o.lances[S.o.k]),true);0"); g.wait_for_function("S.o.estado==='vez'&&S.o.k>1")
    j("lanceHumano(Regras.acha(S.o.ponta.pos,'d4-e5'),true);0"); g.wait_for_function("S.o.estado==='erro'&&!!S.o.erro.resposta"); g.wait_for_timeout(500)
    foto(g, 'castigo', 52, 30, 1228)
    # a tela inicial com o cartão de análise no meio da animação
    j("novaAba();0"); g.wait_for_timeout(400); g.hover('.convite.analise'); g.wait_for_timeout(100)
    j("for(const a of document.getAnimations())if(a.animationName?.startsWith('an-')){a.pause();a.currentTime=3200}"); g.wait_for_timeout(200)
    foto(g, 'inicio', 52, 30, 1228)
    # a barra nova, com o número ao lado
    j("""()=>{const a=arvore();let n=a.raiz;for(const t of 'c3-d4 d6-c5 b2-c3 f6-g5 c3-b4 e7-d6'.split(' '))n=joga(n,Regras.acha(n.pos,t));
     abreAnalise(a);vai(n,{livre:true})}""")
    g.wait_for_function("agora().pai&&agora()?.av?.linhas?.[0]?.d>12", timeout=30000); g.hover('#barra'); g.wait_for_timeout(1500)
    foto(g, 'barra', 52, 30, 1228)
    assert not erros, erros
