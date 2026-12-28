// Desenho dos produtos na prateleira: caixa, garrafa, lata, fruta. Pintura 2D que vira textura.
import { escurece } from '../pecas.js';

const { PI, min, max, round, floor } = Math;

// ---------------------------------------------------------------- pincel
export const tom = (hex, k) => escurece(hex, k);
export const claro = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (c) => round(c + (255 - c) * k);
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
};
export const ret = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
export const redondo = (g, x, y, w, h, q, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, q);
  g.fill();
};
export const elipse = (g, x, y, a, b, c, giro = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, a, b, giro, 0, PI * 2);
  g.fill();
};
/** Degradê em pé (cima → baixo) ou deitado. */
export const grad = (g, x0, y0, x1, y1, ...c) => {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  c.forEach((k, i) => d.addColorStop(i / (c.length - 1), k));
  return d;
};
export const cilindro = (g, x, w, c) => grad(g, x, 0, x + w, 0, tom(c, 0.55), c, claro(c, 0.35), c, tom(c, 0.5));
export const letra = (g, t, x, y, px, c, lim = 1e9, peso = '800 italic', fam = '"Barlow Condensed"') => {
  g.font = `${peso} ${px}px ${fam},sans-serif`;
  const w = g.measureText(t).width;
  if (w > lim) g.font = `${peso} ${(px * lim) / w}px ${fam},sans-serif`;
  g.fillStyle = c;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
};
/** Fundo de parede com sombra do teto e canto escurecido. */
export function parede(g, w, h, c, azulejo = 0) {
  ret(g, 0, 0, w, h, c);
  if (azulejo) {
    g.strokeStyle = 'rgba(70,64,54,.20)';
    g.lineWidth = 1;
    for (let x = 0; x <= w; x += azulejo) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = h; y >= 0; y -= azulejo) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  }
  ret(g, 0, 0, w, h * 0.3, grad(g, 0, 0, 0, h * 0.3, 'rgba(20,16,12,.42)', 'rgba(20,16,12,0)'));
  ret(g, 0, h * 0.82, w, h * 0.18, grad(g, 0, h * 0.82, 0, h, 'rgba(20,16,12,0)', 'rgba(20,16,12,.38)'));
}
/** Tábua com espessura e a sombra que ela faz embaixo. */
export function tabua(g, x, y, w, e, c) {
  ret(g, x, y + e, w, e * 4.5, grad(g, 0, y + e, 0, y + e * 5.5, 'rgba(0,0,0,.55)', 'rgba(0,0,0,0)'));
  ret(g, x, y, w, e, c);
  ret(g, x, y, w, max(1, e * 0.25), claro(c, 0.35));
}

export const PRODUTOS = [
  // [forma, cor, cor do rótulo, texto, largura, altura] em metros
  ['pacote', '#f2ead6', '#1f7a4d', 'ARROZ', 0.2, 0.3],
  ['pacote', '#5a2f1c', '#f4c542', 'FEIJÃO', 0.17, 0.26],
  ['pacote', '#7a1f1a', '#f3ead8', 'CAFÉ', 0.13, 0.2],
  ['pacote', '#e9b13b', '#c0392b', 'FUBÁ', 0.15, 0.22],
  ['caixa', '#2f6fa8', '#ffffff', 'SABÃO', 0.18, 0.26],
  ['caixa', '#e8e4da', '#2f6fa8', 'LEITE', 0.085, 0.22],
  ['caixa', '#d8622b', '#fff6df', 'BISCOITO', 0.16, 0.2],
  ['caixa', '#c2457e', '#ffffff', 'GELATINA', 0.1, 0.13],
  ['lata', '#c0392b', '#f3ead8', 'MOLHO', 0.09, 0.13],
  ['lata', '#3f8440', '#f4c542', 'ERVILHA', 0.09, 0.12],
  ['lata', '#c9ccd1', '#2f6fa8', 'SARDINHA', 0.12, 0.09],
  ['lata', '#e6b93a', '#7a1f1a', 'MILHO', 0.09, 0.12],
  ['garrafa', '#e6b93a', '#f3ead8', 'ÓLEO', 0.1, 0.28],
  ['garrafa', '#4a1f14', '#e0524d', 'COLA', 0.11, 0.33],
  ['garrafa', '#2f7a3a', '#ffffff', 'GUARÁ', 0.11, 0.33],
  ['garrafa', '#f0f4f6', '#4aa3df', 'ÁGUA', 0.09, 0.28],
  ['garrafa', '#7bc67b', '#22304f', 'LIMPEZA', 0.1, 0.27],
  ['garrafa', '#d08ac8', '#ffffff', 'AMACIANTE', 0.13, 0.25],
  ['pacote', '#e0524d', '#ffe45e', 'SALGADINHO', 0.2, 0.27],
  ['pacote', '#22304f', '#ffd23f', 'BATATA', 0.19, 0.27],
];
export const BEBIDAS = [
  ['garrafa', '#5a2f12', '#f4c542', 'CERVEJA', 0.085, 0.27],
  ['garrafa', '#e8e2c8', '#c0392b', 'CACHAÇA', 0.09, 0.31],
  ['garrafa', '#7a4a1c', '#f3ead8', 'CONHAQUE', 0.1, 0.29],
  ['garrafa', '#3f6b3a', '#f3ead8', 'VINHO', 0.085, 0.31],
  ['garrafa', '#dfe9ec', '#22304f', 'VODCA', 0.09, 0.3],
  ['garrafa', '#a5452a', '#ffe9b0', 'BITTER', 0.09, 0.28],
];
export const GELADAS = [
  ['lata', '#c0392b', '#ffffff', 'COLA', 0.068, 0.125],
  ['lata', '#2f9a63', '#ffffff', 'GUARÁ', 0.068, 0.125],
  ['lata', '#e6b93a', '#7a1f1a', 'CEVADA', 0.068, 0.125],
  ['lata', '#22304f', '#59f0c2', 'TURBO', 0.056, 0.15],
  ['garrafa', '#f0f4f6', '#4aa3df', 'ÁGUA', 0.068, 0.22],
  ['garrafa', '#f08a24', '#ffffff', 'LARANJA', 0.075, 0.22],
];
export const REMEDIO = ['#ffffff', '#e4f2f8', '#fdeee4', '#eaf5e6'];
export const TARJA = ['#2f86c4', '#c0392b', '#3f8440', '#e9a21f', '#7a3fa0', '#1f7a6d'];

function produto(g, s, [forma, c, c2, t, L, A], x, base, k = 1) {
  const w = L * s;
  const h = A * s * k;
  const y = base - h;
  ret(g, x - 1, base - 1.5, w + 2, 2, 'rgba(0,0,0,.45)');
  if (forma === 'pacote') {
    g.fillStyle = cilindro(g, x, w, c);
    g.beginPath();
    g.moveTo(x + w * 0.05, y);
    g.lineTo(x + w * 0.95, y);
    g.quadraticCurveTo(x + w * 1.03, y + h * 0.5, x + w * 0.97, base);
    g.lineTo(x + w * 0.03, base);
    g.quadraticCurveTo(x - w * 0.03, y + h * 0.5, x + w * 0.05, y);
    g.fill();
    ret(g, x + w * 0.05, y, w * 0.9, h * 0.07, claro(c, 0.3));
    redondo(g, x + w * 0.12, y + h * 0.3, w * 0.76, h * 0.34, w * 0.1, c2);
    letra(g, t, x + w / 2, y + h * 0.47, h * 0.2, claro(c, 0.9) === c2 ? '#22304f' : tom(c, 0.7), w * 0.66);
  } else if (forma === 'caixa') {
    ret(g, x, y, w, h, grad(g, x, 0, x + w, 0, claro(c, 0.12), c, tom(c, 0.72)));
    ret(g, x, y + h * 0.16, w, h * 0.32, c2);
    letra(g, t, x + w / 2, y + h * 0.33, h * 0.2, tom(c === '#e8e4da' ? '#2f6fa8' : c, 0.8), w * 0.86);
    elipse(g, x + w * 0.5, y + h * 0.72, w * 0.26, h * 0.13, claro(c2, 0.2));
  } else if (forma === 'lata') {
    ret(g, x, y, w, h, cilindro(g, x, w, '#b9bcc0'));
    ret(g, x, y + h * 0.08, w, h * 0.84, cilindro(g, x, w, c));
    ret(g, x, y + h * 0.32, w, h * 0.34, cilindro(g, x, w, c2));
    letra(g, t, x + w / 2, y + h * 0.5, h * 0.26, tom(c, 0.75), w * 0.9);
    elipse(g, x + w / 2, y, w / 2, max(1, w * 0.09), '#d9dcdf');
  } else {
    const o = h * 0.34;
    const bw = w * 0.36;
    g.fillStyle = cilindro(g, x, w, c);
    g.beginPath();
    g.moveTo(x + (w - bw) / 2, y + h * 0.05);
    g.lineTo(x + (w + bw) / 2, y + h * 0.05);
    g.lineTo(x + (w + bw) / 2, y + o * 0.55);
    g.quadraticCurveTo(x + w, y + o * 0.75, x + w, y + o * 1.2);
    g.lineTo(x + w, base);
    g.lineTo(x, base);
    g.lineTo(x, y + o * 1.2);
    g.quadraticCurveTo(x, y + o * 0.75, x + (w - bw) / 2, y + o * 0.55);
    g.fill();
    ret(g, x + (w - bw * 1.15) / 2, y, bw * 1.15, h * 0.07, c2);
    ret(g, x, y + h * 0.5, w, h * 0.3, cilindro(g, x, w, c2));
    letra(g, t, x + w / 2, y + h * 0.65, h * 0.15, tom(c, 0.6) === c2 ? '#fff' : tom(c, 0.55), w * 0.92);
    ret(g, x + w * 0.2, y + o * 1.1, max(1, w * 0.09), h * 0.52, 'rgba(255,255,255,.45)');
  }
}
/** Uma fileira: os produtos vêm em grupos iguais, como em prateleira de verdade. */
export function fileira(g, s, q, lista, x0, x1, base, altura, junto = [3, 6]) {
  let x = x0;
  while (x < x1 - 0.07 * s) {
    const p = q.item(lista);
    const n = junto[0] + floor(q.entre(0, junto[1] - junto[0] + 0.99));
    const k = min(1.12, (altura * 0.92) / p[5]);
    const f = q.entre(0.94, 1.03) * min(k, 1.06);
    for (let i = 0; i < n && x + p[4] * s < x1; i++) {
      if (q.chance(0.95)) produto(g, s, p, x + q.entre(-0.4, 0.4), base, f);
      x += p[4] * s * 1.07;
    }
    x += 0.025 * s;
  }
}
