// O povo da rua: receitas de roupa, corpo e cabelo de gente que se vê no Brasil. A cor de pele é sorteada para todos os tipos.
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
/** Cabeças dos figurantes: que tons de PELES combinam com os traços de cada uma [do mais escuro, ao mais claro]. */
const HOMENS = {
  neco: [1, 4],
  regua: [2, 5],
  wanderley: [5, 9],
  juarez: [5, 8],
  promocao: [2, 6],
  divino: [4, 8],
  montanha: [0, 3],
  juca: [4, 8],
  pacoca: [0, 4],
  gilmar: [3, 7],
  evaristo: [5, 9],
  tobias: [4, 9],
  guarda: [3, 7],
  praiano: [4, 8],
};
const MULHERES = {
  pastora: [2, 6],
  dalva: [0, 3],
  kelly: [3, 7],
  keila: [5, 9],
  tati: [5, 8],
  cassia: [1, 5],
  neuza: [4, 7],
  dulce: [5, 9],
  violeta: [6, 9],
  marlucia: [2, 6],
  agata: [5, 8],
  lorena: [5, 9],
  yasmin: [4, 8],
};
// a turma da represa anda na rua da vila e a da vila passeia na represa: ninguém cruza com o próprio clone.
// Ícaro, a mãe, Zeca, Luana, Seu Lobo e quem ainda vai entrar na história não têm sósia.
const x = (peca, cor, o) => ({ peca, cor, ...o });
const L = (r, ...l) => l[(r() * l.length) | 0];
const MARCA = (r) =>
  L(
    r,
    x('camiseta', '#141416', { pano: 'patraoDiagonal', cor2: '#eeebe3', cor3: '#b8924a' }),
    x('camiseta', '#a3161c', { pano: 'patraoFaixa', cor2: '#f1ede6' }),
    x('camiseta', '#e4e1d8', { pano: 'patraoFita', cor2: '#17171a', cor3: '#b59a6a' }),
    x('camiseta', '#1c5a3c', { pano: 'capivara', cor2: '#f1ede2', cor3: '#f4ecd8' }),
    x('camiseta', '#e8e4da', { pano: 'capivaraListra', cor2: '#14213d', cor3: '#a3202a' }),
    x('polo', L(r, '#2a3a5a', '#5c3436', '#3b3f46')),
  );
const LISA = (r) =>
  x(
    'camiseta',
    L(r, '#d9d5cb', '#2a2c31', '#4b5a52', '#5c3436', '#33475f', '#7f7a6d', '#8a6a3a', '#3b3f46'),
    r() < 0.35 ? { pano: L(r, 'vila', 'frase', 'ondas'), cor2: '#d8d2c2', cor3: '#c9982f' } : {},
  );
const JEANS = (r) => x(L(r, 'jeans', 'claro', 'escuro'), L(r, '#3a4d64', '#2c3542', '#51667d', '#25282e', '#6a7a8a'));
const TEN = (r) => x('tenis', L(r, '#cfcbc1', '#2a2b2f', '#7a2a28', '#38506e', '#8a867c'));
const CHI = (r) => x('chinelo', L(r, '#2b4a78', '#1f2226', '#7a2f3a', '#3c6a4a'));
const UNIAO = x('camiseta', '#1d4a96', { pano: 'uniao', cor2: '#f1ede2', cor3: '#f2b632' });
const OCULOS = (r) => x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: L(r, '#2a2622', '#5b9bd8', '#e2701a', '#8a4bb0') });

export const TIPOS = {
  cria: {
    quem: ['guarda', 'praiano', 'pacoca', 'juca', 'tobias'],
    faz: (r) => ({
      cabelo: r() < 0.28 ? '#a98f5e' : undefined,
      corpo: -0.2 + r() * 0.3,
      cima: r() < 0.7 ? MARCA(r) : UNIAO,
      baixo: r() < 0.6 ? x(L(r, 'bermuda', 'short'), L(r, '#17191f', '#2b3038', '#23344d')) : JEANS(r),
      pe: r() < 0.35 ? CHI(r) : TEN(r),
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
    quem: ['evaristo', 'divino', 'gilmar'],
    faz: (r) => ({
      cabelo: L(r, '#8f8a84', '#5a544e', '#b5b0a8'),
      corpo: 0.4 + r() * 0.6,
      cima:
        r() < 0.3
          ? x('regata', L(r, '#dcd8ce', '#c9c4b8'))
          : L(
              r,
              x('botao', L(r, '#a8a093', '#7d8a8c', '#b8a688'), {
                pano: L(r, 'xadrez', 'listrada'),
                cor2: L(r, '#2d3b4f', '#5b6b52', '#e0dbcf'),
                cor3: '#8c2f2a',
              }),
              x('polo', L(r, '#4b5a52', '#7f7a6d', '#33475f')),
              x('dobrada', L(r, '#d9d5cb', '#a9b8c4')),
            ),
      baixo: x('bermuda', L(r, '#4b4a44', '#3d4854', '#6b6250')),
      pe: CHI(r),
      mais: [r() < 0.3 ? x('bone', L(r, '#6b6a62', '#2f4a68', '#8a7a5a'), { pano: 'boneU', cor2: '#cfcabe' }) : null],
    }),
  },
  trabalhador: {
    quem: ['guarda', 'gilmar', 'tobias', 'montanha', 'praiano'],
    faz: (r) => ({
      corpo: 0.05 + r() * 0.4,
      ...L(
        r,
        { cima: x('gari', '#c4631a', { cor3: '#d9dcc0' }), baixo: x('cargo', '#8a4a1c') },
        { cima: x('obra', L(r, '#5a6a78', '#7a7466')), baixo: x('obra', L(r, '#4a5560', '#5b5a52')) },
        {
          cima: x('camiseta', L(r, '#5a6a78', '#7a7466', '#3f5a4a'), { pano: 'oficina', cor2: '#c9c2b0' }),
          baixo: x('escuro', L(r, '#4a5560', '#5b5a52')),
        },
      ),
      pe: x('bota', L(r, '#3a3530', '#4a3a2a')),
      mais: [r() < 0.35 ? x('bone', '#5a5548', { pano: 'boneU', cor2: '#bdb7a8' }) : null],
    }),
  },
  estudante: {
    quem: ['juca', 'tobias', 'pacoca', 'tati', 'marlucia', 'yasmin', 'agata'],
    faz: (r) => ({
      corpo: -0.2 + r() * 0.3,
      cima: x('camiseta', L(r, '#e2dfd6', '#d9dbe0'), { pano: 'vila', cor2: '#23406e', cor3: '#c47a1a' }),
      baixo: JEANS(r),
      pe: TEN(r),
    }),
  },
  igreja: {
    quem: ['neuza', 'dulce', 'violeta', 'marlucia', 'cassia'],
    faz: (r) => ({
      corpo: 0.1 + r() * 0.5,
      cima: x(L(r, 'camisa', 'sueter', 'polo'), L(r, '#dcd6ca', '#b9a7b0', '#8fa3a6', '#c9b28f', '#6d4a52')),
      baixo: x('saiaLonga', L(r, '#33455c', '#2a3340', '#2b2a30', '#4a3a42', '#5a4a3a')),
      pe: x('sapato', L(r, '#2a1e18', '#1a1a1c', '#6b5a48')),
      mais: [r() < 0.6 ? x('biblia', L(r, '#1c1714', '#3a1a1e'), { cor2: '#d8cfb8', cor3: '#c9a14a' }) : null],
    }),
  },
  irmao: {
    quem: ['gilmar', 'montanha', 'evaristo', 'guarda'],
    faz: (r) => ({
      corpo: 0.15 + r() * 0.35,
      cima:
        r() < 0.75 ? x('camisa', L(r, '#dcdad2', '#a9b8c4', '#c4b79c')) : x('terno', '#2a2c33', { cor1: '#dcdad2' }),
      baixo: x('alfaiate', L(r, '#2a2c33', '#3a342c', '#1f2430')),
      pe: x('sapato', '#1d1512'),
      mais: [r() < 0.5 ? x('biblia', '#1c1714', { cor2: '#d8cfb8', cor3: '#c9a14a' }) : null],
    }),
  },
  moca: {
    quem: ['tati', 'marlucia', 'yasmin', 'lorena', 'agata', 'cassia'],
    faz: (r) => ({
      cabelo: r() < 0.35 ? L(r, '#6b4326', '#8a6638', '#3a1a1c') : undefined,
      corpo: -0.1 + r() * 0.4,
      cima: L(
        r,
        x('dupla', L(r, '#d9d4c8', '#1c1c20', '#7a2a3a'), { cor1: L(r, '#35506a', '#8a6a9a', '#c2707e') }),
        x('camiseta', L(r, '#dcd8ce', '#25272c', '#8a4a52', '#4a6a5a')),
        x('regata', L(r, '#25272c', '#7a2a3a', '#35506a')),
        x('estampada', L(r, '#b8c4c0', '#c4a0a8', '#a8b0c8')),
        x('tunica', L(r, '#c4b08a', '#8a4a52', '#4a6a6a')),
      ),
      baixo: L(
        r,
        JEANS(r),
        x('legging', L(r, '#17181c', '#33262f', '#1f2f3f')),
        x('bermuda', L(r, '#4a5f78', '#2a2c31')),
        x('saiaJeans', L(r, '#4a5f78', '#2a2226')),
        x('short', L(r, '#4a5f78', '#2a2c31')),
      ),
      pe: r() < 0.35 ? x('sapatilha', L(r, '#2a1e18', '#8c3b52', '#b99a72')) : TEN(r),
      mais: [r() < 0.4 ? x('bolsa', L(r, '#1a1b1f', '#6b3a2a', '#b9a68a'), { cor2: '#c9a14a' }) : null],
    }),
  },
  senhora: {
    quem: ['neuza', 'dulce', 'violeta', 'marlucia'],
    faz: (r) => ({
      cabelo: r() < 0.5 ? '#6a625c' : undefined,
      corpo: 0.3 + r() * 0.6,
      cima: x(L(r, 'polo', 'sueter', 'estampada', 'camiseta'), L(r, '#7c8f86', '#8a5a62', '#4f6272', '#a8956a')),
      baixo: L(r, x('preta', '#22242a'), x('claro', '#51667d'), x('claro', '#3a4452')),
      pe: x(L(r, 'sapatilha', 'baixinho'), L(r, '#2a1e18', '#5a3b46', '#3a4a5a')),
      mais: [r() < 0.45 ? x('bolsa', L(r, '#4a2f22', '#22242a', '#6b5a48'), { cor2: '#b9b1a0' }) : null],
    }),
  },
  rico: {
    quem: ['evaristo', 'tobias', 'praiano', 'gilmar'],
    faz: (r) => ({
      corpo: 0.1 + r() * 0.35,
      cima: L(
        r,
        x('polo', L(r, '#54202f', '#1f3a5a', '#d8d2c2')),
        x('camisa', L(r, '#dfe3e8', '#e9e4d8')),
        x('terno', L(r, '#1c2233', '#3a3a3e'), { cor1: '#e9e6de' }),
        x('vento', L(r, '#2a3444', '#3a3a3e')),
      ),
      baixo: x('alfaiate', L(r, '#c4b697', '#1d2130', '#5a5348')),
      pe: x('sapato', L(r, '#2e1a10', '#6b4a30')),
      mais: [x('relogio', L(r, '#d2a043', '#bfc4cb'), { cor2: '#bfc4cb', cor3: '#0d1b2e', asp: 0.2 })],
    }),
  },
  rica: {
    quem: ['lorena', 'agata', 'yasmin', 'violeta'],
    faz: (r) => ({
      cabelo: L(r, '#9a7a4a', '#5a3a24', undefined),
      corpo: r() * 0.25,
      cima: L(
        r,
        x('vestido', L(r, '#b8a890', '#1c1c20', '#7a2a3a', '#2a4a4a')),
        x('terno', L(r, '#22242a', '#5a4a4a'), { cor1: '#e9e4d8' }),
        x('camisa', L(r, '#e9e4d8', '#a9b8c4')),
      ),
      baixo: x('alfaiate', L(r, '#c8c0ae', '#23252b')),
      pe: x('salto', L(r, '#17100c', '#b99a72')),
      mais: [
        x('bolsa', L(r, '#6b3a2a', '#1a1a1c', '#c9b28f'), { cor2: '#d2a043' }),
        r() < 0.6 ? x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#2a2622' }) : null,
      ],
    }),
  },
  praia: {
    quem: ['praiano', 'guarda', 'pacoca', 'juca', 'yasmin', 'lorena', 'marlucia', 'tati'],
    faz: (r, f) => ({
      corpo: r() * 0.35,
      cima: f
        ? x(L(r, 'regata', 'dupla'), L(r, '#c4631a', '#1f7a6d', '#8a2a4a', '#d8c23a'), { cor1: '#f1ede2' })
        : L(r, x('regata', L(r, '#dcd8ce', '#1f5b7a', '#c4631a')), x('nu')),
      baixo: x('short', f ? L(r, '#4a5f78', '#d8d2c2') : L(r, '#1f5b7a', '#a3401a', '#2a5a3a')),
      pe: CHI(r),
      mais: [
        r() < 0.35 ? x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#2a2622' }) : null,
        !f && r() < 0.25 ? x('chapeu', '#d8c9a4', { cor2: '#3a2a1a' }) : null,
      ],
    }),
  },
  granfino: {
    quem: ['wanderley', 'juarez', 'regua', 'promocao', 'guarda', 'praiano'],
    faz: (r) => ({
      corpo: r() * 0.4,
      cima: L(
        r,
        x('botao', L(r, '#1f4d5c', '#e9e4d8', '#3a5a4a'), {
          pano: 'floral',
          cor2: L(r, '#7fae5a', '#e2694c', '#d8b86a'),
          cor3: '#e2694c',
        }),
        x('polo', L(r, '#2a3a5a', '#8a3a3a', '#d8d2c2')),
        x('dobrada', L(r, '#f1ede2', '#b9cfe0', '#e8c9b8')),
        x('camiseta', L(r, '#f1ede2', '#17191f')),
      ),
      baixo: x('bermuda', L(r, '#c4b697', '#1f3a5a', '#e9e3d6', '#8a4a2a')),
      pe: r() < 0.55 ? CHI(r) : TEN(r),
      mais: [
        r() < 0.6 ? OCULOS(r) : null,
        x('relogio', L(r, '#d2a043', '#bfc4cb'), { cor2: '#bfc4cb', cor3: '#0d1b2e', asp: 0.2 }),
        r() < 0.4 ? x('correntinha', '#d9a13a', { asp: 0.22 }) : null,
      ],
    }),
  },
  granfina: {
    quem: ['kelly', 'dalva', 'pastora', 'lorena', 'yasmin', 'agata'],
    faz: (r) => ({
      cabelo: L(r, '#a98a55', '#8a6638', '#3a1a1c', undefined, undefined),
      corpo: r() * 0.2,
      cima: L(
        r,
        x('dupla', L(r, '#f1ede2', '#17181c', '#c2457e'), { cor1: L(r, '#1f8a8a', '#e0524d', '#f4c542') }),
        x('regata', L(r, '#e0524d', '#1f8a8a', '#17181c', '#7a5fb0')),
        x('tunica', L(r, '#d8a040', '#c2457e', '#1f5b7a', '#f1ede2')),
        x('vestido', L(r, '#a83a6a', '#1f5b7a', '#2f7a5a')),
      ),
      baixo: L(
        r,
        x('short', L(r, '#4a5f78', '#e9e3d6', '#17181c')),
        x('saiaJeans', L(r, '#e9e3d6', '#4a5f78')),
        x('bermuda', L(r, '#4a5f78', '#e9e3d6')),
      ),
      pe: L(r, CHI(r), x('salto', L(r, '#b99a72', '#17100c')), TEN(r)),
      mais: [
        r() < 0.45 ? OCULOS(r) : null,
        r() < 0.6 ? x('correntinha', '#d9a13a', { asp: 0.25 }) : null,
        r() < 0.4 ? x('relogio', '#d2a043', { cor2: '#d2a043', cor3: '#0c0c0e', asp: 0.2 }) : null,
      ],
    }),
  },
  feirante: {
    quem: ['gilmar', 'guarda', 'montanha', 'neuza', 'dulce', 'marlucia'],
    faz: (r) => ({
      corpo: 0.2 + r() * 0.5,
      cima: LISA(r),
      baixo: JEANS(r),
      pe: TEN(r),
      mais: [
        x('avental', L(r, '#2a5a3a', '#7a2a28', '#d8d2c2', '#2f4a68'), { cor2: '#e0dbcf' }),
        r() < 0.4 ? x('bone', L(r, '#8c1a1f', '#2f4a68'), { pano: 'boneU', cor2: '#d9d5ca' }) : null,
      ],
    }),
  },
  torcedor: {
    quem: ['pacoca', 'guarda', 'montanha', 'tobias', 'marlucia', 'tati'],
    faz: (r) => ({
      corpo: r() * 0.45,
      cima: UNIAO,
      baixo: x('bermuda', L(r, '#4a5f78', '#23262d')),
      pe: TEN(r),
    }),
  },
};
/** Roupa de serviço: não é sorteio, é uniforme. */
export const FARDAS = {
  jogador1: { cima: UNIAO, baixo: x('calcao', '#e6e2d6'), pe: x('chuteira', '#1b1c20') },
  jogador2: {
    cima: x('camiseta', '#a3202a', { pano: 'timeRival', cor2: '#e9e4d8' }),
    baixo: x('calcao', '#1b1c20'),
    pe: x('chuteira', '#d8d4ca'),
  },
  pm: {
    cima: x('farda', '#7d7a62'),
    baixo: x('farda', '#5f5d4a'),
    pe: x('coturno', '#141414'),
    mais: [
      x('colete', '#1e2126', { pano: 'policia', cor2: '#d9d6c9', cor3: '#c49a2a' }),
      x('bone', '#4a4838', { pano: 'bonePM', cor2: '#c9b26a', cor3: '#1a1a1a' }),
    ],
  },
  mototaxi: {
    cima: x('camiseta', '#2b2d33'),
    baixo: x('jeans', '#33485f'),
    pe: x('tenis', '#2a2b2f'),
    mais: [x('colete', '#c47a1a', { pano: 'mototaxi', cor2: '#d9dcc0', cor3: '#17181c' })],
  },
  seguranca: {
    cima: x('terno', '#17181c', { cor1: '#dcdad2' }),
    baixo: x('alfaiate', '#17181c'),
    pe: x('sapato', '#0f0d0c'),
    mais: [x('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#1c1a18' })],
  },
  porteiro: {
    cima: x('camisa', '#a9b8c4'),
    baixo: x('alfaiate', '#22283a'),
    pe: x('sapato', '#17120f'),
    mais: [x('bone', '#22283a', { pano: 'bonePM', cor2: '#22283a', cor3: '#c9b26a' })],
  },
  frentista: {
    cima: x('camiseta', '#1f6a4a', { pano: 'frentista', cor2: '#f0b429' }),
    baixo: x('escuro', '#2a2c33'),
    pe: x('bota', '#2a2b2f'),
    mais: [x('bone', '#f0b429', { pano: 'boneU', cor2: '#1f6a4a' })],
  },
};
/** A cabeça é de mulher? Serve para a altura da voz. */
export const ehMulher = (v) => v.cabeca in MULHERES;
/** Sorteia uma pessoa do tipo. `farda` troca a roupa por uniforme. */
export function sorteia(tipo, semente, farda) {
  const r = sorteador(semente * 7919 + 13);
  const T = TIPOS[tipo] ?? TIPOS.trabalhador;
  const cabeca = L(r, ...T.quem);
  const f = cabeca in MULHERES;
  const v = T.faz(r, f);
  const [a, b] = (f ? MULHERES : HOMENS)[cabeca];
  Object.assign(v, {
    cabeca,
    pele: PELES[a + ((r() * (b - a + 1)) | 0)],
    esc: (f ? 0.92 : 1) * (0.96 + r() * 0.08),
    cabelo: v.cabelo ?? L(r, '#14100e', '#1c1411', '#2a1a12', '#3a261a'),
    riso: r() * 0.4,
  });
  if (farda) Object.assign(v, { ...FARDAS[farda], mais: [...(FARDAS[farda].mais ?? [])] });
  v.mais = (v.mais ?? []).filter(Boolean);
  return v;
}
