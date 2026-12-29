// Física de tudo que tem roda. O carro usa dois eixos com pneu que escorrega; a moto e a bicicleta deitam na curva
// e empinam. Quem desenha é a Frota: aqui só saem posição, inclinação e quanto cada roda girou.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { MODELOS } from './modelos.js';
import { limita, amortece, mistura, difAng, suave } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura, agua, tipoEm, T, LIMITE } from '../mundo/mapa/mapa.js';
import { resolve, pisoSolido } from '../mundo/mapa/colisao.js';
import { pisa } from '../grafico/luz.js';

const { sin, cos, abs, sign, min, max, hypot, atan, atan2, sqrt, exp } = Math;
const G = 9.8;
/** O que cada chão faz com o pneu: arrasto que segura e fração da aderência que sobra. */
const CHAO = {
  [T.ASFALTO]: [0, 1],
  [T.VIELA]: [0.02, 0.94],
  [T.PARALELO]: [0.03, 0.9],
  [T.BECO]: [0.04, 0.9],
  [T.CALCADA]: [0.02, 0.96],
  [T.CALCADAO]: [0.02, 0.95],
  [T.LOTE]: [0.03, 0.92],
  [T.DECK]: [0.03, 0.85],
  [T.ESCADA]: [0.25, 0.75],
  [T.DEGRAU]: [0.3, 0.75],
  [T.TERRA]: [0.12, 0.72],
  [T.MORRO]: [0.22, 0.62],
  [T.GRAMA]: [0.24, 0.62],
  [T.MATO]: [0.4, 0.55],
  [T.AREIA]: [0.75, 0.5],
};
const PARADO = { acel: 0, freio: 0, dir: 0, grau: false, mao: false };
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const A = new THREE.Matrix4();
const B = new THREE.Matrix4();
/** Curva do pneu: sobe reto, faz o topo e cai um pouco quando escorrega demais. */
const pneu = (a, B_, C) => sin(C * atan(B_ * a));

export class Veiculo {
  /** modelo: chave de MODELOS (veiculos/modelos.js). dono: 'meu' | 'alheio' | 'emprestado' | 'venda'. */
  constructor({ id, modelo, nome, x, z, yaw = 0, cor, visual = {}, dono = 'meu', combustivel = 1 }) {
    const M = MODELOS[modelo];
    const p = { ...CFG[M.tipo], ...M.fisica };
    Object.assign(this, {
      id: id ?? modelo,
      modelo,
      M,
      p,
      nome: nome ?? M.nome,
      artigo: M.artigo,
      tipo: M.tipo === 'carro' ? 'carro' : 'moto',
      bike: M.tipo === 'bike',
      dono,
      x,
      z,
      yaw,
      combustivel,
      dano: 0,
    });
    this.casa = { x, z, yaw };
    this.visual = { cor: cor ?? M.cor, ...M.visual, ...visual };
    this.raiz = new THREE.Matrix4();
    this.semCaixa = null;
    this.repousa();
  }
  repousa() {
    Object.assign(this, {
      v: 0,
      lat: 0,
      giro: 0,
      vy: 0,
      dir: 0,
      esterco: 0,
      pitch: 0,
      roll: 0,
      vPitch: 0,
      vRoll: 0,
      noAr: false,
      tombada: false,
      tempoAr: 0,
      grau: 0,
      vGrau: 0,
      tempoGrau: 0,
      rl: 0,
      vRl: 0,
      tempoRl: 0,
      raspa: false,
      queima: false,
      rpm: 0.12,
      marcha: 1,
      derrapa: 0,
      pneuCanta: 0,
      frear: 0,
      acelera: 0,
      tremeMotor: 0,
      giroF: 0,
      giroT: 0,
      giroPedal: 0,
      seta: 0,
      sirene: 0,
      abre: 0, // porta que alguém está segurando: 1 esquerda, -1 direita
      tAbre: 0,
      portaE: 0,
      portaD: 0,
      molhada: 0,
      ax: 0,
      ay: 0,
    });
    this.y = this.base = altura(this.x, this.z);
    this.susp = [0, 0, 0, 0];
    this.sF = this.sT = 0;
    this.vF = this.vT = 0;
    this.hAnt = null;
    this.farol = 0;
    return this;
  }
  get rapidez() {
    return hypot(this.v, this.lat);
  }
  /** 'na Magrela', 'no Tatu' */
  get no() {
    return `n${this.artigo} ${this.nome}`;
  }
  get motorizado() {
    return !this.bike;
  }
  get vx() {
    return sin(this.yaw) * this.v + cos(this.yaw) * this.lat;
  }
  get vz() {
    return cos(this.yaw) * this.v - sin(this.yaw) * this.lat;
  }
  poeVel(vx, vz) {
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    this.v = vx * s + vz * c;
    this.lat = vx * c - vz * s;
  }

  /** Volta para onde nasceu (ou para um ponto dado), em pé e parado. */
  leva(x = this.casa.x, z = this.casa.z, yaw = this.casa.yaw) {
    Object.assign(this, { x, z, yaw });
    this.repousa();
    this._matriz();
  }

  atualiza(dt, c = PARADO) {
    if (this.tombada) c = PARADO;
    this.solo = CHAO[tipoEm(this.x, this.z)] ?? CHAO[T.ASFALTO];
    this.molhada = agua(this.x, this.z);
    const n = this.tipo === 'carro' ? 2 : 1;
    const h = dt / n; // o pneu do carro pede passo curto
    for (let k = 0; k < n; k++) this.tipo === 'carro' ? this._carro(h, c) : this._moto(h, c);
    this._apoia(dt);
    if (this.tipo === 'moto') this._grau(dt, c);
    this._cambio(dt, c);
    this.giroF += (this.v * dt) / this.p.R;
    this.giroT += ((c.mao && this.tipo === 'carro' ? this.v * 0.15 : this.v) * dt) / this.p.R;
    this.frear = c.freio > 0 && this.v > -0.3 ? 1 : 0;
    this.acelera = c.acel;
    if (this.motorizado && c.acel) this.combustivel = max(0, this.combustivel - dt * c.acel * (this.p.gasta ?? 0.0011));
    if (this.abre || this.portaE || this.portaD) this._portas(dt);
    this._matriz();
  }

  /** Parado, em pé e de porta fechada: ninguém precisa fazer conta por ele. */
  get quieto() {
    return !(
      this.rapidez > 0 ||
      this.tombada ||
      this.noAr ||
      abs(this.roll) > 0.012 ||
      this.abre ||
      this.portaE ||
      this.portaD
    );
  }
  /** Quem entra ou sai chama isto enquanto segura a porta (1 esquerda, -1 direita). Largou, ela bate sozinha. */
  seguraPorta(lado) {
    this.abre = lado;
    this.tAbre = 0.12;
  }
  _portas(dt) {
    if ((this.tAbre -= dt) < 0) this.abre = 0;
    const antes = this.portaE + this.portaD;
    this.portaE = limita(this.portaE + (this.abre > 0 ? dt : -dt) / 0.3, 0, 1);
    this.portaD = limita(this.portaD + (this.abre < 0 ? dt : -dt) / 0.3, 0, 1);
    const agora = this.portaE + this.portaD;
    if (!antes !== !agora) eventos.emite('porta', { veiculo: this, bateu: !agora });
  }

  /** Quanto o motor empurra agora (m/s²): forte embaixo, some perto da velocidade máxima. */
  _motor(c) {
    const P = this.p;
    const vmax = P.vmax * (c.folego ?? 1);
    const seco = this.motorizado && this.combustivel <= 0 ? 0 : 1;
    return (
      seco *
      P.acel *
      c.acel *
      (this.v < 0 ? 1.4 : max(0, 1 - (this.v / vmax) ** 2) * (1 + 0.35 * exp(-((this.v / (vmax * 0.3)) ** 2))))
    );
  }

  /** Botão é ligado ou desligado; mão no guidão não. A direção anda em rampa e volta sozinha. */
  _volante(dt, quer, u) {
    const P = this.p;
    const d = this.dir;
    const passo =
      dt *
      (quer * d >= 0 && abs(quer) > abs(d) ? mistura(P.vira[0], P.vira[1], u) : quer * d < 0 ? P.volta * 1.7 : P.volta);
    this.dir = d + limita(quer - d, -passo, passo);
  }

  _carro(dt, c) {
    const P = this.p;
    const L = P.entreEixos;
    const a = L * P.peso;
    const b = L - a;
    const v = this.v;
    const av = abs(v);
    const mi = P.aderencia * this.solo[1] * (this.molhada > 0.05 ? 0.72 : 1);
    // volante: rápido devagar, curto na velocidade; quando sai de traseira, a mão do jogador é ajudada a contra-esterçar
    const beta = av > 3 ? atan2(this.lat, av) : 0;
    const m = c.mao && av > 0.4;
    const maxE = max(mistura(P.esterco, P.estercoV, limita((av - 4) / 22, 0, 1)), m ? 0.44 : 0);
    this._volante(dt, c.dir, limita(av / 26, 0, 1));
    let d = -this.dir * maxE;
    if (av > 4) d += limita(beta, -0.5, 0.5) * P.ajuda * (m ? 0.25 : 1);
    this.esterco = limita(d, -0.62, 0.62);
    const de = this.esterco; // + = esquerda (yaw cresce)
    if (this.noAr) {
      this.lat *= exp(-0.2 * dt);
      this.giro = limita(this.giro - this.dir * 1.5 * dt, -1.6, 1.6);
      this.vPitch += (c.acel - c.freio) * -1.7 * dt;
      this._anda(dt);
      return;
    } // no ar dá para ajeitar o bico

    // força para a frente
    const tr = this._motor(c);
    const re = c.freio > 0 && v < 0.6 && v > -P.vre ? -P.re : 0;
    const fr = c.freio > 0 && v > 0.3 ? P.freio * c.freio : c.acel > 0 && v < -0.3 ? P.freio : 0;
    let ax =
      tr +
      re -
      sign(v) * (fr + (c.acel || re ? 0 : P.motorFreia * min(1, av))) -
      v * (P.arrasto + this.solo[0] + min(this.molhada, 0.8) * 2.4) +
      G * sin(this.pitchChao ?? 0) * (av < 0.35 && !c.acel ? 0 : 0.8);
    // carga em cada eixo: freou, a frente pesa; acelerou, a traseira pesa
    const h = P.cg * 0.3;
    const wf = limita(b / L - (this.ax * h) / (L * G), 0.3, 0.75);
    const wr = 1 - wf;
    const puxaF = P.tracao === 'd' ? 1 : P.tracao === '4' ? 0.45 : 0;
    const lxF = (tr * puxaF - fr * 0.62) / G;
    const lxR = (tr * (1 - puxaF) - fr * 0.38) / G + (m ? -mi * wr * 0.75 : 0);
    // acelerar e frear gastam parte do pneu, mas nunca tudo: carro de jogo tem que obedecer o volante
    const sobraF = sqrt(max(0.8, 1 - ((lxF * 0.45) / (mi * wf)) ** 2));
    const sobraR = m ? P.solta : sqrt(max(P.tracao === 't' ? 0.76 : 0.82, 1 - ((lxR * 0.5) / (mi * wr)) ** 2));
    if (m) ax -= sign(v) * mi * wr * G * 0.5;
    // ângulo de escorregamento e força de lado
    const u = max(av, 2.2);
    const aF = atan2(this.lat + a * this.giro, u) - de * sign(v || 1);
    const aR = atan2(this.lat - b * this.giro, u);
    const fyF = -mi * wf * G * pneu(aF, P.duro, 1.45) * sobraF;
    const fyR = -mi * wr * G * pneu(aR, P.duro * 1.12, 1.42) * sobraR * P.traseira;
    let vl = this.lat + (fyF * cos(de) + fyR - v * this.giro) * dt;
    let w = this.giro + ((a * fyF * cos(de) - b * fyR) / P.inercia) * dt;
    this.ay = fyF + fyR;
    const nv = v + (ax - fyF * sin(de) * 0.55 + this.lat * this.giro) * dt;
    // devagar o pneu não escorrega: segue o volante como um carrinho
    const lento = limita((4.2 - hypot(v, this.lat)) / 2.6, 0, 1);
    if (lento > 0) {
      const wk = (nv * Math.tan(de)) / L;
      w = mistura(w, wk, lento * (m ? 0.4 : 1));
      vl = mistura(vl, wk * b, lento * (m ? 0.4 : 1));
    }
    const solto = abs(vl) > 0.9;
    /* andando de lado: o bico passa pelo zero sem o carro parar */ if (
      !c.acel &&
      !c.freio &&
      abs(nv) < 0.14 &&
      !solto
    ) {
      this.v = 0;
      this.lat *= 0.6;
      this.giro *= 0.6;
    } else {
      this.v = (fr || m) && !solto && sign(nv) !== sign(v) && av > 0.05 && !c.acel ? 0 : nv;
      this.lat = vl;
      this.giro = limita(w, -3.4, 3.4);
    }
    this.ax = amortece(this.ax, ax, 14, dt);
    // quanto cada eixo está escorregando: serve para o som, a marca no chão e a fumaça
    const q = min(1, av / 6);
    const trava = fr > P.freio * 0.9 && av > 9;
    this.rT = max(abs(aR) - 0.13, m && av > 3 ? 0.25 : 0, 0) * q;
    this.rF = max(abs(aF) - 0.2, 0) * q;
    if (trava) {
      this.rF = max(this.rF, 0.13);
      this.rT = max(this.rT, 0.1);
    }
    if (tr * (1 - puxaF * 0.4) > mi * G * 0.52 && av < 5 && c.acel > 0.9) {
      if (puxaF > 0.5) this.rF = max(this.rF, 0.18);
      else this.rT = max(this.rT, 0.18);
    }
    this.derrapa = max(this.rF, this.rT);
    this._anda(dt);
  }

  _moto(dt, c) {
    const P = this.p;
    const v = this.v;
    const av = abs(v);
    const pega = this.solo[1] * (this.molhada > 0.05 ? 0.78 : 1);
    const mi = P.aderencia * pega;
    const u = limita(av / P.vmax, 0, 1);
    let ax = 0;
    // o guidão anda em rampa: um toque corrige, segurar é que faz a curva toda
    this._volante(dt, c.dir, u);
    // borrachão: freio da frente preso e gás aberto, a traseira gira no lugar e o guidão escolhe para onde ela vai
    this.queima =
      this.motorizado &&
      c.mao &&
      c.acel > 0 &&
      av < 1.8 &&
      !this.noAr &&
      !this.tombada &&
      this.molhada < 0.1 &&
      this.combustivel > 0;
    if (this.queima) {
      this.v = amortece(v, 0, 9, dt);
      this.ax = amortece(this.ax, 0, 9, dt);
      this.giro = amortece(this.giro, -this.dir * 2.1, 5, dt);
      this.lat = -this.giro * P.entreEixos * 0.5;
      this.roll += (this.dir * 0.12 - this.roll) * min(1, 7 * dt);
      this.vRoll = 0;
      this.esterco = -this.dir * 0.45;
      this.giroT += 34 * dt;
      this.rT = 0.55;
      this.rF = 0;
      this.derrapa = 0.45;
      this.ay = 0;
      return this._anda(dt);
    }
    const forca = c.grau && v > 1 ? max(c.acel, 0.5) : c.acel;
    if (!this.noAr) {
      if (forca > 0) ax += v < -0.2 ? P.freio : this._motor({ ...c, acel: forca });
      if (c.freio > 0) ax -= v > 0.3 ? P.freio * c.freio * min(1, this.solo[1] + 0.12) : v > -P.vre ? P.re : 0;
      if (c.mao && v > 0.3)
        ax -=
          (this.rl > 0.15 ? CFG.grau.rl.freio : c.freio ? P.freio * 0.2 : P.freio * 0.8) * min(1, this.solo[1] + 0.12);
      if (this.tombada) ax -= sign(v) * min(av / dt, 11);
      else if (!forca && !c.freio) ax -= sign(v) * min(av / dt, P.rolagem);
      ax -= v * (P.arrasto + this.solo[0] + min(this.molhada, 0.8) * 2.6);
      ax += G * sin(this.pitchChao ?? 0) * 0.6 * (av < 0.4 && !forca ? 0 : 1);
    }
    this.v += ax * dt;
    if (!forca && !c.freio && abs(this.v) < 0.12) this.v = 0;
    this.ax = amortece(this.ax, ax, 12, dt);
    // devagar quem faz a curva é o guidão; na velocidade é o corpo. Por isso ela quase não deita em esquina e deita de verdade na avenida
    const geo = Math.tan(P.esterco * mistura(1, 0.35, limita(av / P.vGuidao, 0, 1))) / P.entreEixos;
    const curva = this.dir * min(geo, (P.curva * mistura(1.25, 1, min(1, u * 2)) * pega * G) / max(av * av, 0.5));
    const leve = 1 - 0.5 * min(1, this.grau * 1.3);
    const incl = atan((curva * v * v) / G) * mistura(P.deita[0], P.deita[1], suave(av / P.vDeita)) * leve;
    const k = P.agil * mistura(1, 0.8, u);
    this.vRoll +=
      ((this.tombada ? 1.42 * (this.ladoTombo ?? 1) : incl) - this.roll) * k * k * dt - this.vRoll * 2 * 0.86 * k * dt;
    this.roll += this.vRoll * dt;
    // na traseira levantada o guidão joga a rabeta para o lado
    const w = -(curva * v * leve * (this.noAr ? 0.12 : 1) + this.dir * 1.5 * min(1, this.rl * 1.6));
    this.giro = this.tombada
      ? this.giro * exp(-3 * dt)
      : amortece(this.giro, limita(w, -3.2, 3.2), mistura(14, 7.5, u), dt);
    this.esterco = limita(-atan(curva * P.entreEixos) * 1.15, -0.62, 0.62);
    // traseira que escapa quando freia deitado ou pisa em areia
    const pede = abs(v * this.giro) + (c.freio && v > 4 ? P.freio * 0.42 : 0);
    const passa = max(0, pede - mi * G * 1.02);
    this.lat += (passa * -sign(this.giro || 1) * 0.35 - this.lat * (P.gruda ?? 9) * this.solo[1]) * dt;
    this.derrapa = this.rT = limita(
      passa * 0.08 + (c.freio && v > 9 ? 0.14 : 0) + (this.tombada && av > 1 ? 0.12 : 0),
      0,
      0.6,
    );
    this.rF = c.freio && v > 11 ? 0.08 : 0;
    this.ay = v * this.giro;
    this._anda(dt);
  }

  _anda(dt) {
    this.x0 = this.x;
    this.z0 = this.z;
    this.yaw += this.giro * dt;
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    this.x += (s * this.v + c * this.lat) * dt;
    this.z += (c * this.v - s * this.lat) * dt;
    this._colide(s, c);
    const x = limita(this.x, LIMITE.x0, LIMITE.x1);
    const z = limita(this.z, LIMITE.z0, LIMITE.z1);
    if (x !== this.x || z !== this.z) {
      this.x = x;
      this.z = z;
      this.v *= 0.9;
    }
  }

  /** Bate com impulso: a parede devolve, raspa e gira a traseira, conforme onde pegou. */
  _colide(sn, cs) {
    const P = this.p;
    const carro = this.tipo === 'carro';
    const I = P.inercia ?? 0.5;
    let pior = 0;
    let bx = 0;
    let bz = 0;
    for (const o of carro ? [P.comprimento, 0, -P.comprimento] : [P.comprimento, -P.comprimento * 0.7]) {
      const px = this.x + sn * o;
      const pz = this.z + cs * o;
      const s = resolve(px, pz, P.raio, this.y, this);
      if (!s.bateu) continue;
      this.x += s.x - px;
      this.z += s.z - pz;
      const nx = s.nx;
      const nz = s.nz;
      const d = s.dono;
      // velocidade do ponto que bateu, contra o que ele bateu
      const vx = this.vx + this.giro * cs * o - (d?.vx ?? 0);
      const vz = this.vz - this.giro * sn * o - (d?.vz ?? 0);
      const vn = vx * nx + vz * nz;
      if (vn >= -0.03) continue;
      const braco = o * (cs * nx - sn * nz);
      const peso = d ? 0.62 : 1;
      const j = (-(1 + (vn < -3 ? 0.18 : 0)) * vn * peso) / (1 + (carro ? (braco * braco) / I : 0));
      const tx = -nz;
      const tz = nx;
      const vt = vx * tx + vz * tz;
      const atrito = limita(-vt, -j * 0.32, j * 0.32);
      this.poeVel(this.vx + nx * j + tx * atrito, this.vz + nz * j + tz * atrito);
      if (carro) this.giro += limita(((braco * j + o * (cs * tx - sn * tz) * atrito) / I) * 0.8, -2.2, 2.2);
      else this.yaw += limita(sign(cs * nx - sn * nz) * min(0.05, -vn * 0.006), -0.05, 0.05);
      d?.dono.levouBatida?.(-vn, this, -nx, -nz);
      if (-vn > pior) {
        pior = -vn;
        bx = px - nx * P.raio;
        bz = pz - nz * P.raio;
      }
    }
    if (pior > 2.4) {
      this.dano = min(1, this.dano + max(0, pior - 5) * 0.012);
      eventos.emite('batida', { forca: pior, veiculo: this, x: bx, z: bz });
      if (!carro && pior > (this.bike ? 7.5 : 9)) this.tomba();
    }
  }

  /** Rodas no chão, mola e corpo por cima. O corpo tem peso: sobe atrasado, afunda no freio, tomba para fora. */
  _apoia(dt) {
    const P = this.p;
    const sn = sin(this.yaw);
    const cs = cos(this.yaw);
    const e = P.entreEixos / 2;
    const carro = this.tipo === 'carro';
    const t = P.bitola ?? 0;
    const h = [];
    for (const [f, l] of carro
      ? [
          [e, t],
          [e, -t],
          [-e, t],
          [-e, -t],
        ]
      : [
          [e, 0],
          [-e, 0],
        ]) {
      const x = this.x + sn * f + cs * l;
      const z = this.z + cs * f - sn * l;
      h.push(max(altura(x, z, !carro), pisoSolido(x, z, this.y, 0.05)));
    }
    let hf;
    let ht;
    let he;
    let hd;
    if (carro) {
      hf = (h[0] + h[1]) / 2;
      ht = (h[2] + h[3]) / 2;
      he = (h[0] + h[2]) / 2;
      hd = (h[1] + h[3]) / 2;
    } else {
      hf = h[0];
      ht = h[1];
      he = hd = 0;
    }
    const sobe = max(...h) - this.y;
    if (sobe > (carro ? 0.42 : this.bike ? 0.5 : 0.56) && !this.noAr) {
      // degrau alto demais
      const f = abs(this.v);
      this.x = this.x0;
      this.z = this.z0;
      this.v *= -0.2;
      this.lat = 0;
      if (f > 3) eventos.emite('batida', { forca: f, veiculo: this });
      return;
    }
    const chao = (hf + ht) / 2;
    const pc = -atan2(hf - ht, P.entreEixos);
    const rc = carro ? atan2(he - hd, t * 2) : 0;
    this.pitchChao = pc;
    const vs = this.hAnt === null ? 0 : limita((chao - this.hAnt) / dt, -16, 10);
    const antes = this.vy;
    this.hAnt = chao;
    this.vy -= CFG.pe.gravidade * dt;
    const ny = this.y + this.vy * dt;
    if (ny <= chao + 0.004) {
      const tranco = abs(vs - antes) / dt;
      if (tranco > CFG.carga.tolerancia)
        eventos.emite('solavanco', { forca: (tranco - CFG.carga.tolerancia) * dt, pouso: this.noAr, veiculo: this });
      if (this.noAr && this.tempoAr > 0.35 && antes < -7 && !carro && abs(difAng(pc, this.pitch)) > 0.7) this.tomba();
      this.y = chao;
      this.vy = vs;
      if (this.noAr) {
        this.vPitch += limita(antes * 0.05, -1, 0) * (carro ? 0.6 : 0.3);
        this.vBase = (this.vBase ?? 0) + antes * 0.35;
      }
      this.noAr = false;
      this.tempoAr = 0;
    } else {
      this.y = ny;
      this.noAr = this.y - chao > 0.06;
      this.tempoAr = this.noAr ? this.tempoAr + dt : 0;
    }
    // corpo: três molas (altura, frente-trás, lado)
    const w = P.mola;
    const z = P.amort;
    const passo = (x, v, alvo, k) => {
      const a = (alvo - x) * k * k - v * 2 * z * k;
      v += a * dt;
      return [x + v * dt, v];
    };
    [this.base, this.vBase] = passo(this.base ?? this.y, this.vBase ?? 0, this.y, w * 1.25);
    this.base = limita(this.base, this.y - 0.09, this.y + 0.11);
    if (this.noAr) {
      this.base = this.y;
      this.vBase = 0;
    }
    const alvoP = (this.noAr ? limita(-this.vy * 0.035, -0.3, 0.34) : pc) - limita(this.ax * P.mergulho, -0.075, 0.075);
    const alvoR = rc + limita(this.ay * P.rola, -0.11, 0.11);
    [this.pitch, this.vPitch] = passo(this.pitch, this.vPitch, alvoP, this.noAr ? 2.6 : w);
    if (carro) [this.roll, this.vRoll] = passo(this.roll, this.vRoll, alvoR, w * 0.9);
    if (carro) {
      // cada roda procura o chão dela
      const pos = [
        [t, e],
        [-t, e],
        [t, -e],
        [-t, -e],
      ];
      for (let i = 0; i < 4; i++) {
        const corpo = this.base - sin(this.pitch) * pos[i][1] + sin(this.roll) * pos[i][0];
        this.susp[i] = amortece(this.susp[i], this.noAr ? -0.09 : limita(h[i] - corpo, -0.1, 0.11), 34, dt);
      }
    } else {
      const freia = limita(-this.ax * 0.0045, -0.03, 0.06) * (this.grau > 0.05 ? 0 : 1);
      this.sF = amortece(
        this.sF,
        this.noAr ? -0.06 : limita(freia + (hf - (this.hf0 ?? hf)) * 1.2, -0.05, 0.09),
        16,
        dt,
      );
      this.sT = amortece(
        this.sT,
        this.noAr ? -0.05 : limita(-freia * 0.7 + (ht - (this.ht0 ?? ht)) * 1.2, -0.05, 0.08),
        16,
        dt,
      );
      this.hf0 = amortece(this.hf0 ?? hf, hf, 9, dt);
      this.ht0 = amortece(this.ht0 ?? ht, ht, 9, dt);
    }
  }

  _grau(dt, c) {
    const Q = CFG.grau;
    const chao = !this.noAr && !this.tombada;
    const seco = this.molhada < 0.2;
    const pode = c.grau && chao && seco && this.v > Q.velMin && !this.rl;
    this.raspa = false;
    this._rl(dt, c, chao && seco && !this.grau && !pode && !this.queima);
    if (!(this.grau > 0 || pode)) return;
    const th = this.grau;
    const calma = exp(-(((th - Q.equilibrio) / Q.folga) ** 2));
    let ac = -Q.gravidade * sin(Q.equilibrio - th) * (1 - Q.calma * calma);
    if (pode) ac += Q.motor * max(0, 1 - th / Q.alcance) + Q.segura;
    if (chao) ac += c.acel > 0 ? Q.gas * c.acel : pode ? 0 : -Q.corta;
    if (c.freio || c.mao) ac -= Q.freio;
    if (this.v < Q.velMin) ac -= 7;
    ac -= this.vGrau * (Q.amortecimento + Q.firme * calma);
    this.vGrau += ac * dt;
    this.grau += this.vGrau * dt;
    this.raspa = this.motorizado && this.grau > Q.raspa && this.v > 2;
    if (this.grau > 0.22 && chao) {
      this.tempoGrau += dt;
      eventos.emite('grau', { segundos: this.tempoGrau, angulo: this.grau, veiculo: this, dt });
    }
    if (this.grau <= 0) {
      if (this.vGrau < -3.2) eventos.emite('solavanco', { forca: 0.35, pouso: true, veiculo: this });
      this.grau = 0;
      this.vGrau = 0;
      this._fimGrau(false);
    } else if (this.grau > Q.limite) {
      this._fimGrau(true);
      this.tomba();
    }
  }
  /** RL: freio da frente segurado e a traseira sai do chão. */
  _rl(dt, c, livre) {
    const Q = CFG.grau;
    const L = Q.rl;
    const pode = c.mao && livre && this.v > (this.rl > 0 ? 0.9 : L.velMin);
    if (!(this.rl > 0 || pode)) return;
    const th = this.rl;
    const calma = exp(-(((th - L.equilibrio) / 0.3) ** 2));
    let ac = -Q.gravidade * sin(L.equilibrio - th) * (1 - 0.6 * calma);
    if (pode) ac += L.motor * max(0.06, 1 - th / 0.8) * min(1, this.v / 5);
    else ac -= 3.5;
    ac -= this.vRl * (2.6 + 2.4 * calma);
    this.vRl += ac * dt;
    this.rl += this.vRl * dt;
    if (this.rl > 0.14 && livre) this.tempoRl += dt;
    if (this.rl <= 0) {
      if (this.vRl < -2.4) this.vPitch += 0.5;
      this.rl = this.vRl = 0;
      this._fimRl(false);
    } else if (this.rl > L.limite) {
      this._fimRl(true);
      this.tomba();
    }
  }
  _fimRl(caiu) {
    if (this.tempoRl > 0.25) eventos.emite('fimrl', { segundos: this.tempoRl, caiu, veiculo: this });
    this.tempoRl = 0;
    if (caiu) this.rl = this.vRl = 0;
  }
  _fimGrau(caiu) {
    if (this.tempoGrau > 0) eventos.emite('fimgrau', { segundos: this.tempoGrau, caiu, veiculo: this });
    this.tempoGrau = 0;
  }

  /** Marcha e giro do motor: servem para o som e para o painel. */
  _cambio(dt, c) {
    if (this.bike) {
      if (c.acel > 0) this.giroPedal += (this.v * dt * 0.46) / this.p.R;
      return;
    }
    const m = this.p.marchas;
    const av = abs(this.v);
    const n = m.length;
    let g = this.marcha;
    if (this.v < -0.2) {
      this.rpm = amortece(this.rpm, 0.25 + av * 0.12, 9, dt);
      this.marcha = -1;
      return;
    }
    if (g < 1) g = 1;
    this.troca = max(0, (this.troca ?? 0) - dt);
    const giro = (q) => av / (m[q - 1] * this.p.vmax);
    if (!this.troca) {
      if (giro(g) > 0.97 && g < n) {
        g++;
        this.troca = 0.22;
      } else if (g > 1 && giro(g) < 0.52 * (m[g - 2] / m[g - 1])) {
        g--;
        this.troca = 0.14;
      }
    }
    this.marcha = av < 0.3 && !c.acel ? 0 : g;
    const alvo =
      av < 1
        ? 0.13 + c.acel * 0.55
        : limita(giro(g), 0.16, 1.02) * (this.troca && c.acel ? 0.8 : 1) + (this.grau > 0.2 ? 0.12 : 0);
    this.rpm = amortece(this.rpm, limita(alvo, 0.12, 1), this.troca ? 18 : 9, dt);
  }

  tomba(lado = sign(this.roll) || 1) {
    if (this.tombada || this.tipo === 'carro') return;
    Object.assign(this, {
      tombada: true,
      ladoTombo: lado,
      grau: 0,
      vGrau: 0,
      tempoGrau: 0,
      rl: 0,
      vRl: 0,
      tempoRl: 0,
      raspa: false,
      queima: false,
    });
    eventos.emite('tombo', { veiculo: this, v: this.v });
  }

  _matriz() {
    const M = this.raiz;
    const q = this.tipo === 'carro' ? (this.base ?? this.y) : this.y;
    M.makeRotationFromEuler(E.set(this.pitch, this.yaw, this.roll)); // roll + = lado esquerdo sobe: moto deita para a direita
    if (this.grau > 0) {
      const [, ey, ez] = this.M.eixoT;
      M.multiply(A.makeTranslation(0, ey, ez))
        .multiply(B.makeRotationX(-this.grau))
        .multiply(A.makeTranslation(0, -ey, -ez));
    }
    if (this.rl > 0) {
      const [, ey, ez] = this.M.eixoT;
      const f = ez + this.p.entreEixos;
      M.multiply(A.makeTranslation(0, ey, f))
        .multiply(B.makeRotationX(this.rl))
        .multiply(A.makeTranslation(0, -ey, -f));
    }
    const e = M.elements;
    e[12] += this.x;
    e[13] += q + (this.tombada ? 0.12 : 0);
    e[14] += this.z;
  }

  /** Entrega o veículo para a Frota. d = distância até a câmera. */
  desenha(fr, elenco, d, op = {}) {
    if (d > 260) return -1;
    const v = this.visual;
    const carro = this.tipo === 'carro';
    const perto = d < 70;
    const chao = perto ? pisa(this, this.x, this.z) : null;
    const e = (this.e ??= {});
    Object.assign(e, v, {
      esterco: this.esterco,
      giroF: this.giroF,
      giroT: this.giroT,
      giroP: this.giroPedal,
      suspF: this.sF,
      suspT: this.sT,
      susp: this.susp,
      farol: op.farol ?? this.farol,
      freio: this.frear,
      seta: this.seta,
      sirene: this.sirene,
      portaE: suave(this.portaE),
      portaD: suave(this.portaD),
      dentro: !!op.dentro, // a câmera está no banco: sem vidro na frente dela, com a cabine em volta
      semVidro: !!op.dentro,
    });
    if (d < 60)
      elenco.mancha(
        this.x,
        altura(this.x, this.z),
        this.z,
        carro ? this.p.bitola * 2 + 0.75 : this.tombada ? 1.5 : 0.75,
        carro ? this.p.entreEixos * 1.75 : 2.1,
        this.yaw,
        this.noAr ? 0 : (this.pitchChao ?? 0),
      );
    const nv = fr.poe(this.M.malha, this.raiz, e, d, op.longe ? null : chao);
    for (const x of this.M.extras ?? []) fr.poe(x, this.raiz, e, d, null);
    return nv;
  }
}
