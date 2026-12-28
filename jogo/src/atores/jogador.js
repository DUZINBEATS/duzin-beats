// O protagonista: andar, correr, pular, escalar muro, subir na garupa do mundo. A pose sai do que ele está fazendo.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { limita, amortece, amorteceAng, difAng, suave, mistura } from '../nucleo/util.js';
import { altura, agua, LIMITE } from '../mundo/mapa.js';
import { resolve, livre, pisoSolido, apoioNaFrente } from '../mundo/colisao.js';
import { eventos } from '../nucleo/eventos.js';
import { andando, passada, montado, caido, pulando, escalando, noCelular, sentado, NEUTRA } from './poses.js';
import { montaVisual } from '../vida/visual.js';

const T = new THREE.Matrix4(), rel = new THREE.Matrix4(), { sin, cos, hypot, atan2, max, min, abs } = Math;
/** Chão de verdade embaixo de alguém: terreno ou laje. */
export const chaoDe = (x, z, y) => max(altura(x, z), pisoSolido(x, z, y));

export class Jogador {
  constructor(x, z, yaw) {
    Object.assign(this, { x, z, yaw, vy: 0, vel: 0, fase: 0, noAr: false, veiculo: null, caidoPor: 0, vx: 0, vz: 0, t: 0, folego: 1, gas: 1, curva: 0, acao: null, manco: 0, celular: false, capacete: false, extras: [] });
    this.y = altura(x, z); this.pose = { ...NEUTRA }; this.veste();
  }
  /** Refaz o boneco com o que está salvo. prova = { camisa: 'id', corte: 'id', ... } só para experimentar. */
  veste(prova) {
    const extra = [...this.extras]; this.v = montaVisual({ ...prova, extra }); this.vMoto = montaVisual({ ...prova, cabeca: null, extra: [...extra, { peca: 'capacete', cor: '#17181c', cor2: '#a5181e', cor3: '#0c0c0e' }] });
  }
  get rapidez() { return this.veiculo ? this.veiculo.rapidez : this.vel; }
  get onde() { return this.veiculo ?? this; }
  get livre() { return !this.acao && !this.veiculo && this.caidoPor <= 0; }

  atualiza(dt, ent, cam) {
    this.t += dt;
    if (this.acao) { const a = this.acao; a.t += dt; const k = min(1, a.t / a.dur); if (a.para) { const s = suave(k); this.x = mistura(a.de.x, a.para.x, s); this.z = mistura(a.de.z, a.para.z, s); this.y = mistura(a.de.y, a.para.y ?? a.de.y, a.sobe ? min(1, k * 1.25) : s); } this.vel = 0; if (k >= 1 && !a.fica) { this.acao = null; this.noAr = false; this.vy = 0; a.aoFim?.(); } return; }
    if (this.veiculo) {
      const v = this.veiculo, moto = v.tipo === 'moto';
      v.atualiza(dt, { acel: ent.acel, freio: moto ? max(ent.freio, ent.mao) : ent.freio, mao: ent.mao > 0, dir: ent.x, grau: moto && ent.turbo, folego: v.bike ? this.folego * (this.gas < 0.12 ? 0.75 : 1) : 1 });
      if (this.veiculo) { this.x = v.x; this.y = v.y; this.z = v.z; this.yaw = v.yaw; } this.gas = min(1, this.gas + dt * 0.12);
      return;
    }
    if (this.caidoPor > 0) { // rolando no chão depois de um tombo
      this.caidoPor -= dt; this.vx = amortece(this.vx, 0, 2.6, dt); this.vz = amortece(this.vz, 0, 2.6, dt); this._move(this.vx * dt, this.vz * dt, dt); this.vel = 0; return;
    }
    const P = CFG.pe, m = min(1, hypot(ent.x, ent.y)); let alvo = 0, gira = 0;
    if (m > 0.05) {
      const fx = sin(cam.yaw), fz = cos(cam.yaw), rumo = atan2(fx * ent.y - fz * ent.x, fz * ent.y + fx * ent.x), d = difAng(this.yaw, rumo);
      // parado vira no lugar; correndo faz a curva larga e perde velocidade se a virada for fechada
      const ritmo = mistura(13, 6.5, limita((this.vel - 1.5) / 4.5, 0, 1)); const antes = this.yaw; this.yaw = amorteceAng(this.yaw, rumo, ritmo, dt); gira = difAng(antes, this.yaw) / dt;
      const corre = ent.turbo && this.folego >= 0.95 && this.gas > 0.04; alvo = (corre ? P.correr : m > 0.75 ? P.trotar : mistura(P.andar * 0.6, P.andar, min(1, m / 0.6))) * (this.folego < 0.95 ? 0.72 : 1) * (1 - 0.6 * limita((abs(d) - 0.6) / 1.8, 0, 1)); if (this.celular || cam.dentro) alvo = min(alvo, P.andar);
      this.gas = limita(this.gas - (corre ? dt * 0.055 : -dt * 0.09), 0, 1);
    } else this.gas = min(1, this.gas + dt * 0.16);
    if (cam.modo === 'primeira' && m <= 0.05 && !cam.cena) this.yaw = cam.yaw;
    const prof = agua(this.x, this.z); alvo *= 1 - limita(prof * 1.05, 0, 0.72);
    this.vel = amortece(this.vel, alvo, alvo > this.vel ? (this.vel < 1 ? 9 : 4.6) : 8.5, dt); if (!alvo && this.vel < 0.08) this.vel = 0; this.curva = amortece(this.curva, limita(gira * this.vel * 0.016, -0.2, 0.2), 8, dt);
    if (ent.pulso('espaco') && !this.noAr) {
      const f = apoioNaFrente(this.x, this.z, this.y, sin(this.yaw), cos(this.yaw), this.folego < 0.95 ? P.sobe : P.escala);
      if (f) { const h = f.y - this.y; this.acao = { t: 0, dur: h > P.sobe ? 1.05 : 0.34 + h * 0.2, de: { x: this.x, y: this.y, z: this.z }, para: f, sobe: true, pose: (k) => escalando(k) }; return; }
      this.vy = P.pulo; this.noAr = true;
    }
    const x0 = this.x, z0 = this.z; this._move(sin(this.yaw) * this.vel * dt, cos(this.yaw) * this.vel * dt, dt);
    const real = hypot(this.x - x0, this.z - z0) / dt, vv = min(this.vel, real + 0.35); if (real < this.vel * 0.35) this.vel = amortece(this.vel, real + 0.3, 6, dt); this.fase += passada(vv) * dt; this.velVis = vv;
  }

  _move(dx, dz, dt) {
    const x0 = this.x, z0 = this.z, s = resolve(this.x + dx, this.z + dz, CFG.pe.raio, this.y); this.x = limita(s.x, LIMITE.x0, LIMITE.x1); this.z = limita(s.z, LIMITE.z0, LIMITE.z1);
    let h = chaoDe(this.x, this.z, this.y); if (h - this.y > 0.55 && !this.noAr) { this.x = x0; this.z = z0; h = chaoDe(x0, z0, this.y); }
    this.vy -= CFG.pe.gravidade * dt; this.y += this.vy * dt;
    if (this.y <= h || (!this.noAr && this.y - h < 0.42)) {
      if (this.noAr && this.vy < -11.5 && !this.acao) { this.caidoPor = 1.1; this.vx = sin(this.yaw) * this.vel * 0.5; this.vz = cos(this.yaw) * this.vel * 0.5; eventos.emite('queda', { v: -this.vy }); } else if (this.noAr && this.vy < -4) eventos.emite('pouso', { v: -this.vy });
      this.y = this.y < h ? min(h, this.y + 5 * dt + max(0, h - this.y - 0.25)) : max(h, this.y - 7 * dt - max(0, this.y - h - 0.25)); this.vy = 0; this.noAr = false;
    } else this.noAr = true;
  }

  monta(v) { v.tombada = false; v.vRoll = 0; v.roll = 0; this.veiculo = v; this.vel = 0; this.celular = false; eventos.emite('montou', { veiculo: v }); }
  /** Desce do lado livre. Devolve falso se ainda estiver rápido. */
  desmonta() {
    const v = this.veiculo; if (!v || v.rapidez > 3.5) return false; const d = v.tipo === 'moto' ? 0.75 : 1.42, s = sin(v.yaw), c = cos(v.yaw); v.v = v.lat = v.giro = 0; this.veiculo = null;
    const opcoes = [[c * d, -s * d], [-c * d, s * d], [-s * (d + 1.2), -c * (d + 1.2)], [s * (d + 1.4), c * (d + 1.4)]], [ox, oz] = opcoes.find(([a, b]) => livre(v.x + a, v.z + b, CFG.pe.raio, v.y)) ?? [0, 0];
    this.x = v.x + ox; this.z = v.z + oz; this.y = chaoDe(this.x, this.z, v.y); this.yaw = v.yaw; this.vy = 0; this.noAr = false; eventos.emite('desmontou', { veiculo: v }); return true;
  }
  /** Arremessado da moto. */
  cai(v) {
    this.veiculo = null; this.caiuDeMoto = !v.bike; const f = limita(v.v, -4, 11) * 0.6; this.x = v.x; this.z = v.z; this.y = v.y + 0.5; this.yaw = v.yaw;
    this.vx = sin(v.yaw) * f; this.vz = cos(v.yaw) * f; this.vy = 2.6; this.noAr = true; this.caidoPor = 1.9;
  }
  poe(x, z, yaw, y) { Object.assign(this, { x, z, yaw, vy: 0, vel: 0, noAr: false, caidoPor: 0, veiculo: null, acao: null }); this.y = y ?? altura(x, z); }
  /** Faz uma cena curta: pose(k, t) por dur segundos, andando de onde está até `para` se for dado. */
  faz(dur, pose, { para = null, aoFim, fica = false, raiz = null } = {}) { this.vel = 0; this.celular = false; this.acao = { t: 0, dur, pose, para, de: { x: this.x, y: this.y, z: this.z }, aoFim, fica, raiz }; }
  solta() { const a = this.acao; this.acao = null; a?.aoFim?.(); }

  /** Matriz do quadril de quem está pilotando. */
  _naMoto(v, onde = v.M.piloto) { return rel.multiplyMatrices(v.raiz, T.makeTranslation(0, onde.y, onde.z)); }
  desenha(elenco, cam) {
    const eu = cam.modo === 'primeira' && !cam.cena, v = this.veiculo;
    if (v) {
      if (v.tipo === 'carro') return; elenco.dono(this, v.x, v.z, eu ? 1 : cam.dJogador ?? 5);
      const p = montado(v.M, { esterco: v.esterco, grau: v.grau, roll: v.roll, dir: v.dir, forca: v.bike ? v.acelera : 0, giroP: v.bike ? v.giroPedal : null });
      elenco.pessoa(this._naMoto(v), this.capacete && !v.bike ? this.vMoto : this.v, p, eu ? 'bracos' : undefined); return;
    }
    if (eu && this.caidoPor <= 0 && !this.acao) return; const h = chaoDe(this.x, this.z, this.y + 0.2); elenco.dono(this, this.x, this.z, cam.dJogador ?? 5); this.chao[0] = h; if (h > altura(this.x, this.z) + 0.1) this.chao[1] = 0; if (this.y - h < 1.5) elenco.mancha(this.x, h, this.z, 0.62, 0.62);
    if (this.acao?.pose) { const a = this.acao, k = min(1, a.t / a.dur), r = a.raiz?.(k); elenco.pessoa(r ? elenco.emPe(r.x, r.y, r.z, r.yaw, r.inclina ?? 0) : elenco.emPe(this.x, this.y, this.z, this.yaw), this.v, a.pose(k, this.t)); return; }
    if (this.caidoPor > 0) { const l = limita(1 - this.caidoPor / 0.5, 0, 1); elenco.pessoa(elenco.emPe(this.x, this.y + 0.15 * (1 - l), this.z, this.yaw, 1.5 * (1 - l)), this.caiuDeMoto && this.capacete ? this.vMoto : this.v, caido(this.t)); return; }
    const alto = this.noAr && this.y - h > 0.22; elenco.pessoa(elenco.emPe(this.x, this.y, this.z, this.yaw, 0, -this.curva), this.v, alto ? pulando(this.vy) : this.celular && this.vel < 0.3 ? noCelular(this.t) : andando(this.fase, this.velVis > 0.15 && this.vel > 0.12 ? this.velVis : 0, this.t, { manco: this.manco }));
  }
}
export { sentado };
