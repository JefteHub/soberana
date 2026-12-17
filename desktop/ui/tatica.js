'use strict';
// Saldo das capturas obrigatórias, sempre da perspectiva de quem fez o lance.
// Cada lado escolhe a melhor continuação material. A busca da Soberana julga a posição.
function taticaRevisao(R) {
  const peso = v => Math.abs(v)===2 ? 3 : 1;
  const valor = (p,m) => m.cap.reduce((s,c)=>s+peso(p.p[c]),0);
  function trocas(p,eu) {
    const ls=R.lances(p);
    if (!ls[0]?.cap.length) return {saldo:0,linha:[]};
    let melhor;
    const sinal=p.vez*eu;
    for (const m of ls) {
      const r=trocas(R.aplica(p,m),eu), saldo=sinal*valor(p,m)+r.saldo;
      if (!melhor || sinal*(saldo-melhor.saldo)>0) melhor={saldo,linha:[R.nota(m),...r.linha]};
    }
    return melhor;
  }
  function oferta(p,m) {
    const depois=R.aplica(p,m), r=trocas(depois,p.vez);
    return {...r,saldo:r.saldo+valor(p,m)};
  }
  // A resposta adversária entrega material para forçar uma captura e em seguida
  // aplicar um golpe. É preciso mostrar o contragolpe concreto que o neutraliza.
  function contra(pos,pv) {
    if (!pv || pv.length<4) return null;
    let p=pos, saldo=0, perdeu=false, escolheu=false;
    for (const [i,t] of pv.entries()) {
      const m=R.acha(p,t);
      if (!m || (!i && m.cap.length) || (i===1 && !m.cap.length)) return null;
      const meu=p.vez!==pos.vez, ganho=valor(p,m);
      if (i===2 && (!m.cap.length || ganho<=saldo)) return null;
      // Não creditar a esta combinação um ganho de outra fase da partida.
      if (perdeu && !meu && !ganho) return null;
      if (perdeu && meu && R.lances(p).length>1) escolheu=true;
      saldo+=meu?ganho:-ganho;
      p=R.aplica(p,m);
      if (i===2) perdeu=true;
      if (perdeu && meu && ganho && saldo>=0) {
        if (!escolheu || (i===3 && m.cap.length===1)) return null;
        if (saldo+trocas(p,-pos.vez).saldo>=0) return pv.slice(0,i+1);
      }
    }
    return null;
  }
  // Uma tomada múltipla ocupa um turno. Só outra oferta seguida de
  // nova captura soma um tempo. A recuperação encerra a sequência.
  function entrega(pos,pv) {
    let p=pos, tempos=0, pecas=0;
    const linha=[];
    for(const t of pv) {
      const m=R.acha(p,t);
      if(!m) break;
      if(p.vez===pos.vez) {
        if(!m.cap.length) break;
        tempos++;
        pecas+=m.cap.length;
      } else if(m.cap.length || R.promove(m.cam.at(-1),p.p[m.cam[0]])) {
        linha.push(t);
        break;
      }
      linha.push(t);
      p=R.aplica(p,m);
    }
    return tempos>=3 ? {tipo:'entrega',linha,tempos,pecas} : null;
  }
  function brilhante(p,m,linhas,respostas,A,B) {
    if (A-B>.05 || B<.45) return null;
    const ls=R.lances(p), txt=R.nota(m);
    if (ls.length<2) return null;
    const of=oferta(p,m);
    const rotas = respostas.filter(l=>l?.pv?.length);
    const minha=linhas.find(l=>l.pv[0]===txt);
    if (minha?.pv.length>1) rotas.push({pv:minha.pv.slice(1)});
    let prova;
    if (of.saldo<0) {
      const depois=R.aplica(p,m);
      for(const r of rotas) {
        if(!of.linha.every((t,i)=>r.pv[i]===t)) continue;
        prova=entrega(depois,r.pv);
        if(prova) break;
      }
    } else if (!of.linha.length && !m.cap.length) {
      for (const r of rotas) {
        const linha=contra(R.aplica(p,m),r.pv);
        if (linha) { prova={tipo:'contra',linha}; break; }
      }
    }
    if (!prova) return null;
    let escolha=false;
    for (const outro of ls) {
      if (R.nota(outro)===txt || oferta(p,outro).saldo<0) continue;
      escolha=true;
      if (linhas.some(l=>l.pv[0]===R.nota(outro) && l.p>=.95)) return null;
    }
    return escolha ? prova : null;
  }
  return {brilhante,oferta,contra};
}
if (typeof module!=='undefined') module.exports=taticaRevisao;
