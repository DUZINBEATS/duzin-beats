// O Boia Bar: passarela sobre a água, balcão, pista, letreiro e camarote.
import { K, r, em, luz, placa, bandeirinhas, coqueiro, palmeira, banco, lampiao, vaga, poeCaixa, Y } from '../pecas.js';
import * as R from '../../mapa/represa.js';
import {
  OURO,
  BRANCO,
  LAMPA,
  ROSA,
  P,
  deque,
  corda,
  AGUA,
  TURQUESA,
  ROXO,
  tubo,
  palhoca,
  varalDeLuz,
  garrafa,
  copo,
  mesaDePalha,
  espreguicadeira,
  rosca,
  cabeco,
  sofa,
  mesaBaixa,
} from './mobilia.js';

const { abs, min, max, floor, PI } = Math;
const { BAR, DEQUES } = R;

// ---------------------------------------------------------------- largo, passarela e o bar que boia
export function passarela() {
  const w = BAR.passarela;
  const d = DEQUES.find((q) => q.nome === 'passarela');
  const H = (z) => d.y + ((d.y1 - d.y) * (z - d.z0)) / (d.z1 - d.z0);
  deque(d, 0.75);
  for (const s of [-1, 1])
    corda(
      [
        [w.x + s * w.meia, w.z0 + 0.3],
        [w.x + s * w.meia, w.z1 - 0.3],
      ],
      H,
    );
  for (let z = w.z0 + 6, k = 0; z < w.z1; z += 9.4, k++) {
    const x = w.x + (k % 2 ? 1 : -1) * (w.meia - 0.02);
    const m = em(x, z);
    m.cil(x, H(z), z, 0.06, 0.05, 2.6, 6, '#8a6238');
    m.bloco(x, H(z) + 2.72, z, 0.24, 0.26, 0.24, LAMPA);
    luz(x, H(z) + 2.6, z, '#ffd89a', 8, 0.95, 0.4, true);
  }
  // largo: portal, cabine da pulseira, corda dourada, carro bom na porta
  const X = w.x;
  const z = 16.6;
  const m = em(X, z);
  for (const o of [-2.6, 2.6]) {
    m.cil(X + o, Y - 0.2, z, 0.2, 0.15, 4.6, 8, '#8a6238');
    poeCaixa(X + o - 0.2, X + o + 0.2, z - 0.2, z + 0.2, 4.4).fina = true;
  }
  m.cil(X - 3.4, 4.2, z, 0.14, 0.14, 6.8, 7, '#8a6238', { eixo: 'x' });
  placa(
    {
      texto: 'BOIA BAR',
      sub: 'SÓ MAIOR DE 18 · PULSEIRA NA CABINE',
      fundo: '#12333a',
      tinta: '#ffd98a',
      tintaSub: '#ffffff',
      borda: ROSA,
      acesa: 1,
    },
    X,
    2.95,
    z + 0.18,
    5,
    1.2,
    0,
    true,
  );
  luz(X, 3, z + 1.4, '#ff9fc8', 8, 1, 0.25);
  {
    const a = 692.6;
    const b = 695.2;
    const c = 16.4;
    const e = 18.6;
    const q = em(a, c);
    for (const [u, v, s, t] of [
      [a, b, e - 0.14, e],
      [a, b, c, c + 0.14],
      [a, a + 0.14, c, e],
      [b - 0.14, b, c, e],
    ]) {
      q.caixa(u, Y, s, v, 1.05, t, '#2f9a8f', { ao: 0.75, topo: '#26807a' });
      poeCaixa(u, v, s, t, 2.7);
    }
    q.caixa(a, 2.3, c, b, 2.75, e, '#2f9a8f', { fundo: true });
    for (const [u, v] of [
      [a, c],
      [b - 0.14, c],
      [a, e - 0.14],
      [b - 0.14, e - 0.14],
    ])
      q.caixa(u, 1.05, v, u + 0.14, 2.3, v + 0.14, BRANCO);
    q.caixa(a - 0.1, 1.05, e - 0.34, b + 0.1, 1.13, e + 0.25, '#ab7c48', { fundo: true });
    placa(
      { texto: 'PULSEIRA', sub: 'R$ 80', fundo: '#ffd23f', tinta: '#22304f', acesa: 0.8 },
      (a + b) / 2,
      2.3,
      e + 0.02,
      2.4,
      0.45,
      0,
    );
    luz((a + b) / 2, 2.2, e - 0.6, '#ffe9c8', 5, 0.8, 0.2);
    P.pulseira = { x: (a + b) / 2, y: Y, z: e + 0.9, yaw: PI };
  }
  corda(
    [
      [X - 2.6, 18.2],
      [X - 2.6, 22.6],
    ],
    Y,
    { h: 0.9, passo: 1.5, hex: OURO, linha: '#a3203a', fios: [0.92], q: 0.04 },
  );
  corda(
    [
      [X + 2.6, 19.8],
      [X + 2.6, 22.6],
    ],
    Y,
    { h: 0.9, passo: 1.4, hex: OURO, linha: '#a3203a', fios: [0.92], q: 0.04 },
  );
  K.dec
    .em(X, 20)
    .quad(
      [X - 1.5, Y + 0.02, 23],
      [X + 1.5, Y + 0.02, 23],
      [X + 1.5, Y + 0.02, 15.6],
      [X - 1.5, Y + 0.02, 15.6],
      '#a3203a',
    );
  P.porteiro = { x: X - 2, y: Y, z: 17.4, yaw: 0.35 };
  P.fila = [
    [X - 0.6, 19.6],
    [X + 0.5, 20.8],
    [X - 0.4, 22.2],
  ].map(([x, q]) => ({ x, y: Y, z: q, yaw: PI }));
  for (const [x, q] of [
    [680.4, 16.4],
    [697.8, 21.6],
    [680.4, 24.6],
    [697.8, 35.4],
    [680.4, 35.4],
  ])
    palmeira(x, q, Y, 0.8);
  vaga(682.6, 30, 0, 'esportivo', '#7a5fb0');
  vaga(695.6, 29.4, PI, 'suv', '#f4f1ea');
  lampiao(684.5, 26, Y, '#ffe0b0', 4);
  lampiao(692.6, 26, Y, '#ffe0b0', 4);
  bandeirinhas([684.5, 4, 26], [692.6, 4, 26]);
  banco(686, 34.6, Y);
  banco(691, 34.6, Y);
}
export function bar() {
  const { x0, x1, z0, z1, y } = BAR;
  const X = BAR.x;
  const C = (x, z) => em(x, z);
  deque(DEQUES.find((q) => q.nome === 'bar'));
  for (const d of DEQUES)
    if (d.nome === 'encosto') {
      deque(d);
      for (const [a, b] of [
        [d.x0 + 0.15, d.z0 + 0.6],
        [d.x1 - 0.15, d.z1 - 0.8],
      ])
        cabeco(a, b, y);
    }
  corda(
    [
      [X - 1.6, z1],
      [x0, z1],
      [x0, z0],
      [676.5, z0],
    ],
    y,
  );
  corda(
    [
      [678.9, z0],
      [687.6, z0],
    ],
    y,
  );
  corda(
    [
      [689.6, z0],
      [698.1, z0],
    ],
    y,
  );
  corda(
    [
      [700.5, z0],
      [x1, z0],
      [x1, -54.7],
    ],
    y,
  );
  corda(
    [
      [x1, -52.3],
      [x1, z1],
      [X + 1.6, z1],
    ],
    y,
  );
  // ilha do bar debaixo da palha
  palhoca(682, 695, -56, -47, y + 3, 2.9, {
    postes: [
      [682.3, -55.7],
      [694.7, -55.7],
      [682.3, -47.3],
      [694.7, -47.3],
      [688.5, -55.7],
    ],
    piso: y,
    beiral: 1.3,
    camadas: 4,
    forca: 1.3,
  });
  {
    const m = C(X, -51.5);
    const D = m.det;
    const a = 683.6;
    const b = 693.4;
    const c = -54.2;
    const e = -48.8;
    const L = 0.62;
    const topo = y + 1.08;
    for (const [p, q, u, v] of [
      [a, b, e - L, e],
      [a, a + L, c, e - L],
      [b - L, b, c, e - L],
      [a + L, 687.4, c, c + L],
      [689.6, b - L, c, c + L],
    ]) {
      m.caixa(p, y, u, q, topo, v, '#1f8a8a', { ao: 0.7 });
      m.caixa(p - 0.14, topo, u - 0.14, q + 0.14, topo + 0.07, v + 0.14, '#ab7c48', { fundo: true });
      poeCaixa(p, q, u, v, topo + 0.1);
    }
    for (let x = a + 0.3; x < b; x += 0.62)
      D.quad(
        [x, y + 0.08, e + 0.012],
        [x + 0.3, y + 0.08, e + 0.012],
        [x + 0.3, topo - 0.1, e + 0.012],
        [x, topo - 0.1, e + 0.012],
        BRANCO,
        0.85,
        1,
      );
    m.caixa(a - 0.02, topo - 0.09, e, b + 0.02, topo - 0.03, e + 0.03, ROSA);
    for (const [p, s] of [
      [a, -1],
      [b, 1],
    ])
      m.caixa(min(p, p + s * 0.03), topo - 0.09, c, max(p, p + s * 0.03), topo - 0.03, e, TURQUESA);
    // torre de garrafa no meio
    m.caixa(686.6, y, -51.9, 690.4, y + 0.95, -51.2, '#7d5a34', { ao: 0.75 });
    for (const v of [1.35, 1.75, 2.15]) {
      m.caixa(686.6, y + v, -51.8, 690.4, y + v + 0.04, -51.3, '#ab7c48', { fundo: true });
    }
    for (const x of [686.6, 688.46, 690.32]) m.caixa(x, y + 0.95, -51.75, x + 0.08, y + 2.5, -51.35, '#7d5a34');
    m.quad(
      [686.7, y + 0.98, -51.55],
      [690.3, y + 0.98, -51.55],
      [690.3, y + 2.4, -51.55],
      [686.7, y + 2.4, -51.55],
      '#ffe2b0',
      0.9,
    );
    m.quad(
      [690.3, y + 0.98, -51.56],
      [686.7, y + 0.98, -51.56],
      [686.7, y + 2.4, -51.56],
      [690.3, y + 2.4, -51.56],
      '#ffe2b0',
      0.9,
    );
    poeCaixa(686.6, 690.4, -51.9, -51.2, y + 2.5);
    for (const v of [0.95, 1.39, 1.79])
      for (let x = 686.85; x < 690.2; x += 0.24) {
        if (abs(x - 688.5) < 0.12) continue;
        garrafa(D, x, y + v, -51.42, r.item(['#e8c25a', '#2f7a3a', '#c0392b', '#4aa3df', '#f4f1ea', '#5a2f12']));
        if (r.chance(0.6)) garrafa(D, x, y + v, -51.68, r.item(['#e8c25a', '#2f7a3a', '#c2457e', '#f4f1ea']));
      }
    for (let k = 0; k < 7; k++) {
      const x = 684.5 + k * 1.33;
      D.cil(x, y, e + 0.62, 0.17, 0.15, 0.03, 9, '#5b6066');
      D.cil(x, y + 0.03, e + 0.62, 0.025, 0.025, 0.66, 5, '#c9ccd1', { tampas: false });
      D.cil(x, y + 0.69, e + 0.62, 0.18, 0.18, 0.07, 10, BRANCO);
      copo(D, x + 0.2, topo + 0.07, e - 0.2, r.item(['#f08cb0', '#f0a05a', '#9be0c8', '#f4d95a']));
      if (k % 3 === 1) D.bolota(x - 0.3, topo + 0.2, e - 0.35, 0.12, 0.15, 0.12, '#e8a53a', { det: 1, irreg: 0.08 });
      P.balcao.push({ x: x + (k % 2 ? 0.55 : -0.1), y, z: e + 0.75, yaw: PI });
    }
    P.balcao.push(
      { x: a - 0.75, y, z: -51, yaw: PI / 2 },
      { x: b + 0.75, y, z: -50.4, yaw: -PI / 2 },
      { x: b + 0.75, y, z: -52.6, yaw: -PI / 2 },
    );
    P.barman = { x: 686.2, y, z: -50.1, yaw: 0 };
    P.barwoman = { x: 690.9, y, z: -50.1, yaw: 0 };
    placa(
      {
        texto: 'BOIA BAR',
        sub: 'CAIPIRINHA · GIN · COPÃO · PORÇÃO',
        fundo: '#12333a',
        tinta: '#ffd98a',
        tintaSub: '#ffffff',
        borda: TURQUESA,
        acesa: 1,
      },
      X,
      y + 2.42,
      -45.62,
      4.2,
      0.95,
      0,
    );
  }
  // palco do DJ
  {
    const m = C(702, -59);
    const D = m.det;
    const a = 698.4;
    const b = 705.6;
    const c = -61.9;
    const e = -57.2;
    m.caixa(a, y, c, b, y + 0.5, e, '#26252b', { topo: '#3a3540', ao: 0.8 });
    poeCaixa(a, b, c, e, y + 0.5);
    m.caixa(a, y + 0.38, e, b, y + 0.46, e + 0.03, ROXO);
    for (const x of [a + 0.5, b - 0.5]) {
      m.bloco(x, y + 2, c + 0.3, 0.16, 3, 0.16, '#5b6066');
      m.bloco(x, y + 1.45, -58.3, 0.85, 1.9, 0.8, '#1d1c22');
      for (const v of [0.95, 1.75]) D.cil(x, y + v, -57.9, 0.28, 0.24, 0.03, 10, '#3f4a55', { eixo: 'z' });
      poeCaixa(x - 0.45, x + 0.45, -58.7, -57.9, y + 2.4);
    }
    m.bloco(702, y + 3.5, c + 0.3, 6.6, 0.16, 0.16, '#5b6066');
    placa(
      {
        texto: 'BOIA BAR',
        fundo: '#2a1240',
        tinta: '#ffd98a',
        sombra: '#ff7fb8',
        desenho: pordosol,
        acesa: 1,
        px: 420,
      },
      702,
      y + 0.75,
      c + 0.42,
      5.4,
      2.6,
      0,
    );
    m.caixa(700.6, y + 0.5, -58.9, 703.4, y + 1.5, -58.2, '#1d1c22');
    m.caixa(700.6, y + 0.9, -58.2, 703.4, y + 1.05, -58.17, ROSA);
    D.bloco(702, y + 1.53, -58.55, 0.5, 0.06, 0.4, '#5b6066');
    for (const o of [-0.85, 0.85])
      D.cil(702 + o, y + 1.5, -58.55, 0.24, 0.24, 0.05, 12, '#8b8f94', { topo: '#16151a' });
    poeCaixa(700.6, 703.4, -58.9, -58.2, y + 1.6);
    for (const [x, h, c1] of [
      [699.8, ROSA, '#ff6fb0'],
      [701.3, TURQUESA, '#49e0d0'],
      [702.8, ROXO, '#8f6bff'],
      [704.3, ROSA, '#ffb35a'],
    ]) {
      D.bloco(x, y + 3.32, c + 0.5, 0.24, 0.24, 0.3, '#26252b');
      D.bloco(x, y + 3.3, c + 0.68, 0.18, 0.18, 0.06, h);
      luz(x - 0.6, y + 2.6, -52 + (x - 702) * 1.1, c1, 6.5, 2, 0, true);
    }
    P.dj = { x: 702, y: y + 0.5, z: -59.5, yaw: 0 };
  }
  // pista de ladrilho, camarote, mesas, espreguiçadeiras
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 10; j++) {
      const a = 697.2 + i * 1.03;
      const c = -56.2 + j * 1.03;
      K.dec
        .em(702, -51)
        .quad(
          [a, y + 0.015, c + 1],
          [a + 1, y + 0.015, c + 1],
          [a + 1, y + 0.015, c],
          [a, y + 0.015, c],
          (i + j) % 2 ? '#f7f3ea' : '#1f8a8a',
        );
    }
  for (let k = 0; k < 12; k++)
    P.danca.push({ x: 698.4 + (k % 4) * 2, y, z: -54.8 + floor(k / 4) * 2.9 + (k % 2) * 0.9, yaw: k * 2.1 });
  camarote();
  for (const [x, z] of [
    [673.6, -48.4],
    [678.7, -47.4],
    [673.4, -43.2],
    [678.4, -41.6],
    [674, -38.6],
  ])
    mesaDePalha(x, z, y);
  for (let k = 0; k < 5; k++)
    espreguicadeira(697.6 + k * 1.75, -40.6, y, 1, ['#f08cb0', null, '#59d0c2', '#f4c542', null][k]);
  // deque de dentro: colchão de sol, escada de mergulho, boias
  for (const x of [684.2, 692.8]) {
    const m = C(x, -59.6);
    m.bloco(x, y + 0.2, -59.6, 2.2, 0.36, 2, BRANCO, { ao: 0.8 });
    for (const o of [-0.6, 0.6])
      m.det.bolota(x + o, y + 0.5, -60.3, 0.36, 0.14, 0.22, r.item(['#f08cb0', '#59d0c2', '#e8b73b']), {
        det: 1,
        irreg: 0.03,
      });
    poeCaixa(x - 1.1, x + 1.1, -60.6, -58.6, y + 0.45);
    P.sol.push({ x, y: y + 0.38, z: -59.4, yaw: 0, sentado: true });
  }
  for (const x of [688, 689.2]) {
    tubo(C(x, z0), [x, y - 1.6, z0 - 0.3], [x, y + 0.75, z0 - 0.3], 0.03, '#c9ccd1');
    tubo(C(x, z0), [x, y + 0.75, z0 - 0.3], [x, y + 0.75, z0 + 0.35], 0.03, '#c9ccd1');
  }
  for (const v of [-1.2, -0.8, -0.4]) C(X, z0).det.bloco(688.6, y + v, z0 - 0.3, 1.2, 0.04, 0.1, '#c9ccd1');
  rosca(684.5, -66.5, AGUA + 0.12, 0.75, 0.24, '#ff9fc8', BRANCO);
  rosca(692.6, -67.4, AGUA + 0.12, 0.72, 0.24, '#f4c542', '#e8622b');
  {
    const x = 681;
    const z = -68.6;
    const m = C(x, z).det;
    rosca(x, z, AGUA + 0.14, 0.8, 0.26, '#f08cb0', '#f08cb0');
    tubo(m, [x, AGUA + 0.2, z + 0.75], [x, AGUA + 1.15, z + 0.95], 0.12, '#f08cb0', 6);
    m.bolota(x, AGUA + 1.28, z + 1.08, 0.17, 0.15, 0.24, '#f08cb0', { det: 1, irreg: 0 });
    m.bloco(x, AGUA + 1.2, z + 1.36, 0.09, 0.09, 0.16, '#26252b');
  }
  // luz pendurada, coqueiro no vaso, portal de dentro
  for (const [x, z] of [
    [x0 + 0.3, z0 + 0.3],
    [x1 - 0.3, z0 + 0.3],
    [x0 + 0.3, z1 - 0.3],
    [x1 - 0.3, z1 - 0.3],
    [X - 2.2, z1 - 0.3],
    [X + 2.2, z1 - 0.3],
  ]) {
    C(x, z).cil(x, y, z, 0.08, 0.06, 3.9, 6, '#8a6238');
    poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1, y + 3.9).fina = true;
  }
  const t = y + 3.75;
  for (const [a, b] of [
    [
      [x0 + 0.3, z1 - 0.3],
      [682, -48],
    ],
    [
      [x1 - 0.3, z1 - 0.3],
      [695, -48],
    ],
    [
      [X - 2.2, z1 - 0.3],
      [685, -46.4],
    ],
    [
      [X + 2.2, z1 - 0.3],
      [692, -46.4],
    ],
    [
      [x0 + 0.3, z1 - 0.3],
      [X - 2.2, z1 - 0.3],
    ],
    [
      [X + 2.2, z1 - 0.3],
      [x1 - 0.3, z1 - 0.3],
    ],
    [
      [x1 - 0.3, z0 + 0.3],
      [695, -55],
    ],
    [
      [x0 + 0.3, z0 + 0.3],
      [682, -55],
    ],
  ])
    varalDeLuz([a[0], t, a[1]], [b[0], b[1] === z1 - 0.3 ? t : y + 3.3, b[1]]);
  C(X, z1).cil(X - 2.7, t - 0.1, z1 - 0.3, 0.1, 0.1, 5.4, 6, '#8a6238', { eixo: 'x' });
  placa(
    {
      texto: 'BEM-VINDO A BORDO',
      sub: 'SE BEBER, NÃO PILOTE',
      fundo: '#12333a',
      tinta: '#ffd98a',
      tintaSub: '#ffffff',
      borda: ROSA,
      acesa: 1,
    },
    X,
    t - 1.05,
    z1 - 0.16,
    3.6,
    0.85,
    0,
    true,
  );
  for (const [x, z] of [
    [x0 + 1.2, -50.6],
    [x1 - 1, -44.9],
    [682, -38],
    [695, -38],
    [681.6, -61.4],
    [696.6, -61.4],
  ]) {
    C(x, z).cil(x, y, z, 0.42, 0.52, 0.55, 10, '#1f8a8a', { topo: '#5a4030' });
    poeCaixa(x - 0.45, x + 0.45, z - 0.45, z + 0.45, y + 0.7);
    coqueiro(x, z, y + 0.4, 0.5);
  }
  for (const [x, z, yaw, k, c] of [
    [675.1, -68, 0, 'lancha', '#f4f1ea'],
    [701.9, -68.2, 0, 'lancha', '#2f9a8f'],
    [711.4, -56.1, PI / 2, 'lancha', '#26252b'],
    [711, -51.5, PI / 2, 'jet', '#e0524d'],
    [697.3, -67, PI, 'jet', '#f4c542'],
  ])
    P.barcos.push({ x, z, yaw, modelo: k, cor: c });
}
/** Desenho do telão: sol descendo atrás dos paredões. */
function pordosol(g, w, h) {
  const c = g.createLinearGradient(0, 0, 0, h);
  c.addColorStop(0, '#2a1240');
  c.addColorStop(0.45, '#b8356f');
  c.addColorStop(0.7, '#ff9a4a');
  g.fillStyle = c;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffe08a';
  g.beginPath();
  g.arc(w / 2, h * 0.66, h * 0.2, 0, 7);
  g.fill();
  g.fillStyle = '#3a1a3a';
  for (const [a, b, q] of [
    [0, 0.3, 0.45],
    [0.26, 0.4, 0.6],
    [0.62, 0.76, 0.58],
    [0.72, 1, 0.42],
  ])
    g.fillRect(a * w, q * h, (b - a) * w, h);
  g.fillStyle = '#1f6a7a';
  g.fillRect(0, h * 0.78, w, h);
  g.fillStyle = 'rgba(255,224,138,.6)';
  for (let k = 0; k < 5; k++) g.fillRect(w * (0.44 - k * 0.02), h * (0.8 + k * 0.04), w * (0.12 + k * 0.04), h * 0.012);
}
function camarote() {
  const { x0, x1, z0, z1, y } = BAR.vip;
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const D = m.det;
  const cx = (x0 + x1) / 2;
  m.caixa(x0, BAR.y, z0, x1, y, z1, '#f4f1ea', { topo: '#d8d0c0' });
  m.caixa(x0, y - 0.14, z1, x1, y - 0.06, z1 + 0.02, OURO);
  m.caixa(x1, y - 0.14, z0, x1 + 0.02, y - 0.06, z1, OURO);
  sofa(cx - 1.9, z0 + 0.6, 4.4, 'n', y);
  sofa(cx + 2.7, z0 + 0.6, 3, 'n', y);
  sofa(x0 + 0.6, z0 + 4.6, 4.2, 'o', y);
  sofa(x1 - 0.6, z0 + 4.4, 3.4, 'l', y);
  mesaBaixa(cx - 1.9, z0 + 2.1, y);
  mesaBaixa(cx + 2, z0 + 2.2, y);
  mesaBaixa(x0 + 2.1, z0 + 5, y);
  mesaBaixa(x1 - 2.1, z0 + 4.8, y, false);
  // tenda de pano
  const q = [
    [x0, z1],
    [x1, z1],
    [x1, z0],
    [x0, z0],
  ];
  const a = y + 2.7;
  const t = [cx, y + 4, (z0 + z1) / 2];
  for (let i = 0; i < 4; i++) {
    const p = q[i];
    const u = q[(i + 1) % 4];
    const M = [(p[0] + u[0]) / 2, a - 0.25, (p[1] + u[1]) / 2];
    for (const [A, B] of [
      [[p[0], a, p[1]], M],
      [M, [u[0], a, u[1]]],
    ]) {
      m.tri(A, B, t, '#fbf6ea', 0.95, 1.02);
      m.tri(B, A, t, '#fbf6ea', 0.72, 0.8);
    }
  }
  for (const [x, z] of q) {
    const X = x + (x < cx ? 0.1 : -0.1);
    const Z = z + (z < t[2] ? 0.1 : -0.1);
    m.cil(X, y, Z, 0.06, 0.06, 2.7, 6, OURO);
    poeCaixa(X - 0.1, X + 0.1, Z - 0.1, Z + 0.1, y + 2.7).fina = true;
    D.bolota(X, y + 1.45, Z, 0.17, 1.2, 0.17, '#fbf6ea', { det: 1, irreg: 0.12, sombra: 0.2 });
  }
  corda(
    [
      [x0 + 0.2, z1],
      [cx - 0.8, z1],
    ],
    y,
    { h: 0.9, passo: 1.6, hex: OURO, linha: '#a3203a', fios: [0.92], q: 0.04 },
  );
  corda(
    [
      [cx + 0.8, z1],
      [x1 - 0.2, z1],
    ],
    y,
    { h: 0.9, passo: 1.6, hex: OURO, linha: '#a3203a', fios: [0.92], q: 0.04 },
  );
  placa(
    { texto: 'CAMAROTE', fundo: '#26252b', tinta: '#ffd98a', borda: OURO, acesa: 1 },
    cx,
    y + 2.15,
    z1 + 0.05,
    3,
    0.5,
    0,
    true,
  );
  luz(cx, y + 2.6, t[2], '#ffd0e4', 8, 1.2, 0.5, true);
  for (const [x, z, yaw] of [
    [cx - 2.4, z0 + 1.5, 0.3],
    [cx + 0.2, z0 + 1.6, -0.2],
    [x0 + 1.4, z0 + 6.6, 1.4],
    [x1 - 1.3, z0 + 6.6, -1.5],
    [cx + 0.6, z0 + 4.2, 2.6],
    [cx - 0.8, z0 + 4, 0.8],
  ])
    P.vip.push({ x, y, z, yaw });
  P.vipPorta = { x: cx, y: BAR.y, z: z1 + 0.8, yaw: PI };
  P.segurancaVip = { x: cx + 1.35, y: BAR.y, z: z1 + 0.5, yaw: 0 };
}
