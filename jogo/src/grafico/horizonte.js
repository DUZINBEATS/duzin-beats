// O que a parede da frente esconde nem vai para a placa de vídeo.
// A câmera anda rente ao chão e casa nasce do chão. Então basta saber, para cada rumo em volta dela,
// até que altura a vista está tapada e a partir de que distância. É conta de papel, sem perguntar nada à placa.
import { aqui } from '../mundo/mapa/medida.js';
import { altura } from '../mundo/mapa/mapa.js';

const RUMOS = 1024; // um a cada 0,35 grau: uns cinco pontos da tela do celular
const ANEL = 8;
const ANEIS = 48;
const GRANDE = 2.2; // parede menor que isto não esconde nada que valha a conta
const VOLTA = Math.PI * 2;
const PASSO = RUMOS / VOLTA;

const DX = new Float64Array(RUMOS);
const DZ = new Float64Array(RUMOS);
for (let k = 0; k < RUMOS; k++) {
  const a = (k + 0.5) / PASSO;
  DX[k] = 1 / (Math.sin(a) || 1e-9);
  DZ[k] = 1 / (Math.cos(a) || 1e-9);
}

/** Paredes que tapam: x0 z0 x1 z1 topo, cinco números cada, na medida do mundo. */
let T = new Float32Array(5 * 512);
let nT = 0;
/** Anota um volume fechado, de parede dos quatro lados. Só vale se nasce do chão: por baixo do que é suspenso se enxerga. */
export function tapa(x0, y0, z0, x1, y1, z1) {
  if (x1 - x0 < GRANDE || z1 - z0 < GRANDE || y1 - y0 < GRANDE) return;
  const [ax, az] = aqui(x0, z0);
  const [bx, bz] = aqui(x0, z1);
  const [cx, cz] = aqui(x1, z0);
  const [dx, dz] = aqui(x1, z1);
  const e = Math.max(ax, bx);
  const d = Math.min(cx, dx);
  const f = Math.max(az, cz);
  const g = Math.min(bz, dz);
  for (const x of [e, (e + d) / 2, d]) for (const z of [f, (f + g) / 2, g]) if (y0 > altura(x, z) + 0.45) return;
  if ((nT + 1) * 5 > T.length) {
    const n = new Float32Array(T.length * 2);
    n.set(T);
    T = n;
  }
  T.set([e, f, d, g, y1], nT++ * 5);
}

/** H[anel · RUMOS + rumo] = inclinação (altura / distância) até onde a vista está tapada para quem está daquele anel em diante. */
const H = new Float32Array((ANEIS + 1) * RUMOS);
/** Desligado, nada fica escondido: é assim que o teste confere que o corte não come a tela. */
export const CORTE = { ligado: true };
let X = 1e9;
let Y = 0;
let Z = 1e9;
let rumo = 0; // para onde ela olha e quanto a conta abriu para cada lado
let meia = Math.PI;
let c0 = 0; // o mesmo em colunas da tabela: a primeira e quantas
let nC = RUMOS;
let de = 0; // o último intervalo de rumos calculado por `leque`
let ate = 0;
/** Em que rumos a caixa aparece para a câmera. Devolve false com a câmera dentro dela. */
function leque(x0, z0, x1, z1) {
  let ax;
  let az;
  let bx;
  let bz;
  if (X < x0) {
    ax = Z > z1 ? x1 : x0;
    az = z1;
    bx = Z < z0 ? x1 : x0;
    bz = z0;
  } else if (X > x1) {
    ax = Z < z0 ? x0 : x1;
    az = z0;
    bx = Z > z1 ? x0 : x1;
    bz = z1;
  } else if (Z < z0) {
    ax = x0;
    bx = x1;
    az = bz = z0;
  } else if (Z > z1) {
    ax = x1;
    bx = x0;
    az = bz = z1;
  } else return false;
  let a = Math.atan2(ax - X, az - Z);
  let b = Math.atan2(bx - X, bz - Z);
  if (b < a) b += VOLTA;
  if (b - a > Math.PI) {
    const c = b - VOLTA;
    b = a;
    a = c;
  }
  if (a < 0) {
    a += VOLTA;
    b += VOLTA;
  }
  de = a * PASSO;
  ate = b * PASSO;
  return true;
}

/**
 * Refaz a conta para a câmera em (x, y, z). vista = até onde parede é desenhada; para = rumo do meio da tela e
 * abre = quanto ela mostra para cada lado, em radianos. O que fica fora desse leque conta como à vista.
 */
export function olhaEmVolta(x, y, z, vista, para = 0, abre = Math.PI) {
  if (CORTE.ligado && Math.abs(x - X) + Math.abs(y - Y) + Math.abs(z - Z) < 0.02) {
    const vira = Math.abs(((((para - rumo) % VOLTA) + VOLTA + Math.PI) % VOLTA) - Math.PI);
    if (meia > 3 || vira + abre <= meia) return;
  }
  X = CORTE.ligado ? x : 1e9; // desligado, a conta volta do zero no próximo quadro
  Y = y;
  Z = z;
  H.fill(-1e9);
  if (!CORTE.ligado) return;
  rumo = para;
  meia = abre > 1.4 ? Math.PI : abre + 0.12;
  const tudo = meia > 3;
  // as duas beiradas da tela: casa inteira para fora de uma delas nem entra na conta
  const ca = Math.cos(rumo - meia);
  const sa = Math.sin(rumo - meia);
  const cb = Math.cos(rumo + meia);
  const sb = Math.sin(rumo + meia);
  const R = Math.min(ANEIS * ANEL, vista);
  for (let i = 0, o = 0; i < nT; i++, o += 5) {
    const x0 = T[o] - x;
    const z0 = T[o + 1] - z;
    const x1 = T[o + 2] - x;
    const z1 = T[o + 3] - z;
    if (x0 > R || x1 < -R || z0 > R || z1 < -R) continue;
    if (
      !tudo &&
      ((ca > 0 ? x1 : x0) * ca - (sa > 0 ? z0 : z1) * sa < 0 || (sb > 0 ? z1 : z0) * sb - (cb > 0 ? x0 : x1) * cb < 0)
    )
      continue;
    if (!leque(T[o], T[o + 1], T[o + 2], T[o + 3])) continue;
    const h = T[o + 4] - y;
    for (let k = Math.ceil(de - 0.5), f = ate - 0.5; k <= f; k++) {
      const c = k & (RUMOS - 1);
      const u = DX[c];
      const v = DZ[c];
      let a = x0 * u;
      let b = x1 * u;
      if (a > b) {
        const t = a;
        a = b;
        b = t;
      }
      let p = z0 * v;
      let q = z1 * v;
      if (p > q) {
        const t = p;
        p = q;
        q = t;
      }
      const perto = a > p ? a : p;
      const longe = b < q ? b : q;
      if (longe <= perto || longe >= R || perto <= 0) continue;
      const m = (Math.ceil(longe / ANEL) * RUMOS + c) | 0;
      const s = h > 0 ? h / perto : h / longe;
      if (s > H[m]) H[m] = s;
    }
  }
  // o que tapa de perto continua tapando mais longe
  c0 = tudo ? 0 : Math.floor((rumo - meia) * PASSO) + 2 * RUMOS;
  nC = tudo ? RUMOS : Math.ceil(meia * 2 * PASSO) + 1;
  for (let m = RUMOS; m < H.length; m += RUMOS)
    for (let c = c0; c < c0 + nC; c++) {
      const k = m + (c & (RUMOS - 1));
      if (H[k - RUMOS] > H[k]) H[k] = H[k - RUMOS];
    }
}

/** A caixa (x0 y0 z0 x1 y1 z1, a partir de o) passa por cima ou pelo lado do que tapa a vista? */
export function escapa(C, o) {
  const x0 = C[o];
  const z0 = C[o + 2];
  const x1 = C[o + 3];
  const z1 = C[o + 5];
  const a = X < x0 ? x0 - X : X > x1 ? X - x1 : 0;
  const b = Z < z0 ? z0 - Z : Z > z1 ? Z - z1 : 0;
  const d = Math.sqrt(a * a + b * b);
  const n = (d / ANEL) | 0;
  if (n < 1 || !leque(x0, z0, x1, z1)) return true;
  const h = C[o + 4] - Y;
  let s;
  if (h > 0) s = h / d;
  else {
    const e = Math.max(X - x0, x1 - X);
    const f = Math.max(Z - z0, z1 - Z);
    s = h / Math.sqrt(e * e + f * f);
  }
  const m = (n > ANEIS ? ANEIS : n) * RUMOS;
  let fora = true;
  for (let k = Math.floor(de); k <= ate; k++) {
    if (((k - c0) & (RUMOS - 1)) >= nC) continue; // essa ponta da caixa já saiu da tela
    if (H[m + (k & (RUMOS - 1))] < s) return true;
    fora = false;
  }
  return fora;
}
/** O mesmo para o que cabe num cilindro: gente, carro, árvore. topo = altura do ponto mais alto. */
export function avista(x, z, r, topo) {
  const a = x - X;
  const b = z - Z;
  const d = Math.sqrt(a * a + b * b);
  const n = ((d - r) / ANEL) | 0;
  if (d <= r || n < 1) return true;
  const h = topo - Y;
  const s = h > 0 ? h / (d - r) : h / (d + r);
  const m = (n > ANEIS ? ANEIS : n) * RUMOS;
  let c = Math.atan2(a, b);
  if (c < 0) c += VOLTA;
  const w = (r / d) * PASSO * 1.05;
  c *= PASSO;
  for (let k = Math.floor(c - w), f = c + w; k <= f; k++) if (H[m + (k & (RUMOS - 1))] < s) return true;
  return false;
}
