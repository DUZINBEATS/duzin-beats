// As lojas e casas do centro, quarteirão por quarteirão, e o pátio da oficina do Neco.
// Posições na planta (ver mundo/mapa/medida.js).
import { K, r, Y, em, placa, arvore, vaga, poeCaixa } from '../pecas.js';
import { loja, predio, fileira } from '../predios.js';
import { QUADRAS } from '../../mapa/planta.js';
import { aqui } from '../../mapa/medida.js';
import { anotaBalcao } from '../comercio/comercio.js';

// ---------------------------------------------------------------- quarteirões de casas e comércio
const L = (w, op) => ({ w, op, faz: loja });
const P = (w, op) => ({ w, op, faz: predio });
const auto = (peso) => ({ peso });
const vazio = (w) => ({ w, faz: () => {} });
const recado = (texto, w = 8) => ({ op: { recado: { texto, fundo: '#d8b483', tinta: '#4a2f1c', estilo: 'mao' } }, w });
const LOJAS = {
  C2n: [
    recado('VENDE-SE\nGELINHO'),
    L(16, {
      tipo: 'padaria',
      nome: 'PADARIA DONA CIDA',
      sub: 'PÃO QUENTE A TODA HORA',
      fundo: '#b8322c',
      tinta: '#ffe08a',
      sombra: '#5e1512',
      parede: '#f6dfae',
      toldo: ['#d8433b', '#fbf1dc'],
    }),
    L(14, {
      tipo: 'oficina',
      nome: 'OFICINA DO NECO',
      sub: 'MOTO · BICICLETA · SOLDA',
      fundo: '#23405c',
      tinta: '#ffd23f',
      parede: '#8a96a0',
      brilho: '#e6f0ff',
    }),
    auto(),
  ],
  // o vão de 9 m é a casa da mãe, que tem interior de verdade e é feita em casa.js
  B2n: [
    L(12, {
      nome: 'MERCADINHO DA ESQUINA',
      fundo: '#1f7a4d',
      tinta: '#ffffff',
      sombra: '#0e4028',
      parede: '#f3ead8',
      toldo: ['#2f9a63', '#fbf1dc'],
    }),
    L(9, {
      tipo: 'barbearia',
      nome: 'NAVALHA FINA',
      sub: 'BARBEARIA',
      fundo: '#2a2a33',
      tinta: '#ffffff',
      tintaSub: '#e0524d',
      parede: '#5a9bd4',
      brilho: '#e6f0ff',
    }),
    auto(),
    vazio(9),
    L(9, {
      tipo: 'salao',
      nome: 'SALÃO DA JUREMA',
      sub: 'ESCOVA · TRANÇA · UNHA',
      fundo: '#c2457e',
      tinta: '#ffffff',
      parede: '#f6c9d6',
      brilho: '#ffc8e4',
    }),
  ],
  B2s: [
    P(14, { andares: 5, nome: 'ED. MARESIA' }),
    L(12, {
      tipo: 'acai',
      nome: 'AÇAÍ DO SOL',
      sub: 'TIGELA · COPO · BARCA',
      fundo: '#5b2a7a',
      tinta: '#ffe45e',
      sombra: '#2e1140',
      parede: '#e9b13b',
      toldo: ['#7a3fa0', '#ffe45e'],
      brilho: '#e0b0ff',
    }),
    P(14, { andares: 4 }),
    auto(),
  ],
  C2s: [
    L(13, {
      tipo: 'pousada',
      nome: 'POUSADA SIRI AZUL',
      sub: 'QUARTO COM VENTILADOR',
      fundo: '#1d6fa5',
      tinta: '#ffffff',
      parede: '#f4e7cf',
      andares: 3,
    }),
    P(14, { andares: 5, nome: 'ED. JANGADA' }),
    auto(),
    P(12, { andares: 4 }),
  ],
  A2s: [
    auto(),
    L(14, {
      tipo: 'bar',
      nome: 'BAR DO TIÃO',
      sub: 'FIADO SÓ AMANHÃ',
      fundo: '#e9a21f',
      tinta: '#7a1f1a',
      parede: '#3fa79f',
      toldo: ['#e9a21f', '#fbf1dc'],
      andares: 1,
    }),
    auto(),
  ],
  D2s: [
    auto(),
    P(14, { andares: 4, nome: 'ED. CORAL' }),
    L(11, {
      tipo: 'farmacia',
      nome: 'FARMÁCIA DO BAIRRO',
      fundo: '#ffffff',
      tinta: '#c0392b',
      parede: '#cfe0e3',
      brilho: '#f0f6ff',
    }),
  ],
  D2n: [
    L(12, {
      tipo: 'construcao',
      nome: 'CONSTRUÇÃO & CIA',
      sub: 'TIJOLO · AREIA · CIMENTO',
      fundo: '#d8622b',
      tinta: '#ffffff',
      parede: '#c9b99c',
      andares: 1,
    }),
    auto(),
  ],
  A1s: [
    auto(),
    recado('CONSERTA-SE\nPANELA'),
    auto(),
    L(10, {
      tipo: 'lan',
      nome: 'LAN HOUSE TURBO',
      fundo: '#1b1b2f',
      tinta: '#59f0c2',
      parede: '#b28ac0',
      brilho: '#8fffe0',
    }),
  ],
  D1n: [auto(), recado('ALUGO QUARTO'), auto()],
  D1s: [
    { w: 12 },
    L(12, {
      tipo: 'roupa',
      nome: 'GARAGEM DA MODA',
      sub: 'CAMISA · BONÉ · TÊNIS',
      fundo: '#e0524d',
      tinta: '#ffffff',
      sombra: '#6b1512',
      parede: '#f4e7cf',
      toldo: ['#2f7f8c', '#fbf1dc'],
      brilho: '#ffe0e0',
    }),
    auto(),
  ],
};
export function quarteiroes() {
  for (const q of QUADRAS)
    if (q.uso === 'casas') {
      const pf = 11;
      const { x0, x1, z0, z1 } = q;
      fileira('n', x0, x1, z0, z0 + pf, LOJAS[q.id + 'n']);
      fileira('s', x0, x1, z1 - pf, z1, LOJAS[q.id + 's']);
      fileira('o', z0 + pf, z1 - pf, x0, x0 + pf, [], false);
      fileira('l', z0 + pf, z1 - pf, x1 - pf, x1, [], false);
      for (let k = 0; k < 5; k++) arvore(r.entre(x0 + 16, x1 - 16), r.entre(z0 + 16, z1 - 16), Y, 1.25);
    }
}

// ---------------------------------------------------------------- feira livre (rua x = 0)
export function patioDaOficina() {
  vaga(37.3, 29.7, Math.PI / 2 + 0.12, 'moto', '#2f6fa8'); // moto no conserto, em cima da mancha de óleo
  const x = 33.1;
  const z = 26.3;
  const m = em(x, z);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) m.det.bloco(x + s * 0.53, Y + 0.62, z + q * 0.05, 0.05, 1.24, 0.05, '#7c5a34'); // cavalete de anúncio
  placa(
    {
      texto: 'MOTO E CARRO',
      sub: 'USADO, MAS HONESTO',
      fundo: '#f2c230',
      tinta: '#1b1c20',
      tintaSub: '#7a1f1a',
      estilo: 'mao',
    },
    x,
    Y + 0.42,
    z,
    1.12,
    0.78,
    Math.PI,
    true,
  );
  poeCaixa(x - 0.55, x + 0.55, z - 0.2, z + 0.2, 1.2).fina = true;
  const [X, Z] = aqui(36.5, 24.25);
  (K.pontos.vitrines ??= {}).usados = { x: X, z: Z, y: null, yaw: Math.PI / 2, gira: 0.75 };
  anotaBalcao('usados', 'USADOS DO NECO', [34.9, 26.35], [39.8, 30.1]);
}
