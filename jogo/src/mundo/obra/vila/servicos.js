// Delegacia, posto de saúde, escola, borracharia, posto de gasolina e motel.
import { Fachada } from '../../../grafico/malha.js';
import { K, Y, em, placa, luz, arvore, muro, vaga, poeCaixa } from '../pecas.js';
import { loja, predio, fileira } from '../predios.js';
import { aqui } from '../../mapa/medida.js';
import { piso, pneus } from './baixada.js';

const L = (w, op) => ({ w, op, faz: loja });
const auto = (peso) => ({ peso });
const H = Math.PI / 2;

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
