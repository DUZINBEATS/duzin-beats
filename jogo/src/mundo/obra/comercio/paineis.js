// Cada painel que forra o fundo de uma loja: prateleira de pão, geladeira, ferramenta, cardápio.
import { sorteador } from '../../../nucleo/util.js';
import {
  tom,
  claro,
  ret,
  redondo,
  elipse,
  grad,
  cilindro,
  letra,
  parede,
  tabua,
  PRODUTOS,
  BEBIDAS,
  GELADAS,
  REMEDIO,
  TARJA,
  fileira,
} from './produtos.js';

const { PI, min, max, round, floor } = Math;

// ---------------------------------------------------------------- módulos de fundo (g, largura, altura, { n })
export const M = {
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
