// Parque da lagoa, píer, mata e o horizonte que se vê de longe.
import {
  K,
  r,
  em,
  placa,
  luz,
  arvore,
  arvoreLonge,
  arbusto,
  banco,
  lixeira,
  lampiao,
  poeCaixa,
  relevo,
  tipoEm,
  T,
  VERDES,
} from '../pecas.js';
import { LAGOA, PIER, NIVEL_LAGOA } from '../../mapa/planta.js';

// ---------------------------------------------------------------- parque da lagoa, píer, cruzeiro, mata
export function parque() {
  const { x: cx, z: cz, rx, rz } = LAGOA;
  const N = 96;
  const anel = (k, i) => {
    const a = (i / N) * 6.2832;
    return [cx + Math.sin(a) * rx * k, cz + Math.cos(a) * rz * (k + (k - 1) * 0.55)];
  };
  for (let i = 0; i < N; i++) {
    const q = [anel(1.42, i), anel(1.42, i + 1), anel(1.35, i + 1), anel(1.35, i)].map(([x, z]) => [
      x,
      relevo(x, z) + 0.07,
      z,
    ]);
    K.dec.em(q[0][0], q[0][2]).quad(...q, i % 2 ? '#cbbfa9' : '#d8ccb6');
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.2832;
    const k = 1.5;
    const x = cx + Math.sin(a) * rx * k;
    const z = cz + Math.cos(a) * rz * 1.68;
    if (z > -61 || tipoEm(x, z) !== T.GRAMA) continue;
    const y = relevo(x, z);
    if (i % 2) lampiao(x, z, y, '#ffe2b8', 4.2);
    else {
      banco(x, z, y, Math.abs(Math.cos(a)) > 0.7 ? 'x' : 'z', '#a0713f');
      lixeira(x + 1.8, z, y);
    }
  }
  for (let k = 0; k < 90; k++) {
    const x = r.entre(170, 350);
    const z = r.entre(-168, -62);
    const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
    if (d < 2.7 || Math.abs(x - 252) < 5) continue;
    arvore(x, z, relevo(x, z), r.entre(1, 1.7), r.item([...VERDES, '#e0a33a', '#d0567f', '#7a5fb0']), true);
  }
  for (let k = 0; k < 40; k++) {
    const a = r.entre(0, 6.28);
    const x = cx + Math.sin(a) * rx * 1.17;
    const z = cz + Math.cos(a) * rz * 1.17;
    const D = em(x, z).det;
    const y = relevo(x, z);
    for (let q = 0; q < 5; q++) {
      const u = r.entre(-0.5, 0.5);
      const v = r.entre(-0.5, 0.5);
      const h = r.entre(0.8, 1.6);
      D.tri(
        [x + u - 0.05, y - 0.2, z + v],
        [x + u + 0.05, y - 0.2, z + v],
        [x + u + r.entre(-0.2, 0.2), y + h, z + v],
        '#69a83f',
      );
      D.tri(
        [x + u + 0.05, y - 0.2, z + v],
        [x + u - 0.05, y - 0.2, z + v],
        [x + u + r.entre(-0.2, 0.2), y + h, z + v],
        '#69a83f',
        0.7,
      );
    }
  }
  // entrada, deque dos pedalinhos e capivaras
  {
    const m = em(252, -60);
    for (const x of [247, 257]) {
      m.caixa(x - 0.3, 0, -60.3, x + 0.3, 3.8, -59.7, '#a99c88', { ao: 0.8 });
      poeCaixa(x - 0.3, x + 0.3, -60.3, -59.7, 3.8).fina = true;
    }
    placa(
      { texto: 'PARQUE DA LAGOA', fundo: '#1f7a4d', tinta: '#ffffff', borda: '#ffd23f', acesa: 0.7 },
      252,
      2.7,
      -60,
      9.4,
      1.2,
      0,
      true,
    );
    K.dec
      .em(252, -66)
      .quad(
        [250, relevo(250, -58.5) + 0.05, -58.2],
        [254, relevo(254, -58.5) + 0.05, -58.2],
        [254, relevo(254, -68) + 0.07, -68.5],
        [250, relevo(250, -68) + 0.07, -68.5],
        '#cbbfa9',
      );
  }
  {
    const m = em(252, -84);
    m.caixa(250, NIVEL_LAGOA - 0.6, -92, 254, 0.2, -80.4, '#a0713f', { topo: '#c58b4e' });
    for (const [x, z, c] of [
      [247.6, -89, '#e0524d'],
      [247.6, -86, '#f4c542'],
      [256.4, -89, '#4aa3df'],
      [256.4, -86, '#f7f3ea'],
    ]) {
      m.tronco(x, NIVEL_LAGOA - 0.1, z - 0.9, z + 0.9, 0.55, NIVEL_LAGOA + 0.35, z - 1.1, z + 1.1, 0.75, c, '#e9dfcc');
      m.bolota(x, NIVEL_LAGOA + 0.95, z - 0.95, 0.16, 0.5, 0.16, '#f7f3ea', { irreg: 0 });
      m.bolota(x, NIVEL_LAGOA + 1.42, z - 1.1, 0.17, 0.15, 0.24, '#f7f3ea', { irreg: 0 });
      m.bloco(x, NIVEL_LAGOA + 1.4, z - 1.36, 0.08, 0.06, 0.16, '#f08a24');
    }
    placa(
      { texto: 'PEDALINHO R$ 10', fundo: '#fbf1dc', tinta: '#1d6fa5', estilo: 'mao' },
      248.6,
      0.9,
      -78.4,
      1.9,
      0.6,
      0,
      true,
    );
    m.bloco(248.6, 0.5, -78.4, 0.08, 1, 0.08, '#7a573a');
  }
  for (const [x, z, g, s] of [
    [222, -84, 0.6, 1],
    [223.6, -83.2, 1.4, 0.55],
    [221.2, -82.6, 2.2, 0.5],
    [286, -80.6, 4, 1],
    [310, -92, 3, 0.95],
  ])
    capivara(x, z, relevo(x, z), g, s);
}
function capivara(x, z, y, g, s) {
  const m = em(x, z);
  const k = '#8a5f3c';
  const S = Math.sin(g);
  const C = Math.cos(g);
  const p = (f, l) => [x + S * f * s + C * l * s, z + C * f * s - S * l * s];
  m.bolota(x, y + 0.42 * s, z, 0.32 * s + Math.abs(S) * 0.24 * s, 0.32 * s, 0.32 * s + Math.abs(C) * 0.24 * s, k, {
    irreg: 0.05,
  });
  const c = p(0.62, 0);
  m.bolota(c[0], y + 0.6 * s, c[1], 0.19 * s, 0.19 * s, 0.19 * s, k, { irreg: 0.03 });
  const n = p(0.8, 0);
  m.bloco(n[0], y + 0.56 * s, n[1], 0.2 * s, 0.2 * s, 0.2 * s, '#7a5230');
  for (const [f, l] of [
    [0.3, 0.17],
    [0.3, -0.17],
    [-0.3, 0.17],
    [-0.3, -0.17],
  ]) {
    const q = p(f, l);
    m.bloco(q[0], y + 0.12 * s, q[1], 0.11 * s, 0.26 * s, 0.11 * s, '#6b4a30');
  }
  for (const l of [0.11, -0.11]) {
    const q = p(0.55, l);
    m.det.bloco(q[0], y + 0.8 * s, q[1], 0.07 * s, 0.09 * s, 0.07 * s, '#6b4a30');
  }
  poeCaixa(x - 0.4 * s, x + 0.4 * s, z - 0.4 * s, z + 0.4 * s, y + 0.8 * s).fina = true;
}

export function pier() {
  const { x0, x1, z1, y } = PIER;
  const z0 = 105;
  for (let z = z0; z < z1; z += 12) {
    const m = em(x0 + 2, z);
    const b = Math.min(z1, z + 12);
    m.caixa(x0, y - 0.18, z, x1, y, b, '#a0713f', { topo: '#c58b4e', fundo: true });
  }
  for (let z = z0 + 1; z <= z1; z += 5)
    for (const x of [x0 + 0.2, x1 - 0.2]) {
      const m = em(x, z);
      m.cil(x, -4, z, 0.16, 0.16, 4 + y + 1, 7, '#7a573a');
    }
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    for (const v of [0.55, 1])
      for (let z = z0 + 1; z < z1; z += 10)
        em(x, z).caixa(x - 0.04, y + v - 0.04, z, x + 0.04, y + v + 0.04, Math.min(z1, z + 10), '#c98d52');
    poeCaixa(x - 0.1, x + 0.1, z0 + 1, z1, y + 1.1, -3).fina = true;
  }
  poeCaixa(x0, x1, z1 - 0.15, z1 + 0.1, y + 1.1, -3).fina = true;
  em(x0, z1).caixa(x0, y + 0.96, z1 - 0.1, x1, y + 1.04, z1, '#c98d52');
  const m = em(300, 160);
  for (const [x, z] of [
    [x0 + 0.4, 156],
    [x1 - 0.4, 156],
    [x0 + 0.4, 164],
    [x1 - 0.4, 164],
  ])
    m.bloco(x, y + 1.6, z, 0.16, 3.2, 0.16, '#7a573a');
  m.telhado(x0 - 0.5, x1 + 0.5, 155.2, 164.8, y + 3.2, 1.5, '#c9a25c', 'z', '#c9a25c');
  luz(300.5, y + 3, 160, '#ffd9a0', 11, 1.1, 0.4, true);
  for (const z of [112, 126, 140, 152]) {
    const x = z % 28 ? x0 + 0.35 : x1 - 0.35;
    m.det.bloco(x, y + 2.9, z, 0.2, 0.26, 0.2, '#fff3c4');
    em(x, z).bloco(x, y + 1.4, z, 0.08, 2.8, 0.08, '#2f3a40');
    luz(x, y + 2.9, z, '#ffe0b0', 9, 0.9, 0.5, true);
  }
  banco(x0 + 1.2, 146, y, 'z');
  banco(x1 - 1.2, 120, y, 'z');
  placa(
    { texto: 'PÍER DA VILA', sub: 'NÃO PULE NA MARÉ BAIXA', fundo: '#1d6fa5', tinta: '#ffffff', borda: '#ffffff' },
    296.6,
    1.2,
    104,
    3,
    1,
    Math.PI,
    true,
  );
  for (const x of [295.3, 297.9]) em(x, 104).bloco(x, 1.1, 104, 0.1, 2.2, 0.1, '#7a573a');
}

export function mata() {
  const perto = (x, z) => {
    for (const [a, b] of [
      [0, 0],
      [2.6, 0],
      [-2.6, 0],
      [0, 2.6],
      [0, -2.6],
    ])
      if (tipoEm(x + a, z + b) !== T.MATO) return true;
    return false;
  };
  const planta = (n, x0, x1, z0, z1, s0, s1) => {
    for (let k = 0; k < n; k++) {
      const x = r.entre(x0, x1);
      const z = r.entre(z0, z1);
      if (perto(x, z) || Math.hypot(x + 262, z + 196) < 9) continue;
      const y = relevo(x, z);
      const s = r.entre(s0, s1);
      arvoreLonge(x, z, y, s);
      poeCaixa(x - 0.3, x + 0.3, z - 0.3, z + 0.3, y + 4).fina = true;
      if (r.chance(0.4)) arbusto(x + r.entre(-3, 3), z + r.entre(-3, 3), undefined, r.entre(0.8, 1.6));
    }
  };
  planta(330, -374, -150, -230, -62, 1.2, 2.3);
  planta(130, -150, 150, -238, -193, 1.2, 2.2);
  planta(110, 150, 374, -238, -170, 1.3, 2.4);
  planta(30, 353, 374, -170, -62, 1.2, 2);
  planta(26, 359, 372, -38, 94, 0.9, 1.4);
  planta(26, -372, -359, -56, 94, 0.9, 1.4);
  // cruzeiro: cruz de madeira, fitas e a vista
  const x = -262;
  const z = -196;
  const y = relevo(x, z);
  const m = em(x, z);
  m.cil(x, y - 0.4, z, 1.9, 1.7, 0.8, 10, '#a99c88');
  m.cil(x, y + 0.4, z, 1.1, 0.95, 0.5, 10, '#c9b897');
  m.bloco(x, y + 3.6, z, 0.36, 6, 0.36, '#6b4a30');
  m.bloco(x, y + 5, z, 2.8, 0.36, 0.36, '#6b4a30');
  poeCaixa(x - 1.5, x + 1.5, z - 1.5, z + 1.5, y + 6);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.28;
    const c = ['#e0524d', '#f4c542', '#4aa3df', '#5cb85c', '#ffffff', '#f08cb0'][k % 6];
    const p = [x + Math.sin(a) * 0.24, y + 2.4, z + Math.cos(a) * 0.24];
    const q = [x + Math.sin(a) * 1.3, y + 1.0, z + Math.cos(a) * 1.3];
    const s = 0.05;
    m.det.quad([q[0] - s, q[1], q[2]], [q[0] + s, q[1], q[2]], [p[0] + s, p[1], p[2]], [p[0] - s, p[1], p[2]], c);
    m.det.quad([q[0] + s, q[1], q[2]], [q[0] - s, q[1], q[2]], [p[0] - s, p[1], p[2]], [p[0] + s, p[1], p[2]], c, 0.8);
  }
  banco(x + 4, z + 3, undefined, 'x', '#a0713f');
  banco(x - 4, z + 3, undefined, 'x', '#a0713f');
  lampiao(x + 2.6, z - 2, undefined, '#ffe2b0', 3);
  placa(
    {
      texto: 'TRILHA DO CRUZEIRO',
      sub: 'LEVE ÁGUA E TRAGA O LIXO',
      fundo: '#7a573a',
      tinta: '#ffe08a',
      borda: '#ffe08a',
    },
    -210.5,
    1,
    -57.6,
    3,
    1,
    0,
    true,
  );
  for (const o of [-1.3, 1.3]) em(-210.5, -57.6).bloco(-210.5 + o, 0.9, -57.6, 0.1, 1.9, 0.1, '#7a573a');
}

/** O que nunca se alcança: serra, ilhas e a cidade grande lá longe. */
export function horizonte() {
  const m = K.longe.em(0, 0);
  const V = ['#5f9150', '#6d9c5a', '#7ba86b', '#4f8246'];
  const morro = (x, z, a, h, c, s, det = 2) =>
    m.bolota(x, -10, z, a, h, c, r.item(V), { semente: s, irreg: 0.15, det });
  for (let k = 0; k < 20; k++)
    morro(
      -560 + k * 60 + r.entre(-14, 14),
      -r.entre(330, 400),
      r.entre(52, 84),
      r.entre(56, 104),
      r.entre(46, 70),
      k,
      3,
    );
  for (let k = 0; k < 6; k++)
    morro(
      -r.entre(470, 560),
      -240 + k * 62 + r.entre(-12, 12),
      r.entre(46, 74),
      r.entre(26, 66),
      r.entre(44, 60),
      k - 9,
    ); // do lado de cá; do outro lado agora existe a represa
  for (const [a, b, c, d] of K.fora) {
    const y = -0.05;
    m.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c], '#6f9f45');
  }
  for (const [x, z, a, h] of [
    [-250, 560, 60, 34],
    [-150, 620, 34, 20],
    [280, 600, 84, 48],
    [430, 520, 40, 26],
  ])
    m.bolota(x, -5, z, a, h, a * 0.6, '#6f9f7c', { semente: x, irreg: 0.2, det: 2 });
}
