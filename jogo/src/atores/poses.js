// Poses: ângulos de cada junta, em radianos. Quem transforma isso em ossos é atores/elenco.js.
// om = ombro (− é para a frente), ab = braço abrindo, cot = cotovelo (− dobra), cx = coxa (− é para a frente),
// jl = joelho (+ dobra), lE e lD = uma perna só abrindo para o lado, pe = tornozelo (sem valor: pé plano), g = braço torcendo para dentro, t = punho girando (+ palma para baixo), d = punho dobrando para a palma.
import { alcanca, mede, perna, sola, O, P } from './passo.js';
export { passada } from './passo.js';
const { sin, cos, max, min, abs, PI, hypot, atan2, acos, sqrt } = Math;
const VOLTA = PI * 2;

export const NEUTRA = {
  tronco: 0,
  giro: 0,
  quadX: 0,
  quadY: 0,
  quadZ: 0,
  lado: 0,
  desce: 0,
  cabX: 0,
  cabY: 0,
  cabZ: 0,
  omE: 0,
  omD: 0,
  abE: 0.09,
  abD: 0.09,
  gE: 0,
  gD: 0,
  cotE: -0.16,
  cotD: -0.16,
  maoE: 0,
  maoD: 0,
  tE: 0,
  tD: 0,
  dE: 0,
  dD: 0,
  cxE: 0,
  cxD: 0,
  abre: 0.03,
  lE: 0,
  lD: 0,
  jlE: 0,
  jlD: 0,
  peE: undefined,
  peD: undefined,
  boca: 0,
  punho: false,
  celular: false,
  copo: false,
  olhos: 1,
  folgaE: 0,
  folgaD: 0,
  inteiro: 0, // inteiro: 1 = altura do molde (banco, cama, muro e parede foram medidos nela); folga: quanto quem é mais largo abre o braço para não encostar no corpo
};
const pose = { ...NEUTRA };
const limpa = () => Object.assign(pose, NEUTRA);
const medido = () => {
  limpa();
  pose.inteiro = 1;
};
const mist = (a, b, t) => a + (b - a) * t;
const lim = (v, a, b) => max(a, min(b, v));

const assenta = (extra = 0) => {
  const wE = pose.peE === undefined ? 0 : pose.cxE + pose.jlE + pose.peE;
  const wD = pose.peD === undefined ? 0 : pose.cxD + pose.jlD + pose.peD;
  pose.desce = 0.95 + min(sola(pose.cxE, pose.jlE, wE), sola(pose.cxD, pose.jlD, wD)) - extra;
};

/** Parado: respira, troca o peso de perna, olha em volta. */
function parado(t, cansado = 0, ar = t * 1.7) {
  limpa();
  const s = sin(ar);
  const k = sin(t * 0.23) > 0 ? 1 : -1;
  const q = min(1, abs(sin(t * 0.23)) * 3.5) * k;
  pose.tronco = 0.015 + 0.012 * s + cansado * (0.14 + 0.035 * s);
  pose.quadZ = 0.035 * q;
  pose.lado = 0.018 * q;
  pose.quadY = 0.05 * q;
  pose.giro = -0.05 * q;
  pose.jlD = 0.05 + 0.16 * max(0, q);
  pose.cxD = -0.03 - 0.09 * max(0, q);
  pose.jlE = 0.05 + 0.16 * max(0, -q);
  pose.cxE = -0.03 - 0.09 * max(0, -q);
  pose.abre = 0.04;
  pose.omE = 0.05 + 0.025 * s;
  pose.omD = 0.03 - 0.02 * s;
  pose.abE = pose.abD = 0.11 + 0.008 * s;
  pose.folgaE = pose.folgaD = 0.08;
  pose.cotE = -0.22;
  pose.cotD = -0.26;
  pose.gE = pose.gD = 0.25;
  pose.cabY = sin(t * 0.47) * 0.28 + sin(t * 0.19) * 0.16;
  pose.cabX = 0.02 * s - cansado * 0.06;
  pose.peE = -(pose.cxE + pose.jlE);
  pose.peD = -(pose.cxD + pose.jlD);
  if (cansado) {
    pose.omE -= 0.05 * cansado * (1 + s);
    pose.omD -= 0.05 * cansado * (1 + s);
    pose.abE += 0.05 * cansado * (1 + s);
    pose.abD += 0.05 * cansado * (1 + s);
  }
}
const PADRAO = {};
const quieto = { ...NEUTRA };
const pesa = (u, s) => min(1, u / (0.16 * s), (s - u) / (0.16 * s));
/**
 * Andar, trotar e correr, conforme a velocidade. fase: 0 quando o pé esquerdo encosta, π quando é o direito.
 * op: ginga (quadril solto), manco (0 a 1), agacha (0 a 1, absorve queda e freada), cansado (0 a 1) e ar (fase da respiração).
 */
export function andando(fase, vel, t = 0, op = PADRAO) {
  const ginga = op.ginga ?? 1;
  const manco = op.manco ?? 0;
  const ag = op.agacha ?? 0;
  const passo = vel <= 0.05 ? 0 : vel > 0.8 ? 1 : lim(vel / 0.8, 0, 1) ** 0.6;
  if (passo < 1) {
    parado(t, op.cansado, op.ar);
    if (!passo) {
      if (ag) agacha(ag);
      assenta();
      return pose;
    }
    Object.assign(quieto, pose);
  }
  limpa();
  const m = mede(vel);
  const f = fase % VOLTA;
  const u = (((f / VOLTA) % 1) + 1) % 1;
  const u2 = (u + 0.5) % 1;
  const c = cos(f);
  const s = sin(f);
  const { a, b, c: q, r } = m;
  const k = m.k * a;
  const cE = perna(u);
  pose.cxE = O[0];
  pose.jlE = O[1];
  const wE = O[2];
  const cD = perna(u2);
  pose.cxD = O[0] * (1 - manco * 0.45);
  pose.jlD = O[1] * (1 - manco * 0.3);
  const wD = O[2];
  if (ag) agacha(ag);
  pose.peE = lim(wE - pose.cxE - pose.jlE, -0.75, 0.95);
  pose.peD = lim(wD - pose.cxD - pose.jlD, -0.75, 0.95);
  // altura do quadril: quem manda é o pé que está no chão; no ar, a curva de quem saltou
  let H;
  if (cE || cD) {
    const hE = cE ? -sola(pose.cxE, pose.jlE, wE) : 0;
    const hD = cD ? -sola(pose.cxD, pose.jlD, wD) : 0;
    const pE = cE ? pesa(u, m.s) + 0.001 : 0;
    const pD = cD ? pesa(u2, m.s) + 0.001 : 0;
    H = (hE * pE + hD * pD) / (pE + pD);
  } else {
    const g = ((u % 0.5) - m.s) / (0.5 - m.s);
    perna(m.s - 1e-4);
    const h0 = -sola(O[0], O[1], O[2]);
    perna(0);
    H = mist(h0, -sola(O[0], O[1], O[2]), g) + 4 * (0.022 + 0.014 * q) * g * (1 - g);
  }
  pose.desce = 0.95 - H;
  // quadril e ombro giram ao contrário um do outro; o tronco cai para a frente com a pressa
  pose.quadY = -(0.1 * k + 0.12 * b + 0.17 * q) * c;
  pose.giro = (0.2 * k + 0.3 * b + 0.42 * q) * cos(f - 0.12) * ginga;
  pose.quadZ = (0.05 * k + 0.055 * b + 0.05 * q) * s * ginga;
  pose.lado = (0.022 * k + 0.012 * r) * s;
  pose.tronco = 0.03 * a + 0.11 * b + 0.2 * q;
  pose.quadX = 0.03 * b + 0.05 * q;
  pose.abre = 0.02 * a - 0.012 * r;
  const x = cos(f - 0.18);
  const A = 0.36 * k + 0.5 * b + 0.84 * q;
  const base = 0.05 * a + 0.17 * b + 0.1 * q;
  const cot = 0.27 * a + 1.55 * b + 1.56 * q;
  const mola = 0.09 * k + 0.14 * b + 0.3 * q;
  const ab = 0.155 * a + 0.27 * b + 0.24 * q;
  const ab1 = 0.03 * k + 0.05 * b + 0.05 * q;
  const g = 0.2 * a + 0.2 * b + 0.2 * q;
  const g1 = 0.06 * k + 0.15 * b + 0.15 * q; // braço para trás abre e destorce: a mão passa por fora da camisa
  pose.omE = base + A * x;
  pose.omD = base - A * x;
  pose.cotE = -cot + mola * x;
  pose.cotD = -cot - mola * x;
  pose.abE = ab + ab1 * x;
  pose.abD = ab - ab1 * x;
  pose.gE = g - g1 * x;
  pose.gD = g + g1 * x;
  pose.folgaE = pose.folgaD = 0.1 * a + 0.09 * r;
  pose.maoE = pose.maoD = -0.06 * a;
  pose.punho = r > 0.4;
  pose.cabY = -pose.giro * 0.55 - pose.quadY * 0.4;
  pose.cabX = 0.012 * cos(2 * f);
  pose.cabZ = -pose.quadZ * 0.4;
  if (manco) {
    pose.quadZ -= 0.09 * manco * max(0, -s);
    pose.tronco += 0.1 * manco * max(0, -s);
  }
  if (passo < 1) for (const n of MISTURA) pose[n] = mist(quieto[n], pose[n], passo);
  return pose;
}
const MISTURA = Object.keys(NEUTRA).filter(
  (n) => n !== 'punho' && n !== 'celular' && n !== 'copo' && n !== 'olhos' && n !== 'boca',
);
/** Joelho dobra e o corpo desce: queda, freada, arrancada. */
function agacha(k) {
  pose.cxE -= 0.62 * k;
  pose.jlE += 1.12 * k;
  pose.cxD -= 0.62 * k;
  pose.jlD += 1.12 * k;
  pose.quadX += 0.24 * k;
  pose.tronco += 0.12 * k;
  pose.abE += 0.2 * k;
  pose.abD += 0.2 * k;
}

/**
 * Põe os pés no chão de verdade depois da pose pronta. offE e offD: altura do chão embaixo de cada pé, medida da raiz;
 * cai: quanto o corpo cai para a frente (arrancada) ou para trás (freada); rampa: inclinação do chão no sentido do passo.
 */
export function pisa(offE, offD, cai = 0, rampa = 0) {
  const c1 = pose.cxE;
  const j1 = pose.jlE;
  const c2 = pose.cxD;
  const j2 = pose.jlD;
  const w1 = c1 + j1 + (pose.peE ?? -(c1 + j1));
  const w2 = c2 + j2 + (pose.peD ?? -(c2 + j2));
  const H = 0.95 - pose.desce;
  const volta = cai * H;
  const desce = min(0, offE, offD);
  if (!volta && !offE && !offD && !rampa) return pose;
  const y1 = -0.432 * cos(c1) - 0.443 * cos(c1 + j1) + offE - desce;
  const z1 = -0.432 * sin(c1) - 0.443 * sin(c1 + j1) - volta;
  const y2 = -0.432 * cos(c2) - 0.443 * cos(c2 + j2) + offD - desce;
  const z2 = -0.432 * sin(c2) - 0.443 * sin(c2 + j2) - volta;
  // a perna de trás não estica além do que tem: o quadril desce o que faltar
  const L = 0.868;
  const falta = max(0, -y1 - sqrt(max(0.05, L * L - z1 * z1)), -y2 - sqrt(max(0.05, L * L - z2 * z2))) * 0.8;
  pose.desce -= desce - falta;
  alcanca(y1 + falta, z1);
  pose.cxE = P[0];
  pose.jlE = P[1];
  pose.peE = lim(w1 - rampa - P[0] - P[1], -0.85, 0.95);
  alcanca(y2 + falta, z2);
  pose.cxD = P[0];
  pose.jlD = P[1];
  pose.peD = lim(w2 - rampa - P[0] - P[1], -0.85, 0.95);
  pose.tronco += cai * 0.62 + rampa * 0.3;
  pose.quadX += cai * 0.38;
  pose.cabX -= cai * 0.35;
  return pose;
}
/** Onde está cada tornozelo (y, z) medido do quadril, na pose de agora. Escreve em PES: [yE, zE, yD, zD]. */
export const PES = new Float64Array(4);
export function pes() {
  PES[0] = -0.432 * cos(pose.cxE) - 0.443 * cos(pose.cxE + pose.jlE);
  PES[1] = -0.432 * sin(pose.cxE) - 0.443 * sin(pose.cxE + pose.jlE);
  PES[2] = -0.432 * cos(pose.cxD) - 0.443 * cos(pose.cxD + pose.jlD);
  PES[3] = -0.432 * sin(pose.cxD) - 0.443 * sin(pose.cxD + pose.jlD);
  return PES;
}
/** Guarda e mistura a pose inteira, para ninguém trocar de pose num estalo. */
export const copia = (de, para) => {
  Object.assign(para, de);
  para.peE = de.peE ?? -(de.cxE + de.jlE);
  para.peD = de.peD ?? -(de.cxD + de.jlD);
  return para;
};
export function puxa(velha, k) {
  if (k <= 0) return pose;
  pose.peE ??= -(pose.cxE + pose.jlE);
  pose.peD ??= -(pose.cxD + pose.jlD);
  for (const n of MISTURA) pose[n] = mist(pose[n], velha[n], k);
  return pose;
}

/** Braço até um ponto (y, z) medido do ombro, cotovelo para fora e para baixo. */
function pega(dy, dz, tronco) {
  const a = 0.262;
  const b = 0.33;
  const d = min(a + b - 0.006, hypot(dy, dz));
  const base = atan2(dz, -dy);
  return [
    -(base - acos(lim((a * a + d * d - b * b) / (2 * a * d), -1, 1))) - tronco,
    -(PI - acos(lim((a * a + b * b - d * d) / (2 * a * b), -1, 1))),
  ];
}

export function pilotando(dir, grau = 0) {
  medido();
  pose.punho = true;
  const tr = 0.3 - grau * 0.32;
  pose.quadX = tr * 0.35;
  pose.tronco = tr * 0.65;
  const [c, j] = alcanca(-0.5, 0.3);
  pose.cxE = pose.cxD = c;
  pose.jlE = pose.jlD = j;
  pose.abre = 0.2;
  pose.peE = pose.peD = -0.18;
  const [o, k] = pega(-0.27, 0.47, 0);
  pose.omE = o - tr + dir * 0.16 - grau * 0.1;
  pose.omD = o - tr - dir * 0.16 - grau * 0.1;
  pose.cotE = k + dir * 0.18 + grau * 0.2;
  pose.cotD = k - dir * 0.18 + grau * 0.2;
  pose.abE = pose.abD = 0.24;
  pose.gE = pose.gD = 0.1;
  pose.cabX = -0.02 - tr * 0.15;
  pose.cabY = -dir * 0.35;
  return pose;
}
/** giro = ângulo do pedivela. Os pés acompanham o pedal de verdade. */
export function pedalando(dir, grau = 0, giro = 0, forca = 0) {
  medido();
  pose.punho = true;
  const L = 0.17;
  const cy = 0.3 + 0.045 - 0.95 + 0.075 - 0.045;
  const cz = 0.18;
  for (const s of [1, -1]) {
    const [c, j] = alcanca(cy + cos(giro) * L * s, cz + sin(giro) * L * s - 0.05);
    if (s > 0) {
      pose.cxE = c;
      pose.jlE = j;
      pose.peE = lim(0.12 - (c + j), -0.5, 0.6);
    } else {
      pose.cxD = c;
      pose.jlD = j;
      pose.peD = lim(0.12 - (c + j), -0.5, 0.6);
    }
  }
  const tr = 0.42 + forca * 0.08 - grau * 0.4;
  pose.abre = 0.07;
  pose.quadX = tr * 0.4;
  pose.tronco = tr * 0.6;
  pose.quadZ = cos(giro) * 0.04 * (0.4 + forca);
  pose.lado = cos(giro) * 0.012;
  const [o, k] = pega(-0.3, 0.42, 0);
  pose.omE = o - tr + dir * 0.16 - grau * 0.1;
  pose.omD = o - tr - dir * 0.16 - grau * 0.1;
  pose.abE = pose.abD = 0.2;
  pose.cotE = k + dir * 0.12 + grau * 0.2;
  pose.cotD = k - dir * 0.12 + grau * 0.2;
  pose.cabX = -0.03 + sin(giro * 2) * 0.02 * forca;
  pose.cabY = -dir * 0.3;
  return pose;
}
/** Ao volante, visto pela janela. */
export function dirigindo(dir = 0) {
  medido();
  pose.punho = true;
  pose.quadX = -0.22;
  pose.tronco = 0.04;
  pose.cxE = pose.cxD = -1.36;
  pose.jlE = pose.jlD = 1.0;
  pose.abre = 0.1;
  pose.desce = 0;
  const [o, k] = pega(-0.16, 0.42, 0);
  pose.omE = o + 0.2 + dir * 0.25;
  pose.omD = o + 0.2 - dir * 0.25;
  pose.cotE = k;
  pose.cotD = k;
  pose.abE = pose.abD = 0.1;
  pose.gE = pose.gD = 0.2;
  pose.cabY = -dir * 0.35;
  pose.cabX = 0.05;
  return pose;
}
export function garupa() {
  medido();
  const [c, j] = alcanca(-0.46, 0.3);
  pose.cxE = pose.cxD = c;
  pose.jlE = pose.jlD = j;
  pose.abre = 0.26;
  pose.tronco = 0.1;
  pose.omE = pose.omD = -0.75;
  pose.cotE = pose.cotD = -0.75;
  pose.gE = pose.gD = 0.7;
  pose.abE = pose.abD = 0.12;
  return pose;
}

/** Deitado de lado no papelão ou na rede. */
export function deitado(t = 0) {
  medido();
  pose.cxE = -0.75;
  pose.jlE = 1.05;
  pose.cxD = -0.35;
  pose.jlD = 0.7;
  pose.peE = pose.peD = 0.4;
  pose.omE = -0.9;
  pose.cotE = -1.6;
  pose.omD = -1.2;
  pose.cotD = -1.9;
  pose.tronco = 0.1 + sin(t * 1.4) * 0.015;
  pose.cabX = 0.12;
  return pose;
}
/** Barriga para cima, na cama. Sai deitando a raiz inteira para trás. */
export function dormindo(t = 0) {
  medido();
  pose.tronco = sin(t * 1.1) * 0.012;
  pose.omE = -0.35;
  pose.cotE = -1.35;
  pose.gE = 1.1;
  pose.abE = 0.35;
  pose.omD = 0.05;
  pose.abD = 0.32;
  pose.cotD = -0.2;
  pose.cxE = -0.12;
  pose.jlE = 0.25;
  pose.peE = pose.peD = 0.35;
  pose.abre = 0.1;
  pose.cabY = 0.3;
  pose.cabX = 0.12;
  return pose;
}
export function dancando(t, jeito = 0) {
  limpa();
  const w = t * (jeito % 2 ? 5.6 : 4.8);
  const s = sin(w);
  const c = cos(w);
  const k = abs(s);
  pose.cxE = -0.18 - max(0, s) * 0.42;
  pose.jlE = 0.32 + max(0, s) * 0.62;
  pose.cxD = -0.18 - max(0, -s) * 0.42;
  pose.jlD = 0.32 + max(0, -s) * 0.62;
  pose.quadZ = -s * 0.13;
  pose.lado = -s * 0.05;
  pose.quadY = c * 0.16;
  pose.giro = -c * 0.24;
  pose.omE = -0.85 + s * 0.4;
  pose.omD = -0.85 - s * 0.4;
  pose.cotE = -1.35 + c * 0.2;
  pose.cotD = -1.35 - c * 0.2;
  pose.abE = pose.abD = 0.38;
  pose.gE = pose.gD = 0.5;
  pose.punho = jeito % 3 === 0;
  if (jeito % 3 === 2) {
    pose.omE = -2.5 + s * 0.2;
    pose.cotE = -0.6;
    pose.abE = 0.45;
  }
  pose.tronco = 0.08 + k * 0.05;
  pose.cabY = s * 0.2;
  pose.cabZ = s * 0.08;
  assenta();
  return pose;
}
export function maosAoAlto(t = 0) {
  limpa();
  pose.omE = pose.omD = -2.75 + sin(t * 9) * 0.02;
  pose.cotE = pose.cotD = -0.55;
  pose.abE = pose.abD = 0.42;
  pose.abre = 0.1;
  pose.cabX = 0.05;
  return pose;
}
/** De copo na mão: conversa, balança e de vez em quando dá um gole. */
export function comCopo(t, jeito = 0) {
  andando(0, 0, t);
  const u = (t / 7.3) % 1;
  const g = sv(lim(u / 0.06, 0, 1)) * (1 - sv(lim((u - 0.16) / 0.07, 0, 1)));
  const b = sin(t * (jeito % 2 ? 4.4 : 2.1));
  const s = sin(t * 0.9);
  pose.copo = true;
  pose.punho = true;
  pose.omD = -0.42 - g * 0.62;
  pose.cotD = -1.5 - g * 0.62;
  pose.gD = 0.42 + g * 0.2;
  pose.abD = 0.2 + g * 0.22;
  pose.tD = -0.2;
  pose.cabX = -0.16 * g + 0.03 * s;
  pose.cabY = 0.3 * s * (1 - g);
  if (jeito % 3 === 1) {
    pose.omE = 0.3;
    pose.cotE = -1.62;
    pose.abE = 0.62;
    pose.gE = 0.55;
  } else if (jeito % 3 === 2) {
    pose.omE = -0.3 - 0.2 * max(0, b);
    pose.cotE = -1.1 - 0.25 * b;
    pose.gE = 0.1;
    pose.abE = 0.26;
  }
  if (jeito % 2) {
    pose.quadZ += b * 0.045;
    pose.lado += b * 0.018;
    pose.tronco += 0.02 * abs(b);
  }
  return pose;
}
/** Pose para a foto: braço aberto mostrando o lugar, ou de braço cruzado fazendo cara de rico. */
export function posando(t, jeito = 0) {
  if (jeito === 1) return bracosCruzados(t);
  andando(0, 0, t);
  const s = sin(t * 1.7) * 0.03;
  pose.omE = -0.25 + s;
  pose.abE = 1.28;
  pose.cotE = -0.42;
  pose.gE = 0;
  pose.tE = -0.9;
  pose.omD = -0.25 - s;
  pose.abD = 1.28;
  pose.cotD = -0.42;
  pose.gD = 0;
  pose.tD = -0.9;
  pose.cabX = -0.1;
  pose.tronco = -0.05;
  pose.abre = 0.13;
  return pose;
}
/** DJ: uma mão no disco, a outra no botão, cabeça no compasso. */
export function noDj(t) {
  andando(0, 0, t);
  const b = sin(t * 6.9);
  const l = sin(t * 0.5);
  pose.tronco = 0.16 + 0.02 * b;
  pose.omE = -0.72 + 0.1 * sin(t * 3.4) * (l > 0 ? 1 : 0.2);
  pose.cotE = -0.95;
  pose.gE = 0.1;
  pose.abE = 0.22;
  pose.omD = -0.68;
  pose.cotD = -1.02 + 0.12 * sin(t * 2.6) * (l > 0 ? 0.2 : 1);
  pose.gD = 0.1;
  pose.abD = 0.24;
  if (l > 0.82) {
    pose.omE = -2.5 + 0.18 * b;
    pose.cotE = -0.55;
    pose.abE = 0.4;
  }
  pose.cabX = 0.12 + 0.09 * b;
  pose.cabY = l * 0.4;
  pose.jlE = pose.jlD = 0.12 + 0.05 * abs(b);
  pose.cxE = pose.cxD = -0.06 - 0.02 * abs(b);
  assenta();
  return pose;
}
export function sentado(t = 0) {
  medido();
  const s = sin(t * 1.6);
  pose.cxE = -1.46;
  pose.cxD = -1.52;
  pose.jlE = 1.42;
  pose.jlD = 1.5;
  pose.abre = 0.16;
  pose.quadX = -0.06;
  pose.tronco = 0.18 + s * 0.012;
  pose.omE = -0.62;
  pose.omD = -0.66;
  pose.cotE = pose.cotD = -0.78;
  pose.gE = pose.gD = 0.3;
  pose.abE = pose.abD = 0.16;
  pose.cabY = sin(t * 0.7) * 0.42;
  pose.cabX = 0.04;
  pose.desce = 0.45;
  return pose;
}
export function falando(t) {
  limpa();
  const s = sin(t * 1.9);
  const g = sin(t * 2.7);
  const k = max(0, sin(t * 1.1));
  pose.tronco = 0.03 + 0.02 * s;
  pose.quadZ = 0.03;
  pose.lado = 0.015;
  pose.jlD = 0.16;
  pose.cxD = -0.09;
  pose.jlE = 0.05;
  pose.cxE = -0.03;
  pose.abre = 0.07;
  pose.giro = 0.05 * s;
  const e = max(0, -s);
  pose.omD = -0.24 - 0.34 * k + g * 0.1;
  pose.cotD = -1.3 - g * 0.25;
  pose.gD = 0.4 - 0.5 * k;
  pose.abD = 0.3 + 0.08 * k;
  pose.tD = -0.75 + 0.45 * g;
  pose.dD = 0.15 + g * 0.2;
  pose.omE = 0.02 - 0.12 * e;
  pose.cotE = -0.42 - 0.75 * e;
  pose.gE = 0.3;
  pose.abE = 0.24 + 0.05 * e;
  pose.tE = -0.7 * e;
  pose.folgaE = pose.folgaD = 0.06;
  pose.cabX = sin(t * 3.4) * 0.05;
  pose.cabY = sin(t * 0.8) * 0.12;
  pose.cabZ = sin(t * 1.3) * 0.05;
  pose.boca = max(0, sin(t * 11) * 0.3 + sin(t * 17.3) * 0.22);
  assenta();
  return pose;
}
export function ouvindo(t) {
  andando(0, 0, t);
  pose.cabY = 0;
  pose.cabX = 0.03 + max(0, sin(t * 0.9) - 0.7) * 0.5 * sin(t * 7);
  return pose;
}
export function acenando(t) {
  andando(0, 0, t);
  pose.omD = -2.5;
  pose.abD = 0.35 + sin(t * 8) * 0.2;
  pose.cotD = -0.45;
  pose.gD = 0;
  pose.cabY = 0;
  return pose;
}
/** Celular na mão, dedo correndo. */
export function noCelular(t) {
  andando(0, 0, t);
  pose.omD = -0.62;
  pose.cotD = -1.55;
  pose.gD = 0.45;
  pose.abD = 0.08;
  pose.maoD = 0.1;
  pose.omE = -0.5;
  pose.cotE = -1.62;
  pose.gE = 0.75;
  pose.abE = 0.1;
  pose.cabX = 0.42;
  pose.cabY = -0.05 + sin(t * 0.3) * 0.03;
  return pose;
}
/** Mexe no celular sem parar de andar: as pernas ficam como estão. */
export function falandoAndando(t, vel) {
  const k = vel > 0.2 ? 0.75 : 1;
  pose.omD = -0.62;
  pose.cotD = -1.55;
  pose.gD = 0.45;
  pose.abD = 0.08;
  pose.maoD = 0.1;
  pose.omE = mist(pose.omE, -0.5, k);
  pose.cotE = mist(pose.cotE, -1.62, k);
  pose.gE = mist(pose.gE, 0.75, k);
  pose.abE = 0.1;
  pose.cabX = 0.4;
  pose.cabY = 0;
  pose.punho = false;
  return pose;
}
/** Celular erguido, tirando foto. */
export function fotografando(t) {
  andando(0, 0, t);
  pose.omE = pose.omD = -1.42;
  pose.cotE = pose.cotD = -0.62;
  pose.gE = pose.gD = 0.55;
  pose.abE = pose.abD = 0.02;
  pose.cabX = 0.02;
  pose.cabY = 0;
  return pose;
}
export function caido(t) {
  limpa();
  pose.omE = -2.2;
  pose.omD = 0.5;
  pose.abE = pose.abD = 0.7;
  pose.cxE = -0.5;
  pose.jlE = 0.9;
  pose.abre = 0.25;
  pose.cabY = sin(t * 3) * 0.2;
  pose.peE = pose.peD = 0.3;
  return pose;
}
/** No ar. vy = velocidade para cima; corre = 0 (pulo parado) a 1 (pulo correndo); lado = perna que vai na frente; t conta para a queda longa. */
export function pulando(vy = 0, corre = 0, lado = 1, t = 0) {
  limpa();
  const s = lim(vy / 4.6, -1, 1);
  const sobe = max(0, s);
  const cai = max(0, -s);
  const longe = lim((-vy - 6.5) / 4, 0, 1);
  const w = t * 9;
  // parado: estica para sair, encolhe no alto, estica a perna para pousar. Correndo: uma perna puxa e a outra empurra
  const cx = [
    mist(-0.12 - 0.5 * (1 - abs(s)) - 0.22 * cai, -0.95 - 0.2 * sobe + 0.42 * cai, corre),
    mist(-0.04 - 0.42 * (1 - abs(s)) - 0.1 * cai, 0.5 * sobe + 0.18 * (1 - sobe) - 0.2 * cai, corre),
  ];
  const jl = [
    mist(0.14 + 1.0 * (1 - abs(s)) + 0.3 * cai, 1.05 + 0.25 * sobe - 0.75 * cai, corre),
    mist(0.1 + 1.15 * (1 - abs(s)) + 0.35 * cai, 0.3 * sobe + 1.25 * (1 - sobe) - 0.6 * cai, corre),
  ];
  const pe = [mist(0.7 * sobe + 0.2, 0.15, corre), 0.75 * sobe + 0.3];
  const [a, b] = lado > 0 ? [0, 1] : [1, 0];
  pose.cxE = cx[a];
  pose.cxD = cx[b];
  pose.jlE = jl[a];
  pose.jlD = jl[b];
  pose.peE = pe[a];
  pose.peD = pe[b];
  pose.abre = 0.05 + 0.05 * cai;
  const f = mist(-0.85 * sobe - 0.45, -0.15, corre);
  const x = 0.85 * corre * (0.4 + 0.6 * sobe) * lado;
  pose.omE = f + x;
  pose.omD = f - x;
  pose.abE = pose.abD = 0.3 + 0.4 * cai + 0.15 * corre;
  pose.cotE = pose.cotD = mist(-0.95, -1.15, corre) + 0.3 * cai;
  pose.gE = pose.gD = 0.2;
  pose.tronco = mist(0.02 + 0.16 * (1 - abs(s)), 0.2 + 0.05 * cai, corre);
  pose.quadX = 0.05;
  pose.giro = 0.22 * corre * lado * sobe;
  pose.cabX = 0.12 * cai;
  pose.punho = corre > 0.5;
  if (longe) {
    pose.omE = mist(pose.omE, -1.6 + sin(w) * 0.9, longe);
    pose.omD = mist(pose.omD, -1.6 + sin(w + 2.4) * 0.9, longe);
    pose.abE = mist(pose.abE, 0.95 + cos(w) * 0.3, longe);
    pose.abD = mist(pose.abD, 0.95 + cos(w + 2.4) * 0.3, longe);
    pose.cxE += sin(w * 0.8) * 0.3 * longe;
    pose.cxD -= sin(w * 0.8) * 0.3 * longe;
    pose.punho = false;
  }
  return pose;
}
/** Embolado, dando a cambalhota. O giro é da raiz (RAIZ.inclina). */
function embolado() {
  limpa();
  pose.quadX = 0.5;
  pose.tronco = 1.05;
  pose.cabX = 0.75;
  pose.cxE = -1.95;
  pose.cxD = -1.75;
  pose.jlE = 2.2;
  pose.jlD = 2.3;
  pose.peE = pose.peD = 0.3;
  pose.abre = 0.12;
  pose.omE = -1.5;
  pose.omD = -1.35;
  pose.cotE = -1.2;
  pose.cotD = -1.35;
  pose.abE = pose.abD = 0.4;
  pose.gE = pose.gD = 0.4;
  return pose;
}
/** De bruços no chão: um braço dobrado perto da cabeça, o outro ao lado, uma perna aberta. */
const bruco = (t) => {
  const r = sin(t * 2.6) * 0.02;
  limpa();
  pose.tronco = -0.06 + r;
  pose.omE = -2.35;
  pose.abE = 0.75;
  pose.cotE = -1.25;
  pose.gE = 0.5;
  pose.omD = 0.22;
  pose.abD = 0.6;
  pose.cotD = -0.55;
  pose.gD = 0.5;
  pose.lE = 0.38;
  pose.jlE = 0.62;
  pose.jlD = 0.1;
  pose.abre = 0.1;
  pose.peE = pose.peD = 0.62;
  pose.cabY = 1.0;
  pose.cabX = -0.12;
  return pose;
};
const deQuatro = () => {
  limpa();
  pose.quadX = 0.62;
  pose.tronco = 0.62;
  pose.cabX = 0.1;
  pose.cxE = -0.1;
  pose.cxD = 0.12;
  pose.jlE = 1.62;
  pose.jlD = 1.5;
  pose.peE = pose.peD = 0.35;
  pose.abre = 0.1;
  pose.omE = pose.omD = -1.3;
  pose.cotE = pose.cotD = -0.12;
  pose.abE = pose.abD = 0.16;
  pose.desce = 0.47;
  return pose;
};
const umJoelho = () => {
  limpa();
  pose.quadX = 0.2;
  pose.tronco = 0.42;
  pose.cabX = 0.05;
  pose.cxE = -1.5;
  pose.jlE = 1.5;
  pose.peE = 0;
  pose.cxD = 0.05;
  pose.jlD = 1.55;
  pose.peD = -0.35;
  pose.abre = 0.06;
  pose.omE = -0.75;
  pose.cotE = -0.7;
  pose.omD = -0.35;
  pose.cotD = -0.5;
  pose.gE = 0.5;
  pose.desce = 0.455;
  return pose;
};
/** O corpo inteiro saiu do lugar (caiu, rolou, nadou): quanto a raiz deita e desloca. Quem desenha soma isto. */
export const RAIZ = { inclina: 0, rola: 0, y: 0, z: 0 };
const sv = (x) => {
  x = lim(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** Gira o corpo em volta de um ponto (altura cy, frente cz do corpo) que fica à altura r do chão. */
export function gira(a, cy, cz, r) {
  const c = cos(a);
  const s = sin(a);
  RAIZ.inclina = a;
  RAIZ.y = r - (cy * c - cz * s);
  RAIZ.z = -(cy * s + cz * c);
}
/** Cambalhota de quem pousa correndo: k de 0 a 1. */
export function rolando(k, t = 0) {
  const e = sv(k / 0.16);
  const f = sv((k - 0.76) / 0.24);
  const a = 2 * PI * sv((k - 0.04) / 0.8);
  const cy = mist(0.9, 1.0, e);
  const cz = 0.1;
  gira(a, cy, cz, mist(mist(cy, 0.36 + 0.08 * cos(a) + 0.13 * sin(a), e), cy, f));
  RAIZ.z += cz;
  if (k >= 0.84) RAIZ.inclina = 0;
  RAIZ.rola = 0;
  return k < 0.76 ? mescla(() => agachado(t), embolado, e) : mescla(embolado, () => andando(1.2, 3, t), f);
}
/** Caiu de verdade. u = há quanto tempo; falta = quanto falta para ficar de pé; voo = 0 (tombou no lugar) a 1 (arremessado, sai rolando). */
export function tombado(u, falta, t, voo = 0) {
  RAIZ.rola = 0;
  const L = 0.9;
  if (falta < L) {
    // apoia as mãos, põe um joelho, levanta
    const k = 1 - falta / L;
    if (k < 0.34) {
      const q = sv(k / 0.34);
      RAIZ.inclina = 1.5 * (1 - q);
      RAIZ.y = 0.13 * (1 - q);
      RAIZ.z = -0.75 * (1 - q);
      return mescla(() => bruco(t), deQuatro, q);
    }
    RAIZ.inclina = RAIZ.y = RAIZ.z = 0;
    return k < 0.64
      ? mescla(deQuatro, umJoelho, sv((k - 0.34) / 0.3))
      : mescla(umJoelho, () => andando(0, 0, t), sv((k - 0.64) / 0.36));
  }
  if (voo > 0.3) {
    const d = 0.75;
    if (u < d) {
      const k = u / d;
      const a = 1.5 + 2 * PI * (k * (2 - k)) - 2 * PI;
      gira(a + 2 * PI, 0.95, 0.1, 0.42 - 0.2 * k);
      RAIZ.z += 0.1;
      return mescla(embolado, () => bruco(t), sv((k - 0.55) / 0.45));
    }
    RAIZ.inclina = 1.5;
    RAIZ.y = 0.13;
    RAIZ.z = -0.75;
    return bruco(t);
  }
  // a perna cede, as mãos vão na frente, o peito chega por último
  if (u < 0.17) {
    RAIZ.inclina = RAIZ.y = RAIZ.z = 0;
    return mescla(
      () => pulando(-3, 0.2, 1, t),
      () => agachado(t),
      sv(u / 0.17),
    );
  }
  const q = sv((u - 0.13) / 0.42);
  RAIZ.inclina = 1.5 * q;
  RAIZ.y = 0.13 * q;
  RAIZ.z = -0.75 * q * q;
  return q < 0.55
    ? mescla(() => agachado(t), deQuatro, sv(q / 0.55))
    : mescla(deQuatro, () => bruco(t), sv((q - 0.55) / 0.45));
}
/** Passa por cima do muro sem parar: mão no topo, perna de lado. alto = altura do muro. */
/** ... e já cai correndo. */
export const passandoMuro = (k, alto, v = 4) =>
  mescla(
    () => saltando(min(k, 0.86), alto),
    () => andando(0.9 + (k - 0.74) * 3, max(2.4, v)),
    sv((k - 0.7) / 0.28),
  );
export function saltando(k, alto = 1) {
  limpa();
  const s = sin(lim(k, 0, 1) * PI);
  const e = sv(k / 0.3);
  const f = sv((k - 0.72) / 0.28);
  const m = e * (1 - f);
  const h = lim(alto, 0.5, 1.4);
  pose.inteiro = m;
  pose.quadZ = -0.75 * m;
  pose.cxE = -1.55 * m - 0.25 * (1 - m);
  pose.jlE = 0.95 * m + 0.35;
  pose.cxD = -1.15 * m + 0.3 * (1 - e) - 0.3 * f;
  pose.jlD = 1.25 * m + 0.35;
  pose.peE = pose.peD = 0.35;
  pose.abre = 0.1 * m;
  pose.tronco = 0.28 * m + 0.12;
  pose.quadX = 0.12 * m;
  pose.giro = -0.2 * m;
  pose.omD = mist(-0.9, 0.1 - 0.25 * h, sv((k - 0.15) / 0.6));
  pose.abD = 0.35 * m + 0.1;
  pose.cotD = -0.35 * (1 - s) - 0.12;
  pose.omE = -0.9 * m - 0.2;
  pose.abE = 0.75 * m + 0.12;
  pose.cotE = -0.7;
  pose.cabX = -0.05;
  pose.cabZ = 0.45 * m;
  return pose;
}
/** Passa a perna por cima da moto ou da bicicleta: k de 0 (em pé do lado) a 1 (sentado). lado = de onde ele vem (1 = esquerda). */
export function montando(k, M, lado = 1, giroP = 0) {
  const m = sin(lim((k - 0.06) / 0.8, 0, 1) * PI);
  const f = sv((k - 0.3) / 0.66);
  mescla(
    () => andando(0, 0, 0),
    () => montado(M, M.pedal ? undefined : { giroP }),
    f,
  );
  pose.tronco += 0.3 * m * (1 - f);
  pose.quadZ += 0.22 * m * lado;
  pose.cabX += 0.2 * m;
  if (lado > 0) {
    pose.lD = 1.05 * m;
    pose.cxD += 0.62 * m;
    pose.jlD += 0.75 * m;
  } else {
    pose.lE = 1.05 * m;
    pose.cxE += 0.62 * m;
    pose.jlE += 0.75 * m;
  }
  return pose;
}
/** Abaixa a cabeça e entra no carro: k de 0 (em pé na porta) a 1 (ao volante). */
export function entrando(k, lado = 1) {
  const m = sin(lim(k / 0.7, 0, 1) * PI);
  const f = sv((k - 0.28) / 0.6);
  mescla(
    () => {
      andando(0, 0, 0);
      const e = sv(k / 0.25);
      if (lado > 0) {
        pose.omD = -0.95 * e;
        pose.cotD = -0.5;
      } else {
        pose.omE = -0.95 * e;
        pose.cotE = -0.5;
      }
      return pose;
    },
    () => dirigindo(0),
    f,
  );
  pose.tronco += 0.55 * m;
  pose.cabX += 0.25 * m;
  pose.quadX += 0.15 * m;
  return pose;
}
/** Sobe num muro: alto > 1.5 pendura e puxa; menor apoia a mão e põe o joelho. */
export function subindo(k, alto = 1.2) {
  limpa();
  const q = lim((alto - 1.1) / 0.9, 0, 1);
  const e = sv(k / 0.28);
  const p = sv((k - 0.3) / 0.38);
  const f = sv((k - 0.7) / 0.3);
  pose.inteiro = e * (1 - f);
  pose.omE = mist(mist(-0.6, -2.75 * q - 1.5 * (1 - q), e), mist(-0.1, 0.25, p), p);
  pose.omD = pose.omE - 0.12 * (1 - p);
  pose.cotE = pose.cotD = mist(mist(-0.8, -0.2, e), -0.75, p) * (1 - f) - 0.2 * f;
  pose.abE = pose.abD = 0.2 + 0.35 * p * (1 - f);
  pose.gE = pose.gD = 0.5 * p * (1 - f);
  pose.punho = p < 0.5;
  pose.tronco = 0.1 + 0.55 * p * (1 - f);
  pose.quadX = 0.25 * p * (1 - f);
  pose.cabX = -0.35 * (1 - p) * q;
  pose.cxE = -1.9 * p * (1 - f) - 0.5 * e * (1 - p);
  pose.jlE = 1.95 * p * (1 - f) + 0.7 * e * (1 - p);
  pose.cxD = -0.25 * e * (1 - f) - 0.55 * sv((k - 0.55) / 0.2) * (1 - f);
  pose.jlD = 0.9 * e * (1 - f);
  pose.peE = pose.peD = 0.25 * (1 - f);
  pose.abre = 0.12;
  return pose;
}
/** Boiando em pé, só a cabeça de fora. */
export function boiando(t) {
  limpa();
  const s = sin(t * 2.6);
  const c = cos(t * 2.6);
  pose.omE = pose.omD = -0.75;
  pose.abE = 0.85 + 0.25 * s;
  pose.abD = 0.85 + 0.25 * s;
  pose.gE = 0.6 * c;
  pose.gD = 0.6 * c;
  pose.cotE = pose.cotD = -0.55;
  pose.cxE = -0.35 + 0.4 * s;
  pose.cxD = -0.35 - 0.4 * s;
  pose.jlE = 0.7 - 0.4 * c;
  pose.jlD = 0.7 + 0.4 * c;
  pose.peE = pose.peD = 0.5;
  pose.abre = 0.12;
  pose.tronco = 0.12;
  pose.cabX = -0.12;
  pose.cabY = sin(t * 0.6) * 0.3;
  RAIZ.inclina = 0.1;
  RAIZ.rola = 0;
  RAIZ.y = 0;
  RAIZ.z = 0;
  return pose;
}
/** Nado de braço (crawl): fase anda com a braçada; forte = 0 a 1. */
export function nadando(fase, forte = 0) {
  limpa();
  const c = cos(fase);
  const s = sin(fase);
  const ch = sin(fase * 3);
  const A = (f) => {
    const v = ((f % VOLTA) + VOLTA) % VOLTA;
    return v;
  }; // o braço dá a volta inteira: entra na frente, puxa por baixo, volta por cima
  pose.omE = -PI + 0.15 + A(fase);
  if (pose.omE > PI * 0.35) pose.omE = -PI + 0.15 + A(fase);
  pose.omD = -PI + 0.15 + A(fase + PI);
  const cot = (o) =>
    o > 0.2 ? -1.25 * sin(lim((o - 0.2) / (PI - 0.35), 0, 1) * PI) : -0.25 - 0.35 * sin(lim((o + PI) / PI, 0, 1) * PI);
  pose.cotE = cot(pose.omE);
  pose.cotD = cot(pose.omD);
  pose.abE = pose.abD = 0.12;
  pose.giro = 0.38 * c;
  pose.quadY = -0.12 * c;
  pose.cxE = 0.08 + 0.26 * ch;
  pose.cxD = 0.08 - 0.26 * ch;
  pose.jlE = 0.22 - 0.16 * ch;
  pose.jlD = 0.22 + 0.16 * ch;
  pose.peE = pose.peD = 0.85;
  pose.abre = 0.03;
  pose.cabX = -0.55;
  pose.cabY = 0.35 * max(0, s);
  pose.tronco = -0.06;
  RAIZ.inclina = 1.36 + 0.06 * forte;
  RAIZ.rola = 0;
  RAIZ.y = 0;
  RAIZ.z = 0;
  return pose;
}
export function vendendo(t) {
  andando(0, 0, t);
  const s = sin(t * 1.3);
  pose.omE = -0.55 + s * 0.2;
  pose.cotE = -1.1;
  pose.gE = 0.5;
  if (s > 0.35) {
    pose.omD = -2.2;
    pose.abD = 0.32 + sin(t * 9) * 0.08;
    pose.cotD = -0.5;
    pose.gD = 0;
  } else {
    pose.omD = -0.5;
    pose.cotD = -1.15;
    pose.gD = 0.55;
  }
  pose.cabY = s * 0.5;
  pose.boca = s > 0.35 ? max(0, sin(t * 12)) * 0.8 : 0;
  return pose;
}
/** De braços cruzados: segurança, porteiro, patrão. */
export function bracosCruzados(t) {
  andando(0, 0, t);
  braco(0, MAO.cruzaC, 1);
  braco(1, MAO.cruzaB, 1);
  return pose;
}
/** Agachado mexendo em alguma coisa (motor, caixa, ração do cachorro). */
export function agachado(t) {
  limpa();
  pose.cxE = -1.75;
  pose.jlE = 2.05;
  pose.cxD = -1.1;
  pose.jlD = 2.2;
  pose.peD = 0.75;
  pose.abre = 0.12;
  pose.tronco = 0.45;
  pose.omE = -0.8 + sin(t * 5) * 0.08;
  pose.omD = -0.95 + sin(t * 6.1) * 0.1;
  pose.cotE = pose.cotD = -0.7;
  pose.gE = pose.gD = 0.3;
  pose.cabX = 0.3;
  assenta();
  return pose;
}
/** Soco e agarrão, para quem for preso ou reagir. k vai de 0 a 1. */
export function soco(k, lado = 1) {
  andando(0, 0, 0);
  const s = sin(min(1, k) * PI);
  pose.punho = true;
  pose.giro = -0.45 * s * lado;
  pose.tronco = 0.12 + 0.1 * s;
  pose.abre = 0.14;
  pose.omE = pose.omD = -0.75;
  pose.cotE = pose.cotD = -1.9;
  pose.gE = pose.gD = 0.45;
  if (lado > 0) {
    pose.omE = -0.75 - 0.72 * s;
    pose.cotE = -1.9 + 1.7 * s;
  } else {
    pose.omD = -0.75 - 0.72 * s;
    pose.cotD = -1.9 + 1.7 * s;
  }
  return pose;
}
export const algemado = (t) => {
  andando(0, 0, t);
  braco(0, MAO.atras, 1);
  braco(1, MAO.atras, 1);
  pose.punho = true;
  pose.cabX = 0.32;
  return pose;
};

/** Ombro (y, z) medido do pé da pose, com o tronco inclinado tr e a bacia q: quadril, cintura e peito giram um depois do outro. */
const OMBRO = [0, 0];
const ombro = (tr, q) => {
  const a = q + (tr - q) * 0.45;
  OMBRO[0] = 0.95 + cos(q) * 0.11 + cos(a) * 0.13 + cos(tr) * 0.23;
  OMBRO[1] = sin(q) * 0.11 + sin(a) * 0.13 + sin(tr) * 0.23 - 0.01;
  return OMBRO;
};
/** Em cima de moto ou bicicleta, mão na manopla e pé no lugar. m = modelo (garagem.js); e = { esterco, grau, roll, forca, giroP }. */
export function montado(m, { esterco = 0, grau = 0, roll = 0, forca = 0, giroP = null, dir = 0 } = {}) {
  medido();
  pose.punho = true;
  const Y = m.piloto.y;
  const Z = m.piloto.z;
  const g = m.guidao;
  const tr = (m.tronco ?? 0.3) + forca * 0.05 + (grau > 0 ? grau * 0.13 : grau * 0.34);
  const q = tr * 0.38;
  const t = tr - q;
  pose.quadX = q;
  pose.tronco = t;
  pose.quadZ = -roll * 0.12;
  pose.cabZ = -roll * 0.42;
  pose.cabY = lim(-dir * 0.42, -0.5, 0.5);
  pose.cabX = -0.03 - tr * 0.12 + (grau > 0 ? grau * 0.38 : grau * 0.5);
  const [sy, sz] = ombro(tr, q);
  for (const s of [1, -1]) {
    const [o, k] = pega(g.y - Y - sy, g.z - s * g.x * sin(esterco) - Z - sz, 0);
    if (s > 0) {
      pose.omE = o - tr;
      pose.cotE = k;
    } else {
      pose.omD = o - tr;
      pose.cotD = k;
    }
  }
  pose.abE = pose.abD = 0.2;
  pose.gE = pose.gD = 0.14;
  pose.maoE = pose.maoD = -0.1;
  if (giroP !== null) {
    // pedal
    const L = 0.17;
    const cy = 0.3 - Y - 0.95 + 0.075;
    const cz = -0.09 - Z;
    pose.abre = 0.05;
    pose.lado = cos(giroP) * 0.012;
    pose.quadZ += cos(giroP) * 0.035 * (0.4 + forca);
    for (const s of [1, -1]) {
      const [c, j] = alcanca(cy + cos(giroP) * L * s, cz + sin(giroP) * L * s - 0.05);
      const pe = lim(0.12 - (c + j), -0.5, 0.6);
      if (s > 0) {
        pose.cxE = c;
        pose.jlE = j;
        pose.peE = pe;
      } else {
        pose.cxD = c;
        pose.jlD = j;
        pose.peD = pe;
      }
    }
  } else {
    const [c, j] = alcanca(m.pedal.y + 0.06 - Y - 0.95, m.pedal.z - Z - 0.06);
    pose.cxE = pose.cxD = c;
    pose.jlE = pose.jlD = j;
    pose.abre = m.abre ?? 0.2;
    pose.peE = pose.peD = lim(-0.12 - (c + j), -0.4, 0.4);
  }
  return pose;
}
/** Sentado num barco. b = { y, z, pe: [y, z], volante: [y, z] } na medida do casco; sem volante, vai de passageiro olhando a paisagem. */
export function noBanco(b, { dir = 0, roll = 0, t = 0, fala = false } = {}) {
  medido();
  const guia = !!b.volante;
  const tr = (guia ? 0.1 : -0.1) + sin(t * 1.3) * 0.012;
  const q = tr * 0.38;
  const [c, j] = alcanca((b.pe?.[0] ?? 0.21) + 0.075 - b.y - 0.95, (b.pe?.[1] ?? b.z + 0.5) - b.z - 0.04);
  const e = sin(t * 0.41);
  const g = sin(t * 2.7);
  pose.quadX = q;
  pose.tronco = tr - q;
  pose.cxE = pose.cxD = c;
  pose.jlE = pose.jlD = j;
  pose.abre = guia ? 0.13 : 0.17;
  pose.peE = pose.peD = lim(-(c + j), -0.5, 0.5);
  pose.quadZ = -roll * 0.35;
  pose.cabZ = -roll * 0.3;
  if (guia) {
    const [sy, sz] = ombro(tr, q);
    const [vy, vz] = b.volante;
    pose.punho = true;
    for (const s of [1, -1]) {
      const [o, k] = pega(vy + s * dir * 0.13 - b.y - sy, vz - b.z - sz, 0);
      if (s > 0) {
        pose.omE = o - tr;
        pose.cotE = k;
      } else {
        pose.omD = o - tr;
        pose.cotD = k;
      }
    }
    pose.abE = pose.abD = 0.1;
    pose.gE = pose.gD = 0.3;
    pose.cabY = lim(-dir * 0.5, -0.5, 0.5);
    if (fala) {
      pose.omE = -0.5 - 0.5 * max(0, g);
      pose.cotE = -1.25 + g * 0.3;
      pose.gE = -0.1;
      pose.abE = 0.45;
      pose.cabY = 0.55;
      pose.boca = max(0, sin(t * 11) * 0.3 + sin(t * 17.3) * 0.22);
    } // conta história com uma mão no volante e a outra no ar
  } else {
    pose.omE = -0.3;
    pose.cotE = -0.95;
    pose.gE = 0.35;
    pose.abE = 0.2;
    pose.omD = -0.36 - 0.05 * e;
    pose.cotD = -0.88;
    pose.gD = 0.4;
    pose.abD = 0.18;
    pose.cabY = e * 0.75;
    pose.cabX = -0.05 + 0.06 * sin(t * 0.29);
  }
  return pose;
}
/** Sai da cama: k de 0 (deitado) a 1 (sentado na beirada). A raiz é quem deita. */
const outra = {};
/** Passa de uma pose para outra: a e b são funções que montam a pose; k vai de 0 (a) a 1 (b). */
export function mescla(a, b, k) {
  if (k <= 0) return a();
  if (k >= 1) return b();
  a();
  pose.peE ??= -(pose.cxE + pose.jlE);
  pose.peD ??= -(pose.cxD + pose.jlD);
  Object.assign(outra, pose);
  b();
  pose.peE ??= -(pose.cxE + pose.jlE);
  pose.peD ??= -(pose.cxD + pose.jlD);
  for (const c in pose) if (typeof pose[c] === 'number') pose[c] = mist(outra[c], pose[c], k);
  return pose;
}
/** Sentado na beira da cama, cotovelo no joelho, mão esfregando a cara. */
export function sonolento(t = 0) {
  medido();
  const s = sin(t * 1.3);
  const e = sin(t * 7) * 0.05;
  pose.cxE = -1.22;
  pose.cxD = -1.3;
  pose.jlE = 1.02;
  pose.jlD = 1.12;
  pose.abre = 0.17;
  pose.quadX = 0.12;
  pose.tronco = 0.42 + s * 0.02;
  pose.cabX = 0.3 + e * 0.4;
  pose.cabY = e;
  pose.omD = -1.28 + e;
  pose.cotD = -2.28;
  pose.gD = 0.78;
  pose.abD = 0.06;
  pose.omE = -0.58;
  pose.cotE = -0.92;
  pose.gE = 0.35;
  pose.abE = 0.14;
  pose.desce = 0.29;
  pose.olhos = 0.35;
  return pose;
}
/** Levanta o tronco e joga as pernas para fora da cama. */
export function acordando(k, t = 0) {
  const s = sv(k / 0.5); // primeiro senta com as pernas em cima do colchão; só dobra o joelho depois que virou para fora
  return mescla(
    () => {
      dormindo(t);
      pose.cxE = mist(pose.cxE, -1.53, s);
      pose.cxD = mist(pose.cxD, -1.53, s);
      pose.jlE *= 1 - s;
      pose.tronco += 0.2 * s;
      pose.desce = 0;
      return pose;
    },
    () => sonolento(t),
    sv((k - 0.64) / 0.36),
  );
}
/** Comendo ou bebendo em pé. */
export function comendo(t) {
  andando(0, 0, t);
  const k = max(0, sin(t * 2.2));
  pose.omD = -0.55 - 0.75 * k;
  pose.cotD = -1.45 - 0.75 * k;
  pose.gD = 0.75;
  pose.abD = 0.12;
  pose.omE = -0.35;
  pose.cotE = -1.2;
  pose.gE = 0.7;
  pose.boca = max(0, sin(t * 9)) * 0.35;
  pose.cabX = 0.1 * k;
  pose.cabY = 0;
  return pose;
}
export function perdido(t) {
  andando(0, 0, t);
  pose.omE = pose.omD = -1.15;
  pose.cotE = pose.cotD = -2.15;
  pose.gE = pose.gD = 0.7;
  pose.abE = pose.abD = 0.25;
  pose.cabX = 0.38;
  pose.tronco = 0.16;
  return pose;
}

// ---------------------------------------------------------------- à toa: o que o corpo faz sozinho quando a gente está parado
const vai = (n, v, k) => {
  pose[n] += (v - pose[n]) * k;
};
/** Leva um braço (l: 0 = esquerdo, 1 = direito) até uma posição A = [ombro, abre, torce, cotovelo, gira o punho, dobra o punho, quanto abre no caminho]. A torção chega por último e o braço abre no meio, para a mão não passar por dentro do corpo. */
const braco = (l, A, k) => {
  const q = k * k;
  const v = A[6] ? A[6] * sin(PI * k) : 0;
  if (l) {
    vai('omD', A[0], k);
    vai('abD', A[1], k);
    pose.abD += v;
    vai('gD', A[2], q);
    vai('cotD', A[3], k);
    vai('tD', A[4], q);
    vai('dD', A[5], k);
    vai('folgaD', 0, k);
  } else {
    vai('omE', A[0], k);
    vai('abE', A[1], k);
    pose.abE += v;
    vai('gE', A[2], q);
    vai('cotE', A[3], k);
    vai('tE', A[4], q);
    vai('dE', A[5], k);
    vai('folgaE', 0, k);
  }
};
/** Mexida da mão que já está no lugar: ombro, abertura, cotovelo e punho. */
const mexe = (l, om, ab, cot, d) => {
  if (l) {
    pose.omD += om;
    pose.abD += ab;
    pose.cotD += cot;
    pose.dD += d;
  } else {
    pose.omE += om;
    pose.abE += ab;
    pose.cotE += cot;
    pose.dE += d;
  }
};
// posições em que a mão encosta de verdade no alvo, achadas por conta (erro de 1 a 3 mm) com a mão fora do corpo
const MAO = {
  cabeca: [-2.43, 0.6, 0.78, -1.57, -0.98, 0.47, 0],
  nuca: [-2.7, 0.59, 0.61, -2.2, -0.21, 0.53, 0],
  queixo: [-0.69, 0.22, 0.64, -2.37, -1.02, -0.24, 0.1],
  nariz: [-1.06, 0.22, 0.59, -2.21, -0.82, -0.39, 0],
  boca: [-1.23, 0.03, 0.73, -1.94, -1.32, -0.14, 0.1],
  calor: [-0.19, 0.63, 0.66, -2.02, -0.71, 0.39, 0],
  relogio: [-0.58, 0.18, 0.95, -1.47, 0.8, 0.18, 0],
  palma: [-0.13, 0.22, 0.61, -1.19, -1.42, 0.53, 0.1],
  cruzaB: [-0.73, 0.13, 1.46, -1.41, -0.74, 0.09, 0.1],
  cruzaC: [-0.82, 0.09, 1.39, -1.56, -0.72, -0.04, 0.1],
  atras: [0.62, 0.35, 1.16, -1.32, 0.45, 0.1, 0.95],
  lombar: [0.95, 0.69, 1.0, -1.8, -1.5, -0.52, 0.8],
  cintura: [0.94, 0.55, 0.24, -1.89, 0.08, -0.56, 0.5],
  bolso: [0.21, 0.72, 1.07, -1.21, -0.94, -0.4, 0],
};
/** Cada gesto: [quanto dura, o que faz]. k = peso (entra e sai macio), u = segundos desde o começo, l = lado, m = +1 no braço direito, −1 no esquerdo. */
const GESTOS = {
  olha: [
    4.8,
    (k, u, l, m) => {
      const a = sv(u / 0.55) - sv((u - 1.8) / 0.7);
      const b = sv((u - 2.1) / 0.7) - sv((u - 4) / 0.6);
      const v = (a * 0.95 - b * 0.8) * m;
      vai('cabY', v, k);
      vai('giro', v * 0.28, k);
      vai('cabX', -0.03 + 0.05 * b, k);
      pose.quadY += v * 0.07 * k;
    },
  ],
  cabeca: [
    3.4,
    (k, u, l, m) => {
      const r = sin(u * 19) * sv((u - 0.5) / 0.2) * k;
      braco(l, MAO.cabeca, k);
      mexe(l, 0, 0, r * 0.05, r * 0.2);
      vai('cabX', 0.14, k);
      vai('cabY', 0.14 * m, k);
      vai('cabZ', 0.1 * m, k);
    },
  ],
  nuca: [
    3.6,
    (k, u, l, m) => {
      const r = sin(u * 7.5) * sv((u - 0.6) / 0.3) * k;
      braco(l, MAO.nuca, k);
      mexe(l, r * 0.03, 0, r * 0.05, r * 0.1);
      vai('cabX', 0.24, k);
      vai('cabY', 0.2 * m, k);
      vai('cabZ', 0, k);
    },
  ],
  queixo: [
    5.0,
    (k, u, l, m) => {
      const r = sin(u * 5.5) * 0.02 * k;
      braco(l, MAO.queixo, k);
      mexe(l, 0, 0, r, r * 3);
      braco(1 - l, MAO.cruzaB, k);
      vai('cabX', 0.06, k);
      vai('cabY', sin(u * 0.9) * 0.12, k);
      vai('cabZ', 0.06 * m, k);
    },
  ],
  nariz: [
    2.0,
    (k, u, l, m) => {
      const r = sin(u * 17) * sv((u - 0.35) / 0.15) * k;
      braco(l, MAO.nariz, k);
      mexe(l, 0, r * 0.03, 0, 0);
      vai('cabX', 0.08, k);
      vai('cabY', -0.08 * m, k);
      vai('cabZ', 0, k);
    },
  ],
  boceja: [
    3.6,
    (k, u, l) => {
      const q = sv((u - 0.4) / 0.6) * (1 - sv((u - 2.6) / 0.6));
      braco(l, MAO.boca, k);
      vai('cabX', -0.16 * q, k);
      vai('cabY', 0, k);
      vai('cabZ', 0, k);
      vai('tronco', -0.07 * q, k);
      vai('boca', 0.85 * q, k);
      if (q > 0.5) pose.olhos = 0;
    },
  ],
  calor: [
    4.0,
    (k, u, l, m) => {
      const r = sin(u * 15) * sv((u - 0.5) / 0.2) * (1 - sv((u - 3.2) / 0.3)) * k;
      braco(l, MAO.calor, k);
      mexe(l, r * 0.035, 0, r * 0.05, 0);
      vai('cabX', -0.05, k);
      vai('cabY', -0.5 * m * sv((u - 0.8) / 0.6), k);
      vai('boca', 0.28, k);
    },
  ],
  relogio: [
    3.2,
    (k, u) => {
      braco(0, MAO.relogio, k);
      vai('cabX', 0.4, k);
      vai('cabZ', 0, k);
      vai('cabY', 0.1, k);
      pose.cabY += sin(u * 9) * 0.1 * sv((u - 2) / 0.4) * k;
    },
  ],
  cintura: [
    5.6,
    (k, u) => {
      braco(0, MAO.cintura, k);
      braco(1, MAO.cintura, k);
      vai('tronco', -0.02, k);
      vai('cabY', sin(u * 1.1) * 0.55, k);
      pose.quadZ += sin(u * 0.8) * 0.03 * k;
    },
  ],
  mao: [
    5.0,
    (k, u, l, m) => {
      braco(l, MAO.cintura, k);
      vai('cabY', -0.35 * m + sin(u * 0.9) * 0.3, k);
      vai('quadZ', 0.05 * m, k);
      vai('lado', 0.02 * m, k);
    },
  ],
  bracos: [
    4.4,
    (k, u) => {
      const s = sin((u - 0.2) * 3.2);
      const f = max(0, s);
      const a = max(0, -s);
      braco(0, [0.05 - 0.85 * f + 0.6 * a, 0.12 + 0.1 * a, 0.2 + 0.25 * f, -0.2 - 0.5 * f - 0.1 * a, 0, 0.1], k);
      braco(1, [0.05 - 0.8 * f + 0.62 * a, 0.12 + 0.1 * a, 0.2 + 0.2 * f, -0.2 - 0.45 * f - 0.1 * a, 0, 0.1], k);
      pose.tronco += (0.05 * f - 0.05 * a) * k;
      vai('cabY', sin(u * 0.8) * 0.4, k);
    },
  ],
  lombar: [
    4.6,
    (k, u) => {
      const q = sv((u - 0.6) / 0.7) * (1 - sv((u - 3.3) / 0.6));
      braco(0, MAO.lombar, k);
      braco(1, MAO.lombar, k);
      vai('tronco', -0.2 * q, k);
      vai('cabX', -0.22 * q, k);
      vai('cabY', 0, k);
      vai('giro', sin((u - 1) * 2.2) * 0.12 * q, k);
    },
  ],
  pescoco: [
    3.8,
    (k, u) => {
      vai('cabZ', sin(u * 1.65) * 0.42, k);
      vai('cabY', 0, k);
      vai('cabX', 0.05, k);
      mexe(0, 0.08 * k, 0.05 * k, 0, 0);
      mexe(1, 0.08 * k, 0.05 * k, 0, 0);
    },
  ],
  cruza: [
    6.0,
    (k, u, l) => {
      braco(l, MAO.cruzaC, k);
      braco(1 - l, MAO.cruzaB, k);
      vai('cabY', sin(u * 0.9) * 0.5, k);
    },
  ],
  atras: [
    6.0,
    (k, u) => {
      braco(0, MAO.atras, k);
      braco(1, MAO.atras, k);
      vai('cabY', sin(u * 0.8) * 0.45, k);
      vai('tronco', -0.03, k);
    },
  ],
  bolso: [
    5.4,
    (k, u, l) => {
      braco(l, MAO.bolso, k);
      vai('cabY', sin(u + 1) * 0.6, k);
    },
  ],
  palma: [
    3.4,
    (k, u, l, m) => {
      braco(l, MAO.palma, k);
      mexe(l, 0, 0, 0, sin(u * 3) * 0.12 * k);
      vai('cabX', 0.42, k);
      vai('cabY', -0.14 * m, k);
      vai('cabZ', 0, k);
    },
  ],
  chuta: [
    2.6,
    (k, u, l, m) => {
      const s = sin((u - 0.5) * 7) * sv((u - 0.5) / 0.2) * (1 - sv((u - 1.8) / 0.3));
      const c = (0.16 + 0.2 * s) * k;
      const j = (0.34 - 0.24 * s) * k;
      if (l) {
        pose.cxD -= c;
        pose.jlD += j;
        pose.peD = -(pose.cxD + pose.jlD) + 0.3 * k;
      } else {
        pose.cxE -= c;
        pose.jlE += j;
        pose.peE = -(pose.cxE + pose.jlE) + 0.3 * k;
      }
      vai('cabX', 0.4, k);
      vai('cabY', -0.15 * m, k);
    },
  ],
};
const LISTAS = {
  solto: [
    'olha',
    'cabeca',
    'bracos',
    'olha',
    'cintura',
    'nuca',
    'calor',
    'cruza',
    'olha',
    'nariz',
    'pescoco',
    'bolso',
    'boceja',
    'chuta',
    'olha',
    'queixo',
    'lombar',
    'palma',
    'mao',
    'atras',
  ],
  perto: ['nariz', 'mao', 'queixo', 'cruza', 'nuca', 'bolso', 'atras', 'cabeca'],
  espera: ['olha', 'relogio', 'bracos', 'olha', 'cintura', 'pescoco', 'chuta', 'cruza', 'calor', 'boceja'],
  senta: ['olha', 'nariz', 'cabeca', 'olha', 'nuca', 'boceja', 'palma'],
};
const TEMPO = 6.8;
const dado = (n, s) => {
  const v = sin(n * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const qual = (n, s, t) => Math.floor(dado(n, s) * t);
/** Soma um gesto na pose que já está pronta. t: há quanto tempo está parado; sem: número da pessoa (cada uma tem o seu ritmo); peso: 0 desliga. */
export function aToa(t, sem = 0, peso = 1, lista = 'solto') {
  if (peso < 0.01 || t < 0) return pose;
  const L = LISTAS[lista];
  const n = Math.floor(t / TEMPO);
  const v = t - n * TEMPO - 0.3 - dado(n, sem + 3) * 0.5;
  let i = qual(n, sem, L.length);
  if (n && L[i] === L[qual(n - 1, sem, L.length)]) i = (i + 1) % L.length;
  const G = GESTOS[L[i]];
  const dur = G[0];
  if (v <= 0 || v >= dur) return pose;
  const l = dado(n, sem + 9) > 0.35 ? 1 : 0;
  G[1](sv(v / 0.6) * (1 - sv((v - dur + 0.6) / 0.6)) * peso, v, l, l ? 1 : -1);
  return pose;
}
/** Troca de pose sem estalo para quem não é o jogador: guarda a última pose de cada um (o) e mistura com a nova quando a chave muda. */
export function emenda(o, p, chave, dt, tempo = 0.3) {
  o.ultima ??= copia(NEUTRA, {});
  if (chave !== o.chave) {
    if (o.chave !== undefined && dt > 0) {
      o.velha = Object.assign(o.velha ?? {}, o.ultima);
      o.mist = 1;
    }
    o.chave = chave;
  }
  if (o.mist > 0) {
    puxa(o.velha, sv(o.mist));
    o.mist -= dt / tempo;
  }
  copia(p, o.ultima);
  return p;
}
/** Um gesto só, pelo nome (bancada, testes e cenas). */
export function gesto(nome, u, l = 1, k = 1) {
  const G = GESTOS[nome];
  G[1](sv(u / 0.6) * (1 - sv((u - G[0] + 0.6) / 0.6)) * k, u, l, l ? 1 : -1);
  return pose;
}
export const NOMES_GESTO = Object.keys(GESTOS);
export const duraGesto = (n) => GESTOS[n][0];
