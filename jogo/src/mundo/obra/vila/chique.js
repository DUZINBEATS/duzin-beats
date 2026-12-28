// O bairro de rico: café, concessionária, shopping, torres e o Condomínio das Garças.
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
  arbusto,
  palmeira,
  cercaViva,
  muro,
  grade,
  banco,
  lampiao,
  vaga,
  mureta,
  poeCaixa,
  FERRO,
  VIDRO,
} from '../pecas.js';
import { loja, torre, sobrado, mansao, fileira, vitrine } from '../predios.js';
import { CONDOMINIO, quadra } from '../../mapa/planta.js';
import { anotaBalcao } from '../comercio/comercio.js';
import { aqui } from '../../mapa/medida.js';
import { piso } from './baixada.js';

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
