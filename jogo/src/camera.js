// Câmera em primeira e terceira pessoa, mais o enquadramento de conversa.
import * as THREE from 'three';
import { CFG } from './config.js';
import { limita, amortece, amorteceAng, mistura } from './nucleo/util.js';
import { altura } from './mundo/mapa.js';
import { solido } from './mundo/colisao.js';
import { estado } from './nucleo/estado.js';
import { CARROS } from './atores/modelos.js';

const alvo = new THREE.Vector3(), olho = new THREE.Vector3(), mira = new THREE.Vector3();

export class Camera {
  constructor() {
    this.c = new THREE.PerspectiveCamera(CFG.camera.fov3, 1, 0.12, 1000);
    this.modo = 'terceira';
    this.yaw = 0; this.pitch = 0.2; this.dist = 4.4; this.livre = 9; this.desvio = 0; this.desvioP = 0;
    this.tremor = 0; this.cena = null; this.mira = new THREE.Vector3(); this.fov = 62;
  }
  get position() { return this.c.position; }
  alterna() { this.modo = this.modo === 'terceira' ? 'primeira' : 'terceira'; this.desvio = this.desvioP = 0; return this.modo; }
  treme(f) { this.tremor = Math.min(0.5, this.tremor + f); }

  /** Conversa: câmera por cima do ombro, com o rosto de quem fala em destaque. */
  enquadra(j, n) {
    const dx = n.x - j.x, dz = n.z - j.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let melhor = null;
    for (const s of [1, -1]) for (const lado of [0.95, 0.7]) for (const tras of [1.15, 0.6, 0.1]) {
      // sempre a pelo menos 2,1 m de quem fala
      const b = Math.max(tras, 2.1 - d), x = j.x - ux * b + uz * s * lado, z = j.z - uz * b - ux * s * lado, y = Math.max(altura(x, z), n.y) + 1.62;
      let ok = 0; for (let k = 1; k <= 30; k++) if (!solido(mistura(n.x, x, k / 30), y - 0.15, mistura(n.z, z, k / 30))) ok++;
      const nota = ok / 5 + b * 0.4 + lado; if (!melhor || nota > melhor.nota) melhor = { nota, s, pos: new THREE.Vector3(x, y, z) };
    }
    // mira um pouco para o lado do jogador: quem fala fica fora do centro, e a caixa de texto embaixo
    this.cena = { pos: melhor.pos, alvo: new THREE.Vector3(n.x - uz * melhor.s * 0.12, n.y + 1.18, n.z + ux * melhor.s * 0.12), nova: true };
  }
  solta(j) { if (this.cena) { this.cena = null; this.yaw = j.yaw; this.pitch = 0.18; } }

  atualiza(dt, j, ent, aspecto) {
    const cam = this.c, v = j.veiculo, sens = 0.0052 * estado.opcoes.sensibilidade;
    if (this.cena) {
      if (this.cena.nova) { cam.position.copy(this.cena.pos); this.mira.copy(this.cena.alvo); this.cena.nova = false; }
      cam.position.y += Math.sin(performance.now() * 0.0009) * 0.0006;
      cam.lookAt(this.mira); this._lente(dt, 40, aspecto);
      return;
    }
    const mexeu = ent.olharX || ent.olharY;
    this.livre = mexeu ? 0 : this.livre + dt;
    const primeira = this.modo === 'primeira';

    if (v) {
      this.desvio = limita(this.desvio - ent.olharX * sens, -2.6, 2.6); this.desvioP = limita(this.desvioP + ent.olharY * sens, -0.5, 0.8);
      if (this.livre > 1.1 && v.rapidez > 1) { this.desvio = amortece(this.desvio, 0, 3, dt); this.desvioP = amortece(this.desvioP, 0, 3, dt); }
      this.yaw = primeira ? v.yaw + this.desvio : amorteceAng(this.yaw, v.yaw + this.desvio, mexeu ? 14 : 5.2, dt);
      this.pitch = amortece(this.pitch, 0.17 + this.desvioP, 6, dt);
    } else {
      this.yaw -= ent.olharX * sens; this.pitch = limita(this.pitch + ent.olharY * sens, primeira ? -1.2 : -0.35, 1.15);
      // anda e a câmera vai se ajeitando atrás, para jogar com um polegar só
      if (!primeira && this.livre > 0.9 && j.vel > 1 && ent.y > -0.3) this.yaw += ent.x * -1.5 * dt;
    }

    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), vel = j.rapidez;
    if (primeira && j.caidoPor <= 0) {
      let px, py, pz, pit = this.pitch, rol = 0;
      if (v?.tipo === 'moto') {
        v.raiz.updateMatrixWorld();
        olho.set(0, 1.62, -0.06).applyMatrix4(v.corpo.matrixWorld);
        px = olho.x; py = olho.y; pz = olho.z; pit = this.desvioP + 0.13 + v.pitch * 0.8 - v.grau * 0.72; rol = v.roll * 0.55;
      } else if (v) {
        const d = CARROS[v.modelo]; v.raiz.updateMatrixWorld();
        olho.set(0.36, d.h - 0.24, -0.28).applyMatrix4(v.raiz.matrixWorld);
        px = olho.x; py = olho.y; pz = olho.z; pit = this.desvioP + 0.04 + v.pitch;
      } else { px = j.x + s * 0.08; pz = j.z + c * 0.08; py = j.y + 1.62 + Math.sin(j.fase * 2) * 0.025 * Math.min(1, j.vel / 3); }
      cam.position.set(px, py, pz);
      cam.rotation.set(-pit, this.yaw + Math.PI, -rol, 'YXZ');
      this._treme(dt); this._lente(dt, CFG.camera.fov1 + vel * 0.25, aspecto);
      return;
    }

    const alt = v ? (v.tipo === 'moto' ? 1.25 : 1.35) : 1.45, dist = v ? (v.tipo === 'moto' ? CFG.camera.distMoto : CFG.camera.distCarro) + vel * 0.05 : CFG.camera.distPe;
    const o = j.onde; alvo.set(o.x, (v ? v.yVis : j.y) + alt, o.z);
    const p = this.pitch + (v ? v.pitch * 0.45 : 0), cp = Math.cos(p), sp = Math.sin(p);
    // encurta quando há parede entre a câmera e o personagem
    let q = dist;
    for (let d = 0.6; d <= dist + 0.3; d += 0.3) if (solido(alvo.x - s * cp * d, alvo.y + sp * d + 0.1, alvo.z - c * cp * d)) { q = Math.max(0.7, d - 0.45); break; }
    this.dist = q < this.dist ? amortece(this.dist, q, 22, dt) : amortece(this.dist, q, 4, dt);
    cam.position.set(alvo.x - s * cp * this.dist, alvo.y + sp * this.dist, alvo.z - c * cp * this.dist);
    const piso = altura(cam.position.x, cam.position.z) + 0.35; if (cam.position.y < piso) cam.position.y = piso;
    mira.set(alvo.x + s * (v ? 2.4 : 0.6), alvo.y + (v ? 0.15 : 0.15) - Math.min(0, p) * 2.2, alvo.z + c * (v ? 2.4 : 0.6));
    cam.lookAt(mira);
    this._treme(dt); this._lente(dt, CFG.camera.fov3 + limita(vel * 0.5, 0, 11), aspecto);
  }

  _treme(dt) {
    if (this.tremor <= 0.002) return;
    const k = this.tremor; this.tremor = amortece(k, 0, 7, dt);
    this.c.position.x += (Math.random() - 0.5) * k * 0.5; this.c.position.y += (Math.random() - 0.5) * k * 0.6;
  }
  _lente(dt, fov, aspecto) {
    // em pé, o celular é estreito: abre a lente para não perder os lados
    if (aspecto < 1) fov = Math.min(88, (2 * Math.atan(Math.tan((fov * 0.5 * Math.PI) / 180) / Math.sqrt(aspecto)) * 180) / Math.PI);
    this.fov = amortece(this.fov, fov, 5, dt);
    if (Math.abs(this.c.fov - this.fov) > 0.02 || this.c.aspect !== aspecto) { this.c.fov = this.fov; this.c.aspect = aspecto; this.c.updateProjectionMatrix(); }
  }
}
