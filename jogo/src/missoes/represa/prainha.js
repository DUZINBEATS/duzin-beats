// Prainha: história de pescador. Três peixes para a Neuza, e o terceiro toca.
import { estado } from '../../nucleo/estado.js';
import { som } from '../../nucleo/som.js';
import { cabeca } from '../../vida/corpo.js';
import { PEIXES, vale } from '../../vida/pesca.js';
import { feita } from './comum.js';

const NA_BEIRA = { x: 600, z: 15.4, r: 3 };
const TRES = ['tilapia', 'traira', 'celular'];
const LIGACAO = [
  { quem: 'icaro', texto: 'Um celular. Debaixo d’água. Tocando.' },
  {
    marca: 'celular-do-tobias',
    titulo: 'Meu Amor',
    texto: 'Trinta e uma chamadas perdidas. E mais uma agora.',
    opcoes: [
      {
        valor: 'atende',
        texto: 'Atender',
        resposta: [
          { quem: 'marlucia', texto: 'TOBIAS!' },
          { quem: 'icaro', texto: 'Não é o Tobias. É o pescador.' },
          { quem: 'marlucia', texto: 'Que pescador? Cadê o meu marido? A gente casou ontem!' },
          { quem: 'icaro', texto: 'Viram ele correndo por aqui. De terno e com um pedaço de bolo.' },
          { quem: 'marlucia', texto: 'Qual andar do bolo?' },
          { quem: 'icaro', texto: 'Oi?' },
          { quem: 'marlucia', texto: 'O de cima é pra congelar e comer daqui a um ano! Se ele encostou no de cima…' },
          { quem: 'marlucia', texto: 'Se você achar ele, fala que a minha mãe já foi embora.' },
          { quem: 'icaro', texto: 'Foi?' },
          { quem: 'marlucia', texto: 'Fala que foi.' },
        ],
      },
      {
        valor: 'toca',
        texto: 'Deixar tocar',
        resposta: [
          { quem: 'icaro', texto: 'Trinta e duas. Com um dia de casado.' },
          { quem: 'icaro', texto: 'Tobias, meu amigo, corre mais.' },
        ],
      },
    ],
  },
];
export const pescador = {
  id: 'historia-de-pescador',
  vida: 'honesta',
  tipo: 'secundaria',
  carreira: 'bico',
  quem: 'neuza',
  titulo: 'História de pescador',
  pergunta: 'Cadê o peixe, Dona Neuza?',
  convite: 'Na prainha, a Neuza está vendendo só limão',
  requer: feita('gelo-do-divino'),
  refaz: { x: 604, z: 24.6, yaw: 0 },
  etapas: [
    {
      tipo: 'falar',
      com: 'neuza',
      objetivo: 'Fale com a Neuza na prainha',
      falas: [
        { quem: 'neuza', texto: 'Hoje eu tenho limão.' },
        { quem: 'icaro', texto: 'E a tilápia?' },
        { quem: 'neuza', texto: 'O caminhão quebrou na serra. Vinte anos de prainha e eu aqui, vendendo tempero.' },
        { quem: 'icaro', texto: 'Dona Neuza… tem um lago aí atrás.' },
        {
          quem: 'neuza',
          texto: 'Tem. E tem o meu joelho. Toma, era do meu pai. Ele tirou um bicho de dezoito quilos com essa vara.',
        },
        { quem: 'icaro', texto: 'Sério?' },
        { quem: 'neuza', texto: 'Não. Mas ele contava tão bonito.' },
        {
          quem: 'neuza',
          texto:
            'Três peixes. Tilápia e tucunaré são de fora, igual turista: pode trazer. Traíra, piau e lambari estão namorando. Esses você devolve, e sem comentário.',
        },
        { quem: 'icaro', texto: 'E como eu sei a hora de puxar?' },
        { quem: 'neuza', texto: 'Boia que treme é conversa. Boia que some é peixe.' },
      ],
    },
    {
      tipo: 'esperar',
      alvo: (m) => (m.jogo.pesca.f ? null : NA_BEIRA),
      objetivo: 'Pesque três peixes na beira da prainha',
      aoIniciar(m) {
        const P = m.jogo.pesca;
        const d = m.dados;
        estado.represa.vara = true;
        d.peixes = [];
        d.pescou = false;
        P.fila = [...TRES];
        P.aoPegar = (p) => {
          if (p.tipo === 'celular') {
            som.recado();
            m.jogo.pergunta(LIGACAO, () => {
              P.larga();
              d.pescou = true;
            });
          } else
            P.escolhe(p, (destino) => {
              d.peixes.push(p);
              p.destino = destino;
              P.larga();
              m.jogo.hud.objetivo(`Pesque na beira da prainha: ${d.peixes.length} de 3`, m.atual.m.titulo);
              m.jogo.hud.radio(
                'neuza',
                !PEIXES[p.tipo].nativo
                  ? 'Isso! Agora treina a mentira do tamanho.'
                  : destino === 'agua'
                    ? 'Devolveu a noiva. Eu vi daqui.'
                    : 'Eu vi esse, hein! Minha banca é de frente pro lago.',
              );
            });
          return true;
        };
      },
      ate: (m) => m.dados.pescou,
    },
    {
      tipo: 'falar',
      com: 'neuza',
      objetivo: 'Leve o peixe e a novidade para a Neuza',
      aoIniciar: (m) => largaPesca(m.jogo),
      falas: (d) => [
        d.peixes.some((p) => PEIXES[p.tipo].nativo && p.destino === 'balde')
          ? {
              quem: 'neuza',
              texto: 'Essa traíra tá de aliança, menino. Eu devolvo, e a gente finge que foi engano.',
            }
          : { quem: 'neuza', texto: 'Mexeu com a água e a água não reclamou. Gostei.' },
        { quem: 'icaro', texto: 'E o terceiro peixe veio tocando.' },
        {
          quem: 'neuza',
          texto: 'Isso é do Tobias! Ele passou aqui correndo e me perguntou pra que lado ficava longe.',
        },
        { quem: 'icaro', texto: 'E a senhora?' },
        { quem: 'neuza', texto: 'Apontei pro mirante. Mais longe que aquilo, só de ônibus.' },
        { quem: 'neuza', texto: 'A vara é sua. Peixe eu compro todo dia. História eu ouço de graça.' },
      ],
    },
  ],
  recompensa: (d) => [
    ['Salvou o almoço da prainha', 5000],
    ...d.peixes
      .filter((p) => p.destino === 'balde' && !PEIXES[p.tipo].nativo)
      .map((p) => [PEIXES[p.tipo].nome, vale(p)]),
    ['Vara de bambu', 'sua'],
  ],
  aoFalhar: (jogo) => largaPesca(jogo),
  aoConcluir(d) {
    const R = estado.represa;
    R.balde = R.balde.filter((p) => !d.peixes.includes(p));
    cabeca(3, 'Pescar cansa a mão e descansa o resto');
  },
  fim: {
    titulo: 'História de pescador',
    texto:
      'Em qualquer beira de água funda agora aparece PESCAR. E o celular do Tobias continua no seu bolso, tocando de dez em dez minutos.',
  },
};
function largaPesca(jogo) {
  const P = jogo.pesca;
  P.fila = [];
  P.aoPegar = null;
  P.larga();
}
