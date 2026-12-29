// Estampa de roupa, boné, bag e tatuagem: cada uma é desenhada em metros, na tela do molde, quando alguém veste.
//   R = claridade (128 neutro), G = quanto entra a cor 2, B = quanto entra a cor 3. Tatuagem usa só o R (escuro = tinta).
// A tela tem 1,2 m de lado: frente (x de −.3 a .3) à esquerda, costas à direita, mangas na faixa de baixo.
// Todas as marcas e desenhos daqui são inventados para o jogo.
import * as THREE from 'three';
import { sorteador } from '../nucleo/util.js';
import { folga } from '../nucleo/folga.js';
import { mede } from '../nucleo/diario.js';
import { folha } from '../grafico/folha.js';

const { PI, sin, cos, abs } = Math;
const A = '#80ff00';
const B = '#8000ff';
const N0 = '#800000';
const C = (v, g = 0, b = 0) => `rgb(${v},${g},${b})`; // cor 2, cor 3, tecido
const COND = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';

/** Ferramentas de desenho em metros. y é a altura no corpo (1,35 = peito). */
function lapis(g, N) {
  const e = N / 1.2;
  const d = {
    g,
    e,
    fundo(cor = N0) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = cor;
      g.fillRect(0, 0, N, N);
    },
    _corta(x, y, w, h, faz, m) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.setTransform(...m);
      faz(d);
      g.restore();
    },
    frente(faz) {
      d._corta(0, 0, N / 2, N * 0.71, faz, [e, 0, 0, -e, 0.3 * e, N * 0.71 + 0.75 * e]);
    },
    costas(faz) {
      d._corta(N / 2, 0, N / 2, N * 0.71, faz, [e, 0, 0, -e, N / 2 + 0.3 * e, N * 0.71 + 0.75 * e]);
    }, // nas costas, x cresce para a direita de quem olha
    volta(faz) {
      d.frente(faz);
      d.costas(faz);
    },
    /** manga: x = distância do ombro (0 a .6 m), y = volta do braço (−.5 a .5; 0 = lado de fora). lado 1 = esquerda, -1 = direita, 0 = as duas */
    manga(lado, faz) {
      for (const s of lado ? [lado] : [1, -1])
        d._corta(s > 0 ? 0 : N / 2, N * 0.715, N / 2, N * 0.285, faz, [
          N / 2 / 0.6,
          0,
          0,
          -N * 0.285,
          s > 0 ? 0 : N / 2,
          N * (0.715 + 0.1425),
        ]);
    },
    faixa(cor, ...p) {
      g.fillStyle = cor;
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    },
    risco(cor, larg, ...p) {
      g.strokeStyle = cor;
      g.lineWidth = larg;
      g.lineCap = 'butt';
      g.lineJoin = 'round';
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    },
    ret(cor, x, y, w, h) {
      g.fillStyle = cor;
      g.fillRect(x, y, w, h);
    },
    texto(
      cor,
      t,
      x,
      y,
      alt,
      { peso = 800, estilo = '', familia = COND, giro = 0, larg, alinha = 'center', risca } = {},
    ) {
      g.save();
      g.translate(x, y);
      g.rotate(giro);
      g.scale(1, -1);
      g.scale(alt / 100, alt / 100);
      g.font = `${estilo} ${peso} 138px ${familia}`;
      g.textAlign = alinha;
      g.textBaseline = 'middle';
      if (risca) {
        g.lineWidth = risca * 100;
        g.strokeStyle = cor;
        g.lineJoin = 'round';
        g.strokeText(t, 0, 0);
      } else {
        g.fillStyle = cor;
        g.fillText(t, 0, 6, larg ? (larg / alt) * 100 : undefined);
      }
      g.restore();
    },
  };
  return d;
}
/** Capivara de perfil, deitada na água: o bichinho da marca CAPIVARA. l = comprimento em metros. */
function capivara(d, x, y, l, cor, olho = N0) {
  const g = d.g;
  g.save();
  g.translate(x, y);
  g.scale(l, l);
  g.fillStyle = cor;
  g.beginPath();
  g.moveTo(-0.5, -0.18);
  g.bezierCurveTo(-0.52, 0.12, -0.3, 0.22, -0.05, 0.19);
  g.bezierCurveTo(0.06, 0.19, 0.12, 0.25, 0.17, 0.27);
  g.lineTo(0.19, 0.34);
  g.lineTo(0.25, 0.28);
  g.bezierCurveTo(0.36, 0.28, 0.46, 0.22, 0.49, 0.14);
  g.bezierCurveTo(0.52, 0.04, 0.46, 0.0, 0.34, -0.01);
  g.bezierCurveTo(0.28, -0.02, 0.26, -0.1, 0.25, -0.18);
  g.closePath();
  g.fill();
  g.lineWidth = 0.05;
  g.strokeStyle = cor;
  g.beginPath();
  g.moveTo(-0.55, -0.28);
  g.quadraticCurveTo(-0.38, -0.22, -0.2, -0.28);
  g.quadraticCurveTo(0, -0.34, 0.2, -0.28);
  g.quadraticCurveTo(0.35, -0.23, 0.5, -0.28);
  g.stroke();
  g.fillStyle = olho;
  g.beginPath();
  g.arc(0.3, 0.17, 0.022, 0, 7);
  g.fill();
  g.restore();
}
const patrao = (d, x, y, alt, cor, o) => {
  d.texto(cor, 'PATRÃO', x, y, alt, { peso: 800, ...o });
};
/** Tecido usado: manchas de claridade bem leves. */
function uso(g, N, forca = 6, s = 3) {
  const r = sorteador(s);
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 70; i++) {
    const x = r() * N;
    const y = r() * N;
    const q = (0.05 + r() * 0.14) * N;
    const v = r() > 0.5 ? 255 : 0;
    const f = g.createRadialGradient(x, y, 0, x, y, q);
    f.addColorStop(0, `rgba(${v},0,0,${forca / 255})`);
    f.addColorStop(1, `rgba(${v},0,0,0)`);
    g.fillStyle = f;
    g.fillRect(x - q, y - q, 2 * q, 2 * q);
  }
}

const PANOS = {
  // ---- PATRÃO: as quatro peças da vitrine
  patraoDiagonal(d) {
    // recorte na diagonal: uma faixa cheia e um feixe de seis linhas finas
    const corta = (x0) => {
      d.faixa(A, [-0.34, 1.145 + x0], [0.34, 1.325 + x0], [0.34, 1.293 + x0], [-0.34, 1.113 + x0]);
      for (let i = 0; i < 6; i++) {
        const y = 1.1 - i * 0.0085 + x0;
        d.risco(B, 0.003, [-0.34, y], [0.34, y + 0.18]);
      }
    };
    d.frente(() => {
      corta(0.03);
      patrao(d, 0.075, 1.375, 0.02, A);
    });
    d.costas(() => {
      corta(0.03);
    });
    d.manga(0, () => {
      d.ret(A, 0.135, -0.5, 0.01, 1);
      for (let i = 0; i < 3; i++) d.ret(B, 0.152 + i * 0.008, -0.5, 0.0028, 1);
    });
  },
  patraoFaixa(d) {
    d.volta(() => {
      d.ret(A, -0.34, 1.392, 0.68, 0.0065);
      d.ret(A, -0.34, 1.29, 0.68, 0.0065);
    });
    d.frente(() => patrao(d, 0, 1.342, 0.062, A, { larg: 0.3 }));
    d.manga(0, (q) => {
      q.risco(A, 0.0065, [0.03, -0.5], [0.085, 0], [0.03, 0.5]);
      q.risco(A, 0.0065, [0.125, -0.5], [0.18, 0], [0.125, 0.5]);
    });
  },
  patraoFita(d) {
    d.frente(() => {
      const x = 0.062;
      d.ret(A, x - 0.021, 0.7, 0.014, 0.95);
      d.ret(C(210), x - 0.007, 0.7, 0.014, 0.95);
      d.ret(B, x + 0.007, 0.7, 0.014, 0.95);
      d.ret(N0, x - 0.024, 1.205, 0.048, 0.17);
      patrao(d, x, 1.29, 0.03, A, { giro: PI / 2 });
    });
    d.costas(() => patrao(d, 0, 1.44, 0.016, A));
  },
  patraoZiper(d) {
    d.frente(() => {
      for (const s of [1, -1]) {
        d.ret(A, s * 0.013 - 0.0022, 1.3, 0.0044, 0.3);
        d.ret(A, s * 0.021 - 0.0022, 1.3, 0.0044, 0.3);
      }
      d.ret(C(90), -0.004, 1.3, 0.008, 0.3);
      patrao(d, 0.082, 1.345, 0.014, A);
    });
    d.volta(() => {
      for (const s of [1, -1]) d.risco(A, 0.0045, [s * 0.055, 1.52], [s * 0.2, 1.445], [s * 0.3, 1.41]);
    });
    d.manga(0, (q) => {
      q.ret(A, 0, -0.006, 0.4, 0.014);
      q.ret(A, 0.155, -0.5, 0.004, 1);
    });
  },
  // ---- CAPIVARA: polo
  capivara(d) {
    d.frente(() => {
      d.ret(C(112), -0.013, 1.33, 0.026, 0.2);
      for (const y of [1.36, 1.41, 1.46]) {
        d.g.fillStyle = C(200);
        d.g.beginPath();
        d.g.arc(0, y, 0.0042, 0, 7);
        d.g.fill();
      }
      capivara(d, 0.082, 1.352, 0.034, B);
    });
  },
  capivaraListra(d) {
    d.volta(() => {
      d.ret(A, -0.34, 1.215, 0.68, 0.075);
      d.ret(B, -0.34, 1.297, 0.68, 0.012);
      d.ret(B, -0.34, 1.196, 0.68, 0.012);
    });
    d.frente(() => {
      d.ret(C(112), -0.013, 1.33, 0.026, 0.2);
      capivara(d, 0.082, 1.352, 0.036, B);
    });
    d.manga(0, (q) => q.ret(A, 0.14, -0.5, 0.012, 1));
  },
  // ---- futebol e trabalho
  uniao(d) {
    d.volta(() => {
      for (let i = -2; i <= 2; i++) d.ret(i % 2 ? C(142) : C(118), i * 0.075 - 0.0375, 0.7, 0.075, 1);
    });
    d.frente(() => {
      d.texto(A, 'PADARIA DA CIDA', 0, 1.245, 0.026, { larg: 0.24 });
      d.texto(A, '10', -0.075, 1.36, 0.035);
      d.g.fillStyle = A;
      d.g.beginPath();
      d.g.arc(0.085, 1.362, 0.024, 0, 7);
      d.g.fill();
      d.texto(N0, 'UV', 0.085, 1.361, 0.022);
    });
    d.costas(() => {
      d.texto(A, 'UNIÃO DA VILA', 0, 1.425, 0.026);
      d.texto(A, '10', 0, 1.27, 0.19, { peso: 900, estilo: 'italic' });
    });
    d.manga(0, (q) => q.ret(A, 0.12, -0.5, 0.02, 1));
  },
  timeRival(d) {
    d.volta(() => {
      for (let i = 0; i < 6; i++) d.ret(A, -0.3 + i * 0.11, 0.7, 0.055, 1);
    });
    d.costas(() => {
      d.ret(N0, -0.085, 1.19, 0.17, 0.18);
      d.texto(A, '7', 0, 1.28, 0.15);
    });
  },
  mototaxi(d) {
    d.volta(() => {
      d.ret(C(230, 255), -0.34, 1.1, 0.68, 0.045);
      d.ret(C(230, 255), -0.34, 1.33, 0.68, 0.03);
    });
    d.costas(() => {
      d.texto(B, 'MOTO TÁXI', 0, 1.265, 0.052);
      d.texto(B, '027', 0, 1.195, 0.07);
    });
    d.frente(() => d.texto(B, '027', 0.08, 1.255, 0.045));
  },
  policia(d) {
    d.volta(() => {
      d.ret(C(95), -0.34, 1.02, 0.68, 0.02);
      for (let i = 0; i < 3; i++) d.ret(C(100), -0.11 + i * 0.085, 1.06, 0.06, 0.09);
    });
    d.costas(() => {
      d.ret(C(150, 255), -0.135, 1.235, 0.27, 0.085);
      d.texto(C(40), 'POLÍCIA', 0, 1.277, 0.066, { larg: 0.24 });
    });
    d.frente(() => {
      d.ret(C(150, 255), 0.035, 1.305, 0.1, 0.032);
      d.texto(C(40), 'POLÍCIA', 0.085, 1.321, 0.024);
      d.ret(B, -0.12, 1.3, 0.045, 0.05);
    });
  },
  farda(d) {
    d.frente(() => {
      for (const s of [1, -1]) {
        d.ret(C(112), s * 0.08 - 0.045, 1.235, 0.09, 0.1);
        d.ret(C(98), s * 0.08 - 0.045, 1.32, 0.09, 0.012);
      }
      d.ret(C(104), -0.012, 0.8, 0.024, 0.8);
      d.ret(A, -0.125, 1.345, 0.07, 0.014);
    });
    d.manga(0, (q) => {
      q.ret(A, 0.05, -0.11, 0.055, 0.2);
      q.ret(B, 0.06, -0.08, 0.035, 0.14);
    });
  },
  gari(d) {
    d.volta(() => {
      d.ret(C(235, 255), -0.34, 1.13, 0.68, 0.04);
      d.ret(C(235, 255), -0.34, 1.3, 0.68, 0.04);
    });
    d.manga(0, (q) => q.ret(C(235, 255), 0.14, -0.5, 0.03, 1));
  },
  frentista(d) {
    d.volta(() => d.ret(A, -0.34, 1.37, 0.68, 0.3));
    d.frente(() => d.texto(A, 'POSTO MARÉ', 0.08, 1.32, 0.018));
    d.costas(() => d.texto(A, 'POSTO MARÉ', 0, 1.27, 0.045));
  },
  // ---- estampas de rua
  listrada(d) {
    d.volta(() => {
      for (let i = 0; i < 16; i++) d.ret(A, -0.34, 0.86 + i * 0.05, 0.68, 0.022);
    });
    d.manga(0, (q) => {
      for (let i = 0; i < 6; i++) q.ret(A, 0.02 + i * 0.05, -0.5, 0.022, 1);
    });
  },
  sambista(d) {
    d.volta(() => {
      for (let i = 0; i < 24; i++) d.ret(A, -0.34, 0.84 + i * 0.032, 0.68, 0.016);
    });
    d.manga(0, (q) => {
      for (let i = 0; i < 12; i++) q.ret(A, i * 0.032, -0.5, 0.016, 1);
    });
  },
  xadrez(d) {
    const p = (f) => {
      for (let i = -8; i < 40; i++) f(i);
    };
    d.volta(() => {
      p((i) => d.ret('rgba(128,255,0,.42)', -0.34 + i * 0.06, 0.7, 0.026, 1));
      p((i) => d.ret('rgba(128,255,0,.42)', -0.34, 0.7 + i * 0.06, 0.68, 0.026));
      p((i) => d.ret('rgba(128,0,255,.6)', -0.34, 0.742 + i * 0.06, 0.68, 0.004));
      p((i) => d.ret('rgba(128,0,255,.6)', -0.298 + i * 0.06, 0.7, 0.004, 1));
    });
    d.manga(0, (q) => {
      p((i) => q.ret('rgba(128,255,0,.42)', i * 0.06, -0.5, 0.026, 1));
      p((i) => q.ret('rgba(128,255,0,.42)', 0, -0.5 + i * 0.13, 0.6, 0.055));
    });
  },
  floral(d) {
    const flores = (x0, x1, y0, y1, k, s) => {
      const r = sorteador(s);
      const g = d.g;
      for (let i = 0; i < k; i++) {
        const x = x0 + r() * (x1 - x0);
        const y = y0 + r() * (y1 - y0);
        const q = 0.014 + r() * 0.016;
        const a = r() * 6;
        if (r() < 0.45) {
          g.save();
          g.translate(x, y);
          g.rotate(a);
          g.fillStyle = C(100, 255);
          for (let f = 0; f < 5; f++) {
            g.beginPath();
            g.ellipse(0, (f - 2) * q * 0.55, q * (1.5 - abs(f - 2) * 0.35), q * 0.17, 0.3 * (f - 2), 0, 7);
            g.fill();
          }
          g.restore();
        } else {
          for (let f = 0; f < 5; f++) {
            g.fillStyle = f % 2 ? C(140, 0, 255) : C(118, 0, 235);
            g.beginPath();
            g.ellipse(
              x + cos(a + f * 1.257) * q * 0.62,
              y + sin(a + f * 1.257) * q * 0.62,
              q * 0.62,
              q * 0.42,
              a + f * 1.257,
              0,
              7,
            );
            g.fill();
          }
          g.fillStyle = C(150, 200, 60);
          g.beginPath();
          g.arc(x, y, q * 0.24, 0, 7);
          g.fill();
        }
      }
    };
    d.frente(() => flores(-0.3, 0.3, 0.75, 1.6, 170, 5));
    d.costas(() => flores(-0.3, 0.3, 0.75, 1.6, 170, 9));
    d.manga(0, (q) => {
      for (let i = 0; i < 16; i++) {
        q.g.fillStyle = i % 2 ? A : B;
        q.g.beginPath();
        q.g.ellipse((i % 8) * 0.075 + 0.02, ((i * 0.37) % 1) - 0.5, 0.018, 0.045, 0, 0, 7);
        q.g.fill();
      }
    });
  },
  ondas(d) {
    d.volta(() => {
      for (let k = 0; k < 7; k++) {
        d.g.strokeStyle = k % 2 ? B : A;
        d.g.lineWidth = 0.01;
        d.g.beginPath();
        for (let i = 0; i <= 40; i++) {
          const x = -0.32 + i * 0.016;
          d.g[i ? 'lineTo' : 'moveTo'](x, 1.02 + k * 0.022 + sin(x * 22 + k * 0.5) * 0.012);
        }
        d.g.stroke();
      }
    });
    d.costas(() => {
      d.texto(A, 'MARÉ ALTA', 0, 1.36, 0.045);
    });
  },
  frase(d) {
    d.frente(() => {
      d.texto(A, 'DEUS É MAIS', 0, 1.3, 0.05, { larg: 0.27 });
      d.ret(A, -0.12, 1.262, 0.24, 0.004);
    });
  },
  vila(d) {
    d.frente(() => {
      d.texto(A, 'VILA MARACUJÁ', 0, 1.33, 0.04, { larg: 0.26 });
      d.texto(B, 'desde sempre', 0, 1.285, 0.028, { peso: 400, familia: '"Permanent Marker", cursive' });
    });
  },
  oficina(d) {
    d.costas(() => {
      d.texto(A, 'OFICINA DO NECO', 0, 1.37, 0.04, { larg: 0.28 });
      d.texto(A, 'moto · bike · amizade', 0, 1.325, 0.022, { peso: 600 });
    });
    d.frente(() => d.texto(A, 'NECO', 0.08, 1.34, 0.022));
  },
  social(d) {
    d.frente(() => {
      d.ret(C(108), -0.014, 0.8, 0.028, 0.75);
      for (let i = 0; i < 7; i++) {
        d.g.fillStyle = C(190);
        d.g.beginPath();
        d.g.arc(0, 0.95 + i * 0.085, 0.0048, 0, 7);
        d.g.fill();
      }
      d.ret(C(112), 0.045, 1.275, 0.085, 0.004);
      d.ret(C(116), 0.045, 1.19, 0.004, 0.085);
      d.ret(C(116), 0.126, 1.19, 0.004, 0.085);
    });
  },
  // ---- calças
  jeans(d, N) {
    const g = d.g;
    for (const s of [0, N / 2]) {
      const f = (x, y, rx, ry, v, a) => {
        g.save();
        g.translate(s + x * N, y * N);
        g.scale(rx * N, ry * N);
        const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        q.addColorStop(0, `rgba(${v},0,0,${a})`);
        q.addColorStop(1, `rgba(${v},0,0,0)`);
        g.fillStyle = q;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      };
      f(0.375, 0.34, 0.11, 0.24, 235, 0.5);
      f(0.375, 0.56, 0.08, 0.07, 240, 0.45);
      f(0.125, 0.3, 0.1, 0.2, 220, 0.3);
      g.strokeStyle = C(86);
      g.lineWidth = N * 0.0035;
      for (const x of [0.25, 0.497]) {
        g.beginPath();
        g.moveTo(s + x * N, 0);
        g.lineTo(s + x * N, N);
        g.stroke();
      }
      g.fillStyle = 'rgba(70,0,0,.5)';
      g.fillRect(s, N * 0.985, N / 2, N * 0.015);
    }
  },
  faixaLateral(d, N) {
    for (const s of [0, N / 2]) {
      d.g.fillStyle = A;
      d.g.fillRect(s + N * 0.238, 0, N * 0.01, N);
      d.g.fillRect(s + N * 0.253, 0, N * 0.01, N);
    }
  },
  tactel(d, N) {
    for (const s of [0, N / 2]) {
      d.g.fillStyle = A;
      d.g.beginPath();
      d.g.moveTo(s + N * 0.17, N);
      d.g.quadraticCurveTo(s + N * 0.25, N * 0.62, s + N * 0.21, N * 0.2);
      d.g.lineTo(s + N * 0.26, N * 0.2);
      d.g.quadraticCurveTo(s + N * 0.31, N * 0.62, s + N * 0.33, N);
      d.g.fill();
    }
    d.g.save();
    d.g.translate(N * 0.385, N * 0.56);
    d.g.scale(-1, 1);
    d.g.fillStyle = A;
    d.g.font = `800 ${N * 0.04}px ${COND}`;
    d.g.textAlign = 'center';
    d.g.fillText('CAPIVARA', 0, 0);
    d.g.restore();
  },
  fardaCalca(d, N) {
    for (const s of [0, N / 2]) {
      d.g.fillStyle = C(106);
      d.g.fillRect(s + N * 0.2, N * 0.4, N * 0.1, N * 0.1);
      d.g.fillStyle = C(94);
      d.g.fillRect(s + N * 0.2, N * 0.4, N * 0.1, N * 0.02);
    }
  },
  pregas(d, N) {
    for (let i = 0; i < 36; i++) {
      d.g.fillStyle = `rgba(${i % 2 ? 205 : 60},0,0,.22)`;
      d.g.fillRect((i * N) / 36, 0, N / 36, N);
    }
  },
  // ---- quadrados: frente do boné (16 cm), avental e costas da bag
  boneC(d, N) {
    d.fundo();
    const q = lapis(d.g, N);
    d.g.setTransform(N / 0.16, 0, 0, -N / 0.16, N / 2, N / 2);
    capivara(q, 0, -0.012, 0.062, A);
  },
  boneP(d, N) {
    d.g.setTransform(N / 0.16, 0, 0, -N / 0.16, N / 2, N / 2);
    d.texto(A, 'PATRÃO', 0, -0.012, 0.026);
  },
  boneU(d, N) {
    d.g.setTransform(N / 0.16, 0, 0, -N / 0.16, N / 2, N / 2);
    d.texto(A, 'UNIÃO', 0, -0.008, 0.026);
    d.ret(A, -0.03, -0.028, 0.06, 0.003);
  },
  bonePM(d, N) {
    d.g.setTransform(N / 0.16, 0, 0, -N / 0.16, N / 2, N / 2);
    d.g.fillStyle = A;
    d.g.beginPath();
    d.g.moveTo(-0.018, 0.012);
    d.g.lineTo(0.018, 0.012);
    d.g.lineTo(0.016, -0.018);
    d.g.lineTo(0, -0.032);
    d.g.lineTo(-0.016, -0.018);
    d.g.fill();
    d.texto(B, 'PM', 0, -0.006, 0.014);
  },
  bag(d, N) {
    d.g.setTransform(N / 0.43, 0, 0, -N / 0.43, N / 2, N / 2);
    d.texto(A, 'TÁ INDO', 0, 0.012, 0.085, { peso: 900, estilo: 'italic', larg: 0.36 });
    d.faixa(B, [-0.17, -0.05], [0.1, -0.05], [0.17, -0.06], [-0.17, -0.06]);
    d.texto(A, 'entrega da vila', 0, -0.09, 0.032, { peso: 600 });
  },
  jalecoCida(d) {
    d.frente(() => {
      d.texto(A, 'Dona Cida', 0.078, 1.31, 0.02, { peso: 400, familia: '"Permanent Marker", cursive' });
      d.texto(A, 'PADARIA', 0.078, 1.29, 0.0115);
    });
    d.costas(() => {
      d.texto(A, 'PADARIA', 0, 1.4, 0.026);
      d.texto(A, 'Dona Cida', 0, 1.35, 0.05, { peso: 400, familia: '"Permanent Marker", cursive' });
    });
  },
};

/** Tatuagem e estampa novas entram por aqui. @public */
export const registra = (o) => Object.assign(PANOS, o);

const N1 = 320;
const N2 = 1024;
const VAGAS2 = 3;
const CAMADA = new THREE.Vector3();
/** Folha comum: todas as estampas já pintadas atrás da capa (320² chega de 2 m em diante). Folha grande: o que a câmera vê de perto. */
export class Panos {
  constructor() {
    const faz = (n, k) => {
      const t = new THREE.DataArrayTexture(null, n, n, k);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };
    this.nomes = Object.keys(PANOS).filter((n) => !n.startsWith('tat'));
    this.camada = new Map(this.nomes.map((n, i) => [n, i + 1]));
    this.t = folha(faz(N1, this.nomes.length + 1), () => this._todas());
    this.h = folha(faz(N2, VAGAS2), () => {
      this.onde.clear(); // a placa esqueceu: quem está perto pede a estampa de novo
      this.donoH.length = 0;
    });
    this.h.source.dataReady = false; // nasce em branco na placa; cada vaga sobe sozinha quando alguém chega perto
    this.solta = new THREE.DataTexture(null, N2, N2);
    this.fila = []; // estampas grandes pintadas e ainda não entregues à placa: [vaga, bytes]
    this.onde = new Map();
    this.donoH = [];
    this.usoH = new Float64Array(VAGAS2);
    this.q = 0;
    this.pintados = 0;
  }
  /** Pinta a folha comum inteira, com folga para a barra da capa andar. A camada 0 é pano liso. */
  async _todas(anda) {
    const l = this.nomes;
    const n = N1 * N1 * 4;
    const d = new Uint8Array(n * (l.length + 1)).fill(128, 0, n);
    for (let i = 0; i < l.length; i++) {
      this._pinta(PANOS[l[i]], N1, l[i], d, n * (i + 1));
      anda?.((i + 1) / l.length);
      await folga();
    }
    return d;
  }
  async prepara(anda) {
    this.t.image.data = await this._todas(anda);
    this.t.needsUpdate = true;
  }
  /** Leva para a placa as estampas grandes pintadas neste quadro. Chamado antes de desenhar, nunca no meio. */
  entrega(r) {
    if (!this.fila.length) return;
    for (const [vaga, d] of this.fila) {
      this.solta.image.data = d;
      r.copyTextureToTexture(this.solta, this.h, null, CAMADA.set(0, 0, vaga));
    }
    this.solta.image.data = null;
    this.fila.length = 0;
  }
  quadro() {
    this.q++;
    this.pintados = 0;
  }
  /** Camada de um desenho (0 = nenhum). heroi = folha grande. Tatuagem sem folha volta -1. */
  pano(nome, heroi) {
    if (nome == null) return heroi ? -1 : 0;
    if (!heroi) return this.camada.get(nome) ?? 0;
    const tem = this.onde.get(nome);
    if (tem !== undefined) {
      this.usoH[tem] = this.q;
      return 100 + tem;
    }
    const faz = PANOS[nome];
    const reserva = this.camada.get(nome) ?? -1;
    if (!faz || this.pintados > 2) return reserva;
    let i = 0;
    for (let j = 1; j < VAGAS2; j++) if (this.usoH[j] < this.usoH[i]) i = j;
    if (this.usoH[i] === this.q) return reserva;
    if (this.donoH[i]) this.onde.delete(this.donoH[i]);
    this.donoH[i] = nome;
    this.usoH[i] = this.q;
    this.onde.set(nome, i);
    mede('pintar estampa', () => this.fila.push([i, this._pinta(faz, N2, nome, new Uint8Array(N2 * N2 * 4))]));
    this.pintados++;
    return 100 + i;
  }
  /** Desenha uma estampa N × N e guarda em d, a partir do byte o, de baixo para cima (como a placa lê). */
  _pinta(faz, N, nome, d, o = 0) {
    const c = (this._c ??= document.createElement('canvas'));
    if (c.width !== N) c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    const tela = lapis(g, N);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, N, N);
    tela.fundo(nome.startsWith('tat') ? '#ffffff' : N0);
    g.save();
    faz(tela, N);
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!nome.startsWith('tat')) uso(g, N, 7, nome.length);
    const p = g.getImageData(0, 0, N, N).data;
    const L = N * 4;
    for (let y = 0; y < N; y++) d.set(p.subarray((N - 1 - y) * L, (N - y) * L), o + y * L);
    return d;
  }
  /** Joga fora um desenho que mudou (tatuagem nova). */
  esquece(nome) {
    const i = this.onde.get(nome);
    if (i === undefined) return;
    this.onde.delete(nome);
    this.donoH[i] = null;
  }
}
