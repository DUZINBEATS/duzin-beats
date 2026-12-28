// Capítulo 1: acordar em casa, o pão da mãe, o bolo da Dona Lurdes e a conta de luz.
// Uma fala é { quem, texto }, { marca, opcoes:[{ valor, texto, nota, resposta, faz }] } ou uma função.
import { estado, movimenta } from '../nucleo/estado.js';
import { LOCAIS, ENTREGAS } from '../mundo/mapa/mapa.js';
import { leva } from '../mundo/mapa/medida.js';
import { rota } from '../mundo/mapa/gps.js';
import { reais } from '../nucleo/util.js';
import { laco, come } from '../vida/corpo.js';
import { EU } from '../gente/personagens.js';

const CONTA_DE_LUZ = 18700;
const PRAZO_LUZ = 6;
const NA_PADARIA = leva({ x: 21, z: 28.9, yaw: 0 });
const NA_COZINHA = leva({ x: -20.8, z: 30.4, yaw: 0 });
const MIRANTE = leva({ x: 0, z: -174.5, r: 6 });

const pao = {
  id: 'pao-da-mae',
  vida: 'honesta',
  quem: 'mae',
  titulo: 'O pão de Dona Marlene',
  refaz: NA_COZINHA,
  quieta: true,
  etapas: [
    {
      tipo: 'falar',
      com: 'mae',
      longe: true,
      objetivo: 'Sua mãe está te chamando na cozinha',
      falas: [
        { quem: 'mae', texto: `Até que enfim, ${EU.nome}! Oito horas da manhã e o moço na cama.` },
        { quem: 'caique', texto: 'Bença, mãe. Tem café?' },
        { quem: 'mae', texto: 'Café tem. Pão não tem. Vai ali na Cida e me traz seis pãezinhos, dos branquinhos.' },
        { quem: 'mae', texto: 'Toma vinte reais. E eu sei quanto custa o pão, viu? Quero o troco.' },
        () => {
          movimenta(2000, 'Dinheiro do pão', 'casa');
        },
      ],
    },
    {
      tipo: 'falar',
      com: 'cida',
      objetivo: 'Compre pão na Padaria da Dona Cida',
      falas: [
        { quem: 'cida', texto: `Olha o ${EU.nome} da Marlene! Acordou antes do almoço, é festa?` },
        { quem: 'caique', texto: 'Bom dia, Dona Cida. Seis pãezinhos, dos branquinhos.' },
        {
          quem: 'cida',
          texto:
            'Sete e vinte. E ó, depois que sua mãe tomar o café, volta aqui. Tô precisando de alguém que tenha perna e juízo.',
        },
        { quem: 'caique', texto: 'Perna eu tenho.' },
        () => {
          movimenta(-720, 'Seis pãezinhos', 'casa');
        },
      ],
    },
    {
      tipo: 'falar',
      com: 'mae',
      objetivo: 'Leve o pão para a sua mãe',
      falas: () => [
        { quem: 'mae', texto: 'Quentinho! Senta e come. E o meu troco?' },
        {
          marca: 'troco',
          texto: 'Sobraram R$ 12,80.',
          opcoes: [
            {
              valor: 'devolveu',
              texto: 'Tá aqui, contadinho.',
              nota: 'A mãe confia mais em você',
              faz: () => {
                movimenta(-1280, 'Troco do pão', 'casa');
                laco('mae', 6);
              },
              resposta: [
                { quem: 'mae', texto: 'Esse é o meu filho. Fica com cinco pra um lanche.' },
                () => {
                  movimenta(500, 'Pro lanche', 'casa');
                },
              ],
            },
            {
              valor: 'pediu',
              texto: 'Posso ficar? Tô zerado, mãe.',
              nota: 'Fica com o dinheiro, sem mentira',
              resposta: [
                { quem: 'mae', texto: 'Pediu, levou. Mas isso é o dinheiro da passagem da semana, tá? Lembra disso.' },
              ],
            },
            {
              valor: 'mentiu',
              texto: 'O pão subiu, mãe. Não teve troco.',
              nota: 'Fica com o dinheiro. Ela conhece o preço',
              faz: () => {
                laco('mae', -9);
              },
              resposta: [
                { quem: 'mae', texto: 'Subiu, é? Engraçado que a Cida me mandou o preço agora há pouco.' },
                { quem: 'mae', texto: `Come o seu pão, ${EU.nome}.` },
              ],
            },
          ],
        },
        {
          quem: 'mae',
          texto: 'Chegou a conta de luz: cento e oitenta e sete reais. Vence em seis dias. Se não pagar, cortam.',
        },
        {
          quem: 'mae',
          texto:
            'Eu tô com a costura atrasada e a vista ruim. Você tem vinte e dois anos, meu filho. Me ajuda com essa.',
        },
        { quem: 'caique', texto: 'Deixa comigo, mãe.' },
        () => {
          come(38);
          estado.marcas.luzVence = estado.tempo.dia + PRAZO_LUZ;
        },
      ],
    },
  ],
  fim: {
    titulo: 'De barriga cheia',
    texto: 'A bicicleta que era do seu pai está na porta. Dona Cida está precisando de alguém com perna e juízo.',
  },
};

const bolo = {
  id: 'bolo-da-lurdes',
  vida: 'honesta',
  quem: 'cida',
  titulo: 'O bolo da Dona Lurdes',
  refaz: NA_PADARIA,
  carreira: 'entregador',
  requer: (s) => s.missoes['pao-da-mae'],
  convite: 'Fale com a Dona Cida na padaria',
  etapas: [
    {
      tipo: 'falar',
      com: 'cida',
      objetivo: 'Fale com a Dona Cida',
      falas: [
        { quem: 'cida', texto: 'Chegou na hora certa, menino. Meu entregador não veio.' },
        {
          quem: 'cida',
          texto:
            'Dona Lurdes faz oitenta anos hoje. A festa é no mirante, lá no topo do Morro do Sabiá, e o bolo ainda tá aqui.',
        },
        { quem: 'caique', texto: 'E a rua da feira, dá pra passar?' },
        {
          quem: 'cida',
          texto:
            'De bicicleta passa, no meio das barracas, devagar. Ou dá a volta, que é mais longe e cheia de lombada.',
        },
        {
          quem: 'cida',
          texto: 'Escuta: buraco, lombada correndo e graça acabam com o meu bolo. Eu amarro a caixa na sua garupa.',
        },
      ],
    },
    { tipo: 'montar', veiculo: 'magrela', objetivo: 'Suba na Magrela, a bicicleta que era do seu pai' },
    {
      tipo: 'levar',
      volta: 1,
      objetivo: 'Leve o bolo até o mirante',
      destino: MIRANTE,
      tempo: 185,
      carga: { nome: 'Bolo' },
      falhaCarga: 'O bolo virou farofa. Dona Cida já está batendo outro.',
      falhaTempo: 'Cantaram parabéns com uma vela enfiada num pão de sal.',
      radio: [
        { em: 2, quem: 'cida', texto: 'Segue as setas no chão. Se for pela feira, vai na manha!' },
        { perto: leva({ x: 0, z: -84, r: 9 }), quem: 'caique', texto: 'Vamo, Magrela. É só ladeira agora.' },
        { restante: 40, quem: 'cida', texto: `${EU.nome}! Já tão acendendo a vela, menino!` },
      ],
    },
    {
      tipo: 'falar',
      com: 'lurdes',
      auto: true,
      objetivo: 'Entregue o bolo para a Dona Lurdes',
      falas: (d) => [
        ...(d.carga > 80
          ? [{ quem: 'lurdes', texto: 'Olha só! Inteirinho, com cobertura e tudo. Nem parece que subiu esse morro.' }]
          : d.carga > 40
            ? [{ quem: 'lurdes', texto: 'Deu uma amassadinha, né? Bolo torto também é bolo, meu filho.' }]
            : [{ quem: 'lurdes', texto: 'Isso aqui foi um bolo? Tá bom... a gente come de colher.' }]),
        {
          quem: 'lurdes',
          texto:
            "Quando cheguei aqui, eu subia com lata d'água na cabeça. Seu pai subia nessa mesma bicicleta, com o cavaquinho nas costas.",
        },
        {
          quem: 'lurdes',
          texto: 'Foi ele que escolheu o seu nome. “Esse aí vai voar”, ele dizia. Só cuidado com a altura, viu?',
        },
        { quem: 'caique', texto: 'A senhora conheceu ele tocando?' },
        {
          quem: 'lurdes',
          texto:
            'Esse morro inteiro conheceu. Quando quiser ouvir, procura o Bira, no bar do Tião. Ele guardou uma coisa que é sua.',
        },
        () => {
          estado.marcas.cavaquinho = 'ouviu';
        },
      ],
    },
    {
      tipo: 'falar',
      com: 'zeca',
      objetivo: 'Zeca está te chamando na descida do mirante',
      falas: [
        { quem: 'zeca', texto: `Fala, ${EU.vulgo}! Suando a camisa por gorjeta de aniversário?` },
        { quem: 'caique', texto: 'É trabalho, Zeca.' },
        {
          quem: 'zeca',
          texto: 'Tenho um corre que paga vinte vezes isso. Uma mochila, dez minutos e nenhuma pergunta.',
        },
        {
          marca: 'zeca',
          opcoes: [
            {
              valor: 'recusou',
              texto: 'Tô fora, Zeca.',
              nota: 'Zeca não esquece um não',
              faz: () => {
                laco('amigos', -6);
                laco('mae', 3);
              },
              resposta: [{ quem: 'zeca', texto: 'Orgulho não paga conta de luz. Mas beleza, respeito.' }],
            },
            {
              valor: 'talvez',
              texto: 'Depois a gente conversa.',
              nota: 'Deixa a porta encostada',
              faz: () => laco('amigos', 6),
              resposta: [{ quem: 'zeca', texto: 'Aí sim. Te chamo na Resenha. Só não demora.' }],
            },
          ],
        },
      ],
    },
    {
      tipo: 'falar',
      com: 'cida',
      objetivo: 'Volte à padaria para receber',
      falas: (d) => [
        {
          quem: 'cida',
          texto:
            d.carga > 80
              ? 'A Lurdes já me ligou chorando. O bolo chegou perfeito!'
              : 'A Lurdes me ligou. Disse que o bolo chegou... diferente. Mas chegou.',
        },
        { quem: 'cida', texto: 'Toma o combinado. Tem entrega todo dia, é só falar comigo.' },
        {
          quem: 'cida',
          texto: 'Eu comecei com uma cesta na cabeça, sabia? Um dia você ainda tem a sua porta aberta nessa vila.',
        },
      ],
    },
  ],
  recompensa: (d) => [
    ['Corrida', 4000],
    ['Bônus por rapidez', Math.round((Math.max(0, d.resta) / d.total) * 40) * 50],
    ['Gorjeta pelo bolo', Math.round((d.carga / 100) * 30) * 50],
  ],
  depois: (jogo) =>
    jogo.hud.aviso(
      `Faltam ${reais(Math.max(0, CONTA_DE_LUZ - estado.dinheiro))} para a conta de luz. Dona Cida tem mais entregas.`,
      6,
    ),
};

const conta = {
  id: 'conta-de-luz',
  vida: 'honesta',
  quem: 'mae',
  titulo: 'A conta de luz',
  requer: (s) => s.missoes['bolo-da-lurdes'] && s.dinheiro >= CONTA_DE_LUZ,
  convite: 'Você juntou o dinheiro! Leve a conta de luz para a sua mãe',
  etapas: [
    {
      tipo: 'falar',
      com: 'mae',
      objetivo: 'Fale com a sua mãe',
      falas: () => [
        { quem: 'caique', texto: 'Mãe, tá aqui. Cento e oitenta e sete, contadinho.' },
        ...(estado.marcas.luzCortada
          ? [{ quem: 'mae', texto: 'Três noites de vela, meu filho. Mas veio.' }]
          : [{ quem: 'mae', texto: 'Meu filho... já?' }]),
        ...(estado.vida.errada > 0
          ? [
              { quem: 'mae', texto: `Esse dinheiro veio de onde, ${EU.nome}? Olha pra mim.` },
              {
                marca: 'contaLuz',
                opcoes: [
                  {
                    valor: 'verdade',
                    texto: 'Parte foi de um corre com o Zeca.',
                    nota: 'A verdade dói, mas fica',
                    faz: () => laco('mae', -6),
                    resposta: [{ quem: 'mae', texto: 'Obrigada por não mentir. Agora me promete que para por aqui.' }],
                  },
                  {
                    valor: 'mentiu',
                    texto: 'Tudo de entrega, mãe.',
                    nota: 'Se ela descobrir, é pior',
                    faz: () => {
                      estado.marcas.mentira = true;
                      laco('mae', 4);
                    },
                    resposta: [{ quem: 'mae', texto: 'Tomara, meu filho. Tomara.' }],
                  },
                ],
              },
            ]
          : [{ quem: 'caique', texto: 'Tudo de entrega. Ladeira por ladeira.' }, () => laco('mae', 10)]),
        { quem: 'mae', texto: 'Seu pai dizia que dinheiro limpo demora mais, mas dorme com a gente. Vem, tem café.' },
      ],
    },
  ],
  aoConcluir: () => {
    movimenta(-CONTA_DE_LUZ, 'Conta de luz', 'casa');
    delete estado.marcas.luzVence;
    delete estado.marcas.luzCortada;
  },
  fim: {
    titulo: 'Fim do capítulo 1',
    texto: 'Conta paga, luz acesa. Agora a vila começa a prestar atenção em você, dos dois lados da rua.',
    botao: 'Continuar',
  },
};

let ultimo = null;
const bico = {
  id: 'bico-da-padaria',
  vida: 'honesta',
  quem: 'cida',
  titulo: 'Entrega da padaria',
  repete: true,
  refaz: NA_PADARIA,
  carreira: 'entregador',
  requer: (s) => s.missoes['bolo-da-lurdes'],
  convite: 'Pegue uma entrega com a Dona Cida',
  etapas(jogo, dados) {
    const op = ENTREGAS.filter((e) => e !== ultimo && Math.hypot(e.x - LOCAIS.padaria.x, e.z - LOCAIS.padaria.z) < 285);
    const d = (ultimo = op[Math.floor(Math.random() * op.length)]);
    const { metros } = rota(LOCAIS.padaria.x, LOCAIS.padaria.z, d.x, d.z);
    jogo.cliente(d);
    dados.metros = metros;
    return [
      {
        tipo: 'falar',
        com: 'cida',
        objetivo: 'Pegue o pedido',
        falas: [{ quem: 'cida', texto: `Pedido de ${d.nome}, ${d.lugar}. Quentinho, então não demora!` }],
      },
      { tipo: 'montar', objetivo: 'Pegue a sua condução' },
      {
        tipo: 'levar',
        volta: 1,
        objetivo: `Entregue para ${d.nome}, ${d.lugar}`,
        destino: { x: d.x, z: d.z, r: 5.5 },
        tempo: Math.round(metros / (jogo.jogador.veiculo?.motorizado || estado.usando !== 'magrela' ? 6.5 : 4.2) + 25),
        carga: { nome: 'Pedido' },
        falhaCarga: 'O pedido chegou em pedaços.',
        falhaTempo: `${d.nome} cansou de esperar e fritou um ovo.`,
      },
      {
        tipo: 'falar',
        com: 'cliente',
        auto: true,
        objetivo: 'Entregue o pedido',
        falas: (x) => [
          {
            quem: 'cliente',
            texto:
              x.carga > 75
                ? `Opa, chegou quentinho! Valeu, ${EU.nome}.`
                : 'Chegou meio sacudido, hein? Mas tá valendo.',
          },
        ],
      },
    ];
  },
  recompensa(d) {
    return [
      ['Entrega', 1800 + Math.round(d.metros / 50) * 200],
      ['Bônus por rapidez', Math.round((Math.max(0, d.resta) / d.total) * 20) * 50],
      ['Gorjeta', Math.round((d.carga / 100) * 12) * 50],
    ];
  },
  fim: { titulo: 'Entrega feita' },
};

export const HONESTA = [pao, bolo, conta, bico];
