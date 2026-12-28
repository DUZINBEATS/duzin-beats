// A feira livre: barracas, cabides, camelô e lona. Já nasce na medida do mundo.
import { TX, material } from '../../../grafico/texturas.js';
import { Y, em, placa, luz, bandeirinhas, poeCaixa } from '../pecas.js';
import { anotaBalcao } from '../comercio/comercio.js';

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
