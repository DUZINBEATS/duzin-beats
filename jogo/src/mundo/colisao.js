// Caixas paradas numa grade espacial + corpos móveis (trânsito) numa lista curta.
const LADO = 8;
const grade = new Map();
const chave = (i, j) => i * 4096 + j;
export const caixas = [];
/** Corpos que andam: { x, z, r, vx, vz, dono }. Refeita a cada quadro pelo trânsito. */
export const moveis = [];

export function poeCaixa(x0, x1, z0, z1, topo = 99, base = -99) {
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
/** Tira um círculo de dentro do que for sólido. Devolve posição corrigida e a normal da batida. */
export function resolve(x, z, r, y, ignora = null) {
  saida.bateu = false; saida.nx = saida.nz = 0; saida.dono = null;
  for (let passada = 0; passada < 2; passada++) {
    const i0 = Math.floor((x - r) / LADO), i1 = Math.floor((x + r) / LADO);
    const j0 = Math.floor((z - r) / LADO), j1 = Math.floor((z + r) / LADO);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = grade.get(chave(i, j));
      if (!l) continue;
      for (const c of l) {
        if (c.topo < y + 0.35 || c.base > y + 1.6) continue;
        const px = Math.max(c.x0, Math.min(x, c.x1)), pz = Math.max(c.z0, Math.min(z, c.z1));
        let dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d < 1e-5) { // centro dentro da caixa: sai pelo lado mais perto
          const e = x - c.x0, f = c.x1 - x, g = z - c.z0, h = c.z1 - z, m = Math.min(e, f, g, h);
          dx = m === e ? -1 : m === f ? 1 : 0; dz = dx ? 0 : m === g ? -1 : 1;
          x += dx * (m + r); z += dz * (m + r); d = 1;
        } else { dx /= d; dz /= d; x += dx * (r - d); z += dz * (r - d); }
        saida.bateu = true; saida.nx = dx; saida.nz = dz;
      }
    }
  }
  for (const m of moveis) {
    if (m.dono === ignora) continue;
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), s = r + m.r;
    if (d >= s || d < 1e-5) continue;
    x += (dx / d) * (s - d); z += (dz / d) * (s - d);
    saida.bateu = true; saida.nx = dx / d; saida.nz = dz / d; saida.dono = m;
  }
  saida.x = x; saida.z = z;
  return saida;
}

export function livre(x, z, r, y) {
  const s = resolve(x, z, r, y);
  return !s.bateu;
}

/** Um ponto está dentro de algo sólido? (usado pela câmera) */
export function solido(x, y, z) {
  const l = grade.get(chave(Math.floor(x / LADO), Math.floor(z / LADO)));
  if (l) for (const c of l) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y < c.topo && y > c.base) return true;
  return false;
}
