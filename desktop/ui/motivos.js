'use strict';

// Uma linha só serve de evidência até o último lance legal, com trajeto completo.
// A comparação entre alternativas nunca muda a árvore nem a posição exibida.
function motivosRevisao(R) {
  const casa = s => R.NOME[s];
  const lado = p => p.vez === 1 ? 'as brancas' : 'as pretas';
  const nome = (p,s) => (Math.abs(p.p[s]) === 2 ? 'dama' : 'pedra') + ' de ' + casa(s);
  const lista = xs => xs.length < 2 ? xs[0] : xs.slice(0,-1).join(', ') + ' e ' + xs.at(-1);
  function passos(pos, pv, anteriores = []) {
    const linha = [], historico = [...anteriores, pos];
    for (const t of pv) {
      if (R.fim(historico)) break;
      const legais = R.lances(pos), m = legais.find(x => R.nota(x) === t);
      if (!m) break;
      const depois = R.aplica(pos,m), de = m.cam[0], ate = m.cam.at(-1);
      historico.push(depois);
      linha.push({pos, m, depois, t, de, ate, unica: legais.length === 1,
        coroa: R.promove(ate,pos.p[de]), fim: R.fim(historico)});
      pos = depois;
    }
    return linha;
  }

  // Uma pedra protege outra quando ocupa a casa de pouso logo atrás dela.
  // Verifica o salto concreto, inclusive dentro de uma tomada múltipla.
  function desvio(linha) {
    const [a,b,c] = linha;
    if (!c || !c.m.cap.length) return '';
    for (const [i,alvo] of c.m.cap.entries()) {
      const pouso = c.m.cam[i+1];
      if (a.pos.p[alvo] * a.pos.vez >= 0 || b.de === alvo || b.ate === alvo) continue;
      if (b.de === pouso && Math.abs(c.pos.p[c.de]) === 1 && b.unica && b.m.cap.includes(a.ate) && !a.m.cap.length)
        return a.t + ' obriga a ' + nome(b.pos,b.de) + ' a sair com ' + b.t +
          '. Com ' + casa(pouso) + ' livre, ' + lado(c.pos) + ' podem tomar a ' + nome(c.pos,alvo) + ' com ' + c.t + '.';
      if (a.m.cap.includes(pouso) && a.pos.p[pouso]*a.pos.vez < 0 && Math.abs(c.pos.p[c.de]) === 1)
        return a.t + ' tira a ' + nome(a.pos,pouso) + ' que protegia ' + casa(alvo) +
          '. Depois de ' + b.t + ', ' + c.t + ' usa essa casa livre para capturar em ' + casa(alvo) + '.';
    }
    return '';
  }
  function duplo([a,b,c]) {
    if (!c || a.m.cap.length || b.m.cap.length || c.de !== a.ate || !c.m.cap.length) return '';
    // Ataques potenciais da mesma peça. Uma das duas peças foge e a outra cai.
    const alvos = p => new Set(R.lances(p).filter(m => m.cam[0] === a.ate && m.cap.length).map(m => m.cap[0]));
    const ameaças = alvos({...a.depois, vez:a.pos.vez}), alvo = c.m.cap[0];
    if (b.de !== alvo && ameaças.has(b.de) && ameaças.has(alvo))
      return a.t + ' ataca ' + casa(b.de) + ' e ' + casa(alvo) + ' ao mesmo tempo. Se a ' +
        nome(b.pos,b.de) + ' sair com ' + b.t + ', ' + c.t + ' captura a outra.';
    return '';
  }
  // Antes do lance o adversário poderia saltar uma peça se tivesse a vez.
  // Só atribuir a defesa se nenhuma captura legal ainda tomar o mesmo alvo.
  function cobertura(a) {
    if (a.m.cap.length || a.coroa || a.fim) return '';
    const respostas = R.lances(a.depois);
    for (const m of R.lances({...a.pos,vez:-a.pos.vez})) {
      const alvo = m.cap[0];
      if (!m.cap.length || m.cam[1] !== a.ate || alvo === a.de ||
          Math.abs(a.pos.p[m.cam[0]]) !== 1 || respostas.some(x => x.cap.includes(alvo))) continue;
      return 'A ameaça era ' + R.nota(m) + (R.promove(m.cam.at(-1), a.pos.p[m.cam[0]]) ? ', com promoção. ' : '. ') + a.t + ' protege a ' + nome(a.pos,alvo) + '. A ' + nome(a.pos,m.cam[0]) +
        ' já não pode saltar sobre ela, porque ' + casa(a.ate) + ' está ocupada.';
    }
    return '';
  }
  function acao(a) {
    const {m,pos,t,ate,de} = a;
    if (m.cap.length) {
      const alvos = m.cap.length === 1 ? 'a ' + nome(pos,m.cap[0]) : 'as peças de ' + lista(m.cap.map(casa));
      return t + ' captura ' + alvos + (a.coroa ? ' e faz dama' : '') + '.';
    }
    if (a.coroa) return t + ' transforma a pedra de ' + casa(de) + ' em dama.';
    const destino = casa(ate), origem = casa(de);
    const nossos = R.lances({...a.depois,vez:pos.vez});
    const avancos = nossos.filter(x=>x.cam[0]===ate && !x.cap.length);
    const entradas = avancos.filter(x=>centro(x.cam[1]));
    if (Math.abs(pos.p[de])===1 && entradas.length && !R.lances(a.depois)[0]?.cap.length) {
      const casas = lista(entradas.map(x=>casa(x.cam[1])));
      const apoio = nossos.filter(x=>x.cam[1]===de && !x.cap.length).map(x=>casa(x.cam[0]));
      const ideia = centro(ate) ? t+' ocupa o centro.' : t+' dá à pedra de '+destino+' uma rota para o centro por '+casas+'.';
      if (apoio.length) return ideia+' A casa '+origem+' fica livre para a peça de '+apoio.join(' ou a de ')+'.';
      if (!centro(ate)) return ideia;
    }
    if (centro(ate)) return t + ' ocupa ' + destino + ', no centro do tabuleiro.';
    if (['a','h'].includes(destino[0])) return t + ' põe a peça na borda. Ali não há casa atrás dela para um salto.';
    if (centro(de)) return t + ' deixa ' + origem + ' livre no centro.';
    const abertas = nossos.filter(x => !x.cap.length && x.cam.at(-1) === de);
    if (abertas.length) {
      const casas = abertas.map(x => casa(x.cam[0]));
      return t + ' libera ' + origem + '. ' + (casas.length === 1 ?
        'A peça de ' + casas[0] + ' pode ocupar essa casa se ela continuar livre.' :
        'A peça de ' + casas.join(' ou a de ') + ' pode ocupar essa casa depois.');
    }
    // Fileira contígua de pedras, sem contar damas nem atravessar casas vazias.
    if (Math.abs(pos.p[de]) === 1) {
      const [r,c] = R.RC[ate];
      for (const dc of [-1,1]) {
        const fileira = [destino];
        for (const sentido of [-1,1]) {
          for (let k=sentido; ; k+=sentido) {
            const s = R.SQ[r+k]?.[c+k*dc];
            if (a.depois.p[s] !== pos.vez) break;
            if (sentido < 0) fileira.unshift(casa(s)); else fileira.push(casa(s));
          }
        }
        if (fileira.length >= 3) return t + ' forma uma diagonal de ' + fileira.length +
          ' pedras, de ' + fileira[0] + ' até ' + fileira.at(-1) + '.';
      }
    }
    return t + ' leva a ' + nome(pos,de) + ' para ' + destino + '.';
  }
  // Rastreia a mesma peça nas duas linhas, inclusive quando ela própria se move.
  function evita([a,b],[outra]) {
    if (outra && b?.m.cap.length > 1 && !a.m.cap.length && !outra.m.cap.length &&
        b.m.cam[1] === a.de && !outra.fim && !R.lances(outra.depois).some(x => x.cap.length)) {
      const fica = outra.de !== a.de ? ' mantém ' + casa(a.de) + ' ocupada' : ' evita a sequência';
      return a.t + ' abre ' + casa(a.de) + ' para o salto. ' + acao(b) +
        ' Já ' + outra.t + fica + ' e não permite nenhuma captura imediata.';
    }
    if (!outra || !b?.m.cap.length || a.m.cap.length || outra.m.cap.length || outra.coroa ||
        outra.fim || b.coroa || b.m.cap.length !== 1 || b.m.cap[0] !== a.ate ||
        R.lances(b.depois).some(x => x.cap.includes(b.ate))) return '';
    const alvo = outra.de === a.de ? outra.ate : a.de;
    if (R.lances(outra.depois).some(x => x.cap.includes(alvo))) return '';
    const onde = 'em ' + casa(alvo);
    return 'Com ' + a.t + ', a ' + nome(a.pos,a.de) + ' fica exposta. ' + lado(b.pos).replace(/^as /,'As ') +
      ' podem jogar ' + b.t + ' sem permitir a recaptura imediata. Com ' + outra.t + ', essa peça fica ' + onde +
      ', fora de alcance neste turno.';
  }
  // Promoção ameaçada antes da defesa. Exige que o rival não possa
  // coroar em outra casa, nem que a dama já nasça sob captura.
  function cortaPromocao(a) {
    if (a.m.cap.length || a.coroa || a.fim) return '';
    const rival = {...a.pos,vez:-a.pos.vez};
    const promove = (p,m) => R.promove(m.cam.at(-1),p.p[m.cam[0]]);
    if (R.lances(a.depois).some(m=>promove(a.depois,m))) return '';
    for (const m of R.lances(rival)) {
      if (!promove(rival,m)) continue;
      const q = R.aplica(rival,m);
      if (R.lances(q).some(x=>x.cap.includes(m.cam.at(-1)))) continue;
      return 'A ameaça era fazer dama com ' + R.nota(m) + '. ' + a.t +
        (R.lances(a.depois)[0]?.cap.length ? ' obriga o adversário a capturar antes de coroar.' :
          ' impede a promoção neste turno.');
    }
    return '';
  }
  // Na posição exibida é a vez do adversário. Exigir a resposta da análise
  // e comparar com o que ele realmente poderia fazer após a alternativa.
  function ameaca([a,b],[defesa]) {
    if (!b || !defesa || a.t === defesa.t || defesa.fim || a.m.cap.length ||
        (b.fim && !b.fim.vence)) return '';
    const outras = R.lances(defesa.depois);
    if (R.lances(b.depois).some(m => m.cap.length)) return '';
    if (b.m.cap.length && !outras.some(m => m.cap.length)) {
      const alvos = b.m.cap.length === 1 ? 'a ' + nome(b.pos,b.m.cap[0]) :
        'as peças de ' + lista(b.m.cap.map(casa));
      const detalhe = b.m.cam[1] === a.de && defesa.de !== a.de ?
        ' mantém ' + casa(a.de) + ' ocupada e impede o salto.' : ' evita a captura imediata.';
      return 'Depois de ' + a.t + ', ' + lado(b.pos) + ' ameaçam capturar ' + alvos +
        ' com ' + b.t + '. ' + defesa.t + detalhe;
    }
    if (b.coroa && !b.m.cap.length &&
        !outras.some(m => R.promove(m.cam.at(-1),defesa.depois.p[m.cam[0]])))
      return 'Depois de ' + a.t + ', ' + lado(b.pos) + ' ameaçam fazer dama com ' + b.t +
        '. ' + defesa.t + ' impede a promoção imediata.';
    return '';
  }
  const centro = s => ['c5','d4','e5','f4'].includes(casa(s));

  // Verifica o que uma pedra podia fazer ANTES de a casa ser ocupada.
  // Uma obrigação de capturar em outra ala não constitui um bloqueio.
  function restringe(a) {
    if (!a || a.fim || a.m.cap.length || a.coroa) return null;
    const livres = R.lances(a.depois);
    if (!livres.length || livres[0].cap.length) return null;
    const antes = R.lances({...a.pos,vez:-a.pos.vez});
    return antes.find(m => !m.cap.length && m.cam[1] === a.ate &&
      a.pos.p[m.cam[0]] === -a.pos.vez && !livres.some(x => x.cam[0] === m.cam[0]))?.cam[0] ?? null;
  }

  // Na troca de pedras, percorre TODAS as capturas obrigatórias até a posição
  // acalmar. Abandona a prova se houver dama, promoção, empate ou limite de trabalho.
  function saldoForcado(pos, eu, historico) {
    if (pos.p.some(v => Math.abs(v) === 2)) return null;
    let restantes = 180;
    function visita(p, h) {
      if (--restantes < 0) return null;
      const fim = R.fim(h);
      if (fim && fim.vence !== eu) return null;
      const ls = R.lances(p);
      if (!ls[0]?.cap.length) return {saldo:0, pv:[]};
      const sinal = p.vez * eu;
      let melhor;
      for (const m of ls) {
        if (R.promove(m.cam.at(-1),p.vez)) return null;
        const q = R.aplica(p,m), resto = visita(q,[...h,q]);
        if (!resto) return null;
        const saldo = sinal*m.cap.length + resto.saldo;
        if (!melhor || sinal*(saldo-melhor.saldo)>0) melhor={saldo,pv:[R.nota(m),...resto.pv]};
      }
      return melhor;
    }
    return visita(pos,historico);
  }

  // Ensaia a mesma resposta contra os dois lances, mesmo quando a engine
  // prefere outra continuação na segunda posição. Só usa o ensaio como hipótese.
  function compara(real, melhor, antes=[]) {
    const [a,b] = real, [d] = melhor;
    if (!a || !b || !d || d.fim || a.t === d.t || b.fim || a.m.cap.length || d.m.cap.length) return null;
    const alt = passos(d.pos,[d.t,b.t],antes);
    const y = alt[1];
    if (y?.fim) return null;
    const cor = lado(b.pos), rival = lado(a.pos);
    const segue = (p,m) => R.lances(p).some(x => x.cap.includes(m));
    const placa = (texto, trecho, explicacao, alvo, resposta) => ({
      texto, alternativa:alt, trecho, explicacao, alvo, resposta
    });
    if (!b.m.cap.length && !b.coroa && y) {
      const presa = restringe(b);
      const opcoes = R.lances(y.depois);
      const toma = opcoes.find(m => m.cap.includes(y.ate) && m.cam[0] === d.ate && R.nota(m)===melhor[2]?.t) ||
        opcoes.find(m => m.cap.includes(y.ate) && m.cam[0] === d.ate);
      if (toma && !segue(b.depois,b.ate)) {
        const z = passos(d.pos,[d.t,b.t,R.nota(toma)],antes)[2];
        if (!z) return null;
        alt.push(z);
        const motivo = presa != null ? 'a pedra de ' + casa(presa) + ' fica sem saída' :
          rival + ' não conseguem tomar a ' + nome(b.depois,b.ate) + ' de imediato';
        const ataque = 'Depois de ' + a.t + ', se ' + cor + ' jogarem ' + b.t + ', ' + motivo + '.';
        let bloqueioMantido = false;
        let defesa = 'Com ' + d.t + ', ' + rival + ' podem responder a ' + b.t + ' com ' + z.t + '.';
        if (!z.fim) {
          const respostas = R.lances(z.depois);
          const voltas = respostas.filter(m => m.cap.includes(z.ate));
          // Se a linha da engine não passa por aqui, mostramos uma possibilidade
          // legal, sem apresentá-la como a escolha da engine ou uma obrigação.
          const volta = voltas.find(m=>melhor[1]?.t===b.t && melhor[2]?.t===z.t &&
            melhor[3]?.t===R.nota(m)) || voltas.find(m=>m.cam.at(-1)===y.ate) || voltas[0];
          if (volta) {
            const w = passos(d.pos,[d.t,b.t,z.t,R.nota(volta)],antes)[3];
            if (!w) return null;
            alt.push(w);
            const fecha = presa != null && w.ate === y.ate && !w.fim &&
              !R.lances(w.depois).some(m=>m.cap.length || m.cam[0]===presa);
            bloqueioMantido = fecha;
            defesa += fecha ? ' Se vier ' + w.t + ', ' + casa(presa) + ' continua bloqueada.' :
              ' Ainda cabe a recaptura ' + w.t + '.';
          }
        }
        return {...placa(ataque + ' ' + defesa,ataque,defesa,presa ?? b.ate,z),bloqueioMantido};
      }
    }
    // Contar o saldo até o fim das tomadas, inclusive quando há recapturas.
    // Uma troca equilibrada não é evidência de perda de material.
    if (b.m.cap.length && !R.lances(d.depois).some(m=>m.cap.length)) {
      const resto = saldoForcado(b.depois,b.pos.vez,[...antes,a.pos,a.depois,b.depois]);
      if (resto && resto.pv.length && !b.coroa && Math.abs(b.pos.p[b.de])===1 &&
          b.m.cap.every(s => Math.abs(b.pos.p[s])===1) &&
          resto.pv.every((t,i)=>real[i+2]?.t===t)) {
        const saldo = b.m.cap.length + resto.saldo;
        if (saldo > 0) {
          const ataque = 'Depois de ' + a.t + ', ' + cor + ' ganham ' +
            (saldo === 1 ? 'uma pedra' : saldo + ' pedras') + ' na troca ' + [b.t,...resto.pv].join(' ') + '.';
          const defesa = d.t + ' evita a primeira captura.';
          return placa(ataque+' '+defesa,ataque,defesa,b.m.cap[0],null);
        }
      }
    }
    // Um sacrifício só explica a ameaça se até a melhor defesa material
    // deixa um saldo positivo ao fim da sequência obrigatória.
    if (!b.m.cap.length && !b.coroa && real[2]?.m.cap.includes(b.ate) && real[3]?.m.cap.length) {
      const ganho = saldoForcado(b.depois,b.pos.vez,[...antes,a.pos,a.depois,b.depois]);
      if (!ganho || ganho.saldo<=0 || ganho.pv.length<2 ||
          ganho.pv.some((t,i)=>real[i+2]?.t!==t)) return null;
      const outro = y && saldoForcado(y.depois,y.pos.vez,[...antes,d.pos,d.depois,y.depois]);
      if (y && (!outro || outro.saldo>0)) return null;
      const unidades = ganho.saldo===1 ? 'uma pedra' : ganho.saldo+' pedras';
      const ataque = 'Depois de '+a.t+', '+cor+' podem sacrificar com '+b.t+'. '+
        'Na sequência '+ganho.pv.join(' ')+', ganham '+unidades+' na troca.';
      if (y && outro) alt.push(...passos(d.pos,[d.t,b.t,...outro.pv],antes).slice(2));
      const defesa = y ? 'Com '+d.t+', esse sacrifício já não garante ganho de material.' :
        d.t+' impede '+b.t+'.';
      return placa(ataque+' '+defesa,ataque,defesa,b.ate,null);
    }
    return null;
  }

  // Mede a urgência de uma defesa: existe outra maneira de sair da troca
  // sem perder pedras? Não compara quietas com capturas obrigatórias.
  function defesaUnica(a,antes=[]) {
    if (!a || a.fim || a.coroa || a.m.cap.length || a.pos.p.some(v=>Math.abs(v)===2)) return '';
    const opcoes = R.lances(a.pos);
    if (opcoes.length<2 || R.lances(a.depois)[0]?.cap.length) return '';
    let exemplo;
    for (const m of opcoes) {
      const t = R.nota(m);
      if (t===a.t) continue;
      if (R.promove(m.cam.at(-1),a.pos.vez)) return '';
      const q = R.aplica(a.pos,m);
      const r = saldoForcado(q,q.vez,[...antes,a.pos,q]);
      if (!r || r.saldo<=0 || !r.pv.length) return '';
      if (!exemplo || r.pv.length<exemplo.pv.length) exemplo={t,...r};
    }
    if (!exemplo || exemplo.pv.length>4) return '';
    return a.t + ' é a única defesa que evita perder material nas capturas imediatas. '+
      'Por exemplo, se ' + lado(a.pos) + ' jogarem ' + exemplo.t + ', segue ' + exemplo.pv.join(' ') + '.';
  }
  function motivo(linha) {
    const [a,b,c] = linha;
    if (!a) return '';
    const tatica = desvio(linha) || duplo(linha);
    if (tatica) return tatica;
    if (a.fim?.vence) return acao(a) + (a.fim.motivo === 'sem peças' ? ' Não sobra nenhuma peça adversária.' : ' O adversário fica sem lance legal.');
    if (a.fim) return a.t + ' encerra a partida em empate.';
    if (a.coroa || a.m.cap.length) {
      if (b?.m.cap.includes(a.ate)) return acao(a) + ' Mas ' + lado(b.pos) + (a.m.cap.length ? ' podem recapturar com ' : ' podem tomar a nova dama com ') + b.t + '.';
      return acao(a);
    }
    if (b?.m.cap.length) {
      if (c?.m.cap.length && b.unica && b.m.cap.includes(a.ate))
        return a.t + ' força ' + b.t + '. Na sequência, ' + acao(c);
      const alvo = b.m.cap[0];
      if (b.m.cam[1] === a.de && alvo !== a.ate)
        return a.t + ' deixa ' + casa(a.de) + ' livre para o salto. ' + acao(b);
      if (b.m.cap.length === 1 && b.m.cap[0] === a.ate && !b.coroa &&
          !R.lances(b.depois).some(x => x.cap.includes(b.ate)))
        return a.t + ' deixa a ' + nome(b.pos,a.ate) + ' sem defesa. Depois de ' + b.t +
          ', não há como recapturar de imediato.';
      return 'Depois de ' + a.t + ', ' + acao(b);
    }
    const defesa = cobertura(a) || cortaPromocao(a);
    if (defesa) return defesa;
    const presa = restringe(a);
    if (presa != null) return a.t + (centro(a.ate) ? ' ocupa o centro e fecha ' : ' fecha ') +
      'a última saída da pedra de ' + casa(presa) + '.';
    const d = linha[3];
    if (b && !b.m.cap.length && c?.coroa && c.de===a.ate && !c.fim &&
        !R.lances(c.depois).some(m=>m.cap.includes(c.ate)))
      return a.t+' prepara a promoção. Se '+lado(b.pos)+' jogarem '+b.t+', '+c.t+' faz dama sem permitir a captura imediata.';
    if (b && !b.m.cap.length && c?.m.cap.length === 1 && d?.m.cap.length === 1 &&
        c.m.cap.includes(b.ate) && d.m.cap.includes(c.ate) && !c.coroa && !d.coroa &&
        !R.lances(d.depois).some(m => m.cap.length))
      return 'Depois de ' + a.t + ', se ' + lado(b.pos) + ' jogarem ' + b.t +
        ', a troca ' + c.t + ' ' + d.t + ' tira uma peça de cada lado.';
    if (b && !b.m.cap.length && c && !c.m.cap.length && c.de===a.ate && centro(c.ate) &&
        !R.lances(c.depois).some(m=>m.cap.includes(c.ate)))
      return a.t+' prepara a entrada no centro. Se '+lado(b.pos)+' jogarem '+b.t+', '+c.t+
        ' ocupa '+casa(c.ate)+' sem expor a pedra a uma captura imediata.';
    return acao(a);
  }
  return {passos, motivo, acao, desvio, duplo, cobertura, evita, ameaca, compara, restringe, saldoForcado, cortaPromocao, defesaUnica};
}
if (typeof module !== 'undefined') module.exports = motivosRevisao;
