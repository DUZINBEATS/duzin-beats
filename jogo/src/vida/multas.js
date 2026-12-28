// Fiscalização: a câmera do semáforo vê quem fura o vermelho. A multa fica no nome do dono e vence em 5 dias.
// Valores e pontos iguais aos da lei de trânsito brasileira.
import { estado, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { reais } from '../nucleo/util.js';
import { som } from '../nucleo/som.js';
import { SINAIS, haQuanto, madrugada } from '../mundo/sinais.js';
import { MEIA } from '../mundo/medida.js';

const { abs, sin } = Math;
export const INFRACOES = { sinal: { nome: 'Avançou o sinal vermelho', valor: 29347, pontos: 7 } };

/** Anota a multa no nome do jogador. Devolve o que foi anotado. */
export function multa(tipo) {
  const i = INFRACOES[tipo];
  const m = { tipo, valor: i.valor, dia: estado.tempo.dia, vence: estado.tempo.dia + 5, paga: false };
  estado.multas.push(m);
  estado.docs.pontos += i.pontos;
  salva();
  eventos.emite('multa', m);
  return m;
}

export class Fiscal {
  constructor(jogo) {
    this.jogo = jogo;
    this.k = -1;
    this.emX = false;
    this.fora = false;
  }
  passo() {
    const v = this.jogo.jogador.veiculo;
    if (!v || madrugada(estado.tempo.hora)) {
      this.k = -1;
      return;
    }
    let s = null;
    for (const q of SINAIS)
      if (abs(v.x - q.x) < 22 && abs(v.z - q.z) < 26) {
        s = q;
        break;
      }
    if (!s) {
      this.k = -1;
      return;
    }
    // passou da faixa de pedestre para dentro do cruzamento com o sinal fechado para ele?
    const emX = abs(sin(v.yaw)) > 0.707;
    const a = emX ? v.x - s.x : v.z - s.z;
    const vel = emX ? v.vx : v.vz;
    const l = abs(emX ? v.z - s.z : v.x - s.x);
    const fora = abs(a) > (emX ? MEIA.rua : s.m) + 1.2;
    if (
      this.k === s.k &&
      this.emX === emX &&
      this.fora &&
      !fora &&
      l < (emX ? s.m : MEIA.rua) + 0.4 &&
      vel * a < 0 &&
      abs(vel) > 1.4 &&
      haQuanto(s.k, emX, this.jogo.t) > 0.35
    )
      this._furou(s, v);
    this.k = s.k;
    this.emX = emX;
    this.fora = fora;
  }
  _furou(s, v) {
    const hud = this.jogo.hud;
    eventos.emite('infracao', { tipo: 'sinal', x: v.x, z: v.z });
    if (v.bike) hud.aviso('Sinal vermelho vale para bicicleta também. Olha o risco!', 2.6);
    else if (!s.olho) hud.aviso('Furou o vermelho! Aqui não tem câmera, mas se a polícia vir é multa.', 2.8);
    else {
      const m = multa('sinal');
      som.camera();
      this.jogo.clarao?.();
      hud.aviso(`MULTA: avançou o sinal vermelho. ${reais(m.valor)} e 7 pontos na carteira.`, 3.6);
    }
  }
}
