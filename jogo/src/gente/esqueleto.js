// O esqueleto em repouso e o endereço de cada dado de uma pessoa na textura que a placa lê.

const { sin, cos } = Math;

/** Esqueleto de repouso, em metros (o mesmo de ferramentas/gente/molde.py). */
export const SK = {
  quadril: 0.95,
  cintura: 1.06,
  peito: 1.19,
  cabeca: 1.585,
  ombroY: 1.42,
  ombroX: [0.187, 0.17],
  coxaX: 0.095,
  coxa: 0.432,
  canela: 0.443,
  torn: 0.075,
  braco: 0.262,
  ante: 0.262,
  z: -0.01,
};
const ABRE = 0.62;
export const CS = cos(ABRE);
export const SN = sin(ABRE);
export const F = { PELE: 48, CARA: 49, CABELO: 50, TINTA: 51, CIMA: 52, BAIXO: 53, PE: 54, CHAO: 55, IRIS: 56 };
/** A mesma ficha, na parte que só a gente de estúdio usa (ver estudio.js). */
export const G = {
  ROUPA: 60, // blusa, calça, sapato e cabeça: três casas cada (cor 0, cor 1, [folha pequena, folha grande, quanto da grande, força da pele])
  PANO: 72, // cor2 da estampa + camada; cor3 da estampa + brilho do pano
  FACE: 74, // pisca, boca, riso, bravo; triste, olho para o lado, olho para cima, sombra do capuz
  OLHO: 76, // onde fica o centro do olho esquerdo; o direito é o espelho
  DEDOS: 77, // mão esquerda: quatro dedos; polegar, polegar na frente, dedos abertos. Depois a direita
  FORMA: 81, // corpo, quadril, busto, sexo
};
/** Casas da ficha de cada pessoa. */
export const LARG = 82;
/** Quem é cada rosto: ordem do pacote. Os 12 primeiros são homens. */
export const IRIS = [
  '#2a180e',
  '#5a3d1e',
  '#20130c',
  '#33200f',
  '#3a3a34',
  '#2a190f',
  '#1f120b',
  '#1d110b',
  '#3d2814',
  '#24150c',
  '#2d1b10',
  '#4a3418',
  '#2a190f',
  '#4a3318',
  '#3c2917',
  '#4a2c12',
  '#1d110b',
  '#5d4522',
  '#26160d',
  '#5a4a24',
];
export const T = {
  PELE: 0,
  PANO: 1,
  SAPATO: 2,
  COISA: 3,
  ROSTO: 4,
  OLHO: 5,
  CASCA: 6,
  FIO: 7,
  METAL: 8,
  VISOR: 9,
  TELA: 10,
  BOLA: 11,
  BICHO: 12,
};
