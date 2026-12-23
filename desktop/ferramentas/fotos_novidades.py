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
    # Soberana 3 analisando uma posição de meio-jogo
    j("""()=>{let s=11;const r=k=>(s=(s*1103515245+12345)%2147483648)%k;const a=arvore();let n=a.raiz;
     for(const t of 'c3-b4 b6-a5 b2-c3 f6-g5 c3-d4'.split(' '))n=joga(n,Regras.acha(n.pos,t));
     for(let k=0;k<14;k++){const l=Regras.lances(n.pos);if(!l.length)break;n=joga(n,l[r(l.length)])}
     a.cab={White:'Ana',Black:'Bruno'};abreAnalise(a)}""")
    g.wait_for_function("/Soberana 3/.test(document.querySelector('.identidade-motor strong')?.textContent||'')", timeout=30000)
    g.wait_for_timeout(6000); foto(g, 'soberana3', 52, 30, 1228)
    # escolha da versão nos Ajustes
    g.click('#abre-ajustes'); g.wait_for_timeout(600)
    j("document.querySelector('#aj-s-engine').scrollIntoView({block:'start'})"); g.wait_for_timeout(500)
    foto(g, 'versao', 0, 40, 1280)
    assert not erros, erros
