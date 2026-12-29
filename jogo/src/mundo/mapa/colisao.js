// Caixas paradas numa grade espacial + corpos móveis (trânsito) numa lista curta.
import { aquiCaixa } from './medida.js';
import { VILA_X1, terra, deque, noTunel } from './represa.js';

const LADO = 8;
const grade = new Map();
const chave = (i, j) => i * 4096 + j;
export const caixas = [];
/**
 * Corpos que andam: { x, z, r, vx, vz, dono }. Refeita a cada quadro pelo trânsito.
 * Com w > 0 não é círculo, é a lataria: meia largura w, da traseira t à frente f, no rumo (s, c), de canto redondo r.
 */
export const moveis = [];

export function poeCaixa(x0, x1, z0, z1, topo = 99, base = -99) {
  [x0, x1, z0, z1] = aquiCaixa(x0, x1, z0, z1); // quem constrói na planta põe a caixa no mundo
  const c = { x0, x1, z0, z1, topo, base };
  caixas.push(c);
  for (let i = Math.floor(x0 / LADO); i <= Math.floor(x1 / LADO); i++)
    for (let j = Math.floor(z0 / LADO); j <= Math.floor(z1 / LADO); j++) {
      const k = chave(i, j);
      if (!grade.has(k)) grade.set(k, []);
      grade.get(k).push(c);
    }
  return c;
}

const saida = { x: 0, z: 0, bateu: false, nx: 0, nz: 0, dono: null };
/** Na serra e na represa o próprio terreno é parede: barranco e paredão empurram de volta quem tenta subir reto. */
const RUMOS = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)]);
const INGREME = 1.3;
function barranco(x, z, r, y) {
  if (noTunel(x, z) || deque(x, z) > -90) return;
  for (let k = 0; k < 8; k++) {
    const a = RUMOS[k];
    const qx = x + a[0] * r;
    const qz = z + a[1] * r;
    if (noTunel(qx, qz)) continue;
    const passa = terra(qx, qz) - y - r * INGREME - 0.1;
    if (passa <= 0) continue;
    const p = Math.min(r, passa / 2.2);
    x -= a[0] * p;
    z -= a[1] * p;
    saida.bateu = true;
    saida.nx = -a[0];
    saida.nz = -a[1];
  }
  saida.x = x;
  saida.z = z;
}
/** Tira um círculo de dentro do que for sólido. Devolve posição corrigida e a normal da batida. */
export function resolve(x, z, r, y, ignora = null) {
  saida.bateu = false;
  saida.nx = saida.nz = 0;
  saida.dono = null;
  for (let passada = 0; passada < 2; passada++) {
    const i0 = Math.floor((x - r) / LADO);
    const i1 = Math.floor((x + r) / LADO);
    const j0 = Math.floor((z - r) / LADO);
    const j1 = Math.floor((z + r) / LADO);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const l = grade.get(chave(i, j));
        if (!l) continue;
        for (const c of l) {
          if (c.topo < y + 0.35 || c.base > y + 1.6) continue;
          const px = Math.max(c.x0, Math.min(x, c.x1));
          const pz = Math.max(c.z0, Math.min(z, c.z1));
          let dx = x - px;
          let dz = z - pz;
          const d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d < 1e-5) {
            // centro dentro da caixa: sai pelo lado mais perto
            const e = x - c.x0;
            const f = c.x1 - x;
            const g = z - c.z0;
            const h = c.z1 - z;
            const m = Math.min(e, f, g, h);
            dx = m === e ? -1 : m === f ? 1 : 0;
            dz = dx ? 0 : m === g ? -1 : 1;
            x += dx * (m + r);
            z += dz * (m + r);
          } else {
            dx /= d;
            dz /= d;
            x += dx * (r - d);
            z += dz * (r - d);
          }
          saida.bateu = true;
          saida.nx = dx;
          saida.nz = dz;
        }
      }
  }
  for (const m of moveis) {
    if (m.dono === ignora) continue;
    const dx = x - m.x;
    const dz = z - m.z;
    const s = r + m.r;
    let nx;
    let nz;
    let fora;
    if (m.w) {
      const l = dx * m.c - dz * m.s; // quanto para a esquerda
      const a = dx * m.s + dz * m.c; // quanto para a frente
      let ql = l - Math.max(-m.w, Math.min(l, m.w));
      let qa = a - Math.max(-m.t, Math.min(a, m.f));
      const d = Math.hypot(ql, qa);
      if (d >= s) continue;
      if (d > 1e-5) {
        ql /= d;
        qa /= d;
        fora = s - d;
      } else {
        // já está dentro da lataria: sai pelo lado mais perto
        const e = m.w - Math.abs(l);
        const g = a > 0 ? m.f - a : m.t + a;
        ql = e <= g ? (l < 0 ? -1 : 1) : 0;
        qa = e <= g ? 0 : a > 0 ? 1 : -1;
        fora = Math.min(e, g) + s;
      }
      nx = ql * m.c + qa * m.s;
      nz = qa * m.c - ql * m.s;
    } else {
      const d = Math.hypot(dx, dz);
      if (d >= s || d < 1e-5) continue;
      nx = dx / d;
      nz = dz / d;
      fora = s - d;
    }
    x += nx * fora;
    z += nz * fora;
    saida.bateu = true;
    saida.nx = nx;
    saida.nz = nz;
    saida.dono = m;
  }
  saida.x = x;
  saida.z = z;
  if (x > VILA_X1 + 1) barranco(x, z, r, y);
  return saida;
}

/** Cabe alguém de raio r aqui? `ignora` é quem já está no lugar e não conta. */
export function livre(x, z, r, y, ignora = null) {
  return !resolve(x, z, r, y, ignora).bateu;
}

/** Até onde dá para ir em linha reta sem uma lente de raio r encostar em parede. (dx, dy, dz) tem tamanho 1. Poste, galho e fio não contam. */
export function alcance(x, y, z, dx, dy, dz, L, r) {
  let m = L;
  const xf = x + dx * L;
  const zf = z + dz * L;
  const i0 = Math.floor((Math.min(x, xf) - r) / LADO);
  const i1 = Math.floor((Math.max(x, xf) + r) / LADO);
  const j0 = Math.floor((Math.min(z, zf) - r) / LADO);
  const j1 = Math.floor((Math.max(z, zf) + r) / LADO);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const l = grade.get(chave(i, j));
      if (!l) continue;
      for (let k = 0; k < l.length; k++) {
        const c = l[k];
        if (c.x1 - c.x0 < 0.72 && c.z1 - c.z0 < 0.72) continue;
        // quem já está colado na parede usa a parede de verdade; quem está dentro dela não conta
        let q = r;
        if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r && y > c.base - r && y < c.topo + r) {
          if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.base && y < c.topo) continue;
          q = 0;
        }
        let a = 0;
        let b = m;
        const xa = c.x0 - q - x;
        const xb = c.x1 + q - x;
        const ya = c.base - q - y;
        const yb = c.topo + q - y;
        const za = c.z0 - q - z;
        const zb = c.z1 + q - z;
        if (Math.abs(dx) < 1e-7) {
          if (xa > 0 || xb < 0) continue;
        } else {
          const u = xa / dx;
          const v = xb / dx;
          a = Math.max(a, Math.min(u, v));
          b = Math.min(b, Math.max(u, v));
        }
        if (Math.abs(dy) < 1e-7) {
          if (ya > 0 || yb < 0) continue;
        } else {
          const u = ya / dy;
          const v = yb / dy;
          a = Math.max(a, Math.min(u, v));
          b = Math.min(b, Math.max(u, v));
        }
        if (Math.abs(dz) < 1e-7) {
          if (za > 0 || zb < 0) continue;
        } else {
          const u = za / dz;
          const v = zb / dz;
          a = Math.max(a, Math.min(u, v));
          b = Math.min(b, Math.max(u, v));
        }
        if (a < b) m = q ? a : Math.max(0, a - r);
      }
    }
  if (Math.max(x, xf) > VILA_X1 && !noTunel(x, z))
    for (let k = 1, a = 0; k <= 12; k++) {
      // a lente também não entra no morro
      const t = (L * k) / 12;
      if (t >= m + 0.3) break;
      const px = x + dx * t;
      const pz = z + dz * t;
      const f = px > VILA_X1 ? y + dy * t - terra(px, pz) - r : 9;
      if (f < 0) {
        const v = (L * (k - 1)) / 12;
        m = Math.min(m, Math.max(0, v + ((t - v) * a) / (a - f || 1)));
        break;
      }
      a = f;
    }
  return m;
}

/** Um ponto está dentro de algo sólido? (usado pela câmera) */
export function solido(x, y, z) {
  const l = grade.get(chave(Math.floor(x / LADO), Math.floor(z / LADO)));
  if (l) for (const c of l) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y < c.topo && y > c.base) return true;
  return x > VILA_X1 && y < terra(x, z) - 0.1 && !noTunel(x, z);
}

/** Folga da lente: empurra o ponto p para no mínimo r longe de parede larga, senão a borda da tela atravessa. Poste e corpo não contam. */
export function afasta(p, r) {
  for (let v = 0; v < 2; v++) {
    const i0 = Math.floor((p.x - r) / LADO);
    const i1 = Math.floor((p.x + r) / LADO);
    const j0 = Math.floor((p.z - r) / LADO);
    const j1 = Math.floor((p.z + r) / LADO);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const l = grade.get(chave(i, j));
        if (!l) continue;
        for (let k = 0; k < l.length; k++) {
          const c = l[k];
          if (c.fina || p.y > c.topo + 0.08 || p.y < c.base) continue;
          const dx = p.x - Math.max(c.x0, Math.min(p.x, c.x1));
          const dz = p.z - Math.max(c.z0, Math.min(p.z, c.z1));
          const d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d > 1e-5) {
            p.x += (dx / d) * (r - d);
            p.z += (dz / d) * (r - d);
            continue;
          }
          // já entrou um pouco: sai pela face mais perto (bem dentro ela não mexe, quem resolve é a distância)
          const e = p.x - c.x0;
          const f = c.x1 - p.x;
          const g = p.z - c.z0;
          const h = c.z1 - p.z;
          const m = Math.min(e, f, g, h);
          const q = (m + r) * Math.min(1, Math.max(0, (0.7 - m) / 0.3));
          if (m === e) p.x -= q;
          else if (m === f) p.x += q;
          else if (m === g) p.z -= q;
          else p.z += q;
        }
      }
  }
  return p;
}

/** Topo de caixa que serve de piso em (x,z) para quem está na altura y: laje, muro baixo, banco. -99 se não há. */
export function pisoSolido(x, z, y, folga = 0.4) {
  const l = grade.get(chave(Math.floor(x / LADO), Math.floor(z / LADO)));
  let m = -99;
  if (l)
    for (const c of l)
      if (c.topo > m && c.topo <= y + folga && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) m = c.topo;
  return m;
}
/** Dá para subir no que está à frente? Devolve { x, z, y } de onde pisar, ou null. */
export function apoioNaFrente(x, z, y, dx, dz, ate, longe = 0.95) {
  for (let d = 0.45; d <= longe + 0.01; d += 0.2) {
    const px = x + dx * d;
    const pz = z + dz * d;
    const l = grade.get(chave(Math.floor(px / LADO), Math.floor(pz / LADO)));
    let m = -99;
    if (!l) continue;
    for (const c of l)
      if (px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1 && c.base < y + 1.2) m = Math.max(m, c.topo);
    if (m <= y + 0.35) continue;
    if (m > y + ate) return null;
    const qx = px + dx * 0.18;
    const qz = pz + dz * 0.18;
    return solido(px, m + 0.3, pz) || solido(px, m + 1.4, pz) || solido(qx, m + 1, qz)
      ? null
      : { x: px + dx * 0.12, z: pz + dz * 0.12, y: m };
  }
  return null;
}
