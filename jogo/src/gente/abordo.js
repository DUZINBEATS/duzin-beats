// Entrar e sair de barco sem voar: do deque é um passo largo, da água ele nada até a popa e se puxa, na lancha ele anda
// pelo convés até o banco. O caminho é contado na medida do casco, então acompanha o balanço.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { limita, mistura, suave, amorteceAng } from '../nucleo/util.js';
import { agua, altura } from '../mundo/mapa/mapa.js';
import { livre, pisoSolido } from '../mundo/mapa/colisao.js';
import { REP } from '../mundo/mapa/represa.js';
import { mescla, gira } from './poses/base.js';
import { andando } from './poses/andar.js';
import { subindo, nadando, pulando } from './poses/movimento.js';
import { montado, montando, noBanco } from './poses/montado.js';

const V = new THREE.Vector3();
const I = new THREE.Matrix4();
const { sin, cos, abs, hypot, max, atan2, PI } = Math;
/** Onde o corpo vai: no jet, montado; na lancha, ao leme ou no banco que deram para ele. */
export const assento = (v, j) => j?.banco ?? (v.jet ? v.M.piloto : v.M.leme);
const chao = (x, z, y) => max(altura(x, z), pisoSolido(x, z, y));

/** Percorre trechos { t, x, y, z (no casco), jeito } e devolve onde ele está, para onde olha e com que gesto. */
function anima(j, v, de, L, senta, extra = {}) {
  let dur = 0;
  for (const s of L) {
    s.de = dur;
    dur += s.t;
  }
  const P = { x: 0, y: 0, z: 0 };
  const acha = (k) => {
    const t = k * dur;
    let i = 0;
    while (i < L.length - 1 && t >= L[i].de + L[i].t) i++;
    const s = L[i];
    return [s, limita((t - s.de) / s.t, 0, 1), i ? L[i - 1] : de];
  };
  return {
    t: 0,
    dur,
    mist: 0.12,
    veiculo: v,
    ...extra,
    move: (k, dt) => {
      const [s, , a] = acha(k);
      let r = v.yaw + (s.vira ?? 0);
      if (s.jeito !== 'senta' && hypot(s.x - a.x, s.z - a.z) > 0.25) r = v.yaw + atan2(s.x - a.x, s.z - a.z);
      j.yaw = amorteceAng(j.yaw, r, s.jeito === 'senta' ? 9 : 12, dt);
      if (s.jeito === 'nada' || s.jeito === 'anda') j.fase += dt * (s.jeito === 'nada' ? 4.6 : 5.2);
    },
    onde: (k) => {
      const [s, u, a] = acha(k);
      const q = s.jeito === 'nada' || s.jeito === 'anda' ? u : suave(u);
      const h = s.jeito === 'sobe' ? suave(limita((u - 0.14) / 0.56, 0, 1)) : q;
      const f = s.jeito === 'sobe' ? suave(limita((u - 0.4) / 0.45, 0, 1)) : q;
      V.set(
        mistura(a.x, s.x, f),
        mistura(a.y, s.y, h) + sin(q * PI) * (s.pulo ?? 0),
        mistura(a.z, s.z, f),
      ).applyMatrix4(v.raiz);
      P.x = V.x;
      P.y = V.y;
      P.z = V.z;
      return P;
    },
    pose: (k) => {
      const [s, u] = acha(k);
      if (s.jeito === 'nada') {
        const p = nadando(j.fase, 1);
        gira(1.34, 1.12, 0, 1.33);
        return p;
      }
      if (s.jeito === 'sobe') return subindo(u, 1.9);
      if (s.jeito === 'anda') return andando(j.fase, 1.5, j.t);
      if (s.jeito === 'cai') return pulando(1.5 - u * 5, 0.5, 1, u * 0.5);
      if (s.jeito === 'senta')
        return v.jet && s.monta
          ? montando(0.15 + 0.85 * u, v.M, s.monta)
          : mescla(() => andando(0, 0, j.t), senta, suave(u));
      if (s.jeito === 'levanta') return mescla(senta, () => andando(0, 0, j.t), suave(u));
      return andando(1.1 + u * 2.6, 1.7, j.t);
    },
  };
}
const noCasco = (v, x, y, z) => {
  V.set(x, y, z).applyMatrix4(I.copy(v.raiz).invert());
  return { x: V.x, y: V.y, z: V.z };
};

/** banco = lugar de passageiro { x, y, z }; sem ele, vai dirigir. */
export function aBordo(j, v, banco = null) {
  const b = banco ?? assento(v);
  const monta = v.jet && !banco;
  const de = noCasco(v, j.x, j.y, j.z);
  const L = [];
  const piso = v.jet ? 0.3 : 0.212;
  const senta = () => (monta ? montado(v.M) : noBanco(b, { t: j.t }));
  const popa = v.jet ? -1.45 : -3.4;
  const lado = de.x >= 0 ? 1 : -1;
  if (j.nadando) {
    const x = limita(de.x, -0.4, 0.4);
    L.push(
      { jeito: 'nada', t: limita(hypot(x - de.x, popa - 0.55 - de.z) / 2.4, 0.2, 1.5), x, y: de.y, z: popa - 0.55 },
      { jeito: 'sobe', t: 1.05, x: x * 0.5, y: piso, z: popa + 0.3 },
    );
    if (!v.jet) L.push({ jeito: 'passo', t: 0.6, x: x * 0.5, y: piso, z: -1.3, pulo: 0.62 });
  } else if (!v.jet) {
    const x = limita(de.x, -0.62, 0.62);
    const z = limita(de.z, -1.45, -0.6);
    L.push({ jeito: 'passo', t: limita(0.4 + hypot(x - de.x, z - de.z) * 0.12, 0.45, 1), x, y: piso, z, pulo: 0.38 });
  }
  if (!v.jet) {
    const a = L[L.length - 1];
    const x = b.x * 0.3;
    const z = b.z - 0.08;
    L.push({ jeito: 'anda', t: max(0.2, hypot(x - a.x, z - a.z) / 1.6), x, y: piso, z });
  }
  L.push({
    jeito: 'senta',
    t: v.jet ? limita(0.5 + hypot(de.x, de.z) * 0.1, 0.65, 0.95) : 0.5,
    x: b.x ?? 0,
    y: b.y,
    z: b.z,
    pulo: v.jet ? 0.26 : 0.03,
    monta: monta && lado,
  });
  j.celular = false;
  j.vel = j.mx = j.mz = 0;
  j.nadando = false;
  j.fase = 0;
  j.banco = banco;
  j.acao = anima(j, v, de, L, senta, {
    aoFim: () => {
      j.monta(v);
      j.banco = banco;
    },
  });
}

/** Deque, areia ou pedra ao alcance da perna: passa para lá. Não tem? Pula na água. onde = { x, z } já escolhido por quem recebe o barco. */
export function desembarca(j, v, onde) {
  const b = assento(v, j);
  const monta = v.jet && !j.banco;
  const s = sin(v.yaw);
  const c = cos(v.yaw);
  const M = v.p.comprimento + v.p.raio;
  const W = v.jet ? 0.5 : 1.15;
  const senta = () => (monta ? montado(v.M) : noBanco(b, { t: j.t }));
  const de = { x: b.x ?? 0, y: b.y, z: b.z };
  const L = [];
  const piso = 0.212;
  V.set(de.x, 0, de.z).applyMatrix4(v.raiz);
  const px = V.x;
  const pz = V.z;
  let P = onde ? { x: onde.x, y: chao(onde.x, onde.z, v.y + 0.95), z: onde.z } : null;
  let nota = P ? 0 : 99;
  for (let d = 0.8; d < 5; d += 0.3)
    for (let k = 0; k < 20 && d < nota; k++) {
      // lugar seco vale mais que o raso
      const a = k * 0.31416 + v.yaw;
      const x = px + sin(a) * d;
      const z = pz + cos(a) * d;
      if (abs((x - v.x) * c - (z - v.z) * s) < W && abs((x - v.x) * s + (z - v.z) * c) < M) continue;
      const h = chao(x, z, v.y + 0.95);
      const w = h > REP.nivel + 0.05 ? 0 : agua(x, z);
      if (w > 0.9 || h > v.y + 1.35 || h < v.y - 0.9 || !livre(x, z, CFG.pe.raio, h)) continue;
      const n = d + (w > 0.08 ? 2.6 : 0);
      if (n < nota) {
        nota = n;
        P = { x, y: h, z };
      }
    }
  const seco = !!P;
  if (!P) {
    const funda = (l) => agua(v.x + c * l * (W + 0.8), v.z - s * l * (W + 0.8));
    const l = funda(1) >= funda(-1) ? 1 : -1;
    const z = limita(de.z, -1.4, 0);
    P = { x: v.x + c * l * (W + 0.8) + s * z, y: v.y + 0.3, z: v.z - s * l * (W + 0.8) + c * z };
  }
  const p = noCasco(v, P.x, P.y, P.z);
  if (!v.jet) {
    const x = limita(p.x, -0.62, 0.62);
    const z = limita(p.z, -1.45, -0.6);
    const a = { x: de.x * 0.3, z: de.z - 0.08 };
    L.push(
      { jeito: 'levanta', t: 0.4, x: a.x, y: piso, z: a.z },
      { jeito: 'anda', t: max(0.15, hypot(x - a.x, z - a.z) / 1.8), x, y: piso, z },
    );
  }
  const u = L[L.length - 1] ?? de;
  L.push({
    jeito: seco ? 'passo' : 'cai',
    t: limita(0.38 + hypot(p.x - u.x, p.z - u.z) * 0.13, 0.45, 1),
    x: p.x,
    y: p.y,
    z: p.z,
    pulo: 0.36,
  });
  v.v = v.lat = v.giro = 0;
  j.veiculo = null;
  j.banco = null;
  Object.assign(j, { x: P.x, y: P.y, z: P.z, vy: 0, noAr: false, yv: null, yaw: v.yaw, fase: 0 });
  const a = anima(j, v, de, L, senta, { mist: 0, cai: !seco });
  const vira = a.move;
  a.move = (k, dt) => {
    j.x = P.x;
    j.y = P.y;
    j.z = P.z;
    vira(k, dt);
  };
  j.acao = a;
  return true;
}
