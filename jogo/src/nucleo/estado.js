// Tudo que precisa sobreviver a fechar o jogo. Nada de Three.js aqui dentro.
import { cofre } from './cofre.js';
import { eventos } from './eventos.js';
import { W } from '../mundo/mapa/medida.js';

// Duas vidas que nunca se misturam: a história de verdade e o modo teste, que já nasce com moto, carro e dinheiro.
const CHAVES = { historia: 'vila-maracuja.v2', teste: 'vila-maracuja.teste' };
const OPCOES = 'vila-maracuja.opcoes';
let vida = 'historia';
export const noTeste = () => vida === 'teste';
const inicial = () => ({
  versao: 1,
  mapa: 2, // mapa 2 = rua larga: posição guardada antes disso está na planta e é levada para o lugar novo
  dinheiro: 0, // centavos
  extrato: [], // últimos lançamentos
  vida: { honesta: 0, errada: 0 }, // missões concluídas de cada lado
  missoes: {}, // id -> { vezes, melhor }
  marcas: {}, // decisões de história, ex.: zeca: 'recusou'
  recordes: { grau: 0, boias: 0, peixe: 0 },
  opcoes: {
    vista: 1,
    som: true,
    vozes: true,
    sensibilidade: 1,
    grafico: 'auto',
    qps: false,
    volante: true,
    granulado: true,
    borrao: true,
    tontura: true,
  }, // grafico: auto | bonito | leve; volante: false = setas também no carro; os três últimos são de grafico/lente.js

  tempo: { dia: 1, hora: 8 }, // hora com fração: 8.5 = 8h30
  corpo: { fome: 46, aperto: 34, cabeca: 58, saude: 100, vicio: 0, alcool: 0 }, // fome 100 = de barriga cheia | aperto 100 = não deu tempo | cabeca 100 = feliz, 0 = no fundo | vicio 0 = limpo | alcool 0 = sóbrio
  saude: { receita: null, usos: [], barato: null, limpo: 0, caps: 0 }, // receita: { preco } | usos: horas em que usou | barato: efeito que está valendo
  bolso: {}, // o que ele carrega: id -> quantidade (ver vida/saude.js e vida/balcoes.js)
  lacos: { mae: 70, amigos: 30, chefe: 0, amor: 0 },
  rumo: 0, // -100 vida errada ... 100 vida honesta
  policia: { procurado: 0, piso: 0, prisoes: 0, multas: 0, retrato: null, procura: null, motivos: {}, denuncia: 0 }, // piso = de onde a barra não baixa | procura: id do veículo que eles procuram
  docs: { cnh: 0, tentativas: 0, pontos: 0 },
  multas: [], // multas: { tipo, valor, dia, vence, paga }
  // cnh: dia em que tirou (0 = não tem)
  garagem: { magrela: {} }, // id -> {} pago, ou { restam, parcela, atraso } no carnê
  usando: 'magrela', // último veículo meu que usei
  carnes: [], // [{ id, nome, com, parcela, faltam, atraso }] (ver lojas/carne.js)
  tanque: {},
  dano: {}, // id do veículo -> combustível (0..1) e lataria amassada
  gente: {}, // id -> { nivel, xp, num, dia } (ver vida/gente.js)
  carreira: { entregador: 0, bico: 0, empresario: 0, crime: 0 }, // experiência em cada caminho
  arma: null,
  porte: false, // arma: { legal } | porte: documento
  armario: ['camiseta-velha', 'bermuda-velha', 'chinelo'],
  visual: {
    corte: 'risquinho',
    tinta: 'natural',
    camisa: 'camiseta-velha',
    capuz: false,
    calca: 'bermuda-velha',
    pe: 'chinelo',
    cabeca: null,
    olhos: null,
    pescoco: null,
    pulso: null,
    ombro: null,
    tatuagens: [],
  },
  moradia: { onde: 'mae', minhas: [], atraso: 0 }, // onde: mae | rua | id de CASAS
  negocios: {}, // id -> { caixa, estoque, preco, gente, seguranca, vermelho }
  // pulseira, vip, poco: dia que foi pago | vale: passeios de lancha de graça | jetDeGraca: voltas de jet | jetBarato: preço de família
  // vara: tem a vara de bambu | balde: [{ tipo, kg }] (ver vida/pesca.js) | vendeu: quantos peixes a Neuza já comprou no dia
  represa: {
    pulseira: 0,
    vip: 0,
    poco: 0,
    vale: 0,
    passeios: 0,
    jetDeGraca: 0,
    jetBarato: false,
    vara: false,
    balde: [],
    vendeu: { dia: 0, n: 0 },
  },
  rede: { seguidores: 0, posts: [], lugares: {} }, // Biscoito. posts: [{ id, lugar, texto, dia, hora, biscoitos, ganhou, falas, foto }] | lugares: lugar -> último dia postado
  celular: { conversas: {}, vistos: {}, destino: null, fotos: [], papel: 0 }, // conversas: id -> [{ eu, t, dia, hora }]
});

const objeto = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** Este valor guardado cabe no lugar do valor de fábrica? Número que virou NaN chega aqui como null. */
const cabe = (fabrica, v) => {
  if (typeof fabrica === 'number') return Number.isFinite(v);
  if (Array.isArray(fabrica)) return Array.isArray(v);
  return !objeto(fabrica) || objeto(v);
};
/** Completa um salvamento antigo com os campos que nasceram depois dele, e deixa de fora o que veio estragado. */
const junta = (base, salvo) => {
  for (const k in salvo)
    if (objeto(base[k]) && objeto(salvo[k])) junta(base[k], salvo[k]);
    else if (cabe(base[k], salvo[k])) base[k] = salvo[k];
  return base;
};

/** A rua alargou: moto, bicicleta e destino marcado mudam junto, para ninguém achar a Magrela dentro de uma parede. */
function muda(s) {
  for (const p of [...Object.values(s.garagem ?? {}), s.celular?.destino, s.onde])
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) Object.assign(p, W(p.x, p.z));
  s.mapa = 2;
}

function carrega() {
  const salvo = cofre.abre(CHAVES[vida], (s) => s.versao === 1);
  if (!salvo) return null;
  if (!(salvo.mapa >= 2)) muda(salvo);
  const e = junta(inicial(), salvo);
  const g = cofre.gaveta(CHAVES[vida]);
  const fotos = Array.isArray(g) ? g : g?.fotos; // antes do Biscoito a gaveta era só a lista de fotos
  if (Array.isArray(fotos)) e.celular.fotos = fotos;
  for (const p of e.rede.posts) p.foto = g?.posts?.[p.id];
  return e;
}

export const estado = carrega() ?? inicial();
junta(estado.opcoes, cofre.abre(OPCOES) ?? {});

let copiado = null; // dia do jogo em que a reserva foi renovada pela última vez
export function salva() {
  const { fotos, ...celular } = estado.celular;
  const posts = {};
  const rede = { ...estado.rede, posts: estado.rede.posts.map(({ foto, ...p }) => ((posts[p.id] = foto), p)) };
  const reserva = copiado !== vida + estado.tempo.dia;
  if (reserva) copiado = vida + estado.tempo.dia;
  cofre.guarda(CHAVES[vida], { ...estado, celular, rede }, { gaveta: { fotos, posts }, reserva });
  cofre.guarda(OPCOES, estado.opcoes);
}

/** Guarda a vida de agora e abre a outra ('historia' ou 'teste'). As opções valem para as duas. Devolve true se ela está nascendo agora. */
export function trocaVida(qual) {
  salva();
  const { opcoes } = estado;
  vida = qual;
  const salvo = carrega();
  for (const k in estado) delete estado[k];
  Object.assign(estado, salvo ?? inicial(), { opcoes });
  return !salvo;
}

/** Única porta de entrada e saída de dinheiro. origem: 'honesta' | 'errada' | 'negocio' | 'casa'. */
export function movimenta(valor, motivo, origem = 'honesta') {
  if (!valor) return;
  estado.dinheiro += valor;
  estado.extrato.unshift({ valor, motivo, origem, dia: estado.tempo.dia });
  estado.extrato.length = Math.min(estado.extrato.length, 40);
  salva();
  eventos.emite('dinheiro', { valor, motivo, origem });
}

export function apagaProgresso() {
  const opcoes = estado.opcoes;
  cofre.apaga(CHAVES[vida]);
  for (const k in estado) delete estado[k];
  Object.assign(estado, inicial(), { opcoes });
  salva();
}
