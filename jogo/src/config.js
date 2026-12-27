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
};
