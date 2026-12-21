"""A revisão e a análise dos erros seguem fora da aba delas, sem travar a engine principal nem a partida."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ponte import abre
FALHAS = []
def ok(c, t): print('ok   ' if c else 'FALHA', t); c or FALHAS.append(t)
CRIA = """()=>{baseFinais.oferece=()=>{};novidades.mostra=()=>{};$('#nova-versao')?.close?.();cfg.revisao=300;cfg.threads=4;
 const a=arvore();let n=a.raiz;for(let i=0;i<24;i++){const l=Regras.lances(n.pos);if(!l.length)break;n=joga(n,l[(i*7)%l.length])}
 a.cab={White:'Ana',Black:'Bruno'};window.t_A=a;revisa(a,0);window.t_D=docAtual();window.t_R=t_D.a.rev;}"""
with abre(inicio="localStorage.setItem('sob.boas','true');localStorage.setItem('sob.aba','\"analisar\"')") as (g, erros):
    j = g.evaluate; ate = lambda c, t=60: g.wait_for_function(c, timeout=t * 1000)
    ate('motor.ligado && docs.atual'); g.wait_for_timeout(1500); j(CRIA); ate('t_R.i>=3')
    ok(j('!!S.rev && !motor.atual'), 'revisão usa a engine dela')
    j("troca('jogar')"); i = j('t_R.i')
    ok(j('!S.rev && !t_R.para && podeJogar!==undefined'), 'trocar de área não para a revisão')
    ate(f't_R.i>={i}+2'); ok(True, 'a revisão avança na aba Jogar')
    ok(j("document.querySelectorAll('#abas .anel').length") == 1, 'anel na aba'); g.screenshot(path=sys.argv[1] + '/fundo.png') if len(sys.argv) > 1 else None
    ok(j("(async()=>{const b=await motor.busca({lances:[],vez:1},{ms:300});return !!b?.linhas[0]&&motor.ultimas.Threads===2})()"), 'engine principal responde e divide os processadores')
    j("S.j.pensando=true;fundo.cede()"); g.wait_for_timeout(500); i = j('t_R.i'); g.wait_for_timeout(900)
    ok(j('t_R.i') == i and j('!!t_R.espera && !fundo.motor.atual'), 'espera enquanto a Soberana pensa na partida')
    j('S.j.pensando=false;0'); ate(f't_R.i>{i}'); ok(True, 'continua depois do lance')
    j("abreAnalise(lePdn('1. c3-b4 f6-e5'));window.t_D2=docAtual();0")
    ok(j('t_D2!==t_D && !S.rev && !!t_D.a.rev && podeJogar()'), 'outra análise fica livre')
    j("revisa(t_D2.a.arv,0);window.t_R2=t_D2.a.rev;0"); g.wait_for_timeout(400); ok(j('t_R2.i===0||!t_D.a.rev'), 'segunda revisão espera na fila')
    ate('t_D2.a.resumo&&!t_D2.a.rev&&t_D.a.resumo&&t_D.a.pronta', 90)
    ok(j("t_D.a.resumo.L.slice(1).every(n=>n.cl)&&t_D.a.resumo.L.length===t_R.total"), 'relatório completo longe da vista')
    j("cfg.guia='analise';ativaDoc(t_D)"); ok(j("emRevisao()&&!t_D.a.pronta"), 'a aba abre no relatório')
    j("revisa(t_D.a.arv,0);window.t_R=t_D.a.rev;0"); ate('t_R.i>=1'); j('fechaDoc(t_D)'); ate('!fundo.revisoes.size', 5); ok(j('t_R.para'), 'fechar a aba para a revisão')
    j("""async()=>{await carregaBusca();erros.feitas.clear();window.t_E=null;erros.faz_=guardadas.faz;guardadas.faz=()=>Promise.resolve([]);
      window.t_X=S.b?.banco?.[0];if(t_X)erros.analisa([t_X],()=>{}).then(v=>window.t_E=v);}""")
    if j('!!t_X'):
        for _ in range(4): j("motor.busca({lances:[],vez:1},{ms:100})"); g.wait_for_timeout(100)
        ate('t_E!==null', 90); ok(j('t_E'), 'análise dos erros não é interrompida por outra busca')
    else: print('sem partidas: análise dos erros não testada')
    j('fundo.desliga()'); ok(j('!fundo.motor.ligado&&motor.ligado'), 'a segunda engine fecha sozinha')
    ok(not erros, 'sem erros de página ' + str(erros[:3]))
print('FALHAS', FALHAS); sys.exit(bool(FALHAS))
