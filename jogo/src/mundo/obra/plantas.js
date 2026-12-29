// As plantas da vila e da represa, feitas com os recortes de assets/cenario/plantas.webp. Quem desenha é grafico/folhagem.js.
import { sorteador } from '../../nucleo/util.js';
import { Modelo } from '../../grafico/folhagem.js';

/** Onde cada recorte está na folha, em px (a mesma tabela de ferramentas/cenario/folhas.py). */
const F = {
  fronda: [0, 0, 128, 1024],
  banana: [128, 0, 128, 512],
  samambaia: [128, 512, 128, 512],
  ficus1: [256, 0, 256, 256],
  ficus2: [512, 0, 256, 256],
  manga1: [768, 0, 256, 256],
  manga2: [256, 256, 256, 256],
  fina1: [512, 256, 256, 256],
  fina2: [768, 256, 256, 256],
  flor: [256, 512, 256, 256],
  moita: [512, 512, 256, 256],
  costela: [768, 512, 256, 256],
  capim1: [256, 768, 256, 256],
  capim2: [512, 768, 256, 256],
  casca: [768, 768, 64, 256],
  coco: [832, 768, 64, 256],
  espada: [896, 768, 64, 256],
  palmito: [960, 768, 64, 256],
};
const { sin, cos, PI, sqrt, max, min, hypot } = Math;
const AUREO = 2.39996;
const mede = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Tufos de folha em volta de centros [x, y, z, raio, achatado]: a sombra vem de quanto cada canto está para dentro e para baixo da copa. */
function copa(m, d, centros, { folhas, n, tam, tinge = 1, mexe = 1, escuro = 0.3 }) {
  let y0 = 1e9;
  let y1 = -1e9;
  let cx = 0;
  let cz = 0;
  for (const [x, y, z, r, a = 0.8] of centros) {
    y0 = min(y0, y - r * a);
    y1 = max(y1, y + r * a);
    cx += x / centros.length;
    cz += z / centros.length;
  }
  const cy = y0 + (y1 - y0) * 0.35;
  let R = 0.1;
  for (const [x, , z, r] of centros) R = max(R, hypot(x - cx, z - cz) + r);
  centros.forEach(([x, y, z, r, a = 0.8], j) => {
    for (let i = 0; i < n; i++) {
      const h = 1 - (2 * (i + 0.5)) / n; // de cima para baixo, em espiral
      const g = i * AUREO + j * 1.3;
      const s = sqrt(1 - h * h);
      const o = [cos(g) * s, h, sin(g) * s];
      if (y + o[1] * r * a < y0 + r * 0.12 && h < -0.75) continue;
      const k = r * d.entre(0.52, 0.8);
      const c = [x + o[0] * k, y + o[1] * k * a, z + o[2] * k];
      // o recorte fica quase deitado sobre a copa, com um tombo sorteado
      const f = [o[0] + d.entre(-0.55, 0.55), o[1] + d.entre(-0.2, 0.7), o[2] + d.entre(-0.55, 0.55)];
      const l = hypot(...f) || 1;
      f.forEach((_, q) => (f[q] /= l));
      const e = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let u = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const q = hypot(...u);
      u = u.map((w) => w / q);
      const v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
      const w = d.entre(0, 6.283);
      const t = (tam * d.entre(0.85, 1.15)) / 2;
      const U = u.map((_, b) => (u[b] * cos(w) + v[b] * sin(w)) * t);
      const V = u.map((_, b) => (v[b] * cos(w) - u[b] * sin(w)) * t);
      m.carta(
        c,
        U,
        V,
        F[folhas[(i + j) % folhas.length]],
        (p) => [
          (p[0] - cx) / R + ((p[0] - x) / r) * 0.6,
          ((p[1] - cy) / (y1 - y0)) * 1.5 + 0.15,
          (p[2] - cz) / R + ((p[2] - z) / r) * 0.6,
        ],
        (p) => {
          const fora = hypot((p[0] - x) / r, (p[1] - y) / (r * a), (p[2] - z) / r);
          return escuro + (1 - escuro) * mede(0.25, 1.1, fora) * (0.55 + 0.45 * mede(y0, y0 + (y1 - y0) * 0.75, p[1]));
        },
        tinge,
        mexe,
      );
    }
  });
}

/** Árvore de rua: tronco que abre em galhos, cada galho com sua copa. */
function arvoreDe(
  semente,
  { h, raio, galhos, r, achata = 0.8, folhas, n, tam, abre = 1, topo = 0.9, grosso = 0.15, escuro },
) {
  const m = new Modelo();
  const d = sorteador(semente);
  const sombra = (p) => 0.95 - 0.55 * mede(h * 0.7, h * 1.5, p[1]);
  const t = [d.entre(-0.12, 0.12), h, d.entre(-0.12, 0.12)];
  m.tubo(
    [
      [0, -0.35, 0, grosso * 1.5],
      [0, 0.12, 0, grosso * 1.12],
      [t[0] * 0.4, h * 0.5, t[2] * 0.6, grosso],
      [...t, grosso * 0.86],
    ],
    6,
    F.casca,
    { ao: sombra },
  );
  const C = [];
  for (let k = 0; k < galhos; k++) {
    const g = (k / galhos) * PI * 2 + d.entre(-0.35, 0.35) + semente;
    const q = raio * abre * d.entre(0.5, 0.68);
    const y = h + raio * topo * d.entre(0.35, 0.75);
    const p = [t[0] + cos(g) * q, y, t[2] + sin(g) * q];
    m.tubo(
      [
        [t[0], h - 0.12, t[2], grosso * 0.66],
        [t[0] + cos(g) * q * 0.45, h + (y - h) * 0.6, t[2] + sin(g) * q * 0.45, grosso * 0.46],
        [...p, grosso * 0.2],
      ],
      4,
      F.casca,
      { ao: sombra },
    );
    C.push([...p, r * d.entre(0.88, 1.12), achata]);
  }
  C.push([t[0] + d.entre(-0.2, 0.2), h + raio * topo, t[2] + d.entre(-0.2, 0.2), r * 1.14, achata]);
  copa(m, d, C, { folhas, n, tam, escuro });
  return m;
}

/** Folha comprida em V, que sobe e cai com o peso: coqueiro, palmeira, bananeira, samambaia. */
function folhaLonga(
  m,
  [px, py, pz],
  g,
  { comp, larg, sobe, cai, cela, inteira, v = 0.5, passos = 6, ao0 = 0.45, dobra = 0.5 },
) {
  const c = cos(g);
  const s = sin(g);
  const [x, y, w, h] = cela;
  let a = sobe;
  let d = 0;
  let e = 0;
  const N = [];
  for (let i = 0; i <= passos; i++) {
    const f = i / passos;
    N.push([d, e, a, f]);
    d += (cos(a) * comp) / passos;
    e += (sin(a) * comp) / passos;
    a -= (cai / passos) * (0.5 + f);
  }
  for (const lado of [-1, 1]) {
    let antes = null;
    for (const [q, z, ang, f] of N) {
      const L = larg / 2;
      const caida = dobra * (0.7 + 0.5 * f);
      const meio = [px + c * q, py + z, pz + s * q];
      const abre = [
        -s * lado * cos(caida) * L + c * sin(ang) * sin(caida) * L,
        -sin(caida) * cos(ang) * L,
        c * lado * cos(caida) * L + s * sin(ang) * sin(caida) * L,
      ];
      const ponta = meio.map((k, i) => k + abre[i]);
      const n = [
        -s * lado * sin(caida) - c * sin(ang) * 0.6,
        cos(caida) * 0.9 + 0.2,
        c * lado * sin(caida) - s * sin(ang) * 0.6,
      ];
      const ty = y + h - 1 - (h - 2) * f;
      const ao = ao0 + (1 - ao0) * mede(0, 0.35, f);
      const mexe = 0.25 + f * v * 2;
      const u0 = inteira ? x + w / 2 : x + 1;
      const u1 = inteira ? x + w / 2 + (lado * (w - 2)) / 2 : x + w - 1;
      const b = [m.v(meio, n, u0, ty, ao, 1, mexe), m.v(ponta, n, u1, ty, ao * 0.92, 1, mexe)];
      if (antes) m.quadro(antes[0], antes[1], b[1], b[0]);
      antes = b;
    }
  }
}

function coqueiroDe(semente, h, torto) {
  const m = new Modelo();
  const d = sorteador(semente);
  const pts = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    pts.push([torto * t * t, -0.35 + (h + 0.35) * t, torto * 0.4 * t * t * (1 - t), k ? 0.155 - 0.05 * t : 0.27]);
  }
  m.tubo(pts, 6, F.coco, { ao: (p) => 1 - 0.55 * mede(h - 1.2, h, p[1]), mexe: (p) => 0.35 * mede(0, h, p[1]) ** 2 });
  const c = [torto, h - 0.05, 0];
  const n = 17;
  for (let k = 0; k < n; k++) {
    const f = k / n; // as de dentro sobem, as de fora já caem
    folhaLonga(m, c, k * AUREO, {
      comp: 3.5 * d.entre(0.88, 1.08),
      larg: 1.5,
      sobe: 1.15 - 1.35 * f + d.entre(-0.1, 0.1),
      cai: 1.5 + 0.5 * (1 - f),
      cela: F.fronda,
      dobra: 0.62,
      ao0: 0.35,
    });
  }
  for (let k = 0; k < 7; k++) {
    const g = k * 0.9;
    const p = [c[0] + cos(g) * 0.25, c[1] - 0.2 - (k % 2) * 0.12, c[2] + sin(g) * 0.25];
    m.tubo(
      [
        [p[0], p[1] - 0.14, p[2], 0.04],
        [p[0], p[1], p[2], 0.13],
        [p[0], p[1] + 0.13, p[2], 0.05],
      ],
      5,
      F.palmito,
      { ao: () => 0.55, de: 0.95, ate: 0.8 },
    );
  }
  return m;
}
/** Palmeira imperial: coluna cinza, palmito verde e a copa em leque. */
function palmeiraDe(semente, h) {
  const m = new Modelo();
  const d = sorteador(semente);
  m.tubo(
    [
      [0, -0.3, 0, 0.36],
      [0, 0.25, 0, 0.27],
      [0, h * 0.35, 0, 0.23],
      [0, h * 0.7, 0, 0.21],
      [0, h, 0, 0.16],
    ],
    8,
    F.casca,
    {},
  );
  m.tubo(
    [
      [0, h - 0.05, 0, 0.18],
      [0, h + 0.35, 0, 0.2],
      [0, h + 1.15, 0, 0.09],
    ],
    7,
    F.palmito,
    { de: 0.6, ate: 1 },
  );
  for (let k = 0; k < 15; k++) {
    const f = k / 15;
    folhaLonga(m, [0, h + 1.1, 0], k * AUREO, {
      comp: 3.1 * d.entre(0.92, 1.06),
      larg: 1.25,
      sobe: 1.2 - 1.25 * f,
      cai: 1.35,
      cela: F.fronda,
      dobra: 0.45,
      ao0: 0.42,
    });
  }
  return m;
}
function bananeira() {
  const m = new Modelo();
  const d = sorteador(12);
  for (const [x, z, h, n, k] of [
    [0, 0, 2.1, 8, 1],
    [0.75, 0.35, 1.2, 5, 0.72],
  ]) {
    m.tubo(
      [
        [x, -0.2, z, 0.17 * k],
        [x, h * 0.5, z, 0.13 * k],
        [x, h, z, 0.08 * k],
      ],
      6,
      F.palmito,
      { de: 0, ate: 0.85 },
    );
    for (let i = 0; i < n; i++)
      folhaLonga(m, [x, h - 0.05, z], i * AUREO + x, {
        comp: 2.1 * k * d.entre(0.85, 1.1),
        larg: 0.62 * k,
        sobe: 1.35 - 0.95 * (i / n),
        cai: 1.55,
        cela: F.banana,
        inteira: true,
        dobra: 0.3,
        passos: 5,
        v: 0.4,
        ao0: 0.6,
      });
  }
  return m;
}
/** Moita: um monte de folha que nasce do chão. */
function moita(semente, folhas, { tam = 0.72, tinge = 1, n = 11 } = {}) {
  const m = new Modelo();
  const d = sorteador(semente);
  copa(
    m,
    d,
    [
      [0, 0.42, 0, 0.62, 0.72],
      [0.34, 0.3, 0.18, 0.42, 0.8],
    ],
    { folhas, n, tam, tinge, mexe: 0.6, escuro: 0.35 },
  );
  return m;
}
/** Moita florida: folha por baixo, flor por cima. */
function florida() {
  const m = moita(5, ['moita'], { n: 7, tinge: 0 });
  const d = sorteador(6);
  copa(m, d, [[0.08, 0.5, 0.04, 0.6, 0.72]], { folhas: ['flor'], n: 9, tam: 0.5, tinge: 1, mexe: 0.6, escuro: 0.5 });
  return m;
}
function vasoDe(tipo) {
  const m = new Modelo();
  const d = sorteador(3 + tipo);
  if (tipo === 0)
    for (let k = 0; k < 8; k++) {
      const g = k * AUREO;
      const q = 0.03 + 0.012 * k;
      const c = [cos(g) * q, 0, sin(g) * q];
      const h = d.entre(0.36, 0.62);
      const t = [cos(g) * 0.1, h / 2, sin(g) * 0.1];
      m.carta(
        [c[0] + t[0] / 2, h / 2, c[2] + t[2] / 2],
        [-sin(g + 0.6) * 0.055, 0, cos(g + 0.6) * 0.055],
        [t[0] / 2, h / 2, t[2] / 2],
        F.espada,
        (p) => [cos(g), 0.6 + p[1], sin(g)],
        (p) => 0.55 + 0.45 * mede(0, 0.4, p[1]),
        0,
        0.1,
      );
    }
  else if (tipo === 1)
    copa(m, d, [[0, 0.26, 0, 0.28, 0.8]], { folhas: ['costela', 'moita'], n: 9, tam: 0.42, mexe: 0.25, escuro: 0.45 });
  else
    for (let k = 0; k < 11; k++)
      folhaLonga(m, [0, 0.02, 0], k * AUREO, {
        comp: 0.52 * d.entre(0.8, 1.1),
        larg: 0.17,
        sobe: 1.35 - 0.6 * (k / 11),
        cai: 2.2,
        cela: F.samambaia,
        inteira: true,
        dobra: 0.15,
        passos: 4,
        v: 0.2,
        ao0: 0.55,
      });
  return m;
}

const RUA = { h: 2.25, raio: 2.5, galhos: 5, r: 1.28, n: 13, tam: 1.75 };
const FICUS = ['ficus1', 'ficus2'];
const MANGA = ['manga1', 'manga2'];
const FINA = ['fina1', 'fina2'];
const IPE = { ...RUA, galhos: 6, r: 1.02, n: 12, tam: 1.25, folhas: ['flor'], escuro: 0.5 };
const ipe = arvoreDe(21, IPE);
const umaMoita = moita(1, ['moita']);
const comFlor = florida();
/**
 * As variedades. perto = até onde é planta de verdade, some = até onde existe (vezes a distância da miudeza; 0 = até o fim da vista),
 * raio = quanto empurrar a pergunta "tem sol aqui?" para fora da própria copa.
 */
const LISTA = {
  ficus: { modelo: arvoreDe(3, { ...RUA, folhas: FICUS }), tinta: [1.25, 1.22, 0.95], perto: 0.58, some: 0, raio: 3 },
  ficusAlto: {
    modelo: arvoreDe(8, { ...RUA, h: 2.7, raio: 2.2, topo: 1.05, folhas: FICUS }),
    tinta: [1.15, 1.2, 0.9],
    perto: 0.58,
    some: 0,
    raio: 3,
  },
  mangueira: {
    modelo: arvoreDe(5, { ...RUA, h: 1.95, raio: 2.6, galhos: 6, r: 1.35, folhas: MANGA, tam: 1.6, topo: 0.92 }),
    tinta: [0.92, 0.9, 0.95],
    perto: 0.58,
    some: 0,
    raio: 3.2,
  },
  sibipiruna: {
    modelo: arvoreDe(14, {
      ...RUA,
      h: 2.6,
      raio: 2.5,
      galhos: 5,
      r: 1.15,
      achata: 0.55,
      topo: 0.62,
      folhas: FINA,
      tam: 1.5,
      abre: 1.12,
    }),
    tinta: [0.86, 0.9, 0.8],
    perto: 0.58,
    some: 0,
    raio: 3,
  },
  ipeAmarelo: { modelo: ipe, tinta: [1.7, 1.02, 0.06], perto: 0.58, some: 0, raio: 2.8 },
  ipeRosa: { modelo: ipe, tinta: [1.62, 0.78, 1.0], perto: 0.58, some: 0, raio: 2.8 },
  ipeRoxo: { modelo: ipe, tinta: [1.12, 0.78, 1.42], perto: 0.58, some: 0, raio: 2.8 },
  coqueiro: { modelo: coqueiroDe(1, 6, 0.75), tinta: [1.2, 1.18, 1], perto: 0.62, some: 0, raio: 3 },
  coqueiroTorto: { modelo: coqueiroDe(2, 5.4, 1.35), tinta: [1.15, 1.18, 1], perto: 0.62, some: 0, raio: 3 },
  palmeira: { modelo: palmeiraDe(4, 8), tinta: [1.1, 1.2, 1], perto: 0.62, some: 0, raio: 3 },
  bananeira: { modelo: bananeira(), perto: 0.5, some: 1.9, raio: 1.4 },
  moita: { modelo: umaMoita, tinta: [1.15, 1.15, 1.1], perto: 0.4, some: 1.6, raio: 0.9, max: 200 },
  florida: { modelo: comFlor, tinta: [0.86, 0.22, 0.42], perto: 0.4, some: 1.6, raio: 0.9, max: 96 },
  mato: {
    modelo: moita(9, ['fina1', 'capim2', 'manga1'], { tam: 0.95 }),
    tinta: [0.95, 0.95, 0.9],
    perto: 0.4,
    some: 2.2,
    raio: 1,
    max: 200,
  },
  espada: { modelo: vasoDe(0), perto: 0.42, some: 0.42, raio: 0.4, max: 96 },
  folhagem: { modelo: vasoDe(1), perto: 0.42, some: 0.42, raio: 0.4, max: 96 },
  samambaia: { modelo: vasoDe(2), perto: 0.42, some: 0.42, raio: 0.4, max: 96 },
};
export const VARIEDADES = Object.values(LISTA);
export const QUAL = Object.fromEntries(Object.keys(LISTA).map((n, i) => [n, i]));
