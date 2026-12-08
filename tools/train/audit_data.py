"""Auditoria obrigatoria dos dados antes de qualquer treino.

Compara um conjunto novo com um conjunto de referencia (o que treinou a rede atual)
nas grandezas que ja causaram problema. Sai com codigo 1 se algo destoar.

  python tools/train/audit_data.py --ref <dados_de_referencia> --new <pasta> [--new <pasta> ...]
"""
import argparse
import glob
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import train as T  # noqa: E402

SAMPLE = 600_000


def load(folder):
    # Varias pastas separadas por virgula formam um unico conjunto (a mistura do treino).
    fs = sorted(f for part in folder.split(',') for f in glob.glob(os.path.join(part, '*.bin')))
    d = np.concatenate([np.fromfile(f, T.RECORD) for f in fs])
    if len(d) > SAMPLE:
        d = d[np.random.default_rng(0).choice(len(d), SAMPLE, replace=False)]
    return d


def stats(d):
    pcs = sum(np.bitwise_count(d[k]) for k in ('wm', 'wk', 'bm', 'bk')).astype(int)
    big = pcs > 5  # alem da tablebase: e onde a rede e usada
    wk, bk = np.bitwise_count(d['wk']) > 0, np.bitwise_count(d['bk']) > 0
    stm = d['side'] == 0
    sc = np.where(stm, d['score'], -d['score']).astype(float)
    res = np.where(stm, d['result'] / 2, 1 - d['result'] / 2)
    s = {
        'pecas_media': pcs[big].mean(),
        'com_dama': (wk | bk)[big].mean(),
        'damas_dos_dois': (wk & bk)[big].mean(),
        'empates': np.mean(d['result'] == 1),
        'fase_abertura(>=20)': np.mean(pcs >= 20),
        'fase_meio(12-19)': np.mean((pcs >= 12) & (pcs < 20)),
        'fase_final(6-11)': np.mean((pcs >= 6) & (pcs < 12)),
    }
    for lo, hi in [(150, 300), (300, 600), (600, 1200)]:
        m = big & (sc >= lo) & (sc < hi)
        s[f'resultado|escore {lo}-{hi}'] = res[m].mean()
    m = big & wk & bk & (sc >= 300)
    s['resultado|damas dos dois, >=+3'] = res[m].mean() if m.any() else float('nan')
    return s


# Tolerancias: diferenca maxima aceita contra a referencia (absoluta).
LIMITS = {'com_dama': 0.08, 'damas_dos_dois': 0.05, 'empates': 0.08, 'fase_abertura(>=20)': 0.15,
          'fase_meio(12-19)': 0.15, 'fase_final(6-11)': 0.15}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref', required=True)
    ap.add_argument('--new', action='append', required=True)
    args = ap.parse_args()
    ref = stats(load(args.ref))
    ok = True
    for folder in args.new:
        new = stats(load(folder))
        print(f'\n== {folder}')
        print(f'{"grandeza":34s} {"referencia":>10s} {"novo":>8s}')
        for k in ref:
            flag = ''
            if k in LIMITS and abs(new[k] - ref[k]) > LIMITS[k]:
                flag, ok = '  <-- FORA', False
            if k == 'damas_dos_dois' and new[k] < ref[k] * 0.7:
                flag, ok = '  <-- FORA (poucos finais de damas)', False
            print(f'{k:34s} {ref[k]:10.3f} {new[k]:8.3f}{flag}')
    print('\nAPROVADO' if ok else '\nREPROVADO: nao treinar com estes dados')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
