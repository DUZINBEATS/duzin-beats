// O cenário inteiro em poucas malhas: uma por material, com fatias que entram e saem conforme a câmera.
import * as THREE from 'three';
import { M, aqui } from '../mundo/mapa/medida.js';
import { Malha } from './malha.js';
import { tapa, olhaEmVolta, escapa } from './horizonte.js';

// ---------------------------------------------------------------- blocos do cenário, com distância de desenho
/** Até que distância vão a miudeza, as peças finas e o grosso. */
const NIVEL = { det: 92, fino: 190, base: 470 };
/** A serra do túnel esconde a vila da represa e a represa da vila: só no meio dela as duas existem ao mesmo tempo. */
export const SERRA = { x0: 412, x1: 480 };
export const lotes = [];
let alcance = NIVEL.base; // até onde parede é desenhada nesta qualidade
/** Escolhe o que está perto o bastante para valer a pena. Roda de vez em quando; o que está fora da tela é cortado a cada quadro, no desenho. */
export function nivelDeDetalhe(x, z, miudo = NIVEL.det, vista = NIVEL.base) {
  alcance = vista;
  for (const l of lotes) l.escolhe(x, z, miudo, vista);
}

/** Uma vez por quadro, com a câmera no lugar: faz a conta do que as paredes escondem dela. Depois é só perguntar a `avista`. */
export function olhaDaqui(cam) {
  const e = cam.matrixWorld.elements;
  const p = cam.projectionMatrix.elements;
  // quanto a tela abre no chão, medido nos quatro cantos; olhando muito para baixo ou para cima, ela pega a volta inteira
  let abre = Math.hypot(e[8], e[10]) < 0.6 ? Math.PI : 0;
  for (let k = 0; k < 4 && abre < 3; k++) {
    const x = ((k & 1 ? 1 : -1) + p[8]) / p[0];
    const y = ((k & 2 ? 1 : -1) + p[9]) / p[5];
    const a = e[0] * x + e[4] * y - e[8];
    const b = e[2] * x + e[6] * y - e[10];
    abre = Math.max(abre, Math.abs(Math.atan2(b * e[8] - a * e[10], -a * e[8] - b * e[10])));
  }
  olhaEmVolta(e[12], e[13], e[14], alcance, Math.atan2(-e[8], -e[10]), abre);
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
 * Tudo que é parado e do mesmo material mora numa malha só; cada bloco do mapa é uma fatia dela, em três trechos seguidos:
 * o grosso (parede, telhado, chão), as peças finas e a miudeza. De longe vai só o grosso; de perto, os três.
 * A cada quadro vão para a placa só as fatias que a câmera vê e que nenhuma parede esconde, da mais perto para a mais longe:
 * é um objeto para o Three.js e um comando para a fila inteira (ou um por fatia, se o aparelho não souber desenhar em fila).
 */
export class Lote {
  /**
   * B: um por bloco do mapa { de: primeiro índice, ng, nb, nd: índices do grosso, do grosso com o fino e da miudeza,
   * caixa, det: [x0 y0 z0 x1 y1 z1] do corpo e da miudeza }. d, dd = até que distância eles aparecem.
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
      E: new Float32Array(n * 6),
      R: new Float32Array(n * 6), // [x, z, raio] do corpo e da miudeza
      de: new Uint32Array(n),
      ng: new Uint32Array(n),
      nb: new Uint32Array(n),
      nd: new Uint32Array(n),
      lado: new Uint8Array(n),
      corpo: new Uint32Array(n), // quantos índices do corpo e da miudeza valem a pena daqui
      miudo: new Uint32Array(n),
      fila: new Uint16Array(n), // blocos à vista, de qualquer jeito e depois em ordem
      quais: new Uint16Array(n),
      anel: new Uint8Array(n),
      inicios: new Int32Array(n),
      quantos: new Int32Array(n),
    });
    B.forEach((b, i) => {
      const c = b.caixa;
      const e = b.det ?? c;
      this.C.set(c, i * 6);
      this.E.set(e, i * 6);
      this.R.set([...roda(c), ...roda(e)], i * 6);
      this.de[i] = b.de;
      this.nb[i] = this.corpo[i] = b.nb;
      this.ng[i] = b.ng ?? b.nb;
      this.nd[i] = this.miudo[i] = b.nd;
      const x0 = min(b.nb ? c[0] : 1e9, b.nd ? e[0] : 1e9);
      const x1 = max(b.nb ? c[3] : -1e9, b.nd ? e[3] : -1e9);
      this.lado[i] = (d > 1e6 || x0 < SERRA.x1 - 12 ? 1 : 0) | (d > 1e6 || x1 > SERRA.x0 + 8 ? 2 : 0);
    });
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    o.userData.lote = this;
    o.onBeforeRender = (r, c, cam) => this._antes(cam);
    o.onAfterRender = (r) => this._depois(r);
    cena.add(o);
    lotes.push(this);
  }
  /** Quanto de cada bloco vale a pena daqui: tudo, sem a miudeza, só o grosso ou nada. */
  escolhe(x, z, miudo, vista) {
    const { R, ng, nb, nd, corpo, miudo: det } = this;
    const q = miudo / NIVEL.det;
    const D = this.d > 300 ? Math.min(this.d, vista) : this.d * q;
    const E = this.dd * q;
    const G = NIVEL.fino * q;
    const lado = (x < SERRA.x1 ? 1 : 0) | (x > SERRA.x0 ? 2 : 0);
    for (let i = 0, k = 0; i < this.n; i++, k += 6) {
      corpo[i] = det[i] = 0;
      if (!(this.lado[i] & lado)) continue;
      const a = R[k] - x;
      const b = R[k + 1] - z;
      const s = a * a + b * b;
      const r = R[k + 2];
      if (s < (r + D) * (r + D)) corpo[i] = s < (r + G) * (r + G) ? nb[i] : ng[i];
      const e = R[k + 3] - x;
      const f = R[k + 4] - z;
      const g = R[k + 5] + E;
      if (e * e + f * f < g * g) det[i] = nd[i];
    }
  }
  /** Quais fatias esta câmera vê, em ordem de distância. */
  _antes(cam) {
    planos(cam);
    const { C, E, de, nb, corpo, miudo, fila, quais, anel, inicios, quantos } = this;
    const e = cam.matrixWorld.elements;
    const x = e[12];
    const z = e[14];
    olhaDaqui(cam);
    CONTA.fill(0);
    let n = 0;
    for (let i = 0, o = 0; i < this.n; i++, o += 6) {
      const a = corpo[i] && aparece(C, o) && escapa(C, o);
      const b = miudo[i] && aparece(E, o) && escapa(E, o);
      if (!a && !b) continue;
      qual[n] = a ? (b ? 3 : 1) : 2;
      const Q = a ? C : E;
      const dx = x < Q[o] ? Q[o] - x : x > Q[o + 3] ? x - Q[o + 3] : 0;
      const dz = z < Q[o + 2] ? Q[o + 2] - z : z > Q[o + 5] ? z - Q[o + 5] : 0;
      const m = min(CONTA.length - 1, Math.sqrt(dx * dx + dz * dz) / 6) | 0;
      anel[n] = m;
      CONTA[m]++;
      fila[n++] = i;
    }
    this.vistos = n;
    for (let a = 0, s = 0; a < CONTA.length; a++) {
      const t = CONTA[a];
      CONTA[a] = s;
      s += t;
    }
    const g = this.o.geometry;
    const bytes = g.index ? g.index.array.BYTES_PER_ELEMENT : 1;
    for (let k = 0; k < n; k++) {
      const i = fila[k];
      const m = CONTA[anel[k]]++;
      const q = qual[k];
      quais[m] = i;
      inicios[m] = (q === 2 ? de[i] + nb[i] : de[i]) * bytes;
      quantos[m] = q === 3 ? nb[i] + miudo[i] : q === 1 ? corpo[i] : miudo[i];
    }
    if (n) g.setDrawRange(inicios[0] / bytes, quantos[0]);
    else g.setDrawRange(0, 0);
  }
  /** O Three.js já deixou programa, luz e malha prontos e desenhou a primeira fatia: as outras vão de uma vez. */
  _depois(r) {
    if (this.vistos > 1) emFila(r, this.o, this.inicios, this.quantos, 1, this.vistos);
  }
}
const { min, max } = Math;
const CONTA = new Uint16Array(64); // blocos por anel de distância, para pôr a fila em ordem
const qual = new Uint8Array(65536); // 1 = só o corpo, 2 = só a miudeza, 3 = os dois
/** [x, z, raio] do círculo que abraça a caixa. */
const roda = (c) => [(c[0] + c[3]) / 2, (c[2] + c[5]) / 2, Math.hypot(c[3] - c[0], c[5] - c[2]) / 2];
/**
 * Desenha trechos da malha que já está ligada, do item `de` ao `ate`: inicios em bytes (em vértices, se ela não tem índice), quantos em índices.
 * Vai tudo num comando só; aparelho que não sabe desenhar em fila recebe um por trecho.
 */
export function emFila(r, o, inicios, quantos, de, ate) {
  const gl = r.getContext();
  const modo = o.isLine ? gl.LINES : gl.TRIANGLES;
  const i = o.geometry.index;
  const tipo = i && i.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  const fila = r.extensions.get('WEBGL_multi_draw');
  let soma = 0;
  for (let k = de; k < ate; k++) {
    soma += quantos[k];
    if (fila) continue;
    if (i) gl.drawElements(modo, quantos[k], tipo, inicios[k]);
    else gl.drawArrays(modo, inicios[k], quantos[k]);
  }
  if (fila && i) fila.multiDrawElementsWEBGL(modo, quantos, de, tipo, inicios, de, ate - de);
  else if (fila) fila.multiDrawArraysWEBGL(modo, inicios, de, quantos, de, ate - de);
  r.info.update(soma, modo, 1);
}

/** Cenário parado, dividido em blocos: o que está fora da tela não é desenhado, e miudeza só aparece de perto. */
export class Obra {
  /** tapa = as caixas grandes daqui são parede: escondem o que está atrás. */
  constructor(lado, tapaVista = false) {
    this.lado = lado;
    this.tapa = tapaVista ? tapa : null;
    this.blocos = new Map();
  }
  em(x, z) {
    if (M.modo) [x, z] = aqui(x, z);
    const k = Math.floor(x / this.lado) * 4096 + Math.floor(z / this.lado);
    let m = this.blocos.get(k);
    if (!m) {
      m = new Malha(256);
      m.tapa = this.tapa;
      m.det = new Malha(64);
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
    /** Copia para a malha grande, o grosso antes do fino, e devolve a caixa do que copiou. */
    const junta = (m, b) => {
      const p = m.P;
      const c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let i = 0; i < m.v * 3; i += 3)
        for (let e = 0; e < 3; e++) {
          const w = p[i + e];
          if (w < c[e]) c[e] = w;
          if (w > c[e + 3]) c[e + 3] = w;
        }
      P.set(p.subarray(0, m.v * 3), v * 3);
      C.set(m.C.subarray(0, m.v * 4), v * 4);
      for (let i = 0, o = v * 4; i < m.v * 4; i++) N[o + i] = Math.round(m.N[i] / 258);
      for (let volta = 0; volta < 2; volta++) {
        for (let i = 0, t = 0; i < m.k; i += 3, t++) {
          if (m.G[t] !== volta) continue;
          I[k++] = m.I[i] + v;
          I[k++] = m.I[i + 1] + v;
          I[k++] = m.I[i + 2] + v;
        }
        if (!volta && b) b.ng = k - b.de;
      }
      v += m.v;
      m.P = m.N = m.C = m.I = m.G = null;
      return c;
    };
    for (const m of L) {
      const b = { de: k, ng: 0, nb: m.k, nd: m.det.k };
      b.caixa = junta(m, b);
      b.det = junta(m.det);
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
