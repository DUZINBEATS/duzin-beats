// Chão da vila inteira: cidade em grade, morro degrau por degrau, mata e parque da lagoa.
// Só usa a planta: mudou a rua lá, muda aqui. A régua (medida.js) estica tudo para o tamanho do mundo.
import { cor } from './malha.js';
import { K, em } from './pecas.js';
import { T, MUNDO, RETANGULOS, VIELAS, ESCADAS, BECOS, TRILHA, relevo, tipoEm } from './planta.js';

const CORES = {
  [T.MATO]: '#6f9f45',
  [T.ASFALTO]: '#5d5b63',
  [T.CALCADA]: '#bdb3a2',
  [T.LOTE]: '#a99b86',
  [T.TERRA]: '#c08a55',
  [T.AREIA]: '#f1d99b',
  [T.VIELA]: '#8f877d',
  [T.ESCADA]: '#c9bfae',
  [T.CALCADAO]: '#e6dcc6',
  [T.MORRO]: '#9a7b58',
  [T.GRAMA]: '#7db04c',
  [T.BECO]: '#9c958a',
  [T.DEGRAU]: '#878077',
  [T.PARALELO]: '#8d857c',
  [T.DECK]: '#a0713f',
};
const ruido = (x, z) =>
  1 + 0.05 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11) + 0.03 * Math.sin(x * 1.7 + z * 2.3);
export const MEIO_FIO = '#d8d0c0';

/** Junta cortes obrigatórios e completa os vãos com o passo pedido. */
function linhas(cortes, passo) {
  const l = [...new Set(cortes)].sort((a, b) => a - b),
    f = [l[0]];
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1],
      b = l[i],
      n = Math.max(1, Math.ceil((b - a) / passo((a + b) / 2)));
    for (let k = 1; k <= n; k++) f.push(a + ((b - a) * k) / n);
  }
  return f;
}
/** Um retalho do chão, sempre na altura do tipo t. */
function celula(x0, x1, z0, z1, t, fundo = 0) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2),
    k = cor(CORES[t]),
    h = [
      [x0, z1],
      [x1, z1],
      [x1, z0],
      [x0, z0],
    ].map(([x, z]) => [x, relevo(x, z, t) - fundo, z]);
  const u = [h[2][0] - h[0][0], h[2][1] - h[0][1], h[2][2] - h[0][2]],
    v = [h[3][0] - h[1][0], h[3][1] - h[1][1], h[3][2] - h[1][2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    l = Math.hypot(...n),
    b = h.map((p) => m.vert(...p, n[0] / l, n[1] / l, n[2] / l, k, ruido(p[0], p[2])));
  m.face(b[1], b[2], b[0]);
  m.face(b[2], b[3], b[0]);
}
/** Onde o chão da vila acaba, na planta: dali em diante quem desenha é a represa (represa_obra.js). */
const LESTE = 374;
/** Meio-fio: só o lado mais alto desenha, olhando o vizinho pelo mapa. */
function bordas(x0, x1, z0, z1, t) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2),
    e = 0.05,
    mx = (x0 + x1) / 2,
    mz = (z0 + z1) / 2;
  for (const [a, b, vx, vz] of [
    [[x0, z1], [x1, z1], mx, z1 + e],
    [[x1, z0], [x0, z0], mx, z0 - e],
    [[x1, z1], [x1, z0], x1 + e, mz],
    [[x0, z0], [x0, z1], x0 - e, mz],
  ]) {
    const t2 = tipoEm(vx, vz);
    if (t2 === t) continue;
    const ha = relevo(...a, t),
      hb = relevo(...b, t),
      ga = relevo(...a, t2),
      gb = relevo(...b, t2);
    if (ha + hb - ga - gb < 0.02) continue;
    m.quad([a[0], ga - 0.02, a[1]], [b[0], gb - 0.02, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]], MEIO_FIO, 0.75, 1);
  }
}
function grade(X, Z, serve) {
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < X.length - 1; i++) {
      const x0 = X[i],
        x1 = X[i + 1],
        z0 = Z[j],
        z1 = Z[j + 1],
        t = tipoEm((x0 + x1) / 2, (z0 + z1) / 2);
      if (serve && !serve(t)) continue;
      celula(x0, x1, z0, z1, t);
      bordas(x0, x1, z0, z1, t);
    }
}

export function chao() {
  // cidade e praia
  const xs = [MUNDO.x0, LESTE],
    zs = [-58, MUNDO.z1];
  for (const [t, x0, x1, z0, z1] of RETANGULOS)
    if (t !== T.BECO && t !== T.DEGRAU && z1 > -58) {
      xs.push(Math.min(x0, LESTE), Math.min(x1, LESTE));
      if (z0 >= -58) zs.push(z0);
      zs.push(z1);
    }
  grade(
    linhas(xs, (x) => (x > -63 && x < -7 ? 4 : 12)),
    linhas(zs, (z) => (z > 106 ? 8 : 12)),
  );

  // morro: ruas e escadões em grade, becos um a um, barro por baixo de tudo
  const zn = linhas(
    [
      -260,
      -190,
      -187,
      -167,
      -139,
      -131,
      -99,
      -91,
      -61,
      -58,
      ...ESCADAS.flatMap((e) => [e[2], e[3]]),
      ...VIELAS.flatMap((v) => [v[2], v[3]]),
    ].filter((z) => z >= -260 && z <= -58),
    (z) => (z > -170 ? 3.2 : 7),
  );
  const xm = linhas(
    [-148, 148, ...VIELAS.flatMap((v) => [v[0], v[1]]), ...ESCADAS.flatMap((e) => [e[0], e[1]])],
    () => 24,
  );
  grade(xm, zn, (t) => t === T.VIELA || t === T.ESCADA || t === T.MATO || t === T.CALCADA);
  for (let i = 1; i < xm.length; i++)
    for (let j = 1; j < zn.length; j++) {
      const z = (zn[j] + zn[j - 1]) / 2,
        t = tipoEm((xm[i] + xm[i - 1]) / 2, z);
      if (z > -190 && t !== T.VIELA && t !== T.ESCADA && t !== T.CALCADA)
        celula(xm[i - 1], xm[i], zn[j - 1], zn[j], T.MORRO, 0.16);
    }
  for (const b of BECOS) {
    if (b.z1 > -58) continue; // na Baixada o quarteirão inteiro já é cimento
    if (b.eixo === 'x') {
      for (let x = b.x0; x < b.x1 - 0.1; x += 12) celula(x, Math.min(b.x1, x + 12), b.z0, b.z1, T.BECO);
      continue;
    }
    const n = Math.max(2, Math.round((b.z1 - b.z0) / 0.95)),
      p = (b.z1 - b.z0) / n,
      k = CORES[T.DEGRAU];
    for (let q = 0; q < n; q += 3) celula(b.x0, b.x1, b.z1 - p * Math.min(n, q + 3), b.z1 - p * q, T.DEGRAU, 0.13);
    // degraus de verdade, só de perto
    for (let q = 0; q < n; q++) {
      const za = b.z1 - p * q,
        zb = za - p,
        m = em(b.x0, za).det,
        y0 = relevo(b.x0, za + p * 0.5, T.DEGRAU),
        y1 = relevo(b.x0, za - p * 0.5, T.DEGRAU);
      m.quad([b.x0, y0 - 0.02, za], [b.x1, y0 - 0.02, za], [b.x1, y1, za], [b.x0, y1, za], '#6f6860', 0.8, 1);
      m.quad([b.x0, y1, za], [b.x1, y1, za], [b.x1, y1, zb], [b.x0, y1, zb], k, 1.05, 0.95);
    }
  }
  // escadões pintados
  const DEGRAU = ['#e67a58', '#e9b13b', '#3fa79f', '#5a9bd4', '#d8647a', '#8fbc5e'];
  for (const [x0, x1, z0, z1] of ESCADAS) {
    let q = 0;
    for (let z = z1; z > z0 + 0.1; z -= 0.9, q++) {
      const m = em(x0, z),
        y = relevo(x0 + 1, z + 0.45),
        y2 = relevo(x0 + 1, z - 0.45);
      m.quad([x0, y, z], [x1, y, z], [x1, y2 + 0.02, z], [x0, y2 + 0.02, z], DEGRAU[q % 6]);
      m.quad([x0, y2 + 0.02, z], [x1, y2 + 0.02, z], [x1, y2 + 0.02, z - 0.9], [x0, y2 + 0.02, z - 0.9], '#d6ccba');
    }
  }

  // mata do oeste e parque do leste: mesmas linhas de z do morro, para não abrir fresta na divisa
  const flor = (z) => (z < -60 ? 1 : 1);
  grade(
    linhas([MUNDO.x0, -372, -148], () => 8 * flor(0)),
    zn,
  );
  grade(
    linhas([148, 166, 352, LESTE], (x) => (x > 160 && x < 345 ? 5.2 : 9)),
    zn,
  );
  // terra além do mapa, para o horizonte não ficar vazio
  for (const [x0, x1, z0, z1] of [
    [-900, 374, -700, -259],
    [-900, -399, -260, 100],
  ])
    K.fora.push([x0, x1, z0, z1]);

  // trilha que sobe a mata
  for (let i = 1; i < TRILHA.length; i++) {
    const [ax, az] = TRILHA[i - 1],
      [bx, bz] = TRILHA[i],
      L = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(L / 2.6),
      ux = (bx - ax) / L,
      uz = (bz - az) / L;
    for (let k = 0; k < n; k++) {
      const p = (d, w) => {
          const x = ax + ux * d - uz * w,
            z = az + uz * d + ux * w;
          return [x, relevo(x, z, T.TERRA) + 0.1, z];
        },
        a = (L * k) / n - 0.4,
        b = (L * (k + 1)) / n + 0.4,
        w = 1.7 + 0.3 * Math.sin(k * 1.7 + i);
      K.dec.em(ax, az).quad(p(a, w), p(b, w), p(b, -w), p(a, -w), k % 2 ? '#c08a55' : '#a9835a');
    }
  }
}
