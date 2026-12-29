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
  OLHO: 76, // onde fica o centro do olho esquerdo (o direito é o espelho) e a cor da máscara, 0 para nenhuma
  DEDOS: 77, // mão esquerda: quatro dedos; polegar, polegar na frente, dedos abertos. Depois a direita
  FORMA: 81, // corpo, quadril, busto, sexo
};
/** Casas da ficha de cada pessoa. */
export const LARG = 82;
/** Tipos de material das peças do Ícaro e dos acessórios (13 a 16 são da cabeça dele: `H` em heroi.js). */
export const T = {
  PELE: 0,
  PANO: 1,
  SAPATO: 2,
  COISA: 3,
  OLHO: 5,
  METAL: 8,
  VISOR: 9,
  TELA: 10,
  BOLA: 11,
  BICHO: 12,
};
