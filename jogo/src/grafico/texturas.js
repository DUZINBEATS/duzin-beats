// Texturas geradas por código (nada baixado): cada camada guarda, numa leitura só,
//   R = claridade (0,5 = neutro)   G,B = relevo (normal)   A = quanto vira argamassa/cimento
// A cor continua vindo do vértice; a textura dá o material: tijolo, telha, reboco, asfalto...
import * as THREE from 'three';
import { cor } from './malha.js';
import { ilumina } from './luz.js';
import { folha } from './folha.js';

const N = 256;
export const TX = {
  LISO: 0,
  REBOCO: 1,
  TIJOLO: 2,
  TELHA: 3,
  ASFALTO: 4,
  CALCADA: 5,
  CONCRETO: 6,
  GRAMA: 7,
  TERRA: 8,
  AREIA: 9,
  FOLHA: 10,
  MADEIRA: 11,
  PEDRINHA: 12,
  ZINCO: 13,
  VIDRO: 14,
  MATA: 15,
  PINTURA: 16,
  FRUTA: 17,
  PARALELO: 18,
  MURO: 19,
  ROCHA: 20,
  PALHA: 21,
};
/** Acabamentos sem textura própria: os dois acendem à noite. */
export const VITRINE = 43;
export const LAMPADA = 44;
const METROS = [3, 3.4, 1.2, 1.7, 5.4, 2, 3.2, 2.2, 4.4, 4, 2.1, 1.3, 1.5, 1.2, 1, 46, 2.4, 1.05, 1.9, 1.6, 7, 1.6]; // tamanho de um ladrilho
const RELEVO = [
  0.2, 0.5, 1.1, 1.25, 0.55, 0.8, 0.5, 0.9, 0.7, 0.55, 1.3, 0.7, 0.9, 1.1, 0, 0.8, 0.3, 1.5, 1.2, 0.9, 1.35, 1,
];

/** Diz de que material é cada cor. */
export const material = (id, ...cores) => cores.flat().forEach((h) => (cor(h).tx = id));

const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruído que emenda nas bordas. p e q = quantas células por ladrilho, na largura e na altura. É chamado milhões de vezes na abertura: nada de função dentro dele. */
function ruido(u, v, p, s, q = p) {
  const x = u * p;
  const y = v * q;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const f = x - i;
  const g = y - j;
  const a = f * f * (3 - 2 * f);
  const b = g * g * (3 - 2 * g);
  let i0 = i % p;
  if (i0 < 0) i0 += p;
  let j0 = j % q;
  if (j0 < 0) j0 += q;
  const i1 = i0 + 1 === p ? 0 : i0 + 1;
  const j1 = j0 + 1 === q ? 0 : j0 + 1;
  return (
    (hash(i0, j0, s) * (1 - a) + hash(i1, j0, s) * a) * (1 - b) + (hash(i0, j1, s) * (1 - a) + hash(i1, j1, s) * a) * b
  );
}
const fbm = (u, v, p, s) =>
  ruido(u, v, p, s) * 0.5 +
  ruido(u, v, p * 2, s + 1) * 0.27 +
  ruido(u, v, p * 4, s + 2) * 0.15 +
  ruido(u, v, p * 8, s + 3) * 0.08;
const celula = { d1: 0, d2: 0, id: 0 };
/** Células de Voronoi: pedrinhas, folhas, rachaduras. */
function voronoi(u, v, p, s, solto = 0.8) {
  const x = u * p;
  const y = v * p;
  const i = Math.floor(x);
  const j = Math.floor(y);
  let d1 = 81;
  let d2 = 81;
  let qi = 0;
  let qj = 0;
  for (let a = -1; a <= 1; a++) {
    let ci = (i + a) % p;
    if (ci < 0) ci += p;
    for (let b = -1; b <= 1; b++) {
      let cj = (j + b) % p;
      if (cj < 0) cj += p;
      const dx = i + a + 0.5 + (hash(ci, cj, s) - 0.5) * solto - x;
      const dy = j + b + 0.5 + (hash(ci, cj, s + 9) - 0.5) * solto - y;
      const d = dx * dx + dy * dy;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        qi = ci;
        qj = cj;
      } else if (d < d2) d2 = d;
    }
  }
  celula.d1 = Math.sqrt(d1);
  celula.d2 = Math.sqrt(d2);
  celula.id = hash(qi, qj, s + 5);
  return celula;
}
const passo = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Onde cada lâmina de pedra acaba, de 0 a 1. */
const LAJES = (() => {
  const l = [0];
  for (let k = 0; l.at(-1) < 0.95; k++) l.push(Math.min(1, l.at(-1) + 0.014 + 0.085 * hash(k, 5, 221) ** 2));
  l.push(1);
  return l;
})();

// cada receita devolve [claridade, altura, cimento]
const RECEITA = {
  [TX.LISO]: (u, v) => {
    const n = fbm(u, v, 6, 3);
    return [0.94 + n * 0.12, n * 0.3, 0];
  },
  [TX.REBOCO](u, v) {
    const n = fbm(u, v, 4, 11);
    const g = ruido(u, v, 64, 12);
    const escorrido = ruido(u, v, 22, 13, 2) * passo(0.35, 1, ruido(u, v, 5, 14, 2));
    const casca = passo(0.735, 0.765, fbm(u, v, 5, 21));
    return [
      1.1 - n * 0.16 - escorrido * 0.24 - g * 0.05 - casca * 0.12,
      n * 0.5 + g * 0.22 - casca * 0.7,
      casca * 0.85,
    ];
  },
  [TX.TIJOLO](u, v) {
    const l = Math.floor(v * 6);
    const x = u * 4 + (l % 2) * 0.5;
    const c = ((Math.floor(x) % 4) + 4) % 4;
    const fx = x - Math.floor(x);
    const fy = v * 6 - l;
    const b = Math.min(fx * 0.3, (1 - fx) * 0.3, fy * 0.2, (1 - fy) * 0.2);
    const junta = 1 - passo(0.008, 0.017, b + (ruido(u, v, 40, 5) - 0.5) * 0.008);
    const sulco = 0.5 + 0.5 * Math.cos(fy * Math.PI * 2 * 5);
    const tom = hash(c, l, 31);
    const g = ruido(u, v, 80, 32);
    return [
      (0.86 + tom * 0.36 - (1 - sulco) * 0.16 - g * 0.1) * (1 - junta) + junta * (0.95 + g * 0.2),
      (1 - junta) * (1 + sulco * 0.35) + g * 0.2,
      junta,
    ];
  },
  [TX.TELHA](u, v) {
    const c = Math.floor(u * 7);
    const fx = u * 7 - c;
    const l = Math.floor(v * 4 + (c % 2) * 0.12);
    const fy = v * 4 + (c % 2) * 0.12 - l;
    const curva = Math.sin(fx * Math.PI);
    const tom = hash(c, l % 4, 41);
    const g = fbm(u, v, 8, 42);
    return [
      (0.5 + curva * 0.62) * (0.84 + tom * 0.34) * (1 - 0.42 * passo(0.84, 1, fy)) * (1 - 0.32 * passo(0.55, 0.8, g)),
      curva * 1.6 + (1 - fy) * 0.6,
      0,
    ];
  },
  [TX.ASFALTO](u, v) {
    const g = ruido(u, v, 128, 51);
    const g2 = ruido(u, v, 90, 52);
    const n = fbm(u, v, 3, 53);
    const k = voronoi(u + (fbm(u, v, 9, 56) - 0.5) * 0.12, v + (fbm(u, v, 9, 57) - 0.5) * 0.12, 4, 54, 0.95);
    const f = (1 - passo(0.0, 0.03, k.d2 - k.d1)) * passo(0.58, 0.72, ruido(u, v, 3, 58));
    return [0.8 + g * 0.3 + (g2 > 0.86 ? 0.28 : 0) - n * 0.12 + 0.08 - f * 0.42, g * 0.5 + g2 * 0.3 - f * 1.1, 0];
  },
  [TX.CALCADA](u, v) {
    const fx = (u * 2) % 1;
    const fy = (v * 2) % 1;
    const i = Math.floor(u * 2);
    const j = Math.floor(v * 2);
    const b = Math.min(fx, 1 - fx, fy, 1 - fy);
    const junta = 1 - passo(0.006, 0.02, b);
    const n = fbm(u, v, 5, 61);
    const g = ruido(u, v, 100, 62);
    const k = voronoi(u + (fbm(u, v, 8, 65) - 0.5) * 0.1, v, 3, 64);
    const f = (1 - passo(0, 0.022, k.d2 - k.d1)) * (hash(i, j, 66) > 0.55 ? 1 : 0);
    return [
      (0.94 + hash(i, j, 63) * 0.16 - n * 0.16 + g * 0.08) * (1 - junta * 0.45) * (1 - f * 0.35),
      1 - junta + g * 0.15 - f * 0.6,
      0,
    ];
  },
  [TX.CONCRETO](u, v) {
    const n = fbm(u, v, 4, 71);
    const g = ruido(u, v, 110, 72);
    const t = 1 - passo(0, 0.02, Math.min((v * 4) % 1, 1 - ((v * 4) % 1)));
    const poro = g > 0.9 ? 1 : 0;
    return [1.06 - n * 0.26 + g * 0.06 - t * 0.1 - poro * 0.2, n * 0.4 - t * 0.4 - poro * 0.8 + g * 0.15, 0];
  },
  [TX.GRAMA](u, v) {
    const a = ruido(u, v, 110, 81, 28);
    const b = ruido(u, v, 30, 82, 120);
    const n = fbm(u, v, 5, 83);
    const f = Math.max(a, b);
    return [0.56 + f * 0.52 + (n - 0.5) * 0.4, f * 1.4, 0];
  },
  [TX.TERRA](u, v) {
    const n = fbm(u, v, 4, 91);
    const k = voronoi(u, v, 26, 92);
    const pedra = k.id > 0.82 ? 1 - passo(0.16, 0.3, k.d1) : 0;
    const g = ruido(u, v, 120, 93);
    return [0.88 + n * 0.22 + g * 0.1 + pedra * 0.22, n * 0.7 + pedra * 0.8 + g * 0.2, 0];
  },
  [TX.AREIA](u, v) {
    const n = fbm(u, v, 3, 101);
    const o = Math.sin((v * 11 + (n - 0.5) * 3.2) * Math.PI * 2);
    const g = ruido(u, v, 128, 102);
    const k = voronoi(u, v, 7, 103);
    const pe = k.id > 0.6 ? 1 - passo(0.1, 0.32, k.d1) : 0;
    return [0.97 + o * 0.035 + g * 0.09 - pe * 0.1, o * 0.35 - pe * 1.0 + g * 0.2, 0];
  },
  [TX.FOLHA](u, v) {
    const a = voronoi(u, v, 15, 111, 1);
    const da = a.d1;
    const ia = a.id;
    const b = voronoi(u + 0.3, v + 0.1, 24, 112, 1);
    const t = 1 - passo(0.1, 0.75, da);
    return [0.44 + t * 0.48 + ia * 0.3 + (b.id - 0.5) * 0.2 - passo(0.4, 0.8, b.d1) * 0.16, t * 1.7 + b.id * 0.4, 0];
  },
  [TX.MADEIRA](u, v) {
    const t = Math.floor(v * 6);
    const fy = v * 6 - t;
    const veio = ruido(u, v, 5, 121 + t, 90);
    const junta = 1 - passo(0.02, 0.07, Math.min(fy, 1 - fy));
    return [(0.86 + hash(t, 0, 122) * 0.26 + (veio - 0.5) * 0.3) * (1 - junta * 0.5), veio * 0.4 - junta, 0];
  },
  [TX.PEDRINHA](u, v) {
    const k = voronoi(u, v, 17, 131, 0.7);
    const b = k.d2 - k.d1;
    const junta = 1 - passo(0.05, 0.16, b);
    return [(0.92 + k.id * 0.24) * (1 - junta * 0.42), (1 - junta) * (0.9 + k.id * 0.3), 0];
  },
  [TX.ZINCO](u, v) {
    const s = Math.sin(u * 8 * Math.PI * 2);
    const n = fbm(u, v, 5, 141);
    return [0.9 + s * 0.16 - passo(0.55, 0.75, n) * 0.3, s, 0];
  },
  [TX.VIDRO]: () => [1, 0, 0],
  [TX.MATA](u, v) {
    const e = (fbm(u, v, 9, 153) - 0.5) * 0.09;
    const a = voronoi(u + e, v - e, 24, 151, 1);
    const da = 1 - passo(0.05, 0.8, a.d1);
    const ia = a.id;
    const b = voronoi(u - e, v + e, 11, 154, 1);
    const db = 1 - passo(0.1, 0.9, b.d1);
    const n = fbm(u, v, 3, 152);
    return [0.6 + da * 0.2 + db * 0.16 + (ia - 0.5) * 0.12 + (n - 0.5) * 0.7, da * 1.1 + db * 1.4, 0];
  },
  [TX.FRUTA](u, v) {
    const k = voronoi(u, v, 9, 171, 0.55);
    const r = Math.min(1, k.d1 / 0.62);
    const h = Math.sqrt(1 - r * r);
    return [(0.42 + h * 0.62) * (0.84 + k.id * 0.32) + (1 - passo(0, 0.12, k.d1)) * 0.1, h * 2.4, 0];
  },
  [TX.PARALELO](u, v) {
    // paralelepípedo: pedra comprida, junta funda, fiadas desencontradas
    const l = Math.floor(v * 10);
    const x = u * 6 + (l % 2) * 0.5;
    const c = ((Math.floor(x) % 6) + 6) % 6;
    const fx = x - Math.floor(x);
    const fy = v * 10 - l;
    const b = Math.min(fx * 1.6, (1 - fx) * 1.6, fy, 1 - fy) + (ruido(u, v, 40, 181) - 0.5) * 0.12;
    const junta = 1 - passo(0.08, 0.24, b);
    const g = ruido(u, v, 100, 182);
    return [
      (0.84 + hash(c, l, 183) * 0.3 + g * 0.1) * (1 - junta * 0.5),
      (1 - junta) * (0.9 + hash(c, l, 184) * 0.4) + g * 0.15,
      0,
    ];
  },
  [TX.MURO](u, v) {
    // muro de pedra moledo, de condomínio e de casa boa
    const e = (fbm(u, v, 6, 191) - 0.5) * 0.06;
    const k = voronoi(u + e, v * 1.0 - e, 6, 192, 0.75);
    const b = k.d2 - k.d1;
    const junta = 1 - passo(0.04, 0.14, b);
    const g = fbm(u, v, 10, 193);
    return [(0.8 + k.id * 0.36 + (g - 0.5) * 0.25) * (1 - junta * 0.4), (1 - junta) * (0.7 + k.id * 0.6) + g * 0.3, 0];
  },
  [TX.ROCHA](u, v) {
    // quartzito: lâminas deitadas de grossura desigual, quebradas em blocos, com líquen e grão
    const y = (((v + (fbm(u, v, 3, 201) - 0.5) * 0.05 + (ruido(u, v, 14, 209) - 0.5) * 0.008) % 1) + 1) % 1;
    let k = 0;
    while (LAJES[k + 1] <= y) k++;
    const beira = Math.min(y - LAJES[k], LAJES[k + 1] - y);
    const grossa = LAJES[k + 1] - LAJES[k];
    const n = fbm(u, v, 5, 205);
    const g = ruido(u, v, 120, 203);
    const liq = passo(0.6, 0.72, ruido(u, v, 30, 217) * 0.6 + n * 0.4);
    const N = 2 + Math.floor(hash(k, 2, 207) * 5);
    const x = u * N + hash(k, 1, 208) + (ruido(u, v, 32, 210) - 0.5) * 0.12;
    const q = ((Math.floor(x) % N) + N) % N;
    const fx = Math.min(x - Math.floor(x), 1 - x + Math.floor(x)) / N;
    const solta = hash(k, q, 206);
    const racha = grossa > 0.03 ? (1 - passo(0.001, 0.006, fx)) * (0.3 + 0.7 * hash(k, q, 215)) : 0;
    const corre = passo(0.3, 0.6, ruido(u, v, 7, 218, 40));
    const fenda = (1 - passo(0.0005, 0.0065, beira)) * (0.15 + 0.85 * corre);
    return [
      (0.78 + solta * 0.2 + (n - 0.5) * 0.44 + (g - 0.5) * 0.16 - liq * 0.12) * (1 - fenda * 0.36) * (1 - racha * 0.3),
      solta * 1.2 + n * 0.9 + g * 0.25 - fenda * 0.9 - racha * 0.8,
      0,
    ];
  },
  [TX.PALHA](u, v) {
    const f = ruido(u, v, 70, 211, 5);
    const g = ruido(u, v, 34, 212, 3);
    const l = (v * 3) % 1;
    const n = fbm(u, v, 4, 213);
    return [
      (0.62 + f * 0.42 + g * 0.2) * (0.72 + 0.36 * passo(0, 0.5, l)) * (0.86 + n * 0.28),
      f * 1.2 + g * 0.8 + l * 0.6,
      0,
    ];
  },
  [TX.PINTURA](u, v) {
    const g = ruido(u, v, 90, 161);
    const n = fbm(u, v, 5, 162);
    return [0.95 + g * 0.08, g * 0.3, passo(0.6, 0.68, n * 0.7 + g * 0.3) * 0.8];
  },
};

/** Os bytes de todas as camadas, uma receita por camada. */
function pintaCamadas() {
  const n = Object.keys(TX).length;
  const d = new Uint8Array(N * N * 4 * n);
  const al = new Float32Array(N * N);
  for (let k = 0; k < n; k++) {
    const base = k * N * N * 4;
    const f = RECEITA[k];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const [c, h, m] = f((x + 0.5) / N, (y + 0.5) / N);
        const i = y * N + x;
        al[i] = h;
        d[base + i * 4] = Math.max(0, Math.min(255, c * 127.5));
        d[base + i * 4 + 3] = m * 255;
      }
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        const dx = al[y * N + ((x + 1) % N)] - al[y * N + ((x + N - 1) % N)];
        const dy = al[((y + 1) % N) * N + x] - al[((y + N - 1) % N) * N + x];
        const q = Math.sqrt(dx * dx + dy * dy + 1);
        d[base + i * 4 + 1] = 127.5 - (dx / q) * 127;
        d[base + i * 4 + 2] = 127.5 - (dy / q) * 127;
      }
  }
  return d;
}
function geraAtlas() {
  const t = folha(new THREE.DataArrayTexture(pintaCamadas(), N, N, Object.keys(TX).length), pintaCamadas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const comuns = {
  atlas: { value: null },
  ceuAlto: { value: new THREE.Color('#5fb4dc') },
  ceuBaixo: { value: new THREE.Color('#ffe9c6') },
};
/** O que o vidro reflete, conforme a hora. */
export const reflexoDoCeu = comuns;

export function materialCenario(op = {}) {
  comuns.atlas.value ??= geraAtlas();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...op });
  return ilumina(m, {
    compacta: true,
    chave: 'cenario',
    uniforms: comuns,
    fragmento: (f) =>
      f
        .replace(
          '#include <common>',
          `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray atlas; uniform vec3 ceuAlto, ceuBaixo;
        const float METROS[${METROS.length}] = float[](${METROS.map((x) => x.toFixed(3)).join(',')});
        const float RELEVO[${RELEVO.length}] = float[](${RELEVO.map((x) => x.toFixed(3)).join(',')});`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        // de que lado olhar a textura: decide pela face, não pela normal lisa
        int kx = int(vTx + .5), kt = kx < ${METROS.length} ? kx : 0; vec3 T, B, dX = dFdx(vMundo), dY = dFdy(vMundo), fn = cross(dX, dY), na = abs(fn);
        if (na.y > .72*length(fn) && kt != ${TX.VIDRO}) {
          if (kt == ${TX.TELHA}) { if (na.x > na.z) { T = vec3(0.,0.,1.); B = vec3(-sign(fn.x),0.,0.); } else { T = vec3(1.,0.,0.); B = vec3(0.,0.,-sign(fn.z)); } }
          else { T = vec3(1.,0.,0.); B = vec3(0.,0.,1.); }
        } else if (na.x > na.z) { T = vec3(0.,0.,-sign(fn.x)); B = vec3(0.,1.,0.); }
        else { T = vec3(sign(fn.z),0.,0.); B = vec3(0.,1.,0.); }
        vec4 tex = texture(atlas, vec3(vec2(dot(vMundo, T), dot(vMundo, B)) / METROS[kt], float(kt)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40,.365,.32), tex.a) * tex.r * 2.;
        if (qual > .5) { float largo = textureLod(atlas, vec3(vMundo.xz*.019 + vMundo.y*.031, ${TX.CONCRETO}.), max(0., .5*log2(max(dot(dX, dX), dot(dY, dY))*24.))).r * 2.; diffuseColor.rgb *= mix(1., largo, .75); } // manchas grandes quebram a repetição
        if (kx >= ${VITRINE}) totalEmissiveRadiance += diffuseColor.rgb * noite * (kx == ${LAMPADA} ? 3.4 : .85);`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
        if (qual > .5) { vec2 r = (tex.gb * 2. - 1.) * RELEVO[kt]; normal = normalize(normal + (viewMatrix * vec4(T*r.x + B*r.y, 0.)).xyz); }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        if (kt == ${TX.VIDRO}) { // vidro devolve o céu; de noite, algumas janelas têm gente em casa
          vec3 V = normalize(vViewPosition), R = inverseTransformDirection(reflect(-V, normal), viewMatrix);
          float f = pow(1. - clamp(dot(normal, V), 0., 1.), 3.);
          float faixa = smoothstep(.55, .75, sin((vMundo.x + vMundo.z)*2.1 + vMundo.y*2.6)*.5 + .5); // risco de luz na diagonal
          vec3 ref = mix(vec3(.30,.27,.25)*(1. - .85*noite), mix(ceuBaixo, ceuAlto, smoothstep(.0, .35, R.y)), smoothstep(-.12, .06, R.y + .05));
          outgoingLight = mix(vec3(.018,.030,.040) + outgoingLight*.25, ref, .12 + .10*faixa + .7*f);
          float h = fract(sin(dot(floor(vCanto*1.7 + .31), vec3(12.99, 78.23, 37.71)))*43758.55);
          if (h > .5) outgoingLight = mix(outgoingLight, mix(vec3(1.05,.62,.25), vec3(.42,.62,.95), step(.94, h))*(.55 + .75*fract(h*17.))*(.8 + .35*smoothstep(0., 1.3, vMundo.y - vCanto.y)), smoothstep(.35 + .4*fract(h*31.), .62 + .38*fract(h*31.), noite)*.92);
        }
        #include <opaque_fragment>`,
        ),
  });
}
