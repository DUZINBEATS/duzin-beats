// Câmera: solta e no ombro a pé, atrasada e com lente que abre na velocidade nos veículos, no olho de quem dirige,
// e enquadrada nas conversas.
import * as THREE from 'three';
import { CFG } from './config.js';
import { limita, amortece, amorteceAng, mistura } from './nucleo/util.js';
import { altura } from './mundo/mapa.js';
import { solido } from './mundo/colisao.js';
import { naCasa } from './mundo/casa.js';
import { estado } from './nucleo/estado.js';

const alvo = new THREE.Vector3(), olho = new THREE.Vector3(), mira = new THREE.Vector3(), R = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Ev = new THREE.Euler(0, 0, 0, 'YXZ'), { sin, cos, min, max, hypot, abs } = Math;

export class Camera {
  constructor() {
    this.c = new THREE.PerspectiveCamera(CFG.camera.fov3, 1, 0.08, 1100); this.modo = 'terceira';
    Object.assign(this, { yaw: 0, pitch: 0.16, dist: 3.7, livre: 9, desvio: 0, desvioP: 0, tremor: 0, cena: null, fov: 58, ombro: 0, rol: 0, dentro: false, dJogador: 4, t: 0, alturaVis: null, foto: null }); this.mira = new THREE.Vector3();
  }
  get position() { return this.c.position; }
  alterna() { this.modo = this.modo === 'terceira' ? 'primeira' : 'terceira'; this.desvio = this.desvioP = 0; return this.modo; }
  treme(f) { this.tremor = min(0.5, this.tremor + f); }
  /** Coloca a câmera atrás de alguém na hora, sem viagem. */
  corta(yaw, pitch = 0.16) { this.yaw = yaw; this.pitch = pitch; this.desvio = this.desvioP = 0; this.alturaVis = null; this.dist = 2; }

  /** Conversa: câmera por cima do ombro, com o rosto de quem fala em destaque. */
  enquadra(j, n, baixo = 0) {
    const dx = n.x - j.x, dz = n.z - j.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let melhor = null;
    for (const s of [1, -1]) for (const lado of [0.72, 0.5]) for (const tras of [0.75, 0.35, 0]) {
      const b = max(tras, 1.55 - d), x = j.x - ux * b + uz * s * lado, z = j.z - uz * b - ux * s * lado, y = max(altura(x, z), n.y ?? 0) + 1.56 - baixo;
      let ok = 0; for (let k = 1; k <= 30; k++) if (!solido(mistura(n.x, x, k / 30), y - 0.1, mistura(n.z, z, k / 30))) ok++;
      const nota = ok / 5 + b * 0.4 + lado; if (!melhor || nota > melhor.nota) melhor = { nota, s, pos: new THREE.Vector3(x, y, z) };
    }
    this.cena = { pos: melhor.pos, alvo: new THREE.Vector3(n.x - uz * melhor.s * 0.1, (n.y ?? 0) + 1.36 - baixo, n.z + ux * melhor.s * 0.1), fov: 34, nova: true };
  }
  /** Câmera parada em algum canto. */
  planta(pos, alvoP, fov = 45, anda = null) { this.cena = { pos: new THREE.Vector3(...pos), alvo: new THREE.Vector3(...alvoP), fov, nova: true, anda }; }
  solta(j) { if (this.cena) { this.cena = null; this.corta(j.yaw); } }

  atualiza(dt, j, ent, aspecto) {
    const cam = this.c, v = j.veiculo, sens = 0.0052 * estado.opcoes.sensibilidade, C = CFG.camera; this.t += dt; this.dentro = !v && naCasa(j.x, j.z);
    if (this.cena) {
      const c = this.cena; if (c.nova) { cam.position.copy(c.pos); this.mira.copy(c.alvo); this.fov = c.fov; c.nova = false; c.t = 0; } c.t += dt; if (c.anda) c.anda(c, cam.position, this.mira, c.t);
      cam.position.y += sin(this.t * 0.9) * 0.0005; cam.lookAt(this.mira); this._lente(dt, c.fov, aspecto); this.dJogador = cam.position.distanceTo(P.set(j.x, j.y + 1.2, j.z)); return;
    }
    const mexeu = abs(ent.olharX) + abs(ent.olharY) > 0; this.livre = mexeu ? 0 : this.livre + dt; const primeira = this.modo === 'primeira', vel = j.rapidez;
    if (v) {
      this.desvio = limita(this.desvio - ent.olharX * sens, -2.7, 2.7); this.desvioP = limita(this.desvioP + ent.olharY * sens, -0.55, 0.9); if (this.livre > 1.1 && vel > 1) { this.desvio = amortece(this.desvio, 0, 2.6, dt); this.desvioP = amortece(this.desvioP, 0, 2.6, dt); }
      // olha para onde o carro está indo, não só para onde o bico aponta: na derrapagem dá para ver a saída da curva
      const vai = vel > 4 && v.v > 0 ? limita(Math.atan2(v.lat, v.v), -0.6, 0.6) * 0.55 : 0; this.yaw = primeira ? v.yaw + this.desvio : amorteceAng(this.yaw, v.yaw + vai + this.desvio, mexeu ? 15 : 3.1 + min(3.4, vel * 0.16), dt); this.pitch = amortece(this.pitch, 0.115 + this.desvioP, 6, dt);
    } else {
      this.yaw -= ent.olharX * sens; this.pitch = limita(this.pitch + ent.olharY * sens, primeira ? -1.25 : -0.5, 1.2);
      if (!primeira && this.livre > 0.8 && j.vel > 1 && ent.y > -0.35) this.yaw += ent.x * -1.55 * dt * min(1, j.vel / 3.5); // joga com um polegar só: a câmera vai se ajeitando atrás
      if (!primeira && this.livre > 2.5 && j.vel > 1) this.pitch = amortece(this.pitch, 0.16, 1.2, dt);
    }
    const s = sin(this.yaw), c = cos(this.yaw);
    if (primeira && j.caidoPor <= 0 && !j.acao) return this._primeira(dt, j, v, vel, s, c, aspecto);

    const moto = v?.tipo === 'moto', o = j.onde, alt = v ? (moto ? 1.18 : 1.3 + (v.p.raio - 0.8) * 1.2) : this.dentro ? 1.5 : 1.46, dist = v ? (v.bike ? C.distBike : moto ? C.distMoto : C.distCarro + (v.p.comprimento - 1.2) * 2.2) + min(2.2, vel * 0.055) : this.dentro ? C.distDentro : C.distPe + (j.vel > 4.5 ? 0.35 : 0);
    // o corpo sobe degrau de uma vez; a câmera não precisa
    const yv = v ? (v.base ?? v.y) : j.y; this.alturaVis = this.alturaVis === null || abs(this.alturaVis - yv) > 1.6 ? yv : amortece(this.alturaVis, yv, v ? 11 : 13, dt);
    this.ombro = amortece(this.ombro, v ? 0 : this.dentro ? 0.24 : 0.34, 4, dt); alvo.set(o.x - c * this.ombro, this.alturaVis + alt, o.z + s * this.ombro); if (this.ombro > 0.05 && solido(alvo.x, alvo.y, alvo.z)) alvo.set(o.x, alvo.y, o.z);
    const p = this.pitch + (v ? (v.pitchChao ?? 0) * 0.55 : 0), cp = cos(p), sp = sin(p); let q = dist;
    for (let d = 0.3; d <= dist + 0.25; d += 0.13) if (solido(alvo.x - s * cp * d, alvo.y + sp * d + 0.06, alvo.z - c * cp * d)) { q = max(0.35, d - 0.32); break; }
    this.dist = q < this.dist ? amortece(this.dist, q, 26, dt) : amortece(this.dist, q, 3.4, dt); cam.position.set(alvo.x - s * cp * this.dist, alvo.y + sp * this.dist, alvo.z - c * cp * this.dist); const piso = altura(cam.position.x, cam.position.z) + 0.28; if (cam.position.y < piso) cam.position.y = piso;
    mira.set(alvo.x + s * 4, alvo.y - sp * 4 / max(0.3, cp) + (v ? 0.32 : 0.1), alvo.z + c * 4); cam.lookAt(mira);
    this.rol = amortece(this.rol, v ? (moto ? -v.roll * 0.13 : limita(-v.ay * 0.0016, -0.02, 0.02)) : 0, 4, dt); cam.rotateZ(this.rol); this.dJogador = this.dist;
    if (v && vel > 16) this.treme(min(0.01, (vel - 16) * 0.0004)); this._treme(dt); this._lente(dt, (this.dentro ? 66 : C.fov3) + limita(vel * (v ? 0.62 : 0.4), 0, 19), aspecto);
  }

  _primeira(dt, j, v, vel, s, c, aspecto) {
    const cam = this.c; let pit = this.pitch, rol = 0; this.dJogador = 0.5;
    if (v) {
      const moto = v.tipo === 'moto', m = v.M; if (moto) { const g = v.grau; olho.set(0, v.bike ? 1.56 : 1.53, (m.piloto.z ?? -0.4) + (v.bike ? 0.1 : -0.06) - g * 0.1); } else olho.set(v.p.volanteX ?? 0.36, m.olhoY ?? 1.14, m.olhoZ ?? -0.12);
      olho.applyMatrix4(v.raiz); v.raiz.decompose(P, Q, S); Ev.setFromQuaternion(Q); pit = this.desvioP + (moto ? 0.34 : 0.05) + Ev.x * (moto ? 0.72 : 0.95); rol = Ev.z * (moto ? 0.36 : 0.9);
    } else { const b = min(1, j.vel / 3); olho.set(j.x + s * 0.1, j.y + 1.62 + sin(j.fase * 2) * 0.022 * b, j.z + c * 0.1); olho.x += c * sin(j.fase) * 0.014 * b; olho.z -= s * sin(j.fase) * 0.014 * b; }
    cam.position.copy(olho); cam.rotation.set(-pit, this.yaw + Math.PI, -rol, 'YXZ'); if (v && vel > 14) this.treme(min(0.012, (vel - 14) * 0.0005)); this._treme(dt); this._lente(dt, CFG.camera.fov1 + (v ? min(14, vel * 0.4) : 0), aspecto);
  }

  _treme(dt) {
    if (this.tremor <= 0.002) return; const k = this.tremor; this.tremor = amortece(k, 0, 7, dt); const t = this.t * 38;
    this.c.position.x += (sin(t) + sin(t * 1.7)) * k * 0.09; this.c.position.y += (sin(t * 1.31) + sin(t * 2.3)) * k * 0.1;
  }
  _lente(dt, fov, aspecto) {
    // em pé, o celular é estreito: abre a lente para não perder os lados
    if (aspecto < 1) fov = min(88, (2 * Math.atan(Math.tan((fov * 0.5 * Math.PI) / 180) / Math.sqrt(aspecto)) * 180) / Math.PI);
    this.fov = amortece(this.fov, fov, 4, dt); if (abs(this.c.fov - this.fov) > 0.02 || this.c.aspect !== aspecto) { this.c.fov = this.fov; this.c.aspect = aspecto; this.c.updateProjectionMatrix(); }
  }
}
