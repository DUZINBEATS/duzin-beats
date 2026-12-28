// O cenário inteiro em poucas malhas: uma por material, com fatias que entram e saem conforme a câmera.
import * as THREE from 'three';
import { M, aqui } from '../mundo/mapa/medida.js';
import { Malha } from './malha.js';

// ---------------------------------------------------------------- blocos do cenário, com distância de desenho
const NIVEL = { det: 92, base: 470 };
/** A serra do túnel esconde a vila da represa e a represa da vila: só no meio dela as duas existem ao mesmo tempo. */
export const SERRA = { x0: 412, x1: 480 };
export const lotes = [];
/** Escolhe o que está perto o bastante para valer a pena. Roda de vez em quando; o que está fora da tela é cortado a cada quadro, no desenho. */
export function nivelDeDetalhe(x, z, miudo = NIVEL.det, vista = NIVEL.base) {
  for (const l of lotes) l.escolhe(x, z, miudo, vista);
}

const PM = new THREE.Matrix4();
const F = new Float64Array(24);
/** Seis planos do que a câmera vê, com a frente para dentro. */
export function planos(cam) {
  const e = PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  for (let p = 0; p < 6; p++) {
    const k = p >> 1;
    const s = p & 1 ? -1 : 1;
    const o = p * 4;
    F[o] = e[3] + s * e[k];
    F[o + 1] = e[7] + s * e[4 + k];
    F[o + 2] = e[11] + s * e[8 + k];
    F[o + 3] = e[15] + s * e[12 + k];
  }
}
/** A caixa (x0 y0 z0 x1 y1 z1, a partir de o) aparece nos planos calculados por último? */
export function aparece(C, o) {
  for (let p = 0; p < 24; p += 4)
    if (
      F[p] * C[F[p] > 0 ? o + 3 : o] +
        F[p + 1] * C[F[p + 1] > 0 ? o + 4 : o + 1] +
        F[p + 2] * C[F[p + 2] > 0 ? o + 5 : o + 2] +
        F[p + 3] <
      0
    )
      return false;
  return true;
}

/**
 * Tudo que é parado e do mesmo material mora numa malha só; cada bloco do mapa é uma fatia dela, com a miudeza logo depois do grosso.
 * A cada quadro vão para a placa só as fatias que a câmera vê, da mais perto para a mais longe: é um objeto para o Three.js e um comando por fatia.
 */
export class Lote {
  /**
   * B: um por bloco do mapa { caixa: [x0 y0 z0 x1 y1 z1], de: primeiro índice, nb, nd: índices do grosso e da miudeza, b, t: [x, z, raio] de cada um }.
   * d, dd = até que distância aparecem o grosso e a miudeza.
   */
  constructor(cena, o, B, { sombra = false, d = NIVEL.base, dd = NIVEL.det } = {}) {
    const n = B.length;
    Object.assign(this, {
      o,
      n,
      sombra,
      d,
      dd,
      vistos: 0,
      C: new Float32Array(n * 6),
      R: new Float32Array(n * 6),
      de: new Uint32Array(n),
      nb: new Uint32Array(n),
      nd: new Uint32Array(n),
      lado: new Uint8Array(n),
      ver: new Uint8Array(n).fill(3),
      quais: new Uint16Array(n),
      dist: new Float32Array(n),
    });
    B.forEach((b, i) => {
      this.C.set(b.caixa, i * 6);
      this.R.set([...b.b, ...b.t], i * 6);
      this.de[i] = b.de;
      this.nb[i] = b.nb;
      this.nd[i] = b.nd;
      this.lado[i] = (d > 1e6 || b.caixa[0] < SERRA.x1 - 12 ? 1 : 0) | (d > 1e6 || b.caixa[3] > SERRA.x0 + 8 ? 2 : 0);
    });
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    o.userData.lote = this;
    o.onBeforeRender = (r, c, cam) => this._antes(cam);
    o.onAfterRender = (r) => this._depois(r);
    cena.add(o);
    lotes.push(this);
  }
  /** ver: 1 = grosso, 2 = miudeza, 3 = os dois, 0 = nada. */
  escolhe(x, z, miudo, vista) {
    const { R, ver, nb, nd } = this;
    const q = miudo / NIVEL.det;
    const D = this.d > 300 ? Math.min(this.d, vista) : this.d * q;
    const E = this.dd * q;
    const lado = (x < SERRA.x1 ? 1 : 0) | (x > SERRA.x0 ? 2 : 0);
    for (let i = 0, k = 0; i < this.n; i++, k += 6) {
      if (!(this.lado[i] & lado)) {
        ver[i] = 0;
        continue;
      }
      const a = R[k] - x;
      const b = R[k + 1] - z;
      const c = R[k + 2] + D;
      const e = R[k + 3] - x;
      const f = R[k + 4] - z;
      const g = R[k + 5] + E;
      ver[i] = (nb[i] && a * a + b * b < c * c ? 1 : 0) | (nd[i] && e * e + f * f < g * g ? 2 : 0);
    }
  }
  /** Quais fatias esta câmera vê, em ordem de distância. */
  _antes(cam) {
    planos(cam);
    const { C, ver, quais, dist } = this;
    const e = cam.matrixWorld.elements;
    const x = e[12];
    const z = e[14];
    let n = 0;
    for (let i = 0, o = 0; i < this.n; i++, o += 6) {
      if (!ver[i] || !aparece(C, o)) continue;
      const dx = x < C[o] ? C[o] - x : x > C[o + 3] ? x - C[o + 3] : 0;
      const dz = z < C[o + 2] ? C[o + 2] - z : z > C[o + 5] ? z - C[o + 5] : 0;
      const d = dx * dx + dz * dz;
      let k = n++;
      while (k > 0 && dist[k - 1] > d) {
        dist[k] = dist[k - 1];
        quais[k] = quais[k - 1];
        k--;
      }
      dist[k] = d;
      quais[k] = i;
    }
    this.vistos = n;
    if (n) this.o.geometry.setDrawRange(this._ini(quais[0]), this._qtd(quais[0]));
    else this.o.geometry.setDrawRange(0, 0);
  }
  _ini(i) {
    return this.ver[i] === 2 ? this.de[i] + this.nb[i] : this.de[i];
  }
  _qtd(i) {
    const v = this.ver[i];
    return (v & 1 ? this.nb[i] : 0) + (v & 2 ? this.nd[i] : 0);
  }
  /** O Three.js já deixou programa, luz e malha prontos e desenhou a primeira fatia: as outras são um comando cada. */
  _depois(r) {
    const gl = r.getContext();
    const g = this.o.geometry;
    const linha = this.o.isLine;
    for (let k = 1; k < this.vistos; k++) fatia(r, gl, g, this._ini(this.quais[k]), this._qtd(this.quais[k]), linha);
  }
}
/** Desenha um trecho da malha que já está ligada. */
export function fatia(r, gl, g, de, n, linha = false) {
  const modo = linha ? gl.LINES : gl.TRIANGLES;
  const i = g.index;
  if (i)
    gl.drawElements(
      modo,
      n,
      i.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      de * i.array.BYTES_PER_ELEMENT,
    );
  else gl.drawArrays(modo, de, n);
  r.info.update(n, modo, 1);
}

/** Cenário parado, dividido em blocos: o que está fora da tela não é desenhado, e miudeza só aparece de perto. */
export class Obra {
  constructor(lado = 80) {
    this.lado = lado;
    this.blocos = new Map();
  }
  em(x, z) {
    if (M.modo) [x, z] = aqui(x, z);
    const k = Math.floor(x / this.lado) * 4096 + Math.floor(z / this.lado);
    let m = this.blocos.get(k);
    if (!m) {
      m = new Malha(4096);
      m.det = new Malha(1024);
      m.det.det = m.det;
      this.blocos.set(k, m);
    }
    return m;
  }
  entrega(cena, material, { sombra = true, base = NIVEL.base, det = NIVEL.det } = {}) {
    const L = [...this.blocos.values()].filter((m) => m.v || m.det.v);
    this.blocos.clear();
    if (!L.length) return null;
    let V = 0;
    let K = 0;
    for (const m of L) {
      V += m.v + m.det.v;
      K += m.k + m.det.k;
    }
    const P = new Float32Array(V * 3);
    const N = new Int8Array(V * 4);
    const C = new Uint8Array(V * 4);
    const I = new (V > 65535 ? Uint32Array : Uint16Array)(K);
    const B = [];
    let v = 0;
    let k = 0;
    const junta = (m) => {
      // copia para a malha grande e devolve [x, z, raio] do que copiou
      const p = m.P;
      const a = v * 3;
      const n = m.v * 3;
      let x0 = 1e9;
      let x1 = -1e9;
      let z0 = 1e9;
      let z1 = -1e9;
      for (let i = 0; i < n; i += 3) {
        const x = p[i];
        const z = p[i + 2];
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
        const y = p[i + 1];
        if (y < b.caixa[1]) b.caixa[1] = y;
        if (y > b.caixa[4]) b.caixa[4] = y;
      }
      if (!m.v) return [0, 0, 0];
      b.caixa[0] = Math.min(b.caixa[0], x0);
      b.caixa[3] = Math.max(b.caixa[3], x1);
      b.caixa[2] = Math.min(b.caixa[2], z0);
      b.caixa[5] = Math.max(b.caixa[5], z1);
      P.set(p.subarray(0, n), a);
      C.set(m.C.subarray(0, m.v * 4), v * 4);
      for (let i = 0, o = v * 4; i < m.v * 4; i++) N[o + i] = Math.round(m.N[i] / 258);
      for (let i = 0; i < m.k; i++) I[k + i] = m.I[i] + v;
      v += m.v;
      k += m.k;
      m.P = m.N = m.C = m.I = null;
      return [(x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2];
    };
    let b;
    for (const m of L) {
      b = { caixa: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], de: k, nb: m.k, nd: m.det.k };
      const d = m.det;
      b.b = junta(m);
      b.t = junta(d);
      B.push(b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000);
    const o = new THREE.Mesh(g, material);
    o.receiveShadow = true;
    return new Lote(cena, o, B, { sombra, d: base, dd: det });
  }
}
