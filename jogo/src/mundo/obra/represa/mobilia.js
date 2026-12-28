// Peças da represa: deque, corda, palhoça, boia, mesa de palha, sofá, tucano. O que se repete em mais de um lugar.
import { K, r, em, luz, poeCaixa } from '../pecas.js';
import { TX, material, LAMPADA, VITRINE } from '../../../grafico/texturas.js';
import * as R from '../../mapa/represa.js';

const { REP } = R;
const { sin, cos, abs, min, max, hypot, floor, round, PI } = Math;

export const TABUA = ['#a0713f', '#93663a', '#ab7c48', '#8f6338'];
const PALHA = ['#c2a269', '#ad8d57', '#93774a'];
export const CORDA = '#cdb98e';
export const OURO = '#d9a93a';
export const BRANCO = '#f4f1ea';
export const AGUA = REP.nivel;
/** Cores que acendem à noite. */
export const LAMPA = '#fff0c9';
export const ROSA = '#ff7fb8';
export const TURQUESA = '#49e0d0';
export const ROXO = '#9a7bff';
material(TX.MADEIRA, TABUA, '#7d5a34', '#8a6238');
material(TX.PALHA, PALHA, '#7d6138');
material(LAMPADA, LAMPA);
material(VITRINE, ROSA, TURQUESA, ROXO);
/** Onde fica gente, barco e balcão: quem usa é o jogo rodando. */
export const P = (K.pontos.represa = { balcao: [], mesa: [], danca: [], sol: [], vip: [], praia: [], barcos: [] });

// ---------------------------------------------------------------- peças
/** Vara reta entre dois pontos: corda, corrimão, mão-francesa. */
export function tubo(m, a, b, q, hex, n = 4) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l = hypot(dx, dy, dz) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const uz = dz / l;
  let px = -uz;
  let pz = ux;
  const k = hypot(px, pz);
  if (k < 0.01) {
    px = 1;
    pz = 0;
  } else {
    px /= k;
    pz /= k;
  }
  const qx = uy * pz;
  const qy = uz * px - ux * pz;
  const qz = -uy * px;
  const V = (c, g) => [
    c[0] + (px * cos(g) + qx * sin(g)) * q,
    c[1] + qy * sin(g) * q,
    c[2] + (pz * cos(g) + qz * sin(g)) * q,
  ];
  for (let i = 0; i < n; i++) {
    const g = (i / n) * 2 * PI + PI / n;
    const h = ((i + 1) / n) * 2 * PI + PI / n;
    m.quad(V(a, g), V(a, h), V(b, h), V(b, g), hex);
  }
}
/** Deque de tábua, com tambor azul boiando na beira ou estaca fincada no fundo. */
export function deque(d, tabua = 0.9) {
  const { x0, x1, z0, z1, y } = d;
  const y1 = d.y1 ?? y;
  const noZ = z1 - z0 >= x1 - x0;
  const H = (z) => y + ((y1 - y) * (z - z0)) / (z1 - z0);
  const A = noZ ? z0 : x0;
  const B = noZ ? z1 : x1;
  const n = max(1, round((B - A) / tabua));
  const e = 0.34;
  for (let k = 0; k < n; k++) {
    const a = A + ((B - A) * k) / n;
    const b = A + ((B - A) * (k + 1)) / n;
    const hex = TABUA[floor(r() * 4)];
    const f = r.entre(0.9, 1.06);
    noZ
      ? em((x0 + x1) / 2, (a + b) / 2).quad([x0, H(b), b], [x1, H(b), b], [x1, H(a), a], [x0, H(a), a], hex, f)
      : em((a + b) / 2, (z0 + z1) / 2).quad([a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0], hex, f);
  }
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const S = '#7d5a34';
  const q = (p, u) =>
    m.quad(
      [p[0], H(p[1]) - e, p[1]],
      [u[0], H(u[1]) - e, u[1]],
      [u[0], H(u[1]), u[1]],
      [p[0], H(p[1]), p[1]],
      S,
      0.6,
      0.9,
    );
  q([x0, z1], [x1, z1]);
  q([x1, z0], [x0, z0]);
  q([x1, z1], [x1, z0]);
  q([x0, z0], [x0, z1]);
  const beira = (a, b, passo, faz) => {
    const k = max(1, round((b - a) / passo));
    for (let i = 0; i < k; i++) faz(a + ((b - a) * (i + 0.5)) / k);
  };
  if (d.boia) {
    beira(z0, z1, 3.2, (z) => {
      for (const x of [x0 + 0.2, x1 - 0.2])
        em(x, z).det.cil(x, H(z) - 0.56, z - 0.55, 0.3, 0.3, 1.1, 8, '#2f6fa8', { eixo: 'z' });
    });
    if (x1 - x0 > 6)
      beira(x0, x1, 3.2, (x) => {
        for (const z of [z0 + 0.2, z1 - 0.2])
          em(x, z).det.cil(x - 0.55, y - 0.56, z, 0.3, 0.3, 1.1, 8, '#2f6fa8', { eixo: 'x' });
      });
  } else if (y < 1)
    beira(A, B, 4, (t) => {
      for (const s of [0.15, 0.85]) {
        const x = noZ ? x0 + (x1 - x0) * s : t;
        const z = noZ ? t : z0 + (z1 - z0) * s;
        em(x, z).det.cil(x, -3.6, z, 0.12, 0.12, H(z) + 3.55, 6, '#7d5a34', { tampas: false });
      }
    });
  const N = max(1, floor((B - A) / 13));
  for (let k = 0; k < N; k++) {
    const a = A + ((B - A) * k) / N;
    const b = A + ((B - A) * (k + 1)) / N;
    noZ ? poeCaixa(x0, x1, a, b, min(H(a), H(b)), -4) : poeCaixa(a, b, z0, z1, y, -4);
  } // parede para barco e para quem nada
}
/** Guarda-corpo de corda. L = [x, z] em linha reta um do outro; y pode ser função de z. */
export function corda(
  L,
  y,
  { h = 0.95, passo = 2.6, hex = '#8a6238', linha = CORDA, fios = [0.93, 0.5], q = 0.06, bate = true } = {},
) {
  const H = typeof y === 'function' ? y : () => y;
  for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i - 1];
    const [bx, bz] = L[i];
    const n = max(1, round(hypot(bx - ax, bz - az) / passo));
    const p = (k) => {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      return [x, H(z), z];
    };
    for (let k = 0; k <= n; k++) {
      const a = p(k);
      const m = em(a[0], a[2]);
      if (k < n || i === L.length - 1) m.cil(a[0], a[1], a[2], q, q * 0.85, h, 5, hex);
      if (k === n) break;
      const b = p(k + 1);
      for (const f of fios) {
        const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h * f - 0.09, (a[2] + b[2]) / 2];
        tubo(m.det, [a[0], a[1] + h * f, a[2]], c, 0.02, linha, 3);
        tubo(m.det, c, [b[0], b[1] + h * f, b[2]], 0.02, linha, 3);
      }
    }
    if (bate)
      poeCaixa(
        min(ax, bx) - 0.06,
        max(ax, bx) + 0.06,
        min(az, bz) - 0.06,
        max(az, bz) + 0.06,
        max(H(az), H(bz)) + h + 0.1,
        min(H(az), H(bz)) - 0.4,
      ).fina = true;
  }
}
/** Telhado de palha de quatro águas, em camadas, com franja. y = altura do beiral, h = quanto sobe. */
export function palhoca(x0, x1, z0, z1, y, h, { beiral = 1, camadas = 3, postes = [], piso = 0, forca = 1.1 } = {}) {
  const X0 = x0 - beiral;
  const X1 = x1 + beiral;
  const Z0 = z0 - beiral;
  const Z1 = z1 + beiral;
  const meio = min(X1 - X0, Z1 - Z0) / 2;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const m = em(cx, cz);
  const anel = (t, fora, sobe) => {
    const q = t * meio - fora;
    const v = y + h * t + sobe;
    return [
      [X0 + q, v, Z1 - q],
      [X1 - q, v, Z1 - q],
      [X1 - q, v, Z0 + q],
      [X0 + q, v, Z0 + q],
    ];
  };
  for (let k = 0; k < camadas; k++) {
    const a = anel(k / camadas, 0.12, 0);
    const b = anel(min(1, (k + 1) / camadas + (k + 1 < camadas ? 0.03 : 0)), 0, 0);
    const c = anel(k / camadas, 0.02, -0.2);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      m.quad(a[i], a[j], b[j], b[i], PALHA[(k + i) % 2], 0.82, 1.06);
      m.quad(c[i], c[j], a[j], a[i], PALHA[2], 0.55, 0.85);
    }
  }
  const a = anel(0, 0.1, -0.03);
  const b = anel(1, 0, -0.12);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad(a[j], a[i], b[i], b[j], '#7d6138', 0.62, 0.42);
  }
  const c = anel(0, 0.1, -0.16);
  for (let i = 0; i < 4; i++) {
    const p = c[i];
    const q = c[(i + 1) % 4];
    const n = round(hypot(q[0] - p[0], q[2] - p[2]) / 0.34);
    const V = (t, d) => [p[0] + (q[0] - p[0]) * t, p[1] - d, p[2] + (q[2] - p[2]) * t];
    for (let k = 0; k < n; k++) {
      const A = V(k / n, 0);
      const B = V((k + 1) / n, 0);
      const C = V((k + r.entre(0.3, 0.7)) / n, r.entre(0.12, 0.3));
      const hex = PALHA[k % 3];
      m.det.tri(C, B, A, hex, 0.9);
      m.det.tri(C, A, B, hex, 0.6);
    }
  }
  for (const [px, pz] of postes) {
    m.cil(px, piso, pz, 0.16, 0.12, y - piso + 0.4, 7, '#8a6238', { tampas: false });
    poeCaixa(px - 0.15, px + 0.15, pz - 0.15, pz + 0.15, y).fina = true;
  }
  if (forca) {
    m.det.bolota(cx, y - 0.1, cz, 0.3, 0.24, 0.3, LAMPA, { det: 1, irreg: 0.05 });
    luz(cx, y - 0.2, cz, '#ffcf8a', max(8, meio * 2.1), forca, 0.7);
  }
}
/** Fio de lâmpadas entre dois pontos. */
export function varalDeLuz(a, b, q = 0.6, passo = 1.1) {
  const L = hypot(b[0] - a[0], b[2] - a[2]);
  const n = max(3, round(L / passo));
  const V = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - q * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let k = 0; k < n; k++) {
    const p = V(k / n);
    const u = V((k + 1) / n);
    K.fios.push([...p, ...u]);
    if (k) {
      em(p[0], p[2]).det.bloco(p[0], p[1] - 0.09, p[2], 0.07, 0.1, 0.07, LAMPA);
    }
  }
  const c = V(0.5);
  luz(c[0], c[1], c[2], '#ffdca0', max(6, L * 0.42), 0.55, 0.15, true);
}
export const garrafa = (m, x, y, z, hex) => {
  m.cil(x, y, z, 0.04, 0.04, 0.19, 5, hex, { topo: hex });
  m.cil(x, y + 0.19, z, 0.016, 0.014, 0.1, 4, hex);
};
export const copo = (m, x, y, z, hex) => {
  m.cil(x, y, z, 0.03, 0.042, 0.13, 6, hex, { topo: '#fbf6ea' });
  m.bloco(x + 0.02, y + 0.17, z, 0.012, 0.12, 0.012, r.item(['#e0524d', '#ffffff', '#59d0c2']));
};
/** Sofá de costas para `costas` ('n','s','l','o'), com almofada colorida. */
export function sofa(x, z, L, costas, y, hex = BRANCO, almofada = ROSA) {
  const m = em(x, z);
  const noX = costas === 'n' || costas === 's';
  const s = costas === 'n' || costas === 'o' ? -1 : 1;
  const B = (u, v, o, su, sv, so, c) =>
    noX
      ? m.bloco(x + u, y + v, z + o * s, su, sv, so, c, { ao: 0.8 })
      : m.bloco(x + o * s, y + v, z + u, so, sv, su, c, { ao: 0.8 });
  B(0, 0.23, 0, L, 0.42, 0.86, hex);
  B(0, 0.58, 0.34, L, 0.44, 0.24, hex);
  for (const e of [-1, 1]) B(e * (L / 2 - 0.1), 0.36, -0.04, 0.2, 0.66, 0.86, hex);
  for (let u = -L / 2 + 0.55; u < L / 2 - 0.3; u += 0.95) {
    const c = [noX ? x + u : x + 0.17 * s, y + 0.6, noX ? z + 0.17 * s : z + u];
    m.det.bolota(...c, noX ? 0.2 : 0.09, 0.17, noX ? 0.09 : 0.2, r.item([almofada, '#59d0c2', '#e8b73b']), {
      det: 1,
      irreg: 0.04,
    });
  }
  noX
    ? poeCaixa(x - L / 2, x + L / 2, z - 0.45, z + 0.45, y + 0.8)
    : poeCaixa(x - 0.45, x + 0.45, z - L / 2, z + L / 2, y + 0.8);
}
/** Mesa baixa com o balde do combo. */
export function mesaBaixa(x, z, y, cheia = true) {
  const m = em(x, z);
  const D = m.det;
  m.bloco(x, y + 0.4, z, 1, 0.06, 0.62, '#f7f3ea');
  for (const a of [-0.42, 0.42]) for (const b of [-0.24, 0.24]) D.bloco(x + a, y + 0.19, z + b, 0.04, 0.38, 0.04, OURO);
  poeCaixa(x - 0.5, x + 0.5, z - 0.31, z + 0.31, y + 0.45);
  if (!cheia) return;
  D.cil(x, y + 0.43, z, 0.12, 0.15, 0.2, 9, '#c9ccd1', { topo: '#dff3fa' });
  garrafa(D, x - 0.05, y + 0.5, z + 0.02, '#2f7a3a');
  garrafa(D, x + 0.06, y + 0.5, z - 0.03, '#e8c25a');
  D.bloco(x + 0.06, y + 0.86, z - 0.03, 0.03, 0.14, 0.03, LAMPA);
  for (const [a, b] of [
    [-0.34, 0.12],
    [0.33, 0.14],
    [0.3, -0.16],
    [-0.3, -0.15],
  ])
    copo(D, x + a, y + 0.43, z + b, r.item(['#f08cb0', '#f0a05a', '#9be0c8']));
}
/** Mesa de quatro com sombreiro de palha. */
export function mesaDePalha(x, z, y, cadeiras = 4) {
  const m = em(x, z);
  const D = m.det;
  m.cil(x, y, z, 0.05, 0.05, 2.45, 6, '#8a6238', { tampas: false });
  m.cil(x, y + 0.72, z, 0.5, 0.5, 0.05, 12, '#ab7c48');
  poeCaixa(x - 0.42, x + 0.42, z - 0.42, z + 0.42, y + 0.8);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI;
    const b = ((i + 1) / 9) * 2 * PI;
    const p = (g, q, v) => [x + sin(g) * q, y + v, z + cos(g) * q];
    m.tri([x, y + 2.75, z], p(a, 1.45, 2.05), p(b, 1.45, 2.05), PALHA[i % 2], 1.05, 0.85);
    m.tri([x, y + 2.7, z], p(b, 1.45, 2.03), p(a, 1.45, 2.03), '#7d6138', 0.6);
    D.tri(p((a + b) / 2, 1.5, 1.86), p(b, 1.46, 2.05), p(a, 1.46, 2.05), PALHA[2], 0.85);
  }
  for (let k = 0; k < cadeiras; k++) {
    const a = (k / cadeiras) * 2 * PI + 0.6;
    const cx = x + sin(a) * 0.98;
    const cz = z + cos(a) * 0.98;
    const nx = abs(sin(a)) > abs(cos(a));
    D.bloco(cx, y + 0.44, cz, 0.42, 0.05, 0.42, BRANCO);
    D.bloco(
      cx + (nx ? Math.sign(sin(a)) * 0.2 : 0),
      y + 0.72,
      cz + (nx ? 0 : Math.sign(cos(a)) * 0.2),
      nx ? 0.04 : 0.42,
      0.42,
      nx ? 0.42 : 0.04,
      BRANCO,
    );
    for (const u of [-0.17, 0.17])
      for (const v of [-0.17, 0.17]) D.bloco(cx + u, y + 0.22, cz + v, 0.03, 0.42, 0.03, '#8a6238');
    P.mesa.push({ x: cx, y, z: cz, yaw: Math.atan2(x - cx, z - cz) });
  }
  for (const g of [0.4, 2.4, 4.2])
    copo(D, x + sin(g) * 0.3, y + 0.77, z + cos(g) * 0.3, r.item(['#f08cb0', '#f0a05a', '#9be0c8', '#f4d95a']));
}
/** Espreguiçadeira com a cabeceira para o norte (s = 1) ou para o sul (s = -1). */
export function espreguicadeira(x, z, y, s, toalha) {
  const m = em(x, z).det;
  const q = (z0, y0, z1, y1, hex, o) => {
    const a = z + z0 * s;
    const b = z + z1 * s;
    const L = 0.33 - o * 0.4;
    const A = [x - L, y + y0 + o, a];
    const B = [x + L, y + y0 + o, a];
    const C = [x + L, y + y1 + o, b];
    const E = [x - L, y + y1 + o, b];
    s > 0 ? m.quad(A, B, C, E, hex) : m.quad(B, A, E, C, hex);
  };
  m.bloco(x, y + 0.27, z + 0.3 * s, 0.66, 0.08, 1.3, BRANCO);
  q(-0.32, 0.31, -0.95, 0.78, BRANCO, 0);
  {
    const a = z - 0.32 * s;
    const b = z - 0.95 * s;
    const A = [x - 0.33, y + 0.23, a];
    const B = [x + 0.33, y + 0.23, a];
    const C = [x + 0.33, y + 0.72, b];
    const E = [x - 0.33, y + 0.72, b];
    s > 0 ? m.quad(B, A, E, C, BRANCO, 0.7) : m.quad(A, B, C, E, BRANCO, 0.7);
  }
  for (const a of [-0.28, 0.28])
    for (const b of [-0.25, 0.85]) m.bloco(x + a, y + 0.12, z + b * s, 0.05, 0.24, 0.05, '#c9ccd1');
  if (toalha) {
    q(0.85, 0.31, -0.3, 0.31, toalha, 0.02);
    q(-0.32, 0.31, -0.8, 0.67, toalha, 0.02);
  }
  poeCaixa(x - 0.33, x + 0.33, z - 0.95, z + 0.95, y + 0.45);
  P.sol.push({ x, y, z, yaw: s > 0 ? 0 : PI });
}
/** Boia de piscina em rosca, de duas cores. */
export function rosca(x, z, y, q, g, A, B, n = 12) {
  const m = em(x, z).det;
  const V = (i, j) => {
    const a = (i / n) * 2 * PI;
    const b = (j / 6) * 2 * PI;
    const d = q + cos(b) * g;
    return [x + sin(a) * d, y + sin(b) * g, z + cos(a) * d];
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 6; j++) m.quad(V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1), i % 4 < 2 ? A : B, 0.92);
}
/** O tucano da entrada: 2,4 m de cimento pintado, olhando para o sul. */
export function tucano(x, z, y) {
  const m = em(x, z);
  const k = '#26252b';
  const b = (dx, dy, dz, rx, ry, rz, hex, det = 2) =>
    m.bolota(x + dx, y + dy, z + dz, rx, ry, rz, hex, { det, irreg: 0, sombra: 0.25 });
  m.cil(x, y - 0.4, z, 1.25, 1.1, 1, 12, '#b39468');
  m.cil(x - 1.1, y + 0.75, z, 0.17, 0.15, 2.2, 8, '#8a6238', { eixo: 'x' });
  poeCaixa(x - 1.1, x + 1.1, z - 1.1, z + 1.1, y + 3);
  b(0, 1.75, -0.1, 0.55, 0.8, 0.62, k);
  b(0, 2.1, 0.28, 0.4, 0.5, 0.36, '#f7f3ea');
  b(0, 2.6, 0.08, 0.38, 0.38, 0.42, k);
  b(0, 2.52, 0.24, 0.31, 0.3, 0.32, '#f7f3ea');
  m.bloco(x, y + 1.15, z - 0.85, 0.34, 0.1, 1.2, k);
  for (const e of [-1, 1]) {
    b(e * 0.27, 2.68, 0.28, 0.14, 0.14, 0.13, '#2f86c4', 1);
    b(e * 0.36, 2.69, 0.33, 0.06, 0.07, 0.06, '#16151a', 1);
    b(e * 0.5, 1.72, -0.15, 0.13, 0.62, 0.45, '#1d1c22', 1);
    for (const u of [-0.07, 0.05]) m.det.bloco(x + e * 0.2 + u, y + 0.95, z + 0.13, 0.07, 0.13, 0.22, '#5b7fa0');
  }
  b(0, 2.62, 0.72, 0.16, 0.25, 0.5, '#f0891f');
  b(0, 2.52, 1.12, 0.13, 0.21, 0.42, '#f0a02a');
  b(0, 2.36, 1.46, 0.09, 0.14, 0.2, '#1d1c22', 1);
  m.det.bloco(x, y + 2.5, z + 0.95, 0.27, 0.02, 0.95, '#a5401a');
}

// ---------------------------------------------------------------- marina
/** Cabeço de amarrar barco. */
export const cabeco = (x, z, y) => {
  const m = em(x, z).det;
  m.cil(x, y, z, 0.09, 0.07, 0.3, 7, '#2f3a40');
  m.bloco(x, y + 0.27, z, 0.34, 0.07, 0.1, '#2f3a40');
};
