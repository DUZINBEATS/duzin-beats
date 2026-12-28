// Comércio de porta aberta: o térreo tem fundo, balcão e mercadoria, e dá para entrar.
// O que fica no fundo é pintado em módulos num atlas próprio (uma chamada de desenho); o que fica perto do freguês é malha.
// Todo rótulo é inventado.
import { K, r as mundo, luz, poeCaixa, escurece } from './pecas.js';
import { TX, material, VITRINE, LAMPADA } from './texturas.js';
import { sorteador } from '../nucleo/util.js';
import { aqui } from './medida.js';

const { PI, min, max, round, floor } = Math;
const FUNDO = 3.5;
material(VITRINE, '#efe9dc', '#e4edf0', '#e9dcc6', '#f3dfe6', '#d9e6df', '#3a3540', '#d6dbe0', '#e8ddc8');
material(LAMPADA, '#fbfdff');
material(TX.CALCADA, '#d9d3c6', '#b9b4aa', '#8d8a86', '#c7beb0');

// ---------------------------------------------------------------- pincel
const tom = (hex, k) => escurece(hex, k);
const claro = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (c) => round(c + (255 - c) * k);
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
};
const ret = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const redondo = (g, x, y, w, h, q, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, q);
  g.fill();
};
const elipse = (g, x, y, a, b, c, giro = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, a, b, giro, 0, PI * 2);
  g.fill();
};
/** Degradê em pé (cima → baixo) ou deitado. */
const grad = (g, x0, y0, x1, y1, ...c) => {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  c.forEach((k, i) => d.addColorStop(i / (c.length - 1), k));
  return d;
};
const cilindro = (g, x, w, c) => grad(g, x, 0, x + w, 0, tom(c, 0.55), c, claro(c, 0.35), c, tom(c, 0.5));
const letra = (g, t, x, y, px, c, lim = 1e9, peso = '800 italic', fam = '"Barlow Condensed"') => {
  g.font = `${peso} ${px}px ${fam},sans-serif`;
  const w = g.measureText(t).width;
  if (w > lim) g.font = `${peso} ${(px * lim) / w}px ${fam},sans-serif`;
  g.fillStyle = c;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
};
/** Fundo de parede com sombra do teto e canto escurecido. */
function parede(g, w, h, c, azulejo = 0) {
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
function tabua(g, x, y, w, e, c) {
  ret(g, x, y + e, w, e * 4.5, grad(g, 0, y + e, 0, y + e * 5.5, 'rgba(0,0,0,.55)', 'rgba(0,0,0,0)'));
  ret(g, x, y, w, e, c);
  ret(g, x, y, w, max(1, e * 0.25), claro(c, 0.35));
}

const PRODUTOS = [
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
const BEBIDAS = [
  ['garrafa', '#5a2f12', '#f4c542', 'CERVEJA', 0.085, 0.27],
  ['garrafa', '#e8e2c8', '#c0392b', 'CACHAÇA', 0.09, 0.31],
  ['garrafa', '#7a4a1c', '#f3ead8', 'CONHAQUE', 0.1, 0.29],
  ['garrafa', '#3f6b3a', '#f3ead8', 'VINHO', 0.085, 0.31],
  ['garrafa', '#dfe9ec', '#22304f', 'VODCA', 0.09, 0.3],
  ['garrafa', '#a5452a', '#ffe9b0', 'BITTER', 0.09, 0.28],
];
const GELADAS = [
  ['lata', '#c0392b', '#ffffff', 'COLA', 0.068, 0.125],
  ['lata', '#2f9a63', '#ffffff', 'GUARÁ', 0.068, 0.125],
  ['lata', '#e6b93a', '#7a1f1a', 'CEVADA', 0.068, 0.125],
  ['lata', '#22304f', '#59f0c2', 'TURBO', 0.056, 0.15],
  ['garrafa', '#f0f4f6', '#4aa3df', 'ÁGUA', 0.068, 0.22],
  ['garrafa', '#f08a24', '#ffffff', 'LARANJA', 0.075, 0.22],
];
const REMEDIO = ['#ffffff', '#e4f2f8', '#fdeee4', '#eaf5e6'];
const TARJA = ['#2f86c4', '#c0392b', '#3f8440', '#e9a21f', '#7a3fa0', '#1f7a6d'];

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
function fileira(g, s, q, lista, x0, x1, base, altura, junto = [3, 6]) {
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

// ---------------------------------------------------------------- módulos de fundo (g, largura, altura, { n })
const M = {
  mercado(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 91 + 7);
    parede(g, w, h, '#d8cfbd');
    ret(g, 0, 0, w, h, 'rgba(60,46,34,.35)');
    const v = [0.12, 0.56, 1.0, 1.42, 1.84];
    const a = 0.4;
    v.forEach((y, i) => {
      const base = h - y * s;
      ret(g, 0, base - a * s, w, a * s, 'rgba(24,18,14,.55)');
      fileira(
        g,
        s,
        q,
        i < 2 ? PRODUTOS.filter((p) => p[5] > 0.2) : PRODUTOS.filter((p) => p[5] < 0.29),
        0.04 * s,
        w - 0.04 * s,
        base,
        0.38,
      );
      tabua(g, 0, base, w, 0.03 * s, '#d9d2c4');
      for (let x = 0.12 * s; x < w; x += q.entre(0.5, 0.8) * s)
        redondo(g, x, base + 0.002 * s, 0.11 * s, 0.045 * s, 1, q.chance(0.3) ? '#ffe45e' : '#ffffff');
    });
  },
  bebida(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 53 + 3);
    parede(g, w, h, '#7d5a3a');
    for (const y of [1.0, 1.42, 1.84]) {
      const base = h - y * s;
      ret(
        g,
        0,
        base - 0.4 * s,
        w,
        0.4 * s,
        grad(g, 0, base - 0.4 * s, 0, base, 'rgba(20,10,6,.75)', 'rgba(60,34,18,.5)'),
      );
      fileira(g, s, q, BEBIDAS, 0.05 * s, w - 0.05 * s, base, 0.36, [2, 5]);
      tabua(g, 0, base, w, 0.035 * s, '#8a5a34');
    }
    ret(g, 0, h - 0.9 * s, w, 0.9 * s, '#efe9dc');
    for (let x = 0; x < w; x += 0.15 * s) ret(g, x, h - 0.9 * s, 1, 0.9 * s, 'rgba(60,50,40,.25)');
    for (let y = 0; y < 0.9; y += 0.15) ret(g, 0, h - y * s, w, 1, 'rgba(60,50,40,.25)');
  },
  geladeira(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 31 + 11);
    parede(g, w, h, '#d6dbe0');
    const n = max(1, round(w / s / 0.72));
    const L = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * L + 0.03 * s;
      const W = L - 0.06 * s;
      const y0 = h - 2.05 * s;
      redondo(g, x, y0, W, 2.0 * s, 0.03 * s, '#c0392b');
      letra(g, q.item(['GELADO', 'TRINCANDO', 'BEM GELADA']), x + W / 2, y0 + 0.12 * s, 0.17 * s, '#fff', W * 0.86);
      const ix = x + 0.04 * s;
      const iw = W - 0.08 * s;
      const iy = y0 + 0.24 * s;
      const ih = 1.6 * s;
      ret(g, ix, iy, iw, ih, grad(g, 0, iy, 0, iy + ih, '#f4fbff', '#a9c4d2'));
      for (let k = 0; k < 5; k++) {
        const base = iy + ih * ((k + 1) / 5) - 0.012 * s;
        fileira(
          g,
          s,
          q,
          GELADAS.filter((p) => p[5] < 0.24),
          ix + 2,
          ix + iw - 2,
          base,
          0.29,
          [3, 7],
        );
        ret(g, ix, base, iw, 0.012 * s, '#8fa3ad');
      }
      ret(
        g,
        ix,
        iy,
        iw,
        ih,
        grad(g, ix, iy, ix + iw, iy + ih, 'rgba(255,255,255,.34)', 'rgba(255,255,255,.02)', 'rgba(255,255,255,.12)'),
      );
      ret(g, ix + iw - 0.035 * s, iy + ih * 0.35, 0.02 * s, ih * 0.3, '#e6e9ec');
    }
  },
  paes(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 17 + 5);
    parede(g, w, h, '#efe3cb', 0.15 * s);
    for (const y of [0.62, 1.06, 1.5, 1.92]) {
      const base = h - y * s;
      const C = 0.62 * s;
      ret(g, 0, base - 0.4 * s, w, 0.4 * s, 'rgba(70,44,22,.45)');
      for (let x = 0.03 * s; x + C * 0.92 < w; x += C) {
        const tipo = floor(q.entre(0, 4.99));
        const cw = C * 0.92;
        const ch = 0.15 * s;
        if (tipo === 0) {
          for (let k = 0; k < 9; k++) {
            const px = x + cw * (0.08 + k * 0.105);
            g.save();
            g.translate(px, base - ch * 0.4);
            g.rotate(q.entre(-0.1, 0.1));
            redondo(
              g,
              -0.03 * s,
              -0.34 * s,
              0.06 * s,
              0.36 * s,
              0.03 * s,
              grad(g, -0.03 * s, 0, 0.03 * s, 0, '#8a5220', '#dc9a4c', '#9a5f28'),
            );
            for (let j = 1; j < 5; j++) ret(g, -0.018 * s, -0.33 * s + j * 0.07 * s, 0.036 * s, 0.012 * s, '#f0cf94');
            g.restore();
          }
        } else
          for (let f = 0; f < 3; f++)
            for (let k = 0; k < 6 - f; k++) {
              const px = x + cw * (0.1 + f * 0.07 + k * 0.16) + q.entre(-1, 1);
              const py = base - ch * 0.75 - f * 0.062 * s;
              const a = 0.056 * s;
              const b = 0.036 * s;
              const cor = [
                ['#c98238', '#f0c078'],
                ['#e0a552', '#f8dca0'],
                ['#8f5a2a', '#c48a4a'],
                ['#d8953f', '#fbe3b0'],
              ][tipo - 1];
              elipse(g, px, py + 1.5, a, b, 'rgba(60,30,10,.7)');
              const d = g.createRadialGradient(px - a * 0.3, py - b * 0.5, 1, px, py, a);
              d.addColorStop(0, cor[1]);
              d.addColorStop(1, cor[0]);
              elipse(g, px, py, a, b, d);
              if (tipo === 1) {
                g.strokeStyle = '#fae6bd';
                g.lineWidth = max(1, 0.008 * s);
                g.beginPath();
                g.moveTo(px - a * 0.6, py - b * 0.1);
                g.lineTo(px + a * 0.6, py - b * 0.3);
                g.stroke();
              }
              if (tipo === 4) elipse(g, px, py - b * 0.35, a * 0.4, b * 0.35, '#fffaf0');
            }
        redondo(g, x, base - ch, cw, ch, 0.02 * s, '#a87440');
        for (let k = 0; k < 7; k++) ret(g, x + (cw * k) / 7, base - ch, max(1, 0.006 * s), ch, 'rgba(50,28,10,.55)');
        for (let k = 1; k < 4; k++) ret(g, x, base - (ch * k) / 4, cw, max(1, 0.006 * s), 'rgba(255,226,170,.28)');
        redondo(g, x + cw * 0.34, base - ch * 0.74, cw * 0.32, ch * 0.5, 2, '#fffdf4');
        letra(g, q.item(['1,20', '2,50', '4,00', '6,90']), x + cw * 0.5, base - ch * 0.47, ch * 0.44, '#7a1f1a');
      }
      tabua(g, 0, base, w, 0.035 * s, '#b07b46');
    }
  },
  cardapio(g, w, h, pt) {
    const s = h / 2.55;
    const x = 0.1 * s;
    const y = h - 2.2 * s;
    const W = w - 0.2 * s;
    const A = 1.15 * s;
    parede(g, w, h, pt.parede ?? '#efe3cb', pt.parede ? 0 : 0.15 * s);
    redondo(g, x - 0.04 * s, y - 0.04 * s, W + 0.08 * s, A + 0.08 * s, 2, '#7d5430');
    ret(g, x, y, W, A, grad(g, 0, y, W, y + A, '#26302c', '#1b2320'));
    const l = pt.lista;
    letra(g, l[0], x + W / 2, y + 0.12 * s, 0.17 * s, '#ffd98a', W * 0.9, '700', '"Permanent Marker"');
    const e = (A - 0.27 * s) / (l.length - 1);
    g.textBaseline = 'middle';
    for (let i = 1; i < l.length; i++) {
      const [a, b] = l[i].split('|');
      const yy = y + 0.27 * s + (i - 0.5) * e;
      const f = min(0.125 * s, e * 0.86);
      g.font = `700 ${f}px Rubik,sans-serif`;
      g.fillStyle = '#f3efe4';
      g.textAlign = 'left';
      g.fillText(a, x + 0.08 * s, yy, W * 0.66);
      if (b) {
        g.textAlign = 'right';
        g.fillStyle = '#9be0a8';
        g.fillText(b, x + W - 0.08 * s, yy);
      }
    } // debaixo do quadro: bancada
    const b = h - 0.92 * s;
    ret(g, 0, b, w, 0.92 * s, grad(g, 0, b, 0, h, tom('#b07b46', 0.9), tom('#b07b46', 0.55)));
    ret(g, 0, b, w, 0.04 * s, '#e6e0d2');
    for (const k of [0.15, 0.4, 0.62, 0.8]) {
      const cx = w * k;
      if (k === 0.4) {
        redondo(
          g,
          cx - 0.2 * s,
          b - 0.36 * s,
          0.42 * s,
          0.36 * s,
          0.03 * s,
          grad(g, cx - 0.2 * s, 0, cx + 0.22 * s, 0, '#7d8287', '#e6e9ec', '#8f9499'),
        );
        ret(g, cx - 0.15 * s, b - 0.2 * s, 0.32 * s, 0.14 * s, '#2b2d30');
        elipse(g, cx - 0.1 * s, b - 0.29 * s, 0.03 * s, 0.03 * s, '#c0392b');
      } else
        for (let i = 0; i < 3; i++)
          redondo(
            g,
            cx + i * 0.075 * s,
            b - 0.09 * s,
            0.062 * s,
            0.09 * s,
            2,
            grad(g, cx + i * 0.075 * s, 0, cx + i * 0.075 * s + 0.062 * s, 0, '#cfc8b8', '#ffffff', '#b9b1a0'),
          );
    }
  },
  ferramentas(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 13 + 2);
    parede(g, w, h, '#a8adb0');
    ret(g, 0.06 * s, h - 2.15 * s, w - 0.12 * s, 1.15 * s, '#d8b483');
    g.fillStyle = 'rgba(80,52,24,.5)';
    for (let x = 0.1; x < w / s - 0.1; x += 0.07)
      for (let y = 1.05; y < 2.12; y += 0.07) g.fillRect(x * s, h - y * s, 1, 1);
    const chave = (x, y, L, c) => {
      g.save();
      g.translate(x, y);
      redondo(
        g,
        -0.013 * s,
        0,
        0.026 * s,
        L,
        2,
        grad(g, -0.013 * s, 0, 0.013 * s, 0, tom(c, 0.6), claro(c, 0.4), tom(c, 0.6)),
      );
      for (const e of [0, L]) {
        elipse(g, 0, e, 0.034 * s, 0.034 * s, c);
        elipse(g, 0, e, 0.016 * s, 0.016 * s, '#d8b483');
      }
      g.restore();
    };
    for (let i = 0; i < w / s / 0.09 - 3; i++)
      if (i % 9 < 6) chave(0.2 * s + i * 0.09 * s, h - 2.05 * s, (0.16 + (i % 9) * 0.025) * s, '#c4c9cd');
    for (let x = 0.24; x < w / s - 0.3; x += 0.42) {
      const t = floor(q.entre(0, 3.99));
      const X = x * s;
      const Yy = h - 1.52 * s;
      if (t === 0) {
        redondo(g, X, Yy, 0.035 * s, 0.3 * s, 3, '#a86b34');
        redondo(g, X - 0.06 * s, Yy - 0.02 * s, 0.155 * s, 0.07 * s, 2, '#5b6066');
      } else if (t === 1) {
        for (let k = 0; k < 4; k++) {
          redondo(g, X + k * 0.06 * s, Yy, 0.028 * s, 0.13 * s, 3, ['#c0392b', '#2f6fa8', '#e9b13b', '#3f8440'][k]);
          ret(g, X + k * 0.06 * s + 0.01 * s, Yy + 0.13 * s, 0.009 * s, 0.15 * s, '#c4c9cd');
        }
      } else if (t === 2) {
        g.strokeStyle = '#26252b';
        g.lineWidth = 0.05 * s;
        g.beginPath();
        g.arc(X + 0.13 * s, Yy + 0.14 * s, 0.14 * s, 0, PI * 2);
        g.stroke();
      } else {
        g.strokeStyle = '#8b8f94';
        g.lineWidth = 0.03 * s;
        g.beginPath();
        g.arc(X + 0.1 * s, Yy + 0.1 * s, 0.09 * s, 0, PI * 2);
        g.stroke();
        g.setLineDash([3, 3]);
        g.lineWidth = 0.02 * s;
        g.beginPath();
        g.arc(X + 0.1 * s, Yy + 0.1 * s, 0.115 * s, 0, PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
    }
    const b = h - 0.88 * s;
    ret(g, 0, b, w, 0.06 * s, '#5b4632');
    ret(g, 0, b + 0.06 * s, w, 0.82 * s, grad(g, 0, b, 0, h, '#8f2f28', '#4d1815'));
    for (let x = 0; x < w; x += 0.6 * s)
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = 'rgba(0,0,0,.45)';
        g.lineWidth = 1;
        g.strokeRect(x + 2, b + (0.09 + k * 0.25) * s, 0.6 * s - 4, 0.23 * s);
        ret(g, x + 0.2 * s, b + (0.13 + k * 0.25) * s, 0.2 * s, 0.022 * s, '#d0d4d8');
      }
    fileira(
      g,
      s,
      q,
      [
        ['garrafa', '#26252b', '#e9b13b', 'ÓLEO', 0.11, 0.24],
        ['lata', '#2f6fa8', '#ffffff', 'GRAXA', 0.12, 0.13],
        ['garrafa', '#c0392b', '#ffffff', 'FLUIDO', 0.08, 0.2],
      ],
      w * 0.55,
      w - 0.1 * s,
      b,
      0.26,
      [2, 4],
    );
  },
  espelho(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 7 + 1);
    const c = pt.cor ?? '#26252c';
    parede(g, w, h, pt.parede ?? '#d6dbe0');
    const n = max(1, round(w / s / 1.35));
    const L = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * L + 0.2 * s;
      const W = L - 0.4 * s;
      const y = h - 2.05 * s;
      const A = 1.05 * s;
      redondo(g, x - 0.05 * s, y - 0.05 * s, W + 0.1 * s, A + 0.1 * s, 0.05 * s, c);
      redondo(g, x, y, W, A, 0.02 * s, grad(g, x, y, x + W, y + A, '#eef5f8', '#9fb2bc', '#d9e4ea', '#8a9da8'));
      for (const lx of [x - 0.025 * s, x + W + 0.025 * s])
        for (let k = 0; k < 6; k++) {
          elipse(g, lx, y + A * (0.08 + k * 0.17), 0.042 * s, 0.042 * s, 'rgba(255,236,190,.5)');
          elipse(g, lx, y + A * (0.08 + k * 0.17), 0.026 * s, 0.026 * s, '#fffbe8');
        }
      const b = h - 0.86 * s;
      fileira(
        g,
        s,
        q,
        [
          ['garrafa', '#1d6fa5', '#fff', 'GEL', 0.06, 0.16],
          ['lata', '#e9e4da', '#c0392b', 'POMADA', 0.08, 0.06],
          ['garrafa', '#c2457e', '#fff', 'XAMPU', 0.065, 0.19],
          ['garrafa', '#e9b13b', '#26252c', 'ÓLEO', 0.05, 0.13],
        ],
        x,
        x + W,
        b,
        0.2,
        [1, 3],
      );
      tabua(g, i * L + 0.1 * s, b, L - 0.2 * s, 0.05 * s, '#3a2f2a');
      redondo(g, i * L + 0.12 * s, b + 0.05 * s, L - 0.24 * s, 0.42 * s, 2, tom('#5b4632', 0.9));
    }
  },
  cortes(g, w, h, pt) {
    const s = h / 2.55;
    parede(g, w, h, pt.parede ?? '#d6dbe0');
    const y = h - 2.12 * s;
    const A = 1.3 * s;
    redondo(g, 0.08 * s, y, w - 0.16 * s, A, 3, '#f4f1ea');
    letra(g, 'CORTES', w / 2, y + 0.11 * s, 0.16 * s, '#c0392b', w * 0.8);
    const nomes = ['DEGRADÊ', 'NEVOU', 'RISCA', 'TOPETE', 'JACA', 'SOCIAL'];
    for (let i = 0; i < 6; i++) {
      const cx = 0.08 * s + ((w - 0.16 * s) * ((i % 3) + 0.5)) / 3;
      const cy = y + (0.44 + floor(i / 3) * 0.53) * s;
      const R = 0.105 * s;
      elipse(g, cx, cy, R * 0.82, R * 1.08, ['#8f6148', '#c79a78', '#5f3f2e'][i % 3]);
      g.fillStyle = i === 1 ? '#efe6cf' : '#1b1512';
      g.beginPath();
      g.ellipse(cx, cy - R * 0.42, R * 0.9, R * (i === 3 ? 0.95 : 0.72), 0, PI, 0);
      g.fill();
      if (i === 2) ret(g, cx + R * 0.35, cy - R * 0.98, R * 0.1, R * 0.5, '#f0d8c0');
      letra(g, nomes[i], cx, cy + R * 1.45, 0.075 * s, '#26252c', w / 3.4);
    }
    letra(g, 'HOJE R$ 25', w / 2, h - 0.62 * s, 0.17 * s, '#26252c', w * 0.86);
  },
  roupa(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 19 + 4);
    parede(g, w, h, '#e9e4da');
    for (const y of [2.12, 1.08]) {
      const base = h - y * s;
      ret(g, 0.05 * s, base, w - 0.1 * s, 0.025 * s, '#4a4d52');
      for (let x = 0.12; x < w / s - 0.34; x += 0.2) {
        const c = q.item([
          '#1b1b20',
          '#f3f0e8',
          '#22304f',
          '#c0392b',
          '#2f6b57',
          '#8f8a80',
          '#d9b36b',
          '#5b2a7a',
          '#3f6fa8',
        ]);
        const X = x * s;
        const W = 0.42 * s;
        const A = 0.72 * s;
        const Y0 = base + 0.05 * s;
        g.save();
        g.shadowColor = 'rgba(0,0,0,.45)';
        g.shadowBlur = 5;
        g.shadowOffsetX = 2;
        g.fillStyle = grad(g, X, 0, X + W, 0, tom(c, 0.7), c, claro(c, 0.08), tom(c, 0.62));
        g.beginPath();
        g.moveTo(X + W * 0.36, Y0);
        g.quadraticCurveTo(X + W * 0.5, Y0 + 0.07 * s, X + W * 0.64, Y0);
        g.lineTo(X + W, Y0 + 0.13 * s);
        g.lineTo(X + W * 0.9, Y0 + 0.28 * s);
        g.lineTo(X + W * 0.79, Y0 + 0.22 * s);
        g.lineTo(X + W * 0.8, Y0 + A);
        g.lineTo(X + W * 0.2, Y0 + A);
        g.lineTo(X + W * 0.21, Y0 + 0.22 * s);
        g.lineTo(X + W * 0.1, Y0 + 0.28 * s);
        g.lineTo(X, Y0 + 0.13 * s);
        g.fill();
        g.restore();
        const e = q.entre(0, 1);
        if (e < 0.35)
          letra(
            g,
            q.item(['PATRÃO', 'CAPIVARA', 'VILA', 'UNIÃO']),
            X + W / 2,
            Y0 + 0.27 * s,
            0.085 * s,
            c === '#f3f0e8' ? '#1b1b20' : '#f3f0e8',
            W * 0.5,
          );
        else if (e < 0.5) ret(g, X + W * 0.22, Y0 + 0.34 * s, W * 0.57, 0.09 * s, claro(c, 0.55));
        else if (e < 0.62)
          for (let k = 0; k < 6; k++)
            ret(g, X + W * 0.21, Y0 + (0.24 + k * 0.08) * s, W * 0.58, 0.03 * s, claro(c, 0.4));
      }
    }
  },
  bones(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 23 + 9);
    parede(g, w, h, '#e9e4da');
    for (let l = 0; l < 3; l++)
      for (let x = 0.2; x < w / s - 0.12; x += 0.34) {
        const c = q.item(['#1b1b20', '#22304f', '#c0392b', '#f3f0e8', '#2f6b57', '#5b2a7a']);
        const X = x * s;
        const Yy = h - (1.92 - l * 0.32) * s;
        elipse(g, X, Yy + 0.09 * s, 0.13 * s, 0.045 * s, tom(c, 0.55));
        g.fillStyle = grad(g, X - 0.11 * s, 0, X + 0.11 * s, 0, tom(c, 0.65), claro(c, 0.18), tom(c, 0.6));
        g.beginPath();
        g.ellipse(X, Yy + 0.06 * s, 0.11 * s, 0.12 * s, 0, PI, 0);
        g.fill();
        redondo(g, X - 0.035 * s, Yy - 0.02 * s, 0.07 * s, 0.05 * s, 2, q.item(['#e9b13b', '#f3f0e8', '#c0392b']));
      }
    for (const y of [0.18, 0.48, 0.78]) {
      const base = h - y * s;
      for (let x = 0.1; x < w / s - 0.3; x += 0.36) {
        const c = q.item(['#f3f0e8', '#1b1b20', '#c0392b', '#8f8a80', '#3f6fa8']);
        const X = x * s;
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(X, base);
        g.lineTo(X, base - 0.1 * s);
        g.quadraticCurveTo(X + 0.03 * s, base - 0.15 * s, X + 0.1 * s, base - 0.12 * s);
        g.quadraticCurveTo(X + 0.16 * s, base - 0.06 * s, X + 0.27 * s, base - 0.05 * s);
        g.lineTo(X + 0.28 * s, base);
        g.fill();
        ret(g, X - 1, base - 0.02 * s, 0.285 * s, 0.022 * s, '#fbfaf6');
        ret(g, X + 0.08 * s, base - 0.075 * s, 0.09 * s, 0.014 * s, claro(c, 0.6));
      }
      tabua(g, 0.04 * s, base, w - 0.08 * s, 0.025 * s, '#b9bcc0');
    }
  },
  remedio(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 29 + 6);
    parede(g, w, h, '#f4f8fa');
    for (let k = 0; k < 7; k++) {
      const base = h - (0.14 + k * 0.29) * s;
      ret(g, 0, base - 0.26 * s, w, 0.26 * s, 'rgba(120,150,165,.28)');
      let x = 0.03 * s;
      while (x < w - 0.12 * s) {
        const L = q.entre(0.07, 0.15) * s;
        const A = q.entre(0.1, 0.2) * s;
        const c = q.item(REMEDIO);
        const t = q.item(TARJA);
        const n = 2 + floor(q.entre(0, 3.99));
        for (let i = 0; i < n && x + L < w - 2; i++) {
          ret(g, x, base - A, L * 0.96, A, grad(g, x, 0, x + L, 0, c, c, tom('#dfe6ea', 0.9)));
          ret(g, x, base - A * 0.45, L * 0.96, A * 0.2, t);
          ret(g, x + L * 0.12, base - A * 0.82, L * 0.6, A * 0.1, tom(t, 0.7));
          x += L;
        }
        x += 0.02 * s;
      }
      tabua(g, 0, base, w, 0.018 * s, '#ffffff');
    }
  },
  tintas(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 37 + 8);
    parede(g, w, h, '#c9b99c');
    for (const [y, A] of [
      [0.1, 0.42],
      [0.66, 0.42],
      [1.22, 0.3],
      [1.66, 0.3],
    ]) {
      const base = h - y * s;
      ret(g, 0, base - A * s, w, A * s, 'rgba(40,28,18,.5)');
      let x = 0.05 * s;
      while (x < w - 0.25 * s) {
        const L = A * 0.66 * s;
        const c = q.item(['#c0392b', '#2f6fa8', '#e9b13b', '#3f8440', '#d8622b', '#5b2a7a']);
        ret(g, x, base - A * 0.82 * s, L, A * 0.82 * s, cilindro(g, x, L, '#e8e8ea'));
        ret(g, x, base - A * 0.62 * s, L, A * 0.42 * s, cilindro(g, x, L, c));
        letra(g, 'TINTA', x + L / 2, base - A * 0.42 * s, A * 0.17 * s, '#fff', L * 0.8);
        elipse(g, x + L / 2, base - A * 0.82 * s, L / 2, L * 0.09, '#cfd2d6');
        x += L * 1.06;
      }
      tabua(g, 0, base, w, 0.04 * s, '#8a6440');
    }
  },
  telas(g, w, h, pt) {
    const s = h / 2.55;
    const q = sorteador(pt.n * 41 + 3);
    parede(g, w, h, '#3a3540');
    for (let x = 0; x < w; x += 2) ret(g, x, 0, 1, h, 'rgba(255,255,255,.012)');
    ret(g, 0, h - 2.2 * s, w, 0.03 * s, '#59f0c2');
    ret(
      g,
      0,
      h - 2.2 * s,
      w,
      0.3 * s,
      grad(g, 0, h - 2.2 * s, 0, h - 1.9 * s, 'rgba(89,240,194,.35)', 'rgba(89,240,194,0)'),
    );
    for (let x = 0.14; x < w / s - 0.6; x += 0.82) {
      const X = x * s;
      const Yy = h - 1.32 * s;
      const W = 0.6 * s;
      const A = 0.36 * s;
      redondo(g, X - 3, Yy - 3, W + 6, A + 6, 3, '#101014');
      const c = q.item([
        ['#1d4a96', '#7fd1ff', '#3f8440'],
        ['#7a1f1a', '#ffb347', '#26252b'],
        ['#5b2a7a', '#ff5aa8', '#1b1b2f'],
        ['#2f6b57', '#ffe45e', '#7bc67b'],
      ]);
      ret(g, X, Yy, W, A, grad(g, X, Yy, X, Yy + A, c[1], c[0], c[2]));
      for (let k = 0; k < 5; k++)
        ret(g, X + q.entre(0, 0.8) * W, Yy + q.entre(0.35, 0.8) * A, 0.06 * s, 0.05 * s, q.item(c));
      ret(g, X, Yy, W, 3, 'rgba(255,255,255,.6)');
      ret(g, X + W * 0.42, Yy + A + 3, W * 0.16, 0.08 * s, '#101014');
      redondo(g, X + 0.02 * s, h - 0.8 * s, 0.5 * s, 0.035 * s, 2, '#101014');
    }
    tabua(g, 0, h - 0.78 * s, w, 0.05 * s, '#26252c');
  },
  recepcao(g, w, h, pt) {
    const s = h / 2.55;
    parede(g, w, h, pt.parede ?? '#efe3cb');
    const y = h - 2.0 * s;
    redondo(g, w * 0.2, y, w * 0.6, 0.9 * s, 3, '#7d5430');
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 3; k++) {
        const x = w * (0.25 + i * 0.1);
        const Yy = y + (0.12 + k * 0.27) * s;
        letra(g, String((k + 1) * 10 + i + 1), x, Yy, 0.07 * s, '#f3ead8');
        ret(g, x - 0.01 * s, Yy + 0.05 * s, 0.018 * s, 0.09 * s, (i + k) % 3 ? '#e9b13b' : '#7d5430');
      }
  },
  policia(g, w, h) {
    const s = h / 2.55;
    const cx = w / 2;
    parede(g, w, h, '#d6dbe0');
    ret(g, 0, h - 1.05 * s, w, 1.05 * s, grad(g, 0, h - 1.05 * s, 0, h, '#34598a', '#22304f'));
    ret(g, 0, h - 1.07 * s, w, 0.03 * s, '#f4f1ea');
    const y = h - 2.05 * s;
    g.fillStyle = '#22304f';
    g.beginPath();
    g.moveTo(cx - 0.24 * s, y);
    g.lineTo(cx + 0.24 * s, y);
    g.lineTo(cx + 0.24 * s, y + 0.32 * s);
    g.quadraticCurveTo(cx + 0.2 * s, y + 0.55 * s, cx, y + 0.66 * s);
    g.quadraticCurveTo(cx - 0.2 * s, y + 0.55 * s, cx - 0.24 * s, y + 0.32 * s);
    g.fill();
    g.strokeStyle = '#e9c66b';
    g.lineWidth = 0.022 * s;
    g.stroke();
    elipse(g, cx, y + 0.27 * s, 0.12 * s, 0.12 * s, '#e9c66b');
    elipse(g, cx, y + 0.27 * s, 0.075 * s, 0.075 * s, '#22304f');
    letra(g, 'VILA', cx, y + 0.27 * s, 0.07 * s, '#e9c66b');
    letra(g, 'PROIBIDO FUMAR', w * 0.16, y + 0.2 * s, 0.09 * s, '#c0392b', w * 0.24);
    redondo(g, w * 0.74, y, w * 0.2, 0.62 * s, 2, '#a87440');
    for (let i = 0; i < 6; i++)
      ret(
        g,
        w * (0.755 + (i % 3) * 0.06),
        y + (0.06 + floor(i / 3) * 0.28) * s,
        w * 0.05,
        0.22 * s,
        ['#fff', '#fbf1dc', '#e4edf0'][i % 3],
      );
  },
  saude(g, w, h) {
    const s = h / 2.55;
    parede(g, w, h, '#eef6f3', 0.2 * s);
    ret(g, 0, h - 1.02 * s, w, 0.1 * s, '#3fa79f');
    const cart = (x, c, t, u) => {
      redondo(g, x, h - 2.05 * s, 0.62 * s, 0.85 * s, 2, '#fff');
      ret(g, x, h - 2.05 * s, 0.62 * s, 0.24 * s, c);
      letra(g, t, x + 0.31 * s, h - 1.93 * s, 0.13 * s, '#fff', 0.54 * s);
      letra(g, u, x + 0.31 * s, h - 1.55 * s, 0.1 * s, '#26252c', 0.54 * s);
      ret(g, x + 0.1 * s, h - 1.42 * s, 0.42 * s, 0.012 * s, '#b9bcc0');
      ret(g, x + 0.1 * s, h - 1.36 * s, 0.34 * s, 0.012 * s, '#b9bcc0');
    };
    cart(0.2 * s, '#2f86c4', 'VACINA', 'EM DIA?');
    cart(w * 0.4, '#c0392b', 'DENGUE', 'ÁGUA PARADA NÃO');
    cart(w * 0.72, '#3f8440', 'CVV 188', 'LIGUE, É GRÁTIS');
  },
  gondola(g, w, h, pt) {
    const s = h / 1.34;
    const q = sorteador(pt.n * 61 + 13);
    ret(g, 0, 0, w, h, '#cfc7b6');
    for (const y of [0.02, 0.36, 0.7, 1.02]) {
      const base = h - y * s;
      ret(g, 0, base - 0.31 * s, w, 0.31 * s, 'rgba(40,30,20,.5)');
      fileira(
        g,
        s,
        q,
        PRODUTOS.filter((p) => p[5] < 0.28),
        3,
        w - 3,
        base,
        0.3,
      );
      tabua(g, 0, base, w, 0.022 * s, '#e6e0d2');
    }
  },
};
const MODULO = 3.4; // largura-alvo de um módulo, em metros

// ---------------------------------------------------------------- a loja por dentro
const sf = (f, u0, u1, o0, o1, topo, base = -99) => {
  const a = f.p(u0, 0, o0);
  const b = f.p(u1, 0, o1);
  const c = poeCaixa(min(a[0], b[0]), max(a[0], b[0]), min(a[2], b[2]), max(a[2], b[2]), topo, base);
  return c;
};
const cil = (f, u, v, o, r0, r1, h, l, c, op, m = f.d) => {
  const p = f.p(u, v, o);
  m.cil(p[0], p[1], p[2], r0, r1, h, l, c, op);
};
const bola = (f, u, v, o, a, b, c, hex, op) => {
  const p = f.p(u, v, o);
  const s = f.dir === 's' || f.dir === 'n';
  f.d.bolota(p[0], p[1], p[2], s ? a : c, b, s ? c : a, hex, op);
};
const pinta = (f, nome, u0, u1, v0, v1, o, op = {}) =>
  K.mercadoria.naFachada(
    f,
    { desenho: M[nome], fundo: '#000', n: 0, px: round((u1 - u0) * 132), acesa: 0.55, ...op },
    u0,
    u1,
    v0,
    v1,
    o,
  );
/** Forra a parede do fundo com módulos: lista = [nome, opções, peso]. Módulo repetido não gasta atlas. */
function forra(f, a, b, h, lista, o) {
  const T = lista.reduce((s, l) => s + (l[2] ?? 1), 0);
  const L = b - a;
  let u = a;
  for (const [nome, op, peso = 1] of lista) {
    const w = (L * peso) / T;
    const n = max(1, round(w / MODULO));
    for (let i = 0; i < n; i++)
      pinta(f, nome, u + (w * i) / n, u + (w * (i + 1)) / n, 0, h, o, { n: 1 + (i % 2), ...op });
    u += w;
  }
}
/** Balcão com tampo, frente pintada de madeira ou azulejo, e vidro com doce em cima se pedir. */
function balcao(f, a, b, { cor = '#8a5a34', topo = '#e6e0d2', o = -1.75, fundo = 0.5, alto = 0.98, vidro = 0 } = {}) {
  f.caixa(a, b, 0, alto - 0.04, o - fundo, o, cor);
  f.caixa(a - 0.04, b + 0.04, alto - 0.04, alto, o - fundo - 0.03, o + 0.06, topo);
  f.quad(a, b, 0, 0.1, o + 0.005, escurece(cor, 0.45));
  for (let u = a + 0.5; u < b - 0.2; u += 0.5)
    f.quad(u - 0.008, u + 0.008, 0.1, alto - 0.05, o + 0.006, escurece(cor, 0.6), 1, 1, f.d);
  sf(f, a, b, o - fundo, o, f.y + alto + vidro);
  if (vidro) {
    const v0 = alto;
    const v1 = alto + vidro;
    for (let u = a + 0.16; u < b - 0.1; u += 0.27) {
      const t = floor(((u * 7.3) % 5) + 5) % 5;
      const c = ['#7a3f1c', '#f3dfb4', '#c0392b', '#e9b13b', '#f6efe0'][t];
      cil(f, u, v0 + 0.02, o - 0.24, 0.1, 0.09, 0.07, 10, c, { topo: t === 2 ? '#fff3ee' : claro10(c) });
      if (vidro > 0.3)
        bola(f, u + 0.05, v0 + 0.25, o - 0.24, 0.075, 0.045, 0.06, ['#c98238', '#e0a552', '#8f5a2a'][t % 3], {
          det: 1,
          irreg: 0.05,
        });
    }
    if (vidro > 0.3) f.caixa(a + 0.02, b - 0.02, v0 + 0.19, v0 + 0.205, o - fundo + 0.04, o - 0.06, '#dfe9ec', {}, f.d);
    for (const u of [a + 0.01, b - 0.03]) f.caixa(u, u + 0.02, v0, v1, o - fundo + 0.02, o - 0.02, '#c9ccd1', {}, f.d);
    f.caixa(a, b, v1, v1 + 0.02, o - fundo + 0.02, o - 0.02, '#dfe9ec', {}, f.d);
    f.caixa(a, b, v0, v0 + 0.02, o - 0.05, o - 0.02, '#c9ccd1', {}, f.d);
  }
}
const claro10 = (c) => {
  const n = parseInt(c.slice(1), 16);
  const m = (v) => round(v + (255 - v) * 0.25);
  return '#' + ((1 << 24) | (m(n >> 16) << 16) | (m((n >> 8) & 255) << 8) | m(n & 255)).toString(16).slice(1);
};
const banqueta = (f, u, o, c = '#c0392b') => {
  cil(f, u, 0, o, 0.17, 0.15, 0.03, 10, '#5b6066');
  cil(f, u, 0.03, o, 0.025, 0.025, 0.66, 6, '#c9ccd1', { tampas: false });
  cil(f, u, 0.69, o, 0.17, 0.17, 0.07, 12, c);
};
const cadeira = (f, u, o, c, olha = 1) => {
  f.caixa(u - 0.22, u + 0.22, 0.42, 0.47, o - 0.22, o + 0.22, c, {}, f.d);
  f.caixa(u - 0.22, u + 0.22, 0.52, 0.92, o - olha * 0.22 - 0.02, o - olha * 0.22 + 0.02, c, {}, f.d);
  for (const a of [-0.19, 0.16])
    for (const b of [-0.19, 0.16]) f.caixa(u + a, u + a + 0.03, 0, 0.42, o + b, o + b + 0.03, '#8b8f94', {}, f.d);
};
function mesinha(f, u, o, c, tampo = '#f3ead8') {
  cil(f, u, 0, o, 0.22, 0.2, 0.03, 10, '#5b6066');
  cil(f, u, 0.03, o, 0.03, 0.03, 0.7, 6, '#8b8f94', { tampas: false });
  f.caixa(u - 0.36, u + 0.36, 0.73, 0.77, o - 0.36, o + 0.36, tampo, {}, f.d);
  cadeira(f, u, o - 0.62, c, 1);
  cadeira(f, u, o + 0.62, c, -1);
  sf(f, u - 0.36, u + 0.36, o - 0.36, o + 0.36, f.y + 0.8);
}
const pneu = (f, u, v, o, c = '#26252b') => {
  const p = f.p(u, v, o);
  const e = f.dir === 's' || f.dir === 'n' ? 'z' : 'x';
  f.d.cil(p[0] - (e === 'x' ? 0.06 : 0), p[1], p[2] - (e === 'z' ? 0.06 : 0), 0.3, 0.3, 0.12, 18, c, {
    eixo: e,
    topo: '#1b1b20',
  });
};
const poltrona = (f, u, o) => {
  cil(f, u, 0, o, 0.26, 0.22, 0.05, 14, '#c9ccd1');
  cil(f, u, 0.05, o, 0.05, 0.05, 0.36, 8, '#c9ccd1', { tampas: false });
  f.caixa(u - 0.26, u + 0.26, 0.41, 0.54, o - 0.24, o + 0.26, '#7a1f1a', {}, f.d);
  f.caixa(u - 0.24, u + 0.24, 0.54, 1.16, o + 0.2, o + 0.32, '#7a1f1a', {}, f.d);
  f.caixa(u - 0.13, u + 0.13, 1.18, 1.36, o + 0.23, o + 0.31, '#7a1f1a', {}, f.d);
  for (const s of [-1, 1])
    f.caixa(u + s * 0.3 - 0.035, u + s * 0.3 + 0.035, 0.66, 0.72, o - 0.2, o + 0.24, '#26252c', {}, f.d);
  f.caixa(u - 0.2, u + 0.2, 0.12, 0.16, o - 0.5, o - 0.34, '#c9ccd1', {}, f.d);
  sf(f, u - 0.3, u + 0.3, o - 0.3, o + 0.32, f.y + 1.1);
};
function arara(f, u, o) {
  for (const s of [-0.62, 0.62]) {
    f.caixa(u + s - 0.015, u + s + 0.015, 0, 1.45, o - 0.015, o + 0.015, '#4a4d52', {}, f.d);
    f.caixa(u + s - 0.015, u + s + 0.015, 0, 0.03, o - 0.24, o + 0.24, '#4a4d52', {}, f.d);
  }
  f.caixa(u - 0.62, u + 0.62, 1.43, 1.46, o - 0.012, o + 0.012, '#c9ccd1', {}, f.d);
  const C = ['#1b1b20', '#f3f0e8', '#22304f', '#c0392b', '#2f6b57', '#d9b36b', '#5b2a7a', '#8f8a80'];
  for (let k = 0; k < 11; k++)
    f.caixa(
      u - 0.54 + k * 0.105,
      u - 0.5 + k * 0.105,
      0.72,
      1.39,
      o - 0.23,
      o + 0.23,
      C[(k * 3 + floor(u * 5)) & 7],
      {},
      f.d,
    );
  sf(f, u - 0.64, u + 0.64, o - 0.22, o + 0.22, f.y + 1.4);
}

const PISO = { padaria: '#d9d3c6', mercado: '#c7beb0', oficina: '#8d8a86', bar: '#b9b4aa', lan: '#8d8a86' };
const PAREDE = {
  padaria: '#efe9dc',
  oficina: '#d6dbe0',
  barbearia: '#d6dbe0',
  salao: '#f3dfe6',
  acai: '#e9dcc6',
  bar: '#e9dcc6',
  farmacia: '#e4edf0',
  lan: '#3a3540',
  saude: '#d9e6df',
  delegacia: '#d6dbe0',
};
const LISTA = {
  padaria: [
    'PADARIA DONA CIDA',
    'PÃO FRANCÊS|1,20',
    'PÃO NA CHAPA|5,00',
    'MISTO QUENTE|9,00',
    'CAFÉ PINGADO|4,00',
    'BOLO DE FUBÁ|7,00',
  ],
  acai: ['AÇAÍ DO SOL', 'COPO 300 ML|12,00', 'COPO 500 ML|17,00', 'BARCA|39,00', 'LEITE EM PÓ|2,00', 'BANANA|2,00'],
  bar: ['HOJE TEM', 'TORRESMO|15,00', 'CALDO DE FEIJÃO|10,00', 'PASTEL|7,00', 'LITRÃO|14,00', 'FIADO|NÃO'],
  lanche: ['PONTO FINAL', 'COXINHA|7,00', 'CALDO DE CANA|8,00', 'X-TUDO|22,00', 'PF DO DIA|20,00', 'CAFÉ|3,00'],
};
const ARRUMA = {
  padaria(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['paes', {}, 1.5],
        ['cardapio', { lista: LISTA.padaria }, 0.8],
        ['geladeira', {}, 0.6],
      ],
      o,
    );
    balcao(f, a + 1.2, (a + b) / 2 - 0.6, { vidro: 0.42, cor: '#8f2f28' });
    balcao(f, (a + b) / 2 + 0.6, b - 0.5, { vidro: 0.42, cor: '#8f2f28' });
    f.caixa(
      (a + b) / 2 + 0.75,
      (a + b) / 2 + 1.15,
      0.98 + 0.44,
      1.7,
      -2.15,
      -1.85,
      '#3a3f45',
      { topo: '#5b6066' },
      f.d,
    );
  },
  mercado(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['mercado', {}, 1.5],
        ['geladeira', {}, 0.9],
      ],
      o,
    );
    for (const u of [a + (b - a) * 0.3, a + (b - a) * 0.62]) {
      f.caixa(u - 0.9, u + 0.9, 0, 1.4, -1.75, -1.35, '#d9d2c4');
      pinta(f, 'gondola', u - 0.9, u + 0.9, 0.04, 1.38, -1.34, { n: 1 });
      sf(f, u - 0.9, u + 0.9, -1.75, -1.35, f.y + 1.42);
    }
    balcao(f, b - 1.6, b - 0.35, { cor: '#1f7a4d' });
  },
  oficina(f, a, b, h, o) {
    forra(f, a, b, h, [['ferramentas', {}, 1]], o);
    for (let k = 0; k < 4; k++)
      pneu(f, a + 0.5 + (k % 2) * 0.1, 0.3 + k * 0.0 + (k > 1 ? 0.58 : 0), -2.7 + (k % 2) * 0.16);
    for (let k = 0; k < 3; k++) pneu(f, b - 0.7 - k * 0.7, 1.95, o + 0.2);
    f.caixa(b - 1.2, b - 0.5, 0, 0.82, -2.9, -2.45, '#8f2f28', { topo: '#5b6066' }, f.d);
    sf(f, b - 1.2, b - 0.5, -2.9, -2.45, f.y + 0.84);
    f.quad(a + 2.2, a + 2.25, 0, h, 0, '#5b6066', 1, 1, f.d);
    const p = f.p((a + b) / 2 + 1.6, 0.004, -1.7);
    f.d.quad(
      [p[0] - 1, p[1], p[2] + 0.5],
      [p[0] + 0.9, p[1], p[2] + 0.6],
      [p[0] + 1.1, p[1], p[2] - 0.5],
      [p[0] - 0.8, p[1], p[2] - 0.6],
      '#57545a',
    );
  },
  barbearia(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['espelho', {}, 2],
        ['cortes', {}, 0.7],
      ],
      o,
    );
    const n = 2;
    for (let i = 0; i < n; i++) poltrona(f, a + (((b - a) * 2) / 2.7) * ((i + 0.5) / n), -2.2);
    for (const u of [b - 1.5, b - 0.95, b - 0.4]) cadeira(f, u, -2.7, '#26252c', 1);
  },
  salao(f, a, b, h, o) {
    forra(f, a, b, h, [['espelho', { cor: '#c2457e', parede: '#f3dfe6' }, 1]], o);
    for (const k of [0.25, 0.75]) poltrona(f, a + (b - a) * k, -2.2);
    for (const k of [0.25, 0.75]) {
      bola(f, a + (b - a) * k + 0.75, 1.55, -2.75, 0.2, 0.2, 0.2, '#f6efe0', { det: 2, irreg: 0 });
      cil(f, a + (b - a) * k + 0.75, 0, -2.75, 0.03, 0.03, 1.4, 6, '#c9ccd1', { tampas: false });
    }
  },
  acai(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['cardapio', { lista: LISTA.acai, parede: '#d9c2ea' }, 1],
        ['geladeira', {}, 0.7],
      ],
      o,
    );
    balcao(f, a + 1, b - 0.5, { cor: '#5b2a7a', topo: '#f3ead8' });
    for (let u = a + 1.7; u < b - 1; u += 1.2) banqueta(f, u, -1.35, '#ffe45e');
    for (let k = 0; k < 4; k++) {
      bola(f, b - 1.4 + k * 0.17, 1.06, -2.0, 0.12, 0.05, 0.05, '#f0c93a', { det: 1, irreg: 0.1 });
      cil(f, a + 1.5 + k * 0.17, 0.98, -2.05, 0.05, 0.065, 0.16, 10, '#5b2a7a', { topo: '#3a1550' });
    }
  },
  bar(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['geladeira', {}, 0.5],
        ['bebida', {}, 1.2],
        ['cardapio', { lista: LISTA.bar, parede: '#e9dcc6' }, 0.7],
      ],
      o,
    );
    balcao(f, a + 2, b - 1.1, { cor: '#6b3f22', topo: '#b9853f' });
    for (let u = a + 2.6; u < b - 1.4; u += 0.95) banqueta(f, u, -1.35, '#7a1f1a');
    for (let k = 0; k < 3; k++) cil(f, a + 3 + k * 2.1, 0.98, -2, 0.035, 0.035, 0.2, 8, '#5a2f12', { topo: '#e9b13b' });
  },
  lanche(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['cardapio', { lista: LISTA.lanche }, 1],
        ['bebida', {}, 0.6],
        ['geladeira', {}, 0.6],
      ],
      o,
    );
    balcao(f, a + 1.1, b - 0.5, { vidro: 0.3, cor: '#d8622b' });
    mesinha(f, a + 1, -0.75, '#c0392b');
  },
  farmacia(f, a, b, h, o) {
    forra(f, a, b, h, [['remedio', {}, 1]], o);
    balcao(f, a + 1, b - 1, { cor: '#dfe9ec', topo: '#ffffff' });
    f.caixa(b - 2.1, b - 1.7, 0.98, 1.3, -2.1, -1.9, '#26252c', {}, f.d);
  },
  construcao(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['tintas', {}, 1.2],
        ['ferramentas', { n: 3 }, 0.8],
      ],
      o,
    );
    for (let k = 0; k < 9; k++)
      bola(f, a + 0.6 + (k % 3) * 0.12, 0.13 + floor(k / 3) * 0.2, -1.5 - (k % 3) * 0.5, 0.34, 0.12, 0.22, '#b9b0a2', {
        det: 1,
        irreg: 0.1,
        semente: k,
      });
    sf(f, a + 0.2, a + 1.1, -2.8, -1.2, f.y + 0.7);
    for (let k = 0; k < 6; k++)
      cil(
        f,
        b - 0.35 - (k % 3) * 0.1,
        0,
        -2.6 + floor(k / 3) * 0.12,
        0.045,
        0.045,
        2.3,
        8,
        k % 2 ? '#dfe1e2' : '#a86b34',
      );
    balcao(f, (a + b) / 2 - 0.4, b - 1, { cor: '#d8622b' });
  },
  lan(f, a, b, h, o) {
    forra(f, a, b, h, [['telas', {}, 1]], o);
    for (let u = a + 0.55; u < b - 0.3; u += 0.86) {
      cadeira(f, u, -2.45, u % 1.7 > 0.85 ? '#59f0c2' : '#26252c', -1);
    }
    f.caixa(a, b, 0.72, 0.77, o, o + 0.55, '#26252c');
    sf(f, a, b, o, o + 0.55, f.y + 0.8);
  },
  roupa(f, a, b, h, o) {
    forra(
      f,
      a,
      b,
      h,
      [
        ['roupa', {}, 1.3],
        ['bones', {}, 0.8],
      ],
      o,
    );
    arara(f, a + 1.6, -1.5);
    arara(f, a + 3.9, -1.5);
    balcao(f, b - 2.6, b - 1.0, { cor: '#26252c' });
  },
  pousada(f, a, b, h, o) {
    forra(f, a, b, h, [['recepcao', {}, 1]], o);
    balcao(f, a + 2, b - 2, { cor: '#1d6fa5' });
    cadeira(f, a + 0.6, -2.6, '#c98d52', 1);
    cadeira(f, a + 1.2, -2.6, '#c98d52', 1);
  },
  delegacia(f, a, b, h, o) {
    const c = (a + b) / 2;
    forra(f, a, b, h, [['policia', {}, 1]], o);
    balcao(f, c - 2.4, c + 2.4, { cor: '#34598a', topo: '#f4f1ea', alto: 1.05 });
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) cadeira(f, c + s * (4.2 + k * 0.62), -2.8, '#22304f', 1);
    f.caixa(c - 0.9, c - 0.4, 1.05, 1.4, -2.05, -1.98, '#26252c', {}, f.d);
  },
  saude(f, a, b, h, o) {
    const c = (a + b) / 2;
    forra(f, a, b, h, [['saude', {}, 1]], o);
    balcao(f, c - 2, c + 2, { cor: '#3fa79f', topo: '#ffffff' });
    for (const s of [-1, 1])
      for (let l = 0; l < 2; l++)
        for (let k = 0; k < 5; k++) cadeira(f, c + s * (3.6 + k * 0.62), -2.8 + l * 1.3, '#3fa79f', 1);
  },
};

/** Onde o freguês encosta, contado no vão [a, b] da loja. Fica longe de quem tem nome (Cida, Luana, Tião, Neco), para comprar e conversar não brigarem pelo mesmo botão. */
const ENCOSTA = {
  padaria: (a, b) => (a + b) / 2 - 3.5,
  mercado: (a, b) => b - 0.97,
  oficina: (a, b) => (a + b) / 2 - 4.3,
  barbearia: (a, b) => a + (b - a) * 0.37,
  acai: (a, b) => (a + b) / 2 + 2.7,
  bar: (a, b) => (a + b) / 2 + 3,
  roupa: (a, b) => b - 1.8,
};
const bonito = (t) =>
  t
    .toLowerCase()
    .replace(/(^|[\s&])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
    .replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
/** Anota um balcão na medida do mundo. Mapa grande, compra e missão usam a mesma lista (mundo.pontos.balcoes). yaw = para onde o freguês olha. */
export function anotaBalcao(tipo, nome, compra, vende) {
  const [x, z] = aqui(...compra);
  const [vx, vz] = aqui(...vende);
  const yaw = Math.atan2(vx - x, vz - z);
  (K.pontos.balcoes ??= []).push({ tipo, nome: bonito(nome), x, z, yaw, vende: { x: vx, z: vz, yaw: yaw + PI } });
}
export function balcaoDaLoja(f, tipo, nome, u, o, oVende) {
  const a = f.p(u, 0, o);
  const b = f.p(u, 0, oVende);
  anotaBalcao(tipo, nome, [a[0], a[2]], [b[0], b[2]]);
}

/** Abre o térreo entre u0 e u1 e arruma por dentro conforme o tipo. h = altura do vão. Devolve o que sobrou de fachada fechada. */
export function comercio(m, f, u0, u1, h, tipo, brilho = '#ffdca8', nome = '') {
  const P = FUNDO;
  const piso = PISO[tipo] ?? '#d9d3c6';
  const c = PAREDE[tipo] ?? '#e8ddc8';
  const p = (u, v, o) => f.p(u, v, o);
  const fundo = -P;
  m.quad(p(u0, 0.012, 0), p(u1, 0.012, 0), p(u1, 0.012, fundo), p(u0, 0.012, fundo), piso, 1, 0.72); // piso
  m.quad(p(u0, h, fundo), p(u1, h, fundo), p(u1, h, 0), p(u0, h, 0), '#d9d2c4', 0.55, 0.8); // teto
  m.quad(p(u0, 0, 0), p(u0, 0, fundo), p(u0, h, fundo), p(u0, h, 0), c, 0.72, 0.8);
  m.quad(p(u1, 0, fundo), p(u1, 0, 0), p(u1, h, 0), p(u1, h, fundo), c, 0.72, 0.8);
  f.quad(u0, u1, 0, h, fundo, c, 0.6, 0.7);
  const L = f.larg / 2;
  const larga = u1 - u0;
  for (const k of larga > 9 ? [1 / 4, 3 / 4] : [1 / 2]) {
    const u = u0 + larga * k;
    m.quad(
      p(u - 0.6, h - 0.015, -1.95),
      p(u + 0.6, h - 0.015, -1.95),
      p(u + 0.6, h - 0.015, -1.75),
      p(u - 0.6, h - 0.015, -1.75),
      '#fbfdff',
    );
    const q = p(u, h - 0.25, -1.6);
    luz(q[0], q[1], q[2], brilho, 6.5, 1.15, 0, true);
  }
  if (larga > 9) {
    const u = (u0 + u1) / 2;
    f.caixa(u - 0.14, u + 0.14, 0, h, -0.32, -0.04, '#d9d2c4');
    sf(f, u - 0.14, u + 0.14, -0.32, -0.04, f.y + h + 0.17);
  } // pilar no meio do vão
  sf(f, -L, u0, fundo, 0, f.y + h + 0.17);
  sf(f, u1, L, fundo, 0, f.y + h + 0.17);
  (ARRUMA[tipo] ?? ARRUMA.mercado)(f, u0, u1, h, fundo + 0.02);
  if (nome) balcaoDaLoja(f, tipo, nome, (ENCOSTA[tipo] ?? ((a, b) => (a + b) / 2))(u0, u1), -1.05, -2.62);
}
export { FUNDO, M as MODULOS, pinta };
/** Vendinha de beco: não tem fundo para entrar; a prateleira pintada fica logo atrás do balcão. */
export function vendinha(f, u0, u1, h) {
  const n = 1 + floor(mundo.entre(0, 1.99));
  f.quad(u0, u1, 0, h, 0.02, '#3a2c22', 0.8, 1);
  pinta(f, n === 1 ? 'mercado' : 'bebida', u0 + 0.05, u1 - 0.05, 0, h, 0.035, {
    n,
    px: round(min(u1 - u0, 3.6) * 118),
  });
  f.caixa(u0 + 0.05, u1 - 0.05, 0, 0.9, 0.05, 0.42, '#8a5a34', { topo: '#e6e0d2' });
}
