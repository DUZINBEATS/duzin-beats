// Rua pronta: pintura, faixa de pedestre, remendo, bueiro, buraco, lombada, rampa e o canteiro do meio das avenidas.
// Aqui tudo já está na medida do MUNDO (mapa.js): faixa tem largura de faixa e buraco continua redondo.
import { sorteador } from '../../nucleo/util.js';
import { K, em, sobre, faixa, limita, luz, poeCaixa, arvore, arbusto, palmeira, coqueiro, vaga } from './pecas.js';
import { MEIO_FIO } from './chao.js';
import {
  T,
  XS,
  ZS,
  FAIXAS,
  LOMBADAS,
  LOMB_H,
  LOMB_L,
  BURACOS,
  RAMPAS,
  CONDOMINIO,
  CANTEIROS,
  ESQUINA,
  LOCAIS,
  relevo,
  tipoEm,
} from '../mapa/mapa.js';
import { MEIA } from '../mapa/medida.js';

const AM = '#e8b73b';
const BR = '#e9e6de';
const d = sorteador(733); // sorteio só daqui: mexer na pintura não muda a cor das casas

/** Tracejado reto. u = ao longo, v = de lado. */
function traco(emX, v, u0, u1, hex, larg = 0.12, risca = 2.4, passo = 5.6) {
  for (let u = u0; u < u1 - 1; u += passo) {
    const f = Math.min(u1, u + risca);
    emX ? faixa(u, f, v - larg / 2, v + larg / 2, hex) : faixa(v - larg / 2, v + larg / 2, u, f, hex);
  }
}
/** Zebra de um lado ao outro da rua. a, b = onde ela começa e acaba no sentido da rua. */
function zebra(emX, c, meia, a, b) {
  const n = Math.floor((meia * 2 - 0.7) / 1.02);
  const v0 = c - ((n - 1) * 1.02 + 0.5) / 2;
  for (let k = 0; k < n; k++) {
    const v = v0 + k * 1.02;
    emX ? faixa(a, b, v, v + 0.5, BR) : faixa(v, v + 0.5, a, b, BR);
  }
}

function pintura() {
  const E = ESQUINA(MEIA.rua);
  const FEIRA = XS.indexOf(0);
  const leste = XS.length - 2;
  for (const s of ZS)
    for (let i = 1; i < XS.length; i++) {
      const a = XS[i - 1];
      const b = XS[i];
      const x0 = a + E.linha + 1;
      const x1 = b - E.linha - 1;
      if (tipoEm((a + b) / 2, s.c + 2) === T.PARALELO) continue; // paralelepípedo não leva faixa
      if (s.canteiro)
        for (const l of [-1, 1]) {
          const f = FAIXAS(s.m);
          traco(true, s.c + l * f.divide, x0, x1, BR);
          for (let x = x0; x < x1; x += 9) {
            const v = s.c + l * f.vaga;
            faixa(x, Math.min(x1, x + 9), v - 0.05, v + 0.05, BR);
          }
        }
      else traco(true, s.c, x0, x1, AM, 0.14);
      zebra(true, s.c, s.m, a + E.faixa[0], a + E.faixa[1]);
      zebra(true, s.c, s.m, b - E.faixa[1], b - E.faixa[0]);
    }
  for (let i = 0; i < XS.length; i++)
    for (let j = 1; j < ZS.length; j++) {
      if (i === leste && j === 1) continue;
      const c = XS[i];
      const P = ZS[j - 1];
      const Q = ZS[j];
      const A = ESQUINA(P.m);
      const B = ESQUINA(Q.m);
      if (i !== FEIRA || j > 1) traco(false, c, P.c + A.linha + 1, Q.c - B.linha - 1, AM, 0.14);
      zebra(false, c, MEIA.rua, P.c + A.faixa[0], P.c + A.faixa[1]);
      zebra(false, c, MEIA.rua, Q.c - B.faixa[1], Q.c - B.faixa[0]);
    }
  // faixa clara nas laterais da rua de dentro do condomínio
  const c = CONDOMINIO;
  const g = c.portao;
  for (const [z, l] of [
    [c.rua.z - c.rua.meia, [[c.rua.x0, c.rua.x1]]],
    [
      c.rua.z + c.rua.meia - 0.35,
      [
        [c.rua.x0, g.x - g.meia],
        [g.x + g.meia, c.rua.x1],
      ],
    ],
  ])
    for (const [a, b] of l) faixa(a, b, z, z + 0.35, '#d8d0c0', 0.02);
}

/** Remendo, mancha de óleo, bueiro e buraco. */
function gasto() {
  const naRua = (x, z) => tipoEm(x, z) === T.ASFALTO;
  const livre = (x, z, w = 0, q = 0) => naRua(x, z) && naRua(x + w, z + q) && naRua(x, z + q) && naRua(x + w, z);
  for (let k = 0; k < 190; k++) {
    const h = d.chance(0.6);
    const s = d.item(ZS);
    const v = h ? s.c : d.item(XS);
    const m = (h ? s.m : MEIA.rua) - 1.6;
    const u = h ? d.entre(XS[0] + 12, XS[7] - 6) : d.entre(ZS[0].c + 12, ZS[2].c - 12);
    const l = v + d.entre(-m, m);
    const w = d.entre(1, 3);
    const q = d.entre(0.8, 1.7);
    const x = h ? u : l;
    const z = h ? l : u;
    const hex = d.item(['#504e56', '#6a676e']);
    if (livre(x, z, w, q) && relevo(x, z) > -0.02) faixa(x, x + w, z, z + q, hex, 0.012);
  }
  for (let k = 0; k < 40; k++) {
    const h = d.chance(0.5);
    const s = d.item(ZS);
    const v = h ? s.c : d.item(XS);
    const l = v + d.item([-1, 1]) * d.entre(3, (h ? s.m : MEIA.rua) - 1);
    const u = h ? d.entre(XS[0] + 14, XS[8] - 14) : d.entre(ZS[0].c + 16, ZS[2].c - 16);
    const x = h ? u : l;
    const z = h ? l : u;
    if (livre(x - 0.45, z - 0.45, 0.9, 0.9)) K.dec.em(x, z).cil(x, sobre(x, z, 0), z, 0.42, 0.42, 0.02, 12, '#46444b');
  }
  for (const b of BURACOS)
    for (const [f, hex, a, s, k0, k1] of [
      [1.2, tipoEm(b.x, b.z) === T.VIELA ? '#9c958a' : '#6a676e', 0.016, 0.1, 0.8, 0.95],
      [0.98, '#7d766c', 0.024, 0.2, 0.62, 0.86],
      [0.8, '#857460', 0.029, 0.22, 0.55, 0.8],
      [0.4, '#68777c', 0.033, 0.3, 0.72, 0.6],
    ]) {
      const n = 14;
      const p = (i) => {
        const j = i % n;
        const g = (j / n) * Math.PI * 2;
        const q = b.r * f * (0.9 + s * (Math.sin(j * 2.4 + b.x) * 0.6 + Math.sin(j * 5.1 + b.z) * 0.4));
        return [b.x + Math.cos(g) * q, sobre(b.x + Math.cos(g) * q, b.z - Math.sin(g) * q, a), b.z - Math.sin(g) * q];
      };
      const m = K.dec.em(b.x, b.z);
      for (let i = 0; i < n; i++) m.tri([b.x, sobre(b.x, b.z, a), b.z], p(i), p(i + 1), hex, k0, k1);
    }
}

function lombadas() {
  for (const l of LOMBADAS) {
    const X = l.eixo === 'x';
    const m = K.dec.em(l.x, l.z);
    const s = X && ZS.find((q) => Math.abs(q.c - l.z) < 0.1);
    const vao = s ? s.canteiro : 0;
    const S = 6;
    const hh = (q) => LOMB_H * Math.cos((q / LOMB_L) * Math.PI) ** 2 + 0.02;
    const p = (a, q) => {
      const x = X ? l.x + q : l.x + a;
      const z = X ? l.z + a : l.z + q;
      const b = limita(a, -l.meia + 0.01, l.meia - 0.01) + (vao ? Math.sign(a) * 0.01 : 0);
      return [x, relevo(X ? x : l.x + b, X ? l.z + b : z, X && s ? T.ASFALTO : undefined) + hh(q), z];
    };
    for (const [de, ate] of vao
      ? [
          [-l.meia, -vao],
          [vao, l.meia],
        ]
      : [[-l.meia, l.meia]]) {
      const N = Math.round(ate - de);
      for (let i = 0; i < N; i++)
        for (let j = 0; j < S; j++) {
          const a0 = de + (i * (ate - de)) / N;
          const a1 = de + ((i + 1) * (ate - de)) / N;
          const d0 = -LOMB_L / 2 + (LOMB_L * j) / S;
          const d1 = -LOMB_L / 2 + (LOMB_L * (j + 1)) / S;
          const hex = i % 2 ? '#efc02f' : '#38363d';
          X
            ? m.quad(p(a1, d0), p(a1, d1), p(a0, d1), p(a0, d0), hex)
            : m.quad(p(a0, d1), p(a1, d1), p(a1, d0), p(a0, d0), hex);
        }
    }
  }
}

function rampas() {
  for (const q of RAMPAS) {
    const m = em(q.x, q.z);
    const s = Math.sin(q.yaw);
    const c = Math.cos(q.yaw);
    const w = q.larg / 2;
    const p = (f, l, h) => {
      const x = q.x + s * f + c * l;
      const z = q.z + c * f - s * l;
      return [x, relevo(x, z) + h, z];
    };
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * q.comp;
      const b = ((i + 1) / 5) * q.comp - 0.04;
      m.quad(
        p(a, w, (a / q.comp) * q.alt + 0.02),
        p(b, w, (b / q.comp) * q.alt + 0.02),
        p(b, -w, (b / q.comp) * q.alt + 0.02),
        p(a, -w, (a / q.comp) * q.alt + 0.02),
        i % 2 ? '#c58b4e' : '#b67a40',
      );
    }
    m.quad(p(q.comp, w, -0.3), p(q.comp, -w, -0.3), p(q.comp, -w, q.alt), p(q.comp, w, q.alt), '#7d5430');
    m.quad(p(0, w, -0.3), p(q.comp, w, -0.3), p(q.comp, w, q.alt), p(0, w, 0), '#94652f');
    m.quad(p(q.comp, -w, -0.3), p(0, -w, -0.3), p(0, -w, 0), p(q.comp, -w, q.alt), '#94652f');
  }
}

// ---------------------------------------------------------------- canteiro central
const GRAMA = '#7db04c';
const IPES = ['#f3c22b', '#d0567f', '#f3c22b', '#7a5fb0'];
/** Poste de avenida: um mastro no meio e um braço para cada pista. */
function posteDuplo(x, z, y) {
  const m = em(x, z);
  const D = m.det;
  m.cil(x, y - 0.1, z, 0.15, 0.085, 8.4, 8, '#8d9398');
  m.cil(x, y, z, 0.24, 0.2, 0.34, 8, '#6c7177');
  for (const l of [-1, 1]) {
    const b = z + l * 2.5;
    m.quad(
      [x - 0.035, y + 7.95, z],
      [x + 0.035, y + 7.95, z],
      [x + 0.035, y + 8.55, b],
      [x - 0.035, y + 8.55, b],
      '#8d9398',
    );
    D.bloco(x, y + 8.22, z + l * 1.25, 0.06, 0.07, 0.9, '#8d9398');
    m.bloco(x, y + 8.55, b, 0.24, 0.1, 0.7, '#6c7177');
    m.bloco(x, y + 8.485, b, 0.18, 0.04, 0.56, '#fff3c4');
    luz(x, y + 8.4, b + l * 1.4, '#ffd9a0', 16, 1, 0.8);
  }
  poeCaixa(x - 0.17, x + 0.17, z - 0.17, z + 0.17, y + 8).fina = true;
}
/** Canteiro no meio da avenida: meio-fio caiado, grama e sombra. Em cada ponta fica livre a faixa de pedestre. */
function canteiros() {
  for (const c of CANTEIROS) {
    const h = c.z1 - c.z;
    const praia = c.z === ZS[2].c;
    const L = c.x1 - c.x0;
    const n = Math.ceil((L - 2 * h) / 5);
    const a = c.x0 + h;
    const b = c.x1 - h;
    const p = (x, z, e = 0) => [x, relevo(x, limita(z, c.z0 + 0.02, c.z1 - 0.02), T.GRAMA) + e, z];
    const chao = (x, z) => [x, relevo(x, z, T.ASFALTO) - 0.03, z];
    const g = 0.17;
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / n;
      const v = a + ((b - a) * (i + 1)) / n;
      const m = em((u + v) / 2, c.z);
      m.quad(p(u, c.z1 - g), p(v, c.z1 - g), p(v, c.z0 + g), p(u, c.z0 + g), GRAMA);
      for (const l of [-1, 1]) {
        const e = c.z + l * h;
        const f = e - l * g;
        l > 0
          ? (m.quad(p(u, e), p(v, e), p(v, f), p(u, f), MEIO_FIO),
            m.quad(chao(u, e), chao(v, e), p(v, e), p(u, e), MEIO_FIO, 0.72, 1))
          : (m.quad(p(v, e), p(u, e), p(u, f), p(v, f), MEIO_FIO),
            m.quad(chao(v, e), chao(u, e), p(u, e), p(v, e), MEIO_FIO, 0.72, 1));
      }
    }
    for (const l of [-1, 1]) {
      // bico redondo, de cimento
      const x = l < 0 ? a : b;
      const m = em(x, c.z);
      const q = (k, r2) => {
        const t = (k / 7) * Math.PI - Math.PI / 2;
        return [x + l * Math.cos(t) * r2, c.z + Math.sin(t) * r2];
      };
      for (let k = 0; k < 7; k++) {
        const [i, j] = l > 0 ? [k + 1, k] : [k, k + 1];
        const A = q(i, h);
        const B = q(j, h);
        m.tri(p(x, c.z), p(...A), p(...B), MEIO_FIO);
        m.quad(chao(...A), chao(...B), p(...B), p(...A), '#efc02f', 0.8, 1);
      }
    }
    // poste a cada trinta metros, e no vão a sombra de cada avenida: ipê e palmeira no Sabiá, coqueiro na praia
    const np = Math.max(1, Math.round(L / 31));
    for (let k = 0; k < np; k++) {
      const x = c.x0 + (L * (k + 0.5)) / np;
      posteDuplo(x, c.z, relevo(x, c.z, T.GRAMA));
    }
    const nv = np * 2 + 1;
    for (let k = 0; k < nv; k++) {
      const x = c.x0 + 3.2 + ((L - 6.4) * k) / (nv - 1);
      if (Math.abs(((((x - c.x0) / L) * np) % 1) - 0.5) < 0.09) continue;
      const y = relevo(x, c.z, T.GRAMA);
      if (y < 0) continue;
      if (praia) coqueiro(x, c.z, y, 1.05);
      else if (k % 2) palmeira(x, c.z, y, 0.95);
      else arvore(x, c.z, y, d.entre(1.1, 1.3), d.item(IPES), true);
    }
    for (let x = c.x0 + 5; x < c.x1 - 4; x += d.entre(4, 8))
      if (relevo(x, c.z, T.GRAMA) > 0)
        arbusto(x, c.z + d.entre(-0.4, 0.4), undefined, d.entre(0.45, 0.7), d.item(['#4f9440', '#5ca148', '#d0567f']));
  }
}

// ---------------------------------------------------------------- carro parado na guia
const PINTURA = [
  '#d8d6d0',
  '#b9b7b1',
  '#8c8f93',
  '#26272b',
  '#17181b',
  '#8a1c20',
  '#1f3f6b',
  '#5d6a72',
  '#a8937a',
  '#3c4a3f',
  '#c0392b',
  '#7f8a3a',
];
const POVO = ['hatch', 'hatch', 'seda', 'picape', 'hatch', 'suv'];
const RICO = ['suv', 'seda', 'suv', 'seda', 'esportivo'];
/** Rua larga sem carro parado fica com cara de pista de pouso. Para onde é permitido: longe da esquina, da lombada, do buraco e da porta dos lugares. No sentido da mão, como manda a lei. */
export function encostados() {
  const s = sorteador(4127);
  const H = Math.PI / 2;
  const perto = (l, x, z, m) => l.some((o) => Math.hypot(o.x - x, o.z - z) < m);
  const lugares = Object.values(LOCAIS);
  const caixas = K.pontos.caixas ?? [];
  const cabe = (x, z, emX) =>
    [-2.6, 0, 2.6].every((u) =>
      [-1, 0.85].every((v) => tipoEm(emX ? x + u : x + v, emX ? z + v : z + u) === T.ASFALTO),
    ) &&
    !perto(K.vagas, x, z, 5.6) &&
    !perto(lugares, x, z, 9) &&
    !perto(caixas, x, z, 5) &&
    !perto(BURACOS, x, z, 3.6) &&
    !perto(RAMPAS, x, z, 9) &&
    !LOMBADAS.some(
      (l) =>
        Math.abs(l.eixo === 'x' ? l.x - x : l.z - z) < 4.6 && Math.abs(l.eixo === 'x' ? l.z - z : l.x - x) < l.meia,
    );
  /** Um lado de um quarteirão: um grupinho, às vezes dois. v = centro do carro de lado, a..b = onde pode parar. */
  const lado = (emX, v, a, b, yaw, rico, chance) => {
    for (let g = 0; g < 2; g++) {
      if (!s.chance(g ? chance * 0.45 : chance)) continue;
      let u = s.entre(a, b);
      for (let k = 1 + Math.floor(s() * 2.6); k > 0 && u < b; k--, u += s.entre(5.3, 6.2)) {
        const x = emX ? u : v;
        const z = emX ? v : u;
        if (cabe(x, z, emX)) vaga(x, z, yaw + s.entre(-0.025, 0.025), s.item(rico ? RICO : POVO), s.item(PINTURA));
      }
    }
  };
  for (const q of ZS) {
    const v = q.m - (q.canteiro ? 1.25 : 1.15);
    const e = ESQUINA(MEIA.rua).bico + 3.6;
    for (let i = 1; i < XS.length; i++)
      for (const l of [-1, 1])
        lado(true, q.c + l * v, XS[i - 1] + e, XS[i] - e, l * H, i > 7, q === ZS[1] ? 0.85 : 0.6);
  }
  XS.forEach((x, i) => {
    for (let j = 1; j < ZS.length; j++) {
      if (x === 0 && j === 1) continue;
      const A = ESQUINA(ZS[j - 1].m).bico + 3.6;
      const B = ESQUINA(ZS[j].m).bico + 3.6;
      for (const l of [-1, 1])
        lado(false, x + l * (MEIA.rua - 1.15), ZS[j - 1].c + A, ZS[j].c - B, l > 0 ? Math.PI : 0, i > 6, 0.5);
    }
  });
}

export function marcas() {
  pintura();
  gasto();
  lombadas();
  rampas();
  canteiros();
}
