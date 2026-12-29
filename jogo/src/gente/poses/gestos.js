// Quem está parado não vira poste: olha em volta, coça a cabeça, cruza o braço, puxa a camisa.
import { pose, sv } from './base.js';

const { sin, max, PI } = Math;

// ---------------------------------------------------------------- à toa: o que o corpo faz sozinho quando a gente está parado
const vai = (n, v, k) => {
  pose[n] += (v - pose[n]) * k;
};
/** Leva um braço (l: 0 = esquerdo, 1 = direito) até uma posição A = [ombro, abre, torce, cotovelo, gira o punho, dobra o punho, quanto abre no caminho, quanto encosta no corpo]. A torção chega por último e o braço abre no meio, para a mão não passar por dentro do corpo. */
export const braco = (l, A, k) => {
  const q = k * k;
  const v = A[6] ? A[6] * sin(PI * k) : 0;
  if (l) {
    vai('omD', A[0], k);
    vai('abD', A[1], k);
    pose.abD += v;
    vai('gD', A[2], q);
    vai('cotD', A[3], k);
    vai('tD', A[4], q);
    vai('dD', A[5], k);
    vai('folgaD', 0, k);
    vai('encostaD', A[7] ?? 0, k);
  } else {
    vai('omE', A[0], k);
    vai('abE', A[1], k);
    pose.abE += v;
    vai('gE', A[2], q);
    vai('cotE', A[3], k);
    vai('tE', A[4], q);
    vai('dE', A[5], k);
    vai('folgaE', 0, k);
    vai('encostaE', A[7] ?? 0, k);
  }
};
/** Mexida da mão que já está no lugar: ombro, abertura, cotovelo e punho. */
const mexe = (l, om, ab, cot, d) => {
  if (l) {
    pose.omD += om;
    pose.abD += ab;
    pose.cotD += cot;
    pose.dD += d;
  } else {
    pose.omE += om;
    pose.abE += ab;
    pose.cotE += cot;
    pose.dE += d;
  }
};
// posições em que a mão encosta de verdade no alvo, achadas por conta (erro de 1 a 3 mm) com a mão fora do corpo
export const MAO = {
  cabeca: [-2.43, 0.6, 0.78, -1.57, -0.98, 0.47, 0],
  nuca: [-2.7, 0.59, 0.61, -2.2, -0.21, 0.53, 0],
  queixo: [-0.69, 0.22, 0.64, -2.37, -1.02, -0.24, 0.1],
  nariz: [-1.06, 0.22, 0.59, -2.21, -0.82, -0.39, 0],
  boca: [-1.23, 0.03, 0.73, -1.94, -1.32, -0.14, 0.1],
  calor: [-0.19, 0.63, 0.66, -2.02, -0.71, 0.39, 0],
  relogio: [-0.58, 0.18, 0.95, -1.47, 0.8, 0.18, 0],
  palma: [-0.13, 0.22, 0.61, -1.19, -1.42, 0.53, 0.1],
  cruzaB: [-0.73, 0.13, 1.46, -1.41, -0.74, 0.09, 0.1, 1],
  cruzaC: [-0.82, 0.09, 1.39, -1.56, -0.72, -0.04, 0.1, 0.6],
  atras: [0.62, 0.35, 1.16, -1.32, 0.45, 0.1, 0.95, 1],
  lombar: [0.95, 0.69, 1.0, -1.8, -1.5, -0.52, 0.8, 1],
  cintura: [0.94, 0.55, 0.24, -1.89, 0.08, -0.56, 0.5, 1],
  bolso: [0.21, 0.72, 1.07, -1.21, -0.94, -0.4, 0, 1],
};
/** Cada gesto: [quanto dura, o que faz]. k = peso (entra e sai macio), u = segundos desde o começo, l = lado, m = +1 no braço direito, −1 no esquerdo. */
const GESTOS = {
  olha: [
    4.8,
    (k, u, l, m) => {
      const a = sv(u / 0.55) - sv((u - 1.8) / 0.7);
      const b = sv((u - 2.1) / 0.7) - sv((u - 4) / 0.6);
      const v = (a * 0.95 - b * 0.8) * m;
      vai('cabY', v, k);
      vai('giro', v * 0.28, k);
      vai('cabX', -0.03 + 0.05 * b, k);
      pose.quadY += v * 0.07 * k;
    },
  ],
  cabeca: [
    3.4,
    (k, u, l, m) => {
      const r = sin(u * 19) * sv((u - 0.5) / 0.2) * k;
      braco(l, MAO.cabeca, k);
      mexe(l, 0, 0, r * 0.05, r * 0.2);
      vai('cabX', 0.14, k);
      vai('cabY', 0.14 * m, k);
      vai('cabZ', 0.1 * m, k);
    },
  ],
  nuca: [
    3.6,
    (k, u, l, m) => {
      const r = sin(u * 7.5) * sv((u - 0.6) / 0.3) * k;
      braco(l, MAO.nuca, k);
      mexe(l, r * 0.03, 0, r * 0.05, r * 0.1);
      vai('cabX', 0.24, k);
      vai('cabY', 0.2 * m, k);
      vai('cabZ', 0, k);
    },
  ],
  queixo: [
    5.0,
    (k, u, l, m) => {
      const r = sin(u * 5.5) * 0.02 * k;
      braco(l, MAO.queixo, k);
      mexe(l, 0, 0, r, r * 3);
      braco(1 - l, MAO.cruzaB, k);
      vai('cabX', 0.06, k);
      vai('cabY', sin(u * 0.9) * 0.12, k);
      vai('cabZ', 0.06 * m, k);
    },
  ],
  nariz: [
    2.0,
    (k, u, l, m) => {
      const r = sin(u * 17) * sv((u - 0.35) / 0.15) * k;
      braco(l, MAO.nariz, k);
      mexe(l, 0, r * 0.03, 0, 0);
      vai('cabX', 0.08, k);
      vai('cabY', -0.08 * m, k);
      vai('cabZ', 0, k);
    },
  ],
  boceja: [
    3.6,
    (k, u, l) => {
      const q = sv((u - 0.4) / 0.6) * (1 - sv((u - 2.6) / 0.6));
      braco(l, MAO.boca, k);
      vai('cabX', -0.16 * q, k);
      vai('cabY', 0, k);
      vai('cabZ', 0, k);
      vai('tronco', -0.07 * q, k);
      vai('boca', 0.85 * q, k);
      if (q > 0.5) pose.olhos = 0;
    },
  ],
  calor: [
    4.0,
    (k, u, l, m) => {
      const r = sin(u * 15) * sv((u - 0.5) / 0.2) * (1 - sv((u - 3.2) / 0.3)) * k;
      braco(l, MAO.calor, k);
      mexe(l, r * 0.035, 0, r * 0.05, 0);
      vai('cabX', -0.05, k);
      vai('cabY', -0.5 * m * sv((u - 0.8) / 0.6), k);
      vai('boca', 0.28, k);
    },
  ],
  relogio: [
    3.2,
    (k, u) => {
      braco(0, MAO.relogio, k);
      vai('cabX', 0.4, k);
      vai('cabZ', 0, k);
      vai('cabY', 0.1, k);
      pose.cabY += sin(u * 9) * 0.1 * sv((u - 2) / 0.4) * k;
    },
  ],
  cintura: [
    5.6,
    (k, u) => {
      braco(0, MAO.cintura, k);
      braco(1, MAO.cintura, k);
      vai('tronco', -0.02, k);
      vai('cabY', sin(u * 1.1) * 0.55, k);
      pose.quadZ += sin(u * 0.8) * 0.03 * k;
    },
  ],
  mao: [
    5.0,
    (k, u, l, m) => {
      braco(l, MAO.cintura, k);
      vai('cabY', -0.35 * m + sin(u * 0.9) * 0.3, k);
      vai('quadZ', 0.05 * m, k);
      vai('lado', 0.02 * m, k);
    },
  ],
  bracos: [
    4.4,
    (k, u) => {
      const s = sin((u - 0.2) * 3.2);
      const f = max(0, s);
      const a = max(0, -s);
      braco(0, [0.05 - 0.85 * f + 0.6 * a, 0.12 + 0.1 * a, 0.2 + 0.25 * f, -0.2 - 0.5 * f - 0.1 * a, 0, 0.1], k);
      braco(1, [0.05 - 0.8 * f + 0.62 * a, 0.12 + 0.1 * a, 0.2 + 0.2 * f, -0.2 - 0.45 * f - 0.1 * a, 0, 0.1], k);
      pose.tronco += (0.05 * f - 0.05 * a) * k;
      vai('cabY', sin(u * 0.8) * 0.4, k);
    },
  ],
  lombar: [
    4.6,
    (k, u) => {
      const q = sv((u - 0.6) / 0.7) * (1 - sv((u - 3.3) / 0.6));
      braco(0, MAO.lombar, k);
      braco(1, MAO.lombar, k);
      vai('tronco', -0.2 * q, k);
      vai('cabX', -0.22 * q, k);
      vai('cabY', 0, k);
      vai('giro', sin((u - 1) * 2.2) * 0.12 * q, k);
    },
  ],
  pescoco: [
    3.8,
    (k, u) => {
      vai('cabZ', sin(u * 1.65) * 0.42, k);
      vai('cabY', 0, k);
      vai('cabX', 0.05, k);
      mexe(0, 0.08 * k, 0.05 * k, 0, 0);
      mexe(1, 0.08 * k, 0.05 * k, 0, 0);
    },
  ],
  cruza: [
    6.0,
    (k, u, l) => {
      braco(l, MAO.cruzaC, k);
      braco(1 - l, MAO.cruzaB, k);
      vai('cabY', sin(u * 0.9) * 0.5, k);
    },
  ],
  atras: [
    6.0,
    (k, u) => {
      braco(0, MAO.atras, k);
      braco(1, MAO.atras, k);
      vai('cabY', sin(u * 0.8) * 0.45, k);
      vai('tronco', -0.03, k);
    },
  ],
  bolso: [
    5.4,
    (k, u, l) => {
      braco(l, MAO.bolso, k);
      vai('cabY', sin(u + 1) * 0.6, k);
    },
  ],
  palma: [
    3.4,
    (k, u, l, m) => {
      braco(l, MAO.palma, k);
      mexe(l, 0, 0, 0, sin(u * 3) * 0.12 * k);
      vai('cabX', 0.42, k);
      vai('cabY', -0.14 * m, k);
      vai('cabZ', 0, k);
    },
  ],
  chuta: [
    2.6,
    (k, u, l, m) => {
      const s = sin((u - 0.5) * 7) * sv((u - 0.5) / 0.2) * (1 - sv((u - 1.8) / 0.3));
      const c = (0.16 + 0.2 * s) * k;
      const j = (0.34 - 0.24 * s) * k;
      if (l) {
        pose.cxD -= c;
        pose.jlD += j;
        pose.peD = -(pose.cxD + pose.jlD) + 0.3 * k;
      } else {
        pose.cxE -= c;
        pose.jlE += j;
        pose.peE = -(pose.cxE + pose.jlE) + 0.3 * k;
      }
      vai('cabX', 0.4, k);
      vai('cabY', -0.15 * m, k);
    },
  ],
};
const LISTAS = {
  solto: [
    'olha',
    'cabeca',
    'bracos',
    'olha',
    'cintura',
    'nuca',
    'calor',
    'cruza',
    'olha',
    'nariz',
    'pescoco',
    'bolso',
    'boceja',
    'chuta',
    'olha',
    'queixo',
    'lombar',
    'palma',
    'mao',
    'atras',
  ],
  perto: ['nariz', 'mao', 'queixo', 'cruza', 'nuca', 'bolso', 'atras', 'cabeca'],
  espera: ['olha', 'relogio', 'bracos', 'olha', 'cintura', 'pescoco', 'chuta', 'cruza', 'calor', 'boceja'],
  senta: ['olha', 'nariz', 'cabeca', 'olha', 'nuca', 'boceja', 'palma'],
};
const TEMPO = 6.8;
const dado = (n, s) => {
  const v = sin(n * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const qual = (n, s, t) => Math.floor(dado(n, s) * t);
/** Soma um gesto na pose que já está pronta. t: há quanto tempo está parado; sem: número da pessoa (cada uma tem o seu ritmo); peso: 0 desliga. */
export function aToa(t, sem = 0, peso = 1, lista = 'solto') {
  if (peso < 0.01 || t < 0) return pose;
  const L = LISTAS[lista];
  const n = Math.floor(t / TEMPO);
  const v = t - n * TEMPO - 0.3 - dado(n, sem + 3) * 0.5;
  let i = qual(n, sem, L.length);
  if (n && L[i] === L[qual(n - 1, sem, L.length)]) i = (i + 1) % L.length;
  const G = GESTOS[L[i]];
  const dur = G[0];
  if (v <= 0 || v >= dur) return pose;
  const l = dado(n, sem + 9) > 0.35 ? 1 : 0;
  G[1](sv(v / 0.6) * (1 - sv((v - dur + 0.6) / 0.6)) * peso, v, l, l ? 1 : -1);
  return pose;
}
/** Um gesto só, pelo nome (bancada, testes e cenas). */
export function gesto(nome, u, l = 1, k = 1) {
  const G = GESTOS[nome];
  G[1](sv(u / 0.6) * (1 - sv((u - G[0] + 0.6) / 0.6)) * k, u, l, l ? 1 : -1);
  return pose;
}
export const NOMES_GESTO = Object.keys(GESTOS);
export const duraGesto = (n) => GESTOS[n][0];
