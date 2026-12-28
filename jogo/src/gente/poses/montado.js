// Em cima da moto e da bicicleta, na garupa, no volante e no banco; e o gesto de subir e de entrar.
import { alcanca } from '../passo.js';
import { pose, medido, pega, lim, sv, mescla } from './base.js';
import { andando } from './andar.js';

const { sin, cos, max, PI } = Math;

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

/** Ombro (y, z) medido do pé da pose, com o tronco inclinado tr e a bacia q: quadril, cintura e peito giram um depois do outro. */
const OMBRO = [0, 0];
const ombro = (tr, q) => {
  const a = q + (tr - q) * 0.45;
  OMBRO[0] = 0.95 + cos(q) * 0.11 + cos(a) * 0.13 + cos(tr) * 0.23;
  OMBRO[1] = sin(q) * 0.11 + sin(a) * 0.13 + sin(tr) * 0.23 - 0.01;
  return OMBRO;
};
/** Em cima de moto ou bicicleta, mão na manopla e pé no lugar. m = modelo (veiculos/modelos.js); e = { esterco, grau, roll, forca, giroP }. */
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
