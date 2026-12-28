// Poses: ângulos de cada junta, em radianos. Quem transforma isso em ossos é atores/elenco.js.
// om = ombro (− é para a frente), ab = braço abrindo, cot = cotovelo (− dobra), cx = coxa (− é para a frente),
// jl = joelho (+ dobra), pe = tornozelo (sem valor: pé plano), g = braço torcendo para dentro.
const { sin, cos, max, min, abs, exp, PI, hypot, atan2, acos } = Math, VOLTA = PI * 2;

export const NEUTRA = {
  tronco: 0, giro: 0, quadX: 0, quadY: 0, quadZ: 0, lado: 0, desce: 0, cabX: 0, cabY: 0, cabZ: 0,
  omE: 0, omD: 0, abE: 0.09, abD: 0.09, gE: 0, gD: 0, cotE: -0.16, cotD: -0.16, maoE: 0, maoD: 0,
  cxE: 0, cxD: 0, abre: 0.03, jlE: 0, jlD: 0, peE: undefined, peD: undefined, boca: 0, punho: false, celular: false, copo: false, olhos: 1,
};
const pose = { ...NEUTRA };
const limpa = () => Object.assign(pose, NEUTRA);
const sobe = (f, c, w) => { let d = (((f - c) % VOLTA) + VOLTA) % VOLTA; if (d > PI) d -= VOLTA; return exp(-((d / w) ** 2)); };
const mist = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => max(a, min(b, v));

/** Quanto a fase anda por segundo nesta velocidade: é o que impede o pé de patinar. */
export const passada = (v) => (VOLTA * v) / (1 + 0.34 * v);

/** Sola mais baixa de uma perna, medida do quadril. */
function sola(cx, jl, pe) {
  const y = -0.432 * cos(cx) - 0.443 * cos(cx + jl), w = cx + jl + pe, c = cos(w), s = sin(w);
  return min(y - 0.075 * c + 0.055 * s, y - 0.075 * c - 0.125 * s, y - 0.06 * c - 0.195 * s);
}
const assenta = (extra = 0) => { const pE = pose.peE ?? -(pose.cxE + pose.jlE), pD = pose.peD ?? -(pose.cxD + pose.jlD); pose.desce = 0.95 + min(sola(pose.cxE, pose.jlE, pE), sola(pose.cxD, pose.jlD, pD)) - extra; };

export function andando(fase, vel, t = 0, op) {
  limpa(); const ginga = op?.ginga ?? 1, manco = op?.manco ?? 0;
  if (vel < 0.15) { // parado: respira, troca o peso de perna, olha em volta
    const s = sin(t * 1.7), k = sin(t * 0.23) > 0 ? 1 : -1, q = min(1, abs(sin(t * 0.23)) * 3.5) * k;
    pose.tronco = 0.015 + 0.012 * s; pose.quadZ = 0.035 * q; pose.lado = 0.018 * q; pose.quadY = 0.05 * q; pose.giro = -0.05 * q;
    pose.jlD = 0.05 + 0.16 * max(0, q); pose.cxD = -0.03 - 0.09 * max(0, q); pose.jlE = 0.05 + 0.16 * max(0, -q); pose.cxE = -0.03 - 0.09 * max(0, -q); pose.abre = 0.04;
    pose.omE = 0.05 + 0.025 * s; pose.omD = 0.03 - 0.02 * s; pose.abE = pose.abD = 0.11 + 0.008 * s; pose.cotE = -0.22; pose.cotD = -0.26; pose.gE = pose.gD = 0.25;
    pose.cabY = sin(t * 0.47) * 0.28 + sin(t * 0.19) * 0.16; pose.cabX = 0.02 * s; assenta(); return pose;
  }
  const r = lim((vel - 2.4) / 2.6, 0, 1), A = mist(lim(0.62 + vel * 0.3, 0.7, 1.32), 1.72, r), f = fase % VOLTA;
  for (let E = 1; E >= 0; E--) {
    const q = E ? f : f + PI, flex = (0.05 + 0.12 * r + 0.4 * cos(q) - 0.055 * cos(2 * q)) * A * (E ? 1 : 1 - manco * 0.5);
    const jl = 0.07 + mist(0.17, 0.42, r) * sobe(q, 0.75, 0.55) + mist(1.0, 1.62, r) * sobe(q, mist(4.5, 4.35, r), 0.98) + 0.1 * r, cx = -flex - jl * 0.12 * r;
    const mundo = -mist(0.3, 0.1, r) * sobe(q, 0, 0.42) + mist(0.86, 1.05, r) * sobe(q, mist(3.72, 3.3, r), 0.66), pe = lim(mundo - (cx + jl), -0.6, 0.85);
    const om = (mist(0.34, 0.78, r) * cos(q) - 0.04) * min(1.15, A), cot = -mist(0.24, 1.5, r) - mist(0.2, 0.25, r) * max(0, -cos(q));
    if (E) { pose.cxE = cx; pose.jlE = jl; pose.peE = pe; pose.omE = om; pose.cotE = cot; } else { pose.cxD = cx; pose.jlD = jl; pose.peD = pe; pose.omD = om; pose.cotD = cot; }
  }
  const c = cos(f), s = sin(f);
  pose.quadY = -0.11 * c * A; pose.giro = 0.23 * c * (0.8 + 0.3 * r) * ginga; pose.quadZ = 0.05 * s * ginga; pose.lado = 0.022 * s * (1 - 0.6 * r);
  pose.tronco = mist(0.035, 0.2, r); pose.abE = pose.abD = mist(0.1, 0.16, r); pose.gE = pose.gD = mist(0.22, 0.5, r); pose.abre = 0.025; pose.punho = r > 0.4;
  pose.cabY = -pose.giro * 0.6; pose.cabX = 0.015 * cos(2 * f); pose.cabZ = -pose.quadZ * 0.4;
  assenta(r * 0.055 * max(0, cos(2 * f - 0.5 + PI)));
  return pose;
}

/** Ângulos de coxa e joelho para o tornozelo chegar em (y, z) a partir do quadril. */
function alcanca(dy, dz) {
  const a = 0.432, b = 0.443, d = min(a + b - 0.004, hypot(dy, dz)), base = atan2(dz, -dy);
  return [-(base + acos(lim((a * a + d * d - b * b) / (2 * a * d), -1, 1))), PI - acos(lim((a * a + b * b - d * d) / (2 * a * b), -1, 1))];
}
/** Braço até um ponto (y, z) medido do ombro, cotovelo para fora e para baixo. */
function pega(dy, dz, tronco) {
  const a = 0.262, b = 0.33, d = min(a + b - 0.006, hypot(dy, dz)), base = atan2(dz, -dy);
  return [-(base - acos(lim((a * a + d * d - b * b) / (2 * a * d), -1, 1))) - tronco, -(PI - acos(lim((a * a + b * b - d * d) / (2 * a * b), -1, 1)))];
}

export function pilotando(dir, grau = 0) {
  limpa(); pose.punho = true;
  const tr = 0.3 - grau * 0.32; pose.quadX = tr * 0.35; pose.tronco = tr * 0.65;
  const [c, j] = alcanca(-0.5, 0.3); pose.cxE = pose.cxD = c; pose.jlE = pose.jlD = j; pose.abre = 0.2; pose.peE = pose.peD = -0.18;
  const [o, k] = pega(-0.27, 0.47, 0); pose.omE = o - tr + dir * 0.16 - grau * 0.1; pose.omD = o - tr - dir * 0.16 - grau * 0.1; pose.cotE = k + dir * 0.18 + grau * 0.2; pose.cotD = k - dir * 0.18 + grau * 0.2;
  pose.abE = pose.abD = 0.24; pose.gE = pose.gD = 0.1; pose.cabX = -0.02 - tr * 0.15; pose.cabY = -dir * 0.35;
  return pose;
}
/** giro = ângulo do pedivela. Os pés acompanham o pedal de verdade. */
export function pedalando(dir, grau = 0, giro = 0, forca = 0) {
  limpa(); pose.punho = true; const L = 0.17, cy = 0.3 + 0.045 - 0.95 + 0.075 - 0.045, cz = 0.18;
  for (const s of [1, -1]) { const [c, j] = alcanca(cy + cos(giro) * L * s, cz + sin(giro) * L * s - 0.05); if (s > 0) { pose.cxE = c; pose.jlE = j; pose.peE = lim(0.12 - (c + j), -0.5, 0.6); } else { pose.cxD = c; pose.jlD = j; pose.peD = lim(0.12 - (c + j), -0.5, 0.6); } }
  const tr = 0.42 + forca * 0.08 - grau * 0.4; pose.abre = 0.07; pose.quadX = tr * 0.4; pose.tronco = tr * 0.6; pose.quadZ = cos(giro) * 0.04 * (0.4 + forca); pose.lado = cos(giro) * 0.012;
  const [o, k] = pega(-0.3, 0.42, 0); pose.omE = o - tr + dir * 0.16 - grau * 0.1; pose.omD = o - tr - dir * 0.16 - grau * 0.1; pose.abE = pose.abD = 0.2; pose.cotE = k + dir * 0.12 + grau * 0.2; pose.cotD = k - dir * 0.12 + grau * 0.2;
  pose.cabX = -0.03 + sin(giro * 2) * 0.02 * forca; pose.cabY = -dir * 0.3;
  return pose;
}
/** Ao volante, visto pela janela. */
export function dirigindo(dir = 0) {
  limpa(); pose.punho = true; pose.quadX = -0.22; pose.tronco = 0.04; pose.cxE = pose.cxD = -1.36; pose.jlE = pose.jlD = 1.0; pose.abre = 0.1; pose.desce = 0;
  const [o, k] = pega(-0.16, 0.42, 0); pose.omE = o + 0.2 + dir * 0.25; pose.omD = o + 0.2 - dir * 0.25; pose.cotE = k; pose.cotD = k; pose.abE = pose.abD = 0.1; pose.gE = pose.gD = 0.2; pose.cabY = -dir * 0.35; pose.cabX = 0.05;
  return pose;
}
export function garupa() { limpa(); const [c, j] = alcanca(-0.46, 0.3); pose.cxE = pose.cxD = c; pose.jlE = pose.jlD = j; pose.abre = 0.26; pose.tronco = 0.1; pose.omE = pose.omD = -0.75; pose.cotE = pose.cotD = -0.75; pose.gE = pose.gD = 0.7; pose.abE = pose.abD = 0.12; return pose; }

/** Deitado de lado no papelão ou na rede. */
export function deitado(t = 0) { limpa(); pose.cxE = -0.75; pose.jlE = 1.05; pose.cxD = -0.35; pose.jlD = 0.7; pose.peE = pose.peD = 0.4; pose.omE = -0.9; pose.cotE = -1.6; pose.omD = -1.2; pose.cotD = -1.9; pose.tronco = 0.1 + sin(t * 1.4) * 0.015; pose.cabX = 0.12; return pose; }
/** Barriga para cima, na cama. Sai deitando a raiz inteira para trás. */
export function dormindo(t = 0) { limpa(); pose.tronco = sin(t * 1.1) * 0.012; pose.omE = -0.35; pose.cotE = -1.35; pose.gE = 1.1; pose.abE = 0.35; pose.omD = 0.05; pose.abD = 0.32; pose.cotD = -0.2; pose.cxE = -0.12; pose.jlE = 0.25; pose.peE = pose.peD = 0.35; pose.abre = 0.1; pose.cabY = 0.3; pose.cabX = 0.12; return pose; }
export function dancando(t, jeito = 0) {
  limpa(); const w = t * (jeito % 2 ? 5.6 : 4.8), s = sin(w), c = cos(w), k = abs(s);
  pose.cxE = -0.18 - max(0, s) * 0.42; pose.jlE = 0.32 + max(0, s) * 0.62; pose.cxD = -0.18 - max(0, -s) * 0.42; pose.jlD = 0.32 + max(0, -s) * 0.62; pose.quadZ = -s * 0.13; pose.lado = -s * 0.05; pose.quadY = c * 0.16; pose.giro = -c * 0.24;
  pose.omE = -0.85 + s * 0.4; pose.omD = -0.85 - s * 0.4; pose.cotE = -1.35 + c * 0.2; pose.cotD = -1.35 - c * 0.2; pose.abE = pose.abD = 0.38; pose.gE = pose.gD = 0.5; pose.punho = jeito % 3 === 0;
  if (jeito % 3 === 2) { pose.omE = -2.5 + s * 0.2; pose.cotE = -0.6; pose.abE = 0.45; }
  pose.tronco = 0.08 + k * 0.05; pose.cabY = s * 0.2; pose.cabZ = s * 0.08; assenta(); return pose;
}
export function maosAoAlto(t = 0) { limpa(); pose.omE = pose.omD = -2.75 + sin(t * 9) * 0.02; pose.cotE = pose.cotD = -0.55; pose.abE = pose.abD = 0.42; pose.abre = 0.1; pose.cabX = 0.05; return pose; }
export function sentado(t = 0) {
  limpa(); const s = sin(t * 1.6); pose.cxE = -1.46; pose.cxD = -1.52; pose.jlE = 1.42; pose.jlD = 1.5; pose.abre = 0.16; pose.quadX = -0.06; pose.tronco = 0.18 + s * 0.012; pose.omE = -0.62; pose.omD = -0.66; pose.cotE = pose.cotD = -0.78; pose.gE = pose.gD = 0.3; pose.abE = pose.abD = 0.16; pose.cabY = sin(t * 0.7) * 0.42; pose.cabX = 0.04; pose.desce = 0.45; return pose;
}
export function falando(t) {
  limpa(); const s = sin(t * 1.9), g = sin(t * 2.7), k = max(0, sin(t * 1.1)); pose.tronco = 0.03 + 0.02 * s; pose.quadZ = 0.03; pose.lado = 0.015; pose.jlD = 0.16; pose.cxD = -0.09; pose.jlE = 0.05; pose.cxE = -0.03; pose.abre = 0.07; pose.giro = 0.05 * s;
  pose.omD = -0.42 - 0.3 * k + g * 0.12; pose.cotD = -1.25 - g * 0.3; pose.gD = 0.55 - 0.7 * k; pose.abD = 0.16 + 0.1 * k; pose.maoD = g * 0.25; pose.omE = -0.12 + 0.2 * max(0, -s); pose.cotE = -0.5 - 0.5 * max(0, -s); pose.gE = 0.5;
  pose.cabX = sin(t * 3.4) * 0.05; pose.cabY = sin(t * 0.8) * 0.12; pose.cabZ = sin(t * 1.3) * 0.05; pose.boca = max(0, sin(t * 11) * 0.3 + sin(t * 17.3) * 0.22); assenta(); return pose;
}
export function ouvindo(t) { andando(0, 0, t); pose.cabY = 0; pose.cabX = 0.03 + max(0, sin(t * 0.9) - 0.7) * 0.5 * sin(t * 7); return pose; }
export function acenando(t) { andando(0, 0, t); pose.omD = -2.5; pose.abD = 0.35 + sin(t * 8) * 0.2; pose.cotD = -0.45; pose.gD = 0; pose.cabY = 0; return pose; }
/** Celular na mão, dedo correndo. */
export function noCelular(t) { andando(0, 0, t); pose.omD = -0.62; pose.cotD = -1.55; pose.gD = 0.45; pose.abD = 0.08; pose.maoD = 0.1; pose.omE = -0.5; pose.cotE = -1.62; pose.gE = 0.75; pose.abE = 0.1; pose.cabX = 0.42; pose.cabY = -0.05 + sin(t * 0.3) * 0.03; return pose; }
/** Celular erguido, tirando foto. */
export function fotografando(t) { andando(0, 0, t); pose.omE = pose.omD = -1.42; pose.cotE = pose.cotD = -0.62; pose.gE = pose.gD = 0.55; pose.abE = pose.abD = 0.02; pose.cabX = 0.02; pose.cabY = 0; return pose; }
export function caido(t) { limpa(); pose.omE = -2.2; pose.omD = 0.5; pose.abE = pose.abD = 0.7; pose.cxE = -0.5; pose.jlE = 0.9; pose.abre = 0.25; pose.cabY = sin(t * 3) * 0.2; pose.peE = pose.peD = 0.3; return pose; }
export function pulando(vy = 0) { limpa(); const s = lim(vy / 5, -1, 1); pose.cxE = -0.85 - 0.1 * s; pose.jlE = 1.15; pose.cxD = 0.22; pose.jlD = 0.62; pose.peE = pose.peD = 0.35; pose.omE = -0.5 - 0.7 * s; pose.omD = -0.8 - 0.5 * s; pose.abE = pose.abD = 0.55; pose.cotE = pose.cotD = -0.8; pose.tronco = 0.16; pose.punho = true; return pose; }
export function vendendo(t) { andando(0, 0, t); const s = sin(t * 1.3); pose.omE = -0.55 + s * 0.2; pose.cotE = -1.1; pose.gE = 0.5; if (s > 0.35) { pose.omD = -2.2; pose.abD = 0.32 + sin(t * 9) * 0.08; pose.cotD = -0.5; pose.gD = 0; } else { pose.omD = -0.5; pose.cotD = -1.15; pose.gD = 0.55; } pose.cabY = s * 0.5; pose.boca = s > 0.35 ? max(0, sin(t * 12)) * 0.8 : 0; return pose; }
/** De braços cruzados: segurança, porteiro, patrão. */
export function bracosCruzados(t) { andando(0, 0, t); pose.omE = -0.5; pose.cotE = -1.72; pose.gE = 1.12; pose.abE = 0.2; pose.omD = -0.42; pose.cotD = -1.66; pose.gD = 1.1; pose.abD = 0.22; pose.maoE = pose.maoD = 0.15; pose.punho = true; return pose; }
/** Agachado mexendo em alguma coisa (motor, caixa, ração do cachorro). */
export function agachado(t) { limpa(); pose.cxE = -1.75; pose.jlE = 2.05; pose.cxD = -1.1; pose.jlD = 2.2; pose.peD = 0.75; pose.abre = 0.12; pose.tronco = 0.45; pose.omE = -0.8 + sin(t * 5) * 0.08; pose.omD = -0.95 + sin(t * 6.1) * 0.1; pose.cotE = pose.cotD = -0.7; pose.gE = pose.gD = 0.3; pose.cabX = 0.3; assenta(); return pose; }
/** Soco e agarrão, para quem for preso ou reagir. k vai de 0 a 1. */
export function soco(k, lado = 1) { andando(0, 0, 0); const s = sin(min(1, k) * PI); pose.punho = true; pose.giro = -0.45 * s * lado; pose.tronco = 0.12 + 0.1 * s; pose.abre = 0.14; pose.omE = pose.omD = -0.75; pose.cotE = pose.cotD = -1.9; pose.gE = pose.gD = 0.45; if (lado > 0) { pose.omE = -0.75 - 0.72 * s; pose.cotE = -1.9 + 1.7 * s; } else { pose.omD = -0.75 - 0.72 * s; pose.cotD = -1.9 + 1.7 * s; } return pose; }
export const algemado = (t) => { andando(0, 0, t); pose.omE = pose.omD = 0.62; pose.cotE = pose.cotD = -0.75; pose.gE = pose.gD = 0.95; pose.abE = pose.abD = 0.02; pose.cabX = 0.32; return pose; };

/** Em cima de moto ou bicicleta, mão na manopla e pé no lugar. m = modelo (garagem.js); e = { esterco, grau, roll, forca, giroP }. */
export function montado(m, { esterco = 0, grau = 0, roll = 0, forca = 0, giroP = null, dir = 0 } = {}) {
  limpa(); pose.punho = true; const Y = m.piloto.y, Z = m.piloto.z, g = m.guidao, tr = (m.tronco ?? 0.3) + forca * 0.05 - grau * 0.3, q = tr * 0.38, t = tr - q; pose.quadX = q; pose.tronco = t;
  pose.quadZ = -roll * 0.12; pose.cabZ = -roll * 0.42; pose.cabY = lim(-dir * 0.42, -0.5, 0.5); pose.cabX = -0.03 - tr * 0.12 + grau * 0.25;
  // ombro no plano do lado: quadril, cintura e peito giram um depois do outro
  const a1 = q, a2 = q + t * 0.45, a3 = tr, sy = 0.95 + cos(a1) * 0.11 + cos(a2) * 0.13 + cos(a3) * 0.23, sz = sin(a1) * 0.11 + sin(a2) * 0.13 + sin(a3) * 0.23 - 0.01;
  for (const s of [1, -1]) {
    const [o, k] = pega(g.y - Y - sy, g.z - s * g.x * sin(esterco) - Z - sz, 0);
    if (s > 0) { pose.omE = o - tr; pose.cotE = k; } else { pose.omD = o - tr; pose.cotD = k; }
  }
  pose.abE = pose.abD = 0.2; pose.gE = pose.gD = 0.14; pose.maoE = pose.maoD = -0.1;
  if (giroP !== null) { // pedal
    const L = 0.17, cy = 0.3 - Y - 0.95 + 0.075, cz = -0.09 - Z; pose.abre = 0.05; pose.lado = cos(giroP) * 0.012; pose.quadZ += cos(giroP) * 0.035 * (0.4 + forca);
    for (const s of [1, -1]) { const [c, j] = alcanca(cy + cos(giroP) * L * s, cz + sin(giroP) * L * s - 0.05), pe = lim(0.12 - (c + j), -0.5, 0.6); if (s > 0) { pose.cxE = c; pose.jlE = j; pose.peE = pe; } else { pose.cxD = c; pose.jlD = j; pose.peD = pe; } }
  } else { const [c, j] = alcanca(m.pedal.y + 0.06 - Y - 0.95, m.pedal.z - Z - 0.06); pose.cxE = pose.cxD = c; pose.jlE = pose.jlD = j; pose.abre = 0.2; pose.peE = pose.peD = lim(-0.12 - (c + j), -0.4, 0.4); }
  return pose;
}
/** Sai da cama: k de 0 (deitado) a 1 (sentado na beirada). A raiz é quem deita. */
const outra = {};
/** Passa de uma pose para outra: a e b são funções que montam a pose; k vai de 0 (a) a 1 (b). */
export function mescla(a, b, k) {
  if (k <= 0) return a(); if (k >= 1) return b(); a(); pose.peE ??= -(pose.cxE + pose.jlE); pose.peD ??= -(pose.cxD + pose.jlD); Object.assign(outra, pose); b(); pose.peE ??= -(pose.cxE + pose.jlE); pose.peD ??= -(pose.cxD + pose.jlD);
  for (const c in pose) if (typeof pose[c] === 'number') pose[c] = mist(outra[c], pose[c], k); return pose;
}
/** Sentado na beira da cama, cotovelo no joelho, mão esfregando a cara. */
export function sonolento(t = 0) {
  limpa(); const s = sin(t * 1.3), e = sin(t * 7) * 0.05; pose.cxE = -1.22; pose.cxD = -1.3; pose.jlE = 1.02; pose.jlD = 1.12; pose.abre = 0.17; pose.quadX = 0.12; pose.tronco = 0.42 + s * 0.02; pose.cabX = 0.3 + e * 0.4; pose.cabY = e;
  pose.omD = -1.28 + e; pose.cotD = -2.28; pose.gD = 0.78; pose.abD = 0.06; pose.omE = -0.58; pose.cotE = -0.92; pose.gE = 0.35; pose.abE = 0.14; pose.desce = 0.29; pose.olhos = 0.35; return pose;
}
/** Levanta o tronco e joga as pernas para fora da cama. */
export function acordando(k, t = 0) {
  const sv = (x) => { x = lim(x, 0, 1); return x * x * (3 - 2 * x); }, s = sv(k / 0.5); // primeiro senta com as pernas em cima do colchão; só dobra o joelho depois que virou para fora
  return mescla(() => { dormindo(t); pose.cxE = mist(pose.cxE, -1.53, s); pose.cxD = mist(pose.cxD, -1.53, s); pose.jlE *= 1 - s; pose.tronco += 0.2 * s; pose.desce = 0; return pose; }, () => sonolento(t), sv((k - 0.64) / 0.36));
}
/** Comendo ou bebendo em pé. */
export function comendo(t) { andando(0, 0, t); const k = max(0, sin(t * 2.2)); pose.omD = -0.55 - 0.75 * k; pose.cotD = -1.45 - 0.75 * k; pose.gD = 0.75; pose.abD = 0.12; pose.omE = -0.35; pose.cotE = -1.2; pose.gE = 0.7; pose.boca = max(0, sin(t * 9)) * 0.35; pose.cabX = 0.1 * k; pose.cabY = 0; return pose; }
/** Subindo num muro: k de 0 a 1. */
export function escalando(k) { limpa(); const s = sin(min(1, k) * PI); pose.punho = true; pose.omE = -2.7 + 2.3 * k; pose.omD = -2.5 + 2.2 * k; pose.cotE = pose.cotD = -0.35 - 0.8 * s; pose.abE = pose.abD = 0.2; pose.cxE = -1.7 * s; pose.jlE = 1.8 * s; pose.cxD = -0.5 * s; pose.jlD = 1.2 * s; pose.tronco = 0.15 + 0.4 * s; pose.cabX = -0.15; return pose; }
export function perdido(t) { andando(0, 0, t); pose.omE = pose.omD = -1.15; pose.cotE = pose.cotD = -2.15; pose.gE = pose.gD = 0.7; pose.abE = pose.abD = 0.25; pose.cabX = 0.38; pose.tronco = 0.16; return pose; }
