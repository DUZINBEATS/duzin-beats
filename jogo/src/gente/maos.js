// O que a mão faz: quanto cada dedo dobra. 1 = fechado na palma.
// [indicador, médio, anelar, mínimo, polegar, polegar na frente da palma, dedos abertos]
export const MAO = {
  solta: [0.2, 0.27, 0.34, 0.4, 0.22, 0, 0.02],
  aberta: [0.02, 0.02, 0.04, 0.06, 0.05, -0.2, 0.1],
  punho: [1, 1, 1, 1, 0.8, 0.5, 0],
  manopla: [0.74, 0.8, 0.82, 0.84, 0.55, 0.35, 0.01],
  freio: [0.34, 0.4, 0.82, 0.84, 0.55, 0.35, 0.02], // dois dedos esticados na alavanca
  aperta: [0.56, 0.62, 0.84, 0.86, 0.55, 0.35, 0.02], // e puxando
  volante: [0.72, 0.76, 0.78, 0.8, 0.35, 0.1, 0.02],
  celular: [0.42, 0.5, 0.55, 0.62, 0.25, 0.3, 0.03],
  copo: [0.55, 0.58, 0.6, 0.62, 0.4, 0.45, 0.03],
  joinha: [1, 1, 1, 1, 0, -0.35, 0],
  aponta: [0.03, 0.95, 1, 1, 0.7, 0.4, 0],
};
const N = 7;
/** Leva os dedos de alguém até o alvo sem estalo. mao guarda os 14 números de agora (esquerda e direita). */
export function mexe(mao, e, d, dt) {
  const k = 1 - Math.exp(-dt * 14);
  for (let i = 0; i < N; i++) {
    mao[i] += (e[i] - mao[i]) * k;
    mao[N + i] += (d[i] - mao[N + i]) * k;
  }
}
/** Escreve as duas mãos na ficha. */
export function escreve(mao, D, o) {
  for (let q = 0; q < 2; q++) for (let i = 0; i < N; i++) D[o + q * 8 + i] = mao[q * N + i];
}
