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


# Progresso de exemplo para o Meu treino: 220 puzzles em 60 dias.
TREINO = """()=>{let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 const l=S.banco.filter((z,i)=>i%37===0).slice(0,220),datas={},hist=[];let elo=1420;const agora=Date.now();
 l.forEach((z,i)=>{const t=agora-(220-i)*86400000*60/220,ok=r()<(z.t.includes('final')?.45:.72)?1:0;
  prog.feitos[idP(z)]=ok?1:2;datas[idP(z)]=t;elo+=ok?9:-12;hist.push([t,ok,elo]);});
 prog.elo=elo;prog.recorde=14;prog.seq=3;dado('puzzles',prog);dado('datasPuzzles',datas);dado('histTreino',hist);}"""

with abre(1280, 800, CFG) as (g, erros):
    j = g.evaluate
    j("baseFinais.oferece=()=>{};novidades.inicio=()=>{};document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    g.wait_for_timeout(1500)
    j(TREINO); j("troca('treino')"); g.wait_for_timeout(1200); foto(g, 'treino', 52, 30, 1228)
    j("troca('busca')"); g.wait_for_selector('[data-jogada]', timeout=60000)
    g.click('[data-grupo-busca=res] summary'); g.fill('#bu-j1', 'furacao'); g.select_option('#bu-cor', 'b'); g.select_option('#bu-res', 'ganhou')
    g.wait_for_timeout(1200); foto(g, 'busca', 52, 30, 1228)
    j("S.b.f={...VAZIA};procura();desenhaBusca($('#pagina'))"); g.wait_for_timeout(500)
    g.fill('#bu-j1', 'furacao'); g.fill('#bu-j2', 'caiosantos'); g.wait_for_timeout(400)
    g.click('#bu-lid'); g.wait_for_function('S.b.achadas.length>=40 && !lidBusca.nome', timeout=60000)
    g.wait_for_timeout(800); foto(g, 'online', 52, 30, 1228)
    assert not erros, erros
