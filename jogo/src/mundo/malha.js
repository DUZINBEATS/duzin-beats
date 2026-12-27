// Construtor de geometria: junta milhares de pecinhas coloridas em poucas malhas.
// Uma malha = uma chamada de desenho, e é isso que segura o FPS no celular.
import * as THREE from 'three';

const cache = new Map();
/** Hex sRGB -> [r,g,b] linear, com cache. */
export function cor(hex) {
  let c = cache.get(hex);
  if (!c) { const k = new THREE.Color(hex); cache.set(hex, (c = [k.r, k.g, k.b])); }
  return c;
}

const ICO = [0, 1, 2, 3].map((d) => new THREE.IcosahedronGeometry(1, d).attributes.position.array);
const BASES = { y: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], x: [[0, 1, 0], [0, 0, 1], [1, 0, 0]], z: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };

export class Malha {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.tx = []; this.mat = null; }

  vert(x, y, z, nx, ny, nz, c, f = 1) {
    const m = this.mat && this.mat.elements;
    if (m) {
      this.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      this.n.push(m[0] * nx + m[4] * ny + m[8] * nz, m[1] * nx + m[5] * ny + m[9] * nz, m[2] * nx + m[6] * ny + m[10] * nz);
    } else { this.p.push(x, y, z); this.n.push(nx, ny, nz); }
    this.c.push(c[0] * f, c[1] * f, c[2] * f); this.tx.push(c.tx ?? 0);
    return this.p.length / 3 - 1;
  }

  /** a,b embaixo e c,d em cima, anti-horário visto de fora. f0/f1 escurecem base/topo. */
  quad(a, b, c, d, hex, f0 = 1, f1 = f0) {
    const k = typeof hex === 'string' ? cor(hex) : hex;
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.vert(...a, nx, ny, nz, k, f0);
    this.vert(...b, nx, ny, nz, k, f0); this.vert(...c, nx, ny, nz, k, f1); this.vert(...d, nx, ny, nz, k, f1);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c, hex, f = 1) {
    const k = cor(hex);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.vert(...a, nx, ny, nz, k, f);
    this.vert(...b, nx, ny, nz, k, f); this.vert(...c, nx, ny, nz, k, f);
    this.i.push(i, i + 1, i + 2);
  }

  caixa(x0, y0, z0, x1, y1, z1, hex, { topo = hex, ao = 1, fundo = false } = {}) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex, ao, 1);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex, ao, 1);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex, ao, 1);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex, ao, 1);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topo);
    if (fundo) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], hex, 0.6);
  }
  /** Caixa pelo centro. */
  bloco(x, y, z, sx, sy, sz, hex, op) {
    this.caixa(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2, hex, { fundo: true, ...op });
  }

  /** Tronco de pirâmide deitado ao longo de z: base em y0, topo em y1. Devolve as faces. */
  tronco(cx, y0, za0, zb0, w0, y1, za1, zb1, w1, hex, topo = hex) {
    const A = [cx - w0, y0, za0], B = [cx + w0, y0, za0], C = [cx + w0, y0, zb0], D = [cx - w0, y0, zb0];
    const E = [cx - w1, y1, za1], F = [cx + w1, y1, za1], G = [cx + w1, y1, zb1], H = [cx - w1, y1, zb1];
    const f = { frente: [D, C, G, H], tras: [B, A, E, F], esq: [C, B, F, G], dir: [A, D, H, E], topo: [H, G, F, E] };
    for (const k in f) this.quad(...f[k], k === 'topo' ? topo : hex);
    return f;
  }
  /** Quad encaixado dentro de outro (vidros, faróis). u,v em 0..1. */
  dentro([a, b, c, d], u0, u1, v0, v1, hex, fora = 0.012) {
    const P = (u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v);
    const q = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
    const s = (i) => q[2][i] - q[0][i], t = (i) => q[3][i] - q[1][i];
    const n = [s(1) * t(2) - s(2) * t(1), s(2) * t(0) - s(0) * t(2), s(0) * t(1) - s(1) * t(0)], l = Math.hypot(...n) || 1;
    this.quad(...q.map((p) => p.map((k, i) => k + (n[i] / l) * fora)), hex);
  }

  cil(cx, cy, cz, r0, r1, h, lados, hex, { eixo = 'y', tampas = true, topo = hex, f0 = 1 } = {}) {
    const [U, V, W] = BASES[eixo], k = cor(hex), kt = cor(topo);
    const R = (a) => [0, 1, 2].map((i) => U[i] * Math.cos(a) + V[i] * Math.sin(a));
    const P = (r, raio, t) => [cx + r[0] * raio + W[0] * t, cy + r[1] * raio + W[1] * t, cz + r[2] * raio + W[2] * t];
    for (let j = 0; j < lados; j++) {
      const a = R((j / lados) * Math.PI * 2), b = R(((j + 1) / lados) * Math.PI * 2);
      const i = this.vert(...P(a, r0, 0), ...a, k, f0);
      this.vert(...P(b, r0, 0), ...b, k, f0); this.vert(...P(b, r1, h), ...b, k); this.vert(...P(a, r1, h), ...a, k);
      this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
      if (!tampas) continue;
      const t = this.vert(...P(a, 0, h), ...W, kt);
      this.vert(...P(a, r1, h), ...W, kt); this.vert(...P(b, r1, h), ...W, kt);
      this.i.push(t, t + 1, t + 2);
      const n = W.map((v) => -v), u = this.vert(...P(a, 0, 0), ...n, k, 0.8);
      this.vert(...P(b, r0, 0), ...n, k, 0.8); this.vert(...P(a, r0, 0), ...n, k, 0.8);
      this.i.push(u, u + 1, u + 2);
    }
  }

  /** Bola irregular: copa de árvore, monte de fruta, pedra, morro. macio = 0 facetada, 1 lisa. */
  bolota(cx, cy, cz, rx, ry, rz, hex, { det = 1, irreg = 0.18, semente = 0, sombra = 0.35, macio = 0.75 } = {}) {
    const a = ICO[det], k = cor(hex);
    const w = (x, y, z) => 1 + irreg * Math.sin(x * 5.1 + semente) * Math.cos(y * 4.3 + semente * 1.7 + z * 3.9);
    for (let i = 0; i < a.length; i += 9) {
      const q = [0, 3, 6].map((o) => { const x = a[i + o], y = a[i + o + 1], z = a[i + o + 2], f = w(x, y, z); return [cx + x * f * rx, cy + y * f * ry, cz + z * f * rz]; });
      const u = [0, 1, 2].map((c) => q[1][c] - q[0][c]), v = [0, 1, 2].map((c) => q[2][c] - q[0][c]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, b = this.p.length / 3;
      for (let o = 0; o < 3; o++) {
        const s = [a[i + o * 3] / rx, a[i + o * 3 + 1] / ry, a[i + o * 3 + 2] / rz], ls = Math.hypot(...s), m = [0, 1, 2].map((c) => (n[c] / l) * (1 - macio) + (s[c] / ls) * macio), lm = Math.hypot(...m) || 1;
        this.vert(...q[o], m[0] / lm, m[1] / lm, m[2] / lm, k, 1 - sombra * (0.5 - a[i + o * 3 + 1] * 0.5));
      }
      this.i.push(b, b + 1, b + 2);
    }
  }

  /** Prisma de telhado (duas águas). eixo = direção da cumeeira. */
  telhado(x0, x1, z0, z1, y, h, hex, eixo, parede) {
    if (eixo === 'x') {
      const m = (z0 + z1) / 2;
      this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, m], [x0, y + h, m], hex, 0.86, 1);
      this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, m], [x1, y + h, m], hex, 0.86, 1);
      this.tri([x1, y, z1], [x1, y, z0], [x1, y + h, m], parede); this.tri([x0, y, z0], [x0, y, z1], [x0, y + h, m], parede);
    } else {
      const m = (x0 + x1) / 2;
      this.quad([x1, y, z1], [x1, y, z0], [m, y + h, z0], [m, y + h, z1], hex, 0.86, 1);
      this.quad([x0, y, z0], [x0, y, z1], [m, y + h, z1], [m, y + h, z0], hex, 0.86, 1);
      this.tri([x0, y, z1], [x1, y, z1], [m, y + h, z1], parede); this.tri([x1, y, z0], [x0, y, z0], [m, y + h, z0], parede);
    }
  }

  geo(comTextura = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (comTextura) g.setAttribute('tx', new THREE.Float32BufferAttribute(this.tx, 1));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Cenário parado, dividido em blocos para o que está fora da tela não ser desenhado. */
export class Obra {
  constructor(lado = 72) { this.lado = lado; this.blocos = new Map(); }
  em(x, z) {
    const k = Math.floor(x / this.lado) + ',' + Math.floor(z / this.lado);
    if (!this.blocos.has(k)) this.blocos.set(k, new Malha());
    return this.blocos.get(k);
  }
  entrega(cena, material, comTextura = false) {
    for (const m of this.blocos.values()) {
      const o = new THREE.Mesh(m.geo(comTextura), material);
      o.castShadow = o.receiveShadow = true;
      o.matrixAutoUpdate = false;
      cena.add(o);
    }
    this.blocos.clear();
  }
}

/**
 * Referencial de uma fachada: u corre da esquerda para a direita de quem olha a casa,
 * v é a altura, o é quanto sai da parede. dir: 's' | 'n' | 'l' | 'o' (para onde ela olha).
 */
export class Fachada {
  constructor(m, x0, x1, z0, z1, dir, y = 0) {
    this.m = m; this.y = y; this.dir = dir;
    const N = { s: [0, 1], n: [0, -1], l: [1, 0], o: [-1, 0] }[dir];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sn = dir === 's' || dir === 'n';
    const meio = sn ? (z1 - z0) / 2 : (x1 - x0) / 2;
    this.larg = sn ? x1 - x0 : z1 - z0;
    this.p = (u, v, o) => [cx + N[1] * u + N[0] * (meio + o), y + v, cz - N[0] * u + N[1] * (meio + o)];
  }
  quad(u0, u1, v0, v1, o, hex, f0, f1) {
    this.m.quad(this.p(u0, v0, o), this.p(u1, v0, o), this.p(u1, v1, o), this.p(u0, v1, o), hex, f0, f1);
  }
  caixa(u0, u1, v0, v1, o0, o1, hex, op) {
    const a = this.p(u0, v0, o0), b = this.p(u1, v1, o1);
    this.m.caixa(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2]), hex, { fundo: true, ...op });
  }
  janela(u, v, w, h, { grade = false, moldura = '#f3ead8', vidro = '#3d5a6c' } = {}) {
    this.quad(u - w / 2 - 0.1, u + w / 2 + 0.1, v - 0.1, v + h + 0.1, 0.04, moldura);
    this.quad(u - w / 2, u + w / 2, v, v + h, 0.07, vidro, 0.8, 1.35);
    if (grade) for (let i = -1; i <= 1; i++) this.quad(u + (i * w) / 3 - 0.025, u + (i * w) / 3 + 0.025, v, v + h, 0.1, '#e8e4da');
    else this.quad(u - 0.03, u + 0.03, v, v + h, 0.09, moldura);
  }
  porta(u, w, h, hex) {
    this.quad(u - w / 2 - 0.09, u + w / 2 + 0.09, 0, h + 0.09, 0.04, '#e9dfcc');
    this.quad(u - w / 2, u + w / 2, 0, h, 0.07, hex, 0.8, 1);
  }
  toldo(u0, u1, v, prof, c1, c2, queda = 0.55) {
    const n = Math.max(3, Math.round((u1 - u0) / 0.6)), p = (u, vv, o) => this.p(u, vv, o);
    for (let i = 0; i < n; i++) {
      const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, c = i % 2 ? c2 : c1;
      this.m.quad(p(a, v - queda, prof), p(b, v - queda, prof), p(b, v, 0), p(a, v, 0), c, 0.95, 1);
      this.m.quad(p(a, v - queda - 0.22, prof), p(b, v - queda - 0.22, prof), p(b, v - queda, prof), p(a, v - queda, prof), c, 0.85);
      this.m.quad(p(b, v - queda, prof - 0.01), p(a, v - queda, prof - 0.01), p(a, v, -0.01), p(b, v, -0.01), c, 0.5);
    }
  }
}
