// Lugares da Represa do Tucano: mirante, marina, prainha, passarela, Boia Bar, trilha do poço, ilhas e o condomínio Pedra Verde.
// Tudo na medida do MUNDO. Nome, marca e placa são inventados; o desenho do bar também é próprio.
import {
  K,
  r,
  em,
  luz,
  placa,
  bandeirinhas,
  arvore,
  arvoreLonge,
  arbusto,
  coqueiro,
  palmeira,
  banco,
  lixeira,
  lampiao,
  vaga,
  cercaViva,
  muro,
  poste,
  poeCaixa,
  VIDRO,
  Y,
} from './pecas.js';
import { mansao } from './predios.js';
import { TX, material, LAMPADA, VITRINE } from './texturas.js';
import * as R from './represa.js';

const { sin, cos, abs, min, max, hypot, floor, round, PI } = Math;
const { REP, BAR, DEQUES, PEDRA_VERDE, terra } = R;
const TABUA = ['#a0713f', '#93663a', '#ab7c48', '#8f6338'];
const PALHA = ['#c2a269', '#ad8d57', '#93774a'];
const CORDA = '#cdb98e';
const OURO = '#d9a93a';
const BRANCO = '#f4f1ea';
const AGUA = REP.nivel;
/** Cores que acendem à noite. */
const LAMPA = '#fff0c9';
const ROSA = '#ff7fb8';
const TURQUESA = '#49e0d0';
const ROXO = '#9a7bff';
material(TX.MADEIRA, TABUA, '#7d5a34', '#8a6238');
material(TX.PALHA, PALHA, '#7d6138');
material(LAMPADA, LAMPA);
material(VITRINE, ROSA, TURQUESA, ROXO);
/** Onde fica gente, barco e balcão: quem usa é o jogo rodando. */
const P = (K.pontos.represa = { balcao: [], mesa: [], danca: [], sol: [], vip: [], praia: [], barcos: [] });

// ---------------------------------------------------------------- peças
/** Vara reta entre dois pontos: corda, corrimão, mão-francesa. */
function tubo(m, a, b, q, hex, n = 4) {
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
function deque(d, tabua = 0.9) {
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
function corda(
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
function palhoca(x0, x1, z0, z1, y, h, { beiral = 1, camadas = 3, postes = [], piso = 0, forca = 1.1 } = {}) {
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
function varalDeLuz(a, b, q = 0.6, passo = 1.1) {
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
const garrafa = (m, x, y, z, hex) => {
  m.cil(x, y, z, 0.04, 0.04, 0.19, 5, hex, { topo: hex });
  m.cil(x, y + 0.19, z, 0.016, 0.014, 0.1, 4, hex);
};
const copo = (m, x, y, z, hex) => {
  m.cil(x, y, z, 0.03, 0.042, 0.13, 6, hex, { topo: '#fbf6ea' });
  m.bloco(x + 0.02, y + 0.17, z, 0.012, 0.12, 0.012, r.item(['#e0524d', '#ffffff', '#59d0c2']));
};
/** Sofá de costas para `costas` ('n','s','l','o'), com almofada colorida. */
function sofa(x, z, L, costas, y, hex = BRANCO, almofada = ROSA) {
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
function mesaBaixa(x, z, y, cheia = true) {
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
function mesaDePalha(x, z, y, cadeiras = 4) {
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
function espreguicadeira(x, z, y, s, toalha) {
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
function rosca(x, z, y, q, g, A, B, n = 12) {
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
function tucano(x, z, y) {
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

// ---------------------------------------------------------------- mirante
function mirante() {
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

// ---------------------------------------------------------------- marina
/** Cabeço de amarrar barco. */
const cabeco = (x, z, y) => {
  const m = em(x, z).det;
  m.cil(x, y, z, 0.09, 0.07, 0.3, 7, '#2f3a40');
  m.bloco(x, y + 0.27, z, 0.34, 0.07, 0.1, '#2f3a40');
};
function marina() {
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
    [545, -7.2, PI, 'jet', '#f08a24'],
    [547.4, -7.2, PI, 'jet', '#2f9a8f'],
    [549.8, -7.2, PI, 'jet', '#c2457e'],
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
function prainha() {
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

// ---------------------------------------------------------------- largo, passarela e o bar que boia
function passarela() {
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
function bar() {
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
    m.bloco(x0 + 1.4, 0.6, z, 0.3, 1.2, 0.3, '#e0524d');
    for (let k = 0; k < 6; k++)
      m.bloco(x0 + 1.4, 1.05, z + s * (0.42 + k * 0.72), 0.09, 0.13, 0.72, k % 2 ? BRANCO : '#e0524d');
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
