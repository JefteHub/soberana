// Uma curva para cada rede, medida em partidas da própria Soberana a 20000 nós por lance.
// Geradas por ferramentas/ajusta_wdl.js.
const WDL3 = modeloWDL([[5,293.8,87,528.6,107],[8,263.9,70,405.5,122],[11,252.1,70,295.8,100],[14,220.2,65],[17,233.5,68],[20,236.4,64],[23,217.3,54],[24,204.2,47]]);
const WDL2 = modeloWDL([[5,246.1,33,266.2,75],[8,203.3,53,233.2,58],[11,191.7,54,180.7,70],[14,209.4,63],[17,217.3,72],[20,227,73],[23,240.5,81],[24,250.4,89]]);
const WDL = { posicao: (cp, pos) => (cfg.engine === 2 ? WDL2 : WDL3).posicao(cp, pos) };
