"""Gera os pacotes da base de finais que o programa baixa: um com 2 a 5 peças e outro só com as de 6.
uso: python ferramentas/empacota_base.py <pasta stb4> <saída>"""
import hashlib, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path


def monta(arg):
    origem, saida, seis = arg
    z = Path(saida) / f'Soberana_base_{6 if seis else 5}_pecas.zip'
    l = [a for a in sorted(Path(origem).glob('stb4*_????.bin')) if (sum(map(int, a.stem.split('_')[1])) == 6) == seis]
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as s:
        for a in l: s.write(a, a.name)
    h = hashlib.sha256()
    with z.open('rb') as f:
        while b := f.read(1 << 22): h.update(b)
    return f'{z.name} {z.stat().st_size} {h.hexdigest()} {len(l)} arquivos, {sum(a.stat().st_size for a in l)} bytes abertos'


if __name__ == '__main__':
    with ProcessPoolExecutor(2) as p:
        for r in p.map(monta, [(sys.argv[1], sys.argv[2], x) for x in (False, True)]): print(r, flush=True)
