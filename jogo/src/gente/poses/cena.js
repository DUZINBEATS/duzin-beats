// Poses do dia a dia: conversa, copo, celular, dança, cama, balcão, rendição.
import { pose, medido, limpa, assenta, lim, sv, mist, mescla } from './base.js';
import { andando } from './andar.js';
import { braco, MAO } from './gestos.js';

const { sin, cos, max, min, abs, PI } = Math;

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
/** Recostado na espreguiçadeira: costas no encosto, pernas esticadas ou um joelho dobrado, um braço atrás da cabeça. */
export function tomandoSol(t, jeito = 0) {
  medido();
  const r = sin(t * 1.3) * 0.012;
  pose.desce = 0.53;
  pose.quadX = -0.46;
  pose.tronco = -0.42 + r;
  pose.cxE = -1.52;
  pose.cxD = -1.5;
  pose.jlE = 0.1;
  pose.jlD = 0.08;
  pose.abre = 0.07;
  pose.peE = pose.peD = 0.35;
  if (jeito % 3 === 1) {
    pose.cxE = -2.1;
    pose.jlE = 1.25;
    pose.peE = 0.1;
  }
  pose.omE = 0.12;
  pose.cotE = -0.72;
  pose.abE = 0.22;
  pose.gE = 0.5;
  if (jeito % 2) {
    pose.omD = -2.5;
    pose.cotD = -2.05;
    pose.abD = 0.55;
    pose.gD = 0.3;
  } else {
    pose.omD = 0.14;
    pose.cotD = -0.62;
    pose.abD = 0.2;
    pose.gD = 0.55;
  }
  pose.cabX = 0.05 + r;
  pose.cabY = 0.35 * sin(t * 0.23 + jeito);
  return pose;
}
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
/** Joinha para a câmera, a outra mão no bolso. */
export function joinha(t) {
  andando(0, 0, t);
  pose.omD = -1.18 + 0.02 * sin(t * 2);
  pose.abD = 0.16;
  pose.cotD = -0.92;
  pose.gD = 0.1;
  pose.tD = -0.2;
  pose.omE = 0.1;
  pose.abE = 0.34;
  pose.cotE = -0.62;
  pose.gE = 0.5;
  pose.cabZ = 0.08;
  pose.cabX = -0.06;
  pose.tronco = -0.04;
  pose.abre = 0.09;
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
