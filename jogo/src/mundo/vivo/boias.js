// Boias de corrida: laranja de um lado, branca do outro, balançando na marola. Ficam guardadas até alguém armar um circuito.
import * as THREE from 'three';
import { Malha } from '../../grafico/malha.js';

const { sin, cos, atan2 } = Math;

export class Boias {
  constructor(cena, max) {
    const m = new Malha();
    m.cil(0, -0.22, 0, 0.42, 0.42, 0.34, 12, '#e8e4da');
    m.cil(0, 0.12, 0, 0.34, 0.2, 0.62, 12, '#ffffff');
    m.cil(0, 0.74, 0, 0.2, 0.08, 0.44, 10, '#ffffff', { f0: 0.9 });
    m.bolota(0, 1.24, 0, 0.1, 0.1, 0.1, '#ffffff', { det: 0, irreg: 0 });
    this.o = new THREE.InstancedMesh(m.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }), max);
    this.o.frustumCulled = false;
    this.o.count = 0;
    this.lista = [];
    this.cor = new THREE.Color();
    this.p = new THREE.Object3D();
    for (let i = 0; i < max; i++) this.o.setColorAt(i, this.cor.set('#f0652f'));
    cena.add(this.o);
  }
  /** portas = [{ x, z, meia }]: cada porta é um par de boias atravessado no caminho que vem da porta anterior. */
  arma(portas, saida) {
    this.lista = portas.flatMap((p, i) => {
      const a = portas[i - 1] ?? saida;
      const b = portas[i + 1] ?? p;
      const rumo = atan2(b.x - a.x, b.z - a.z);
      const c = cos(rumo);
      const s = sin(rumo);
      return [1, -1].map((l) => ({ x: p.x + c * l * p.meia, z: p.z - s * l * p.meia, porta: i, l }));
    });
    this.passada = -1;
    this.pinta(0);
  }
  /** A porta da vez fica laranja; a que já passou apaga. */
  pinta(vez) {
    if (vez === this.passada) return;
    this.passada = vez;
    this.lista.forEach((b, i) =>
      this.o.setColorAt(i, this.cor.set(b.porta < vez ? '#8b9096' : b.porta === vez ? '#ff5a1f' : '#f4efe2')),
    );
    this.o.instanceColor.needsUpdate = true;
  }
  desarma() {
    this.lista = [];
    this.o.count = 0;
  }
  /** nivel(x, z) = altura da água ali e agora. */
  passo(t, nivel) {
    const l = this.lista;
    this.o.count = l.length;
    if (!l.length) return;
    const p = this.p;
    for (let i = 0; i < l.length; i++) {
      const b = l[i];
      p.position.set(b.x, nivel(b.x, b.z), b.z);
      p.rotation.set(sin(t * 1.1 + i) * 0.09, i, cos(t * 0.9 + i * 2) * 0.09);
      p.updateMatrix();
      this.o.setMatrixAt(i, p.matrix);
    }
    this.o.instanceMatrix.needsUpdate = true;
  }
}
