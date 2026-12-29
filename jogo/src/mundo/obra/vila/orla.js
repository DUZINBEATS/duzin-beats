// Beira-mar, postes com fio e as miudezas de calçada: caixa eletrônico, lixeira, banco.
import {
  K,
  r,
  Y,
  em,
  placa,
  luz,
  fio,
  catenaria,
  coqueiro,
  banco,
  lixeira,
  sacos,
  mesa,
  guardaSol,
  poste,
  vaga,
  poeCaixa,
  relevo,
  tipoEm,
  T,
} from '../pecas.js';
import { BURACOS } from '../../mapa/planta.js';
import { aqui } from '../../mapa/medida.js';

// ---------------------------------------------------------------- orla
export function orla() {
  // mosaico próprio do calçadão: losangos de maracujá
  for (let x = -368; x < 370; x += 4)
    for (const [z, h] of [
      [99, '#5f9f8f'],
      [102, '#e0953a'],
      [104.4, '#5f9f8f'],
    ]) {
      if (x > 294 && x < 307) continue;
      const w = 1.5;
      const d = 0.8;
      const y = Y + 0.02;
      K.dec.em(x, z).quad([x, y, z + d], [x + w, y, z], [x, y, z - d], [x - w, y, z], h);
    }
  for (let x = -361; x <= 361; x += 19) if (Math.abs(x - 300) > 8) coqueiro(x + r.entre(-2, 2), 104.6, Y);
  for (let k = 0; k < 30; k++) {
    const x = r.entre(-360, 360);
    if (Math.abs(x - 300) > 8) coqueiro(x, r.entre(109, 113), undefined, 0.9);
  }
  // quiosques
  for (const [x, nome, c] of [
    [-60, 'COCO GELADO', '#2f9a63'],
    [78, 'QUIOSQUE DO MARÉ MANSA', '#1d6fa5'],
    [-124, 'PEIXE FRITO', '#d8622b'],
    [-232, 'BARRACA DO CANELA', '#b8322c'],
    [206, 'SOL E SAL', '#22304f'],
    [336, 'COCO DA GARÇA', '#1f7a6d'],
  ]) {
    const m = em(x, 103);
    const z = 104.4;
    m.caixa(x - 2, Y, z - 1.4, x + 2, 1.15, z + 1.4, c, { topo: '#f1e2c4' });
    m.caixa(x - 1.2, 1.15, z - 0.8, x + 1.2, 2.5, z + 0.8, '#fbf1dc');
    m.cil(x, 2.4, z, 3.3, 0.15, 1.6, 10, '#c4a566', { f0: 0.75 });
    placa({ texto: nome, fundo: c, tinta: '#fff6df', acesa: 0.7 }, x, 0.35, z - 1.43, 3.4, 0.62, Math.PI);
    poeCaixa(x - 2, x + 2, z - 1.4, z + 1.4, 3);
    luz(x, 2.2, z - 1.8, '#ffd9a0', 9, 1, 0.3, true);
    for (const [a, b] of [
      [-3.6, 3.4],
      [0, 4.6],
      [3.6, 3.4],
    ])
      mesa(x + a, z + b, relevo(x + a, z + b), ['#f4c542', '#e0524d', '#4aa3df'][(a / 3.6 + 1) | 0]);
  }
  // guarda-sóis e esteiras
  const C = ['#e0524d', '#f4c542', '#2f86c4', '#5cb85c', '#f08c4a', '#d8647a'];
  for (let k = 0; k < 62; k++) {
    const x = -330 + k * 10.6 + r.entre(-2.5, 2.5);
    const z = r.entre(116, 129);
    if ((x > 24 && x < 44 && z < 122) || (x > -222 && x < -200 && z < 122) || Math.abs(x - 300) < 7) continue;
    const y = relevo(x, z);
    const c = C[k % 6];
    const s = r.chance(0.5) ? 1 : -1;
    guardaSol(x, z, y, c);
    poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1, y + 1.5).fina = true;
    em(x, z).quad(
      [x + s - 0.35, y + 0.04, z + 0.9],
      [x + s + 0.35, y + 0.04, z + 0.9],
      [x + s + 0.35, y + 0.04, z - 0.9],
      [x + s - 0.35, y + 0.04, z - 0.9],
      C[(k + 2) % 6],
    );
    if (r.chance(0.4)) {
      const D = em(x, z).det;
      D.bloco(x - s * 0.7, y + 0.18, z + 0.3, 0.42, 0.34, 0.3, '#e9e6df');
      D.bloco(x - s * 0.7, y + 0.38, z + 0.3, 0.44, 0.06, 0.32, '#2f86c4');
    }
  }
  // barcos na areia, rede de vôlei
  for (const [x, z, c, nome] of [
    [-20, 126, '#2f86c4', 'ESPERANÇA'],
    [-260, 124, '#2f9a63', 'BOA MARÉ'],
    [-268, 127, '#d8433b', 'TIA MARLI'],
  ]) {
    const m = em(x, z);
    const y = relevo(x, z);
    m.tronco(x, y + 0.05, z - 1.8, z + 2.4, 0.35, y + 0.95, z - 2.6, z + 3.6, 0.95, c, '#e9dfcc');
    m.caixa(x - 0.9, y + 0.8, z - 1.8, x + 0.9, y + 0.98, z + 2.6, '#e0524d');
    poeCaixa(x - 1, x + 1, z - 2.6, z + 3.6, y + 1.2);
    placa({ texto: nome, fundo: c, tinta: '#ffffff' }, x + 0.8, y + 0.42, z + 0.4, 1.8, 0.36, Math.PI / 2);
  }
  for (const x of [-80, 160]) {
    const m = em(x, 121);
    const y = relevo(x, 121);
    for (const z of [116.5, 125.5]) {
      m.bloco(x, y + 1.2, z, 0.1, 2.6, 0.1, '#e9b13b');
      poeCaixa(x - 0.1, x + 0.1, z - 0.1, z + 0.1).fina = true;
    }
    for (let k = 0; k <= 4; k++) fio([x, y + 1.5 + k * 0.22, 116.5], [x, y + 1.5 + k * 0.22, 125.5]);
    for (let z = 116.5; z <= 125.5; z += 0.5) fio([x, y + 1.5, z], [x, y + 2.38, z]);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 12; k++)
      em(s * 372, 120).bolota(
        s * r.entre(369, 388),
        -1 + r.entre(0, 1.2),
        r.entre(104, 166),
        r.entre(3, 6),
        r.entre(2, 5),
        r.entre(3, 6),
        r.item(['#8d8478', '#7d766c', '#9b9184']),
        { semente: k, irreg: 0.25 },
      );
    poeCaixa(s > 0 ? 368 : -420, s > 0 ? 420 : -368, 97, 200).fina = true;
  }
  // letreiro da vila
  {
    const m = em(0, 98);
    for (const x of [-10.2, 10.2]) {
      m.bloco(x, 1.5, 104, 0.3, 2.9, 0.3, '#e67a58');
      poeCaixa(x - 0.2, x + 0.2, 103.8, 104.2).fina = true;
    }
    placa(
      { texto: 'VILA MARACUJÁ', fundo: '#e9b13b', tinta: '#7a1f4d', sombra: '#ffe9a8', borda: '#7a1f4d', acesa: 0.6 },
      0,
      1.2,
      104,
      9,
      1.7,
      Math.PI,
      true,
    );
    m.caixa(-4.6, Y, 103.9, 4.6, 1.2, 104.1, '#e67a58');
    poeCaixa(-4.6, 4.6, 103.85, 104.15, 3).fina = true;
  }
  for (let x = -352; x <= 352; x += 32) {
    if (Math.abs(x) > 14 && Math.abs(x - 300) > 5) banco(x + 7, 101, Y, 'x', '#5a9bd4');
    if (Math.abs(x) > 6) lixeira(x + 10, 98.4, Y, '#e9a21f');
  }
}

// ---------------------------------------------------------------- postes e fiação das ruas
export function postes() {
  const pista = (x, z) => [T.ASFALTO, T.VIELA, T.ESCADA, T.PARALELO, T.BECO, T.DEGRAU].includes(tipoEm(x, z));
  const atrapalha = (x, z) =>
    [-0.9, 0, 0.9].some(
      (d) =>
        (pista(x + d, z) && !(tipoEm(x + d, z) === T.VIELA && !pista(x + d, z - 1))) ||
        (pista(x, z + d) && tipoEm(x, z + d) === T.ASFALTO && Math.abs(d) < 0.3),
    );
  const ajusta = ([x, z], ex) => {
    for (let k = 0; k < 24; k++) {
      const d = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      const q = ex ? [x + d, z] : [x, z + d];
      if (!atrapalha(...q)) return q;
    }
    return null;
  };
  /** ao = 1: linha corre em x. lado = para onde sai o braço da lâmpada. */
  const linha = (pts, ao, lado) => {
    let ant = null;
    for (const par of pts) {
      const q = ajusta(par, ao);
      if (!q) continue;
      const [x, z] = q;
      const y = relevo(x, z);
      poste(x, z, y, ao ? 0 : lado, ao ? lado : 0);
      if (ant)
        for (const [o, h] of [
          [-0.8, 7.6],
          [0, 7.65],
          [0.8, 7.6],
          [0.1, 6.2],
          [0.12, 5.9],
          [0.1, 6.0],
        ])
          catenaria(
            [ant[0] + (ao ? 0 : o), ant[2] + h, ant[1] + (ao ? o : 0)],
            [x + (ao ? 0 : o), y + h, z + (ao ? o : 0)],
            h > 7 ? 0.5 : 0.9,
          );
      ant = [x, z, y];
    }
  };
  const faz = (a, b, p) => {
    const l = [];
    for (let u = a; u <= b; u += p) l.push(u);
    return l;
  };
  linha(
    faz(-336, 206, 26).map((x) => [x, 25.6]),
    1,
    -1,
  );
  linha(
    faz(-336, 206, 26).map((x) => [x, 82.6]),
    1,
    1,
  );
  linha(
    faz(-336, 206, 26).map((x) => [x, -55.4]),
    1,
    1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [-64.6, z]),
    0,
    -1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [75.4, z]),
    0,
    -1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [-209.6, z]),
    0,
    -1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [-290.6, z]),
    0,
    1,
  );
  linha(
    faz(-36, 76, 28).map((z) => [145.6, z]),
    0,
    -1,
  );
  linha(
    faz(-142, 140, 24).map((x) => [x, -98.7]),
    1,
    1,
  );
  linha(
    faz(-142, 140, 24).map((x) => [x, -138.7]),
    1,
    1,
  );
  // gatos de luz do morro
  for (let k = 0; k < 110; k++) {
    const x = r.entre(-138, 138);
    const z = r.item([-95, -135]) + 3.6;
    const x2 = x + r.entre(-9, 9);
    const z2 = z + r.entre(6, 22);
    const y = relevo(x, z);
    const y2 = relevo(x2, z2, T.MORRO);
    catenaria([x, y + r.entre(5, 7), z], [x2, y2 + r.entre(5.4, 8), z2], r.entre(0.3, 1));
  }
}

// ---------------------------------------------------------------- carros e motos parados, buraco avisado, mesas do bar, caixas eletrônicos
export function miudezas() {
  const CORES = ['#c0392b', '#e9e6df', '#2f5f8a', '#3a3a42', '#7f8a3a', '#d9a441', '#8a8f96'];
  const H = Math.PI / 2;
  for (const [x, z, yaw, t] of [
    [-100, 16.2, -H, 'hatch'],
    [-88, 16.2, -H, 'seda'],
    [112, 16.2, -H, 'picape'],
    [92, 23.8, H, 'hatch'],
    [-120, 23.8, H, 'seda'],
    [-66.2, 40, 0, 'hatch'],
    [-66.2, 66, 0, 'picape'],
    [-3.8, 36, Math.PI, 'seda'],
    [-3.8, 52, Math.PI, 'hatch'],
    [3.8, 66, 0, 'hatch'],
    [66.2, -36, Math.PI, 'seda'],
    [-73.8, -30, Math.PI, 'hatch'],
    [-73.8, 32, Math.PI, 'hatch'],
    [-230, 16.2, -H, 'picape'],
    [-268, 23.8, H, 'hatch'],
    [-311, 16.2, -H, 'hatch'],
    [-326, 23.8, H, 'seda'],
    [-166, 16.2, -H, 'hatch'],
    [-218.8, 62, Math.PI, 'seda'],
    [-281.2, 60, 0, 'picape'],
    [-218.8, -22, Math.PI, 'hatch'],
    [163, 16.2, -H, 'suv'],
    [211, 60, Math.PI, 'suv'],
    [281.2, 44, Math.PI, 'seda'],
    [288.8, 66, 0, 'suv'],
    [232, 83.9 + 1.2, -H, 'suv'],
    [264, 85.1, -H, 'seda'],
  ])
    vaga(x, z, yaw, t, r.item(CORES));
  for (const [x, z, c] of [
    [43.5, 26.4, '#2f5f8a'],
    [45, 26.4, '#c0392b'],
    [-98, 81.4, '#3a3a42'],
    [-118, 81.4, '#c0392b'],
    [8, 82, '#d9a441'],
  ])
    vaga(x, z, r.entre(-0.3, 0.3), 'moto', c);
  for (const b of BURACOS)
    if (b.avisado) {
      // do jeito brasileiro: cadeira e galho fincados no buraco
      const m = em(b.x, b.z);
      m.cil(b.x, -0.1, b.z, 0.04, 0.03, 1.5, 5, '#7a573a');
      m.bolota(b.x, 1.5, b.z, 0.45, 0.4, 0.45, '#5ca148', { det: 1 });
      m.bloco(b.x + 0.35, 0.4, b.z, 0.42, 0.05, 0.42, '#f7f3ea');
      m.bloco(b.x + 0.54, 0.66, b.z, 0.05, 0.5, 0.42, '#f7f3ea');
      for (const [i, j] of [
        [0.17, -0.17],
        [0.53, -0.17],
        [0.17, 0.17],
        [0.53, 0.17],
      ])
        m.bloco(b.x + i, 0.2, b.z + j, 0.05, 0.4, 0.05, '#e6e0d2');
      poeCaixa(b.x - 0.1, b.x + 0.6, b.z - 0.25, b.z + 0.25, 1.2).fina = true;
    }
  for (const [x, z] of [
    [-110, 81.4],
    [-101, 81.4],
    [-105.5, 82],
  ])
    mesa(x, z, Y, '#f4c542');
  for (const [x, z] of [
    [-56, 82.6],
    [28, 82.6],
    [118, 82.6],
    [-96, 25.6],
    [58, 25.6],
    [-318, 25.4],
    [-236, 82.4],
    [168, 26],
  ])
    sacos(x, z, Y, 4);
  // caixas eletrônicos: banco inventado
  K.pontos.caixas = [];
  for (const [x, z, yaw] of [
    [-61, 27.7, Math.PI],
    [119.5, 80.3, 0],
    [-179, 53.4, 0],
    [172.4, 27.7, Math.PI],
    [-300, 27.7, Math.PI],
    [68 - 6.4, 11.6, 0],
  ]) {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const m = em(x, z);
    const zf = z + c * 0.36;
    m.caixa(x - 0.5, Y, z - 0.34, x + 0.5, Y + 2.2, z + 0.34, '#22304f');
    m.quad(
      ...(c > 0
        ? [
            [x - 0.34, Y + 1.05, zf],
            [x + 0.34, Y + 1.05, zf],
            [x + 0.34, Y + 1.6, zf],
            [x - 0.34, Y + 1.6, zf],
          ]
        : [
            [x + 0.34, Y + 1.05, zf],
            [x - 0.34, Y + 1.05, zf],
            [x - 0.34, Y + 1.6, zf],
            [x + 0.34, Y + 1.6, zf],
          ]),
      '#e9f4ff',
    );
    m.bloco(x, Y + 0.92, z + c * 0.4, 0.7, 0.05, 0.2, '#8f9399');
    placa(
      { texto: 'SAQUE DA VILA', fundo: '#e9a21f', tinta: '#22304f', acesa: 0.9 },
      x,
      Y + 1.78,
      z + c * 0.35,
      0.96,
      0.32,
      yaw,
    );
    poeCaixa(x - 0.5, x + 0.5, z - 0.34, z + 0.34, Y + 2.2).fina = true;
    luz(x, Y + 1.7, z + c * 1, '#cfe4ff', 5, 0.9, 0.2);
    const [X, Z] = aqui(x, z);
    K.pontos.caixas.push({ x: X + s, z: Z + c * 0.95, yaw: yaw + Math.PI });
  }
}
