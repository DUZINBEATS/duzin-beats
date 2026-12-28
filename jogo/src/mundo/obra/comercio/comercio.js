// Comércio de porta aberta: o térreo tem fundo, balcão e mercadoria, e dá para entrar.
// O que fica no fundo é pintado em módulos num atlas próprio (uma chamada de desenho); o que fica perto do freguês é malha.
// Todo rótulo é inventado.
import { K, r as mundo, luz } from '../pecas.js';
import { TX, material, VITRINE, LAMPADA } from '../../../grafico/texturas.js';
import { aqui } from '../../mapa/medida.js';
import { sf, cil, bola, pinta, forra, balcao, banqueta, cadeira, mesinha, pneu, poltrona, arara } from './moveis.js';

const { PI, min, round, floor } = Math;

export const FUNDO = 3.5;
material(VITRINE, '#efe9dc', '#e4edf0', '#e9dcc6', '#f3dfe6', '#d9e6df', '#3a3540', '#d6dbe0', '#e8ddc8');
material(LAMPADA, '#fbfdff');
material(TX.CALCADA, '#d9d3c6', '#b9b4aa', '#8d8a86', '#c7beb0');

const PISO = { padaria: '#d9d3c6', mercado: '#c7beb0', oficina: '#8d8a86', bar: '#b9b4aa', lan: '#8d8a86' };
const PAREDE = {
  padaria: '#efe9dc',
  oficina: '#d6dbe0',
  barbearia: '#d6dbe0',
  salao: '#f3dfe6',
  acai: '#e9dcc6',
  bar: '#e9dcc6',
  farmacia: '#e4edf0',
  lan: '#3a3540',
  saude: '#d9e6df',
  delegacia: '#d6dbe0',
};
const LISTA = {
  padaria: [
    'PADARIA DONA CIDA',
    'PÃO FRANCÊS|1,20',
    'PÃO NA CHAPA|5,00',
    'MISTO QUENTE|9,00',
    'CAFÉ PINGADO|4,00',
    'BOLO DE FUBÁ|7,00',
  ],
  acai: ['AÇAÍ DO SOL', 'COPO 300 ML|12,00', 'COPO 500 ML|17,00', 'BARCA|39,00', 'LEITE EM PÓ|2,00', 'BANANA|2,00'],
  bar: ['HOJE TEM', 'TORRESMO|15,00', 'CALDO DE FEIJÃO|10,00', 'PASTEL|7,00', 'LITRÃO|14,00', 'FIADO|NÃO'],
  lanche: ['PONTO FINAL', 'COXINHA|7,00', 'CALDO DE CANA|8,00', 'X-TUDO|22,00', 'PF DO DIA|20,00', 'CAFÉ|3,00'],
};
const ARRUMA = {
  padaria(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['paes', {}, 1.5],
        ['cardapio', { lista: LISTA.padaria }, 0.8],
        ['geladeira', {}, 0.6],
      ],
      o,
    );
    balcao(f, a + 1.2, (a + b) / 2 - 0.6, { vidro: 0.42, cor: '#8f2f28' });
    balcao(f, (a + b) / 2 + 0.6, b - 0.5, { vidro: 0.42, cor: '#8f2f28' });
    f.caixa(
      (a + b) / 2 + 0.75,
      (a + b) / 2 + 1.15,
      0.98 + 0.44,
      1.7,
      -2.15,
      -1.85,
      '#3a3f45',
      { topo: '#5b6066' },
      f.d,
    );
  },
  mercado(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['mercado', {}, 1.5],
        ['geladeira', {}, 0.9],
      ],
      o,
    );
    for (const u of [a + (b - a) * 0.3, a + (b - a) * 0.62]) {
      f.caixa(u - 0.9, u + 0.9, 0, 1.4, -1.75, -1.35, '#d9d2c4');
      pinta(f, 'gondola', u - 0.9, u + 0.9, 0.04, 1.38, -1.34, { n: 1 });
      sf(f, u - 0.9, u + 0.9, -1.75, -1.35, f.y + 1.42);
    }
    balcao(f, b - 1.6, b - 0.35, { cor: '#1f7a4d' });
  },
  oficina(f, a, b, h, o) {
    forra(f, a, b, h, [['ferramentas', {}, 1]], o);
    for (let k = 0; k < 4; k++)
      pneu(f, a + 0.5 + (k % 2) * 0.1, 0.3 + k * 0.0 + (k > 1 ? 0.58 : 0), -2.7 + (k % 2) * 0.16);
    for (let k = 0; k < 3; k++) pneu(f, b - 0.7 - k * 0.7, 1.95, o + 0.2);
    f.caixa(b - 1.2, b - 0.5, 0, 0.82, -2.9, -2.45, '#8f2f28', { topo: '#5b6066' }, f.d);
    sf(f, b - 1.2, b - 0.5, -2.9, -2.45, f.y + 0.84);
    f.quad(a + 2.2, a + 2.25, 0, h, 0, '#5b6066', 1, 1, f.d);
    const p = f.p((a + b) / 2 + 1.6, 0.004, -1.7);
    f.d.quad(
      [p[0] - 1, p[1], p[2] + 0.5],
      [p[0] + 0.9, p[1], p[2] + 0.6],
      [p[0] + 1.1, p[1], p[2] - 0.5],
      [p[0] - 0.8, p[1], p[2] - 0.6],
      '#57545a',
    );
  },
  barbearia(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['espelho', {}, 2],
        ['cortes', {}, 0.7],
      ],
      o,
    );
    const n = 2;
    for (let i = 0; i < n; i++) poltrona(f, a + (((b - a) * 2) / 2.7) * ((i + 0.5) / n), -2.2);
    for (const u of [b - 1.5, b - 0.95, b - 0.4]) cadeira(f, u, -2.7, '#26252c', 1);
  },
  salao(f, a, b, h, o) {
    forra(f, a, b, h, [['espelho', { cor: '#c2457e', parede: '#f3dfe6' }, 1]], o);
    for (const k of [0.25, 0.75]) poltrona(f, a + (b - a) * k, -2.2);
    for (const k of [0.25, 0.75]) {
      bola(f, a + (b - a) * k + 0.75, 1.55, -2.75, 0.2, 0.2, 0.2, '#f6efe0', { det: 2, irreg: 0 });
      cil(f, a + (b - a) * k + 0.75, 0, -2.75, 0.03, 0.03, 1.4, 6, '#c9ccd1', { tampas: false });
    }
  },
  acai(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['cardapio', { lista: LISTA.acai, parede: '#d9c2ea' }, 1],
        ['geladeira', {}, 0.7],
      ],
      o,
    );
    balcao(f, a + 1, b - 0.5, { cor: '#5b2a7a', topo: '#f3ead8' });
    for (let u = a + 1.7; u < b - 1; u += 1.2) banqueta(f, u, -1.35, '#ffe45e');
    for (let k = 0; k < 4; k++) {
      bola(f, b - 1.4 + k * 0.17, 1.06, -2.0, 0.12, 0.05, 0.05, '#f0c93a', { det: 1, irreg: 0.1 });
      cil(f, a + 1.5 + k * 0.17, 0.98, -2.05, 0.05, 0.065, 0.16, 10, '#5b2a7a', { topo: '#3a1550' });
    }
  },
  bar(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['geladeira', {}, 0.5],
        ['bebida', {}, 1.2],
        ['cardapio', { lista: LISTA.bar, parede: '#e9dcc6' }, 0.7],
      ],
      o,
    );
    balcao(f, a + 2, b - 1.1, { cor: '#6b3f22', topo: '#b9853f' });
    for (let u = a + 2.6; u < b - 1.4; u += 0.95) banqueta(f, u, -1.35, '#7a1f1a');
    for (let k = 0; k < 3; k++) cil(f, a + 3 + k * 2.1, 0.98, -2, 0.035, 0.035, 0.2, 8, '#5a2f12', { topo: '#e9b13b' });
  },
  lanche(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['cardapio', { lista: LISTA.lanche }, 1],
        ['bebida', {}, 0.6],
        ['geladeira', {}, 0.6],
      ],
      o,
    );
    balcao(f, a + 1.1, b - 0.5, { vidro: 0.3, cor: '#d8622b' });
    mesinha(f, a + 1, -0.75, '#c0392b');
  },
  farmacia(f, a, b, h, o) {
    forra(f, a, b, h, [['remedio', {}, 1]], o);
    balcao(f, a + 1, b - 1, { cor: '#dfe9ec', topo: '#ffffff' });
    f.caixa(b - 2.1, b - 1.7, 0.98, 1.3, -2.1, -1.9, '#26252c', {}, f.d);
  },
  construcao(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['tintas', {}, 1.2],
        ['ferramentas', { n: 3 }, 0.8],
      ],
      o,
    );
    for (let k = 0; k < 9; k++)
      bola(f, a + 0.6 + (k % 3) * 0.12, 0.13 + floor(k / 3) * 0.2, -1.5 - (k % 3) * 0.5, 0.34, 0.12, 0.22, '#b9b0a2', {
        det: 1,
        irreg: 0.1,
        semente: k,
      });
    sf(f, a + 0.2, a + 1.1, -2.8, -1.2, f.y + 0.7);
    for (let k = 0; k < 6; k++)
      cil(
        f,
        b - 0.35 - (k % 3) * 0.1,
        0,
        -2.6 + floor(k / 3) * 0.12,
        0.045,
        0.045,
        2.3,
        8,
        k % 2 ? '#dfe1e2' : '#a86b34',
      );
    balcao(f, (a + b) / 2 - 0.4, b - 1, { cor: '#d8622b' });
  },
  lan(f, a, b, h, o) {
    forra(f, a, b, h, [['telas', {}, 1]], o);
    for (let u = a + 0.55; u < b - 0.3; u += 0.86) {
      cadeira(f, u, -2.45, u % 1.7 > 0.85 ? '#59f0c2' : '#26252c', -1);
    }
    f.caixa(a, b, 0.72, 0.77, o, o + 0.55, '#26252c');
    sf(f, a, b, o, o + 0.55, f.y + 0.8);
  },
  roupa(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['roupa', {}, 1.3],
        ['bones', {}, 0.8],
      ],
      o,
    );
    arara(f, a + 1.6, -1.5);
    arara(f, a + 3.9, -1.5);
    balcao(f, b - 2.6, b - 1.0, { cor: '#26252c' });
  },
  pousada(f, a, b, h, o) {
    forra(f, a, b, h, [['recepcao', {}, 1]], o);
    balcao(f, a + 2, b - 2, { cor: '#1d6fa5' });
    cadeira(f, a + 0.6, -2.6, '#c98d52', 1);
    cadeira(f, a + 1.2, -2.6, '#c98d52', 1);
  },
  delegacia(f, a, b, h, o) {
    const c = (a + b) / 2;
    forra(f, a, b, h, [['policia', {}, 1]], o);
    balcao(f, c - 2.4, c + 2.4, { cor: '#34598a', topo: '#f4f1ea', alto: 1.05 });
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) cadeira(f, c + s * (4.2 + k * 0.62), -2.8, '#22304f', 1);
    f.caixa(c - 0.9, c - 0.4, 1.05, 1.4, -2.05, -1.98, '#26252c', {}, f.d);
  },
  saude(f, a, b, h, o) {
    const c = (a + b) / 2;
    forra(f, a, b, h, [['saude', {}, 1]], o);
    balcao(f, c - 2, c + 2, { cor: '#3fa79f', topo: '#ffffff' });
    for (const s of [-1, 1])
      for (let l = 0; l < 2; l++)
        for (let k = 0; k < 5; k++) cadeira(f, c + s * (3.6 + k * 0.62), -2.8 + l * 1.3, '#3fa79f', 1);
  },
};

/** Onde o freguês encosta, contado no vão [a, b] da loja. Fica longe de quem tem nome (Cida, Luana, Tião, Neco), para comprar e conversar não brigarem pelo mesmo botão. */
const ENCOSTA = {
  padaria: (a, b) => (a + b) / 2 - 3.5,
  mercado: (a, b) => b - 0.97,
  oficina: (a, b) => (a + b) / 2 - 4.3,
  barbearia: (a, b) => a + (b - a) * 0.37,
  acai: (a, b) => (a + b) / 2 + 2.7,
  bar: (a, b) => (a + b) / 2 + 3,
  roupa: (a, b) => b - 1.8,
};
const bonito = (t) =>
  t
    .toLowerCase()
    .replace(/(^|[\s&])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
    .replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
/** Anota um balcão na medida do mundo. Mapa grande, compra e missão usam a mesma lista (mundo.pontos.balcoes). yaw = para onde o freguês olha. */
export function anotaBalcao(tipo, nome, compra, vende) {
  const [x, z] = aqui(...compra);
  const [vx, vz] = aqui(...vende);
  const yaw = Math.atan2(vx - x, vz - z);
  (K.pontos.balcoes ??= []).push({ tipo, nome: bonito(nome), x, z, yaw, vende: { x: vx, z: vz, yaw: yaw + PI } });
}
export function balcaoDaLoja(f, tipo, nome, u, o, oVende) {
  const a = f.p(u, 0, o);
  const b = f.p(u, 0, oVende);
  anotaBalcao(tipo, nome, [a[0], a[2]], [b[0], b[2]]);
}

/** Abre o térreo entre u0 e u1 e arruma por dentro conforme o tipo. h = altura do vão. Devolve o que sobrou de fachada fechada. */
export function comercio(m, f, u0, u1, h, tipo, brilho = '#ffdca8', nome = '') {
  const P = FUNDO;
  const piso = PISO[tipo] ?? '#d9d3c6';
  const c = PAREDE[tipo] ?? '#e8ddc8';
  const p = (u, v, o) => f.p(u, v, o);
  const fundo = -P;
  m.quad(p(u0, 0.012, 0), p(u1, 0.012, 0), p(u1, 0.012, fundo), p(u0, 0.012, fundo), piso, 1, 0.72); // piso
  m.quad(p(u0, h, fundo), p(u1, h, fundo), p(u1, h, 0), p(u0, h, 0), '#d9d2c4', 0.55, 0.8); // teto
  m.quad(p(u0, 0, 0), p(u0, 0, fundo), p(u0, h, fundo), p(u0, h, 0), c, 0.72, 0.8);
  m.quad(p(u1, 0, fundo), p(u1, 0, 0), p(u1, h, 0), p(u1, h, fundo), c, 0.72, 0.8);
  f.quad(u0, u1, 0, h, fundo, c, 0.6, 0.7);
  const L = f.larg / 2;
  const larga = u1 - u0;
  for (const k of larga > 9 ? [1 / 4, 3 / 4] : [1 / 2]) {
    const u = u0 + larga * k;
    m.quad(
      p(u - 0.6, h - 0.015, -1.95),
      p(u + 0.6, h - 0.015, -1.95),
      p(u + 0.6, h - 0.015, -1.75),
      p(u - 0.6, h - 0.015, -1.75),
      '#fbfdff',
    );
    const q = p(u, h - 0.25, -1.6);
    luz(q[0], q[1], q[2], brilho, 6.5, 1.15, 0, true);
  }
  if (larga > 9) {
    const u = (u0 + u1) / 2;
    f.caixa(u - 0.14, u + 0.14, 0, h, -0.32, -0.04, '#d9d2c4');
    sf(f, u - 0.14, u + 0.14, -0.32, -0.04, f.y + h + 0.17);
  } // pilar no meio do vão
  sf(f, -L, u0, fundo, 0, f.y + h + 0.17);
  sf(f, u1, L, fundo, 0, f.y + h + 0.17);
  (ARRUMA[tipo] ?? ARRUMA.mercado)(f, u0, u1, h, fundo + 0.02);
  if (nome) balcaoDaLoja(f, tipo, nome, (ENCOSTA[tipo] ?? ((a, b) => (a + b) / 2))(u0, u1), -1.05, -2.62);
}
/** Vendinha de beco: não tem fundo para entrar; a prateleira pintada fica logo atrás do balcão. */
export function vendinha(f, u0, u1, h) {
  const n = 1 + floor(mundo.entre(0, 1.99));
  f.quad(u0, u1, 0, h, 0.02, '#3a2c22', 0.8, 1);
  pinta(f, n === 1 ? 'mercado' : 'bebida', u0 + 0.05, u1 - 0.05, 0, h, 0.035, {
    n,
    px: round(min(u1 - u0, 3.6) * 118),
  });
  f.caixa(u0 + 0.05, u1 - 0.05, 0, 0.9, 0.05, 0.42, '#8a5a34', { topo: '#e6e0d2' });
}
