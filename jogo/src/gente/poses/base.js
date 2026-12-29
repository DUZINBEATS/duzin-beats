// A pose: os números de cada junta, e as ferramentas que misturam uma pose com outra.
// Toda função de pose preenche o MESMO objeto e devolve ele: nada de lixo de memória a cada quadro.
import { sola } from '../passo.js';
import { SK } from '../esqueleto.js';

const { sin, cos, max, min, PI, hypot, atan2, acos, asin } = Math;

export const VOLTA = PI * 2;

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
  encostaE: 0, // 1 = a mão tem que tocar o corpo (ver encosto.js)
  encostaD: 0,
  inteiro: 0, // inteiro: 1 = altura do molde (banco, cama, muro e parede foram medidos nela); folga: quanto quem é mais largo abre o braço para não encostar no corpo
};
export const pose = { ...NEUTRA };
export const limpa = () => Object.assign(pose, NEUTRA);
export const medido = () => {
  limpa();
  pose.inteiro = 1;
};
export const mist = (a, b, t) => a + (b - a) * t;
export const lim = (v, a, b) => max(a, min(b, v));

export const assenta = (extra = 0) => {
  const wE = pose.peE === undefined ? 0 : pose.cxE + pose.jlE + pose.peE;
  const wD = pose.peD === undefined ? 0 : pose.cxD + pose.jlD + pose.peD;
  pose.desce = 0.95 + min(sola(pose.cxE, pose.jlE, wE), sola(pose.cxD, pose.jlD, wD)) - extra;
};
export const MISTURA = Object.keys(NEUTRA).filter(
  (n) => n !== 'punho' && n !== 'celular' && n !== 'copo' && n !== 'olhos' && n !== 'boca',
);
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

/**
 * Perna até um lugar exato: põe o tornozelo a (dx para fora, dy para cima, dz para a frente) da junta da coxa.
 * q: 0 esquerda, 1 direita; sola: inclinação do pé no mundo (0 = chapado no chão, - = ponta para cima).
 */
export function perna(q, dx, dy, dz, sola = 0) {
  const a = SK.coxa;
  const b = SK.canela;
  const R = hypot(dx, dy, dz) || 1e-3;
  const d = lim(R, 0.24, a + b - 0.004);
  const jl = PI - acos(lim((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const reto = a + b * cos(jl);
  const l = asin(lim((dx * d) / R / reto, -0.95, 0.95));
  let cx = atan2(dz, dy) - atan2(-b * sin(jl), -cos(l) * reto);
  if (cx > 0.9) cx -= VOLTA;
  pose[q ? 'cxD' : 'cxE'] = cx;
  pose[q ? 'jlD' : 'jlE'] = jl;
  pose[q ? 'lD' : 'lE'] = l - pose.abre;
  pose[q ? 'peD' : 'peE'] = sola - cx - jl;
}
/** Braço até um ponto (y, z) medido do ombro, cotovelo para fora e para baixo. */
export function pega(dy, dz, tronco) {
  const a = 0.262;
  const b = 0.33;
  const d = min(a + b - 0.006, hypot(dy, dz));
  const base = atan2(dz, -dy);
  return [
    -(base - acos(lim((a * a + d * d - b * b) / (2 * a * d), -1, 1))) - tronco,
    -(PI - acos(lim((a * a + b * b - d * d) / (2 * a * b), -1, 1))),
  ];
}
/** O corpo inteiro saiu do lugar (caiu, rolou, nadou): quanto a raiz deita e desloca. Quem desenha soma isto. */
export const RAIZ = { inclina: 0, rola: 0, y: 0, z: 0 };
export const sv = (x) => {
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
