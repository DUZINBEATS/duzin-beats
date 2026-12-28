// O que cresceu em volta do miolo: Baixada, viaduto, bairro de rico, condomínio, lagoa, píer, mata e horizonte.
import { Fachada } from './malha.js';
import {
  K,
  r,
  Y,
  em,
  placa,
  luz,
  fio,
  arvore,
  arvoreLonge,
  arbusto,
  palmeira,
  cercaViva,
  muro,
  grade,
  banco,
  lixeira,
  sacos,
  mesa,
  lampiao,
  vaga,
  varal,
  mureta,
  poeCaixa,
  relevo,
  tipoEm,
  T,
  FERRO,
  VIDRO,
  VERDES,
  escurece,
} from './pecas.js';
import { loja, predio, torre, sobrado, mansao, fileira, vitrine } from './predios.js';
import { CONDOMINIO, LAGOA, PIER, quadra, NIVEL_LAGOA } from './planta.js';
import { anotaBalcao } from './comercio.js';
import { aqui } from './medida.js';

const L = (w, op) => ({ w, op, faz: loja });
const auto = (peso) => ({ peso });
const H = Math.PI / 2;
/** Retângulo pintado no chão plano do quarteirão. */
const piso = (x0, x1, z0, z1, hex, o = 0.03) =>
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
function pneus(x, z, y, n) {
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

export function servicos() {
  {
    // Z1: delegacia, posto de saúde e escola
    const f = loja(-204, -178, -4, 12, 's', {
      tipo: 'delegacia',
      nome: 'DELEGACIA DA VILA',
      sub: 'POLÍCIA CIVIL · 24 HORAS',
      fundo: '#22304f',
      tinta: '#ffffff',
      parede: '#cfd6dc',
      andares: 2,
      laterais: ['l', 'o'],
      brilho: '#cfe0ff',
    });
    const m = em(-191, 6);
    for (const u of [-1.3, 1.3]) {
      const p = f.p(u * 2.2, 2.4, 0.4);
      m.det.bloco(p[0], p[1], p[2], 0.2, 0.24, 0.2, '#7fd1ff');
      luz(p[0], p[1], p[2], '#5a9bff', 9, 1.1, 0.5);
    }
    m.bloco(-177, 4, 13.2, 0.1, 8, 0.1, '#c9ccd1');
    m.quad([-177, 6.4, 13.2], [-174.9, 6.4, 13.2], [-174.9, 7.8, 13.2], [-177, 7.8, 13.2], '#2f9a63');
    m.quad([-174.9, 6.4, 13.19], [-177, 6.4, 13.19], [-177, 7.8, 13.19], [-174.9, 7.8, 13.19], '#2f9a63', 0.8);
    const g = loja(-173, -150, -2, 12, 's', {
      tipo: 'saude',
      nome: 'POSTO DE SAÚDE',
      sub: 'ATENDIMENTO DE GRAÇA',
      fundo: '#ffffff',
      tinta: '#1f7a6d',
      parede: '#f4f1ea',
      andares: 1,
      laterais: ['o', 'l'],
      brilho: '#f0fbff',
    });
    K.placas.naFachada(g, { texto: '+', fundo: '#d8433b', tinta: '#ffffff' }, 6, 7.6, 2.2, 3.8, 0.16);
    predio(-204, -152, -42, -28, 'n', {
      andares: 2,
      parede: '#f1e6d2',
      viva: '#3fa79f',
      nome: 'ESCOLA SABIÁ-LARANJEIRA',
    });
    muro(-206.8, -206.4, -42, 11.8, 2.2, '#e6dfd2');
    muro(-148.4, -148, -42, 11.8, 2.2, '#e6dfd2');
    piso(-196, -172, -23, -10, '#3f9a68');
    piso(-195.6, -172.4, -22.6, -10.4, '#2f6fa8', 0.036);
    for (const [x, z] of [
      [-202, -22],
      [-202, -12],
      [-166, -22],
      [-158, -10],
      [-154, -20],
      [-166, -9],
    ])
      arvore(x, z, Y, 1.2, undefined, true);
    vaga(-196, 15.9, -H, 'viatura', '#e9e6df');
    vaga(-186.5, 15.9, -H, 'viatura', '#e9e6df');
  }
  {
    // Z2: posto de gasolina, motel e comércio de estrada
    fileira('n', -194, -148, 28, 38, [
      L(11, {
        tipo: 'oficina',
        nome: 'BORRACHARIA DO GORDO',
        sub: '24 HORAS · TOQUE A CAMPAINHA',
        fundo: '#26252c',
        tinta: '#ffd23f',
        parede: '#8a96a0',
        andares: 1,
      }),
      L(12, {
        tipo: 'lanche',
        nome: 'LANCHONETE PONTO FINAL',
        sub: 'COXINHA · CALDO · CAFÉ',
        fundo: '#d8622b',
        tinta: '#fff6df',
        parede: '#f4e7cf',
        toldo: ['#d8622b', '#fbf1dc'],
      }),
      auto(),
    ]);
    for (const z of [30, 31]) pneus(-195 + (z - 30) * 0.8, z, Y, 5);
    const m = em(-192, 64);
    const a = -204;
    const b = -181;
    const c = 57;
    const d = 71;
    m.caixa(a, 5, c, b, 5.8, d, '#e6dfd2', { fundo: true });
    for (const [q, w, e, t] of [
      [a, b, c - 0.05, c],
      [a, b, d, d + 0.05],
    ])
      m.caixa(q, 5.05, e, w, 5.75, t, '#e9a21f');
    m.caixa(a - 0.05, 5.05, c, a, 5.75, d, '#e9a21f');
    m.caixa(b, 5.05, c, b + 0.05, 5.75, d, '#e9a21f');
    placa({ texto: 'POSTO MARÉ', fundo: '#e9a21f', tinta: '#22304f', acesa: 1 }, -192.5, 5.08, d + 0.07, 8, 0.62, 0);
    placa({ texto: 'POSTO MARÉ', fundo: '#e9a21f', tinta: '#22304f', acesa: 1 }, a - 0.07, 5.08, 64, 6, 0.62, -H);
    for (const x of [-198.5, -186.5]) {
      m.caixa(x - 0.7, Y, 60, x + 0.7, Y + 0.16, 68, '#d9d2c4');
      for (const z of [61, 67]) {
        m.bloco(x, 2.6, z, 0.3, 4.9, 0.3, '#f4f1ea');
      }
      for (const z of [62.8, 65.2]) {
        m.caixa(x - 0.35, Y + 0.16, z - 0.5, x + 0.35, Y + 1.9, z + 0.5, '#d8433b', { topo: '#f4f1ea' });
        for (const s of [-1, 1])
          m.det.quad(
            [x + s * 0.36, Y + 1.15, z + s * 0.35],
            [x + s * 0.36, Y + 1.15, z - s * 0.35],
            [x + s * 0.36, Y + 1.7, z - s * 0.35],
            [x + s * 0.36, Y + 1.7, z + s * 0.35],
            '#dff0ff',
          );
      }
      poeCaixa(x - 0.7, x + 0.7, 60.6, 67.4, 2);
      for (const z of [62.8, 65.2]) {
        const [X, Z] = aqui(x, z);
        (K.pontos.bombas ??= []).push({ x: X, z: Z });
      }
    }
    for (const x of [-200, -192.5, -185])
      for (const z of [61, 67]) {
        m.quad(
          [x - 1, 4.98, z - 0.4],
          [x + 1, 4.98, z - 0.4],
          [x + 1, 4.98, z + 0.4],
          [x - 1, 4.98, z + 0.4],
          '#fff3c4',
        );
        luz(x, 4.8, z, '#f4f8ff', 12, 1, 0.45, true);
      }
    poeCaixa(a, b, c, d, 5.8, 5);
    loja(-194, -176, 46, 53, 's', {
      nome: 'CONVENIÊNCIA MARÉ',
      sub: 'GELO · CARVÃO · RECARGA',
      fundo: '#22304f',
      tinta: '#ffd23f',
      parede: '#f4f1ea',
      andares: 1,
      laterais: ['l', 'o'],
      brilho: '#e6f2ff',
    });
    {
      const t = em(-204.5, 77);
      t.caixa(-205, 0, 76.6, -204, 5.4, 77.4, '#e9a21f');
      placa(
        { texto: 'COMUM 5,89\nETANOL 3,99', fundo: '#22304f', tinta: '#59f0c2', acesa: 1 },
        -204.5,
        2.4,
        77.42,
        0.96,
        1.5,
        0,
      );
      poeCaixa(-205, -204, 76.6, 77.4, 5);
      placa(
        { texto: 'COMUM 5,89\nETANOL 3,99', fundo: '#22304f', tinta: '#59f0c2', acesa: 1 },
        -205.02,
        2.4,
        77,
        0.76,
        1.3,
        -H,
      );
    }
    // motel: muro alto, portal, luz rosa. A porta fecha e o resto é da conta deles.
    const MZ = 80;
    const R = '#7c2746';
    muro(-174, -166, MZ - 0.4, MZ, 2.8, '#d8647a');
    muro(-158, -148, MZ - 0.4, MZ, 2.8, '#d8647a');
    muro(-174, -173.6, 55, MZ, 2.8, '#d8647a');
    muro(-148.4, -148, 40, MZ, 2.8, '#d8647a');
    muro(-173.6, -148, 54.6, 55, 2.8, '#d8647a');
    const p = em(-162, 78);
    for (const x of [-166, -158.6]) p.caixa(x, 0, MZ - 1.6, x + 0.6, 4.4, MZ + 0.2, R);
    p.caixa(-166.4, 4.4, MZ - 1.8, -157.6, 5.2, MZ + 0.4, R, { fundo: true });
    p.caixa(-165.4, 0, MZ - 1.2, -158.6, 4.4, MZ - 1.1, '#26252c');
    for (let k = 0; k < 14; k++)
      p.det.quad(
        [-165.4 + k * 0.486, 0.05, MZ - 1.05],
        [-165.4 + (k + 0.86) * 0.486, 0.05, MZ - 1.05],
        [-165.4 + (k + 0.86) * 0.486, 4.3, MZ - 1.05],
        [-165.4 + k * 0.486, 4.3, MZ - 1.05],
        k % 2 ? '#c2457e' : '#a8386c',
      );
    poeCaixa(-166.4, -157.6, MZ - 1.6, MZ - 0.6, 5);
    placa(
      {
        texto: 'MOTEL VAGA-LUME',
        sub: 'DISCRIÇÃO E AR-CONDICIONADO',
        fundo: '#4a1747',
        tinta: '#ff8fc0',
        borda: '#ffd23f',
        acesa: 1.4,
      },
      -162,
      5.3,
      MZ - 0.6,
      8,
      1.9,
      0,
      true,
    );
    for (const x of [-165.7, -158.3]) {
      p.bloco(x, 4.15, MZ + 0.3, 0.14, 0.5, 0.14, '#ff5aa8');
      luz(x, 3.6, MZ + 1.2, '#ff5aa8', 11, 1.2, 0.8, true);
    }
    for (const [zA, zB, d] of [
      [57, 63, 's'],
      [70, 76, 'n'],
    ]) {
      const q = em(-160, zA);
      q.caixa(-172, Y, zA, -149, Y + 3, zB, '#d8647a', { ao: 0.85 });
      poeCaixa(-172, -149, zA, zB, Y + 4.2);
      q.telhado(-172.2, -148.8, zA - 0.4, zB + 0.4, Y + 3, 1.3, '#b45434', 'x', '#d8647a');
      const f2 = new Fachada(q, -172, -149, zA, zB, d, Y);
      for (let k = 0; k < 6; k++) {
        const u = -9.6 + k * 3.84;
        f2.quad(u - 1.2, u + 0.6, 0, 2.3, 0.04, '#7c2746');
        f2.porta(u + 1.3, 0.8, 2, '#f0ead9');
      }
    }
    for (const [x, z] of [
      [-152, 50],
      [-160, 48],
      [-168, 45],
      [-156, 43],
    ])
      arvore(x, z, Y, 1.1, undefined, true);
  }
}

// ---------------------------------------------------------------- bairro de rico
export function chique() {
  {
    // E1: concessionária, grife, café e escritórios
    const { x0, x1, z0, z1 } = quadra('E1');
    loja(x0, 164, 1, z1, 's', {
      nome: 'CAFÉ DA GARÇA',
      sub: 'EXPRESSO · BRUNCH · JAZZ',
      fundo: '#2b3a34',
      tinta: '#e9d3a4',
      parede: '#cfc8bb',
      andares: 2,
      chique: true,
      tipo: 'cafe',
      laterais: ['o'],
      brilho: '#ffe2b0',
    });
    // Tiê Motors: caixa de vidro com carro em cima do tablado
    const a = 166;
    const b = 190;
    const c = -10;
    const m = em(178, 2);
    const f = new Fachada(m, a, b, c, z1, 's', Y);
    m.caixa(a, Y, c, b, 6.4, 4, '#26252c', { ao: 0.85 });
    m.caixa(a - 0.4, 5.4, 3.5, b + 0.4, 6.4, z1 + 0.5, '#d8433b', { fundo: true });
    piso(a, b, 4, z1, '#d9d4ca');
    poeCaixa(a, b, c, 4, 7);
    for (const x of [a + 0.1, a + 6, 184, b - 0.1]) m.bloco(x, 2.8, z1 - 0.1, 0.16, 5.3, 0.16, '#f4f1ea');
    for (const [u, w] of [
      [a, a + 6],
      [184, b],
    ]) {
      m.quad([u, Y, z1 - 0.1], [w, Y, z1 - 0.1], [w, 1.1, z1 - 0.1], [u, 1.1, z1 - 0.1], '#8fb8c4');
      m.quad([w, Y, z1 - 0.12], [u, Y, z1 - 0.12], [u, 1.1, z1 - 0.12], [w, 1.1, z1 - 0.12], '#8fb8c4', 0.7);
      poeCaixa(u, w, z1 - 0.2, z1, 3).fina = true;
    }
    K.placas.naFachada(
      f,
      { texto: 'TIÊ MOTORS', sub: 'SEU PRÓXIMO CARRO MORA AQUI', fundo: '#d8433b', tinta: '#ffffff', acesa: 1.1 },
      -7,
      7,
      5.35,
      6.2,
      0.56,
    );
    for (const x of [171, 178, 185]) {
      m.quad([x - 1.6, 5.38, 7], [x + 1.6, 5.38, 7], [x + 1.6, 5.38, 9], [x - 1.6, 5.38, 9], '#e9f4ff');
      luz(x, 5, 8, '#f4f8ff', 11, 1.1, 0.3, true);
    }
    poeCaixa(a - 0.4, b + 0.4, 3.5, z1 + 0.5, 6.4, 5.4);
    for (const [x, mod, cor] of [
      [170, 'tie', '#d8433b'],
      [178, 'suv', '#26252c'],
      [186, 'seda', '#e9e6df'],
    ]) {
      m.cil(x, Y, 7.6, 2.6, 2.6, 0.14, 18, '#f4f1ea');
      const [X, Z] = aqui(x, 7.6);
      K.vagas.push({
        x: X,
        z: Z,
        y: Y + 0.14,
        yaw: 0.5,
        modelo: mod === 'tie' ? 'esportivo' : mod,
        cor,
        vitrine: true,
        caixa: poeCaixa(x - 1.5, x + 1.5, 5.6, 9.6, 1.6),
      });
    }
    {
      const [X, Z] = aqui(178, 7.6);
      (K.pontos.vitrines ??= {}).carros = { x: X, z: Z, y: Y + 0.14, yaw: 0.5, gira: 0 };
      anotaBalcao('carros', 'TIÊ MOTORS', [177.4, 11.3], [174.1, 9.1]);
    }
    loja(192, x1, -1, z1, 's', {
      nome: 'GARÇA FINA',
      sub: 'ROUPA SOB MEDIDA',
      fundo: '#26252c',
      tinta: '#e9d3a4',
      parede: '#f4f1ea',
      andares: 2,
      chique: true,
      tipo: 'grife',
      laterais: ['l'],
      brilho: '#ffe9c8',
    }); // o provador é na calçada: lá dentro o freguês pode encostar em alguma coisa
    torre(x0 + 2, 166, z0, -26, 'n', { andares: 9, nome: 'ED. GARÇA BRANCA', viva: '#8b8f92' });
    loja(170, 186, z0, -30, 'n', {
      nome: 'RESTAURANTE MARÉ BRAVA',
      sub: 'FRUTOS DO MAR',
      fundo: '#1f5f6d',
      tinta: '#fff6df',
      parede: '#e6dfd2',
      andares: 2,
      chique: true,
      tipo: 'restaurante',
      laterais: ['l', 'o'],
    });
    torre(190, x1, z0, -26, 'n', { andares: 11, nome: 'ED. TUIUIÚ', viva: '#7a573a' });
    for (const [x, z] of [
      [152, -8],
      [160, -14],
      [170, -20],
      [180, -18],
      [190, -14],
      [200, -10],
      [204, -18],
    ])
      r.chance(0.5) ? palmeira(x, z, Y) : arvore(x, z, Y, 1.2, r.item(['#e0a33a', '#4f9440', '#d0567f']), true);
  }
  {
    // E2: shopping
    const x0 = 151;
    const x1 = 204;
    const z0 = 30;
    const z1 = 65;
    const m = em(172, 46);
    const n = em(190, 46);
    m.caixa(x0, Y, z0, 178, 10.5, z1, '#e6dfd2', { ao: 0.88 });
    n.caixa(178, Y, z0, x1, 10.5, z1, '#e6dfd2', { ao: 0.88 });
    poeCaixa(x0, x1, z0, z1, 10.5);
    poeCaixa(172, 183, z0 - 1.2, z1 + 1.2, 8.5);
    mureta(m, x0, x1, z0, z1, 10.5, 0.8, '#d9d4ca');
    for (const d of ['n', 's']) {
      const f = new Fachada(d === 'n' ? m : n, x0, x1, z0, z1, d, Y);
      f.caixa(-5.5, 5.5, 0, 8.4, 0, 1.2, '#1f7a6d');
      f.quad(-4.8, 4.8, 0, 5, 1.22, VIDRO, 0.8, 1.3);
      for (const u of [-1.6, 0, 1.6]) f.quad(u - 0.04, u + 0.04, 0, 5, 1.25, '#e6dfd2');
      f.caixa(-6.4, 6.4, 5, 5.3, 0, 3.4, '#f4f1ea');
      K.placas.naFachada(
        f,
        { texto: 'SHOPPING MARÉ ALTA', fundo: '#1f7a6d', tinta: '#ffffff', acesa: 1.2 },
        -5,
        5,
        6,
        7.6,
        1.24,
      );
      vitrine(f, -24, -9, 3.6, '#ffe2b0');
      vitrine(f, 9, 24, 3.6, '#f7e8cc');
      f.quad(-26, 26, 7.6, 9.4, 0.04, '#3fa79f');
      for (const u of [-16, 16]) {
        f.quad(u - 5, u + 5, 5, 9.6, 0.06, ['#e9b13b', '#d8647a'][u > 0 ? 1 : 0]);
      }
      for (const u of [-16, 0, 16]) {
        const p = f.p(u, 3.6, 3);
        luz(p[0], p[1], p[2], '#ffe9c8', 13, 1.1, 0.3);
      }
    }
    piso(150, 205, 66.5, 79, '#5d5b63');
    for (let x = 153; x < 204; x += 2.8) piso(x, x + 0.1, 67, 72, '#e9e6de', 0.045);
    for (const [x, t, c] of [
      [154.4, 'suv', '#e9e6df'],
      [160, 'seda', '#26252c'],
      [171.2, 'hatch', '#c0392b'],
      [176.8, 'suv', '#2f5f8a'],
      [188, 'seda', '#8a8f96'],
      [196.4, 'esportivo', '#e9b13b'],
    ])
      vaga(x, 69.4, 0, t, c);
    for (const x of [152, 164, 192, 204]) {
      palmeira(x, 28.8, Y, 0.9);
    }
    for (const x of [158, 178, 198]) lampiao(x, 77.6, Y, '#ffeacc', 5);
    for (const x of [156, 200]) arbusto(x, 29.2, Y, 1);
  }
  {
    // F2: torres com jardim e piscina
    const { x0, x1, z0, z1 } = quadra('F2');
    for (const [a, b, c, d, dir, n, nome, v] of [
      [227, 242, 31, 46, 'n', 14, 'ED. ARARA', '#8b8f92'],
      [258, 273, 31, 46, 'n', 17, 'ED. TUCANO', '#7a573a'],
      [227, 242, 62, 77, 's', 16, 'ED. GUARÁ', '#1f5f6d'],
      [258, 273, 62, 77, 's', 13, 'ED. SAÍRA', '#a0713f'],
    ])
      torre(a, b, c, d, dir, { andares: n, nome, viva: v, parede: r.item(['#f4f1ea', '#e6dfd2', '#f7efe0']) });
    piso(244, 256, z0, z1, '#cbbfa9');
    piso(240.5, 259.5, 47.5, 60.5, '#e6dcc6', 0.036);
    K.dec
      .em(250, 54)
      .quad([243.5, Y + 0.06, 58], [256.5, Y + 0.06, 58], [256.5, Y + 0.06, 50], [243.5, Y + 0.06, 50], '#3fb8c9');
    poeCaixa(243.5, 256.5, 50, 58, Y + 0.7).fina = true;
    luz(250, 0.6, 54, '#5fe0ee', 12, 1, 0);
    grade(x0, 246.5, z1, z1, 2.4, FERRO, { base: 0.4 });
    grade(253.5, x1, z1, z1, 2.4, FERRO, { base: 0.4 });
    grade(x0, 246.5, z0, z0, 2.4, FERRO, { base: 0.4 });
    grade(253.5, x1, z0, z0, 2.4, FERRO, { base: 0.4 });
    grade(x0, x0, z0, z1, 2.4, FERRO, { base: 0.4 });
    grade(x1, x1, z0, z1, 2.4, FERRO, { base: 0.4 });
    for (const [x, z] of [
      [232, 54],
      [238, 50],
      [262, 57],
      [268, 52],
      [246, 34],
      [254, 34],
      [246, 74],
      [254, 74],
    ])
      palmeira(x, z, Y, 0.95);
    for (const [x, z] of [
      [244.5, 42],
      [255.5, 42],
      [244.5, 66],
      [255.5, 66],
    ]) {
      arbusto(x, z, Y, 1.1, '#d0567f');
      lampiao(x, z + 2, Y);
    }
  }
  {
    // G2: sobrados
    const { x0, x1, z0, z1 } = quadra('G2');
    const p = 13;
    fileira('n', x0, x1, z0, z0 + p, [], true, sobrado);
    fileira('s', x0, x1, z1 - p, z1, [], true, sobrado);
    fileira('o', z0 + p, z1 - p, x0, x0 + p, [], false, sobrado);
    fileira('l', z0 + p, z1 - p, x1 - p, x1, [], false, sobrado);
    for (let k = 0; k < 4; k++) arvore(r.entre(x0 + 16, x1 - 16), r.entre(z0 + 17, z1 - 17), Y, 1.2);
  }
  for (const z of [14.2]) for (let x = 152; x < 208; x += 14) lampiao(x, z, Y, '#ffe9c8', 4.4);
  for (let x = 232; x < 344; x += 22)
    if (Math.abs(x - 285) > 12) {
      lampiao(x, 26, Y, '#ffe9c8', 4.4);
      arvore(x + 9, 26.4, Y, 0.85, r.item(['#e0a33a', '#d0567f', '#7a5fb0']), true);
    }
  for (let x = 160; x < 350; x += 24) if (Math.abs(x - 215) > 9 && Math.abs(x - 285) > 9) palmeira(x, 82.4, Y, 1);
}

export function condominio() {
  const C = CONDOMINIO;
  const { x0, x1, z0, z1 } = C;
  const h = 3;
  const P = '#c9b897';
  const g = C.portao;
  const e = 0.36;
  const a = g.x - g.meia;
  const b = g.x + g.meia;
  const m = em(g.x, z1);
  muro(x0, a - 1, z1 - e, z1, h, P);
  muro(b + 4.6, x1, z1 - e, z1, h, P);
  muro(x0, x1, z0, z0 + e, h, P);
  muro(x0, x0 + e, z0, z1, h, P);
  muro(x1 - e, x1, z0, z1, h, P);
  // cerca elétrica e trepadeira
  for (const [ax, az, bx, bz] of [
    [x0, z1, a - 1, z1],
    [b + 4.6, z1, x1, z1],
    [x0, z0, x1, z0],
    [x0, z0, x0, z1],
    [x1, z0, x1, z1],
  ]) {
    const Lq = Math.hypot(bx - ax, bz - az);
    const n = Math.round(Lq / 4);
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      em(x, z).det.bloco(x, h + 0.5, z, 0.04, 0.6, 0.04, '#8f9399');
    }
    for (const v of [0.35, 0.55, 0.75]) fio([ax, h + v, az], [bx, h + v, bz]);
  }
  for (let x = x0 + 3; x < x1; x += 7) {
    if (x < a - 3 || x > b + 7) {
      arbusto(x, z1 + 0.7, Y, 1.0, r.item(['#357a3a', '#d0567f']));
    }
  }
  // portaria: guarita de vidro, pórtico e nome
  m.caixa(b + 0.6, Y, z1 - 3.4, b + 4.6, 3.2, z1 + 0.9, '#f4f1ea', { ao: 0.85 });
  poeCaixa(b + 0.6, b + 4.6, z1 - 3.4, z1 + 0.9, 3.4);
  const f = new Fachada(m, b + 0.6, b + 4.6, z1 - 3.4, z1 + 0.9, 'o', Y);
  f.quad(-1.7, 1.7, 1, 2.6, 0.05, VIDRO, 0.8, 1.3);
  const f2 = new Fachada(m, b + 0.6, b + 4.6, z1 - 3.4, z1 + 0.9, 's', Y);
  f2.quad(-1.6, 1.6, 1, 2.6, 0.05, VIDRO, 0.8, 1.3);
  m.caixa(a - 1.6, 4.6, z1 - 4, b + 5.2, 5.1, z1 + 1.6, '#e6dfd2', { fundo: true });
  m.caixa(a - 1.7, 4.5, z1 + 1.6, b + 5.3, 5.2, z1 + 1.7, '#7a573a');
  for (const x of [a - 1, b + 0.5]) {
    m.caixa(x - 0.35, 0, z1 - 3.6, x + 0.35, 4.6, z1 - 2.9, P, { ao: 0.8 });
    m.caixa(x - 0.35, 0, z1 + 0.6, x + 0.35, 4.6, z1 + 1.3, P, { ao: 0.8 });
    poeCaixa(x - 0.35, x + 0.35, z1 - 3.6, z1 - 2.9, 4.6).fina = true;
    poeCaixa(x - 0.35, x + 0.35, z1 + 0.6, z1 + 1.3, 4.6).fina = true;
  }
  m.caixa(g.x - 0.25, 0, z1 - 1.4, g.x + 0.25, 0.2, z1 + 0.6, '#e8b73b');
  placa(
    {
      texto: 'JARDIM DAS GARÇAS',
      sub: 'ENTRADA SÓ COM AUTORIZAÇÃO',
      fundo: '#2b3a34',
      tinta: '#e9d3a4',
      borda: '#e9d3a4',
      acesa: 0.9,
    },
    a - 9,
    1.0,
    z1 + 0.06,
    9,
    1.6,
    0,
  );
  for (const x of [a + 2, b - 2]) {
    m.quad(
      [x - 1, 4.58, z1 - 1.6],
      [x + 1, 4.58, z1 - 1.6],
      [x + 1, 4.58, z1 - 0.8],
      [x - 1, 4.58, z1 - 0.8],
      '#fff3c4',
    );
    luz(x, 4.4, z1 - 1, '#fff0d8', 12, 1.1, 0.35, true);
  }
  luz(b + 2.6, 2.4, z1 + 1.6, '#dfeaff', 6, 0.8, 0);
  luz(a - 9, 1.6, z1 + 1.6, '#ffe2b0', 8, 1, 0, true);
  // casas
  C.casas = {};
  C.lotes.forEach((l, i) => {
    C.casas[l.id] = mansao(l, { venda: !!l.preco, estilo: [0, 1, 2, 0, 1, 2, 0, 1, 2][i] });
  });
  for (const [x] of [
    [249, 's'],
    [275, 's'],
    [297, 's'],
    [321, 's'],
  ])
    cercaViva(x - 0.35, x + 0.35, -41, -25, 1.5);
  for (const x of [251, 317]) cercaViva(x - 0.35, x + 0.35, -3, 11, 1.5);
  cercaViva(277.6, 278.3, -3, 12.6, 1.5);
  cercaViva(291.7, 292.4, -3, 9, 1.5);
  for (let x = 236; x < 336; x += 16) {
    if (Math.abs(x - 285) > 7) lampiao(x, -9.2, Y, '#ffe6c0', 4);
    lampiao(x + 8, -18.8, Y, '#ffe6c0', 4);
  }
  for (let x = 228; x < 340; x += 18) {
    arvore(x, -19, Y, 0.8, r.item(['#e0a33a', '#d0567f', '#7a5fb0', '#4f9440']), true);
  }
  banco(262, -9, Y);
  banco(306, -19, Y);
}

// ---------------------------------------------------------------- parque da lagoa, píer, cruzeiro, mata
export function parque() {
  const { x: cx, z: cz, rx, rz } = LAGOA;
  const N = 96;
  const anel = (k, i) => {
    const a = (i / N) * 6.2832;
    return [cx + Math.sin(a) * rx * k, cz + Math.cos(a) * rz * (k + (k - 1) * 0.55)];
  };
  for (let i = 0; i < N; i++) {
    const q = [anel(1.42, i), anel(1.42, i + 1), anel(1.35, i + 1), anel(1.35, i)].map(([x, z]) => [
      x,
      relevo(x, z) + 0.07,
      z,
    ]);
    K.dec.em(q[0][0], q[0][2]).quad(...q, i % 2 ? '#cbbfa9' : '#d8ccb6');
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.2832;
    const k = 1.5;
    const x = cx + Math.sin(a) * rx * k;
    const z = cz + Math.cos(a) * rz * 1.68;
    if (z > -61 || tipoEm(x, z) !== T.GRAMA) continue;
    const y = relevo(x, z);
    if (i % 2) lampiao(x, z, y, '#ffe2b8', 4.2);
    else {
      banco(x, z, y, Math.abs(Math.cos(a)) > 0.7 ? 'x' : 'z', '#a0713f');
      lixeira(x + 1.8, z, y);
    }
  }
  for (let k = 0; k < 90; k++) {
    const x = r.entre(170, 350);
    const z = r.entre(-168, -62);
    const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
    if (d < 2.7 || Math.abs(x - 252) < 5) continue;
    arvore(x, z, relevo(x, z), r.entre(1, 1.7), r.item([...VERDES, '#e0a33a', '#d0567f', '#7a5fb0']), true);
  }
  for (let k = 0; k < 40; k++) {
    const a = r.entre(0, 6.28);
    const x = cx + Math.sin(a) * rx * 1.17;
    const z = cz + Math.cos(a) * rz * 1.17;
    const D = em(x, z).det;
    const y = relevo(x, z);
    for (let q = 0; q < 5; q++) {
      const u = r.entre(-0.5, 0.5);
      const v = r.entre(-0.5, 0.5);
      const h = r.entre(0.8, 1.6);
      D.tri(
        [x + u - 0.05, y - 0.2, z + v],
        [x + u + 0.05, y - 0.2, z + v],
        [x + u + r.entre(-0.2, 0.2), y + h, z + v],
        '#69a83f',
      );
      D.tri(
        [x + u + 0.05, y - 0.2, z + v],
        [x + u - 0.05, y - 0.2, z + v],
        [x + u + r.entre(-0.2, 0.2), y + h, z + v],
        '#69a83f',
        0.7,
      );
    }
  }
  // entrada, deque dos pedalinhos e capivaras
  {
    const m = em(252, -60);
    for (const x of [247, 257]) {
      m.caixa(x - 0.3, 0, -60.3, x + 0.3, 3.8, -59.7, '#a99c88', { ao: 0.8 });
      poeCaixa(x - 0.3, x + 0.3, -60.3, -59.7, 3.8).fina = true;
    }
    placa(
      { texto: 'PARQUE DA LAGOA', fundo: '#1f7a4d', tinta: '#ffffff', borda: '#ffd23f', acesa: 0.7 },
      252,
      2.7,
      -60,
      9.4,
      1.2,
      0,
      true,
    );
    K.dec
      .em(252, -66)
      .quad(
        [250, relevo(250, -58.5) + 0.05, -58.2],
        [254, relevo(254, -58.5) + 0.05, -58.2],
        [254, relevo(254, -68) + 0.07, -68.5],
        [250, relevo(250, -68) + 0.07, -68.5],
        '#cbbfa9',
      );
  }
  {
    const m = em(252, -84);
    m.caixa(250, NIVEL_LAGOA - 0.6, -92, 254, 0.2, -80.4, '#a0713f', { topo: '#c58b4e' });
    for (const [x, z, c] of [
      [247.6, -89, '#e0524d'],
      [247.6, -86, '#f4c542'],
      [256.4, -89, '#4aa3df'],
      [256.4, -86, '#f7f3ea'],
    ]) {
      m.tronco(x, NIVEL_LAGOA - 0.1, z - 0.9, z + 0.9, 0.55, NIVEL_LAGOA + 0.35, z - 1.1, z + 1.1, 0.75, c, '#e9dfcc');
      m.bolota(x, NIVEL_LAGOA + 0.95, z - 0.95, 0.16, 0.5, 0.16, '#f7f3ea', { irreg: 0 });
      m.bolota(x, NIVEL_LAGOA + 1.42, z - 1.1, 0.17, 0.15, 0.24, '#f7f3ea', { irreg: 0 });
      m.bloco(x, NIVEL_LAGOA + 1.4, z - 1.36, 0.08, 0.06, 0.16, '#f08a24');
    }
    placa(
      { texto: 'PEDALINHO R$ 10', fundo: '#fbf1dc', tinta: '#1d6fa5', estilo: 'mao' },
      248.6,
      0.9,
      -78.4,
      1.9,
      0.6,
      0,
      true,
    );
    m.bloco(248.6, 0.5, -78.4, 0.08, 1, 0.08, '#7a573a');
  }
  for (const [x, z, g, s] of [
    [222, -84, 0.6, 1],
    [223.6, -83.2, 1.4, 0.55],
    [221.2, -82.6, 2.2, 0.5],
    [286, -80.6, 4, 1],
    [310, -92, 3, 0.95],
  ])
    capivara(x, z, relevo(x, z), g, s);
}
function capivara(x, z, y, g, s) {
  const m = em(x, z);
  const k = '#8a5f3c';
  const S = Math.sin(g);
  const C = Math.cos(g);
  const p = (f, l) => [x + S * f * s + C * l * s, z + C * f * s - S * l * s];
  m.bolota(x, y + 0.42 * s, z, 0.32 * s + Math.abs(S) * 0.24 * s, 0.32 * s, 0.32 * s + Math.abs(C) * 0.24 * s, k, {
    irreg: 0.05,
  });
  const c = p(0.62, 0);
  m.bolota(c[0], y + 0.6 * s, c[1], 0.19 * s, 0.19 * s, 0.19 * s, k, { irreg: 0.03 });
  const n = p(0.8, 0);
  m.bloco(n[0], y + 0.56 * s, n[1], 0.2 * s, 0.2 * s, 0.2 * s, '#7a5230');
  for (const [f, l] of [
    [0.3, 0.17],
    [0.3, -0.17],
    [-0.3, 0.17],
    [-0.3, -0.17],
  ]) {
    const q = p(f, l);
    m.bloco(q[0], y + 0.12 * s, q[1], 0.11 * s, 0.26 * s, 0.11 * s, '#6b4a30');
  }
  for (const l of [0.11, -0.11]) {
    const q = p(0.55, l);
    m.det.bloco(q[0], y + 0.8 * s, q[1], 0.07 * s, 0.09 * s, 0.07 * s, '#6b4a30');
  }
  poeCaixa(x - 0.4 * s, x + 0.4 * s, z - 0.4 * s, z + 0.4 * s, y + 0.8 * s).fina = true;
}

export function pier() {
  const { x0, x1, z1, y } = PIER;
  const z0 = 105;
  for (let z = z0; z < z1; z += 12) {
    const m = em(x0 + 2, z);
    const b = Math.min(z1, z + 12);
    m.caixa(x0, y - 0.18, z, x1, y, b, '#a0713f', { topo: '#c58b4e', fundo: true });
  }
  for (let z = z0 + 1; z <= z1; z += 5)
    for (const x of [x0 + 0.2, x1 - 0.2]) {
      const m = em(x, z);
      m.cil(x, -4, z, 0.16, 0.16, 4 + y + 1, 7, '#7a573a');
    }
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    for (const v of [0.55, 1])
      for (let z = z0 + 1; z < z1; z += 10)
        em(x, z).caixa(x - 0.04, y + v - 0.04, z, x + 0.04, y + v + 0.04, Math.min(z1, z + 10), '#c98d52');
    poeCaixa(x - 0.1, x + 0.1, z0 + 1, z1, y + 1.1, -3).fina = true;
  }
  poeCaixa(x0, x1, z1 - 0.15, z1 + 0.1, y + 1.1, -3).fina = true;
  em(x0, z1).caixa(x0, y + 0.96, z1 - 0.1, x1, y + 1.04, z1, '#c98d52');
  const m = em(300, 160);
  for (const [x, z] of [
    [x0 + 0.4, 156],
    [x1 - 0.4, 156],
    [x0 + 0.4, 164],
    [x1 - 0.4, 164],
  ])
    m.bloco(x, y + 1.6, z, 0.16, 3.2, 0.16, '#7a573a');
  m.telhado(x0 - 0.5, x1 + 0.5, 155.2, 164.8, y + 3.2, 1.5, '#c9a25c', 'z', '#c9a25c');
  luz(300.5, y + 3, 160, '#ffd9a0', 11, 1.1, 0.4, true);
  for (const z of [112, 126, 140, 152]) {
    const x = z % 28 ? x0 + 0.35 : x1 - 0.35;
    m.det.bloco(x, y + 2.9, z, 0.2, 0.26, 0.2, '#fff3c4');
    em(x, z).bloco(x, y + 1.4, z, 0.08, 2.8, 0.08, '#2f3a40');
    luz(x, y + 2.9, z, '#ffe0b0', 9, 0.9, 0.5, true);
  }
  banco(x0 + 1.2, 146, y, 'z');
  banco(x1 - 1.2, 120, y, 'z');
  placa(
    { texto: 'PÍER DA VILA', sub: 'NÃO PULE NA MARÉ BAIXA', fundo: '#1d6fa5', tinta: '#ffffff', borda: '#ffffff' },
    296.6,
    1.2,
    104,
    3,
    1,
    Math.PI,
    true,
  );
  for (const x of [295.3, 297.9]) em(x, 104).bloco(x, 1.1, 104, 0.1, 2.2, 0.1, '#7a573a');
}

export function mata() {
  const perto = (x, z) => {
    for (const [a, b] of [
      [0, 0],
      [2.6, 0],
      [-2.6, 0],
      [0, 2.6],
      [0, -2.6],
    ])
      if (tipoEm(x + a, z + b) !== T.MATO) return true;
    return false;
  };
  const planta = (n, x0, x1, z0, z1, s0, s1) => {
    for (let k = 0; k < n; k++) {
      const x = r.entre(x0, x1);
      const z = r.entre(z0, z1);
      if (perto(x, z) || Math.hypot(x + 262, z + 196) < 9) continue;
      const y = relevo(x, z);
      const s = r.entre(s0, s1);
      arvoreLonge(x, z, y, s);
      poeCaixa(x - 0.3, x + 0.3, z - 0.3, z + 0.3, y + 4).fina = true;
      if (r.chance(0.4)) arbusto(x + r.entre(-3, 3), z + r.entre(-3, 3), undefined, r.entre(0.8, 1.6));
    }
  };
  planta(330, -374, -150, -230, -62, 1.2, 2.3);
  planta(130, -150, 150, -238, -193, 1.2, 2.2);
  planta(110, 150, 374, -238, -170, 1.3, 2.4);
  planta(30, 353, 374, -170, -62, 1.2, 2);
  planta(26, 359, 372, -38, 94, 0.9, 1.4);
  planta(26, -372, -359, -56, 94, 0.9, 1.4);
  // cruzeiro: cruz de madeira, fitas e a vista
  const x = -262;
  const z = -196;
  const y = relevo(x, z);
  const m = em(x, z);
  m.cil(x, y - 0.4, z, 1.9, 1.7, 0.8, 10, '#a99c88');
  m.cil(x, y + 0.4, z, 1.1, 0.95, 0.5, 10, '#c9b897');
  m.bloco(x, y + 3.6, z, 0.36, 6, 0.36, '#6b4a30');
  m.bloco(x, y + 5, z, 2.8, 0.36, 0.36, '#6b4a30');
  poeCaixa(x - 1.5, x + 1.5, z - 1.5, z + 1.5, y + 6);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.28;
    const c = ['#e0524d', '#f4c542', '#4aa3df', '#5cb85c', '#ffffff', '#f08cb0'][k % 6];
    const p = [x + Math.sin(a) * 0.24, y + 2.4, z + Math.cos(a) * 0.24];
    const q = [x + Math.sin(a) * 1.3, y + 1.0, z + Math.cos(a) * 1.3];
    const s = 0.05;
    m.det.quad([q[0] - s, q[1], q[2]], [q[0] + s, q[1], q[2]], [p[0] + s, p[1], p[2]], [p[0] - s, p[1], p[2]], c);
    m.det.quad([q[0] + s, q[1], q[2]], [q[0] - s, q[1], q[2]], [p[0] - s, p[1], p[2]], [p[0] + s, p[1], p[2]], c, 0.8);
  }
  banco(x + 4, z + 3, undefined, 'x', '#a0713f');
  banco(x - 4, z + 3, undefined, 'x', '#a0713f');
  lampiao(x + 2.6, z - 2, undefined, '#ffe2b0', 3);
  placa(
    {
      texto: 'TRILHA DO CRUZEIRO',
      sub: 'LEVE ÁGUA E TRAGA O LIXO',
      fundo: '#7a573a',
      tinta: '#ffe08a',
      borda: '#ffe08a',
    },
    -210.5,
    1,
    -57.6,
    3,
    1,
    0,
    true,
  );
  for (const o of [-1.3, 1.3]) em(-210.5, -57.6).bloco(-210.5 + o, 0.9, -57.6, 0.1, 1.9, 0.1, '#7a573a');
}

/** O que nunca se alcança: serra, ilhas e a cidade grande lá longe. */
export function horizonte() {
  const m = K.longe.em(0, 0);
  const V = ['#5f9150', '#6d9c5a', '#7ba86b', '#4f8246'];
  const morro = (x, z, a, h, c, s, det = 2) =>
    m.bolota(x, -10, z, a, h, c, r.item(V), { semente: s, irreg: 0.15, det });
  for (let k = 0; k < 20; k++)
    morro(
      -560 + k * 60 + r.entre(-14, 14),
      -r.entre(330, 400),
      r.entre(52, 84),
      r.entre(56, 104),
      r.entre(46, 70),
      k,
      3,
    );
  for (let k = 0; k < 6; k++)
    morro(
      -r.entre(470, 560),
      -240 + k * 62 + r.entre(-12, 12),
      r.entre(46, 74),
      r.entre(26, 66),
      r.entre(44, 60),
      k - 9,
    ); // do lado de cá; do outro lado agora existe a represa
  for (const [a, b, c, d] of K.fora) {
    const y = -0.05;
    m.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c], '#6f9f45');
  }
  for (const [x, z, a, h] of [
    [-250, 560, 60, 34],
    [-150, 620, 34, 20],
    [280, 600, 84, 48],
    [430, 520, 40, 26],
  ])
    m.bolota(x, -5, z, a, h, a * 0.6, '#6f9f7c', { semente: x, irreg: 0.2, det: 2 });
}
