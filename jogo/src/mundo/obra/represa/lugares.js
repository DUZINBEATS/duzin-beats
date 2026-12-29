// Poço, ilhas, Condomínio Pedra Verde e o que se vê ao longe. E a ordem em que tudo é levantado.
import {
  K,
  r,
  em,
  luz,
  placa,
  arvore,
  arvoreLonge,
  arbusto,
  palmeira,
  lampiao,
  cercaViva,
  muro,
  poste,
  poeCaixa,
  VIDRO,
  Y,
} from '../pecas.js';
import { mansao } from '../predios.js';
import * as R from '../../mapa/represa.js';
import { TABUA, CORDA, AGUA, P, tubo, deque, corda, BRANCO, LAMPA, cabeco } from './mobilia.js';
import { mirante, marina, prainha } from './margem.js';
import { passarela, bar } from './boiabar.js';

const { sin, cos, abs, min, hypot, floor, round, PI } = Math;
const { DEQUES, PEDRA_VERDE, terra } = R;

// ---------------------------------------------------------------- trilha do poço
function poco() {
  for (const d of DEQUES) if (d.nome === 'enseada') deque(d);
  const d = DEQUES.find((q) => q.nome === 'enseada');
  const y = d.y;
  const g = 0.41;
  corda(
    [
      [d.x0, d.z1],
      [d.x0, d.z0 + 2],
    ],
    y,
  );
  corda(
    [
      [d.x1, d.z0 + 2],
      [d.x1, -100.6],
    ],
    y,
  );
  const L = R.TRILHA_POCO;
  for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i - 1];
    const [bx, bz] = L[i];
    const l = hypot(bx - ax, bz - az);
    const dx = (bx - ax) / l;
    const dz = (bz - az) / l;
    const n = round(l / 0.55);
    for (let k = 0; k < n; k++) {
      const a = (l * k) / n;
      const b = (l * (k + 1)) / n - 0.05;
      const q = r.entre(1.12, 1.24);
      const V = (t, s) => [ax + dx * t - dz * s, g, az + dz * t + dx * s];
      const m = em(ax, az);
      m.quad(V(a, -q), V(a, q), V(b, q), V(b, -q), TABUA[floor(r() * 4)], r.entre(0.85, 1));
    }
    for (const s of [-1.3, 1.3])
      for (let t = 0; t < l; t += 2.4) {
        const V = (u) => [ax + dx * u - dz * s, az + dz * u + dx * s];
        const p = V(t);
        const u = V(min(l, t + 2.4));
        const m = em(...p);
        m.cil(p[0], g - 0.3, p[1], 0.06, 0.05, 1.2, 5, '#8a6238');
        tubo(m.det, [p[0], g + 0.8, p[1]], [u[0], g + 0.8, u[1]], 0.02, CORDA, 3);
      }
  }
  // catraca, moldura de foto e pedra em volta
  {
    const [x, z] = [622.1, -112];
    const m = em(x, z);
    for (const o of [-1.5, 1.5]) {
      m.cil(x + o, y - 0.1, z, 0.12, 0.1, 3.1, 7, '#8a6238');
      poeCaixa(x + o - 0.12, x + o + 0.12, z - 0.12, z + 0.12, y + 3).fina = true;
    }
    placa(
      {
        texto: 'POÇO DO TUCANO',
        sub: 'ENTRADA R$ 40 · NÃO DEIXE LIXO',
        fundo: '#1f5a3c',
        tinta: '#ffffff',
        tintaSub: '#ffd98a',
        borda: '#ffd23f',
        acesa: 0.6,
      },
      x,
      y + 2.2,
      z + 0.12,
      3.4,
      0.8,
      0,
      true,
    );
    P.catraca = { x, y, z: z + 1.3, yaw: PI, caixa: poeCaixa(x - 1.5, x + 1.5, z - 0.1, z + 0.1, y + 1.1) };
    for (const v of [0.55, 0.95]) tubo(m, [x - 1.5, y + v, z], [x + 1.5, y + v, z], 0.04, '#c0392b', 5);
  }
  {
    const [x, z] = [610, -137.6];
    const q = 0.4;
    const m = em(x, z);
    for (const o of [-1.5, 1.5]) m.caixa(x + o - 0.09, q - 0.3, z - 0.09, x + o + 0.09, q + 2.5, z + 0.09, '#8a6238');
    m.caixa(x - 1.59, q + 2.3, z - 0.1, x + 1.59, q + 2.55, z + 0.1, '#8a6238', { fundo: true });
    m.caixa(x - 1.59, q + 0.3, z - 0.1, x + 1.59, q + 0.52, z + 0.1, '#8a6238', { fundo: true });
    placa(
      { texto: 'EU FUI NO POÇO DO TUCANO', fundo: '#fbf1dc', tinta: '#1f5a3c', estilo: 'mao' },
      x,
      q + 2.56,
      z,
      3,
      0.42,
      0,
      true,
    );
    for (const o of [-1.5, 1.5]) poeCaixa(x + o - 0.1, x + o + 0.1, z - 0.1, z + 0.1, q + 2.5).fina = true;
    P.moldura = { x, y: q, z: z + 0.7, yaw: PI };
  }
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * 2 * PI;
    const q = R.POCO.r + r.entre(-1.6, 0.6);
    const x = R.POCO.x + sin(a) * q;
    const z = R.POCO.z + (cos(a) * q) / 1.08;
    const s = r.entre(0.35, 1.1);
    if (hypot(x - 610, z + 135) < 6.5) continue;
    em(x, z).bolota(
      x,
      AGUA + s * 0.1,
      z,
      s,
      s * r.entre(0.45, 0.8),
      s * r.entre(0.7, 1.1),
      r.item(['#9a8d7e', '#b39468', '#85796c', '#76854a']),
      { det: 1, irreg: 0.32, semente: k * 3.1 },
    );
  }
  for (const [x, z, s] of [
    [604.4, -134.6, 0.7],
    [605.4, -138.4, 0.95],
    [615.6, -137.8, 0.8],
    [614.8, -131.8, 0.6],
    [605.2, -130.6, 0.55],
  ]) {
    em(x, z).bolota(x, 0.3 + s * 0.15, z, s, s * 0.7, s * 0.9, '#9a8d7e', { det: 1, irreg: 0.3, semente: x });
    poeCaixa(x - s * 0.7, x + s * 0.7, z - s * 0.7, z + s * 0.7, 0.4 + s * 0.6);
  }
  for (let k = 0; k < 26; k++) {
    const i = floor(r.entre(0, 2.99));
    const [ax, az] = L[i];
    const [bx, bz] = L[i + 1];
    const t = r();
    const s = r.sinal?.() ?? (r.chance(0.5) ? 1 : -1);
    const l = hypot(bx - ax, bz - az);
    const x = ax + (bx - ax) * t - ((bz - az) / l) * s * r.entre(1.9, 2.7);
    const z = az + (bz - az) * t + ((bx - ax) / l) * s * r.entre(1.9, 2.7);
    samambaia(x, z, 0.3, r.entre(0.6, 1.1));
  }
}
/** Samambaia: tufo de folhas arqueadas. */
function samambaia(x, z, y, s) {
  const m = em(x, z).det;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * 2 * PI + r();
    const X = sin(a);
    const Z = cos(a);
    const w = 0.09 * s;
    const V = (d, h, l) => [x + X * d * s + Z * l, y + h * s, z + Z * d * s - X * l];
    const hex = r.item(['#4f9440', '#5ca148', '#3f8440']);
    const A = [V(0, 0, 0), V(0.4, 0.5, w), V(0.4, 0.5, -w), V(0.85, 0.3, 0)];
    m.tri(A[0], A[1], A[2], hex, 0.75, 1);
    m.tri(A[0], A[2], A[1], hex, 0.6, 0.8);
    m.tri(A[3], A[2], A[1], hex, 1);
    m.tri(A[3], A[1], A[2], hex, 0.7);
  }
}

// ---------------------------------------------------------------- ilhas, boias do cânion
function ilhas() {
  for (const [x, z, q] of R.ILHAS)
    for (let k = 0; k < q * 2.4; k++) {
      const a = r.entre(0, 6.28);
      const d = r() ** 0.6 * q * 0.72;
      const u = x + sin(a) * d;
      const v = z + cos(a) * d;
      const y = terra(u, v);
      if (y < 0) {
        if (r.chance(0.6))
          em(u, v).bolota(
            u,
            AGUA,
            v,
            r.entre(0.5, 1.2),
            r.entre(0.4, 0.8),
            r.entre(0.5, 1),
            r.item(['#9a8d7e', '#b39468']),
            { det: 1, irreg: 0.3, semente: k },
          );
        continue;
      }
      r.chance(0.5) ? arvoreLonge(u, v, y, r.entre(0.7, 1.3)) : arbusto(u, v, y, r.entre(0.7, 1.4), '#5f8a3c');
    }
  // galhos secos no paredão do cânion: é neles que o "eco" pousa (represa/eco.js). [parede x, z, para que lado sai, altura]
  P.galhos = [
    [753.1, -132, 1, 2.9],
    [790.7, -160, -1, 3.3],
    [764, -188, 1, 3.1],
    [809.4, -213, -1, 3.4],
  ].map(([x, z, s, y]) => {
    const g = em(x, z);
    const seco = '#8d7a63';
    const ponta = [x + s * 2.3, y + 0.12, z + 0.25];
    tubo(g, [x - s * 0.7, y - 0.75, z - 0.1], [x + s * 1.1, y - 0.12, z + 0.1], 0.085, seco, 6);
    tubo(g, [x + s * 1.1, y - 0.12, z + 0.1], ponta, 0.055, seco, 6);
    tubo(g, [x + s * 1, y - 0.15, z + 0.08], [x + s * 1.7, y + 0.75, z - 0.5], 0.03, seco, 5);
    tubo(g, [x + s * 1.75, y, z + 0.17], [x + s * 2.5, y + 0.55, z + 0.75], 0.022, seco, 4);
    tubo(g, [x + s * 0.4, y - 0.35, z], [x + s * 0.8, y - 0.9, z + 0.55], 0.026, seco, 4);
    return { x: x + s * 1.95, y: y + 0.085, z: z + 0.21, yaw: s * 1.1 };
  });
  const [cx, cz, m] = R.LINHA_DO_CANION[0];
  for (const s of [-1, 1]) {
    const x = cx + s * m * 0.6;
    const z = cz + 4;
    const b = em(x, z);
    b.cil(x, AGUA - 0.3, z, 0.5, 0.42, 0.6, 9, '#e8622b');
    b.cil(x, AGUA + 0.3, z, 0.36, 0.06, 1.1, 9, '#e8622b');
    poeCaixa(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 0.6, -3);
  }
  placa(
    {
      texto: 'CÂNION DO TUCANO',
      sub: 'DEVAGAR · SEM SOM ALTO',
      fundo: '#1f5a3c',
      tinta: '#ffffff',
      tintaSub: '#ffd98a',
      borda: '#ffffff',
      acesa: 0.5,
    },
    cx + m * 0.6,
    0.6,
    cz + 4.5,
    3,
    0.9,
    0,
    true,
  );
}

// ---------------------------------------------------------------- condomínio Pedra Verde
function pedraVerde() {
  const C = PEDRA_VERDE;
  const { x0, x1, z1 } = C;
  const g = C.portao;
  const a = g.z - g.meia;
  const b = g.z + g.meia;
  const M = '#b9b0a2';
  const e = 0.4;
  const h = 3.2;
  muro(x0, x0 + e, 14.5, a - 0.4, h, M);
  muro(x0, x0 + e, b + 4.6, z1, h, M);
  muro(x0, x1, z1 - e, z1, h, M);
  muro(x1 - e, x1, 14.5, z1, h, M);
  // portaria: laje de concreto, vidro e pedra
  const m = em(x0 + 3, g.z);
  m.caixa(x0 - 1.4, 4.7, a - 1.6, x0 + 6, 5.2, b + 5, '#d9d4ca', { fundo: true });
  m.caixa(x0 - 1.5, 4.55, a - 1.7, x0 - 1.4, 5.35, b + 5.1, '#7a573a');
  for (const z of [a - 0.9, b + 0.5])
    for (const x of [x0 + 0.4, x0 + 5]) {
      m.caixa(x - 0.35, 0, z - 0.35, x + 0.35, 4.7, z + 0.35, '#8b8f92', { ao: 0.8 });
      poeCaixa(x - 0.35, x + 0.35, z - 0.35, z + 0.35, 4.7).fina = true;
    }
  m.caixa(x0 + 0.2, Y, b + 1, x0 + 5.2, 3.1, b + 4.6, BRANCO, { ao: 0.85 });
  poeCaixa(x0 + 0.2, x0 + 5.2, b + 1, b + 4.6, 3.3);
  m.quad(
    [x0 + 0.6, 1.05, b + 0.96],
    [x0 + 0.6 + 0.001, 1.05, b + 0.96],
    [x0 + 0.6, 2.7, b + 0.96],
    [x0 + 0.6, 2.7, b + 0.96],
    VIDRO,
  );
  m.quad(
    [x0 + 4.8, 1.05, b + 0.97],
    [x0 + 0.7, 1.05, b + 0.97],
    [x0 + 0.7, 2.7, b + 0.97],
    [x0 + 4.8, 2.7, b + 0.97],
    VIDRO,
    0.8,
    1.3,
  );
  m.quad(
    [x0 + 0.17, 1.05, b + 1.4],
    [x0 + 0.17, 1.05, b + 4.2],
    [x0 + 0.17, 2.7, b + 4.2],
    [x0 + 0.17, 2.7, b + 1.4],
    VIDRO,
    0.8,
    1.3,
  );
  placa(
    {
      texto: 'PEDRA VERDE',
      sub: 'RESIDENCIAL NÁUTICO',
      fundo: '#1e2b28',
      tinta: '#e9d3a4',
      borda: '#e9d3a4',
      acesa: 0.9,
    },
    x0 - 0.06,
    1,
    a - 6.4,
    8,
    1.6,
    -PI / 2,
  );
  luz(x0 - 1.4, 2, a - 6.4, '#ffe2b0', 9, 1, 0, true);
  for (const z of [g.z - 2.6, g.z + 2.6]) {
    luz(x0 + 2, 4.4, z, '#fff0d8', 11, 1.1, 0.35, true);
    m.quad([x0 + 1, 4.66, z + 0.5], [x0 + 1, 4.66, z - 0.5], [x0 + 3, 4.66, z - 0.5], [x0 + 3, 4.66, z + 0.5], LAMPA);
  }
  m.caixa(x0 + 0.6, 0, g.z - 0.28, x0 + 4.6, 0.2, g.z + 0.28, '#e8b73b');
  for (const s of [-1, 1]) {
    const z = g.z + s * 0.5;
    m.bloco(x0 + 1.4, 0.6, z, 0.3, 1.2, 0.3, '#e0524d'); // os braços sobem e descem: mundo/vivo/cancela.js
  }
  P.cancela = { x: x0 - 1.6, y: 0, z: g.z, yaw: PI / 2, caixa: poeCaixa(x0 + 1.3, x0 + 1.5, a, b, 1.3) };
  P.porteiroPV = { x: x0 - 0.5, y: Y, z: b + 0.9, yaw: -PI / 2 };
  C.casas = {};
  C.lotes.forEach((l, i) => {
    C.casas[l.id] = mansao(l, { venda: !!l.preco, estilo: [1, 2, 0, 1, 2, 0, 1, 2][i] });
  });
  for (const d of DEQUES)
    if (d.nome === 'mansao') {
      deque(d);
      lampiao(d.x0 + 0.2, d.z0 + 0.4, d.y, '#ffe6c0', 2.8);
      cabeco(d.x1 - 0.15, d.z0 + 1.5, d.y);
      cabeco(d.x1 - 0.15, d.z0 + 6, d.y);
    }
  for (const [x, c, k] of [
    [763.6, '#f4f1ea', 'lancha'],
    [809.6, '#26252b', 'lancha'],
    [855.6, '#7a5fb0', 'lancha'],
    [901.2, '#e0524d', 'jet'],
  ])
    P.barcos.push({ x, z: -1.5, yaw: PI, modelo: k, cor: c });
  for (const x of [778.4, 790.6, 824.4, 836.6, 870.4, 882.6]) cercaViva(x - 0.35, x + 0.35, 17, 37, 1.6);
  for (const x of [784.4, 798.6, 830.4, 844.6, 876.4, 890.6]) cercaViva(x - 0.35, x + 0.35, 51, 69, 1.6);
  for (const x of [784.5, 830.5, 876.5])
    for (const z of [21, 29])
      arvore(x + r.entre(-2, 2), z, Y, 1, r.item(['#e0a33a', '#d0567f', '#7a5fb0', '#4f9440']), true);
  for (let x = 752; x < 940; x += 22) {
    arvore(x, 39.7, Y, 0.85, r.item(['#e0a33a', '#d0567f', '#7a5fb0', '#4f9440']), true);
    lampiao(x + 11, 49.4, Y, '#ffe6c0', 4);
    lampiao(x + 4, 39.4, Y, '#ffe6c0', 4);
  }
  for (const [x, z] of [
    [748, 26],
    [930, 30],
    [936, 60],
    [746, 66],
    [926, 66],
  ])
    palmeira(x, z, Y, 1.05);
  for (let x = 741; x < 966; x += 6.4) {
    const z = 14.9;
    const q = em(x, z);
    q.quad([x, Y, z], [x + 6.2, Y, z], [x + 6.2, Y + 1.05, z], [x, Y + 1.05, z], '#8fb8c4', 0.9, 1.15);
    q.quad([x + 6.2, Y, z], [x, Y, z], [x, Y + 1.05, z], [x + 6.2, Y + 1.05, z], '#8fb8c4', 0.8, 1.05);
    q.bloco(x, Y + 0.55, z, 0.07, 1.12, 0.07, '#c9ccd1');
  }
  for (const [p, q] of [
    [738.6, 759.2],
    [761.8, 805.2],
    [807.8, 851.2],
    [853.8, 897.2],
    [899.8, 968.4],
  ])
    poeCaixa(p, q, 14.8, 15, Y + 1.15).fina = true;
}

// ---------------------------------------------------------------- luz da estrada, morros do fundo
function estradaAcesa() {
  const E = R.ESTRADA;
  let s = 0;
  let prox = 9;
  for (let i = 1; i < E.length; i++) {
    const [ax, az, h] = E[i - 1];
    const [bx, bz] = E[i];
    const l = hypot(bx - ax, bz - az);
    if (ax < R.TUNEL.x1 + 1 || ax > PEDRA_VERDE.x0 - 4) continue;
    s += l;
    if (s < prox) continue;
    prox += 29;
    const nx = -(bz - az) / l;
    const nz = (bx - ax) / l;
    const x = ax + nx * (R.PISTA + 1.3);
    const z = az + nz * (R.PISTA + 1.3);
    const noX = abs(nx) > abs(nz);
    poste(x, z, Math.max(terra(x, z), h - 0.2), noX ? -Math.sign(nx) : 0, noX ? 0 : -Math.sign(nz), { trafo: false });
  }
}
function longe() {
  const m = K.longe.em(0, 0);
  const V = ['#5f9150', '#6d9c5a', '#7ba86b', '#4f8246'];
  const morro = (x, z, a, h, c, s, det = 2) =>
    m.bolota(x, -10, z, a, h, c, r.item(V), { semente: s, irreg: 0.15, det });
  for (let k = 0; k < 11; k++)
    morro(
      640 + k * 64 + r.entre(-14, 14),
      -r.entre(350, 430),
      r.entre(56, 88),
      r.entre(60, 108),
      r.entre(46, 70),
      k + 40,
      3,
    );
  for (let k = 0; k < 8; k++)
    morro(
      r.entre(1100, 1190),
      -300 + k * 66 + r.entre(-12, 12),
      r.entre(48, 74),
      r.entre(40, 82),
      r.entre(46, 66),
      k + 60,
    );
}

export function lugares() {
  mirante();
  marina();
  prainha();
  passarela();
  bar();
  poco();
  ilhas();
  pedraVerde();
  estradaAcesa();
  longe();
}
