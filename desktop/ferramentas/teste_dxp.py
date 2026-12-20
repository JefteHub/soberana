"""Confronta o aplicativo nativo com um par TCP de teste, só em loopback."""
import os
import sys
from contextlib import contextmanager
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from playwright.sync_api import sync_playwright

raiz = Path(__file__).resolve().parents[1]
exe = raiz / 'src-tauri/target/debug/soberana-desktop.exe'
local = '127.0.0.1'
nome = b'Visitante'.ljust(32)


def ler(s):
    s.settimeout(12)
    dados = bytearray()
    while True:
        b = s.recv(1)
        assert b, dados
        if b == b'\0':
            return bytes(dados)
        dados.extend(b)


def testar(g):
    erros = []
    g.on('pageerror', lambda e: erros.append(e.stack or str(e)))
    g.wait_for_selector('#boas.concluido')
    g.evaluate('cfg.baseOferta=true')
    g.click('[data-destino=jogar]')
    g.click('[data-acao=dxp]')
    g.screenshot(path=raiz / 'fotos/dxp.png')
    with socket.socket() as servidor:
        servidor.bind((local, 0))
        servidor.listen()
        servidor.settimeout(8)
        g.fill('#dxp-porta', str(servidor.getsockname()[1]))
        g.select_option('#dxp-cor', '-1')
        g.fill('#dxp-min', '1')
        g.click('[data-acao=dxpLiga]')
        with servidor.accept()[0] as s:
            assert ler(s) == b'R01' + b'Soberana'.ljust(32) + b'W001000A'
            s.sendall(b'A' + nome + b'0\0M0001211700\0')
            m = ler(s)
            assert m.startswith(b'M') and g.evaluate('m=>!!DXP.legal(S.j.arv.raiz.filhos[0].pos,m)', m.decode()), m
            g.wait_for_timeout(150)
            assert g.evaluate('!podeJogar() && plyDe(S.j.ponta)===2')
            g.screenshot(path=raiz / 'fotos/dxp-jogo.png')
            s.sendall(b'B001W\0')
            assert ler(s) == b'K1'
            s.sendall(b'E20\0')
            assert ler(s) == b'E00'
            g.wait_for_selector('[data-acao=dxpAnalisa]')
            assert g.evaluate("dado('partidas')[0].t.includes('Visitante') && dado('partidas')[0].r==='Empate'")
    g.click('[data-acao=dxp]')
    g.select_option('#dxp-modo', '1')
    with socket.socket() as reserva:
        reserva.bind((local, 0))
        porta = reserva.getsockname()[1]
    g.fill('#dxp-porta', str(porta))
    g.click('[data-acao=dxpLiga]')
    for _ in range(20):
        try:
            par = socket.create_connection((local, porta), .3)
            break
        except OSError:
            time.sleep(.1)
    else:
        raise AssertionError('Sem conexão')
    with par:
        par.sendall(b'R01' + nome + b'W001000A\0')
        assert ler(par) == b'A' + b'Soberana'.ljust(32) + b'0'
        assert ler(par).startswith(b'M')
        par.sendall(b'M0001505100\0')
        assert ler(par) == b'E00'
    g.wait_for_selector('[data-acao=dxpAnalisa]')
    assert g.evaluate("S.j.dxp.cancelado && dado('partidas').length===1")
    g.click('[data-acao=dxpAnalisa]')
    assert g.evaluate("S.aba==='analisar' && !!S.a.arv.raiz.filhos.length")
    # A última resposta deve chegar antes do fim. Limite sem resultado não é empate.
    g.click('[data-aba=jogar]')
    g.click('[data-acao=dxp]')
    g.select_option('#dxp-modo', '0')
    g.select_option('#dxp-inicio', '0')
    with socket.socket() as servidor:
        servidor.bind((local, 0))
        servidor.listen()
        servidor.settimeout(8)
        g.fill('#dxp-porta', str(servidor.getsockname()[1]))
        g.click('[data-acao=dxpLiga]')
        with servidor.accept()[0] as s:
            s.sendall(b'R01' + nome + b'Z001001A\0M0001211700\0')
            assert ler(s) == b'A' + b'Soberana'.ljust(32) + b'0'
            assert ler(s).startswith(b'M')
            assert ler(s) == b'E00'
    g.wait_for_selector('[data-acao=dxpAnalisa]')
    assert g.evaluate("plyDe(S.j.ponta)===2 && dado('partidas').length===1")
    g.click('[data-acao=dxp]')
    g.select_option('#dxp-modo', '1')
    g.click('[data-acao=dxpLiga]')
    g.click('[data-acao=dxpPara]')
    g.click('[data-acao=nova]')
    g.wait_for_selector('[data-acao=comeca]')
    # Uma série longa sem buscas: o par TCP encerra cada partida ao aceitar.
    # Testa também rajadas A+E, troca de cores e conservação da abertura.
    g.click('[data-acao=dxp]')
    g.select_option('#dxp-modo', '0')
    g.click('[data-total-dxp="100"]')
    g.select_option('#dxp-abertura', '1')
    g.fill('#dxp-lim', '0')
    with socket.socket() as servidor:
        servidor.bind((local, 0))
        servidor.listen()
        servidor.settimeout(8)
        g.fill('#dxp-porta', str(servidor.getsockname()[1]))
        g.click('[data-acao=dxpLiga]')
        with servidor.accept()[0] as s:
            for i in range(100):
                r = ler(s)
                assert len(r) == 76 and r[42:44] == b'BZ', (i,r)
                if i % 2:
                    assert anterior[35] != r[35] and anterior[42:] == r[42:]
                anterior = r
                s.sendall(b'A' + nome + b'0\0E' + (b'1' if i%2 else b'3') + b'0\0')
                msg = ler(s)
                if msg.startswith(b'M'):
                    msg = ler(s)
                assert msg == b'E00', (i,msg)
    g.wait_for_selector('[data-acao=dxp]')
    assert g.evaluate("S.j.dxp.resultados.length===100 && DXP.estimativa(S.j.dxp.resultados).elo===0")
    g.screenshot(path=raiz / 'fotos/dxp-simulado-100.png')
    # Posição de teste W:W10:B6. A captura 10x1 decide a partida nos dois sentidos.
    g.click('[data-acao=dxp]')
    g.select_option('#dxp-inicio', '0')
    g.fill('#dxp-total', '2')
    with socket.socket() as servidor:
        servidor.bind((local, 0))
        servidor.listen()
        servidor.settimeout(8)
        g.fill('#dxp-porta', str(servidor.getsockname()[1]))
        g.click('[data-acao=dxpLiga]')
        with servidor.accept()[0] as s:
            tab = b'001000BW' + b'e'*5 + b'zeee' + b'w' + b'e'*22 + b'\0'
            s.sendall(b'R01' + nome + b'W' + tab)
            assert ler(s) == b'A' + b'Soberana'.ljust(32) + b'0'
            assert ler(s)[5:] == b'10010106'
            assert ler(s) == b'E30'
            s.sendall(b'E00\0R01' + nome + b'Z' + tab + b'M000010010106\0')
            assert ler(s) == b'A' + b'Soberana'.ljust(32) + b'0'
            assert ler(s) == b'E10'
            s.sendall(b'E00\0')
            g.wait_for_selector('[data-acao=dxpSalvar]')
    assert g.evaluate("JSON.stringify(S.j.dxp.resultados.map(x=>x.ponto))==='[1,0]'")
    assert g.evaluate("S.j.dxp.registros.length===2 && S.j.dxp.registros.every(t=>lePdn(t).cab.Result==='2-0')")
    assert not erros, erros
    print('DXP OK')


@contextmanager
def janela(pw):
    with tempfile.TemporaryDirectory(dir=raiz / 'fotos', ignore_cleanup_errors=True) as perfil:
        env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=perfil,
               WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0 --remote-debugging-address=127.0.0.1')
        p = subprocess.Popen([exe], env=env, cwd=exe.parent)
        try:
            for _ in range(150):
                arq = next(Path(perfil).rglob('DevToolsActivePort'), None)
                if arq and arq.stat().st_size:
                    break
                time.sleep(.15)
            assert arq
            porta = int(arq.read_text().splitlines()[0])
            navegador = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{porta}')
            ctx = navegador.contexts[0]
            yield ctx.pages[0] if ctx.pages else ctx.wait_for_event('page')
        finally:
            p.terminate()
            p.wait()


def serie(pw):
    with janela(pw) as a, janela(pw) as b:
        with socket.socket() as reserva:
            reserva.bind((local, 0))
            porta = reserva.getsockname()[1]
        for i, g in enumerate([a, b]):
            g.wait_for_selector('#boas.concluido')
            g.evaluate('cfg.baseOferta=true;cfg.threads=2')
            g.click('[data-destino=jogar]')
            g.evaluate('aplicaCfg()')
            g.click('[data-acao=dxp]')
            g.select_option('#dxp-modo', str(1-i))
            g.fill('#dxp-porta', str(porta))
            g.fill('#dxp-total', '2')
            if i:
                g.select_option('#dxp-abertura', '1')
                g.fill('#dxp-min', '1')
                g.screenshot(path=raiz / 'fotos/dxp-serie.png')
            g.click('[data-acao=dxpLiga]')
        for _ in range(320):
            if a.evaluate('!!S.j.fim') and b.evaluate('!!S.j.fim'):
                break
            a.wait_for_timeout(1000)
        for i,g in enumerate([a,b]):
            g.screenshot(path=raiz / f'fotos/dxp-serie-{i}.png')
            print(g.inner_text('.jogo-atual'),flush=True)
            assert g.evaluate("S.j.fim && !S.j.dxp.cancelado && dado('partidas')?.length===2")
            assert g.evaluate("DXP.estimativa(S.j.dxp.resultados)?.pares===1")
        assert a.evaluate("dado('partidas').map(x=>x.t)") == b.evaluate("dado('partidas').map(x=>x.t)")
        print('Série real OK')


if __name__ == '__main__':
    with sync_playwright() as pw:
        if '--serie' in sys.argv:
            serie(pw)
        else:
            with janela(pw) as g:
                testar(g)

