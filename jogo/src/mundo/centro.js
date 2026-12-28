// O miolo da vila: feira livre, campinho, praça com capela, orla e a fiação das ruas.
import { Fachada } from './malha.js';
import { TX, material } from './texturas.js';
import {
  K,
  r,
  Y,
  em,
  placa,
  luz,
  faixa,
  fio,
  catenaria,
  arvore,
  coqueiro,
  banco,
  lixeira,
  sacos,
  mesa,
  guardaSol,
  bandeirinhas,
  poste,
  lampiao,
  vaga,
  poeCaixa,
  relevo,
  tipoEm,
  T,
} from './pecas.js';
import { loja, predio, fileira } from './predios.js';
import { QUADRAS, BURACOS, quadra } from './planta.js';
import { aqui } from './medida.js';
import { anotaBalcao } from './comercio.js';

// ---------------------------------------------------------------- quarteirões de casas e comércio
const L = (w, op) => ({ w, op, faz: loja });
const P = (w, op) => ({ w, op, faz: predio });
const auto = (peso) => ({ peso });
const vazio = (w) => ({ w, faz: () => {} });
const recado = (texto, w = 8) => ({ op: { recado: { texto, fundo: '#d8b483', tinta: '#4a2f1c', estilo: 'mao' } }, w });
const LOJAS = {
  C2n: [
    recado('VENDE-SE\nGELINHO'),
    L(16, {
      tipo: 'padaria',
      nome: 'PADARIA DONA CIDA',
      sub: 'PÃO QUENTE A TODA HORA',
      fundo: '#b8322c',
      tinta: '#ffe08a',
      sombra: '#5e1512',
      parede: '#f6dfae',
      toldo: ['#d8433b', '#fbf1dc'],
    }),
    L(14, {
      tipo: 'oficina',
      nome: 'OFICINA DO NECO',
      sub: 'MOTO · BICICLETA · SOLDA',
      fundo: '#23405c',
      tinta: '#ffd23f',
      parede: '#8a96a0',
      brilho: '#e6f0ff',
    }),
    auto(),
  ],
  // o vão de 9 m é a casa da mãe, que tem interior de verdade e é feita em casa.js
  B2n: [
    L(12, {
      nome: 'MERCADINHO DA ESQUINA',
      fundo: '#1f7a4d',
      tinta: '#ffffff',
      sombra: '#0e4028',
      parede: '#f3ead8',
      toldo: ['#2f9a63', '#fbf1dc'],
    }),
    L(9, {
      tipo: 'barbearia',
      nome: 'NAVALHA FINA',
      sub: 'BARBEARIA',
      fundo: '#2a2a33',
      tinta: '#ffffff',
      tintaSub: '#e0524d',
      parede: '#5a9bd4',
      brilho: '#e6f0ff',
    }),
    auto(),
    vazio(9),
    L(9, {
      tipo: 'salao',
      nome: 'SALÃO DA JUREMA',
      sub: 'ESCOVA · TRANÇA · UNHA',
      fundo: '#c2457e',
      tinta: '#ffffff',
      parede: '#f6c9d6',
      brilho: '#ffc8e4',
    }),
  ],
  B2s: [
    P(14, { andares: 5, nome: 'ED. MARESIA' }),
    L(12, {
      tipo: 'acai',
      nome: 'AÇAÍ DO SOL',
      sub: 'TIGELA · COPO · BARCA',
      fundo: '#5b2a7a',
      tinta: '#ffe45e',
      sombra: '#2e1140',
      parede: '#e9b13b',
      toldo: ['#7a3fa0', '#ffe45e'],
      brilho: '#e0b0ff',
    }),
    P(14, { andares: 4 }),
    auto(),
  ],
  C2s: [
    L(13, {
      tipo: 'pousada',
      nome: 'POUSADA SIRI AZUL',
      sub: 'QUARTO COM VENTILADOR',
      fundo: '#1d6fa5',
      tinta: '#ffffff',
      parede: '#f4e7cf',
      andares: 3,
    }),
    P(14, { andares: 5, nome: 'ED. JANGADA' }),
    auto(),
    P(12, { andares: 4 }),
  ],
  A2s: [
    auto(),
    L(14, {
      tipo: 'bar',
      nome: 'BAR DO TIÃO',
      sub: 'FIADO SÓ AMANHÃ',
      fundo: '#e9a21f',
      tinta: '#7a1f1a',
      parede: '#3fa79f',
      toldo: ['#e9a21f', '#fbf1dc'],
      andares: 1,
    }),
    auto(),
  ],
  D2s: [
    auto(),
    P(14, { andares: 4, nome: 'ED. CORAL' }),
    L(11, {
      tipo: 'farmacia',
      nome: 'FARMÁCIA DO BAIRRO',
      fundo: '#ffffff',
      tinta: '#c0392b',
      parede: '#cfe0e3',
      brilho: '#f0f6ff',
    }),
  ],
  D2n: [
    L(12, {
      tipo: 'construcao',
      nome: 'CONSTRUÇÃO & CIA',
      sub: 'TIJOLO · AREIA · CIMENTO',
      fundo: '#d8622b',
      tinta: '#ffffff',
      parede: '#c9b99c',
      andares: 1,
    }),
    auto(),
  ],
  A1s: [
    auto(),
    recado('CONSERTA-SE\nPANELA'),
    auto(),
    L(10, {
      tipo: 'lan',
      nome: 'LAN HOUSE TURBO',
      fundo: '#1b1b2f',
      tinta: '#59f0c2',
      parede: '#b28ac0',
      brilho: '#8fffe0',
    }),
  ],
  D1n: [auto(), recado('ALUGO QUARTO'), auto()],
  D1s: [
    { w: 12 },
    L(12, {
      tipo: 'roupa',
      nome: 'GARAGEM DA MODA',
      sub: 'CAMISA · BONÉ · TÊNIS',
      fundo: '#e0524d',
      tinta: '#ffffff',
      sombra: '#6b1512',
      parede: '#f4e7cf',
      toldo: ['#2f7f8c', '#fbf1dc'],
      brilho: '#ffe0e0',
    }),
    auto(),
  ],
};
export function quarteiroes() {
  for (const q of QUADRAS)
    if (q.uso === 'casas') {
      const pf = 11;
      const { x0, x1, z0, z1 } = q;
      fileira('n', x0, x1, z0, z0 + pf, LOJAS[q.id + 'n']);
      fileira('s', x0, x1, z1 - pf, z1, LOJAS[q.id + 's']);
      fileira('o', z0 + pf, z1 - pf, x0, x0 + pf, [], false);
      fileira('l', z0 + pf, z1 - pf, x1 - pf, x1, [], false);
      for (let k = 0; k < 5; k++) arvore(r.entre(x0 + 16, x1 - 16), r.entre(z0 + 16, z1 - 16), Y, 1.25);
    }
}

// ---------------------------------------------------------------- feira livre (rua x = 0)
export function patioDaOficina() {
  vaga(37.3, 29.7, Math.PI / 2 + 0.12, 'moto', '#2f6fa8'); // moto no conserto, em cima da mancha de óleo
  const x = 33.1;
  const z = 26.3;
  const m = em(x, z);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) m.det.bloco(x + s * 0.53, Y + 0.62, z + q * 0.05, 0.05, 1.24, 0.05, '#7c5a34'); // cavalete de anúncio
  placa(
    {
      texto: 'MOTO E CARRO',
      sub: 'USADO, MAS HONESTO',
      fundo: '#f2c230',
      tinta: '#1b1c20',
      tintaSub: '#7a1f1a',
      estilo: 'mao',
    },
    x,
    Y + 0.42,
    z,
    1.12,
    0.78,
    Math.PI,
    true,
  );
  poeCaixa(x - 0.55, x + 0.55, z - 0.2, z + 0.2, 1.2).fina = true;
  const [X, Z] = aqui(36.5, 24.25);
  (K.pontos.vitrines ??= {}).usados = { x: X, z: Z, y: null, yaw: Math.PI / 2, gira: 0.75 };
  anotaBalcao('usados', 'USADOS DO NECO', [34.9, 26.35], [39.8, 30.1]);
}
/** Camiseta pendurada de frente para o corredor (plano z–y), vista dos dois lados. */
function cabide(m, x, y, z, hex, faixa) {
  const d = m.det;
  const q = (a, b, c, e, k) => {
    d.quad(a, b, c, e, k);
    d.quad(b, a, e, c, k, 0.85);
  };
  const p = (w, v, o = 0) => [x + o, y - v, z + w];
  q(p(-0.21, 0.62), p(0.21, 0.62), p(0.22, 0.08), p(-0.22, 0.08), hex);
  q(p(-0.22, 0.08), p(0.22, 0.08), p(0.08, 0), p(-0.08, 0), hex);
  for (const s of [-1, 1]) q(p(s * 0.21, 0.24), p(s * 0.33, 0.3), p(s * 0.38, 0.2), p(s * 0.21, 0.07), hex);
  if (faixa)
    for (const o of [-0.006, 0.006]) q(p(-0.13, 0.34, o), p(0.13, 0.34, o), p(0.13, 0.22, o), p(-0.13, 0.22, o), faixa);
  d.quad(p(-0.01, 0), p(0.01, 0), p(0.01, -0.12), p(-0.01, -0.12), '#8b8b90');
}
/** A banca do Promoção: camiseta no varal, pilha dobrada, boné enfileirado e placa que não fecha a conta. */
function camelo(m, xi, s, z, z1) {
  const C = [
    ['#e9e6de'],
    ['#22262b', '#f0b429'],
    ['#1d4a96', '#f1ede2'],
    ['#1c5a3c', '#f4ecd8'],
    ['#a3161c', '#f1ede6'],
    ['#e6e3db', '#17171a'],
    ['#5b2a7a', '#f1ede2'],
  ];
  C.forEach(([k, f], i) => cabide(m, xi - s * 0.02, 2.06, z + 0.36 + i * 0.5, k, f));
  for (let i = 0; i < 7; i++)
    cabide(m, xi + s * 2.0, 2.06, z + 0.36 + i * 0.5, C[(i * 3 + 1) % 7][0], C[(i * 3 + 1) % 7][1]);
  for (let i = 0; i < 8; i++)
    for (const o of [0.42, 0.84]) {
      const q = z + 0.42 + i * 0.4;
      let y = 0.72;
      for (let c = 0; c < 2 + ((i * 5 + (o > 0.6 ? 1 : 0)) % 3); c++, y += 0.055)
        m.det.caixa(
          xi + s * o - 0.15,
          y,
          q - 0.15,
          xi + s * o + 0.15,
          y + 0.05,
          q + 0.15,
          ['#e9e6de', '#1b1b20', '#1f5b7a', '#c0392b', '#d9b36b', '#2f6b57', '#8f8a80'][(i * 2 + c * 3) % 7],
        );
    }
  for (let i = 0; i < 9; i++) {
    const q = z + 0.4 + i * 0.36;
    const x = xi + s * 1.4;
    const k = ['#1d4a96', '#17181c', '#e4e1d9', '#8c1a1f'][i % 4];
    m.bolota(x, 0.76, q, 0.105, 0.1, 0.095, k, { det: 1, irreg: 0 });
    m.det.caixa(x - s * 0.1 - 0.08, 0.745, q - 0.075, x - s * 0.1 + 0.08, 0.76, q + 0.075, k);
  }
  placa(
    {
      texto: 'É ORIGINAL!',
      sub: 'DE R$ 50 POR R$ 49,90',
      fundo: '#fbf1dc',
      tinta: '#c0392b',
      tintaSub: '#22304f',
      estilo: 'mao',
    },
    xi - s * 0.05,
    0.12,
    (z + z1) / 2,
    2.3,
    0.5,
    (-s * Math.PI) / 2,
  );
  anotaBalcao('banca', 'BANCA DO PROMOÇÃO', [xi - s * 0.95, (z + z1) / 2], [s * 5.8, (z + z1) / 2]);
}
/** A Rua da Feira. Já escrita na medida do mundo: barraca não estica com a rua, ela chega mais perto do freguês. */
export function feira() {
  const FRUTA = [
    ['#f08a24', '#f4c543', '#6db33f'],
    ['#d8332f', '#8fbd5e', '#e9d3a4'],
    ['#f4d03f', '#7a3fa1', '#e67b58'],
    ['#6db33f', '#c03a2b', '#f08a24'],
  ];
  material(TX.FRUTA, FRUTA.flat());
  const LONA = [
    ['#d8433b', '#fbf1dc'],
    ['#2f86c4', '#fbf1dc'],
    ['#2f9a63', '#fbf1dc'],
    ['#e9a21f', '#fbf1dc'],
    ['#7a3fa0', '#fbf1dc'],
  ];
  let k = 0;
  for (let z = -40.5; z < 3.5; z += 4.9, k++)
    for (const s of [-1, 1]) {
      if (s > 0 && k === 4) continue; // vão para atravessar
      const m = em(s, z);
      const xi = s * 2.9;
      const xf = s * 5.05;
      const a = Math.min(xi, xf);
      const b = Math.max(xi, xf);
      const z1 = z + 3.7;
      const L2 = LONA[(k + (s > 0 ? 2 : 0)) % 5];
      for (const x of [a + 0.05, b - 0.05])
        for (const q of [z + 0.05, z1 - 0.05]) m.bloco(x, 1.2, q, 0.06, 2.4, 0.06, '#8b8b90');
      m.caixa(a + 0.1, 0.62, z + 0.1, b - 0.1, 0.72, z1 - 0.1, '#c98d52', { fundo: true });
      const za = z + 0.1;
      const zb = z1 - 0.1;
      m.quad([xi, 0.05, zb], [xi, 0.05, za], [xi, 0.7, za], [xi, 0.7, zb], L2[0], 0.85, 1);
      m.quad([xi, 0.05, za], [xi, 0.05, zb], [xi, 0.7, zb], [xi, 0.7, za], L2[0], 0.85, 1);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const q0 = z + (3.7 * i) / n;
        const q1 = z + (3.7 * (i + 1)) / n;
        const c = L2[i % 2];
        const mx = (a + b) / 2;
        const e = [a - 0.35, b + 0.35];
        m.quad([e[0], 2.25, q0], [e[0], 2.25, q1], [mx, 2.75, q1], [mx, 2.75, q0], c, 0.92, 1);
        m.quad([e[1], 2.25, q1], [e[1], 2.25, q0], [mx, 2.75, q0], [mx, 2.75, q1], c, 0.92, 1);
        m.quad([e[0], 2.24, q1], [e[0], 2.24, q0], [mx, 2.74, q0], [mx, 2.74, q1], c, 0.55);
        m.quad([e[1], 2.24, q0], [e[1], 2.24, q1], [mx, 2.74, q1], [mx, 2.74, q0], c, 0.55);
        m.det.quad([e[0], 2.05, q0], [e[0], 2.05, q1], [e[0], 2.25, q1], [e[0], 2.25, q0], c, 0.8);
        m.det.quad([e[1], 2.05, q1], [e[1], 2.05, q0], [e[1], 2.25, q0], [e[1], 2.25, q1], c, 0.8);
      }
      const F = FRUTA[(k * 2 + (s > 0 ? 1 : 0)) % 4];
      const roupa = k === 8 && s < 0;
      if (roupa) camelo(m, xi, s, z, z1);
      else
        for (let i = 0; i < 3; i++)
          for (const o of [0.55, 1.45]) {
            const q = z + 0.75 + i * 1.1;
            const x = xi + s * o;
            m.caixa(x - 0.38, 0.72, q - 0.42, x + 0.38, 0.86, q + 0.42, '#a9763f');
            m.bolota(x, 0.84, q, 0.37, 0.24, 0.41, F[(i + (o > 1 ? 1 : 0)) % 3], {
              irreg: 0.08,
              semente: q + o,
              det: 1,
            });
          }
      poeCaixa(a, b, z, z1, 0.75);
      if (k % 3 === 1 && !roupa)
        placa(
          {
            texto: ['BANANA R$ 5 A DÚZIA', 'PASTEL + CALDO R$ 12', 'MAMÃO DOCE 3 POR 10'][(k + (s > 0 ? 1 : 0)) % 3],
            fundo: '#fbf1dc',
            tinta: '#c0392b',
            estilo: 'mao',
          },
          xi - s * 0.02,
          1.62,
          (z + z1) / 2,
          1.9,
          0.42,
          (-s * Math.PI) / 2,
        );
      luz((a + b) / 2, 2.2, (z + z1) / 2, '#ffe0a8', 6, 0.8, 0.2);
    }
  for (const z of [7, -44])
    for (const s of [-1, 1]) {
      // cavaletes: carro não entra, moto passa no meio
      const m = em(s, z);
      for (const [p, q] of [
        [0.64, 3.9],
        [4.1, 7.35],
      ]) {
        const a = s > 0 ? p : -q;
        const b = s > 0 ? q : -p;
        for (let i = 0; i < 5; i++)
          m.bloco(a + ((b - a) * (i + 0.5)) / 5, 0.85, z, (b - a) / 5, 0.22, 0.06, i % 2 ? '#fbf1dc' : '#e0622f');
        for (const x of [a + 0.3, b - 0.3]) m.bloco(x, 0.45, z, 0.08, 0.9, 0.5, '#e0622f');
        poeCaixa(a, b, z - 0.12, z + 0.12, 1).fina = true;
      }
      for (const x of [8.7, 10.55]) {
        m.cil(s * x, Y, z, 0.13, 0.12, 0.72, 8, '#a8a196');
        m.cil(s * x, Y + 0.72, z, 0.12, 0.04, 0.09, 8, '#efc02f');
        poeCaixa(s * x - 0.13, s * x + 0.13, z - 0.13, z + 0.13, 1).fina = true;
      } // frade na calçada
    }
  const fl = { texto: 'FEIRA LIVRE', sub: 'CARRO NÃO PASSA', fundo: '#e9a21f', tinta: '#7a1f1a', borda: '#7a1f1a' };
  placa(fl, 2.7, 1.02, 7.1, 2.6, 0.85, 0, true);
  placa(fl, -2.7, 1.02, -44.1, 2.6, 0.85, 0, true);
  for (const z of [8.5, -3, -14.5, -27.5, -44.6]) {
    bandeirinhas([-7.9, 5.6, z], [7.9, 5.6, z + 1]);
    for (const x of [-7.9, 7.9]) {
      em(x, z).bloco(x, 2.9, z + (x > 0 ? 1 : 0), 0.1, 5.6, 0.1, '#7a573a');
      poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 1.1).fina = true;
    }
  }
}

// ---------------------------------------------------------------- campo de várzea (C1)
const mar = function mural(g, w, h) {
  g.fillStyle = '#ffd23f';
  g.beginPath();
  g.arc(w * 0.18, h * 0.5, h * 0.3, 0, 7);
  g.fill();
  ['#1d6fa5', '#2f9ac0', '#7fd0d8'].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.62 + i * 0.13) + Math.sin(x * 0.04 + i * 1.6) * h * 0.07);
    g.lineTo(w, h);
    g.fill();
  });
};
export function campo() {
  const { x0, x1, z0, z1 } = quadra('C1');
  const m = em(35, -15);
  const BR = '#efe6d3';
  const gx0 = x0 + 6;
  const gx1 = x1 - 6;
  const gz0 = z0 + 11;
  const gz1 = z1 - 7;
  const cz = (gz0 + gz1) / 2;
  const cx = (gx0 + gx1) / 2;
  const li = (a, b, c, d) => faixa(a, b, c, d, BR, 0.02);
  li(gx0, gx1, gz0, gz0 + 0.14);
  li(gx0, gx1, gz1 - 0.14, gz1);
  li(gx0, gx0 + 0.14, gz0, gz1);
  li(gx1 - 0.14, gx1, gz0, gz1);
  li(cx - 0.07, cx + 0.07, gz0, gz1);
  const dec = K.dec.em(cx, cz);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * 6.283;
    const b = ((k + 1) / 20) * 6.283;
    const p = (g, d) => [cx + Math.cos(g) * d, Y + 0.02, cz - Math.sin(g) * d];
    dec.quad(p(a, 4.6), p(b, 4.6), p(b, 4.46), p(a, 4.46), BR);
  }
  for (const [gx, s] of [
    [gx0, 1],
    [gx1, -1],
  ]) {
    li(Math.min(gx, gx + s * 6), Math.max(gx, gx + s * 6), cz - 6, cz - 5.86);
    li(Math.min(gx, gx + s * 6), Math.max(gx, gx + s * 6), cz + 5.86, cz + 6);
    li(gx + s * 6 - 0.07, gx + s * 6 + 0.07, cz - 6, cz + 6);
    for (const z of [cz - 2.4, cz + 2.4]) {
      m.bloco(gx, Y + 1.1, z, 0.12, 2.2, 0.12, '#f7f3ea');
      poeCaixa(gx - 0.1, gx + 0.1, z - 0.1, z + 0.1, 2.4).fina = true;
    }
    m.bloco(gx, Y + 2.2, cz, 0.12, 0.12, 4.92, '#f7f3ea');
    for (let k = 0; k <= 12; k++) {
      const z = cz - 2.4 + k * 0.4;
      fio([gx, Y + 2.2, z], [gx - s * 1.3, Y, z]);
    }
    for (let k = 1; k < 7; k++) {
      const t = k / 7;
      fio([gx - s * 1.3 * t, Y + 2.2 * (1 - t), cz - 2.4], [gx - s * 1.3 * t, Y + 2.2 * (1 - t), cz + 2.4]);
    }
  }
  m.caixa(x0 + 3, Y, z0 + 0.4, x1 - 3, 2.7, z0 + 0.7, '#e67a58', { ao: 0.8 });
  poeCaixa(x0 + 3, x1 - 3, z0 + 0.4, z0 + 0.7, 2.7);
  placa(
    { texto: 'UNIÃO DA VILA F.C.', fundo: '#e67a58', tinta: '#fff6df', sombra: '#8f3a22', desenho: mar },
    cx,
    0.4,
    z0 + 0.72,
    13,
    2.2,
    0,
  );
  placa(
    { texto: 'JOGA BONITO, RESPEITA O VIZINHO', fundo: '#3fa79f', tinta: '#ffffff' },
    cx - 16,
    0.9,
    z0 + 0.72,
    12,
    1,
    0,
  );
  placa({ texto: 'DOMINGO TEM CHURRASCO', fundo: '#e9b13b', tinta: '#7a1f1a' }, cx + 16, 0.9, z0 + 0.72, 12, 1, 0);
  for (let k = 0; k < 3; k++)
    m.caixa(
      cx - 10,
      Y + k * 0.42,
      z0 + 5.6 - k * 0.9,
      cx + 10,
      Y + 0.42 + k * 0.42,
      z0 + 6.5 - k * 0.9,
      k % 2 ? '#c9bfae' : '#d9d0c0',
    );
  poeCaixa(cx - 10, cx + 10, z0 + 3.8, z0 + 6.5, 1.5);
  for (const [x, z] of [
    [x0 + 2.5, z1 - 2.5],
    [x1 - 2.5, z1 - 2.5],
    [x0 + 2.5, z0 + 5],
    [x1 - 2.5, z0 + 5],
  ]) {
    m.cil(x, Y, z, 0.12, 0.09, 8, 6, '#9a9aa0');
    m.bloco(x, 8.2, z, 1.6, 0.5, 0.2, '#fff3c4');
    poeCaixa(x - 0.15, x + 0.15, z - 0.15, z + 0.15).fina = true;
    luz(x + (x < cx ? 5 : -5), 8, z + (z < cz ? 5 : -5), '#eaf2ff', 20, 1.1, 0, true);
    luz(x, 8.2, z, '#eaf2ff', 3, 0.1, 1.3);
  }
  for (let x = x0 + 8; x < x1 - 4; x += 9) arvore(x, z1 - 2, Y, 0.85, undefined, true);
}

// ---------------------------------------------------------------- praça e capela (B1)
export function praca() {
  const q = quadra('B1');
  const m = em(-35, -15);
  const cx = -35;
  const cz = -10;
  faixa(q.x0, q.x1, cz - 1.6, cz + 1.6, '#cbbfa9', 0.02);
  faixa(cx - 1.8, cx + 1.8, -26, q.z1, '#cbbfa9', 0.024);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283;
    const b = ((k + 1) / 16) * 6.283;
    K.dec
      .em(cx, cz)
      .tri(
        [cx, Y + 0.03, cz],
        [cx + Math.cos(a) * 6.5, Y + 0.03, cz - Math.sin(a) * 6.5],
        [cx + Math.cos(b) * 6.5, Y + 0.03, cz - Math.sin(b) * 6.5],
        k % 2 ? '#d8ccb6' : '#c4b698',
      );
  }
  // coreto
  m.cil(cx, Y, cz, 3, 2.9, 0.5, 8, '#e9dfcc', { topo: '#c98d52' });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * 6.283;
    m.bloco(cx + Math.sin(a) * 2.6, 2.1, cz + Math.cos(a) * 2.6, 0.14, 3, 0.14, '#ffffff');
  }
  m.cil(cx, 3.6, cz, 3.4, 0.2, 1.5, 8, '#c1603a', { f0: 0.9 });
  m.bolota(cx, 5.2, cz, 0.2, 0.25, 0.2, '#e9b13b', { det: 0 });
  poeCaixa(cx - 2.3, cx + 2.3, cz - 2.3, cz + 2.3, 4.5);
  luz(cx, 3.2, cz, '#ffd9a0', 10, 1, 0.3, true);
  // capela
  const f = new Fachada(m, cx - 5, cx + 5, -40, -27, 's', Y);
  m.caixa(cx - 5, Y, -40, cx + 5, 6.2, -27, '#fbf6ea', { ao: 0.85 });
  m.telhado(cx - 5.3, cx + 5.3, -40.2, -26.8, 6.2, 2.8, '#c1603a', 'z', '#fbf6ea');
  m.caixa(cx - 1.5, 6.2, -29.4, cx + 1.5, 11.4, -26.7, '#fbf6ea');
  m.cil(cx, 11.4, -28.05, 2.1, 0.05, 2.4, 4, '#2f86c4');
  m.bloco(cx, 14.4, -28.05, 0.12, 1.4, 0.12, '#e9b13b');
  m.bloco(cx, 14.6, -28.05, 0.7, 0.12, 0.12, '#e9b13b');
  f.porta(0, 2, 3, '#2f6b8a');
  for (const u of [-3.2, 3.2]) f.janela(u, 2.2, 0.9, 1.9, { moldura: '#2f86c4' });
  f.quad(-5, 5, 0, 0.6, 0.02, '#2f86c4');
  for (const u of [-5, 4.75]) f.quad(u, u + 0.25, 0, 6, 0.03, '#2f86c4');
  m.quad(
    [cx - 0.6, 8.6, -26.66],
    [cx + 0.6, 8.6, -26.66],
    [cx + 0.6, 10.2, -26.66],
    [cx - 0.6, 10.2, -26.66],
    '#54483e',
  );
  poeCaixa(cx - 5, cx + 5, -40, -26.7, 9);
  luz(cx, 4, -24, '#ffe2b0', 12, 1, 0);
  for (const [x, z] of [
    [-57, -36],
    [-57, -24],
    [-13, -36],
    [-13, -24],
    [-57, 4],
    [-13, 4],
    [-50, 8],
    [-20, 8],
    [-49, -18],
    [-21, -18],
  ])
    arvore(x, z, Y, r.entre(1.1, 1.5), undefined, true);
  for (const [x, z] of [
    [-43, -5],
    [-27, -5],
    [-43, -15],
    [-27, -15],
  ])
    banco(x, z, Y);
  for (const [x, z] of [
    [-45.5, -10],
    [-24.5, -10],
    [-35, 6],
    [-35, -21],
  ])
    lampiao(x, z, Y);
  lixeira(-41, -4, Y);
  lixeira(-29, -16, Y);
  // carrinho de milho
  m.caixa(-31.5, 0.5, 6.5, -29.9, 1.25, 7.6, '#e9b13b', { fundo: true, topo: '#d9d2c4' });
  for (const x of [-31.4, -30]) m.bloco(x, 1.75, 7.05, 0.05, 1.1, 0.05, '#8b8b90');
  m.cil(-30.7, 2.2, 7.05, 1.2, 0.06, 0.5, 8, '#d8433b');
  m.cil(-31.55, 0.42, 7.05, 0.32, 0.32, 0.06, 10, '#26242a', { eixo: 'x' });
  poeCaixa(-31.6, -29.8, 6.4, 7.7, 1.3);
  placa({ texto: 'MILHO VERDE', fundo: '#2f9a63', tinta: '#ffe45e' }, -30.7, 0.62, 7.63, 1.5, 0.45, 0);
  luz(-30.7, 2.1, 7.6, '#ffe0a8', 5, 0.8, 0.25);
}

// ---------------------------------------------------------------- orla
export function orla() {
  // mosaico próprio do calçadão: losangos de maracujá
  for (let x = -368; x < 370; x += 4)
    for (const [z, h] of [
      [99, '#5f9f8f'],
      [102, '#e0953a'],
      [104.4, '#5f9f8f'],
    ]) {
      if (x > 294 && x < 307) continue;
      const w = 1.5;
      const d = 0.8;
      const y = Y + 0.02;
      K.dec.em(x, z).quad([x, y, z + d], [x + w, y, z], [x, y, z - d], [x - w, y, z], h);
    }
  for (let x = -361; x <= 361; x += 19) if (Math.abs(x - 300) > 8) coqueiro(x + r.entre(-2, 2), 104.6, Y);
  for (let k = 0; k < 30; k++) {
    const x = r.entre(-360, 360);
    if (Math.abs(x - 300) > 8) coqueiro(x, r.entre(109, 113), undefined, 0.9);
  }
  // quiosques
  for (const [x, nome, c] of [
    [-60, 'COCO GELADO', '#2f9a63'],
    [78, 'QUIOSQUE DO MARÉ MANSA', '#1d6fa5'],
    [-124, 'PEIXE FRITO', '#d8622b'],
    [-232, 'BARRACA DO CANELA', '#b8322c'],
    [206, 'SOL E SAL', '#22304f'],
    [336, 'COCO DA GARÇA', '#1f7a6d'],
  ]) {
    const m = em(x, 103);
    const z = 104.4;
    m.caixa(x - 2, Y, z - 1.4, x + 2, 1.15, z + 1.4, c, { topo: '#f1e2c4' });
    m.caixa(x - 1.2, 1.15, z - 0.8, x + 1.2, 2.5, z + 0.8, '#fbf1dc');
    m.cil(x, 2.4, z, 3.3, 0.15, 1.6, 10, '#c9a25c', { f0: 0.75 });
    placa({ texto: nome, fundo: c, tinta: '#fff6df', acesa: 0.7 }, x, 0.35, z - 1.43, 3.4, 0.62, Math.PI);
    poeCaixa(x - 2, x + 2, z - 1.4, z + 1.4, 3);
    luz(x, 2.2, z - 1.8, '#ffd9a0', 9, 1, 0.3, true);
    for (const [a, b] of [
      [-3.6, 3.4],
      [0, 4.6],
      [3.6, 3.4],
    ])
      mesa(x + a, z + b, relevo(x + a, z + b), ['#f4c542', '#e0524d', '#4aa3df'][(a / 3.6 + 1) | 0]);
  }
  // guarda-sóis e esteiras
  const C = ['#e0524d', '#f4c542', '#2f86c4', '#5cb85c', '#f08c4a', '#d8647a'];
  for (let k = 0; k < 62; k++) {
    const x = -330 + k * 10.6 + r.entre(-2.5, 2.5);
    const z = r.entre(116, 129);
    if ((x > 24 && x < 44 && z < 122) || (x > -222 && x < -200 && z < 122) || Math.abs(x - 300) < 7) continue;
    const y = relevo(x, z);
    const c = C[k % 6];
    const s = r.chance(0.5) ? 1 : -1;
    guardaSol(x, z, y, c);
    poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1, y + 1.5).fina = true;
    em(x, z).quad(
      [x + s - 0.35, y + 0.04, z + 0.9],
      [x + s + 0.35, y + 0.04, z + 0.9],
      [x + s + 0.35, y + 0.04, z - 0.9],
      [x + s - 0.35, y + 0.04, z - 0.9],
      C[(k + 2) % 6],
    );
    if (r.chance(0.4)) {
      const D = em(x, z).det;
      D.bloco(x - s * 0.7, y + 0.18, z + 0.3, 0.42, 0.34, 0.3, '#e9e6df');
      D.bloco(x - s * 0.7, y + 0.38, z + 0.3, 0.44, 0.06, 0.32, '#2f86c4');
    }
  }
  // barcos na areia, rede de vôlei
  for (const [x, z, c, nome] of [
    [-20, 126, '#2f86c4', 'ESPERANÇA'],
    [-260, 124, '#2f9a63', 'BOA MARÉ'],
    [-268, 127, '#d8433b', 'TIA MARLI'],
  ]) {
    const m = em(x, z);
    const y = relevo(x, z);
    m.tronco(x, y + 0.05, z - 1.8, z + 2.4, 0.35, y + 0.95, z - 2.6, z + 3.6, 0.95, c, '#e9dfcc');
    m.caixa(x - 0.9, y + 0.8, z - 1.8, x + 0.9, y + 0.98, z + 2.6, '#e0524d');
    poeCaixa(x - 1, x + 1, z - 2.6, z + 3.6, y + 1.2);
    placa({ texto: nome, fundo: c, tinta: '#ffffff' }, x + 0.8, y + 0.42, z + 0.4, 1.8, 0.36, Math.PI / 2);
  }
  for (const x of [-80, 160]) {
    const m = em(x, 121);
    const y = relevo(x, 121);
    for (const z of [116.5, 125.5]) {
      m.bloco(x, y + 1.2, z, 0.1, 2.6, 0.1, '#e9b13b');
      poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1).fina = true;
    }
    for (let k = 0; k <= 4; k++) fio([x, y + 1.5 + k * 0.22, 116.5], [x, y + 1.5 + k * 0.22, 125.5]);
    for (let z = 116.5; z <= 125.5; z += 0.5) fio([x, y + 1.5, z], [x, y + 2.38, z]);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 12; k++)
      em(s * 372, 120).bolota(
        s * r.entre(369, 388),
        -1 + r.entre(0, 1.2),
        r.entre(104, 166),
        r.entre(3, 6),
        r.entre(2, 5),
        r.entre(3, 6),
        r.item(['#8d8478', '#7d766c', '#9b9184']),
        { semente: k, irreg: 0.25 },
      );
    poeCaixa(s > 0 ? 368 : -420, s > 0 ? 420 : -368, 97, 200).fina = true;
  }
  // letreiro da vila
  {
    const m = em(0, 98);
    for (const x of [-10.2, 10.2]) {
      m.bloco(x, 1.5, 104, 0.3, 2.9, 0.3, '#e67a58');
      poeCaixa(x - 0.2, x + 0.2, 103.8, 104.2).fina = true;
    }
    placa(
      { texto: 'VILA MARACUJÁ', fundo: '#e9b13b', tinta: '#7a1f4d', sombra: '#ffe9a8', borda: '#7a1f4d', acesa: 0.6 },
      0,
      1.2,
      104,
      9,
      1.7,
      Math.PI,
      true,
    );
    m.caixa(-4.6, Y, 103.9, 4.6, 1.2, 104.1, '#e67a58');
    poeCaixa(-4.6, 4.6, 103.85, 104.15, 3).fina = true;
  }
  for (let x = -352; x <= 352; x += 32) {
    if (Math.abs(x) > 14 && Math.abs(x - 300) > 5) banco(x + 7, 101, Y, 'x', '#5a9bd4');
    if (Math.abs(x) > 6) lixeira(x + 10, 98.4, Y, '#e9a21f');
  }
}

// ---------------------------------------------------------------- postes e fiação das ruas
export function postes() {
  const pista = (x, z) => [T.ASFALTO, T.VIELA, T.ESCADA, T.PARALELO, T.BECO, T.DEGRAU].includes(tipoEm(x, z));
  const atrapalha = (x, z) =>
    [-0.9, 0, 0.9].some(
      (d) =>
        (pista(x + d, z) && !(tipoEm(x + d, z) === T.VIELA && !pista(x + d, z - 1))) ||
        (pista(x, z + d) && tipoEm(x, z + d) === T.ASFALTO && Math.abs(d) < 0.3),
    );
  const ajusta = ([x, z], ex) => {
    for (let k = 0; k < 24; k++) {
      const d = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      const q = ex ? [x + d, z] : [x, z + d];
      if (!atrapalha(...q)) return q;
    }
    return null;
  };
  /** ao = 1: linha corre em x. lado = para onde sai o braço da lâmpada. */
  const linha = (pts, ao, lado) => {
    let ant = null;
    for (const par of pts) {
      const q = ajusta(par, ao);
      if (!q) continue;
      const [x, z] = q;
      const y = relevo(x, z);
      poste(x, z, y, ao ? 0 : lado, ao ? lado : 0);
      if (ant)
        for (const [o, h] of [
          [-0.8, 7.6],
          [0, 7.65],
          [0.8, 7.6],
          [0.1, 6.2],
          [0.12, 5.9],
          [0.1, 6.0],
        ])
          catenaria(
            [ant[0] + (ao ? 0 : o), ant[2] + h, ant[1] + (ao ? o : 0)],
            [x + (ao ? 0 : o), y + h, z + (ao ? o : 0)],
            h > 7 ? 0.5 : 0.9,
          );
      ant = [x, z, y];
    }
  };
  const faz = (a, b, p) => {
    const l = [];
    for (let u = a; u <= b; u += p) l.push(u);
    return l;
  };
  linha(
    faz(-336, 206, 26).map((x) => [x, 25.6]),
    1,
    -1,
  );
  linha(
    faz(-336, 206, 26).map((x) => [x, 82.6]),
    1,
    1,
  );
  linha(
    faz(-336, 206, 26).map((x) => [x, -55.4]),
    1,
    1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [-64.6, z]),
    0,
    -1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [75.4, z]),
    0,
    -1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [-209.6, z]),
    0,
    -1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [-290.6, z]),
    0,
    1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [145.6, z]),
    0,
    -1,
  );
  linha(
    faz(-142, 140, 24).map((x) => [x, -98.7]),
    1,
    1,
  );
  linha(
    faz(-142, 140, 24).map((x) => [x, -138.7]),
    1,
    1,
  );
  // gatos de luz do morro
  for (let k = 0; k < 110; k++) {
    const x = r.entre(-138, 138);
    const z = r.item([-95, -135]) + 3.6;
    const x2 = x + r.entre(-9, 9);
    const z2 = z + r.entre(6, 22);
    const y = relevo(x, z);
    const y2 = relevo(x2, z2, T.MORRO);
    catenaria([x, y + r.entre(5, 7), z], [x2, y2 + r.entre(5.4, 8), z2], r.entre(0.3, 1));
  }
}

// ---------------------------------------------------------------- carros e motos parados, buraco avisado, mesas do bar, caixas eletrônicos
export function miudezas() {
  const CORES = ['#c0392b', '#e9e6df', '#2f5f8a', '#3a3a42', '#7f8a3a', '#d9a441', '#8a8f96'];
  const H = Math.PI / 2;
  for (const [x, z, yaw, t] of [
    [-100, 16.2, -H, 'hatch'],
    [-88, 16.2, -H, 'seda'],
    [112, 16.2, -H, 'picape'],
    [92, 23.8, H, 'hatch'],
    [-120, 23.8, H, 'seda'],
    [-66.2, 40, 0, 'hatch'],
    [-66.2, 66, 0, 'picape'],
    [-3.8, 36, Math.PI, 'seda'],
    [-3.8, 52, Math.PI, 'hatch'],
    [3.8, 66, 0, 'hatch'],
    [66.2, -36, Math.PI, 'seda'],
    [-73.8, -30, Math.PI, 'hatch'],
    [-73.8, 32, Math.PI, 'hatch'],
    [-230, 16.2, -H, 'picape'],
    [-268, 23.8, H, 'hatch'],
    [-311, 16.2, -H, 'hatch'],
    [-326, 23.8, H, 'seda'],
    [-166, 16.2, -H, 'hatch'],
    [-218.8, 62, Math.PI, 'seda'],
    [-281.2, 60, 0, 'picape'],
    [-218.8, -22, Math.PI, 'hatch'],
    [163, 16.2, -H, 'suv'],
    [211, 60, Math.PI, 'suv'],
    [281.2, 44, Math.PI, 'seda'],
    [288.8, 66, 0, 'suv'],
    [232, 83.9 + 1.2, -H, 'suv'],
    [264, 85.1, -H, 'seda'],
  ])
    vaga(x, z, yaw, t, r.item(CORES));
  for (const [x, z, c] of [
    [43.5, 26.4, '#2f5f8a'],
    [45, 26.4, '#c0392b'],
    [-98, 81.4, '#3a3a42'],
    [-118, 81.4, '#c0392b'],
    [8, 82, '#d9a441'],
  ])
    vaga(x, z, r.entre(-0.3, 0.3), 'moto', c);
  for (const b of BURACOS)
    if (b.avisado) {
      // do jeito brasileiro: cadeira e galho fincados no buraco
      const m = em(b.x, b.z);
      m.cil(b.x, -0.1, b.z, 0.04, 0.03, 1.5, 5, '#7a573a');
      m.bolota(b.x, 1.5, b.z, 0.45, 0.4, 0.45, '#5ca148', { det: 1 });
      m.bloco(b.x + 0.35, 0.4, b.z, 0.42, 0.05, 0.42, '#f7f3ea');
      m.bloco(b.x + 0.54, 0.66, b.z, 0.05, 0.5, 0.42, '#f7f3ea');
      for (const [i, j] of [
        [0.17, -0.17],
        [0.53, -0.17],
        [0.17, 0.17],
        [0.53, 0.17],
      ])
        m.bloco(b.x + i, 0.2, b.z + j, 0.05, 0.4, 0.05, '#e6e0d2');
      poeCaixa(b.x - 0.1, b.x + 0.6, b.z - 0.25, b.z + 0.25, 1.2).fina = true;
    }
  for (const [x, z] of [
    [-110, 81.4],
    [-101, 81.4],
    [-105.5, 82],
  ])
    mesa(x, z, Y, '#f4c542');
  for (const [x, z] of [
    [-56, 82.6],
    [28, 82.6],
    [118, 82.6],
    [-96, 25.6],
    [58, 25.6],
    [-318, 25.4],
    [-236, 82.4],
    [168, 26],
  ])
    sacos(x, z, Y, 4);
  // caixas eletrônicos: banco inventado
  K.pontos.caixas = [];
  for (const [x, z, yaw] of [
    [-61, 27.7, Math.PI],
    [119.5, 80.3, 0],
    [-179, 53.4, 0],
    [172.4, 27.7, Math.PI],
    [-300, 27.7, Math.PI],
    [68 - 6.4, 11.6, 0],
  ]) {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const m = em(x, z);
    const zf = z + c * 0.36;
    m.caixa(x - 0.5, Y, z - 0.34, x + 0.5, Y + 2.2, z + 0.34, '#22304f');
    m.quad(
      ...(c > 0
        ? [
            [x - 0.34, Y + 1.05, zf],
            [x + 0.34, Y + 1.05, zf],
            [x + 0.34, Y + 1.6, zf],
            [x - 0.34, Y + 1.6, zf],
          ]
        : [
            [x + 0.34, Y + 1.05, zf],
            [x - 0.34, Y + 1.05, zf],
            [x - 0.34, Y + 1.6, zf],
            [x + 0.34, Y + 1.6, zf],
          ]),
      '#e9f4ff',
    );
    m.bloco(x, Y + 0.92, z + c * 0.4, 0.7, 0.05, 0.2, '#8f9399');
    placa(
      { texto: 'SAQUE DA VILA', fundo: '#e9a21f', tinta: '#22304f', acesa: 0.9 },
      x,
      Y + 1.78,
      z + c * 0.35,
      0.96,
      0.32,
      yaw,
    );
    poeCaixa(x - 0.5, x + 0.5, z - 0.34, z + 0.34, Y + 2.2).fina = true;
    luz(x, Y + 1.7, z + c * 1, '#cfe4ff', 5, 0.9, 0.2);
    const [X, Z] = aqui(x, z);
    K.pontos.caixas.push({ x: X + s, z: Z + c * 0.95, yaw: yaw + Math.PI });
  }
}
