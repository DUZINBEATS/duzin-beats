// Mão e antebraço param na roupa. Cada blusa e cada calça de estúdio tem um perfil: até onde o pano vai, por altura e direção.
// O braço que entrar nele é empurrado para fora, dobrando no cotovelo; o que era para encostar (mão na cintura, braço cruzado) encosta.
// Assim a mesma pose serve no magro, no barrigudo e em quem está de terno.

const { hypot, atan2, exp, max, min, sqrt, PI } = Math;

const POMO = 0.045; // perto das pontas do perfil o empurrão some aos poucos

/** O que se mede no braço: [0 antebraço ou 1 mão, distância da junta para a ponta, para o lado do dedão, para dentro da palma, grossura]. */
const PONTOS = [
  [0, 0.04, 0, 0, 0.052],
  [0, 0.12, 0, 0, 0.047],
  [0, 0.2, 0, 0, 0.04],
  [1, 0, 0, 0, 0.039],
  [1, 0.05, 0, 0, 0.041],
  [1, 0.09, 0, 0, 0.032],
  [1, 0.07, 0.042, 0, 0.02],
  [1, 0.07, -0.032, 0, 0.02],
  [1, 0.12, 0.034, 0, 0.018],
  [1, 0.12, -0.026, 0, 0.018],
  [1, 0.1, 0.052, 0.036, 0.02],
];

// como o perfil está guardado (`PERFIL` em ferramentas/gente/estudio_pacote.py)
let BAIXO;
let PASSO;
let BANDAS;
let RUMOS;
let ALTO;
/** Perfis das blusas e calças do pacote de estúdio, na ordem das peças: em metros a partir do meio do corpo. */
export function perfis({ meta, v }) {
  ({ baixo: BAIXO, passo: PASSO, bandas: BANDAS, rumos: RUMOS } = meta.perfil);
  ALTO = BAIXO + PASSO * (BANDAS - 1);
  const n = BANDAS * RUMOS;
  const R = Float32Array.from(v.r, (x) => x * meta.perfil.escala);
  return Array.from({ length: R.length / n }, (_, i) => R.subarray(i * n, (i + 1) * n));
}

/** O perfil de uma pessoa: a blusa e a calça dela, com a barriga e o quadril dela (a mesma conta de `corpulencia`, em estudio-shader.js). */
export function perfilDe(cima, baixo, corpo, quadril) {
  const R = new Float32Array(BANDAS * RUMOS);
  for (let b = 0; b < BANDAS; b++) {
    const y = BAIXO + b * PASSO;
    const barriga = exp(-(((y - 1.06) / 0.17) ** 2));
    const anca = exp(-(((y - 0.9) / 0.13) ** 2));
    const peito = exp(-(((y - 1.32) / 0.14) ** 2));
    const lado = 1 + corpo * (0.24 * barriga + 0.16 * anca + 0.07 * peito) + quadril * 0.11 * anca;
    for (let a = 0; a < RUMOS; a++) {
      const k = b * RUMOS + a;
      const r = max(cima?.[k] ?? 0, baixo?.[k] ?? 0);
      const x = r * Math.sin((a / RUMOS) * 2 * PI) * lado;
      const z = r * Math.cos((a / RUMOS) * 2 * PI);
      const frente = z > 0 ? 0.08 * barriga + 0.018 * anca + 0.016 * peito : -0.024 * barriga - 0.02 * anca;
      R[k] = hypot(x, z + corpo * frente - (z < 0 ? quadril * 0.03 * anca : 0));
    }
  }
  return R;
}
/** Quanto o pano vai naquela altura e direção, sem degrau entre uma casa e outra. */
function raio(R, x, y, z) {
  const u = (y - BAIXO) / PASSO;
  const b = min(BANDAS - 2, u | 0);
  const s = u - b;
  const t = (atan2(x, z) / (2 * PI) + 1) * RUMOS;
  const a = t | 0;
  const f = t - a;
  const i = a % RUMOS;
  const j = (a + 1) % RUMOS;
  const k = b * RUMOS;
  const l = k + RUMOS;
  return (R[k + i] * (1 - f) + R[k + j] * f) * (1 - s) + (R[l + i] * (1 - f) + R[l + j] * f) * s;
}

const n = new Float64Array(3); // para onde o pano empurra, no mundo
/** Quanto um ponto do mundo está dentro do pano (negativo: fora). D e o: ficha e começo da pessoa, com os ossos do tronco já escritos. */
function dentro(D, o, R, x, y, z) {
  for (let osso = 2; osso >= 0; osso--) {
    const i = o + osso * 12;
    const a = x - D[i + 3];
    const b = y - D[i + 7];
    const c = z - D[i + 11];
    const sy = D[i + 1] ** 2 + D[i + 5] ** 2 + D[i + 9] ** 2;
    const py = (D[i + 1] * a + D[i + 5] * b + D[i + 9] * c) / sy;
    if (osso && py < (osso === 2 ? 1.19 : 1.06)) continue;
    if (py <= BAIXO || py >= ALTO) return -1;
    const sx = D[i] ** 2 + D[i + 4] ** 2 + D[i + 8] ** 2;
    const sz = D[i + 2] ** 2 + D[i + 6] ** 2 + D[i + 10] ** 2;
    const px = (D[i] * a + D[i + 4] * b + D[i + 8] * c) / sx;
    const pz = (D[i + 2] * a + D[i + 6] * b + D[i + 10] * c) / sz;
    const r = hypot(px, pz) || 1e-6;
    const u = px / r / sqrt(sx);
    const w = pz / r / sqrt(sz);
    n[0] = D[i] * u + D[i + 2] * w;
    n[1] = D[i + 4] * u + D[i + 6] * w;
    n[2] = D[i + 8] * u + D[i + 10] * w;
    return (raio(R, px, py, pz) - r) * min(1, (py - BAIXO) / POMO, (ALTO - py) / POMO);
  }
  return -1;
}
/** Gira as colunas de M da direção a para a direção b, pelo caminho mais curto. */
function gira(M, ax, ay, az, bx, by, bz) {
  const x = ay * bz - az * by;
  const y = az * bx - ax * bz;
  const z = ax * by - ay * bx;
  const f = 1 / (1 + ax * bx + ay * by + az * bz + 1e-6);
  for (let j = 0; j < 3; j++) {
    const p = M[j];
    const q = M[4 + j];
    const r = M[8 + j];
    const u = y * r - z * q;
    const v = z * p - x * r;
    const w = x * q - y * p;
    M[j] = p + u + (y * w - z * v) * f;
    M[4 + j] = q + v + (z * u - x * w) * f;
    M[8 + j] = r + w + (x * v - y * u) * f;
  }
}
/** Leva o punho até (x, y, z): o cotovelo continua do lado em que está. A: braço, N: antebraço, Z: mão (que não gira). */
function leva(A, N, Z, x, y, z) {
  const sx = A[3];
  const sy = A[7];
  const sz = A[11];
  const ax = N[3] - sx;
  const ay = N[7] - sy;
  const az = N[11] - sz;
  const bx = Z[3] - N[3];
  const by = Z[7] - N[7];
  const bz = Z[11] - N[11];
  const l1 = hypot(ax, ay, az);
  const l2 = hypot(bx, by, bz);
  let d = hypot(x - sx, y - sy, z - sz);
  const ux = (x - sx) / d;
  const uy = (y - sy) / d;
  const uz = (z - sz) / d;
  d = max(Math.abs(l1 - l2) + 0.01, min(d, (l1 + l2) * 0.9995));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = sqrt(max(0, l1 * l1 - a * a));
  const j = ax * ux + ay * uy + az * uz;
  const qx = ax - ux * j;
  const qy = ay - uy * j;
  const qz = az - uz * j;
  const m = h / (hypot(qx, qy, qz) || 1);
  const ex = ux * a + qx * m; // cotovelo, a partir do ombro
  const ey = uy * a + qy * m;
  const ez = uz * a + qz * m;
  gira(A, ax / l1, ay / l1, az / l1, ex / l1, ey / l1, ez / l1);
  gira(N, bx / l2, by / l2, bz / l2, (ux * d - ex) / l2, (uy * d - ey) / l2, (uz * d - ez) / l2);
  N[3] = sx + ex;
  N[7] = sy + ey;
  N[11] = sz + ez;
  Z[3] = sx + ux * d;
  Z[7] = sy + uy * d;
  Z[11] = sz + uz * d;
}

/**
 * Tira um braço de dentro da roupa. s: 1 no esquerdo, -1 no direito.
 * encosta (0 a 1): a pose quer a mão tocando o corpo, então puxa para perto o que ficou longe.
 */
export function desvia(D, o, R, A, N, Z, s, encosta) {
  for (let volta = 0; volta < 5; volta++) {
    let q = -1;
    let ux = 0;
    let uy = 0;
    let uz = 0;
    for (let i = 0; i < PONTOS.length; i++) {
      const [mao, ponta, lado, palma, grosso] = PONTOS[i];
      const M = mao ? Z : N;
      const x = M[3] - M[0] * s * palma - M[1] * ponta + M[2] * lado;
      const y = M[7] - M[4] * s * palma - M[5] * ponta + M[6] * lado;
      const z = M[11] - M[8] * s * palma - M[9] * ponta + M[10] * lado;
      const e = dentro(D, o, R, x, y, z) + grosso;
      if (e <= q) continue;
      q = e;
      ux = n[0];
      uy = n[1];
      uz = n[2];
    }
    if (q < -0.12) return;
    if (q < 0) q *= volta ? 0 : encosta;
    if (Math.abs(q) < 0.0015) return;
    leva(A, N, Z, Z[3] + ux * q, Z[7] + uy * q, Z[11] + uz * q);
  }
}
