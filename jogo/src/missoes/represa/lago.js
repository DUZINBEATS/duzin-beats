// Lago: a campeã de 2023. Treino contra o relógio, corrida contra uma máscara roxa e, depois, o circuito para repetir.
import { estado } from '../../nucleo/estado.js';
import { valor } from '../../nucleo/util.js';
import { som } from '../../nucleo/som.js';
import { cabeca } from '../../vida/corpo.js';
import { PORTAS } from '../../represa/regata.js';
import { devolveJet, feita, montaJet, regata, seg, solta } from './comum.js';

const { min } = Math;
const NA_KEILA = { x: 535.4, z: -8.2, yaw: Math.PI };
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
export const campea = {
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
    largada(
      'Um jet roxo encostou do seu lado. Boné, óculos, máscara de pescador até o olho. Não falou nada. Só acelerou.',
      'dulce',
    ),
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
        J.corpo.pula(0.02, 'A campeã de 2023 desligou o motor e tirou a máscara de pescador.', {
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
export const voltaDaKeila = {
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
