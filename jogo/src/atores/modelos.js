// Modelos de veículos, todos originais, montados com o construtor de malhas.
// Frente aponta para +z e o chão é y = 0. As formas curvas saem de "cascos":
// uma fila de seções arredondadas ligadas com normal lisa, como balsa de aeromodelo.
import { Malha, cor } from '../mundo/malha.js';
import { material, TX, BORRACHA, CROMADO } from '../mundo/texturas.js';

const PNEU = '#26242a',
  VIDRO = '#1c2c36',
  CROMO = '#c9ccd1',
  PRETO = '#2b2a30',
  FAROL = '#fff6d8',
  LANTERNA = '#d7312f',
  PLACA = '#e9e9ea',
  ARO = '#a9adb5',
  FUNDO = '#121116',
  BANCO = '#1f1e23',
  MOTOR = '#6d6f78';
material(
  BORRACHA,
  PNEU,
  PRETO,
  FUNDO,
  BANCO,
  '#3b3a40',
  '#35323a',
  '#454149',
  '#222127',
  '#4b4650',
  '#8a8278',
  '#b8793f',
  '#3c3a42',
);
material(CROMADO, CROMO, ARO, MOTOR, '#5a5a62', '#54545c');
material(TX.VIDRO, VIDRO, FAROL, LANTERNA);

// ---------------------------------------------------------------- casco
const sinal = Math.sign,
  pot = (v, e) => sinal(v) * Math.abs(v) ** e;
/** Meia largura do casco numa altura y de uma seção. */
const meia = (e, y) => {
  const t = Math.min(1, Math.abs((y - (e.y0 + e.y1) / 2) / ((e.y1 - e.y0) / 2)));
  return e.w * (1 - t ** e.n) ** (1 / e.n) * (e.afina ? e.afina(y) : 1);
};
const mistura = (a, b, t) => a + (b - a) * t;
function secao(est, z) {
  let i = 1;
  while (i < est.length - 1 && est[i].z < z) i++;
  const a = est[i - 1],
    b = est[i],
    t = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z || 1)));
  return {
    z,
    w: mistura(a.w, b.w, t),
    y0: mistura(a.y0, b.y0, t),
    y1: mistura(a.y1, b.y1, t),
    n: a.n ?? 4,
    afina: a.afina,
  };
}
/** est: [{ z, w, y0, y1, n, afina }] de trás para a frente. K = pontos por seção. */
function casco(m, est, hex, { K = 20, tampas = true, cx = 0 } = {}) {
  const k = cor(hex),
    P = est.map((e) => {
      const n = (e.n ??= 4),
        cy = (e.y0 + e.y1) / 2,
        hy = (e.y1 - e.y0) / 2;
      return Array.from({ length: K }, (_, i) => {
        const a = ((i + 0.5) / K) * Math.PI * 2,
          y = cy + hy * pot(Math.sin(a), 2 / n);
        return [cx + e.w * pot(Math.cos(a), 2 / n) * (e.afina ? e.afina(y) : 1), y, e.z];
      });
    });
  const N = P.map((s, i) =>
    s.map((_, j) => {
      const a = P[Math.max(0, i - 1)][j],
        b = P[Math.min(P.length - 1, i + 1)][j],
        c = s[(j + K - 1) % K],
        d = s[(j + 1) % K];
      const u = [d[0] - c[0], d[1] - c[1], d[2] - c[2]],
        v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(...n) || 1;
      return n.map((q) => q / l);
    }),
  );
  const base = P.map((s, i) => s.map((p, j) => m.vert(...p, ...N[i][j], k)));
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < K; j++) {
      const q = (j + 1) % K,
        a = base[i][j],
        b = base[i][q],
        c = base[i + 1][q],
        d = base[i + 1][j];
      m.face(a, b, c);
      m.face(a, c, d);
    }
  if (tampas)
    for (const [s, nz] of [
      [P[0], -1],
      [P[P.length - 1], 1],
    ]) {
      const v = s.map((p) => m.vert(...p, 0, 0, nz, k));
      for (let j = 1; j < K - 1; j++) nz > 0 ? m.face(v[0], v[j], v[j + 1]) : m.face(v[0], v[j + 1], v[j]);
    }
  return est;
}
/** Tira colada na lateral do casco, dos dois lados: [z,y] embaixo-trás, embaixo-frente, cima-frente, cima-trás. */
function tira(m, est, [a, b, c, d], hex, { fora = 0.008, partes = 4, lados = [1, -1] } = {}) {
  const P = (s, u, v) => {
    const z = mistura(mistura(a[0], b[0], u), mistura(d[0], c[0], u), v),
      y = mistura(mistura(a[1], b[1], u), mistura(d[1], c[1], u), v);
    return [s * (meia(secao(est, z), y) + fora), y, z];
  };
  for (const s of lados)
    for (let i = 0; i < partes; i++)
      for (let j = 0; j < 2; j++) {
        const v0 = i / partes,
          v1 = (i + 1) / partes,
          u0 = j / 2,
          u1 = (j + 1) / 2;
        s > 0
          ? m.quad(P(s, u1, v0), P(s, u0, v0), P(s, u0, v1), P(s, u1, v1), hex)
          : m.quad(P(s, u0, v0), P(s, u1, v0), P(s, u1, v1), P(s, u0, v1), hex);
      }
}

// ---------------------------------------------------------------- rodas
export function roda(m, x, y, z, r, larg, lados = 16) {
  const e = larg * 0.22,
    h = larg / 2;
  m.cil(x - h, y, z, r * 0.9, r, e, lados, PNEU, { eixo: 'x', tampas: false });
  m.cil(x - h + e, y, z, r, r, larg - 2 * e, lados, PNEU, { eixo: 'x', tampas: false });
  m.cil(x + h - e, y, z, r, r * 0.9, e, lados, PNEU, { eixo: 'x', tampas: false });
  for (const s of [-1, 1]) {
    const X = x + s * (h + 0.004),
      F = (ps, hex) => m.quad(...(s > 0 ? ps : ps.reverse()), hex),
      ponto = (a, q, o = 0) => [X + s * o, y + Math.sin(a) * q, z - Math.cos(a) * q];
    for (let k = 0; k < lados; k++) {
      const a = (k / lados) * 6.2832,
        b = ((k + 1) / lados) * 6.2832;
      F([ponto(a, r * 0.5), ponto(b, r * 0.5), ponto(b, r * 0.66, 0.004), ponto(a, r * 0.66, 0.004)].reverse(), ARO);
      F(
        [
          ponto(a, r * 0.66, -0.002),
          ponto(b, r * 0.66, -0.002),
          ponto(b, r * 0.91, -0.004),
          ponto(a, r * 0.91, -0.004),
        ].reverse(),
        PNEU,
      );
      m.tri(
        ...(s > 0
          ? [ponto(0, 0), ponto(a, r * 0.52), ponto(b, r * 0.52)]
          : [ponto(0, 0), ponto(b, r * 0.52), ponto(a, r * 0.52)]),
        FUNDO,
      );
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 6.2832 + 0.3,
        g = 0.3;
      F(
        [
          ponto(a - g * 1.4, r * 0.12, 0.012),
          ponto(a + g * 1.4, r * 0.12, 0.012),
          ponto(a + g * 0.5, r * 0.56, 0.006),
          ponto(a - g * 0.5, r * 0.56, 0.006),
        ].reverse(),
        ARO,
      );
    }
  }
}
function raios(m, r, cor) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI,
      c = Math.cos(a) * r,
      s = Math.sin(a) * r,
      e = 0.024;
    for (const x of [-0.05, 0.05]) {
      const p = [
        [x, -s - (e * c) / r, -c + (e * s) / r],
        [x, s - (e * c) / r, c + (e * s) / r],
        [x, s + (e * c) / r, c - (e * s) / r],
        [x, -s + (e * c) / r, -c - (e * s) / r],
      ];
      m.quad(...(x > 0 ? p : [...p].reverse()), cor);
      m.quad(...(x > 0 ? [...p].reverse() : p), cor);
    }
  }
}

// ---------------------------------------------------------------- carros
export const CARROS = {
  hatch: { c: 3.7, w: 0.82, h: 1.45, cab: [-1.72, 0.92, -1.28, 0.05], capo: 0.93, eixos: [-1.18, 1.18] },
  seda: { c: 4.2, w: 0.84, h: 1.41, cab: [-1.5, 1.0, -0.8, 0.12], capo: 0.92, eixos: [-1.3, 1.32] },
  picape: { c: 4.4, w: 0.87, h: 1.6, cab: [-0.42, 1.2, -0.28, 0.4], capo: 1.02, eixos: [-1.4, 1.4], cacamba: true },
  suv: {
    c: 4.55,
    w: 0.93,
    h: 1.76,
    cab: [-2.1, 1.06, -1.9, 0.38],
    capo: 1.13,
    eixos: [-1.4, 1.43],
    rr: 0.36,
    chao: 0.08,
    barras: true,
  },
  esportivo: {
    c: 4.35,
    w: 0.95,
    h: 1.19,
    cab: [-1.62, 0.98, -0.62, 0.06],
    capo: 0.83,
    eixos: [-1.32, 1.38],
    rr: 0.33,
    chao: -0.05,
    asa: true,
  },
};

/** Carroceria sem rodas, para quem precisa girá-las (carro do jogador). */
export function carroceria(m, tipo, pintura, { faixa, sirene, rack, simples } = {}) {
  const Q = simples ? 14 : 22;
  const d = CARROS[tipo],
    b = d.c / 2,
    w = d.w,
    C = d.capo,
    [za, zb, ta, tb] = d.cab,
    G = d.chao ?? 0,
    R = d.rr ?? 0.3;
  const corpo = casco(
    m,
    [
      { z: -b, w: w * 0.84, y0: 0.42, y1: C - 0.13, n: 4.5 },
      { z: -b + 0.05, w: w * 0.93, y0: 0.32, y1: C - 0.05 },
      { z: -b + 0.2, w: w * 0.985, y0: 0.25, y1: C - 0.005 },
      { z: -b + 0.6, w, y0: 0.23, y1: C + 0.005 },
      { z: 0, w: w * 1.005, y0: 0.22, y1: C + 0.01 },
      { z: zb - 0.1, w, y0: 0.22, y1: C + 0.005 },
      { z: b - 0.62, w: w * 0.99, y0: 0.23, y1: C - 0.06 },
      { z: b - 0.26, w: w * 0.965, y0: 0.25, y1: C - 0.13 },
      { z: b - 0.07, w: w * 0.9, y0: 0.3, y1: C - 0.21 },
      { z: b, w: w * 0.8, y0: 0.38, y1: C - 0.29 },
    ].map((e) => ({ n: 4.5, ...e, y0: e.y0 + G })),
    pintura,
    { K: Q },
  );
  // cabine: vidro inteiriço; teto e colunas por cima, na cor do carro
  const afina = (y) => 1 - 0.2 * Math.max(0, Math.min(1, (y - C) / (d.h - C))),
    teto = (z) => {
      const f = z > tb ? (zb - z) / (zb - tb) : z < ta ? (z - za) / (ta - za) : 1;
      return mistura(C - 0.02, d.h, Math.min(1, f));
    };
  const zs = [
    za,
    mistura(za, ta, 0.5),
    ta - 0.04,
    ta + 0.1,
    (ta + tb) / 2,
    tb - 0.1,
    tb + 0.05,
    mistura(tb, zb, 0.35),
    mistura(tb, zb, 0.7),
    zb,
  ];
  const cab = casco(
    m,
    zs.map((z) => ({ z, w: w * 0.93, y0: C - 0.2, y1: teto(z), n: 6, afina })),
    VIDRO,
    { K: Q },
  );
  casco(
    m,
    [
      [ta - 0.07, 0.915, 0.008],
      [ta + 0.05, 0.94, 0.014],
      [(ta + tb) / 2, 0.945, 0.034],
      [tb - 0.06, 0.94, 0.014],
      [tb + 0.09, 0.915, 0.008],
    ].map(([z, k, q]) => ({ z, w: w * k, y0: teto(z) - 0.075, y1: teto(z) + q, n: 5, afina })),
    pintura,
    { K: simples ? 12 : 18 },
  );
  const col = (z0, z1, l0, l1 = l0) =>
    tira(
      m,
      cab,
      [
        [z0 - l0, C - 0.03],
        [z0 + l0, C - 0.03],
        [z1 + l1, d.h - 0.06],
        [z1 - l1, d.h - 0.06],
      ],
      pintura,
      { fora: 0.012, partes: 5 },
    );
  col(zb - 0.17, tb - 0.03, 0.045, 0.04); // coluna do para-brisa
  if (d.cacamba) col(za + 0.09, ta + 0.07, 0.07);
  else {
    col(za + 0.16, ta + 0.06, 0.15, 0.07);
    col((za + zb) / 2 - 0.12, (za + zb) / 2 - 0.16, 0.035);
  }
  // portas, maçanetas, soleira
  const xis = (z, y) => meia(secao(corpo, z), y),
    risco = (z, y0 = 0.34, y1 = C - 0.06) =>
      tira(
        m,
        corpo,
        [
          [z - 0.007, y0],
          [z + 0.007, y0],
          [z + 0.007, y1],
          [z - 0.007, y1],
        ],
        FUNDO,
        { fora: 0.003 },
      );
  const meio = (za + zb) / 2 - 0.12;
  risco(zb - 0.28);
  risco(meio);
  if (tipo === 'seda' || tipo === 'suv') risco(za + 0.42, 0.6);
  for (const s of [1, -1]) {
    const zm = meio + 0.13;
    m.bloco(s * (xis(zm, C - 0.17) + 0.008), C - 0.17, zm, 0.02, 0.025, 0.13, CROMO);
  }
  tira(
    m,
    corpo,
    [
      [d.eixos[0] + R + 0.06, 0.25 + G],
      [d.eixos[1] - R - 0.06, 0.25 + G],
      [d.eixos[1] - R - 0.06, 0.34 + G],
      [d.eixos[0] + R + 0.06, 0.34 + G],
    ],
    PRETO,
    { fora: 0.012, partes: 2 },
  );
  if (faixa) {
    tira(
      m,
      corpo,
      [
        [-b + 0.12, 0.5],
        [b - 0.2, 0.5],
        [b - 0.2, 0.64],
        [-b + 0.12, 0.64],
      ],
      faixa,
      { fora: 0.006 },
    );
    tira(
      m,
      corpo,
      [
        [-0.5, 0.68],
        [0.55, 0.68],
        [0.4, C - 0.09],
        [-0.65, C - 0.09],
      ],
      '#e8b73b',
      { fora: 0.006 },
    );
  }
  // caixas de roda
  for (const z of d.eixos) {
    m.cil(-w - 0.004, R, z, R + 0.055, R + 0.055, w * 2 + 0.008, 20, FUNDO, { eixo: 'x' });
    for (const s of [1, -1])
      for (let k = 0; k < 12; k++) {
        const a = -0.12 + (k / 12) * 3.38,
          a2 = -0.12 + ((k + 1) / 12) * 3.38,
          p = (q, r, o) => [s * (w + o), R + Math.sin(q) * r, z + s * Math.cos(q) * -r],
          r0 = R + 0.05,
          r1 = R + 0.1;
        m.quad(
          ...[p(a, r0, 0.024), p(a2, r0, 0.024), p(a2, r1, 0.008), p(a, r1, 0.008)].reverse(),
          d.cacamba || d.barras ? PRETO : pintura,
          0.92,
        );
      }
  }
  // para-choques, grade, faróis, lanternas, placas
  for (const s of [1, -1])
    casco(
      m,
      (s > 0
        ? [
            [0.24, 0.975],
            [0.06, 0.945],
            [-0.035, 0.84],
          ]
        : [
            [-0.05, 0.86],
            [0.03, 0.95],
            [0.22, 0.99],
          ]
      ).map(([o, k]) => ({ z: s > 0 ? b - o : -b + o, w: w * k + 0.012, y0: 0.24 + G, y1: 0.43 + G, n: 5 })),
      tipo === 'hatch' || d.cacamba || d.barras ? PRETO : pintura,
      { K: 16 },
    );
  const yf = C - 0.33;
  m.bloco(0, yf, b - 0.005, w * 0.95, 0.085, 0.05, FUNDO);
  m.bloco(0, yf, b + 0.018, w * 0.9, 0.014, 0.012, CROMO);
  for (const s of [1, -1]) {
    m.bolota(s * w * 0.68, yf + 0.03, b - 0.075, 0.155, 0.072, 0.1, FAROL, { det: 1, irreg: 0, sombra: 0 });
    m.bolota(s * w * 0.74, C - 0.2, -b + 0.05, 0.1, 0.115, 0.075, LANTERNA, { det: 1, irreg: 0, sombra: 0.1 });
    m.bolota(s * (w * 0.96 + 0.08), C + 0.06, zb - 0.32, 0.075, 0.062, 0.05, pintura, {
      det: 1,
      irreg: 0,
      sombra: 0.2,
    });
  }
  for (const s of [1, -1]) {
    const z = s * (b + 0.042),
      q = [
        [-0.2, 0.3 + G, z],
        [0.2, 0.3 + G, z],
        [0.2, 0.41 + G, z],
        [-0.2, 0.41 + G, z],
      ];
    m.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), PLACA);
  }
  if (d.cacamba) {
    m.caixa(-w * 0.84, C - 0.4, -b + 0.12, w * 0.84, C + 0.016, -0.5, '#3b3a40');
    for (const s of [-1, 1]) m.bloco(s * w * 0.9, C + 0.03, -b / 2 - 0.2, 0.12, 0.09, b - 0.55, pintura);
    m.bloco(0, C + 0.03, -b + 0.1, w * 1.75, 0.09, 0.09, pintura);
    m.bloco(0, C + 0.2, -0.52, w * 1.55, 0.05, 0.05, PRETO);
    for (const s of [-1, 1]) m.bloco(s * w * 0.72, C + 0.1, -0.52, 0.05, 0.22, 0.05, PRETO);
  }
  if (d.barras)
    for (const s of [1, -1]) {
      m.bloco(s * w * 0.66, d.h + 0.05, (ta + tb) / 2, 0.035, 0.035, tb - ta - 0.2, CROMO);
      for (const z of [ta + 0.12, tb - 0.12]) m.bloco(s * w * 0.66, d.h + 0.02, z, 0.035, 0.06, 0.06, PRETO);
    }
  if (d.asa) {
    for (const s of [1, -1]) {
      m.bloco(s * w * 0.62, C + 0.09, -b + 0.24, 0.035, 0.18, 0.12, PRETO);
      tira(
        m,
        corpo,
        [
          [-0.95, 0.42],
          [-0.35, 0.46],
          [-0.5, 0.62],
          [-0.95, 0.66],
        ],
        FUNDO,
        { fora: 0.006, partes: 2 },
      );
    }
    casco(
      m,
      [
        [-0.02, 0.9],
        [0.06, 1],
        [0.24, 0.96],
      ].map(([o, k]) => ({
        z: -b + 0.12 + o,
        w: w * 0.86 * k,
        y0: C + 0.17,
        y1: C + 0.2 + (o > 0.1 ? -0.012 : 0.012),
        n: 4,
      })),
      pintura,
      { K: 12 },
    );
    for (const s of [0.3, -0.3]) m.cil(s, 0.27, -b - 0.075, 0.05, 0.055, 0.12, 12, CROMO, { eixo: 'z' });
    m.quad(
      [-0.09, C - 0.02, b - 0.42],
      [0.09, C - 0.02, b - 0.42],
      [0.13, C + 0.017, 1.0],
      [-0.13, C + 0.017, 1.0],
      '#f4f0e6',
    );
  }
  if (rack) {
    for (const z of [ta + 0.2, tb - 0.15]) m.bloco(0, d.h + 0.06, z, w * 1.4, 0.035, 0.05, PRETO);
    m.bloco(0.1, d.h + 0.18, (ta + tb) / 2, w, 0.2, 0.7, '#b8793f');
  }
  if (sirene) {
    m.bloco(0, d.h + 0.03, -0.4, 1.0, 0.04, 0.26, PRETO);
    for (const [s, h] of [
      [-1, '#e23b3b'],
      [1, '#2f6de0'],
    ])
      m.bloco(s * 0.25, d.h + 0.1, -0.4, 0.44, 0.1, 0.2, h);
  }
}
export function rodasCarro(m, tipo, lados = 12) {
  const d = CARROS[tipo],
    R = d.rr ?? 0.3;
  for (const z of d.eixos) for (const s of [-1, 1]) roda(m, s * (d.w - 0.07), R, z, R, 0.2, lados);
}
export function carroInteiro(m, tipo, pintura, op) {
  carroceria(m, tipo, pintura, op);
  rodasCarro(m, tipo, op?.simples ? 9 : 12);
}

/** Painel e volante: só aparecem em primeira pessoa. */
export function painel(m, tipo, pintura) {
  const d = CARROS[tipo],
    z = d.cab[1] - 0.22,
    w = d.w * 0.86;
  m.caixa(-w, d.capo - 0.35, z - 0.12, w, d.capo + 0.0, z + 0.34, '#35323a', { topo: '#454149' });
  m.bloco(0.36, d.capo - 0.02, z - 0.02, 0.4, 0.1, 0.2, '#222127');
  for (const s of [-1, 1]) {
    const a = [s * w * 1.0, d.capo, z + 0.3],
      b = [s * d.w * 0.74, d.h, d.cab[3] + 0.05],
      e = 0.05;
    m.quad(
      [a[0] - e, a[1], a[2]],
      [a[0] + e, a[1], a[2]],
      [b[0] + e, b[1], b[2]],
      [b[0] - e, b[1], b[2]],
      pintura,
      0.7,
    );
    m.quad(
      [a[0] + e, a[1], a[2]],
      [a[0] - e, a[1], a[2]],
      [b[0] - e, b[1], b[2]],
      [b[0] + e, b[1], b[2]],
      pintura,
      0.55,
    );
    m.caixa(s * w - 0.05, d.capo - 0.5, -0.9, s * w + 0.05, d.capo + 0.02, z, '#4b4650');
  }
  m.quad(
    [-w, d.h - 0.095, d.cab[3] + 0.06],
    [w, d.h - 0.095, d.cab[3] + 0.06],
    [w, d.h - 0.095, -0.9],
    [-w, d.h - 0.095, -0.9].map((v) => v),
    '#8a8278',
    0.6,
  );
  m.quad(
    [-w, d.h - 0.095, -0.9],
    [w, d.h - 0.095, -0.9],
    [w, d.h - 0.095, d.cab[3] + 0.06],
    [-w, d.h - 0.095, d.cab[3] + 0.06],
    '#8a8278',
    0.6,
  );
}
export function volante(m) {
  const R = 0.185,
    r = 0.017,
    N = 22,
    L = 8,
    k = cor(BANCO),
    base = m.v;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= L; j++) {
      const a = (i / N) * 6.2832,
        b = (j / L) * 6.2832,
        n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
      m.vert(Math.cos(a) * R + n[0] * r, Math.sin(a) * R + n[1] * r, n[2] * r, ...n, k);
    }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < L; j++) {
      const q = base + i * (L + 1) + j,
        w = q + L + 1;
      m.face(q, w, w + 1);
      m.face(q, w + 1, q + 1);
    }
  m.bloco(0, 0, 0.012, 0.34, 0.04, 0.02, BANCO);
  m.bloco(0, -0.09, 0.012, 0.04, 0.17, 0.02, BANCO);
  m.cil(0, 0, 0, 0.055, 0.055, 0.025, 14, '#3b3a40', { eixo: 'z' });
}

export function onibus(m, pintura, faixa) {
  const c = 4.4,
    w = 1.2,
    S = (z, k, y0, y1) => ({ z, w: w * k, y0, y1, n: 9 });
  const e = casco(
    m,
    [
      S(-c, 0.93, 0.55, 2.8),
      S(-c + 0.12, 0.985, 0.42, 2.93),
      S(-c + 0.5, 1, 0.4, 2.97),
      S(0, 1, 0.4, 2.98),
      S(c - 0.5, 1, 0.4, 2.97),
      S(c - 0.14, 0.985, 0.42, 2.92),
      S(c, 0.92, 0.55, 2.76),
    ],
    pintura,
    { K: 28 },
  );
  const T = (z0, z1, y0, y1, hex, o = 0.01, lados) =>
    tira(
      m,
      e,
      [
        [z0, y0],
        [z1, y0],
        [z1, y1],
        [z0, y1],
      ],
      hex,
      { fora: o, partes: 2, lados },
    );
  T(-c + 0.16, c - 0.18, 0.92, 1.28, faixa);
  T(-c + 0.16, c - 0.18, 1.3, 1.36, '#ffc629', 0.01);
  T(-c + 0.25, c - 0.3, 1.5, 2.42, FUNDO, 0.008);
  for (let k = 0; k < 7; k++) T(-c + 0.32 + k * 1.14, -c + 1.4 + k * 1.14, 1.54, 2.38, VIDRO, 0.016);
  for (const z of [2.95, -0.9]) {
    T(z, z + 0.95, 0.5, 2.44, FUNDO, 0.02, [-1]);
    T(z + 0.05, z + 0.45, 0.62, 2.36, VIDRO, 0.028, [-1]);
    T(z + 0.5, z + 0.9, 0.62, 2.36, VIDRO, 0.028, [-1]);
  }
  m.quad([-1.04, 1.32, c + 0.012], [1.04, 1.32, c + 0.012], [1.02, 2.4, c + 0.012], [-1.02, 2.4, c + 0.012], VIDRO);
  m.quad(
    [-0.85, 2.46, c + 0.012],
    [0.85, 2.46, c + 0.012],
    [0.85, 2.72, c + 0.012],
    [-0.85, 2.72, c + 0.012],
    '#ffb52e',
  );
  m.quad([0.9, 1.6, -c - 0.012], [-0.9, 1.6, -c - 0.012], [-0.9, 2.4, -c - 0.012], [0.9, 2.4, -c - 0.012], VIDRO);
  for (const s of [-1, 1]) {
    m.bolota(s * 0.82, 0.9, c - 0.02, 0.2, 0.12, 0.06, FAROL, { irreg: 0, sombra: 0 });
    m.bolota(s * 0.92, 1.05, -c + 0.01, 0.1, 0.2, 0.05, LANTERNA, { irreg: 0, sombra: 0 });
    m.bloco(s * 1.36, 2.1, c - 0.1, 0.12, 0.34, 0.08, PRETO);
    m.bloco(s * 1.24, 2.3, c - 0.1, 0.2, 0.03, 0.03, PRETO);
    casco(
      m,
      [
        [-0.1, 0.9],
        [0.05, 0.96],
        [0.2, 0.995],
      ]
        .map(([o, k]) => ({ z: s > 0 ? c - o : -c + o, w: w * k + 0.02, y0: 0.36, y1: 0.66, n: 6 }))
        .sort((a, b) => a.z - b.z),
      PRETO,
      { K: 16 },
    );
  }
  for (const z of [-2.7, 2.7]) {
    m.cil(-w - 0.006, 0.46, z, 0.54, 0.54, w * 2 + 0.012, 20, FUNDO, { eixo: 'x' });
    for (const x of [-1, 1]) roda(m, x * 1.07, 0.46, z, 0.46, 0.3);
  }
}

// ---------------------------------------------------------------- moto
/** Corpo da moto sem garfo e sem rodas. Origem no meio do entre-eixos. */
export function corpoMoto(m, pintura, { bau } = {}) {
  const S = (z, w, y0, y1, n = 2.6) => ({ z, w, y0, y1, n });
  // motor com aletas
  m.bloco(0, 0.36, -0.02, 0.2, 0.2, 0.36, MOTOR);
  m.cil(-0.13, 0.36, 0.02, 0.1, 0.1, 0.26, 12, '#54545c', { eixo: 'x' });
  m.cil(-0.14, 0.36, 0.02, 0.055, 0.055, 0.28, 10, CROMO, { eixo: 'x' });
  for (let k = 0; k < 5; k++)
    m.bloco(0, 0.48 + k * 0.037, 0.13 + k * 0.012, 0.2 - (k === 4 ? 0.03 : 0), 0.02, 0.2, k % 2 ? '#54545c' : MOTOR);
  // quadro
  const tubo = (x, y0, z0, y1, z1, e, hex) => {
    const dy = y1 - y0,
      dz = z1 - z0,
      l = Math.hypot(dy, dz) || 1,
      a = (-dz / l) * e,
      b = (dy / l) * e;
    m.quad([x + e, y0 - a, z0 - b], [x + e, y1 - a, z1 - b], [x + e, y1 + a, z1 + b], [x + e, y0 + a, z0 + b], hex);
    m.quad([x - e, y0 + a, z0 + b], [x - e, y1 + a, z1 + b], [x - e, y1 - a, z1 - b], [x - e, y0 - a, z0 - b], hex);
    m.quad([x - e, y0 + a, z0 + b], [x + e, y0 + a, z0 + b], [x + e, y1 + a, z1 + b], [x - e, y1 + a, z1 + b], hex);
    m.quad([x + e, y0 - a, z0 - b], [x - e, y0 - a, z0 - b], [x - e, y1 - a, z1 - b], [x + e, y1 - a, z1 - b], hex);
  };
  tubo(0, 0.24, 0.2, 0.9, 0.4, 0.025, PRETO);
  for (const s of [-1, 1]) {
    tubo(s * 0.075, 0.3, -0.24, 0.76, 0.02, 0.018, PRETO);
    tubo(s * 0.08, 0.42, -0.2, 0.72, -0.66, 0.016, PRETO);
    tubo(s * 0.105, 0.31, -0.62, 0.7, -0.52, 0.022, CROMO);
    tubo(s * 0.09, 0.33, -0.18, 0.31, -0.64, 0.022, '#5a5a62');
    m.bloco(s * 0.2, 0.31, 0.02, 0.16, 0.03, 0.06, PNEU);
  }
  // tanque, rabeta, banco, carenagem lateral
  casco(
    m,
    [
      S(-0.13, 0.06, 0.76, 0.86),
      S(-0.06, 0.1, 0.74, 0.92),
      S(0.08, 0.145, 0.73, 0.985),
      S(0.24, 0.155, 0.74, 1.0),
      S(0.36, 0.13, 0.77, 0.975),
      S(0.44, 0.07, 0.82, 0.93),
    ],
    pintura,
    { K: 16 },
  );
  m.cil(0, 0.985, 0.2, 0.035, 0.035, 0.022, 10, CROMO);
  casco(
    m,
    [
      S(-1.0, 0.05, 0.76, 0.84),
      S(-0.9, 0.095, 0.72, 0.86),
      S(-0.6, 0.12, 0.66, 0.82),
      S(-0.25, 0.11, 0.62, 0.79),
      S(-0.08, 0.07, 0.66, 0.78),
    ],
    pintura,
    { K: 16 },
  );
  casco(
    m,
    [
      S(-0.86, 0.09, 0.82, 0.885, 3),
      S(-0.76, 0.125, 0.8, 0.905, 3),
      S(-0.5, 0.135, 0.78, 0.885, 3),
      S(-0.2, 0.12, 0.76, 0.86, 3),
      S(-0.04, 0.075, 0.77, 0.875, 3),
    ],
    BANCO,
    { K: 16 },
  );
  for (const s of [-1, 1]) m.bolota(s * 0.105, 0.6, -0.17, 0.035, 0.1, 0.15, pintura, { irreg: 0, sombra: 0.2 });
  m.bolota(0, 0.79, -1.0, 0.065, 0.035, 0.03, LANTERNA, { irreg: 0, sombra: 0 });
  tubo(0, 0.74, -0.94, 0.5, -1.06, 0.012, PRETO);
  m.quad([0.09, 0.5, -1.075], [-0.09, 0.5, -1.075], [-0.09, 0.62, -1.03], [0.09, 0.62, -1.03], PLACA);
  m.quad([-0.09, 0.5, -1.07], [0.09, 0.5, -1.07], [0.09, 0.62, -1.025], [-0.09, 0.62, -1.025], PRETO);
  // escapamento: curva que desce do motor e ponteira
  tubo(-0.12, 0.5, 0.24, 0.27, 0.14, 0.022, CROMO);
  tubo(-0.12, 0.27, 0.14, 0.27, -0.3, 0.022, CROMO);
  m.cil(-0.165, 0.31, -0.86, 0.045, 0.06, 0.58, 12, CROMO, { eixo: 'z' });
  m.cil(-0.165, 0.31, -0.875, 0.03, 0.03, 0.02, 10, FUNDO, { eixo: 'z' });
  if (bau) {
    m.bloco(0, 0.91, -0.74, 0.3, 0.03, 0.36, PRETO);
    casco(
      m,
      [
        S(-1.06, 0.225, 0.95, 1.36, 8),
        S(-1.03, 0.25, 0.93, 1.385, 8),
        S(-0.56, 0.25, 0.93, 1.385, 8),
        S(-0.53, 0.225, 0.95, 1.36, 8),
      ],
      bau,
      { K: 24 },
    );
    m.bloco(0, 1.27, -0.795, 0.512, 0.018, 0.54, PRETO);
    m.quad([0.17, 1.0, -1.066], [-0.17, 1.0, -1.066], [-0.17, 1.06, -1.066], [0.17, 1.06, -1.066], LANTERNA);
    m.quad([0.17, 1.1, -1.066], [-0.17, 1.1, -1.066], [-0.17, 1.22, -1.066], [0.17, 1.22, -1.066], '#f6efe0');
  }
}
/** Garfo, guidão e farol: giram com a direção. Origem no eixo dianteiro. */
export function garfoMoto(m, pintura) {
  for (const s of [-1, 1]) {
    const p = (y, z) => [s * 0.085, y, z],
      a = p(0, 0),
      b = p(0.7, -0.24),
      viga = (e, hex, t0, t1) => {
        const A = a.map((v, i) => v + (b[i] - v) * t0),
          B = a.map((v, i) => v + (b[i] - v) * t1);
        for (let k = 0; k < 6; k++) {
          const q = (k / 6) * 6.2832,
            r = ((k + 1) / 6) * 6.2832,
            o = (P, t) => [P[0] + Math.cos(t) * e, P[1], P[2] + Math.sin(t) * e];
          m.quad(o(A, r), o(A, q), o(B, q), o(B, r), hex);
        }
      };
    viga(0.032, MOTOR, 0, 0.5);
    viga(0.022, CROMO, 0.5, 1.02);
    m.cil(s * 0.31 - 0.07, 0.77, -0.35, 0.02, 0.02, 0.14, 8, BANCO, { eixo: 'x' });
    m.bloco(s * 0.3, 0.765, -0.29, 0.14, 0.012, 0.014, CROMO);
    m.cil(s * 0.235, 0.77, -0.3, 0.008, 0.008, 0.2, 6, PRETO);
    m.bolota(s * 0.27, 1.0, -0.3, 0.07, 0.045, 0.018, BANCO, { irreg: 0, sombra: 0 });
    m.quad(
      [s * 0.27 + 0.055, 0.97, -0.32],
      [s * 0.27 - 0.055, 0.97, -0.32],
      [s * 0.27 - 0.055, 1.03, -0.32],
      [s * 0.27 + 0.055, 1.03, -0.32],
      CROMO,
    );
  }
  m.cil(-0.25, 0.76, -0.32, 0.013, 0.013, 0.5, 8, CROMO, { eixo: 'x' });
  m.bloco(0, 0.7, -0.24, 0.24, 0.035, 0.07, PRETO);
  m.bloco(0, 0.5, -0.17, 0.24, 0.035, 0.07, PRETO);
  m.cil(0, 0.62, -0.17, 0.05, 0.1, 0.1, 14, pintura, { eixo: 'z' });
  m.cil(0, 0.62, -0.07, 0.105, 0.1, 0.02, 14, CROMO, { eixo: 'z' });
  m.bolota(0, 0.62, -0.055, 0.088, 0.088, 0.03, FAROL, { irreg: 0, sombra: 0 });
  m.cil(0, 0.78, -0.24, 0.05, 0.05, 0.035, 12, PRETO, { topo: PLACA }); // relógio
  // para-lama em arco
  for (let k = 0; k < 7; k++) {
    const A = 0.95 + k * 0.25,
      B = A + 0.25,
      p = (t, x, r = 0.345) => [x, Math.sin(t) * r, Math.cos(t) * r],
      l = 0.07;
    m.quad(p(B, l), p(B, -l), p(A, -l), p(A, l), pintura);
    m.quad(p(A, l), p(A, -l), p(B, -l), p(B, l), PRETO);
    m.quad(p(A, l), p(B, l), p(B, l * 1.15, 0.31), p(A, l * 1.15, 0.31), pintura, 0.9);
    m.quad(p(B, -l), p(A, -l), p(A, -l * 1.15, 0.31), p(B, -l * 1.15, 0.31), pintura, 0.9);
  }
}
export function rodaMoto(m) {
  const L = 18,
    arco = (x0, r0, x1, r1, hex) => m.cil(x0, 0, 0, r0, r1, x1 - x0, L, hex, { eixo: 'x', tampas: false });
  arco(-0.055, 0.262, -0.03, 0.3, PNEU);
  arco(-0.03, 0.3, 0.03, 0.3, PNEU);
  arco(0.03, 0.3, 0.055, 0.262, PNEU);
  arco(-0.012, 0.31, 0.012, 0.31, PNEU);
  for (const s of [-1, 1])
    for (let k = 0; k < L; k++) {
      const a = (k / L) * 6.2832,
        b = ((k + 1) / L) * 6.2832,
        p = (t, r, x) => [s * x, Math.cos(t) * r, Math.sin(t) * r],
        q = (r0, x0, r1, x1, hex) => {
          const f = [p(a, r0, x0), p(b, r0, x0), p(b, r1, x1), p(a, r1, x1)];
          m.quad(...(s > 0 ? f.reverse() : f), hex);
        };
      q(0.205, 0.045, 0.235, 0.05, ARO);
      q(0.235, 0.05, 0.262, 0.055, PNEU);
      q(0.205, 0.02, 0.205, 0.045, ARO);
    }
  raios(m, 0.215, CROMO);
  m.cil(-0.07, 0, 0, 0.04, 0.04, 0.14, 10, MOTOR, { eixo: 'x' });
  m.cil(0.052, 0, 0, 0.105, 0.105, 0.006, 16, CROMO, { eixo: 'x' }); // freio a disco
}
export const MOTO = { eixoT: -0.62, eixoD: 0.66, r: 0.31 };

// ---------------------------------------------------------------- bicicleta
export const BIKE = { eixoT: -0.54, eixoD: 0.55, r: 0.335, pedal: [0, 0.3, -0.05], braco: 0.17 };
const MADEIRA = '#b8793f',
  RIPA = '#a5692f',
  FERRUGEM = '#8a5a45';
material(BORRACHA, RIPA, FERRUGEM);
/** Cano reto entre dois pontos quaisquer. */
function cano(m, a, b, r, hex, L = 7) {
  const w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...w) || 1;
  w.forEach((_, i) => (w[i] /= l));
  const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
    u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]],
    q = Math.hypot(...u);
  u.forEach((_, i) => (u[i] /= q));
  const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]],
    k = cor(hex);
  const n = (g) => [0, 1, 2].map((i) => u[i] * Math.cos(g) + v[i] * Math.sin(g)),
    base = m.v;
  for (let j = 0; j <= L; j++) {
    const d = n((j / L) * 6.2832);
    m.vert(a[0] + d[0] * r, a[1] + d[1] * r, a[2] + d[2] * r, ...d, k);
    m.vert(b[0] + d[0] * r, b[1] + d[1] * r, b[2] + d[2] * r, ...d, k);
  }
  for (let j = 0; j < L; j++) {
    const i = base + j * 2;
    m.face(i, i + 2, i + 3);
    m.face(i, i + 3, i + 1);
  }
}
export function corpoBike(m, pintura) {
  const { eixoT: T, r: R, pedal: P } = BIKE,
    selim = [0, 0.86, -0.27],
    topo = [0, 0.78, -0.235],
    guia = [0, 0.66, 0.375],
    guiaT = [0, 0.8, 0.325];
  cano(m, P, topo, 0.017, pintura, 9);
  cano(m, topo, selim, 0.012, CROMO);
  cano(m, topo, [0, 0.765, 0.337], 0.017, pintura, 9);
  cano(m, P, guia, 0.021, pintura, 9);
  cano(m, guia, guiaT, 0.026, pintura, 9);
  for (const s of [-1, 1]) {
    cano(m, [s * 0.02, P[1], P[2]], [s * 0.06, R, T], 0.011, pintura);
    cano(m, [s * 0.02, 0.76, -0.228], [s * 0.06, R, T], 0.01, pintura);
    cano(m, [s * 0.075, 0.745, -0.86], [s * 0.07, R, T], 0.007, CROMO, 5);
    m.cil(s > 0 ? 0.05 : -0.085, R, T, 0.022, 0.022, 0.035, 8, MOTOR, { eixo: 'x' });
  }
  // remendo de fita no quadro: a Magrela já viu coisa
  cano(m, [0, 0.4, 0.052], [0, 0.45, 0.112], 0.026, '#c9ccd1', 9);
  cano(m, [0, 0.62, -0.166], [0, 0.66, -0.182], 0.019, FERRUGEM, 9);
  casco(
    m,
    [
      { z: -0.4, w: 0.07, y0: 0.87, y1: 0.925, n: 3 },
      { z: -0.34, w: 0.095, y0: 0.86, y1: 0.93, n: 3 },
      { z: -0.24, w: 0.06, y0: 0.865, y1: 0.925, n: 3 },
      { z: -0.11, w: 0.026, y0: 0.875, y1: 0.915, n: 3 },
    ],
    BANCO,
    { K: 14 },
  );
  // coroa, catraca e corrente
  m.cil(-0.045, P[1], P[2], 0.095, 0.095, 0.008, 18, CROMO, { eixo: 'x' });
  m.cil(-0.045, R, T, 0.04, 0.04, 0.01, 12, MOTOR, { eixo: 'x' });
  cano(m, [-0.041, P[1] + 0.09, P[2]], [-0.041, R + 0.037, T], 0.005, PRETO, 4);
  cano(m, [-0.041, P[1] - 0.09, P[2]], [-0.041, R - 0.037, T], 0.005, PRETO, 4);
  // paralama traseiro
  for (let k = 0; k < 8; k++) {
    const A = 1.35 + k * 0.2,
      B = A + 0.2,
      q = R + 0.03,
      p = (t, x) => [x, R + Math.sin(t) * q, T + Math.cos(t) * q],
      l = 0.03;
    m.quad(p(B, l), p(B, -l), p(A, -l), p(A, l), pintura);
    m.quad(p(A, l), p(A, -l), p(B, -l), p(B, l), PRETO);
  }
  m.bolota(0, 0.56, -0.905, 0.03, 0.03, 0.014, LANTERNA, { irreg: 0, sombra: 0 });
  // bagageiro e caixote de feira amarrado
  for (const x of [-0.075, 0, 0.075]) cano(m, [x, 0.745, -0.86], [x, 0.745, -0.3], 0.007, CROMO, 5);
  cano(m, [-0.075, 0.745, -0.86], [0.075, 0.745, -0.86], 0.007, CROMO, 5);
  const c = { x: 0.225, z0: -0.92, z1: -0.46, y: 0.755 };
  m.caixa(-c.x, c.y, c.z0, c.x, c.y + 0.02, c.z1, RIPA, { fundo: true });
  for (let k = 0; k < 3; k++) {
    const y = c.y + 0.035 + k * 0.082,
      h = k % 2 ? MADEIRA : RIPA;
    for (const s of [-1, 1]) m.bloco(s * c.x, y + 0.03, (c.z0 + c.z1) / 2, 0.012, 0.064, c.z1 - c.z0, h);
    for (const z of [c.z0, c.z1]) m.bloco(0, y + 0.03, z, c.x * 2, 0.064, 0.012, h);
  }
  for (const s of [-1, 1])
    for (const z of [c.z0 + 0.02, c.z1 - 0.02]) m.bloco(s * (c.x - 0.016), c.y + 0.13, z, 0.024, 0.25, 0.024, MADEIRA);
}
/** Pedivela: gira com a roda. Origem no eixo do pedal. */
export function pedais(m) {
  const L = BIKE.braco;
  m.cil(-0.07, 0, 0, 0.018, 0.018, 0.14, 8, MOTOR, { eixo: 'x' });
  for (const s of [-1, 1]) {
    m.bloco(s * 0.07, (s * L) / 2, 0, 0.014, L, 0.022, CROMO);
    m.bloco(s * 0.12, s * L, 0, 0.09, 0.02, 0.055, PRETO);
  }
}
export function garfoBike(m, pintura) {
  const R = BIKE.r,
    alto = [0, 0.52, -0.24];
  for (const s of [-1, 1]) cano(m, [s * 0.05, 0, 0], [s * 0.045, 0.32, -0.165], 0.012, pintura);
  m.bloco(0, 0.33, -0.17, 0.115, 0.03, 0.03, pintura);
  cano(m, [0, 0.33, -0.17], alto, 0.013, CROMO);
  cano(m, alto, [0, 0.565, -0.2], 0.014, CROMO);
  cano(m, [-0.1, 0.565, -0.2], [0.1, 0.565, -0.2], 0.012, CROMO);
  for (const s of [-1, 1]) {
    cano(m, [s * 0.1, 0.565, -0.2], [s * 0.2, 0.625, -0.225], 0.012, CROMO);
    cano(m, [s * 0.2, 0.625, -0.225], [s * 0.29, 0.625, -0.33], 0.012, CROMO);
    cano(m, [s * 0.265, 0.625, -0.3], [s * 0.325, 0.625, -0.375], 0.018, BANCO);
  }
  m.bolota(0.12, 0.605, -0.19, 0.03, 0.024, 0.03, CROMO, { irreg: 0, sombra: 0.1 }); // campainha
  m.cil(0, 0.45, -0.14, 0.035, 0.05, 0.05, 10, CROMO, { eixo: 'z' });
  m.bolota(0, 0.45, -0.085, 0.044, 0.044, 0.015, FAROL, { irreg: 0, sombra: 0 });
  for (let k = 0; k < 6; k++) {
    const A = 0.95 + k * 0.22,
      B = A + 0.22,
      q = R + 0.028,
      p = (t, x) => [x, Math.sin(t) * q, Math.cos(t) * q],
      l = 0.028;
    m.quad(p(B, l), p(B, -l), p(A, -l), p(A, l), pintura);
    m.quad(p(A, l), p(A, -l), p(B, -l), p(B, l), PRETO);
  }
}
export function rodaBike(m) {
  const L = 22,
    R = BIKE.r,
    arco = (x0, r0, x1, r1, hex) => m.cil(x0, 0, 0, r0, r1, x1 - x0, L, hex, { eixo: 'x', tampas: false });
  arco(-0.021, R - 0.018, -0.011, R, PNEU);
  arco(-0.011, R, 0.011, R, PNEU);
  arco(0.011, R, 0.021, R - 0.018, PNEU);
  for (const s of [-1, 1])
    for (let k = 0; k < L; k++) {
      const a = (k / L) * 6.2832,
        b = ((k + 1) / L) * 6.2832,
        p = (t, r, x) => [s * x, Math.cos(t) * r, Math.sin(t) * r],
        q = (r0, x0, r1, x1, hex) => {
          const f = [p(a, r0, x0), p(b, r0, x0), p(b, r1, x1), p(a, r1, x1)];
          m.quad(...(s > 0 ? f.reverse() : f), hex);
        };
      q(R - 0.036, 0.016, R - 0.018, 0.021, PNEU);
      q(R - 0.054, 0.014, R - 0.036, 0.016, ARO);
    }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 3.1416,
      c = Math.cos(a) * (R - 0.05),
      s = Math.sin(a) * (R - 0.05),
      e = 0.0045;
    for (const v of [1, -1])
      m.quad(
        [v * 0.004, -c - e * Math.sin(a) * v, -s + e * Math.cos(a) * v],
        [v * 0.004, -c + e * Math.sin(a) * v, -s - e * Math.cos(a) * v],
        [v * 0.004, c + e * Math.sin(a) * v, s - e * Math.cos(a) * v],
        [v * 0.004, c - e * Math.sin(a) * v, s + e * Math.cos(a) * v],
        CROMO,
      );
  }
  m.cil(-0.045, 0, 0, 0.02, 0.02, 0.09, 8, MOTOR, { eixo: 'x' });
}

/** Moto completa e parada, para o trânsito e para enfeite. */
export function motoInteira(m, pintura, op, mat4) {
  corpoMoto(m, pintura, op);
  const base = m.mat;
  const desloca = (x, y, z) => {
    m.mat = mat4.clone().makeTranslation(x, y, z);
    if (base) m.mat.premultiply(base);
  };
  desloca(0, MOTO.r, MOTO.eixoD);
  garfoMoto(m, pintura);
  rodaMoto(m);
  desloca(0, MOTO.r, MOTO.eixoT);
  rodaMoto(m);
  m.mat = base;
}
export const malha = (fn) => {
  const m = new Malha();
  fn(m);
  return m.geo(true);
};
