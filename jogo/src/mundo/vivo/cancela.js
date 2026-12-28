// Cancela de condomínio: dois braços listrados que sobem e descem.
import * as THREE from 'three';
import { Malha } from '../../grafico/malha.js';
import { amortece } from '../../nucleo/util.js';

const ABERTA = 1.32;

export class Cancela {
  /** x, z: o meio da ilha entre as duas pistas. A rua corre em x. */
  constructor(cena, { x, z, folga = 0.5, comprida = 4.35 }) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.k = 0;
    this.bracos = [-1, 1].map((s) => {
      const m = new Malha();
      const n = 6;
      const l = comprida / n;
      for (let i = 0; i < n; i++)
        m.bloco(0, 0, s * (0.06 + (i + 0.5) * l), 0.09, 0.13, l, i % 2 ? '#f4f1ea' : '#e0524d');
      const o = new THREE.Mesh(m.geo(), mat);
      o.position.set(x, 1.05, z + s * folga);
      o.matrixAutoUpdate = false;
      o.visible = false;
      o.userData.lado = s;
      cena.add(o);
      return o;
    });
    this._gira();
  }
  _gira() {
    for (const o of this.bracos) {
      o.rotation.x = -o.userData.lado * ABERTA * this.k;
      o.updateMatrix();
      o.updateMatrixWorld(true);
    }
  }
  passo(dt, abre, perto) {
    const antes = this.k;
    this.k = amortece(this.k, abre ? 1 : 0, 3.2, dt);
    if (Math.abs(this.k - (abre ? 1 : 0)) < 0.002) this.k = abre ? 1 : 0;
    if (this.k !== antes) this._gira();
    for (const o of this.bracos) o.visible = perto;
  }
}
