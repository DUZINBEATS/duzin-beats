// O que todo roteiro recebe pronto. O verificador (eslint.config.js) e a prova de unidade usam a mesma lista.
// Os quatro primeiros grupos nascem dentro da página (jogar.mjs); os últimos são funções do Playwright chamadas de lá.
export const DENTRO = ['J', 'espera', 'ate', 'clareou', 'retrato', 'tem', 'W'];
export const DE_FORA = ['foto', 'dedo', 'puxa', 'confere', 'robo'];
export const NOMES = [...DENTRO, ...DE_FORA];
