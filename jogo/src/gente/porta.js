// Entrar e sair do carro pela porta: por onde passa o quadril, onde cada pé pisa e a pose de cada instante.
// As contas são em metros do carro: l para o lado de onde ele vem, y para cima, z para a frente. n vai de 0 (em pé, mão na maçaneta) a 1 (sentado).
import { SK } from './esqueleto.js';
import { andando, dirigindo, mescla, perna, pose } from './poses/index.js';
import { PORTA, tamanho } from '../veiculos/modelos.js';

const { sin, cos, min, max, acos, PI } = Math;
const sv = (x) => ((x = max(0, min(1, x))), x * x * (3 - 2 * x));

const PADRAO = [0.47, -0.2, 0.26, 0.8]; // quadril (altura e frente), assoalho e fim da cabine de um carro comum
const TORN = SK.torn + 0.005;
const H = [0, 0, 0];
const PE = [0, 0, 0];

/** Curva lisa que passa pelas linhas [n, l, y, z]. */
function ponto(K, n, o) {
  let i = 0;
  while (i < K.length - 2 && n > K[i + 1][0]) i++;
  const b = K[i];
  const c = K[i + 1];
  const a = K[i - 1] ?? b;
  const d = K[i + 2] ?? c;
  const h = c[0] - b[0];
  const t = max(0, min(1, (n - b[0]) / h));
  const t2 = t * t;
  const t3 = t2 * t;
  for (let q = 1; q < 4; q++) {
    const m0 = i ? ((c[q] - a[q]) / (c[0] - a[0])) * h : 0;
    const m1 = K[i + 2] ? ((d[q] - b[q]) / (d[0] - b[0])) * h : 0;
    o[q - 1] = (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[q] + (t3 - t2) * m1;
  }
  return o;
}

/** As medidas de uma entrada: carro v, lado 1 (esquerda) ou -1 (direita). chao: altura da calçada ali, contada do carro. */
export function vaoDaPorta(v, lado, chao = 0) {
  const P = PORTA[v.M.malha];
  const [y, z, piso, pes] = P?.senta ?? PADRAO;
  const w = tamanho(v.M)[0];
  const L = w + 0.37;
  const A = (P?.f ?? -0.4) - 0.12; // atrás da beirada da porta, senão ela abre em cima dele
  const b = (v.p.volanteX ?? 0.36) * lado; // o banco do motorista, visto deste lado
  const cal = min(pes - 0.22, z + 0.72);
  const ch = chao + TORN;
  const e = piso + TORN + 0.02;
  return {
    lado,
    L,
    A,
    // quanto o encosto deita para o olho cair na altura do desenho
    deita: max(0.2, min(0.6, acos(max(0.6, min(0.98, ((v.M.olhoY ?? 1.14) - y) / 0.71))))),
    quadril: [
      [0, L, chao + SK.quadril, A],
      [0.2, L, chao + SK.quadril, A],
      [0.44, w + 0.22, chao + 0.9, z + 0.04],
      [0.66, w - 0.04, y + 0.06, z],
      [0.86, b, y, z],
      [1, b, y, z],
    ],
    fora: [
      [0, L + 0.09, ch, A + 0.03],
      [0.2, L + 0.09, ch, A + 0.03],
      [0.3, L + 0.02, ch + 0.09, A + 0.45],
      [0.4, w + 0.32, ch, z + 0.22],
      [0.68, w + 0.32, ch, z + 0.22],
      [0.8, w - 0.02, e + 0.2, z + 0.44],
      [0.95, b + 0.12, e, cal],
      [1, b + 0.12, e, cal],
    ],
    dentro: [
      [0, L - 0.09, ch, A - 0.03],
      [0.32, L - 0.09, ch, A - 0.03],
      [0.46, w + 0.02, e + 0.2, z + 0.34],
      [0.6, w - 0.3, e + 0.02, cal - 0.12],
      [0.9, b - 0.1, e, cal],
      [1, b - 0.1, e, cal],
    ],
  };
}

/** Onde a raiz do corpo fica no instante n, nos eixos do carro (x = esquerda dele). */
export function peloVao(n, R, V) {
  ponto(R.quadril, n, H);
  return V.set(H[0] * R.lado, H[1] - SK.quadril, H[2]);
}

/** Para onde ele olha no instante n, contado do rumo do carro. */
export const giroNoVao = (n, lado, saindo) =>
  lado *
  (saindo
    ? 0.5 * sv((n - 0.3) / 0.15) * (1 - sv((n - 0.7) / 0.2))
    : 0.12 * sv((n - 0.3) / 0.2) - 1.15 * (1 - sv((n - 0.2) / 0.18)));

/** A pose no instante n. giro: para onde o corpo está virado, contado do rumo do carro. */
export function noVao(n, R, giro, saindo) {
  const { lado } = R;
  mescla(
    () => andando(0, 0, 0),
    () => dirigindo(0),
    sv((n - 0.46) / 0.42),
  );
  const E = lado > 0;
  const bate = sv((n - 0.7) / 0.08) * (1 - sv((n - 0.9) / 0.08)); // puxa a porta por dentro
  const puxa = saindo ? 0 : sv(n / 0.08) * (1 - sv((n - 0.24) / 0.12));
  const o = E ? 'omE' : 'omD';
  const c = E ? 'cotE' : 'cotD';
  const a = E ? 'abE' : 'abD';
  pose[o] += -0.95 * puxa - 0.25 * bate;
  pose[c] += -0.5 * puxa + 0.5 * bate;
  pose[a] += 0.5 * bate;
  const m = sin(PI * max(0, min(1, (n - 0.34) / 0.56))); // no meio do caminho ele se abaixa, senão bate a cabeça no teto
  const s = sv((n - 0.62) / 0.3);
  pose.quadX = -R.deita * s;
  pose.tronco += 0.62 * m;
  pose.quadZ += 0.34 * m * lado;
  pose.cabX += 0.2 * m;
  pose.inteiro = 1;
  pose.desce = 0;
  ponto(R.quadril, n, H);
  const cs = cos(giro);
  const sn = sin(giro);
  for (let q = 0; q < 2; q++) {
    ponto((q === 0) === E ? R.fora : R.dentro, n, PE);
    const dl = (PE[0] - H[0]) * lado;
    const dz = PE[2] - H[2];
    const x = dl * cs - dz * sn;
    perna(q, (q ? -x : x) - SK.coxaX, PE[1] - H[1], dl * sn + dz * cs, -0.45 * s);
  }
  return pose;
}
