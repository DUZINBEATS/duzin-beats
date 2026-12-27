// Ajustes finos do jogo num lugar só. Mexa aqui antes de mexer na lógica.
export const CFG = {
  pe: { andar: 2.6, correr: 6.2, pulo: 5.0, raio: 0.34, gravidade: 15 },

  moto: {
    acel: 9.5, freio: 17, vmax: 20, re: 4, vre: 2.2, arrasto: 0.05, rolagem: 1.6,
    entreEixos: 1.28, esterco: 0.62, aLat: 12.5, respDir: 7, raio: 0.42, comprimento: 0.55,
  },
  carro: {
    acel: 7.2, freio: 15, vmax: 23, re: 5, vre: 5, arrasto: 0.05, rolagem: 1.4,
    entreEixos: 2.5, esterco: 0.6, aLat: 10.5, respDir: 5.5, raio: 0.86, comprimento: 1.25,
  },

  // bicicleta: sai da base da moto, mas é a perna que empurra
  bike: {
    acel: 4.4, freio: 11, vmax: 9.8, re: 2, vre: 1.4, arrasto: 0.035, rolagem: 0.6,
    entreEixos: 1.06, esterco: 0.7, aLat: 10, respDir: 8, raio: 0.38, comprimento: 0.5,
  },

  // o que muda de um veículo para outro, por cima da base do tipo dele
  motores: {
    marimbondo: { acel: 11.5, vmax: 24.5 }, caramujo: { acel: 5.4, vmax: 18.5 }, jatoba: { acel: 6.4, vmax: 21, entreEixos: 2.8 }, curio: { acel: 8.2, vmax: 25 },
    capivara: { acel: 8.6, vmax: 26, raio: 0.93, comprimento: 1.35, entreEixos: 2.8 }, tie: { acel: 13, vmax: 33, aLat: 14.5, freio: 20 },
  },

  // Grau: pêndulo invertido. Segurar empina, soltar baixa; passou do limite, cai.
  grau: {
    velMin: 2.2, equilibrio: 0.92, limite: 1.36, gravidade: 9.5, motor: 13.5,
    freio: 15, amortecimento: 2.6, zona: [0.62, 1.14],
  },

  // Carga frágil: quanto cada tranco machuca o que está no baú (em % por unidade).
  carga: { tolerancia: 15, danoTranco: 5.5, danoGrau: 5, danoTombo: 22, danoBatida: 1.6 },

  camera: { fov3: 62, fov1: 78, distPe: 4.4, distMoto: 5.4, distCarro: 7.2 },

  // Resolução dinâmica: baixa a nitidez quando o aparelho não acompanha.
  video: { dprMax: 1.6, dprMin: 0.7, alvoMs: 20, sombra: 2048 },

  distPessoas: 75,

  // Vida: quanto tempo real dura uma hora da vila, e em quantas horas a barriga ronca.
  vida: { segPorHora: 28, horasFome: 15, horasAperto: 14 },

  policia: {
    chama: 25, reforco: 65, // procurado que põe a 1ª e a 2ª viatura na rua
    ve: 38, some: 6, esfria: 1.7, // metros de visão, segundos até perder a pista, quanto baixa por segundo
    vmax: 12.8, correPm: 5.4,
  },
};
