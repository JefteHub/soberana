'use strict';

// Reprodução independente da árvore de análise. Não cria variações nem muda o PDN.
function iniciaExplicacao() {
  const n=agora(), v=n?.rv;
  if (!v || !emRevisao()) return;
  const passos=[];
  const linhas = linhasExplicadas(n), prova = linhas.contraste;
  function inclui(linha,principal) {
    for (const [i,a] of linha.entries()) {
      const cl = principal ? v.tipo : 't';
      const titulo = !principal ? (prova && i ? 'Comparação possível' : 'Alternativa da Soberana') : i ? 'Continuação possível' :
        S.a.resumo.L.includes(n) ? 'Lance da partida' : 'Sua variação';
      let texto = motivos.acao(a);
      if (!i && !prova) texto = principal ? explica(n,linhas) :
        motivos.ameaca(linhas.real,linha) || motivos.evita(linhas.real,linha) || 'Em vez de ' + n.txt + ', a Soberana prefere ' + a.t + '. ' + motivos.motivo(linha);
      else if (a.fim) texto = motivos.motivo([a]);
      else if (a.unica) texto += ' É a única resposta legal.';
      const setas = [];
      if (prova) {
        if (i === 0) texto = principal ? prova.texto : prova.explicacao;
        if (i === 1 && principal) {
          texto = prova.trecho;
          if (a.depois.p[prova.alvo]) setas.push({cam:[prova.alvo],cor:'#D6383D'});
        }
        if (i === 3 && !principal && prova.resposta && a.m.cap.includes(prova.resposta.ate)) {
          texto = motivos.acao(a) + (a.unica ? ' Era a única recaptura.' : ' É uma recaptura possível.');
          if (prova.bloqueioMantido) {
            texto += ' A pedra de ' + Regras.NOME[prova.alvo] + ' continua bloqueada.';
            setas.push({cam:[prova.alvo],cor:'#D6383D'});
          }
        }
        if (i === 1 && !principal && prova.resposta) {
          texto = 'Agora ' + ASCOR[a.depois.vez] + ' podem capturar com ' + prova.resposta.t + '.';
          setas.push({cam:prova.resposta.m.cam,cor:'#4E9A35'});
        }
      }
      passos.push({...a,cl:i===0?cl:null,titulo,texto,setas});
    }
  }
  inclui(linhas.real.slice(0,v.prova ? undefined : v.tipo==='l'||v.tipo==='f' ? 1 : 5),true);
  if (v.ruim) {
    const ensaio = prova?.alternativa;
    const coincide = ensaio?.every((x,i)=>linhas.melhor[i]?.t===x.t);
    inclui(ensaio && !coincide ? ensaio : linhas.melhor,false);
  }
  if (!passos.length) return;
  const e=S.explicando={n,passos,i:0,auto:!matchMedia('(prefers-reduced-motion: reduce)').matches};
  tab.setas=[];
  document.body.classList.add('explicando');
  desenhaPasso(e);
}
function controlesExplicacao(e) {
  const p=e.passos[e.i], fim=e.i===e.passos.length-1;
  const el=$('#painel .treino');
  if (!el) return;
  el.innerHTML=`<div class="passo-rev"><span>${p.titulo}</span><span>${e.i+1} / ${e.passos.length}</span></div>
    <div class="fala">${p.cl?selo(p.cl):''}<div aria-live="polite"><strong>${esc(verLance(p.t))}</strong><p>${esc(verLance(p.texto))}</p></div></div>
    <div class="botoes"><button data-acao="rv-anterior" ${e.i?'':'disabled'}>Anterior</button>
    <button data-acao="rv-play">${fim?'Repetir':e.auto?'Pausar':'Continuar'}</button>
    <button data-acao="rv-passo" ${fim?'disabled':''}>Próximo</button>
    <button class="forte" data-acao="rv-entendi">Entendi</button></div>`;
}
async function desenhaPasso(e) {
  clearTimeout(e.timer);
  const p=e.passos[e.i];
  controlesExplicacao(e);
  tab.setas=[];
  if(!await tab.anima(p.pos,p.m,p.depois,p.cl) || S.explicando!==e || e.passos[e.i]!==p) return;
  tab.setas = p.setas; tab.pintaSetas();
  agendaPasso(e);
}
function agendaPasso(e) {
  clearTimeout(e.timer);
  if(e.auto && e.i+1<e.passos.length) e.timer=setTimeout(()=>{
    if(S.explicando===e){e.i++;desenhaPasso(e);}
  },Math.max(2000, Math.min(8500, e.passos[e.i].texto.length * 48)));
}
function passoExplicacao(delta) {
  const e=S.explicando;
  if(!e) return;
  e.auto=false;
  e.i=Math.max(0,Math.min(e.passos.length-1,e.i+delta));
  desenhaPasso(e);
}
function tocaExplicacao() {
  const e=S.explicando;
  if(!e) return;
  if(e.i===e.passos.length-1){e.i=0;e.auto=true;return desenhaPasso(e);}
  e.auto=!e.auto;
  controlesExplicacao(e);
  agendaPasso(e);
}
function encerraExplicacao(voltar=true) {
  if(!S.explicando) return;
  clearTimeout(S.explicando.timer);
  S.explicando=null;
  document.body.classList.remove('explicando');
  if(voltar) pinta();
}
