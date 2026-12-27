// Cabelo e roupa do Nando. Tudo que está à venda no visual mora nestas listas; as marcas são inventadas.
import { estado } from '../nucleo/estado.js';

export const PELE = '#8a5a3b', CABELO = '#1f1a1a';

/** Barbearia. `corte` é o desenho em atores/elenco.js (_cabelo). */
export const CORTES = {
  black: { nome: 'Black power', nota: 'do jeito que nasceu', preco: 1500 },
  curto: { nome: 'Social', nota: 'corte de entrevista de emprego', preco: 1500 },
  disfarcado: { nome: 'Disfarçado', nota: 'degradê na navalha, pezinho reto', preco: 2500 },
  americano: { nome: 'Americano', nota: 'lateral baixa, franja pra frente', preco: 3000 },
  risquinho: { nome: 'Disfarçado com risquinho', nota: 'dois riscos na lateral', preco: 3500 },
  moicano: { nome: 'Moicano', nota: 'coragem não se corta', preco: 3500 },
  trancas: { nome: 'Trança nagô', nota: 'três horas na cadeira', preco: 6000 },
  dread: { nome: 'Dread', nota: 'paciência em forma de cabelo', preco: 8000 },
  careca: { nome: 'Na zero', nota: 'economiza xampu', preco: 1000 },
};
export const TINTAS_CABELO = {
  natural: { nome: 'Cor natural', preco: 0 },
  platinado: { nome: 'Nevou (platinado)', nota: 'estilo virada de ano', preco: 4000, cor: '#f3ecd6' },
  loiro: { nome: 'Reflexo dourado', preco: 3000, cor: '#c99a4a' },
  vermelho: { nome: 'Vermelho maracujá', preco: 3000, cor: '#a8332c' },
  azul: { nome: 'Azul da União', nota: 'promessa de campeonato', preco: 3000, cor: '#2f6fc4' },
};
export const BARBAS = {
  nada: { nome: 'Barba feita', preco: 500 },
  bigodinho: { nome: 'Bigodinho fino', preco: 800 },
  cavanhaque: { nome: 'Cavanhaque', preco: 1000 },
  cheia: { nome: 'Barba cheia', preco: 1500 },
};

/** Loja de roupa. parte: camisa | calca | pe | cabeca | olhos | pescoco. v = o que muda no boneco. estilo soma pontos na conquista e na festa. */
export const ROUPAS = {
  'camiseta-amarela': { parte: 'camisa', nome: 'Camiseta amarela', nota: 'a de sempre', preco: 0, estilo: 0, v: { camisa: '#ffc629' } },
  'camiseta-branca': { parte: 'camisa', nome: 'Camiseta branca', preco: 3500, estilo: 1, v: { camisa: '#f6f3ea' } },
  'regata-verde': { parte: 'camisa', nome: 'Regata de praia', preco: 2900, estilo: 1, v: { camisa: '#2f9a63', regata: true } },
  'uniao-da-vila': { parte: 'camisa', nome: 'Camisa do União da Vila F.C.', nota: 'edição do vice de 98', preco: 8900, estilo: 2, v: { camisa: '#2459a6', faixa: '#ffd23f' } },
  'camisa-florida': { parte: 'camisa', nome: 'Camisa de botão coral', preco: 9900, estilo: 3, v: { camisa: '#e2694c', gola: '#fff1d6' } },
  'polo-vinho': { parte: 'camisa', nome: 'Polo Garça Fina', preco: 18900, estilo: 4, v: { camisa: '#7c2746', gola: '#f3e3cd' } },
  'moletom-preto': { parte: 'camisa', nome: 'Moletom Breu', preco: 14900, estilo: 3, v: { camisa: '#2c2b33', mangaLonga: true } },
  'camisa-social': { parte: 'camisa', nome: 'Camisa social branca', nota: 'cheiro de reunião', preco: 24900, estilo: 5, v: { camisa: '#fbfaf5', mangaLonga: true, gola: '#e9e3d6' } },
  'blazer-marinho': { parte: 'camisa', nome: 'Blazer Maré Alta', nota: 'dono de mais de uma porta', preco: 129000, estilo: 9, v: { camisa: '#22304f', mangaLonga: true, gola: '#f6f3ea' } },
  'bermuda-jeans': { parte: 'calca', nome: 'Bermuda jeans', nota: 'a de sempre', preco: 0, estilo: 0, v: { calca: '#3b5c8a', bermuda: true } },
  'bermuda-tactel': { parte: 'calca', nome: 'Bermuda de tactel', preco: 4900, estilo: 1, v: { calca: '#1f7a6d', bermuda: true } },
  'calca-jeans': { parte: 'calca', nome: 'Calça jeans', preco: 8900, estilo: 2, v: { calca: '#2f4a73' } },
  'calca-preta': { parte: 'calca', nome: 'Calça preta', preco: 11900, estilo: 3, v: { calca: '#26252c' } },
  'calca-linho': { parte: 'calca', nome: 'Calça de linho', preco: 39000, estilo: 6, v: { calca: '#d9c9a8' } },
  'tenis-branco': { parte: 'pe', nome: 'Tênis surrado', nota: 'o de sempre', preco: 0, estilo: 0, v: { pe: '#e6dfd0' } },
  'chinelo': { parte: 'pe', nome: 'Chinelo', preco: 1900, estilo: 0, v: { pe: '#e9b13b' } },
  'tenis-vermelho': { parte: 'pe', nome: 'Tênis Pé de Vento', nota: 'corre mais? Não. Parece? Muito', preco: 29900, estilo: 4, v: { pe: '#d8362f' } },
  'sapato': { parte: 'pe', nome: 'Sapato de couro', preco: 32000, estilo: 5, v: { pe: '#4b2c1c' } },
  'bone-preto': { parte: 'cabeca', nome: 'Boné preto', preco: 4500, estilo: 1, v: { bone: '#24232a' } },
  'bone-vermelho': { parte: 'cabeca', nome: 'Boné vermelho', preco: 4500, estilo: 1, v: { bone: '#d8433b' } },
  'oculos-espelhado': { parte: 'olhos', nome: 'Óculos espelhado', nota: 'o sol que se cuide', preco: 15900, estilo: 3, v: { espelhado: '#e98a2e' } },
  'corrente-prata': { parte: 'pescoco', nome: 'Corrente de prata', preco: 25000, estilo: 3, v: { corrente: '#dfe3ea' } },
  'corrente-ouro': { parte: 'pescoco', nome: 'Corrente dourada', nota: 'brilha até no escuro', preco: 99000, estilo: 6, v: { corrente: '#f2b92c' } },
};
export const PARTES = { camisa: 'Camisas', calca: 'Calças e bermudas', pe: 'Pés', cabeca: 'Cabeça', olhos: 'Óculos', pescoco: 'Corrente' };

/** Traduz o que está salvo no visual que o Elenco desenha. `prova` troca peças sem comprar. */
export function montaVisual(prova = {}) {
  const e = { ...estado.visual, ...prova }, v = { pele: PELE, cabelo: CABELO, corte: e.corte, extra: 'mochila', corExtra: '#5b1a5a' };
  if (TINTAS_CABELO[e.tinta]?.cor) v.tinta = TINTAS_CABELO[e.tinta].cor;
  if (e.barba === 'bigodinho') v.bigode = true; else if (e.barba === 'cavanhaque') v.barba = 'cavanhaque'; else if (e.barba === 'cheia') { v.barba = 'cheia'; v.bigode = true; }
  for (const p in PARTES) if (e[p]) Object.assign(v, ROUPAS[e[p]]?.v);
  return v;
}
/** De 0 a 30 e poucos: quanto o Nando está no estilo. */
export const estilo = () => Object.keys(PARTES).reduce((s, p) => s + (ROUPAS[estado.visual[p]]?.estilo ?? 0), 0) + (estado.visual.corte === 'black' || estado.visual.corte === 'curto' ? 0 : 2);
