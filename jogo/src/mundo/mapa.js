// A vila como dados: ruas, quarteirões, becos, relevo e lugares. Sem Three.js, para que
// física, trânsito, polícia, GPS, minimapa e malha 3D leiam exatamente a mesma verdade.
// Eixos em metros: x cresce para leste (bairro de rico), z cresce para o sul (praia). Norte é o morro.
import { suave, sorteador, limita } from '../nucleo/util.js';

export const T = { MATO: 0, ASFALTO: 1, CALCADA: 2, LOTE: 3, TERRA: 4, AREIA: 5, VIELA: 6, ESCADA: 7, CALCADAO: 8, MORRO: 9, GRAMA: 10, BECO: 11, DEGRAU: 12, PARALELO: 13, DECK: 14 };
const ELEV = [0, 0, 0.14, 0.14, 0.14, 0, 0, 0, 0.14, 0, 0.14, 0, 0, 0, 0.14];

export const MUNDO = { x0: -400, x1: 400, z0: -260, z1: 190 };
export const LIMITE = { x0: -372, x1: 372, z0: -226, z1: 172 };
export const NIVEL_MAR = -1.0, NIVEL_ENCHENTE = -0.1, NIVEL_LAGOA = -0.42;

// ---------------------------------------------------------------- ruas e quarteirões
export const XS = [-350, -285, -215, -140, -70, 0, 70, 140, 215, 285, 350];
export const ZS = [{ c: -50, m: 5 }, { c: 20, m: 5 }, { c: 90, m: 7 }];
export const FIM = 355; // onde o asfalto do anel termina

// uso de cada quarteirão, de oeste para leste. Linha 1 = de cima (norte), linha 2 = da praia.
const LETRAS = 'XYZABCDEFG';
const USOS = {
  X1: 'baixada', Y1: 'galpoes', Z1: 'servicos', A1: 'casas', B1: 'praca', C1: 'campo', D1: 'casas', E1: 'chique', F1: 'condominio', G1: null,
  X2: 'quadra', Y2: 'conjunto', Z2: 'estrada', A2: 'casas', B2: 'casas', C2: 'casas', D2: 'casas', E2: 'shopping', F2: 'torres', G2: 'sobrados',
};
export const QUADRAS = [];
for (let l = 0; l < 2; l++) for (let c = 0; c < 10; c++) {
  const id = LETRAS[c] + (l + 1), fim = id === 'F1' ? c + 2 : c + 1; // o condomínio ocupa dois quarteirões
  if (USOS[id]) QUADRAS.push({ id, uso: USOS[id], x0: XS[c] + 8, x1: XS[fim] - 8, z0: ZS[l].c + ZS[l].m + 3, z1: ZS[l + 1].c - ZS[l + 1].m - 3 });
}
export const quadra = (id) => QUADRAS.find((q) => q.id === id);

/** Condomínio fechado: muro em volta, uma portaria só. Rua de dentro em T. */
export const CONDOMINIO = {
  nome: 'Jardim das Garças', x0: 221.5, x1: 343.5, z0: -43.5, z1: 13.5, // linha do muro
  portao: { x: 285, z: 13.5, meia: 5 }, rua: { z: -14, meia: 4, x0: 230, x1: 335 }, entrada: { x: 285, meia: 5, z0: -14, z1: 15 },
  // lotes: a casa olha para a rua de dentro. preco (em reais) = à venda; sem preço = tem morador, que pede entrega
  lotes: [
    { id: 'garca-1', x0: 224, x1: 248, z0: -41, z1: -20, dir: 's', preco: 320000 }, { id: 'garca-2', x0: 250, x1: 274, z0: -41, z1: -20, dir: 's' },
    { id: 'garca-3', x0: 276, x1: 296, z0: -41, z1: -20, dir: 's', preco: 150000 }, { id: 'garca-4', x0: 298, x1: 320, z0: -41, z1: -20, dir: 's' }, { id: 'garca-5', x0: 322, x1: 341, z0: -41, z1: -20, dir: 's' },
    { id: 'garca-6', x0: 224, x1: 250, z0: -8, z1: 11, dir: 'n', preco: 220000 }, { id: 'garca-7', x0: 252, x1: 277, z0: -8, z1: 11, dir: 'n' }, { id: 'garca-8', x0: 293, x1: 316, z0: -8, z1: 11, dir: 'n', preco: 480000 }, { id: 'garca-9', x0: 318, x1: 341, z0: -8, z1: 11, dir: 'n' },
  ],
};
export const noCondominio = (x, z) => x > CONDOMINIO.x0 && x < CONDOMINIO.x1 && z > CONDOMINIO.z0 && z < CONDOMINIO.z1;

// ---------------------------------------------------------------- morro: ruas de nível, ladeiras, escadões
export const VIELAS = [
  [-145, 145, -99, -91], [-145, 145, -139, -131], // ruas de nível
  [-4, 4, -91, -55], [-145, -135, -131, -55], [135, 145, -131, -55], // ladeiras que descem até a vila
  [-64, -56, -131, -99], [56, 64, -131, -99], [-4, 4, -167, -139],
  [-24, 24, -187, -167], // mirante
];
export const ESCADAS = [[-32, -28, -91, -58], [18, 22, -131, -99], [84, 87, -91, -58], [-96, -93, -131, -99]];

/** Becos: { x0, x1, z0, z1, eixo, coberto }. Barracos: { x0, x1, z0, z1, frente: 'nslo' } (lados que dão para rua ou beco). */
export const BECOS = [], BARRACOS = [];
/**
 * Enche um retângulo de barracos costurados por becos. As passagens de uma faixa nunca batem
 * com as da faixa seguinte: quem foge dobra a esquina e some da vista.
 */
function favela(r, x0, x1, z0, z1, passo = 7) {
  const D = z1 - z0, k = Math.max(1, Math.round((D - passo) / (passo * 2 + 1.5))), c = (D - k * 1.5) / (2 * k), meio = (v) => Math.round(v * 2) / 2;
  let z = z1, antes = [];
  for (let f = 0; f <= k; f++) {
    const filas = f === 0 || f === k ? 1 : 2, zb = meio(z), za = f === k ? z0 : meio(z - filas * c);
    // passagens norte-sul desta faixa
    const pas = []; let x = x0 + r.entre(3.5, 9);
    while (x < x1 - 4) {
      const w = r.item([1, 1.5, 1.5, 1.5, 2]); let p = meio(x);
      if (antes.some((a) => Math.abs(a - p) < 3)) p += 3.5;
      if (p + w < x1 - 3) { pas.push([p, p + w]); BECOS.push({ x0: p, x1: p + w, z0: za, z1: zb, eixo: 'z', coberto: r.chance(0.3) }); }
      x = p + r.entre(11, 18);
    }
    antes = pas.map((p) => p[0]);
    const cortes = [x0, ...pas.flat(), x1];
    for (let i = 0; i < cortes.length; i += 2) {
      const a = cortes[i], b = cortes[i + 1], n = Math.max(1, Math.round((b - a) / r.entre(4.8, 6.6)));
      for (let q = 0; q < n; q++) for (let l = 0; l < filas; l++) {
        const zs = zb - ((zb - za) * l) / filas, zn = zb - ((zb - za) * (l + 1)) / filas;
        BARRACOS.push({ x0: a + ((b - a) * q) / n, x1: a + ((b - a) * (q + 1)) / n, z0: zn, z1: zs, frente: (l === 0 ? 's' : '') + (l === filas - 1 ? 'n' : '') + (q === 0 ? 'o' : '') + (q === n - 1 ? 'l' : '') });
      }
    }
    if (f < k) { BECOS.push({ x0, x1, z0: za - 1.5, z1: za, eixo: 'x' }); z = za - 1.5; }
  }
}
{
  const r = sorteador(613);
  // três faixas do morro, cortadas pelas ladeiras e escadões
  for (const [z0, z1, cortes] of [[-91, -61, [-135, -96, -93, -32, -28, -4, 4, 84, 87, 135]], [-131, -99, [-145, -96, -93, -64, -56, 18, 22, 56, 64, 145]], [-167, -139, [-145, -4, 4, 145]], [-187, -167, [-145, -24, 24, 145]]])
    for (let i = 0; i < cortes.length; i += 2) {
      const a = cortes[i], b = cortes[i + 1]; if (a === -96 || b - a < 6) continue;
      favela(r, a, b, z0, z1);
    }
  const q = quadra('X1'); favela(r, q.x0, q.x1, q.z0, q.z1, 6.2);
}
// o escadão do oeste corta a faixa de baixo e a do meio em lugares diferentes
const DENTRO_DO_MORRO = (x, z) => Math.abs(x) < 146 && z < -58 && z > -188;

// ---------------------------------------------------------------- trilha da mata, lagoa, píer
/** Trilha de terra que sobe a mata do oeste até o cruzeiro. */
export const TRILHA = [[-215, -57], [-216, -72], [-236, -84], [-262, -92], [-292, -98], [-306, -116], [-296, -134], [-268, -142], [-240, -150], [-228, -168], [-240, -188], [-262, -196]];
export const LAGOA = { x: 252, z: -116, rx: 66, rz: 32 };
const naLagoa = (x, z) => ((x - LAGOA.x) / LAGOA.rx) ** 2 + ((z - LAGOA.z) / LAGOA.rz) ** 2;
export const PIER = { x0: 298, x1: 303, z0: 104, z1: 166, y: 0.55 };

export const RETANGULOS = [
  [T.MATO, -400, 400, -260, 190],
  [T.LOTE, -372, 372, -58, 97],
  [T.MORRO, -148, 148, -190, -58],
  [T.GRAMA, 166, 352, -170, -58], // parque da lagoa
  [T.CALCADA, -358, 358, -58, -45],
  ...QUADRAS.map((q) => [T.CALCADA, q.x0 - 3, q.x1 + 3, q.z0 - 3, q.z1 + 3]),
  ...QUADRAS.map((q) => [{ praca: T.GRAMA, campo: T.TERRA, condominio: T.GRAMA, torres: T.GRAMA, quadra: T.TERRA, galpoes: T.TERRA, conjunto: T.GRAMA, baixada: T.BECO }[q.uso] ?? T.LOTE, q.x0, q.x1, q.z0, q.z1]),
  [T.CALCADA, -358, -355, -58, 97], [T.CALCADA, 355, 358, -58, 97], [T.GRAMA, 358, 372, -58, 97],
  [T.CALCADAO, -372, 372, 97, 106],
  [T.AREIA, -400, 400, 106, 190],
  ...ZS.map((s) => [T.ASFALTO, -FIM, FIM, s.c - s.m, s.c + s.m]),
  ...XS.map((x) => [T.ASFALTO, x - 5, x + 5, x === 285 ? 25 : -55, 97]),
  [T.PARALELO, 220, 345, 15, 25], // rua de pedra na frente do condomínio
  [T.PARALELO, 280, 290, -14, 15], [T.PARALELO, 230, 335, -18, -10],
  ...VIELAS.map((v) => [T.VIELA, ...v]),
  ...ESCADAS.map((e) => [T.ESCADA, ...e]),
  ...BECOS.map((b) => [b.eixo === 'z' && DENTRO_DO_MORRO(b.x0, b.z1) ? T.DEGRAU : T.BECO, b.x0, b.x1, b.z0, b.z1]),
  [T.DECK, PIER.x0, PIER.x1, 97, 106],
];

// ---------------------------------------------------------------- raster de meio metro
const PASSO = 2, RX = MUNDO.x0, RZ = MUNDO.z0, RW = (MUNDO.x1 - RX) * PASSO, RH = (MUNDO.z1 - RZ) * PASSO;
export const RASTER = { x: RX, z: RZ, w: RW, h: RH, passo: PASSO };
const raster = new Uint8Array(RW * RH);
for (const [t, x0, x1, z0, z1] of RETANGULOS)
  for (let j = Math.round((z0 - RZ) * PASSO); j < (z1 - RZ) * PASSO; j++) raster.fill(t, j * RW + Math.round((x0 - RX) * PASSO), j * RW + Math.round((x1 - RX) * PASSO));
// a trilha não é retangular: carimba bolinhas ao longo dela
for (let i = 1; i < TRILHA.length; i++) {
  const [ax, az] = TRILHA[i - 1], [bx, bz] = TRILHA[i], n = Math.ceil(Math.hypot(bx - ax, bz - az));
  for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, R = 2.1; for (let u = -R; u <= R; u += 0.5) for (let v = -R; v <= R; v += 0.5) if (u * u + v * v < R * R) { const q = Math.floor((z + v - RZ) * PASSO) * RW + Math.floor((x + u - RX) * PASSO); if (raster[q] === T.MATO) raster[q] = T.TERRA; } }
}

export function tipoEm(x, z) {
  const i = Math.floor((x - RX) * PASSO), j = Math.floor((z - RZ) * PASSO);
  return i < 0 || j < 0 || i >= RW || j >= RH ? T.MATO : raster[j * RW + i];
}

// ---------------------------------------------------------------- relevo
// Perfil do morro: patamares nas ruas de nível, subida suave entre eles.
const PERFIL = [[-62, 0], [-89, 8], [-101, 8], [-129, 17], [-141, 17], [-166, 25], [-260, 25]];
function perfil(z) {
  if (z >= -62) return 0;
  for (let i = 1; i < PERFIL.length; i++) {
    const [za, ha] = PERFIL[i - 1], [zb, hb] = PERFIL[i];
    if (z >= zb) return ha + (hb - ha) * suave((za - z) / (za - zb));
  }
  return 25;
}
const praia = (z) => (z > 106 ? -(z - 106) * 0.036 - (z > 136 ? (z - 136) * 0.05 : 0) : 0);
/** A mata a oeste do morro: sobe devagar até o cruzeiro. */
function mata(x, z) {
  if (x > -148 || z > -62) return 0;
  const k = suave((-62 - z) / 120) * suave((-160 - x) / 45);
  return k * (19 + 3.2 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.052) + 1.1 * Math.sin(x * 0.13 + z * 0.09));
}
function lagoa(x, z) {
  if (x < 160 || z > -60) return 0;
  const d = naLagoa(x, z), fundo = d < 1.25 ? -1.7 * (1 - suave(d / 1.25)) : 0, serra = suave((-158 - z) / 60) * 14;
  return fundo + serra;
}

/** Relevo sem os detalhes pequenos: é o que a malha do chão desenha. */
export function relevo(x, z, t = tipoEm(x, z)) {
  let h = ELEV[t] + praia(z);
  if (z < -58) h += perfil(z) * (1 - suave((Math.abs(x) - 148) / 46)) + mata(x, z) + lagoa(x, z);
  else if (t === T.ASFALTO && z < -45 && x > -62 && x < -8) { const k = (x + 35) / 27; h -= 0.55 * (1 - k * k) ** 2; } // baixada que alaga
  return h;
}

// eixo = direção de quem passa por cima
export const LOMBADAS = [
  { x: 70, z: -2, eixo: 'z', meia: 5 }, { x: 70, z: -30, eixo: 'z', meia: 5 },
  { x: 38, z: -50, eixo: 'x', meia: 5 }, { x: 14, z: -50, eixo: 'x', meia: 5 },
  { x: -38, z: 20, eixo: 'x', meia: 5 }, { x: 105, z: 20, eixo: 'x', meia: 5 },
  { x: -70, z: 55, eixo: 'z', meia: 5 }, { x: -40, z: 90, eixo: 'x', meia: 7 }, { x: 40, z: 90, eixo: 'x', meia: 7 },
  { x: -30, z: -95, eixo: 'x', meia: 4 }, { x: 30, z: -95, eixo: 'x', meia: 4 }, { x: -34, z: -135, eixo: 'x', meia: 4 },
  { x: -180, z: 20, eixo: 'x', meia: 5 }, { x: -285, z: -18, eixo: 'z', meia: 5 }, { x: -318, z: 90, eixo: 'x', meia: 7 }, { x: 250, z: -50, eixo: 'x', meia: 5 },
];
const LOMB_L = 3, LOMB_H = 0.13;

export const BURACOS = [
  { x: 53, z: 21.5, r: 0.9 }, { x: 71.5, z: -16, r: 1.0 }, { x: 25, z: -48, r: 0.9 }, { x: 1.6, z: -72, r: 0.8 },
  { x: -47, z: -94, r: 0.9 }, { x: 44, z: -96.5, r: 0.8 }, { x: -61, z: -114, r: 0.8 }, { x: -1.4, z: -150, r: 0.8 },
  { x: -72, z: 4, r: 1.0 }, { x: 98, z: 87, r: 1.0 }, { x: -22, z: 92, r: 0.9 }, { x: 13, z: 18.6, r: 0.9, avisado: true },
  { x: -213, z: -12, r: 1.0 }, { x: -240, z: 21.5, r: 1.1 }, { x: -286.5, z: 40, r: 1.1 }, { x: -320, z: 18.6, r: 1.0 }, { x: -262, z: -48, r: 1.0 }, { x: -140.5, z: -84, r: 0.8 }, { x: -300, z: 92, r: 1.0 },
];

// Rampa: sobe de x,z na direção yaw. comp = comprimento, larg = largura.
export const RAMPAS = [
  { x: 30, z: 118, yaw: Math.PI / 2, comp: 5, larg: 2.6, alt: 1.15 },
  { x: -118, z: 20, yaw: Math.PI / 2, comp: 4.2, larg: 2.4, alt: 0.9 },
  { x: -262, z: -21, yaw: Math.PI / 2, comp: 5.5, larg: 3, alt: 1.5 }, // tábua no ferro-velho
  { x: -210, z: 118, yaw: -Math.PI / 2, comp: 6, larg: 3, alt: 1.6 },
];

// Quase todo chão é liso: cada quadrado de 8 m guarda só a lombada, o buraco e a rampa que encostam nele.
const DL = 8, DW = Math.ceil((MUNDO.x1 - MUNDO.x0) / DL), DH = Math.ceil((MUNDO.z1 - MUNDO.z0) / DL), detalhes = new Array(DW * DH).fill(null);
const poeDetalhe = (tipo, o, r) => {
  const i0 = Math.floor((o.x - r - MUNDO.x0) / DL), i1 = Math.floor((o.x + r - MUNDO.x0) / DL), j0 = Math.floor((o.z - r - MUNDO.z0) / DL), j1 = Math.floor((o.z + r - MUNDO.z0) / DL);
  for (let i = Math.max(0, i0); i <= Math.min(DW - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(DH - 1, j1); j++) (detalhes[j * DW + i] ??= []).push({ tipo, o });
};
for (const l of LOMBADAS) poeDetalhe(0, l, Math.max(l.meia, LOMB_L)); for (const b of BURACOS) poeDetalhe(1, b, b.r); for (const r of RAMPAS) poeDetalhe(2, r, Math.hypot(r.comp, r.larg / 2));

/** Altura real do chão. `roda` liga os detalhes que só pneu sente (degraus). */
export function altura(x, z, roda = false) {
  if (x > PIER.x0 && x < PIER.x1 && z > 105.5 && z < PIER.z1) return PIER.y;
  const t = tipoEm(x, z), rua = t === T.ASFALTO || t === T.VIELA || t === T.PARALELO; let h = relevo(x, z, t);
  if (roda && (t === T.ESCADA || t === T.DEGRAU)) h += 0.045 * Math.sin((z / 0.9) * Math.PI * 2);
  const i = Math.floor((x - MUNDO.x0) / DL), j = Math.floor((z - MUNDO.z0) / DL), L = i < 0 || j < 0 || i >= DW || j >= DH ? null : detalhes[j * DW + i]; if (L === null) return h;
  for (let k = 0; k < L.length; k++) {
    const o = L[k].o, tipo = L[k].tipo, dx = x - o.x, dz = z - o.z;
    if (tipo === 2) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), f = dx * s + dz * c, l = dx * c - dz * s; if (f > 0 && f < o.comp && Math.abs(l) < o.larg / 2) h += (f / o.comp) * o.alt; }
    else if (!rua) continue;
    else if (tipo === 0) { const emX = o.eixo === 'x', d = emX ? dx : dz, a = emX ? dz : dx; if (Math.abs(d) < LOMB_L / 2 && Math.abs(a) < o.meia) h += LOMB_H * Math.cos((d / LOMB_L) * Math.PI) ** 2; }
    else { const q = (dx * dx + dz * dz) / (o.r * o.r); if (q < 1) h -= 0.12 * (1 - q) ** 2; }
  }
  return h;
}

/** Profundidade da água num ponto (mar, lagoa ou rua alagada). */
export function agua(x, z) {
  if (z > 120) return x > PIER.x0 && x < PIER.x1 && z < PIER.z1 ? 0 : Math.max(0, NIVEL_MAR - relevo(x, z));
  if (z < -45 && z > -55 && x > -62 && x < -8) return Math.max(0, NIVEL_ENCHENTE - relevo(x, z));
  if (z < -70 && x > 180 && naLagoa(x, z) < 1.25) return Math.max(0, NIVEL_LAGOA - relevo(x, z));
  return 0;
}

// ---------------------------------------------------------------- lugares
/** Onde fica cada coisa. x,z = a porta. O mapa e o celular leem daqui; zona = nome do bairro. */
export const LOCAIS = {
  casa: { nome: 'Casa da mãe', x: -21.5, z: 26.3, cor: '#7fd1ff' },
  padaria: { nome: 'Padaria Dona Cida', x: 24, z: 26.4, cor: '#ffd23f' },
  mirante: { nome: 'Mirante do Sabiá', x: 0, z: -176, cor: '#ff7a59' },
  oficina: { nome: 'Oficina do Neco', x: 40, z: 26.4, cor: '#9be564' },
  bar: { nome: 'Bar do Tião', x: -105, z: 81.6, cor: '#ff9f5a' },
  barbearia: { nome: 'Navalha Fina', x: -45.5, z: 26.4, cor: '#e0524d' },
  acai: { nome: 'Açaí do Sol', x: -42, z: 81.6, cor: '#c78bff' },
  roupa: { nome: 'Garagem da Moda', x: 96, z: 13.6, cor: '#ff8fc0' },
  delegacia: { nome: 'Delegacia', x: -190, z: 13.6, cor: '#4a8cff' },
  saude: { nome: 'Posto de Saúde', x: -160, z: 13.6, cor: '#ffffff' },
  motel: { nome: 'Motel Vaga-Lume', x: -162, z: 81.6, cor: '#ff5aa8' },
  posto: { nome: 'Posto Maré', x: -192, z: 66, cor: '#ffd23f' },
  desmanche: { nome: 'Galpão 7', x: -250, z: 13.6, cor: '#8f959b' },
  carros: { nome: 'Tiê Motors', x: 178, z: 13.6, cor: '#d8433b' },
  condominio: { nome: 'Condomínio Jardim das Garças', x: 280, z: 17, cor: '#e9d3a4' },
  grife: { nome: 'Garça Fina', x: 200, z: 13.6, cor: '#e9d3a4' },
  shopping: { nome: 'Shopping Maré Alta', x: 178, z: 26.4, cor: '#59d0c2' },
  lagoa: { nome: 'Parque da Lagoa', x: 252, z: -64, cor: '#7fd1ff' },
  viaduto: { nome: 'Viaduto', x: -224, z: 40, cor: '#b0a89c' },
  cruzeiro: { nome: 'Cruzeiro da Mata', x: -257.5, z: -195, cor: '#9be564' },
  pier: { nome: 'Píer', x: 300, z: 100, cor: '#7fd1ff' },
};
export const ZONAS = [
  // nome, quem é de lá, e o meio dela para escrever no mapa
  ['Praia do Maracujá', (x, z) => z > 97, 0, 118], ['Morro do Sabiá', (x, z) => z < -58 && Math.abs(x) < 148, 0, -122], ['Mata do Sabiá', (x, z) => z < -58 && x < 0, -255, -140], ['Parque da Lagoa', (x, z) => z < -58, 262, -150],
  ['Jardim das Garças', (x) => x > 145, 248, 36], ['Baixada', (x) => x < -145, -248, 28], ['Centro da Vila', () => true, 0, 36],
];
export const zonaEm = (x, z) => ZONAS.find(([, f]) => f(x, z))[0];
/** Nome de rua, para o mapa e para o GPS falarem língua de gente. */
export const RUAS = [
  ...['Rua do Cais', 'Rua do Galpão', 'Rua da Olaria', 'Rua do Sossego', 'Rua da Quermesse', 'Rua da Feira', 'Rua do Campinho', 'Rua do Coreto', 'Rua das Garças', 'Rua do Ipê', 'Rua do Farol'].map((nome, i) => ({ nome, x: XS[i] })),
  ...['Avenida do Sabiá', 'Rua Maracujá', 'Avenida da Praia'].map((nome, i) => ({ nome, z: ZS[i].c })),
];
/** Rua onde o ponto está, ou nada se estiver longe de todas. */
export const ruaEm = (x, z) => { let n = null, d = 13; if (z > 97 || z < -58) return null; for (const r of RUAS) { const q = r.x !== undefined ? Math.abs(x - r.x) : Math.abs(z - r.z); if (q < d) { d = q; n = r.nome; } } return n; };

// Portas que podem receber entrega nos bicos.
export const ENTREGAS = [
  { nome: 'Rosângela', lugar: 'na Avenida Beira-Mar', x: -34, z: 81.6 },
  { nome: 'Seu Osvaldo', lugar: 'na Rua do Campo', x: 96, z: -43.4 },
  { nome: 'Kelly', lugar: 'na rua de cima do morro', x: -84, z: -132.4 },
  { nome: 'Tio Beto', lugar: 'na rua do meio do morro', x: 86, z: -97.6 },
  { nome: 'Marquinhos', lugar: 'no quiosque da praia', x: 74, z: 103 },
  { nome: 'Dona Zilda', lugar: 'na Rua da Feira', x: -104, z: 26.4 },
  { nome: 'Cleiton', lugar: 'no conjunto da Baixada', x: -250, z: 26.4 },
  { nome: 'Doutora Helena', lugar: 'nas torres da Beira-Mar', x: 250, z: 81.6 },
  { nome: 'Wellington', lugar: 'na quadra da Baixada', x: -318, z: 26.4 },
  { nome: 'Seu Aurélio', lugar: 'na beira da lagoa', x: 226, z: -59.5 },
];

// ---------------------------------------------------------------- grafo das ruas para o GPS e a viatura. peso > 1 = o GPS evita (feira, enchente).
const nos = [], arestas = [];
const no = (x, z) => nos.push({ x, z }) - 1;
const liga = (a, b, peso = 1) => arestas.push([a, b, peso]);
const grade = ZS.map((s) => XS.map((x) => no(x, s.c)));
const centro = XS.indexOf(0);
grade.forEach((l, j) => l.forEach((n, i) => {
  if (i) liga(l[i - 1], n, j === 0 && i === centro ? 1.6 : 1);
  if (j && !(j === 1 && XS[i] === 285)) liga(grade[j - 1][i], n, j === 1 && i === centro ? 3 : 1);
}));
{ // rua de dentro do condomínio
  const c = CONDOMINIO, z = c.rua.z, meio = no(c.portao.x, z), o = no(c.rua.x0 + 4, z), l = no(c.rua.x1 - 4, z);
  liga(grade[1][XS.indexOf(285)], meio); liga(meio, o); liga(meio, l);
}
{
  const linha = (z, xs) => { const l = xs.map((x) => no(x, z)); l.forEach((n, i) => i && liga(l[i - 1], n)); return Object.fromEntries(xs.map((x, i) => [x, l[i]])); };
  const m = linha(-95, [-140, -60, 0, 60, 140]), c = linha(-135, [-140, -60, 0, 60, 140]), topo = no(0, -174);
  liga(grade[0][centro], m[0]); liga(m[-60], c[-60]); liga(m[60], c[60]); liga(c[0], topo);
  for (const s of [-140, 140]) { liga(grade[0][XS.indexOf(s)], m[s]); liga(m[s], c[s]); }
}
export const GRAFO = { nos, arestas };
/** Empurra um ponto para dentro do mundo. */
export const dentroDoMundo = (x, z) => [limita(x, LIMITE.x0, LIMITE.x1), limita(z, LIMITE.z0, LIMITE.z1)];
