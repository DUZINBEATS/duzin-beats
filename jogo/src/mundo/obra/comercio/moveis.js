// Móveis de loja em 3D: balcão, mesa, cadeira, arara de roupa, poltrona de barbeiro.
import { K, poeCaixa, escurece } from '../pecas.js';
import { M } from './paineis.js';

const { min, max, round, floor } = Math;

const MODULO = 3.4; // largura-alvo de um módulo, em metros

// ---------------------------------------------------------------- a loja por dentro
export const sf = (f, u0, u1, o0, o1, topo, base = -99) => {
  const a = f.p(u0, 0, o0);
  const b = f.p(u1, 0, o1);
  const c = poeCaixa(min(a[0], b[0]), max(a[0], b[0]), min(a[2], b[2]), max(a[2], b[2]), topo, base);
  return c;
};
export const cil = (f, u, v, o, r0, r1, h, l, c, op, m = f.d) => {
  const p = f.p(u, v, o);
  m.cil(p[0], p[1], p[2], r0, r1, h, l, c, op);
};
export const bola = (f, u, v, o, a, b, c, hex, op) => {
  const p = f.p(u, v, o);
  const s = f.dir === 's' || f.dir === 'n';
  f.d.bolota(p[0], p[1], p[2], s ? a : c, b, s ? c : a, hex, op);
};
export const pinta = (f, nome, u0, u1, v0, v1, o, op = {}) =>
  K.mercadoria.naFachada(
    f,
    { desenho: M[nome], fundo: '#000', n: 0, px: round((u1 - u0) * 132), acesa: 0.55, ...op },
    u0,
    u1,
    v0,
    v1,
    o,
  );
/** Forra a parede do fundo com módulos: lista = [nome, opções, peso]. Módulo repetido não gasta atlas. */
export function forra(f, a, b, h, lista, o) {
  const T = lista.reduce((s, l) => s + (l[2] ?? 1), 0);
  const L = b - a;
  let u = a;
  for (const [nome, op, peso = 1] of lista) {
    const w = (L * peso) / T;
    const n = max(1, round(w / MODULO));
    for (let i = 0; i < n; i++)
      pinta(f, nome, u + (w * i) / n, u + (w * (i + 1)) / n, 0, h, o, { n: 1 + (i % 2), ...op });
    u += w;
  }
}
/** Balcão com tampo, frente pintada de madeira ou azulejo, e vidro com doce em cima se pedir. */
export function balcao(
  f,
  a,
  b,
  { cor = '#8a5a34', topo = '#e6e0d2', o = -1.75, fundo = 0.5, alto = 0.98, vidro = 0 } = {},
) {
  f.caixa(a, b, 0, alto - 0.04, o - fundo, o, cor);
  f.caixa(a - 0.04, b + 0.04, alto - 0.04, alto, o - fundo - 0.03, o + 0.06, topo);
  f.quad(a, b, 0, 0.1, o + 0.005, escurece(cor, 0.45));
  for (let u = a + 0.5; u < b - 0.2; u += 0.5)
    f.quad(u - 0.008, u + 0.008, 0.1, alto - 0.05, o + 0.006, escurece(cor, 0.6), 1, 1, f.d);
  sf(f, a, b, o - fundo, o, f.y + alto + vidro);
  if (vidro) {
    const v0 = alto;
    const v1 = alto + vidro;
    for (let u = a + 0.16; u < b - 0.1; u += 0.27) {
      const t = floor(((u * 7.3) % 5) + 5) % 5;
      const c = ['#7a3f1c', '#f3dfb4', '#c0392b', '#e9b13b', '#f6efe0'][t];
      cil(f, u, v0 + 0.02, o - 0.24, 0.1, 0.09, 0.07, 10, c, { topo: t === 2 ? '#fff3ee' : claro10(c) });
      if (vidro > 0.3)
        bola(f, u + 0.05, v0 + 0.25, o - 0.24, 0.075, 0.045, 0.06, ['#c98238', '#e0a552', '#8f5a2a'][t % 3], {
          det: 1,
          irreg: 0.05,
        });
    }
    if (vidro > 0.3) f.caixa(a + 0.02, b - 0.02, v0 + 0.19, v0 + 0.205, o - fundo + 0.04, o - 0.06, '#dfe9ec', {}, f.d);
    for (const u of [a + 0.01, b - 0.03]) f.caixa(u, u + 0.02, v0, v1, o - fundo + 0.02, o - 0.02, '#c9ccd1', {}, f.d);
    f.caixa(a, b, v1, v1 + 0.02, o - fundo + 0.02, o - 0.02, '#dfe9ec', {}, f.d);
    f.caixa(a, b, v0, v0 + 0.02, o - 0.05, o - 0.02, '#c9ccd1', {}, f.d);
  }
}
const claro10 = (c) => {
  const n = parseInt(c.slice(1), 16);
  const m = (v) => round(v + (255 - v) * 0.25);
  return '#' + ((1 << 24) | (m(n >> 16) << 16) | (m((n >> 8) & 255) << 8) | m(n & 255)).toString(16).slice(1);
};
export const banqueta = (f, u, o, c = '#c0392b') => {
  cil(f, u, 0, o, 0.17, 0.15, 0.03, 10, '#5b6066');
  cil(f, u, 0.03, o, 0.025, 0.025, 0.66, 6, '#c9ccd1', { tampas: false });
  cil(f, u, 0.69, o, 0.17, 0.17, 0.07, 12, c);
};
export const cadeira = (f, u, o, c, olha = 1) => {
  f.caixa(u - 0.22, u + 0.22, 0.42, 0.47, o - 0.22, o + 0.22, c, {}, f.d);
  f.caixa(u - 0.22, u + 0.22, 0.52, 0.92, o - olha * 0.22 - 0.02, o - olha * 0.22 + 0.02, c, {}, f.d);
  for (const a of [-0.19, 0.16])
    for (const b of [-0.19, 0.16]) f.caixa(u + a, u + a + 0.03, 0, 0.42, o + b, o + b + 0.03, '#8b8f94', {}, f.d);
};
export function mesinha(f, u, o, c, tampo = '#f3ead8') {
  cil(f, u, 0, o, 0.22, 0.2, 0.03, 10, '#5b6066');
  cil(f, u, 0.03, o, 0.03, 0.03, 0.7, 6, '#8b8f94', { tampas: false });
  f.caixa(u - 0.36, u + 0.36, 0.73, 0.77, o - 0.36, o + 0.36, tampo, {}, f.d);
  cadeira(f, u, o - 0.62, c, 1);
  cadeira(f, u, o + 0.62, c, -1);
  sf(f, u - 0.36, u + 0.36, o - 0.36, o + 0.36, f.y + 0.8);
}
export const pneu = (f, u, v, o, c = '#26252b') => {
  const p = f.p(u, v, o);
  const e = f.dir === 's' || f.dir === 'n' ? 'z' : 'x';
  f.d.cil(p[0] - (e === 'x' ? 0.06 : 0), p[1], p[2] - (e === 'z' ? 0.06 : 0), 0.3, 0.3, 0.12, 18, c, {
    eixo: e,
    topo: '#1b1b20',
  });
};
export const poltrona = (f, u, o) => {
  cil(f, u, 0, o, 0.26, 0.22, 0.05, 14, '#c9ccd1');
  cil(f, u, 0.05, o, 0.05, 0.05, 0.36, 8, '#c9ccd1', { tampas: false });
  f.caixa(u - 0.26, u + 0.26, 0.41, 0.54, o - 0.24, o + 0.26, '#7a1f1a', {}, f.d);
  f.caixa(u - 0.24, u + 0.24, 0.54, 1.16, o + 0.2, o + 0.32, '#7a1f1a', {}, f.d);
  f.caixa(u - 0.13, u + 0.13, 1.18, 1.36, o + 0.23, o + 0.31, '#7a1f1a', {}, f.d);
  for (const s of [-1, 1])
    f.caixa(u + s * 0.3 - 0.035, u + s * 0.3 + 0.035, 0.66, 0.72, o - 0.2, o + 0.24, '#26252c', {}, f.d);
  f.caixa(u - 0.2, u + 0.2, 0.12, 0.16, o - 0.5, o - 0.34, '#c9ccd1', {}, f.d);
  sf(f, u - 0.3, u + 0.3, o - 0.3, o + 0.32, f.y + 1.1);
};
export function arara(f, u, o) {
  for (const s of [-0.62, 0.62]) {
    f.caixa(u + s - 0.015, u + s + 0.015, 0, 1.45, o - 0.015, o + 0.015, '#4a4d52', {}, f.d);
    f.caixa(u + s - 0.015, u + s + 0.015, 0, 0.03, o - 0.24, o + 0.24, '#4a4d52', {}, f.d);
  }
  f.caixa(u - 0.62, u + 0.62, 1.43, 1.46, o - 0.012, o + 0.012, '#c9ccd1', {}, f.d);
  const C = ['#1b1b20', '#f3f0e8', '#22304f', '#c0392b', '#2f6b57', '#d9b36b', '#5b2a7a', '#8f8a80'];
  for (let k = 0; k < 11; k++)
    f.caixa(
      u - 0.54 + k * 0.105,
      u - 0.5 + k * 0.105,
      0.72,
      1.39,
      o - 0.23,
      o + 0.23,
      C[(k * 3 + floor(u * 5)) & 7],
      {},
      f.d,
    );
  sf(f, u - 0.64, u + 0.64, o - 0.22, o + 0.22, f.y + 1.4);
}
