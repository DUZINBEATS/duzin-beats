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
  // ---- quem vende (balcão em vida/lojas.js)
  regua: {
    nome: 'Régua', quem: 'Barbeiro, técnico de futebol e psicólogo sem diploma.', tom: 160, ...W(-44.45, 30.35), yaw: Math.PI, lado: 'honesta', das: 8, ate: 20, gosta: ['futebol', 'fofoca'],
    v: { rosto: 'moreno', pele: '#7a5140', cabelo: '#120d0b', corte: 'navalhado', tinta: '#a98a55', corpo: 0.25, cima: cima('camiseta', '#17181c'), baixo: jeans('#2c3542'), pe: { peca: 'tenis', cor: '#d8d4ca', cor2: '#b9b5aa' }, mais: [it('avental', '#26252c', { cor2: '#c9a227' }), it('relogio', '#bfc4cb', { cor2: '#bfc4cb', cor3: '#0d1b2e', asp: 0.22 })] },
    solta: ['Só o pezinho? Pezinho leva duas horas, que eu converso.', 'Eu escalava esse time aí com o olho fechado. Melhor: eu escalava ele fora.', 'Cabelo cresce. O meu preço também.'],
  },
  kelly: {
    nome: 'Kelly da Moda', curto: 'Kelly', quem: 'Vende na Garagem da Moda. Nunca viu uma roupa que não ficasse perfeita.', tom: 285, ...W(99.75, 9.38), yaw: 0, lado: 'honesta', das: 9, ate: 20, gosta: ['novela', 'açaí'],
    v: { rosto: 'moca2', pele: '#8d654a', cabelo: '#140e0c', corte: 'rabo', tinta: '#7a3324', corpo: 0.2, cima: cima('blusa', '#c2457e'), baixo: jeans('#1b1c20'), pe: { peca: 'tenis', cor: '#e9e6df', cor2: '#dedad0' }, mais: [it('correntinha', '#d9a13a', { asp: 0.25 })] },
    solta: ['Ficou perfeito! Você nem provou ainda, mas ficou.', 'Tá me vendo com cara de quem mente? Então. Perfeito.', 'Quem não compra hoje paga mais caro amanhã. Eu que ponho a etiqueta.'],
  },
  wanderley: {
    nome: 'Wanderley', quem: 'Recebe na porta da Garça Fina. Olha primeiro o seu pé, depois você.', tom: 155, ...W(200.6, 13.0), yaw: 0, das: 10, ate: 21, gosta: ['silêncio', 'linho'],
    v: { rosto: 'senhor', pele: '#c39a7c', cabelo: '#2a2320', corte: 'entradas', corpo: 0.05, esc: 1.01, cima: cima('terno', '#26252c', { cor2: '#e9e6de', cor3: '#c9a96a' }), baixo: { peca: 'alfaiate', cor: '#26252c' }, pe: { peca: 'sapato', cor: '#0f0d0c', asp: 0.22 } },
    solta: ['Bom dia. A entrega é pelos fundos.', 'Aqui nós não temos preço. Temos investimento.', 'Esse chinelo… é de alguma coleção?'],
  },
  juarez: {
    nome: 'Seu Juarez', quem: 'Vendedor da Tiê Motors. Financia até sonho, com vinte por cento de entrada.', tom: 150, ...W(174.1, 9.1), yaw: 0.25, das: 9, ate: 18, gosta: ['café', 'comissão'],
    v: { rosto: 'norte', pele: '#a5775a', cabelo: '#57504a', corte: 'curto', corpo: 0.95, esc: 0.97, cima: cima('camisa', '#d9a9a0', { pano: 'social' }), baixo: { peca: 'alfaiate', cor: '#2a2c36' }, pe: { peca: 'sapato', cor: '#2e1a10', asp: 0.28 }, mais: [it('relogio', '#d2a043', { cor2: '#d2a043', cor3: '#0c0c0e', asp: 0.2 })] },
    solta: ['Esse aqui eu estava guardando pro senhor. Eu guardo pra todos, mas o senhor veio.', 'Pode olhar à vontade. Com os olhos.', 'Zero na cidade, quinze na estrada… de quilômetro por litro eu não falo.'],
  },
  promocao: {
    nome: 'Promoção', quem: 'Camelô. O preço dele só dura até a esquina.', tom: 190, x: -5.8, z: 0.55, yaw: Math.PI / 2, lado: 'honesta', das: 6, ate: 17, gosta: ['pastel', 'pechincha'],
    v: { rosto: 'cria2', pele: '#6e4a35', cabelo: '#120d0b', corte: 'curto', corpo: 0.3, cima: cima('camiseta', '#22262b', { met: -1, pano: 'vila', cor2: '#e8e2d2', cor3: '#f0b429' }), baixo: { peca: 'bermuda', cor: '#4b4a44' }, pe: { peca: 'chinelo', cor: '#23262b', cor2: '#3a3d43' }, mais: [it('bone', '#1d4a96', { pano: 'boneU', cor2: '#f2ede0' }), it('bolsa', '#1a1b1f', { cor2: '#8f949c' })] },
    solta: ['Era cinquenta, hoje é quarenta e nove e noventa, e só porque é você!', 'Original! Original de mim mesmo.', 'Se a fiscalização passar, a gente nunca se viu.'],
  },
  // ---- gente da represa (posição já no mapa do mundo)
  divino: {
    nome: 'Divino da Lancha', curto: 'Divino', quem: 'Barqueiro. Conhece cada pedra da represa. As que não conhece, inventa.', tom: 135, x: 530.4, z: -10.25, yaw: 0, lado: 'honesta', gosta: ['café', 'pescaria', 'conversa'],
    v: { rosto: 'senhor', pele: '#9c6c4e', cabelo: '#b9b3aa', corte: 'curto', corpo: 0.55, esc: 0.97, cima: cima('botao', '#e9e4d8', { pano: 'listrada', cor2: '#2f6fa8', met: -1 }), baixo: { peca: 'bermuda', cor: '#c4b697' }, pe: { peca: 'chinelo', cor: '#2b4a78', cor2: '#e9e6dc' }, mais: [it('chapeu', '#d8c9a4', { cor2: '#1d3a5a' })] },
    solta: ['Cê veio de moto ou de coragem, uai?', 'Aquela pedra ali tem quinhentos milhão de ano. E três, que eu contei faz três ano.', 'Vento sul, peixe azul. Num sei o que quer dizer, mas meu pai falava.', 'Lancha é igual casamento: bonita de fora, e quem paga a gasolina é ocê.'],
  },
  keila: {
    nome: 'Keila', quem: 'Aluga jet. Campeã regional três vezes, e faz questão de contar as três.', tom: 270, x: 535.2, z: -10.25, yaw: 0, gosta: ['corrida', 'açaí'],
    v: { rosto: 'moca1', pele: '#6d4a36', cabelo: '#120d0b', corte: 'tranca', corpo: 0.05, cima: cima('cropped', '#e8541e'), baixo: { peca: 'short', cor: '#1b1c20' }, pe: { peca: 'tenis', cor: '#e9e6df', cor2: '#dedad0', cor3: '#e8541e' }, mais: [it('relogio', '#1b1c20', { cor2: '#e8541e', cor3: '#0c0c0e' })] },
    solta: ['Colete, aulinha e assinatura. Nessa ordem.', 'Eu ganhei em 2021, 2022 e 2024. Em 2023 roubaram.', 'Jet não tem freio, tem fé. Solta o gás e reza.'],
  },
  montanha: {
    nome: 'Montanha', quem: 'Porteiro do Boia Bar. Dois metros de altura e um caderno de poesia no bolso.', tom: 105, x: 688.5, z: 16, yaw: 0, gosta: ['poesia', 'chá'],
    v: { rosto: 'neco', pele: '#5a3b2b', cabelo: '#0f0b0a', corte: 'raspado', corpo: 1, esc: 1.17, cima: cima('terno', '#17181c', { cor2: '#17181c', cor3: '#17181c' }), baixo: { peca: 'alfaiate', cor: '#17181c' }, pe: { peca: 'sapato', cor: '#0f0d0c', asp: 0.3 }, mais: [it('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#1c1a18' })] },
    solta: ['“A água bate no deque / igual saudade no peito. / Sem pulseira, meu amigo, / não tem jeito.”', '“Grande é o mar, disse a gota. / Grande sou eu, disse o porteiro.” Ainda tô mexendo nessa.', 'Eu nunca bati em ninguém. Nunca precisou.'],
  },
  tati: {
    nome: 'Tati da Pulseira', curto: 'Tati', quem: 'Vende a pulseira do Boia Bar. Já viu de tudo e não achou graça em nada.', tom: 255, x: 693.9, z: 17.55, yaw: 0, gosta: ['silêncio', 'chiclete'],
    v: { rosto: 'moca2', pele: '#c9a287', cabelo: '#2a1a12', corte: 'coque', corpo: 0.15, cima: cima('camiseta', '#12333a'), baixo: jeans('#2c3542'), pe: { peca: 'tenis', cor: '#2a2b2f', cor2: '#8a867c' } },
    solta: ['Pulseira.', 'Não, não tem meia. Nem pra estudante, nem pra coitado.', 'Se perder a pulseira, paga outra. Se perder a dignidade, aí é de graça.'],
  },
  juca: {
    nome: 'Juca', quem: 'Barman. Escuta confissão, faz caipirinha e não mistura as duas.', tom: 165, x: 686.2, z: -50.1, yaw: 0, gosta: ['samba', 'limão'],
    v: { rosto: 'cria2', pele: '#8d654a', cabelo: '#120d0b', corte: 'americano', corpo: 0.1, cima: cima('botao', '#1f8a8a', { pano: 'floral', cor2: '#f4c542', cor3: '#f1ede2', met: -1 }), baixo: { peca: 'bermuda', cor: '#17191f' }, pe: { peca: 'tenis', cor: '#d8d4ca', cor2: '#b9b5aa' } },
    solta: ['Gelo aqui é igual promessa: derrete rápido.', 'O cliente tem sempre razão. Até a terceira dose.', 'Se for pra chorar, chora no copo que dilui.'],
  },
  pacoca: {
    nome: 'DJ Paçoca', quem: 'Toca o que o povo pede, contanto que o povo peça o que ele quer.', tom: 175, x: 702, z: -59.5, yaw: 0, alto: 0.5, das: 11, ate: 26, gosta: ['baile'],
    v: { rosto: 'cria1', pele: '#4a2f22', cabelo: '#0f0c0b', corte: 'trancas', corpo: 0, cima: cima('regata', '#f1ede2'), baixo: { peca: 'bermuda', cor: '#7a5fb0', cor2: '#e0dbcf' }, pe: { peca: 'mola', cor: '#b9bdc4', cor2: '#1a1b20', cor3: '#1f55b5' }, mais: [it('boneTras', '#c2457e', { cor2: '#f1ede2' }), it('lupa', '#1a1a1c', { cor2: '#1a1a1c', cor3: '#e2701a' }), it('correntinha', '#d9a13a', { asp: 0.22 })] },
    solta: ['Pediu sertanejo? Tá na lista. A lista queimou.', 'Isso aqui não é volume, é compromisso.'],
  },
  neuza: {
    nome: 'Neuza do Peixe', curto: 'Neuza', quem: 'Frita tilápia há vinte anos. O pescador mente o tamanho, ela não.', tom: 300, x: 604, z: 27.2, yaw: Math.PI, das: 9, ate: 21, gosta: ['peixe', 'novela'],
    v: { rosto: 'irma', pele: '#a5775a', cabelo: '#4a3f38', corte: 'coque', corpo: 0.85, esc: 0.9, cima: cima('blusa', '#d9a08a'), baixo: { peca: 'legging', cor: '#22242a' }, pe: { peca: 'chinelo', cor: '#1d6fa5', cor2: '#e9e6dc' }, mais: [it('avental', '#1d6fa5', { cor2: '#f3e8d2' })] },
    solta: ['Tilápia, limão e paciência. Dois eu vendo.', 'Peixe fresco! Ontem ele ainda reclamava da água.', 'Rico come com garfo e paga dobrado. Come com a mão, meu filho.'],
  },
  gilmar: {
    nome: 'Seu Gilmar', quem: 'Porteiro do Pedra Verde. Decorou o regulamento e gosta de recitar.', tom: 150, x: 738, z: 50.4, yaw: -Math.PI / 2, gosta: ['regulamento'],
    v: { rosto: 'lobo', pele: '#bb9173', cabelo: '#5a544e', corte: 'entradas', corpo: 0.5, cima: cima('camisa', '#a9b8c4', { pano: 'social' }), baixo: { peca: 'alfaiate', cor: '#22283a' }, pe: { peca: 'sapato', cor: '#17120f' }, mais: [it('bone', '#22283a', { pano: 'bonePM', cor2: '#22283a', cor3: '#c9b26a' })] },
    solta: ['Artigo quarto: é proibido parar aqui. O senhor está parado.', 'Eu não faço as regras. Mas sei todas.', 'Teve um que entrou pulando o muro. Hoje ele é síndico.'],
  },
};
