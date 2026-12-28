// Quem pilota barco sem ser o jogador: um caminho arredondado, passo a passo, e um olho alguns metros à frente nele.
import { difAng, dist2d, limita } from '../nucleo/util.js';

const { atan2, floor, min } = Math;
export const PARADO = { acel: 0, freio: 0, mao: false, dir: 0 };

/** [[x, z], …] → o mesmo caminho em passos de um metro, sem quina. */
export function caminho(pontos) {
  const l = [];
  const p = (k) => pontos[limita(k, 0, pontos.length - 1)];
  for (let i = 0; i < pontos.length - 1; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const n = Math.round(dist2d(b[0], b[1], c[0], c[1]));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = (j) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      l.push({ x: q(0), z: q(1) });
    }
  }
  const [x, z] = pontos.at(-1);
  l.push({ x, z });
  return l;
}

export class Leme {
  constructor(trilho) {
    this.trilho = trilho;
    this.m = 0;
  }
  get resta() {
    return this.trilho.length - 1 - this.m;
  }
  /** Em que metro do caminho este ponto está; só anda para a frente. */
  mede(o, folga = 24) {
    const l = this.trilho;
    let d = 1e9;
    for (let k = this.m; k < min(l.length, this.m + folga); k++) {
      const q = dist2d(o.x, o.z, l[k].x, l[k].z);
      if (q < d) {
        d = q;
        this.m = k;
      }
    }
    return this.m;
  }
  /** Os controles para o barco v seguir o caminho na velocidade `quer`. */
  pilota(v, quer, forca = 2.1) {
    const l = this.trilho;
    const alvo = l[min(l.length - 1, this.m + 6 + floor(v.v * 0.7))];
    const torto = difAng(v.yaw, atan2(alvo.x - v.x, alvo.z - v.z));
    return {
      acel: v.v < quer ? limita((quer - v.v) * 0.7 + 0.16, 0, 1) : 0.05,
      freio: v.v > quer + 0.8 ? 0.6 : 0,
      mao: false,
      dir: limita(-torto * forca, -1, 1),
      torto,
    };
  }
}
