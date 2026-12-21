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


with abre(960, 640, CFG) as (g, erros):
    j = g.evaluate
    j("cfg.zoom=0;mede()")
    g.wait_for_function('motor.ligado', timeout=30000)
    j("$('#temas')&&document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    j(MONTA)
    g.wait_for_function('S.a.resumo&&!S.rev', timeout=90000)
    g.wait_for_timeout(600); foto(g, 'resumo', 52, 74, 908)
    j("vai(S.a.resumo.L[5])"); g.wait_for_timeout(900); foto(g, 'icones', 52, 74, 908)
    j("vai(agora().pai)"); g.wait_for_timeout(500); j('cfg.revisao=3000')
    j("lanceHumano(Regras.acha(agora().pos,'b4-c5'))"); g.wait_for_timeout(1700); foto(g, 'calculando', 52, 74, 908)
    g.wait_for_function('!!agora().rv', timeout=15000)
    j("cfg.guia='analise';pinta();pensa()"); g.wait_for_timeout(2500); foto(g, 'engine', 52, 74, 908)
    j("cfg.guia='relatorio';novidades.mostra=async()=>{}"); g.hover('.navega [data-acao=setas]'); g.wait_for_timeout(700); foto(g, 'reacao', 52, 74, 908)
    j("Object.assign(cfg,{cronometro:true,minutos:3,incremento:2,cor:'b'});troca('jogar')"); g.mouse.move(300, 20); g.wait_for_timeout(700); foto(g, 'jogar', 52, 74, 908)
    assert not erros, erros
