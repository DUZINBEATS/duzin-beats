// O que o povo da rua conversa: entre eles, com você e sobre você. Só texto: para mudar uma fala, é aqui.
import { EU } from './personagens.js';

/** Conversa entre dois vizinhos, uma fala de cada. Quem começa é o primeiro. */
export const PROSAS = {
  centro: [
    ['Viu o preço do tomate?', 'Vi. Agora eu só olho.', 'Olhar ainda é de graça.', 'Fala baixo.'],
    ['Seu ônibus passou.', 'Qual?', 'O de ontem.'],
    ['Tô de dieta.', 'Desde quando?', 'Desde que acabou o dinheiro.'],
    ['Você acredita em signo?', 'Acredito em boleto. Esse vence certinho.'],
    ['Consertou o portão?', 'Consertei. Agora ele não abre.', 'Então tá seguro.'],
    ['Será que chove?', 'O joelho do meu marido disse que não.', 'O joelho dele errou semana passada.'],
    ['Emprestei cinquenta pro meu cunhado.', 'E era bonita?', 'O quê?', 'A nota. Você não vai ver ela de novo.'],
    ['Meu menino passou no curso!', 'Passou em quê?', 'Em frente. Ele errou o prédio.'],
    ['Cadê o cachorro?', 'Tá em casa, cuidando.', 'De quê?', 'Do sofá.'],
    ['Comprei um despertador.', 'E funciona?', 'Funciona. Quem não funciona sou eu.'],
  ],
  morro: [
    ['Subiu água aí?', 'Subiu a conta.', 'Essa nunca falta.'],
    ['Você viu o baile ontem?', 'Vi. Da cama, com o travesseiro na orelha.'],
    ['Quantos degraus tem essa escada?', 'Subindo, trezentos. Descendo, uns doze.'],
    ['Comprei uma TV nova.', 'Do Promoção?', 'É. Pega três canais e o vizinho.'],
    ['Meu gato fugiu.', 'Pra onde?', 'Pra casa da minha sogra.', 'Coitado. Não sabia.'],
    ['A laje tá pronta?', 'Tá. Falta a casa embaixo.'],
    ['Seu Délio faz falta, né?', 'Faz. Isso aqui era outra coisa.', 'Era. Era mais bem pintado.'],
    ['Caiu a luz de novo.', 'Caiu nada. Foi cortada.', 'Fala que caiu. É mais bonito.'],
    ['Diz que querem fazer um prédio aqui.', 'Aqui onde?', 'Aqui em cima da gente.'],
  ],
  baixada: [
    ['Encheu ontem?', 'Só até a canela.', 'Ah, então foi seca.'],
    ['O galpão tá pagando bem.', 'Paga. Depois cobra.'],
    ['Vi um jacaré na valeta.', 'Era pneu.', 'Pneu não pisca.'],
    ['Levantei o sofá em cima do tijolo.', 'E a geladeira?', 'A geladeira já sabe nadar.'],
    ['Passou o carro do ovo?', 'Passou. Trinta por dez.', 'E o ovo?', 'Vinte e dois.'],
  ],
  rico: [
    ['Reformamos a cozinha.', 'De novo?', 'A outra não combinava com o cachorro.'],
    ['Meu personal faltou.', 'E agora?', 'Fiquei parada por conta própria.'],
    ['Conhece alguém que conserte piscina?', 'Conheço alguém que conhece.'],
    ['O Heitor vai construir lá em cima.', 'Em cima de quem?', 'Do morro.', 'Ah. Vista linda.'],
    ['A diarista pediu aumento.', 'E você?', 'Mudei de assunto. Ela não mudou.'],
    ['Emagreci três quilos.', 'Dieta?', 'Tirei o relógio.'],
  ],
  praia: [
    ['Entra, a água tá boa!', 'Você tá roxo.', 'É o bronze.'],
    ['Quanto é o coco?', 'Dez.', 'E só a água?', 'Nove e o canudo.'],
    ['Passou protetor?', 'Passei. No nariz.', 'E o resto?', 'O resto é por conta de Deus.'],
    ['Perdi o chinelo.', 'Qual pé?', 'Os dois. Um de cada vez.'],
    ['Aquilo é onda ou é barco?', 'É onda.', 'Então por que tá buzinando?'],
  ],
};

/** Quando você está por perto e aprontou alguma: eles acham que falam baixo. Vai pelo tipo do fato (vida/vizinhanca.js). */
export const COCHICHOS = {
  tombo: [
    ['É aquele ali, ó.', 'O que caiu?', 'Caiu com estilo. Nota sete.'],
    ['Olha quem tá de pé.', 'Por enquanto.'],
  ],
  atropelou: [
    ['Disfarça. É ele.', 'O que atropela?', 'Fica atrás do poste.'],
    ['Aquele ali passou por cima de gente.', 'E a pessoa?', 'Levantou, xingou e foi trabalhar.'],
  ],
  grau: [
    ['É o menino do grau.', 'E a mãe dele sabe?', 'Sabe. Reza.'],
    ['Ele anda numa roda só.', 'A outra tá na garantia?'],
  ],
  gol: [['Foi ele que fez o gol!', 'De mão?', 'De raiva.']],
  multa: [['Esse aí tomou multa.', 'Quem nunca?', 'Eu. Não tenho carro.']],
  bebado: [['Ontem ele abraçou o poste.', 'E o poste?', 'Correspondeu.']],
  crime: [['Não olha. Não olha.', 'Tô olhando pra onde?', 'Pra ele!', 'Você mandou não olhar pra quem.']],
  bom: [['Esse menino é filho da Marlene.', 'Trabalhador, hein.', 'Puxou a mãe.']],
  roupa: [['Olha a beca.', 'Ganhou na loteria?', 'Ganhou no crediário.']],
};

/** O que respondem quando você pergunta das novidades e a novidade é você. {onde} = rua ou bairro do acontecido. */
export const FATOS = {
  tombo: [
    'Novidade é você, que beijou o chão {onde}. O chão mandou lembrança.',
    'Contaram que você caiu {onde}. Contaram com som e tudo.',
  ],
  atropelou: [
    'Diz que um rapaz foi atropelado {onde}. O rapaz tá bem. O outro rapaz é você, né?',
    'Você passou por cima de uma pessoa {onde}, menino. Pessoa não é lombada.',
  ],
  grau: ['Só se fala do seu grau {onde}. Metade aplaude, metade já ligou pra sua mãe.'],
  gol: ['Falaram de um golaço no campinho. Eu disse que era mentira. Era você.'],
  multa: ['Soube que você tomou multa {onde}. O guarda contou sorrindo.'],
  bebado: ['A novidade é que você cantou {onde} de madrugada. Pediram pra não ter bis.'],
  crime: ['Teve confusão {onde}. Ninguém viu nada. Eu também não vi você.'],
  bom: [
    'Falaram bem de você. Estranhei, mas falaram.',
    'A Dona Cida te elogiou pra fila inteira. Agora você tem que manter.',
  ],
  roupa: ['A novidade é essa roupa. Tá devendo pra quem?'],
};

/** Primeira frase de quem você para na rua, pela relação que vocês têm. {eu} = como chamam você. */
export const OI = {
  novo: ['Opa. A gente se conhece?', 'Pois não?', 'Fala, moço.', 'Oi. Se for pesquisa, tô com pressa.'],
  conhecido: ['Ô, {eu}! Tudo certo?', 'Fala, {eu}.', 'Olha ele aí.', '{eu}! Sumido.'],
  amigo: ['{eu}, meu querido! Senta aí. Não tem cadeira, mas senta.', 'Eu tava falando de você agora. Bem, eu juro.'],
  magoado: [
    'Você de novo? A outra vez foi de carro. Hoje veio a pé, melhorou.',
    'Fica aí. Aí tá bom. Eu escuto daqui.',
    'Minha costela lembra de você.',
  ],
  esbarrado: ['Hoje você pediu licença. Anotei.', 'Vai esbarrar ou vai falar?'],
  grato: ['Nunca esqueci daquela ajuda, viu?', 'Pra você eu paro até com pressa.'],
};

/** Conversa fiada pela hora do dia. */
export const HORAS = [
  [0, 5, ['Insônia ou trabalho?', 'A essa hora só tem nós dois e o mosquito.', 'Vai pra casa, menino. Eu já tô indo.']],
  [
    5,
    9,
    ['Já tomou café? Então por que tá falando comigo?', 'Cedo assim eu só respondo sim e não.', 'Bom dia. Eu acho.'],
  ],
  [9, 12, ['O dia tá rendendo. Pra quem, eu não sei.', 'Vim resolver uma coisa e achei três.']],
  [12, 14, ['Tô com uma fome que até a sua cara parece um pastel.', 'Hora do almoço é sagrada. Só paro por educação.']],
  [14, 18, ['Esse sol tá cobrando hora extra.', 'Sombra aqui é disputada no par ou ímpar.']],
  [18, 21, ['Só quero sofá, menino. Sofá e silêncio.', 'Cheguei no fim do dia. Ele chegou primeiro em mim.']],
  [21, 24, ['Essa hora o certo é estar em casa. Eu tô indo pro certo.', 'De noite todo mundo é filósofo.']],
];

/** Cada tipo de gente fala do seu mundo. */
export const MUNDO = {
  trabalhador: [
    'Trabalho na obra do prédio. Já fiz trinta apartamentos. Moro em nenhum.',
    'Segunda-feira devia ser opcional.',
    'Meu patrão disse que somos uma família. Pediram pra eu não aparecer no Natal.',
  ],
  estudante: [
    'Tenho prova amanhã. Tô estudando a desculpa.',
    'Bolsa integral, ônibus lotado. Educação é isso aí.',
    'Fiz o trabalho em grupo sozinha. O grupo tirou dez.',
  ],
  cria: [
    'Tô no corre, irmão. Hoje o corre tá parado.',
    'Se arrumar uma moto, me chama pra garupa.',
    'O segredo é acordar cedo. Nunca testei.',
  ],
  senhora: [
    'Eu te vi desse tamanho. E já era teimoso.',
    'Come direito, menino. Tá só o cabide.',
    'Na minha época a gente se falava pela janela. Era melhor que celular, e não acabava a bateria.',
  ],
  tiozinho: [
    'Joguei no Bonsucesso da Vila. Joguei a chuteira fora depois.',
    'Tô aposentado de tudo, menos de reclamar.',
    'Esse asfalto é novo. Tem só uns onze buracos.',
  ],
  igreja: [
    'Hoje tem culto às sete. Tem lugar no banco de trás, que é o que você gosta.',
    'Deus te abençoe. E te dê juízo.',
  ],
  irmao: ['A paz, varão.', 'Orei por você ontem. Você nem sabe do que escapou.'],
  moca: [
    'Vou fazer a unha. Quer dizer, vou ouvir a Jurema falar e volto com a unha feita.',
    'Terminei um namoro por mensagem. Ele respondeu com um joinha.',
    'Meu salário entrou hoje. Já saiu, mas entrou.',
  ],
  torcedor: ['Domingo tem União. Sofrer junto é mais barato.', 'Juiz ladrão eu respeito. O problema é o ruim.'],
  rico: ['Você trabalha para quem?', 'Tempo é dinheiro. O seu, no caso, deve sair mais em conta.'],
  rica: ['Que calor humano esse bairro. Prefiro o ar-condicionado.', 'Esse cachorro tem plano de saúde. Eu, também.'],
  praia: [
    'Largo do serviço e caio na água. Às vezes esqueço de largar do serviço.',
    'O mar tá pra peixe. Pra mim, tá frio.',
  ],
};

/** Quem está com missão aberta corre na boca do povo. id da missão -> como o vizinho conta. */
export const BOATOS = {
  'bolo-da-lurdes': 'A Dona Cida tá com um bolo de três andares e nenhum entregador. Isso vai dar notícia.',
  'conta-de-luz': 'Cortaram a luz de uma casa aí embaixo. Eu não digo qual. Tem ímã de abacaxi na geladeira.',
  'bico-da-padaria': 'A padaria tá pagando por entrega. Paga em dinheiro e em pão torto.',
  'gelo-do-divino': 'Lá na represa, o ajudante do Divino casou e sumiu. Nessa ordem.',
  'campea-de-2023': 'A Keila do jet tá procurando alguém pra ganhar dela. Ou perder. Não entendi direito.',
  'historia-de-pescador': 'A Neuza da prainha tá vendendo limão sem peixe. Alguém tem que pescar por ela.',
  'quem-segura-a-bandeja': 'O Boia Bar abriu sem garçom. O segurança tá servindo e recitando poesia.',
  'comadre-do-poco': 'Tem uma moça no Boia Bar que olha pra água e faz conta. Eu não chegava perto. Você chega.',
  'eco-respondao': 'Diz que o cânion da represa tá respondendo atravessado. Eco mal-educado, já viu?',
};
/** Sem missão aberta por perto: dica de coisa que existe na vila. */
export const DICAS = [
  'O Neco compra moto batida. Paga em dinheiro e em conselho.',
  'O Juarez parcela qualquer carro em vinte vezes. O carro dura quinze.',
  'Vai na beira funda da represa com uma vara. Peixe lá não tem estudo.',
  'No campinho sempre falta um. E sempre é o goleiro.',
  'Quer cabelo bonito? Régua. Quer conversa? Régua também, e não tem escolha.',
  'O Promoção vende óculos que escurece até o futuro.',
  'Subindo tudo, no cruzeiro, dá pra ver a cidade inteira. Subir é que ninguém quer.',
  'Tem bar que boia na represa. Eu também boiava, com aquele preço.',
];

/** Reação na hora. */
export const REAGE = {
  grau: [
    'Segura, menino!',
    'Olha o grau! Olha o grau!',
    'Vai, {eu}!',
    'A roda da frente tá de folga?',
    'Tua mãe tá sabendo?!',
  ],
  grauRico: ['Eu vou ligar para alguém.', 'Isso é permitido?', 'Filma, filma a placa.'],
  filma: ['Filmei tudo. Ficou ótimo, menos pra você.', 'Vou marcar você!', 'Esse vai longe. O vídeo, digo.'],
  acode: [
    'Tá vivo?',
    'Mexe o pé. Mexeu? Então levanta.',
    'Quer água? Eu não tenho, mas quer?',
    'Levanta devagar, meu filho.',
  ],
  acodeFim: ['Tá inteiro. Vai com calma.', 'Passa arnica. E vergonha na cara.', 'Se doer amanhã, foi hoje.'],
  buzina: ['Já vi! Já vi!', 'Passa por cima, então!', 'Buzina pra tua sogra!', 'Calçada não é pista, ô!'],
  esbarra2: ['De novo, rapaz?', 'Já é o segundo. Vou cobrar pedágio.'],
  esbarra3: ['Três vezes no mesmo dia. É amor?', 'Eu vou mudar de calçada e de bairro.'],
  lembra: ['Ó ele aí. Sai de perto, gente.', 'Esse aí atropela. Segura a bolsa e a perna.'],
  aplaude: ['Aê! Falaram bem de você na padaria.', 'Fala, trabalhador!'],
  tchau: ['Falou!', 'Vai com Deus.', 'Depois a gente termina.', 'Manda lembrança.', 'Tchau, tchau.'],
  compra: {
    padaria: ['Cinco de sal, por favor. Do mais claro.', 'Tem pão de ontem? É mais em conta.'],
    bar: ['Uma gelada e a conta de ontem.', 'Me vê um torresmo. O maior.'],
    farmacia: ['Tem remédio pra segunda-feira?', 'O genérico do genérico, por favor.'],
    mercado: ['Esse preço é o mês ou o quilo?', 'Aceita vale?'],
    acai: ['Com tudo em cima. Tudo mesmo.', 'Pequeno. Aquele grande, só que menor.'],
    banca: ['É original?', 'Faz por dez?'],
    outro: ['Quanto fica?', 'Só tô olhando. Mas olha isso.', 'Tem desconto à vista?'],
  },
};

/** Como a rua chama você: no morro, pelo vulgo. */
export const comoChama = (zona) => (zona === 'morro' || zona === 'baixada' ? EU.vulgo : EU.nome);
