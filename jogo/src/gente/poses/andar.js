// Em pé: parado, andando, trotando e correndo, com o pé pisando certo no degrau.
import { alcanca, mede, perna, sola, O, P } from '../passo.js';
import { pose, limpa, NEUTRA, VOLTA, mist, lim, assenta, MISTURA } from './base.js';

const { sin, cos, max, min, abs, sqrt } = Math;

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
