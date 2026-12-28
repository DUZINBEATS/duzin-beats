// Represa do Tucano, em números: lago, cânion, poço, serra, túnel, estrada, deques e lugares.
// O lugar é inventado; a inspiração é a paisagem das represas de Minas: água verde, paredão de pedra e bar que boia.
// Tudo que sai daqui já está na medida do MUNDO. Por dentro a conta é feita num papel próprio, deslocado por DX e DZ.
// Sem Three.js e sem importar o mapa: é o mapa que importa daqui.
import { suave, mistura } from '../../nucleo/util.js';
import { daX, daZ } from './medida.js';
import * as planta from './planta.js';

const { min, max, abs, hypot, sin, cos, floor, ceil } = Math;
const { T } = planta;
/** Do papel da represa para o mundo. */
const DX = 38.5;
const DZ = -10.5;
const X = (x) => x + DX;
const Z = (z) => z + DZ;
const caixa = (o) => ({ ...o, x0: X(o.x0), x1: X(o.x1), z0: Z(o.z0), z1: Z(o.z1) });
const ponto = (o) => ({ ...o, x: X(o.x), z: Z(o.z) });
/** Onde a vila acaba e a serra começa. */
export const VILA_X1 = 412.5;
/** O pedaço de mundo da represa. nivel: a linha da água. limite: até onde se anda para leste. */
export const REP = { x0: VILA_X1, x1: 1040.5, z0: -296, z1: 226, nivel: -0.9, limite: X(944) };

// ---------------------------------------------------------------- água: distância até a margem (negativa dentro d'água)
const CANION = [
  [735, -92, 13],
  [724, -122, 10.5],
  [744, -150, 9],
  [736, -178, 8.5],
  [758, -203, 9.5],
  [772, -222, 17],
];
const ENSEADA = [
  [580, -88, 12],
  [578, -100, 9],
];
const ilhas = [
  [820, -50, 10],
  [545, -62, 6],
];
const poco = { x: 572, z: -138, r: 17 };
/** Caminho de madeira entre o píer da enseada e o poço, no fundo da fenda. */
const trilhaPoco = [
  [584, -103, 3.1],
  [577, -110, 3.1],
  [574, -118.5, 3.3],
  [571.5, -123, 6.4],
];
const segmento = (x, z, a, b) => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return [hypot(x - a[0] - dx * t, z - a[1] - dz * t), t];
};
function corredor(x, z, L, folga = 0) {
  let d = 1e9;
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1];
    const b = L[i];
    if (x < min(a[0], b[0]) - 60 || x > max(a[0], b[0]) + 60 || z < min(a[1], b[1]) - 60 || z > max(a[1], b[1]) + 60) {
      d = min(d, 40);
      continue;
    }
    const [e, t] = segmento(x, z, a, b);
    d = min(d, e - mistura(a[2] ?? folga, b[2] ?? folga, t));
  }
  return d;
}
const junta = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
/** Lago grande, enseada e cânion. Lembra a última resposta: quem monta a grade pergunta o mesmo ponto duas, três vezes. */
let ultX;
let ultZ;
let ultD;
function beira(x, z) {
  if (x === ultX && z === ultZ) return ultD;
  const qx = abs(x - 715) - 170;
  const qz = abs(z + 37) - 17;
  let d = hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - 45;
  d +=
    suave((-48 - z) / 30) * (5.5 * sin(x * 0.033 + 0.9) + 3 * sin(x * 0.079 + 2.1)) +
    suave((x - 820) / 60) * 6 * sin(z * 0.06 + 1.2); // ponta de pedra e enseada pequena
  d = junta(d, hypot(x - 905, z + 115) - 42, 18);
  if (z < -60) {
    if (x > 640 && x < 850) d = junta(d, corredor(x, z, CANION), 9);
    if (x < 660) d = junta(d, corredor(x, z, ENSEADA), 6);
  }
  const solto = z > 0 ? 0.35 : 1;
  d += (1.5 * sin(x * 0.071 + z * 0.052) + 0.8 * sin(x * 0.19 - z * 0.13)) * solto;
  for (const [ix, iz, r] of ilhas) d = max(d, r + 0.9 * sin(x * 0.4 + z * 0.3) - hypot(x - ix, z - iz));
  ultX = x;
  ultZ = z;
  return (ultD = d);
}
/** O poço de água turquesa, separado do lago por pedra. */
const beiraDoPoco = (x, z) => hypot(x - poco.x, (z - poco.z) * 1.08) - poco.r + 0.9 * sin(x * 0.5) * cos(z * 0.4);
const pertoDoPoco = (x, z) => z < -92 && x > 520 && x < 630;

// ---------------------------------------------------------------- estrada: [x, z, altura], arredondada
const TRACADO = [
  [354, -50, 0],
  [382, -50, 0],
  [438, -50, 7],
  [456, -50, 7],
  [471, -43, 6.1],
  [480, -28, 4.1],
  [482, -9, 1.3],
  [482, 7, 0.1],
  [483, 32, 0],
  [490, 48, 0],
  [505, 55, 0],
  [560, 55, 0],
  [700, 55, 0],
  [800, 55, 0],
  [905, 55, 0],
];
const tunel = { x0: 382, x1: 438, z: -50 };
/** meia: do meio até a parede. alt: do chão ao teto. */
export const TUNEL = { x0: X(tunel.x0), x1: X(tunel.x1), z: Z(tunel.z), meia: 6.1, alt: 6.6, sobe: 7 };
/** Meia largura do asfalto. */
export const PISTA = 5.4;
const estr = [];
for (let i = 0; i < TRACADO.length - 1; i++) {
  // Catmull-Rom: passa por todos os pontos, sem quina
  const p = (k) => TRACADO[max(0, min(TRACADO.length - 1, k))];
  const a = p(i - 1);
  const b = p(i);
  const c = p(i + 1);
  const d = p(i + 2);
  const L = hypot(c[0] - b[0], c[1] - b[1]);
  const reto = L > 40 || i < 2;
  const n = max(1, ceil(L / 3));
  for (let k = 0; k < n; k++) {
    const t = k / n;
    const t2 = t * t;
    const t3 = t2 * t;
    const q = (j) =>
      reto
        ? b[j] + (c[j] - b[j]) * t
        : 0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
    estr.push([q(0), q(1), b[2] + (c[2] - b[2]) * suave(t)]);
  }
}
estr.push(TRACADO.at(-1));
export const ESTRADA = estr.map(([x, z, h]) => [X(x), Z(z), h]);
const daEstrada = { d: 1e9, h: 0 };
/** Distância até o meio da estrada (fora do túnel) e a altura dela ali. */
function estrada(x, z) {
  daEstrada.d = 1e9;
  if (z < -78 || z > 78 || (x > tunel.x0 && x < tunel.x1)) return daEstrada; // por cima do túnel a serra fica inteira
  for (let i = 1; i < estr.length; i++) {
    const a = estr[i - 1];
    const b = estr[i];
    if (
      x < min(a[0], b[0]) - 18 ||
      x > max(a[0], b[0]) + 18 ||
      z < min(a[1], b[1]) - 18 ||
      z > max(a[1], b[1]) + 18 ||
      (b[0] > tunel.x0 + 1 && a[0] < tunel.x1 - 1)
    )
      continue;
    const [d, t] = segmento(x, z, a, b);
    if (d < daEstrada.d) {
      daEstrada.d = d;
      daEstrada.h = a[2] + (b[2] - a[2]) * t;
    }
  }
  return daEstrada;
}

// ---------------------------------------------------------------- chão feito por gente
/** Cais, estacionamento, calçadão e condomínio: chão plano, na altura zero. */
const retalhos = [
  [T.CALCADA, 488, 503, -3, 31],
  [T.PARALELO, 490, 501, 11, 29.6], // marina e estacionamento
  [T.CALCADAO, 540, 642, 42, 47.5], // calçada da prainha
  [T.CALCADAO, 640, 661, 25, 47.5], // largo na boca da passarela do bar
  [T.GRAMA, 700, 930, 25, 88],
  [T.CALCADA, 700, 905, 49.5, 60.5],
  [T.PARALELO, 694, 905, 51, 59],
];
const plano = (x, z) => {
  let m = 1e9;
  for (let k = 0; k < retalhos.length; k++) {
    const r = retalhos[k];
    m = min(m, max(r[1] - x, x - r[2], r[3] - z, z - r[4]));
  }
  return m;
};

// ---------------------------------------------------------------- relevo
const onda = (x, z) =>
  2.6 * sin(x * 0.047 + z * 0.021 + 1.1) + 2.1 * sin(z * 0.055 - x * 0.018) + 1.1 * sin(x * 0.13 + z * 0.11);
/** Altura da última linha da vila: a serra nasce dela, sem degrau. */
const naDivisa = (Zm) => {
  const b = daZ(Zm);
  return planta.relevo(daX(VILA_X1 - 0.01, b), b, T.MATO);
};
/** A terra antes de a água e a estrada cortarem. */
function bruto(x, z) {
  const o = onda(x, z);
  const mar = 1 - suave((z - 142) / 52);
  const serra =
    suave((x - 374) / 24) * (1 - suave((x - 418) / 36)) * (37 + 1.7 * o) * mistura(0.62, 1, suave((120 - z) / 90)); // a serra do túnel
  const vale = 7 * suave((x - 410) / 30) * suave((20 - z) / 34) * (1 - suave((x - 484) / 18)); // o mirante fica num degrau
  const chapada = (26 + o * 0.9) * suave((-72 - z + 9 * suave((x - 520) / 60) * -1) / 24) * suave((x - 420) / 40); // em cima dos paredões
  const sul = (15 + 0.9 * o) * suave((z - 93) / 26) * suave((x - 400) / 40);
  const leste = (23 + o) * suave((x - 934) / 34) * suave((x - 420) / 40);
  let h = max(serra, chapada, sul, leste) + vale * (1 - suave((serra + chapada) / 30));
  if (mar < 1) h = h * mar - 4 * (1 - mar);
  return x < 398 ? max(mistura(naDivisa(Z(z)), h, suave((x - 374) / 24)), min(h, 6)) : h;
}
const fendaDoPoco = (x, z) => (x > 540 && x < 620 && z < -92 && z > -170 ? corredor(x, z, trilhaPoco, 3.1) : 1e9);
/** Distância até a rocha ser cortada: água, poço ou a fenda da trilha. O paredão nasce onde isto passa de CORTE. */
const recorte = (x, z) => min(beira(x, z), pertoDoPoco(x, z) ? min(beiraDoPoco(x, z), fendaDoPoco(x, z)) : 1e9);
const rochoso = (b) => suave((b - 2.5) / 9);
function terraExata(x, z) {
  const b = bruto(x, z);
  const rocha = rochoso(b);
  const m = min(beira(x, z), pertoDoPoco(x, z) ? beiraDoPoco(x, z) : 1e9);
  let h = b;
  if (m <= 0)
    h = min(
      h,
      REP.nivel -
        min(5.4, mistura(-m * 0.24, 0.6 - m * 1.5, max(rocha * suave((-84 - z) / 30), suave((-56 - z) / 60)))),
    ); // no raso da areia o fundo desce devagar; encostado na pedra já é fundo
  else h = min(h, REP.nivel + m * mistura(0.27, 12, rocha));
  if (rocha > 0) {
    const f = fendaDoPoco(x, z);
    if (f < 0) h = 0.25;
    else if (m > 0 && f < 6) h = min(h, 0.25 + f * 12);
  }
  const e = estrada(x, z);
  if (e.d < 17) h = e.d < 6.6 ? e.h : mistura(e.h, h, suave((e.d - 6.6) / 9));
  const p = plano(x, z);
  if (p <= 0) h = 0;
  else if (p < 5) h = mistura(h, mistura(0, h, suave(p / 5)), suave((e.d - 5.4) / 3));
  return h; // o pátio manda no terreno, e a estrada manda no pátio
}

// Contas caras, resposta barata: tudo fica guardado numa grade de 2 m e quem pergunta recebe a média dos quatro cantos.
const P = 2;
const LG = (REP.x1 - REP.x0) / P + 1;
const AL = (REP.z1 - REP.z0) / P + 1;
const H = new Float32Array(LG * AL);
const D = new Float32Array(LG * AL);
for (let j = 0; j < AL; j++)
  for (let i = 0; i < LG; i++) {
    const x = REP.x0 + i * P - DX;
    const z = REP.z0 + j * P - DZ;
    const k = j * LG + i;
    H[k] = terraExata(x, z);
    D[k] = min(beira(x, z), pertoDoPoco(x, z) ? beiraDoPoco(x, z) : 1e9);
  }
function le(G, x, z) {
  let u = (x - REP.x0) / P;
  let v = (z - REP.z0) / P;
  u = u < 0 ? 0 : u > LG - 1.001 ? LG - 1.001 : u;
  v = v < 0 ? 0 : v > AL - 1.001 ? AL - 1.001 : v;
  const i = floor(u);
  const j = floor(v);
  const a = u - i;
  const b = v - j;
  const k = j * LG + i;
  return (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + LG] * (1 - a) + G[k + LG + 1] * a) * b;
}
/** Altura do terreno. */
export const terra = (x, z) => le(H, x, z);
/** Distância até a margem, para barco, espuma e mapa: negativa dentro d'água. */
export const praLonge = (x, z) => le(D, x, z);
/** A grade da margem, para a água desenhar a espuma. */
export const GRADE_BEIRA = { d: D, l: LG, a: AL, passo: P };
/** O que o desenho do paredão precisa: altura antes do corte e a distância até ele. */
export const CORTE = 1.6;
export const antesDoCorte = (x, z) => bruto(x - DX, z - DZ);
export const distanciaDoCorte = (x, z) => recorte(x - DX, z - DZ);
export const quantoRocha = (x, z) => rochoso(bruto(x - DX, z - DZ));

// ---------------------------------------------------------------- deques e píeres: piso por cima da água
/** Plano, ou y → y1 ao longo de z (a passarela desce até o bar). boia: balança com a água. */
const bar = { x0: 632, x1: 668, z0: -52, z1: -26 };
const vip = { x0: 633, x1: 642, z0: -51, z1: -41.5 };
export const BAR = {
  ...caixa(bar),
  y: -0.34,
  x: X(650),
  z: Z(-39),
  passarela: { x: X(650), meia: 1.6, z0: Z(-26), z1: Z(26) },
  vip: { ...caixa(vip), y: -0.04 },
};
export const DEQUES = [
  { ...vip, y: -0.04, nome: 'vip' },
  { ...bar, y: -0.34, boia: true, nome: 'bar' }, // o camarote é um degrau em cima do bar: quem está na frente na lista vale
  { x0: 648.4, x1: 651.6, z0: -26, z1: 26, y: -0.34, y1: 0.02, boia: true, nome: 'passarela' },
  { x0: 638, x1: 640.4, z0: -62, z1: -52, y: -0.34, boia: true, nome: 'encosto' },
  { x0: 659.6, x1: 662, z0: -62, z1: -52, y: -0.34, boia: true, nome: 'encosto' },
  { x0: 668, x1: 678, z0: -44.2, z1: -41.8, y: -0.34, boia: true, nome: 'encosto' },
  { x0: 503, x1: 541, z0: 5.2, z1: 8.6, y: 0.02, nome: 'marina' },
  { x0: 513.8, x1: 516.2, z0: -12, z1: 5.2, y: 0.02, nome: 'marina' },
  { x0: 527.8, x1: 530.2, z0: -12, z1: 5.2, y: 0.02, nome: 'marina' },
  { x0: 538.6, x1: 541, z0: -12, z1: 5.2, y: 0.02, nome: 'marina' },
  { x0: 582, x1: 585.2, z0: -103, z1: -84, y: 0.25, nome: 'enseada' },
  { x0: 585.2, x1: 585.9, z0: -88.7, z1: -85.3, y: -0.08, boia: true, nome: 'enseada' }, // degrau entre o píer e o embarcadouro
  { x0: 585.2, x1: 588, z0: -90, z1: -84, y: -0.4, boia: true, nome: 'enseada' },
  ...[722, 768, 814, 860].map((x) => ({ x0: x - 1.2, x1: x + 1.2, z0: 5, z1: 26, y: 0.02, nome: 'mansao' })),
  { x0: 484, x1: 497, z0: -73, z1: -68, y: 7.02, nome: 'mirante' },
].map(caixa);
/** Altura do deque em (x, z), ou -99. */
export function deque(x, z) {
  for (let k = 0; k < DEQUES.length; k++) {
    const d = DEQUES[k];
    if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1)
      return d.y1 === undefined ? d.y : d.y + ((d.y1 - d.y) * (z - d.z0)) / (d.z1 - d.z0);
  }
  return -99;
}
/** Dentro do túnel o piso é o da estrada, com a serra por cima. */
export const noTunel = (x, z) => x > TUNEL.x0 - 0.5 && x < TUNEL.x1 + 0.5 && abs(z - TUNEL.z) < TUNEL.meia + 0.6;
const pisoDoTunel = (x) => TUNEL.sobe * suave((x - TUNEL.x0) / (TUNEL.x1 - TUNEL.x0));

// ---------------------------------------------------------------- que chão é cada ponto: carimbo de meio metro
const RP = 2;
const RL = (REP.x1 - REP.x0) * RP;
const RA = (REP.z1 - REP.z0) * RP;
const carimbo = new Uint8Array(RL * RA); // 0 = MATO
const enche = (t, x0, x1, z0, z1) => {
  const i0 = max(0, Math.round((x0 - REP.x0) * RP));
  const i1 = min(RL, Math.round((x1 - REP.x0) * RP));
  for (let j = max(0, Math.round((z0 - REP.z0) * RP)), f = min(RA, Math.round((z1 - REP.z0) * RP)); j < f; j++)
    carimbo.fill(t, j * RL + i0, j * RL + i1);
};
enche(T.AREIA, X(538), X(642), Z(10), Z(42));
for (let j = Math.round((Z(128) - REP.z0) * RP); j < RA; j++)
  for (let i = 0; i < 80; i++) if (le(H, REP.x0 + i / RP, REP.z0 + j / RP) < 1.3) carimbo[j * RL + i] = T.AREIA; // a praia da vila termina no pé da serra
/** Os retângulos de chão da represa, no mundo: [tipo, x0, x1, z0, z1]. */
export const RETALHOS = retalhos.map(([t, x0, x1, z0, z1]) => [t, X(x0), X(x1), Z(z0), Z(z1)]);
for (const r of RETALHOS) enche(...r);
for (const [ax, az] of ESTRADA) {
  if (ax > X(699)) continue;
  const R = PISTA;
  for (let v = -R; v <= R; v += 0.5) {
    const w = Math.sqrt(R * R - v * v);
    enche(T.ASFALTO, ax - w, ax + w, az + v - 0.25, az + v + 0.25);
  }
}
enche(T.TERRA, X(568), X(588), Z(-124), Z(-102));
for (const d of DEQUES) enche(T.DECK, d.x0, d.x1, d.z0, d.z1);

// ---------------------------------------------------------------- o que o mapa pergunta
const ELEV = planta.ELEV;
export function tipoNaRepresa(x, z) {
  const i = floor((x - REP.x0) * RP);
  const j = floor((z - REP.z0) * RP);
  return i < 0 || j < 0 || i >= RL || j >= RA ? T.MATO : carimbo[j * RL + i];
}
export const relevoNaRepresa = (x, z, t) => (noTunel(x, z) ? pisoDoTunel(x) : le(H, x, z) + ELEV[t]);
export function alturaNaRepresa(x, z) {
  const d = deque(x, z);
  return d > -90 ? d : relevoNaRepresa(x, z, tipoNaRepresa(x, z));
}
/** Profundidade: 0 fora d'água e em cima dos deques. */
export const aguaNaRepresa = (x, z) =>
  deque(x, z) > -90 ? 0 : max(0, (z > 150 ? planta.NIVEL_MAR : REP.nivel) - relevoNaRepresa(x, z, T.MATO));

// ---------------------------------------------------------------- lugares
export const ILHAS = ilhas.map(([x, z, r]) => [X(x), Z(z), r]);
export const POCO = { x: X(poco.x), z: Z(poco.z), r: poco.r };
export const TRILHA_POCO = trilhaPoco.map(([x, z]) => [X(x), Z(z)]);
/** O meio do cânion, da boca ao fundo: [x, z, meia largura]. */
export const LINHA_DO_CANION = CANION.map(([x, z, r]) => [X(x), Z(z), r]);
/** Quedas d'água: pé (x, z), de que altura cai, largura e para onde a água vem (dx, dz). */
export const CACHOEIRAS = [
  { x: X(572), z: Z(-154.5), alto: 23, larg: 5.2, dx: 0, dz: 1, nome: 'poco' },
  { x: X(784), z: Z(-234.5), alto: 25, larg: 6.4, dx: -0.55, dz: 0.835, nome: 'canion' },
  { x: X(763), z: Z(-239), alto: 25, larg: 3, dx: 0.12, dz: 0.99, nome: 'canion' },
];
/** Condomínio Pedra Verde: o mais caro do jogo. */
export const PEDRA_VERDE = (() => {
  const l = (id, x0, x1, dir, preco, pier) => ({
    id,
    x0: X(x0),
    x1: X(x1),
    z0: Z(dir === 's' ? 28 : 61),
    z1: Z(dir === 's' ? 49 : 80),
    dir,
    preco,
    pier: pier && [X(pier), Z(5)],
  });
  return {
    nome: 'Pedra Verde',
    ...caixa({ x0: 700, x1: 930, z0: 25, z1: 88 }),
    rua: { z: Z(55), meia: 4, x0: X(700), x1: X(905) },
    portao: { ...ponto({ x: 700, z: 55 }), meia: 5 },
    lotes: [
      l('pedra-1', 708, 738, 's', 145000000, 722),
      l('pedra-2', 754, 784, 's', 190000000, 768),
      l('pedra-3', 800, 830, 's', 0, 814),
      l('pedra-4', 846, 876, 's', 280000000, 860),
      l('pedra-5', 716, 744, 'n', 90000000),
      l('pedra-6', 762, 790, 'n'),
      l('pedra-7', 808, 836, 'n', 110000000),
      l('pedra-8', 854, 882, 'n'),
    ],
  };
})();
/** Lugares da região, para o mapa, o GPS e as missões. */
export const LOCAIS_REPRESA = Object.fromEntries(
  Object.entries({
    mirantetucano: { nome: 'Mirante do Tucano', x: 480, z: -62, cor: '#ff7a59' },
    marina: { nome: 'Marina do Tucano', x: 494, z: 6.9, cor: '#4aa3df' },
    prainha: { nome: 'Prainha da Represa', x: 590, z: 44.5, cor: '#ffd23f' },
    boiabar: { nome: 'Boia Bar', x: 650, z: 32, cor: '#ff8fc0' },
    poco: { nome: 'Poço do Tucano', x: 583.6, z: -99, cor: '#59d0c2' },
    pedraverde: { nome: 'Condomínio Pedra Verde', x: 694, z: 55, cor: '#e9d3a4' },
  }).map(([id, l]) => [id, ponto(l)]),
);
/** [nome, quem é de lá, x, z do nome no mapa] */
export const ZONAS_REPRESA = [
  ['Condomínio Pedra Verde', (x, z) => x > X(700) && x < X(930) && z > Z(25) && z < Z(88), X(815), Z(74)],
  ['Cânion do Tucano', (x, z) => x > X(690) && x < X(820) && z < Z(-102), X(768), Z(-160)],
  ['Boia Bar', (x, z) => x > BAR.x0 && x < BAR.x1 && z > BAR.z0 && z < BAR.z1, X(650), Z(-39)],
  ['Serra do Tucano', (x) => x < X(446), X(409), Z(40)],
  ['Represa do Tucano', () => true, X(715), Z(-14)],
];
export const ruaNaRepresa = (x, z) =>
  noTunel(x, z) ? 'Túnel do Tucano' : tipoNaRepresa(x, z) === T.ASFALTO ? 'Estrada da Represa' : null;
/** Nós da estrada para o GPS: [x, z], e os ramais [de qual nó, x, z]. */
export const CAMINHO = [
  [374, -50],
  [438, -50],
  [456, -50],
  [471, -43],
  [480, -28],
  [482, -9],
  [482, 11],
  [483, 32],
  [490, 48],
  [505, 55],
  [590, 55],
  [650, 55],
  [694, 55],
  [760, 55],
  [900, 55],
].map(([x, z]) => [X(x), Z(z)]);
export const RAMAIS = [
  [2, 474, -62],
  [6, 495, 14],
  [10, 590, 46],
  [11, 650, 30],
].map(([k, x, z]) => [k, X(x), Z(z)]);
