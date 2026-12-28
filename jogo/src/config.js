// Ajustes finos do jogo num lugar só. Mexa aqui antes de mexer na lógica.
export const CFG = {
  // velocidades em m/s; sobe e escala: altura de muro que ele passa cansado e descansado; boia: quanto do corpo fica dentro d'água
  pe: { andar: 1.6, trotar: 3.3, correr: 5.7, pulo: 4.7, raio: 0.3, gravidade: 15, sobe: 1.45, escala: 2.35, agarra: 1.9, nada: 1.35, nadaForte: 2.3, boia: 1.42 },

  // Unidades: metros, segundos, radianos. acel e freio em m/s². aderencia = quantos g o pneu segura de lado.
  // duro = quão depressa o pneu pega; ajuda = quanto o jogo contra-esterça por você; mola = velocidade da suspensão.
  // vira = quanto o guidão anda por segundo, devagar e no talo; volta = quanto ele volta sozinho.
  // curva = quantos g ela aceita na curva; deita = quanto do ângulo de verdade aparece, devagar e na velocidade vDeita.
  moto: {
    acel: 9.2, freio: 13, vmax: 25, re: 3.2, vre: 1.9, arrasto: 0.02, rolagem: 1.5, entreEixos: 1.322, R: 0.3156,
    esterco: 0.76, vGuidao: 7, vira: [3.4, 2.3], volta: 4.6, curva: 1.12, aderencia: 1.36, deita: [0.28, 0.82], vDeita: 22, agil: 8.5, mola: 13, amort: 0.5, mergulho: 0.0042, raio: 0.38, comprimento: 0.62,
  },
  carro: {
    acel: 7, freio: 17, vmax: 30, re: 5.5, vre: 7, arrasto: 0.018, motorFreia: 1.7, entreEixos: 2.5, bitola: 0.68, R: 0.3, peso: 0.45, cg: 0.5, inercia: 1.5,
    aderencia: 1.72, duro: 8.5, traseira: 1.05, tracao: 'd', esterco: 0.6, estercoV: 0.17, vira: [4.4, 2.8], volta: 6.5, ajuda: 0.6, solta: 0.17,
    mola: 10, amort: 0.4, mergulho: 0.0056, rola: 0.0046, raio: 0.82, comprimento: 1.25,
  },
  // bicicleta: é a perna que empurra
  bike: {
    acel: 4.6, freio: 8.5, vmax: 9.6, re: 1.8, vre: 1.3, arrasto: 0.03, rolagem: 0.55, entreEixos: 1.06, R: 0.33,
    esterco: 0.92, vGuidao: 6, vira: [3.8, 2.9], volta: 5.2, curva: 0.62, aderencia: 1.12, deita: [0.3, 0.66], vDeita: 9, agil: 9.5, mola: 15, amort: 0.6, mergulho: 0.002, raio: 0.34, comprimento: 0.52,
  },

  // barco: calado = fundura que ele pede; plana = velocidade em que sobe na água; gruda = quanto o casco segura de lado; corta = quanto perde sem gás
  barco: {
    acel: 6.4, freio: 4.6, vmax: 19.5, re: 1.7, vre: 2.4, arrasto: 0.05, corta: 2.6, entreEixos: 2, R: 0.3, vira: [3.6, 2.8], volta: 5, gira: 1.3, responde: 3.6, gruda: 2.3, escorrega: 0.78,
    deita: 0.36, sobe: 0.14, plana: 6.5, bico: 0.15, mergulho: 0.011, mola: 7, fundo: 0.2, calado: 0.5, raio: 0.6, comprimento: 1.2, inercia: 1.1, gasta: 0.0012, marchas: [1],
  },

  // Grau: pêndulo invertido. O botão levanta, o acelerador segura no alto, soltar o gás baixa, o freio derruba a frente
  // na hora; segurou o botão demais, passa do ponto e cai. Perto do equilíbrio ela fica calma: é onde se segura o grau.
  // rl = o contrário: freio da frente segurado levanta a traseira; demais, capota por cima.
  grau: {
    velMin: 2.2, equilibrio: 0.92, limite: 1.36, gravidade: 9.5, motor: 17, alcance: 0.9, segura: 0.34, gas: 1.05, corta: 1.9,
    folga: 0.34, calma: 0.86, freio: 15, amortecimento: 2.4, firme: 3.4, zona: [0.62, 1.14], raspa: 1.17,
    rl: { velMin: 4.5, equilibrio: 0.86, limite: 1.18, motor: 15, freio: 5.6, zona: [0.4, 0.95] },
  },

  // Carga frágil: quanto cada tranco machuca o que está no baú (em % por unidade).
  carga: { tolerancia: 15, danoTranco: 5.5, danoGrau: 5, danoTombo: 22, danoBatida: 1.6 },

  camera: { fov3: 58, fov1: 76, distDentro: 2.2 }, // as distâncias de cada vista estão em camera.js

  // Vida: quanto tempo real dura uma hora da vila, e em quantas horas a barriga ronca.
  vida: { segPorHora: 60, horasFome: 40, horasAperto: 28 }, // um dia = 24 minutos; barriga cheia dura 40 minutos de jogo

  policia: {
    chama: 25, reforco: 65, // procurado que põe a 1ª e a 2ª viatura na rua
    ve: 38, some: 6, esfria: 1.7, // metros de visão, segundos até perder a pista, quanto baixa por segundo
    vmax: 12.8, correPm: 4.9,
  },
};
