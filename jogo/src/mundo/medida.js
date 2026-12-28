// A régua que leva a PLANTA para o MUNDO.
// A vila foi desenhada numa planta de ruas estreitas, e é nela que casa, loja, beco e praça continuam sendo escritos.
// No mundo o quarteirão tem o mesmo tamanho: quem cresce é o meio da rua, a calçada, a praia e, um pouco, o morro.
// Quem CONSTRÓI escreve na planta; quem JOGA (física, trânsito, gente, GPS, mapa) só enxerga o mundo.
import { limita } from '../nucleo/util.js';

/** Régua reta por pedaços, com um nó em cada metro da planta. trechos: [de, até, quanto cada metro vira]. */
class Regua {
  constructor(de, ate, trechos, [p0, m0], base = 1) {
    this.de = de;
    this.ate = ate;
    const n = (this.n = ate - de);
    const T = (this.T = new Float64Array(n + 1));
    const passo = new Float64Array(n).fill(base);
    for (const [a, b, k] of trechos) passo.fill(k, a - de, b - de);
    for (let i = 0; i < n; i++) T[i + 1] = T[i] + passo[i];
    const o = m0 - (T[Math.floor(p0) - de] + (passo[Math.floor(p0) - de] ?? 0) * (p0 - Math.floor(p0)));
    for (let i = 0; i <= n; i++) T[i] += o;
    this.pista = new Int16Array(Math.ceil((T[n] - T[0]) * 2) + 2);
    for (let q = 0, i = 0; q < this.pista.length; q++) {
      while (i < n - 1 && T[i + 1] <= T[0] + q / 2) i++;
      this.pista[q] = i;
    } // atalho da volta: de que nó começar a procurar
  }
  /** Da planta para o mundo. */
  vai(v) {
    const T = this.T;
    const q = v - this.de;
    if (q <= 0) return T[0] + q;
    if (q >= this.n) return T[this.n] + q - this.n;
    const i = Math.floor(q);
    return T[i] + (T[i + 1] - T[i]) * (q - i);
  }
  /** Do mundo para a planta. */
  volta(V) {
    const T = this.T;
    const q = V - T[0];
    if (q <= 0) return this.de + q;
    if (V >= T[this.n]) return this.ate + V - T[this.n];
    let i = this.pista[Math.floor(q * 2)];
    while (T[i + 1] < V) i++;
    return this.de + i + (V - T[i]) / (T[i + 1] - T[i]);
  }
}

// ---------------------------------------------------------------- quanto cada coisa cresce
const RUAS_X = [-350, -285, -215, -140, -70, 0, 70, 140, 215, 285, 350];
/** Meia pista no mundo: rua comum, Avenida do Sabiá e Avenida da Praia. */
export const MEIA = { rua: 7.5, sabia: 11, praia: 11.5, nivel: 5.2, ladeira: 5 };
// calçada de 3 m vira 4: o metro do meio dobra, então a porta e o meio-fio continuam com tudo que tinham em volta
const calcadas = (c, m) => [
  [c + m + 1, c + m + 2, 2],
  [c - m - 2, c - m - 1, 2],
];

/** Norte-sul. Vale para a vila inteira. */
const REGUA_Z = new Regua(
  -260,
  190,
  [
    [-260, -58, 1.06],
    [-136, -134, 2],
    [-96, -94, 2], // morro: um pouco mais comprido, e rua de nível de 10 m
    [-51, -49, 7],
    [-57, -56, 2],
    [-44, -43, 2],
    [19, 21, 3.5],
    ...calcadas(20, 5),
    [89, 91, 5.5],
    [81, 82, 2],
    [100, 101, 5],
    [108, 140, 1.5], // calçadão e areia
  ],
  [20, 20],
);
/** Leste-oeste, em cada altura da vila: cidade, morro com mata e parque, beira da praia. */
const CIDADE = new Regua(
  -400,
  400,
  RUAS_X.flatMap((c) => [[c - 1, c + 1, 3.5], ...calcadas(c, 5)]),
  [0, 0],
);
const FORA = 1.0924;
const MORRO = new Regua(
  -400,
  400,
  [
    [1, 139],
    [-139, -1],
  ]
    .map((t) => [...t, FORA])
    .concat([
      [-1, 1, 1.75],
      [139, 141, 1.5],
      [-141, -139, 1.5],
      [141, 148, 1.07],
      [-148, -141, 1.07],
      [148, 400, (CIDADE.vai(400) - 163.03) / 252],
      [-400, -148, (CIDADE.vai(400) - 163.03) / 252],
    ]),
  [0, 0],
);
const ORLA = new Regua(-400, 400, [[-400, 400, CIDADE.vai(400) / 400]], [0, 0]);
// dentro do condomínio não passa rua larga: ele estica por igual, do muro ao muro
const CX0 = 221.5;
const CX1 = 343.5;
const WX0 = CIDADE.vai(CX0);
const WX1 = CIDADE.vai(CX1);
const KC = (WX1 - WX0) / (CX1 - CX0);
const CONDO = { vai: (x) => WX0 + (x - CX0) * KC, volta: (X) => CX0 + (X - WX0) / KC };

const B = { regua: null, k: 0 }; // com quem a régua da cidade se mistura nesta altura, e quanto
function mistura(z, noCondo) {
  B.k = 0;
  if (z < -58) {
    B.regua = MORRO;
    B.k = Math.min(1, (-58 - z) / 3);
  } else if (z > 97) {
    B.regua = ORLA;
    B.k = Math.min(1, (z - 97) / 3);
  } else if (noCondo && z > -45 && z < 18) {
    B.regua = CONDO;
    B.k = z < -43.5 ? (z + 45) / 1.5 : z > 15.2 ? (18 - z) / 2.8 : 1;
  }
  return B.k;
}
export const paraZ = (z) => REGUA_Z.vai(z);
export const daZ = (Z) => REGUA_Z.volta(Z);
/** x da planta → x do mundo, na altura z (da planta). */
export function paraX(x, z) {
  const k = mistura(z, x > CX0 && x < CX1);
  if (k === 0) return CIDADE.vai(x);
  if (k === 1) return B.regua.vai(x);
  const a = CIDADE.vai(x);
  return a + (B.regua.vai(x) - a) * k;
}
/** x do mundo → x da planta. Atenção: aqui z já é o da planta. */
export function daX(X, z) {
  const k = mistura(z, X > WX0 && X < WX1);
  if (k === 0) return CIDADE.volta(X);
  if (k === 1) return B.regua.volta(X);
  const R = B.regua;
  const a = CIDADE.volta(X);
  const b = R.volta(X);
  let p = Math.min(a, b);
  let q = Math.max(a, b); // na emenda das duas réguas: a resposta está entre elas
  for (let i = 0; i < 16; i++) {
    const m = (p + q) / 2;
    const u = CIDADE.vai(m);
    if (u + (R.vai(m) - u) * k < X) p = m;
    else q = m;
  }
  return (p + q) / 2;
}
/** Ponto da planta no mundo. */
export const W = (x, z) => ({ x: paraX(x, z), z: paraZ(z) });
/** Coisa com x e z (e o que mais tiver) levada da planta para o mundo. */
export const leva = (o) => ({ ...o, ...W(o.x, o.z) });
/** Retângulo: cada lado vai para o seu lugar. */
export const levaCaixa = (o) => {
  const m = (o.z0 + o.z1) / 2;
  return { ...o, x0: paraX(o.x0, m), x1: paraX(o.x1, m), z0: paraZ(o.z0), z1: paraZ(o.z1) };
};

// ---------------------------------------------------------------- em que medida se está construindo
/** 0 = já no mundo; 1 = na planta, e tudo estica com ela; 2 = peça dura: muda de lugar mas não de tamanho. */
export const M = { modo: 0, dx: 0, dz: 0 };
/** Constrói em coordenada de planta. */
export function naPlanta(faz) {
  const { modo, dx, dz } = M;
  M.modo = 1;
  try {
    return faz();
  } finally {
    M.modo = modo;
    M.dx = dx;
    M.dz = dz;
  }
}
/** Constrói em coordenada de mundo. */
export function noMundo(faz) {
  const { modo, dx, dz } = M;
  M.modo = 0;
  try {
    return faz();
  } finally {
    M.modo = modo;
    M.dx = dx;
    M.dz = dz;
  }
}
/** Peça dura com o pé em (x, z). */
export function firme(x, z, faz) {
  if (M.modo !== 1) return faz();
  M.dx = paraX(x, z) - x;
  M.dz = paraZ(z) - z;
  M.modo = 2;
  try {
    return faz();
  } finally {
    M.modo = 1;
  }
}
/** Faz de uma função (x, z, …) uma peça dura. */
export const dura =
  (f) =>
  (x, z, ...r) =>
    M.modo === 1 ? firme(x, z, () => f(x, z, ...r)) : f(x, z, ...r);
/** Onde cai no mundo um ponto escrito na medida em que se está construindo. */
export const aqui = (x, z) => (M.modo === 1 ? [paraX(x, z), paraZ(z)] : M.modo === 2 ? [x + M.dx, z + M.dz] : [x, z]);
/** Caixa [x0, x1, z0, z1] na medida de agora → no mundo. */
export const aquiCaixa = (x0, x1, z0, z1) => {
  if (M.modo === 0) return [x0, x1, z0, z1];
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  return [aqui(x0, mz)[0], aqui(x1, mz)[0], aqui(mx, z0)[1], aqui(mx, z1)[1]];
};
export const dentroDe = (v, a, b) => limita(v, a, b);
