// Kits de adesivo: cada um é um desenho nosso do lado inteiro do veículo, em duas cores (R = cor A, G = cor B).
// A folha tem as duas laterais: em cima o lado esquerdo (frente para a esquerda), embaixo o direito.
import * as THREE from 'three';
import { folha } from '../grafico/folha.js';

const L = 1024;
const A = 512;
/** Desenha com x de 0 (traseira) a 1 (frente) e y de 0 (chão) a 1 (topo); texto sai sempre legível. */
function lapis(g, lado) {
  const X = (x) => (lado ? 1 - x : x) * L;
  const Y = (y) => (1 - y) * A;
  return {
    forma(cor, ...p) {
      g.fillStyle = cor;
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.closePath();
      g.fill();
    },
    curva(cor, esp, ...p) {
      g.strokeStyle = cor;
      g.lineWidth = esp * L;
      g.lineCap = 'butt';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(X(p[0][0]), Y(p[0][1]));
      for (let i = 1; i + 1 < p.length; i += 2)
        g.quadraticCurveTo(X(p[i][0]), Y(p[i][1]), X(p[i + 1][0]), Y(p[i + 1][1]));
      g.stroke();
    },
    texto(
      cor,
      t,
      x,
      y,
      tam,
      {
        fonte = 'italic 900',
        familia = 'Barlow Condensed, Arial Narrow, Arial',
        giro = 0,
        alinha = 'center',
        borda,
      } = {},
    ) {
      g.save();
      g.translate(X(x), Y(y));
      g.rotate(lado ? giro : -giro);
      g.font = `${fonte} ${tam * L}px ${familia}`;
      g.textAlign = alinha;
      g.textBaseline = 'middle';
      if (borda) {
        g.lineWidth = tam * L * 0.16;
        g.strokeStyle = borda;
        g.lineJoin = 'round';
        g.strokeText(t, 0, 0);
      }
      g.fillStyle = cor;
      g.fillText(t, 0, 0);
      g.restore();
    },
  };
}
const R = '#ff0000';
const G = '#00ff00';
const LIMPA = '#000000';
export const KITS = {
  nenhum: null,
  ligeira: {
    nome: 'Original Ligeira',
    a: '#e9ebee',
    b: '#c9ccd1',
    desenha(d) {
      d.texto(R, 'MARITACA', 0.655, 0.668, 0.024, { fonte: '800', giro: -0.36 });
      d.texto(R, '160', 0.742, 0.588, 0.032, { giro: -0.2 });
      d.texto(R, 'LIGEIRA', 0.43, 0.495, 0.036, { giro: 0.13 });
      d.forma(G, [0.375, 0.447], [0.485, 0.477], [0.488, 0.47], [0.38, 0.438]);
    },
  },
  quebrada: {
    nome: 'Kit Quebrada',
    a: '#f4c21f',
    b: '#101114',
    desenha(d) {
      for (let i = 0; i < 5; i++)
        d.forma(
          i % 2 ? G : R,
          [0.52 + i * 0.028, 0.5],
          [0.545 + i * 0.028, 0.5],
          [0.63 + i * 0.028, 0.8],
          [0.605 + i * 0.028, 0.8],
        );
      d.texto(R, 'NO CORRE', 0.43, 0.495, 0.033, { giro: 0.13, borda: LIMPA });
      d.texto(R, '160', 0.612, 0.655, 0.06, { borda: G });
    },
  },
  tricolor: {
    nome: 'Faixa tricolor',
    a: '#1d5fb0',
    b: '#c62128',
    desenha(d) {
      d.curva(R, 0.022, [0.3, 0.6], [0.5, 0.66], [0.76, 0.76]);
      d.curva(G, 0.022, [0.29, 0.555], [0.5, 0.615], [0.78, 0.715]);
      d.texto(R, 'ONÇA', 0.4, 0.49, 0.05, { giro: 0.1 });
    },
  },
  policia: {
    nome: 'Polícia',
    a: '#1f3f7a',
    b: '#c8202a',
    desenha(d) {
      d.forma(R, [0, 0.36], [1, 0.36], [1, 0.5], [0, 0.5]);
      d.forma(G, [0, 0.33], [1, 0.33], [1, 0.36], [0, 0.36]);
      d.texto(R, 'POLÍCIA', 0.5, 0.62, 0.085, { fonte: '900' });
    },
  },
};
// a última camada guarda as letras da placa: 6 × 6, A–Z e 0–9
const LETRAS = {
  desenhaTudo(g) {
    g.fillStyle = R;
    g.font = '800 236px "Barlow Condensed", Arial Narrow, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 36; i++)
      g.fillText(
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[i],
        (((i % 6) + 0.5) * L) / 6,
        ((Math.floor(i / 6) + 0.54) * L) / 6,
        (L / 6) * 0.96,
      );
  },
};
const FOLHAS = [...Object.values(KITS).filter(Boolean), LETRAS];
FOLHAS.forEach((k, i) => {
  k.camada = i;
});
export const CAMADA_LETRAS = LETRAS.camada;

/** Os bytes de todos os kits, em duas cores (R e G). */
function desenhaKits() {
  const l = FOLHAS;
  const d = new Uint8Array(L * A * 2 * 2 * l.length);
  const c = document.createElement('canvas');
  c.width = L;
  c.height = A * 2;
  const g = c.getContext('2d', { willReadFrequently: true });
  l.forEach((k, q) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, L, A * 2);
    if (k.desenhaTudo) k.desenhaTudo(g);
    else
      for (const lado of [1, 0]) {
        g.save();
        g.setTransform(1, 0, 0, 1, 0, lado ? 0 : A);
        g.beginPath();
        g.rect(0, 0, L, A);
        g.clip();
        k.desenha(lapis(g, lado));
        g.restore();
      }
    const p = g.getImageData(0, 0, L, A * 2).data;
    const o = q * L * A * 2 * 2;
    for (let y = 0; y < A * 2; y++)
      for (let x = 0; x < L; x++) {
        const i = (y * L + x) * 4;
        const j = o + ((A * 2 - 1 - y) * L + x) * 2;
        d[j] = p[i];
        d[j + 1] = p[i + 1];
      }
  });
  c.width = c.height = 0;
  return d;
}
/** Todos os kits numa textura só. */
export function pintaKits() {
  const t = folha(new THREE.DataArrayTexture(desenhaKits(), L, A * 2, FOLHAS.length), desenhaKits);
  t.format = THREE.RGFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
