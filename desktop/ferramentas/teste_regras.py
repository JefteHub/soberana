"""Confere ui/regras.js contra o arbitro Python (web/rules.py): lances, fim de partida e contagem de empate."""
import json, random, subprocess, sys
from pathlib import Path
D = Path(__file__).resolve().parent
sys.path.insert(0, str(D.parents[1] / 'web'))
from rules import BrazilianDraughts, rc_to_pos
rng = random.Random(5); G = []
key = lambda m: [rc_to_pos(*m['path'][0]).lower(), rc_to_pos(*m['path'][-1]).lower(), sorted(rc_to_pos(*c).lower() for c in m['captured'])]
for _ in range(int(sys.argv[1]) if len(sys.argv) > 1 else 400):
    g = BrazilianDraughts(); L = []
    while len(L) < 300:
        ms = g.get_all_legal_moves(); over, win = g.is_game_over()
        L.append(dict(ms=sorted(json.dumps(key(m)) for m in ms), over=over, win=win, rel=g.halfmove_clock))
        if over: break
        kings = [m for m in ms if abs(g.board[m['path'][0][0]][m['path'][0][1]]) == 2]
        m = rng.choice(kings if kings and rng.random() < .5 else ms)
        L[-1]['m'] = key(m); g.make_move(m)
    G.append(L)
js = r'''
const R=require('../ui/regras.js'),G=JSON.parse(require('fs').readFileSync(0));let n=0,bad=0;
const k=m=>[R.NOME[m.cam[0]],R.NOME[m.cam[m.cam.length-1]],m.cap.map(s=>R.NOME[s]).sort()],u=a=>[...new Set(a)].sort().join();
const norm=s=>JSON.stringify(JSON.parse(s));
for(const L of G){let h=[R.inicial()];for(const e of L){n++;const pos=h[h.length-1],ls=R.lances(pos),f=R.fim(h);
 const a=u(ls.map(m=>JSON.stringify(k(m)))),b=u(e.ms.map(norm));
 if(a!==b||!!f!==e.over||(f&&f.vence!==(e.win||0))||(pos.rel!==e.rel)){if(bad++<4)console.log(R.fen(pos),a===b,f,e.over,e.win,pos.rel,e.rel);break;}
 if(!e.m)break;h.push(R.aplica(pos,ls.find(m=>JSON.stringify(k(m))===JSON.stringify(e.m))));}}
console.log('posicoes',n,'divergencias',bad);process.exit(bad?1:0)'''
sys.exit(subprocess.run(['node', '-e', js], input=json.dumps(G), text=True, cwd=D).returncode)
