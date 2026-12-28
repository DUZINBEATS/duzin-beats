// O que anda na água: jet e lancha. Boia, plana, deita na curva, escorrega de lado e pula a própria marola.
// Mesma cara de fora de um Veiculo (v, yaw, rapidez, atualiza, desenha), para câmera, tela e mapa não precisarem saber.
import { Veiculo } from './veiculo.js';
import { limita, amortece, mistura, suave } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura, agua, LIMITE } from '../mundo/mapa/mapa.js';
import { resolve } from '../mundo/mapa/colisao.js';
import { REP } from '../mundo/mapa/represa.js';
import { noSol } from '../grafico/luz.js';

const { sin, cos, abs, sign, min, max, hypot, atan2, exp } = Math;
const G = 9.8;
const SOLO = [0, 0.5];
const PARADO = { acel: 0, freio: 0, dir: 0 };

/** Marola da represa: quanto a água está acima ou abaixo do nível, ali e agora. */
export const onda = (x, z, t) =>
  0.042 * sin(0.55 * x + 0.21 * z + 0.95 * t) +
  0.03 * sin(0.77 * z - 0.33 * x - 1.25 * t) +
  0.016 * sin(1.9 * x + 1.3 * z + 2.1 * t);

export class Barco extends Veiculo {
  constructor(op) {
    super(op);
    this.tipo = 'barco';
    this.bike = false;
    this.barco = true;
    this.jet = !!this.M.jet;
  }
  repousa() {
    super.repousa();
    this.tt = this.tt ?? (((this.x * 7 + this.z * 3) % 40) + 40) % 40;
    this.y = this.base = this.alvoAnt = REP.nivel;
    this.solo = SOLO;
    this.gas = 0;
    return this;
  }

  atualiza(dt, c = PARADO) {
    const P = this.p;
    const u = limita(abs(this.v) / P.vmax, 0, 1);
    this.tt += dt;
    this.molhada = 0;
    this._volante(dt, c.dir, u);
    const v = this.v;
    const av = abs(v);
    const gas = this.combustivel > 0 ? c.acel : 0;
    const solta = this.jet && c.mao && av > 2;
    const noAr = this.noAr;
    this.gas = amortece(this.gas, gas, 7, dt);
    let ax = 0;
    if (!noAr) {
      // a água segura muito quem está devagar e fundo, pouco quem já subiu e está planando
      ax += gas * P.acel * max(0, 1 - (max(0, v) / P.vmax) ** 2) * (v < 0 ? 1.3 : 1);
      if (c.freio > 0) ax -= v > 0.3 ? P.freio * c.freio * (0.45 + 0.55 * min(1, av / 6)) : v > -P.vre ? P.re : 0;
      ax -=
        v * P.arrasto +
        (gas || c.freio ? 0 : sign(v) * min(av / dt, P.corta * (0.3 + 0.7 * min(1, av / 7)))) +
        sign(v) * abs(this.lat) * 0.4;
    }
    // quem vira o jet é o jato d'água: sem gás ele quase não obedece
    const pega =
      min(1, av / 4.5 + this.gas * 0.45) * mistura(1.25, 0.82, u) * mistura(0.5, 1, this.gas) * (solta ? 1.9 : 1);
    const quer = -this.dir * P.gira * pega * (v < -0.2 ? -1 : 1);
    this.giro = noAr ? this.giro * exp(-0.35 * dt) : amortece(this.giro, quer, P.responde, dt);
    this.esterco = -this.dir * (this.jet ? 0.5 : 0.34);
    this.lat += (-v * this.giro * P.escorrega - (noAr ? 0 : this.lat * P.gruda * (solta ? 0.3 : 1))) * dt;
    this.v += ax * dt;
    if (!gas && !c.freio && abs(this.v) < 0.05) this.v = 0;
    this.ax = amortece(this.ax, ax, 9, dt);
    this.ay = v * this.giro;
    this.derrapa = this.rT = this.rF = 0;
    this._anda(dt);
    this._boia(dt, u);
    const giro = noAr ? 1 : 0.14 + 0.62 * this.gas + 0.24 * u;
    this.rpm = amortece(this.rpm, giro, noAr ? 12 : 5, dt);
    this.marcha = av < 0.3 && !gas ? 0 : v < -0.2 ? -1 : 1;
    this.frear = 0;
    this.acelera = gas;
    if (gas) this.combustivel = max(0, this.combustivel - dt * gas * P.gasta);
    this._matriz();
  }

  /** Atracado, sem ninguém: só acompanha a marola, sem fazer a conta da física. */
  balanca(dt) {
    this.tt += dt;
    const L = this.p.comprimento;
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const h = (a, b) => onda(this.x + s * a + c * b, this.z + c * a - s * b, this.tt);
    this.y = this.base = REP.nivel + h(0, 0);
    this.pitch = -atan2(h(L, 0) - h(-L, 0), L * 2) * 0.8;
    this.roll = atan2(h(0, 0.6) - h(0, -0.6), 1.2) * 0.7;
    this._matriz();
  }
  /** Empuxo, bico que levanta para planar, balanço da marola e pulo quando a onda acaba embaixo dele. */
  _boia(dt) {
    const P = this.p;
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const L = P.comprimento;
    const av = abs(this.v);
    const t = this.tt;
    const h = (a, b) => REP.nivel + onda(this.x + s * a + c * b, this.z + c * a - s * b, t);
    const k = av / P.plana;
    const nivel = h(0, 0) + P.sobe * suave(limita(k, 0, 1));
    const vs = limita((nivel - this.alvoAnt) / dt, -4, 4);
    const D = P.fundo;
    this.alvoAnt = nivel;
    const antes = this.vy;
    const fora = this.noAr;
    const toca = this.y < nivel + D;
    this.vy += (-G + G * limita((nivel + D - this.y) / D, 0, 3.2) - (toca ? (this.vy - vs) * 5.5 : 0)) * dt;
    this.y += this.vy * dt;
    this.noAr = this.y > nivel + D + 0.03;
    this.tempoAr = this.noAr ? this.tempoAr + dt : 0;
    if (fora && !this.noAr && antes < -1.2) {
      this.vPitch += 0.6;
      eventos.emite('caiunagua', { veiculo: this, v: -antes });
    }
    const bico = P.bico * (k < 1 ? k * k * (3 - 2 * k) : 1 / (1 + (k - 1) * 0.9)) * (0.45 + 0.55 * this.gas);
    const rampa = this.noAr ? 0 : atan2(h(L, 0) - h(-L, 0), L * 2) * 0.8;
    const lado = this.noAr ? 0 : atan2(h(0, 0.6) - h(0, -0.6), 1.2) * 0.7;
    const mola = (x, vx, alvo, w, z) => {
      vx += ((alvo - x) * w * w - vx * 2 * z * w) * dt;
      return [x + vx * dt, vx];
    };
    [this.pitch, this.vPitch] = mola(
      this.pitch,
      this.vPitch,
      this.noAr ? limita(-this.vy * 0.05, -0.25, 0.2) : -rampa - bico - limita(this.ax, -7, 7) * P.mergulho,
      this.noAr ? 3 : P.mola,
      0.5,
    );
    [this.roll, this.vRoll] = mola(
      this.roll,
      this.vRoll,
      lado + this.dir * P.deita * min(1, av / 7) * (0.35 + 0.65 * this.gas),
      P.mola * 0.8,
      0.6,
    );
    this.base = this.y;
  }

  /** Deque, boia e pedra empurram de volta; no raso o casco encosta e para. */
  _colide(sn, cs) {
    const P = this.p;
    let pior = 0;
    let bx = 0;
    let bz = 0;
    let mole = false;
    const bate = (o, nx, nz, volta, atrito) => {
      const vx = this.vx + this.giro * cs * o;
      const vz = this.vz - this.giro * sn * o;
      const vn = vx * nx + vz * nz;
      if (vn >= -0.03) return 0;
      const braco = o * (cs * nx - sn * nz);
      const j = (-(1 + volta) * vn) / (1 + (braco * braco) / P.inercia);
      const tx = -nz;
      const tz = nx;
      const vt = vx * tx + vz * tz;
      const a = limita(-vt, -j * atrito, j * atrito);
      this.poeVel(this.vx + nx * j + tx * a, this.vz + nz * j + tz * a);
      this.giro += limita(((braco * j) / P.inercia) * 0.7, -1.6, 1.6);
      return -vn;
    };
    for (const o of [P.comprimento, 0, -P.comprimento]) {
      const px = this.x + sn * o;
      const pz = this.z + cs * o;
      const s = resolve(px, pz, P.raio, this.y + 0.05, this);
      if (s.bateu) {
        const nx = s.nx;
        const nz = s.nz;
        this.x += s.x - px;
        this.z += s.z - pz;
        const f = bate(o, nx, nz, 0.25, 0.25);
        if (f > pior) {
          pior = f;
          bx = px - nx * P.raio;
          bz = pz - nz * P.raio;
          mole = false;
        }
      }
      const qx = this.x + sn * o;
      const qz = this.z + cs * o;
      const d = agua(qx, qz);
      if (d >= P.calado) continue;
      let nx = agua(qx + 0.9, qz) - agua(qx - 0.9, qz);
      let nz = agua(qx, qz + 0.9) - agua(qx, qz - 0.9);
      let n = hypot(nx, nz);
      if (n < 0.02) {
        nx = this.x0 - this.x;
        nz = this.z0 - this.z;
        n = hypot(nx, nz);
        if (n < 1e-5) {
          nx = -sn * sign(o || 1);
          nz = -cs * sign(o || 1);
          n = 1;
        }
      }
      nx /= n;
      nz /= n;
      const q = min(0.3, (P.calado - d) * 0.6 + 0.02);
      this.x += nx * q;
      this.z += nz * q;
      const f = bate(o, nx, nz, 0.05, 0.12);
      if (f > pior) {
        pior = f;
        bx = qx;
        bz = qz;
        mole = true;
      }
    }
    if (pior > 2.2) {
      if (!mole) this.dano = min(1, this.dano + max(0, pior - 5) * 0.01);
      eventos.emite('batida', { forca: mole ? pior * 0.5 : pior, veiculo: this, x: bx, z: bz, mole });
      if (this.jet && pior > 8.5) this.tomba();
    }
  }
  /** Metros da borda do casco até este ponto (0 = encostado). */
  perto(x, z) {
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const dx = x - this.x;
    const dz = z - this.z;
    const f = abs(dx * s + dz * c) - this.p.comprimento - this.p.raio * 0.6;
    const l = abs(dx * c - dz * s) - (this.jet ? 0.5 : 1.1);
    return hypot(max(0, f), max(0, l));
  }
  /** O jet não vira: ele joga você na água e fica boiando. */
  tomba() {
    eventos.emite('tombo', { veiculo: this, v: this.v, naAgua: true });
    this.v *= 0.3;
    this.lat *= 0.3;
  }

  desenha(fr, elenco, d, op = {}) {
    if (d > 260) return -1;
    const v = this.visual;
    const e = (this.e ??= {});
    let chao = null;
    if (d < 70) {
      const c = (chao = this.chao ??= [0, 0, 0, -1]);
      const k = (this.solK = (this.solK ?? 0) + 1);
      if (c[3] < 0 || k % 8 === 0) this.solAlvo = noSol(this.x, REP.nivel, this.z);
      c[0] = REP.nivel + 0.01;
      c[1] = 0;
      c[2] = this.z;
      c[3] = (c[3] < 0 ? this.solAlvo : c[3] / 0.5 + (this.solAlvo - c[3] / 0.5) * 0.2) * 0.5;
      elenco.mancha(this.x, REP.nivel + 0.02, this.z, this.jet ? 1.9 : 3.3, this.jet ? 4.4 : 8.8, this.yaw);
    }
    Object.assign(e, v, {
      esterco: this.esterco,
      giroF: 0,
      giroT: 0,
      suspF: 0,
      suspT: 0,
      farol: 0,
      freio: 0,
      seta: 0,
      sirene: 0,
      sujo: 0,
    });
    return op.semCorpo ? 0 : fr.poe(this.M.malha, this.raiz, e, d * 0.55, op.longe ? null : chao);
  }
}
/** O barco cabe ali, com água embaixo? @public */
export const cabeBarco = (x, z, r = 1.6, fundo = 0.8) => {
  for (let k = 0; k < 8; k++) if (agua(x + sin(k * 0.785) * r, z + cos(k * 0.785) * r) < fundo) return false;
  return x > LIMITE.x0 && altura(x, z) < REP.nivel - fundo;
};
