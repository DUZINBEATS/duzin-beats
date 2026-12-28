// Um pedacinho de couro cabeludo (3 × 3 cm) com cada fio desenhado, cortado em fatias de baixo para cima.
// O cabelo do protagonista empilha essas fatias em volta da cabeça: de perto se vê o cacho, de longe vira volume.
// É feito na hora de abrir o jogo, para não pesar no arquivo.

const { sin, cos, min, max, floor, ceil, sqrt, PI } = Math;

export const TELHA = { n: 256, fatias: 12, lado: 0.03, alto: 0.014 }; // metros

export function fazPelo({ n: N, fatias: K, lado } = TELHA, semente = 4) {
  let s = semente * 7919 + 1;
  const r = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const nor = () => Math.sqrt(-2 * Math.log(1 - r())) * cos(2 * PI * r());
  const un = (a, b) => a + (b - a) * r();
  const esc = N / (lado * 1000);
  const tufo = 1.9;
  const m = Math.round((lado * 1000) / tufo);
  const passo = (lado * 1000) / m;
  const d = new Uint8Array(K * N * N * 4);
  const px = new Float32Array(K + 1);
  const py = new Float32Array(K + 1);
  for (let ty = 0; ty < m; ty++)
    for (let tx = 0; tx < m; tx++) {
      // cada tufo é um cachinho: os fios nascem separados e se juntam na ponta
      const cx = (tx + 0.5 + un(-0.42, 0.42)) * passo;
      const cy = (ty + 0.5 + un(-0.42, 0.42)) * passo;
      const gira = un(0, 6.283);
      const rumo = nor() * 0.3;
      const forca = un(0.6, 1.3);
      const fase = un(0, 6.283);
      const luz = un(0.8, 1.18);
      const alt = un(0.76, 1);
      for (let f = 0; f < 22; f++) {
        const x0 = cx + nor() * tufo * 0.42;
        const y0 = cy + nor() * tufo * 0.42;
        const volta = 4.4 * (1 + 0.12 * nor());
        const claro = min(1.6, max(0.3, luz * un(0.78, 1.22)));
        const fim = min(1, max(0.5, alt * un(0.86, 1.04)));
        const raio = (un(0.62, 0.95) * N) / 256;
        for (let k = 0; k <= K; k++) {
          const z = k / K;
          const j = min(1, z * 1.25) ** 0.8 * 0.5;
          const inc = z ** 1.55 * 2.0 * forca;
          const a = z * volta + fase + gira;
          const c = 0.55 * z ** 0.7;
          px[k] = (x0 * (1 - j) + cx * j + inc * sin(rumo) + c * cos(a) + nor() * 0.1) * esc;
          py[k] = (y0 * (1 - j) + cy * j + inc * cos(rumo) + c * sin(a) + nor() * 0.1) * esc;
        }
        for (let k = 0; k < K; k++) {
          const ax = px[k];
          const ay = py[k];
          const dx = px[k + 1] - ax;
          const dy = py[k + 1] - ay;
          const L2 = dx * dx + dy * dy + 1e-9;
          const ra = raio * (1.15 - (0.55 * k) / K);
          const ya = floor(min(ay, ay + dy) - ra - 1);
          const yb = ceil(max(ay, ay + dy) + ra + 1);
          const xa = floor(min(ax, ax + dx) - ra - 1);
          const xb = ceil(max(ax, ax + dx) + ra + 1);
          const fora = (ra + 0.5) * (ra + 0.5); // daqui para longe do fio não pinta
          for (let y = ya; y <= yb; y++) {
            const v = y + 0.5 - ay;
            const linha = (k * N + (((y % N) + N) % N)) * N;
            for (let x = xa; x <= xb; x++) {
              const u = x + 0.5 - ax;
              const t = min(1, max(0, (u * dx + v * dy) / L2));
              const eu = u - dx * t;
              const ev = v - dy * t;
              const q2 = eu * eu + ev * ev;
              if (q2 >= fora) continue;
              const i = (linha + (((x % N) + N) % N)) * 4;
              const c = min(1, ra - sqrt(q2) + 0.5) * 255;
              if (c > d[i] * 0.85) {
                d[i + 1] = ((claro * (1 - (0.3 * q2) / fora)) / 1.6) * 255;
                d[i + 2] = fim * 255;
              }
              if (c > d[i]) d[i] = c;
            }
          }
        }
      }
    }
  // onde não passou fio, a cor é a do fio mais perto: assim a média de longe não escurece
  for (let k = 0; k < K; k++) {
    let sb = 0;
    let sc = 0;
    let n = 0;
    const o = k * N * N * 4;
    for (let i = o; i < o + N * N * 4; i += 4)
      if (d[i]) {
        sb += d[i + 1];
        sc += d[i + 2];
        n++;
      }
    for (let i = o; i < o + N * N * 4; i += 4) {
      if (!d[i]) {
        d[i + 1] = sb / n;
        d[i + 2] = sc / n;
      }
      d[i + 3] = 255;
    }
  }
  return d;
}

/** Quatro mechas em pé, lado a lado (raiz embaixo, ponta em cima): o topo penteado para cima. Vermelho = cobre, verde = brilho do fio. */
export function fazMecha(L = 256, A = 256, semente = 9) {
  let s = semente * 7919 + 1;
  const r = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const un = (a, b) => a + (b - a) * r();
  const d = new Uint8Array(L * A * 4);
  const t = L / 4;
  for (let q = 0; q < 4; q++) {
    const pende = un(-0.1, 0.1);
    const junta = un(0.45, 0.78);
    for (let f = 0; f < 54; f++) {
      const x0 = un(0.05, 0.95);
      const fora = Math.abs(x0 - 0.5) * 2;
      const x1 = 0.5 + (x0 - 0.5) * (1 - junta) + un(-0.07, 0.07) + pende;
      const onda = un(-0.05, 0.05);
      const fs = un(0, 6.283);
      const fim = un(0.62, 1) * (1 - fora * 0.22);
      const claro = un(0.5, 1.4);
      const raio = un(0.7, 1.15);
      let px = 0;
      let py = 0;
      for (let i = 0; i <= 26; i++) {
        const z = i / 26;
        const x = q * t + (x0 + (x1 - x0) * z ** 1.25 + onda * sin(z * 5 + fs) * z) * t;
        const y = z * fim * (A - 6) + 1;
        const ra = raio * (1.15 - 0.8 * z);
        if (i) {
          const dx = x - px;
          const dy = y - py;
          const L2 = dx * dx + dy * dy + 1e-9;
          for (let v = max(0, floor(min(y, py) - ra - 1)); v <= min(A - 1, ceil(max(y, py) + ra + 1)); v++)
            for (
              let u = max(q * t, floor(min(x, px) - ra - 1));
              u <= min(q * t + t - 1, ceil(max(x, px) + ra + 1));
              u++
            ) {
              const k = min(1, max(0, ((u + 0.5 - px) * dx + (v + 0.5 - py) * dy) / L2));
              const eu = u + 0.5 - px - dx * k;
              const ev = v + 0.5 - py - dy * k;
              const w = sqrt(eu * eu + ev * ev);
              const a = min(1, ra - w + 0.5);
              if (a <= 0) continue;
              const o = (v * L + u) * 4;
              const c = a * 255;
              if (c > d[o] * 0.85) d[o + 1] = min(255, ((claro * (1 - 0.3 * (w / (ra + 0.5)) ** 2)) / 1.6) * 255);
              if (c > d[o]) d[o] = c;
            }
        }
        px = x;
        py = y;
      }
    }
  }
  let m = 0;
  let n = 0;
  for (let i = 0; i < d.length; i += 4)
    if (d[i]) {
      m += d[i + 1];
      n++;
    }
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i]) d[i + 1] = m / n;
    d[i + 3] = 255;
  }
  return d;
}
