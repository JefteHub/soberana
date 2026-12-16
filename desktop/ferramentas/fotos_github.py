"""Tira as fotos da página do GitHub. uso: python ferramentas/fotos_github.py <pasta de saída> <pasta da base de 6 peças>"""
import sys
from pathlib import Path
from ponte import abre
D = Path(sys.argv[1]); D.mkdir(parents=True, exist_ok=True)
with abre(1280, 800, base=lambda n: (Path(sys.argv[2]), n, '')) as (g, er):
    J = g.evaluate
    foto = lambda n: (g.mouse.move(1270, 790), g.wait_for_timeout(700), g.screenshot(path=D / f'programa-{n}.png'))
    g.wait_for_selector('#boas.concluido', timeout=60000); foto('inicio')
    g.click('[data-destino=analisar]'); g.wait_for_timeout(1500)
    J("async()=>{cfg.threads=4; for (const t of ['c3-d4','f6-g5','b2-c3']) { const n=agora(); await vai(joga(n,Regras.acha(n.pos,t))); }}")
    g.wait_for_timeout(5000); foto('analise')
    g.click('[data-aba=busca]'); g.wait_for_selector('[data-jogada]'); foto('busca')
    for q in J("S.b.banco.filter(x=>!x.c[11]&&+x.c[3]>1600&&+x.c[4]>1600&&+x.c[3]<2000&&+x.c[4]<2000&&x.q>35&&x.q<60).filter((_,i)=>i%400===7).slice(0,12).map(x=>x.c[0])"):
        J("(q)=>{window.F=0;revisa(arvoreDe(S.b.banco.find(x=>x.c[0]===q))).then(()=>F=1)}", q); g.wait_for_function('F===1', timeout=120000)
        if J("(()=>{const n=S.a.resumo.L.find(n=>n.cl==='g');return !!n&&n.rv.resposta.length>0&&/ganham/.test(explica(n))})()"): break
    J("()=>vai(S.a.resumo.L.find(n=>n.cl==='g'))"); print(J("explica(agora())")); foto('revisao')
    g.click('[data-aba=puzzles]'); g.wait_for_selector('#temas:visible'); foto('temas')
    J("()=>{S.temas=false;cfg.tp='brilhante';return abrePuzzle(S.banco.find(z=>z.g==='gYqDn6To'&&z.u==='a5-b6'))}")
    g.wait_for_function('podeJogar() && !tab.animando'); foto('puzzle')
    z = J("()=>{const z=S.banco.find(z=>z.g==='gYqDn6To'&&z.u==='a5-b6');return {f:Regras.fen(Regras.aplica(Regras.deFen(z.f),Regras.acha(Regras.deFen(z.f),z.u))),s:z.s}}")
    g.click('[data-aba=estudos]'); g.click('.vazio [data-acao=es-novo]')
    g.fill('#form [name=nome]', 'Golpes brilhantes'); g.fill('#form [name=temas]', 'golpes'); g.fill('#form [name=fixo]', 'Entregar para ganhar'); g.click('#form .forte')
    g.click('[data-acao=cap-novo]'); g.fill('#form [name=nome]', 'A entrega que abre a última fileira'); g.select_option('#form [name=de]', 'fen'); g.fill('#form [name=fen]', z['f']); g.click('#form .forte')
    g.click('[data-menu-cap="0"]'); g.click('#menu .excluir >> nth=-1'); g.click('#menu .excluir >> nth=-1'); g.click('[data-cap="0"]')
    for s in z['s']: J("(t)=>lanceHumano(Regras.acha(agora().pos,t),true)", s)
    J("vai(S.e.arv.raiz.filhos[0])"); g.wait_for_timeout(300)
    g.click('.marcas [data-marca="3"]'); g.fill('[data-nota=com]', 'As pretas entregam as pedras de propósito. Conte quantas saem antes da resposta.')
    g.wait_for_timeout(3000); foto('estudo')
    g.click('[data-aba=perfil]'); g.fill('#pf-nome', 'Soberana'); g.click('#pf-form button.forte')  # baixa do Lidraughts as partidas da própria Soberana
    g.wait_for_function("/atualizadas|conexão/i.test(document.querySelector('#pf-dica').textContent)", timeout=90000); print(g.inner_text('#pf-dica')); foto('perfil')
    g.click('#abre-ajustes'); g.wait_for_timeout(500); foto('ajustes')
    print(er)
