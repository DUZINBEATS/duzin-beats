// Biscoito: a rede social da Vila. Foto em lugar bom rende biscoito (curtida) e seguidor; quem para de postar, o povo esquece.
// Cada um comenta do seu jeito: as falas ficam em GENTE, por lugar.
import { estado, noTeste, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { PERSONAGENS } from '../gente/personagens.js';
import { cabeca } from '../vida/corpo.js';
import { estilo } from '../vida/visual.js';
import { cria } from '../tela/hud.js';
import { registra, linha, secao, nota, inicial, corDe } from './celular.js';

const { max, min, round, random } = Math;
/** Quantos seguidores uma foto boa traz, para quem tem estilo médio e celular bom. legendas: [texto, quanto pesa] */
const LUGAR = {
  poco: {
    nome: 'Poço do Tucano',
    base: 120,
    legendas: [
      ['A água tá ótima (não sinto minhas pernas)', 1.1],
      ['Trabalhe enquanto eles dormem', 0.9],
      ['Obrigado, Deus, por essa vista', 1],
    ],
  },
  canion: {
    nome: 'Cânion do Tucano',
    base: 90,
    legendas: [
      ['Quinhentos milhões de anos e eu com boleto de ontem', 1.15],
      ['Vista de milionário, saldo de estagiário', 1.05],
      ['Quem acredita sempre alcança', 0.9],
    ],
  },
  boiabar: {
    nome: 'Boia Bar',
    base: 70,
    legendas: [
      ['Uma água aqui é doze reais. Tô olhando pra ela', 1.15],
      ['Vida boa é assim', 0.95],
      ['Só quem é, tá', 1],
    ],
  },
  camarote: {
    nome: 'Camarote do Boia Bar',
    base: 220,
    legendas: [
      ['Camarote hoje, marmita amanhã', 1.1],
      ['Onde eu chego, eu fico', 1],
      ['Deus é bom o tempo todo', 0.95],
    ],
  },
  mirante: {
    nome: 'Mirante do Tucano',
    base: 35,
    legendas: [
      ['Daqui dá pra ver tudo, menos meu futuro', 1.15],
      ['Paz', 0.95],
      ['Subi, cansei, postei', 1.05],
    ],
  },
  pesca: {
    nome: 'Pescaria',
    base: 28,
    legendas: [
      ['Esse eu soltei. Juro', 1.1],
      ['Uns oito quilos. Por aí', 1.15],
      ['Paz, água e mosquito', 0.95],
    ],
  },
};
/** quem -> lugar -> o que essa pessoa escreveria */
const GENTE = {
  mae: {
    poco: 'Meu filho, isso é fundo? Cadê o colete? Bom dia pra todos 🌹',
    canion: 'Capacete serve pra barco? Põe. Bom dia 🌹',
    boiabar: 'Esse copo na sua mão é de quê, Ícaro?',
    camarote: 'Quem é essa gente toda? Você comeu direito?',
    mirante: 'Sai da beirada, menino. Bom dia, grupo 🌹',
    pesca: 'Lava a mão antes de pegar no celular. Bom dia 🌹',
  },
  lurdes: {
    poco: 'Fui aí em 1962. Era de graça.',
    canion: 'Não é fofoca, é informação: esse barqueiro já foi noivo da minha prima.',
    boiabar: 'Oitenta reais pra entrar! Eu sei porque eu sei.',
    camarote: 'Trezentos reais! A Marlene tá sabendo?',
    mirante: 'Daí dá pra ver a casa da minha irmã. Ela não varre.',
    pesca: 'Esse peixe eu conheço. A mãe dele era maior.',
  },
  ruan: {
    poco: 'Nota 4,5. Faltou eu.',
    canion: 'Cenário cinco estrelas. Zagueiro três.',
    boiabar: 'Me chama que eu levo a conta. Pra você pagar.',
    camarote: 'Esqueceu dos amigos. Uma estrela.',
    mirante: 'Subiu de bike? Então respeito. Cinco estrelas.',
    pesca: 'Peixe três estrelas. A história, cinco.',
  },
  zeca: {
    poco: 'Tá rico e não avisou, Asa?',
    canion: 'Com esse fundo eu vendia até curso. Pensa nisso.',
    boiabar: 'Aí sim. Depois eu te apresento o dono. Confia.',
    camarote: 'É ISSO. Esse é o Asa que eu conheço.',
    mirante: 'De cima a gente manda em tudo. Tenho um esquema, rapidinho.',
    pesca: 'Tenho um esquema de peixe, rapidinho. Confia.',
  },
  cida: {
    poco: 'Isso aí dá quantas fornadas?',
    canion: 'Enquanto isso, quarenta pãezinhos esperando entrega.',
    boiabar: 'Com o preço dessa água eu faço três fornadas.',
    camarote: 'Amanhã às seis tem entrega. Sem choro.',
    mirante: 'Bonito. Agora desce, que a massa cresceu.',
    pesca: 'Isso aí recheia uns doze pães. Pequenos.',
  },
  neco: {
    poco: 'Água limpa assim dá até pra ver o defeito no fundo.',
    canion: 'Esse barco tá com barulho de bomba d’água. Dá pra ver pela foto.',
    boiabar: 'Bar que boia é igual carro batido: olha bem embaixo.',
    camarote: 'Sofá branco. Fica pronto quinta, se manchar.',
    mirante: 'Na descida, freia no motor.',
    pesca: 'Olhando daqui: nadadeira traseira desalinhada.',
  },
  bira: {
    poco: 'Cachoeira é samba que Deus batucou.',
    canion: 'Pedra que a água lavrou, virou verso, meu amor.',
    boiabar: 'Aí toca samba ou só esse tum-tum?',
    camarote: 'Quem sobe de elevador desce de escada. Isso dá um refrão.',
    mirante: 'Do alto do morro eu vi o mundo pequenininho. Opa, grupo errado.',
    pesca: 'Quem espera na beira do rio aprende a letra do rio.',
  },
  luana: {
    poco: 'aham. trabalhando, né.',
    canion: 'aham. sozinho, né.',
    boiabar: 'gente bonita aí, hein. aham.',
    camarote: 'sofá bonito. aham.',
    mirante: 'bonito mesmo. a vista, eu digo.',
    pesca: 'o peixe tá com cara de quem já ouviu essa história.',
  },
  tiao: {
    poco: 'Bonito, Isaque.',
    canion: 'Belo lugar, Itamar.',
    boiabar: 'Traiu meu bar, Ismael?',
    camarote: 'Chique, Idalécio.',
    mirante: 'Que altura, Ivonildo.',
    pesca: 'Belo peixe, Ismael. Frito fica melhor.',
  },
  pastora: {
    poco: 'Deus caprichou. Domingo te espero.',
    canion: 'Obra do Senhor. A sua também pode ser. Domingo, sete horas.',
    boiabar: 'Na praça o coral canta de graça, irmão. Deus tá vendo, e eu também.',
    camarote: 'O primeiro banco da capela também é camarote.',
    mirante: 'Elevo os meus olhos para os montes. E pra você, que sumiu.',
    pesca: 'Pedro também pescava. Depois arrumou coisa melhor. Domingo, sete horas.',
  },
};
const CELULAR_VELHO = 0.6; // foto de tela trincada rende menos (os celulares novos vêm depois)
const mil = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1).replace('.', ',')} mil` : n.toLocaleString('pt-BR'));
const conhece = (id) => noTeste() || !!estado.celular.vistos['gente-' + id] || id === 'mae';

export class Rede {
  constructor(jogo) {
    this.jogo = jogo;
    eventos.em('dia', ({ dia }) => {
      const R = estado.rede;
      const ultimo = R.posts[0]?.dia ?? dia;
      if (dia - ultimo > 3) R.seguidores = max(0, round(R.seguidores * 0.98)); // sumiu, perdeu
    });
  }
  /** Quanto rende postar este lugar agora. */
  rende(lugar) {
    const R = estado.rede;
    const v = R.lugares[lugar];
    if (v === estado.tempo.dia) return 0;
    return LUGAR[lugar].base * CELULAR_VELHO * (0.8 + min(estilo(), 50) / 70) * (v ? 0.4 : 1);
  }
  /** A foto já está no celular: escolhe a legenda e posta, ou guarda. aoFim roda quando a folha fecha. */
  oferece(lugar, aoFim) {
    const J = this.jogo;
    const L = LUGAR[lugar];
    const foto = estado.celular.fotos[0];
    if (!this.rende(lugar)) {
      J.hud.aviso('Você já postou daqui hoje. A foto ficou no celular.', 3);
      return aoFim?.();
    }
    const f = J.folha(
      'Biscoito',
      [
        foto && cria('img.post', null, { src: foto, alt: L.nome }),
        cria('p.nota', `${L.nome}. Qual vai ser a legenda?`),
        cria(
          'div.prateleira.legendas',
          L.legendas.map(([texto, peso]) =>
            cria('button.peca', [cria('b', texto)], {
              onclick: () => {
                som.clique();
                f.fecha();
                this.posta(lugar, texto, peso);
              },
            }),
          ),
        ),
      ],
      { classe: 'lado', fechar: 'Só guardar', aoFechar: aoFim },
    );
  }
  posta(lugar, texto, peso = 1) {
    const R = estado.rede;
    const ganhou = max(1, round(this.rende(lugar) * peso * (0.85 + random() * 0.3)));
    const quem = Object.keys(GENTE)
      .filter((id) => PERSONAGENS[id] && conhece(id))
      .sort(() => random() - 0.5)
      .slice(0, 3);
    const id = (R.posts[0]?.id ?? 0) + 1;
    R.posts.unshift({
      id,
      lugar,
      texto,
      dia: estado.tempo.dia,
      hora: estado.tempo.hora,
      biscoitos: round(ganhou * (2.4 + random()) + R.seguidores * (0.08 + random() * 0.06)),
      ganhou,
      falas: quem.map((q) => [q, GENTE[q][lugar]]),
      foto: estado.celular.fotos[0],
    });
    R.posts.length = min(R.posts.length, 14);
    for (const p of R.posts.slice(6)) p.foto = undefined; // foto antiga some do aparelho, o texto fica
    R.seguidores += ganhou;
    R.lugares[lugar] = estado.tempo.dia;
    this.novos = (this.novos ?? 0) + 1;
    cabeca(ganhou > 60 ? 4 : 2, ganhou > 60 ? 'O povo gostou da foto' : undefined);
    salva();
    const J = this.jogo;
    J.hud.aviso(`+${mil(ganhou)} seguidores no Biscoito`, 3);
    quem.slice(0, 2).forEach((q, i) => J.daqui(3.4 + i * 5, () => J.hud.radio(q, GENTE[q][lugar])));
    eventos.emite('postou', { lugar, ganhou, seguidores: R.seguidores });
  }
}

const NIVEL = [
  [0, 'Conhecido na rua de casa'],
  [300, 'Conhecido no bairro'],
  [1500, 'O povo comenta'],
  [5000, 'Entra de graça em camarote'],
  [10000, 'Loja quer pagar para aparecer'],
];
registra({
  id: 'biscoito',
  nome: 'Biscoito',
  cor: '#c9873a',
  tinta: '#3a2009',
  ordem: 2.5,
  icone:
    '<path d="m12 2 2.2 1.6 2.7-.3 1.1 2.5 2.5 1.1-.3 2.7L21.8 12l-1.6 2.4.3 2.7-2.5 1.1-1.1 2.5-2.7-.3L12 22l-2.2-1.6-2.7.3L6 18.2l-2.5-1.1.3-2.7L2.2 12l1.6-2.4-.3-2.7L6 5.8l1.1-2.5 2.7.3z"/><circle cx="8.8" cy="9.4" r="1.3" fill="var(--fundo)"/><circle cx="14.8" cy="8.8" r="1.3" fill="var(--fundo)"/><circle cx="12" cy="13" r="1.3" fill="var(--fundo)"/><circle cx="8.6" cy="15.6" r="1.3" fill="var(--fundo)"/><circle cx="15.4" cy="15.2" r="1.3" fill="var(--fundo)"/>',
  emblema: (jogo) => jogo.rede?.novos ?? 0,
  abre(cel) {
    const R = estado.rede;
    cel.jogo.rede.novos = 0;
    const nivel = NIVEL.filter(([n]) => R.seguidores >= n).at(-1)[1];
    return {
      titulo: 'Biscoito',
      corpo: [
        cria('div.perfil', [
          cria('b', `${mil(R.seguidores)} seguidor${R.seguidores === 1 ? '' : 'es'}`),
          cria('small', nivel),
        ]),
        ...(R.posts.length
          ? R.posts.map((p) =>
              secao(
                null,
                p.foto ? cria('img.post', null, { src: p.foto, alt: LUGAR[p.lugar].nome }) : null,
                cria('p.legenda', p.texto),
                nota(`${LUGAR[p.lugar].nome} · dia ${p.dia} · ${mil(p.biscoitos)} biscoitos`),
                ...p.falas.map(([q, sub]) =>
                  linha({ titulo: PERSONAGENS[q].curto ?? PERSONAGENS[q].nome, sub, ico: inicial(q), cor: corDe(q) }),
                ),
              ),
            )
          : [nota('Você ainda não postou nada. Lugar bonito tem um botão TIRAR FOTO: a represa está cheia deles.')]),
      ],
    };
  },
});
