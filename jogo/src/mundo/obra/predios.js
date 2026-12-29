// Casas, lojas, prédios e mansões. Cada função recebe o lote (x0,x1,z0,z1) e para onde a frente olha.
import { Fachada } from '../../grafico/malha.js';
import { tapa } from '../../grafico/horizonte.js';
import { comercio, balcaoDaLoja, FUNDO } from './comercio/comercio.js';
import {
  K,
  r,
  Y,
  em,
  placa,
  luz,
  laje,
  mureta,
  vaso,
  arCond,
  poeCaixa,
  escurece,
  TINTAS,
  CHIQUES,
  TELHA,
  VIDRO,
  FERRO,
  VERDES,
  palmeira,
  arbusto,
  vaga,
} from './pecas.js';

const PORTAS = ['#7b4a2e', '#2f6b8a', '#5b7f3b', '#8a6440', '#f0ead9'];
/** Relógio de luz, interfone, cano: as miudezas que toda parede de rua tem. */
function tralha(f, L) {
  const u = L - 0.35;
  f.caixa(-u - 0.17, -u + 0.17, 1.15, 1.6, 0.02, 0.16, '#b9bcc0', {}, f.d);
  f.quad(-u - 0.1, -u + 0.1, 1.3, 1.5, 0.17, '#35505f', 1, 1, f.d);
  f.quad(-u - 0.025, -u + 0.025, 1.6, 3, 0.04, '#8f9399', 1, 1, f.d);
  if (r.chance(0.5)) f.quad(u + 0.14, u + 0.24, 0, 3, 0.05, '#dfe1e2', 0.8, 1, f.d);
}

function casa(
  x0,
  x1,
  z0,
  z1,
  dir,
  { laterais = [], andares = r.chance(0.45) ? 2 : 1, tinta = r.item(TINTAS), recado, fina = false } = {},
) {
  poeCaixa(x0, x1, z0, z1, 3.2 * andares + Y + 1);
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const recuo = !fina && andares === 1 && r.chance(0.5) ? 2.3 : 0;
  const muro = new Fachada(m, x0, x1, z0, z1, dir, Y);
  if (recuo) {
    if (dir === 's') z1 -= recuo;
    if (dir === 'n') z0 += recuo;
    if (dir === 'l') x1 -= recuo;
    if (dir === 'o') x0 += recuo;
  }
  const h = 3.0 * andares;
  const f = new Fachada(m, x0, x1, z0, z1, dir, Y);
  const L = f.larg / 2;
  const barra = escurece(tinta, 0.55);
  const lado = r.chance(0.5) ? 1 : -1;
  m.caixa(x0, Y, z0, x1, Y + h, z1, tinta, { ao: 0.8 });
  f.quad(-L, L, 0, 0.55, 0.02, barra);
  tralha(f, L);
  if (recuo) {
    const w = muro.larg / 2;
    const mc = r.item(['#f2e8d5', tinta, '#d9cdb8']);
    const g = lado * (w - 1.7);
    const pt = r.item([FERRO, '#7b3f2f', '#2f6b57']);
    muro.caixa(-w, g - 1.3, 0, 1.55, -0.18, 0, mc);
    muro.caixa(g + 1.3, w, 0, 1.55, -0.18, 0, mc);
    for (const [a, b] of [
      [-w, g - 1.3],
      [g + 1.3, w],
    ])
      if (b - a > 0.3) muro.caixa(a, b, 1.55, 1.63, -0.22, 0.04, '#d9d2c4', {}, muro.d);
    muro.quad(g - 1.3, g + 1.3, 0, 1.75, -0.08, pt, 0.8, 1);
    for (let k = -5; k <= 5; k++)
      muro.quad(g + k * 0.24 - 0.02, g + k * 0.24 + 0.02, 0.05, 1.7, -0.05, '#c9c4ba', 1, 1, muro.d);
    if (r.chance(0.7)) {
      const q = muro.p(-lado * (w - 1.4), 0, -1.1);
      m.cil(q[0], Y, q[2], 0.09, 0.07, 1.6, 5, '#7c5a3c', { tampas: false });
      m.bolota(q[0], Y + 2.1, q[2], 0.95, 0.8, 0.95, r.item([...VERDES, '#d0567f']), { semente: q[0] });
    }
  }
  const up = lado * (L - 1.1);
  f.porta(up, 0.95, 2.1, r.item(PORTAS));
  f.caixa(up - 0.09, up + 0.09, 2.3, 2.5, 0.02, 0.18, '#fff3c4', {}, f.d);
  if (r.chance(0.5)) {
    const q = f.p(up, 2.4, 0.9);
    luz(q[0], q[1], q[2], '#ffd09a', 5, 0.7, 0.28);
  }
  f.janela(-lado * L * 0.35, 1.05, 1.3, 1.1, { grade: true });
  if (L > 3.8) f.janela(lado * (L - 3), 1.05, 1.0, 1.1, { grade: true });
  if (!recuo && r.chance(0.5)) {
    const q = f.p(up - lado * 0.85, 0, 0.35);
    vaso(m, q[0], Y, q[2]);
  }
  if (andares === 2) {
    f.quad(-L, L, 2.95, 3.1, 0.03, '#f3ead8');
    f.janela(-L * 0.45, 4.0, 1.2, 1.2);
    f.janela(L * 0.45, 4.0, 1.2, 1.2);
    if (r.chance(0.5)) {
      f.caixa(-L * 0.9, L * 0.9, 2.98, 3.1, 0, 0.9, '#d9d2c4');
      f.caixa(-L * 0.9, L * 0.9, 3.85, 3.92, 0.82, 0.9, FERRO);
      for (let u = -L * 0.88; u < L * 0.9; u += 0.3) f.quad(u, u + 0.04, 3.1, 3.88, 0.86, FERRO, 1, 1, f.d);
    } else if (r.chance(0.5)) arCond(f, 0, 4.2);
  }
  if (recado) K.placas.naFachada(f, recado, -lado * L * 0.35 - 0.7, -lado * L * 0.35 + 0.7, 0.32, 0.92, 0.09);
  for (const d of laterais) {
    const s = new Fachada(m, x0, x1, z0, z1, d, Y);
    const w = s.larg / 2;
    s.quad(-w, w, 0, 0.55, 0.02, barra);
    for (let a = 0; a < andares; a++)
      for (const u of [-w * 0.5, w * 0.4]) s.janela(u, 1.05 + a * 3, 1.1, 1.05, { grade: a === 0 });
  }
  if (r.chance(0.62)) {
    const e = 0.35;
    const s = dir === 's' || dir === 'n';
    m.telhado(
      s ? x0 - 0.05 : x0 - e,
      s ? x1 + 0.05 : x1 + e,
      s ? z0 - e : z0 - 0.05,
      s ? z1 + e : z1 + 0.05,
      Y + h,
      1.5,
      r.item(TELHA),
      s ? 'x' : 'z',
      tinta,
    );
  } else laje(m, x0, x1, z0, z1, Y + h);
}

/** Vitrine de loja chique: vidro inteiro e manequim. */
export function vitrine(f, u0, u1, h, hex = '#f7e8cc') {
  f.quad(u0, u1, 0.25, h, 0.03, hex, 0.8, 1.1);
  f.caixa(u0 - 0.06, u1 + 0.06, 0, 0.25, 0, 0.1, '#2b2a33');
  for (let u = u0 + 0.6; u < u1 - 0.3; u += 1.3) {
    const k = r.item(['#c2457e', '#2f5f8a', '#22304f', '#e9b13b', '#1f7a6d']);
    f.quad(u - 0.24, u + 0.24, 0.95, 1.6, 0.05, k);
    f.quad(u - 0.15, u + 0.15, 0.3, 0.95, 0.05, '#26252c');
    f.quad(u - 0.09, u + 0.09, 1.66, 1.88, 0.05, '#d9a074');
  }
  for (const u of [u0, u1]) f.caixa(u - 0.04, u + 0.04, 0.2, h, 0.02, 0.1, '#2b2a33', {}, f.d);
}

/** Loja de rua: térreo aberto com balcão e letreiro; em cima, moradia. */
export function loja(
  x0,
  x1,
  z0,
  z1,
  dir,
  {
    nome,
    sub,
    fundo,
    tinta: tl = '#ffffff',
    tintaSub,
    sombra,
    parede = r.item(TINTAS),
    toldo,
    laterais = [],
    andares = 2,
    brilho = '#ffdca8',
    chique = false,
    tipo = 'mercado',
  },
) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const h = 3.7 + 2.9 * (andares - 1);
  const f = new Fachada(m, x0, x1, z0, z1, dir, Y);
  const L = f.larg / 2;
  const n = L > 5 ? 2 : 1;
  const W = Math.min(L - 0.2, 4.6);
  const topo = 3.3 + 3 * (andares - 1) + 1;
  if (chique) {
    poeCaixa(x0, x1, z0, z1, topo);
    m.caixa(x0, Y, z0, x1, Y + h, z1, parede, { ao: 0.82 });
    for (let k = 0; k < n; k++) {
      const a = -L + 0.4 + ((2 * L - 0.8) * k) / n + 0.12;
      const b = -L + 0.4 + ((2 * L - 0.8) * (k + 1)) / n - 0.12;
      vitrine(f, a, b, 2.5);
    }
    balcaoDaLoja(f, tipo, nome, 0, 1.2, 0.45);
  } else {
    // térreo aberto: paredes sem a frente de baixo, fundo sólido e o andar de cima apoiado no teto da loja
    const a = -L + 0.45;
    const V = 2.55;
    const F = (d) => (d === dir ? f : new Fachada(m, x0, x1, z0, z1, d, Y));
    for (const d of ['s', 'n', 'l', 'o']) {
      const g = F(d);
      const w = g.larg / 2;
      g.quad(-w, w, d === dir ? V : 0, h, 0, parede, d === dir ? 0.92 : 0.82, 1);
    }
    m.quad([x0, Y + h, z1], [x1, Y + h, z1], [x1, Y + h, z0], [x0, Y + h, z0], parede);
    for (const [p, q] of [
      [-L, a],
      [-a, L],
    ])
      f.quad(p, q, 0, V, 0, parede, 0.82, 0.95);
    f.caixa(a, -a, V - 0.05, V + 0.17, 0, 0.16, '#8f9399');
    for (const u of [a, -a]) f.caixa(u - 0.04, u + 0.04, 0, V, -0.06, 0.03, '#8f9399', {}, f.d);
    tapa(x0, Y, z0, x1, Y + h, z1); // aberta na frente, mas a vista para na parede do fundo
    poeCaixa(x0, x1, z0, z1, topo, Y + V + 0.17);
    poeCaixa(
      dir === 'o' ? x0 + FUNDO : x0,
      dir === 'l' ? x1 - FUNDO : x1,
      dir === 'n' ? z0 + FUNDO : z0,
      dir === 's' ? z1 - FUNDO : z1,
      topo,
    );
    comercio(m, f, a, -a, V, tipo, brilho, nome);
  }
  K.placas.naFachada(f, { texto: nome, sub, fundo, tinta: tl, tintaSub, sombra, borda: tl }, -W, W, 2.82, 3.72, 0.12);
  f.caixa(-W, W, 2.8, 3.74, 0, 0.1, escurece(fundo, 0.7));
  {
    const q = f.p(0, 2.6, 1.8);
    luz(q[0], q[1], q[2], brilho, 9, 1.05, 0);
  }
  if (toldo) f.toldo(-L + 0.2, L - 0.2, 2.8, 1.5, toldo[0], toldo[1]);
  for (let a = 1; a < andares; a++) {
    const v = 4.75 + (a - 1) * 2.9;
    const q = Math.max(2, Math.round(L / 1.9));
    for (let k = 0; k < q; k++) {
      const u = -L + (2 * L * (k + 0.5)) / q;
      f.janela(u, v, 1.2, 1.15);
      if (r.chance(0.25)) arCond(f, u + 1.15, v + 0.2);
    }
  }
  for (const d of laterais) {
    const s = new Fachada(m, x0, x1, z0, z1, d, Y);
    const w = s.larg / 2;
    for (let a = 1; a < andares; a++) for (const u of [-w * 0.5, w * 0.45]) s.janela(u, 4.75 + (a - 1) * 2.9, 1.1, 1.1);
    s.quad(-w, w, 0, 0.9, 0.02, escurece(parede, 0.55));
  }
  laje(m, x0, x1, z0, z1, Y + h);
  return f;
}

export function predio(
  x0,
  x1,
  z0,
  z1,
  dir,
  {
    andares = 4,
    laterais = [],
    parede = r.item(['#f1e6d2', '#e9d3b0', '#cfe0e3', '#f0cdb4', '#d9e2c9']),
    viva = r.item(['#e67a58', '#3fa79f', '#5a9bd4', '#e9b13b']),
    nome,
    pe = 3.4,
  } = {},
) {
  const h = pe + 2.9 * (andares - 1);
  poeCaixa(x0, x1, z0, z1, h + 2);
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const f = new Fachada(m, x0, x1, z0, z1, dir, Y);
  const L = f.larg / 2;
  m.caixa(x0, Y, z0, x1, Y + h, z1, parede, { ao: 0.85 });
  f.quad(-L, L, 0, 1.1, 0.02, viva);
  f.porta(0, 1.8, 2.3, '#35505f');
  f.caixa(-1.4, 1.4, 2.42, 2.52, 0, 1.1, '#d9d2c4');
  {
    const q = f.p(0, 2.3, 1);
    luz(q[0], q[1], q[2], '#ffe2b8', 7, 0.8, 0.3);
  }
  for (const u of [-L * 0.62, L * 0.62]) f.janela(u, 1.35, 1.7, 1.2, { grade: true });
  if (nome) K.placas.naFachada(f, { texto: nome, fundo: viva, tinta: '#ffffff' }, -2.4, 2.4, 2.55, 3.15, 0.08);
  const q = Math.max(2, Math.round((2 * L) / 3.3));
  for (let a = 1; a < andares; a++)
    for (let k = 0; k < q; k++) {
      const u = -L + (2 * L * (k + 0.5)) / q;
      const v = pe + (a - 1) * 2.9;
      if (k % 2 === 0) {
        f.quad(u - 0.95, u + 0.95, v + 0.05, v + 2.2, 0.05, VIDRO, 0.8, 1.25);
        f.quad(u - 0.03, u + 0.03, v + 0.05, v + 2.2, 0.07, '#ece4d4', 1, 1, f.d);
        f.caixa(u - 1.25, u + 1.25, v - 0.08, v + 0.06, 0, 1.0, '#ece4d4');
        f.caixa(u - 1.25, u + 1.25, v + 0.06, v + 0.85, 0.92, 1.0, viva);
        if (r.chance(0.4)) {
          const p = f.p(u + 0.8, 0, 0.6);
          vaso(m, p[0], Y + v + 0.06, p[2]);
        }
      } else {
        f.janela(u, v + 0.8, 1.3, 1.15);
        if (r.chance(0.6)) arCond(f, u, v + 0.1);
      }
    }
  for (const d of ['s', 'n', 'l', 'o'])
    if (d !== dir) {
      const s = new Fachada(m, x0, x1, z0, z1, d, Y);
      const w = s.larg / 2;
      for (let a = laterais.includes(d) ? 0 : 1; a < andares; a++)
        for (const u of [-w * 0.5, w * 0.5]) {
          s.quad(u - 0.5, u + 0.5, 1.2 + a * 2.9, 2.3 + a * 2.9, 0.04, VIDRO, 0.8, 1.25);
          if (r.chance(0.2)) arCond(s, u + 0.95, 1.4 + a * 2.9);
        }
    }
  laje(m, x0, x1, z0, z1, Y + h);
  m.caixa(x0 + 2, Y + h, z0 + 2, x0 + 4.6, Y + h + 2.2, z0 + 4.6, parede);
}

/** Torre de rico: lâmina de vidro e varanda, térreo recuado, cobertura. */
export function torre(x0, x1, z0, z1, dir, { andares = 13, parede = '#f4f1ea', viva = '#8b8f92', nome } = {}) {
  const pe = 4.6;
  const h = pe + 3 * (andares - 1);
  poeCaixa(x0, x1, z0, z1, h + 3);
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const f = new Fachada(m, x0, x1, z0, z1, dir, Y);
  const L = f.larg / 2;
  m.caixa(x0, Y, z0, x1, Y + h, z1, parede, { ao: 0.9 });
  vitrine(f, -L + 0.8, -1.8, 3.4, '#ffe2b0');
  vitrine(f, 1.8, L - 0.8, 3.4, '#ffe2b0');
  f.quad(-1.3, 1.3, 0, 3.2, 0.05, VIDRO, 0.8, 1.4);
  f.caixa(-3.4, 3.4, 3.5, 3.8, 0, 3, viva, { topo: '#d9d4ca' });
  for (const u of [-3, 3]) f.caixa(u - 0.12, u + 0.12, 0, 3.5, 2.5, 2.74, viva);
  if (nome) K.placas.naFachada(f, { texto: nome, fundo: viva, tinta: '#ffffff' }, -3, 3, 3.86, 4.5, 0.08);
  {
    const q = f.p(0, 3.2, 1.8);
    luz(q[0], q[1], q[2], '#ffe9c8', 10, 1, 0.3);
  }
  for (const d of ['s', 'n', 'l', 'o']) {
    const s = new Fachada(m, x0, x1, z0, z1, d, Y);
    const w = s.larg / 2;
    const frente = d === dir || (dir === 's' ? d === 'n' : d === 's');
    const n = Math.max(2, Math.round((2 * w) / 3.6));
    for (let a = 1; a < andares; a++)
      for (let k = 0; k < n; k++) {
        const u = -w + (2 * w * (k + 0.5)) / n;
        const v = pe + (a - 1) * 3;
        const g = (2 * w) / n / 2 - 0.18;
        s.quad(u - g, u + g, v + 0.35, v + 2.6, 0.04, VIDRO, 0.8, 1.3);
        if (frente && k % 2 === (n > 3 ? 1 : 0)) {
          s.caixa(u - g, u + g, v + 0.1, v + 0.24, 0, 1.5, parede);
          s.quad(u - g, u + g, v + 0.24, v + 1.15, 1.46, '#8fb8c4', 0.9, 1.1);
          s.quad(u + g, u - g, v + 0.24, v + 1.15, 1.44, '#8fb8c4', 0.6, 0.7);
        }
      }
    for (let a = 1; a <= andares; a += 1) s.quad(-w, w, pe + (a - 1) * 3 - 0.06, pe + (a - 1) * 3 + 0.1, 0.05, viva);
  }
  mureta(m, x0, x1, z0, z1, Y + h, 1, parede);
  m.caixa(x0 + 2.5, Y + h, z0 + 2.5, x1 - 2.5, Y + h + 2.8, z1 - 2.5, viva);
}

/** Sobrado de bairro bom: garagem embaixo, sacada de vidro, planta na frente. */
export function sobrado(
  x0,
  x1,
  z0,
  z1,
  dir,
  { laterais = [], parede = r.item(CHIQUES), viva = r.item(['#7a573a', '#8b8f92', '#c9b897', '#a0713f']) } = {},
) {
  poeCaixa(x0, x1, z0, z1, 7.6);
  const g = new Fachada(em((x0 + x1) / 2, (z0 + z1) / 2), x0, x1, z0, z1, dir, Y);
  const m = g.m;
  const W = g.larg / 2;
  const rec = 3;
  if (dir === 's') z1 -= rec;
  if (dir === 'n') z0 += rec;
  if (dir === 'l') x1 -= rec;
  if (dir === 'o') x0 += rec;
  const f = new Fachada(m, x0, x1, z0, z1, dir, Y);
  const L = f.larg / 2;
  const s = r.chance(0.5) ? 1 : -1;
  const h = 6.4;
  m.caixa(x0, Y, z0, x1, Y + h, z1, parede, { ao: 0.88 });
  mureta(m, x0, x1, z0, z1, Y + h, 0.7, parede);
  f.quad(s * L * 0.1, s * (L - 0.4), 0, 2.4, 0.05, '#b9bcc0', 0.8, 1.05);
  if (s < 0) f.quad(-L + 0.4, -L * 0.1, 0, 2.4, 0.05, '#b9bcc0', 0.8, 1.05); // portão da garagem
  f.porta(-s * (L - 1.2), 1.1, 2.4, viva);
  f.caixa(-L, L, 2.9, 3.15, 0, 1.6, '#e6dfd2');
  f.quad(-L + 0.2, L - 0.2, 3.15, 4.1, 1.55, '#8fb8c4', 0.9, 1.1);
  f.quad(L - 0.2, -L + 0.2, 3.15, 4.1, 1.53, '#8fb8c4', 0.6);
  f.quad(-L * 0.8, L * 0.8, 3.3, 5.7, 0.05, VIDRO, 0.8, 1.3);
  for (const u of [-L * 0.27, L * 0.27]) f.quad(u - 0.03, u + 0.03, 3.3, 5.7, 0.07, '#2b2a33');
  f.caixa(-L * 0.95, -L * 0.8, 0, h, 0, 0.18, viva);
  f.caixa(L * 0.8, L * 0.95, 0, h, 0, 0.18, viva);
  g.caixa(-W, W, 0, 0.5, -0.2, 0, '#c9b897');
  for (let u = -W + 0.5; u < W; u += 1.1) {
    const q = g.p(u, 0, -0.55);
    arbusto(q[0], q[2], Y, 0.7);
  }
  {
    const q = f.p(-s * (L - 1.2), 2.7, 0.8);
    luz(q[0], q[1], q[2], '#ffe0b0', 7, 0.9, 0.3);
  }
  for (const d of laterais) {
    const t = new Fachada(m, x0, x1, z0, z1, d, Y);
    const w = t.larg / 2;
    for (const v of [1, 4])
      for (const u of [-w * 0.45, w * 0.45]) t.quad(u - 0.7, u + 0.7, v, v + 1.4, 0.04, VIDRO, 0.8, 1.3);
  }
}

/** Mansão do condomínio. op.venda = placa no gramado; op.estilo 0..2 muda o jeito da casa. */
export function mansao(l, { venda = false, estilo = 0 } = {}) {
  const { x0, x1, z0, z1, dir } = l;
  const sul = dir === 's';
  const cx = (x0 + x1) / 2;
  const m = em(cx, (z0 + z1) / 2);
  const W = x1 - x0;
  const k = sul ? 1 : -1;
  const fr = sul ? z1 : z0;
  const Zp = (d) => fr - k * d;
  const zz = (a, b) => [Math.min(Zp(a), Zp(b)), Math.max(Zp(a), Zp(b))]; // d = metros para dentro do lote
  const claro = ['#f7efe0', '#f4f1ea', '#e6dfd2'][estilo];
  const pedra = ['#c9b897', '#8b8f92', '#a99c88'][estilo];
  const ripa = ['#a0713f', '#6b4a30', '#d8b27a'][estilo];
  const e = estilo === 1 ? -1 : 1;
  const X = (u) => cx + e * u;
  const xx = (a, b) => [Math.min(X(a), X(b)), Math.max(X(a), X(b))];
  const bloco = (ua, ub, da, db, ya, yb, hex, op) => {
    const [a, b] = xx(ua, ub);
    const [c, d] = zz(da, db);
    m.caixa(a, Y + ya, c, b, Y + yb, d, hex, op);
    return [a, b, c, d];
  };
  const H = W / 2 - 1.2;
  // volume de baixo, volume de cima avançado, torre de pedra
  const A = bloco(-H, H * 0.55, 5.5, 14.5, 0, 3.5, claro, { ao: 0.88 });
  const B = bloco(-H * 0.55, H, 4, 13, 3.5, 6.9, claro, { fundo: true });
  const C = bloco(H * 0.55, H * 0.86, 4.6, 13.5, 0, 8.1, pedra);
  poeCaixa(...A, 7.2);
  poeCaixa(...C, 8);
  poeCaixa(...B, 7.2, 3.5);
  bloco(-H * 0.62, H * 1.03, 3.6, 13.4, 6.9, 7.25, '#d9d4ca', { fundo: true });
  bloco(-H * 1.03, H * 0.6, 5, 14.8, 3.5, 3.7, '#d9d4ca');
  const f = new Fachada(m, ...A, dir, Y);
  const g = new Fachada(m, ...B, dir, Y);
  const LA = f.larg / 2;
  const LB = g.larg / 2;
  const sx = sul ? 1 : -1;
  const u = (v) => v * sx * e;
  // vidro alto embaixo, painel de ripa e porta grande
  const par = (F, a, b, v0, v1, o, hex, f0 = 0.85, f1 = 1.25) =>
    F.quad(Math.min(u(a), u(b)), Math.max(u(a), u(b)), v0, v1, o, hex, f0, f1);
  par(f, -LA + 0.6, -LA * 0.2, 0.15, 3.1, 0.05, VIDRO);
  par(f, LA * 0.02, LA * 0.3, 0, 3.1, 0.07, ripa);
  par(f, LA * 0.36, LA - 0.4, 0, 3, 0.05, '#b9bcc0', 0.8, 1.05);
  for (const q of [-LA * 0.75, -LA * 0.48]) par(f, q - 0.03, q + 0.03, 0.15, 3.1, 0.07, '#2b2a33', 1, 1);
  par(g, -LB + 0.6, LB * 0.1, 3.9, 6.5, 0.05, VIDRO);
  par(g, LB * 0.2, LB * 0.52, 4.2, 6.2, 0.05, VIDRO);
  par(g, LB * 0.72, LB - 0.2, 3.5, 6.9, 0.06, ripa);
  for (const q of [-LB * 0.62, -LB * 0.28]) par(g, q - 0.03, q + 0.03, 3.9, 6.5, 0.07, '#2b2a33', 1, 1);
  g.caixa(Math.min(u(-LB), u(LB * 0.12)), Math.max(u(-LB), u(LB * 0.12)), 3.5, 3.65, 0, 1.7, '#e6dfd2');
  par(g, -LB, LB * 0.12, 3.65, 4.6, 1.66, '#8fb8c4', 0.9, 1.1);
  {
    const t = new Fachada(m, ...B, sul ? 'n' : 's', Y);
    t.quad(-t.larg / 2 + 0.6, t.larg / 2 - 0.6, 3.9, 6.4, 0.05, VIDRO, 0.8, 1.3);
    const q = new Fachada(m, ...A, sul ? 'n' : 's', Y);
    q.quad(-q.larg / 2 + 0.6, q.larg / 2 - 0.6, 0.15, 3, 0.05, VIDRO, 0.8, 1.3);
  }
  // caminho, garagem, gramado, luz de jardim
  const chao = (a, b, da, db, hex, o = 0.03) => {
    const [p, q] = xx(a, b);
    const [c, d] = zz(da, db);
    K.dec.em(cx, fr).quad([p, Y + o, d], [q, Y + o, d], [q, Y + o, c], [p, Y + o, c], hex);
  };
  chao(H * 0.18, H * 0.55, -0.4, 5.5, '#d8d0c0');
  chao(-H * 0.05, H * 0.12, -0.4, 5.5, '#c9b897');
  if (estilo !== 2)
    vaga(X(H * 0.36), Zp(3), sul ? 0 : Math.PI, estilo ? 'suv' : 'seda', r.item(['#26252c', '#e9e6df', '#7c2746']));
  palmeira(X(-H * 0.86), Zp(2.4), Y, 0.9);
  palmeira(X(-H * 0.42), Zp(2.4), Y, 0.8);
  for (let q = -H; q < -H * 0.1; q += 1.05) arbusto(X(q), Zp(5), Y, 0.8);
  for (const q of [-H * 0.6, -H * 0.12, H * 0.62]) {
    const lx = X(q);
    const lz = Zp(0.9);
    m.det.bloco(lx, Y + 0.3, lz, 0.12, 0.6, 0.12, '#2f3a40');
    m.det.bloco(lx, Y + 0.64, lz, 0.16, 0.1, 0.16, '#fff3c4');
    luz(lx, Y + 0.7, lz, '#ffe2b0', 6, 0.6, 0.35);
  }
  {
    const q = f.p(u(LA * 0.16), 2.9, 1.2);
    luz(q[0], q[1], q[2], '#ffe9c8', 8, 1, 0.35);
  }
  // piscina nos fundos (ou do lado, no lote raso)
  const fundo = sul ? 21 : 19;
  const pz = [15.6, fundo - 1];
  const pX = xx(-H * 0.7, H * 0.35);
  const pZ = zz(...pz);
  if (pz[1] - pz[0] > 2) {
    const d = K.dec.em(cx, pZ[0]);
    d.quad(
      [pX[0] - 0.8, Y + 0.03, pZ[1] + 0.5],
      [pX[1] + 0.8, Y + 0.03, pZ[1] + 0.5],
      [pX[1] + 0.8, Y + 0.03, pZ[0] - 0.7],
      [pX[0] - 0.8, Y + 0.03, pZ[0] - 0.7],
      '#e6dcc6',
    );
    d.quad(
      [pX[0], Y + 0.06, pZ[1]],
      [pX[1], Y + 0.06, pZ[1]],
      [pX[1], Y + 0.06, pZ[0]],
      [pX[0], Y + 0.06, pZ[0]],
      '#3fb8c9',
    );
    poeCaixa(pX[0], pX[1], pZ[0], pZ[1], Y + 0.7).fina = true;
    luz((pX[0] + pX[1]) / 2, Y + 0.4, (pZ[0] + pZ[1]) / 2, '#5fe0ee', 7, 0.8, 0);
    for (const q of [0.62, 0.8]) {
      const x = X(H * q);
      const z = (pZ[0] + pZ[1]) / 2;
      m.det.bloco(x, Y + 0.3, z, 0.7, 0.1, 1.9, '#f7f3ea');
      m.det.bloco(x, Y + 0.55, pZ[0] + 0.4, 0.7, 0.5, 0.1, '#f7f3ea');
    }
  }
  if (venda) {
    const x = X(-H * 0.62);
    const z = Zp(1.2);
    for (const o of [-0.95, 0.95]) m.bloco(x + o, Y + 0.7, z, 0.07, 1.4, 0.07, '#7a573a');
    placa(
      { texto: 'VENDE-SE', sub: 'VISITA COM CORRETOR', fundo: '#d8433b', tinta: '#ffffff', borda: '#ffffff' },
      x,
      Y + 0.75,
      z,
      2,
      0.95,
      sul ? 0 : Math.PI,
      true,
    );
  }
  return { porta: f.p(u(LA * 0.16), 0, 1.2), garagem: [X(H * 0.36), Zp(3)] };
}

/** Enche uma fileira de lotes entre a e b. itens: [{ w, faz(x0,x1,z0,z1,dir,op) }]; sem w = casas sorteadas. */
export function fileira(dir, a, b, f0, f1, itens = [], pontas = true, padrao = casa) {
  const lotes = [];
  const livre = b - a - itens.reduce((s, i) => s + (i.w ?? 0), 0);
  const nAuto = itens.filter((i) => !i.w).length;
  const quebra = (tam) => {
    const n = Math.max(1, Math.round(tam / r.entre(7, 8.8)));
    return Array.from({ length: n }, () => ({ w: tam / n }));
  };
  for (const i of itens) lotes.push(...(i.w ? [i] : quebra(livre * (i.peso ?? 1 / nAuto))));
  if (!nAuto && livre > 3) lotes.push(...quebra(livre));
  let u = a;
  lotes.forEach((l, k) => {
    const v = u + l.w;
    const h = dir === 's' || dir === 'n';
    const q = h ? [u, v, f0, f1] : [f0, f1, u, v];
    const lat = [];
    if (pontas) {
      if (k === 0) lat.push(h ? 'o' : 'n');
      if (k === lotes.length - 1) lat.push(h ? 'l' : 's');
    }
    (l.faz ?? padrao)(...q, dir, { ...l.op, laterais: lat });
    u = v;
  });
}
