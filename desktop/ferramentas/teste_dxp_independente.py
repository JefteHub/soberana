"""Exercita o aplicativo com a variante brasileira e o codec de pydraughts 0.6.7, sem instalar."""
import hashlib
import socket
import sys
import time
from teste_dxp import janela, ler, raiz, local, sync_playwright

pacote = raiz / 'fotos/edeon/pydraughts.whl'
if hashlib.sha256(pacote.read_bytes()).hexdigest() != '60ac89bbd00642ecf19dd981e9ccd4f86d3c0036f9c8d655213c4b7e1f8e7087':
    raise ValueError('Pacote diferente do conferido no PyPI')
sys.path.insert(0, str(pacote))
from draughts import Board, WHITE
from draughts.engines.dxp_communication.dxp_classes import DamExchange, DXP_BLACK, DXP_WHITE


def enviar(s, msg):
    s.sendall(msg.encode('ascii') + b'\0')


def partida(g, s):
    dxp = DamExchange()
    b = Board(variant='brazilian')
    b.push(b.legal_moves()[0])  # a3-b4
    enviar(s, dxp.msg_gamereq(DXP_WHITE, 1, 0, b, DXP_BLACK))
    assert dxp.parse(ler(s).decode())['accCode'] == '0'
    capturas = 0
    for i in range(240):
        msg = dxp.parse(ler(s).decode())
        if msg['type'] == 'E':
            assert msg['reason'] != '0', msg
            enviar(s, dxp.msg_gameend('0'))
            assert i > 1 and capturas
            print('Fim confirmado', msg, 'capturas', capturas, 'lances', len(b.move_stack))
            return
        assert msg['type'] == 'M' and b.turn != WHITE, msg
        possiveis = [m for m in b.legal_moves() if m.steps_move[0] == int(msg['from'])
                     and m.steps_move[-1] == int(msg['to'])
                     and sorted(m.captures) == sorted(map(int, msg['captures']))]
        assert possiveis, (b.fen, msg)
        b.push(possiveis[0])
        capturas += bool(msg['captures'])
        assert g.evaluate('DXP.tabuleiro(S.j.ponta.pos).slice(1)') == b._game.get_dxp_fen()
        if not b.legal_moves():
            continue
        m = b.legal_moves()[0]
        enviar(s, dxp.msg_move(m.steps_move, m.captures, 0))
        b.push(m)
        capturas += bool(m.captures)
    raise AssertionError('Partida sem fim')


with sync_playwright() as pw, janela(pw) as g:
    g.wait_for_selector('#boas.concluido')
    g.evaluate('cfg.baseOferta=true;cfg.threads=2')
    g.click('[data-destino=jogar]')
    g.evaluate('aplicaCfg()')
    g.click('[data-acao=dxp]')
    g.select_option('#dxp-modo', '1')
    g.select_option('#dxp-casas', '1')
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
        partida(g, par)
    g.wait_for_selector('[data-acao=dxpAnalisa]')
    assert g.evaluate('!S.j.dxp.cancelado && dado("partidas").length===1')
    g.screenshot(path=raiz / 'fotos/dxp-independente.png')
    print('DXP independente OK')
