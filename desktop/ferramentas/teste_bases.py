"""Teste sem buscas. Rode em desktop com o verificador Rust e a cópia da candidata em fotos/tb."""
import shutil
import subprocess
import tempfile
from pathlib import Path
from ponte import D, abre

saida = D / 'fotos/tb'
saida.mkdir(parents=True, exist_ok=True)
stb = D.parent / 'soberana/build/stb4'
exe = saida / 'candidata.exe'
shutil.copyfile(stb.parent / 'soberana_stb4_test.exe', exe)
inicio = """if (!localStorage.getItem('sob.cfg'))
localStorage.setItem('sob.cfg', JSON.stringify({motorOn:false, threads:1, hash:16}));"""


def verifica(n):
    r = subprocess.check_output([saida / 'confere.exe', pasta, str(n)], encoding='utf8').strip()
    if r.isdigit():
        return pasta, int(r), ''
    return D / 'engine/tb', 4, r


def estado(n, alerta=False):
    g.wait_for_function('motor.ligado && !ligando && !trocandoBase', timeout=8000)
    assert g.evaluate('motor.base.pieces') == n, g.inner_text('#aj-base')
    assert bool(g.inner_text('#base-aviso')) == alerta, g.inner_text('#aj-base')
    assert not any(t.startswith('go') for t in g.enviado)
    assert not erros, erros
    print(n, g.inner_text('#base-estado'), g.inner_text('#base-aviso'))


with tempfile.TemporaryDirectory(dir=saida) as tmp:
    pasta = stb
    with abre(940, 640, inicio, exe, verifica) as (g, erros):
        g.click('#abre-ajustes')
        estado(4)
        g.click('#base-pasta')
        estado(6)
        g.screenshot(path=saida / 'ativa.png')
        g.select_option('#base-limite', '5')
        estado(5)
        g.uncheck('#base-ligada')
        estado(0)
        g.check('#base-ligada')
        estado(5)
        g.reload()
        g.click('#abre-ajustes')
        estado(5)
        pasta = saida / 'movida-inexistente'
        g.click('#base-confere')
        estado(4, True)
        pasta = Path(tmp)
        g.click('#base-confere')
        estado(4, True)
        shutil.copyfile(stb / 'stb4_0101.bin', pasta / 'stb4_0101.bin')
        g.click('#base-confere')
        estado(4, True)
        g.screenshot(path=saida / 'incompleta.png')
    pasta = stb
    with abre(inicio=inicio, base=verifica) as (g, erros):
        g.click('#abre-ajustes')
        estado(4)
        g.click('#base-pasta')
        estado(4, True)
        assert 'STB4' in g.inner_text('#base-aviso')
        g.uncheck('#base-ligada')
        estado(0)
