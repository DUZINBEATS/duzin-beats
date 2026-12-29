// Construtor de geometria: junta milhares de pecinhas coloridas em poucas malhas.
// Uma malha = uma chamada de desenho, e é isso que segura o FPS no celular.
// Cada vértice gasta 24 bytes: posição (12), normal (8), cor + material (4).
import * as THREE from 'three';
import { M, paraX, paraZ } from '../mundo/mapa/medida.js';

const cache = new Map();
/** Hex sRGB -> [r,g,b] linear, com cache. `tx` diz de que material é a cor; `q` é a raiz, do jeito que vai para o vértice. */
export function cor(hex) {
  let c = cache.get(hex);
  if (!c) {
    const k = new THREE.Color(hex);
    c = [k.r, k.g, k.b];
    c.tx = 0;
    c.q = c.map((v) => Math.sqrt(v) * 255);
    cache.set(hex, c);
  }
  return c;
}
/** Por número de material: [viveza, claridade] que ele segura da cor pedida. Quem preenche é texturas.js. */
export const ACALMA = {};
/** Entrega a cor a um material, uma vez só. */
export function veste(c, tx) {
  if (c.tx || !tx) return;
  c.tx = tx;
  const [viva, clara] = ACALMA[tx] ?? [1, 1];
  const l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  for (let i = 0; i < 3; i++) {
    c[i] = Math.max(0, (l + (c[i] - l) * viva) * clara);
    c.q[i] = Math.sqrt(c[i]) * 255;
  }
}
/** Mesma cor e mesmo material, mais escura ou mais clara. */
export function escurece(hex, f) {
  const k = '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();
  veste(cor(k), cor(hex).tx);
  return k;
}

// icosaedros com vértices repartidos: { p: posições, i: triângulos }
const ICO = [0, 1, 2, 3].map((d) => {
  const a = new THREE.IcosahedronGeometry(1, d).attributes.position.array;
  const p = [];
  const i = [];
  const visto = new Map();
  for (let k = 0; k < a.length; k += 3) {
    const c = `${a[k].toFixed(4)},${a[k + 1].toFixed(4)},${a[k + 2].toFixed(4)}`;
    if (!visto.has(c)) {
      visto.set(c, p.length / 3);
      p.push(a[k], a[k + 1], a[k + 2]);
    }
    i.push(visto.get(c));
  }
  return { p, i, n: p.length / 3, t: new Float32Array(p.length), m: new Float32Array(p.length) };
});
/** Cubo de grade fina (mais fina nos cantos), para as caixas de canto mole. */
const CUBO = (() => {
  const n = 9;
  const p = [];
  const i = [];
  const visto = new Map();
  const w = (k) => {
    const t = (k / n) * 2 - 1;
    return Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.5);
  };
  const id = (v) => {
    const c = v.map((x) => x.toFixed(4)).join();
    if (!visto.has(c)) {
      visto.set(c, p.length / 3);
      p.push(...v);
    }
    return visto.get(c);
  };
  for (let e = 0; e < 3; e++)
    for (const s of [-1, 1])
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++) {
          const P = (u, v) => {
            const q = [0, 0, 0];
            q[e] = s;
            q[(e + 1) % 3] = w(u);
            q[(e + 2) % 3] = w(v);
            return id(q);
          };
          const A = P(a, b);
          const B = P(a + 1, b);
          const C = P(a + 1, b + 1);
          const D = P(a, b + 1);
          s > 0 ? i.push(A, B, C, A, C, D) : i.push(A, C, B, A, D, C);
        }
  return { p, i, n: p.length / 3, t: new Float32Array(p.length), m: new Float32Array(p.length) };
})();
const BASES = {
  y: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  x: [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ],
  z: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
};

/** Peça com um lado menor que isto (metros) sai de cena quando o bloco está longe. */
const FINO = 0.26;
const lado2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export class Malha {
  constructor(n = 128) {
    this.v = 0;
    this.k = 0; // vértices e índices já usados
    this.P = new Float32Array(n * 3);
    this.N = new Int16Array(n * 4);
    this.C = new Uint8Array(n * 4);
    this.I = new Uint32Array(n * 2);
    this.G = new Uint8Array((n * 2) / 3 + 1); // por triângulo: 1 = peça fina, que de longe não dá um ponto na tela
    this.fina = 0;
    this.mat = null;
    this.det = this; // det: onde vão as miudezas que só aparecem de perto
    this.tapa = null; // quem anota os volumes fechados que escondem o que está atrás
  }
  _cabe(v, i) {
    const dobra = (a, n) => {
      const b = new a.constructor(Math.max(n, a.length * 2));
      b.set(a);
      return b;
    };
    if ((this.v + v) * 3 > this.P.length) {
      this.P = dobra(this.P, (this.v + v) * 3);
      this.N = dobra(this.N, (this.v + v) * 4);
      this.C = dobra(this.C, (this.v + v) * 4);
    }
    if (this.k + i > this.I.length) {
      this.I = dobra(this.I, this.k + i);
      this.G = dobra(this.G, this.I.length / 3 + 1);
    }
  }

  vert(x, y, z, nx, ny, nz, c, f = 1) {
    if ((this.v + 1) * 3 > this.P.length) this._cabe(1, 0);
    const m = this.mat && this.mat.elements;
    const v = this.v++;
    const a = v * 3;
    const b = v * 4;
    if (m) {
      const X = m[0] * x + m[4] * y + m[8] * z + m[12];
      const Y = m[1] * x + m[5] * y + m[9] * z + m[13];
      z = m[2] * x + m[6] * y + m[10] * z + m[14];
      x = X;
      y = Y;
      const U = m[0] * nx + m[4] * ny + m[8] * nz;
      const V = m[1] * nx + m[5] * ny + m[9] * nz;
      nz = m[2] * nx + m[6] * ny + m[10] * nz;
      nx = U;
      ny = V;
    }
    if (M.modo === 1) {
      const X = paraX(x, z);
      z = paraZ(z);
      x = X;
    } else if (M.modo === 2) {
      x += M.dx;
      z += M.dz;
    } // da planta para o mundo
    this.P[a] = x;
    this.P[a + 1] = y;
    this.P[a + 2] = z;
    this.N[b] = nx * 32767;
    this.N[b + 1] = ny * 32767;
    this.N[b + 2] = nz * 32767;
    const q = c.q ?? c.map((w) => Math.sqrt(w) * 255);
    const g = f === 1 ? 1 : Math.sqrt(f);
    const C = this.C;
    let e = q[0] * g;
    C[b] = e > 255 ? 255 : e;
    e = q[1] * g;
    C[b + 1] = e > 255 ? 255 : e;
    e = q[2] * g;
    C[b + 2] = e > 255 ? 255 : e;
    C[b + 3] = c.tx ?? 0;
    return v;
  }
  face(a, b, c) {
    if (this.k + 3 > this.I.length) this._cabe(0, 3);
    const I = this.I;
    this.G[this.k / 3] = this.fina;
    I[this.k++] = a;
    I[this.k++] = b;
    I[this.k++] = c;
  }

  /** a,b embaixo e c,d em cima, anti-horário visto de fora. f0/f1 escurecem base/topo. */
  quad(a, b, c, d, hex, f0 = 1, f1 = f0) {
    const k = typeof hex === 'string' ? cor(hex) : hex;
    const ux = c[0] - a[0];
    const uy = c[1] - a[1];
    const uz = c[2] - a[2];
    const vx = d[0] - b[0];
    const vy = d[1] - b[1];
    const vz = d[2] - b[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, k, f0);
    this.vert(b[0], b[1], b[2], nx, ny, nz, k, f0);
    this.vert(c[0], c[1], c[2], nx, ny, nz, k, f1);
    this.vert(d[0], d[1], d[2], nx, ny, nz, k, f1);
    this.fina = Math.min(lado2(a, b), lado2(b, c)) < FINO * FINO ? 1 : 0;
    // os dois triângulos terminam no vértice a: assim o quadro inteiro tem a mesma "origem" no shader (janela acesa à noite)
    this.face(i + 1, i + 2, i);
    this.face(i + 2, i + 3, i);
    this.fina = 0;
  }
  /** f = claridade no vértice a; g = nos outros dois. */
  tri(a, b, c, hex, f = 1, g = f) {
    const k = typeof hex === 'string' ? cor(hex) : hex;
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, k, f);
    this.vert(b[0], b[1], b[2], nx, ny, nz, k, g);
    this.vert(c[0], c[1], c[2], nx, ny, nz, k, g);
    this.face(i + 1, i + 2, i);
  }

  caixa(x0, y0, z0, x1, y1, z1, hex, { topo = hex, ao = 1, fundo = false } = {}) {
    if (this.tapa && !this.mat) this.tapa(x0, y0, z0, x1, y1, z1);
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
    const A = [cx - w0, y0, za0];
    const B = [cx + w0, y0, za0];
    const C = [cx + w0, y0, zb0];
    const D = [cx - w0, y0, zb0];
    const E = [cx - w1, y1, za1];
    const F = [cx + w1, y1, za1];
    const G = [cx + w1, y1, zb1];
    const H = [cx - w1, y1, zb1];
    const f = { frente: [D, C, G, H], tras: [B, A, E, F], esq: [C, B, F, G], dir: [A, D, H, E], topo: [H, G, F, E] };
    for (const k in f) this.quad(...f[k], k === 'topo' ? topo : hex);
    return f;
  }
  /** Quad encaixado dentro de outro (vidros, faróis). u,v em 0..1. */
  dentro([a, b, c, d], u0, u1, v0, v1, hex, fora = 0.012) {
    const P = (u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v);
    const q = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
    const s = (i) => q[2][i] - q[0][i];
    const t = (i) => q[3][i] - q[1][i];
    const n = [s(1) * t(2) - s(2) * t(1), s(2) * t(0) - s(0) * t(2), s(0) * t(1) - s(1) * t(0)];
    const l = Math.hypot(...n) || 1;
    this.quad(...q.map((p) => p.map((k, i) => k + (n[i] / l) * fora)), hex);
  }

  cil(cx, cy, cz, r0, r1, h, lados, hex, { eixo = 'y', tampas = true, topo = hex, f0 = 1 } = {}) {
    const [U, V, W] = BASES[eixo];
    const k = cor(hex);
    const kt = cor(topo);
    const R = (a) => [0, 1, 2].map((i) => U[i] * Math.cos(a) + V[i] * Math.sin(a));
    const P = (r, raio, t) => [cx + r[0] * raio + W[0] * t, cy + r[1] * raio + W[1] * t, cz + r[2] * raio + W[2] * t];
    const base = this.v;
    this.fina = Math.min(2 * Math.max(r0, r1), h) < FINO ? 1 : 0;
    const dirs = [];
    for (let j = 0; j <= lados; j++) dirs.push(R((j / lados) * Math.PI * 2));
    for (const d of dirs) {
      this.vert(...P(d, r0, 0), ...d, k, f0);
      this.vert(...P(d, r1, h), ...d, k);
    }
    for (let j = 0; j < lados; j++) {
      const i = base + j * 2;
      this.face(i, i + 2, i + 3);
      this.face(i, i + 3, i + 1);
    }
    if (!tampas) {
      this.fina = 0;
      return;
    }
    const n = W.map((v) => -v);
    if (r1 > 0.001) {
      const t = this.v;
      for (let j = 0; j < lados; j++) this.vert(...P(dirs[j], r1, h), ...W, kt);
      for (let j = 1; j < lados - 1; j++) this.face(t, t + j, t + j + 1);
    }
    if (r0 > 0.001) {
      const t = this.v;
      for (let j = 0; j < lados; j++) this.vert(...P(dirs[j], r0, 0), ...n, k, 0.8);
      for (let j = 1; j < lados - 1; j++) this.face(t, t + j + 1, t + j);
    }
    this.fina = 0;
  }

  /** Bola irregular: copa de árvore, monte de fruta, pedra, morro. Com p > 2 vira almofada: caixa de cantos moles (colchão, travesseiro, sofá). */
  bolota(cx, cy, cz, rx, ry, rz, hex, { det = 1, irreg = 0.18, semente = 0, sombra = 0.35, p = 2 } = {}) {
    const g = p === 2 ? ICO[det] : CUBO;
    const k = cor(hex);
    const a = g.p;
    const q = g.t;
    const m = g.m;
    const base = this.v;
    m.fill(0);
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i];
      const y = a[i + 1];
      const z = a[i + 2];
      const f =
        (p === 2 ? 1 : (Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p) ** (-1 / p)) +
        irreg * Math.sin(x * 5.1 + semente) * Math.cos(y * 4.3 + semente * 1.7 + z * 3.9);
      q[i] = cx + x * f * rx;
      q[i + 1] = cy + y * f * ry;
      q[i + 2] = cz + z * f * rz;
    }
    for (let t = 0; t < g.i.length; t += 3) {
      // normal lisa que acompanha as irregularidades
      const A = g.i[t] * 3;
      const B = g.i[t + 1] * 3;
      const C = g.i[t + 2] * 3;
      const ux = q[B] - q[A];
      const uy = q[B + 1] - q[A + 1];
      const uz = q[B + 2] - q[A + 2];
      const vx = q[C] - q[A];
      const vy = q[C + 1] - q[A + 1];
      const vz = q[C + 2] - q[A + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      for (const o of [A, B, C]) {
        m[o] += nx;
        m[o + 1] += ny;
        m[o + 2] += nz;
      }
    }
    for (let i = 0; i < a.length; i += 3) {
      const l = Math.hypot(m[i], m[i + 1], m[i + 2]) || 1;
      this.vert(q[i], q[i + 1], q[i + 2], m[i] / l, m[i + 1] / l, m[i + 2] / l, k, 1 - sombra * (0.5 - a[i + 1] * 0.5));
    }
    this.fina = 2 * Math.min(Math.max(rx, rz), ry) < FINO ? 1 : 0;
    for (let t = 0; t < g.i.length; t += 3) this.face(base + g.i[t], base + g.i[t + 1], base + g.i[t + 2]);
    this.fina = 0;
  }

  /** Prisma de telhado (duas águas). eixo = direção da cumeeira. */
  telhado(x0, x1, z0, z1, y, h, hex, eixo, parede) {
    if (eixo === 'x') {
      const m = (z0 + z1) / 2;
      this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, m], [x0, y + h, m], hex, 0.86, 1);
      this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, m], [x1, y + h, m], hex, 0.86, 1);
      this.tri([x1, y, z1], [x1, y, z0], [x1, y + h, m], parede);
      this.tri([x0, y, z0], [x0, y, z1], [x0, y + h, m], parede);
      this.quad([x0, y - 0.02, z0], [x1, y - 0.02, z0], [x1, y - 0.02, z1], [x0, y - 0.02, z1], hex, 0.5); // forro do beiral
    } else {
      const m = (x0 + x1) / 2;
      this.quad([x1, y, z1], [x1, y, z0], [m, y + h, z0], [m, y + h, z1], hex, 0.86, 1);
      this.quad([x0, y, z0], [x0, y, z1], [m, y + h, z1], [m, y + h, z0], hex, 0.86, 1);
      this.tri([x0, y, z1], [x1, y, z1], [m, y + h, z1], parede);
      this.tri([x1, y, z0], [x0, y, z0], [m, y + h, z0], parede);
      this.quad([x0, y - 0.02, z0], [x1, y - 0.02, z0], [x1, y - 0.02, z1], [x0, y - 0.02, z1], hex, 0.5);
    }
  }
  /** Prisma vertical com contorno qualquer (anti-horário visto de cima, pontos [x,z]). */
  prisma(pts, y0, y1, hex, { topo = hex, ao = 1 } = {}) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], hex, ao, 1);
    }
    const k = cor(topo);
    const t = this.v;
    for (const p of pts) this.vert(p[0], y1, p[1], 0, 1, 0, k);
    for (let i = 1; i < n - 1; i++) this.face(t, t + i, t + i + 1);
  }

  /** compacta = cor e material espremidos em 4 bytes, para os materiais que passam por `ilumina`. */
  geo(compacta = false) {
    const g = new THREE.BufferGeometry();
    const v = this.v;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, v * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, v * 4), 4, true));
    if (compacta) g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, v * 4), 4, true));
    else {
      const c = new Float32Array(v * 3);
      for (let i = 0; i < v; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = (this.C[i * 4 + j] / 255) ** 2;
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    g.setIndex(
      new THREE.BufferAttribute(v > 65535 ? this.I.slice(0, this.k) : Uint16Array.from(this.I.subarray(0, this.k)), 1),
    );
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Referencial de uma fachada: u corre da esquerda para a direita de quem olha a casa,
 * v é a altura, o é quanto sai da parede. dir: 's' | 'n' | 'l' | 'o' (para onde ela olha).
 */
export class Fachada {
  constructor(m, x0, x1, z0, z1, dir, y = 0) {
    this.m = m;
    this.d = m.det;
    this.y = y;
    this.dir = dir;
    const N = { s: [0, 1], n: [0, -1], l: [1, 0], o: [-1, 0] }[dir];
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const sn = dir === 's' || dir === 'n';
    const meio = sn ? (z1 - z0) / 2 : (x1 - x0) / 2;
    this.larg = sn ? x1 - x0 : z1 - z0;
    this.p = (u, v, o) => [cx + N[1] * u + N[0] * (meio + o), y + v, cz - N[0] * u + N[1] * (meio + o)];
  }
  quad(u0, u1, v0, v1, o, hex, f0, f1, m = this.m) {
    m.quad(this.p(u0, v0, o), this.p(u1, v0, o), this.p(u1, v1, o), this.p(u0, v1, o), hex, f0, f1);
  }
  caixa(u0, u1, v0, v1, o0, o1, hex, op, m = this.m) {
    const a = this.p(u0, v0, o0);
    const b = this.p(u1, v1, o1);
    m.caixa(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2]), hex, {
      fundo: true,
      ...op,
    });
  }
  janela(u, v, w, h, { grade = false, moldura = '#f3ead8', vidro = '#3d5a6c', peitoril = true } = {}) {
    const D = this.d;
    this.quad(u - w / 2 - 0.09, u + w / 2 + 0.09, v - 0.09, v + h + 0.09, 0.03, moldura, 0.9, 1);
    this.quad(u - w / 2, u + w / 2, v, v + h, 0.045, vidro, 0.8, 1.35);
    if (peitoril) this.caixa(u - w / 2 - 0.16, u + w / 2 + 0.16, v - 0.16, v - 0.08, 0, 0.13, moldura, {}, D);
    if (grade) {
      for (let i = -2; i <= 2; i++)
        this.quad(u + (i * w) / 5 - 0.018, u + (i * w) / 5 + 0.018, v, v + h, 0.1, '#e8e4da', 1, 1, D);
      for (const q of [0.3, 0.7])
        this.quad(u - w / 2, u + w / 2, v + h * q - 0.018, v + h * q + 0.018, 0.11, '#e8e4da', 1, 1, D);
    } else {
      this.quad(u - 0.03, u + 0.03, v, v + h, 0.065, moldura, 1, 1, D);
      this.quad(u - w / 2, u + w / 2, v + h * 0.62 - 0.02, v + h * 0.62 + 0.02, 0.062, moldura, 1, 1, D);
    }
  }
  porta(u, w, h, hex) {
    this.quad(u - w / 2 - 0.09, u + w / 2 + 0.09, 0, h + 0.09, 0.03, '#e9dfcc');
    this.quad(u - w / 2, u + w / 2, 0, h, 0.05, hex, 0.8, 1);
    const D = this.d;
    const k = escurece(hex, 0.72);
    for (const [a, b] of [
      [0.08, 0.44],
      [0.52, 0.9],
    ])
      this.quad(u - w * 0.34, u + w * 0.34, h * a, h * b, 0.062, k, 0.9, 1, D);
    this.caixa(u + w * 0.36, u + w * 0.43, h * 0.46, h * 0.5, 0.05, 0.12, '#c9ccd1', {}, D);
    this.caixa(u - w / 2 - 0.15, u + w / 2 + 0.15, -0.04, 0.07, 0, 0.3, '#c9bfae', {}, D);
  }
  toldo(u0, u1, v, prof, c1, c2, queda = 0.42) {
    const n = Math.max(3, Math.round((u1 - u0) / 0.6));
    const p = (u, vv, o) => this.p(u, vv, o);
    for (let i = 0; i < n; i++) {
      const a = u0 + ((u1 - u0) * i) / n;
      const b = u0 + ((u1 - u0) * (i + 1)) / n;
      const c = i % 2 ? c2 : c1;
      this.m.quad(p(a, v - queda, prof), p(b, v - queda, prof), p(b, v, 0), p(a, v, 0), c, 0.95, 1);
      this.d.quad(
        p(a, v - queda - 0.18, prof),
        p(b, v - queda - 0.18, prof),
        p(b, v - queda, prof),
        p(a, v - queda, prof),
        c,
        0.85,
      );
      this.m.quad(p(b, v - queda, prof - 0.01), p(a, v - queda, prof - 0.01), p(a, v, -0.01), p(b, v, -0.01), c, 0.74);
    }
  }
}
