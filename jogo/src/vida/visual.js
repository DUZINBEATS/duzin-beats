// Cabelo, roupa e acessório do protagonista. Tudo que está à venda no visual mora nestas listas; as marcas são inventadas:
// PATRÃO e CAPIVARA (roupa de cria), GARÇA FINA (grife do bairro rico), PÉ DE VENTO (tênis).
import { estado } from '../nucleo/estado.js';

const PELE = '#b4866a';
const CABELO = '#15100e';

/** Barbearia. A chave é o desenho do couro (ferramentas/gente/cabeca.py) ou do cabelo comprido. */
export const CORTES = {
  cheio: { nome: 'Sem corte', nota: 'do jeito que acordou', preco: 0, estilo: 0 },
  curto: { nome: 'Social', nota: 'corte de entrevista de emprego', preco: 1500, estilo: 1 },
  raspado: { nome: 'Máquina 1', nota: 'economiza xampu', preco: 1200, estilo: 0 },
  disfarcado: { nome: 'Disfarçado', nota: 'degradê baixo, pezinho reto', preco: 2500, estilo: 3 },
  navalhado: { nome: 'Na régua', nota: 'degradê alto na navalha', preco: 3000, estilo: 4 },
  americano: { nome: 'Americano', nota: 'lateral baixa, topo marcado', preco: 3000, estilo: 3 },
  risquinho: { nome: 'Risquinho', nota: 'disfarçado com dois riscos do lado', preco: 3500, estilo: 4 },
  moicano: { nome: 'Moicano', nota: 'coragem não se corta', preco: 3500, estilo: 3 },
  trancas: { nome: 'Trança nagô', nota: 'três horas na cadeira', preco: 7000, estilo: 5 },
  careca: { nome: 'Na zero', nota: 'brilha no sol', preco: 1000, estilo: 0 },
};
export const TINTAS_CABELO = {
  natural: { nome: 'Cor natural', preco: 0 },
  platinado: { nome: 'Nevou (platinado)', nota: 'virada de ano o ano todo', preco: 5000, cor: '#b9a678', estilo: 3 },
  loiro: { nome: 'Reflexo dourado', preco: 4000, cor: '#b98436', estilo: 2 },
  vermelho: { nome: 'Vermelho', preco: 4000, cor: '#8f1f1a', estilo: 2 },
  azul: { nome: 'Azul da União', nota: 'promessa de campeonato', preco: 4000, cor: '#1f4f9c', estilo: 1 },
  estampa: {
    nome: 'Platinado estampado',
    nota: 'desenho carimbado no loiro',
    preco: 9000,
    cor: '#b9a678',
    estampa: true,
    estilo: 5,
  },
};

const c = (peca, cor, o) => ({ cima: { peca, cor, ...o } });
const b = (peca, cor, o) => ({ baixo: { peca, cor, ...o } });
const p = (peca, cor, o) => ({ pe: { peca, cor, ...o } });
const m = (peca, cor, o) => ({ mais: { peca, cor, ...o } });
/** loja: moda (Garagem da Moda, no centro), grife (Garça Fina, bairro rico), camelo (feira). estilo soma no baile e na conquista. */
export const ROUPAS = {
  'camiseta-velha': {
    parte: 'camisa',
    nome: 'Camiseta desbotada',
    nota: 'era do seu pai',
    preco: 0,
    estilo: 0,
    v: c('camiseta', '#6d7468'),
  },
  'camiseta-branca': {
    parte: 'camisa',
    nome: 'Camiseta branca',
    loja: 'camelo',
    preco: 2500,
    estilo: 1,
    v: c('camiseta', '#e9e6de'),
  },
  'camiseta-vila': {
    parte: 'camisa',
    nome: 'Camiseta Vila Maracujá',
    loja: 'camelo',
    preco: 3500,
    estilo: 1,
    v: c('camiseta', '#22262b', { met: -1, pano: 'vila', cor2: '#e8e2d2', cor3: '#f0b429' }),
  },
  regata: { parte: 'camisa', nome: 'Regata', loja: 'camelo', preco: 1900, estilo: 1, v: c('regata', '#e6e3db') },
  uniao: {
    parte: 'camisa',
    nome: 'Camisa 10 do União da Vila',
    nota: 'edição do vice de 98',
    loja: 'moda',
    preco: 8900,
    estilo: 2,
    v: c('camiseta', '#1d4a96', { pano: 'uniao', cor2: '#f1ede2', cor3: '#f2b632' }),
  },
  'capivara-verde': {
    parte: 'camisa',
    nome: 'Polo CAPIVARA verde',
    loja: 'moda',
    preco: 15900,
    estilo: 4,
    v: c('polo', '#1c5a3c', { met: -1, pano: 'capivara', cor2: '#f1ede2', cor3: '#f4ecd8' }),
  },
  'capivara-listra': {
    parte: 'camisa',
    nome: 'Polo CAPIVARA listrada',
    loja: 'moda',
    preco: 17900,
    estilo: 5,
    v: c('polo', '#e8e4da', { met: -1, pano: 'capivaraListra', cor2: '#14213d', cor3: '#a3202a' }),
  },
  'patrao-diagonal': {
    parte: 'camisa',
    nome: 'PATRÃO recorte diagonal',
    nota: 'faixa cheia e seis linhas douradas',
    loja: 'moda',
    preco: 21900,
    estilo: 6,
    v: c('camiseta', '#141416', { met: -1, pano: 'patraoDiagonal', cor2: '#eeebe3', cor3: '#b8924a' }),
  },
  'patrao-faixa': {
    parte: 'camisa',
    nome: 'PATRÃO faixa no peito',
    loja: 'moda',
    preco: 21900,
    estilo: 6,
    v: c('camiseta', '#a3161c', { met: -1, pano: 'patraoFaixa', cor2: '#f1ede6' }),
  },
  'patrao-fita-branca': {
    parte: 'camisa',
    nome: 'PATRÃO fita branca',
    loja: 'moda',
    preco: 23900,
    estilo: 6,
    v: c('camiseta', '#e8e5dd', { met: -1, pano: 'patraoFita', cor2: '#17171a', cor3: '#b59a6a' }),
  },
  'patrao-fita-preta': {
    parte: 'camisa',
    nome: 'PATRÃO fita preta',
    loja: 'moda',
    preco: 23900,
    estilo: 6,
    v: c('camiseta', '#17171a', { met: -1, pano: 'patraoFita', cor2: '#eae6dc', cor3: '#b59a6a' }),
  },
  'patrao-ziper': {
    parte: 'camisa',
    nome: 'PATRÃO polo de zíper',
    nota: 'marinho com vivo branco',
    loja: 'moda',
    preco: 27900,
    estilo: 7,
    v: c('polo', '#15203a', { met: -1, pano: 'patraoZiper', cor2: '#eeebe4' }),
  },
  'corta-vento': {
    parte: 'camisa',
    nome: 'Corta-vento PÉ DE VENTO',
    loja: 'moda',
    preco: 32900,
    estilo: 6,
    v: c('jaqueta', '#1b1d22', { cor2: '#d6d2c8', asp: 0.45 }),
  },
  moletom: {
    parte: 'camisa',
    nome: 'Moletom preto de capuz',
    nota: 'zíper, bolso fundo e nenhuma pergunta',
    capuz: true,
    loja: 'moda',
    preco: 14900,
    estilo: 3,
    disfarce: 1,
    v: c('canguru', '#17181b', { cor2: '#46474b' }),
  },
  floral: {
    parte: 'camisa',
    nome: 'Camisa floral',
    loja: 'moda',
    preco: 12900,
    estilo: 4,
    v: c('botao', '#1f4d5c', { met: -1, pano: 'floral', cor2: '#7fae5a', cor3: '#e2694c' }),
  },
  xadrez: {
    parte: 'camisa',
    nome: 'Camisa xadrez',
    loja: 'moda',
    preco: 9900,
    estilo: 2,
    v: c('botao', '#a8a093', { met: -1, pano: 'xadrez', cor2: '#2d3b4f', cor3: '#8c2f2a' }),
  },
  social: {
    parte: 'camisa',
    nome: 'Social branca',
    nota: 'cheiro de reunião',
    loja: 'grife',
    preco: 29900,
    estilo: 6,
    v: c('camisa', '#e9e7e1', { pano: 'social' }),
  },
  'polo-garca': {
    parte: 'camisa',
    nome: 'Polo GARÇA FINA',
    loja: 'grife',
    preco: 48900,
    estilo: 7,
    v: c('polo', '#54202f', { cor2: '#d8c7a8' }),
  },
  terno: {
    parte: 'camisa',
    nome: 'Terno sob medida',
    nota: 'dono de mais de uma porta',
    loja: 'grife',
    preco: 189000,
    estilo: 12,
    v: c('terno', '#1c2233', { cor2: '#e9e6de', cor3: '#7a1f2a' }),
  },
  'bermuda-velha': {
    parte: 'calca',
    nome: 'Bermuda jeans gasta',
    nota: 'rasgou sozinha',
    preco: 0,
    estilo: 0,
    v: b('bermudaJeans', '#5a6a80'),
  },
  tactel: {
    parte: 'calca',
    nome: 'Bermuda CAPIVARA de tactel',
    loja: 'moda',
    preco: 7900,
    estilo: 3,
    v: b('bermuda', '#17191f', { pano: 'tactel', cor2: '#c9c4b8', asp: 0.55 }),
  },
  'tactel-azul': {
    parte: 'calca',
    nome: 'Bermuda de praia',
    loja: 'camelo',
    preco: 3900,
    estilo: 1,
    v: b('bermuda', '#1f5b7a', { cor2: '#e9e3d6', asp: 0.6 }),
  },
  'jeans-azul': { parte: 'calca', nome: 'Calça jeans', loja: 'moda', preco: 9900, estilo: 2, v: b('jeans', '#33485f') },
  'jeans-grafite': {
    parte: 'calca',
    nome: 'Jeans grafite',
    nota: 'a que vai com tudo',
    loja: 'moda',
    preco: 14900,
    estilo: 4,
    v: b('jeans', '#34363b'),
  },
  agasalho: {
    parte: 'calca',
    nome: 'Calça de agasalho',
    loja: 'moda',
    preco: 11900,
    estilo: 3,
    v: b('alfaiate', '#1b1d22', { pano: 'faixaLateral', cor2: '#d9d5cb' }),
  },
  linho: {
    parte: 'calca',
    nome: 'Calça de linho',
    loja: 'grife',
    preco: 45000,
    estilo: 7,
    v: b('alfaiate', '#c4b697'),
  },
  alfaiate: {
    parte: 'calca',
    nome: 'Calça de alfaiate',
    loja: 'grife',
    preco: 52000,
    estilo: 8,
    v: b('alfaiate', '#1d2130'),
  },
  chinelo: {
    parte: 'pe',
    nome: 'Chinelo',
    nota: 'o de sempre',
    preco: 0,
    estilo: 0,
    v: p('chinelo', '#2b4a78', { cor2: '#e9e6dc' }),
  },
  'tenis-velho': {
    parte: 'pe',
    nome: 'Tênis usado',
    loja: 'camelo',
    preco: 4500,
    estilo: 1,
    v: p('tenis', '#a8a49a', { cor2: '#8a867c', cor3: '#6d6a62' }),
  },
  'tenis-branco': {
    parte: 'pe',
    nome: 'Tênis branco',
    loja: 'moda',
    preco: 18900,
    estilo: 3,
    v: p('tenis', '#e9e7e1', { cor2: '#dedbd3', cor3: '#c4c0b6' }),
  },
  'mola-preto': {
    parte: 'pe',
    nome: 'PÉ DE VENTO doze molas',
    nota: 'faz barulho até parado',
    loja: 'moda',
    preco: 79900,
    estilo: 7,
    v: p('mola', '#141519', { cor2: '#c9cdd2', cor3: '#a5181e' }),
  },
  'mola-prata': {
    parte: 'pe',
    nome: 'PÉ DE VENTO prata',
    loja: 'moda',
    preco: 89900,
    estilo: 8,
    v: p('mola', '#b9bdc4', { cor2: '#1a1b20', cor3: '#1f55b5', asp: 0.35 }),
  },
  sapato: {
    parte: 'pe',
    nome: 'Sapato de couro',
    loja: 'grife',
    preco: 69000,
    estilo: 7,
    v: p('sapato', '#2e1a10', { cor2: '#17100b', asp: 0.3 }),
  },
  'bone-capivara': {
    parte: 'cabeca',
    nome: 'Boné CAPIVARA',
    loja: 'moda',
    preco: 7900,
    estilo: 2,
    disfarce: 1,
    v: m('bone', '#17181c', { pano: 'boneC', cor2: '#e9e5da' }),
  },
  'bone-patrao': {
    parte: 'cabeca',
    nome: 'Boné PATRÃO',
    loja: 'moda',
    preco: 9900,
    estilo: 3,
    disfarce: 1,
    v: m('bone', '#e4e1d9', { pano: 'boneP', cor2: '#15161a' }),
  },
  'bone-uniao': {
    parte: 'cabeca',
    nome: 'Boné do União',
    loja: 'camelo',
    preco: 3500,
    estilo: 1,
    disfarce: 1,
    v: m('bone', '#1d4a96', { pano: 'boneU', cor2: '#f2ede0' }),
  },
  touca: {
    parte: 'cabeca',
    nome: 'Touca ninja',
    nota: 'é para o frio, diz a etiqueta',
    loja: 'camelo',
    preco: 2900,
    estilo: 0,
    disfarce: 3,
    v: { mascara: '#0f0f11' },
  },
  'bone-tras': {
    parte: 'cabeca',
    nome: 'Boné pra trás',
    loja: 'moda',
    preco: 7900,
    estilo: 3,
    v: m('boneTras', '#8c1a1f', { cor2: '#e9e5da' }),
  },
  'lupa-fogo': {
    parte: 'olhos',
    nome: 'Lupa espelhada fogo',
    nota: 'o sol que se cuide',
    loja: 'moda',
    preco: 24900,
    estilo: 4,
    disfarce: 1,
    v: m('lupa', '#b9bec6', { cor2: '#8a8f98', cor3: '#e2701a', met: 1 }),
  },
  'lupa-gelo': {
    parte: 'olhos',
    nome: 'Lupa espelhada gelo',
    loja: 'moda',
    preco: 24900,
    estilo: 4,
    disfarce: 1,
    v: m('lupa', '#24262b', { cor2: '#24262b', cor3: '#5b9bd8', met: 1 }),
  },
  correntinha: {
    parte: 'pescoco',
    nome: 'Correntinha de prata',
    loja: 'moda',
    preco: 18900,
    estilo: 3,
    v: m('correntinha', '#c9cdd4', { asp: 0.22 }),
  },
  'corrente-ouro': {
    parte: 'pescoco',
    nome: 'Corrente grossa dourada',
    nota: 'brilha até no escuro',
    loja: 'grife',
    preco: 340000,
    estilo: 9,
    v: m('corrente', '#d9a13a', { asp: 0.2 }),
  },
  relogio: {
    parte: 'pulso',
    nome: 'Relógio prateado',
    loja: 'moda',
    preco: 39900,
    estilo: 4,
    v: m('relogio', '#bfc4cb', { cor2: '#bfc4cb', cor3: '#0d1b2e', asp: 0.22 }),
  },
  'relogio-ouro': {
    parte: 'pulso',
    nome: 'Relógio dourado',
    loja: 'grife',
    preco: 890000,
    estilo: 10,
    v: m('relogio', '#d2a043', { cor2: '#d2a043', cor3: '#0e2a1e', asp: 0.2 }),
  },
  bolsa: {
    parte: 'ombro',
    nome: 'Bolsa de lado',
    loja: 'moda',
    preco: 9900,
    estilo: 3,
    v: m('bolsa', '#1a1b1f', { cor2: '#8f949c' }),
  },
};
export const PARTES = {
  camisa: 'Camisas',
  calca: 'Calças e bermudas',
  pe: 'Pés',
  cabeca: 'Cabeça',
  olhos: 'Lupas',
  pescoco: 'Pescoço',
  pulso: 'Pulso',
  ombro: 'Bolsa',
};

export const temCapuz = (e = estado.visual) => !!ROUPAS[e.camisa]?.capuz;
/** A roupa tem capuz e ele está na cabeça. */
export const comCapuz = (e = estado.visual) => !!e.capuz && temCapuz(e);
/** Traduz o que está salvo no visual que o Elenco desenha. `prova` troca peças sem comprar. */
export function montaVisual(prova = {}) {
  const e = { ...estado.visual, ...prova };
  const t = TINTAS_CABELO[e.tinta] ?? {};
  const v = {
    rosto: 'icaro',
    pele: PELE,
    corpo: 0,
    cabelo: CABELO,
    corte: e.corte,
    tinta: t.cor,
    estampa: t.estampa,
    mais: [],
  };
  for (const q in PARTES) {
    const r = ROUPAS[e[q]];
    if (!r) continue;
    const { mais, ...resto } = r.v;
    Object.assign(v, resto);
    if (mais && !(q === 'cabeca' && comCapuz(e))) v.mais.push(mais);
    if (r.capuz) v.mais.push({ peca: comCapuz(e) ? 'capuz' : 'capuzCaido', cor: r.v.cima.cor, met: 0 });
  }
  if ((estado.visual.tatuagens ?? []).length || prova.tatuagens) v.tat = 'tatCaique';
  if (e.extra) v.mais.push(...e.extra);
  if (e.uniforme) Object.assign(v, e.uniforme);
  return v;
}
/** De 0 a 50 e poucos: quanto ele está no estilo. */
export const estilo = (prova = {}) => {
  const e = { ...estado.visual, ...prova };
  return (
    Object.keys(PARTES).reduce((s, q) => s + (ROUPAS[e[q]]?.estilo ?? 0), 0) +
    (CORTES[e.corte]?.estilo ?? 0) +
    (TINTAS_CABELO[e.tinta]?.estilo ?? 0) +
    (e.tatuagens ?? []).length * 2
  );
};
