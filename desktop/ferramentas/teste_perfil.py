"""Teste visual com amostra local, sem engine, instalador ou internet."""
from pathlib import Path
from playwright.sync_api import sync_playwright

d = Path(__file__).resolve().parents[1]
ui = d / 'ui'
fotos = d / 'fotos/perfil'
fotos.mkdir(parents=True, exist_ok=True)
with (ui / 'partidas/banco.txt').open(encoding='utf8') as f:
    amostra = []
    for i in range(50):
        c = next(f).strip().split('\t')
        c[1], c[2] = 'Exemplo', 'Adversário'
        c[0] = ('I' if i >= 40 else 'L') + str(i)
        amostra.append('\t'.join(c))


def local(r):
    url = r.request.url
    if url.startswith(('https://lidraughts.org/api/', 'https://raw.githubusercontent.com/')):  # o teste nunca usa a internet
        return r.abort()
    assert url.startswith('http://localhost/')
    nome = url.split('localhost/')[1]
    if nome == 'partidas/banco.txt':
        return r.fulfill(body='\n'.join(amostra))
    if nome.endswith('.json'):
        return r.fulfill(body='[]')
    r.fulfill(path=ui / nome)


with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', args=['--disable-gpu'])
    g = b.new_page(viewport={'width': 940, 'height': 640})
    g.set_default_timeout(4500)
    erros = []
    g.on('pageerror', lambda e: erros.append((e.stack or str(e))[:600]))
    g.route('**/*', local)
    g.add_init_script("""localStorage.setItem('sob.cfg','{"motorOn":false,"threads":1}');
    window.__TAURI__={event:{listen:async()=>{}},core:{invoke:async()=>{throw Error('Sem engine no teste')}}};""")
    g.goto('http://localhost/index.html')
    g.click('[data-aba=perfil]')
    g.wait_for_selector('#pf-form')
    g.evaluate("""() => {
      const datas = {};
      for (let i=0; i<24; i++) {
        const x = S.b.banco[i], a = caminho(ultimo(arvoreDe(x).raiz));
        if (x.c[11] || a.length<4) continue;
        const z = {f:Regras.fen(a[1].pos),u:a[2].txt,g:String(i),prefix:[a[1].txt],
          t:[['abertura','meio','final'][i%3]],s:[a[3].txt],r:[1500,1500],d:1};
        if (!i) z.s[0] = Regras.nota(Regras.lances(a[2].pos).find(m=>Regras.nota(m)!==a[3].txt));
        S.banco.push(z);
        prog.feitos[idP(z)] = i%4===0?2:1;
        datas[idP(z)] = Date.now();
      }
      dado('datasPuzzles',datas);
    }""")
    g.click('[data-pessoa="Exemplo"]')
    assert g.locator('#pf-partidas button').count() == 40
    g.select_option('#pf-limite', '25')
    g.click('#pf-form button')
    assert g.locator('#pf-partidas button').count() == 25
    g.screenshot(path=fotos/'perfil.png')
    g.click('#pf-tecnicas')
    g.click('[data-painel="3"]')
    assert g.locator('.pf-mini button').count()
    g.click('#pf-voltar')
    g.locator('[data-ply]').first.click()
    assert g.evaluate("S.aba==='analisar' && caminho(agora()).length===3")
    g.click('[data-aba=treino]')
    g.click('[data-tr-dias="30"]')
    assert g.locator('.tr-tema').count() and g.locator('.tr-recentes .pf-mini button').count()
    g.screenshot(path=fotos/'treino.png')
    g.click('[data-tr-lista="erros"]')
    assert g.locator('.tr-recentes .pf-mini .errado').count() == g.locator('.tr-recentes .pf-mini button').count()
    g.screenshot(path=fotos/'historico.png')
    g.locator('.tr-recentes .pf-mini button').first.click()
    g.wait_for_function("S.aba==='puzzles' && S.p.estado==='vez'")
    g.click('[data-aba=perfil]')
    g.locator('[data-grupo]').first.click()
    g.locator('#pf-partidas button').first.click()
    assert g.evaluate("S.aba==='analisar'")
    g.click('[data-aba=perfil]')
    g.select_option('#pf-fonte','I')
    g.click('[data-pessoa="Exemplo"]')
    assert g.locator('#pf-partidas button').count() == 10
    g.click('#abre-ajustes')
    g.click('#abre-atualizacoes')
    assert g.is_checked('#at-buscar')
    g.route('https://raw.githubusercontent.com/**', lambda r: r.abort())
    versoes = [[{'tag_name': 'v9.0', 'body': ''}, {'tag_name': 'v0.4-windows', 'body': ''}]]
    g.route('https://api.github.com/**', lambda r: r.fulfill(json=versoes[0], headers={'Access-Control-Allow-Origin': '*'}) if versoes[0] else r.abort())
    g.click('#at-agora')
    g.wait_for_function("document.querySelector('#at-versao').textContent.includes('está atualizada')")
    versoes[0] = None
    g.click('#at-agora')
    g.wait_for_function("document.querySelector('#at-versao').textContent.includes('Confira a conexão')")
    erros[:] = [e for e in erros if 'ERR_FAILED' not in e]
    versoes[0] = [{'tag_name': 'v0.10-windows', 'body': '- **Puzzles** novos\n- <img src=x onerror=alert(1)> segura\ntexto'}]
    g.click('#at-agora')
    g.wait_for_selector('#nova-versao[open]')
    assert '0.10' in g.inner_text('#at-titulo') and g.locator('#nova-versao li').count() == 2 and not g.locator('#nova-versao img').count()
    g.screenshot(path=fotos/'aviso.png')
    g.click('#nova-versao button:not(.forte)')
    g.wait_for_function("cfg.adiada?.v==='0.10'")
    g.evaluate("atualiza.inicio()"); g.wait_for_timeout(400)
    assert not g.locator('#nova-versao[open]').count()
    g.click('#ajustes .forte')
    g.click('[data-aba=jogar]')  # a tela de preparar a partida não pode segurar o aviso
    assert g.evaluate("S.j.montando&&!emPartida()")
    g.evaluate("cfg.adiada=null;atualiza.inicio()")
    g.wait_for_selector('#nova-versao[open]')
    # Troca só as duas chamadas nativas: o resto do caminho é o verdadeiro.
    g.evaluate("""window.__ch=[];motor.baixaVersao=async(v,f)=>{__ch.push('baixa '+v);f(40,100);if(window.__recusa)throw Error(__recusa)};motor.instalaVersao=async()=>{__ch.push('instala')};0""")
    g.click('#nova-versao .forte')
    g.wait_for_function("__ch.join()==='baixa 0.10,instala'")
    g.evaluate("window.__recusa='Sem conexão';atualiza.pronta=null;atualiza.mostra({v:'0.10',texto:''})")
    g.click('#nova-versao .forte')
    g.wait_for_function("document.querySelector('#nova-versao').innerText.includes('Sem conexão')")
    g.click('#nova-versao button:not(.forte)')
    g.evaluate("window.__recusa='';cfg.atualizarAutomaticamente=true;atualiza.inicio()")
    g.wait_for_function("atualiza.pronta==='0.10'")
    assert not g.locator('#nova-versao[open]').count() and g.evaluate("__ch.filter(x=>x==='instala').length") == 1
    g.evaluate("cfg.atualizarAutomaticamente=false;atualiza.mostra({v:'0.10',texto:''})")
    g.click('#nova-versao button:not(.forte)')
    assert not erros, erros
    b.close()
    print('Perfil e aviso de versão nova OK')
