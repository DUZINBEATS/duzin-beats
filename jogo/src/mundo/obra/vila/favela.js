// Morro do Sabiá e Baixada: barracos encostados uns nos outros e becos de um a dois metros.
// Quem manda no desenho é o mapa (BARRACOS e BECOS); aqui eles ganham parede, porta, laje e gato de luz.
import { Fachada } from '../../../grafico/malha.js';
import {
  K,
  r,
  em,
  placa,
  luz,
  laje,
  roupas,
  catenaria,
  fio,
  vaso,
  arCond,
  arvore,
  bandeirinhas,
  banco,
  sacos,
  lixeira,
  vaga,
  poeCaixa,
  relevo,
  tipoEm,
  escurece,
  limita,
  T,
  TINTAS,
  CRUS,
  TIJOLO,
  CONCRETO,
  FERRO,
} from '../pecas.js';
import { vendinha } from '../comercio/comercio.js';
import { BARRACOS, BECOS, VIELAS } from '../../mapa/planta.js';
import { aquiCaixa } from '../../mapa/medida.js';

const PE = 2.65;
const PORTAS = ['#7b4a2e', '#2f6b8a', '#8f2f2a', '#e8e0cf', '#5b7f3b', '#8a6440'];
const chaoEm = (x, z) => relevo(x, z, T.MORRO);

// ---------------------------------------------------------------- pinturas de muro (todas inventadas)
const grafites = [
  function sabia(g, w, h) {
    g.fillStyle = '#f6b13b';
    g.beginPath();
    g.arc(w * 0.72, h * 0.3, h * 0.2, 0, 7);
    g.fill();
    g.fillStyle = '#7a3b1f';
    g.beginPath();
    g.ellipse(w * 0.4, h * 0.52, w * 0.2, h * 0.17, -0.3, 0, 7);
    g.fill();
    g.fillStyle = '#e0762f';
    g.beginPath();
    g.ellipse(w * 0.41, h * 0.6, w * 0.13, h * 0.11, -0.3, 0, 7);
    g.fill();
    g.fillStyle = '#7a3b1f';
    g.beginPath();
    g.arc(w * 0.57, h * 0.38, h * 0.1, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.24, h * 0.56);
    g.lineTo(w * 0.05, h * 0.74);
    g.lineTo(w * 0.26, h * 0.68);
    g.fill();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.moveTo(w * 0.63, h * 0.35);
    g.lineTo(w * 0.72, h * 0.4);
    g.lineTo(w * 0.63, h * 0.43);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(w * 0.585, h * 0.36, h * 0.022, 0, 7);
    g.fill();
    g.fillStyle = '#2f9a63';
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.ellipse(w * (0.05 + k * 0.15), h * 0.95, w * 0.09, h * 0.12, k, 0, 7);
      g.fill();
    }
  },
  function pipas(g, w, h) {
    ['#e0524d', '#ffd23f', '#4aa3df', '#5cb85c'].forEach((c, i) => {
      const x = w * (0.18 + i * 0.22);
      const y = h * (0.3 + (i % 2) * 0.25);
      const s = h * 0.17;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y - s);
      g.lineTo(x + s * 0.75, y);
      g.lineTo(x, y + s);
      g.lineTo(x - s * 0.75, y);
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = h * 0.012;
      g.beginPath();
      g.moveTo(x, y + s);
      g.bezierCurveTo(x + s, y + s * 1.6, x - s, y + s * 2.2, x, h);
      g.stroke();
    });
  },
  function rosto(g, w, h) {
    g.fillStyle = '#5b2a7a';
    g.beginPath();
    g.arc(w * 0.5, h * 0.42, h * 0.36, 0, 7);
    g.fill();
    for (let k = 0; k < 9; k++) {
      g.fillStyle = ['#e0524d', '#ffd23f', '#3fa79f'][k % 3];
      const a = 3.4 + k * 0.32;
      g.beginPath();
      g.arc(w * 0.5 + Math.cos(a) * h * 0.36, h * 0.42 + Math.sin(a) * h * 0.36, h * 0.085, 0, 7);
      g.fill();
    }
    g.fillStyle = '#8a5a3a';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.52, h * 0.2, h * 0.27, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#2b1a12';
    g.lineWidth = h * 0.018;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(w * 0.5 + s * h * 0.085, h * 0.49, h * 0.04, 3.5, 5.9);
      g.stroke();
    }
    g.strokeStyle = '#c0392b';
    g.lineWidth = h * 0.03;
    g.beginPath();
    g.arc(w * 0.5, h * 0.59, h * 0.08, 0.4, 2.7);
    g.stroke();
  },
  function ondas(g, w, h) {
    ['#1d6fa5', '#2f9ac0', '#7fd0d8', '#ffd23f'].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.2 + i * 0.2) + Math.sin(x * 0.05 + i * 1.6) * h * 0.09);
      g.lineTo(w, h);
      g.fill();
    });
  },
];
const FRASES = [
  ['RESPEITA\nO MORRO', '#e0524d'],
  ['PAZ', '#3fa79f'],
  ['A LAJE É\nNOSSA PRAIA', '#5a9bd4'],
  ['VAI\nCOM CALMA', '#e9b13b'],
  ['ÁGUA É VIDA', '#2f86c4'],
  ['BECO DA\nDONA NEUZA', '#8f5fb0'],
  ['NÃO JOGUE\nLIXO AQUI', '#b8322c'],
  ['VILA\nMARACUJÁ', '#2f9a63'],
];
const VENDAS = [
  ['MERCEARIA DO DEDÉ', 'FIADO NEM PRO PREFEITO', '#1f7a4d', '#ffffff'],
  ['LAJE DA NEIDE', 'CHURRASQUINHO E GELADA', '#b8322c', '#ffe08a'],
  ['GÁS E ÁGUA', 'ENTREGA NO BECO', '#1d6fa5', '#ffffff'],
  ['SORVETE DA TIA LÚ', '', '#d8647a', '#ffffff'],
  ['BAZAR DOIS IRMÃOS', 'TEM DE TUDO UM POUCO', '#e9a21f', '#4a1747'],
  ['BIRIBA CELULARES', 'TROCA DE TELA NA HORA', '#22304f', '#59f0c2'],
  ['PENSÃO DA GRAÇA', 'PRATO FEITO R$ 15', '#d8622b', '#ffffff'],
  ['SOM DO MORRO', 'ALUGA CAIXA DE SOM', '#5b2a7a', '#ffd23f'],
];
let iVenda = 0;
let iMuro = 0;

function barraco(b) {
  const { x0, x1, z0, z1, frente } = b;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const m = em(cx, cz);
  const D = m.det;
  const hN = chaoEm(cx, z0 + 0.05);
  const hS = chaoEm(cx, z1 - 0.05);
  const q0 = r.entre(0, 1);
  const cru = q0 < 0.52;
  const c0 = cru ? r.item(TIJOLO) : q0 < 0.72 ? r.item(CRUS) : r.item(TINTAS);
  const n = r.chance(0.22) ? 1 : r.chance(0.62) ? 2 : 3;
  const y0 = hN - 0.02;
  const base = Math.min(hN, hS) - 0.35;
  m.caixa(x0, base, z0, x1, y0 + PE, z1, c0, { ao: 0.76 });
  const caixa = poeCaixa(x0, x1, z0, z1, y0 + PE * n);
  /** Viga e coluna de concreto aparente no tijolo cru; barra pintada no reboco. */
  const acaba = (f, y, h, c) => {
    const w = f.larg / 2;
    const tij = TIJOLO.includes(c);
    f.quad(-w, w, y + h - 0.2, y + h, 0.03, tij ? CONCRETO : escurece(c, 0.72));
    if (tij) for (const u of [-w, w - 0.24]) f.quad(u, u + 0.24, y, y + h - 0.2, 0.03, CONCRETO, 0.85, 1);
  };

  for (const d of frente) {
    const f = new Fachada(m, x0, x1, z0, z1, d, 0);
    const w = f.larg / 2;
    const frentePt = f.p(0, 0, 1.6);
    const rua = tipoEm(frentePt[0], frentePt[2]) === T.VIELA;
    const solo = (u) => {
      const p = f.p(u, 0, 0.3);
      return chaoEm(p[0], p[2]);
    };
    acaba(f, y0, PE, c0);
    const gm = solo(0);
    const alto = y0 + PE - gm; // altura de parede vista da rua
    if (!cru) f.quad(-w, w, gm, gm + 0.55, 0.02, escurece(c0, 0.55));
    // comércio de porta aberta nas ruas do morro
    if (rua && w > 2.3 && r.chance(0.24) && iVenda < VENDAS.length * 2) {
      const [nome, sub, fundo, tinta] = VENDAS[iVenda++ % VENDAS.length];
      const q = new Fachada(m, x0, x1, z0, z1, d, gm);
      vendinha(q, -w + 0.3, w - 0.3, 2.3);
      K.placas.naFachada(q, { texto: nome, sub, fundo, tinta }, -w + 0.2, w - 0.2, 2.38, 3.05, 0.1);
      q.toldo(-w + 0.1, w - 0.1, 2.4, 1.0, fundo, '#fbf1dc', 0.35);
      const p = q.p(0, 2.2, 1);
      luz(p[0], p[1], p[2], '#ffdca8', 7, 0.9, 0.2);
    } else {
      const up = limita(r.entre(-w, w), -w + 0.7, w - 0.7);
      const g = solo(up);
      const F = new Fachada(m, x0, x1, z0, z1, d, g);
      const uj = up > 0 ? Math.max(-w + 0.75, up - r.entre(1.5, 2.6)) : Math.min(w - 0.75, up + r.entre(1.5, 2.6));
      F.porta(up, 0.85, 2.02, r.item(PORTAS));
      if (Math.abs(uj - up) > 1.1) f.janela(uj, Math.max(solo(uj) + 0.95, gm + 0.9), 0.9, 0.95, { grade: true });
      if (alto > PE + 1.7)
        for (const u of [up, uj]) if (r.chance(0.8)) f.janela(u, y0 + 0.95, 0.9, 0.95, { grade: r.chance(0.5) }); // barranco: a casa ganha um andar embaixo
      if (r.chance(0.34)) {
        const p = F.p(up, 2.3, 0.3);
        D.bloco(p[0], p[1], p[2], 0.1, 0.13, 0.1, '#fff3c4');
        luz(p[0], p[1], p[2], r.item(['#ffd09a', '#ffe2b8', '#ffc37a']), 5, 0.85, 0.24);
      }
      if (r.chance(0.3)) {
        const p = F.p(up + (up > 0 ? -0.75 : 0.75), 0, 0.22);
        vaso(m, p[0], chaoEm(p[0], p[2]), p[2]);
      }
      // muro pintado: só onde a parede é grande e lisa
      if (!cru && w > 2.4 && r.chance(rua ? 0.3 : 0.14)) {
        const u = limita(uj + (uj > up ? 0.4 : -0.4), -w + 1.05, w - 1.05);
        const v = Math.max(gm, solo(u)) + 0.35;
        if (Math.abs(u - up) > 1.6) {
          const k = iMuro++;
          const o = 0.11;
          if (k % 2) {
            const [t, c] = FRASES[(k >> 1) % FRASES.length];
            K.placas.naFachada(
              f,
              { texto: t, fundo: c, tinta: '#fff6df', sombra: '#34102f', acesa: 0 },
              u - 0.95,
              u + 0.95,
              v,
              v + 1.5,
              o,
            );
          } else
            K.placas.naFachada(
              f,
              {
                desenho: grafites[(k >> 1) % 4],
                fundo: r.item(['#3fa79f', '#d8647a', '#e9b13b', '#4b3f72']),
                n: (k >> 1) % 4,
                acesa: 0,
              },
              u - 0.95,
              u + 0.95,
              v,
              v + 1.6,
              o,
            );
        }
      }
    }
    // cano, relógio de luz e fiação grampeada na parede
    const uc = (r.chance(0.5) ? 1 : -1) * (w - 0.16);
    f.quad(uc - 0.035, uc + 0.035, solo(uc), y0 + PE, 0.05, '#dfe1e2', 0.8, 1, D);
    if (r.chance(0.6)) {
      const u = -uc * 0.86;
      const g = solo(u);
      f.caixa(u - 0.15, u + 0.15, g + 1.25, g + 1.65, 0.02, 0.15, '#8f9399', {}, D);
      f.quad(u - 0.015, u + 0.015, g + 1.65, y0 + PE - 0.1, 0.04, '#2b2a30', 1, 1, D);
    }
  }

  // andares de cima: uns avançam sobre o beco, outros recuam e viram varanda
  let y = y0 + PE;
  let q = { x0, x1, z0, z1 };
  for (let a = 1; a < n; a++) {
    const c = r.chance(0.4) ? (r.chance(0.62) ? r.item(TIJOLO) : r.chance(0.5) ? r.item(CRUS) : r.item(TINTAS)) : c0;
    let sai = false;
    q = { x0, x1, z0, z1 };
    for (const d of frente) {
      const e = r.chance(0.42) ? r.entre(0.18, 0.42) : r.chance(0.35) ? -r.entre(0.5, 1.0) : 0;
      if (e > 0) sai = true;
      if (d === 's') q.z1 += e;
      if (d === 'n') q.z0 -= e;
      if (d === 'l') q.x1 += e;
      if (d === 'o') q.x0 -= e;
    }
    m.caixa(q.x0, y, q.z0, q.x1, y + PE, q.z1, c, { ao: 0.92, fundo: sai });
    if (sai) poeCaixa(q.x0, q.x1, q.z0, q.z1, y + PE, y);
    for (const d of frente) {
      const f = new Fachada(m, q.x0, q.x1, q.z0, q.z1, d, 0);
      const w = f.larg / 2;
      acaba(f, y, PE, c);
      const dois = w > 2.5;
      for (const u of dois ? [-w * 0.48, w * 0.48] : [r.entre(-0.4, 0.4)]) {
        if (r.chance(0.12)) {
          f.quad(u - 0.55, u + 0.55, y + 0.85, y + 1.95, 0.03, '#e6dcc6');
          continue;
        }
        f.janela(u, y + 0.88, 0.95, 1.0, { grade: r.chance(0.25) });
      }
      if (r.chance(0.16)) arCond(f, dois ? 0 : w - 0.6, y + 1.5);
      const re = { s: z1 - q.z1, n: q.z0 - z0, l: x1 - q.x1, o: q.x0 - x0 }[d];
      if (re > 0.4 && a === 1) {
        const g = new Fachada(m, x0, x1, z0, z1, d, y);
        const L = g.larg / 2;
        g.quad(-L, L, 0.86, 0.92, 0, FERRO);
        g.quad(-L, L, 0.08, 0.12, 0, FERRO);
        for (let u = -L; u <= L; u += 0.24) {
          g.quad(u, u + 0.03, 0, 0.9, 0, FERRO, 1, 1, D);
          g.quad(u + 0.03, u, 0, 0.9, -0.01, FERRO, 0.7, 0.7, D);
        }
        if (r.chance(0.5)) {
          const p = g.p(r.entre(-L + 0.4, L - 0.4), 0, -0.3);
          vaso(m, p[0], y, p[2]);
        }
      }
    }
    y += PE;
  }
  caixa.topo = Math.min(caixa.topo, y);
  // cobertura
  if (r.chance(0.2)) {
    const e = 0.25;
    m.quad(
      [q.x0 - e, y + 0.12, q.z1 + e],
      [q.x1 + e, y + 0.12, q.z1 + e],
      [q.x1 + e, y + 0.72, q.z0 - e],
      [q.x0 - e, y + 0.72, q.z0 - e],
      r.item(['#b9bcc0', '#a65a3a', '#7f8a92']),
      0.9,
      1,
    );
    m.caixa(q.x0, y, q.z0, q.x1, y + 0.16, q.z1, c0);
  } else laje(m, q.x0, q.x1, q.z0, q.z1, y, { bruta: cru || r.chance(0.35) });
  return y;
}

/** O que atravessa o beco por cima: roupa, fio, bambu; e as passagens cobertas. */
function beco(b) {
  const z = b.eixo === 'z';
  const w = z ? b.x1 - b.x0 : b.z1 - b.z0;
  const L = z ? b.z1 - b.z0 : b.x1 - b.x0;
  const mx = (b.x0 + b.x1) / 2;
  const mz = (b.z0 + b.z1) / 2;
  const P = (d, o, h) => {
    const x = z ? b.x0 + o : b.x0 + d;
    const k = z ? b.z1 - d : b.z0 + o;
    return [x, chaoEm(x, k) + h, k];
  }; // d = ao longo, o = de lado
  if (b.coberto && L > 7) {
    const a = L / 2 - r.entre(1.6, 2.4);
    const c = a + r.entre(3.4, 4.8);
    const y = P(c, 0, 0)[1] + 2.42;
    const t = r.chance(0.7) ? r.item(TIJOLO) : r.item(TINTAS);
    const za = b.z1 - c;
    const zb = b.z1 - a;
    const m = em(mx, mz);
    m.caixa(b.x0 - 0.06, y, za, b.x1 + 0.06, y + 2.5, zb, t, { ao: 0.9, fundo: true });
    poeCaixa(b.x0, b.x1, za, zb, y + 2.5, y);
    K.tetos.push(aquiCaixa(b.x0, b.x1, za, zb));
    for (const d of ['s', 'n']) {
      const f = new Fachada(m, b.x0, b.x1, za, zb, d, y);
      f.quad(-w / 2, w / 2, 0, 0.2, 0.03, CONCRETO);
      if (w > 1.2) f.janela(0, 0.95, 0.7, 0.8);
    }
    const p = P((a + c) / 2, w / 2, 0);
    luz(p[0], y - 0.15, p[2], '#ffd09a', 5, 1.1, 0.25);
    em(p[0], p[2]).det.bloco(p[0], y - 0.08, p[2], 0.1, 0.14, 0.1, '#fff3c4');
  }
  for (let d = r.entre(2, 5); d < L - 1.5; d += r.entre(4.5, 9)) {
    const h = r.entre(3.3, 4.6);
    if (r.chance(0.42))
      roupas(em(mx, mz), P(d, 0.02, h), P(d + r.entre(-0.3, 0.3), w - 0.02, h + r.entre(-0.2, 0.2)), { cheio: 0.95 });
    else
      for (let k = 0; k < 3; k++) {
        const e = r.entre(-2, 2);
        catenaria(
          P(d, 0.02, h + r.entre(0.3, 2)),
          P(limita(d + e, 0.3, L - 0.3), w - 0.02, h + r.entre(0.3, 2)),
          0.25,
          3,
        );
      }
  }
  // fio que corre o beco todo, com lâmpada pendurada
  let ant = null;
  const passo = 6.5;
  for (let d = 0.6; d < L; d += passo) {
    const lado = Math.round(d / passo) % 2 ? 0.08 : w - 0.08;
    const p = P(d, lado, 3.0);
    if (ant) for (const o of [0, 0.18, 0.34]) catenaria([ant[0], ant[1] + o, ant[2]], [p[0], p[1] + o, p[2]], 0.3, 4);
    ant = p;
  }
  for (let d = r.entre(2, 6); d < L; d += r.entre(9, 14)) {
    const p = P(d, w / 2, 2.75);
    const a = P(d, 0.02, 2.95);
    const c = P(d, w - 0.02, 2.95);
    fio(a, c);
    em(p[0], p[2]).det.bloco(p[0], p[1], p[2], 0.1, 0.15, 0.1, '#fff3c4');
    luz(p[0], p[1], p[2], r.item(['#ffc37a', '#ffd9a8', '#dfeaff']), 6, 0.95, 0.3);
  }
  if (r.chance(0.35)) {
    const p = P(r.chance(0.5) ? 0.7 : L - 0.7, w - 0.35, 0);
    sacos(p[0], p[2], p[1], 2);
  }
  if (!z && w >= 1.5)
    for (let d = r.entre(5, 14); d < L - 5; d += r.entre(12, 26)) {
      const p = P(d, 0.24, 0);
      const m = em(p[0], p[2]).det;
      if (r.chance(0.5)) vaso(m, p[0], p[1], p[2]);
      else {
        m.bloco(p[0], p[1] + 0.2, p[2], 0.42, 0.4, 0.36, '#c9a25c');
        m.bloco(p[0], p[1] + 0.52, p[2], 0.4, 0.22, 0.34, '#a9763f');
      }
    }
}

export function favela(parte, partes) {
  BARRACOS.forEach((b, i) => {
    if (i % partes === parte) barraco(b);
  });
  BECOS.forEach((b, i) => {
    if (i % partes === parte) beco(b);
  });
}

export function mirante() {
  const y = 25;
  const m = em(0, -178);
  for (let x = -24; x <= 24; x += 3) m.bloco(x, y + 0.55, -186.6, 0.16, 1.1, 0.16, '#f4e7cf');
  m.caixa(-24, y + 1.0, -186.7, 24, y + 1.12, -186.5, '#e67a58');
  m.caixa(-24, y + 0.5, -186.65, 24, y + 0.58, -186.55, '#e67a58');
  poeCaixa(-24, 24, -186.8, -186.4, y + 1.1).fina = true;
  for (const x of [-9, 9]) {
    m.caixa(x - 2, y + 0.72, -180.6, x + 2, y + 0.8, -179.2, '#fbf1dc', { fundo: true });
    m.caixa(x - 1.8, y, -180.3, x + 1.8, y + 0.72, -179.5, '#5a9bd4');
    poeCaixa(x - 2, x + 2, -180.6, -179.2, y + 0.8);
    for (let k = -1; k <= 1; k++)
      m.det.bolota(x + k * 1.1, y + 0.9, -179.9, 0.3, 0.14, 0.3, ['#f4c542', '#e0524d', '#f08cb0'][k + 1], { det: 1 });
  }
  placa(
    {
      texto: 'MIRANTE DO SABIÁ',
      sub: 'A MELHOR VISTA DA VILA',
      fundo: '#23405c',
      tinta: '#ffd23f',
      borda: '#ffd23f',
      acesa: 0.6,
    },
    0,
    y + 2.3,
    -186.4,
    7,
    1.5,
    0,
  );
  for (const x of [-3.2, 3.2]) m.bloco(x, y + 1.9, -186.55, 0.2, 3.8, 0.2, '#7a573a');
  placa(
    { texto: 'LURDES 80 ANOS', fundo: '#d8647a', tinta: '#ffffff', sombra: '#7d2440' },
    0,
    y + 2.9,
    -181.2,
    5.4,
    0.9,
    0,
    true,
  );
  for (const x of [-2.9, 2.9]) {
    m.bloco(x, y + 1.95, -181.2, 0.1, 3.9, 0.1, '#e9e6df');
    poeCaixa(x - 0.1, x + 0.1, -181.3, -181.1).fina = true;
  }
  for (const [x, z, s] of [
    [-21, -183, 1.2],
    [21, -183, 1.2],
    [-21, -170, 1],
    [21, -170, 1],
  ])
    arvore(x, z, y, s, undefined, true);
  for (const z of [-184, -179, -174, -169.5]) bandeirinhas([-22, y + 4.6, z], [22, y + 4.6, z + 1]);
  for (const x of [-22, 22])
    for (const z of [-184, -169]) {
      m.bloco(x, y + 2.4, z, 0.12, 4.8, 0.12, '#7a573a');
    }
  for (const x of [-15, -5, 5, 15]) {
    luz(x, y + 3.4, -177, r.item(['#ffd09a', '#ffb0c8', '#ffe2a0']), 11, 0.9, 0.35);
    m.det.bloco(x, y + 3.45, -177, 0.14, 0.2, 0.14, '#ffe9b0');
  }
  for (const x of [-15, 15]) banco(x, -185, y, 'x', '#5a9bd4');
  lixeira(-23, -176, y);
  placa(
    { texto: 'MORRO DO SABIÁ', sub: 'SUBA DEVAGAR', fundo: '#1f7a4d', tinta: '#ffffff', borda: '#ffffff' },
    5.6,
    2.2,
    -57.4,
    3,
    1,
    0,
  );
  em(5.6, -57.5).bloco(5.6, 1.3, -57.5, 0.12, 2.4, 0.12, '#8b8b90');
  // motos na beira das ruas de nível
  for (const [x, z, c] of [
    [-52, -98.2, '#c0392b'],
    [-14, -98.2, '#2f5f8a'],
    [88, -98.2, '#3a3a42'],
    [50, -98.2, '#d9a441'],
    [-104, -138.2, '#7f8a3a'],
    [34, -138.2, '#c0392b'],
    [110, -138.2, '#2f5f8a'],
  ])
    vaga(x, z, Math.PI / 2, 'moto', c);
  for (const v of VIELAS.slice(0, 2))
    for (let x = v[0] + 8; x < v[1] - 6; x += r.entre(16, 26)) if (r.chance(0.6)) sacos(x, v[2] + 0.45, undefined, 3);
}
