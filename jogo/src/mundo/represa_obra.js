// Constrói a Represa do Tucano: serra, túnel, estrada, paredões, cachoeiras, marina, prainha, bar que boia e o condomínio.
// Tudo na medida do MUNDO. As alturas e a água vêm de represa.js; aqui é só o que se vê e onde se bate.
import { cor } from './malha.js';
import { K, r, em, luz, placa, arvoreLonge, arbusto, poeCaixa, T, limita } from './pecas.js';
import { TX, material } from './texturas.js';
import { MEIO_FIO } from './chao.js';
import { mistura, suave } from '../nucleo/util.js';
import * as R from './represa.js';

const { sin, cos, abs, min, max, hypot, floor, PI } = Math;
const {
  REP,
  TUNEL,
  ESTRADA,
  PISTA,
  CORTE,
  terra,
  praLonge,
  antesDoCorte,
  distanciaDoCorte,
  quantoRocha,
  tipoNaRepresa,
} = R;
const ROCHA = ['#c2965f', '#b5854f', '#9a8d7e', '#a86a44', '#d0b78f', '#85796c'];
const PALHA = ['#c2a269', '#ad8d57', '#93774a'];
material(TX.ROCHA, ROCHA, '#dcccaa', '#5f554b');
material(TX.PALHA, PALHA);
material(TX.GRAMA, '#7a9a48', '#8c9a50', '#5f8a3c', '#97a257');
material(TX.TERRA, '#b0764a', '#a5835c');
material(TX.AREIA, '#e8cf9c', '#d8c08e', '#8f9a6c');

// ---------------------------------------------------------------- ruído
const embaralha = (i, j, s) => {
  let k = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s, 1274126177);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
};
/** Ruído macio de 0 a 1. */
const nuvem = (x, z, s) => {
  const i = floor(x);
  const j = floor(z);
  const f = x - i;
  const g = z - j;
  const a = f * f * (3 - 2 * f);
  const b = g * g * (3 - 2 * g);
  return (
    (embaralha(i, j, s) * (1 - a) + embaralha(i + 1, j, s) * a) * (1 - b) +
    (embaralha(i, j + 1, s) * (1 - a) + embaralha(i + 1, j + 1, s) * a) * b
  );
};
const passo = (a, b, v) => {
  const t = limita((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- terreno
function linhas(cortes, passo) {
  const f = [cortes[0]];
  for (let i = 1; i < cortes.length; i++) {
    const a = cortes[i - 1];
    const b = cortes[i];
    const n = max(1, Math.round((b - a) / passo((a + b) / 2)));
    for (let k = 1; k <= n; k++) f.push(a + ((b - a) * k) / n);
  }
  return f;
}
const naBoca = (x, z) => x > TUNEL.x0 && x < TUNEL.x1 && abs(z - TUNEL.z) < 20;
/** Perto do paredão vale a serra inteira, antes do corte: é ela que faz a quina de cima. */
const naQuina = (x, z) => {
  const d = distanciaDoCorte(x, z);
  return d > CORTE - 0.9 && d < 4.2 && quantoRocha(x, z) > 0.12;
};
/** Altura desenhada. (cx, cz) = meio do retalho: na boca do túnel a serra tem duas alturas no mesmo ponto. */
const alto = (x, z, cx, cz) => (naBoca(cx, cz) || naQuina(x, z) ? antesDoCorte(x, z) : terra(x, z));
/** Chão plano (rua, cais, gramado) fica um dedo acima do terreno: o terreno cede debaixo dele. */
const pisado = (x, z) => {
  for (let k = 0; k < 5; k++)
    if (tipoNaRepresa(x + (k === 1 ? 1.1 : k === 2 ? -1.1 : 0), z + (k === 3 ? 1.1 : k === 4 ? -1.1 : 0)) === T.ASFALTO)
      return true;
  for (let k = 0; k < R.RETALHOS.length; k++) {
    const q = R.RETALHOS[k];
    if (x >= q[1] - 0.01 && x <= q[2] + 0.01 && z >= q[3] - 0.01 && z <= q[4] + 0.01) return true;
  }
  return false;
};

const SOLO = Object.fromEntries(
  Object.entries({
    claro: '#97a257',
    verde: '#7a9a48',
    escuro: '#5f8a3c',
    seco: '#8c9a50',
    mata: '#4f7a38',
    barro: '#b0764a',
    po: '#a5835c',
    areia: '#e8cf9c',
    molhada: '#d8c08e',
    lodo: '#8f9a6c',
    pedra: '#b39468',
    cinza: '#9a8d7e',
  }).map(([k, h]) => [k, cor(h)]),
);
material(TX.GRAMA, '#4f7a38');
material(TX.ROCHA, '#b39468', '#9a8d7e');
/** De que é feito um retalho do chão. */
function materia(cx, cz, h, inclina) {
  const m = praLonge(cx, cz);
  const t = tipoNaRepresa(cx, cz);
  if (h < REP.nivel - 0.1 && m < 2) return TX.AREIA;
  if (t === T.AREIA) return TX.AREIA;
  if (t === T.TERRA || (m < 3.4 && h < 0.5)) return TX.TERRA;
  return inclina > 2 ? TX.ROCHA : TX.GRAMA;
}
/** Cor de cada ponta, contínua de um retalho para o outro. */
function tinta(x, z, h, tx) {
  const m = praLonge(x, z);
  const n = nuvem(x * 0.045, z * 0.045, 3);
  const f = nuvem(x * 0.23, z * 0.23, 4);
  const S = SOLO;
  let a;
  let b;
  let t;
  if (tx === TX.AREIA) {
    if (h < REP.nivel - 0.1) {
      a = S.molhada;
      b = S.lodo;
      t = limita((REP.nivel - h) / 2.2, 0, 1);
    } else {
      a = S.areia;
      b = S.molhada;
      t = limita(1.2 - m * 0.4, 0, 1);
    }
  } else if (tx === TX.TERRA) {
    a = S.barro;
    b = S.po;
    t = f;
  } else if (tx === TX.ROCHA) {
    a = S.pedra;
    b = S.cinza;
    t = n * 0.6 + f * 0.4;
  } else if (h > 5) {
    a = n > 0.5 ? S.seco : S.mata;
    b = S.escuro;
    t = n > 0.5 ? 1 - passo(0.5, 0.75, n) : passo(0.5, 0.25, n) < 1 ? passo(0.25, 0.5, n) : 0;
    if (f > 0.7) {
      b = S.claro;
      t = max(t, (f - 0.7) * 1.6);
    }
  } else {
    a = S.verde;
    b = S.escuro;
    t = n * 0.75 + f * 0.25;
  }
  const o = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  o.tx = tx;
  return o;
}
const N3 = [0, 0, 0];
function normal(x, z, cx, cz) {
  const e = 1.6;
  const a = alto(x + e, z, cx, cz) - alto(x - e, z, cx, cz);
  const b = alto(x, z + e, cx, cz) - alto(x, z - e, cx, cz);
  const l = hypot(a, 2 * e, b);
  N3[0] = -a / l;
  N3[1] = (2 * e) / l;
  N3[2] = -b / l;
  return N3;
}
/** Um polígono do chão: pontos [x, z] em ordem anti-horária vista de cima. */
function placaDeChao(P, cx, cz, fundo = false) {
  let h = 0;
  const H = P.map(([x, z]) => {
    const a =
      (fundo ? min(0.55, terra(x, z) + 0.1) : alto(x, z, cx, cz)) - (!naBoca(cx, cz) && pisado(x, z) ? 0.09 : 0);
    h += a / P.length;
    return a;
  });
  const g = normal(cx, cz, cx, cz);
  const inc = hypot(g[0], g[2]) / g[1];
  const tx = fundo ? TX.TERRA : materia(cx, cz, h, inc);
  const m = em(cx, cz);
  const b = P.map(([x, z], i) => {
    const q = normal(x, z, cx, cz);
    return m.vert(x, H[i], z, q[0], q[1], q[2], tinta(x, z, H[i], tx), 0.9 + 0.2 * nuvem(x * 0.21, z * 0.21, 5));
  });
  for (let i = 2; i < b.length; i++) m.face(b[i - 1], b[i], b[0]);
}
/** Ponto da aresta onde a rocha é cortada. */
const cruza = (a, b, fa, fb) => {
  const t = (CORTE - fa) / (fb - fa);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
};
function celula(x0, x1, z0, z1, inteira) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const P = [
    [x0, z1],
    [x1, z1],
    [x1, z0],
    [x0, z0],
  ];
  const F = P.map(([x, z]) => distanciaDoCorte(x, z));
  const dentro = F.filter((f) => f > CORTE).length;
  if (dentro > 0 && dentro < 4 && P.some(([x, z], i) => F[i] > CORTE && quantoRocha(x, z) > 0.12) && !naBoca(cx, cz)) {
    // o paredão passa por aqui
    if (!inteira) {
      celula(x0, cx, z0, cz, true);
      celula(cx, x1, z0, cz, true);
      celula(x0, cx, cz, z1, true);
      celula(cx, x1, cz, z1, true);
      return;
    }
    const Q = [];
    const C = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if (F[i] > CORTE) Q.push(P[i]);
      if (F[i] > CORTE !== F[j] > CORTE) {
        const p = cruza(P[i], P[j], F[i], F[j]);
        Q.push(p);
        C.push([p, F[i] > CORTE]);
      }
    }
    if (Q.length > 2)
      placaDeChao(Q, Q.reduce((s, p) => s + p[0], 0) / Q.length, Q.reduce((s, p) => s + p[1], 0) / Q.length);
    for (let i = 0; i + 1 < C.length; i += 2) {
      const sai = C[i][1] ? C[i] : C[i + 1];
      const entra = C[i][1] ? C[i + 1] : C[i];
      paredao(sai[0], entra[0]);
    }
    return;
  }
  const H = P.map(([x, z]) => alto(x, z, cx, cz));
  if (max(...H) < REP.nivel - 2.3) return; // fundo que ninguém vê
  if (dentro === 0 && quantoRocha(cx, cz) > 0.12) return; // entre a pedra e a água quem aparece é o paredão (o chão da trilha vem depois)
  if (!naBoca(cx, cz) && P.every(([x, z]) => pisado(x, z)) && pisado(cx, cz)) return;
  placaDeChao(P, cx, cz);
}
function terreno() {
  const xs = linhas([REP.x0, TUNEL.x0, TUNEL.x1, 988.5, REP.x1], (x) => (x > TUNEL.x1 && x < 988 ? 4 : 8));
  const zs = linhas([REP.z0, -124.5, -76.5, -44.5, 91.5, REP.z1], (z) => (z > -124.5 && z < 91.5 ? 4 : 8));
  for (let j = 1; j < zs.length; j++)
    for (let i = 1; i < xs.length; i++) {
      if (zs[j] > 176) continue;
      celula(xs[i - 1], xs[i], zs[j - 1], zs[j], xs[i] - xs[i - 1] < 5 && zs[j] - zs[j - 1] < 5);
    }
  for (let z = -143; z < -106; z += 1.5)
    for (let x = 598; x < 632; x += 1.5) {
      const u = x + 0.75;
      const v = z + 0.75;
      const h = terra(u, v);
      if (distanciaDoCorte(u, v) < CORTE + 1.2 && h > -1.9 && h < 6)
        placaDeChao(
          [
            [x, z + 1.5],
            [x + 1.5, z + 1.5],
            [x + 1.5, z],
            [x, z],
          ],
          u,
          v,
          true,
        );
    } // chão da fenda que leva ao poço
}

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
const borda = []; // pontos da beira do paredão, para plantar em cima
function paredao(a, b) {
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
function vesteParedao(B) {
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

// ---------------------------------------------------------------- estrada e túnel
/** Fita ao longo da estrada: entre as distâncias a e b do meio (para a direita de quem sai do túnel). */
function fita(a, b, hex, sobe, { de = 0, ate = 1e9, traco = 0, vao = 0, dec = false, topo = 1, m = null } = {}) {
  let s = 0;
  const N = ESTRADA.length;
  for (let i = 1; i < N; i++) {
    const p = ESTRADA[i - 1];
    const q = ESTRADA[i];
    const L = hypot(q[0] - p[0], q[1] - p[1]);
    const s0 = s;
    s += L;
    if (p[0] < TUNEL.x1 - 0.1 || s0 < de || s0 > ate || p[0] > R.PEDRA_VERDE.x0 - 0.5) continue;
    if (traco && s0 % (traco + vao) > traco) continue;
    const t = (k) => {
      const u = ESTRADA[max(0, k - 1)];
      const v = ESTRADA[min(N - 1, k + 1)];
      const l = hypot(v[0] - u[0], v[1] - u[1]) || 1;
      return [(v[0] - u[0]) / l, (v[1] - u[1]) / l];
    };
    const [ax, az] = t(i - 1);
    const [bx, bz] = t(i);
    const P = (c, dx, dz, o) => [c[0] - dz * o, c[2] + sobe, c[1] + dx * o];
    (m ?? (dec ? K.dec : K.obra).em(p[0], p[1])).quad(
      P(p, ax, az, b),
      P(q, bx, bz, b),
      P(q, bx, bz, a),
      P(p, ax, az, a),
      hex,
      topo,
    );
  }
}
function estrada() {
  fita(-PISTA, PISTA, '#5d5b63', 0.02);
  fita(-PISTA - 1.1, -PISTA, '#a5835c', 0.0);
  fita(PISTA, PISTA + 1.1, '#a5835c', 0.0);
  for (const o of [-PISTA + 0.3, PISTA - 0.42]) fita(o, o + 0.12, '#e9e6de', 0.035, { dec: true });
  for (const o of [-0.19, 0.07]) fita(o, o + 0.12, '#e8b73b', 0.035, { dec: true, ate: 175 });
  fita(-0.06, 0.06, '#e8b73b', 0.035, { dec: true, de: 175, traco: 3, vao: 4 });
  // guarda-corpo do lado do barranco, na descida
  for (let i = 1; i < ESTRADA.length - 1; i++) {
    const [x, z, h] = ESTRADA[i];
    const [x2, z2, h2] = ESTRADA[i + 1];
    if (x < TUNEL.x1 + 2 || h < 1.2) continue;
    const l = hypot(x2 - x, z2 - z) || 1;
    const ox = ((z2 - z) / l) * (PISTA + 0.8);
    const oz = (-(x2 - x) / l) * (PISTA + 0.8);
    const a = [x + ox, z + oz];
    const b = [x2 + ox, z2 + oz];
    const m = em(...a);
    if (terra(a[0] + ox * 0.6, a[1] + oz * 0.6) > h + 0.8) continue;
    m.bloco(a[0], h + 0.35, a[1], 0.1, 0.9, 0.1, '#8b8b90');
    m.quad(
      [a[0], h + 0.45, a[1]],
      [b[0], h2 + 0.45, b[1]],
      [b[0], h2 + 0.76, b[1]],
      [a[0], h + 0.76, a[1]],
      '#b9bcc0',
      0.8,
      1,
    );
    m.quad(
      [b[0], h2 + 0.45, b[1]],
      [a[0], h + 0.45, a[1]],
      [a[0], h + 0.76, a[1]],
      [b[0], h2 + 0.76, b[1]],
      '#b9bcc0',
      0.75,
      0.95,
    );
    poeCaixa(min(a[0], b[0]) - 0.08, max(a[0], b[0]) + 0.08, min(a[1], b[1]) - 0.08, max(a[1], b[1]) + 0.08, h + 0.8);
  }
}
const pisoTunel = (x) => TUNEL.sobe * suave((x - TUNEL.x0) / (TUNEL.x1 - TUNEL.x0));
/** Contorno da boca: parede reta até 3,2 m e arco em cima. [distância do meio, altura] da esquerda para a direita. */
const ARCO = (() => {
  const l = [
    [-TUNEL.meia, 0],
    [-TUNEL.meia, 1.5],
    [-TUNEL.meia, 3.2],
  ];
  for (let k = 1; k < 8; k++) {
    const a = PI - (k / 8) * PI;
    l.push([cos(a) * TUNEL.meia, 3.2 + sin(a) * (TUNEL.alt - 3.2)]);
  }
  return [...l, [TUNEL.meia, 3.2], [TUNEL.meia, 1.5], [TUNEL.meia, 0]];
})();
function tunel() {
  const { x0, x1, z } = TUNEL;
  const n = 8;
  const CIM = '#a9a499';
  em(x0 - 4, z).quad(
    [REP.x0, 0.02, z + PISTA + 0.2],
    [x0, 0.02, z + PISTA + 0.2],
    [x0, 0.02, z - PISTA - 0.2],
    [REP.x0, 0.02, z - PISTA - 0.2],
    '#5d5b63',
  );
  for (let k = 0; k < n; k++) {
    const a = x0 + ((x1 - x0) * k) / n;
    const b = x0 + ((x1 - x0) * (k + 1)) / n;
    const ya = pisoTunel(a);
    const yb = pisoTunel(b);
    const m = em((a + b) / 2, z);
    for (let i = 1; i < ARCO.length; i++) {
      const [p, h] = ARCO[i - 1];
      const [q, g] = ARCO[i];
      const azul = i === 1 || i === ARCO.length - 1;
      m.quad(
        [a, ya + h, z + p],
        [b, yb + h, z + p],
        [b, yb + g, z + q],
        [a, ya + g, z + q],
        azul ? '#d9d2c4' : CIM,
        azul ? 0.8 : 0.7,
        azul ? 0.95 : 0.62,
      );
    }
    for (const [o0, o1, c, s] of [
      [-PISTA, PISTA, '#504e56', 0.02],
      [-TUNEL.meia, -PISTA, '#bdb3a2', 0.12],
      [PISTA, TUNEL.meia, '#bdb3a2', 0.12],
    ])
      m.quad([a, ya + s, z + o1], [b, yb + s, z + o1], [b, yb + s, z + o0], [a, ya + s, z + o0], c, 0.9);
    for (const [o, d] of [
      [-PISTA, 1],
      [PISTA, -1],
    ])
      m.quad(
        [d > 0 ? b : a, (d > 0 ? yb : ya) - 0.02, z + o],
        [d > 0 ? a : b, (d > 0 ? ya : yb) - 0.02, z + o],
        [d > 0 ? a : b, (d > 0 ? ya : yb) + 0.12, z + o],
        [d > 0 ? b : a, (d > 0 ? yb : ya) + 0.12, z + o],
        MEIO_FIO,
        0.7,
      );
    for (const o of [-0.19, 0.07])
      K.dec
        .em((a + b) / 2, z)
        .quad(
          [a, ya + 0.035, z + o + 0.12],
          [b, yb + 0.035, z + o + 0.12],
          [b, yb + 0.035, z + o],
          [a, ya + 0.035, z + o],
          '#e8b73b',
        );
    const c = (a + b) / 2;
    const yc = pisoTunel(c);
    for (const s of [-1, 1]) m.bloco(c, yc + 5.35, z + s * 3.9, 1.7, 0.1, 0.34, '#fff3c4');
    luz(c, yc + 5, z, '#ffc37a', 11, 1.15, 0.35, true);
    // paredes e teto para corpo e câmera
    for (const s of [-1, 1])
      poeCaixa(a, b, s < 0 ? z - TUNEL.meia - 3 : z + TUNEL.meia, s < 0 ? z - TUNEL.meia : z + TUNEL.meia + 3, yc + 9);
    poeCaixa(a, b, z - TUNEL.meia, z + TUNEL.meia, 60, min(ya, yb) + 5.6);
  }
  K.tetos.push([x0 + 2, x1 - 2, z - TUNEL.meia, z + TUNEL.meia]);
  // bocas: muro de pedra que acompanha o corte do morro
  for (const [x, s] of [
    [x0, -1],
    [x1, 1],
  ]) {
    const y = pisoTunel(x);
    const P = (d, h) => [x + s * 0.02, h, z + d];
    const q = (d0, a0, b0, d1, a1, b1, hex, f = 1) =>
      em(x + s, z).quad(
        ...(s > 0 ? [P(d1, a1), P(d0, a0), P(d0, b0), P(d1, b1)] : [P(d0, a0), P(d1, a1), P(d1, b1), P(d0, b0)]),
        hex,
        f * 0.86,
        f,
      );
    const topo = (d) => max(y + 8.6 - abs(d) * 0.06, antesDoCorte(x - s * 0.5, z + d) + 0.7);
    const chao = (d) => min(y, terra(x + s * 1.2, z + d)) - 0.6;
    const ds = [];
    for (let d = -17; d <= 17.01; d += 1.7) ds.push(d);
    for (const [d] of ARCO) ds.push(d);
    ds.sort((a, b) => a - b);
    const teto = (d) => {
      if (abs(d) >= TUNEL.meia) return null;
      for (let i = 1; i < ARCO.length; i++) {
        const [p, h] = ARCO[i - 1];
        const [e, g] = ARCO[i];
        if (e - p > 1e-6 && d >= p - 1e-6 && d <= e + 1e-6) return y + h + ((g - h) * (d - p)) / (e - p);
      }
      return y + 3.2;
    };
    for (let i = 1; i < ds.length; i++) {
      const d0 = ds[i - 1];
      const d1 = ds[i];
      if (d1 - d0 < 1e-4) continue;
      const meio = (d0 + d1) / 2;
      const vao = abs(meio) < TUNEL.meia;
      q(
        d0,
        vao ? (teto(d0) ?? y + 3.2) : chao(d0),
        topo(d0),
        d1,
        vao ? (teto(d1) ?? y + 3.2) : chao(d1),
        topo(d1),
        '#c9b897',
      );
      em(x, z).quad(
        ...(s > 0
          ? [
              [x + 0.5, topo(d1), z + d1],
              [x + 0.5, topo(d0), z + d0],
              [x + 0.5, topo(d0) + 0.35, z + d0],
              [x + 0.5, topo(d1) + 0.35, z + d1],
            ]
          : [
              [x - 0.5, topo(d0), z + d0],
              [x - 0.5, topo(d1), z + d1],
              [x - 0.5, topo(d1) + 0.35, z + d1],
              [x - 0.5, topo(d0) + 0.35, z + d0],
            ]),
        '#d9d2c4',
      );
      em(x, z).quad(
        ...(s > 0
          ? [
              [x + 0.5, topo(d1) + 0.35, z + d1],
              [x + 0.5, topo(d0) + 0.35, z + d0],
              [x - 2.2, topo(d0) + 0.35, z + d0],
              [x - 2.2, topo(d1) + 0.35, z + d1],
            ]
          : [
              [x - 0.5, topo(d0) + 0.35, z + d0],
              [x - 0.5, topo(d1) + 0.35, z + d1],
              [x + 2.2, topo(d1) + 0.35, z + d1],
              [x + 2.2, topo(d0) + 0.35, z + d0],
            ]),
        '#d9d2c4',
        0.95,
      );
    }
    for (let i = 1; i < ARCO.length; i++) {
      const [p, h] = ARCO[i - 1];
      const [e, g] = ARCO[i];
      const L = 1.16;
      const A = [x + s * 0.12, y + h, z + p];
      const B = [x + s * 0.12, y + g, z + e];
      const C = [x + s * 0.12, y + (g > 3.1 ? 3.2 + (g - 3.2) * L + 0.25 : g), z + e * 1.09];
      const D = [x + s * 0.12, y + (h > 3.1 ? 3.2 + (h - 3.2) * L + 0.25 : h), z + p * 1.09];
      em(x + s, z).quad(...(s > 0 ? [A, B, C, D].reverse() : [A, B, C, D]), '#e6dcc6');
    }
    for (const e of [-1, 1])
      poeCaixa(x - 0.6, x + 0.6, e < 0 ? z - 17 : z + TUNEL.meia, e < 0 ? z - TUNEL.meia : z + 17, y + 9);
    placa(
      {
        texto: 'TÚNEL DO TUCANO',
        sub: s < 0 ? 'REPRESA · CÂNION · BOIA BAR' : 'VILA MARACUJÁ · PRAIA',
        fundo: '#1f5a3c',
        tinta: '#ffffff',
        borda: '#ffffff',
      },
      x + s * 0.16,
      y + 8.05,
      z,
      8.4,
      1.5,
      s > 0 ? PI / 2 : -PI / 2,
    );
  }
}

// ---------------------------------------------------------------- pátios planos
const CORES = { [T.CALCADA]: '#cbbfa9', [T.CALCADAO]: '#e6dcc6', [T.PARALELO]: '#978e82', [T.GRAMA]: '#7db04c' };
const SOBE = { [T.CALCADA]: 0.14, [T.CALCADAO]: 0.14, [T.GRAMA]: 0.14, [T.PARALELO]: 0.02 };
function patios() {
  const L = R.RETALHOS;
  L.forEach(([t, x0, x1, z0, z1], i) => {
    const xs = [x0, x1];
    const zs = [z0, z1];
    for (const [, a, b, c, d] of L) {
      for (const v of [a, b]) if (v > x0 && v < x1) xs.push(v);
      for (const v of [c, d]) if (v > z0 && v < z1) zs.push(v);
    }
    const X = linhas(
      [...new Set(xs)].sort((a, b) => a - b),
      () => 11,
    );
    const Z = linhas(
      [...new Set(zs)].sort((a, b) => a - b),
      () => 11,
    );
    const y = SOBE[t];
    for (let j = 1; j < Z.length; j++)
      for (let k = 1; k < X.length; k++) {
        const a = X[k - 1];
        const b = X[k];
        const c = Z[j - 1];
        const d = Z[j];
        const cx = (a + b) / 2;
        const cz = (c + d) / 2;
        if (
          tipoNaRepresa(cx, cz) !== t ||
          L.findLastIndex(([, p, q, u, v]) => cx > p && cx < q && cz > u && cz < v) !== i
        )
          continue;
        const m = em(cx, cz);
        const h = cor(CORES[t]);
        const v = [
          [a, d],
          [b, d],
          [b, c],
          [a, c],
        ].map(([x, z]) => m.vert(x, y, z, 0, 1, 0, h, 0.93 + 0.14 * nuvem(x * 0.13, z * 0.13, 9)));
        m.face(v[1], v[2], v[0]);
        m.face(v[2], v[3], v[0]);
        for (const [p, q, vx, vz] of [
          [[a, d], [b, d], cx, d + 0.3],
          [[b, c], [a, c], cx, c - 0.3],
          [[b, d], [b, c], b + 0.3, cz],
          [[a, c], [a, d], a - 0.3, cz],
        ]) {
          const viz = tipoNaRepresa(vx, vz);
          const e = viz === T.DECK ? 0 : (SOBE[viz] ?? terra(vx, vz));
          if (y - e < 0.05) continue;
          m.quad(
            [p[0], min(e, 0) - 0.4, p[1]],
            [q[0], min(e, 0) - 0.4, q[1]],
            [q[0], y, q[1]],
            [p[0], y, p[1]],
            t === T.GRAMA ? '#a5835c' : MEIO_FIO,
            0.75,
            1,
          );
        }
      }
  });
}

/** Mata da serra: fecha a encosta do lado da vila e some aos poucos em cima da chapada. */
function mata() {
  const poe = (n, x0, x1, z0, z1, s0, s1, chance = 1) => {
    for (let k = 0; k < n; k++) {
      const x = r.entre(x0, x1);
      const z = r.entre(z0, z1);
      if (
        tipoNaRepresa(x, z) !== T.MATO ||
        pisado(x, z) ||
        (abs(z - TUNEL.z) < 15 && x < TUNEL.x0 + 5) ||
        (abs(z - TUNEL.z) < 13 && x > TUNEL.x1 - 4 && x < 512) ||
        praLonge(x, z) < 3 ||
        distanciaDoCorte(x, z) < 3.4 ||
        nuvem(x * 0.05, z * 0.05, 8) > chance
      )
        continue;
      const h = terra(x, z);
      const s = r.entre(s0, s1);
      if (hypot(x - 520, z + 20) < 22 || h < -0.5 || (x > 524 && x < 584 && z < 36) || (x < 540 && z < -62)) continue;
      arvoreLonge(x, z, h, s);
      if (h < 6) poeCaixa(x - 0.3, x + 0.3, z - 0.3, z + 0.3, h + 4).fina = true;
      if (r.chance(0.35))
        arbusto(
          x + r.entre(-3, 3),
          z + r.entre(-3, 3),
          undefined,
          r.entre(0.8, 1.7),
          r.item(['#4f7a38', '#5f8a3c', '#7a9a48']),
        );
    }
  };
  poe(250, 416, 452, -285, 120, 1.1, 2.2);
  poe(90, 452, 500, -285, 70, 1.2, 2.2);
  poe(120, 480, 980, 84, 118, 1, 2);
  poe(60, 974, 1030, -120, 100, 1.2, 2.3);
  poe(40, 545, 740, 48, 80, 0.9, 1.6);
  poe(26, 497, 545, 0, 82, 0.8, 1.5);
}
export function serra() {
  borda.length = 0;
  terreno();
  vesteParedao(borda);
  borda.length = 0;
  estrada();
  tunel();
  patios();
  mata();
}
