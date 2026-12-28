"""Prévia visível da interface no Edge, com a engine real e um perfil descartável. Feche a janela para encerrar."""
from playwright.sync_api import Browser, BrowserType
from ponte import abre, EXTRA
import re, urllib.request


def lidraughts(c):  # as mesmas consultas do main.rs
    r = urllib.request.Request('https://lidraughts.org/player/' + c, headers={'Accept': 'application/vnd.lidraughts.v3+json', 'User-Agent': 'SoberanaDesktop'})
    return urllib.request.urlopen(r, timeout=15).read().decode('utf-8')


EXTRA['lidraughts_melhores'] = lambda a: lidraughts('top/200/brazilian')
EXTRA['lidraughts_nomes'] = lambda a: lidraughts('autocomplete?term=%s&object=1' % re.sub(r'[^\w-]', '', a['termo']))

lanca, nova = BrowserType.launch, Browser.new_page
BrowserType.launch = lambda s, **k: lanca(s, **k, headless=False, args=['--start-maximized'])
Browser.new_page = lambda s, **k: nova(s, no_viewport=True)
CFG = """if(!localStorage.getItem('sob.cfg')){localStorage.setItem('sob.boas','true');
localStorage.setItem('sob.cfg',JSON.stringify({versao:3,threads:4,hash:64,revisao:300,baseLimite:4,buscaAtualizacoes:false}))}"""
PARTIDA = """()=>{baseFinais.oferece=()=>{};let s=11;const r=k=>(s=(s*1103515245+12345)%2147483648)%k;
 const a=arvore();let n=a.raiz;for(const t of 'c3-b4 b6-a5 b2-c3 f6-g5 c3-d4'.split(' '))n=joga(n,Regras.acha(n.pos,t));
 for(let k=0;k<22;k++){const l=Regras.lances(n.pos);if(!l.length)break;n=joga(n,l[r(l.length)])}
 a.cab={White:'Ana',Black:'Bruno'};revisa(a,0)}"""
import sys
boas = 'boas' in sys.argv
with abre(inicio='' if boas else CFG) as (g, erros):
    g.wait_for_function('motor.ligado', timeout=30000)
    if not boas: g.evaluate(PARTIDA)
    print('aberta', flush=True)
    while not g.is_closed():
        try: g.wait_for_timeout(500)
        except Exception: break
print('fechada', erros)
