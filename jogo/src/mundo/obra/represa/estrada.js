// A estrada da represa, o túnel na serra, os pátios de carro e a mata em volta.
import { cor } from '../../../grafico/malha.js';
import { K, r, em, luz, placa, arvoreLonge, arbusto, poeCaixa, T } from '../pecas.js';
import { MEIO_FIO } from '../chao.js';
import { suave } from '../../../nucleo/util.js';
import * as R from '../../mapa/represa.js';
import { nuvem } from './ruido.js';
import { linhas, pisado } from './terreno.js';

const { sin, cos, abs, min, max, hypot, PI } = Math;
const { REP, TUNEL, ESTRADA, PISTA, terra, praLonge, antesDoCorte, distanciaDoCorte, tipoNaRepresa } = R;

// ---------------------------------------------------------------- estrada e túnel
/** Fita ao longo da estrada: entre as distâncias a e b do meio (para a direita de quem sai do túnel). */
function fita(a, b, hex, sobe, { de = 0, ate = 1e9, traco = 0, vao = 0, dec = false, topo = 1, m = null } = {}) {
  let s = 0;
  const N = ESTRADA.length;
  for (let i = 1; i < N; i++) {
    const p = ESTRADA[i - 1];
    const q = ESTRADA[i];
    const L = hypot(q[0] - p[0], q[1] - p[1]);
    const s0 = s;
    s += L;
    if (p[0] < TUNEL.x1 - 0.1 || s0 < de || s0 > ate || p[0] > R.PEDRA_VERDE.x0 - 0.5) continue;
    if (traco && s0 % (traco + vao) > traco) continue;
    const t = (k) => {
      const u = ESTRADA[max(0, k - 1)];
      const v = ESTRADA[min(N - 1, k + 1)];
      const l = hypot(v[0] - u[0], v[1] - u[1]) || 1;
      return [(v[0] - u[0]) / l, (v[1] - u[1]) / l];
    };
    const [ax, az] = t(i - 1);
    const [bx, bz] = t(i);
    const P = (c, dx, dz, o) => [c[0] - dz * o, c[2] + sobe, c[1] + dx * o];
    (m ?? (dec ? K.dec : K.obra).em(p[0], p[1])).quad(
      P(p, ax, az, b),
      P(q, bx, bz, b),
      P(q, bx, bz, a),
      P(p, ax, az, a),
      hex,
      topo,
    );
  }
}
export function estrada() {
  fita(-PISTA, PISTA, '#5d5b63', 0.02);
  fita(-PISTA - 1.1, -PISTA, '#a5835c', 0.0);
  fita(PISTA, PISTA + 1.1, '#a5835c', 0.0);
  for (const o of [-PISTA + 0.3, PISTA - 0.42]) fita(o, o + 0.12, '#e9e6de', 0.035, { dec: true });
  for (const o of [-0.19, 0.07]) fita(o, o + 0.12, '#e8b73b', 0.035, { dec: true, ate: 175 });
  fita(-0.06, 0.06, '#e8b73b', 0.035, { dec: true, de: 175, traco: 3, vao: 4 });
  // guarda-corpo do lado do barranco, na descida
  for (let i = 1; i < ESTRADA.length - 1; i++) {
    const [x, z, h] = ESTRADA[i];
    const [x2, z2, h2] = ESTRADA[i + 1];
    if (x < TUNEL.x1 + 2 || h < 1.2) continue;
    const l = hypot(x2 - x, z2 - z) || 1;
    const ox = ((z2 - z) / l) * (PISTA + 0.8);
    const oz = (-(x2 - x) / l) * (PISTA + 0.8);
    const a = [x + ox, z + oz];
    const b = [x2 + ox, z2 + oz];
    const m = em(...a);
    if (terra(a[0] + ox * 0.6, a[1] + oz * 0.6) > h + 0.8) continue;
    m.bloco(a[0], h + 0.35, a[1], 0.1, 0.9, 0.1, '#8b8b90');
    m.quad(
      [a[0], h + 0.45, a[1]],
      [b[0], h2 + 0.45, b[1]],
      [b[0], h2 + 0.76, b[1]],
      [a[0], h + 0.76, a[1]],
      '#b9bcc0',
      0.8,
      1,
    );
    m.quad(
      [b[0], h2 + 0.45, b[1]],
      [a[0], h + 0.45, a[1]],
      [a[0], h + 0.76, a[1]],
      [b[0], h2 + 0.76, b[1]],
      '#b9bcc0',
      0.75,
      0.95,
    );
    poeCaixa(min(a[0], b[0]) - 0.08, max(a[0], b[0]) + 0.08, min(a[1], b[1]) - 0.08, max(a[1], b[1]) + 0.08, h + 0.8);
  }
}
const pisoTunel = (x) => TUNEL.sobe * suave((x - TUNEL.x0) / (TUNEL.x1 - TUNEL.x0));
/** Contorno da boca: parede reta até 3,2 m e arco em cima. [distância do meio, altura] da esquerda para a direita. */
const ARCO = (() => {
  const l = [
    [-TUNEL.meia, 0],
    [-TUNEL.meia, 1.5],
    [-TUNEL.meia, 3.2],
  ];
  for (let k = 1; k < 8; k++) {
    const a = PI - (k / 8) * PI;
    l.push([cos(a) * TUNEL.meia, 3.2 + sin(a) * (TUNEL.alt - 3.2)]);
  }
  return [...l, [TUNEL.meia, 3.2], [TUNEL.meia, 1.5], [TUNEL.meia, 0]];
})();
export function tunel() {
  const { x0, x1, z } = TUNEL;
  const n = 8;
  const CIM = '#a9a499';
  em(x0 - 4, z).quad(
    [REP.x0, 0.02, z + PISTA + 0.2],
    [x0, 0.02, z + PISTA + 0.2],
    [x0, 0.02, z - PISTA - 0.2],
    [REP.x0, 0.02, z - PISTA - 0.2],
    '#5d5b63',
  );
  for (let k = 0; k < n; k++) {
    const a = x0 + ((x1 - x0) * k) / n;
    const b = x0 + ((x1 - x0) * (k + 1)) / n;
    const ya = pisoTunel(a);
    const yb = pisoTunel(b);
    const m = em((a + b) / 2, z);
    for (let i = 1; i < ARCO.length; i++) {
      const [p, h] = ARCO[i - 1];
      const [q, g] = ARCO[i];
      const azul = i === 1 || i === ARCO.length - 1;
      m.quad(
        [a, ya + h, z + p],
        [b, yb + h, z + p],
        [b, yb + g, z + q],
        [a, ya + g, z + q],
        azul ? '#d9d2c4' : CIM,
        azul ? 0.8 : 0.7,
        azul ? 0.95 : 0.62,
      );
    }
    for (const [o0, o1, c, s] of [
      [-PISTA, PISTA, '#504e56', 0.02],
      [-TUNEL.meia, -PISTA, '#bdb3a2', 0.12],
      [PISTA, TUNEL.meia, '#bdb3a2', 0.12],
    ])
      m.quad([a, ya + s, z + o1], [b, yb + s, z + o1], [b, yb + s, z + o0], [a, ya + s, z + o0], c, 0.9);
    for (const [o, d] of [
      [-PISTA, 1],
      [PISTA, -1],
    ])
      m.quad(
        [d > 0 ? b : a, (d > 0 ? yb : ya) - 0.02, z + o],
        [d > 0 ? a : b, (d > 0 ? ya : yb) - 0.02, z + o],
        [d > 0 ? a : b, (d > 0 ? ya : yb) + 0.12, z + o],
        [d > 0 ? b : a, (d > 0 ? yb : ya) + 0.12, z + o],
        MEIO_FIO,
        0.7,
      );
    for (const o of [-0.19, 0.07])
      K.dec
        .em((a + b) / 2, z)
        .quad(
          [a, ya + 0.035, z + o + 0.12],
          [b, yb + 0.035, z + o + 0.12],
          [b, yb + 0.035, z + o],
          [a, ya + 0.035, z + o],
          '#e8b73b',
        );
    const c = (a + b) / 2;
    const yc = pisoTunel(c);
    for (const s of [-1, 1]) m.bloco(c, yc + 5.35, z + s * 3.9, 1.7, 0.1, 0.34, '#fff3c4');
    luz(c, yc + 5, z, '#ffc37a', 11, 1.15, 0.35, true);
    // paredes e teto para corpo e câmera
    for (const s of [-1, 1])
      poeCaixa(a, b, s < 0 ? z - TUNEL.meia - 3 : z + TUNEL.meia, s < 0 ? z - TUNEL.meia : z + TUNEL.meia + 3, yc + 9);
    poeCaixa(a, b, z - TUNEL.meia, z + TUNEL.meia, 60, min(ya, yb) + 5.6);
  }
  K.tetos.push([x0 + 2, x1 - 2, z - TUNEL.meia, z + TUNEL.meia]);
  // bocas: muro de pedra que acompanha o corte do morro
  for (const [x, s] of [
    [x0, -1],
    [x1, 1],
  ]) {
    const y = pisoTunel(x);
    const P = (d, h) => [x + s * 0.02, h, z + d];
    const q = (d0, a0, b0, d1, a1, b1, hex, f = 1) =>
      em(x + s, z).quad(
        ...(s > 0 ? [P(d1, a1), P(d0, a0), P(d0, b0), P(d1, b1)] : [P(d0, a0), P(d1, a1), P(d1, b1), P(d0, b0)]),
        hex,
        f * 0.86,
        f,
      );
    const topo = (d) => max(y + 8.6 - abs(d) * 0.06, antesDoCorte(x - s * 0.5, z + d) + 0.7);
    const chao = (d) => min(y, terra(x + s * 1.2, z + d)) - 0.6;
    const ds = [];
    for (let d = -17; d <= 17.01; d += 1.7) ds.push(d);
    for (const [d] of ARCO) ds.push(d);
    ds.sort((a, b) => a - b);
    const teto = (d) => {
      if (abs(d) >= TUNEL.meia) return null;
      for (let i = 1; i < ARCO.length; i++) {
        const [p, h] = ARCO[i - 1];
        const [e, g] = ARCO[i];
        if (e - p > 1e-6 && d >= p - 1e-6 && d <= e + 1e-6) return y + h + ((g - h) * (d - p)) / (e - p);
      }
      return y + 3.2;
    };
    for (let i = 1; i < ds.length; i++) {
      const d0 = ds[i - 1];
      const d1 = ds[i];
      if (d1 - d0 < 1e-4) continue;
      const meio = (d0 + d1) / 2;
      const vao = abs(meio) < TUNEL.meia;
      q(
        d0,
        vao ? (teto(d0) ?? y + 3.2) : chao(d0),
        topo(d0),
        d1,
        vao ? (teto(d1) ?? y + 3.2) : chao(d1),
        topo(d1),
        '#c9b897',
      );
      em(x, z).quad(
        ...(s > 0
          ? [
              [x + 0.5, topo(d1), z + d1],
              [x + 0.5, topo(d0), z + d0],
              [x + 0.5, topo(d0) + 0.35, z + d0],
              [x + 0.5, topo(d1) + 0.35, z + d1],
            ]
          : [
              [x - 0.5, topo(d0), z + d0],
              [x - 0.5, topo(d1), z + d1],
              [x - 0.5, topo(d1) + 0.35, z + d1],
              [x - 0.5, topo(d0) + 0.35, z + d0],
            ]),
        '#d9d2c4',
      );
      em(x, z).quad(
        ...(s > 0
          ? [
              [x + 0.5, topo(d1) + 0.35, z + d1],
              [x + 0.5, topo(d0) + 0.35, z + d0],
              [x - 2.2, topo(d0) + 0.35, z + d0],
              [x - 2.2, topo(d1) + 0.35, z + d1],
            ]
          : [
              [x - 0.5, topo(d0) + 0.35, z + d0],
              [x - 0.5, topo(d1) + 0.35, z + d1],
              [x + 2.2, topo(d1) + 0.35, z + d1],
              [x + 2.2, topo(d0) + 0.35, z + d0],
            ]),
        '#d9d2c4',
        0.95,
      );
    }
    for (let i = 1; i < ARCO.length; i++) {
      const [p, h] = ARCO[i - 1];
      const [e, g] = ARCO[i];
      const L = 1.16;
      const A = [x + s * 0.12, y + h, z + p];
      const B = [x + s * 0.12, y + g, z + e];
      const C = [x + s * 0.12, y + (g > 3.1 ? 3.2 + (g - 3.2) * L + 0.25 : g), z + e * 1.09];
      const D = [x + s * 0.12, y + (h > 3.1 ? 3.2 + (h - 3.2) * L + 0.25 : h), z + p * 1.09];
      em(x + s, z).quad(...(s > 0 ? [A, B, C, D].reverse() : [A, B, C, D]), '#e6dcc6');
    }
    for (const e of [-1, 1])
      poeCaixa(x - 0.6, x + 0.6, e < 0 ? z - 17 : z + TUNEL.meia, e < 0 ? z - TUNEL.meia : z + 17, y + 9);
    placa(
      {
        texto: 'TÚNEL DO TUCANO',
        sub: s < 0 ? 'REPRESA · CÂNION · BOIA BAR' : 'VILA MARACUJÁ · PRAIA',
        fundo: '#1f5a3c',
        tinta: '#ffffff',
        borda: '#ffffff',
      },
      x + s * 0.16,
      y + 8.05,
      z,
      8.4,
      1.5,
      s > 0 ? PI / 2 : -PI / 2,
    );
  }
}

// ---------------------------------------------------------------- pátios planos
const CORES = { [T.CALCADA]: '#cbbfa9', [T.CALCADAO]: '#e6dcc6', [T.PARALELO]: '#978e82', [T.GRAMA]: '#7db04c' };
const SOBE = { [T.CALCADA]: 0.14, [T.CALCADAO]: 0.14, [T.GRAMA]: 0.14, [T.PARALELO]: 0.02 };
export function patios() {
  const L = R.RETALHOS;
  L.forEach(([t, x0, x1, z0, z1], i) => {
    const xs = [x0, x1];
    const zs = [z0, z1];
    for (const [, a, b, c, d] of L) {
      for (const v of [a, b]) if (v > x0 && v < x1) xs.push(v);
      for (const v of [c, d]) if (v > z0 && v < z1) zs.push(v);
    }
    const X = linhas(
      [...new Set(xs)].sort((a, b) => a - b),
      () => 11,
    );
    const Z = linhas(
      [...new Set(zs)].sort((a, b) => a - b),
      () => 11,
    );
    const y = SOBE[t];
    for (let j = 1; j < Z.length; j++)
      for (let k = 1; k < X.length; k++) {
        const a = X[k - 1];
        const b = X[k];
        const c = Z[j - 1];
        const d = Z[j];
        const cx = (a + b) / 2;
        const cz = (c + d) / 2;
        if (
          tipoNaRepresa(cx, cz) !== t ||
          L.findLastIndex(([, p, q, u, v]) => cx > p && cx < q && cz > u && cz < v) !== i
        )
          continue;
        const m = em(cx, cz);
        const h = cor(CORES[t]);
        const v = [
          [a, d],
          [b, d],
          [b, c],
          [a, c],
        ].map(([x, z]) => m.vert(x, y, z, 0, 1, 0, h, 0.93 + 0.14 * nuvem(x * 0.13, z * 0.13, 9)));
        m.face(v[1], v[2], v[0]);
        m.face(v[2], v[3], v[0]);
        for (const [p, q, vx, vz] of [
          [[a, d], [b, d], cx, d + 0.3],
          [[b, c], [a, c], cx, c - 0.3],
          [[b, d], [b, c], b + 0.3, cz],
          [[a, c], [a, d], a - 0.3, cz],
        ]) {
          const viz = tipoNaRepresa(vx, vz);
          const e = viz === T.DECK ? 0 : (SOBE[viz] ?? terra(vx, vz));
          if (y - e < 0.05) continue;
          m.quad(
            [p[0], min(e, 0) - 0.4, p[1]],
            [q[0], min(e, 0) - 0.4, q[1]],
            [q[0], y, q[1]],
            [p[0], y, p[1]],
            t === T.GRAMA ? '#a5835c' : MEIO_FIO,
            0.75,
            1,
          );
        }
      }
  });
}

/** Mata da serra: fecha a encosta do lado da vila e some aos poucos em cima da chapada. */
export function mata() {
  const poe = (n, x0, x1, z0, z1, s0, s1, chance = 1) => {
    for (let k = 0; k < n; k++) {
      const x = r.entre(x0, x1);
      const z = r.entre(z0, z1);
      if (
        tipoNaRepresa(x, z) !== T.MATO ||
        pisado(x, z) ||
        (abs(z - TUNEL.z) < 15 && x < TUNEL.x0 + 5) ||
        (abs(z - TUNEL.z) < 13 && x > TUNEL.x1 - 4 && x < 512) ||
        praLonge(x, z) < 3 ||
        distanciaDoCorte(x, z) < 3.4 ||
        nuvem(x * 0.05, z * 0.05, 8) > chance
      )
        continue;
      const h = terra(x, z);
      const s = r.entre(s0, s1);
      if (hypot(x - 520, z + 20) < 22 || h < -0.5 || (x > 524 && x < 584 && z < 36) || (x < 540 && z < -62)) continue;
      arvoreLonge(x, z, h, s);
      if (h < 6) poeCaixa(x - 0.3, x + 0.3, z - 0.3, z + 0.3, h + 4).fina = true;
      if (r.chance(0.35))
        arbusto(
          x + r.entre(-3, 3),
          z + r.entre(-3, 3),
          undefined,
          r.entre(0.8, 1.7),
          r.item(['#4f7a38', '#5f8a3c', '#7a9a48']),
        );
    }
  };
  poe(250, 416, 452, -285, 120, 1.1, 2.2);
  poe(90, 452, 500, -285, 70, 1.2, 2.2);
  poe(120, 480, 980, 84, 118, 1, 2);
  poe(60, 974, 1030, -120, 100, 1.2, 2.3);
  poe(40, 545, 740, 48, 80, 0.9, 1.6);
  poe(26, 497, 545, 0, 82, 0.8, 1.5);
}
