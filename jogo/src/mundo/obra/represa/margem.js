// Na margem: mirante, marina, quiosques e a prainha.
import { K, r, em, luz, placa, coqueiro, palmeira, banco, lixeira, lampiao, vaga, poeCaixa, Y } from '../pecas.js';
import * as R from '../../mapa/represa.js';
import {
  P,
  deque,
  corda,
  tucano,
  BRANCO,
  rosca,
  cabeco,
  palhoca,
  garrafa,
  AGUA,
  tubo,
  espreguicadeira,
} from './mobilia.js';

const { sin, cos, abs, min, hypot, round, PI } = Math;
const { DEQUES, terra } = R;

// ---------------------------------------------------------------- mirante
export function mirante() {
  const d = DEQUES.find((q) => q.nome === 'mirante');
  const y = d.y;
  deque(d);
  corda(
    [
      [d.x0 + 6, d.z0],
      [d.x1, d.z0],
      [d.x1, d.z1],
      [d.x0 + 5, d.z1],
    ],
    y,
    { passo: 2.2 },
  );
  for (let x = d.x0 + 3; x < d.x1; x += 3.2)
    for (const z of [d.z0 + 0.3, d.z1 - 0.3]) {
      const b = terra(x, z);
      em(x, z).cil(x, b - 0.6, z, 0.16, 0.14, y - b + 0.3, 6, '#7d5a34', { tampas: false });
    }
  tucano(515.6, -78.6, 7);
  placa(
    {
      texto: 'MIRANTE DO TUCANO',
      sub: 'REPRESA · CÂNION · BOIA BAR',
      fundo: '#1f5a3c',
      tinta: '#ffffff',
      borda: '#ffd23f',
      acesa: 0.6,
    },
    513.4,
    8,
    -74.2,
    4.6,
    1.1,
    0,
    true,
  );
  for (const o of [-2, 2]) em(513.4, -74.2).bloco(513.4 + o, 7.9, -74.24, 0.14, 2.3, 0.14, '#7d5a34');
  poeCaixa(511.2, 515.6, -74.4, -74.1, 9.1).fina = true;
  // da estrada até o deque: pedra no chão para seguir e corda na beira do barranco
  {
    const L = [
      [511.6, -61.6],
      [516.4, -66],
      [518.8, -71],
      [519.6, -76.4],
      [521.9, -80.8],
    ];
    for (let i = 1; i < L.length; i++) {
      const [ax, az] = L[i - 1];
      const [bx, bz] = L[i];
      const l = hypot(bx - ax, bz - az);
      const n = round(l / 0.95);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const x = ax + (bx - ax) * t + r.entre(-0.12, 0.12);
        const z = az + (bz - az) * t;
        const s = r.entre(0.36, 0.5);
        em(x, z).cil(x, terra(x, z) - 0.1, z, s, s * 0.94, 0.15, 7, r.item(['#b3a48f', '#a39683', '#c2b49d']));
      }
    }
    corda(
      [
        [522.3, -66],
        [522.3, -72.2],
        [522.5, -78.5],
      ],
      7,
      { passo: 2.1 },
    );
  }
  {
    const m = em(534.4, -81);
    m.cil(534.4, y, -81, 0.09, 0.07, 1.15, 6, '#5b6066');
    m.bloco(534.4, y + 1.3, -81, 0.6, 0.22, 0.34, '#2f6fa8');
    for (const e of [-0.09, 0.09]) m.det.cil(534.7, y + 1.3, -81 + e, 0.07, 0.07, 0.16, 8, '#26252b', { eixo: 'x' });
    poeCaixa(534.2, 534.6, -81.2, -80.8, y + 1.4).fina = true;
  }
  banco(529, -82.8, y, 'x');
  banco(526, -82.8, y, 'x');
  lixeira(523.4, -83, y);
  lampiao(523, -78.9, y, '#ffe0b0', 3.4);
  lampiao(535, -83, y, '#ffe0b0', 3.4);
  P.mirante = { x: 534, y, z: -79.4, yaw: PI / 2 };
}
export function marina() {
  const [A, ...dedos] = DEQUES.filter((q) => q.nome === 'marina');
  deque(A);
  corda(
    [
      [A.x0 + 0.2, A.z1],
      [A.x1, A.z1],
      [A.x1, A.z0],
    ],
    A.y,
  );
  for (const d of dedos) {
    deque(d);
    for (let z = d.z0 + 1; z < d.z1; z += 4) for (const x of [d.x0 + 0.15, d.x1 - 0.15]) cabeco(x, z, d.y);
    lampiao((d.x0 + d.x1) / 2, d.z0 + 0.5, d.y, '#ffe0b0', 3);
  }
  for (let x = A.x0 + 4; x < A.x1; x += 11) lampiao(x, A.z1 - 0.25, A.y, '#ffe0b0', 3.2);
  // quiosque de dois balcões: passeio e jet
  const x0 = 528;
  const x1 = 537.6;
  const z0 = -13.2;
  const z1 = -9;
  const xm = (x0 + x1) / 2;
  const m = em(xm, z1);
  const D = m.det;
  const H = 3;
  m.caixa(x0, Y, z0, x1, H, z0 + 0.2, '#f7efe0');
  for (const x of [x0, xm - 0.1, x1 - 0.2]) m.caixa(x, Y, z0, x + 0.2, H, z1, '#f7efe0', { ao: 0.85 });
  m.quad([x0, Y + 0.02, z1], [x1, Y + 0.02, z1], [x1, Y + 0.02, z0], [x0, Y + 0.02, z0], '#b9b4aa');
  m.caixa(x0 - 0.7, H, z0 - 0.5, x1 + 0.7, H + 0.22, z1 + 1.5, '#e6dfd2', { fundo: true });
  m.caixa(x0 - 0.75, H + 0.1, z1 + 1.45, x1 + 0.75, H + 1.05, z1 + 1.6, '#1d6fa5', { fundo: true });
  for (const x of [x0 - 0.5, x1 + 0.5]) {
    m.cil(x, Y, z1 + 1.3, 0.09, 0.09, H - Y, 7, BRANCO, { tampas: false });
    poeCaixa(x - 0.1, x + 0.1, z1 + 1.2, z1 + 1.4, H).fina = true;
  }
  placa(
    { texto: 'MARINA DO TUCANO', fundo: '#1d6fa5', tinta: '#ffffff', acesa: 0.8 },
    xm,
    H + 0.17,
    z1 + 1.61,
    7.4,
    0.82,
    0,
  );
  poeCaixa(x0, x1, z0, z0 + 0.2, H);
  for (const x of [x0, xm - 0.1, x1 - 0.2]) poeCaixa(x, x + 0.2, z0, z1, H);
  for (const [a, b, c, t, s] of [
    [x0 + 0.2, xm - 0.1, '#df8a2c', 'PASSEIO DE LANCHA', 'CÂNION + CACHOEIRA · R$ 60'],
    [xm + 0.1, x1 - 0.2, '#2f9a8f', 'ALUGUEL DE JET', '3 MINUTOS · R$ 90'],
  ]) {
    m.caixa(a, Y, z1 - 0.7, b, 1.08, z1 - 0.15, c, { ao: 0.75 });
    m.caixa(a - 0.05, 1.08, z1 - 0.8, b + 0.05, 1.15, z1 - 0.05, '#ab7c48', { fundo: true });
    poeCaixa(a, b, z1 - 0.75, z1 - 0.1, 1.2);
    placa(
      { texto: t, sub: s, fundo: '#fbf6ea', tinta: '#22304f', tintaSub: '#c0392b', borda: c, acesa: 0.5 },
      (a + b) / 2,
      2.02,
      z0 + 0.24,
      3.4,
      0.85,
      0,
    );
    luz((a + b) / 2, 2.7, z1 - 1.4, '#ffe9c8', 6, 0.9, 0.3);
    for (let k = 0; k < 6; k++) {
      const x = a + 0.5 + (k * (b - a - 1)) / 5;
      D.bloco(x, 1.5, z0 + 0.32, 0.36, 0.5, 0.16, k % 2 ? '#e8622b' : '#f4c542', { ao: 0.8 });
      D.bloco(x, 1.5, z0 + 0.41, 0.06, 0.5, 0.02, '#26252b');
    }
  }
  rosca(x0 - 0.12, z1 - 1.6, 1.9, 0.01, 0.01, '#e0524d', BRANCO, 3);
  P.passeio = { x: (x0 + xm) / 2, z: z1 + 0.75, y: Y, yaw: PI };
  P.jet = { x: (xm + x1) / 2, z: z1 + 0.75, y: Y, yaw: PI };
  P.divino = { x: (x0 + xm) / 2, z: z1 - 1.25, yaw: 0 };
  P.keila = { x: (xm + x1) / 2, z: z1 - 1.25, yaw: 0 };
  // bomba náutica, boias de sinal, remos e isopor
  {
    const g = em(540.7, 3);
    g.bloco(540.7, 0.95, 3, 0.55, 1.6, 0.8, '#c0392b');
    g.bloco(540.7, 1.9, 3, 0.62, 0.3, 0.86, BRANCO);
    placa({ texto: 'NÁUTICA', fundo: '#f4c542', tinta: '#26252b' }, 540.4, 1.2, 3, 0.7, 0.3, -PI / 2);
    poeCaixa(540.4, 541, 2.6, 3.4, 2);
  }
  for (const [x, z, c] of [
    [527.4, -14, '#e8622b'],
    [538.6, -12.6, '#e8622b'],
    [539.5, -12.2, '#f4c542'],
  ]) {
    const b = em(x, z);
    b.cil(x, Y, z, 0.42, 0.34, 0.5, 9, c);
    b.cil(x, Y + 0.5, z, 0.3, 0.06, 0.8, 9, c);
    poeCaixa(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 1.4);
  }
  for (const [x, z, c] of [
    [538.4, -9.8, BRANCO],
    [538.9, -9.1, '#2f86c4'],
  ]) {
    D.bloco(x, Y + 0.22, z, 0.6, 0.44, 0.4, c);
    D.bloco(x, Y + 0.47, z, 0.64, 0.07, 0.44, '#d9dcdf');
  }
  // estacionamento
  for (const z of [1.2, 4.6, 8, 11.4, 14.8, 18.2])
    K.dec
      .em(534, z)
      .quad([531.2, 0.04, z + 0.06], [536.8, 0.04, z + 0.06], [536.8, 0.04, z - 0.06], [531.2, 0.04, z - 0.06], BRANCO);
  vaga(534, 2.9, PI / 2, 'suv', '#26252c');
  vaga(534, 6.3, -PI / 2, 'picape', '#e9e6df');
  vaga(534, 13.1, PI / 2, 'esportivo', '#e8b73b');
  vaga(534, 16.5, -PI / 2, 'seda', '#7c2746');
  for (const [x, z] of [
    [527.8, -7],
    [527.8, 6],
    [527.8, 19.4],
    [540.4, 19.4],
    [540.4, 10],
  ])
    palmeira(x, z, Y, 0.72);
  placa(
    {
      texto: 'MARINA',
      sub: 'LANCHA · JET · TÁXI DE BARCO',
      fundo: '#1d6fa5',
      tinta: '#ffffff',
      borda: '#ffffff',
      acesa: 0.7,
    },
    527.1,
    1.1,
    0.4,
    3.6,
    1,
    -PI / 2,
    true,
  );
  for (const o of [-1.5, 1.5]) em(527.1, 0.4).bloco(527.1, 0.6, 0.4 + o, 0.12, 1.1, 0.12, '#7d5a34');
  banco(530, -5.6, Y);
  banco(536, -5.6, Y);
  lixeira(533, -5.4, Y);
  for (const [x, z, yaw, k, c] of [
    [556.1, -14.5, 0, 'lancha', '#f4f1ea'],
    [564.9, -13.8, 0, 'lancha', '#22304f'],
    [570.1, -14, 0, 'lancha', '#c0392b'],
    [558.9, -7.2, PI, 'jet', '#f08a24'], // mais para perto da areia é raso demais para ligar
    [560.7, -7.2, PI, 'jet', '#2f9a8f'],
    [562.5, -7.2, PI, 'jet', '#c2457e'],
  ])
    P.barcos.push({ x, z, yaw, modelo: k, cor: c });
}

// ---------------------------------------------------------------- prainha
function quiosque(x, z, nome, sub, cor1, cardapio) {
  const y = terra(x, z) + Y;
  const a = x - 3.2;
  const b = x + 3.2;
  const m = em(x, z);
  const D = m.det;
  palhoca(a, b, z - 2.2, z + 2.2, y + 2.7, 1.9, {
    postes: [
      [a + 0.1, z - 2.1],
      [b - 0.1, z - 2.1],
      [a + 0.1, z + 2.1],
      [b - 0.1, z + 2.1],
    ],
    piso: y - 0.3,
    beiral: 1.1,
  });
  m.caixa(a, y - 0.4, z - 2.2, b, y + 0.02, z + 2.2, '#8f6338', { topo: '#a0713f' });
  for (const [p, q, u, v] of [
    [a + 0.2, b - 0.2, z - 1.75, z - 1.2],
    [a + 0.2, a + 0.75, z - 1.2, z + 1.6],
    [b - 0.75, b - 0.2, z - 1.2, z + 1.6],
  ]) {
    m.caixa(p, y, u, q, y + 1, v, cor1, { ao: 0.75 });
    m.caixa(p - 0.08, y + 1, u - 0.08, q + 0.08, y + 1.07, v + 0.08, '#ab7c48', { fundo: true });
    poeCaixa(p, q, u, v, y + 1.1);
  }
  m.caixa(a + 0.9, y, z + 1.3, b - 0.9, y + 1.9, z + 1.6, BRANCO, { ao: 0.7 });
  poeCaixa(a + 0.9, b - 0.9, z + 1.3, z + 1.6, y + 2);
  for (let k = 0; k < 14; k++)
    garrafa(
      D,
      a + 1.2 + k * 0.32,
      y + (k % 2 ? 1.92 : 1.92),
      z + 1.45,
      r.item(['#5a2f12', '#2f7a3a', '#e8c25a', '#c0392b']),
    );
  placa(
    { ...cardapio, fundo: '#26302c', tinta: '#ffd98a', tintaSub: '#9be0a8', estilo: 'mao' },
    x,
    y + 1.05,
    z + 1.28,
    3.6,
    0.8,
    PI,
  );
  placa(
    { texto: nome, sub, fundo: '#fbf1dc', tinta: cor1, borda: cor1, acesa: 0.7 },
    x,
    y + 2.45,
    z - 3.4,
    4.6,
    0.8,
    PI,
  );
  placa(
    { texto: nome, sub, fundo: '#fbf1dc', tinta: cor1, borda: cor1, acesa: 0.7 },
    x,
    y + 2.45,
    z + 3.4,
    4.6,
    0.8,
    0,
  );
  for (let k = 0; k < 5; k++) {
    const q = x - 2.2 + k * 1.1;
    D.cil(q, y, z - 2.7, 0.16, 0.14, 0.03, 8, '#5b6066');
    D.cil(q, y + 0.03, z - 2.7, 0.03, 0.03, 0.62, 5, '#8a6238', { tampas: false });
    D.cil(q, y + 0.65, z - 2.7, 0.18, 0.18, 0.06, 9, '#ab7c48');
  }
  for (let k = 0; k < 4; k++)
    D.bolota(a + 0.5, y + 1.2, z - 0.8 + k * 0.4, 0.13, 0.15, 0.13, '#7d9a3a', { det: 1, irreg: 0.05 });
  return { x, y, z: z + 0.2, yaw: PI };
}
export function prainha() {
  const seco = (x) => {
    let z = 27;
    while (z > 0 && terra(x, z) > -0.5) z -= 0.25;
    return z;
  }; // onde a areia sai da água
  P.neuza = quiosque(604, 27, 'PEIXE DA NEUZA', 'FRITO NA HORA', '#1d6fa5', {
    texto: 'TILÁPIA 45 · PORÇÃO 32',
    sub: 'COCO GELADO 10',
  });
  P.coco = quiosque(650, 27, 'AÇAÍ DA PRAINHA', 'E COCO GELADO', '#5b2a7a', {
    texto: 'AÇAÍ 18 · COCO 10',
    sub: 'PICOLÉ 6',
  });
  const C = ['#e0524d', '#f4c542', '#4aa3df', '#2f9a63', '#c2457e', '#f08a24'];
  for (let k = 0; k < 13; k++) {
    const x = 583 + k * 7.3 + r.entre(-1.4, 1.4);
    const z = min(seco(x) + r.entre(1.4, 7.5), abs(x - 604) < 6.5 || abs(x - 650) < 6.5 ? 21.6 : 25);
    if (abs(x - 628) < 10) continue;
    const y = terra(x, z);
    const m = em(x, z);
    const c = C[k % 6];
    m.cil(x, y - 0.2, z, 0.03, 0.03, 2.4, 5, BRANCO, { tampas: false });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * PI;
      const b = ((i + 1) / 8) * 2 * PI;
      const p = (g) => [x + sin(g) * 1.3, y + 1.8, z + cos(g) * 1.3];
      const q = i % 2 ? c : '#fbf6ea';
      m.tri([x, y + 2.25, z], p(a), p(b), q);
      m.tri([x, y + 2.23, z], p(b), p(a), q, 0.6);
    }
    espreguicadeira(x - 0.9, z - 0.2, y, -1, C[(k + 2) % 6]);
    espreguicadeira(x + 0.9, z + 0.1, y, -1, C[(k + 4) % 6]);
    if (k % 2) {
      m.det.bloco(x + 0.1, y + 0.2, z + 0.9, 0.55, 0.38, 0.36, BRANCO);
      m.det.bloco(x + 0.1, y + 0.41, z + 0.9, 0.58, 0.06, 0.39, '#2f86c4');
    }
  }
  // vôlei: deitado na faixa de areia seca, com a rede no sentido da água
  {
    const y = terra(628, 23);
    const m = em(628, 23);
    for (const z of [18.5, 27.5]) {
      m.cil(628, y - 0.2, z, 0.06, 0.05, 2.7, 6, '#8a6238');
      poeCaixa(627.9, 628.1, z - 0.1, z + 0.1, y + 2.4).fina = true;
    }
    for (let v = 1.55; v < 2.41; v += 0.21)
      tubo(m.det, [628, y + v, 18.5], [628, y + v, 27.5], v > 2.35 || v < 1.6 ? 0.03 : 0.01, BRANCO, 3);
    for (let z = 19; z < 27.5; z += 0.5) tubo(m.det, [628, y + 1.55, z], [628, y + 2.4, z], 0.008, BRANCO, 3);
    for (const [a, b, c, d] of [
      [620, 636, 19, 19.1],
      [620, 636, 26.9, 27],
      [620, 620.1, 19, 27],
      [635.9, 636, 19, 27],
    ])
      K.dec.em(628, 23).quad([a, y + 0.03, d], [b, y + 0.03, d], [b, y + 0.03, c], [a, y + 0.03, c], '#2f6fa8');
  }
  for (let x = 582; x < 676; x += 12.5) if (abs(x - 628) > 4) coqueiro(x + r.entre(-1.5, 1.5), 35.6, Y, 0.95);
  for (let x = 588; x < 678; x += 25) lampiao(x, 32.3, Y, '#ffe0b0', 4);
  for (const x of [594, 620, 638, 664]) banco(x, 33, Y);
  for (const x of [600, 646]) lixeira(x, 32.6, Y);
  placa(
    {
      texto: 'PRAINHA DA REPRESA',
      sub: 'ÁGUA DOCE · CUIDADO COM O FUNDO',
      fundo: '#ffd23f',
      tinta: '#22304f',
      borda: '#22304f',
      acesa: 0.6,
    },
    628,
    1.2,
    36.4,
    6.4,
    1.2,
    0,
    true,
  );
  for (const o of [-2.8, 2.8]) em(628, 36.4).bloco(628 + o, 0.7, 36.36, 0.12, 1.2, 0.12, '#7d5a34');
  poeCaixa(624.8, 631.2, 36.2, 36.5, 2.4).fina = true;
  {
    const x = 598;
    const z = seco(598) + 0.7;
    const y = terra(x, z);
    const m = em(x, z);
    for (const a of [-0.6, 0.6])
      for (const b of [-0.6, 0.6]) tubo(m, [x + a, y - 0.2, z + b], [x + a * 0.7, y + 1.9, z + b * 0.7], 0.05, BRANCO);
    m.bloco(x, y + 1.95, z, 1.1, 0.08, 1.1, '#e0524d');
    m.bloco(x, y + 2.4, z + 0.5, 1.1, 0.9, 0.06, '#e0524d');
    placa({ texto: 'SALVA-VIDAS', fundo: '#e0524d', tinta: '#ffffff' }, x, y + 2.2, z + 0.55, 1, 0.3, 0);
    poeCaixa(x - 0.65, x + 0.65, z - 0.65, z + 0.65, y + 2);
  }
  for (let x = 583; x < 676; x += 6.2) {
    const m = em(x, -20).det;
    m.bolota(x, AGUA + 0.05, -20 + 1.5 * sin(x * 0.07), 0.24, 0.2, 0.24, x % 12.4 < 6.2 ? '#e8622b' : BRANCO, {
      det: 1,
      irreg: 0,
    });
  }
  for (const [x, z] of [
    [588, 26],
    [616, 24],
    [638, 27],
    [668, 24],
    [610, 12],
    [660, 11],
    [592, 13],
    [640, 14],
  ])
    P.praia.push({ x, y: terra(x, z), z });
}
