// Caminho mais curto pelas ruas (Dijkstra num grafo pequeno) e as setas no chão.
import * as THREE from 'three';
import { GRAFO, altura } from './mapa.js';

const { nos, arestas } = GRAFO;
const comp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function projeta(x, z) {
  let m = null;
  for (const [a, b, peso] of arestas) {
    const A = nos[a], B = nos[b], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / l2)), px = A.x + dx * t, pz = A.z + dz * t, d = Math.hypot(x - px, z - pz);
    if (!m || d < m.d) m = { a, b, peso, x: px, z: pz, d };
  }
  return m;
}

/** Devolve { pontos: [{x,z}], metros }. */
export function rota(ox, oz, dx, dz) {
  const o = projeta(ox, oz), f = projeta(dx, dz), fim = { x: dx, z: dz };
  let pontos;
  if (o.a === f.a && o.b === f.b) pontos = [o, f, fim];
  else {
    const custo = nos.map(() => Infinity), veio = nos.map(() => -1), feito = new Set();
    custo[o.a] = comp(o, nos[o.a]) * o.peso; custo[o.b] = comp(o, nos[o.b]) * o.peso;
    for (;;) {
      let u = -1; for (let i = 0; i < nos.length; i++) if (!feito.has(i) && custo[i] < Infinity && (u < 0 || custo[i] < custo[u])) u = i;
      if (u < 0) break;
      feito.add(u);
      for (const [a, b, p] of arestas) { const w = a === u ? b : b === u ? a : -1; if (w < 0) continue; const c = custo[u] + comp(nos[u], nos[w]) * p; if (c < custo[w]) { custo[w] = c; veio[w] = u; } }
    }
    const ca = custo[f.a] + comp(f, nos[f.a]) * f.peso, cb = custo[f.b] + comp(f, nos[f.b]) * f.peso;
    const meio = []; for (let u = ca < cb ? f.a : f.b; u >= 0; u = veio[u]) meio.unshift(nos[u]);
    pontos = [o, ...meio, f, fim];
  }
  let metros = 0; for (let i = 1; i < pontos.length; i++) metros += comp(pontos[i - 1], pontos[i]);
  return { pontos, metros };
}

const MAX = 16, PASSO = 5.5;
export class Setas {
  constructor(cena) {
    const f = new THREE.Shape([[-0.75, -0.55], [0, 0.25], [0.75, -0.55], [0.75, 0.1], [0, 0.9], [-0.75, 0.1]].map((p) => new THREE.Vector2(...p)));
    const g = new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2).rotateY(Math.PI);
    this.m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), MAX);
    this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 3; cena.add(this.m);
    this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ';
  }
  atualiza(pontos, t) {
    this.m.count = 0; if (!pontos) return;
    let falta = 6 + ((t * 5) % PASSO), n = 0;
    for (let i = 1; i < pontos.length && n < MAX; i++) {
      const a = pontos[i - 1], b = pontos[i], l = comp(a, b); if (l < 0.01) continue;
      const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
      while (falta < l && n < MAX) {
        const x = a.x + ux * falta, z = a.z + uz * falta, h = altura(x, z), h2 = altura(x + ux, z + uz);
        const k = Math.min(1, n / 2 + 0.3) * (n > MAX - 4 ? (MAX - n) / 4 : 1);
        this.o.position.set(x, h + 0.1, z); this.o.rotation.set(-Math.atan2(h2 - h, 1), Math.atan2(ux, uz), 0); this.o.scale.setScalar(k); this.o.updateMatrix();
        this.m.setMatrixAt(n++, this.o.matrix); falta += PASSO;
      }
      falta -= l;
    }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true;
  }
}

/** Coluna de luz com losango girando em cima do objetivo. */
export class Marco {
  constructor(cena) {
    this.g = new THREE.Group(); this.g.visible = false; cena.add(this.g);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.anel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.1, 24, 1, true), mat); this.anel.position.y = 0.55;
    this.feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 60, 8, 1, true), mat.clone()); this.feixe.position.y = 30; this.feixe.material.opacity = 0.2;
    this.joia = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshLambertMaterial({ color: '#ffd23f', emissive: '#7a5200' }));
    this.g.add(this.anel, this.feixe, this.joia);
  }
  poe(p, raio = 1) { this.g.visible = !!p; if (p) { this.g.position.set(p.x, altura(p.x, p.z), p.z); this.anel.scale.set(raio, 1, raio); this.alt = p.alt ?? 2.5; } }
  atualiza(t, cam) {
    if (!this.g.visible) return;
    this.joia.position.y = this.alt + Math.sin(t * 2.6) * 0.14; this.joia.rotation.y = t * 1.8;
    const d = Math.hypot(cam.position.x - this.g.position.x, cam.position.z - this.g.position.z);
    this.feixe.visible = d > 14; this.feixe.scale.x = this.feixe.scale.z = 1 + d * 0.02;
  }
}
