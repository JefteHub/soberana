"""Fotos dos cartões de novidades (ui/novidades/), tiradas da interface com a engine real. Refaça a cada versão.
uso: python ferramentas/fotos_novidades.py [--antigas | --todas]        Depois ajuste os textos em ui/novidades/novidades.json."""
import io, sys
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


ESTUDO = r"""async () => {
  await sosias.listaMestres(); const M = sosias.mestres, caps = [];
  const T = ['As brancas ocupam o centro e deixam a pedra de a1 em casa. O plano é trocar em c5 na hora certa.', 'A troca abre a coluna. **Repare** na casa e5, que fica fraca.', 'Um lance calmo, que mantém todas as reservas.'];
  for (const [i, nome] of ['A luta pelo centro', 'O flanco esquerdo', 'Trocas na hora certa', 'O final com uma pedra a mais'].entries()) {
    const x = M[i * 3].jogos.find((j) => j.s.length > 50), a = arvore(); let n = a.raiz, k = 0;
    for (const m of decodifica('', x.s).lances) { n = joga(n, m); k++; if (k % 8 === 5) n.com = T[(k >> 3) % 3]; if (k % 13 === 6) marcaNo(n, k % 2 ? 5 : 1); }
    a.cab = { White: 'Ana', Black: 'Bruno', Event: 'Torneio da cidade', Date: '2026.10.0' + (i + 1) };
    caps.push(novoCap({ nome, texto: 'Este capítulo mostra **como** disputar as casas centrais.\n# O plano\nTrocar cedo, avançar a pedra de c3 e guardar as reservas.', pdn: pdn(a) }));
  }
  const e = novoEstudo({ nome: 'Damas passo a passo', sobre: 'Partidas comentadas para quem quer melhorar', caps });
  e.livro = { autor: 'Ana Lima', ano: '2026' }; S.e.lista.push(e); await salvaEstudo(e); abreEstudo(e);
}"""
RESPONDE = """async()=>{const E=await sosias.conta(S.j.sosia.id),n=S.j.ponta,ls=Regras.lances(n.pos),v=m=>{const e=Conta.noLivro(E,Regras.aplica(n.pos,m));return e?Object.values(e).reduce((a,b)=>a+b,0):0};
 const m=ls.slice().sort((a,b)=>v(b)-v(a))[0];return lanceHumano(m)}"""
with abre(1280, 800, CFG) as (g, erros):
    j = g.evaluate; g.set_default_timeout(30000)
    j("baseFinais.oferece=()=>{};novidades.inicio=()=>{};document.querySelectorAll('dialog[open]').forEach(d=>d.close())"); g.wait_for_timeout(1200)
    # torneio de lendas pela metade, com resultados sorteados só para a foto
    sim = "(ate)=>{let k=0,s=5;for(let v;k<ate&&(v=TR.proximo(Torneios.ver));k++){s=(s*1103515245+12345)%2147483648;const z=s/2147483648;TR.anota(Torneios.ver,v.c,v.i,z<.45?0:z<.74?1:-1)}pinta()}"
    j("troca('torneios');0"); g.wait_for_selector('.tn-modelos'); g.wait_for_timeout(1500); foto(g, 'torneios', 52, 30, 1228)
    g.click('[data-tn-modelo="0"]'); g.click('[data-tn=cria]'); g.evaluate(sim, 9); g.wait_for_timeout(1200); foto(g, 'chave', 52, 30, 1228)
    j("""(()=>{Torneios.ver=null;const o=Torneios.novo({nome:'Final',jogosPor:2,ritmo:{seg:1}});cfg.autoRitmo='r';for(const n of ['Alexander Shvartsman','Vasily Sokov'])o.jog.push({...fichaMestre(sosias.mestres.find(m=>m.nome===n),o),nivel:6});Torneios.comeca(o);pinta()})()""")
    g.click('[data-tn=liga]'); g.click('#tn-vivo [data-tn=assiste]'); g.wait_for_function("caminho(S.t.ponta).length>16", timeout=90000); g.click('.tn-comando [data-tn=para]'); g.wait_for_timeout(700); foto(g, 'mesa', 0, 62, 1280); g.click('.tn-mesa [data-tn=sai]')
    # cursos de abertura
    j("troca('aberturas');0"); g.wait_for_selector('.curso-ab'); g.mouse.move(700, 8); g.wait_for_timeout(900); foto(g, 'cursos', 52, 30, 1228)
    # posição em qualquer ordem
    j("troca('analisar');baseFinais.oferece=()=>{};0"); j("(()=>{let n=S.a.arv.raiz;for(const t of 'c3-d4 d6-c5 b2-c3 f6-g5'.split(' '))n=joga(n,Regras.acha(n.pos,t));S.a.arv.atual=n;pinta()})()"); j("buscaPosicao(S.a.arv.atual.pos);0"); g.wait_for_selector('.posicao-busca.ligada', timeout=60000); g.wait_for_function("S.b.pos?.ids&&S.b.achadas.length", timeout=60000); g.wait_for_timeout(600); foto(g, 'posicao', 52, 30, 1228)
    # folha de escrever
    j("(" + ESTUDO + ")()"); g.wait_for_timeout(500); j("abreEditora?.(S.e.est||S.e.lista.at(-1));0") if j("typeof abreEditora==='function'") else None; g.wait_for_timeout(3500); foto(g, 'escrever', 0, 0, 1280)
    if '--antigas' not in sys.argv and '--todas' not in sys.argv: assert not erros, erros; sys.exit()
    # ranking, página do jogador e estilos
    j("troca('ranking');0"); g.wait_for_selector('#rk-lista button'); g.select_option('#rk-pais', 'Brasil'); g.wait_for_timeout(300); foto(g, 'ranking', 52, 30, 1228)
    g.select_option('#rk-pais', ''); g.fill('#rk-busca', 'dosca'); g.click('[data-rk]'); g.wait_for_selector('[data-rk-jogo]', timeout=30000); g.mouse.move(700, 8); g.wait_for_timeout(6000); foto(g, 'jogador', 52, 30, 1228)
    j("$('#pagina').scrollTop=600;0"); g.wait_for_timeout(300); r = g.locator('[data-rk-jogo="3"]').bounding_box(); g.mouse.move(r['x'] + 480, r['y'] - 20); g.mouse.move(r['x'] + 500, r['y'] + 10); g.wait_for_timeout(300); foto(g, 'partidas', 52, 30, 1228); g.mouse.move(700, 8)
    g.click('[data-rk-jogo="3"]'); j("vai(caminho(ultimo(S.a.arv.raiz))[22]);cfg.pecas='livro';cfg.tema='livro';document.body.dataset.tema='livro';aplicaAparencia();pinta();0"); g.wait_for_timeout(3000); foto(g, 'estilos', 52, 30, 1228)
    if '--antigas' not in sys.argv and '--todas' not in sys.argv: assert not erros, erros; sys.exit()
    # mestres brasileiros, estilo e sorteios
    j("troca('jogar');abrePersonaliza('rival');0"); g.click('[data-ps-rival=c]'); g.select_option('[data-ps-filtro=pais]', 'Brasil'); g.wait_for_timeout(300); j("$('.filtros-gente').scrollIntoView();0"); g.wait_for_timeout(300); foto(g, 'mestres', 150, 36, 980)
    g.click('[data-ps-mestre="Oziel Souza Carvalho"]'); g.wait_for_selector('.marcas-sosia', timeout=60000); j("$('.ficha-sosia').scrollIntoView();0"); g.wait_for_timeout(500); foto(g, 'estilo', 150, 36, 980); g.click('.ps-topo button')
    # partida com os lances dele marcados: eu jogo o que os adversários dele mais jogaram
    j("cfg.cor='p';cfg.nivel=3;cfg.comeco='n';cfg.sosiaModo='c';S.j=montagem();comeca();0")
    for _ in range(4):
        g.wait_for_function("!S.j.pensando&&S.j.ponta.pos.vez===S.j.eu&&!tab.animando")
        j(RESPONDE)
    g.wait_for_function("!S.j.pensando&&S.j.ponta.pos.vez===S.j.eu&&!tab.animando"); g.mouse.move(700, 8); g.wait_for_timeout(700); print('marcas', j("caminho(S.j.ponta).map(n=>n.fonte?.vezes||0).join()")); foto(g, 'marca', 52, 30, 1228)
    j("troca('busca');0"); g.wait_for_selector('#bu-form'); j("S.b.f={...VAZIA,comeco:'s',sorteio:'F:9-III'};S.b.abertos=new Set(['abl']);procura();desenhaBusca($('#pagina'));0"); g.wait_for_timeout(500); foto(g, 'sorteios', 52, 30, 1228)
    g.locator('[data-jogada]').first.click(); g.wait_for_selector('.sorteada'); g.mouse.move(700, 8); g.wait_for_timeout(3000); foto(g, 'sorteio', 52, 30, 1228)
    if '--todas' not in sys.argv: assert not erros, erros; sys.exit()
    # sósia de um mestre
    j("troca('jogar');abrePersonaliza('rival');0"); g.click('[data-ps-rival=c]'); g.click('[data-ps-mestre="Alexander Shvartsman"]'); g.wait_for_selector('.ficha-sosia', timeout=60000)
    j("$('.ps-corpo').scrollTop=310;0"); g.wait_for_timeout(500); foto(g, 'sosia', 150, 36, 980)
    # abertura escolhida
    j("cfg.comeco='a';cfg.abNome='Alma';cfg.abQuem='eu';pers.guia='comeco';pintaPersonaliza();0"); g.wait_for_timeout(300); j("$('.ps-corpo').scrollTop=0;0"); foto(g, 'comeco', 150, 36, 980); g.click('.ps-topo button')
    # estudo e livro
    j(ESTUDO); g.wait_for_timeout(500); j("S.e.guia='texto';vai(caminho(ultimo(S.e.arv.raiz))[6]);0"); g.wait_for_timeout(900); foto(g, 'estudo', 52, 30, 1228)
    pronto = "ED.R&&$('#ed-rolo .prensa')?.dataset.pronto&&!/Mont/.test($('#ed-info').textContent)"
    g.click('.cab-estudo [data-acao=es-livro]'); g.wait_for_function(pronto); j("ED.R=null;0"); g.click('[data-ed-modelo=moderno]'); g.wait_for_function(pronto); g.mouse.move(700, 20); g.wait_for_timeout(500)
    foto(g, 'livro', 0, 0, 1280)
    j("(()=>{const f=[...$$('#ed-rolo .folha')].find(x=>x.querySelector('.dia'));$('#ed-palco').scrollTop+=f.getBoundingClientRect().top-90})()"); g.wait_for_timeout(300); foto(g, 'paginas', 0, 0, 1280); g.click('[data-ed-acao=fecha]')
    # capturas
    j("troca('busca');0"); g.wait_for_selector('#bu-form'); j("S.b.f={...VAZIA,abertura:'Russa',cn:'4',ct:'2'};S.b.abertos=new Set(['cap']);procura();desenhaBusca($('#pagina'));0"); g.wait_for_function('!S.b.capFalta')
    j("$('[data-grupo-busca=cap]').scrollIntoView();0"); g.wait_for_timeout(400); foto(g, 'capturas', 52, 30, 1228)
    assert not erros, erros
