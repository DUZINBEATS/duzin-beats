// Constrói a Vila Maracujá: tudo que é parado. Lê o mapa e devolve malhas + colisões.
import * as THREE from 'three';
import { sorteador, limita } from '../nucleo/util.js';
import { Malha, Obra, Fachada, cor } from './malha.js';
import { Placas } from './placas.js';
import { poeCaixa } from './colisao.js';
import { T, RETANGULOS, QUADRAS, VIELAS, ESCADAS, LOMBADAS, BURACOS, RAMPAS, relevo, tipoEm } from './mapa.js';
import { carroInteiro, motoInteira } from '../atores/modelos.js';
import { TX, material, materialCenario } from './texturas.js';

const r = sorteador(1987);
const TINTAS = ['#e9b13b', '#3fa79f', '#e67a58', '#7cb5d6', '#f4e7cf', '#d8647a', '#8fbc5e', '#b28ac0', '#f1a259', '#5a9bd4', '#f0d06a'];
const TIJOLO = ['#c4774c', '#b86a42', '#cb8052'], TELHA = ['#c1603a', '#b45434', '#cc6f45'], CONCRETO = '#a8a196';
const Y = 0.14; // altura da calçada e dos lotes

const escurece = (hex, f) => { const k = '#' + new THREE.Color(hex).multiplyScalar(f).getHexString(); cor(k).tx = cor(hex).tx; return k; };

// de que é feita cada cor
material(TX.REBOCO, TINTAS, '#f6dfae', '#8a96a0', '#f3ead8', '#f6c9d6', '#cfe0e3', '#c9b99c', '#f1e6d2', '#e9d3b0', '#f0cdb4', '#d9e2c9', '#f2e8d5', '#d9cdb8', '#fbf6ea', '#e67a58');
material(TX.TIJOLO, TIJOLO); material(TX.TELHA, TELHA);
material(TX.ASFALTO, '#5d5b63', '#504e56', '#6a676e');
material(TX.CALCADA, '#bdb3a2', '#cbbfa9', '#d8ccb6', '#c4b698');
material(TX.CONCRETO, CONCRETO, '#a99b86', '#8f877d', '#d9d2c4', '#d8d0c0', '#c9bfae', '#d6ccba', '#a9a499', '#d9d0c0', '#77737a', '#3a3535');
material(TX.GRAMA, '#6f9f45', '#7db04c'); material(TX.TERRA, '#9a7b58', '#c08a55'); material(TX.AREIA, '#f1d99b');
material(TX.PEDRINHA, '#e6dcc6', '#5f9f8f', '#e0953a', '#8d8478', '#7d766c', '#9b9184');
material(TX.FOLHA, '#4f9440', '#5ca148', '#3f8440', '#6aa83f', '#d0567f'); material(TX.MATA, '#5f9150', '#6d9c5a', '#7ba86b', '#6f9f7c');
material(TX.MADEIRA, '#7a573a', '#c98d52', '#8a6440', '#7a6a55', '#b67a40', '#c58b4e', '#94652f', '#7d5430', '#a9763f', '#7b4a2e', '#7c5a3c', '#c9a25c');
material(TX.ZINCO, '#b9bcc0', '#8f9399'); material(TX.VIDRO, '#3d5a6c', '#35505f'); material(TX.PINTURA, '#e8b73b', '#e9e6de', '#efc02f', '#38363d', '#efe6d3');

export function constroiBairro(cena, { lataria }) {
  const obra = new Obra(), frota = new Obra(140), dec = new Malha(), placas = new Placas(), fios = [];

  // ---------------------------------------------------------------- chão
  const CORES_CHAO = {
    [T.MATO]: '#6f9f45', [T.ASFALTO]: '#5d5b63', [T.CALCADA]: '#bdb3a2', [T.LOTE]: '#a99b86', [T.TERRA]: '#c08a55',
    [T.AREIA]: '#f1d99b', [T.VIELA]: '#8f877d', [T.ESCADA]: '#c9bfae', [T.CALCADAO]: '#e6dcc6', [T.MORRO]: '#9a7b58', [T.GRAMA]: '#7db04c',
  };
  (function chao() {
    const xs = new Set([-180, 180]), zs = new Set([-215, 175]);
    for (const [, x0, x1, z0, z1] of RETANGULOS) { xs.add(x0); xs.add(x1); zs.add(z0); zs.add(z1); }
    const divide = (s, passo) => {
      const l = [...s].sort((a, b) => a - b), f = [l[0]];
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i], n = Math.max(1, Math.ceil((b - a) / passo((a + b) / 2)));
        for (let k = 1; k <= n; k++) f.push(a + ((b - a) * k) / n);
      }
      return f;
    };
    const X = divide(xs, (x) => (x > -63 && x < -7 ? 4 : 11));
    const Z = divide(zs, (z) => (z < -58 && z > -170 ? 3.2 : z > 106 ? 9 : 11));
    const ruido = (x, z) => 1 + 0.05 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11) + 0.03 * Math.sin(x * 1.7 + z * 2.3);
    const tipo = (i, j) => tipoEm((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2);
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
      const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1], t = tipo(i, j), k = cor(CORES_CHAO[t]);
      const m = obra.em((x0 + x1) / 2, (z0 + z1) / 2);
      const h = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => [x, relevo(x, z, t), z]);
      const u = [h[2][0] - h[0][0], h[2][1] - h[0][1], h[2][2] - h[0][2]], v = [h[3][0] - h[1][0], h[3][1] - h[1][1], h[3][2] - h[1][2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
      const b = h.map((p) => m.vert(...p, n[0] / l, n[1] / l, n[2] / l, k, ruido(p[0], p[2])));
      m.i.push(b[0], b[1], b[2], b[0], b[2], b[3]);
      // meio-fio onde dois pisos têm altura diferente
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        if (i + di >= X.length - 1 || j + dj >= Z.length - 1) continue;
        const t2 = tipo(i + di, j + dj); if (t2 === t) continue;
        const [a, c] = di ? [[x1, z1], [x1, z0]] : [[x0, z1], [x1, z1]];
        const ha = relevo(...a, t), hb = relevo(...c, t), ga = relevo(...a, t2), gb = relevo(...c, t2);
        if (Math.abs(ha - ga) + Math.abs(hb - gb) < 0.02) continue;
        if (ha + hb > ga + gb) m.quad([a[0], ga, a[1]], [c[0], gb, c[1]], [c[0], hb, c[1]], [a[0], ha, a[1]], '#d8d0c0', 0.75, 1);
        else m.quad([c[0], hb, c[1]], [a[0], ha, a[1]], [a[0], ga, a[1]], [c[0], gb, c[1]], '#d8d0c0', 0.75, 1);
      }
    }
    // terra além do mapa, para o horizonte não ficar vazio
    obra.em(0, -300).quad([-600, -1, 100], [600, -1, 100], [600, -1, -600], [-600, -1, -600], '#6f9f45');
  })();

  // ---------------------------------------------------------------- pintura no asfalto
  const sobre = (x, z, a = 0.025) => relevo(x, z) + a;
  const faixa = (x0, x1, z0, z1, hex, a) =>
    dec.quad([x0, sobre(x0 + 0.01, z1 - 0.01, a), z1], [x1, sobre(x1 - 0.01, z1 - 0.01, a), z1], [x1, sobre(x1 - 0.01, z0 + 0.01, a), z0], [x0, sobre(x0 + 0.01, z0 + 0.01, a), z0], hex);
  (function marcas() {
    const AM = '#e8b73b', BR = '#e9e6de';
    for (const [c, meia] of [[-50, 5], [20, 5], [90, 7]]) for (const [x0, x1] of [[-132, -78], [-62, -8], [8, 62], [78, 132]]) {
      for (let x = x0; x < x1 - 1; x += 4.5) {
        if (meia === 7) { faixa(x, x + 2, c - 3.55, c - 3.43, BR); faixa(x, x + 2, c + 3.43, c + 3.55, BR); }
        else faixa(x, x + 2.2, c - 0.07, c + 0.07, AM);
      }
      if (meia === 7) for (let x = x0; x < x1; x += 9) { faixa(x, x + 9, c - 0.2, c - 0.08, AM); faixa(x, x + 9, c + 0.08, c + 0.2, AM); }
      for (const xf of [x0 - 1.4, x1 - 0.6]) for (let z = c - meia + 0.6; z < c + meia - 0.4; z += 1.1) faixa(xf, xf + 2, z, z + 0.55, BR);
    }
    for (const c of [-140, -70, 0, 70, 140]) for (const [z0, z1] of [[-42, 12], [28, 80]]) {
      if (c !== 0 || z0 > 0) for (let z = z0; z < z1 - 1; z += 4.5) faixa(c - 0.07, c + 0.07, z, z + 2.2, AM);
      for (const zf of [z0 - 1.4, z1 - 0.6]) for (let x = c - 4.4; x < c + 4.6; x += 1.1) faixa(x, x + 0.55, zf, zf + 2, BR);
    }
    // remendos e bueiros
    for (let k = 0; k < 46; k++) {
      const h = r.chance(0.5), a = r.item(h ? [-50, 20, 90] : [-140, -70, 70, 140]);
      const u = r.entre(h ? -130 : -40, h ? 130 : 78), d = r.entre(-3.4, 3.4), w = r.entre(1, 2.6), q = r.entre(0.7, 1.5);
      const x = h ? u : a + d, z = h ? a + d : u;
      if (tipoEm(x + w, z + q) === T.ASFALTO && tipoEm(x, z) === T.ASFALTO && Math.abs(z + 50) > 5) faixa(x, x + w, z, z + q, r.item(['#504e56', '#6a676e']), 0.012);
    }
    for (const [x, z] of [[-90, 20], [30, 90], [-68, -20], [72, 40], [100, -50], [-2, 60]]) dec.cil(x, sobre(x, z, 0.0), z, 0.42, 0.42, 0.02, 12, '#46444b');
    // buracos
    for (const b of BURACOS) for (const [f, hex, a] of [[1.12, '#77737a', 0.018], [0.98, '#3a3535', 0.03], [0.6, '#2b2626', 0.034]]) {
      const n = 9, p = (i) => { const g = ((i % n) / n) * Math.PI * 2, q = b.r * f * (0.88 + 0.16 * Math.sin(i % n * 2.4 + b.x)); return [b.x + Math.cos(g) * q, sobre(b.x + Math.cos(g) * q, b.z - Math.sin(g) * q, a), b.z - Math.sin(g) * q]; };
      for (let i = 0; i < n; i++) dec.tri([b.x, sobre(b.x, b.z, a), b.z], p(i), p(i + 1), hex);
    }
    // lombadas listradas
    for (const l of LOMBADAS) {
      const N = Math.round(l.meia * 2 / 0.7), S = 8, hh = (d) => 0.13 * Math.cos((d / 3) * Math.PI) ** 2 + 0.02;
      for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) {
        const a0 = -l.meia + (i * l.meia * 2) / N, a1 = -l.meia + ((i + 1) * l.meia * 2) / N, d0 = -1.5 + (3 * j) / S, d1 = -1.5 + (3 * (j + 1)) / S;
        const p = (a, d) => { const x = l.eixo === 'x' ? l.x + d : l.x + a, z = l.eixo === 'x' ? l.z + a : l.z + d; return [x, relevo(limita(x, l.eixo === 'x' ? -999 : l.x - l.meia + 0.01, l.eixo === 'x' ? 999 : l.x + l.meia - 0.01), limita(z, l.eixo === 'z' ? -999 : l.z - l.meia + 0.01, l.eixo === 'z' ? 999 : l.z + l.meia - 0.01)) + hh(d), z]; };
        const hex = i % 2 ? '#efc02f' : '#38363d';
        if (l.eixo === 'z') dec.quad(p(a0, d1), p(a1, d1), p(a1, d0), p(a0, d0), hex);
        else dec.quad(p(a1, d0), p(a1, d1), p(a0, d1), p(a0, d0), hex);
      }
    }
  })();

  for (const q of RAMPAS) {
    const m = obra.em(q.x, q.z), s = Math.sin(q.yaw), c = Math.cos(q.yaw);
    const p = (f, l, h) => { const x = q.x + s * f + c * l, z = q.z + c * f - s * l; return [x, relevo(x, z) + h, z]; }, w = q.larg / 2;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * q.comp, b = ((i + 1) / 5) * q.comp - 0.04; m.quad(p(a, w, (a / q.comp) * q.alt + 0.02), p(b, w, (b / q.comp) * q.alt + 0.02), p(b, -w, (b / q.comp) * q.alt + 0.02), p(a, -w, (a / q.comp) * q.alt + 0.02), i % 2 ? '#c58b4e' : '#b67a40'); }
    m.quad(p(q.comp, w, -0.3), p(q.comp, -w, -0.3), p(q.comp, -w, q.alt), p(q.comp, w, q.alt), '#7d5430');
    m.quad(p(0, w, -0.3), p(q.comp, w, -0.3), p(q.comp, w, q.alt), p(0, w, 0), '#94652f'); m.quad(p(q.comp, -w, -0.3), p(0, -w, -0.3), p(0, -w, 0), p(q.comp, -w, q.alt), '#94652f');
  }

  // ---------------------------------------------------------------- peças de casa
  const caixaDagua = (m, x, y, z) => {
    m.cil(x, y, z, 0.62, 0.74, 0.8, 9, '#2f7fc4', { topo: '#2a6ca8' }); m.cil(x, y + 0.8, z, 0.78, 0.5, 0.16, 9, '#3a8fd6');
  };
  const antena = (m, x, y, z) => { m.bloco(x, y + 0.6, z, 0.05, 1.2, 0.05, '#8b8b90'); m.cil(x, y + 1.0, z + 0.06, 0.12, 0.42, 0.14, 9, '#d9d9dc', { eixo: 'z', topo: '#bfc0c4' }); };
  const varal = (m, x0, x1, y, z) => {
    for (const x of [x0, x1]) m.bloco(x, y + 0.8, z, 0.06, 1.6, 0.06, '#7c6a55');
    fios.push([x0, y + 1.5, z, x1, y + 1.5, z]);
    for (let x = x0 + 0.4; x < x1 - 0.5; x += 0.62) { const h = r.entre(0.45, 0.85), k = r.item(['#ffffff', '#e0524d', '#4aa3df', '#f4c542', '#7bc67b', '#f08cb0']);
      m.quad([x, y + 1.48 - h, z], [x + 0.45, y + 1.48 - h, z], [x + 0.45, y + 1.48, z], [x, y + 1.48, z], k); m.quad([x + 0.45, y + 1.48 - h, z - 0.01], [x, y + 1.48 - h, z - 0.01], [x, y + 1.48, z - 0.01], [x + 0.45, y + 1.48, z - 0.01], k, 0.8); }
  };
  const laje = (m, x0, x1, z0, z1, y, { bruta = false } = {}) => {
    const p = bruta ? CONCRETO : '#d9d2c4';
    if (!bruta) { m.caixa(x0, y, z0, x1, y + 0.55, z0 + 0.12, p); m.caixa(x0, y, z1 - 0.12, x1, y + 0.55, z1, p); m.caixa(x0, y, z0 + 0.12, x0 + 0.12, y + 0.55, z1 - 0.12, p); m.caixa(x1 - 0.12, y, z0 + 0.12, x1, y + 0.55, z1 - 0.12, p); }
    else for (const [x, z] of [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x0 + 0.2, z1 - 0.2], [x1 - 0.2, z1 - 0.2]]) { if (r.chance(0.6)) { m.bloco(x, y + 0.35, z, 0.26, 0.7, 0.26, CONCRETO); m.bloco(x, y + 0.95, z, 0.05, 0.6, 0.05, '#8a4b32'); } }
    if (r.chance(0.75)) caixaDagua(m, r.entre(x0 + 1, x1 - 1), y, r.entre(z0 + 1, Math.max(z0 + 1.1, z1 - 1)));
    if (r.chance(0.3)) antena(m, r.entre(x0 + 0.6, x1 - 0.6), y, z1 - 0.6);
    if (r.chance(0.3) && x1 - x0 > 4) varal(m, x0 + 0.7, x1 - 0.7, y, (z0 + z1) / 2 + 0.6);
  };
  const vaso = (m, x, y, z) => { m.cil(x, y, z, 0.16, 0.22, 0.3, 7, '#b5613f'); m.bolota(x, y + 0.5, z, 0.28, 0.3, 0.28, '#4f9440', { det: 0, semente: x }); };

  function casa(x0, x1, z0, z1, dir, { laterais = [], andares = r.chance(0.45) ? 2 : 1, tinta = r.item(TINTAS), recado } = {}) {
    poeCaixa(x0, x1, z0, z1, 3.2 * andares + Y + 1);
    const m = obra.em((x0 + x1) / 2, (z0 + z1) / 2), recuo = andares === 1 && r.chance(0.5) ? 2.3 : 0;
    const muro = new Fachada(m, x0, x1, z0, z1, dir, Y);
    if (recuo) { if (dir === 's') z1 -= recuo; if (dir === 'n') z0 += recuo; if (dir === 'l') x1 -= recuo; if (dir === 'o') x0 += recuo; }
    const h = 3.0 * andares, f = new Fachada(m, x0, x1, z0, z1, dir, Y), L = f.larg / 2;
    m.caixa(x0, Y, z0, x1, Y + h, z1, tinta, { ao: 0.8 });
    const barra = escurece(tinta, 0.55);
    f.quad(-L, L, 0, 0.55, 0.02, barra);
    const lado = r.chance(0.5) ? 1 : -1;
    if (recuo) {
      const w = muro.larg / 2, mc = r.item(['#f2e8d5', tinta, '#d9cdb8']), g = lado * (w - 1.7);
      muro.caixa(-w, g - 1.3, 0, 1.55, -0.18, 0, mc); muro.caixa(g + 1.3, w, 0, 1.55, -0.18, 0, mc);
      muro.quad(g - 1.3, g + 1.3, 0, 1.75, -0.08, r.item(['#3f4a55', '#7b3f2f', '#2f6b57']), 0.8, 1);
      for (let k = -2; k <= 2; k++) muro.quad(g + k * 0.5 - 0.03, g + k * 0.5 + 0.03, 0.05, 1.7, -0.05, '#c9c4ba');
      if (r.chance(0.6)) { const q = muro.p(-lado * (w - 1.4), 0, -1.1); m.cil(q[0], Y, q[2], 0.09, 0.07, 1.6, 5, '#7c5a3c'); m.bolota(q[0], Y + 2.1, q[2], 0.95, 0.8, 0.95, r.item(['#4f9440', '#5ca148', '#d0567f']), { semente: q[0] }); }
    }
    f.porta(lado * (L - 1.1), 0.95, 2.1, r.item(['#7b4a2e', '#2f6b8a', '#5b7f3b', '#f0ead9']));
    f.janela(-lado * L * 0.35, 1.05, 1.3, 1.1, { grade: true });
    if (L > 3.8) f.janela(lado * (L - 3), 1.05, 1.0, 1.1, { grade: true });
    if (andares === 2) {
      f.quad(-L, L, 2.95, 3.1, 0.03, '#f3ead8');
      f.janela(-L * 0.45, 4.0, 1.2, 1.2); f.janela(L * 0.45, 4.0, 1.2, 1.2);
      if (r.chance(0.5)) { f.caixa(-L * 0.9, L * 0.9, 2.98, 3.1, 0, 0.9, '#d9d2c4'); f.caixa(-L * 0.9, L * 0.9, 3.85, 3.92, 0.82, 0.9, '#3f4a55'); for (let u = -L * 0.88; u < L * 0.9; u += 0.42) f.quad(u, u + 0.05, 3.1, 3.88, 0.86, '#3f4a55'); }
    }
    if (recado) placas.naFachada(f, recado, -lado * L * 0.35 - 0.7, -lado * L * 0.35 + 0.7, 0.32, 0.92, 0.09);
    for (const d of laterais) { const s = new Fachada(m, x0, x1, z0, z1, d, Y), w = s.larg / 2; s.quad(-w, w, 0, 0.55, 0.02, barra); for (let a = 0; a < andares; a++) for (const u of [-w * 0.5, w * 0.4]) s.janela(u, 1.05 + a * 3, 1.1, 1.05, { grade: a === 0 }); }
    if (r.chance(0.62)) { const e = 0.35; m.telhado(x0 - e * 0.2, x1 + e * 0.2, z0 - e, z1 + e, Y + h, 1.5, r.item(TELHA), dir === 's' || dir === 'n' ? 'x' : 'z', tinta); }
    else laje(m, x0, x1, z0, z1, Y + h);
  }

  function interior(f, u0, u1, h) {
    f.quad(u0, u1, 0, h, 0.03, '#4b3629', 0.7, 1.1);
    const c = ['#e0524d', '#f4c542', '#4aa3df', '#7bc67b', '#f3ead8', '#f08c4a'];
    for (let k = 0; k < 3; k++) { const v = 0.95 + k * 0.52; f.quad(u0 + 0.2, u1 - 0.2, v - 0.06, v, 0.06, '#8a6440');
      for (let u = u0 + 0.35; u < u1 - 0.5; u += 0.42) if (r.chance(0.8)) f.quad(u, u + 0.28, v, v + r.entre(0.2, 0.36), 0.07, r.item(c)); }
    f.caixa(u0 + 0.3, (u0 + u1) / 2 + 0.4, 0, 0.95, 0.04, 0.5, '#c98d52', { topo: '#f1e2c4' });
  }
  /** Loja: térreo aberto com balcão e letreiro; em cima, moradia. */
  function loja(x0, x1, z0, z1, dir, { nome, sub, fundo, tinta: tl = '#ffffff', sombra, parede = r.item(TINTAS), toldo, laterais = [], andares = 2 }) {
    poeCaixa(x0, x1, z0, z1, 3.3 + 3 * (andares - 1) + 1);
    const m = obra.em((x0 + x1) / 2, (z0 + z1) / 2), h = 3.7 + 2.9 * (andares - 1), f = new Fachada(m, x0, x1, z0, z1, dir, Y), L = f.larg / 2;
    m.caixa(x0, Y, z0, x1, Y + h, z1, parede, { ao: 0.82 });
    const n = L > 5 ? 2 : 1;
    for (let k = 0; k < n; k++) { const a = -L + 0.4 + ((2 * L - 0.8) * k) / n + 0.12, b = -L + 0.4 + ((2 * L - 0.8) * (k + 1)) / n - 0.12; interior(f, a, b, 2.55); f.caixa(a, b, 2.5, 2.72, 0, 0.16, '#8f9399'); }
    placas.naFachada(f, { texto: nome, sub, fundo, tinta: tl, sombra, borda: tl }, -Math.min(L - 0.2, 4.6), Math.min(L - 0.2, 4.6), 2.82, 3.72, 0.12);
    f.caixa(-Math.min(L - 0.2, 4.6), Math.min(L - 0.2, 4.6), 2.8, 3.74, 0, 0.1, escurece(fundo, 0.7));
    if (toldo) f.toldo(-L + 0.2, L - 0.2, 2.8, 1.5, toldo[0], toldo[1]);
    for (let a = 1; a < andares; a++) { const v = 4.75 + (a - 1) * 2.9, q = Math.max(2, Math.round(L / 1.9)); for (let k = 0; k < q; k++) f.janela(-L + (2 * L * (k + 0.5)) / q, v, 1.2, 1.15); }
    for (const d of laterais) { const s = new Fachada(m, x0, x1, z0, z1, d, Y), w = s.larg / 2; for (let a = 1; a < andares; a++) for (const u of [-w * 0.5, w * 0.45]) s.janela(u, 4.75 + (a - 1) * 2.9, 1.1, 1.1); s.quad(-w, w, 0, 0.9, 0.02, escurece(parede, 0.55)); }
    laje(m, x0, x1, z0, z1, Y + h);
    return f;
  }
  function predio(x0, x1, z0, z1, dir, { andares = 4, laterais = [], parede = r.item(['#f1e6d2', '#e9d3b0', '#cfe0e3', '#f0cdb4', '#d9e2c9']), nome } = {}) {
    const h = 3.4 + 2.9 * (andares - 1);
    poeCaixa(x0, x1, z0, z1, h + 2);
    const m = obra.em((x0 + x1) / 2, (z0 + z1) / 2), f = new Fachada(m, x0, x1, z0, z1, dir, Y), L = f.larg / 2, viva = r.item(['#e67a58', '#3fa79f', '#5a9bd4', '#e9b13b']);
    m.caixa(x0, Y, z0, x1, Y + h, z1, parede, { ao: 0.85 });
    f.quad(-L, L, 0, 1.1, 0.02, viva); f.porta(0, 1.8, 2.3, '#35505f');
    for (const u of [-L * 0.62, L * 0.62]) f.janela(u, 1.35, 1.7, 1.2, { grade: true });
    if (nome) placas.naFachada(f, { texto: nome, fundo: viva, tinta: '#ffffff' }, -2.4, 2.4, 2.55, 3.15, 0.08);
    const q = Math.max(2, Math.round((2 * L) / 3.3));
    for (let a = 1; a < andares; a++) for (let k = 0; k < q; k++) {
      const u = -L + (2 * L * (k + 0.5)) / q, v = 3.4 + (a - 1) * 2.9;
      if ((k + 0) % 2 === 0) { f.quad(u - 0.95, u + 0.95, v + 0.05, v + 2.2, 0.05, '#3d5a6c', 0.8, 1.25); f.caixa(u - 1.25, u + 1.25, v - 0.08, v + 0.06, 0, 1.0, '#ece4d4'); f.caixa(u - 1.25, u + 1.25, v + 0.06, v + 0.85, 0.92, 1.0, viva); if (r.chance(0.4)) { const p = f.p(u + 0.8, 0, 0.6); vaso(m, p[0], Y + v + 0.06, p[2]); } }
      else { f.janela(u, v + 0.8, 1.3, 1.15); if (r.chance(0.5)) f.caixa(u - 0.4, u + 0.4, v + 0.2, v + 0.62, 0, 0.35, '#e8e8ea'); }
    }
    for (const d of ['s', 'n', 'l', 'o']) if (d !== dir) { const s = new Fachada(m, x0, x1, z0, z1, d, Y), w = s.larg / 2; for (let a = laterais.includes(d) ? 0 : 1; a < andares; a++) for (const u of [-w * 0.5, w * 0.5]) s.quad(u - 0.5, u + 0.5, 1.2 + a * 2.9, 2.3 + a * 2.9, 0.04, '#3d5a6c', 0.8, 1.25); }
    laje(m, x0, x1, z0, z1, Y + h); m.caixa(x0 + 2, Y + h, z0 + 2, x0 + 4.6, Y + h + 2.2, z0 + 4.6, parede);
  }

  /** Enche uma fileira de lotes entre a e b. itens: [{w, faz(x0,x1,z0,z1,dir,op)}] vêm primeiro. */
  function fileira(dir, a, b, f0, f1, itens = [], pontas = true) {
    const lotes = [], usado = itens.reduce((s, i) => s + (i.w ?? 0), 0);
    let livre = b - a - usado;
    const nAuto = itens.filter((i) => !i.w).length;
    const quebra = (tam) => { const n = Math.max(1, Math.round(tam / r.entre(7, 8.8))); return Array.from({ length: n }, () => ({ w: tam / n })); };
    for (const i of itens) lotes.push(...(i.w ? [i] : quebra((livre * (i.peso ?? 1 / nAuto)))));
    if (!nAuto && livre > 3) lotes.push(...quebra(livre));
    let u = a;
    lotes.forEach((l, k) => {
      const v = u + l.w, h = dir === 's' || dir === 'n', q = h ? [u, v, f0, f1] : [f0, f1, u, v], lat = [];
      if (pontas) { if (k === 0) lat.push(h ? 'o' : 'n'); if (k === lotes.length - 1) lat.push(h ? 'l' : 's'); }
      (l.faz ?? casa)(...q, dir, { ...l.op, laterais: lat });
      u = v;
    });
  }
  const L = (w, op) => ({ w, op, faz: loja }), P = (w, op) => ({ w, op, faz: predio }), auto = (peso) => ({ peso });
  const recado = (texto) => ({ op: { recado: { texto, fundo: '#d8b483', tinta: '#4a2f1c', estilo: 'mao' } }, w: 8 });

  // ---------------------------------------------------------------- quarteirões de casas
  const LOJAS = {
    C2n: [recado('VENDE-SE\nGELINHO'), L(16, { nome: 'PADARIA DONA CIDA', sub: 'PÃO QUENTE A TODA HORA', fundo: '#b8322c', tinta: '#ffe08a', sombra: '#5e1512', parede: '#f6dfae', toldo: ['#d8433b', '#fbf1dc'] }), L(14, { nome: 'OFICINA DO NECO', sub: 'MOTO · BICICLETA · SOLDA', fundo: '#23405c', tinta: '#ffd23f', parede: '#8a96a0' }), auto()],
    B2n: [L(12, { nome: 'MERCADINHO DA ESQUINA', fundo: '#1f7a4d', tinta: '#ffffff', sombra: '#0e4028', parede: '#f3ead8', toldo: ['#2f9a63', '#fbf1dc'] }), L(9, { nome: 'NAVALHA FINA', sub: 'BARBEARIA', fundo: '#2a2a33', tinta: '#ffffff', tintaSub: '#e0524d', parede: '#5a9bd4' }), auto(), { w: 9, op: { tinta: '#7cb5d6', andares: 1 } }, L(9, { nome: 'SALÃO DA JUREMA', sub: 'ESCOVA · TRANÇA · UNHA', fundo: '#c2457e', tinta: '#ffffff', parede: '#f6c9d6' })],
    B2s: [P(14, { andares: 5, nome: 'ED. MARESIA' }), L(12, { nome: 'AÇAÍ DO SOL', sub: 'TIGELA · COPO · BARCA', fundo: '#5b2a7a', tinta: '#ffe45e', sombra: '#2e1140', parede: '#e9b13b', toldo: ['#7a3fa0', '#ffe45e'] }), P(14, { andares: 4 }), auto()],
    C2s: [L(13, { nome: 'POUSADA SIRI AZUL', sub: 'QUARTO COM VENTILADOR', fundo: '#1d6fa5', tinta: '#ffffff', parede: '#f4e7cf', andares: 3 }), P(14, { andares: 5, nome: 'ED. JANGADA' }), auto(), P(12, { andares: 4 })],
    A2s: [auto(), L(14, { nome: 'BAR DO TIÃO', sub: 'FIADO SÓ AMANHÃ', fundo: '#e9a21f', tinta: '#7a1f1a', parede: '#3fa79f', toldo: ['#e9a21f', '#fbf1dc'], andares: 1 }), auto()],
    D2s: [auto(), P(14, { andares: 4, nome: 'ED. CORAL' }), L(11, { nome: 'FARMÁCIA DO BAIRRO', fundo: '#ffffff', tinta: '#c0392b', parede: '#cfe0e3' })],
    D2n: [L(12, { nome: 'CONSTRUÇÃO & CIA', sub: 'TIJOLO · AREIA · CIMENTO', fundo: '#d8622b', tinta: '#ffffff', parede: '#c9b99c', andares: 1 }), auto()],
    A1s: [auto(), recado('CONSERTA-SE\nPANELA'), auto(), L(10, { nome: 'LAN HOUSE TURBO', fundo: '#1b1b2f', tinta: '#59f0c2', parede: '#b28ac0' })],
    D1n: [auto(), recado('ALUGO QUARTO'), auto()],
  };
  for (const q of QUADRAS) if (q.uso === 'casas') {
    const pf = 11, { x0, x1, z0, z1 } = q;
    fileira('n', x0, x1, z0, z0 + pf, LOJAS[q.id + 'n']); fileira('s', x0, x1, z1 - pf, z1, LOJAS[q.id + 's']);
    fileira('o', z0 + pf, z1 - pf, x0, x0 + pf, [], false); fileira('l', z0 + pf, z1 - pf, x1 - pf, x1, [], false);
    for (let k = 0; k < 4; k++) arvore(r.entre(x0 + 16, x1 - 16), r.entre(z0 + 16, z1 - 16), Y, 1.25);
  }
  fileira('l', -42, 80, -160, -148, [], false); fileira('o', -42, 80, 148, 160, [], false);
  poeCaixa(-200, -148, -200, 97); poeCaixa(148, 200, -200, 97); // beiradas leste e oeste

  // ---------------------------------------------------------------- árvores
  function arvore(x, z, y, s = 1, verde = r.item(['#4f9440', '#5ca148', '#3f8440', '#6aa83f'])) {
    const m = obra.em(x, z), h = r.entre(1.8, 2.5) * s;
    m.cil(x, y - 0.2, z, 0.2 * s, 0.13 * s, h + 0.4, 6, '#7a573a');
    m.bolota(x, y + h + 0.9 * s, z, 1.7 * s, 1.25 * s, 1.7 * s, verde, { semente: x + z });
    m.bolota(x + 0.8 * s, y + h + 0.4 * s, z + 0.5 * s, 1.1 * s, 0.85 * s, 1.1 * s, verde, { semente: x - z });
  }
  function coqueiro(x, z, y, s = 1) {
    const m = obra.em(x, z), h = r.entre(5, 7) * s, bx = r.entre(-0.9, 0.9), bz = r.entre(-0.4, 0.9);
    let px = x, pz = z, py = y - 0.2;
    for (let k = 1; k <= 4; k++) {
      const t = k / 4, nx = x + bx * t * t, nz = z + bz * t * t, ny = y + h * t, a = 0.17 - 0.02 * k, b = 0.17 - 0.02 * (k - 1);
      for (let l = 0; l < 5; l++) { const g = (l / 5) * 6.283, q = ((l + 1) / 5) * 6.283; m.quad([px + Math.sin(g) * b, py, pz + Math.cos(g) * b], [px + Math.sin(q) * b, py, pz + Math.cos(q) * b], [nx + Math.sin(q) * a, ny, nz + Math.cos(q) * a], [nx + Math.sin(g) * a, ny, nz + Math.cos(g) * a], k % 2 ? '#a08158' : '#927349'); }
      px = nx; pz = nz; py = ny;
    }
    for (let k = 0; k < 8; k++) {
      const g = (k / 8) * 6.283 + r.entre(-0.2, 0.2), s1 = Math.sin(g), c1 = Math.cos(g), v = r.item(['#5aa03c', '#4c9038', '#6cb043']);
      const p = (d, w, q) => [px + s1 * d + c1 * w, py + q, pz + c1 * d - s1 * w];
      const f = [[p(0.05, -0.1, 0.1), p(0.05, 0.1, 0.1), p(1.4, 0.36, 0.42), p(1.4, -0.36, 0.42)], [p(1.4, -0.36, 0.42), p(1.4, 0.36, 0.42), p(2.7, 0.06, -0.75), p(2.7, -0.06, -0.75)]];
      for (const q of f) { m.quad(...q, v, 0.85, 1); m.quad(q[1], q[0], q[3], q[2], v, 0.6); }
    }
    for (let k = 0; k < 3; k++) m.bolota(px + Math.sin(k * 2.1) * 0.22, py - 0.12, pz + Math.cos(k * 2.1) * 0.22, 0.15, 0.17, 0.15, '#7d9a3a', { det: 0 });
    poeCaixa(x - 0.18, x + 0.18, z - 0.18, z + 0.18, y + 5);
  }

  // ---------------------------------------------------------------- favela
  (function favela() {
    const vetos = [...VIELAS, ...ESCADAS];
    const cruza = (x0, x1, z0, z1) => vetos.some(([a, b, c, d]) => x1 > a - 0.25 && x0 < b + 0.25 && z1 > c - 0.25 && z0 < d + 0.25);
    for (const [zi, zf] of [[-91, -61], [-131, -99], [-187, -139]]) {
      const n = Math.round((zf - zi) / 6.3), pz = (zf - zi) / n;
      for (let j = 0; j < n; j++) {
        let x = -112 + r.entre(0, 2);
        while (x < 108) {
          const w = r.entre(5.2, 8.4); let x0 = x, x1 = Math.min(112, x + w); const z0 = zi + j * pz + 0.15, z1 = z0 + pz - 0.3;
          x = x1 + (r.chance(0.12) ? 1.3 : 0.12);
          // encolhe até caber entre as vielas
          for (const [a, b, c, d] of vetos) if (z1 > c - 0.25 && z0 < d + 0.25) { if (x0 < a && x1 > a - 0.25) x1 = a - 0.25; else if (x0 < b + 0.25 && x1 > b) x0 = b + 0.25; }
          if (x1 - x0 < 3 || cruza(x0, x1, z0, z1)) continue;
          if (r.chance(0.05)) { arvore((x0 + x1) / 2, (z0 + z1) / 2, relevo((x0 + x1) / 2, (z0 + z1) / 2), 1.1); poeCaixa(x0, x1, z0, z1); continue; }
          barraco(x0, x1, z0, z1, j === 0, j === n - 1);
        }
      }
    }
    function barraco(x0, x1, z0, z1, ruaN, ruaS) {
      const caixa = poeCaixa(x0, x1, z0, z1);
      const m = obra.em((x0 + x1) / 2, (z0 + z1) / 2), hN = relevo(x0, z0, T.MORRO), hS = relevo(x0, z1, T.MORRO);
      const cru = r.chance(0.42), tinta = cru ? r.item(TIJOLO) : r.item(TINTAS), andares = r.chance(0.3) ? 1 : r.chance(0.65) ? 2 : 3;
      let y = hN - 0.05, a0 = x0, a1 = x1, b0 = z0, b1 = z1;
      if (hN - hS > 0.2) m.caixa(x0, hS - 0.3, z0, x1, y, z1, CONCRETO, { ao: 0.75 });
      for (let a = 0; a < andares; a++) {
        const c = a && r.chance(0.35) ? (r.chance(0.5) ? r.item(TIJOLO) : r.item(TINTAS)) : tinta, h = 2.65;
        if (a) { a0 = x0 + r.entre(-0.1, 0.35); a1 = x1 - r.entre(-0.1, 0.35); b1 = z1 - r.entre(0, 0.7); }
        m.caixa(a0, y, b0, a1, y + h, b1, c, { ao: a ? 0.92 : 0.8 });
        const ehCru = TIJOLO.includes(c);
        for (const d of ['s', 'n']) {
          const f = new Fachada(m, a0, a1, b0, b1, d, y), w = f.larg / 2;
          f.quad(-w, w, h - 0.2, h, 0.03, ehCru ? CONCRETO : escurece(c, 0.7));
          if (ehCru) for (const u of [-w, w - 0.24]) f.quad(u, u + 0.24, 0, h - 0.2, 0.03, CONCRETO, 0.85, 1);
          const rua = a === 0 && ((d === 'n' && ruaN) || (d === 's' && ruaS && hN - hS < 0.6));
          if (d === 's' || ruaN || a) {
            if (rua) { f.porta(-w * 0.5, 0.9, 2.05, r.item(['#7b4a2e', '#2f6b8a', '#8f2f2a', '#e8e0cf'])); f.janela(w * 0.4, 0.95, 1.0, 1.0, { grade: true }); }
            else if (d === 's') { f.janela(-w * 0.45, 0.9, 0.95, 0.95); if (w > 2.9 && r.chance(0.75)) f.janela(w * 0.45, 0.9, 0.95, 0.95); }
            else if (r.chance(0.5)) f.janela(r.entre(-w * 0.4, w * 0.4), 0.95, 0.9, 0.9);
          }
        }
        y += h;
      }
      caixa.topo = y;
      if (r.chance(0.16)) { m.quad([a0 - 0.2, y + 0.15, b1 + 0.3], [a1 + 0.2, y + 0.15, b1 + 0.3], [a1 + 0.2, y + 0.75, b0], [a0 - 0.2, y + 0.75, b0], '#b9bcc0', 0.9, 1); m.caixa(a0, y, b0, a1, y + 0.2, b1, tinta); }
      else laje(m, a0, a1, b0, b1, y, { bruta: cru || r.chance(0.4) });
    }
    // escadões pintados
    const degrau = ['#e67a58', '#e9b13b', '#3fa79f', '#5a9bd4', '#d8647a', '#8fbc5e'];
    for (const [x0, x1, z0, z1] of ESCADAS) { let k = 0; for (let z = z1; z > z0 + 0.1; z -= 0.9, k++) { const m = obra.em(x0, z), y = relevo(x0 + 1, z), y2 = relevo(x0 + 1, z - 0.9); m.quad([x0, y - 0.02, z], [x1, y - 0.02, z], [x1, y2 + 0.02, z], [x0, y2 + 0.02, z], degrau[k % 6]); m.quad([x0, y2 + 0.02, z], [x1, y2 + 0.02, z], [x1, y2 + 0.02, z - 0.9], [x0, y2 + 0.02, z - 0.9], '#d6ccba'); } }
    poeCaixa(-200, -113, -230, -58); poeCaixa(113, 200, -230, -58); poeCaixa(-200, 200, -230, -187);
    // mirante
    const m = obra.em(0, -178), y = 25;
    for (let x = -24; x < 24; x += 3) { m.bloco(x, y + 0.55, -186.6, 0.16, 1.1, 0.16, '#f4e7cf'); }
    m.caixa(-24, y + 1.0, -186.7, 24, y + 1.12, -186.5, '#e67a58');
    for (const x of [-9, 9]) { m.caixa(x - 2, y + 0.72, -180.6, x + 2, y + 0.8, -179.2, '#fbf1dc'); m.caixa(x - 1.8, y, -180.3, x + 1.8, y + 0.72, -179.5, '#5a9bd4'); poeCaixa(x - 2, x + 2, -180.6, -179.2, y + 0.8, y); for (let k = -1; k <= 1; k++) m.bolota(x + k * 1.1, y + 0.9, -179.9, 0.3, 0.14, 0.3, ['#f4c542', '#e0524d', '#f08cb0'][k + 1], { det: 0 }); }
    placas.solta({ texto: 'MIRANTE DO SABIÁ', sub: 'A MELHOR VISTA DA VILA', fundo: '#23405c', tinta: '#ffd23f', borda: '#ffd23f' }, 0, y + 2.3, -186.4, 7, 1.5, 0);
    for (const x of [-3.2, 3.2]) m.bloco(x, y + 1.9, -186.55, 0.2, 3.8, 0.2, '#7a573a');
    placas.solta({ texto: 'LURDES 80 ANOS', fundo: '#d8647a', tinta: '#ffffff', sombra: '#7d2440' }, 0, y + 2.9, -181.2, 5.4, 0.9, 0, true);
    for (const x of [-2.9, 2.9]) { m.bloco(x, y + 1.95, -181.2, 0.1, 3.9, 0.1, '#e9e6df'); poeCaixa(x - 0.1, x + 0.1, -181.3, -181.1); }
    arvore(-21, -183, y, 1.2); arvore(21, -183, y, 1.2); arvore(-21, -170, y, 1); arvore(21, -170, y, 1);
    for (const z of [-184, -179, -174, -169.5]) bandeirinhas([-22, y + 4.6, z], [22, y + 4.6, z + 1]);
    for (const x of [-22, 22]) for (const z of [-184, -169]) m.bloco(x, y + 2.4, z, 0.12, 4.8, 0.12, '#7a573a');
    placas.solta({ texto: 'MORRO DO SABIÁ', sub: 'SUBA DEVAGAR', fundo: '#1f7a4d', tinta: '#ffffff', borda: '#ffffff' }, 5.6, 2.2, -57.4, 3, 1, 0); m.mat = null; obra.em(5.6, -57.5).bloco(5.6, 1.3, -57.5, 0.12, 2.4, 0.12, '#8b8b90');
  })();

  function bandeirinhas(a, b) {
    const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.55), K = ['#e0524d', '#f4c542', '#4aa3df', '#5cb85c', '#f08cb0', '#ffffff'];
    let ant = null; const m = obra.em((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), dx = (b[0] - a[0]) / n, dz = (b[2] - a[2]) / n;
    for (let k = 0; k <= n; k++) {
      const t = k / n, p = [a[0] + dx * k, a[1] + (b[1] - a[1]) * t - 0.9 * 4 * t * (1 - t) * 0.6, a[2] + dz * k];
      if (ant) { fios.push([...ant, ...p]); const e = 0.32, q = [[p[0] - dx * 0.8, p[1] - 0.02, p[2] - dz * 0.8], [p[0] - dx * 0.4, p[1] - 0.02 - e, p[2] - dz * 0.4], [p[0], p[1] - 0.02, p[2]]]; m.tri(q[0], q[1], q[2], K[k % 6]); m.tri(q[2], q[1], q[0], K[k % 6], 0.85); }
      ant = p;
    }
  }

  // ---------------------------------------------------------------- feira livre (rua x = 0)
  (function feira() {
    const FRUTA = [['#f08a24', '#f4c543', '#6db33f'], ['#d8332f', '#8fbd5e', '#e9d3a4'], ['#f4d03f', '#7a3fa1', '#e67b58'], ['#6db33f', '#c03a2b', '#f08a24']]; material(TX.FRUTA, FRUTA.flat());
    const LONA = [['#d8433b', '#fbf1dc'], ['#2f86c4', '#fbf1dc'], ['#2f9a63', '#fbf1dc'], ['#e9a21f', '#fbf1dc'], ['#7a3fa0', '#fbf1dc']];
    let k = 0;
    for (let z = -37; z < 7; z += 4.9, k++) for (const s of [-1, 1]) {
      if (s > 0 && k === 4) continue; // vão para atravessar
      const m = obra.em(s, z), xi = s * 1.95, xf = s * 4.1, a = Math.min(xi, xf), b = Math.max(xi, xf), z1 = z + 3.7, L2 = LONA[(k + (s > 0 ? 2 : 0)) % 5];
      for (const x of [a + 0.05, b - 0.05]) for (const q of [z + 0.05, z1 - 0.05]) m.bloco(x, 1.2, q, 0.06, 2.4, 0.06, '#8b8b90');
      m.caixa(a + 0.1, 0.62, z + 0.1, b - 0.1, 0.72, z1 - 0.1, '#c98d52', { fundo: true }); m.quad([xi, 0.05, s > 0 ? z + 0.1 : z1 - 0.1], [xi, 0.05, s > 0 ? z1 - 0.1 : z + 0.1], [xi, 0.7, s > 0 ? z1 - 0.1 : z + 0.1], [xi, 0.7, s > 0 ? z + 0.1 : z1 - 0.1].map((v) => v), L2[0], 0.85, 1);
      m.quad([xi, 0.05, s > 0 ? z1 - 0.1 : z + 0.1], [xi, 0.05, s > 0 ? z + 0.1 : z1 - 0.1], [xi, 0.7, s > 0 ? z + 0.1 : z1 - 0.1], [xi, 0.7, s > 0 ? z1 - 0.1 : z + 0.1], L2[0], 0.85, 1);
      const n = 6; for (let i = 0; i < n; i++) { const q0 = z + (3.7 * i) / n, q1 = z + (3.7 * (i + 1)) / n, c = L2[i % 2], mx = (a + b) / 2;
        const e = [a - 0.35, b + 0.35]; m.quad([e[0], 2.25, q0], [e[0], 2.25, q1], [mx, 2.75, q1], [mx, 2.75, q0], c, 0.92, 1); m.quad([e[1], 2.25, q1], [e[1], 2.25, q0], [mx, 2.75, q0], [mx, 2.75, q1], c, 0.92, 1);
        m.quad([e[0], 2.24, q1], [e[0], 2.24, q0], [mx, 2.74, q0], [mx, 2.74, q1], c, 0.55); m.quad([e[1], 2.24, q0], [e[1], 2.24, q1], [mx, 2.74, q1], [mx, 2.74, q0], c, 0.55); }
      const F = FRUTA[(k * 2 + (s > 0 ? 1 : 0)) % 4];
      for (let i = 0; i < 3; i++) for (const o of [0.55, 1.45]) { const q = z + 0.75 + i * 1.1, x = xi + s * o; m.caixa(x - 0.38, 0.72, q - 0.42, x + 0.38, 0.86, q + 0.42, '#a9763f'); m.bolota(x, 0.84, q, 0.37, 0.24, 0.41, F[(i + (o > 1 ? 1 : 0)) % 3], { irreg: 0.08, semente: q + o, det: 1, macio: 1 }); }
      poeCaixa(a, b, z, z1, 0.75);
      if (k % 3 === 1) placas.solta({ texto: ['BANANA R$ 5 A DÚZIA', 'PASTEL + CALDO R$ 12', 'MAMÃO DOCE 3 POR 10'][(k + (s > 0 ? 1 : 0)) % 3], fundo: '#fbf1dc', tinta: '#c0392b', estilo: 'mao' }, xi - s * 0.02, 1.62, (z + z1) / 2, 1.9, 0.42, -s * Math.PI / 2);
    }
    // cavaletes: carro não entra, moto passa no meio
    for (const z of [10.5, -40.5]) for (const s of [-1, 1]) {
      const m = obra.em(s, z), a = s > 0 ? 0.82 : -4.6, b = s > 0 ? 4.6 : -0.82;
      for (let i = 0; i < 6; i++) m.bloco(a + ((b - a) * (i + 0.5)) / 6, 0.85, z, (b - a) / 6, 0.22, 0.06, i % 2 ? '#fbf1dc' : '#e0622f');
      for (const x of [a + 0.3, b - 0.3]) m.bloco(x, 0.45, z, 0.08, 0.9, 0.5, '#e0622f');
      poeCaixa(a, b, z - 0.12, z + 0.12, 1);
    }
    placas.solta({ texto: 'FEIRA LIVRE', sub: 'CARRO NÃO PASSA', fundo: '#e9a21f', tinta: '#7a1f1a', borda: '#7a1f1a' }, 2.7, 1.02, 10.6, 2.6, 0.85, 0, true);
    placas.solta({ texto: 'FEIRA LIVRE', sub: 'CARRO NÃO PASSA', fundo: '#e9a21f', tinta: '#7a1f1a', borda: '#7a1f1a' }, -2.7, 1.02, -40.6, 2.6, 0.85, 0, true);
    for (const z of [11.5, -8, -24, -41]) { bandeirinhas([-5.4, 5.6, z], [5.4, 5.6, z + 1]); for (const x of [-5.4, 5.4]) obra.em(x, z).bloco(x, 2.9, z + (x > 0 ? 1 : 0), 0.1, 5.6, 0.1, '#7a573a'); }
  })();

  // ---------------------------------------------------------------- campo de várzea (C1)
  (function campo() {
    const q = QUADRAS.find((k) => k.uso === 'campo'), { x0, x1, z0, z1 } = q, m = obra.em(35, -15), BR = '#efe6d3';
    const gx0 = x0 + 6, gx1 = x1 - 6, gz0 = z0 + 11, gz1 = z1 - 7, cz = (gz0 + gz1) / 2, cx = (gx0 + gx1) / 2;
    const li = (a, b, c, d) => faixa(a, b, c, d, BR, 0.02);
    li(gx0, gx1, gz0, gz0 + 0.14); li(gx0, gx1, gz1 - 0.14, gz1); li(gx0, gx0 + 0.14, gz0, gz1); li(gx1 - 0.14, gx1, gz0, gz1); li(cx - 0.07, cx + 0.07, gz0, gz1);
    for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283, b = ((k + 1) / 20) * 6.283, p = (g, d) => [cx + Math.cos(g) * d, Y + 0.02, cz - Math.sin(g) * d]; dec.quad(p(a, 4.6), p(b, 4.6), p(b, 4.46), p(a, 4.46), BR); }
    for (const [gx, s] of [[gx0, 1], [gx1, -1]]) {
      li(Math.min(gx, gx + s * 6), Math.max(gx, gx + s * 6), cz - 6, cz - 5.86); li(Math.min(gx, gx + s * 6), Math.max(gx, gx + s * 6), cz + 5.86, cz + 6); li(gx + s * 6 - 0.07, gx + s * 6 + 0.07, cz - 6, cz + 6);
      for (const z of [cz - 2.4, cz + 2.4]) { m.bloco(gx, Y + 1.1, z, 0.12, 2.2, 0.12, '#f7f3ea'); poeCaixa(gx - 0.1, gx + 0.1, z - 0.1, z + 0.1, 2.4); }
      m.bloco(gx, Y + 2.2, cz, 0.12, 0.12, 4.92, '#f7f3ea');
      for (let k = 0; k <= 8; k++) { const z = cz - 2.4 + k * 0.6; fios.push([gx, Y + 2.2, z, gx - s * 1.3, Y, z]); } for (let k = 1; k < 5; k++) { const t = k / 5; fios.push([gx - s * 1.3 * t, Y + 2.2 * (1 - t), cz - 2.4, gx - s * 1.3 * t, Y + 2.2 * (1 - t), cz + 2.4]); }
    }
    // muro pintado e arquibancada
    const mar = function mural(g, w, h) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w * 0.18, h * 0.5, h * 0.3, 0, 7); g.fill(); ['#1d6fa5', '#2f9ac0', '#7fd0d8'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.62 + i * 0.13) + Math.sin(x * 0.04 + i * 1.6) * h * 0.07); g.lineTo(w, h); g.fill(); }); };
    m.caixa(x0 + 3, Y, z0 + 0.4, x1 - 3, 2.7, z0 + 0.7, '#e67a58', { ao: 0.8 }); poeCaixa(x0 + 3, x1 - 3, z0 + 0.4, z0 + 0.7, 2.7);
    placas.solta({ texto: 'UNIÃO DA VILA F.C.', fundo: '#e67a58', tinta: '#fff6df', sombra: '#8f3a22', desenho: mar }, cx, 0.4, z0 + 0.72, 13, 2.2, 0, false);
    placas.solta({ texto: 'JOGA BONITO, RESPEITA O VIZINHO', fundo: '#3fa79f', tinta: '#ffffff' }, cx - 16, 0.9, z0 + 0.72, 12, 1, 0); placas.solta({ texto: 'DOMINGO TEM CHURRASCO', fundo: '#e9b13b', tinta: '#7a1f1a' }, cx + 16, 0.9, z0 + 0.72, 12, 1, 0);
    for (let k = 0; k < 3; k++) m.caixa(cx - 10, Y + k * 0.42, z0 + 5.6 - k * 0.9, cx + 10, Y + 0.42 + k * 0.42, z0 + 6.5 - k * 0.9, k % 2 ? '#c9bfae' : '#d9d0c0'); poeCaixa(cx - 10, cx + 10, z0 + 3.8, z0 + 6.5, 1.5);
    for (const [x, z] of [[x0 + 2.5, z1 - 2.5], [x1 - 2.5, z1 - 2.5], [x0 + 2.5, z0 + 5], [x1 - 2.5, z0 + 5]]) { m.cil(x, Y, z, 0.12, 0.09, 8, 6, '#9a9aa0'); m.bloco(x, 8.2, z, 1.6, 0.5, 0.2, '#fff3c4'); poeCaixa(x - 0.15, x + 0.15, z - 0.15, z + 0.15); }
    for (let x = x0 + 8; x < x1 - 4; x += 9) arvore(x, z1 - 2, Y, 0.85);
  })();

  // ---------------------------------------------------------------- praça e capela (B1)
  (function praca() {
    const q = QUADRAS.find((k) => k.uso === 'praca'), m = obra.em(-35, -15), cx = -35, cz = -10;
    faixa(q.x0, q.x1, cz - 1.6, cz + 1.6, '#cbbfa9', 0.02); faixa(cx - 1.8, cx + 1.8, -26, q.z1, '#cbbfa9', 0.024);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, b = ((k + 1) / 16) * 6.283; dec.tri([cx, Y + 0.03, cz], [cx + Math.cos(a) * 6.5, Y + 0.03, cz - Math.sin(a) * 6.5], [cx + Math.cos(b) * 6.5, Y + 0.03, cz - Math.sin(b) * 6.5], k % 2 ? '#d8ccb6' : '#c4b698'); }
    // coreto
    m.cil(cx, Y, cz, 3, 2.9, 0.5, 8, '#e9dfcc', { topo: '#c98d52' }); for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 6.283; m.bloco(cx + Math.sin(a) * 2.6, 2.1, cz + Math.cos(a) * 2.6, 0.14, 3, 0.14, '#ffffff'); }
    m.cil(cx, 3.6, cz, 3.4, 0.2, 1.5, 8, '#c1603a', { f0: 0.9 }); m.bolota(cx, 5.2, cz, 0.2, 0.25, 0.2, '#e9b13b', { det: 0 }); poeCaixa(cx - 2.3, cx + 2.3, cz - 2.3, cz + 2.3, 4.5);
    // capela
    const f = new Fachada(m, cx - 5, cx + 5, -40, -27, 's', Y);
    m.caixa(cx - 5, Y, -40, cx + 5, 6.2, -27, '#fbf6ea', { ao: 0.85 }); m.telhado(cx - 5.3, cx + 5.3, -40.2, -26.8, 6.2, 2.8, '#c1603a', 'z', '#fbf6ea');
    m.caixa(cx - 1.5, 6.2, -29.4, cx + 1.5, 11.4, -26.7, '#fbf6ea'); m.cil(cx, 11.4, -28.05, 2.1, 0.05, 2.4, 4, '#2f86c4'); m.bloco(cx, 14.4, -28.05, 0.12, 1.4, 0.12, '#e9b13b'); m.bloco(cx, 14.6, -28.05, 0.7, 0.12, 0.12, '#e9b13b');
    f.porta(0, 2, 3, '#2f6b8a'); for (const u of [-3.2, 3.2]) f.janela(u, 2.2, 0.9, 1.9, { moldura: '#2f86c4' }); f.quad(-5, 5, 0, 0.6, 0.02, '#2f86c4'); for (const u of [-5, 4.75]) f.quad(u, u + 0.25, 0, 6, 0.03, '#2f86c4');
    m.quad([cx - 0.6, 8.6, -26.66], [cx + 0.6, 8.6, -26.66], [cx + 0.6, 10.2, -26.66], [cx - 0.6, 10.2, -26.66], '#54483e');
    poeCaixa(cx - 5, cx + 5, -40, -26.7, 9);
    for (const [x, z] of [[-57, -36], [-57, -24], [-13, -36], [-13, -24], [-57, 4], [-13, 4], [-50, 8], [-20, 8], [-49, -18], [-21, -18]]) { arvore(x, z, Y, r.entre(1.1, 1.5)); poeCaixa(x - 0.3, x + 0.3, z - 0.3, z + 0.3); }
    for (const [x, z] of [[-43, -5], [-27, -5], [-43, -15], [-27, -15]]) { m.caixa(x - 1, Y + 0.4, z - 0.25, x + 1, Y + 0.5, z + 0.25, '#c98d52', { fundo: true }); for (const s of [-0.8, 0.8]) m.bloco(x + s, Y + 0.2, z, 0.14, 0.4, 0.4, CONCRETO); poeCaixa(x - 1, x + 1, z - 0.25, z + 0.25, 0.7); }
    // carrinho de milho
    m.caixa(-31.5, 0.5, 6.5, -29.9, 1.25, 7.6, '#e9b13b', { fundo: true, topo: '#d9d2c4' }); for (const x of [-31.4, -30]) m.bloco(x, 1.75, 7.05, 0.05, 1.1, 0.05, '#8b8b90'); m.cil(-30.7, 2.2, 7.05, 1.2, 0.06, 0.5, 8, '#d8433b'); m.cil(-31.55, 0.42, 7.05, 0.32, 0.32, 0.06, 10, '#26242a', { eixo: 'x' }); poeCaixa(-31.6, -29.8, 6.4, 7.7, 1.3);
    placas.solta({ texto: 'MILHO VERDE', fundo: '#2f9a63', tinta: '#ffe45e' }, -30.7, 0.62, 7.63, 1.5, 0.45, 0);
  })();

  // ---------------------------------------------------------------- orla
  (function orla() {
    // mosaico próprio do calçadão: losangos de maracujá
    for (let x = -160; x < 160; x += 4) for (const [z, h] of [[99, '#5f9f8f'], [102, '#e0953a'], [105 - 0.6, '#5f9f8f']]) { const w = 1.5, d = 0.8, y = Y + 0.02; dec.quad([x, y, z + d], [x + w, y, z], [x, y, z - d], [x - w, y, z], h); }
    for (let x = -152; x <= 152; x += 19) coqueiro(x + r.entre(-2, 2), 104.6, Y);
    for (let k = 0; k < 14; k++) coqueiro(r.entre(-150, 150), r.entre(109, 113), relevo(0, 111), 0.9);
    // quiosques
    for (const [x, nome, c] of [[-60, 'COCO GELADO', '#2f9a63'], [78, 'QUIOSQUE DO MARÉ MANSA', '#1d6fa5'], [-124, 'PEIXE FRITO', '#d8622b']]) {
      const m = obra.em(x, 103), z = 104.4; m.caixa(x - 2, Y, z - 1.4, x + 2, 1.15, z + 1.4, c, { topo: '#f1e2c4' }); m.caixa(x - 1.2, 1.15, z - 0.8, x + 1.2, 2.5, z + 0.8, '#fbf1dc'); m.cil(x, 2.4, z, 3.3, 0.15, 1.6, 10, '#c9a25c', { f0: 0.75 }); placas.solta({ texto: nome, fundo: c, tinta: '#fff6df' }, x, 0.35, z - 1.43, 3.4, 0.62, Math.PI); poeCaixa(x - 2, x + 2, z - 1.4, z + 1.4, 3); }
    // guarda-sóis
    const K = ['#e0524d', '#f4c542', '#2f86c4', '#5cb85c', '#f08c4a', '#d8647a'];
    for (let k = 0; k < 30; k++) { const x = -145 + k * 10 + r.entre(-2.5, 2.5), z = r.entre(116, 129); if (x > 24 && x < 44 && z < 122) continue; const m = obra.em(x, z), y = relevo(x, z), c = K[k % 6];
      m.bloco(x, y + 1.05, z, 0.05, 2.1, 0.05, '#f7f3ea'); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, b = ((i + 1) / 8) * 6.283, p = (g) => [x + Math.sin(g) * 1.35, y + 1.85, z + Math.cos(g) * 1.35]; m.tri([x, y + 2.35, z], p(a), p(b), i % 2 ? c : '#fbf6ea'); m.tri([x, y + 2.33, z], p(b), p(a), i % 2 ? c : '#fbf6ea', 0.6); }
      const s = r.chance(0.5) ? 1 : -1; m.quad([x + s * 1 - 0.35, y + 0.04, z + 0.9], [x + s + 0.35, y + 0.04, z + 0.9], [x + s + 0.35, y + 0.04, z - 0.9], [x + s - 0.35, y + 0.04, z - 0.9], K[(k + 2) % 6]); poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1, y + 1.5); }
    // barco na areia e rede
    { const m = obra.em(-20, 126), y = relevo(-20, 126); m.tronco(-20, y + 0.05, 124.2, 128.4, 0.35, y + 0.95, 123.4, 129.6, 0.95, '#2f86c4', '#e9dfcc'); m.caixa(-20.9, y + 0.8, 124.2, -19.1, y + 0.98, 128.6, '#e0524d'); poeCaixa(-21, -19, 123.4, 129.6, y + 1.2); placas.solta({ texto: 'ESPERANÇA', fundo: '#2f86c4', tinta: '#ffffff' }, -19.2, y + 0.42, 126.4, 1.8, 0.36, Math.PI / 2); }
    { const m = obra.em(-80, 121), y = relevo(-80, 121); for (const z of [116.5, 125.5]) { m.bloco(-80, y + 1.2, z, 0.1, 2.6, 0.1, '#e9b13b'); poeCaixa(-80.1, -79.9, z - 0.1, z + 0.1); } for (let k = 0; k <= 4; k++) fios.push([-80, y + 1.5 + k * 0.22, 116.5, -80, y + 1.5 + k * 0.22, 125.5]); for (let z = 116.5; z <= 125.5; z += 0.5) fios.push([-80, y + 1.5, z, -80, y + 2.38, z]); }
    for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) obra.em(s * 162, 120).bolota(s * r.entre(157, 176), -1 + r.entre(0, 1.2), r.entre(104, 158), r.entre(3, 6), r.entre(2, 5), r.entre(3, 6), r.item(['#8d8478', '#7d766c', '#9b9184']), { semente: k, irreg: 0.25 }); poeCaixa(s > 0 ? 156 : -200, s > 0 ? 200 : -156, 97, 200); }
    { const m = obra.em(0, 98), mm = 'VILA MARACUJÁ'; for (const x of [-10.2, 10.2]) m.bloco(x, 1.5, 104, 0.3, 2.9, 0.3, '#e67a58'); placas.solta({ texto: mm, fundo: '#e9b13b', tinta: '#7a1f4d', sombra: '#ffe9a8', borda: '#7a1f4d' }, 0, 1.2, 104, 9, 1.7, Math.PI, true); m.caixa(-4.6, Y, 103.9, 4.6, 1.2, 104.1, '#e67a58'); for (const x of [-10.2, 10.2]) poeCaixa(x - 0.2, x + 0.2, 103.8, 104.2); poeCaixa(-4.6, 4.6, 103.85, 104.15, 3); }
  })();

  // ---------------------------------------------------------------- postes e gatos de luz
  (function postes() {
    const catenaria = (a, b, q = 0.7) => { const N = 6; let p = a; for (let k = 1; k <= N; k++) { const t = k / N, n = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - q * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; fios.push([...p, ...n]); p = n; } };
    const poste = (x, z, y, ex, ez) => { const m = obra.em(x, z); m.cil(x, y - 0.3, z, 0.15, 0.1, 8.3, 6, '#a9a499'); m.bloco(x, y + 7.4, z, ex ? 0.12 : 1.9, 0.12, ex ? 1.9 : 0.12, '#7a6a55'); if (r.chance(0.35)) m.cil(x + 0.3, y + 5.7, z, 0.25, 0.25, 0.7, 8, '#8f959b'); m.bloco(x + ez * 0.8, y + 6.7, z + ex * 0.8, ez ? 1.6 : 0.09, 0.09, ex ? 1.6 : 0.09, '#8b8b90'); m.bloco(x + ez * 1.6, y + 6.6, z + ex * 1.6, 0.34, 0.12, 0.34, '#fff3c4'); poeCaixa(x - 0.16, x + 0.16, z - 0.16, z + 0.16, y + 7); };
    // poste nunca no meio da pista: escorrega ao longo da linha até achar calçada (na viela, encostado na parede)
    const pista = (x, z) => [T.ASFALTO, T.VIELA, T.ESCADA].includes(tipoEm(x, z)), atrapalha = (x, z) => [-0.9, 0, 0.9].some((d) => (pista(x + d, z) && !(tipoEm(x + d, z) === T.VIELA && !pista(x + d, z - 1))) || (pista(x, z + d) && tipoEm(x, z + d) === T.ASFALTO && Math.abs(d) < 0.3));
    const ajusta = ([x, z], ex) => { for (let k = 0; k < 24; k++) { const d = Math.ceil(k / 2) * (k % 2 ? 1 : -1), q = ex ? [x + d, z] : [x, z + d]; if (!atrapalha(...q)) return q; } return null; };
    const linha = (pts, ex, ez) => { let ant = null; for (const par of pts) { const q = ajusta(par, ex); if (!q) continue; const [x, z] = q; const y = relevo(x, z); poste(x, z, y, ex, ez); if (ant) for (const [o, h] of [[-0.8, 7.45], [0, 7.5], [0.8, 7.45], [0.1, 6.2], [0.12, 5.9], [0.1, 6.0]]) catenaria([ant[0] + (ez ? o : 0), ant[2] + h, ant[1] + (ex ? o : 0)], [x + (ez ? o : 0), y + h, z + (ex ? o : 0)], h > 7 ? 0.5 : 0.9); ant = [x, z, y]; } };
    const faz = (a, b, p) => { const l = []; for (let u = a; u <= b; u += p) l.push(u); return l; };
    linha(faz(-128, 132, 26).map((x) => [x, 25.4]), 1, 0); linha(faz(-128, 132, 26).map((x) => [x, 82.6]), 1, 0); linha(faz(-130, 130, 26).map((x) => [x, -55.4]), 1, 0);
    linha(faz(-36, 76, 28).map((z) => [-64.6, z]), 0, 1); linha(faz(-36, 76, 28).map((z) => [75.4, z]), 0, 1);
    linha(faz(-108, 108, 24).map((x) => [x, -98.7]), 1, 0); linha(faz(-108, 108, 24).map((x) => [x, -138.7]), 1, 0);
    for (let k = 0; k < 90; k++) { const x = r.entre(-108, 108), z = r.item([-95, -135]) + 3.6, x2 = x + r.entre(-9, 9), z2 = z + r.entre(6, 22), y = relevo(x, z), y2 = relevo(limita(x2, -112, 112), z2, T.MORRO); catenaria([x, y + r.entre(5, 7), z], [x2, y2 + r.entre(5.4, 8), z2], r.entre(0.3, 1)); }
  })();

  // ---------------------------------------------------------------- horizonte
  (function horizonte() {
    const m = obra.em(0, -300), V = ['#5f9150', '#6d9c5a', '#7ba86b'];
    for (let k = 0; k < 26; k++) { const x = -330 + k * 26 + r.entre(-10, 10), l = Math.abs(x) > 170; m.bolota(x, -8, -r.entre(l ? 205 : 235, 300), r.entre(34, 58), r.entre(48, 92), r.entre(24, 40), r.item(V), { semente: k, irreg: 0.13, det: 3, macio: 0.9 }); }
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) obra.em(s * 300, 0).bolota(s * r.entre(215, 262), -6, -200 + k * 38 + r.entre(-10, 10), r.entre(26, 44), r.entre(20, 52), r.entre(26, 40), r.item(V), { semente: k + s * 9, irreg: 0.13, det: 3, macio: 0.9 });
    for (const s of [-1, 1]) for (let k = 0; k < 26; k++) { const x = s * r.entre(118, 172), z = r.entre(-205, -62); arvore(x, z, relevo(x, z), r.entre(1.2, 1.9)); }
    for (const [x, z, a, h] of [[-150, 420, 40, 26], [-95, 450, 24, 15], [190, 460, 55, 34]]) obra.em(0, 420).bolota(x, -4, z, a, h, a * 0.6, '#6f9f7c', { semente: x, irreg: 0.2 });
  })();

  // ---------------------------------------------------------------- carros e motos parados
  (function parados() {
    const mm = new THREE.Matrix4(), CORES = ['#c0392b', '#e9e6df', '#2f5f8a', '#3a3a42', '#7f8a3a', '#d9a441', '#8a8f96'];
    const estaciona = (x, z, yaw, faz, w, c) => { const m = frota.em(x, z), y = relevo(x, z); m.mat = mm.clone().makeRotationY(yaw).setPosition(x, y, z); faz(m); m.mat = null; const h = Math.abs(Math.sin(yaw)) > 0.5; poeCaixa(x - (h ? c : w), x + (h ? c : w), z - (h ? w : c), z + (h ? w : c), y + 1.4); };
    const H = Math.PI / 2, carro = (t, op) => (m) => carroInteiro(m, t, r.item(CORES), { simples: true, ...op });
    for (const [x, z, yaw, t] of [[-100, 16.2, -H, 'hatch'], [-88, 16.2, -H, 'seda'], [112, 16.2, -H, 'picape'], [92, 23.8, H, 'hatch'], [-120, 23.8, H, 'seda'], [-66.2, 40, 0, 'hatch'], [-66.2, 66, 0, 'picape'], [-3.8, 36, Math.PI, 'seda'], [-3.8, 52, Math.PI, 'hatch'], [3.8, 66, 0, 'hatch'], [66.2, -36, Math.PI, 'seda'], [-73.8, -30, Math.PI, 'hatch'], [-73.8, 32, Math.PI, 'hatch']]) estaciona(x, z, yaw, carro(t, { rack: t === 'hatch' && r.chance(0.3) }), 0.85, 2.1);
    for (const [x, z, c] of [[43.5, 26.4, '#2f5f8a'], [45, 26.4, '#c0392b'], [-98, 81.4, '#3a3a42']]) estaciona(x, z, r.entre(-0.3, 0.3), (m) => motoInteira(m, c, {}, new THREE.Matrix4()), 0.35, 0.95);
    for (const x of [-52, -14, 88, 50]) estaciona(x, -96.5 + (x === 88 ? 0 : 0), H, (m) => motoInteira(m, r.item(CORES), {}, new THREE.Matrix4()), 0.35, 0.95);
  })();

  // buraco avisado do jeito brasileiro: cadeira e galho fincados nele
  for (const b of BURACOS) if (b.avisado) { const m = obra.em(b.x, b.z); m.cil(b.x, -0.1, b.z, 0.04, 0.03, 1.5, 5, '#7a573a'); m.bolota(b.x, 1.5, b.z, 0.45, 0.4, 0.45, '#5ca148', { det: 0 }); m.bloco(b.x + 0.35, 0.4, b.z, 0.42, 0.05, 0.42, '#f7f3ea'); m.bloco(b.x + 0.54, 0.66, b.z, 0.05, 0.5, 0.42, '#f7f3ea'); for (const [i, j] of [[0.17, -0.17], [0.53, -0.17], [0.17, 0.17], [0.53, 0.17]]) m.bloco(b.x + i, 0.2, b.z + j, 0.05, 0.4, 0.05, '#e6e0d2'); poeCaixa(b.x - 0.1, b.x + 0.6, b.z - 0.25, b.z + 0.25, 1.2); }
  // mesas do bar
  for (const [x, z] of [[-110, 81.4], [-101, 81.4], [-105.5, 82]]) { const m = obra.em(x, z); m.bloco(x, Y + 0.72, z, 0.75, 0.05, 0.75, '#f4c542'); m.bloco(x, Y + 0.36, z, 0.08, 0.72, 0.08, '#e9b13b'); poeCaixa(x - 0.38, x + 0.38, z - 0.38, z + 0.38, 0.9); for (const s of [-0.75, 0.75]) { m.bloco(x + s, Y + 0.42, z, 0.4, 0.05, 0.4, '#f4c542'); m.bloco(x + s * 1.25, Y + 0.68, z, 0.05, 0.5, 0.4, '#f4c542'); m.bloco(x + s, Y + 0.2, z, 0.3, 0.4, 0.3, '#d9a72f'); } }

  // ---------------------------------------------------------------- entrega para a cena
  const mat = materialCenario(), matDec = materialCenario({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  obra.entrega(cena, mat, true);
  frota.entrega(cena, lataria, true);
  const md = new THREE.Mesh(dec.geo(true), matDec);
  md.receiveShadow = true; md.matrixAutoUpdate = false; cena.add(md);
  placas.entrega(cena);
  const gf = new THREE.BufferGeometry();
  gf.setAttribute('position', new THREE.Float32BufferAttribute(fios.flat(), 3));
  const mf = new THREE.LineSegments(gf, new THREE.LineBasicMaterial({ color: '#2f2c33', transparent: true, opacity: 0.75 }));
  mf.matrixAutoUpdate = false; cena.add(mf);
}
