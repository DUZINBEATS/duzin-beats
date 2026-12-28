// O campo de várzea e a praça com capela, coreto e carrinho de milho.
import { Fachada } from '../../../grafico/malha.js';
import { K, r, Y, em, placa, luz, faixa, fio, arvore, banco, lixeira, lampiao, poeCaixa } from '../pecas.js';
import { quadra } from '../../mapa/planta.js';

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
