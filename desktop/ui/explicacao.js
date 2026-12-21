'use strict';

function htmlNivel(b,p,tc) {
  const valor=c=>nivelPartida(c.decisoes,tc);
  const x=valor(b), y=valor(p);
  if(!x&&!y) return '';
  return `<div class="nivel-rev"><b>${x?'≈ '+x:'—'}</b><span>Desempenho estimado</span><b>${y?'≈ '+y:'—'}</b></div>
    <small class="fraco">Escala do Lidraughts · erro médio de ${MODELO_PARTIDA.mae} pontos</small>`;
}

// Reprodução independente da árvore de análise. Não cria variações nem muda o PDN.
function iniciaExplicacao() {
  const n=agora(), v=n?.rv;
  if (!v || !emRevisao()) return;
  const passos=[];
  function inclui(pos,linha,titulo,cl) {
    for(const [i,t] of linha.entries()){
      const m=Regras.acha(pos,t);
      if(!m) break;
      const depois=Regras.aplica(pos,m);
      const cor=pos.vez===1?'As brancas':'As pretas';
      const acao=m.cap.length?'capturam '+quantas(m.cap.length):
        Math.abs(pos.p[m.cam[0]])===1 && Math.abs(depois.p[m.cam.at(-1)])===2?'fazem uma dama':'jogam '+t;
      const principal=cl===v.tipo;
      let texto=cor+' '+acao+'.';
      if (!i) texto=principal?explica(n):'Em vez de '+n.txt+', a Soberana recomenda '+t+'.';
      else if (principal && v.prova?.tipo==='contra') {
        if (i===1) texto=cor+' oferecem material para desviar a defesa.';
        else if (i===2) texto='A captura é obrigatória e abre caminho para o golpe.';
        else if (i===3) texto=cor+' '+acao+' e ficam à frente na troca.';
        else if (i===linha.length-1) texto='O contragolpe recupera o material e '+(v.B>.55?'deixa vantagem.':'mantém o equilíbrio.');
        else if (pos.vez===n.pai.pos.vez && !m.cap.length) texto='Este é o recurso. A entrega força uma captura e prepara a resposta.';
      } else if (principal && v.prova?.tipo==='entrega' && i%2===1)
        texto=`Entrega ${(i+1)/2} de ${v.prova.tempos}. ${cor} capturam ${quantas(m.cap.length)}.`;
      else if (m.cap.length && Regras.lances(pos).length===1) texto+=' É a única resposta legal.';
      passos.push({pos,m,depois,t,cl:i===0?cl:null,titulo:i && principal?'Continuação possível':titulo,texto});
      pos=depois;
    }
  }
  const pv=v.prova?.linha || (v.tipo==='l'||v.tipo==='f'?[]:v.resposta.slice(0,4));
  inclui(n.pai.pos,[n.txt,...pv],S.a.resumo.L.includes(n)?'Lance da partida':'Sua variação',v.tipo);
  if(v.ruim) inclui(n.pai.pos,v.melhor.slice(0,5),'Alternativa da Soberana','t');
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
    <div class="fala">${p.cl?selo(p.cl):''}<div aria-live="polite"><strong>${esc(p.t)}</strong><p>${esc(p.texto)}</p></div></div>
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
  if(!await tab.anima(p.pos,p.m,p.depois,p.cl) || S.explicando!==e) return;
  agendaPasso(e);
}
function agendaPasso(e) {
  clearTimeout(e.timer);
  if(e.auto && e.i+1<e.passos.length) e.timer=setTimeout(()=>{
    if(S.explicando===e){e.i++;desenhaPasso(e);}
  },e.i?1400:2600);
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
