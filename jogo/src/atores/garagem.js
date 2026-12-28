// Todo veículo que existe na Vila: nome, preço e jeito de andar. Marcas e modelos são inventados.
// malha = peça da Frota. fisica = o que muda da base do tipo (config.js). preco em centavos.
// tracao: 'd' dianteira, 't' traseira, '4' nas quatro. marchas = até que fração da velocidade máxima cada uma vai.
const M5 = [0.24, 0.42, 0.62, 0.82, 1], M6 = [0.22, 0.38, 0.54, 0.7, 0.86, 1];
const carro = (nome, artigo, malha, o) => ({ tipo: 'carro', nome, artigo, malha, cor: '#b9b6ae', visual: { aro: '#a9adb2', sujo: 0.22, ...o.visual }, ...o, fisica: { marchas: M5, ...o.fisica } });
const moto = (nome, artigo, malha, o) => ({ tipo: 'moto', nome, artigo, malha, eixoT: [0, 0.3156, -0.661], piloto: { y: -0.075, z: -0.4 }, guidao: { x: 0.25, y: 1.092, z: 0.178 }, pedal: { y: 0.33, z: -0.12 }, garupa: { y: 0.02, z: -0.74 }, ...o, visual: { aro: '#1b1c1e', sujo: 0.25, ...o.visual }, fisica: { marchas: M5, ...o.fisica } });

export const MODELOS = {
  magrela: {
    tipo: 'bike', nome: 'Magrela', artigo: 'a', malha: 'magrela', cor: '#1f5f8c', visual: { aro: '#9ea2a6', sujo: 0.45, cor2: '#d9d4c8' }, preco: 0, eixoT: [0, 0.33, -0.53], piloto: { y: -0.02, z: -0.31 }, guidao: { x: 0.25, y: 1.06, z: 0.295 },
    nota: 'Era do seu pai. O freio é meio opinião.', fisica: {},
  },
  // motos
  ligeira125: moto('Ligeira 125', 'a', 'ligeira160', { cor: '#1d2f55', visual: { kit: 'nenhum', sujo: 0.7, aro: '#6d7074' }, preco: 280000, nota: 'Usada, duas donas, uma queda. Pega no tranco e bebe pouco.', fisica: { acel: 5.6, vmax: 24, gasta: 0.0008 } }),
  ligeira: moto('Ligeira 160', 'a', 'ligeira160', { cor: '#a50d0c', visual: { kit: 'ligeira' }, preco: 890000, nota: 'A moto do Brasil que acorda cedo. Sobe morro, passa em beco e aceita desaforo.', fisica: { acel: 7, vmax: 28.5, gasta: 0.0009 } }),
  quebrada: moto('Ligeira 160 Quebrada', 'a', 'ligeira160', { cor: '#101114', visual: { kit: 'quebrada', aro: '#c9a227' }, preco: 1290000, nota: 'Kit de adesivo, roda dourada e barulho de vizinho reclamando.', fisica: { acel: 7.8, vmax: 30.5, gasta: 0.001 } }),
  // carros
  tatu: carro('Tatu 1.0', 'o', 'tatu', { cor: '#c9c5bb', visual: { sujo: 0.5, aro: '#3a3b3d' }, preco: 1190000, nota: 'Mil cilindradas de teimosia. Com escada em cima, vira firma.', fisica: { acel: 4.8, vmax: 27, tracao: 'd', bitola: 0.655, entreEixos: 2.36, R: 0.283, comprimento: 1.15, raio: 0.78 } }),
  drible: carro('Drible GT', 'o', 'drible', { cor: '#8c1a1f', visual: { aro: '#c9ccd0' }, preco: 2490000, nota: 'Quadrado, baixo e barulhento. O carro que seu tio jura que vendeu errado.', fisica: { acel: 6.6, vmax: 34, tracao: 'd', bitola: 0.675, entreEixos: 2.36, R: 0.288, comprimento: 1.2, raio: 0.8, mola: 11.5 } }),
  chalana: carro('Chalana 1.6', 'a', 'chalana', { cor: '#20497a', visual: {}, preco: 3190000, nota: 'Caçamba para bico de dia e paredão de som de noite.', fisica: { acel: 6.4, vmax: 29, tracao: 'd', bitola: 0.675, entreEixos: 2.6, R: 0.3, comprimento: 1.32, raio: 0.8 } }),
  curio: carro('Curió', 'o', 'curio', { cor: '#d8d8d6', visual: {}, preco: 5490000, nota: 'Porta-malas de família, prestação de família.', fisica: { acel: 7, vmax: 32, tracao: 'd', bitola: 0.7, entreEixos: 2.54, R: 0.3, comprimento: 1.3, raio: 0.84 } }),
  guara: carro('Guará 4x4', 'o', 'guara', { cor: '#2b3a32', visual: {}, olhoY: 1.42, preco: 16900000, nota: 'Alto, pesado e com medo de lama desde a loja.', fisica: { acel: 7.6, vmax: 34, tracao: '4', cg: 0.66, bitola: 0.78, entreEixos: 2.8, R: 0.375, comprimento: 1.4, raio: 0.92, rola: 0.0062, mola: 8, marchas: M6 } }),
  tie: carro('Tiê RS', 'o', 'tie', { cor: '#b3121a', olhoY: 0.98, visual: { aro: '#1c1d20' }, preco: 58000000, nota: 'Vermelho de fábrica. Não passa em lombada e não pede desculpa.', fisica: { acel: 13, vmax: 47, freio: 21, tracao: 't', aderencia: 2.0, cg: 0.42, bitola: 0.8, entreEixos: 2.6, R: 0.335, comprimento: 1.35, raio: 0.94, mola: 14, rola: 0.0022, vira: [5.2, 3.4], marchas: M6 } }),
  beijaflor: carro('Beija-Flor H8', 'o', 'beijaflor', { cor: '#e7e9ec', olhoY: 1.0, visual: { cor2: '#1b2f55', aro: '#26282c' }, preco: 98000000, nota: 'Híbrido, portas que sobem e silêncio de quem já chegou.', fisica: { acel: 13.6, vmax: 46, freio: 21, tracao: '4', aderencia: 2.05, cg: 0.4, bitola: 0.81, entreEixos: 2.8, R: 0.35, comprimento: 1.4, raio: 0.95, mola: 13.5, rola: 0.0022, vira: [5.2, 3.4], marchas: M6 } }),
  onibus: carro('Lotação 402', 'o', 'onibus', { cor: '#e4dfd2', visual: { cor2: '#1f6f9c', sujo: 0.5 }, nota: 'Atrasado desde a inauguração.', fisica: { acel: 3.2, vmax: 18, tracao: 't', bitola: 1.05, entreEixos: 5.5, R: 0.48, comprimento: 3.6, raio: 1.25, inercia: 9 } }),
  // serviço
  viatura: carro('viatura', 'a', 'curio', { cor: '#e9e8e4', visual: { kit: 'policia', aro: '#2b2d31' }, extras: ['giroflex'], fisica: { acel: 9.6, vmax: 36, tracao: 'd', bitola: 0.7, entreEixos: 2.54, R: 0.3, comprimento: 1.3, raio: 0.84, aderencia: 1.75 } }),
  taxi: carro('táxi', 'o', 'curio', { cor: '#e8b50e', visual: { aro: '#8a8d91' }, extras: ['letreiro'], fisica: { acel: 7, vmax: 32, tracao: 'd', bitola: 0.7, entreEixos: 2.54, R: 0.3, comprimento: 1.3, raio: 0.84 } }),
  tatuFirma: carro('Tatu da firma', 'o', 'tatu', { cor: '#e8e6e0', visual: { sujo: 0.6, aro: '#3a3b3d' }, extras: ['escada'], fisica: { acel: 4.8, vmax: 27, tracao: 'd', bitola: 0.655, entreEixos: 2.36, R: 0.283, comprimento: 1.15, raio: 0.78 } }),
  chalanaSom: carro('Chalana do paredão', 'a', 'chalana', { cor: '#17181b', visual: { aro: '#c9ccd0' }, extras: ['som'], fisica: { acel: 6.4, vmax: 29, tracao: 'd', bitola: 0.675, entreEixos: 2.6, R: 0.3, comprimento: 1.32, raio: 0.8 } }),
};
/** Na água. assento = onde o corpo vai (na mesma medida do piloto da moto); leme = banco e volante de quem dirige sentado. */
MODELOS.jet = { tipo: 'barco', jet: true, nome: 'jet Lambari', artigo: 'o', malha: 'lambari', cor: '#e8541e', visual: { cor2: '#17191d' }, preco: 6900000, piloto: { y: -0.2, z: -0.34 }, tronco: 0.2, guidao: { x: 0.29, y: 0.98, z: 0.165 }, pedal: { y: 0.15, z: -0.2 }, abre: 0.34, garupa: { y: -0.13, z: -0.82 }, olho: [0, 1.42, -0.3], nota: 'Dois lugares, nenhum juízo. Bebe mais que o cunhado.', fisica: {} };
MODELOS.lancha = { tipo: 'barco', nome: 'lancha Tucunaré', artigo: 'a', malha: 'tucunare', cor: '#1d4f7c', visual: { cor2: '#f1efe9' }, preco: 24900000, leme: { x: -0.46, y: -0.315, z: -0.03, volante: [0.93, 0.66], pe: [0.21, 0.55] }, olho: [-0.46, 1.36, 0.02], bancos: [[0.46, -0.315, -0.03], [-0.5, -0.34, -2.02], [0, -0.34, -2.02], [0.5, -0.34, -2.02]], nota: 'Sofá, toldo e solário. O churrasco é por sua conta.', fisica: { acel: 4, freio: 3, vmax: 14.5, corta: 1.7, gira: 0.78, responde: 1.9, gruda: 1.7, deita: 0.2, sobe: 0.2, plana: 7, bico: 0.12, mergulho: 0.009, mola: 4.4, fundo: 0.32, calado: 0.75, raio: 1.05, comprimento: 2.5, inercia: 5.5, gasta: 0.002 } };
/** Velocidade que ele alcança de verdade na avenida (o vento come o resto), arredondada de 5 em 5 km/h. */
export const kmh = (M) => Math.round(((M.fisica.vmax ?? 9) * 3.6 * 0.94) / 5) * 5;
/** Como os modelos do cenário (mundo/pecas.js: vaga) viram veículo de verdade. */
export const VAGA = { hatch: ['tatu', 'drible'], seda: ['curio'], picape: ['chalana'], suv: ['guara'], esportivo: ['tie', 'beijaflor'], moto: ['ligeira', 'ligeira125'], viatura: ['viatura'], tie: ['tie'], van: ['tatuFirma'] };
