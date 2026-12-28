// O chão da represa: morro, areia, terra e grama, célula por célula. As alturas vêm de mundo/mapa/represa.js.
import { cor } from '../../../grafico/malha.js';
import { em, T, limita } from '../pecas.js';
import { TX, material } from '../../../grafico/texturas.js';
import * as R from '../../mapa/represa.js';
import { nuvem, passo } from './ruido.js';
import { paredao } from './paredao.js';

const { abs, min, max, hypot } = Math;
const { REP, TUNEL, CORTE, terra, praLonge, antesDoCorte, distanciaDoCorte, quantoRocha, tipoNaRepresa } = R;

// ---------------------------------------------------------------- terreno
export function linhas(cortes, passo) {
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
export const pisado = (x, z) => {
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
export function terreno() {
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
