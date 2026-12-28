// A casa da mãe por dentro: parede, porta e móvel de verdade, na mesma escala da rua. É onde o jogo começa.
import { TX, material } from '../../../grafico/texturas.js';
import { Fachada } from '../../../grafico/malha.js';
import { K, Y, em, placa, luz, vaso, arvore, varal, caixaDagua, antena, poeCaixa, escurece } from '../pecas.js';
import { W, leva, levaCaixa, aquiCaixa } from '../../mapa/medida.js';

const AZUL = '#7cb5d6';
const SALA = '#f3e3b8';
const QUARTO = '#a9d3c4';
const ROSA = '#f0cfc4';
const LADRILHO = '#e4efee';
const PISO = '#cdb08a';
const PISO2 = '#dfe5e2';
const TETO = '#f6f2e7';
material(TX.LISO, SALA, QUARTO, ROSA);
material(TX.CALCADA, LADRILHO, PISO, PISO2);

const PLANTA = {
  x0: -26,
  x1: -17,
  z0: 28,
  z1: 39,
  teto: 2.78,
  porta: { x: -21.5, z: 28 },
  cama: { x: -25.2, z: 37.4, yaw: Math.PI, pe: { x: -24.2, z: 36.9 } },
  mae: { x: -19.7, z: 32.2, yaw: Math.PI },
  banheiro: { x: -20.6, z: 36.9 },
  geladeira: { x: -18.3, z: 32.7 },
  guardaRoupa: { x: -24.7, z: 34.4 },
  tv: { x: -24, z: 30.6 },
};
/** Os mesmos pontos no mundo: é o que o resto do jogo usa. */
export const CASA = {
  ...levaCaixa(PLANTA),
  ...Object.fromEntries(
    ['porta', 'cama', 'mae', 'banheiro', 'geladeira', 'guardaRoupa', 'tv'].map((k) => [k, leva(PLANTA[k])]),
  ),
};
CASA.cama.pe = leva(PLANTA.cama.pe);
/** Ponto escrito na planta da casa → mundo. */
export const daCasa = W;
export const naCasa = (x, z) => x > CASA.x0 && x < CASA.x1 && z > CASA.z0 && z < CASA.z1;

/** Parede com vãos. eixo 'x' corre em x, de a até b; c0..c1 é a espessura. vaos: [a, b, embaixo, em cima]. fora/dentro = cor de cada face. */
function parede(m, eixo, a, b, c0, c1, h, dentro, fora = dentro, vaos = []) {
  const meio = (c0 + c1) / 2;
  const peca = (u0, u1, v0, v1) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    for (const [p, q, k] of dentro === fora
      ? [[c0, c1, dentro]]
      : [
          [c0, meio, fora],
          [meio, c1, dentro],
        ])
      eixo === 'x'
        ? m.caixa(u0, Y + v0, p, u1, Y + v1, q, k, { fundo: v0 > 0 })
        : m.caixa(p, Y + v0, u0, q, Y + v1, u1, k, { fundo: v0 > 0 });
    const c =
      eixo === 'x'
        ? poeCaixa(u0, u1, c0, c1, Y + v1, v0 > 0 ? Y + v0 : -99)
        : poeCaixa(c0, c1, u0, u1, Y + v1, v0 > 0 ? Y + v0 : -99);
    c.fina = true;
  };
  let u = a;
  for (const [p, q, v0, v1] of vaos) {
    peca(u, p, 0, h);
    peca(p, q, 0, v0);
    peca(p, q, v1, h);
    u = q;
  }
  peca(u, b, 0, h);
}
const solto = (x0, x1, z0, z1, h) => {
  poeCaixa(x0, x1, z0, z1, Y + h).fina = true;
};

export function casaDaMae() {
  const { x0, x1, z0, z1, teto: H } = PLANTA;
  const m = em(-21.5, 33.5);
  const D = m.det;
  const e = 0.16;
  const P = z0 + 5.4; // P = parede que separa a sala dos quartos
  const bx = (a, b, c, d, y0, y1, hex, op) => D.caixa(a, Y + y0, c, b, Y + y1, d, hex, { fundo: y0 > 0, ...op });
  // piso e teto
  const chao = (a, b, c, d, k) => D.quad([a, Y + 0.004, d], [b, Y + 0.004, d], [b, Y + 0.004, c], [a, Y + 0.004, c], k);
  chao(x0, x1, z0, P, PISO);
  chao(x0, -21.55, P, z1, PISO);
  chao(-21.55, -19.55, P, z1, PISO2);
  chao(-19.55, x1, P, z1, PISO);
  m.caixa(x0, Y + H, z0, x1, Y + H + 0.14, z1, TETO, { fundo: true });
  poeCaixa(x0, x1, z0, z1, Y + H + 2, Y + H);
  K.tetos.push(aquiCaixa(x0, x1, z0, z1));
  m.telhado(x0 - 0.35, x1 + 0.35, z0 - 0.4, z1 + 0.4, Y + H + 0.14, 1.5, '#c1603a', 'x', AZUL);
  // paredes de fora
  parede(m, 'x', x0, x1, z0, z0 + e, H, SALA, AZUL, [
    [-25.1, -23.6, 1, 2.1],
    [-22.0, -21.0, 0, 2.12],
    [-19.4, -18, 1.05, 2.1],
  ]);
  parede(m, 'x', x0, x1, z1 - e, z1, H, QUARTO, QUARTO, [
    [-24.5, -23.1, 1, 2.1],
    [-20.9, -20.2, 1.6, 2.1],
    [-19, -17.8, 1, 2.1],
  ]);
  parede(m, 'z', z0, z1, x0, x0 + e, H, SALA, AZUL);
  parede(m, 'z', z0, z1, x1 - e, x1, H, AZUL, SALA);
  m.quad(
    [x0, Y, z1 + 0.01],
    [x1, Y, z1 + 0.01],
    [x1, Y + 0.55, z1 + 0.01],
    [x0, Y + 0.55, z1 + 0.01],
    escurece(AZUL, 0.6),
  );
  // paredes de dentro (vão = porta)
  parede(m, 'x', x0 + e, x1 - e, P, P + 0.1, H, SALA, SALA, [
    [-22.75, -21.85, 0, 2.1],
    [-21.1, -20.25, 0, 2.1],
    [-19.15, -18.25, 0, 2.1],
  ]);
  parede(m, 'z', P + 0.1, z1 - e, -21.6, -21.5, H, LADRILHO, QUARTO);
  parede(m, 'z', P + 0.1, z1 - e, -19.6, -19.5, H, ROSA, LADRILHO);
  // batentes, portas abertas e rodapé
  for (const [a, b, k] of [
    [-22.75, -21.85, '#8a6440'],
    [-21.1, -20.25, '#e8e0cf'],
    [-19.15, -18.25, '#8a6440'],
  ]) {
    for (const x of [a - 0.05, b - 0.015]) D.caixa(x, Y, P - 0.02, x + 0.065, Y + 2.085, P + 0.12, '#6b4a30');
    D.caixa(a - 0.05, Y + 2.085, P - 0.022, b + 0.05, Y + 2.16, P + 0.122, '#6b4a30', { fundo: true });
    D.caixa(a - 0.045, Y + 0.01, P + 0.12, a, Y + 2.08, P + 0.96, k);
    D.bloco(a + 0.03, Y + 1, P + 0.86, 0.05, 0.04, 0.12, '#c9ccd1');
  }
  D.caixa(-22.05, Y, z0 + e, -22, Y + 2.1, z0 + e + 0.96, '#2f6b8a');
  for (const [a, b] of [
    [x0 + e, -22.05],
    [-21, x1 - e],
  ])
    D.caixa(a, Y, z0 + e, b, Y + 0.1, z0 + e + 0.03, '#a0713f');
  {
    // frente da rua: janelas com grade, barra, número, vasos
    const f = new Fachada(m, x0, x1, z0, z1, 'n', Y);
    const L = 4.5;
    const u = (x) => -(x + 21.5);
    f.quad(-L, u(-22) - 1.0, 0, 0.55, 0.02, escurece(AZUL, 0.55));
    f.quad(u(-22), L, 0, 0.55, 0.02, escurece(AZUL, 0.55));
    for (const [a, b, c, d] of [
      [-25.1, -23.6, 1, 2.1],
      [-19.4, -18, 1.05, 2.1],
    ]) {
      const p = u(b);
      const q = u(a);
      for (let k = 0; k <= 6; k++)
        f.caixa(p + ((q - p) * k) / 6 - 0.015, p + ((q - p) * k) / 6 + 0.015, c, d, 0.02, 0.05, '#e8e4da', {}, D);
      for (const v of [c, (c + d) / 2, d]) f.caixa(p, q, v - 0.015, v + 0.015, 0.02, 0.05, '#e8e4da', {}, D);
      f.caixa(p - 0.1, q + 0.1, c - 0.1, c, 0, 0.18, '#f3ead8');
    }
    f.caixa(u(-21) - 0.1, u(-21), 0, 2.2, 0, 0.05, '#f3ead8');
    f.caixa(u(-22), u(-22) + 0.1, 0, 2.2, 0, 0.05, '#f3ead8');
    f.caixa(u(-21) - 0.1, u(-22) + 0.1, 2.12, 2.24, 0, 0.05, '#f3ead8');
    K.placas.naFachada(f, { texto: '47', fundo: '#22304f', tinta: '#ffffff', px: 80 }, 0.85, 1.15, 1.75, 1.98, 0.04);
    for (const x of [-22.6, -20.5, -25.6]) vaso(m, x, Y, z0 - 0.35, x < -25 ? '#d0567f' : '#4f9440');
    f.caixa(-0.09, 0.09, 2.36, 2.54, 0.02, 0.2, '#fff3c4', {}, D);
    luz(-21.5, 2.5, z0 - 0.9, '#ffd09a', 6, 0.9, 0.3);
  }
  // ------------------------------------------------------------- sala
  bx(-25.82, -25.03, 29.32, 31.48, 0.04, 0.3, '#6d4c7f');
  D.bolota(-25.66, Y + 0.56, 30.4, 0.17, 0.36, 1.1, '#7f5a94', { det: 3, irreg: 0.02, p: 6 });
  for (const z of [29.29, 31.51])
    D.bolota(-25.4, Y + 0.34, z, 0.43, 0.3, 0.12, '#75518a', { det: 2, irreg: 0.02, p: 5 });
  for (const z of [29.9, 30.9])
    D.bolota(-25.28, Y + 0.38, z, 0.29, 0.1, 0.49, '#8d67a2', { det: 2, irreg: 0.03, p: 5, semente: z });
  D.bolota(-25.36, Y + 0.64, 29.78, 0.09, 0.2, 0.2, '#d9b13c', { det: 2, irreg: 0.04, p: 3 });
  solto(-25.82, -25, 29.2, 31.6, 0.6);
  D.quad(
    [-24.8, Y + 0.035, 31.7],
    [-22.9, Y + 0.035, 31.7],
    [-22.9, Y + 0.035, 29.2],
    [-24.8, Y + 0.035, 29.2],
    '#b8433b',
  );
  D.quad([-24.6, Y + 0.04, 31.5], [-23.1, Y + 0.04, 31.5], [-23.1, Y + 0.04, 29.4], [-24.6, Y + 0.04, 29.4], '#d8a24a');
  bx(-22.95, -22.55, 29.7, 31.3, 0, 0.5, '#7b4a2e');
  D.caixa(-22.8, Y + 0.56, 29.95, -22.72, Y + 1.12, 31.05, '#1d1c22', { fundo: true });
  D.quad([-22.81, Y + 0.6, 30], [-22.81, Y + 0.6, 31], [-22.81, Y + 1.08, 31], [-22.81, Y + 1.08, 30], '#dff0ff', 0.5);
  D.bloco(-22.75, Y + 0.53, 30.5, 0.2, 0.06, 0.4, '#1d1c22');
  solto(-22.95, -22.55, 29.7, 31.3, 1);
  D.quad(
    [-25.83, Y + 1.35, 30.9],
    [-25.83, Y + 1.35, 29.9],
    [-25.83, Y + 2.05, 29.9],
    [-25.83, Y + 2.05, 30.9],
    '#6b4a30',
  );
  D.quad(
    [-25.82, Y + 1.41, 30.84],
    [-25.82, Y + 1.41, 29.96],
    [-25.82, Y + 1.99, 29.96],
    [-25.82, Y + 1.99, 30.84],
    '#e9a878',
  ); // quadro
  // cortinas
  for (const [a, b] of [
    [-25.25, -24.95],
    [-23.75, -23.45],
  ])
    bx(a, b, z0 + e, z0 + e + 0.06, 0.8, 2.25, '#e67a58');
  // ------------------------------------------------------------- cozinha
  bx(-17.82, -17.16, 28.3, 31.2, 0, 0.88, '#f4efe4', { topo: '#8f877d' });
  bx(-17.7, -17.25, 29.2, 29.8, 0.86, 0.9, '#c9ccd1');
  D.cil(-17.25, Y + 0.88, 29.5, 0.02, 0.02, 0.3, 6, '#c9ccd1');
  solto(-17.82, -17.16, 28.3, 31.2, 0.9);
  bx(-17.84, -17.2, 31.25, 31.9, 0, 0.9, '#e9e6df', { topo: '#2b2a30' });
  for (const [x, z] of [
    [-17.68, 31.42],
    [-17.36, 31.42],
    [-17.68, 31.74],
    [-17.36, 31.74],
  ])
    D.cil(x, Y + 0.9, z, 0.09, 0.09, 0.02, 9, '#54545c');
  D.quad(
    [-17.85, Y + 0.2, 31.3],
    [-17.85, Y + 0.2, 31.85],
    [-17.85, Y + 0.7, 31.85],
    [-17.85, Y + 0.7, 31.3],
    '#26252c',
  );
  D.cil(-17.52, Y + 0.92, 31.58, 0.13, 0.14, 0.16, 10, '#b9bcc0');
  solto(-17.84, -17.2, 31.25, 31.9, 0.95);
  bx(-17.86, -17.18, 32.35, 33.05, 0, 1.72, '#f4f1ea');
  D.quad(
    [-17.87, Y + 1.16, 32.36],
    [-17.87, Y + 1.16, 33.04],
    [-17.87, Y + 1.18, 33.04],
    [-17.87, Y + 1.18, 32.36],
    '#8f9399',
  );
  for (const [v, c] of [
    [1.3, '#e0524d'],
    [1.42, '#f4c542'],
    [0.95, '#4aa3df'],
  ])
    D.quad(
      [-17.875, Y + v, 32.6],
      [-17.875, Y + v, 32.72],
      [-17.875, Y + v + 0.09, 32.72],
      [-17.875, Y + v + 0.09, 32.6],
      c,
    );
  solto(-17.86, -17.18, 32.35, 33.05, 1.72);
  bx(-17.5, -17.16, 28.4, 31.8, 1.5, 2.1, '#5a9bd4');
  for (let k = 1; k < 4; k++)
    D.quad(
      [-17.505, Y + 1.5, 28.4 + k * 0.85],
      [-17.505, Y + 1.5, 28.42 + k * 0.85],
      [-17.505, Y + 2.1, 28.42 + k * 0.85],
      [-17.505, Y + 2.1, 28.4 + k * 0.85],
      '#35628c',
    );
  bx(-20.1, -18.95, 30.2, 31.2, 0.7, 0.75, '#c98d52');
  for (const [x, z] of [
    [-20.05, 30.25],
    [-19.05, 30.25],
    [-20.05, 31.1],
    [-19.05, 31.1],
  ])
    bx(x, x + 0.06, z, z + 0.06, 0, 0.7, '#a0713f');
  solto(-20.1, -18.95, 30.2, 31.2, 0.8);
  D.quad(
    [-19.95, Y + 0.756, 31.05],
    [-19.1, Y + 0.756, 31.05],
    [-19.1, Y + 0.756, 30.35],
    [-19.95, Y + 0.756, 30.35],
    '#e8574f',
  );
  D.cil(-19.7, Y + 0.76, 30.55, 0.05, 0.07, 0.26, 10, '#b8322c');
  D.bolota(-19.3, Y + 0.82, 30.8, 0.17, 0.08, 0.12, '#c98a4a', { det: 1, irreg: 0.08 });
  D.cil(-19.5, Y + 0.76, 30.95, 0.04, 0.05, 0.08, 8, '#f7f3ea'); // garrafa de café, pão, xícara
  for (const [x, z, s] of [
    [-19.5, 29.75, 1],
    [-19.5, 31.65, -1],
  ]) {
    bx(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0.42, 0.46, '#c98d52');
    bx(x - 0.2, x + 0.2, z - s * 0.2 - 0.02, z - s * 0.2 + 0.02, 0.46, 0.92, '#c98d52');
    for (const i of [-0.17, 0.13])
      for (const j of [-0.17, 0.13]) bx(x + i, x + i + 0.04, z + j, z + j + 0.04, 0, 0.42, '#a0713f');
    solto(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0.5);
  }
  placa(
    { texto: 'A PRESSA PASSA,\nO BOLO FICA', fundo: '#fbf1dc', tinta: '#a0302b', borda: '#c98d52', acesa: 0 },
    -19.7,
    Y + 2.07,
    P - 0.02,
    0.74,
    0.44,
    Math.PI,
  );
  D.cil(-21.5, Y + 2.3, 31, 0.02, 0.02, 0.48, 5, '#2b2a30');
  D.bolota(-21.5, Y + 2.24, 31, 0.08, 0.1, 0.08, '#ffe9b0', { irreg: 0 });
  luz(-21.5, 2.4, 31, '#ffdca8', 5.5, 1.1, 0.35, true);
  // ------------------------------------------------------------- quarto dele
  bx(-25.8, -24.72, 36.55, 38.75, 0, 0.36, '#7b4a2e');
  D.bolota(-25.26, Y + 0.42, 37.65, 0.53, 0.12, 1.06, '#eeebe2', { det: 3, irreg: 0.006, p: 9, sombra: 0.25 });
  D.bolota(-25.26, Y + 0.47, 37.2, 0.555, 0.088, 0.66, '#35699a', {
    det: 3,
    irreg: 0.035,
    p: 7,
    sombra: 0.5,
    semente: 2,
  });
  D.bolota(-25.26, Y + 0.482, 37.84, 0.553, 0.084, 0.1, '#e4e8ec', { det: 2, irreg: 0.05, p: 5, semente: 1 });
  D.bolota(-25.26, Y + 0.58, 38.42, 0.35, 0.075, 0.2, '#f1efe9', { det: 3, irreg: 0.04, p: 3.4, semente: 4 }); // colchão, colcha, dobra do lençol, travesseiro
  bx(-25.8, -24.72, 38.72, 38.8, 0, 0.9, '#6b4a30');
  solto(-25.8, -24.72, 36.55, 38.8, 0.56);
  bx(-25.8, -25.2, 33.62, 35.5, 0, 2.05, '#a0713f');
  D.quad(
    [-25.19, Y + 0.05, 34.57],
    [-25.19, Y + 0.05, 34.55],
    [-25.19, Y + 2, 34.55],
    [-25.19, Y + 2, 34.57],
    '#4a2f1c',
  );
  for (const z of [34.45, 34.68]) D.bloco(-25.17, Y + 1.05, z, 0.04, 0.14, 0.03, '#c9ccd1');
  solto(-25.8, -25.2, 33.62, 35.5, 2.05);
  bx(-23.05, -21.72, 38.2, 38.8, 0.7, 0.75, '#c98d52');
  for (const x of [-23.02, -21.8]) bx(x, x + 0.06, 38.24, 38.8, 0, 0.7, '#8a6440');
  D.caixa(-22.8, Y + 0.76, 38.55, -22.1, Y + 1.18, 38.62, '#1d1c22', { fundo: true });
  D.quad(
    [-22.14, Y + 0.8, 38.545],
    [-22.76, Y + 0.8, 38.545],
    [-22.76, Y + 1.14, 38.545],
    [-22.14, Y + 1.14, 38.545],
    '#e9f4ff',
    0.4,
  );
  solto(-23.05, -21.72, 38.2, 38.8, 0.8);
  D.bolota(-22.3, Y + 0.14, 34.1, 0.13, 0.13, 0.13, '#f7f3ea', { det: 2, irreg: 0 });
  D.bolota(-24.1, Y + 0.08, 38.2, 0.3, 0.1, 0.24, '#e0524d', { irreg: 0.3 }); // bola e camiseta no chão
  D.quad([-24.5, Y + 0.01, 36.4], [-22.6, Y + 0.01, 36.4], [-22.6, Y + 0.01, 35.1], [-24.5, Y + 0.01, 35.1], '#3a6f8f');
  placa(
    {
      texto: 'UNIÃO\nDA VILA',
      sub: 'CAMPEÃO DA VÁRZEA',
      fundo: '#e67a58',
      tinta: '#fff6df',
      borda: '#fff6df',
      acesa: 0,
    },
    -21.63,
    Y + 1.2,
    36.4,
    0.7,
    0.95,
    -Math.PI / 2,
  );
  placa(
    { texto: 'GRAU SÓ\nEM PISTA', fundo: '#ffd23f', tinta: '#26252c', acesa: 0 },
    -21.63,
    Y + 1.35,
    37.5,
    0.6,
    0.6,
    -Math.PI / 2,
  );
  luz(-23.8, 2.4, 36.2, '#ffe2b8', 4.5, 0.8, 0.2, true);
  D.bolota(-23.8, Y + 2.7, 36.2, 0.09, 0.08, 0.09, '#ffe9b0', { irreg: 0 });
  // ------------------------------------------------------------- banheiro
  bx(-20.85, -20.4, 38.2, 38.8, 0, 0.4, '#f7f7f5');
  D.cil(-20.62, Y, 37.95, 0.13, 0.2, 0.42, 12, '#f7f7f5');
  D.cil(-20.62, Y + 0.42, 37.95, 0.21, 0.21, 0.035, 14, '#e9ecec');
  bx(-20.9, -20.35, 38.55, 38.82, 0.4, 0.82, '#f7f7f5');
  solto(-20.9, -20.35, 37.75, 38.82, 0.8);
  bx(-19.98, -19.62, 34.5, 35.1, 0.74, 0.88, '#f7f7f5');
  D.cil(-19.8, Y, 34.8, 0.07, 0.07, 0.74, 8, '#f7f7f5');
  D.quad(
    [-19.61, Y + 1.15, 35.1],
    [-19.61, Y + 1.15, 34.5],
    [-19.61, Y + 1.85, 34.5],
    [-19.61, Y + 1.85, 35.1],
    '#8fb8c4',
    1.1,
  );
  solto(-19.98, -19.62, 34.5, 35.1, 0.9);
  for (let k = 0; k < 6; k++) {
    const z = 35.5 + k * 0.17;
    D.quad(
      [-20.55, Y + 0.2, z],
      [-20.55 + (k % 2 ? 0.05 : -0.05), Y + 0.2, z + 0.17],
      [-20.55 + (k % 2 ? 0.05 : -0.05), Y + 1.95, z + 0.17],
      [-20.55, Y + 1.95, z],
      k % 2 ? '#7fd1ff' : '#a8def5',
    );
    D.quad(
      [-20.55 + (k % 2 ? 0.05 : -0.05), Y + 0.2, z + 0.17],
      [-20.55, Y + 0.2, z],
      [-20.55, Y + 1.95, z],
      [-20.55 + (k % 2 ? 0.05 : -0.05), Y + 1.95, z + 0.17],
      '#7fd1ff',
      0.85,
    );
  }
  D.cil(-21.4, Y + 2.05, 36, 0.02, 0.09, 0.1, 9, '#c9ccd1', { eixo: 'x' });
  luz(-20.5, 2.4, 36, '#eaf4ff', 4, 0.8, 0.15, true);
  // ------------------------------------------------------------- quarto da mãe
  bx(-18.95, -17.2, 36.9, 38.75, 0, 0.4, '#6b4a30');
  bx(-18.93, -17.22, 36.92, 38.7, 0.4, 0.56, '#f7efe0');
  bx(-18.94, -17.21, 36.9, 38, 0.44, 0.6, '#d8647a');
  for (const x of [-18.8, -17.95]) bx(x, x + 0.68, 38.25, 38.62, 0.56, 0.68, '#ffffff');
  bx(-18.95, -17.2, 38.74, 38.82, 0, 1.05, '#6b4a30');
  solto(-18.95, -17.2, 36.9, 38.8, 0.6);
  bx(-17.72, -17.16, 34.4, 36.1, 0, 2.05, '#8a6440');
  solto(-17.72, -17.16, 34.4, 36.1, 2.05);
  luz(-18.4, 2.4, 36, '#ffdca8', 4, 0.7, 0.2, true);
  // quintal: varal, caixa d'água, pé de fruta
  varal(em(-21, 41), -25, -18, Y, 41);
  arvore(-19, 44, Y, 1.15, '#3f8440');
  caixaDagua(m, -18.6, Y + H + 0.9, 36.4);
  antena(m, -24.8, Y + H + 0.9, 36.6);
}
