// Cânion do Tucano: o eco que responde. Achar um papagaio pelo tempo que o grito leva para voltar e trazer ele no ombro.
import { estado } from '../../nucleo/estado.js';
import { feita, montaJet, solta } from './comum.js';

const NO_DIVINO = { x: 532.4, z: -8.4, yaw: Math.PI };
const BOCA = { x: 773.5, z: -105, r: 9, naAgua: true };
const NO_BAR = { x: 711.4, z: -49.2, r: 7, naAgua: true };
const NO_BALCAO = { x: 688.2, z: -47.7, yaw: Math.PI };
const CONTA = 124000; // o que o Doutor Evaristo bebeu desde março
const ecoDe = (m) => m.jogo.represa.eco;
const meia = (n) => String(n).replace('.', ',');

const PEDIDO = [
  { quem: 'divino', texto: 'Graças a Deus, sô. O cânion estragou.' },
  { quem: 'icaro', texto: 'Cânion estraga?' },
  { quem: 'divino', texto: 'O eco. Faz três semana que ele tá respondendo.' },
  { quem: 'icaro', texto: 'Responder é o trabalho dele, Divino.' },
  { quem: 'divino', texto: 'O trabalho dele é REPETIR. Agora ele dá opinião.' },
  { quem: 'divino', texto: 'Ontem um moço gritou “casa comigo”. O eco respondeu “com couvert, quatro”.' },
  {
    quem: 'divino',
    texto: 'A noiva foi embora com o piloto da outra lancha. E eu ainda dei a volta no lago com ele chorando.',
  },
  { quem: 'icaro', texto: 'E como que eu acho um eco?' },
  {
    quem: 'divino',
    texto: 'Grita e conta. Se a resposta demora, cê tá longe. Se vem em cima da sua fala, cê tá perto.',
  },
  { quem: 'icaro', texto: 'Isso é sabedoria de barqueiro?' },
  { quem: 'divino', texto: 'Isso é física, uai. Quem me ensinou foi o padre.' },
];
const NO_JET = (eco) => [
  { quem: 'loro', texto: 'Boa tarde! Quantas pessoas?' },
  { quem: 'icaro', texto: '… Uma.' },
  { quem: 'loro', texto: 'Coitado! Consumação mínima: um amendoim.' },
  { quem: 'icaro', texto: 'Você que é o eco?' },
  { quem: 'loro', texto: 'Eco é nome artístico. Dose Dupla! Doze anos de balcão, com o Juca.' },
  { quem: 'icaro', texto: 'E por que largou o bar?' },
  { quem: 'loro', texto: 'Lá eu falo e ninguém escuta. Aqui eu falo…' },
  { quem: 'eco', texto: '… aqui eu falo…' },
  { quem: 'loro', texto: '… e alguém RESPONDE! Gente fina! Pensa igualzinho a mim!' },
  { quem: 'icaro', texto: 'É a sua voz, louro. Batendo na pedra.' },
  { quem: 'loro', texto: '… Eu desconfiei. Ninguém é tão simpático assim.' },
  {
    marca: 'volta-do-louro',
    titulo: 'Dose Dupla',
    texto: 'Ele olhou para a pedra. A pedra não falou nada.',
    opcoes: [
      {
        valor: 'saudade',
        texto: 'O Juca tá com saudade',
        nota: 'É verdade. Ele só não fala',
        resposta: [
          { quem: 'loro', texto: 'Ele chorou?' },
          { quem: 'icaro', texto: 'Ele falou que foi o limão.' },
          { quem: 'loro', texto: 'O Juca não chora com limão! Eu conheço o Juca! Toca esse jet!' },
        ],
      },
      {
        valor: 'microfone',
        texto: 'No bar tem microfone',
        nota: 'Você vai se arrepender',
        resposta: [
          { quem: 'loro', texto: '… Com caixa de som?' },
          { quem: 'icaro', texto: 'Uma de cada lado do palco.' },
          { quem: 'loro', texto: 'E eu aqui, me apresentando para PEDRA! Toca esse jet!' },
        ],
      },
      {
        valor: 'amendoim',
        texto: 'Um amendoim por dia. Eu trago',
        nota: 'Trato é trato',
        resposta: [
          { quem: 'loro', texto: 'Com sal?' },
          { quem: 'icaro', texto: 'Com sal.' },
          { quem: 'loro', texto: 'Sem casca?' },
          { quem: 'icaro', texto: 'Não abusa.' },
          { quem: 'loro', texto: 'Fechado! Você, eu levo no coração! E você me leva no OMBRO!' },
        ],
      },
    ],
  },
  () => {
    eco.humor.abre = 1;
  },
  { quem: 'loro', texto: 'E dirige direito! Eu dou NOTA!' },
];
const NO_BALCAO_FALAS = (eco, d) => [
  () => eco.plano(),
  { quem: 'loro', texto: 'CHEGUEI! Quem tá devendo?' },
  () => eco.quadro('todos'),
  { quem: 'juca', texto: 'Dose Dupla! … Três semanas. Três semanas eu falando sozinho com o gelo.' },
  { quem: 'loro', texto: 'E o gelo?' },
  { quem: 'juca', texto: 'Frio.' },
  { quem: 'juca', texto: 'Chega aqui, seu bicho ingrato. … Isso é limão. É limão no olho.' },
  () => eco.plano(),
  {
    quem: 'loro',
    texto:
      d.nota >= 8.5
        ? `Esse aí dirige bem! Nota ${meia(d.nota)}! Só não dou dez para não estragar!`
        : d.nota >= 5
          ? `Nota ${meia(d.nota)} para o piloto! Passou! Passou raspando, igual passou na boia!`
          : `Nota ${meia(d.nota)}! Eu tenho ASA e tive MEDO!`,
  },
  () => eco.quadro('doutor'),
  { quem: 'evaristo', texto: 'Que gritaria é essa? Tem gente tentando beber em paz.' },
  () => eco.plano(),
  { quem: 'loro', texto: 'DOUTOR EVARISTO! NÃO PAGA A CONTA DESDE MARÇO!' },
  () => eco.quadro('doutor'),
  { quem: 'evaristo', texto: 'Este animal está sob efeito de fruta.' },
  () => eco.quadro('cassia'),
  { quem: 'cassia', texto: 'Doutor, eu não posso cobrar ninguém gritando na frente dos outros. É lei.' },
  () => eco.plano(),
  { quem: 'loro', texto: 'DOZE CAIPIRINHAS, QUATRO PORÇÕES E UM PEDALINHO!' },
  () => eco.quadro('cassia'),
  { quem: 'cassia', texto: 'O louro não leu a lei.' },
  () => eco.quadro('doutor'),
  { quem: 'evaristo', texto: 'O pedalinho foi trabalho de campo!' },
  () => eco.quadro('cassia'),
  { quem: 'cassia', texto: 'Mil, duzentos e quarenta. Eu tenho anotado. Só me faltava uma testemunha.' },
  () => eco.quadro('doutor'),
  {
    marca: 'conta-do-doutor',
    titulo: 'Doutor Evaristo',
    texto: 'Ele olhou para a saída. A saída é uma passarela de cinquenta metros. Ele desistiu.',
    opcoes: [
      {
        valor: 'cobra',
        texto: 'Buscar a maquininha',
        nota: '10% da conta são seus: R$ 124',
        resposta: [
          { quem: 'evaristo', texto: 'Débito.' },
          { quem: 'cassia', texto: 'Débito?' },
          { quem: 'evaristo', texto: '… Crédito. Em seis vezes.' },
          { quem: 'loro', texto: 'FRACO!' },
        ],
      },
      {
        valor: 'canto',
        texto: 'Chamar ele num canto, sem plateia',
        nota: 'Ele fica te devendo uma',
        resposta: [
          { quem: 'evaristo', texto: 'Você me chamou de lado. Faz anos que ninguém me chama de lado.' },
          { quem: 'evaristo', texto: 'Eu pago hoje. E a delegada Dalva é minha sobrinha. Guarda isso. Um dia serve.' },
          { quem: 'loro', texto: 'Eu ouvi TUDO!' },
        ],
      },
    ],
  },
  { quem: 'icaro', texto: 'Só uma dúvida. O senhor é doutor em quê?' },
  () => eco.plano(),
  { quem: 'loro', texto: 'DOUTOR É NOME! TÁ NO RG! DOUTOR EVARISTO DA SILVA!' },
  () => eco.quadro('doutor'),
  { quem: 'evaristo', texto: '… Minha mãe tinha ambição.' },
  () => eco.plano(),
  { quem: 'loro', texto: 'TRÊS MALAS! ELA TROUXE TRÊS MALAS!' },
  () => eco.quadro('todos'),
  { quem: 'icaro', texto: 'Quem trouxe?' },
  { quem: 'loro', texto: 'De terno! No cânion! Chorando e comendo BOLO!' },
  { quem: 'juca', texto: 'Ele só repete o que escuta. Alguém foi desabafar com a pedra.' },
  ...(estado.missoes['vista-particular']
    ? [{ quem: 'icaro', texto: 'Essa eu já resolvi, louro. Chegou atrasado.' }]
    : [
        { quem: 'icaro', texto: 'De terno e com bolo… É o Tobias. O noivo do Divino. Quer dizer, o ajudante.' },
        { quem: 'loro', texto: 'Eu dei conselho! Falei: DEZ POR CENTO!' },
      ]),
];

export const eco = {
  id: 'eco-respondao',
  vida: 'honesta',
  tipo: 'secundaria',
  carreira: 'bico',
  quem: 'divino',
  titulo: 'O eco respondão',
  pergunta: 'Cê tá gritando com a pedra, Divino?',
  convite: 'Na marina, o Divino está rouco de tanto discutir com o cânion',
  requer: (s) => feita('gelo-do-divino')(s) && feita('historia-de-pescador')(s),
  refaz: NO_DIVINO,
  aoFalhar(jogo) {
    solta(jogo);
    jogo.represa.eco.larga();
  },
  etapas: [
    { tipo: 'falar', com: 'divino', objetivo: 'Fale com o Divino na marina', falas: PEDIDO },
    montaJet(
      'jet-do-eco',
      'Suba no jet que a Keila emprestou',
      'Se o eco falar mal de mim, eu quero as palavras exatas.',
    ),
    {
      tipo: 'esperar',
      objetivo: 'Grite no cânion e conte. Quanto mais rápido o eco responde, mais perto ele está',
      alvo: (m) => (ecoDe(m).dentro ? null : BOCA),
      aoIniciar: (m) => ecoDe(m).arma(),
      ate: (m) => ecoDe(m).fase === 'ombro',
      radio: [
        {
          perto: { x: BOCA.x, z: BOCA.z, r: 24 },
          quem: 'icaro',
          texto: 'Tá. Gritar com pedra. Minha mãe não pode saber disso.',
        },
      ],
    },
    {
      tipo: 'cena',
      faz(m, segue) {
        const J = m.jogo;
        ecoDe(m).retrato();
        J.pergunta(NO_JET(ecoDe(m)), () => {
          J.camera.solta(J.jogador);
          segue();
        });
      },
    },
    {
      tipo: 'levar',
      viagem: true,
      destino: NO_BAR,
      objetivo: 'Leve o papagaio para o Boia Bar. Ele está dando nota',
      aoIniciar: (m) => ecoDe(m).viaja(),
    },
    {
      tipo: 'cena',
      faz(m, segue) {
        const J = m.jogo;
        const E = ecoDe(m);
        const h = estado.tempo.hora;
        const abre = h >= 2 && h < 10.2 ? 10.2 - h : 0.1;
        const nota = E.nota;
        J.corpo.pula(
          abre,
          abre > 1
            ? 'O bar só abre às dez. Ele contou piada até lá.'
            : 'Ele entrou voando. Você entrou pedindo desculpa.',
          {
            noEscuro() {
              J.represa.marina.recolhe();
              J.represa.bar.entra(0);
              J.reposiciona(NO_BALCAO);
              E.noBalcao();
              E.plateia(true);
            },
            aoVoltar: () =>
              J.pergunta(NO_BALCAO_FALAS(E, { nota }), () => {
                E.plateia(false);
                J.camera.solta(J.jogador);
                m.atual.dados.nota = nota;
                segue();
              }),
          },
        );
      },
    },
  ],
  recompensa: (d) => [
    ['Eco consertado', 6000],
    [`Nota do louro: ${meia(d.nota)}`, Math.round(d.nota * 4) * 100],
    estado.marcas['conta-do-doutor'] === 'cobra' ? ['10% da conta do Doutor', CONTA / 10] : ['O Doutor te deve', 'uma'],
  ],
  fim: {
    titulo: 'Silêncio no cânion',
    texto: 'O eco voltou a repetir, e o balcão voltou a fofocar. O Dose Dupla vende segredo: três reais, em amendoim.',
  },
  depois: (jogo) =>
    jogo.daqui(3, () =>
      jogo.hud.radio('divino', 'Fui lá conferir. Gritei “trem bão” e ele respondeu “trem bão”. Chorei, sô.'),
    ),
};
