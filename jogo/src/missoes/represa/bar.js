// Boia Bar: quem segura a bandeja. Um turno de garçom, um cliente impossível e um café com guardanapo.
import { estado, movimenta } from '../../nucleo/estado.js';
import { cabeca } from '../../vida/corpo.js';
import { segura } from '../../represa/bandeja.js';

const { round, random } = Math;
const NO_MONTANHA = { x: 688.5, z: 19, yaw: Math.PI };
const BALCAO = { x: 686.2, z: -47.9, r: 2.3 };
const bandejaDe = (m) => m.jogo.represa.bandeja;

/** onde fica quem pediu, o que pediu, quantos segundos espera e o que fala: [inteiro, derramado] */
const PEDIDOS = {
  canto: {
    x: 673,
    z: -49.2,
    r: 2.4,
    tempo: 26,
    itens: ['agua', 'agua'],
    nome: 'duas águas para a mesa do canto',
    juca: 'Mesa do canto, debaixo da palha. Duas águas. Se chegar uma, foi evaporação.',
    diz: ['Veio cheio! Eu achava que era lenda.', 'Eu pedi água. O banho foi cortesia?'],
    vale: 900,
  },
  sol: {
    x: 704.6,
    z: -40.8,
    r: 2.4,
    tempo: 30,
    itens: ['drinque', 'agua'],
    nome: 'uma caipirinha para a última espreguiçadeira',
    juca: 'Última espreguiçadeira. Caipirinha para ela, água para a consciência dela.',
    diz: ['Obrigada, querido. Põe na sombra. Na outra sombra.', 'Isso é meia caipirinha e meia história.'],
    vale: 1100,
  },
  pista: {
    x: 702.4,
    z: -51.9,
    r: 2.2,
    tempo: 28,
    itens: ['cerveja', 'cerveja', 'drinque'],
    nome: 'três copos para o meio da pista',
    juca: 'Agora no meio da pista. Desvia do pessoal, que ali ninguém olha pra baixo.',
    diz: ['AÍ SIM! PÕE NA CONTA DO MEU EX!', 'DERRAMOU? RELAXA, EU TAMBÉM!'],
    vale: 1400,
  },
  camarote: {
    x: 676.6,
    z: -57.3,
    r: 2.2,
    tempo: 28,
    itens: ['tilapia', 'drinque'],
    nome: 'tilápia e drinque para o camarote',
    juca: 'Camarote. Tilápia de setenta e oito reais. Se cair, eu não te conheço.',
    diz: ['Obrigada. Você trabalha aqui ou caiu do jet?', 'Adorei a apresentação. Cadê a tilápia?'],
    vale: 1900,
  },
  fundo: {
    x: 692.8,
    z: -59.4,
    r: 2.4,
    tempo: 32,
    itens: ['drinque', 'drinque'],
    nome: 'dois drinques para o sofá do fundo',
    juca: 'Sofá do fundo. Pediram “algo fresco”. É gelo com nome.',
    diz: ['Olha, com guarda-sol e tudo!', 'O fresco veio na bandeja e ficou nela.'],
    vale: 1200,
  },
};

/** Pegar no balcão e servir: duas etapas por pedido. Deu errado, recomeça só este. */
function pedido(p, volta) {
  return [
    {
      tipo: 'fazer',
      em: BALCAO,
      apé: true,
      rotulo: 'PEGAR A BANDEJA',
      objetivo: `Pegue ${p.nome} no balcão`,
      aoIniciar: (m) => abre(m.jogo, m.dados),
      faz(m, segue) {
        bandejaDe(m).pega(p.itens);
        m.jogo.hud.radio('juca', p.juca);
        segue();
      },
    },
    {
      tipo: 'fazer',
      em: { x: p.x, z: p.z, r: p.r },
      apé: true,
      vel: 2.4,
      rotulo: 'SERVIR',
      objetivo: `Leve ${p.nome} sem derramar`,
      tempo: p.tempo,
      carga: { nome: 'Bandeja' },
      falhaCarga: 'Chegou a bandeja. Só a bandeja.',
      falhaTempo: 'O cliente cansou de esperar e foi beber o lago.',
      volta,
      faz(m, segue) {
        const d = m.dados;
        const n = d.carga;
        d.gorjetas.push([p.quem ?? p, round((p.vale * n * (0.6 + (0.4 * d.resta) / d.total)) / 1e4) * 100]);
        bandejaDe(m).larga();
        const q = d.clientes?.[p.x] ?? { x: p.x, y: m.jogo.alt(p.x, p.z), z: p.z };
        m.jogo.hud.balao(q, p.diz[n > 62 ? 0 : 1], 1.95, 3.6);
        segue();
      },
    },
  ];
}
/** Começa (ou recomeça) o turno: pulseira no braço, corda do camarote aberta e cliente no lugar. */
function abre(jogo, d) {
  const B = jogo.represa.bar;
  d.gorjetas ??= [];
  jogo.represa.bandeja.larga();
  if (!B.pago) B.entra(0);
  B.trabalha = true;
  if (d.solta) return;
  const pontos = d.lista.map(({ x, z }) => ({ x, z }));
  d.solta = segura(jogo.pedestres, pontos);
  d.clientes = Object.fromEntries(pontos.filter((p) => p.quem).map((p) => [p.x, p.quem]));
}
/** Fim do turno, por bem ou por mal. */
function encerra(jogo, d) {
  jogo.represa.bandeja.larga();
  jogo.represa.bar.trabalha = false;
  d.solta?.();
  d.solta = null;
}
const somaGorjetas = (d) => d.gorjetas.reduce((s, [, v]) => s + v, 0);

// ---------------------------------------------------------------- a história
const EVARISTO = [
  { quem: 'evaristo', texto: 'Isso é gelo?' },
  { quem: 'icaro', texto: 'É, doutor.' },
  { quem: 'evaristo', texto: 'Está frio demais.' },
  {
    marca: 'gelo-do-doutor',
    titulo: 'Doutor Evaristo',
    texto: 'Ele está a três metros do balcão e não levantou nenhuma vez hoje.',
    opcoes: [
      {
        valor: 'classe',
        texto: 'Vou pedir um gelo mais morno, doutor',
        resposta: [
          { quem: 'evaristo', texto: 'Finalmente alguém que entende de atendimento.' },
          { quem: 'cassia', texto: 'Um gelo morno. Anotado como água.' },
          () => cabeca(3, 'Respondeu com classe'),
        ],
      },
      {
        valor: 'engole',
        texto: 'Sim, senhor. Desculpa',
        nota: 'Ele deixa R$ 20',
        faz: () => movimenta(2000, 'Gorjeta do Doutor Evaristo', 'honesta'),
        resposta: [
          { quem: 'evaristo', texto: 'Toma. Compra um sapato.' },
          () => cabeca(-3, 'Engoliu o sapo e o troco'),
        ],
      },
      {
        valor: 'derruba',
        texto: 'Opa, escorregou',
        nota: 'A Cássia desconta o copo: R$ 15',
        faz: () => movimenta(-1500, 'Copo quebrado no Boia Bar', 'compra'),
        resposta: [
          { quem: 'evaristo', texto: 'MEU LINHO!' },
          { quem: 'icaro', texto: 'Está frio demais mesmo, doutor.' },
          { quem: 'juca', texto: 'Eu não vi nada. Eu vi devagar, inclusive.' },
          () => cabeca(5, 'Valeu cada centavo do copo'),
        ],
      },
    ],
  },
];
const POEMA = [
  { quem: 'tati', texto: 'Eu não pedi café.' },
  { quem: 'icaro', texto: 'Alguém pediu por você.' },
  { quem: 'tati', texto: 'Tem um guardanapo embaixo. Escrito.' },
  {
    quem: 'tati',
    texto:
      '“Quem vende a entrada nunca viu a saída. / Se um dia cansar da cabine, / tem um banco vazio na minha vida.”',
  },
  { quem: 'tati', texto: '…' },
  {
    marca: 'poema-do-montanha',
    titulo: 'Tati',
    texto: 'Ela leu duas vezes. Ela nunca lê nada duas vezes.',
    opcoes: [
      {
        valor: 'conta',
        texto: 'Foi o Montanha',
        resposta: [
          { quem: 'tati', texto: 'O da porta? Ele conta até dez em verso.' },
          { quem: 'tati', texto: 'Fala pra ele que “saída” com “vida” é rima pobre. … E que eu saio às seis.' },
        ],
      },
      {
        valor: 'ceu',
        texto: 'Caiu do céu',
        resposta: [
          { quem: 'tati', texto: 'O céu escreve com a caneta do bar.' },
          { quem: 'tati', texto: 'Avisa o céu que eu saio às seis.' },
        ],
      },
    ],
  },
];
const TURNO = ['canto', 'sol', 'pista', 'camarote'];
const DOUTOR = { x: 682.85, z: -51 };
export const bandeja = {
  id: 'quem-segura-a-bandeja',
  vida: 'honesta',
  tipo: 'secundaria',
  carreira: 'bico',
  quem: 'montanha',
  titulo: 'Quem segura a bandeja',
  pergunta: 'Tá tudo bem aí, Montanha?',
  convite: 'O Boia Bar abriu sem garçom. O Montanha está suando em verso',
  requer: (s) => s.missoes['campea-de-2023'] || s.missoes['historia-de-pescador'],
  refaz: NO_MONTANHA,
  aoFalhar: encerra,
  etapas(jogo, d) {
    d.lista = [...TURNO.map((k) => PEDIDOS[k]), DOUTOR];
    const l = [
      {
        tipo: 'falar',
        com: 'montanha',
        objetivo: 'Fale com o Montanha na porta do Boia Bar',
        falas: [
          { quem: 'montanha', texto: 'Irmão. Cê sabe andar sem derramar?' },
          { quem: 'icaro', texto: 'Depende do dia.' },
          {
            quem: 'montanha',
            texto: 'Faltaram três garçons. Foram ao casamento do Tobias e a ressaca pediu a palavra.',
          },
          { quem: 'montanha', texto: '“Festa de um é a falta de três.” Fiz agora, de nervoso.' },
          { quem: 'icaro', texto: 'E o Tobias, apareceu?' },
          {
            quem: 'montanha',
            texto: 'O noivo? Passou aqui na porta. Perguntou se eu escondia gente. Eu disse que não caibo nem eu.',
          },
          { quem: 'icaro', texto: 'Quanto paga o turno?' },
          {
            quem: 'montanha',
            texto: 'Sessenta, gorjeta e pulseira. A Cássia desconta copo quebrado, copo trincado e copo olhado.',
          },
        ],
      },
    ];
    TURNO.forEach((k) => l.push(...pedido(PEDIDOS[k], l.length)));
    const doutor = l.length;
    l.push(
      {
        tipo: 'fazer',
        em: BALCAO,
        apé: true,
        rotulo: 'PEGAR O GELO',
        objetivo: 'Pegue o gelo do Doutor Evaristo no balcão',
        faz(m, segue) {
          bandejaDe(m).pega(['gelo']);
          m.jogo.hud.radio('juca', 'Um copo de gelo para o doutor. Ele está ali. Ali. A três metros. É, eu sei.');
          segue();
        },
      },
      {
        tipo: 'fazer',
        em: { ...DOUTOR, r: 2.6 },
        apé: true,
        rotulo: 'SERVIR O DOUTOR',
        objetivo: 'Leve o gelo para o Doutor Evaristo',
        volta: doutor,
        faz(m, segue) {
          bandejaDe(m).larga();
          m.jogo.conversa('evaristo', EVARISTO, segue);
        },
      },
      {
        tipo: 'fazer',
        em: BALCAO,
        apé: true,
        rotulo: 'PEGAR O CAFÉ',
        objetivo: 'Último pedido: um café para a cabine',
        aoIniciar: (m) => abre(m.jogo, m.dados),
        faz(m, segue) {
          bandejaDe(m).pega(['cafe']);
          m.jogo.hud.radio('montanha', 'Se tiver um guardanapo embaixo, eu não sei de nada. Vai devagar. Por favor.');
          segue();
        },
      },
      {
        tipo: 'fazer',
        em: { x: 693.9, z: 19.5, r: 2.2 },
        apé: true,
        rotulo: 'ENTREGAR O CAFÉ',
        objetivo: 'Leve o café para a Tati, na cabine da passarela',
        tempo: 55,
        carga: { nome: 'Café', derrete: 0.6 },
        falhaCarga: 'O poema chegou. O café ficou na passarela.',
        falhaTempo: 'Esfriou. A Tati não toma nada frio, só o jeito dela.',
        volta: doutor + 2,
        faz(m, segue) {
          bandejaDe(m).larga();
          m.jogo.conversa('tati', POEMA, segue);
        },
      },
      {
        tipo: 'falar',
        com: 'montanha',
        objetivo: 'Conte para o Montanha',
        falas: () => [
          { quem: 'montanha', texto: 'Ela leu?' },
          { quem: 'icaro', texto: 'Duas vezes.' },
          ...(estado.marcas['poema-do-montanha'] === 'conta'
            ? [
                { quem: 'icaro', texto: 'Falou que a rima é pobre. E que sai às seis.' },
                { quem: 'montanha', texto: 'Ela reparou na rima!' },
              ]
            : [
                { quem: 'icaro', texto: 'Mandou avisar o céu que ela sai às seis.' },
                { quem: 'montanha', texto: 'O céu sou eu, né?' },
                { quem: 'icaro', texto: 'O céu é você, Montanha.' },
              ]),
          {
            quem: 'montanha',
            texto: 'Irmão, eu carrego homem de cem quilos no colo e agora não tô sentindo as pernas.',
          },
        ],
      },
    );
    return l;
  },
  recompensa: (d) => [
    ['Turno no Boia Bar', 6000],
    ['Gorjetas', somaGorjetas(d)],
    ['Pulseira do bar', 'da casa, para sempre'],
  ],
  aoConcluir(d, jogo) {
    encerra(jogo, d);
    cabeca(4, 'Fez um gigante perder as pernas');
  },
  fim: {
    titulo: 'Turno encerrado',
    texto: 'Copo cheio, bolso quase. O Montanha guardou o caderno e está treinando falar sem rimar.',
  },
};

// ---------------------------------------------------------------- para repetir
export const bicoDeGarcom = {
  id: 'bico-de-garcom',
  vida: 'honesta',
  tipo: 'trabalho',
  carreira: 'bico',
  repete: true,
  quem: 'montanha',
  titulo: 'Bico de garçom',
  pergunta: 'Tem bico de garçom hoje?',
  convite: 'O Boia Bar está sempre com um garçom a menos',
  requer: (s, jogo) => s.missoes['quem-segura-a-bandeja'] && jogo.represa.bar.aberto,
  refaz: NO_MONTANHA,
  aoFalhar: encerra,
  etapas(jogo, d) {
    d.lista = Object.values(PEDIDOS)
      .sort(() => random() - 0.5)
      .slice(0, 3);
    const l = [];
    d.lista.forEach((p) => l.push(...pedido(p, l.length)));
    return l;
  },
  recompensa: (d) => [
    ['Diária', 3000],
    ['Gorjetas', somaGorjetas(d)],
  ],
  aoConcluir: (d, jogo) => encerra(jogo, d),
  fim: {
    titulo: 'Fechou a comanda',
    texto: 'O Montanha anotou seu nome no caderno. Do lado de “bandeja” não rimou com nada.',
  },
};
