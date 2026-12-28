// O passo: caminhada, trote e pique. No apoio o pé fica preso no chão e a perna é resolvida a partir dele, por isso não
// patina; no ar a perna segue ângulos de gente correndo de verdade. O resto do corpo vem em poses.js.
const { sin, cos, max, min, hypot, atan2, acos, PI } = Math;
const G = PI / 180;
const COXA = 0.432;
const CANELA = 0.443;
const N = 40;
/** Todo mundo é um tico mais baixo que o molde: a cidade fica grande em volta. O passo encolhe junto, então o pé não patina. */
export const ALTURA = 0.955;
const lim = (v, a, b) => max(a, min(b, v));
const suave = (x) => {
  x = lim(x, 0, 1);
  return x * x * (3 - 2 * x);
};
export const SOLA = [
  [-0.075, -0.055],
  [-0.075, 0.125],
  [-0.06, 0.195],
]; // calcanhar, bola e ponta do pé, medidos do tornozelo (y, z)

/** Coxa e joelho para o tornozelo chegar em (dy, dz) medido do quadril. Devolve em P[0] e P[1]. */
export const P = new Float64Array(2);
export function alcanca(dy, dz) {
  const d = min(COXA + CANELA - 0.004, hypot(dy, dz));
  const base = atan2(dz, -dy);
  P[0] = -(base + acos(lim((COXA * COXA + d * d - CANELA * CANELA) / (2 * COXA * d), -1, 1)));
  P[1] = PI - acos(lim((COXA * COXA + CANELA * CANELA - d * d) / (2 * COXA * CANELA), -1, 1));
  return P;
}
/** Curva lisa que passa pelos pontos [x, y]. */
function curva(K, x) {
  let i = 0;
  while (i < K.length - 2 && x > K[i + 1][0]) i++;
  const a = K[max(0, i - 1)];
  const b = K[i];
  const c = K[i + 1];
  const d = K[min(K.length - 1, i + 2)];
  const h = c[0] - b[0];
  const t = lim((x - b[0]) / h, 0, 1);
  const m0 = ((c[1] - a[1]) / (c[0] - a[0] || 1)) * h;
  const m1 = ((d[1] - b[1]) / (d[0] - b[0] || 1)) * h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1;
}

/**
 * v: velocidade em que este jeito é natural · T: segundos por ciclo · s: parte do ciclo com o pé no chão · z0: calcanhar na pisada, à frente do quadril.
 * H, sobe, u0: altura do quadril, quanto oscila e em que ponto do ciclo está mais baixo. pe: inclinação do pé no apoio [fração, graus].
 * voo: perna no ar [fração do ciclo, quadril para a frente, joelho dobrado, inclinação do pé], em graus.
 */
function jeito({ v, T, s, z0, H, sobe, u0, pe, voo }) {
  const L = v * T * s;
  const tab = new Float32Array((2 * N + 1) * 3);
  const alt = (u) => H - sobe * cos(4 * PI * (u - u0));
  const apoio = (u) => {
    // o pé está parado no mundo: vai para trás na velocidade do corpo
    const w = curva(pe, u / s) * G;
    const c = cos(w);
    const k = sin(w);
    let y = -9;
    let q = 0;
    for (let i = 0; i < 3; i++) {
      const b = -(SOLA[i][0] * c - SOLA[i][1] * k);
      if (b > y) {
        y = b;
        q = i;
      }
    }
    const z = z0 - (L * u) / s + (SOLA[q][1] - SOLA[0][1]) - (SOLA[q][1] * c + SOLA[q][0] * k);
    alcanca(y - alt(u), z);
    return [P[0], P[1], w];
  };
  const e = 0.02;
  const K = [s - 2 * e, s - e, s].map((u) => [u, ...apoio(u)]);
  for (const [u, h, j, w] of voo) K.push([u, -h * G, j * G, w * G]);
  for (const u of [0, e, 2 * e]) K.push([1 + u, ...apoio(u)]);
  for (let i = 0; i <= 2 * N; i++) {
    const p = i / N;
    let r;
    if (p <= 1) r = apoio(p * s);
    else {
      const u = s + (p - 1) * (1 - s);
      r = [1, 2, 3].map((n) =>
        curva(
          K.map((o) => [o[0], o[n]]),
          u,
        ),
      );
    }
    tab.set(r, i * 3);
  }
  return { v, s, L, tab };
}
const CAMINHA = jeito({
  v: 1.6,
  T: 0.97,
  s: 0.62,
  z0: 0.3,
  H: 0.915,
  sobe: 0.025,
  u0: 0.06,
  pe: [
    [0, -20],
    [0.13, 0],
    [0.5, 0],
    [0.64, 7],
    [0.82, 28],
    [1, 56],
  ],
  voo: [
    [0.7, 10, 60, 56],
    [0.76, 21, 62, 44],
    [0.85, 31, 42, 11],
    [0.93, 33, 14, -17],
  ],
});
const TROTA = jeito({
  v: 3.3,
  T: 0.7,
  s: 0.355,
  z0: 0.2,
  H: 0.9,
  sobe: 0.028,
  u0: 0.16,
  pe: [
    [0, -8],
    [0.12, 0],
    [0.48, 0],
    [0.62, 10],
    [0.8, 34],
    [1, 58],
  ],
  voo: [
    [0.45, -6, 42, 64],
    [0.55, 13, 80, 74],
    [0.65, 34, 96, 64],
    [0.75, 48, 82, 34],
    [0.85, 49, 46, -4],
    [0.94, 38, 18, -14],
  ],
});
const PIQUE = jeito({
  v: 5.7,
  T: 0.605,
  s: 0.268,
  z0: 0.22,
  H: 0.897,
  sobe: 0.025,
  u0: 0.115,
  pe: [
    [0, 3],
    [0.12, 1],
    [0.4, 3],
    [0.6, 18],
    [0.8, 42],
    [1, 66],
  ],
  voo: [
    [0.34, -15, 50, 84],
    [0.44, 6, 102, 104],
    [0.54, 35, 122, 90],
    [0.64, 61, 110, 50],
    [0.74, 72, 80, 8],
    [0.84, 63, 44, -18],
    [0.93, 43, 18, -13],
  ],
});

/** Quanto de cada jeito nesta velocidade. k = tamanho do passo de quem anda devagar. */
export const M = { a: 1, b: 0, c: 0, k: 1, s: 0.62, L: 1, r: 0, v: -1 };
export function mede(vel) {
  const v = vel / ALTURA;
  if (v === M.v) return M;
  const b = suave((v - 1.9) / 1.2);
  const c = suave((v - 3.45) / 2.05);
  M.v = v;
  M.c = c;
  M.b = b * (1 - c);
  M.a = 1 - b;
  M.k = lim(0.3 + 0.7 * (v / 1.5), 0.3, 1.16);
  M.r = b;
  M.s = M.a * CAMINHA.s + M.b * TROTA.s + c * PIQUE.s;
  M.L = M.a * CAMINHA.L * M.k + M.b * TROTA.L + c * PIQUE.L;
  return M;
}
/** Quanto a fase anda por segundo (radianos) nesta velocidade: passo do tamanho certo, pé sem patinar. */
export const passada = (v) => {
  if (v < 0.02) return 0;
  const m = mede(v);
  return (2 * PI * v * m.s) / (m.L * ALTURA);
};

/** Uma perna. u = posição no ciclo, 0 quando o pé encosta. Escreve coxa, joelho e inclinação do pé em O; devolve se está no chão. */
export const O = new Float64Array(3);
export function perna(u) {
  u -= Math.floor(u);
  const m = M;
  const chao = u < m.s;
  const p = (chao ? u / m.s : 1 + (u - m.s) / (1 - m.s)) * N;
  const i = min(2 * N - 1, p | 0);
  const f = p - i;
  let k = i * 3;
  for (let q = 0; q < 3; q++, k++) {
    let x = 0;
    if (m.a) {
      const t = CAMINHA.tab;
      const y = t[k] + (t[k + 3] - t[k]) * f;
      x += y * m.a * m.k;
    }
    if (m.b) {
      const t = TROTA.tab;
      x += (t[k] + (t[k + 3] - t[k]) * f) * m.b;
    }
    if (m.c) {
      const t = PIQUE.tab;
      x += (t[k] + (t[k + 3] - t[k]) * f) * m.c;
    }
    O[q] = x;
  }
  return chao;
}
/** Altura da parte mais baixa da sola, medida do quadril, com o pé inclinado em w. */
export function sola(cx, jl, w) {
  const c = cos(w);
  const s = sin(w);
  const y = -COXA * cos(cx) - CANELA * cos(cx + jl);
  return min(y - 0.075 * c + 0.055 * s, y - 0.075 * c - 0.125 * s, y - 0.06 * c - 0.195 * s);
}
