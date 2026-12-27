import * as THREE from 'three';
import { CFG } from '../config.js';
import { limita, amortece, amorteceAng } from '../nucleo/util.js';
import { altura, agua, LIMITE } from '../mundo/mapa.js';
import { resolve, livre } from '../mundo/colisao.js';
import { eventos } from '../nucleo/eventos.js';
import { andando, pilotando, pedalando, caido, pulando } from './elenco.js';
import { montaVisual } from '../vida/visual.js';

const acento = new THREE.Matrix4(), rel = new THREE.Matrix4();

export class Jogador {
  constructor(x, z, yaw) {
    Object.assign(this, { x, z, yaw, vy: 0, vel: 0, fase: 0, noAr: false, veiculo: null, caidoPor: 0, vx: 0, vz: 0, t: 0 });
    this.y = altura(x, z); this.folego = 1; // 1 = inteiro; menor que 0.95 não corre
    this.veste();
  }
  /** Refaz o boneco com o que está salvo. prova = { camisa: 'id', corte: 'id', ... } só para experimentar. */
  veste(prova) { this.v = montaVisual(prova); this.vMoto = { ...this.v, corte: 'capacete', cabelo: '#d8433b', bone: null, espelhado: null }; }
  get rapidez() { return this.veiculo ? this.veiculo.rapidez : this.vel; }
  get onde() { return this.veiculo ?? this; }

  atualiza(dt, ent, cam) {
    this.t += dt;
    if (this.veiculo) {
      const v = this.veiculo;
      v.atualiza(dt, { acel: ent.acel, freio: ent.freio, dir: ent.x, grau: v.tipo === 'moto' && ent.turbo, folego: v.bike ? this.folego : 1 });
      if (this.veiculo) { this.x = v.x; this.y = v.y; this.z = v.z; this.yaw = v.yaw; }
      return;
    }
    if (this.caidoPor > 0) { // rolando no chão depois de um tombo
      this.caidoPor -= dt;
      this.vx = amortece(this.vx, 0, 2.6, dt); this.vz = amortece(this.vz, 0, 2.6, dt);
      this._move(this.vx * dt, this.vz * dt, dt);
      this.vel = 0;
      return;
    }
    const m = Math.min(1, Math.hypot(ent.x, ent.y));
    let alvo = 0;
    if (m > 0.05) {
      const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), dx = fx * ent.y - fz * ent.x, dz = fz * ent.y + fx * ent.x;
      this.yaw = amorteceAng(this.yaw, Math.atan2(dx, dz), 12, dt);
      alvo = (this.folego < 0.95 ? CFG.pe.andar * 1.15 : ent.turbo ? CFG.pe.correr : m > 0.92 ? CFG.pe.andar * 1.45 : CFG.pe.andar) * m;
    }
    if (cam.modo === 'primeira' && m <= 0.05) this.yaw = cam.yaw;
    const prof = agua(this.x, this.z);
    alvo *= 1 - limita(prof * 1.1, 0, 0.7);
    this.vel = amortece(this.vel, alvo, 11, dt);
    if (ent.pulso('espaco') && !this.noAr) { this.vy = CFG.pe.pulo; this.noAr = true; }
    const x0 = this.x, z0 = this.z;
    this._move(Math.sin(this.yaw) * this.vel * dt, Math.cos(this.yaw) * this.vel * dt, dt);
    const real = Math.hypot(this.x - x0, this.z - z0) / dt;
    this.fase += Math.min(this.vel, real + 0.4) * dt * 2.7;
  }

  _move(dx, dz, dt) {
    const x0 = this.x, z0 = this.z;
    const s = resolve(this.x + dx, this.z + dz, CFG.pe.raio, this.y);
    this.x = limita(s.x, LIMITE.x0, LIMITE.x1); this.z = limita(s.z, LIMITE.z0, LIMITE.z1);
    if (altura(this.x, this.z) - this.y > 0.55) { this.x = x0; this.z = z0; }
    const h = altura(this.x, this.z);
    this.vy -= CFG.pe.gravidade * dt; this.y += this.vy * dt;
    if (this.y <= h || (!this.noAr && this.y - h < 0.35)) { this.y = this.y < h ? Math.min(h, this.y + 6 * dt + Math.max(0, h - this.y - 0.2)) : h; this.vy = 0; this.noAr = false; } else this.noAr = true;
  }

  monta(v) {
    v.tombada = false; this.veiculo = v; this.vel = 0;
    eventos.emite('montou', { veiculo: v });
  }
  /** Desce do lado livre. Devolve falso se ainda estiver rápido. */
  desmonta() {
    const v = this.veiculo; if (!v || v.rapidez > 3.5) return false;
    const d = v.tipo === 'moto' ? 0.85 : 1.45, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    v.v = 0; this.veiculo = null; v.primeiraPessoa(false);
    const opcoes = [[c * d, -s * d], [-c * d, s * d], [-s * (d + 1.2), -c * (d + 1.2)], [s * (d + 1.2), c * (d + 1.2)]];
    const [ox, oz] = opcoes.find(([a, b]) => livre(v.x + a, v.z + b, CFG.pe.raio, v.y)) ?? [0, 0];
    this.x = v.x + ox; this.z = v.z + oz; this.y = altura(this.x, this.z); this.yaw = v.yaw; this.vy = 0; this.noAr = false;
    eventos.emite('desmontou', { veiculo: v });
    return true;
  }
  /** Arremessado da moto. */
  cai(v) {
    this.veiculo = null; v.primeiraPessoa(false); this.caiuDeMoto = !v.bike;
    const f = limita(v.v, -4, 9) * 0.55;
    this.x = v.x; this.z = v.z; this.y = v.y + 0.5; this.yaw = v.yaw;
    this.vx = Math.sin(v.yaw) * f; this.vz = Math.cos(v.yaw) * f; this.vy = 2.6; this.noAr = true; this.caidoPor = 1.9;
  }
  poe(x, z, yaw) { Object.assign(this, { x, z, yaw, vy: 0, vel: 0, noAr: false, caidoPor: 0, veiculo: null }); this.y = altura(x, z); }

  desenha(elenco, cam) {
    const eu = cam.modo === 'primeira' && !cam.cena, v = this.veiculo;
    if (v) {
      if (v.tipo === 'carro') return; // vidro escuro
      v.raiz.updateMatrixWorld(); elenco.dono(this, v.x, v.z, 5);
      if (v.bike) { rel.multiplyMatrices(v.corpo.matrixWorld, acento.makeTranslation(0, 0.045, -0.23)); elenco.pessoa(rel, this.v, pedalando(v.dir, v.grau, v.giroPedal ?? 0, v.acelVis), eu ? 'bracos' : undefined); }
      else { rel.multiplyMatrices(v.corpo.matrixWorld, acento.makeTranslation(0, 0.06, -0.34)); elenco.pessoa(rel, this.vMoto, pilotando(v.dir, v.grau), eu ? 'bracos' : undefined); }
      return;
    }
    if (eu && this.caidoPor <= 0) return;
    const h = altura(this.x, this.z);
    elenco.dono(this, this.x, this.z, 5).mancha(this.x, h, this.z, 0.66, 0.66);
    if (this.caidoPor > 0) {
      const levanta = limita(1 - this.caidoPor / 0.5, 0, 1);
      elenco.pessoa(elenco.emPe(this.x, this.y + 0.15 * (1 - levanta), this.z, this.yaw, 1.5 * (1 - levanta)), this.caiuDeMoto ? this.vMoto : this.v, caido(this.t));
    } else elenco.pessoa(elenco.emPe(this.x, this.y, this.z, this.yaw), this.v, this.noAr && this.vy > -3 && this.y - h > 0.2 ? pulando() : andando(this.fase, this.vel, this.t));
  }
}
