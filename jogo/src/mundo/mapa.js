// O bairro como dados: ruas, quarteirões, relevo e lugares. Sem Three.js, para que
// física, trânsito, GPS, minimapa e malha 3D leiam exatamente a mesma verdade.
// Eixos em metros: x cresce para leste, z cresce para o sul (praia). Norte é o morro.
import { suave } from '../nucleo/util.js';

export const T = { MATO: 0, ASFALTO: 1, CALCADA: 2, LOTE: 3, TERRA: 4, AREIA: 5, VIELA: 6, ESCADA: 7, CALCADAO: 8, MORRO: 9, GRAMA: 10 };
const ELEV = [0, 0, 0.14, 0.14, 0.14, 0, 0, 0, 0.14, 0, 0.14];

export const LIMITE = { x0: -158, x1: 158, z0: -187, z1: 147 };
export const NIVEL_MAR = -1.0;
export const NIVEL_ENCHENTE = -0.1;

// Quarteirões (só a parte de dentro da calçada).
export const QUADRAS = [];
const colunas = [[-132, -78], [-62, -8], [8, 62], [78, 132]];
const linhas = [[-42, 12], [28, 80]];
const usos = [['casas', 'praca', 'campo', 'casas'], ['casas', 'casas', 'casas', 'casas']];
linhas.forEach(([z0, z1], l) => colunas.forEach(([x0, x1], c) => {
  QUADRAS.push({ id: 'ABCD'[c] + (l + 1), x0, x1, z0, z1, uso: usos[l][c] });
}));

export const VIELAS = [
  [-112, 112, -99, -91], [-112, 112, -139, -131], // ruas de nível
  [-4, 4, -91, -55], [-64, -56, -131, -99], [56, 64, -131, -99], [-4, 4, -167, -139], // ladeiras
  [-24, 24, -187, -167], // mirante
];
export const ESCADAS = [[-32, -28, -91, -58], [18, 22, -131, -99]];

export const RETANGULOS = [
  [T.MATO, -180, 180, -215, 175],
  [T.LOTE, -166, 166, -58, 97],
  [T.MORRO, -113, 113, -188, -58],
  ...QUADRAS.map((q) => [T.CALCADA, q.x0 - 3, q.x1 + 3, q.z0 - 3, q.z1 + 3]),
  ...QUADRAS.map((q) => [{ casas: T.LOTE, praca: T.GRAMA, campo: T.TERRA }[q.uso], q.x0, q.x1, q.z0, q.z1]),
  [T.CALCADA, -148, -145, -58, 97], [T.CALCADA, 145, 148, -58, 97], [T.CALCADA, -148, 148, -58, -55],
  [T.CALCADAO, -166, 166, 97, 106],
  [T.AREIA, -180, 180, 106, 175],
  [T.ASFALTO, -145, 145, 83, 97], [T.ASFALTO, -145, 145, 15, 25], [T.ASFALTO, -145, 145, -55, -45],
  ...[-140, -70, 0, 70, 140].map((x) => [T.ASFALTO, x - 5, x + 5, -55, 97]),
  ...VIELAS.map((v) => [T.VIELA, ...v]),
  ...ESCADAS.map((e) => [T.ESCADA, ...e]),
];

const RX = -180, RZ = -215, RW = 360, RH = 390;
const raster = new Uint8Array(RW * RH);
for (const [t, x0, x1, z0, z1] of RETANGULOS)
  for (let z = z0; z < z1; z++) raster.fill(t, (z - RZ) * RW + x0 - RX, (z - RZ) * RW + x1 - RX);

export function tipoEm(x, z) {
  const i = Math.floor(x) - RX, j = Math.floor(z) - RZ;
  return i < 0 || j < 0 || i >= RW || j >= RH ? T.MATO : raster[j * RW + i];
}

// Perfil do morro: patamares nas ruas de nível, subida suave entre eles.
const PERFIL = [[-62, 0], [-89, 8], [-101, 8], [-129, 17], [-141, 17], [-166, 25], [-215, 25]];
function perfil(z) {
  if (z >= -62) return 0;
  for (let i = 1; i < PERFIL.length; i++) {
    const [za, ha] = PERFIL[i - 1], [zb, hb] = PERFIL[i];
    if (z >= zb) return ha + (hb - ha) * suave((za - z) / (za - zb));
  }
  return 25;
}
const praia = (z) => (z > 106 ? -(z - 106) * 0.036 : 0);
const encosta = (x, z) => (Math.abs(x) > 114 && z < -60 ? (Math.abs(x) - 114) * 0.4 * suave((-60 - z) / 30) : 0);

/** Relevo sem os detalhes pequenos: é o que a malha do chão desenha. */
export function relevo(x, z, t = tipoEm(x, z)) {
  let h = perfil(z) + praia(z) + encosta(x, z) + ELEV[t];
  if (t === T.ASFALTO && Math.abs(z + 50) <= 5 && x > -62 && x < -8) {
    const k = (x + 35) / 27; // baixada que alaga
    h -= 0.55 * (1 - k * k) ** 2;
  }
  return h;
}

// eixo = direção de quem passa por cima
export const LOMBADAS = [
  { x: 70, z: -2, eixo: 'z', meia: 5 }, { x: 70, z: -30, eixo: 'z', meia: 5 },
  { x: 38, z: -50, eixo: 'x', meia: 5 }, { x: 14, z: -50, eixo: 'x', meia: 5 },
  { x: -38, z: 20, eixo: 'x', meia: 5 }, { x: 105, z: 20, eixo: 'x', meia: 5 },
  { x: -70, z: 55, eixo: 'z', meia: 5 }, { x: -40, z: 90, eixo: 'x', meia: 7 }, { x: 40, z: 90, eixo: 'x', meia: 7 },
  { x: -30, z: -95, eixo: 'x', meia: 4 }, { x: 30, z: -95, eixo: 'x', meia: 4 }, { x: -34, z: -135, eixo: 'x', meia: 4 },
];
const LOMB_L = 3, LOMB_H = 0.13;

export const BURACOS = [
  { x: 53, z: 21.5, r: 0.9 }, { x: 71.5, z: -16, r: 1.0 }, { x: 25, z: -48, r: 0.9 }, { x: 1.6, z: -72, r: 0.8 },
  { x: -47, z: -94, r: 0.9 }, { x: 44, z: -96.5, r: 0.8 }, { x: -61, z: -114, r: 0.8 }, { x: -1.4, z: -150, r: 0.8 },
  { x: -72, z: 4, r: 1.0 }, { x: 98, z: 87, r: 1.0 }, { x: -22, z: 92, r: 0.9 }, { x: 13, z: 18.6, r: 0.9, avisado: true },
];

// Rampa: sobe de x,z na direção yaw. comp = comprimento, larg = largura.
export const RAMPAS = [
  { x: 30, z: 118, yaw: Math.PI / 2, comp: 5, larg: 2.6, alt: 1.15 },
  { x: -118, z: 20, yaw: Math.PI / 2, comp: 4.2, larg: 2.4, alt: 0.9 },
];

/** Altura real do chão. `roda` liga os detalhes que só pneu sente (degraus). */
export function altura(x, z, roda = false) {
  const t = tipoEm(x, z);
  let h = relevo(x, z, t);
  if (t === T.ASFALTO || t === T.VIELA) {
    for (const l of LOMBADAS) {
      const d = l.eixo === 'x' ? x - l.x : z - l.z, a = l.eixo === 'x' ? z - l.z : x - l.x;
      if (Math.abs(d) < LOMB_L / 2 && Math.abs(a) < l.meia) h += LOMB_H * Math.cos((d / LOMB_L) * Math.PI) ** 2;
    }
    for (const b of BURACOS) {
      const q = ((x - b.x) ** 2 + (z - b.z) ** 2) / (b.r * b.r);
      if (q < 1) h -= 0.12 * (1 - q) ** 2;
    }
  } else if (t === T.ESCADA && roda) h += 0.045 * Math.sin((z / 0.9) * Math.PI * 2);
  for (const r of RAMPAS) {
    const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw);
    const f = dx * s + dz * c, l = dx * c - dz * s;
    if (f > 0 && f < r.comp && Math.abs(l) < r.larg / 2) h += (f / r.comp) * r.alt;
  }
  return h;
}

/** Profundidade da água num ponto (mar ou rua alagada). */
export function agua(x, z) {
  if (z > 120) return Math.max(0, NIVEL_MAR - relevo(x, z));
  if (z < -45 && z > -55 && x > -62 && x < -8) return Math.max(0, NIVEL_ENCHENTE - relevo(x, z));
  return 0;
}

export const LOCAIS = {
  casa: { nome: 'Casa da mãe', x: -26, z: 26.3, cor: '#7fd1ff' },
  padaria: { nome: 'Padaria Dona Cida', x: 24, z: 26.4, cor: '#ffd23f' },
  mirante: { nome: 'Mirante do Sabiá', x: 0, z: -176, cor: '#ff7a59' },
  oficina: { nome: 'Oficina do Neco', x: 40, z: 26.4, cor: '#9be564' },
  bar: { nome: 'Bar do Tião', x: -105, z: 81.6, cor: '#ff9f5a' },
};

// Portas que podem receber entrega nos bicos.
export const ENTREGAS = [
  { nome: 'Rosângela', lugar: 'na Avenida Beira-Mar', x: -34, z: 81.6 },
  { nome: 'Seu Osvaldo', lugar: 'na Rua do Campo', x: 96, z: -43.4 },
  { nome: 'Kelly', lugar: 'na rua de cima do morro', x: -84, z: -132.4 },
  { nome: 'Tio Beto', lugar: 'na rua do meio do morro', x: 86, z: -97.6 },
  { nome: 'Marquinhos', lugar: 'no quiosque da praia', x: 74, z: 103 },
  { nome: 'Dona Zilda', lugar: 'na Rua da Feira', x: -104, z: 26.4 },
];

// Grafo das ruas para o GPS. peso > 1 = o GPS evita (feira, enchente).
const nos = [], arestas = [];
const no = (x, z) => nos.push({ x, z }) - 1;
const grade = [-50, 20, 90].map((z) => [-140, -70, 0, 70, 140].map((x) => no(x, z)));
const liga = (a, b, peso = 1) => arestas.push([a, b, peso]);
grade.forEach((l, j) => l.forEach((n, i) => {
  if (i) liga(l[i - 1], n, j === 0 && i === 2 ? 1.6 : 1);
  if (j) liga(grade[j - 1][i], n, j === 1 && i === 2 ? 3 : 1);
}));
{
  const [a, b1, b2, c1, c2, d, m] = [[0, -95], [-60, -95], [60, -95], [-60, -135], [60, -135], [0, -135], [0, -174]].map((p) => no(...p));
  const pontas = [[-110, -95], [110, -95], [-110, -135], [110, -135]].map((p) => no(...p));
  [[grade[0][2], a], [a, b1], [a, b2], [b1, c1], [b2, c2], [c1, d], [c2, d], [d, m], [b1, pontas[0]], [b2, pontas[1]], [c1, pontas[2]], [c2, pontas[3]]].forEach(([p, q]) => liga(p, q));
}
export const GRAFO = { nos, arestas };
