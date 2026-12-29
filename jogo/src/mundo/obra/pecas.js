// Caixa de peças da vila: o que se repete em todo canto (árvore, poste, varal, muro...).
// Todo módulo que constrói lugar usa daqui; no fim, bairro.js entrega tudo para a cena.
import { sorteador, limita } from '../../nucleo/util.js';
import { escurece } from '../../grafico/malha.js';
import { Obra } from '../../grafico/lote.js';
import { Placas } from './placas.js';
import { QUAL } from './plantas.js';
import { poeCaixa } from '../mapa/colisao.js';
import { TX, material, VITRINE, LAMPADA } from '../../grafico/texturas.js';
import * as planta from '../mapa/planta.js';
import * as mapa from '../mapa/mapa.js';
import { M, aqui, dura, firme, noMundo } from '../mapa/medida.js';

const { T } = planta;
/** Chão na medida em que se está construindo: planta ou mundo. */
export const relevo = (x, z, t) => (M.modo ? planta.relevo(x, z, t) : mapa.relevo(x, z, t));
export const tipoEm = (x, z) => (M.modo ? planta.tipoEm(x, z) : mapa.tipoEm(x, z));

export const r = sorteador(1987);
export const Y = 0.14; // altura da calçada e dos lotes
export const TINTAS = [
  '#cfa85c',
  '#7da39a',
  '#c88a6c',
  '#9db4bd',
  '#e2d8c2',
  '#c08a88',
  '#a3b083',
  '#b8adb4',
  '#d2a878',
  '#7f9db4',
  '#d9c88e',
  '#d3d3c6',
  '#b57f66',
  '#e6dfd0',
  '#c4b89e',
];
/** Reboco sem pintura e cimento: o que mais tem em parede de morro depois do tijolo. */
export const CRUS = ['#aaa499', '#b5ada0', '#9d978c', '#bcb4a4'];
export const CHIQUES = ['#f4f1ea', '#e6dfd2', '#cfc8bb', '#f7efe0', '#d9d4ca', '#8b8f92'];
export const TIJOLO = ['#c4774c', '#b86a42', '#cb8052'];
export const TELHA = ['#c1603a', '#b45434', '#cc6f45'];
export const CONCRETO = '#a8a196';
export const VIDRO = '#3d5a6c';
export const VERDES = ['#4f9440', '#5ca148', '#3f8440', '#6aa83f'];
export const FERRO = '#3f4a55';

material(TX.LISO, CHIQUES);
material(
  TX.REBOCO,
  TINTAS,
  '#f6dfae',
  '#8a96a0',
  '#f3ead8',
  '#f6c9d6',
  '#cfe0e3',
  '#c9b99c',
  '#f1e6d2',
  '#e9d3b0',
  '#f0cdb4',
  '#d9e2c9',
  '#f2e8d5',
  '#d9cdb8',
  '#fbf6ea',
  '#2f6fa8',
  '#dfe6ea',
);
material(TX.CRU, CRUS);
material(TX.TIJOLO, TIJOLO);
material(TX.TELHA, TELHA, '#4b4a4f');
material(TX.ASFALTO, '#5d5b63', '#504e56', '#6a676e');
material(TX.CALCADA, '#bdb3a2', '#cbbfa9', '#d8ccb6', '#c4b698');
material(
  TX.CONCRETO,
  CONCRETO,
  '#a99b86',
  '#8f877d',
  '#d9d2c4',
  '#d8d0c0',
  '#c9bfae',
  '#d6ccba',
  '#a9a499',
  '#d9d0c0',
  '#77737a',
  '#3a3535',
  '#b9b0a2',
  '#9c958a',
  '#878077',
);
material(TX.GRAMA, '#6f9f45', '#7db04c', '#69a83f');
material(TX.TERRA, '#9a7b58', '#c08a55', '#a9835a', '#857460');
material(TX.AREIA, '#f1d99b');
material(TX.PEDRINHA, '#e6dcc6', '#5f9f8f', '#e0953a', '#8d8478', '#7d766c', '#9b9184');
material(TX.PARALELO, '#8d857c', '#978e82');
material(TX.MURO, '#c9b897', '#a99c88');
material(TX.FOLHA, VERDES, '#d0567f', '#e0a33a', '#f3c22b', '#7a5fb0', '#357a3a');
material(TX.MATA, '#5f9150', '#6d9c5a', '#7ba86b', '#6f9f7c', '#4f8246');
material(TX.PALHA, '#c4a566'); // telhado de quiosque
material(
  TX.MADEIRA,
  '#7a573a',
  '#c98d52',
  '#8a6440',
  '#7a6a55',
  '#b67a40',
  '#c58b4e',
  '#94652f',
  '#7d5430',
  '#a9763f',
  '#7b4a2e',
  '#7c5a3c',
  '#c9a25c',
  '#a0713f',
  '#6b4a30',
  '#d8b27a',
);
material(TX.ZINCO, '#b9bcc0', '#8f9399', '#7f8a92', '#a65a3a', '#5f7f8f');
material(TX.VIDRO, VIDRO, '#35505f', '#2f4a58');
material(TX.PINTURA, '#e8b73b', '#e9e6de', '#efc02f', '#38363d', '#efe6d3');
material(VITRINE, '#4b3629', '#ffe2b0', '#f7e8cc', '#dff0ff', '#ffd9a0', '#e9f4ff');
material(LAMPADA, '#fff3c4', '#ffe9b0', '#ff5aa8', '#59f0c2', '#ff4a4a', '#ffd23f', '#7fd1ff', '#c78bff');

/** Tudo que está sendo construído. fios = linhas finas; luzes = o que acende à noite; vagas = veículos parados; tetos = onde não entra céu; longe = morros do horizonte; verde = pés de planta. */
export const K = {
  obra: new Obra(20, true),
  dec: new Obra(150),
  placas: new Placas(),
  mercadoria: new Placas(),
  fios: [],
  luzes: [],
  vagas: [],
  fora: [],
  tetos: [],
  pontos: {},
  longe: new Obra(9000),
  verde: [],
};
export const em = (x, z) => K.obra.em(x, z);
export const placa = (pt, x, y, z, w, h, yaw, dupla) => K.placas.solta(pt, x, y, z, w, h, yaw, dupla);
/** Luz que acende à noite. claro = tamanho do clarão (0 = sem). livre = não para em parede. */
export const luz = (x, y, z, cor = '#ffcf8a', raio = 11, forca = 1, claro = 0.5, livre = false) => {
  [x, z] = aqui(x, z);
  K.luzes.push({ x, y, z, cor, raio, forca, claro, livre });
};

// ---------------------------------------------------------------- pintura no chão
export const sobre = (x, z, a = 0.025) => relevo(x, z) + a;
export function faixa(x0, x1, z0, z1, hex, a) {
  K.dec
    .em((x0 + x1) / 2, (z0 + z1) / 2)
    .quad(
      [x0, sobre(x0 + 0.01, z1 - 0.01, a), z1],
      [x1, sobre(x1 - 0.01, z1 - 0.01, a), z1],
      [x1, sobre(x1 - 0.01, z0 + 0.01, a), z0],
      [x0, sobre(x0 + 0.01, z0 + 0.01, a), z0],
      hex,
    );
}

// ---------------------------------------------------------------- fios
const noChao = (p) => {
  const [x, z] = aqui(p[0], p[2]);
  return [x, p[1], z];
};
export const fio = (a, b) => K.fios.push([...noChao(a), ...noChao(b)]);
export function catenaria(a, b, q = 0.7, N = 6) {
  if (M.modo) {
    a = noChao(a);
    b = noChao(b);
    return noMundo(() => catenaria(a, b, q, N));
  }
  let p = a; // o fio se curva por igual mesmo onde a rua esticou
  for (let k = 1; k <= N; k++) {
    const t = k / N;
    const n = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - q * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    fio(p, n);
    p = n;
  }
}

// ---------------------------------------------------------------- telhado e laje
export function caixaDagua(m, x, y, z) {
  m.cil(x, y, z, 0.62, 0.74, 0.8, 9, '#2f7fc4', { topo: '#2a6ca8' });
  m.cil(x, y + 0.8, z, 0.78, 0.5, 0.16, 9, '#3a8fd6');
}
export function antena(m, x, y, z) {
  m = m.det;
  m.bloco(x, y + 0.6, z, 0.05, 1.2, 0.05, '#8b8b90');
  m.cil(x, y + 1.0, z + 0.06, 0.12, 0.42, 0.14, 9, '#d9d9dc', { eixo: 'z', topo: '#bfc0c4' });
}
const PANOS = ['#ffffff', '#e0524d', '#4aa3df', '#f4c542', '#7bc67b', '#f08cb0', '#2b2a33'];
/** Roupa pendurada entre dois pontos quaisquer. */
export function roupas(m, a, b, { cheio = 0.8 } = {}) {
  m = m.det;
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const ux = (b[0] - a[0]) / L;
  const uz = (b[2] - a[2]) / L;
  catenaria(a, b, 0.12, 3);
  for (let d = 0.35; d < L - 0.5; d += r.entre(0.55, 0.75)) {
    if (!r.chance(cheio)) continue;
    const h = r.entre(0.4, 0.85);
    const w = r.entre(0.34, 0.5);
    const k = r.item(PANOS);
    const y = a[1] + (b[1] - a[1]) * (d / L) - 0.05;
    const p = (u, v, o) => [a[0] + ux * u - uz * o, y - v, a[2] + uz * u + ux * o];
    m.quad(p(d, h, 0), p(d + w, h, 0), p(d + w, 0, 0), p(d, 0, 0), k);
    m.quad(p(d + w, h, 0.012), p(d, h, 0.012), p(d, 0, 0.012), p(d + w, 0, 0.012), k, 0.8);
  }
}
export function varal(m, x0, x1, y, z) {
  for (const x of [x0, x1]) m.det.bloco(x, y + 0.8, z, 0.06, 1.6, 0.06, '#7c6a55');
  roupas(m, [x0, y + 1.5, z], [x1, y + 1.5, z]);
}
/** Mureta em volta da laje: anel único, barato. */
export function mureta(m, x0, x1, z0, z1, y, h, hex, e = 0.12) {
  const T = y + h;
  const a = x0 + e;
  const b = x1 - e;
  const c = z0 + e;
  const d = z1 - e;
  const q = (A, B, f = 1) => m.quad([A[0], y, A[1]], [B[0], y, B[1]], [B[0], T, B[1]], [A[0], T, A[1]], hex, f);
  q([x0, z1], [x1, z1]);
  q([x1, z0], [x0, z0]);
  q([x1, z1], [x1, z0]);
  q([x0, z0], [x0, z1]);
  q([b, d], [a, d], 0.8);
  q([a, c], [b, c], 0.8);
  q([b, c], [b, d], 0.8);
  q([a, d], [a, c], 0.8);
  m.quad([x0, T, z1], [x1, T, z1], [b, T, d], [a, T, d], hex);
  m.quad([a, T, c], [b, T, c], [x1, T, z0], [x0, T, z0], hex);
  m.quad([b, T, d], [x1, T, z1], [x1, T, z0], [b, T, c], hex);
  m.quad([x0, T, z1], [a, T, d], [a, T, c], [x0, T, z0], hex);
}
export function laje(m, x0, x1, z0, z1, y, { bruta = false, enfeite = true } = {}) {
  if (!bruta) mureta(m, x0, x1, z0, z1, y, 0.55, '#d9d2c4');
  else
    for (const [x, z] of [
      [x0 + 0.2, z0 + 0.2],
      [x1 - 0.2, z0 + 0.2],
      [x0 + 0.2, z1 - 0.2],
      [x1 - 0.2, z1 - 0.2],
    ])
      if (r.chance(0.6)) {
        m.det.bloco(x, y + 0.35, z, 0.26, 0.7, 0.26, CONCRETO);
        m.det.bloco(x, y + 0.95, z, 0.05, 0.6, 0.05, '#8a4b32');
      }
  if (!enfeite) return;
  if (r.chance(0.75)) caixaDagua(m, r.entre(x0 + 1, x1 - 1), y, r.entre(z0 + 1, Math.max(z0 + 1.1, z1 - 1)));
  if (r.chance(0.3)) antena(m, r.entre(x0 + 0.6, x1 - 0.6), y, z1 - 0.6);
  if (r.chance(0.35) && x1 - x0 > 4) varal(m, x0 + 0.7, x1 - 0.7, y, (z0 + z1) / 2 + 0.6);
}
export function vaso(m, x, y, z, verde = '#4f9440') {
  firme(x, z, () => m.det.cil(x, y, z, 0.16, 0.22, 0.3, 7, '#b5613f'));
  const k = acaso(x, z);
  if (verde === '#d0567f') brota('florida', x, y + 0.2, z, 0.42);
  else brota(k < 0.4 ? 'espada' : k < 0.75 ? 'folhagem' : 'samambaia', x, y + 0.27, z, 0.85 + 0.3 * acaso(z, x));
}
/** Ar-condicionado de parede, no referencial de uma Fachada. */
export function arCond(f, u, v) {
  f.caixa(u - 0.42, u + 0.42, v, v + 0.56, 0.02, 0.34, '#dfe1e2', {}, f.d);
  f.quad(u - 0.3, u + 0.12, v + 0.1, v + 0.46, 0.35, '#8f9399', 1, 1, f.d);
  f.quad(u - 0.02, u + 0.02, v - 1.1, v, 0.03, '#dfe1e2', 1, 1, f.d);
}

// ---------------------------------------------------------------- verde
/** Número de 0 a 1 que só depende do lugar: a planta varia sem mexer na sorte de quem vem depois. */
const acaso = (x, z) => {
  const k = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return k - Math.floor(k);
};
/** Um pé de planta (nomes em plantas.js). */
function brota(nome, x, y, z, s) {
  [x, z] = aqui(x, z);
  const k = acaso(x, z);
  const q = acaso(z, x);
  K.verde.push([QUAL[nome], x, y, z, s, k * 6.283, 0.86 + 0.26 * q, (k - 0.5) * 0.14]);
}
/** Queima sorteios que o desenho antigo usava, para a rua continuar igual. */
const pula = (n) => {
  while (n--) r();
};
const FLORADA = { '#e0a33a': 'ipeAmarelo', '#f3c22b': 'ipeAmarelo', '#d0567f': 'ipeRosa', '#7a5fb0': 'ipeRoxo' };
const COPAS = ['ficus', 'sibipiruna', 'mangueira', 'ficusAlto'];

/** Árvore de rua. verde = a cor pedida: flor vira ipê, o resto escolhe a espécie. presa = o tronco segura quem bate. */
export const arvore = dura(function arvore(x, z, y = relevo(x, z), s = 1, verde = r.item(VERDES), presa = false) {
  const h = r.entre(1.9, 2.6) * s;
  pula(10);
  const [X, Z] = aqui(x, z);
  if (Z < -75 && X < 412 && !FLORADA[verde] && acaso(z, x) < 0.35) brota('bananeira', x, y, z, s);
  else brota(FLORADA[verde] ?? COPAS[Math.max(0, VERDES.indexOf(verde))], x, y, z, s * 1.06);
  if (presa) poeCaixa(x - 0.26, x + 0.26, z - 0.26, z + 0.26, y + h).fina = true;
});
/** Árvore da mata: centenas delas, quase sempre vistas de longe. */
export const arvoreLonge = dura((x, z, y, s) => brota(r.item(COPAS), x, y - 0.1, z, s * 1.02));
const DO_MATO = ['#5f8a3c', '#7a9a48', '#4f7a38'];
export const arbusto = dura((x, z, y = relevo(x, z), s = 1, verde = r.item(VERDES)) =>
  brota(verde === '#d0567f' ? 'florida' : DO_MATO.includes(verde) ? 'mato' : 'moita', x, y - 0.06, z, s * 0.95),
);
export const coqueiro = dura(function coqueiro(x, z, y = relevo(x, z), s = 1) {
  const h = r.entre(0.9, 1.15) * s;
  pula(26);
  brota(acaso(z, x) < 0.6 ? 'coqueiro' : 'coqueiroTorto', x, y, z, h);
  poeCaixa(x - 0.18, x + 0.18, z - 0.18, z + 0.18, y + 5).fina = true;
});
/** Palmeira imperial: tronco reto de coluna. Cara de bairro rico. */
export const palmeira = dura(function palmeira(x, z, y = relevo(x, z), s = 1) {
  const h = r.entre(0.94, 1.12) * s;
  pula(27);
  brota('palmeira', x, y, z, h);
  poeCaixa(x - 0.25, x + 0.25, z - 0.25, z + 0.25, y + 6).fina = true;
});
/** Cerca viva aparada. */
export function cercaViva(x0, x1, z0, z1, h = 1.1, y = Y) {
  em((x0 + x1) / 2, (z0 + z1) / 2).caixa(x0, y, z0, x1, y + h - 0.12, z1, '#357a3a', { ao: 0.7 });
  for (let z = z0 + 0.3; z < z1; z += 0.62) brota('moita', (x0 + x1) / 2, y + h - 0.62, z, 0.62); // folha solta por cima
  poeCaixa(x0, x1, z0, z1, y + h);
}

// ---------------------------------------------------------------- muros, grades, móveis de rua
/** Muro reto ao longo de um eixo, com capa em cima. */
export function muro(x0, x1, z0, z1, h, hex, { y = Y, capa = '#d9d2c4', caixa = true } = {}) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const e = 0.05;
  m.caixa(x0, y - 0.3, z0, x1, y + h, z1, hex, { ao: 0.75 });
  if (capa) m.caixa(x0 - e, y + h, z0 - e, x1 + e, y + h + 0.08, z1 + e, capa);
  if (caixa) poeCaixa(x0, x1, z0, z1, y + h);
}
/** Grade de ferro ao longo de um eixo. */
export function grade(x0, x1, z0, z1, h, hex = FERRO, { y = Y, passo = 0.32, base = 0, caixa = true } = {}) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const X = x1 - x0 > z1 - z0;
  const L = X ? x1 - x0 : z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const e = 0.03;
  const barra = (v, a) =>
    X ? m.caixa(x0, y + v, cz - e, x1, y + v + a, cz + e, hex) : m.caixa(cx - e, y + v, z0, cx + e, y + v + a, z1, hex);
  if (base) {
    X
      ? m.caixa(x0, y - 0.2, cz - 0.12, x1, y + base, cz + 0.12, '#d9d2c4', { ao: 0.8 })
      : m.caixa(cx - 0.12, y - 0.2, z0, cx + 0.12, y + base, z1, '#d9d2c4', { ao: 0.8 });
  }
  barra(base + 0.12, 0.05);
  barra(h - 0.12, 0.06);
  for (let d = 0; d <= L + 0.01; d += passo) {
    const x = X ? x0 + d : cx;
    const z = X ? cz : z0 + d;
    m.det.caixa(x - 0.014, y + base, z - 0.014, x + 0.014, y + h, z + 0.014, hex);
  }
  for (let d = 0; d <= L + 0.01; d += L / Math.max(1, Math.round(L / 3))) {
    const x = X ? x0 + d : cx;
    const z = X ? cz : z0 + d;
    m.caixa(x - 0.05, y, z - 0.05, x + 0.05, y + h + 0.08, z + 0.05, hex);
  }
  if (caixa)
    poeCaixa(X ? x0 : cx - 0.08, X ? x1 : cx + 0.08, X ? cz - 0.08 : z0, X ? cz + 0.08 : z1, y + h).fina = true;
}
/** Banco de praça. eixo = para onde ele corre. */
export const banco = dura(function banco(x, z, y = relevo(x, z), eixo = 'x', hex = '#c98d52') {
  const m = em(x, z);
  const X = eixo === 'x';
  const b = (a, c, l, y0, y1, h) =>
    X
      ? m.caixa(x - a, y + y0, z - c, x + l, y + y1, z + c, h, { fundo: true })
      : m.caixa(x - c, y + y0, z - a, x + c, y + y1, z + l, h, { fundo: true });
  b(1, 0.24, 1, 0.42, 0.5, hex);
  for (const s of [-0.8, 0.66])
    X
      ? m.caixa(x + s, y, z - 0.2, x + s + 0.14, y + 0.42, z + 0.2, CONCRETO)
      : m.caixa(x - 0.2, y, z + s, x + 0.2, y + 0.42, z + s + 0.14, CONCRETO);
  X ? poeCaixa(x - 1, x + 1, z - 0.24, z + 0.24, y + 0.6) : poeCaixa(x - 0.24, x + 0.24, z - 1, z + 1, y + 0.6);
});
export const lixeira = dura((x, z, y = relevo(x, z), hex = '#2f7a4a') => {
  const m = em(x, z).det;
  poeCaixa(x - 0.2, x + 0.2, z - 0.2, z + 0.2, y + 0.85);
  m.cil(x, y, z, 0.22, 0.27, 0.75, 9, hex);
  m.cil(x, y + 0.75, z, 0.29, 0.2, 0.1, 9, escurece(hex, 0.7));
});
export const sacos = dura((x, z, y = relevo(x, z), n = 4) => {
  const m = em(x, z).det;
  for (let k = 0; k < n; k++)
    m.bolota(
      x + r.entre(-0.5, 0.5),
      y + 0.2 + (k > 2 ? 0.28 : 0),
      z + r.entre(-0.4, 0.4),
      0.3,
      0.26,
      0.3,
      r.item(['#26252b', '#2f4a73', '#2b2a30']),
      { det: 1, irreg: 0.2, semente: k + x },
    );
});
export const mesa = dura(function mesa(x, z, y, hex, sombra) {
  const m = em(x, z);
  const k = escurece(hex, 0.85);
  m.bloco(x, y + 0.72, z, 0.75, 0.05, 0.75, hex);
  m.bloco(x, y + 0.36, z, 0.08, 0.72, 0.08, k);
  poeCaixa(x - 0.38, x + 0.38, z - 0.38, z + 0.38, y + 0.8);
  for (const s of [-0.75, 0.75]) {
    m.bloco(x + s, y + 0.42, z, 0.4, 0.05, 0.4, hex);
    m.bloco(x + s * 1.25, y + 0.68, z, 0.05, 0.5, 0.4, hex);
    m.bloco(x + s, y + 0.2, z, 0.3, 0.4, 0.3, k);
  }
  if (sombra) guardaSol(x, z, y, sombra, 0.3);
});
export const guardaSol = dura(function guardaSol(x, z, y, c, sobe = 0) {
  const m = em(x, z);
  const h = sobe;
  m.bloco(x, y + 1.05 + h / 2, z, 0.05, 2.1 + h, 0.05, '#f7f3ea');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    const b = ((i + 1) / 8) * 6.283;
    const p = (g) => [x + Math.sin(g) * 1.35, y + 1.85 + h, z + Math.cos(g) * 1.35];
    const k = i % 2 ? c : '#fbf6ea';
    m.tri([x, y + 2.35 + h, z], p(a), p(b), k);
    m.tri([x, y + 2.33 + h, z], p(b), p(a), k, 0.6);
  }
});
const BANDEIRA = ['#e0524d', '#f4c542', '#4aa3df', '#5cb85c', '#f08cb0', '#ffffff'];
export function bandeirinhas(a, b) {
  if (M.modo) {
    a = noChao(a);
    b = noChao(b);
    return noMundo(() => bandeirinhas(a, b));
  }
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.55));
  let ant = null;
  const m = em((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).det;
  const dx = (b[0] - a[0]) / n;
  const dz = (b[2] - a[2]) / n;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const p = [a[0] + dx * k, a[1] + (b[1] - a[1]) * t - 2.16 * t * (1 - t), a[2] + dz * k];
    if (ant) {
      fio(ant, p);
      const e = 0.32;
      const q = [
        [p[0] - dx * 0.8, p[1] - 0.02, p[2] - dz * 0.8],
        [p[0] - dx * 0.4, p[1] - 0.02 - e, p[2] - dz * 0.4],
        [p[0], p[1] - 0.02, p[2]],
      ];
      m.tri(q[0], q[1], q[2], BANDEIRA[k % 6]);
      m.tri(q[2], q[1], q[0], BANDEIRA[k % 6], 0.85);
    }
    ant = p;
  }
}
/** Poste comum da rua. (ex,ez) = para que lado sai o braço da lâmpada. Na rua larga o braço chega mais longe que na do morro. */
export const poste = dura(function poste(x, z, y, ex, ez, { trafo = r.chance(0.3), acesa = true } = {}) {
  const m = em(x, z);
  const D = m.det;
  m.cil(x, y - 0.3, z, 0.15, 0.1, 8.3, 6, '#a9a499');
  m.bloco(x, y + 7.4, z, ez ? 0.12 : 1.9, 0.12, ez ? 1.9 : 0.12, '#7a6a55');
  if (trafo) m.cil(x + 0.3, y + 5.7, z, 0.25, 0.25, 0.7, 8, '#8f959b');
  for (const o of [-0.8, 0, 0.8]) D.bloco(x + (ez ? 0 : o), y + 7.55, z + (ez ? o : 0), 0.08, 0.18, 0.08, '#e9e6df');
  const L = y < 1 ? 2.7 : 1.7;
  const bx = x + ex * L;
  const bz = z + ez * L;
  m.bloco(x + (ex * L) / 2, y + 6.72, z + (ez * L) / 2, ex ? L : 0.07, 0.07, ez ? L : 0.07, '#8b8b90');
  m.bloco(bx, y + 6.64, bz, 0.36, 0.13, 0.36, '#8b8b90');
  m.bloco(bx, y + 6.55, bz, 0.28, 0.06, 0.28, '#fff3c4');
  poeCaixa(x - 0.16, x + 0.16, z - 0.16, z + 0.16, y + 7).fina = true;
  if (acesa) luz(bx, y + 6.5, bz, '#ffc37a', y < 1 ? 17 : 13, y < 1 ? 1.25 : 1, 0.75);
});
/** Poste baixo e elegante, com fiação enterrada. */
export const lampiao = dura((x, z, y = relevo(x, z), cor = '#ffe0b0', h = 3.6) => {
  const m = em(x, z);
  m.cil(x, y, z, 0.09, 0.06, h, 6, '#2f3a40');
  m.bloco(x, y + h + 0.16, z, 0.3, 0.32, 0.3, '#fff3c4');
  m.bloco(x, y + h + 0.36, z, 0.4, 0.06, 0.4, '#2f3a40');
  poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1, y + h).fina = true;
  luz(x, y + h, z, cor, 9, 0.85, 0.5);
});

/** Veículo parado na rua. Quem desenha é a Frota; dá para furtar, então a caixa pode sumir. */
export const vaga = dura(function vaga(x, z, yaw, modelo, cor) {
  const h = Math.abs(Math.sin(yaw)) > 0.5;
  const moto = modelo === 'moto';
  const w = moto ? 0.35 : 0.97;
  const c = moto ? 0.95 : 2.36;
  const y = relevo(x, z);
  const [X, Z] = aqui(x, z);
  K.vagas.push({
    x: X,
    z: Z,
    y,
    yaw,
    modelo,
    cor,
    caixa: poeCaixa(x - (h ? c : w), x + (h ? c : w), z - (h ? w : c), z + (h ? w : c), y + (moto ? 1.1 : 1.45)),
  });
});
export { poeCaixa, T, limita, escurece };
