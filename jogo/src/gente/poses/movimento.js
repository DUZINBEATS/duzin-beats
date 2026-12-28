// Corpo em ação: pulo, queda, rolamento, muro, escalada e água.
import { pose, limpa, mist, lim, RAIZ, sv, gira, mescla, VOLTA, assenta } from './base.js';
import { andando } from './andar.js';

const { sin, cos, max, min, abs, PI } = Math;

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
