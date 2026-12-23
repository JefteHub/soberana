"""Busca de versão nova: com o limite do GitHub esgotado, sem internet e sem novidade."""
import sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ponte import abre
C = {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-RateLimit-Reset, X-RateLimit-Remaining'}
with abre(inicio="localStorage.setItem('sob.boas','true');localStorage.setItem('sob.cfg',JSON.stringify({versao:3,buscaAtualizacoes:false}))") as (g, erros):
    g.wait_for_function('motor.ligado'); g.wait_for_timeout(1000)
    est = {'lista': None, 'raw': '0.0.1', 'api': 'limite'}; ped = []
    def raw(r): r.abort() if not est['raw'] else r.fulfill(json={'versao': est['raw'], 'itens': []}, headers=C)
    def api(r):
        ped.append(1)
        if est['lista']: r.fulfill(json=[{'tag_name': f"v{est['lista']}-windows", 'body': '', 'assets': []}], headers=C)
        elif est['api'] == 'limite': r.fulfill(status=403, json={}, headers={**C, 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': str(int(time.time()) + 600)})
        elif est['api']: r.fulfill(status=500, json={}, headers=C)
        else: r.abort()
    g.route('https://raw.githubusercontent.com/**', raw); g.route('https://api.github.com/**', api)
    q = lambda: g.evaluate("atualiza.consulta().then(n=>n?n.v:'atual',e=>e.aviso||'conexao')")
    assert q() == 'atual' and not ped                    # sem novidade, não gasta consulta
    est['raw'] = '99.1.0'; assert q() == '99.1.0'        # versão nova aparece mesmo com o limite esgotado
    # clicou em Buscar agora logo depois de um lançamento: o arquivo ainda mostra a versão antiga
    m = lambda: g.evaluate("atualiza.consulta(true).then(n=>n?n.v:'atual',e=>e.aviso||'conexao')")
    est.update(raw='0.0.1', lista='98.0.0'); assert m() == '98.0.0'
    est.update(lista=None); assert m() == 'atual'          # limite esgotado: vale o arquivo
    est['raw'] = '99.1.0'; assert m() == '99.1.0'
    est['raw'] = None; assert 'limitou' in m()
    est['raw'] = None; t = q(); print(t); assert 'limitou' in t and ':' in t
    est['api'] = 'erro'; assert 'não respondeu' in q()
    est['api'] = None; assert q() == 'conexao'
print('Aviso de versão OK')
