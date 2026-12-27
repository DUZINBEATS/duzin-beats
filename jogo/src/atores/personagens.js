// Quem tem nome na Vila. Missões chamam pelo id.
export const PERSONAGENS = {
  nando: { nome: 'Nando', tom: 210 },
  cida: {
    nome: 'Dona Cida', tom: 300, x: 24, z: 26.7, yaw: Math.PI,
    v: { pele: '#b97a50', cabelo: '#5a3a2a', corte: 'coque', camisa: '#d8433b', calca: '#6b4f3a', saia: '#6b4f3a', extra: 'avental', corpo: 1.18, esc: 0.95, pe: '#f4f0e6' },
    solta: ['Pão de sal saindo agora, menino!', 'Entrega boa é entrega inteira.', 'Se encontrar buraco novo, me avisa que eu ponho uma cadeira.'],
  },
  lurdes: {
    nome: 'Dona Lurdes', tom: 330, x: 0, z: -178.6, yaw: 0,
    v: { pele: '#7a4a2f', cabelo: '#e9e6e0', corte: 'coque', camisa: '#b28ac0', calca: '#7a3fa0', saia: '#7a3fa0', corpo: 1.1, esc: 0.88, pe: '#e9b13b' },
    solta: ['Oitenta anos e ainda subo esse morro a pé.', 'Senta aí, meu filho. Daqui a gente vê o mar.'],
  },
  zeca: {
    nome: 'Zeca', tom: 170, x: 5.2, z: -164.5, yaw: -Math.PI / 2,
    v: { pele: '#a06a45', cabelo: '#1d1a1f', corte: 'bone', corExtra: '#1d1a1f', camisa: '#f4f4f2', regata: true, calca: '#2b2a30', bermuda: true, pe: '#e0524d', esc: 1.03 },
    solta: ['Tá na correria, Nando?', 'A vila é pequena. A gente se esbarra.'],
  },
  mae: {
    nome: 'Mãe', tom: 290, x: -26, z: 26.7, yaw: Math.PI,
    v: { pele: '#8a5a3b', cabelo: '#2a1d1a', corte: 'longo', camisa: '#3fa79f', calca: '#3b5c8a', esc: 0.96, pe: '#f08cb0' },
    solta: ['Vai com Deus, filho. E de capacete!', 'Tem café na garrafa.', 'A conta de luz tá na geladeira, embaixo do ímã.'],
  },
  neco: {
    nome: 'Neco', tom: 150, x: 38.5, z: 26.7, yaw: Math.PI,
    v: { pele: '#c68a5e', cabelo: '#8a8f96', corte: 'curto', camisa: '#2f5f8a', calca: '#23405c', corpo: 1.12, pe: '#3a3a42' },
    solta: ['Grau é no dedo: segura pra subir, solta pra equilibrar.', 'Passou do ponto, encosta no freio que ela desce.', 'Essa suspensão aí já viu dias melhores.'],
  },
  tiao: {
    nome: 'Tião', tom: 140, x: -105, z: 81.3, yaw: 0,
    v: { pele: '#6b4129', cabelo: '#1d1a1f', corte: 'careca', camisa: '#fbf6ea', calca: '#4a3a30', extra: 'avental', corpo: 1.25 },
    solta: ['Fiado só amanhã. E amanhã eu repito.', 'Domingo tem jogo no campinho. Perde, mas joga.'],
  },
};
