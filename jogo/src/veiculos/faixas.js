// Os trilhos do trânsito: a faixa de cada rua, a curva de cada esquina e o que cruza com o quê.
import { GRAFO, FAIXAS, ESQUINA, noCondominio } from '../mundo/mapa/mapa.js';

const { abs, hypot, min, atan2 } = Math;

const N = GRAFO.nos;
export const viz = N.map(() => []);
for (const [a, b, peso] of GRAFO.arestas)
  if (peso < 3 && !N[a].solta && !N[b].solta && !noCondominio(N[a].x, N[a].z) && !noCondominio(N[b].x, N[b].z)) {
    viz[a].push(b);
    viz[b].push(a);
  }
export const NOS = N.map((_, i) => i).filter((i) => viz[i].length);
export const subida = (a, b) => N[a].morro || N[b].morro;
/** Centro de cada faixa de quem vai de a para b, do meio da rua para fora. */
export const pistas = (a, b) => FAIXAS(subida(a, b) ? 5 : emX(a, b) ? N[a].mz : N[a].mx).meio;
/** Quanto a esquina ocupa para quem chega nela indo em pé (z) ou deitado (x): até a beira de dentro da faixa de pedestre. */
const boca = (n, deitado) => ESQUINA(deitado ? N[n].mx : N[n].mz).faixa[0];
export const PARE = 3.9; // PARE = do fim do trecho até a linha onde se para

const feitos = new Map();
const fecha = (p, o) => {
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, s, total: s.at(-1), ...o };
};
export const emX = (a, b) => N[a].z === N[b].z;
const eixo = (a, b) => {
  const dx = N[b].x - N[a].x;
  const dz = N[b].z - N[a].z;
  const l = hypot(dx, dz);
  return [dx / l, dz / l];
};
/** Para que lado se vira na esquina b: 0 reto, 1 esquerda (ou volta), 2 direita. x leste, z sul: vetorial positivo = direita. */
export function virada(a, b, c) {
  if (a === c) return 1;
  const [ax, az] = eixo(a, b);
  const [bx, bz] = eixo(b, c);
  const v = ax * bz - az * bx;
  return abs(v) < 0.3 ? 0 : v > 0 ? 2 : 1;
}
/** Trecho da esquina a até a esquina b: entra na faixa i e chega na faixa o, trocando no meio do quarteirão. */
export function faixa(a, b, i = 0, o = i) {
  const k = (a * 256 + b) * 4 + i * 2 + o;
  let f = feitos.get(k);
  if (f) return f;
  const [dx, dz] = eixo(a, b);
  const l = pistas(a, b);
  const ma = boca(a, dx !== 0);
  const mb = boca(b, dx !== 0);
  const L = hypot(N[b].x - N[a].x, N[b].z - N[a].z) - ma - mb;
  const p = [];
  const em = (s, v) => p.push([N[a].x + dx * (ma + s) - dz * v, N[a].z + dz * (ma + s) + dx * v]);
  const q = L * 0.34;
  const w = min(26, L * 0.4);
  em(0, l[i]);
  if (i !== o)
    for (let n = 0; n <= 8; n++) {
      const u = n / 8;
      em(q + w * u, l[i] + (l[o] - l[i]) * u * u * (3 - 2 * u));
    }
  em(L, l[o]);
  const duas = l.length > 1;
  feitos.set(
    k,
    (f = fecha(p, {
      a,
      b,
      i,
      o,
      reta: true,
      morro: subida(a, b),
      larga: duas,
      troca: q + w / 2,
      cabe: l.map((_, n) => (duas ? (n ? [-1.4, 4.2] : [-4.2, 0.5]) : [-1.4, 6.2])),
    })),
  );
  return f; // cabe = quanto dá para sair da faixa, à direita (−) e à esquerda (+)
}
/** Curva da esquina b, de quem vem de a pela faixa i e vai para c: à direita cai na faixa de fora, à esquerda na de dentro. */
export function curva(a, b, c, i = 0) {
  const k = 1e6 + ((a * 256 + b) * 256 + c) * 2 + i;
  let f = feitos.get(k);
  if (f) return f;
  const vira = virada(a, b, c);
  const cabe = pistas(b, c).length - 1;
  const o = vira === 2 ? cabe : vira === 1 ? 0 : min(i, cabe);
  const e = faixa(a, b, i).p.at(-1);
  const s = faixa(b, c, o).p[0];
  const [ax, az] = eixo(a, b);
  const [bx, bz] = eixo(b, c);
  const d = hypot(s[0] - e[0], s[1] - e[1]);
  const volta = a === c;
  const q = d * (volta ? 1.1 : 0.4);
  const p = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const u = 1 - t;
    const A = u * u * u;
    const B = 3 * u * u * t;
    const C = 3 * u * t * t;
    const D = t * t * t;
    p.push([
      A * e[0] + B * (e[0] + ax * q) + C * (s[0] - bx * q) + D * s[0],
      A * e[1] + B * (e[1] + az * q) + C * (s[1] - bz * q) + D * s[1],
    ]);
  }
  feitos.set(
    k,
    (f = fecha(p, {
      a: b,
      b: c,
      de: a,
      no: b,
      i,
      o,
      reta: false,
      vira,
      v: volta ? 2.8 : vira === 0 ? 99 : vira === 2 ? 4.7 : 6.4,
    })),
  );
  return f;
}
/** Quem está passando pela esquina atrapalha quem quer entrar nela? Mesma origem: um segue o outro. De frente: só se alguém virar à esquerda. De lado: quase sempre. */
export const cruzam = (p, q) =>
  p.de === q.de
    ? false
    : emX(p.de, p.no) === emX(q.de, q.no)
      ? p.vira === 1 || q.vira === 1
      : !(p.vira === 2 && q.vira === 2);
const P = { x: 0, z: 0, yaw: 0 };
export function ponto(f, s) {
  let i = 1;
  while (i < f.s.length - 1 && f.s[i] < s) i++;
  const a = f.p[i - 1];
  const b = f.p[i];
  const l = f.s[i] - f.s[i - 1] || 1;
  const t = (s - f.s[i - 1]) / l;
  P.x = a[0] + (b[0] - a[0]) * t;
  P.z = a[1] + (b[1] - a[1]) * t;
  P.yaw = atan2(b[0] - a[0], b[1] - a[1]);
  return P;
}
