// Os paredões de pedra do cânion: camadas, cor, trinca e o mato que nasce na beira.
import { cor } from '../../../grafico/malha.js';
import { r, em, arvoreLonge, arbusto, limita } from '../pecas.js';
import { TX } from '../../../grafico/texturas.js';
import { mistura } from '../../../nucleo/util.js';
import * as R from '../../mapa/represa.js';
import { embaralha, nuvem, passo } from './ruido.js';
import { ROCHA } from './cores.js';

const { sin, min, max, hypot, floor } = Math;
const { REP, CORTE, antesDoCorte, distanciaDoCorte } = R;

// ---------------------------------------------------------------- paredão de quartzito: camadas deitadas, degrau, mancha e mato
/** Alturas onde uma camada acaba e outra começa. */
const CAMADAS = (() => {
  const l = [-6, -1.7, 0.5];
  for (let k = 0; l.at(-1) < 46; k++) l.push(l.at(-1) + 0.9 + 1.9 * embaralha(k, 7, 71));
  return l;
})();
const jeitoDaCamada = CAMADAS.map((_, k) => ({ sai: embaralha(k, 1, 73), esc: 7 + 12 * embaralha(k, 2, 74) }));
const LAVADA = cor('#dccfb4');
const CREME = cor('#cbb189');
const OCRE = cor('#b58c5b');
const CINZA = cor('#9b9083');
const FERRUGEM = cor('#a5673d');
const MUSGO = cor('#76854a');
const FUNDA = cor('#5f6a52');
/** Cor da pedra num ponto: faixas deitadas, mancha grande de ferrugem, escorrido em pé e a marca clara do nível da água. */
function tom(x, y, z, h, o) {
  const s = x + z * 0.8;
  const faixa1 = nuvem(s * 0.024, y * 0.36, 90);
  const cz = passo(0.42, 0.74, nuvem(x * 0.043, z * 0.043 + y * 0.03, 91));
  const fe = passo(0.56, 0.84, nuvem((x - z) * 0.052, y * 0.06, 92)) * 0.75;
  const veio = nuvem(s * 0.5, y * 0.035, 93);
  const mu = passo(2.2, 0.2, h - y) * passo(0.35, 0.6, nuvem(s * 0.3, 1, 94)) * 0.8;
  const ag = 1 - passo(0.35, 1.5, y);
  const fd = passo(-0.5, -1.6, y);
  const f =
    (veio > 0.6 ? 1 - 0.3 * passo(0.6, 0.78, veio) * passo(0.6, 2, y) : 1) *
    (0.93 + 0.14 * nuvem(s * 0.9, y * 1.9, 95));
  for (let c = 0; c < 3; c++) {
    let v = CREME[c] + (OCRE[c] - CREME[c]) * faixa1;
    v += (CINZA[c] - v) * cz * 0.75;
    v += (FERRUGEM[c] - v) * fe;
    v += (MUSGO[c] - v) * mu;
    v += (LAVADA[c] - v) * ag * 0.7;
    v += (FUNDA[c] - v) * fd;
    o[c] = v * f;
  }
  o.tx = TX.ROCHA;
  return o;
}
const TA = [0, 0, 0];
const TB = [0, 0, 0];
const TC = [0, 0, 0];
const TD = [0, 0, 0];
/** Quadro com uma cor em cada ponta. f0 escurece a e b, f1 escurece c e d. */
function quadro(m, a, b, c, d, h, f0, f1) {
  const ux = c[0] - a[0];
  const uy = c[1] - a[1];
  const uz = c[2] - a[2];
  const vx = d[0] - b[0];
  const vy = d[1] - b[1];
  const vz = d[2] - b[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const l = hypot(nx, ny, nz);
  if (l < 1e-5) return;
  nx /= l;
  ny /= l;
  nz /= l;
  const i = m.vert(...a, nx, ny, nz, tom(a[0], a[1], a[2], h, TA), f0);
  m.vert(...b, nx, ny, nz, tom(b[0], b[1], b[2], h, TB), f0);
  m.vert(...c, nx, ny, nz, tom(c[0], c[1], c[2], h, TC), f1);
  m.vert(...d, nx, ny, nz, tom(d[0], d[1], d[2], h, TD), f1);
  m.face(i + 1, i + 2, i);
  m.face(i + 2, i + 3, i);
}
const rumo = [0, 0];
/** Para onde a pedra olha: do morro para a água. */
function praAgua(x, z) {
  const e = 0.8;
  const a = distanciaDoCorte(x - e, z) - distanciaDoCorte(x + e, z);
  const b = distanciaDoCorte(x, z - e) - distanciaDoCorte(x, z + e);
  const l = hypot(a, b) || 1;
  rumo[0] = a / l;
  rumo[1] = b / l;
  return rumo;
}
/** Quanto a camada k avança para a água num ponto da borda. */
function avanca(k, y, x, z, alt) {
  const q = jeitoDaCamada[k];
  const sobe = limita((y + 1) / max(6, alt), 0, 1);
  const bloco = embaralha(floor(x / q.esc + nuvem(z * 0.1, 0, k)), floor(z / q.esc), 80 + k);
  const macio = nuvem(x * 0.11 + k * 3.7, z * 0.11, 75);
  const s = mistura(1.5, 0.1, sobe ** 0.8) + (q.sai - 0.45) * 0.9 + (bloco - 0.5) * 1.15 + (macio - 0.5) * 1.5;
  return y < 0.6 ? max(0.95, s) : min(2.9, s);
}
export const borda = []; // pontos da beira do paredão, para plantar em cima
export function paredao(a, b) {
  const L = hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.05) return;
  const n = L > 2.6 ? 2 : 1;
  const col = [];
  for (let i = 0; i <= n; i++) {
    // o ponto do meio volta para cima da curva
    let x = a[0] + ((b[0] - a[0]) * i) / n;
    let z = a[1] + ((b[1] - a[1]) * i) / n;
    if (i && i < n)
      for (let v = 0; v < 2; v++) {
        const g = praAgua(x, z);
        const f = distanciaDoCorte(x, z) - CORTE;
        x += g[0] * f;
        z += g[1] * f;
      }
    const g = praAgua(x, z);
    const torto = 1.4 * sin(x * 0.021 + z * 0.017) + 0.5 * sin(x * 0.09 - z * 0.06);
    col.push({ x, z, nx: g[0], nz: g[1], h: antesDoCorte(x, z), torto });
  }
  const m = em((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  for (let i = 1; i <= n; i++) {
    const p = col[i - 1];
    const q = col[i];
    const mx = (p.x + q.x) / 2;
    const mz = (p.z + q.z) / 2;
    const alt = max(p.h, q.h);
    const P = (c, o, y) => [c.x + c.nx * o, y, c.z + c.nz * o];
    let dp = null;
    let dq = null;
    for (let k = 0; k + 1 < CAMADAS.length; k++) {
      const y0 = CAMADAS[k];
      const y1 = CAMADAS[k + 1];
      const e0 = passo(0.6, 6.5, y0);
      const e1 = passo(0.6, 6.5, y1);
      const pa = min(p.h, y0 + e0 * p.torto);
      const pb = min(p.h, y1 + e1 * p.torto);
      const qa = min(q.h, y0 + e0 * q.torto);
      const qb = min(q.h, y1 + e1 * q.torto);
      const op = avanca(k, y0, p.x, p.z, alt);
      const oq = avanca(k, y0, q.x, q.z, alt);
      quadro(m, P(p, op, pa), P(q, oq, qa), P(q, oq, qb), P(p, op, pb), alt, 0.86, 1);
      if (dp !== null) {
        // degrau entre uma camada e a outra: em cima é chão, embaixo é sombra
        quadro(
          m,
          P(p, dp, pa),
          P(q, dq, qa),
          P(q, oq, qa),
          P(p, op, pa),
          alt,
          dp > op ? 1.06 : 0.6,
          dp > op ? 0.8 : 0.5,
        );
        if (dp - op > 0.55 && y0 > 2 && embaralha(k, floor(mx * 1.3 + mz), 97) > 0.8)
          arbusto(
            p.x + p.nx * (op + 0.3),
            p.z + p.nz * (op + 0.3),
            pa - 0.12,
            0.45 + 0.6 * embaralha(k, floor(mz), 98),
            r.item(['#5f8a3c', '#7a9a48', '#4f9440']),
          );
      }
      dp = op;
      dq = oq;
      if (k > 1 && pb >= p.h - 0.01 && qb >= q.h - 0.01) {
        quadro(m, P(p, op, p.h), P(q, oq, q.h), [q.x, q.h, q.z], [p.x, p.h, p.z], alt, 1, 0.95);
        break;
      }
    }
    borda.push([mx, mz, (p.h + q.h) / 2, p.nx, p.nz]);
  }
}
/** Mato e pedra solta na beira: quebram a linha reta do topo e o pé do paredão. */
export function vesteParedao(B) {
  for (const [x, z, h, nx, nz] of B) {
    const s = nuvem(x * 0.06, z * 0.06, 61);
    if (h < 3) {
      if (r.chance(0.2))
        em(x, z).bolota(
          x + nx,
          h * 0.3,
          z + nz,
          r.entre(0.7, 1.5),
          r.entre(0.5, 1.1),
          r.entre(0.7, 1.4),
          r.item(ROCHA),
          { irreg: 0.34, semente: x, det: 1 },
        );
      continue;
    }
    if (r.chance(0.42 + s * 0.4))
      arbusto(
        x - nx * r.entre(0, 1.4),
        z - nz * r.entre(0, 1.4),
        h - 0.15,
        r.entre(0.7, 1.5),
        r.item(['#5f8a3c', '#4f9440', '#7a9a48', '#3f8440']),
      );
    if (r.chance(0.15 + s * 0.24)) arvoreLonge(x - nx * r.entre(2, 6), z - nz * r.entre(2, 6), h, r.entre(0.8, 1.6));
    if (r.chance(0.11))
      arvoreLonge(
        x - nx * r.entre(8, 17),
        z - nz * r.entre(8, 17),
        antesDoCorte(x - nx * 12, z - nz * 12) - 0.5,
        r.entre(1.2, 2.1),
      );
    if (r.chance(0.16)) {
      const q = r.entre(0.5, 1.7);
      em(x, z).bolota(
        x + nx * r.entre(1.4, 2.6),
        REP.nivel + q * 0.1,
        z + nz * r.entre(1.4, 2.6),
        q,
        q * r.entre(0.5, 0.9),
        q * r.entre(0.7, 1.2),
        r.item(ROCHA),
        { irreg: 0.34, semente: x + z, det: 1 },
      );
    }
  }
}
