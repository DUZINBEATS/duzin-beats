// Poço do Tucano: a Comadre. Subir uma trilha de noite para descobrir quem canta na cachoeira, e descer mais rápido do que subiu.
import { estado } from '../../nucleo/estado.js';
import { cabeca, come } from '../../vida/corpo.js';
import { PEDRA } from '../../represa/comadre.js';
import { TRAPICHE } from '../../represa/passeio.js';
import { feita } from './comum.js';

const NA_CASSIA = { x: 690.4, z: -47.7, yaw: Math.PI };
const comadreDe = (m) => m.jogo.represa.comadre;
const CONTAR = 20000;
const GUARDAR = 6000;

const PEDIDO = [
  { quem: 'cassia', texto: 'Você tem medo de alma penada?' },
  { quem: 'icaro', texto: 'Depende. Ela paga quanto?' },
  { quem: 'cassia', texto: 'Ela não paga. Ela me custa. O passeio noturno no Poço dava trezentos por noite.' },
  { quem: 'cassia', texto: 'Faz duas semanas que uma mulher canta na cachoeira. Agora não vai mais ninguém.' },
  { quem: 'cassia', texto: 'O povo chama de Comadre do Poço. Eu chamo de prejuízo com véu.' },
  { quem: 'juca', texto: 'Eu ouvi. E eu estava sóbrio. Essa foi a pior parte.' },
  { quem: 'icaro', texto: 'Manda o Montanha. Aquilo ali assusta até assombração.' },
  { quem: 'cassia', texto: 'Mandei. Ele falou que tem dentista.' },
  { quem: 'icaro', texto: 'De noite?' },
  { quem: 'cassia', texto: 'Toda noite. Coitado. Deve ser um dente enorme.' },
  { quem: 'cassia', texto: 'Descobre quem é. Se for gente, eu cobro aluguel. Se for alma, eu cobro ingresso.' },
  { quem: 'cassia', texto: 'Duzentos pela verdade.' },
  { quem: 'icaro', texto: 'E por uma mentira?' },
  { quem: 'cassia', texto: 'Sessenta. Mentira aqui é tabelada. Come isto antes de ir, que susto em jejum dá azia.' },
  () => come(22, 6),
];
const NO_TRAPICHE = [
  { quem: 'divino', texto: 'Pronto. Poço do Tucano, de noite. Só eu sou doido de vir. Eu e ocê.' },
  { quem: 'icaro', texto: 'Desce também, uai.' },
  { quem: 'divino', texto: 'Cê vai. Eu fico. Alguém tem que ficar pra contar.' },
  { quem: 'icaro', texto: 'E se eu não voltar?' },
  { quem: 'divino', texto: 'Aí a história fica melhor.' },
];
const naPedra = (c) => [
  { quem: 'comadre', texto: 'Quem perturba o pranto da Comadre?' },
  { quem: 'icaro', texto: 'B-boa noite. É da parte do bar. A senhora tem pulseira?' },
  { quem: 'comadre', texto: '… Irmão?' },
  () => c.revela(),
  { quem: 'icaro', texto: 'MONTANHA?!' },
  { quem: 'montanha', texto: 'Fala baixo. A pedra devolve.' },
  { quem: 'icaro', texto: 'Cê tá de terno, numa cachoeira, com um lençol na cabeça.' },
  { quem: 'montanha', texto: 'É ensaio geral. O lençol é por causa do ouvido. Entra água e eu desafino.' },
  { quem: 'icaro', texto: 'E o dentista?' },
  { quem: 'montanha', texto: 'Não existe dentista, irmão. Existe vergonha.' },
  { quem: 'montanha', texto: 'No bar, se eu recito alto, acham que é ameaça. Se eu canto, descem do barco andando.' },
  { quem: 'montanha', texto: 'Aqui ninguém reclama.' },
  { quem: 'icaro', texto: 'Aqui ninguém VEM, Montanha. Cê espantou a represa inteira.' },
  { quem: 'montanha', texto: '… Com a voz?' },
  { quem: 'icaro', texto: 'Com a voz, o lençol e os dois metros.' },
  { quem: 'montanha', texto: 'Domingo eu ia cantar para a Tati. Eu faço fino porque, no meu tom, copo racha.' },
  () => c.outra(),
  { quem: 'icaro', texto: 'Essa parte tá bonita. Continua.' },
  { quem: 'montanha', texto: 'Irmão.' },
  { quem: 'montanha', texto: 'Eu tô de boca fechada.' },
  { quem: 'icaro', texto: '…' },
  { quem: 'icaro', texto: 'Então quem que…' },
];
const NO_BARCO = (c) => [
  { quem: 'divino', texto: 'Uai. Já? E de onde saiu esse armário molhado?' },
  { quem: 'montanha', texto: 'Liga o motor.' },
  { quem: 'icaro', texto: 'Liga o motor, Divino!' },
  () => c.noPortao(),
  { quem: 'divino', texto: 'Calma, sô. E a moça? Num vem junto, não?' },
  { quem: 'icaro', texto: 'Que moça?' },
  { quem: 'divino', texto: 'A de branco. Ali, atrás docês.' },
  () => c.deFrente(),
  { quem: 'montanha', texto: '“Pega, motor. Pega, motor. / Pega, pelo amor de…”' },
];
const RELATORIO = [
  { quem: 'cassia', texto: 'Um voltou branco e o outro voltou molhado. Fala.' },
  {
    marca: 'segredo-da-comadre',
    titulo: 'Cássia',
    texto: 'Lá na porta, o Montanha está olhando para o próprio sapato.',
    opcoes: [
      {
        valor: 'conta',
        texto: 'Era o Montanha, ensaiando',
        nota: 'R$ 200',
        resposta: [
          { quem: 'cassia', texto: 'O MEU Montanha?' },
          { quem: 'icaro', texto: 'De lençol.' },
          { quem: 'cassia', texto: 'E ele canta bem?' },
          { quem: 'icaro', texto: 'Canta. O problema é esse.' },
          {
            quem: 'cassia',
            texto: 'Então quinta ele canta aqui. Couvert de quinze reais. A assombração virou receita.',
          },
          { quem: 'montanha', texto: 'Você contou, irmão. … Quinze? Eu valho QUINZE reais?' },
        ],
      },
      {
        valor: 'guarda',
        texto: 'Era vento',
        nota: 'R$ 60, e o Montanha te deve uma',
        resposta: [
          { quem: 'cassia', texto: 'Vento.' },
          { quem: 'icaro', texto: 'Com letra e tudo.' },
          { quem: 'cassia', texto: 'Sessenta. Vento não emite nota.' },
          {
            quem: 'montanha',
            texto: '“Amigo é quem viu o tamanho / e não contou a altura.” A corda do camarote, para você, é enfeite.',
          },
          () => cabeca(3, 'Guardou um segredo de dois metros'),
        ],
      },
    ],
  },
  { quem: 'cassia', texto: 'E depois que você chegou lá, ele parou de cantar?' },
  { quem: 'icaro', texto: 'Ele parou.' },
  { quem: 'cassia', texto: 'Como assim, “ele”?' },
  { quem: 'icaro', texto: 'Boa noite, Cássia.' },
];

export const comadre = {
  id: 'comadre-do-poco',
  vida: 'honesta',
  tipo: 'secundaria',
  carreira: 'bico',
  quem: 'cassia',
  titulo: 'A Comadre do Poço',
  pergunta: 'Que cara é essa, Cássia?',
  convite: 'No Boia Bar, a Cássia está fazendo conta e olhando para a água',
  requer: feita('quem-segura-a-bandeja'),
  refaz: (jogo) => jogo.represa.comadre.ponto,
  aoFalhar: (jogo) => jogo.represa.comadre.larga(),
  etapas: [
    { tipo: 'falar', com: 'cassia', objetivo: 'Fale com a Cássia no balcão do Boia Bar', falas: PEDIDO },
    {
      tipo: 'cena',
      faz(m, segue) {
        const J = m.jogo;
        const h = estado.tempo.hora;
        J.corpo.pula(h > 4 && h < 21.6 ? 21.7 - h : 0.3, 'O Divino falou “tô chegando”. E chegou. No tempo dele.', {
          noEscuro: () => {
            J.reposiciona(TRAPICHE.pe);
            J.represa.passeio.encosta();
            comadreDe(m).arma();
          },
          aoVoltar: () => {
            J.camera.planta([623.4, 1.75, -93.6], [627.6, 0.35, -98.2], 44);
            J.pergunta(NO_TRAPICHE, () => {
              J.camera.solta(J.jogador);
              segue();
            });
          },
        });
      },
    },
    { tipo: 'ir', destino: { x: 609.6, z: -133.4, r: 2.6 }, objetivo: 'Suba a trilha até o Poço' },
    {
      tipo: 'fazer',
      em: { ...PEDRA, r: 5.4 },
      apé: true,
      vel: 2.6,
      semMarco: true,
      rotulo: 'CHAMAR A MOÇA',
      objetivo: 'Tem alguém cantando na pedra. Vá até lá',
      faz: (m, segue) => m.jogo.conversa('montanha', naPedra(comadreDe(m)), segue),
    },
    {
      tipo: 'fazer',
      em: { ...TRAPICHE.pe, r: 3.6 },
      apé: true,
      vel: 99,
      rotulo: 'PULAR NA LANCHA',
      objetivo: 'CORRE para a lancha!',
      tempo: 72,
      falhaTempo: 'Ela te alcançou. Queria saber se você canta. Você cantou.',
      volta: 4,
      aoIniciar: (m) => comadreDe(m).foge(),
      faz(m, segue) {
        const J = m.jogo;
        const c = comadreDe(m);
        c.barco();
        J.pergunta(NO_BARCO(c), () =>
          J.corpo.pula(0.4, 'O Divino fez em quatro minutos o que ele faz em quinze. E não contou história nenhuma.', {
            noEscuro() {
              c.larga();
              J.reposiciona(NA_CASSIA);
            },
            aoVoltar: segue,
          }),
        );
      },
    },
    { tipo: 'falar', com: 'cassia', auto: true, objetivo: 'Conte para a Cássia o que você viu', falas: RELATORIO },
  ],
  recompensa: () => [
    estado.marcas['segredo-da-comadre'] === 'conta' ? ['Pela verdade', CONTAR] : ['Vento, sem nota fiscal', GUARDAR],
  ],
  aoConcluir: () => cabeca(3, 'Uma história para contar até a velhice'),
  fim: {
    titulo: 'Caso encerrado',
    texto: 'Uma das vozes era o Montanha. A outra, ninguém achou para cobrar aluguel.',
  },
};
