// O povo da rua: receitas de roupa, corpo e cabelo de gente que se vê no Brasil. Cor de pele é sorteada para todos os tipos.
import { sorteador } from '../nucleo/util.js';

const PELES = [
  '#4a2f22',
  '#5c3d2c',
  '#6d4a36',
  '#7d5740',
  '#8d654a',
  '#9c7254',
  '#ab8062',
  '#bb9173',
  '#c9a287',
  '#d3b098',
];
// quanto cada tom combina com o formato de cada rosto (só para o rosto não brigar com a pele)
const ESCUROS = [0, 1, 2, 3];
const MEIO = [2, 3, 4, 5, 6];
const CLAROS = [5, 6, 7, 8, 9];
const TONS = {
  zeca: CLAROS,
  neco: ESCUROS,
  tiao: MEIO,
  lobo: CLAROS,
  jonas: MEIO,
  bira: ESCUROS,
  cria1: ESCUROS,
  cria2: MEIO,
  norte: MEIO,
  moreno: MEIO,
  senhor: CLAROS,
  mae: MEIO,
  cida: CLAROS,
  lurdes: MEIO,
  luana: MEIO,
  moca1: ESCUROS,
  moca2: CLAROS,
  irma: MEIO,
  safira: MEIO,
};
const x = (peca, cor, o) => ({ peca, cor, ...o });
const L = (r, ...l) => l[(r() * l.length) | 0];
const MARCA = (r) =>
  L(
    r,
    x('camiseta', '#141416', { pano: 'patraoDiagonal', cor2: '#eeebe3', cor3: '#b8924a', met: -1 }),
    x('camiseta', '#a3161c', { pano: 'patraoFaixa', cor2: '#f1ede6', met: -1 }),
    x('camiseta', '#e4e1d8', { pano: 'patraoFita', cor2: '#17171a', cor3: '#b59a6a', met: -1 }),
    x('polo', '#1c5a3c', { pano: 'capivara', cor2: '#f1ede2', cor3: '#f4ecd8', met: -1 }),
    x('polo', '#e8e4da', { pano: 'capivaraListra', cor2: '#14213d', cor3: '#a3202a', met: -1 }),
  );
const LISA = (r) =>
  x(
    'camiseta',
    L(r, '#d9d5cb', '#2a2c31', '#4b5a52', '#5c3436', '#33475f', '#7f7a6d', '#8a6a3a', '#3b3f46'),
    r() < 0.35 ? { pano: L(r, 'vila', 'frase', 'ondas'), cor2: '#d8d2c2', cor3: '#c9982f', met: -1 } : {},
  );
const JEANS = (r) => x('jeans', L(r, '#3a4d64', '#2c3542', '#51667d', '#25282e', '#6a7a8a'));
const TEN = (r) =>
  x('tenis', L(r, '#cfcbc1', '#2a2b2f', '#7a2a28', '#38506e', '#8a867c'), { cor2: '#b9b5aa', cor3: '#55565a' });
const CHI = (r) => x('chinelo', L(r, '#2b4a78', '#1f2226', '#7a2f3a', '#3c6a4a'), { cor2: '#d8d3c6' });

export const TIPOS = {
  cria: {
    rostos: ['cria1', 'cria2', 'zeca'],
    faz: (r) => ({
      corte: L(r, 'disfarcado', 'navalhado', 'risquinho', 'americano', 'trancas'),
      tinta: r() < 0.28 ? '#a98f5e' : undefined,
      corpo: -0.2 + r() * 0.3,
      cima: r() < 0.7 ? MARCA(r) : x('camiseta', '#1d4a96', { pano: 'uniao', cor2: '#f1ede2', cor3: '#f2b632' }),
      baixo:
        r() < 0.6 ? x('bermuda', L(r, '#17191f', '#2b3038', '#23344d'), { pano: 'tactel', cor2: '#b9b4a8' }) : JEANS(r),
      pe:
        r() < 0.35
          ? CHI(r)
          : x('mola', L(r, '#141519', '#b9bdc4', '#c9c5ba'), {
              cor2: L(r, '#c9cdd2', '#1a1b20'),
              cor3: L(r, '#a5181e', '#1f55b5', '#c47a1a'),
            }),
      mais: [
        r() < 0.4
          ? x(L(r, 'bone', 'boneTras'), L(r, '#17181c', '#e4e1d9', '#8c1a1f'), {
              pano: L(r, 'boneC', 'boneP'),
              cor2: '#d9d5ca',
            })
          : null,
        r() < 0.35 ? x('lupa', '#9a9fa8', { cor2: '#70757e', cor3: L(r, '#e2701a', '#5b9bd8', '#8a4bb0') }) : null,
        r() < 0.3 ? x('bolsa', '#1a1b1f', { cor2: '#8f949c' }) : null,
        r() < 0.25 ? x('correntinha', '#c9cdd4', { asp: 0.22 }) : null,
      ],
    }),
  },
  tiozinho: {
    rostos: ['tiao', 'senhor', 'bira', 'norte', 'moreno'],
    faz: (r) => ({
      corte: L(r, 'calvo', 'curto', 'entradas'),
      cabelo: L(r, '#8f8a84', '#5a544e', '#b5b0a8'),
      corpo: 0.5 + r() * 0.7,
      cima:
        r() < 0.45
          ? x('regata', L(r, '#dcd8ce', '#c9c4b8'))
          : x('botao', L(r, '#a8a093', '#7d8a8c', '#b8a688'), {
              pano: L(r, 'xadrez', 'listrada', 'social'),
              cor2: L(r, '#2d3b4f', '#5b6b52', '#e0dbcf'),
              cor3: '#8c2f2a',
              met: -1,
            }),
      baixo: x('bermuda', L(r, '#4b4a44', '#3d4854', '#6b6250')),
      pe: CHI(r),
      mais: [r() < 0.3 ? x('bone', L(r, '#6b6a62', '#2f4a68', '#8a7a5a'), { pano: 'boneU', cor2: '#cfcabe' }) : null],
    }),
  },
  trabalhador: {
    rostos: ['norte', 'neco', 'moreno', 'cria2'],
    faz: (r) => ({
      corte: L(r, 'curto', 'raspado', 'americano'),
      corpo: 0.1 + r() * 0.4,
      cima:
        r() < 0.4
          ? x('camiseta', '#c4631a', { pano: 'gari', cor2: '#d9dcc0', met: -1 })
          : x('camiseta', L(r, '#5a6a78', '#7a7466', '#3f5a4a'), { pano: 'oficina', cor2: '#c9c2b0', met: -1 }),
      baixo: x('jeans', L(r, '#4a5560', '#5b5a52')),
      pe: x('tenis', '#3a3530', { cor2: '#5a544a', cor3: '#2a2622' }),
      mais: [
        r() < 0.4 ? x('mochila', L(r, '#2a2d33', '#4a2f2a', '#2b3f4f'), { cor2: '#17181b' }) : null,
        r() < 0.35 ? x('bone', '#5a5548', { pano: 'boneU', cor2: '#bdb7a8' }) : null,
      ],
    }),
  },
  estudante: {
    rostos: ['cria1', 'cria2', 'zeca', 'moca1', 'moca2'],
    faz: (r, f) => ({
      corte: f ? L(r, 'rabo', 'longo', 'tranca') : L(r, 'curto', 'americano', 'cheio'),
      corpo: -0.2 + r() * 0.3,
      cima: x('camiseta', L(r, '#e2dfd6', '#d9dbe0'), { pano: 'vila', cor2: '#23406e', cor3: '#c47a1a' }),
      baixo: JEANS(r),
      pe: TEN(r),
      mais: [x('mochila', L(r, '#23406e', '#5b2a3a', '#2f2f34', '#2a5a4a'), { cor2: '#1a1b1f' })],
    }),
  },
  igreja: {
    rostos: ['irma', 'mae', 'cida', 'lurdes'],
    faz: (r) => ({
      corte: r() < 0.7 ? 'coque' : 'longo',
      corpo: 0.1 + r() * 0.6,
      cima: x(
        'blusa',
        L(r, '#dcd6ca', '#b9a7b0', '#8fa3a6', '#c9b28f', '#6d4a52'),
        r() < 0.4 ? { pano: 'floral', cor2: '#c7b7cf', cor3: '#d9b9a6', met: -1 } : {},
      ),
      baixo:
        r() < 0.55
          ? x('saiaLonga', L(r, '#33455c', '#2a3340'), { pano: 'jeans' })
          : x('saiaLonga', L(r, '#2b2a30', '#4a3a42', '#5a4a3a')),
      pe: x('sapato', L(r, '#2a1e18', '#1a1a1c', '#6b5a48')),
      mais: [r() < 0.6 ? x('biblia', L(r, '#1c1714', '#3a1a1e'), { cor2: '#d8cfb8', cor3: '#c9a14a' }) : null],
    }),
  },
  irmao: {
    rostos: ['norte', 'moreno', 'senhor', 'neco'],
    faz: (r) => ({
      corte: 'curto',
      corpo: 0.2 + r() * 0.4,
      cima: x('camisa', L(r, '#dcdad2', '#a9b8c4', '#c4b79c'), { pano: 'social' }),
      baixo: x('alfaiate', L(r, '#2a2c33', '#3a342c', '#1f2430')),
      pe: x('sapato', '#1d1512', { asp: 0.3 }),
      mais: [r() < 0.5 ? x('biblia', '#1c1714', { cor2: '#d8cfb8', cor3: '#c9a14a' }) : null],
    }),
  },
  moca: {
    rostos: ['moca1', 'moca2', 'luana', 'safira'],
    faz: (r) => ({
      corte: L(r, 'longo', 'rabo', 'tranca', 'chanel', 'coque'),
      tinta: r() < 0.35 ? L(r, '#6b4326', '#8a6638', '#3a1a1c') : undefined,
      corpo: -0.1 + r() * 0.5,
      cima:
        r() < 0.55
          ? x('cropped', L(r, '#d9d4c8', '#1c1c20', '#7a2a3a', '#35506a', '#8a6a9a'))
          : x('camiseta', L(r, '#dcd8ce', '#25272c', '#8a4a52', '#4a6a5a')),
      baixo: L(
        r,
        JEANS(r),
        x('legging', L(r, '#17181c', '#33262f', '#1f2f3f')),
        x('short', L(r, '#4a5f78', '#2a2c31')),
        x('saia', L(r, '#4a5f78', '#2a2226')),
      ),
      pe: r() < 0.4 ? CHI(r) : TEN(r),
      mais: [r() < 0.4 ? x('bolsa', L(r, '#1a1b1f', '#6b3a2a', '#b9a68a'), { cor2: '#c9a14a' }) : null],
    }),
  },
  senhora: {
    rostos: ['mae', 'cida', 'lurdes', 'irma'],
    faz: (r) => ({
      corte: L(r, 'coque', 'chanel', 'rabo'),
      cabelo: r() < 0.5 ? '#6a625c' : undefined,
      corpo: 0.4 + r() * 0.7,
      cima: x(
        'blusa',
        L(r, '#7c8f86', '#8a5a62', '#4f6272', '#a8956a'),
        r() < 0.5 ? { pano: 'floral', cor2: '#c7c3a0', cor3: '#d9a08a', met: -1 } : {},
      ),
      baixo: r() < 0.5 ? x('legging', '#22242a') : JEANS(r),
      pe: r() < 0.6 ? CHI(r) : TEN(r),
      mais: [r() < 0.45 ? x('bolsa', L(r, '#4a2f22', '#22242a', '#6b5a48'), { cor2: '#b9b1a0' }) : null],
    }),
  },
  rico: {
    rostos: ['lobo', 'senhor', 'moreno', 'zeca'],
    faz: (r) => ({
      corte: L(r, 'curto', 'americano', 'entradas'),
      corpo: 0.1 + r() * 0.4,
      cima: L(
        r,
        x('polo', L(r, '#54202f', '#1f3a5a', '#d8d2c2'), { cor2: '#d8c7a8', met: -1 }),
        x('camisa', L(r, '#dfe3e8', '#e9e4d8'), { pano: 'social' }),
        x('terno', L(r, '#1c2233', '#3a3a3e'), { cor2: '#e9e6de', cor3: '#7a1f2a' }),
      ),
      baixo: x('alfaiate', L(r, '#c4b697', '#1d2130', '#5a5348')),
      pe: x('sapato', L(r, '#2e1a10', '#6b4a30'), { asp: 0.3 }),
      mais: [x('relogio', L(r, '#d2a043', '#bfc4cb'), { cor2: '#bfc4cb', cor3: '#0d1b2e', asp: 0.2 })],
    }),
  },
  rica: {
    rostos: ['moca2', 'safira', 'cida'],
    faz: (r) => ({
      corte: L(r, 'longo', 'chanel'),
      tinta: L(r, '#9a7a4a', '#5a3a24', undefined),
      corpo: r() * 0.3,
      cima:
        r() < 0.5
          ? x('vestido', L(r, '#d8cbb8', '#1c1c20', '#7a2a3a', '#2a4a4a'), { asp: 0.5 })
          : x('blusa', L(r, '#e9e4d8', '#22242a')),
      baixo: x('alfaiate', L(r, '#d8d0be', '#23252b')),
      pe: x('sapato', L(r, '#17100c', '#b99a72'), { asp: 0.25 }),
      mais: [
        x('bolsa', L(r, '#6b3a2a', '#1a1a1c', '#c9b28f'), { cor2: '#d2a043' }),
        r() < 0.6 ? x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#2a2622' }) : null,
      ],
    }),
  },
  praia: {
    rostos: ['cria1', 'cria2', 'moreno', 'moca1', 'moca2', 'luana'],
    faz: (r, f) => ({
      corte: f ? L(r, 'rabo', 'coque', 'longo') : L(r, 'disfarcado', 'curto', 'americano'),
      corpo: r() * 0.4,
      cima: f
        ? x('cropped', L(r, '#c4631a', '#1f7a6d', '#8a2a4a', '#d8c23a'))
        : x('regata', L(r, '#dcd8ce', '#1f5b7a', '#c4631a')),
      baixo: f
        ? x('short', L(r, '#4a5f78', '#d8d2c2'))
        : x('bermuda', L(r, '#1f5b7a', '#a3401a', '#2a5a3a'), { cor2: '#e0dbcf' }),
      pe: CHI(r),
      mais: [
        r() < 0.35 ? x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#2a2622' }) : null,
        !f && r() < 0.25 ? x('chapeu', '#d8c9a4', { cor2: '#3a2a1a' }) : null,
      ],
    }),
  },
  granfino: {
    rostos: ['zeca', 'cria2', 'moreno', 'norte', 'lobo'],
    faz: (r) => ({
      corte: L(r, 'americano', 'curto', 'disfarcado', 'americano'),
      corpo: r() * 0.45,
      cima: L(
        r,
        x('botao', L(r, '#1f4d5c', '#e9e4d8', '#3a5a4a'), {
          pano: 'floral',
          cor2: L(r, '#7fae5a', '#e2694c', '#d8b86a'),
          cor3: '#e2694c',
          met: -1,
        }),
        x('polo', '#e8e4da', { pano: 'capivaraListra', cor2: '#14213d', cor3: '#a3202a', met: -1 }),
        x('camisa', L(r, '#f1ede2', '#b9cfe0', '#e8c9b8'), { pano: 'social' }),
        x('regata', L(r, '#f1ede2', '#17191f')),
      ),
      baixo: x('bermuda', L(r, '#c4b697', '#1f3a5a', '#e9e3d6', '#a3401a'), { cor2: '#e0dbcf', asp: 0.7 }),
      pe: r() < 0.55 ? CHI(r) : x('sapato', L(r, '#6b4a30', '#2e1a10'), { asp: 0.3 }),
      mais: [
        r() < 0.6 ? x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: L(r, '#2a2622', '#5b9bd8', '#e2701a') }) : null,
        x('relogio', L(r, '#d2a043', '#bfc4cb'), { cor2: '#bfc4cb', cor3: '#0d1b2e', asp: 0.2 }),
        r() < 0.4 ? x('correntinha', '#d9a13a', { asp: 0.22 }) : null,
      ],
    }),
  },
  granfina: {
    rostos: ['moca1', 'moca2', 'luana', 'safira'],
    faz: (r) => ({
      corte: L(r, 'longo', 'longo', 'rabo', 'tranca', 'coque'),
      tinta: L(r, '#a98a55', '#8a6638', '#3a1a1c', undefined, undefined),
      corpo: r() * 0.25,
      cima:
        r() < 0.72
          ? x('cropped', L(r, '#e0524d', '#f4c542', '#1f8a8a', '#f1ede2', '#c2457e', '#17181c', '#7a5fb0'))
          : x('vestido', L(r, '#c2457e', '#1f5b7a', '#f1ede2', '#2f7a5a'), { asp: 0.6 }),
      baixo: L(
        r,
        x('short', L(r, '#4a5f78', '#e9e3d6', '#17181c')),
        x('saia', L(r, '#e9e3d6', '#4a5f78')),
        x('saiaLonga', L(r, '#1f8a8a', '#c2457e', '#d8a040'), {
          pano: 'floral',
          cor2: '#f1ede2',
          cor3: '#f4c542',
          met: -1,
        }),
      ),
      pe: r() < 0.6 ? CHI(r) : x('sapato', L(r, '#b99a72', '#17100c'), { asp: 0.25 }),
      mais: [
        r() < 0.45 ? x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: L(r, '#2a2622', '#8a4bb0') }) : null,
        r() < 0.6 ? x('correntinha', '#d9a13a', { asp: 0.25 }) : null,
        r() < 0.4 ? x('relogio', '#d2a043', { cor2: '#d2a043', cor3: '#0c0c0e', asp: 0.2 }) : null,
      ],
    }),
  },
  feirante: {
    rostos: ['norte', 'moreno', 'mae', 'cida', 'neco'],
    faz: (r, f) => ({
      corte: f ? 'coque' : L(r, 'curto', 'raspado', 'calvo'),
      corpo: 0.3 + r() * 0.5,
      cima: LISA(r),
      baixo: JEANS(r),
      pe: r() < 0.5 ? CHI(r) : TEN(r),
      mais: [
        x('avental', L(r, '#2a5a3a', '#7a2a28', '#d8d2c2', '#2f4a68'), { cor2: '#e0dbcf' }),
        r() < 0.4 ? x('bone', L(r, '#8c1a1f', '#2f4a68'), { pano: 'boneU', cor2: '#d9d5ca' }) : null,
      ],
    }),
  },
  torcedor: {
    rostos: ['cria1', 'cria2', 'moreno', 'neco', 'moca1'],
    faz: (r, f) => ({
      corte: f ? 'rabo' : L(r, 'curto', 'navalhado', 'raspado'),
      corpo: r() * 0.5,
      cima: x('camiseta', '#1d4a96', { pano: 'uniao', cor2: '#f1ede2', cor3: '#f2b632' }),
      baixo: x('bermuda', L(r, '#e0dcd0', '#23262d')),
      pe: TEN(r),
    }),
  },
};
/** Roupa de serviço: não é sorteio, é uniforme. */
export const FARDAS = {
  jogador1: {
    cima: x('camiseta', '#1d4a96', { pano: 'uniao', cor2: '#f1ede2', cor3: '#f2b632' }),
    baixo: x('bermuda', '#e6e2d6'),
    pe: x('tenis', '#1b1c20', { cor2: '#3a3c42' }),
  },
  jogador2: {
    cima: x('camiseta', '#a3202a', { pano: 'timeRival', cor2: '#e9e4d8' }),
    baixo: x('bermuda', '#1b1c20'),
    pe: x('tenis', '#d8d4ca', { cor2: '#b9b5aa' }),
  },
  pm: {
    cima: x('camisa', '#7d7a62', { pano: 'farda', cor2: '#3a3a2e', cor3: '#a3202a' }),
    baixo: x('jeans', '#5f5d4a', { pano: 'fardaCalca' }),
    pe: x('sapato', '#141414', { asp: 0.4 }),
    mais: [
      x('colete', '#1e2126', { pano: 'policia', cor2: '#d9d6c9', cor3: '#c49a2a' }),
      x('bone', '#4a4838', { pano: 'bonePM', cor2: '#c9b26a', cor3: '#1a1a1a' }),
    ],
  },
  mototaxi: {
    cima: x('camiseta', '#2b2d33'),
    baixo: x('jeans', '#33485f'),
    pe: x('tenis', '#2a2b2f', { cor2: '#8a867c' }),
    mais: [
      x('colete', '#c47a1a', { pano: 'mototaxi', cor2: '#d9dcc0', cor3: '#17181c' }),
      x('capacete', '#1b1c20', { cor2: '#c47a1a', cor3: '#0c0c0e' }),
    ],
  },
  seguranca: {
    cima: x('terno', '#17181c', { cor2: '#dcdad2', cor3: '#17181c' }),
    baixo: x('alfaiate', '#17181c'),
    pe: x('sapato', '#0f0d0c', { asp: 0.3 }),
    mais: [x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#1c1a18' })],
  },
  porteiro: {
    cima: x('camisa', '#a9b8c4', { pano: 'social' }),
    baixo: x('alfaiate', '#22283a'),
    pe: x('sapato', '#17120f'),
    mais: [x('bone', '#22283a', { pano: 'bonePM', cor2: '#22283a', cor3: '#c9b26a' })],
  },
  frentista: {
    cima: x('camiseta', '#1f6a4a', { pano: 'frentista', cor2: '#f0b429' }),
    baixo: x('jeans', '#2a2c33'),
    pe: x('tenis', '#2a2b2f'),
    mais: [x('bone', '#f0b429', { pano: 'boneU', cor2: '#1f6a4a' })],
  },
};
const FEM = new Set(['mae', 'cida', 'lurdes', 'luana', 'moca1', 'moca2', 'irma', 'safira']);
/** Sorteia uma pessoa do tipo. `farda` troca a roupa por uniforme. */
export function sorteia(tipo, semente, farda) {
  const r = sorteador(semente * 7919 + 13);
  const T = TIPOS[tipo] ?? TIPOS.trabalhador;
  const rosto = L(r, ...T.rostos);
  const f = FEM.has(rosto);
  const v = T.faz(r, f);
  const tons = TONS[rosto] ?? MEIO;
  Object.assign(v, {
    rosto,
    pele: PELES[tons[(r() * tons.length) | 0]],
    esc: (f ? 0.92 : 1) * (0.96 + r() * 0.08),
    cabelo: v.cabelo ?? L(r, '#14100e', '#1c1411', '#2a1a12'),
  });
  if (farda) {
    const u = FARDAS[farda];
    Object.assign(v, { cima: u.cima, baixo: u.baixo, pe: u.pe, mais: [...(u.mais ?? [])] });
    if (/pm|segur|porteiro/.test(farda)) {
      v.tinta = undefined;
      if (!f && !/curto|raspado|navalhado/.test(v.corte)) v.corte = 'curto';
    }
  }
  v.mais = (v.mais ?? []).filter(Boolean);
  return v;
}
