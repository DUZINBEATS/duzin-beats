// A baixada: galpões, ferro-velho, conjunto habitacional, arena e o viaduto.
import { Fachada } from '../../../grafico/malha.js';
import {
  K,
  r,
  Y,
  em,
  placa,
  luz,
  fio,
  arvore,
  grade,
  banco,
  lixeira,
  sacos,
  mesa,
  lampiao,
  vaga,
  varal,
  poeCaixa,
  relevo,
  escurece,
} from '../pecas.js';
import { predio } from '../predios.js';
import { quadra } from '../../mapa/planta.js';

/** Retângulo pintado no chão plano do quarteirão. */
export const piso = (x0, x1, z0, z1, hex, o = 0.03) =>
  K.dec.em((x0 + x1) / 2, (z0 + z1) / 2).quad([x0, Y + o, z1], [x1, Y + o, z1], [x1, Y + o, z0], [x0, Y + o, z0], hex);

// ---------------------------------------------------------------- Baixada
/** Galpão de zinco com portão de enrolar. */
function galpao(
  x0,
  x1,
  z0,
  z1,
  dir,
  { h = 6, parede = '#7f8a92', teto = '#b9bcc0', nome, sub, fundo = '#26252c', tinta = '#ffd23f', vao = 5 },
) {
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  const f = new Fachada(m, x0, x1, z0, z1, dir, Y);
  const w = f.larg / 2;
  const ns = dir === 's' || dir === 'n';
  m.caixa(x0, Y - 0.2, z0, x1, Y + h, z1, parede, { ao: 0.75 });
  m.telhado(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3, Y + h, 1.7, teto, ns ? 'z' : 'x', parede);
  poeCaixa(x0, x1, z0, z1, Y + h + 1);
  f.quad(-w, w, 0, 0.9, 0.02, '#77737a');
  f.quad(-vao / 2 - 0.15, vao / 2 + 0.15, 0, 3.95, 0.03, '#3a3535');
  for (let k = 0; k < 9; k++)
    f.quad(-vao / 2, vao / 2, 0.05 + k * 0.42, 0.42 + k * 0.42, 0.05, k % 2 ? '#8f9399' : '#b9bcc0', 0.82, 1);
  if (nome)
    K.placas.naFachada(
      f,
      { texto: nome, sub, fundo, tinta },
      -Math.min(w - 0.4, 4),
      Math.min(w - 0.4, 4),
      4.15,
      5.35,
      0.08,
    );
  for (const u of [-w * 0.75, w * 0.75])
    if (w * 0.75 - 0.7 > vao / 2) {
      f.janela(u, 2.6, 1.3, 0.8, { peitoril: false });
    }
  const q = f.p(0, 4.1, 1.4);
  luz(q[0], q[1], q[2], '#ffe0a8', 9, 0.9, 0.3);
}
function sucata(x, z, y, n = 3) {
  const m = em(x, z);
  for (let k = 0; k < n; k++) {
    const c = r.item(['#a65a3a', '#5f7f8f', '#7f8a92', '#8a5a45', '#8f9399']);
    const a = r.entre(-0.25, 0.25);
    const X = x + a;
    const h = 0.95;
    m.caixa(X - 1.9, y + k * h, z - 0.85, X + 1.9, y + k * h + 0.6, z + 0.85, c, { ao: 0.75 });
    m.caixa(X - 1.1, y + k * h + 0.6, z - 0.72, X + 0.9, y + k * h + 0.95, z + 0.72, escurece(c, 0.7));
  }
  poeCaixa(x - 2.1, x + 2.1, z - 0.95, z + 0.95, y + n * 0.95);
}
export function pneus(x, z, y, n) {
  const m = em(x, z);
  for (let k = 0; k < n; k++)
    m.cil(x + r.entre(-0.05, 0.05), y + k * 0.21, z + r.entre(-0.05, 0.05), 0.33, 0.33, 0.2, 10, '#26242a');
  poeCaixa(x - 0.33, x + 0.33, z - 0.33, z + 0.33, y + n * 0.21).fina = true;
}
const zinco = (x0, x1, z0, z1, h = 2.3) => {
  let u = 0;
  const X = x1 - x0 > z1 - z0;
  const C = X ? x1 - x0 : z1 - z0;
  const m = em((x0 + x1) / 2, (z0 + z1) / 2);
  while (u < C - 0.05) {
    const w = Math.min(C - u, r.entre(0.9, 1.6));
    const hh = h + r.entre(-0.15, 0.2);
    const c = r.item(['#b9bcc0', '#a65a3a', '#5f7f8f', '#8f9399']);
    X
      ? m.caixa(x0 + u, -0.1, z0, x0 + u + w, hh, z1, c, { ao: 0.7 })
      : m.caixa(x0, -0.1, z0 + u, x1, hh, z0 + u + w, c, { ao: 0.7 });
    u += w;
  }
  poeCaixa(x0, x1, z0, z1, h);
};

export function baixada() {
  {
    // Y1: galpões e ferro-velho
    const { x0, x1, z0, z1 } = quadra('Y1');
    galpao(-262, -238, -9, z1, 's', {
      nome: 'GALPÃO 7',
      sub: 'PEÇA USADA · SEM NOTA, SEM CHORO',
      fundo: '#26252c',
      tinta: '#ffd23f',
      parede: '#5f7f8f',
      h: 6.4,
      vao: 6,
    });
    galpao(-236, x1, -9, z1, 's', {
      nome: 'RECICLA BAIXADA',
      sub: 'LATINHA · PAPELÃO · COBRE',
      fundo: '#1f7a4d',
      tinta: '#ffffff',
      parede: '#b9bcc0',
      h: 5,
      vao: 4,
    });
    galpao(x0, -264, -9, z1, 's', {
      nome: 'SERRALHERIA UNIÃO',
      fundo: '#b8322c',
      tinta: '#ffffff',
      parede: '#8f9399',
      h: 5,
      vao: 4,
    });
    zinco(x0, -255, z0, z0 + 0.12);
    zinco(-245, x1, z0, z0 + 0.12);
    zinco(x0, x0 + 0.12, z0, -9);
    zinco(x1 - 0.12, x1, z0, -9);
    placa(
      { texto: 'FERRO-VELHO DO JAIR', sub: 'COMPRO SUCATA', fundo: '#e9a21f', tinta: '#26252c', borda: '#26252c' },
      -250,
      3.4,
      z0 + 0.1,
      8.5,
      1.2,
      Math.PI,
      true,
    );
    for (const x of [-254.6, -245.4]) {
      em(x, z0).bloco(x, 2.3, z0 + 0.06, 0.24, 4.7, 0.24, '#7a573a');
    }
    for (const [x, z, n] of [
      [-272, -37, 3],
      [-267, -37, 2],
      [-262, -38, 4],
      [-240, -38, 3],
      [-235, -38, 4],
      [-229, -36, 2],
      [-272, -33, 1],
      [-229, -30, 3],
      [-272, -13, 2],
      [-240, -12.5, 2],
      [-229, -14, 3],
    ])
      sucata(x, z, relevo(x, z), n);
    for (const [x, z, n] of [
      [-257, -36, 5],
      [-256.2, -36.2, 3],
      [-243.5, -36, 4],
      [-224.4, -22, 6],
      [-275.6, -24, 5],
      [-274.8, -23.4, 2],
    ])
      pneus(x, z, relevo(x, z), n);
    luz(-250, 5, -30, '#ffe0a8', 14, 0.9, 0.5);
    em(-250, -30).bloco(-250, 2.6, -34, 0.12, 5.2, 0.12, '#8f9399');
  }
  {
    // X2: quadra de esporte, parquinho e trailer
    const q0 = -331;
    const q1 = -305;
    const w0 = 41;
    const w1 = 56;
    const cx = -318;
    const cz = 48.5;
    const BR = '#efe6d3';
    const li = (a, b, c, d, h = BR) => piso(a, b, c, d, h, 0.055);
    const m = em(cx, cz);
    piso(q0 - 2, q1 + 2, w0 - 2, w1 + 2, '#2f6fa8');
    piso(q0, q1, w0, w1, '#3f9a68', 0.042);
    li(q0, q1, w0, w0 + 0.1);
    li(q0, q1, w1 - 0.1, w1);
    li(q0, q0 + 0.1, w0, w1);
    li(q1 - 0.1, q1, w0, w1);
    li(cx - 0.05, cx + 0.05, w0, w1);
    for (const [a, b] of [
      [q0, q0 + 5],
      [q1 - 5, q1],
    ]) {
      li(a, b, cz - 3.6, cz - 3.5);
      li(a, b, cz + 3.5, cz + 3.6);
      li(a === q0 ? b - 0.1 : a, a === q0 ? b : a + 0.1, cz - 3.6, cz + 3.6);
    }
    for (const [gx, s] of [
      [q0, 1],
      [q1, -1],
    ]) {
      for (const z of [cz - 1.5, cz + 1.5]) {
        m.bloco(gx, Y + 1.05, z, 0.1, 2.1, 0.1, '#e0524d');
        poeCaixa(gx - 0.1, gx + 0.1, z - 0.1, z + 0.1, 2.3).fina = true;
      }
      m.bloco(gx, Y + 2.1, cz, 0.1, 0.1, 3.1, '#e0524d');
      m.bloco(gx - s * 0.9, Y + 1.9, cz, 0.12, 3.8, 0.12, '#8f9399');
      m.bloco(gx - s * 0.1, Y + 3.3, cz, 0.06, 1, 1.6, '#f7f3ea');
      m.det.cil(gx + s * 0.3, Y + 3.05, cz, 0.23, 0.23, 0.04, 10, '#e0622f', { tampas: false });
      for (let k = 0; k <= 6; k++) fio([gx, Y + 2.1, cz - 1.5 + k * 0.5], [gx - s * 0.8, Y, cz - 1.5 + k * 0.5]);
    }
    grade(q0 - 2, cx - 2, w0 - 2, w0 - 2, 3.2, '#7f8a92', { passo: 0.5 });
    grade(cx + 2, q1 + 2, w0 - 2, w0 - 2, 3.2, '#7f8a92', { passo: 0.5 });
    grade(q0 - 2, q0 - 2, w0 - 2, w1 + 2, 3.2, '#7f8a92', { passo: 0.5 });
    grade(q1 + 2, q1 + 2, w0 - 2, w1 + 2, 3.2, '#7f8a92', { passo: 0.5 });
    for (const [x, z] of [
      [q0 - 2, w0 - 2],
      [q1 + 2, w0 - 2],
      [q0 - 2, w1 + 2],
      [q1 + 2, w1 + 2],
    ]) {
      m.cil(x, Y, z, 0.12, 0.09, 7, 6, '#9a9aa0');
      m.bloco(x, 7.2, z, 1.2, 0.4, 0.2, '#fff3c4');
      luz(x + (x < cx ? 4 : -4), 7, z + (z < cz ? 4 : -4), '#eaf2ff', 17, 1.1, 0, true);
      luz(x, 7.2, z, '#eaf2ff', 3, 0.1, 1.2);
    }
    for (let k = 0; k < 3; k++)
      m.caixa(
        q0,
        Y + k * 0.42,
        w1 + 3 + k * 0.8,
        q1,
        Y + 0.42 + k * 0.42,
        w1 + 3.8 + k * 0.8,
        k % 2 ? '#e9b13b' : '#d8433b',
      );
    poeCaixa(q0, q1, w1 + 3, w1 + 5.4, 1.4);
    placa(
      { texto: 'ARENA DA BAIXADA', fundo: '#2f6fa8', tinta: '#ffd23f', borda: '#ffd23f', acesa: 0.6 },
      cx,
      3.5,
      w0 - 2,
      7,
      1.1,
      Math.PI,
      true,
    );
    for (const x of [cx - 3.4, cx + 3.4]) m.bloco(x, 2.3, w0 - 2, 0.12, 4.6, 0.12, '#7f8a92');
    // parquinho
    const p = em(-335, 72);
    p.quad([-337, Y + 1.7, 73], [-336, Y + 1.7, 73], [-336, Y + 1.7, 72], [-337, Y + 1.7, 72], '#e0524d');
    p.quad([-337, Y + 0.1, 76], [-336, Y + 0.1, 76], [-336, Y + 1.7, 73], [-337, Y + 1.7, 73], '#f4c542');
    for (const [x, z] of [
      [-337, 72],
      [-336, 72],
      [-337, 73],
      [-336, 73],
    ])
      p.bloco(x, Y + 1.2, z, 0.08, 2.4, 0.08, '#2f86c4');
    poeCaixa(-337, -336, 72, 76, 1.2);
    for (const z of [68, 71]) p.bloco(-331, Y + 1.2, z, 0.1, 2.4, 0.1, '#5cb85c');
    p.bloco(-331, Y + 2.4, 69.5, 0.1, 0.1, 3.1, '#5cb85c');
    for (const z of [69, 70.1]) {
      for (const o of [-0.2, 0.2]) fio([-331, Y + 2.4, z + o], [-331, Y + 0.55, z + o]);
      p.bloco(-331, Y + 0.52, z, 0.3, 0.05, 0.46, '#e0524d');
    }
    poeCaixa(-331.1, -330.9, 67.9, 71.1, 2.4).fina = true;
    // trailer de lanche
    const t = em(-300, 74);
    t.caixa(-303, Y + 0.5, 72, -298, Y + 2.8, 74.4, '#e9b13b', { fundo: true });
    t.quad(
      [-298.4, Y + 1.4, 71.98],
      [-302.6, Y + 1.4, 71.98],
      [-302.6, Y + 2.4, 71.98],
      [-298.4, Y + 2.4, 71.98],
      '#ffe2b0',
    );
    t.quad([-298.2, Y + 2.2, 70.6], [-302.8, Y + 2.2, 70.6], [-302.8, Y + 2.55, 72], [-298.2, Y + 2.55, 72], '#d8433b');
    t.quad(
      [-302.8, Y + 2.19, 70.6],
      [-298.2, Y + 2.19, 70.6],
      [-298.2, Y + 2.54, 72],
      [-302.8, Y + 2.54, 72],
      '#d8433b',
      0.6,
    );
    for (const x of [-301.5, -299.5]) t.cil(x - 0.1, Y + 0.3, 72.3, 0.3, 0.3, 0.2, 10, '#26242a', { eixo: 'x' });
    placa(
      { texto: 'TRAILER DO BAIXINHO', sub: 'DOGÃO COM PURÊ', fundo: '#b8322c', tinta: '#ffe08a', acesa: 0.8 },
      -300.5,
      Y + 2.85,
      72,
      4.6,
      0.9,
      Math.PI,
      true,
    );
    poeCaixa(-303, -298, 72, 74.4, 3);
    luz(-300.5, 2.4, 70.6, '#ffdca8', 8, 1, 0.3, true);
    mesa(-303, 68.6, Y, '#e0524d');
    mesa(-298.6, 68.2, Y, '#e0524d');
    for (const [x, z] of [
      [-340, 32],
      [-329, 33],
      [-300, 33],
      [-296, 60],
      [-340, 62],
      [-324, 76],
      [-314, 77],
      [-340, 47],
    ])
      arvore(x, z, Y, r.entre(1, 1.3), undefined, true);
    for (const x of [-326, -310]) banco(x, 36, Y);
  }
  {
    // Y2: conjunto habitacional
    const cor = '#e9d3b0';
    for (const [a, b, c, d, dir, nome, viva] of [
      [-275, -256, 30, 41, 'n', 'BLOCO A', '#e67a58'],
      [-253, -239.5, 30, 41, 'n', 'BLOCO B', '#3fa79f'],
      [-275, -256, 67, 78, 's', 'BLOCO C', '#5a9bd4'],
      [-250, -228, 67, 78, 's', 'BLOCO D', '#e9b13b'],
    ])
      predio(a, b, c, d, dir, { andares: 5, parede: cor, viva, nome, laterais: ['l', 'o'] });
    for (const [x, z] of [
      [-268, 48],
      [-252, 50],
      [-262, 60],
      [-244, 60],
      [-273, 58],
      [-230, 57],
    ])
      arvore(x, z, Y, 1.2, undefined, true);
    for (const z of [51, 54]) {
      varal(em(-262, z), -270, -262, Y, z);
    }
    banco(-250, 57, Y);
    banco(-256, 47, Y, 'z');
    lixeira(-254, 44, Y);
    lampiao(-258, 54, Y, '#ffd9a8', 4.2);
    lampiao(-242, 53, Y, '#ffd9a8', 4.2);
    piso(-254.6, -253.4, 41, 67, '#cbbfa9');
    piso(-275, -226, 53.4, 54.8, '#cbbfa9', 0.026);
    vaga(-233, 52, 0, 'hatch', '#8a8f96');
    vaga(-229.6, 60, Math.PI, 'seda', '#7f8a3a');
  }
}

/** Viaduto que nunca ficou pronto. Embaixo dele, gente mora. */
export function viaduto() {
  const x0 = -238;
  const x1 = -197;
  const z0 = 37;
  const z1 = 47;
  const y = 8.5;
  const m = em(-222, 42);
  const n = em(-205, 42);
  m.caixa(x0, y, z0, -215, y + 0.9, z1, '#b9b0a2', { fundo: true });
  n.caixa(-215, y, z0, x1, y + 0.9, z1, '#b9b0a2', { fundo: true });
  for (const z of [z0, z1 - 0.25]) {
    m.caixa(x0, y + 0.9, z, -215, y + 1.75, z + 0.25, '#a8a196');
    n.caixa(-215, y + 0.9, z, x1, y + 1.75, z + 0.25, '#a8a196');
  }
  for (const x of [-228, -202]) {
    const q = em(x, 42);
    q.caixa(x - 0.8, -0.2, 39, x + 0.8, y - 0.8, 45, '#a8a196', { ao: 0.8 });
    q.caixa(x - 1.1, y - 0.8, z0 + 0.4, x + 1.1, y, z1 - 0.4, '#a8a196', { fundo: true });
    poeCaixa(x - 0.8, x + 0.8, 39, 45, y);
  }
  poeCaixa(x0, x1, z0, z1, y + 1, y);
  for (let k = 0; k < 14; k++)
    for (const [x, s] of [
      [x0, -1],
      [x1, 1],
    ]) {
      const z = z0 + 0.5 + k * 0.69;
      const l = r.entre(0.5, 1.3);
      (s < 0 ? m : n).det.bloco(x + (s * l) / 2, y + (k % 2 ? 0.25 : 0.65), z, l, 0.05, 0.05, '#8a4b32');
    }
  placa(
    { texto: 'OBRA PARADA', sub: 'ENTREGA PREVISTA: LOGO, LOGO', fundo: '#e9b13b', tinta: '#26252c', borda: '#26252c' },
    -209,
    Y + 1.4,
    51.4,
    4,
    1.5,
    0,
    true,
  );
  for (const x of [-210.7, -207.3]) em(x, 51.4).bloco(x, 1.2, 51.4, 0.1, 2.3, 0.1, '#7a573a');
  // debaixo: barraca de lona, colchão, sofá velho, carroça de catador e fogo no latão
  const D = em(-233, 42);
  const lona = (x, z, c, g) => {
    const s = Math.sin(g);
    const k = Math.cos(g);
    const p = (u, v, h) => [x + k * u + s * v, Y + h, z - s * u + k * v];
    D.quad(p(-1.2, 0.9, 0), p(1.2, 0.9, 0), p(1.2, 0, 1.35), p(-1.2, 0, 1.35), c);
    D.quad(p(1.2, -0.9, 0), p(-1.2, -0.9, 0), p(-1.2, 0, 1.35), p(1.2, 0, 1.35), c, 0.9);
    D.quad(p(1.2, 0.9, 0), p(-1.2, 0.9, 0), p(-1.2, 0, 1.34), p(1.2, 0, 1.34), '#2b2a30', 0.8);
    D.quad(p(-1.2, -0.9, 0), p(1.2, -0.9, 0), p(1.2, 0, 1.34), p(-1.2, 0, 1.34), '#2b2a30', 0.8);
    poeCaixa(x - 1, x + 1, z - 1, z + 1, Y + 1.2).fina = true;
  };
  lona(-234.5, 39.4, '#2f6fa8', 0.3);
  lona(-235, 44.6, '#5f7f8f', -0.2);
  D.caixa(-232.6, Y, 44.2, -230.7, Y + 0.18, 45.2, '#d9c4b0');
  D.caixa(-232.6, Y + 0.18, 44.2, -232, Y + 0.28, 45.2, '#f4f1ea');
  D.caixa(-232.8, Y, 38, -230.9, Y + 0.42, 38.9, '#7a4a55');
  D.caixa(-232.8, Y + 0.42, 38, -230.9, Y + 0.9, 38.25, '#7a4a55');
  for (const x of [-232.8, -231.1]) D.caixa(x, Y + 0.42, 38.2, x + 0.2, Y + 0.62, 38.9, '#6b3f4a');
  poeCaixa(-232.8, -230.9, 38, 38.9, 0.9).fina = true;
  D.cil(-230.6, Y, 41.6, 0.28, 0.28, 0.82, 10, '#8a4b32');
  D.cil(-230.6, Y + 0.7, 41.6, 0.2, 0.02, 0.55, 6, '#ff5a1f', { tampas: false });
  D.cil(-230.6, Y + 0.74, 41.6, 0.12, 0.02, 0.4, 5, '#ffd23f', { tampas: false });
  poeCaixa(-230.9, -230.3, 41.3, 41.9, 1).fina = true;
  luz(-230.6, 1.5, 41.6, '#ff9a4a', 9, 1.2, 0.7, true);
  D.caixa(-226.8, Y + 0.5, 36.4, -225, Y + 0.6, 37.6, '#8a6440', { fundo: true });
  for (const z of [36.4, 37.55]) D.caixa(-226.8, Y + 0.6, z, -225, Y + 1.15, z + 0.05, '#8a6440');
  D.caixa(-226.6, Y + 0.6, 36.5, -225.2, Y + 1.3, 37.5, '#c9a26a');
  for (const z of [36.3, 37.7]) D.cil(-225.9, Y + 0.34, z - 0.04, 0.34, 0.34, 0.08, 12, '#26242a', { eixo: 'z' });
  poeCaixa(-226.9, -224.9, 36.3, 37.7, 1.2);
  sacos(-228.5, 47.6, Y, 5);
  sacos(-236.5, 41.8, Y, 4);
  D.bloco(-229.2, Y + 0.2, 43.2, 0.42, 0.4, 0.42, '#c9a25c');
  D.bloco(-231.8, Y + 0.2, 42.6, 0.4, 0.4, 0.4, '#4aa3df');
}
