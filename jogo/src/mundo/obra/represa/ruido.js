// Números e manchas sem repetição, sempre iguais no mesmo lugar.
import { limita } from '../pecas.js';

const { floor } = Math;

// ---------------------------------------------------------------- ruído
export const embaralha = (i, j, s) => {
  let k = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s, 1274126177);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
};
/** Ruído macio de 0 a 1. */
export const nuvem = (x, z, s) => {
  const i = floor(x);
  const j = floor(z);
  const f = x - i;
  const g = z - j;
  const a = f * f * (3 - 2 * f);
  const b = g * g * (3 - 2 * g);
  return (
    (embaralha(i, j, s) * (1 - a) + embaralha(i + 1, j, s) * a) * (1 - b) +
    (embaralha(i, j + 1, s) * (1 - a) + embaralha(i + 1, j + 1, s) * a) * b
  );
};
export const passo = (a, b, v) => {
  const t = limita((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
