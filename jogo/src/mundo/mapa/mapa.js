// A vila no tamanho do MUNDO: é daqui que física, trânsito, gente, GPS, mapa e missões leem onde fica cada coisa.
// Os dados vêm da planta e passam pela régua (medida.js); o que só existe no mundo, como canteiro e buraco redondo, mora aqui.
// Eixos em metros: x cresce para leste (bairro de rico), z cresce para o sul (praia). Norte é o morro.
import { limita } from '../../nucleo/util.js';
import * as P from './planta.js';
import { paraX, paraZ, daX, daZ, W, leva, levaCaixa, MEIA } from './medida.js';
import {
  REP,
  VILA_X1,
  RETALHOS,
  DEQUES,
  PISTA,
  LOCAIS_REPRESA,
  ZONAS_REPRESA,
  CAMINHO,
  RAMAIS,
  tipoNaRepresa,
  relevoNaRepresa,
  alturaNaRepresa,
  aguaNaRepresa,
  ruaNaRepresa,
} from './represa.js';

export { NIVEL_MAR } from './planta.js';
export { NIVEL_ENCHENTE } from './planta.js';
export { NIVEL_LAGOA } from './planta.js';

const { T } = P;
const { NIVEL_MAR, NIVEL_ENCHENTE, NIVEL_LAGOA } = P;

/** A vila vai até VILA_X1; dali para leste é a serra e a represa (represa.js). */
export const MUNDO = { x0: -440, x1: 1040, z0: -296, z1: 226 };
export const LIMITE = { x0: -409, x1: REP.limite, z0: paraZ(-226), z1: paraZ(172) };
/** Linha média da água no mar. */
export const BEIRA_MAR = paraZ(133.8);

// ---------------------------------------------------------------- ruas e quarteirões
export const XS = P.XS.map((x) => paraX(x, 20));
/** c = meio da rua, m = meia pista, canteiro = meia largura do canteiro do meio. */
export const ZS = [
  { c: paraZ(-50), m: MEIA.sabia, canteiro: 1.2 },
  { c: paraZ(20), m: MEIA.rua, canteiro: 0 },
  { c: paraZ(90), m: MEIA.praia, canteiro: 1.4 },
];
export const CALCADA = 4; // largura da calçada
/** Onde o asfalto do anel termina. */
export const FIM = paraX(P.FIM, 20);
export const QUADRAS = P.QUADRAS.map(levaCaixa);
export const quadra = (id) => QUADRAS.find((q) => q.id === id);

export const CONDOMINIO = (() => {
  const c = P.CONDOMINIO;
  const k = levaCaixa(c);
  const meiaX = (x, m, z) => (paraX(x + m, z) - paraX(x - m, z)) / 2;
  const r = levaCaixa({ x0: c.rua.x0, x1: c.rua.x1, z0: c.rua.z - c.rua.meia, z1: c.rua.z + c.rua.meia });
  return {
    ...k,
    portao: { ...leva(c.portao), meia: meiaX(c.portao.x, c.portao.meia, c.portao.z) },
    rua: { x0: r.x0, x1: r.x1, z: paraZ(c.rua.z), meia: (r.z1 - r.z0) / 2 },
    entrada: {
      x: paraX(c.entrada.x, 0),
      meia: meiaX(c.entrada.x, c.entrada.meia, 0),
      z0: paraZ(c.entrada.z0),
      z1: paraZ(c.entrada.z1),
    },
    lotes: c.lotes.map(levaCaixa),
  };
})();
export const noCondominio = (x, z) => x > CONDOMINIO.x0 && x < CONDOMINIO.x1 && z > CONDOMINIO.z0 && z < CONDOMINIO.z1;

/** Do meio do cruzamento: até o meio-fio, a faixa de pedestre, a linha onde se para e o bico do canteiro. */
export const ESQUINA = (meia) => ({ faixa: [meia + 0.7, meia + 3.7], linha: meia + 4.4, bico: meia + 5.6 });
/** Onde o carro anda, do meio da pista para o meio-fio. meio = centro de cada faixa; divide = risca entre as duas; vaga = onde começa o estacionamento. */
const F_RUA = { meio: [2.9], divide: 0, vaga: 5.1 };
const F_SABIA = { meio: [3.15, 6.65], divide: 4.9, vaga: 8.45 };
const F_PRAIA = { meio: [3.4, 6.95], divide: 5.15, vaga: 8.75 };
const F_MORRO = { meio: [2.3], divide: 0, vaga: 9 };
export const FAIXAS = (meia) => (meia >= 11.5 ? F_PRAIA : meia >= 11 ? F_SABIA : meia >= 7 ? F_RUA : F_MORRO);
/** Canteiro do meio das avenidas, um por quarteirão. */
export const CANTEIROS = ZS.filter((s) => s.canteiro).flatMap((s) =>
  XS.slice(1).map((x, i) => ({
    x0: XS[i] + ESQUINA(MEIA.rua).bico,
    x1: x - ESQUINA(MEIA.rua).bico,
    z0: s.c - s.canteiro,
    z1: s.c + s.canteiro,
    z: s.c,
  })),
);
function noCanteiro(x, z) {
  for (let j = 0; j < 3; j += 2) {
    const s = ZS[j];
    if (Math.abs(z - s.c) >= s.canteiro) continue;
    for (let k = 0; k < CANTEIROS.length; k++) {
      const c = CANTEIROS[k];
      if (c.z === s.c && x > c.x0 && x < c.x1) return true;
    }
  }
  return false;
}

export const BECOS = P.BECOS.map(levaCaixa);
/** A lagoa, como elipse. */
export const LAGOA = (() => {
  const l = P.LAGOA;
  const a = levaCaixa({ x0: l.x - l.rx, x1: l.x + l.rx, z0: l.z - l.rz, z1: l.z + l.rz });
  return { x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2, rx: (a.x1 - a.x0) / 2, rz: (a.z1 - a.z0) / 2 };
})();
export const PIER = levaCaixa(P.PIER);
/** Os retângulos de chão, na ordem em que se pintam (minimapa). */
export const RETANGULOS = [
  ...P.RETANGULOS.map(([t, x0, x1, z0, z1]) => {
    const c = levaCaixa({ x0, x1, z0, z1 });
    return [t, c.x0, c.x1, c.z0, c.z1];
  }),
  ...CANTEIROS.map((c) => [T.GRAMA, c.x0, c.x1, c.z0, c.z1]),
  [T.MATO, VILA_X1, MUNDO.x1, MUNDO.z0, MUNDO.z1],
  ...RETALHOS,
  ...DEQUES.map((d) => [T.DECK, d.x0, d.x1, d.z0, d.z1]),
];

// ---------------------------------------------------------------- chão
export function tipoEm(x, z) {
  if (x > VILA_X1) return tipoNaRepresa(x, z);
  if (noCanteiro(x, z)) return T.GRAMA;
  const b = daZ(z);
  return P.tipoEm(daX(x, b), b);
}
/** Relevo sem os detalhes pequenos. */
export function relevo(x, z, t = tipoEm(x, z)) {
  if (x > VILA_X1) return relevoNaRepresa(x, z, t);
  const b = daZ(z);
  return P.relevo(daX(x, b), b, t);
}

const DO_MORRO = (z) => z < -58;
const meiaDa = (l) =>
  l.eixo === 'x'
    ? DO_MORRO(l.z)
      ? MEIA.nivel
      : l.z === -50
        ? MEIA.sabia
        : l.z === 90
          ? MEIA.praia
          : MEIA.rua
    : MEIA.rua;
export const LOMBADAS = P.LOMBADAS.map((l) => ({ ...leva(l), meia: meiaDa(l) }));
export const BURACOS = P.BURACOS.map(leva);
export const RAMPAS = P.RAMPAS.map(leva);
export const LOMB_L = 3;
export const LOMB_H = 0.13;

// Quase todo chão é liso: cada quadrado de 8 m guarda só a lombada, o buraco e a rampa que encostam nele.
const DL = 8;
const DW = Math.ceil((MUNDO.x1 - MUNDO.x0) / DL);
const DH = Math.ceil((MUNDO.z1 - MUNDO.z0) / DL);
const detalhes = new Array(DW * DH).fill(null);
const poeDetalhe = (tipo, o, r) => {
  const i0 = Math.floor((o.x - r - MUNDO.x0) / DL);
  const i1 = Math.floor((o.x + r - MUNDO.x0) / DL);
  const j0 = Math.floor((o.z - r - MUNDO.z0) / DL);
  const j1 = Math.floor((o.z + r - MUNDO.z0) / DL);
  for (let i = Math.max(0, i0); i <= Math.min(DW - 1, i1); i++)
    for (let j = Math.max(0, j0); j <= Math.min(DH - 1, j1); j++) (detalhes[j * DW + i] ??= []).push({ tipo, o });
};
for (const l of LOMBADAS) poeDetalhe(0, l, Math.max(l.meia, LOMB_L));
for (const b of BURACOS) poeDetalhe(1, b, b.r);
for (const r of RAMPAS) poeDetalhe(2, r, Math.hypot(r.comp, r.larg / 2));

/** Altura real do chão. `roda` liga os detalhes que só pneu sente (degraus). */
export function altura(x, z, roda = false) {
  if (x > VILA_X1) return alturaNaRepresa(x, z);
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 + 1.5 && z < PIER.z1) return PIER.y;
  const b = daZ(z);
  const a = daX(x, b);
  const t = noCanteiro(x, z) ? T.GRAMA : P.tipoEm(a, b);
  const rua = t === T.ASFALTO || t === T.VIELA || t === T.PARALELO;
  let h = P.relevo(a, b, t);
  if (roda && (t === T.ESCADA || t === T.DEGRAU)) h += 0.045 * Math.sin((b / 0.9) * Math.PI * 2);
  const i = Math.floor((x - MUNDO.x0) / DL);
  const j = Math.floor((z - MUNDO.z0) / DL);
  const L = i < 0 || j < 0 || i >= DW || j >= DH ? null : detalhes[j * DW + i];
  if (L === null) return h;
  for (let k = 0; k < L.length; k++) {
    const o = L[k].o;
    const tipo = L[k].tipo;
    const dx = x - o.x;
    const dz = z - o.z;
    if (tipo === 2) {
      const s = Math.sin(o.yaw);
      const c = Math.cos(o.yaw);
      const f = dx * s + dz * c;
      const l = dx * c - dz * s;
      if (f > 0 && f < o.comp && Math.abs(l) < o.larg / 2) h += (f / o.comp) * o.alt;
    } else if (!rua) continue;
    else if (tipo === 0) {
      const emX = o.eixo === 'x';
      const d = emX ? dx : dz;
      const u = emX ? dz : dx;
      if (Math.abs(d) < LOMB_L / 2 && Math.abs(u) < o.meia) h += LOMB_H * Math.cos((d / LOMB_L) * Math.PI) ** 2;
    } else {
      const q = (dx * dx + dz * dz) / (o.r * o.r);
      if (q < 1) h -= 0.12 * (1 - q) ** 2;
    }
  }
  return h;
}

const naLagoa = (a, b) => ((a - P.LAGOA.x) / P.LAGOA.rx) ** 2 + ((b - P.LAGOA.z) / P.LAGOA.rz) ** 2;
/** Profundidade da água num ponto (mar, lagoa ou rua alagada). */
export function agua(x, z) {
  if (x > VILA_X1) return aguaNaRepresa(x, z);
  const b = daZ(z);
  if (b > 120) return x > PIER.x0 && x < PIER.x1 && z < PIER.z1 ? 0 : Math.max(0, NIVEL_MAR - relevo(x, z));
  if (b < -45 && b > -55) {
    const a = daX(x, b);
    return a > -62 && a < -8 ? Math.max(0, NIVEL_ENCHENTE - relevo(x, z)) : 0;
  }
  if (b < -70 && x > 180) {
    const a = daX(x, b);
    return naLagoa(a, b) < 1.25 ? Math.max(0, NIVEL_LAGOA - P.relevo(a, b)) : 0;
  }
  return 0;
}
/** O trecho da Avenida do Sabiá que enche quando chove. */
export const ENCHENTE = { ...levaCaixa({ x0: -62, x1: -8, z0: -55, z1: -45 }) };

// ---------------------------------------------------------------- lugares
/** Onde fica cada coisa. x,z = a porta. O mapa e o celular leem daqui. */
export const LOCAIS = {
  ...Object.fromEntries(Object.entries(P.LOCAIS).map(([id, l]) => [id, leva(l)])),
  ...LOCAIS_REPRESA,
};
const DA_VILA = P.ZONAS.map(([nome, f, x, z]) => {
  const m = W(x, z);
  return [nome, f, m.x, m.z];
});
export const ZONAS = [...DA_VILA, ...ZONAS_REPRESA];
/** Nome do bairro em que o ponto está. */
export const zonaEm = (x, z) => {
  if (x > VILA_X1) return ZONAS_REPRESA.find(([, f]) => f(x, z))[0];
  const b = daZ(z);
  const a = daX(x, b);
  return DA_VILA.find(([, f]) => f(a, b))[0];
};
/** Nome de rua, para o mapa e para o GPS falarem língua de gente. */
export const RUAS = P.RUAS.map((r) =>
  r.x !== undefined
    ? { ...r, x: paraX(r.x, 20), m: MEIA.rua }
    : { ...r, z: paraZ(r.z), m: ZS.find((s) => s.c === paraZ(r.z)).m },
);
/** Rua onde o ponto está, ou nada se estiver longe de todas. */
export const ruaEm = (x, z) => {
  if (x > VILA_X1) return ruaNaRepresa(x, z);
  let n = null;
  let d = 8;
  if (z > ZS[2].c + ZS[2].m || z < ZS[0].c - ZS[0].m - CALCADA) return null;
  for (const r of RUAS) {
    const q = (r.x !== undefined ? Math.abs(x - r.x) : Math.abs(z - r.z)) - r.m;
    if (q < d) {
      d = q;
      n = r.nome;
    }
  }
  return n;
};
/** Portas que podem receber entrega nos bicos. */
export const ENTREGAS = P.ENTREGAS.map(leva);

// ---------------------------------------------------------------- grafo das ruas para o GPS e a viatura. peso > 1 = o GPS evita (feira, enchente).
// cada nó sabe a meia largura das duas ruas que se cruzam nele: mx = da que corre norte-sul, mz = da que corre leste-oeste
const nos = [];
const arestas = [];
const no = (x, z, mx = MEIA.rua, mz = MEIA.rua, o = {}) => nos.push({ x, z, mx, mz, morro: false, ...o }) - 1;
const liga = (a, b, peso = 1) => arestas.push([a, b, peso]);
const grade = ZS.map((s) => XS.map((x) => no(x, s.c, MEIA.rua, s.m)));
const centro = P.XS.indexOf(0);
const leste = P.XS.indexOf(285);
grade.forEach((l, j) =>
  l.forEach((n, i) => {
    if (i) liga(l[i - 1], n, j === 0 && i === centro ? 1.6 : 1);
    if (j && !(j === 1 && i === leste)) liga(grade[j - 1][i], n, j === 1 && i === centro ? 3 : 1);
  }),
);
{
  // rua de dentro do condomínio
  const c = CONDOMINIO;
  const z = c.rua.z;
  const meio = no(XS[leste], z);
  const o = no(c.rua.x0 + 4, z);
  const l = no(c.rua.x1 - 4, z);
  liga(grade[1][leste], meio);
  liga(meio, o);
  liga(meio, l);
}
{
  const N = MEIA.nivel;
  const L = MEIA.ladeira;
  const linha = (z, xs) => {
    const l = xs.map((x) => no(paraX(x, z), paraZ(z), L, N, { morro: true }));
    l.forEach((n, i) => i && liga(l[i - 1], n));
    return Object.fromEntries(xs.map((x, i) => [x, l[i]]));
  };
  const m = linha(-95, [-140, -60, 0, 60, 140]);
  const c = linha(-135, [-140, -60, 0, 60, 140]);
  const topo = no(0, paraZ(-174), L, N, { morro: true });
  liga(grade[0][centro], m[0]);
  liga(m[-60], c[-60]);
  liga(m[60], c[60]);
  liga(c[0], topo);
  for (const s of [-140, 140]) {
    liga(grade[0][P.XS.indexOf(s)], m[s]);
    liga(m[s], c[s]);
  }
}
{
  // túnel, estrada da represa e o que sai dela
  const l = CAMINHO.map(([x, z], i) => no(x, z, PISTA, PISTA, { solta: true, tunel: i < 2 }));
  liga(grade[0][XS.length - 1], l[0]);
  l.forEach((n, i) => i && liga(l[i - 1], n));
  for (const [k, x, z] of RAMAIS) liga(l[k], no(x, z, PISTA, PISTA, { solta: true }));
}
export const GRAFO = { nos, arestas };
/** Empurra um ponto para dentro do mundo. */
export const dentroDoMundo = (x, z) => [limita(x, LIMITE.x0, LIMITE.x1), limita(z, LIMITE.z0, LIMITE.z1)];
export { T, W, VILA_X1 };
