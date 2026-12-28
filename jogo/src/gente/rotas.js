// Por onde o povo anda: calçadas, orla, favela, faixa de pedestre; e quem mora em cada zona.
import { QUADRAS, BECOS } from '../mundo/mapa/mapa.js';
import { W, MEIA, daX, daZ } from '../mundo/mapa/medida.js';
import { SINAIS } from '../mundo/vivo/sinais.js';

const { abs, hypot, max } = Math;

export const QUEM = {
  morro: ['cria', 'cria', 'trabalhador', 'moca', 'senhora', 'igreja', 'tiozinho', 'estudante', 'irmao', 'torcedor'],
  centro: ['trabalhador', 'senhora', 'estudante', 'moca', 'cria', 'tiozinho', 'igreja', 'irmao', 'trabalhador'],
  baixada: ['trabalhador', 'cria', 'tiozinho', 'moca', 'senhora', 'torcedor'],
  rico: ['rico', 'rica', 'rica', 'rico', 'trabalhador', 'moca'],
  praia: ['praia', 'praia', 'praia', 'moca', 'cria'],
};

// ---------------------------------------------------------------- por onde se anda
// `P` = ponto escrito na planta, levado para o mundo
const P = (x, z) => {
  const m = W(x, z);
  return [m.x, m.z];
};
const BEIRA = 1.8;
export const CAMPO = W(35, -13);
export const ROTAS = [];
export const zona = (X, Z) => {
  const z = daZ(Z);
  const x = daX(X, z);
  return z > 97 ? 'praia' : z < -58 && abs(x) < 150 ? 'morro' : x > 145 ? 'rico' : x < -145 ? 'baixada' : 'centro';
};
for (const q of QUADRAS) {
  if (q.id === 'F1') continue;
  const e = BEIRA;
  ROTAS.push({
    p: [
      [q.x0 - e, q.z0 - e],
      [q.x1 + e, q.z0 - e],
      [q.x1 + e, q.z1 + e],
      [q.x0 - e, q.z1 + e],
    ],
    roda: true,
  });
}
ROTAS.push({ p: [P(222.5, 14.2), P(276, 14.2)] }, { p: [P(295, 14.2), P(342.5, 14.2)] });
for (const z of [113.2, 115.2, 117.1, 119.9])
  for (let x = -374; x < 365; x += 93)
    ROTAS.push({
      p: [
        [x, z],
        [x + 93, z],
      ],
    }); // calçadão
for (const [x0, x1, z] of [
  [-132, -8, -98.2],
  [8, 132, -92],
  [-132, -8, -132],
  [8, 132, -138.2],
  [-132, -8, -92],
  [8, 132, -132],
])
  ROTAS.push({ p: [P(x0, z), P(x1, z)] });
for (const [x, z0, z1] of [
  [-2.9, -88, -60],
  [2.9, -164, -142],
  [-30, -88, -60],
  [20, -128, -101],
  [85.5, -88, -60],
  [-94.5, -128, -101],
])
  ROTAS.push({ p: [P(x, z0), P(x, z1)] });
for (const s of [-1, 1]) ROTAS.push({ p: [P(s * 143, -128), P(s * 143, -60)] }); // a ladeira da lateral do morro
for (const b of BECOS) {
  const mx = (b.x0 + b.x1) / 2;
  const mz = (b.z0 + b.z1) / 2;
  const l = b.eixo === 'x' ? b.x1 - b.x0 : b.z1 - b.z0;
  if (l > 7)
    ROTAS.push({
      p:
        b.eixo === 'x'
          ? [
              [b.x0 + 0.6, mz],
              [b.x1 - 0.6, mz],
            ]
          : [
              [mx, b.z0 + 0.6],
              [mx, b.z1 - 0.6],
            ],
      beco: true,
      larg: b.eixo === 'x' ? b.z1 - b.z0 : b.x1 - b.x0,
    });
}
const CELA = 40;
export const grade = new Map();
export const chave = (x, z) => Math.floor(x / CELA) * 512 + Math.floor(z / CELA);
ROTAS.forEach((o, i) => {
  const n = o.p.length;
  for (let k = 0; k < (o.roda ? n : n - 1); k++) {
    const a = o.p[k];
    const b = o.p[(k + 1) % n];
    const l = hypot(b[0] - a[0], b[1] - a[1]);
    const q = max(1, Math.round(l / 9));
    for (let j = 0; j < q; j++) {
      const t = (j + 0.5) / q;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const c = chave(x, z);
      if (!grade.has(c)) grade.set(c, []);
      grade.get(c).push([i, k, x, z]);
    }
  }
});

// esquina com sinal: de cada canto de quarteirão, para que outro canto dá para atravessar na faixa
{
  const canto = (x, z) => {
    let m = null;
    let md = 3;
    ROTAS.forEach((o, i) => {
      if (o.roda)
        o.p.forEach((q, j) => {
          const d = hypot(q[0] - x, q[1] - z);
          if (d < md) {
            md = d;
            m = { rota: i, canto: j, x: q[0], z: q[1] };
          }
        });
    });
    return m;
  };
  for (const s of SINAIS) {
    const C = [-1, 1].map((sx) =>
      [-1, 1].map((sz) => canto(s.x + sx * (MEIA.rua + 4 - BEIRA), s.z + sz * (s.m + 4 - BEIRA))),
    );
    for (const a of [0, 1])
      for (const b of [0, 1]) {
        const de = C[a][b];
        if (!de) continue;
        const l = [];
        if (C[a][1 - b]) l.push({ k: s.k, emX: true, ...C[a][1 - b] });
        if (C[1 - a][b]) l.push({ k: s.k, emX: false, ...C[1 - a][b] });
        if (l.length) (ROTAS[de.rota].esquinas ??= {})[de.canto] = l;
      }
  }
}
