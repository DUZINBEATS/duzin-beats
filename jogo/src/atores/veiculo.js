// Física arcade de moto e carro. A moto ganha o grau por cima da mesma base.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { limita, amortece, mistura } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura, agua, tipoEm, T, LIMITE } from '../mundo/mapa.js';
import { resolve } from '../mundo/colisao.js';
import { daSombra, pisa, mostraSombra } from '../mundo/luz.js';
import { malha, carroceria, painel, volante, roda, corpoMoto, garfoMoto, rodaMoto, corpoBike, garfoBike, rodaBike, pedais, MOTO, BIKE, CARROS } from './modelos.js';

const ATRITO = { [T.AREIA]: 0.75, [T.GRAMA]: 0.35, [T.TERRA]: 0.14, [T.MATO]: 0.5, [T.MORRO]: 0.25 };
const PARADO = { acel: 0, freio: 0, dir: 0, grau: false };

export class Veiculo {
  /** dono: 'meu' | 'venda' | 'alheio' | 'emprestado'. Só os três primeiros mudam o que o botão oferece. */
  constructor(cena, mat, { id, nome, artigo = 'a', tipo, x, z, yaw = 0, pintura, modelo = tipo === 'moto' ? 'moto' : 'hatch', bau, dono = 'meu' }) {
    Object.assign(this, { id, nome, artigo, tipo, x, z, yaw, modelo, dono });
    this.bike = modelo === 'bike';
    this.p = { ...CFG[this.bike ? 'bike' : tipo], ...CFG.motores[id] }; this.casa = { x, z, yaw };
    this.v = 0; this.vy = 0; this.dir = 0; this.noAr = false; this.y = altura(x, z); this.yVis = this.y;
    this.pitch = 0; this.roll = 0; this.acelVis = 0;
    this.grau = 0; this.vGrau = 0; this.tempoGrau = 0;
    this.tombada = false; this.giroRoda = 0; this.molhada = 0;
    this.raiz = new THREE.Group(); this.raiz.rotation.order = 'YXZ'; cena.add(this.raiz);
    const peca = (fn, pai) => { const o = new THREE.Mesh(malha(fn), mat); o.receiveShadow = true; pai.add(o); if (fn !== volante && !fn.dentro) daSombra(o, this); return o; };
    pisa(this, x, z);
    if (tipo === 'moto') {
      const g = this.bike ? BIKE : MOTO, faz = this.bike ? [corpoBike, garfoBike, rodaBike] : [corpoMoto, garfoMoto, rodaMoto]; this.raioRoda = g.r;
      this.giro = new THREE.Group(); this.giro.position.z = g.eixoT; this.raiz.add(this.giro);
      this.corpo = new THREE.Group(); this.corpo.position.z = -g.eixoT; this.giro.add(this.corpo);
      peca((m) => faz[0](m, pintura, { bau }), this.corpo);
      this.garfo = new THREE.Group(); this.garfo.position.set(0, g.r, g.eixoD); this.corpo.add(this.garfo);
      peca((m) => faz[1](m, pintura), this.garfo);
      this.rodas = [peca(faz[2], this.garfo), peca(faz[2], this.corpo)];
      this.rodas[1].position.set(0, g.r, g.eixoT);
      if (this.bike) { this.pedal = peca(pedais, this.corpo); this.pedal.position.set(...g.pedal); }
    } else {
      this.corpo = new THREE.Group(); this.raiz.add(this.corpo);
      peca((m) => carroceria(m, modelo, pintura), this.corpo);
      this.dentro = peca(Object.assign((m) => painel(m, modelo, pintura), { dentro: true }), this.corpo); this.dentro.visible = false;
      this.volante = peca(volante, this.corpo); this.volante.visible = false;
      this.volante.position.set(0.36, CARROS[modelo].capo + 0.03, CARROS[modelo].cab[1] - 0.42); this.volante.rotation.x = -0.45;
      const d = CARROS[modelo], R = (this.raioRoda = d.rr ?? 0.3);
      this.rodas = [];
      for (const z of [d.eixos[1], d.eixos[0]]) for (const s of [1, -1]) {
        const g = new THREE.Group(); g.position.set(s * (d.w - 0.06), R, z); g.rotation.order = 'YXZ'; this.raiz.add(g);
        peca((m) => roda(m, 0, 0, 0, R, 0.2, 18), g); this.rodas.push(g);
      }
    }
    this.sincroniza(0.016);
  }

  get rapidez() { return Math.abs(this.v); }
  /** 'na Magrela', 'no Caramujo' */
  get no() { return `n${this.artigo} ${this.nome}`; }

  /** Volta para onde nasceu (ou para um ponto dado), em pé e parada. */
  leva(x = this.casa.x, z = this.casa.z, yaw = this.casa.yaw) {
    Object.assign(this, { x, z, yaw, v: 0, vy: 0, dir: 0, grau: 0, vGrau: 0, roll: 0, tombada: false, noAr: false, tempoGrau: 0 });
    this.y = this.yVis = altura(x, z);
    this.sincroniza(0.016);
  }

  atualiza(dt, c = PARADO) {
    const P = this.p, moto = this.tipo === 'moto', sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    if (this.tombada) c = PARADO;
    const vmax = P.vmax * (c.folego ?? 1);
    this.dir = amortece(this.dir, c.dir, P.respDir, dt);
    this.acelVis = c.acel;

    // motor, freio, piso, água e ladeira
    const prof = agua(this.x, this.z); this.molhada = prof;
    let a = 0; const v = this.v;
    const forca = c.grau && moto && v > 1 ? Math.max(c.acel, 0.62) : c.acel;
    if (!this.noAr) {
      if (forca > 0) a += v < -0.2 ? P.freio : P.acel * forca * Math.max(0, 1 - (v / vmax) ** 2);
      if (c.freio > 0) a -= v > 0.3 ? P.freio * c.freio : v > -P.vre ? P.re : 0;
      if (this.tombada) a -= Math.sign(v) * Math.min(Math.abs(v) / dt, 13);
      else if (!forca && !c.freio) a -= Math.sign(v) * Math.min(Math.abs(v) / dt, P.rolagem);
      a -= v * (P.arrasto + (ATRITO[tipoEm(this.x, this.z)] ?? 0) + Math.min(prof, 0.8) * 2.6);
      a += 9.8 * Math.sin(this.pitch) * 0.55 * (Math.abs(v) < 0.4 && !forca ? 0 : 1);
    }
    this.v += a * dt;
    if (!forca && !c.freio && Math.abs(this.v) < 0.12) this.v = 0;

    // direção limitada pela aderência
    let w = (this.v * Math.tan(this.dir * P.esterco)) / P.entreEixos;
    const wm = P.aLat / Math.max(Math.abs(this.v), 1.2);
    w = limita(w, -wm, wm) * (this.noAr ? 0.15 : 1) * (1 - 0.6 * Math.min(1, this.grau * 1.4));
    if (!this.tombada) this.yaw -= w * dt;

    const x0 = this.x, z0 = this.z;
    this.x += sn * this.v * dt; this.z += cs * this.v * dt;

    this._colide(sn, cs);
    this.x = limita(this.x, LIMITE.x0, LIMITE.x1); this.z = limita(this.z, LIMITE.z0, LIMITE.z1);

    // apoio nas duas rodas
    const e = P.entreEixos / 2, s1 = Math.sin(this.yaw), c1 = Math.cos(this.yaw);
    let hf = altura(this.x + s1 * e, this.z + c1 * e, moto), ht = altura(this.x - s1 * e, this.z - c1 * e, moto);
    if (Math.max(hf, ht) - this.y > 0.55 && !this.noAr) { // degrau alto demais: para
      const f = Math.abs(this.v); this.x = x0; this.z = z0; this.v *= -0.2;
      if (f > 3) eventos.emite('batida', { forca: f, veiculo: this });
      hf = altura(x0 + s1 * e, z0 + c1 * e, moto); ht = altura(x0 - s1 * e, z0 - c1 * e, moto);
    }
    const chao = (hf + ht) / 2, subida = limita((this.v * (hf - ht)) / P.entreEixos, -14, 9);
    const vyAntes = this.vy;
    this.vy -= CFG.pe.gravidade * dt;
    const ny = this.y + this.vy * dt;
    if (ny <= chao + 0.004) {
      const tranco = Math.abs(subida - vyAntes) / dt;
      if (tranco > CFG.carga.tolerancia) eventos.emite('solavanco', { forca: (tranco - CFG.carga.tolerancia) * dt, pouso: this.noAr, veiculo: this });
      this.y = chao; this.vy = subida; this.noAr = false;
      this.pitch = amortece(this.pitch, -Math.atan2(hf - ht, P.entreEixos), 18, dt);
    } else {
      this.y = ny; this.noAr = this.y - chao > 0.05;
      if (this.noAr) this.pitch = amortece(this.pitch, limita(-this.vy * 0.04, -0.3, 0.35), 2.5, dt);
    }

    if (moto) this._grau(dt, c);
    // inclinação: moto deita para dentro da curva, carro joga para fora
    const alvo = this.tombada ? 1.42 : moto ? limita(Math.atan((w * this.v) / 9.8), -0.75, 0.75) * (1 - 0.6 * Math.min(1, this.grau)) : limita(-w * this.v * 0.006, -0.07, 0.07);
    this.roll = amortece(this.roll, alvo, this.tombada ? 9 : 8, dt);
    this.giroRoda += (this.v * dt) / this.raioRoda;
    if (this.bike && c.acel > 0) this.giroPedal = (this.giroPedal ?? 0) + (this.v * dt * 0.42) / this.raioRoda;
    this.sincroniza(dt);
  }

  _colide(sn, cs) {
    const P = this.p, L = P.comprimento;
    for (const o of this.tipo === 'moto' ? [L, -L * 0.6] : [L, 0, -L]) {
      const px = this.x + sn * o, pz = this.z + cs * o, s = resolve(px, pz, P.raio, this.y, this);
      if (!s.bateu) continue;
      this.x += s.x - px; this.z += s.z - pz;
      const rel = this.v - (s.dono ? s.dono.vx * sn + s.dono.vz * cs : 0);
      const vn = -(rel * (sn * s.nx + cs * s.nz)); // velocidade contra o obstáculo
      if (vn <= 0.05) continue;
      s.dono?.dono.levouBatida?.(vn, this);
      this.v -= Math.sign(rel) * Math.min(Math.abs(rel), vn * (vn > 4 ? 1.12 : 0.9));
      if (vn > 2.5) {
        eventos.emite('batida', { forca: vn, veiculo: this });
        if (this.tipo === 'moto' && vn > 8.5) this.tomba();
      }
    }
  }

  _grau(dt, c) {
    const G = CFG.grau, chao = !this.noAr && !this.tombada;
    const pode = c.grau && chao && this.v > G.velMin && this.molhada < 0.2;
    if (this.grau > 0 || pode) {
      let ac = -G.gravidade * Math.sin(G.equilibrio - this.grau);
      if (pode) ac += G.motor * (1 - 0.35 * limita(this.grau / G.equilibrio, 0, 1));
      if (c.freio) ac -= G.freio;
      if (this.v < G.velMin) ac -= 7;
      ac -= this.vGrau * G.amortecimento;
      this.vGrau += ac * dt; this.grau += this.vGrau * dt;
      if (this.grau > 0.22 && chao) {
        this.tempoGrau += dt;
        eventos.emite('grau', { segundos: this.tempoGrau, angulo: this.grau, veiculo: this, dt });
      }
      if (this.grau <= 0) {
        if (this.vGrau < -3.2) eventos.emite('solavanco', { forca: 0.35, pouso: true, veiculo: this });
        this.grau = 0; this.vGrau = 0; this._fimGrau(false);
      } else if (this.grau > G.limite) { this._fimGrau(true); this.tomba(); }
    }
  }
  _fimGrau(caiu) { if (this.tempoGrau > 0) eventos.emite('fimgrau', { segundos: this.tempoGrau, caiu, veiculo: this }); this.tempoGrau = 0; }

  tomba() {
    if (this.tombada) return;
    this.tombada = true; this.grau = 0; this.vGrau = 0; this.tempoGrau = 0;
    eventos.emite('tombo', { veiculo: this, v: this.v });
  }

  sincroniza(dt) {
    this.yVis = Math.abs(this.yVis - this.y) > 0.6 ? this.y : amortece(this.yVis, this.y, 30, dt);
    this.raiz.position.set(this.x, this.yVis + (this.tombada ? 0.14 : 0), this.z);
    this.raiz.rotation.set(this.pitch, this.yaw, this.roll);
    if (this.tipo === 'moto') {
      this.giro.rotation.x = -this.grau; this.garfo.rotation.y = -this.dir * mistura(0.5, 0.12, limita(this.rapidez / 12, 0, 1));
      for (const r of this.rodas) r.rotation.x = this.giroRoda;
      if (this.pedal) this.pedal.rotation.x = this.giroPedal ?? 0;
    } else {
      this.corpo.rotation.set(limita(-this.acelVis * 0.012 + 0, -0.05, 0.05), 0, 0);
      this.volante.rotation.z = this.dir * 1.6;
      this.rodas.forEach((r, i) => r.rotation.set(this.giroRoda, i < 2 ? -this.dir * 0.45 : 0, 0));
    }
  }

  /** Mostra o lado de dentro quando a câmera está no motorista. */
  primeiraPessoa(sim) { if (this.dentro) this.dentro.visible = this.volante.visible = sim; }
  manchas(elenco, d) {
    pisa(this, this.x, this.z); mostraSombra(this, d < 60); if (d > 60) return;
    const a = this.tombada ? 1.5 : 0, y = altura(this.x, this.z);
    if (this.tipo === 'moto') elenco.mancha(this.x, y, this.z, 0.85 + a * 0.4, 2.2, this.yaw, this.noAr ? 0 : this.pitch);
    else elenco.mancha(this.x, y, this.z, 2.4, 4.7, this.yaw, this.noAr ? 0 : this.pitch);
  }
}
