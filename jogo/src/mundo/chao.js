// Chão da vila inteira: cidade em grade, morro degrau por degrau, mata e parque da lagoa.
// Só usa o mapa: mudou a rua lá, muda aqui.
import { cor } from './malha.js';
import { K, r, em, sobre, faixa, limita, Y } from './pecas.js';
import { T, MUNDO, RETANGULOS, XS, ZS, VIELAS, ESCADAS, BECOS, LOMBADAS, BURACOS, RAMPAS, TRILHA, CONDOMINIO, relevo, tipoEm } from './mapa.js';

const CORES = {
  [T.MATO]: '#6f9f45', [T.ASFALTO]: '#5d5b63', [T.CALCADA]: '#bdb3a2', [T.LOTE]: '#a99b86', [T.TERRA]: '#c08a55', [T.AREIA]: '#f1d99b', [T.VIELA]: '#8f877d', [T.ESCADA]: '#c9bfae',
  [T.CALCADAO]: '#e6dcc6', [T.MORRO]: '#9a7b58', [T.GRAMA]: '#7db04c', [T.BECO]: '#9c958a', [T.DEGRAU]: '#878077', [T.PARALELO]: '#8d857c', [T.DECK]: '#a0713f',
};
const ruido = (x, z) => 1 + 0.05 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11) + 0.03 * Math.sin(x * 1.7 + z * 2.3);
const MEIO_FIO = '#d8d0c0';

/** Junta cortes obrigatórios e completa os vãos com o passo pedido. */
function linhas(cortes, passo) {
  const l = [...new Set(cortes)].sort((a, b) => a - b), f = [l[0]];
  for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], n = Math.max(1, Math.ceil((b - a) / passo((a + b) / 2))); for (let k = 1; k <= n; k++) f.push(a + ((b - a) * k) / n); }
  return f;
}
/** Um retalho do chão, sempre na altura do tipo t. */
function celula(x0, x1, z0, z1, t, fundo = 0) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2), k = cor(CORES[t]), h = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => [x, relevo(x, z, t) - fundo, z]);
  const u = [h[2][0] - h[0][0], h[2][1] - h[0][1], h[2][2] - h[0][2]], v = [h[3][0] - h[1][0], h[3][1] - h[1][1], h[3][2] - h[1][2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n), b = h.map((p) => m.vert(...p, n[0] / l, n[1] / l, n[2] / l, k, ruido(p[0], p[2])));
  m.face(b[1], b[2], b[0]); m.face(b[2], b[3], b[0]);
}
/** Meio-fio: só o lado mais alto desenha, olhando o vizinho pelo mapa. */
function bordas(x0, x1, z0, z1, t) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2), e = 0.05, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  for (const [a, b, vx, vz] of [[[x0, z1], [x1, z1], mx, z1 + e], [[x1, z0], [x0, z0], mx, z0 - e], [[x1, z1], [x1, z0], x1 + e, mz], [[x0, z0], [x0, z1], x0 - e, mz]]) {
    const t2 = tipoEm(vx, vz); if (t2 === t) continue;
    const ha = relevo(...a, t), hb = relevo(...b, t), ga = relevo(...a, t2), gb = relevo(...b, t2); if (ha + hb - ga - gb < 0.02) continue;
    m.quad([a[0], ga - 0.02, a[1]], [b[0], gb - 0.02, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]], MEIO_FIO, 0.75, 1);
  }
}
function grade(X, Z, serve) {
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
    const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1], t = tipoEm((x0 + x1) / 2, (z0 + z1) / 2); if (serve && !serve(t)) continue;
    celula(x0, x1, z0, z1, t); bordas(x0, x1, z0, z1, t);
  }
}

export function chao() {
  // cidade e praia
  const xs = [MUNDO.x0, MUNDO.x1], zs = [-58, MUNDO.z1];
  for (const [t, x0, x1, z0, z1] of RETANGULOS) if (t !== T.BECO && t !== T.DEGRAU && z1 > -58) { xs.push(x0, x1); if (z0 >= -58) zs.push(z0); zs.push(z1); }
  grade(linhas(xs, (x) => (x > -63 && x < -7 ? 4 : 12)), linhas(zs, (z) => (z > 106 ? 8 : 12)));

  // morro: ruas e escadões em grade, becos um a um, barro por baixo de tudo
  const zn = linhas([-260, -190, -187, -167, -139, -131, -99, -91, -61, -58, ...ESCADAS.flatMap((e) => [e[2], e[3]]), ...VIELAS.flatMap((v) => [v[2], v[3]])].filter((z) => z >= -260 && z <= -58), (z) => (z > -170 ? 3.2 : 7));
  const xm = linhas([-148, 148, ...VIELAS.flatMap((v) => [v[0], v[1]]), ...ESCADAS.flatMap((e) => [e[0], e[1]])], () => 24);
  grade(xm, zn, (t) => t === T.VIELA || t === T.ESCADA || t === T.MATO || t === T.CALCADA);
  for (let i = 1; i < xm.length; i++) for (let j = 1; j < zn.length; j++) { const z = (zn[j] + zn[j - 1]) / 2, t = tipoEm((xm[i] + xm[i - 1]) / 2, z); if (z > -190 && t !== T.VIELA && t !== T.ESCADA && t !== T.CALCADA) celula(xm[i - 1], xm[i], zn[j - 1], zn[j], T.MORRO, 0.16); }
  for (const b of BECOS) {
    if (b.z1 > -58) continue; // na Baixada o quarteirão inteiro já é cimento
    if (b.eixo === 'x') { for (let x = b.x0; x < b.x1 - 0.1; x += 12) celula(x, Math.min(b.x1, x + 12), b.z0, b.z1, T.BECO); continue; }
    const n = Math.max(2, Math.round((b.z1 - b.z0) / 0.95)), p = (b.z1 - b.z0) / n, k = CORES[T.DEGRAU];
    for (let q = 0; q < n; q += 3) celula(b.x0, b.x1, b.z1 - p * Math.min(n, q + 3), b.z1 - p * q, T.DEGRAU, 0.13);
    // degraus de verdade, só de perto
    for (let q = 0; q < n; q++) {
      const za = b.z1 - p * q, zb = za - p, m = em(b.x0, za).det, y0 = relevo(b.x0, za + p * 0.5, T.DEGRAU), y1 = relevo(b.x0, za - p * 0.5, T.DEGRAU);
      m.quad([b.x0, y0 - 0.02, za], [b.x1, y0 - 0.02, za], [b.x1, y1, za], [b.x0, y1, za], '#6f6860', 0.8, 1); m.quad([b.x0, y1, za], [b.x1, y1, za], [b.x1, y1, zb], [b.x0, y1, zb], k, 1.05, 0.95);
    }
  }
  // escadões pintados
  const DEGRAU = ['#e67a58', '#e9b13b', '#3fa79f', '#5a9bd4', '#d8647a', '#8fbc5e'];
  for (const [x0, x1, z0, z1] of ESCADAS) { let q = 0; for (let z = z1; z > z0 + 0.1; z -= 0.9, q++) { const m = em(x0, z), y = relevo(x0 + 1, z + 0.45), y2 = relevo(x0 + 1, z - 0.45); m.quad([x0, y, z], [x1, y, z], [x1, y2 + 0.02, z], [x0, y2 + 0.02, z], DEGRAU[q % 6]); m.quad([x0, y2 + 0.02, z], [x1, y2 + 0.02, z], [x1, y2 + 0.02, z - 0.9], [x0, y2 + 0.02, z - 0.9], '#d6ccba'); } }

  // mata do oeste e parque do leste: mesmas linhas de z do morro, para não abrir fresta na divisa
  const flor = (z) => (z < -60 ? 1 : 1);
  grade(linhas([MUNDO.x0, -372, -148], () => 8 * flor(0)), zn); grade(linhas([148, 166, 352, MUNDO.x1], (x) => (x > 160 && x < 345 ? 5.2 : 9)), zn);
  // terra além do mapa, para o horizonte não ficar vazio
  for (const [x0, x1, z0, z1] of [[-900, 900, -700, -259], [-900, -399, -260, 100], [399, 900, -260, 100]]) K.fora.push([x0, x1, z0, z1]);

  // trilha que sobe a mata
  for (let i = 1; i < TRILHA.length; i++) {
    const [ax, az] = TRILHA[i - 1], [bx, bz] = TRILHA[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 2.6), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let k = 0; k < n; k++) { const p = (d, w) => { const x = ax + ux * d - uz * w, z = az + uz * d + ux * w; return [x, relevo(x, z, T.TERRA) + 0.1, z]; }, a = (L * k) / n - 0.4, b = (L * (k + 1)) / n + 0.4, w = 1.7 + 0.3 * Math.sin(k * 1.7 + i); K.dec.em(ax, az).quad(p(a, w), p(b, w), p(b, -w), p(a, -w), k % 2 ? '#c08a55' : '#a9835a'); }
  }
}

export function marcas() {
  const AM = '#e8b73b', BR = '#e9e6de', FEIRA = 0;
  const vaos = (c, de, ate, folga = 8) => { const l = []; for (let i = 0; i < c.length - 1; i++) if (c[i] >= de && c[i + 1] <= ate) l.push([c[i] + folga, c[i + 1] - folga]); return l; };
  for (const { c, m: meia } of ZS) for (const [x0, x1] of vaos(XS, -350, 350)) {
    if (c === 20 && x0 > 215) continue; // paralelepípedo não leva faixa
    for (let x = x0; x < x1 - 1; x += 4.5) { if (meia === 7) { faixa(x, x + 2, c - 3.55, c - 3.43, BR); faixa(x, x + 2, c + 3.43, c + 3.55, BR); } else faixa(x, x + 2.2, c - 0.07, c + 0.07, AM); }
    if (meia === 7) for (let x = x0; x < x1; x += 9) { const b = Math.min(x1, x + 9); faixa(x, b, c - 0.2, c - 0.08, AM); faixa(x, b, c + 0.08, c + 0.2, AM); }
    for (const xf of [x0 - 1.4, x1 - 0.6]) for (let z = c - meia + 0.6; z < c + meia - 0.4; z += 1.1) faixa(xf, xf + 2, z, z + 0.55, BR);
  }
  for (const c of XS) for (const [z0, z1] of [[-42, 12], [28, 80]]) {
    if (c === 285 && z0 < 0) continue;
    if (c !== FEIRA || z0 > 0) for (let z = z0; z < z1 - 1; z += 4.5) faixa(c - 0.07, c + 0.07, z, z + 2.2, AM);
    for (const zf of [z0 - 1.4, z1 - 0.6]) for (let x = c - 4.4; x < c + 4.6; x += 1.1) faixa(x, x + 0.55, zf, zf + 2, BR);
  }
  // remendos, manchas de óleo e bueiros
  for (let k = 0; k < 120; k++) {
    const h = r.chance(0.5), a = h ? r.item([-50, 20, 90]) : r.item(XS), u = h ? r.entre(-340, 210) : r.entre(-40, 78), d = r.entre(-3.4, 3.4), w = r.entre(1, 2.6), q = r.entre(0.7, 1.5), x = h ? u : a + d, z = h ? a + d : u;
    if (tipoEm(x + w, z + q) === T.ASFALTO && tipoEm(x, z) === T.ASFALTO && !(Math.abs(z + 50) < 6 && x > -64 && x < -6)) faixa(x, x + w, z, z + q, r.item(['#504e56', '#6a676e']), 0.012);
  }
  for (const [x, z] of [[-90, 20], [30, 90], [-68, -20], [72, 40], [100, -50], [-2, 60], [-250, 20], [-212, 60], [180, 20], [213, -20], [-318, 90]]) K.dec.em(x, z).cil(x, sobre(x, z, 0), z, 0.42, 0.42, 0.02, 12, '#46444b');
  // buracos
  for (const b of BURACOS) for (const [f, hex, a, s, k0, k1] of [[1.2, tipoEm(b.x, b.z) === T.VIELA ? '#9c958a' : '#6a676e', 0.016, 0.1, 0.8, 0.95], [0.98, '#7d766c', 0.024, 0.2, 0.62, 0.86], [0.8, '#857460', 0.029, 0.22, 0.55, 0.8], [0.4, '#68777c', 0.033, 0.3, 0.72, 0.6]]) {
    const n = 14, p = (i) => { const j = i % n, g = (j / n) * Math.PI * 2, q = b.r * f * (0.9 + s * (Math.sin(j * 2.4 + b.x) * 0.6 + Math.sin(j * 5.1 + b.z) * 0.4)); return [b.x + Math.cos(g) * q, sobre(b.x + Math.cos(g) * q, b.z - Math.sin(g) * q, a), b.z - Math.sin(g) * q]; }, m = K.dec.em(b.x, b.z);
    for (let i = 0; i < n; i++) m.tri([b.x, sobre(b.x, b.z, a), b.z], p(i), p(i + 1), hex, k0, k1);
  }
  // lombadas listradas
  for (const l of LOMBADAS) {
    const N = Math.round((l.meia * 2) / 0.7), S = 8, hh = (d) => 0.13 * Math.cos((d / 3) * Math.PI) ** 2 + 0.02, X = l.eixo === 'x', m = K.dec.em(l.x, l.z);
    const p = (a, d) => { const x = X ? l.x + d : l.x + a, z = X ? l.z + a : l.z + d; return [x, relevo(X ? x : limita(x, l.x - l.meia + 0.01, l.x + l.meia - 0.01), X ? limita(z, l.z - l.meia + 0.01, l.z + l.meia - 0.01) : z) + hh(d), z]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) {
      const a0 = -l.meia + (i * l.meia * 2) / N, a1 = -l.meia + ((i + 1) * l.meia * 2) / N, d0 = -1.5 + (3 * j) / S, d1 = -1.5 + (3 * (j + 1)) / S, hex = i % 2 ? '#efc02f' : '#38363d';
      X ? m.quad(p(a1, d0), p(a1, d1), p(a0, d1), p(a0, d0), hex) : m.quad(p(a0, d1), p(a1, d1), p(a1, d0), p(a0, d0), hex);
    }
  }
  // faixa clara nas laterais da rua de dentro do condomínio
  { const c = CONDOMINIO; for (const z of [c.rua.z - c.rua.meia, c.rua.z + c.rua.meia - 0.35]) for (const [a, b] of z < c.rua.z ? [[c.rua.x0, c.rua.x1]] : [[c.rua.x0, 280], [290, c.rua.x1]]) faixa(a, b, z, z + 0.35, '#d8d0c0', 0.02); }
  for (const q of RAMPAS) {
    const m = em(q.x, q.z), s = Math.sin(q.yaw), c = Math.cos(q.yaw), w = q.larg / 2, p = (f, l, h) => { const x = q.x + s * f + c * l, z = q.z + c * f - s * l; return [x, relevo(x, z) + h, z]; };
    for (let i = 0; i < 5; i++) { const a = (i / 5) * q.comp, b = ((i + 1) / 5) * q.comp - 0.04; m.quad(p(a, w, (a / q.comp) * q.alt + 0.02), p(b, w, (b / q.comp) * q.alt + 0.02), p(b, -w, (b / q.comp) * q.alt + 0.02), p(a, -w, (a / q.comp) * q.alt + 0.02), i % 2 ? '#c58b4e' : '#b67a40'); }
    m.quad(p(q.comp, w, -0.3), p(q.comp, -w, -0.3), p(q.comp, -w, q.alt), p(q.comp, w, q.alt), '#7d5430');
    m.quad(p(0, w, -0.3), p(q.comp, w, -0.3), p(q.comp, w, q.alt), p(0, w, 0), '#94652f'); m.quad(p(q.comp, -w, -0.3), p(0, -w, -0.3), p(0, -w, 0), p(q.comp, -w, q.alt), '#94652f');
  }
}
