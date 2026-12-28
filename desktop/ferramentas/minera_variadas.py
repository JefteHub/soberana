"""Planeja o lote sem abrir a engine. A execução exige liberação registrada."""
import argparse
import ctypes
import json
import os
import re
import sys
from pathlib import Path

DESKTOP = Path(__file__).resolve().parents[1]
SOBERANA = DESKTOP.parent / 'soberana'


def liberado(texto):
    # Vale o registro mais recente que declara o estado do PC.
    if '## Registro' not in texto:
        return False
    ultimo = texto.split('## Registro')[-1].strip().split('\n- ')[-1]
    return bool(re.search(r'\bPC\s+(livre|liberado)\b', ultimo, re.I)
                and not re.search(r'ocupado|em andamento|não liberado', ultimo, re.I))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dados', type=Path, default=Path.home() / 'SoberanaData')
    ap.add_argument('--executar', action='store_true')
    ap.add_argument('--processos', type=int, choices=range(1, 8), default=3,
                    help='pares de trabalhador e engine, mais um coordenador')
    ap.add_argument('--max-games', type=int, default=0)
    args = ap.parse_args()
    raiz = args.dados.resolve()
    pasta = raiz / 'variadas'
    arquivo = pasta / 'partidas.ndjson'
    destino = raiz / 'puzzles' / 'variadas_v05.jsonl'
    if not arquivo.is_file() or set(pasta.glob('*.ndjson')) != {arquivo}:
        ap.error('A pasta variadas deve conter somente partidas.ndjson como fonte.')
    if args.max_games < 0:
        ap.error('Quantidade de partidas inválida.')
    anteriores = [raiz / 'puzzles' / nome for nome in ('desktop.done', 'variadas.done')]
    anteriores = [p for p in anteriores if p.is_file()]
    if not args.executar:
        feitos = set()
        for p in anteriores + [destino.with_suffix('.done')]:
            if p.exists():
                feitos.update(p.read_text(encoding='utf8').split())
        with arquivo.open(encoding='utf8') as f:
            ids = {json.loads(l)['id'] for l in f if l.strip()}
        print(f'{len(ids)} partidas distintas, {len(ids - feitos)} pendentes antes da validação. Sem mineração.')
        return
    if not liberado((SOBERANA / 'COORDENACAO.md').read_text(encoding='utf8')):
        ap.error('PC ocupado ou sem liberação registrada. Mineração cancelada.')
    if os.name == 'nt':
        kernel = ctypes.windll.kernel32
        kernel.GetCurrentProcess.restype = ctypes.c_void_p
        kernel.SetPriorityClass.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
        if not kernel.SetPriorityClass(kernel.GetCurrentProcess(), 0x40):
            ap.error('Não foi possível reduzir a prioridade.')
    else:
        os.nice(15)
    sys.path.insert(0, str(SOBERANA / 'tools'))
    import mine_puzzles
    # O minerador usa uma thread por engine, IDLE no Windows e retoma pelo .done.
    # Preservar os candidatos brutos permite escolher os melhores no filtro global.
    engine = DESKTOP / 'engine'
    sys.argv = ['mine_puzzles', '--games', str(pasta), '--out', str(destino),
                '--engine', str(engine / 'soberana.exe'), '--nnue', str(engine / 'soberana.snn3'),
                '--tb', str(engine / 'tb'), '--concurrency', str(args.processos),
                '--max-games', str(args.max_games), '--pula', *map(str, anteriores)]
    mine_puzzles.main()


if __name__ == '__main__':
    main()
