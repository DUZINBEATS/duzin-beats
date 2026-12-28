// As histórias da represa: uma em cada lugar, e todas com o mesmo fio. O ajudante do Divino casou ontem e sumiu hoje.
// O que cada lugar sabe fazer mora em src/represa; aqui ficam só as etapas e o que cada um fala.
import { estado } from '../nucleo/estado.js';
import { valor } from '../nucleo/util.js';
import { som } from '../nucleo/som.js';
import { cabeca } from '../vida/corpo.js';
import { PORTAS } from '../represa/regata.js';

const { min, round } = Math;
const NO_DIVINO = { x: 532.4, z: -8.4, yaw: Math.PI };
const NA_KEILA = { x: 535.4, z: -8.2, yaw: Math.PI };
const feita = (id) => (s) => s.missoes[id];
const seg = (s) => s.toFixed(1).replace('.', ',') + ' s';

// ---------------------------------------------------------------- o jet da casa
const marina = (m) => m.jogo.represa.marina;
const regata = (m) => m.jogo.represa.regata;
const montaJet = (id, objetivo, fala) => ({
  tipo: 'montar',
  veiculo: id,
  objetivo,
  aoIniciar(m) {
    marina(m).empresta(id, 'jet emprestado');
    m.jogo.hud.radio('keila', fala);
  },
});
const devolveJet = {
  tipo: 'fazer',
  em: (m) => marina(m).vaga,
  vel: 4,
  rotulo: 'DEVOLVER O JET',
  objetivo: 'Devolva o jet na marina',
  aoIniciar: (m) => regata(m).larga(),
  faz: (m, segue) => marina(m).encosta(segue),
};
/** Acabou, deu errado ou desistiu: as boias somem e a marina recolhe o jet quando ele descer. */
const solta = (jogo) => {
  const { marina: M, regata } = jogo.represa;
  if (M.emprestado) M.emprestado.acabou = true;
  regata.larga();
};

// ---------------------------------------------------------------- marina: o gelo do Divino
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
const gelo = {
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

// ---------------------------------------------------------------- lago: a campeã de 2023
/** Leva para a linha, conta três e segue. */
const largada = (texto, quem) => ({
  tipo: 'cena',
  faz(m, segue) {
    const J = m.jogo;
    const v = J.jogador.veiculo;
    J.corpo.pula(0.04, texto, {
      noEscuro: () => {
        regata(m).arma();
        regata(m).alinha(v, valor(quem, m));
      },
      aoVoltar: () => regata(m).conta(v, segue),
    });
  },
});
const circuito = (op) => ({
  tipo: 'passar',
  naAgua: true,
  pontos: PORTAS,
  volta: 1,
  objetivo: 'Passe no meio das boias, na ordem',
  ...op,
  aoPassar(m) {
    const n = m.dados.passados;
    const R = regata(m);
    R.boias.pinta(n);
    som.largada();
    if (n === PORTAS.length) m.dados.tempo = m.dados.passou;
    else
      m.jogo.hud.objetivo(
        `${R.rival ? `Você está em ${R.lugar}º. ` : ''}Boia ${n + 1} de ${PORTAS.length}`,
        m.atual.m.titulo,
      );
  },
});
const campea = {
  id: 'campea-de-2023',
  vida: 'honesta',
  tipo: 'secundaria',
  quem: 'keila',
  titulo: 'A campeã de 2023',
  pergunta: 'Tá treinando pra quê?',
  convite: 'A Keila precisa de alguém para perder dela no treino',
  requer: feita('gelo-do-divino'),
  refaz: NA_KEILA,
  etapas: [
    {
      tipo: 'falar',
      com: 'keila',
      objetivo: 'Fale com a Keila',
      falas: [
        { quem: 'keila', texto: 'Domingo é a regional. Eu ganhei em 2021, 2022 e 2024.' },
        { quem: 'icaro', texto: 'E em 2023?' },
        { quem: 'keila', texto: 'Em 2023 roubaram.' },
        { quem: 'icaro', texto: 'Quem roubou?' },
        { quem: 'keila', texto: 'Próxima pergunta.' },
        { quem: 'keila', texto: 'Preciso de alguém na água pra treinar. Não precisa ser bom. Só precisa boiar.' },
        {
          marca: 'aposta-da-keila',
          titulo: 'Keila',
          texto: 'Ela apontou para onze pares de boia no meio do lago.',
          opcoes: [
            {
              valor: 'aposta',
              texto: 'Cinquenta reais que eu faço em um minuto',
              nota: 'Ganha ou perde R$ 50',
              trava: () => estado.dinheiro < 5000,
              resposta: [{ quem: 'keila', texto: 'Fechado. Já vou contando com esse dinheiro.' }],
            },
            {
              valor: 'nada',
              texto: 'Vou pela curiosidade',
              resposta: [{ quem: 'keila', texto: 'Curiosidade molha igual.' }],
            },
          ],
        },
      ],
    },
    montaJet('jet-do-treino', 'Suba no jet do treino', 'Esse é o mais rápido que eu tenho. Depois do meu.'),
    largada('Onze portas. Passa no meio, na ordem, e volta com o jet embaixo de você.'),
    circuito({
      tempo: 90,
      falhaTempo: 'Um minuto e meio. A Keila mediu com o relógio e depois com a cara.',
      radio: [
        { em: 12, quem: 'keila', texto: 'Fecha a curva! Curva aberta é passeio!' },
        { em: 34, quem: 'keila', texto: 'Contorna a ilha. Por fora, criatura! Por dentro é pedra!' },
      ],
    }),
    {
      tipo: 'cena',
      faz(m, segue) {
        const s = (m.dados.volta = m.dados.tempo);
        m.jogo.pergunta(
          [
            {
              quem: 'keila',
              texto:
                s < 56
                  ? `${seg(s)}. … Quem te ensinou a fazer curva?`
                  : s < 66
                    ? `${seg(s)}. Pra quem nunca pilotou, tá quase molhado.`
                    : `${seg(s)}. Já vi lancha de piquenique mais nervosa.`,
            },
            { quem: 'keila', texto: 'Agora vale. Chamei a de 2023.' },
            { quem: 'icaro', texto: 'A que roubou?' },
            { quem: 'keila', texto: 'A que ganhou. Dá no mesmo.' },
          ],
          segue,
        );
      },
    },
    largada('Um jet roxo encostou do seu lado. Quem está em cima não falou nada. Só acelerou.', 'dulce'),
    circuito({
      objetivo: 'Ganhe da campeã de 2023',
      volta: 4,
      radio: [
        { em: 9, quem: 'keila', texto: 'Não olha pra ela! Ela sente!' },
        {
          em: 30,
          quem: 'keila',
          texto: 'Ela vai te passar por dentro na ilha. Ela passa todo mundo por dentro na ilha.',
        },
      ],
    }),
    {
      tipo: 'cena',
      faz(m, segue) {
        const R = regata(m);
        const d = m.dados;
        const J = m.jogo;
        d.ganhou = !R.chegouRival;
        J.corpo.pula(0.02, 'A campeã de 2023 desligou o motor e tirou o capacete.', {
          noEscuro: () => R.revela(),
          aoVoltar: () =>
            J.pergunta(
              [
                {
                  quem: 'dulce',
                  texto: d.ganhou
                    ? 'Rapaz, você corre igual moleque de recado. Com fome.'
                    : 'Perdeu pra uma senhora de sessenta e quatro anos e dois joelhos ruins. Não conta em casa.',
                },
                { quem: 'icaro', texto: 'A senhora é a ladra de 2023?' },
                { quem: 'dulce', texto: 'Dulce. Campeã de 2023. E mãe da Keila.' },
                { quem: 'keila', texto: 'MÃE!' },
                { quem: 'dulce', texto: 'Filha, você abre demais na terceira curva. Eu falo isso desde 2009.' },
                { quem: 'keila', texto: '“Roubaram” é mais bonito que “minha mãe me passou por dentro”, tá?' },
                {
                  marca: 'segredo-da-keila',
                  titulo: 'Keila',
                  texto: 'Ela está vermelha até no colete.',
                  opcoes: [
                    {
                      valor: 'placa',
                      texto: 'Isso tinha que estar na placa',
                      nota: 'A Dona Dulce fica no balcão. Jet a R$ 60, para sempre',
                      faz: () => {
                        estado.represa.jetBarato = true;
                      },
                      resposta: [
                        { quem: 'dulce', texto: 'Gostei do menino. Põe o meu nome em cima.' },
                        { quem: 'keila', texto: 'Embaixo.' },
                        { quem: 'dulce', texto: 'Em cima. E pra ele é sessenta.' },
                      ],
                    },
                    {
                      valor: 'segredo',
                      texto: 'Eu não vi nada',
                      nota: 'A Keila fica devendo: três voltas de jet de graça',
                      faz: () => {
                        estado.represa.jetDeGraca += 3;
                      },
                      resposta: [
                        { quem: 'keila', texto: 'Não viu, não ouviu e ganhou três voltas. Some com esse sorriso.' },
                        { quem: 'dulce', texto: 'Eu vou contar na padaria mesmo assim.' },
                      ],
                    },
                  ],
                },
              ],
              () => {
                J.camera.solta(J.jogador);
                R.larga();
                segue();
              },
            ),
        });
      },
    },
    devolveJet,
  ],
  recompensa(d) {
    const s = d.volta;
    const l = [['Treino com a Keila', 6000]];
    if (estado.marcas['aposta-da-keila'] === 'aposta') l.push([`Aposta: ${seg(s)}`, s <= 60 ? 5000 : -5000]);
    if (d.ganhou) l.push(['Ganhou da campeã de 2023', 10000]);
    return l;
  },
  aoFalhar: solta,
  aoConcluir(d) {
    estado.recordes.boias = min(estado.recordes.boias || 999, d.volta);
    cabeca(d.ganhou ? 6 : 3, d.ganhou ? 'Ganhou da campeã de 2023' : 'Perdeu rindo');
  },
  fim: (d) => ({
    titulo: 'Segunda geração',
    texto: d.ganhou
      ? 'Você ganhou da campeã de 2023. Ela pediu revanche e um café.'
      : 'Você perdeu para a mãe da Keila. Na represa isso conta como batismo.',
  }),
};

/** Tempo → medalha e prêmio. A inscrição custa R$ 30. */
const DA_DULCE = 46;
const MEDALHAS = [
  [49, 'Ouro', 13000],
  [54, 'Prata', 8000],
  [61, 'Bronze', 5000],
];
const INSCRICAO = 3000;
const voltaDaKeila = {
  id: 'circuito-das-boias',
  vida: 'honesta',
  tipo: 'rapida',
  repete: true,
  quem: 'keila',
  titulo: 'Circuito das boias',
  pergunta: 'Quero correr o circuito. A inscrição é R$ 30',
  convite: 'Onze boias, um jet e o relógio da Keila',
  requer: (s) => s.missoes['campea-de-2023'] && s.dinheiro >= INSCRICAO,
  refaz: NA_KEILA,
  etapas: [
    {
      tipo: 'falar',
      com: 'keila',
      objetivo: 'Fale com a Keila',
      falas: () => [
        {
          quem: 'keila',
          texto: estado.recordes.boias
            ? estado.recordes.boias < DA_DULCE
              ? `Seu melhor é ${seg(estado.recordes.boias)}. Passou a minha mãe. Ela não me ligou mais.`
              : `Seu melhor é ${seg(estado.recordes.boias)}. O da minha mãe é ${DA_DULCE}. Só pra você ter vergonha.`
            : `Onze boias. Ouro abaixo de 49 segundos. O da minha mãe é ${DA_DULCE}.`,
        },
      ],
    },
    montaJet('jet-do-circuito', 'Suba no jet', 'Trinta reais. Se bater, a boia ganha.'),
    largada('Onze portas, um relógio e a Keila olhando.'),
    circuito({ tempo: 75, falhaTempo: 'Setenta e cinco segundos. A boia chegou antes.' }),
    devolveJet,
  ],
  recompensa(d) {
    const s = d.tempo;
    const M = MEDALHAS.find(([t]) => s <= t);
    return [['Inscrição', -INSCRICAO], M ? [`${M[1]}: ${seg(s)}`, M[2]] : [`Sem medalha: ${seg(s)}`, 0]];
  },
  aoFalhar: solta,
  aoConcluir(d) {
    estado.recordes.boias = min(estado.recordes.boias || 999, d.tempo);
  },
  fim: (d) => ({
    titulo: d.tempo <= MEDALHAS.at(-1)[0] ? 'Tá no pódio' : 'Tá molhado',
    texto: `Seu melhor tempo: ${seg(estado.recordes.boias)}. ${
      estado.recordes.boias < DA_DULCE
        ? 'O recorde da Dona Dulce caiu. Ela pediu recontagem.'
        : `O recorde da Dona Dulce continua ${DA_DULCE}.`
    }`,
  }),
};

export const REPRESA = [gelo, campea, voltaDaKeila];
