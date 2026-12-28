'use strict';
// Junta as árvores (cursos/*.json) com os textos escritos à mão (cursos/textos_*.txt) em ui/cursos.js.
// Os textos são numerados na mesma ordem em que gera_cursos.js percorre as decisões. Falha se faltar ou sobrar texto.
const fs = require('node:fs'), path = require('node:path'), R = require('../ui/regras'), D = path.join(__dirname, 'cursos');
const T = {}; let c;
for (const f of ['textos_brancas.txt', 'textos_pretas.txt']) for (const l of fs.readFileSync(path.join(D, f), 'utf8').split(/\r?\n/)) {
  if (l.startsWith('# ')) c = T[l.slice(2).trim()] = { n: {} };
  else if (l.startsWith('= ')) c.nome = l.slice(2); else if (l.startsWith('? ')) c.lances = l.slice(2); else if (l.startsWith('> ')) c.ideia = l.slice(2);
  else { const m = /^(\d+) (.*)$/.exec(l); if (m) c.n[m[1]] = m[2]; }
}
const chave = (p) => R.fen(p), cps = JSON.parse(fs.readFileSync(path.join(D, 'avaliacoes.json'), 'utf8')), lance = {}, notas = {}, cursos = [], falta = [], sobra = [];
for (const [id, t] of Object.entries(T)) {
  const g = JSON.parse(fs.readFileSync(path.join(D, id + '.json'), 'utf8')), base = g.base.split(' ').filter(Boolean).length; let num = 0; const linhas = [], usados = new Set();
  (function anda(n, pos, seq) {
    const fs_ = Object.keys(n), ls = R.lances(pos);
    if (pos.vez === g.lado && fs_.length && ls.length > 1 && seq.length >= base - !g.passa) {
      num++; const k = chave(pos), x = t.n[num]; if (lance[k] && lance[k] !== fs_[0]) { console.error('dois lances para a mesma posição', id, num, lance[k], fs_[0]); process.exit(1); } lance[k] = fs_[0]; if (x) { usados.add(String(num)); notas[k] ??= x; /* posição repetida: vale o texto do primeiro curso */ } else if (!notas[k]) falta.push(id + ' ' + num);
    }
    if (!fs_.length) return linhas.push(seq.join(' '));
    for (const f of fs_) anda(n[f], R.aplica(pos, R.acha(pos, f)), [...seq, f]);
  })(g.arvore, R.inicial(), []);
  for (const n in t.n) if (!usados.has(n)) sobra.push(id + ' ' + n);
  cursos.push({ id, nome: t.nome, lado: g.lado, lances: t.lances, ideia: t.ideia, base, passa: g.passa, linhas, cp: linhas.map((l) => { let p = R.inicial(); return [p, ...l.split(' ').map((m) => (p = R.aplica(p, R.acha(p, m))))].map((q) => cps[chave(q)]); }), castigos: g.castigos.map((x) => ({ q: x.q, s: x.s, k: x.k })) });
}
// A ordem da tela: as clássicas pelo nome vêm primeiro.
const ORDEM = ['almapura', 'bodyanskiy', 'filippovb', 'russa', 'encruzilhada', 'espanhola', 'belga', 'kaulen', 'alma', 'g5', 'direto', 'esquerda', 'raras', 'kukuiev', 'cruzpreta', 'kiev', 'leningrado', 'russapretas', 'pioneiropreto', 'retomada', 'inversa', 'napolitana', 'filippov', 'borda'];
cursos.sort((a, b) => ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
if (falta.length || sobra.length) { console.error('faltam', falta.join(', '), '| sobram', sobra.join(', ')); process.exit(1); }
// Todo lance citado nos textos tem que existir como casa de verdade.
for (const x of Object.values(notas)) for (const m of x.match(/\b[a-h][1-8]\b/g) || []) if (R.casa(m) < 0) { console.error('casa clara no texto:', m, x); process.exit(1); }
fs.writeFileSync(path.join(__dirname, '../ui/cursos.js'), '// Cursos de abertura. Gerado por ferramentas/junta_cursos.js; os textos ficam em ferramentas/cursos.\nconst CURSOS = ' + JSON.stringify(cursos) + ';\nconst NOTAS_CURSO = ' + JSON.stringify(notas) + ';\n');
console.log('cursos', cursos.length, 'linhas', cursos.reduce((a, x) => a + x.linhas.length, 0), 'notas', Object.keys(notas).length, 'castigos', cursos.reduce((a, x) => a + x.castigos.length, 0));
