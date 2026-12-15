"""Confere que soberana-compat.exe joga igual a soberana.exe e mede a velocidade das duas."""
import os, subprocess, time
from pathlib import Path
E = Path(__file__).resolve().parents[1] / 'engine'
POS = ['position startpos', 'position startpos moves c3-b4 f6-g5', 'position startpos moves c3-d4 d6-c5 b2-c3 f6-g5']
r = {}
for exe in ('soberana.exe', 'soberana-compat.exe'):
    p = subprocess.Popen([E / exe], cwd=E, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1,
                         env={**os.environ, 'SOBERANA_NNUE_FILE': str(E / 'soberana.snn3'), 'SOBERANA_TB_DIR': str(E / 'tb')})
    out, t = [], time.time()
    for x in POS:
        p.stdin.write(f'setoption name Threads value 1\nucinewgame\n{x}\ngo depth 16\n'); p.stdin.flush()
        u = ''
        for l in p.stdout:
            if l.startswith('info ') and ' pv ' in l: u = l
            if l.startswith('bestmove'): c = u.split(); out.append((l.split()[1], c[c.index('score') + 2], c[c.index('nodes') + 1])); break
    r[exe] = out; print(exe, out, round(time.time() - t, 1), 's'); p.stdin.write('quit\n'); p.stdin.flush(); p.wait(5)
assert len({str(v) for v in r.values()}) == 1, 'as duas engines diferem'
print('iguais')
