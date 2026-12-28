// Quem tem nome na Vila. Missões, celular e balcões chamam pelo id. `v` é a receita do boneco (ver atores/elenco.js).
// tom = altura da voz sintetizada | onde: ponto do mapa onde passa o dia | gosta: presentes e lugares que somam em dobro.
import { CASA } from '../mundo/casa.js';
import { W } from '../mundo/medida.js';

const cima = (peca, cor, o) => ({ peca, cor, ...o }), jeans = (cor) => ({ peca: 'jeans', cor }), it = (peca, cor, o) => ({ peca, cor, ...o });
/** O protagonista. O nome mora só aqui: a mãe chama pelo nome, os cria chamam pelo vulgo. */
export const EU = { nome: 'Ícaro', vulgo: 'Asa' };
export const PERSONAGENS = {
  caique: { nome: EU.nome, tom: 200 }, // o id ficou o antigo para não quebrar progresso salvo; o nome vem de EU
  mae: {
    nome: 'Dona Marlene', curto: 'Mãe', quem: 'Sua mãe. Faz faxina no bairro rico e nunca pediu nada pra ninguém.', tom: 290, x: CASA.mae.x, z: CASA.mae.z, yaw: CASA.mae.yaw,
    v: { rosto: 'mae', pele: '#9a6c4e', cabelo: '#1c1412', corte: 'rabo', corpo: 0.45, cima: cima('blusa', '#7c8f86'), baixo: jeans('#46586e'), pe: { peca: 'chinelo', cor: '#8c3b52', cor2: '#e6ded0' } },
    solta: ['Vai com Deus, filho.', 'Tem café na garrafa.', 'A conta de luz tá na geladeira, embaixo do ímã.', 'Seu pai ia gostar de te ver assim.'],
  },
  cida: {
    nome: 'Dona Cida', quem: 'Dona da padaria. Conhece todo mundo pelo pão que compra.', tom: 300, ...W(21, 30.75), yaw: Math.PI,
    v: { rosto: 'cida', pele: '#b58865', cabelo: '#4a2c1c', corte: 'coque', corpo: 0.85, esc: 0.9, cima: cima('blusa', '#e8e2d4'), baixo: jeans('#39434f'), pe: { peca: 'tenis', cor: '#d8d4ca', cor2: '#cfcabf' }, mais: [it('avental', '#8f2b2b', { pano: 'avental', cor2: '#f3e8d2' })] },
    solta: ['Pão de sal saindo agora, menino!', 'Entrega boa é entrega inteira.', 'Se encontrar buraco novo, me avisa que eu ponho uma cadeira.'],
  },
  lurdes: {
    nome: 'Dona Lurdes', quem: 'Oitenta anos de morro. Rezadeira, benzedeira e fofoqueira de respeito.', tom: 330, ...W(0, -178.6), yaw: 0,
    v: { rosto: 'lurdes', pele: '#a47a5c', cabelo: '#c9c4bb', corte: 'coque', corpo: 0.4, esc: 0.85, cima: cima('blusa', '#8a7296', { pano: 'floral', cor2: '#c7b7cf', cor3: '#d9b9a6', met: -1 }), baixo: { peca: 'saiaLonga', cor: '#4d3b52' }, pe: { peca: 'sapato', cor: '#3a2a24' } },
    solta: ['Oitenta anos e ainda subo esse morro a pé.', 'Senta aí, meu filho. Daqui a gente vê o mar.'],
  },
  zeca: {
    nome: 'Zeca', quem: 'Amigo de infância. Dinheiro no bolso, corrente no pescoço e pressa demais.', tom: 170, ...W(3.3, -163.4), yaw: -Math.PI / 2, lado: 'errada', gosta: ['cerveja', 'baile', 'rolê'],
    v: { rosto: 'zeca', pele: '#b58a68', cabelo: '#2a1a12', corte: 'navalhado', tinta: '#a98a55', corpo: -0.15, esc: 1.02, cima: cima('polo', '#17171a', { pano: 'patraoZiper', cor2: '#e8e4da', met: -1 }), baixo: { peca: 'bermuda', cor: '#1a1c22', pano: 'tactel', cor2: '#b9b4a8' }, pe: { peca: 'mola', cor: '#b9bdc4', cor2: '#1a1b20', cor3: '#a5181e' }, mais: [it('corrente', '#d9a13a', { asp: 0.2 }), it('relogio', '#d2a043', { cor2: '#d2a043', cor3: '#111', asp: 0.2 }), it('lupa', '#b9bec6', { cor2: '#8a8f98', cor3: '#3f86c9' })] },
    solta: [`E aí, ${EU.vulgo}! Tá na correria de pobre ainda?`, 'A vila é pequena. A gente se esbarra.', 'Fala que é nóis, pô.'],
  },
  ruan: {
    nome: 'Ruan', quem: 'Amigo de verdade. Meia do União, ajudante de pedreiro e o cara que te busca de madrugada.', tom: 185, ...W(27, -14), yaw: Math.PI / 2, lado: 'honesta', gosta: ['futebol', 'açaí', 'churrasco'],
    v: { rosto: 'cria1', pele: '#5f3f2e', cabelo: '#0f0c0b', corte: 'trancas', corpo: -0.1, esc: 1.03, cima: cima('camiseta', '#1d4a96', { pano: 'uniao', cor2: '#f1ede2', cor3: '#f2b632' }), baixo: { peca: 'bermuda', cor: '#23262d' }, pe: { peca: 'tenis', cor: '#c4bfb4', cor2: '#8a867c', cor3: '#6d6a62' } },
    solta: ['Domingo tem jogo, hein. Falta um na zaga.', 'Tô rebocando a casa da dona Lurdes. Se quiser um dia de serviço, fala.', 'Pode chamar que eu vou.'],
  },
  neco: {
    nome: 'Neco', quem: 'Mecânico. Conserta tudo, menos o próprio rádio.', tom: 150, ...W(39.8, 30.1), yaw: Math.PI, lado: 'honesta', gosta: ['cerveja', 'café', 'futebol'],
    v: { rosto: 'neco', pele: '#6e4a35', cabelo: '#141010', corte: 'raspado', corpo: 0.5, cima: cima('camiseta', '#2c3640', { pano: 'oficina', cor2: '#c98a2b', met: -1 }), baixo: jeans('#2c3440'), pe: { peca: 'tenis', cor: '#25272b', cor2: '#3a3c40', cor3: '#1b1c1f' } },
    solta: ['Grau é no dedo: segura pra subir, solta pra equilibrar.', 'Passou do ponto, encosta no freio que ela desce.', 'Essa suspensão aí já viu dias melhores.'],
  },
  tiao: {
    nome: 'Tião', quem: 'Dono do bar. Sabe de tudo e não viu nada.', tom: 140, ...W(-105, 77.25), yaw: 0, gosta: ['dominó', 'samba'],
    v: { rosto: 'tiao', pele: '#a5775a', cabelo: '#4a423c', corte: 'calvo', corpo: 1.15, cima: cima('botao', '#c9c2b2', { pano: 'xadrez', cor2: '#6f7f8d', cor3: '#8c5a3a', met: -1 }), baixo: { peca: 'bermuda', cor: '#4b4a44' }, pe: { peca: 'chinelo', cor: '#23262b', cor2: '#3a3d43' } },
    solta: ['Fiado só amanhã. E amanhã eu repito.', 'Domingo tem jogo no campinho. Perde, mas joga.'],
  },
  bira: {
    nome: 'Tio Bira', quem: 'Tocou com seu pai trinta anos. Guarda o cavaquinho dele.', tom: 145, ...W(-99.6, 82.5), yaw: 0, lado: 'honesta', gosta: ['samba', 'café', 'dominó'],
    v: { rosto: 'bira', pele: '#523626', cabelo: '#8f8a84', corte: 'curto', corpo: 0.35, cima: cima('botao', '#e9e4d8', { pano: 'sambista', cor2: '#a32028', met: -1 }), baixo: { peca: 'alfaiate', cor: '#e2dccd' }, pe: { peca: 'sapato', cor: '#efe9dc', cor2: '#1a1412', asp: 0.3 }, mais: [it('chapeu', '#e6dcc4', { cor2: '#1a1a1c' })] },
    solta: ['Samba não é barulho, menino. É silêncio bem arrumado.', 'Seu pai errava a letra e acertava a gente.'],
  },
  luana: {
    nome: 'Luana', quem: '23 anos. Trabalha no Açaí do Sol de dia e faz enfermagem à noite.', tom: 280, ...W(-42, 77.25), yaw: 0, lado: 'honesta', gosta: ['flor', 'açaí', 'orla', 'cinema'],
    v: { rosto: 'luana', pele: '#a87a5a', cabelo: '#1a100c', corte: 'longo', tinta: '#4b2c18', cima: cima('cropped', '#e2ddd2'), baixo: jeans('#3f536b'), pe: { peca: 'tenis', cor: '#e9e6df', cor2: '#dedad0', cor3: '#c4b7b0' }, mais: [it('correntinha', '#d9a13a', { asp: 0.25 })] },
    solta: ['Açaí com tudo? Coragem.', 'Tô com prova de anatomia amanhã. Me pergunta um osso.'],
  },
  lobo: {
    nome: 'Seu Lobo', quem: 'Chefe do Galpão 7. Fala baixo porque nunca precisou gritar.', tom: 120, ...W(-246.6, 13.3), yaw: 0, lado: 'errada', gosta: ['silêncio', 'uísque'],
    v: { rosto: 'lobo', pele: '#c39a7c', cabelo: '#3d3835', corte: 'curto', corpo: 0.4, esc: 1.03, cima: cima('terno', '#23252b', { cor2: '#1b1b1e', cor3: '#6b1d22' }), baixo: { peca: 'alfaiate', cor: '#23252b' }, pe: { peca: 'sapato', cor: '#17100c', asp: 0.25 }, mais: [it('relogio', '#d2a043', { cor2: '#d2a043', cor3: '#0c0c0e', asp: 0.2 })] },
    solta: ['Fecha a porta.', 'Dívida não vence, menino. Dívida espera.'],
  },
  jonas: {
    nome: 'Seu Jonas', quem: 'Mora embaixo do viaduto. Já teve oficina, casa e sobrenome.', tom: 135, ...W(-230.2, 43.4), yaw: 0.3, lado: 'honesta', gosta: ['comida', 'conversa'],
    v: { rosto: 'jonas', pele: '#7d5a45', cabelo: '#8d867c', corte: 'cheio', corpo: -0.25, cima: cima('moletom', '#4f4a40', { cor2: '#3a372f' }), baixo: { peca: 'alfaiate', cor: '#3d3a33' }, pe: { peca: 'chinelo', cor: '#4a4238', cor2: '#5b5347' } },
    solta: ['Cuidado com o que é fácil, rapaz. Eu fui pelo fácil.', 'Quem dorme na rua aprende a ouvir.'],
  },
  pastora: {
    nome: 'Irmã Neide', quem: 'Cuida da capela. Abre a porta antes de você bater.', tom: 285, ...W(71, 40), yaw: Math.PI, lado: 'honesta', gosta: ['café', 'conversa'],
    v: { rosto: 'irma', pele: '#8a5f47', cabelo: '#2b221e', corte: 'coque', corpo: 0.4, esc: 0.91, cima: cima('blusa', '#dcd6ca'), baixo: { peca: 'saiaLonga', cor: '#33455c', pano: 'jeans' }, pe: { peca: 'sapato', cor: '#2a1e18' }, mais: [it('biblia', '#1c1714', { cor2: '#d8cfb8', cor3: '#c9a14a' })] },
    solta: ['A porta tá aberta, meu filho. Sempre esteve.', 'Paz do Senhor.'],
  },
  safira: {
    nome: 'Safira', quem: '29 anos. Trabalha na noite, estuda de manhã e não abaixa a cabeça pra ninguém.', tom: 265, ...W(205, 96), yaw: Math.PI, gosta: ['lounge', 'conversa'],
    v: { rosto: 'safira', pele: '#a87d60', cabelo: '#140d0b', corte: 'longo', cima: cima('vestido', '#5b1220', { asp: 0.4 }), pe: { peca: 'sapato', cor: '#120d0d', asp: 0.2 }, mais: [it('correntinha', '#d9a13a', { asp: 0.2 })] },
    solta: ['Aqui todo mundo mente o nome. O meu você sabe.', 'Informação custa. Respeito é de graça.'],
  },
  dalva: {
    nome: 'Doutora Dalva', quem: 'Delegada. Prende sem gritar e escuta antes de prender.', tom: 260, ...W(-191, 9.25), yaw: 0,
    v: { rosto: 'moca1', pele: '#5c3d2d', cabelo: '#0f0b0a', corte: 'coque', cima: cima('blusa', '#22262e'), baixo: { peca: 'jeans', cor: '#1d2027' }, pe: { peca: 'sapato', cor: '#15110f' } },
    solta: ['Eu lembro de rosto, rapaz.'],
  },
};
