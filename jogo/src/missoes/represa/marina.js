// Marina: o gelo do Divino. Três entregas de jet na ordem que você quiser, com a carga virando água.
import { estado } from '../../nucleo/estado.js';
import { devolveJet, feita, montaJet, solta } from './comum.js';

const { round } = Math;
const NO_DIVINO = { x: 532.4, z: -8.4, yaw: Math.PI };
const GELO = [
  { x: 607, z: 7.5, r: 6.5, nome: 'Gelo da prainha', quem: 'neuza' },
  { x: 711.4, z: -49.2, r: 6.5, nome: 'Gelo do Boia Bar', quem: 'cassia' },
  { x: 802.8, z: -3, r: 6.5, nome: 'Gelo da mansão', quem: 'violeta' },
];
const RECEBE = {
  neuza: (n) =>
    n > 74
      ? 'Olha, inteirinho! O peixe agradece. Ele não fala, mas eu conheço a cara.'
      : n > 45
        ? 'Metade gelo, metade boa vontade. Serve.'
        : 'Isso aqui é gelo ou é lembrança de gelo?',
  cassia: (n) => `Chegou com ${n}% de gelo. Os outros ${100 - n}% eu lanço como água.`,
  violeta: () =>
    'Obrigada, meu filho. É pra pôr na minha água. Só na minha. Ah! Passou um moço de terno correndo aqui, com um pedaço de bolo na mão.',
};
export const gelo = {
  id: 'gelo-do-divino',
  vida: 'honesta',
  tipo: 'secundaria',
  carreira: 'entregador',
  quem: 'divino',
  titulo: 'O gelo do Divino',
  pergunta: 'Cê tá com cara de problema, Divino',
  convite: 'Na marina da represa, o Divino está sem ajudante',
  requer: feita('bolo-da-lurdes'),
  refaz: NO_DIVINO,
  etapas: [
    {
      tipo: 'falar',
      com: 'divino',
      objetivo: 'Fale com o Divino na marina',
      falas: [
        { quem: 'divino', texto: 'Cê chegou na hora errada, sô. Que é a melhor hora pra ajudar.' },
        { quem: 'divino', texto: 'Meu ajudante, o Tobias, casou ontem. Casou, almoçou e sumiu. Nessa ordem.' },
        { quem: 'icaro', texto: 'E você tá preocupado com ele?' },
        { quem: 'divino', texto: 'Com ele? Tô preocupado é com três saco de gelo. Gelo não espera marido.' },
        { quem: 'divino', texto: 'A minha coluna travou no brinde. Vai no jet da Keila, que ela me deve uma.' },
        { quem: 'icaro', texto: 'Nunca pilotei jet.' },
        { quem: 'divino', texto: 'É igual moto, uai. Só que o chão mexe.' },
      ],
    },
    montaJet('jet-do-gelo', 'Suba no jet que a Keila emprestou', 'Se arranhar, eu não cobro. Eu conto pra todo mundo.'),
    {
      tipo: 'passar',
      livre: true,
      para: true,
      naAgua: true,
      volta: 1,
      objetivo: 'Entregue os três sacos de gelo. A ordem é você que escolhe',
      pontos: GELO,
      tempo: 125,
      carga: { nome: 'Gelo', derrete: 1.1 },
      falhaCarga: 'Virou água. Água o lago já tem.',
      falhaTempo: 'Quando você chegou, a festa já tinha acabado e o gelo também.',
      radio: [
        {
          em: 2,
          quem: 'divino',
          texto: 'É a prainha da Neuza, o Boia Bar e um píer do Pedra Verde. Pensa no caminho, que gelo não dá ré!',
        },
        { restante: 45, quem: 'divino', texto: 'Tô vendo daqui, uai! Cê tá pingando!' },
      ],
      aoIniciar(m) {
        m.dados.gelo = {};
      },
      aoPassar(m, p) {
        const n = round(m.dados.carga);
        m.dados.gelo[p.quem] = n;
        m.jogo.hud.radio(p.quem, RECEBE[p.quem](n));
      },
    },
    devolveJet,
    {
      tipo: 'falar',
      com: 'divino',
      objetivo: 'Conte para o Divino como foi',
      falas: (d) => {
        const media = GELO.reduce((s, p) => s + d.gelo[p.quem], 0) / 3;
        return [
          {
            quem: 'divino',
            texto:
              media > 72
                ? 'Gelo chegou gelo! O Tobias entregava era sopa.'
                : media > 48
                  ? 'Meio gelo, meio lago. Tá na média do Tobias.'
                  : 'Cê entregou três copo d’água muito bem embalado.',
          },
          { quem: 'icaro', texto: 'Uma senhora viu um moço de terno correndo. Com bolo na mão.' },
          { quem: 'divino', texto: 'Terno e bolo? É ele. Aquele menino nunca largou um doce pra trás. Só a noiva.' },
          {
            marca: 'gelo-pago',
            titulo: 'Divino',
            texto: 'Na carteira dele tem uma nota de cinquenta e um vale escrito à mão.',
            opcoes: [
              {
                valor: 'nota',
                texto: 'Fico com a nota',
                nota: 'R$ 50 na mão',
                resposta: [
                  { quem: 'divino', texto: 'Tá certo. História não enche barriga. A minha enche a dos outros.' },
                ],
              },
              {
                valor: 'vale',
                texto: 'Fico com o vale',
                nota: 'Um passeio de lancha de graça',
                faz: () => {
                  estado.represa.vale++;
                },
                resposta: [
                  { quem: 'divino', texto: 'Bão demais! Aí eu conto a do jacaré inteira. São quarenta minuto.' },
                ],
              },
            ],
          },
        ];
      },
    },
  ],
  recompensa: (d) => [
    ...GELO.map((p) => [p.nome, round(d.gelo[p.quem] * 0.4) * 100]),
    ...(estado.marcas['gelo-pago'] === 'vale' ? [['Vale do Divino', '1 passeio']] : [['O Divino pagou', 5000]]),
  ],
  aoFalhar: solta,
  fim: {
    titulo: 'Entrega gelada',
    texto: 'Três clientes atendidos e um noivo desaparecido. Se achar um moço de terno, o Divino quer saber.',
  },
};
