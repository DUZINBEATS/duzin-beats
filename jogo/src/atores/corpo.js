// Corpo humano modelado por campo de distância: cada músculo é um elipsoide ou cone que se funde
// com o vizinho. Cada peça (pele, camiseta, calça, cabelo...) é uma grade de anéis empurrada até
// essa superfície, com peso nos ossos. Tudo calculado ao abrir o jogo; nenhum modelo baixado.
import * as THREE from 'three';

const { abs, sqrt, min, max, sin, cos, PI, hypot, atan2 } = Math;
const liso = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mist = (a, b, t) => a + (b - a) * t;

/** Ordem dos ossos na textura de pose. Lado direito = esquerdo + 3. */
export const OSSO = {
  QUADRIL: 0,
  CINTURA: 1,
  PEITO: 2,
  CABECA: 3,
  BRACO: 4,
  ANTE: 5,
  MAO: 6,
  COXA: 10,
  CANELA: 11,
  PE: 12,
  N: 16,
};
/** Onde cada junta fica na pose de molde (metros, lado esquerdo = +x). Braço aberto em ABRE radianos. */
export const ABRE = 0.62;
export const JUNTA = {
  quadril: [0, 0.9, 0],
  cintura: [0, 1.06, -0.005],
  peito: [0, 1.2, -0.01],
  cabeca: [0, 1.545, -0.01],
  ombro: [0.18, 1.412, -0.01],
  cotovelo: 0.285,
  punho: 0.25,
  coxa: [0.09, 0.9, 0],
  joelho: 0.42,
  tornozelo: 0.405,
};
const [OX, OY, OZ] = JUNTA.ombro,
  SA = sin(ABRE),
  CA = cos(ABRE);
/** Do espaço do braço (x para fora, y ao longo, z para a frente) para o molde. */
const doBraco = (x, y, z) => [OX + x * CA - y * SA, OY + x * SA + y * CA, OZ + z];

/** Eixo da peça do braço: reto do ombro para baixo (s > 0) e, para dentro (s < 0), entortando pela clavícula. Devolve centro e "para fora/para cima". */
const EIXO = (() => {
  const T = [];
  let x = OX + 0.02 * SA,
    y = OY - 0.02 * CA;
  const h = 0.002;
  for (let s = 0.02; s > -0.2; s -= h) {
    const g = mist(ABRE, 1.36, liso(0.015, -0.05, s));
    T.push([x, y, g]);
    x -= sin(g) * h;
    y += cos(g) * h;
  }
  return T;
})();
const eixo = (s) => {
  if (s >= 0.02)
    return [
      [OX + s * SA, OY - s * CA, OZ],
      [CA, SA, 0],
    ];
  const [x, y, g] = EIXO[min(EIXO.length - 1, Math.round((0.02 - s) / 0.002))];
  return [
    [x, y, OZ - 0.012 * liso(0, -0.12, s)],
    [cos(g), sin(g), 0],
  ];
};
/** Alcance do raio em cada altura do ombro: o que passar disso fica escondido dentro do tronco. */
const alcanceBraco = (s, desce) => (s < 0.06 ? mist(0.085, 0.062, desce) : 0.12);

// ---------------------------------------------------------------- campo
function elip(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx,
    b = (y - cy) / ry,
    c = (z - cz) / rz,
    k0 = sqrt(a * a + b * b + c * c);
  if (k0 < 1e-5) return -min(rx, ry, rz);
  const p = a / rx,
    q = b / ry,
    r = c / rz;
  return (k0 * (k0 - 1)) / sqrt(p * p + q * q + r * r);
}
function cone(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const px = x - ax,
    py = y - ay,
    pz = z - az,
    dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    t = min(1, max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t;
}
const une = (a, b, k) => {
  const h = k - abs(a - b);
  return h > 0 ? min(a, b) - (h * h) / (4 * k) : min(a, b);
};
const cava = (a, b, k) => -une(-a, b, k);

function sTronco(x, y, z, b) {
  const f = b.fem,
    g = b.gordo;
  let d = elip(x, y, z, 0, 1.25, -0.014, 0.148 - 0.018 * f + 0.028 * g, 0.2, 0.106 - 0.01 * f + 0.03 * g);
  d = une(
    d,
    elip(x, y, z, 0, 1.075, -0.002 + 0.03 * g, 0.127 - 0.021 * f + 0.052 * g, 0.15, 0.09 - 0.004 * f + 0.062 * g),
    0.09,
  );
  d = une(d, elip(x, y, z, 0, 0.955, -0.012, 0.142 + 0.021 * f + 0.034 * g, 0.105, 0.103 + 0.006 * f + 0.03 * g), 0.07);
  d = une(
    d,
    elip(
      x,
      y,
      z,
      0.068,
      1.302 - 0.028 * f,
      0.05 + 0.018 * f + 0.014 * g,
      0.082 - 0.024 * f,
      0.056 - 0.002 * f,
      0.036 + 0.018 * f + 0.012 * g,
    ),
    0.046,
  );
  d = une(d, elip(x, y, z, 0.098, 1.24, -0.05, 0.058 - 0.01 * f, 0.13, 0.05 - 0.008 * f), 0.05);
  d = une(
    d,
    cone(
      x,
      y,
      z,
      0.022,
      1.522 - 0.012 * f,
      -0.036,
      0.156 - 0.012 * f,
      1.414,
      -0.02,
      0.031 - 0.006 * f,
      0.031 - 0.005 * f,
    ),
    0.06,
  );
  d = une(
    d,
    elip(x, y, z, 0.066, 0.903, -0.06, 0.076 + 0.01 * f + 0.014 * g, 0.084, 0.066 + 0.014 * f + 0.02 * g),
    0.045,
  );
  return une(
    d,
    cone(x, y, z, 0, 1.42, -0.03, 0, 1.57, -0.002, 0.056 - 0.009 * f + 0.012 * g, 0.053 - 0.01 * f + 0.014 * g),
    0.045,
  );
}
function sBraco(x, y, z, b) {
  const X = x - OX,
    Y = y - OY,
    u = X * CA + Y * SA,
    v = -X * SA + Y * CA,
    w = z - OZ,
    e = 1 - 0.18 * b.fem + 0.2 * b.gordo;
  let d = elip(u, v, w, 0.003, -0.036, 0, 0.054 * e, 0.07, 0.056 * e);
  d = une(d, cone(u, v, w, 0, -0.02, 0, 0, -0.285, 0, 0.043 * e, 0.034 * e), 0.04);
  d = une(d, elip(u, v, w, 0, -0.158, 0.017, 0.034 * e, 0.08, 0.029 * e), 0.022);
  d = une(d, elip(u, v, w, 0.002, -0.145, -0.02, 0.034 * e, 0.09, 0.028 * e), 0.022);
  d = une(d, cone(u, v, w, 0, -0.285, -0.002, 0, -0.53, 0.002, 0.034 * e, 0.0225 * (0.5 + 0.5 * e)), 0.02);
  return une(d, elip(u, v, w, 0.004, -0.352, 0.002, 0.038 * e, 0.08, 0.037 * e), 0.03);
}
function sPerna(x, y, z, b) {
  const X = x - 0.09,
    e = 1 + 0.04 * b.fem + 0.2 * b.gordo;
  let d = cone(X, y, z, 0, 0.9, -0.004, 0.004, 0.49, 0, 0.079 * e, 0.05 * e);
  d = une(d, elip(X, y, z, 0.008, 0.7, 0.016, 0.067 * e, 0.18, 0.063 * e), 0.04);
  d = une(d, elip(X, y, z, -0.002, 0.72, -0.022, 0.061 * e, 0.16, 0.056 * e), 0.04);
  d = une(d, elip(X, y, z, 0.004, 0.488, 0.01, 0.046 * e, 0.056, 0.046 * e), 0.03);
  d = une(d, cone(X, y, z, 0.004, 0.47, 0, 0.006, 0.09, -0.018, 0.041 * e, 0.029), 0.03);
  return une(d, elip(X, y, z, 0.006, 0.355, -0.026, 0.045 * e, 0.1, 0.044 * e), 0.035);
}
const corpoTodo = (x, y, z, b) => une(une(sTronco(x, y, z, b), sBraco(x, y, z, b), 0.04), sPerna(x, y, z, b), 0.035);
function sCabeca(x, y, z, b, orelha = true) {
  const f = b.fem,
    g = b.gordo;
  let d = elip(x, y, z, 0, 1.697, -0.02, 0.0765, 0.087, 0.097);
  d = une(d, elip(x, y, z, 0, 1.646, 0.021, 0.063 - 0.002 * f + 0.008 * g, 0.088, 0.069), 0.03);
  d = une(d, elip(x, y, z, 0, 1.592, 0.024, 0.053 - 0.007 * f + 0.016 * g, 0.042, 0.052), 0.028);
  d = une(d, elip(x, y, z, 0, 1.561, 0.066, 0.02 - 0.005 * f + 0.006 * g, 0.014, 0.0155), 0.022);
  d = une(d, elip(x, y, z, 0.043, 1.641, 0.052, 0.022 + 0.006 * g, 0.018 + 0.006 * g, 0.023), 0.022);
  d = une(d, cone(x, y, z, 0, 1.684, 0.081, 0.042, 1.682, 0.064, 0.0095 - 0.003 * f, 0.009 - 0.003 * f), 0.016);
  d = cava(d, elip(x, y, z, 0.0325, 1.6625, 0.099, 0.0165, 0.0105, 0.016), 0.013);
  d = une(d, elip(x, y, z, 0.032, 1.6615, 0.0695, 0.0135, 0.0105, 0.0125), 0.003);
  d = une(d, cone(x, y, z, 0, 1.671, 0.087, 0, 1.632, 0.1065 - 0.003 * f, 0.0062, 0.0108 - 0.0016 * f), 0.012);
  d = une(d, elip(x, y, z, 0.0118 - 0.002 * f, 1.6258, 0.0935, 0.0088, 0.0075, 0.0105), 0.008);
  d = une(d, elip(x, y, z, 0, 1.6002, 0.0838, 0.0225, 0.0052 + 0.0008 * f, 0.0108), 0.009);
  d = une(d, elip(x, y, z, 0, 1.5892, 0.0846, 0.0198, 0.0068 + 0.0008 * f, 0.0112), 0.006);
  if (orelha) d = une(d, elip(x, y, z, 0.079, 1.65, -0.012, 0.0075, 0.029, 0.0165), 0.006);
  return d;
}
const cabecaEPescoco = (x, y, z, b) => une(sCabeca(x, y, z, b), sTronco(x, y, z, b), 0.02);

/** De dentro para fora, até a pele. */
function acha(campo, o, d, rmax, b) {
  let r = 0;
  for (let k = 0; k < 16; k++) {
    const s = campo(abs(o[0] + d[0] * r), o[1] + d[1] * r, o[2] + d[2] * r, b);
    r -= s * (s < 0 ? 0.95 : 0.6);
    if (r > rmax) return rmax;
    if (abs(s) < 0.0003) break;
  }
  return max(0.001, r);
}
function rumoDoCampo(campo, p, b, e = 0.003) {
  const f = (i, j, k) => campo(abs(p[0] + i * e), p[1] + j * e, p[2] + k * e, b),
    a = f(1, -1, -1),
    c = f(-1, -1, 1),
    d = f(-1, 1, -1),
    g = f(1, 1, 1);
  const n = [a - c - d + g, -a - c + d + g, -a + c - d + g],
    l = hypot(...n) || 1;
  return n.map((v) => v / l);
}
/** Cantinho escuro: quanto corpo existe logo acima da pele. */
function fresta(campo, p, n) {
  let s = 0;
  for (const [h, w] of [
    [0.018, 9],
    [0.045, 5],
    [0.09, 2.6],
  ])
    s += max(0, h - campo(abs(p[0] + n[0] * h), p[1] + n[1] * h, p[2] + n[2] * h, NEUTRO)) * w;
  return max(0.42, 1 - s * 0.9);
}
const NEUTRO = { fem: 0, gordo: 0 },
  FORMAS = [NEUTRO, { fem: 1, gordo: 0 }, { fem: 0, gordo: 1 }];

// ---------------------------------------------------------------- pesos
function pesoBraco(x, y, z) {
  const s = (x - OX) * SA - (y - OY) * CA;
  if (s < 0.17) return [2, 4, liso(-0.055, 0.055, s)];
  return s < 0.42 ? [4, 5, liso(0.24, 0.33, s)] : [5, 6, liso(0.512, 0.552, s)];
}
function pesoTronco(x, y, z, i, j, braco) {
  // debaixo do braço o tronco fica parado: é a dobra da axila
  const X = x - OX,
    Y = y - OY,
    s = X * SA - Y * CA,
    dist = sqrt(max(0, X * X + Y * Y + (z - OZ) ** 2 - s * s)),
    perto = liso(0.115, 0.06, dist) * (braco === true ? 1 : liso(-0.05, -0.012, X * CA + Y * SA)),
    wb = liso(-0.055, 0.055, s) * perto;
  if (wb > 0.02 && y > 1.2) return [2, 4, wb];
  if (y < 1.0) return [0, 10, liso(0.05, -0.07, y - 0.84 - x)];
  if (y > 1.44) return [2, 3, liso(1.46, 1.57, y) * 0.9];
  return y < 1.11 ? [0, 1, liso(0.97, 1.11, y)] : [1, 2, liso(1.11, 1.27, y)];
}
function pesoPerna(x, y) {
  if (y > 0.62) return [0, 10, liso(0.05, -0.07, y - 0.84 - x)];
  return y > 0.2 ? [10, 11, liso(0.53, 0.43, y)] : [11, 12, liso(0.1, 0.06, y)];
}
const pesoCabeca = (x, y) => [2, 3, liso(1.47, 1.565, y)];
/** Perto do ombro, o mesmo peso do tronco: onde as duas peças se sobrepõem elas se mexem iguais. */
function pesoOmbro(x, y, z) {
  return (x - OX) * SA - (y - OY) * CA < 0.06 ? pesoTronco(x, y, z, 0, 0, true) : pesoBraco(x, y, z);
}
const so = (o) => () => [o, o, 0];

// ---------------------------------------------------------------- molde
/** O que vai no 4º número do osso: diz ao shader de quem é a cor. */
export const PARTE = {
  PELE: 0,
  CAMISA: 1,
  CALCA: 2,
  PE: 3,
  CABECA: 4,
  CABELO: 5,
  EXTRA: 6,
  BRACO: 7,
  PERNA: 8,
  FIO: 9,
  MANGA: 10,
};

class Molde {
  constructor(b) {
    this.b = b;
    this.p = [];
    this.n = [];
    this.uv = [];
    this.o = [];
    this.i = [];
  }
  get v() {
    return this.p.length / 3;
  }
  /**
   * L linhas por C colunas. ponto(i, j) → [x,y,z]. campo = de onde sai a normal (sem ele, sai da própria grade).
   * uv(i, j, p) → [u, v]. peso(x,y,z) → [osso, osso, mistura]. junta: a última coluna repete a primeira.
   */
  grade(L, C, ponto, { campo, uv, peso, parte = 0, junta = true, ao, vira = false, frouxo = 1 }) {
    const base = this.v,
      P = [],
      N = [];
    for (let i = 0; i < L; i++) for (let j = 0; j < C; j++) P.push(junta && j === C - 1 ? P[i * C] : ponto(i, j));
    const at = (i, j) =>
      P[max(0, min(L - 1, i)) * C + (junta ? ((j % (C - 1)) + C - 1) % (C - 1) : max(0, min(C - 1, j)))];
    for (let i = 0; i < L; i++)
      for (let j = 0; j < C; j++) {
        const p = P[i * C + j];
        let n;
        if (campo) n = rumoDoCampo(campo, p, this.b);
        else {
          const a = at(i, j - 1),
            c = at(i, j + 1),
            d = at(i - 1, j),
            e = at(i + 1, j),
            q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
            w = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
          n = [q[1] * w[2] - q[2] * w[1], q[2] * w[0] - q[0] * w[2], q[0] * w[1] - q[1] * w[0]];
          const l = hypot(...n) || 1;
          n = n.map((v) => v / l);
          if (vira) n = n.map((v) => -v);
        }
        N.push(n);
        const t = uv ? uv(i, j, p) : [j / (C - 1), i / (L - 1)],
          q = peso(abs(p[0]), p[1], p[2], i, j),
          a = ao === undefined ? fresta(corpoTodo, p, n) : typeof ao === 'function' ? ao(i, j, p, n) : ao;
        this.p.push(...p);
        this.n.push(...n);
        this.uv.push(t[0], t[1], a);
        const lado = p[0] < 0 ? 3 : 0;
        this.o.push(q[0] > 3 ? q[0] + lado : q[0], q[1] > 3 ? q[1] + lado : q[1], q[2], parte);
      }
    // sentido das faces: o que concordar com as normais
    let voto = 0;
    const quads = [];
    for (let i = 0; i < L - 1; i++)
      for (let j = 0; j < C - 1; j++) {
        const a = i * C + j;
        quads.push([a, a + 1, a + C + 1, a + C]);
      }
    const area = (a, c, d) => {
      const A = P[a],
        B = P[c],
        D = P[d],
        u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
        w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    };
    for (const [a, c, d] of quads) {
      const f = area(a, c, d);
      voto += f[0] * N[a][0] + f[1] * N[a][1] + f[2] * N[a][2];
    }
    for (const [a, c, d, e] of quads)
      for (const t of [
        [a, c, d],
        [a, d, e],
      ]) {
        const f = area(...t);
        if (hypot(...f) < 1e-9 && !this.guarda) continue;
        const [x, y, z] = voto > 0 ? t : [t[0], t[2], t[1]];
        this.i.push(base + x, base + y, base + z);
      }
    return this;
  }
  /** Repete do vértice `de` em diante do outro lado do corpo. */
  espelha(de, iDe) {
    const ate = this.v,
      base = ate,
      iAte = this.i.length;
    for (let k = de; k < ate; k++) {
      this.p.push(-this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]);
      this.n.push(-this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]);
      this.uv.push(this.uv[k * 3], this.uv[k * 3 + 1], this.uv[k * 3 + 2]);
      const o = this.o.slice(k * 4, k * 4 + 4),
        t = (q) => (q > 3 ? (q === 4 || q === 5 || q === 6 || q === 10 || q === 11 || q === 12 ? q + 3 : q - 3) : q);
      this.o.push(t(o[0]), t(o[1]), o[2], o[3]);
    }
    for (let k = iDe; k < iAte; k += 3)
      this.i.push(this.i[k] - de + base, this.i[k + 2] - de + base, this.i[k + 1] - de + base);
    return this;
  }
  doisLados(faz) {
    const v = this.v,
      i = this.i.length;
    faz();
    return this.espelha(v, i);
  }
  /** Dedo, cano, trança: tubo por uma linha de pontos. */
  tubo(pontos, raios, lados, op) {
    const L = pontos.length + 1;
    return this.grade(
      L,
      lados + 1,
      (i, j) => {
        const k = min(i, L - 2),
          p = pontos[k],
          a = pontos[max(0, k - 1)],
          c = pontos[min(L - 2, k + 1)],
          d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          l = hypot(...d) || 1,
          w = d.map((v) => v / l);
        const t = abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]];
        const q = hypot(...u);
        u = u.map((v) => v / q);
        const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]],
          g = (j / lados) * PI * 2,
          r = i === L - 1 ? raios[k] * 0.35 : raios[k],
          s = i === L - 1 ? raios[k] * 0.75 : 0;
        return [0, 1, 2].map((e) => p[e] + (u[e] * cos(g) + v[e] * sin(g)) * r + w[e] * s);
      },
      { ...op, vira: op.vira },
    );
  }
}

/** Monta a mesma peça para o corpo neutro, feminino e gordo e guarda as diferenças. */
function peca(faz, mole = true) {
  const [a, f, g] = (mole ? FORMAS : [NEUTRO]).map((b) => {
    const m = new Molde(b);
    faz(m, b);
    return m;
  });
  const G = new THREE.InstancedBufferGeometry(),
    F = (l, n) => new THREE.BufferAttribute(new Float32Array(l), n),
    menos = (x, y) => (x ? x.map((v, i) => v - y[i]) : new Float32Array(y.length));
  G.setAttribute('position', F(a.p, 3));
  G.setAttribute('normal', F(a.n, 3));
  G.setAttribute('uvw', F(a.uv, 3));
  G.setAttribute('osso', F(a.o, 4));
  G.setAttribute('dF', F(menos(f?.p, a.p), 3));
  G.setAttribute('nF', F(menos(f?.n, a.n), 3));
  G.setAttribute('dG', F(menos(g?.p, a.p), 3));
  G.setAttribute('nG', F(menos(g?.n, a.n), 3));
  G.setIndex(a.i);
  return G;
}

// ---------------------------------------------------------------- pele
const ANEIS_BRACO = [
  -0.12, -0.09, -0.062, -0.036, -0.012, 0.012, 0.038, 0.068, 0.105, 0.145, 0.19, 0.235, 0.27, 0.3, 0.34, 0.385, 0.43,
  0.48, 0.535,
];
const volta = (C) => (j) => (j / (C - 1)) * PI * 2; // 0 = costas, meio = frente
const ANEIS_TRONCO = [
  0.835, 0.87, 0.91, 0.95, 1.0, 1.05, 1.1, 1.155, 1.21, 1.262, 1.305, 1.345, 1.38, 1.41, 1.435, 1.455, 1.475, 1.5,
];
const beiraTronco = (y) => (y > 1.3 ? (y < 1.45 ? 0.176 : 0.2) : 0.4);
function troncoNu(m, b, C = 25, aneis = ANEIS_TRONCO) {
  const g = volta(C);
  m.grade(
    aneis.length,
    C,
    (i, j) => {
      const y = aneis[i],
        a = g(j),
        d = [-sin(a), 0, -cos(a)],
        o = [0, y, -0.012],
        r = acha(y > 1.45 ? cabecaEPescoco : corpoTodo, o, d, beiraTronco(y), b);
      return [d[0] * r, y, o[2] + d[2] * r];
    },
    { campo: corpoTodo, peso: pesoTronco, parte: PARTE.CAMISA, uv: (i, j) => [j / (C - 1), (aneis[i] - 0.83) / 0.66] },
  );
}
function tuboDoBraco(m, b, de, ate, L, C, folga, op, campo = corpoTodo) {
  const g = volta(C);
  m.grade(
    L,
    C,
    (i, j) => {
      const s = Array.isArray(de) ? de[i] : mist(de, ate, i / (L - 1)),
        a = g(j),
        [o, U] = eixo(s),
        d = [-sin(a) * U[0], -sin(a) * U[1], -cos(a)],
        r = acha(campo, o, d, alcanceBraco(s, max(0, sin(a))), b) + folga(i / (L - 1), a, s);
      return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r];
    },
    op,
  );
}
function mao(m, fechada) {
  const T = doBraco,
    P = [
      [0.518, 0.0165, 0.0235, 0, 0],
      [0.542, 0.016, 0.029, 0, 0.001],
      [0.572, 0.0158, 0.0375, 0.001, 0.003],
      [0.602, 0.0142, 0.0405, 0.002, 0.001],
      [0.622, 0.0112, 0.0385, 0.001, 0],
    ],
    pele = { peso: pesoBraco, parte: PARTE.PELE, ao: 1, uv: () => [0.5, 0.06] };
  m.grade(
    P.length + 1,
    11,
    (i, j) => {
      const [s, tx, tz, cx, cz] = P[min(i, P.length - 1)],
        a = (j / 10) * PI * 2,
        k = i === P.length ? 0.3 : 1,
        e = 0.75,
        c = cos(a),
        n = sin(a);
      return T(
        cx + Math.sign(n) * abs(n) ** e * tx * k,
        -s - (i === P.length ? 0.006 : 0),
        cz + Math.sign(c) * abs(c) ** e * tz * k,
      );
    },
    { ...pele, vira: true },
  );
  const dobra = fechada ? [1.05, 2.45, 3.5] : [0.2, 0.55, 0.95];
  [
    [0.0285, 0.036, 0.024, 0.02, 0.0088],
    [0.0098, 0.041, 0.027, 0.021, 0.009],
    [-0.009, 0.037, 0.025, 0.02, 0.0086],
    [-0.0268, 0.029, 0.019, 0.018, 0.0076],
  ].forEach(([z, a, c, d, r], k) => {
    let y = -0.614,
      x = 0.001;
    const pts = [T(x, y, z)];
    [a, c, d].forEach((l, q) => {
      const g = dobra[q] + (fechada ? 0 : k * 0.04);
      x -= sin(g) * l;
      y -= cos(g) * l;
      pts.push(T(x, y, z + (fechada ? 0 : (1.5 - k) * 0.0012 * (q + 1))));
    });
    m.tubo(pts, [r, r * 0.97, r * 0.86, r * 0.66], 6, pele);
  });
  const D = fechada
    ? [
        [-0.004, -0.55, 0.026],
        [-0.02, -0.578, 0.043],
        [-0.036, -0.606, 0.034],
        [-0.042, -0.622, 0.012],
      ]
    : [
        [-0.003, -0.548, 0.024],
        [-0.011, -0.578, 0.043],
        [-0.02, -0.606, 0.054],
        [-0.027, -0.63, 0.057],
      ];
  m.tubo(
    D.map((p) => T(...p)),
    [0.0125, 0.012, 0.0102, 0.0074],
    6,
    pele,
  );
}
const doisLadosDe = (faz) => (m, b) => m.doisLados(() => faz(m, b));
function perna(m, b, de, ate, L, C, folga, op, campo = corpoTodo, abre = 0) {
  const g = volta(C);
  m.grade(
    L,
    C,
    (i, j) => {
      const t = i / (L - 1),
        y = mist(de, ate, t),
        a = g(j),
        cx = 0.09 + 0.004 * t,
        cz = -0.004 - 0.014 * liso(0.45, 0.1, y),
        d = [-sin(a), 0, -cos(a)];
      let r = acha(campo, [cx, y, cz], d, 0.2, b) + folga(t, a, y);
      const x = cx + d[0] * r;
      if (x < 0.0015) r = (0.0015 - cx) / d[0];
      return [cx + d[0] * r, y, cz + d[2] * r];
    },
    op,
  );
}

function cabeca(m, b, longe) {
  const C = longe ? 11 : 35,
    lat = longe
      ? [-70, -45, -28, -12, 2, 20, 45, 90]
      : [
          -78, -64, -54, -47, -41, -36, -31.5, -27.5, -23.5, -19.5, -15.5, -11.5, -7.5, -3.5, 0.5, 5, 10, 16, 24, 34,
          46, 60, 75, 90,
        ],
    O = [0, 1.665, 0.006];
  const lon = (j) => {
    const u = (j / (C - 1)) * 2 - 1;
    return PI * (longe ? u : 0.5 * u + 0.5 * u * u * u);
  };
  m.grade(
    lat.length,
    C,
    (i, j) => {
      const e = (lat[i] / 180) * PI,
        a = lon(j),
        d = [sin(a) * cos(e), sin(e), cos(a) * cos(e)],
        r = acha((x, y, z, q) => sCabeca(x, y, z, q, false), O, d, 0.125, b);
      return [O[0] + d[0] * r, O[1] + d[1] * r, O[2] + d[2] * r];
    },
    {
      campo: cabecaEPescoco,
      peso: pesoCabeca,
      parte: PARTE.CABECA,
      uv: (i, j) => [lon(j) / (2 * PI) + 0.5, (lat[i] + 90) / 180],
      ao: (i, j, p, n) => fresta(cabecaEPescoco, p, n),
    },
  );
  const an = longe ? [1.45, 1.5, 1.59] : [1.45, 1.468, 1.49, 1.515, 1.54, 1.562, 1.582, 1.6],
    K = longe ? 7 : 17,
    g = volta(K),
    fimP = an.length - 1;
  m.grade(
    an.length,
    K,
    (i, j) => {
      // pescoço: atrás emenda no crânio, na frente entra por baixo do queixo
      const y = an[i],
        a = g(j),
        o = [0, y, -0.02 + 0.014 * liso(1.44, 1.57, y)],
        d = [-sin(a), 0, -cos(a)],
        r0 = acha(sTronco, o, d, 0.14, b);
      let r =
        i === fimP
          ? acha((x, y, z, q) => sCabeca(x, y, z, q, false), o, d, 0.12, b) - 0.008
          : acha(cabecaEPescoco, o, d, 0.14, b);
      r = mist(r, min(r, r0), liso(-0.25, 0.35, -cos(a)) * liso(1.5, 1.54, y)) - (i ? 0 : 0.005);
      return [d[0] * r, y, o[2] + d[2] * r];
    },
    {
      campo: cabecaEPescoco,
      peso: pesoCabeca,
      parte: PARTE.PELE,
      uv: () => [0.5, 0.06],
      ao: (i, j, p, n) => fresta(cabecaEPescoco, p, n),
    },
  );
  if (!longe)
    m.doisLados(() =>
      m.grade(
        6,
        9,
        (i, j) => {
          // orelha: disco inclinado com miolo fundo
          const t = i / 5,
            a = (j / 8) * PI * 2,
            r = [1, 1.03, 0.8, 0.5, 0.42, 0.05][i],
            x = [-0.007, 0.002, 0.0055, 0.002, -0.001, -0.001][i],
            y = sin(a) * 0.031 * r * (1 + 0.1 * sin(a)),
            z = cos(a) * 0.0185 * r * (1 + 0.22 * sin(a));
          return [0.0745 + x - z * 0.2, 1.651 + y, -0.012 - 0.22 * y + z];
        },
        {
          peso: so(3),
          parte: PARTE.PELE,
          uv: () => [0.5, 0.06],
          ao: (i) => [0.8, 1, 0.92, 0.7, 0.55, 0.45][i],
          vira: true,
        },
      ),
    );
}

// ---------------------------------------------------------------- roupa
const dobraSolta = (a, y, f = 1) =>
  f * (0.0042 * sin(5 * a + 11 * y) * sin(3 * a - 23 * y) + 0.003 * sin(9 * a - 14 * y));
/** Camiseta: gruda no ombro e no peito, dali cai reta até a barra. */
function camiseta(
  m,
  b,
  { barra = 0.835, folga = 0.011, C = 29, gola = 0.03, parte = PARTE.CAMISA, frouxa = 0.006 } = {},
) {
  const an = [
      1.472,
      1.462,
      1.448,
      1.43,
      1.405,
      1.37,
      1.33,
      1.285,
      1.235,
      1.18,
      1.12,
      1.06,
      1.0,
      0.95,
      0.9,
      barra + 0.012,
      barra,
      barra + 0.014,
    ],
    L = an.length,
    g = volta(C),
    R = [];
  const ponto = (i, j) => {
    const a = g(j),
      frente = -cos(a),
      dentro = i === L - 1,
      y = an[i] + (i < 4 ? -gola * (0.5 + 0.5 * frente) * (1 - i / 4) + 0.012 * (1 - i / 4) : 0),
      z0 = -0.012 - (i < 3 ? 0.006 : 0),
      d = [-sin(a), 0, -cos(a)];
    let r =
      acha(corpoTodo, [0, y, z0], d, beiraTronco(y), b) +
      (i === 0 ? 0.003 : i === 1 ? 0.009 : folga + (y < 1.3 ? frouxa * liso(1.3, 1.1, y) : 0));
    const cima = R[(i - 1) * C + j];
    if (i > 7 && !dentro) r = max(r, cima - 0.1 * (an[i - 1] - an[i]) - 0.0004);
    R[i * C + j] = r;
    if (dentro) r -= 0.016;
    else r += dobraSolta(a, y) * liso(1.36, 1.0, y) * (y > 0.86 ? 1 : 0.7);
    return [d[0] * r, y, z0 + d[2] * r];
  };
  m.grade(L, C, ponto, {
    peso: pesoTronco,
    parte,
    uv: (i, j, p) => [j / (C - 1), (p[1] - 0.83) / 0.66],
    ao: (i, j, p, n) => (i === L - 1 ? 0.35 : i === 0 ? 0.7 : 0.35 + 0.65 * fresta(corpoTodo, p, n)),
    vira: true,
  });
}
const manga = (de, ate, L, boca, dobra) =>
  doisLadosDe((m, b) => {
    const f = (t, a, s) =>
      t >= 0.999
        ? boca - 0.013
        : mist(0.014, boca, liso(0.35, 0.95, t)) +
          dobra * (sin(3 * a + s * 60) * 0.0022 + sin(5 * a - s * 95) * 0.0016) * liso(0.05, 0.12, s);
    const cima = [-0.115, -0.085, -0.055, -0.028, -0.005],
      fim = L - cima.length,
      pos = [
        ...cima,
        ...Array.from({ length: fim }, (_, i) => (i < fim - 1 ? mist(de, ate, i / (fim - 2)) : ate - 0.012)),
      ],
      C = 17,
      g = volta(C);
    m.grade(
      L,
      C,
      (i, j) => {
        const s = pos[i],
          a = g(j),
          [o, U] = eixo(s),
          d = [-sin(a) * U[0], -sin(a) * U[1], -cos(a)],
          r = acha(corpoTodo, o, d, alcanceBraco(s, max(0, sin(a))), b) + (i ? f(i / (L - 1), a, s) : 0.001);
        return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r];
      },
      {
        peso: pesoOmbro,
        parte: PARTE.MANGA,
        uv: (i, j) => [j / (C - 1), max(0, pos[i]) / 0.55],
        ao: (i, j, p, n) => (i === L - 1 ? 0.35 : 0.45 + 0.55 * fresta(corpoTodo, p, n)),
        vira: true,
      },
    );
  });
/** Cintura mais duas pernas de pano. boca = quanto sobra na barra. */
function calca(m, b, { ate = 0.07, boca = 0.026, folga = 0.012, L = 15, pilha = 1, parte = PARTE.CALCA } = {}) {
  const an = [1.045, 1.02, 0.985, 0.95, 0.915, 0.885],
    C = 25,
    g = volta(C);
  m.grade(
    an.length,
    C,
    (i, j) => {
      const y = an[i],
        a = g(j),
        d = [-sin(a), 0, -cos(a)],
        r = acha(corpoTodo, [0, y, -0.012], d, 0.4, b) + (i ? folga * 0.8 : 0.004);
      return [d[0] * r, y, -0.012 + d[2] * r];
    },
    {
      peso: pesoTronco,
      parte,
      uv: (i, j) => [j / (C - 1), an[i] / 1.06],
      ao: (i, j, p, n) => 0.4 + 0.6 * fresta(corpoTodo, p, n),
      vira: true,
    },
  );
  m.doisLados(() => {
    const ys = Array.from({ length: L }, (_, i) => (i < L - 1 ? mist(0.925, ate, (i / (L - 2)) ** 0.95) : ate + 0.012)),
      K = 17,
      h = volta(K);
    m.grade(
      L,
      K,
      (i, j) => {
        const y = ys[i],
          a = h(j),
          fim = i === L - 1,
          t = (0.925 - y) / (0.925 - ate),
          cx = 0.09 + 0.004 * t,
          cz = -0.004 - 0.012 * liso(0.45, 0.1, y),
          d = [-sin(a), 0, -cos(a)];
        let r = acha(corpoTodo, [cx, y, cz], d, 0.2, b) + mist(folga, boca, liso(0.35, 1, t)) - (fim ? 0.014 : 0);
        if (!fim)
          r +=
            (sin(3 * a + y * 40) * 0.0026 + sin(5 * a - y * 63) * 0.0018) * liso(0.88, 0.6, y) +
            pilha * 0.0055 * sin(y * 150 + 1.5 * sin(a)) * liso(0.26, 0.12, y);
        const x = cx + d[0] * r,
          lim = 0.0015 + 0.006 * liso(0.86, 0.6, y);
        if (x < lim && d[0] < 0) r = (lim - cx) / d[0];
        return [cx + d[0] * r, y, cz + d[2] * r];
      },
      {
        peso: pesoPerna,
        parte,
        uv: (i, j) => [j / (K - 1), ys[i] / 1.06],
        ao: (i, j, p, n) => (i === L - 1 ? 0.35 : 0.45 + 0.55 * fresta(corpoTodo, p, n)),
        vira: true,
      },
    );
  });
}
function saia(m, b) {
  const an = [1.03, 1.0, 0.955, 0.9, 0.84, 0.77, 0.7, 0.63, 0.56, 0.5, 0.512],
    C = 29,
    g = volta(C),
    R = [];
  m.grade(
    an.length,
    C,
    (i, j) => {
      const y = an[i],
        a = g(j),
        d = [-sin(a), 0, -cos(a)],
        fim = i === an.length - 1;
      let r = y > 0.85 ? acha(corpoTodo, [0, y, -0.012], d, 0.4, b) + 0.008 + 0.01 * liso(1.0, 0.9, y) : 0;
      if (i > 2) r = max(r, (R[(i - 1) * C + j] ?? 0) + (an[i - 1] - y) * 0.2);
      R[i * C + j] = r;
      r += (sin(8 * a) * 0.011 + sin(5 * a + 1) * 0.004) * liso(0.93, 0.6, y) - (fim ? 0.02 : 0);
      return [d[0] * r, y, -0.012 + d[2] * r];
    },
    {
      peso: (x, y) => [0, 10, liso(0.95, 0.62, y) * 0.75 * min(1, 0.25 + x / 0.09)],
      parte: PARTE.CALCA,
      uv: (i, j) => [j / (C - 1), an[i] / 1.06],
      ao: (i, j, p) => (i === an.length - 1 ? 0.35 : 0.93),
      vira: true,
    },
  );
}

// ---------------------------------------------------------------- pés
const PERFIL_TENIS = [
  [-0.081, 0.016, 0.018, 0.05],
  [-0.073, 0.029, 0.003, 0.085],
  [-0.05, 0.035, 0, 0.1],
  [-0.015, 0.037, 0, 0.104],
  [0.022, 0.039, 0, 0.088],
  [0.06, 0.0425, 0, 0.068],
  [0.1, 0.0465, 0, 0.054],
  [0.14, 0.046, 0, 0.046],
  [0.172, 0.039, 0.003, 0.038],
  [0.192, 0.024, 0.009, 0.029],
  [0.198, 0.006, 0.014, 0.022],
];
function calcado(m, perfil, C, op) {
  m.grade(
    perfil.length,
    C,
    (i, j) => {
      const [z, w, y0, y1] = perfil[i],
        a = (j / (C - 1)) * PI * 2,
        s = sin(a),
        c = cos(a),
        e = c < 0 ? 0.42 : 0.72,
        cx = 0.095 + 0.006 * liso(-0.02, -0.08, z) - 0.009 * liso(0.06, 0.18, z);
      return [
        cx + Math.sign(s) * abs(s) ** e * w,
        y0 + (y1 - y0) * (0.42 + (c < 0 ? 0.42 : 0.58) * Math.sign(c) * abs(c) ** (c < 0 ? 0.6 : 1)),
        z,
      ];
    },
    {
      peso: so(12),
      parte: PARTE.PE,
      uv: (i, j, p) => [(p[2] + 0.085) / 0.29, p[1] / 0.115],
      ao: (i, j, p) => 0.6 + 0.4 * liso(0, 0.03, p[1]),
      vira: true,
      ...op,
    },
  );
}
function peDescalco(m) {
  const pe = PERFIL_TENIS.slice(0, 8).map(([z, w, y0, y1]) => [
    z * 0.92,
    w * 0.84,
    y0 + 0.016,
    y1 * (z > 0.03 ? 0.78 : 0.94),
  ]);
  pe.push([0.142, 0.026, 0.02, 0.032]);
  calcado(m, pe, 11, { parte: PARTE.PELE, uv: () => [0.5, 0.06] });
  [
    [-0.03, 0.152, 0.0125, 0.026],
    [-0.012, 0.156, 0.0092, 0.021],
    [0.004, 0.151, 0.0088, 0.019],
    [0.018, 0.142, 0.0082, 0.018],
    [0.03, 0.13, 0.0078, 0.016],
  ].forEach(([x, z, r, l]) =>
    m.tubo(
      [
        [0.09 + x, 0.027, z - l],
        [0.09 + x * 1.02, 0.029, z - l * 0.4],
        [0.09 + x * 1.04, 0.025, z + l * 0.3],
      ],
      [r, r * 1.06, r * 0.86],
      6,
      { peso: so(12), parte: PARTE.PELE, ao: 0.92, uv: () => [0.5, 0.06] },
    ),
  );
  // chinelo: sola e tiras
  calcado(
    m,
    [
      [-0.085, 0.02, 0.002, 0.014],
      [-0.07, 0.034, 0, 0.018],
      [0, 0.036, 0, 0.018],
      [0.09, 0.046, 0, 0.017],
      [0.15, 0.04, 0, 0.017],
      [0.178, 0.02, 0.002, 0.014],
    ],
    11,
    { uv: () => [0.5, 0.9], ao: 0.9 },
  );
  for (const s of [1, -1])
    m.tubo(
      [
        [0.09 + s * 0.036, 0.016, 0.022],
        [0.09 + s * 0.031, 0.05, 0.055],
        [0.083 + s * 0.012, 0.052, 0.1],
        [0.079, 0.036, 0.132],
      ],
      [0.0065, 0.0062, 0.0058, 0.005],
      5,
      { peso: so(12), parte: PARTE.PE, ao: 1, uv: () => [0.5, 0.45] },
    );
}

// ---------------------------------------------------------------- cabelo e enfeites
const CENTRO = [0, 1.665, 0.006];
/** Onde o cabelo começa, em graus acima do centro da cabeça, por longitude (0 = rosto, 180 = nuca). */
const linhaDoCabelo = (g) => {
  const T = [
    [0, 44],
    [28, 43],
    [48, 38],
    [62, 25],
    [76, 9],
    [88, 5],
    [104, -2],
    [128, -20],
    [180, -27],
  ];
  for (let k = 1; k < T.length; k++)
    if (g <= T[k][0]) return mist(T[k - 1][1], T[k][1], (g - T[k - 1][0]) / (T[k][0] - T[k - 1][0]));
  return -27;
};
/** Casca de cabelo: grossura(lon, lat, t) em metros; t = 0 no alto, 1 na borda. */
function casca(m, L, C, grossura, { borda = linhaDoCabelo, ruido, tex = 6, parte = PARTE.CABELO, longe } = {}) {
  const lon = (j) => (j / (C - 1)) * 2 * PI - PI;
  m.grade(
    L,
    C,
    (i, j) => {
      const t = i / (L - 1),
        a = lon(j),
        G = (abs(a) / PI) * 180,
        e0 = borda(G),
        lat = 90 - (90 - e0) * t,
        e = (lat / 180) * PI,
        d = [sin(a) * cos(e), sin(e), cos(a) * cos(e)],
        r = acha((x, y, z, q) => sCabeca(x, y, z, q, false), CENTRO, d, 0.14, NEUTRO);
      const h = grossura(G, lat, t) + (ruido ? ruido(d, t) : 0);
      return [d[0] * (r + h), CENTRO[1] + d[1] * (r + h), CENTRO[2] + d[2] * (r + h)];
    },
    {
      peso: so(3),
      parte,
      uv: (i, j) => [(j / (C - 1)) * tex, (i / (L - 1)) * tex * 0.5],
      ao: (i, j, p, n) => mist(1, 0.62, liso(0.72, 1, i / (L - 1))),
      vira: true,
    },
  );
}
const caroco = (f, a) => (d) =>
  a *
  (sin(d[0] * f + 1) * sin(d[1] * f * 1.1 + 2) * sin(d[2] * f * 0.9) +
    0.5 * sin(d[0] * f * 2.3) * sin(d[1] * f * 2.1 + 1) * sin(d[2] * f * 2.2 + 2));
const beira = (t, q = 0.88) => 1 - liso(q, 1, t) * 1.25;
const CABELOS = {
  curto: (m) =>
    casca(m, 11, 25, (G, l, t) => 0.0125 * beira(t) + 0.007 * liso(50, 80, l) * liso(70, 20, G), {
      ruido: caroco(30, 0.002),
      tex: 5,
    }),
  black: (m) =>
    casca(
      m,
      14,
      29,
      (G, l, t) =>
        (0.052 + 0.012 * liso(30, 80, l) + 0.006 * liso(90, 170, G)) * sqrt(max(0, 1 - t ** 5)) -
        0.004 * liso(0.92, 1, t),
      { ruido: caroco(42, 0.0045), tex: 9, borda: (G) => linhaDoCabelo(G) - 1 },
    ),
  disfarcado: (m) =>
    casca(m, 9, 25, (G, l, t) => 0.0145 * beira(t, 0.8), {
      borda: (G) => max(linhaDoCabelo(G), 30 - 8 * liso(120, 180, G)),
      ruido: caroco(44, 0.0014),
      tex: 6,
    }),
  americano: (m) =>
    casca(m, 10, 25, (G, l, t) => (0.0185 + 0.007 * liso(60, 0, G) * liso(80, 48, l)) * beira(t, 0.86), {
      borda: (G) => max(linhaDoCabelo(G) - 5 * liso(50, 20, G), 31 - 8 * liso(120, 180, G)),
      ruido: (d, t) => 0.0032 * sin(d[0] * 95) * liso(0.3, 1, t) * liso(0, 0.6, d[2]),
      tex: 5,
    }),
  moicano: (m) =>
    casca(
      m,
      10,
      21,
      (G, l, t) => {
        const e = (l / 180) * PI,
          a = (G / 180) * PI,
          x = abs(sin(a) * cos(e));
        return 0.046 * liso(0.3, 0.1, x) * beira(t, 0.9) - 0.004;
      },
      { borda: (G) => (G < 40 ? 43 : G > 140 ? -18 : 60), ruido: caroco(46, 0.004), tex: 7 },
    ),
  trancas(m) {
    casca(
      m,
      13,
      41,
      (G, l, t) => {
        const e = (l / 180) * PI,
          x = sin((G / 180) * PI) * cos(e);
        return 0.0045 + 0.0085 * abs(sin(x * 15.5)) * beira(t);
      },
      { tex: 8 },
    );
    for (let k = -3; k <= 3; k++) {
      const x = k * 0.0165;
      m.tubo(
        [
          [x, 1.63, -0.105 + abs(k) * 0.003],
          [x * 1.1, 1.57, -0.112 + abs(k) * 0.003],
          [x * 1.15, 1.5, -0.112],
        ],
        [0.0085, 0.008, 0.0055],
        6,
        { peso: (X, y) => [2, 3, liso(1.46, 1.6, y)], parte: PARTE.CABELO, ao: 0.9, uv: (i, j) => [j / 3, i * 1.5] },
      );
    }
  },
  dread(m) {
    casca(m, 11, 25, (G, l, t) => 0.021 * beira(t), { ruido: caroco(40, 0.004), tex: 6 });
    for (let k = 0; k < 13; k++) {
      const a = 1.2 + (k / 12) * 3.883,
        r = 0.093 + (k % 2) * 0.009,
        x = sin(a) * r * 0.95,
        z = -0.016 + cos(a) * r,
        q = k % 3;
      m.tubo(
        [
          [x * 0.9, 1.69, z * 0.9],
          [x * 1.06, 1.625, z * 1.06],
          [x * 1.1, 1.555, z * 1.08],
          [x * 1.12, 1.5 - q * 0.02, z * 1.05],
        ],
        [0.012, 0.0125, 0.0115, 0.008],
        6,
        { peso: (X, y) => [2, 3, liso(1.45, 1.6, y)], parte: PARTE.CABELO, ao: 0.92, uv: (i, j) => [j / 3, i * 1.6] },
      );
    }
  },
  coque(m) {
    casca(m, 11, 25, (G, l, t) => 0.0115 * beira(t), { tex: 4 });
    m.grade(
      7,
      11,
      (i, j) => {
        const e = (i / 6) * PI,
          a = (j / 10) * PI * 2,
          r = 0.036 * (1 + 0.06 * sin(a * 3 + e * 4));
        return [sin(e) * cos(a) * r, 1.752 + cos(e) * r * 0.86, -0.094 + sin(e) * sin(a) * r];
      },
      { peso: so(3), parte: PARTE.CABELO, ao: 0.95, uv: (i, j) => [j / 4, i / 3] },
    );
  },
  longo(m) {
    casca(m, 12, 29, (G, l, t) => 0.015 * (1 - 0.25 * liso(0.9, 1, t)), {
      borda: (G) => (G < 62 ? linhaDoCabelo(G) : -18),
      tex: 4,
    });
    cortina(m, 1.42, 0.021, (a, y) => 0.003 * sin(a * 9 + y * 20));
  },
  cacheado(m) {
    casca(m, 13, 31, (G, l, t) => 0.032 * (1 - 0.4 * liso(0.85, 1, t)), {
      borda: (G) => (G < 58 ? linhaDoCabelo(G) + 1 : -16),
      ruido: caroco(38, 0.008),
      tex: 7,
    });
    cortina(m, 1.46, 0.042, (a, y) => 0.009 * sin(a * 7 + y * 60) * sin(y * 85 + a * 3), 7);
  },
};
/** Cabelo que cai pelos lados e pelas costas. */
function cortina(m, ate, grosso, onda, tex = 4) {
  const D = 9,
    L = D + 4,
    C = 23;
  m.grade(
    L,
    C,
    (i, j) => {
      // desce por fora, volta por dentro
      const dentro = i >= D,
        t = dentro ? 1 - (i - D + 0.4) / (L - D - 0.6) : i / (D - 1),
        u = (j / (C - 1)) * 2 - 1,
        a = PI + u * 1.92,
        y = mist(1.7, ate, t) + 0.035 * abs(u) ** 3 * t,
        e = grosso * sqrt(max(0, 1 - abs(u) ** 5));
      const r =
        (dentro ? 0.09 + 0.012 * t : 0.09 + e + 0.014 * t + onda(a, y) * (1 - abs(u) ** 4)) * (1 - 0.06 * abs(u) ** 6);
      return [sin(a) * r * 0.95, y, -0.016 + cos(a) * r * (1 - 0.12 * t)];
    },
    {
      junta: false,
      peso: (x, y) => [2, 3, liso(1.38, 1.6, y)],
      parte: PARTE.CABELO,
      ao: (i) => (i >= D ? 0.45 : 0.98 - 0.12 * (i / (D - 1))),
      uv: (i, j) => [(j / (C - 1)) * tex, (i / (D - 1)) * tex * 0.5],
      vira: true,
    },
  );
}
function bone(m) {
  const fora = { borda: (G) => mist(27, 12, liso(40, 130, G)), parte: PARTE.EXTRA, tex: 1 };
  casca(m, 9, 25, (G, l, t) => 0.0135 + 0.004 * liso(60, 90, l), fora);
  casca(m, 2, 25, (G, l, t) => (t ? 0.0135 : 0.0135), { ...fora, borda: (G) => mist(27, 12, liso(40, 130, G)) });
  m.grade(
    4,
    13,
    (i, j) => {
      const u = (j / 12) * 2 - 1,
        a = u * 1.12,
        t = [0, 0.6, 1, 0.97][i],
        r = 0.094 + t * 0.075 * (1 - 0.32 * u * u);
      return [
        sin(a) * (0.082 + t * 0.012),
        1.717 - 0.018 * t * t - 0.012 * u * u - (i === 3 ? 0.006 : 0),
        0.006 + cos(a) * r,
      ];
    },
    { junta: false, peso: so(3), parte: PARTE.EXTRA, ao: 0.95, uv: (i, j) => [0.5, 0.95], vira: true },
  );
  m.grade(
    3,
    13,
    (i, j) => {
      const u = (j / 12) * 2 - 1,
        a = u * 1.12,
        t = [1, 0.6, 0][i],
        r = 0.094 + t * 0.075 * (1 - 0.32 * u * u);
      return [sin(a) * (0.082 + t * 0.012), 1.711 - 0.018 * t * t - 0.012 * u * u, 0.006 + cos(a) * r];
    },
    { junta: false, peso: so(3), parte: PARTE.EXTRA, ao: 0.55, uv: (i, j) => [0.5, 0.95], vira: true },
  );
}
function capacete(m) {
  const C = 27,
    lat = [90, 72, 52, 34, 18, 4, -10, -24, -36, -42];
  const lon = (j) => (j / (C - 1)) * 2 * PI - PI,
    O = [0, 1.672, 0.004];
  m.grade(
    lat.length,
    C,
    (i, j) => {
      const e = (lat[i] / 180) * PI,
        a = lon(j),
        q = i === lat.length - 1 ? 0.8 : 1,
        fr = cos(a) > 0 ? 1 : 0,
        k = 1 + 0.1 * fr * liso(0, -36, lat[i]) * cos(a);
      return [sin(a) * cos(e) * 0.129 * q, O[1] + sin(e) * 0.139, O[2] + cos(a) * cos(e) * 0.146 * k * q];
    },
    {
      peso: so(3),
      parte: PARTE.EXTRA,
      uv: (i, j) => [j / (C - 1), 0.5 + lat[i] / 180],
      ao: (i) => (i > 8 ? 0.4 : 1),
      vira: true,
    },
  );
  m.grade(
    5,
    13,
    (i, j) => {
      const e = ((14 - i * 7.5) / 180) * PI,
        a = ((j / 12) * 2 - 1) * 1.28;
      return [sin(a) * cos(e) * 0.1325, O[1] + sin(e) * 0.142, O[2] + cos(a) * cos(e) * 0.1505];
    },
    { junta: false, peso: so(3), parte: PARTE.FIO, uv: (i, j) => [j / 12, 0.05], ao: 1, vira: true },
  );
}
function mochila(m) {
  const P = [
      [1.03, 0.1, 0.03],
      [1.045, 0.142, 0.07],
      [1.1, 0.152, 0.09],
      [1.2, 0.152, 0.092],
      [1.3, 0.146, 0.084],
      [1.37, 0.125, 0.064],
      [1.395, 0.07, 0.03],
    ],
    C = 17,
    op = { peso: (x, y) => [1, 2, liso(1.0, 1.15, y)], parte: PARTE.EXTRA, vira: true };
  m.grade(
    P.length,
    C,
    (i, j) => {
      const [y, w, d] = P[i],
        a = (j / (C - 1)) * PI * 2,
        s = sin(a),
        c = cos(a);
      return [Math.sign(s) * abs(s) ** 0.55 * w, y, -0.185 - Math.sign(c) * abs(c) ** 0.6 * d + 0.01];
    },
    { ...op, ao: 0.95, uv: (i, j) => [j / (C - 1), (P[i][0] - 1.03) / 0.37] },
  );
  m.grade(
    5,
    11,
    (i, j) => {
      const y = [1.075, 1.085, 1.15, 1.215, 1.225][i],
        w = [0.07, 0.108, 0.112, 0.105, 0.07][i],
        a = (j / 10) * PI,
        d = [0.0, 0.034, 0.042, 0.036, 0.0][i];
      return [cos(a) * w, y, -0.262 - sin(a) ** 0.6 * d];
    },
    { ...op, junta: false, ao: 0.9, uv: () => [0.5, 0.2] },
  );
  m.doisLados(() =>
    m.tubo(
      [
        [0.088, 1.385, -0.12],
        [0.1, 1.455, -0.05],
        [0.106, 1.44, 0.03],
        [0.108, 1.35, 0.098],
        [0.118, 1.24, 0.108],
        [0.142, 1.12, 0.06],
        [0.14, 1.07, -0.08],
      ],
      [0.013, 0.0135, 0.0135, 0.0135, 0.013, 0.011, 0.01],
      5,
      { peso: (x, y) => pesoTronco(min(x, 0.1), y, 0), parte: PARTE.EXTRA, ao: 0.85, uv: () => [0.5, 0.97] },
    ),
  );
}
function avental(m, b) {
  const an = [1.36, 1.3, 1.24, 1.17, 1.1, 1.03, 0.96, 0.88, 0.8, 0.72, 0.64],
    C = 13,
    R = [];
  m.grade(
    an.length,
    C,
    (i, j) => {
      const y = an[i],
        u = (j / (C - 1)) * 2 - 1,
        w = y > 1.17 ? 0.62 : 1.25,
        a = PI + u * w,
        d = [-sin(a), 0, -cos(a)];
      let r = (y > 0.86 ? acha(corpoTodo, [0, y, -0.012], d, 0.4, b) : 0) + 0.026;
      if (i) r = max(r, R[(i - 1) * C + j] - 0.004 + (y < 0.95 ? 0.004 : 0));
      R[i * C + j] = r;
      return [d[0] * r, y, -0.012 + d[2] * r];
    },
    {
      junta: false,
      peso: (x, y) =>
        y < 0.95 ? [0, 10, liso(0.95, 0.66, y) * 0.7 * min(1, x / 0.07)] : pesoTronco(min(x, 0.1), y, 0.1),
      parte: PARTE.EXTRA,
      uv: (i, j) => [j / (C - 1), i / (an.length - 1)],
      ao: 0.97,
      vira: true,
    },
  );
}
/** Colete por cima da camisa: mototáxi, segurança, polícia. */
function colete(m, b) {
  camiseta(m, b, { barra: 0.985, folga: 0.026, C: 25, gola: 0.075, parte: PARTE.EXTRA, frouxa: 0 });
}
function corrente(m) {
  for (let q = 0; q < 15; q++) {
    const a = -1.75 + q * 0.25,
      d = cos(a),
      r = 0.0052,
      c = [sin(a) * 0.084, 1.452 - max(0, d) * 0.088, -0.012 + 0.028 + max(-0.2, d) * 0.098 + 0.008];
    m.tubo(
      [
        [c[0] - cos(a) * 0.011, c[1] - sin(a) * 0.009 * (d > 0 ? 1 : 0.2), c[2]],
        [c[0] + cos(a) * 0.011, c[1] + sin(a) * 0.009 * (d > 0 ? 1 : 0.2), c[2]],
      ],
      [r, r],
      5,
      { peso: so(2), parte: PARTE.FIO, ao: 1.15, uv: () => [0.5, 0.6] },
    );
  }
}
function oculos(m) {
  m.doisLados(() => {
    m.grade(
      4,
      11,
      (i, j) => {
        const a = (j / 10) * PI * 2,
          r = [1.12, 1.1, 1, 0.02][i];
        return [
          0.0335 + cos(a) * 0.0235 * r + 0.002,
          1.6615 + sin(a) * 0.0165 * r * (1 + 0.12 * cos(a)),
          0.0985 + [-0.006, 0.0, 0.0015, 0.003][i] - 0.012 * (cos(a) * r) ** 2 * (cos(a) > 0 ? 1.3 : 0.2),
        ];
      },
      { peso: so(3), parte: PARTE.FIO, uv: (i) => [0.5, i < 2 ? 0.05 : 0.35], ao: 1, vira: true },
    );
    m.tubo(
      [
        [0.058, 1.667, 0.086],
        [0.074, 1.666, 0.05],
        [0.08, 1.662, -0.01],
      ],
      [0.0028, 0.0028, 0.0026],
      4,
      { peso: so(3), parte: PARTE.FIO, ao: 1, uv: () => [0.5, 0.05] },
    );
  });
  m.tubo(
    [
      [-0.011, 1.667, 0.1075],
      [0, 1.669, 0.1105],
      [0.011, 1.667, 0.1075],
    ],
    [0.0026, 0.0026, 0.0026],
    4,
    { peso: so(3), parte: PARTE.FIO, ao: 1, uv: () => [0.5, 0.05] },
  );
}

// ---------------------------------------------------------------- corpo inteiro para quem está longe
function longe(m, b) {
  const C = 9,
    g = volta(C),
    T = [0.86, 0.95, 1.06, 1.18, 1.3, 1.39, 1.44, 1.47],
    R = [];
  m.grade(
    T.length,
    C,
    (i, j) => {
      const y = T[T.length - 1 - i],
        a = g(j),
        d = [-sin(a), 0, -cos(a)];
      let r = acha(corpoTodo, [0, y, -0.012], d, y > 1.3 ? 0.17 : 0.4, b) + 0.012;
      if (i > 3) r = max(r, R[(i - 1) * C + j] - 0.012);
      R[i * C + j] = r;
      return [d[0] * r, y, -0.012 + d[2] * r];
    },
    {
      peso: pesoTronco,
      parte: PARTE.CAMISA,
      uv: (i, j) => [j / (C - 1), (T[T.length - 1 - i] - 0.83) / 0.66],
      vira: true,
    },
  );
  m.doisLados(() => {
    const S = [-0.1, -0.05, 0.0, 0.06, 0.15, 0.25, 0.32, 0.42, 0.525],
      K = 7,
      h = volta(K);
    m.grade(
      S.length,
      K,
      (i, j) => {
        const s = S[i],
          a = h(j),
          [o, U] = eixo(s),
          d = [-sin(a) * U[0], -sin(a) * U[1], -cos(a)],
          r = acha(corpoTodo, o, d, 0.075, b) + (s < 0.2 ? 0.01 : 0.003);
        return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r];
      },
      { peso: pesoOmbro, parte: PARTE.BRACO, uv: (i, j) => [j / (K - 1), max(0, S[i]) / 0.55], vira: true },
    );
    m.tubo(
      [
        [0, -0.52, 0],
        [0, -0.58, 0.004],
        [-0.012, -0.64, 0.004],
        [-0.034, -0.69, 0.002],
      ].map((p) => doBraco(...p)),
      [0.026, 0.034, 0.03, 0.02],
      5,
      { peso: pesoBraco, parte: PARTE.PELE, uv: () => [0.5, 0.06], ao: 1 },
    );
    const Y = [0.93, 0.84, 0.72, 0.6, 0.5, 0.42, 0.3, 0.18, 0.075];
    m.grade(
      Y.length,
      K,
      (i, j) => {
        const y = Y[i],
          a = h(j),
          d = [-sin(a), 0, -cos(a)];
        let r = acha(corpoTodo, [0.092, y, -0.008], d, 0.2, b) + 0.009;
        if (0.092 + d[0] * r < 0.002) r = (0.002 - 0.092) / d[0];
        return [0.092 + d[0] * r, y, -0.008 + d[2] * r];
      },
      { peso: pesoPerna, parte: PARTE.PERNA, uv: (i, j) => [j / (K - 1), Y[i] / 1.06], vira: true },
    );
    calcado(
      m,
      [0, 1, 3, 5, 7, 9].map((k) => PERFIL_TENIS[k]),
      7,
      {},
    );
  });
  cabeca(m, b, true);
  casca(m, 5, 9, (G, l, t) => 0.02 * (1 - 0.5 * liso(0.8, 1, t)), { longe: true });
}

// ---------------------------------------------------------------- cachorro caramelo, bola
/** Usa os mesmos 16 ossos: 0 corpo, 2 pescoço, 3 cabeça, 1 rabo; patas em 4-5, 7-8 (frente) e 10-11, 13-14 (trás). */
export const CAO = {
  alt: 0.36,
  frente: 0.17,
  tras: -0.19,
  lado: 0.062,
  coxa: 0.17,
  canela: 0.19,
  pescoco: [0, 0.43, 0.22],
  cabeca: [0, 0.545, 0.31],
  rabo: [0, 0.43, -0.27],
};
const campoCao = (x, y, z) => {
  let d = elip(x, y, z, 0, 0.39, 0.12, 0.085, 0.105, 0.15);
  d = une(d, elip(x, y, z, 0, 0.4, -0.12, 0.072, 0.08, 0.17), 0.07);
  d = une(d, elip(x, y, z, 0.03, 0.385, -0.21, 0.05, 0.08, 0.07), 0.05);
  d = une(d, cone(x, y, z, 0, 0.42, 0.18, 0, 0.55, 0.3, 0.068, 0.05), 0.05);
  d = une(d, elip(x, y, z, 0, 0.57, 0.33, 0.056, 0.055, 0.07), 0.03);
  d = une(d, cone(x, y, z, 0, 0.555, 0.37, 0, 0.545, 0.445, 0.035, 0.022), 0.025);
  return d;
};
function cachorro(m) {
  const P = [
      [0.4, -0.31],
      [0.4, -0.27],
      [0.395, -0.2],
      [0.4, -0.1],
      [0.395, 0],
      [0.39, 0.09],
      [0.4, 0.17],
      [0.44, 0.23],
      [0.49, 0.265],
      [0.54, 0.295],
      [0.565, 0.33],
      [0.56, 0.37],
      [0.552, 0.41],
      [0.547, 0.45],
      [0.546, 0.468],
    ],
    C = 13,
    K = campoCao,
    dir = (i) => {
      const a = P[max(0, i - 1)],
        b = P[min(P.length - 1, i + 1)],
        l = hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
  const peso = (x, y, z) => (z > 0.24 ? [2, 3, liso(0.25, 0.33, z + (y - 0.5) * 0.5)] : [0, 2, liso(0.1, 0.25, z)]);
  m.grade(
    P.length,
    C,
    (i, j) => {
      const [y, z] = P[i],
        [dy, dz] = dir(i),
        a = (j / (C - 1)) * PI * 2,
        d = [sin(a), cos(a) * dz, -cos(a) * dy];
      let r = 0;
      for (let k = 0; k < 14; k++) {
        const s = K(abs(d[0] * r), y + d[1] * r, z + d[2] * r);
        r -= s * 0.9;
        if (r > 0.16) break;
      }
      return [
        d[0] * max(0.002, min(0.16, r)),
        y + d[1] * max(0.002, min(0.16, r)),
        z + d[2] * max(0.002, min(0.16, r)),
      ];
    },
    {
      campo: K,
      peso,
      parte: PARTE.EXTRA,
      ao: (i, j, p) => 0.72 + 0.28 * liso(0.28, 0.42, p[1]),
      uv: (i, j, p) => [0.5, p[2] > 0.4 && p[1] < 0.56 ? 0.45 : p[1] < 0.33 ? 0.45 : 0.15],
    },
  );
  const pele = (o, pr = 0.15) => ({ peso: so(o), parte: PARTE.EXTRA, ao: 1, uv: () => [0.5, pr] });
  m.doisLados(() => {
    for (const [z, o, r] of [
      [CAO.frente, 4, 0.034],
      [CAO.tras, 10, 0.042],
    ])
      m.tubo(
        [
          [CAO.lado, 0.37, z],
          [CAO.lado, 0.28, z + (o === 4 ? 0 : 0.012)],
          [CAO.lado, 0.19, z - (o === 4 ? 0.004 : 0.018)],
          [CAO.lado, 0.1, z - (o === 4 ? 0.002 : 0.012)],
          [CAO.lado, 0.03, z],
          [CAO.lado, 0.012, z + 0.03],
        ],
        [r, r * 0.92, r * 0.62, r * 0.5, r * 0.55, r * 0.5],
        7,
        { ...pele(o), peso: (x, y) => [o, o + 1, liso(0.23, 0.16, y)], uv: (i) => [0.5, i > 3 ? 0.45 : 0.15] },
      );
    m.grade(
      4,
      7,
      (i, j) => {
        const a = (j / 6) * PI * 2,
          r = [1, 0.92, 0.6, 0.05][i];
        return [
          0.036 + 0.014 * i * 0.7 + cos(a) * 0.012 * r,
          0.612 + [0, -0.012, -0.04, -0.062][i] + sin(a) * 0.006,
          0.305 + sin(a) * 0.024 * r + i * 0.004,
        ];
      },
      pele(3, 0.75),
    );
    m.tubo(
      [
        [0.026, 0.578, 0.378],
        [0.028, 0.578, 0.386],
      ],
      [0.009, 0.0085],
      6,
      pele(3, 0.97),
    );
  });
  m.tubo(
    [
      [0, 0.552, 0.462],
      [0, 0.553, 0.474],
    ],
    [0.0135, 0.012],
    7,
    pele(3, 0.97),
  );
  m.tubo(
    [
      [0, 0.42, -0.27],
      [0, 0.47, -0.33],
      [0, 0.55, -0.355],
      [0, 0.62, -0.33],
    ],
    [0.02, 0.018, 0.015, 0.009],
    6,
    pele(1),
  );
}
function bola(m) {
  m.grade(
    9,
    15,
    (i, j) => {
      const e = (i / 8) * PI,
        a = (j / 14) * PI * 2;
      return [sin(e) * cos(a) * 0.115, cos(e) * 0.115, sin(e) * sin(a) * 0.115];
    },
    { peso: so(0), parte: PARTE.EXTRA, ao: 1, uv: (i, j) => [j / 14, i / 8] },
  );
}
/** Prancheta de papelão, caixa de isopor, celular: caixinhas que vão na mão. */
const caixinha = (o, x0, x1, y0, y1, z0, z1) => (m) => {
  const q = (a, u, v) =>
    m.grade(2, 2, (i, j) => [0, 1, 2].map((k) => a[k] + u[k] * i + v[k] * j), {
      junta: false,
      peso: so(o),
      parte: PARTE.EXTRA,
      ao: 1,
      uv: (i, j) => [j, i],
    });
  const X = x1 - x0,
    H = y1 - y0,
    Z = z1 - z0;
  q([x1, y0, z0], [0, H, 0], [0, 0, Z]);
  q([x0, y0, z1], [0, H, 0], [0, 0, -Z]);
  q([x0, y1, z0], [0, 0, Z], [X, 0, 0]);
  q([x0, y0, z1], [0, 0, -Z], [X, 0, 0]);
  q([x0, y0, z1], [0, H, 0], [X, 0, 0]);
  q([x1, y0, z0], [0, H, 0], [-X, 0, 0]);
};

/** Receita de cada peça. A geometria só nasce quando alguém usa (ver Elenco). */
export const PECAS = {
  tronco: [(m, b) => troncoNu(m, b)],
  camiseta: [(m, b) => camiseta(m, b)],
  mangaCurta: [manga(0.02, 0.165, 12, 0.021, 1)],
  mangaLonga: [manga(0.02, 0.515, 19, 0.009, 1.7)],
  bracos: [
    doisLadosDe((m, b) =>
      tuboDoBraco(m, b, ANEIS_BRACO, 0, ANEIS_BRACO.length, 15, (t) => (t ? 0.002 * (1 - liso(0.2, 0.4, t)) : -0.01), {
        campo: corpoTodo,
        peso: pesoOmbro,
        parte: PARTE.PELE,
        uv: (i, j) => [j / 14, 0.02 + (max(0, ANEIS_BRACO[i]) / 0.535) * 0.46],
      }),
    ),
  ],
  maos: [doisLadosDe((m) => mao(m, false)), false],
  punhos: [doisLadosDe((m) => mao(m, true)), false],
  calca: [(m, b) => calca(m, b)],
  bermuda: [(m, b) => calca(m, b, { ate: 0.5, boca: 0.036, folga: 0.015, L: 10, pilha: 0 })],
  sunga: [(m, b) => calca(m, b, { ate: 0.83, boca: 0.009, folga: 0.009, L: 6, pilha: 0 })],
  saia: [saia],
  pernas: [
    doisLadosDe((m, b) =>
      perna(m, b, 0.93, 0.075, 20, 14, () => 0, {
        campo: corpoTodo,
        peso: pesoPerna,
        parte: PARTE.PELE,
        uv: (i, j) => [j / 13, 0.52 + (i / 19) * 0.46],
      }),
    ),
  ],
  tenis: [doisLadosDe((m) => calcado(m, PERFIL_TENIS, 15, {})), false],
  chinelo: [doisLadosDe((m) => peDescalco(m)), false],
  cabeca: [(m, b) => cabeca(m, b)],
  bone: [bone, false],
  capacete: [capacete, false],
  mochila: [mochila, false],
  avental: [avental],
  colete: [colete],
  corrente: [corrente, false],
  oculos: [oculos, false],
  longe: [longe],
  cao: [cachorro, false],
  bola: [bola, false],
  celular: [caixinha(9, ...[-0.004, 0.004, -0.075, 0.075, -0.037, 0.037]), false],
};
for (const k in CABELOS) PECAS['cabelo:' + k] = [CABELOS[k], false];
export const geometria = (nome) => peca(PECAS[nome][0], PECAS[nome][1] !== false);
