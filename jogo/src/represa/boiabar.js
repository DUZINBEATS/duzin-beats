// O Boia Bar: pulseira na portaria, balcão, pista, camarote e a música que se ouve do lago. Quem barra é o Montanha, em verso.
import { estado, movimenta, noTeste, salva } from '../nucleo/estado.js';
import { som } from '../nucleo/som.js';
import { dist2d, fimDeSemana, limita, reais, sorteia } from '../nucleo/util.js';
import { poeCaixa } from '../mundo/mapa/colisao.js';
import { BAR } from '../mundo/mapa/represa.js';
import { bebe, cabeca, come } from '../vida/corpo.js';
import { estilo } from '../vida/visual.js';
import { dancando } from '../gente/poses/cena.js';
import { PERSONAGENS } from '../gente/personagens.js';
import { atendente, fichas, rodape } from '../lojas/provador.js';
import { cria } from '../tela/hud.js';

const { sin, cos, max, floor, random } = Math;
const PULSEIRA = 8000;
const NO_OLHO = 15000; // o preço que a Tati fala quando não gosta do chinelo
const CAMAROTE = 30000;
const FAMOSO = 5000; // seguidores que valem uma entrada no camarote
const POESIA = [
  '“Pulseira no braço, tristeza no chão. Pode entrar, meu parceiro, mas sem confusão.”',
  '“Passa a gota, passa o rio, passa o moço bem-vestido. Quem não passa é o vazio de quem chega sem ter ido.” Essa eu gostei.',
  '“O bar boia, a vida afunda, a gente aprende a nadar.” Pode entrar. Ainda não achei a última linha.',
];
const DEPOIS = {
  conta: [
    'Quinta eu canto. Couvert quinze reais. Para você, catorze e noventa.',
    '“Contaram meu segredo ao vento. / O vento comprou ingresso.” Valeu, irmão. Eu acho.',
  ],
  guarda: [
    '“Quem guarda o segredo alheio / tem sempre a corda no chão.” O camarote é logo ali.',
    'Irmão. Do Poço eu não sei de nada. E você também não. … Ela tem cantado?',
  ],
};
/** id -> nome, o que dizem dele, preço, fome que mata, bebida, álcool e o quanto alegra */
const CARDAPIO = {
  comer: [
    { nome: 'Porção de tilápia', nota: 'Com limão. O limão é cortesia.', preco: 7800, fome: 42, alegra: 3 },
    { nome: 'Batata com queijo', nota: 'Para dividir. Com quem, é problema seu.', preco: 4800, fome: 27, alegra: 2 },
    { nome: 'Lanche náutico', nota: 'Um X-tudo que fez intercâmbio.', preco: 6200, fome: 46, alegra: 2 },
    { nome: 'Queijo no espeto', nota: 'Viu o fogo de longe.', preco: 1800, fome: 11, alegra: 1 },
  ],
  beber: [
    { nome: 'Água', nota: 'Com gás é o mesmo preço. O gás é de graça lá fora.', preco: 1200, bebida: 9, alegra: 0 },
    { nome: 'Água de coco', nota: 'O coco veio de mais longe que você.', preco: 1800, fome: 3, bebida: 9, alegra: 1 },
    { nome: 'Guaraná Guará', nota: 'Lata pequena, preço de lata grande.', preco: 1400, fome: 3, bebida: 7, alegra: 1 },
  ],
  alcool: [
    { nome: 'Cerveja', nota: 'Trincando. Igual ao seu bolso.', preco: 2200, alcool: 11, alegra: 3 },
    { nome: 'Caipirinha', nota: 'Receita do Juca. O segredo é parar na terceira.', preco: 3200, alcool: 19, alegra: 4 },
    { nome: 'Gin com nome difícil', nota: 'Alecrim, fumaça e prestação.', preco: 4500, alcool: 19, alegra: 4 },
  ],
};
const ABAS = [
  ['comer', 'Comer'],
  ['beber', 'Sem álcool'],
  ['alcool', 'Com álcool'],
];
/** antes do papagaio voltar (missoes/represa/canion.js) */
const SEM_LOURO = [
  'Repara não, eu tô falando sozinho. Eu tinha um papagaio.',
  'Meu louro saiu para comprar amendoim faz três semanas. … É o limão. É limão no olho.',
];
const BALCAO = {
  juca: {
    oi: ['Chegou o moço que chegou. O que vai ser?', 'Gelo eu tenho. Conselho também, mas o conselho é caro.'],
    comer: ['Pediu comida no bar. Sua mãe te criou bem.', 'Sai em dez minutos. Aqui, dez é igual a dois.'],
    beber: ['Sóbrio num barco. Você vai lembrar de tudo, coitado.', 'Boa. Alguém tem que contar a história amanhã.'],
    alcool: ['Devagar, que a escada balança.', 'Essa eu fiz com carinho e pouco limão.'],
    chega: 'O cliente tem sempre razão. Até a terceira dose. Toma esta água, é por conta da casa.',
  },
  cassia: {
    oi: ['Boa tarde. Fala o pedido e não olha a planilha.', 'Pode falar. Eu tô ouvindo e fechando o caixa.'],
    comer: ['Anotado. Se demorar, a culpa é do vento.', 'Mais um. Hoje eu pago a boia.'],
    beber: ['Obrigada por não quebrar meu copo.', 'Anotado.'],
    alcool: ['Bebe e devolve o copo. Copo custa.', 'Anotado. O bom senso não tá no cardápio.'],
    chega: 'Não. Eu vendo bebida, não vendo problema. Toma uma água, essa eu perco no caixa.',
  },
};

export class BoiaBar {
  constructor(jogo, P) {
    this.jogo = jogo;
    this.P = P;
    const m = BAR.passarela.meia;
    this.porta = this._cancela(BAR.passarela.x - m, BAR.passarela.x + m, 15.15, 15.45);
    this.corda = this._cancela(P.vipPorta.x - 0.8, P.vipPorta.x + 0.8, BAR.vip.z1 - 0.12, BAR.vip.z1 + 0.12);
    this.tempo = 0; // segundos lá dentro sem pulseira
    this.trabalha = false; // de bandeja na mão ninguém barra: a corda do camarote abre
    this.folga = false; // o Montanha não está na porta
    this.ultima = -99;
    jogo.assuntos.tati = () => this.tati();
    jogo.assuntos.montanha = () => this.montanha();
    jogo.assuntos.juca = () => this.balcao('juca');
    jogo.assuntos.cassia = () => this.balcao('cassia');
  }
  _cancela(x0, x1, z0, z1) {
    const c = poeCaixa(x0, x1, z0, z1, 2.4, -1.5);
    c.fina = true;
    return c;
  }
  _tranca(c, sim) {
    c.topo = sim ? 2.4 : -99;
    c.base = sim ? -1.5 : -99;
  }
  /** O dia do bar vira às cinco da manhã: quem entrou à noite não paga de novo à meia-noite. */
  get dia() {
    return max(1, estado.tempo.dia - (estado.tempo.hora < 5 ? 1 : 0));
  }
  /** Pulseira do dia. Quem já carregou bandeja aqui é da casa e não paga mais. */
  get pago() {
    return this.daCasa || estado.represa.pulseira === this.dia;
  }
  get daCasa() {
    return !!estado.missoes['quem-segura-a-bandeja'];
  }
  /** Quem guardou o segredo do Montanha não vê corda no camarote. */
  get amigo() {
    return estado.marcas['segredo-da-comadre'] === 'guarda';
  }
  get vip() {
    return estado.represa.vip === this.dia;
  }
  get aberto() {
    const h = estado.tempo.hora;
    return noTeste() || h >= 10 || h < 2;
  }
  /** O DJ toca das onze às duas da manhã. */
  get tocando() {
    const h = estado.tempo.hora;
    return h >= 11 || h < 2;
  }
  entra(preco = PULSEIRA) {
    if (preco) movimenta(-preco, 'Pulseira do Boia Bar', 'compra');
    estado.represa.pulseira = this.dia;
    this.tempo = 0;
    salva();
  }

  tati() {
    const J = this.jogo;
    if (this.pago)
      return J.conversa('tati', [
        {
          quem: 'tati',
          texto: sorteia(
            this.daCasa
              ? ['Funcionário não paga. Também não ganha.', 'Você é da casa. Meus pêsames.']
              : ['Já tem pulseira. Duas fica brega.', 'Vai entrar ou veio me contar seu dia?'],
          ),
        },
      ]);
    if (!this.aberto) return J.conversa('tati', [{ quem: 'tati', texto: 'Fechado. Abre às dez. Eu abro às onze.' }]);
    const paga = (v) => () => {
      this.entra(v);
      J.daqui(0.6, () => J.hud.radio('montanha', sorteia(POESIA)));
    };
    const compra = {
      valor: 'paga',
      texto: 'Me vê uma',
      nota: () => `R$ 80. Você tem ${reais(estado.dinheiro)}`,
      trava: () => estado.dinheiro < PULSEIRA,
      faz: paga(PULSEIRA),
      resposta: [
        {
          quem: 'tati',
          texto: sorteia([
            'Braço. … Pronto. Não molha. É um bar no meio da água, eu sei.',
            'Braço. O outro. … Pronto. Divirta-se. Eu li isso num cartaz.',
          ]),
        },
      ],
    };
    const nada = { valor: 'nao', texto: 'Deixa pra lá', resposta: [{ quem: 'tati', texto: 'Tá.' }] };
    if (estilo() >= 9)
      return J.conversa('tati', [
        {
          quem: 'tati',
          texto: sorteia(['Pulseira. Oitenta.', 'Oitenta. Vale até fechar ou até você passar vergonha.']),
        },
        {
          titulo: 'Tati',
          texto: 'A placa diz R$ 80 e, pela primeira vez hoje, ela diz a mesma coisa.',
          opcoes: [compra, nada],
        },
      ]);
    J.conversa('tati', [
      { quem: 'tati', texto: 'Pulseira. Cento e cinquenta.' },
      {
        titulo: 'Tati',
        texto: 'Ela olhou para a sua roupa antes de falar o preço.',
        opcoes: [
          {
            valor: 'placa',
            texto: 'Na placa tá oitenta',
            resposta: [
              { quem: 'tati', texto: 'A placa não viu seu chinelo.' },
              {
                quem: 'icaro',
                texto: 'Preço anunciado é preço cobrado, moça. É lei. Aprendi vendo minha mãe no mercado.',
              },
              { quem: 'tati', texto: '…' },
              { quem: 'tati', texto: 'Oitenta. Você é advogado ou só é chato?' },
              { quem: 'icaro', texto: 'Chato. Advogado cobra.' },
              () => cabeca(2, 'Defendeu o seu e ganhou'),
              { titulo: 'Tati', texto: 'Ela quase sorriu. Quase.', opcoes: [compra, nada] },
            ],
          },
          {
            valor: 'quieto',
            texto: 'Pagar e ficar quieto',
            nota: 'R$ 150',
            trava: () => estado.dinheiro < NO_OLHO,
            faz: () => {
              paga(NO_OLHO)();
              cabeca(-3, 'Pagou quase o dobro e sabia');
            },
            resposta: [{ quem: 'tati', texto: 'Nem reclamou. Volta sempre.' }],
          },
          nada,
        ],
      },
    ]);
  }
  montanha() {
    const J = this.jogo;
    const segredo = estado.marcas['segredo-da-comadre'];
    const oi = segredo
      ? DEPOIS[segredo]
      : this.pago
        ? PERSONAGENS.montanha.solta
        : [
            '“Sem pulseira, meu amigo, a passarela é parede.” A Tati vende ali do lado.',
            'Pulseira é na cabine. Eu só cuido da porta e da rima.',
            '“Queria poder deixar. Queria. Mas quem quer não é quem abre.” Fala com a Tati.',
          ];
    if (!J.missoes.ofertaDe('montanha')) return J.conversa('montanha', [{ quem: 'montanha', texto: sorteia(oi) }]);
    J.atende('montanha', { oi, texto: 'Ele fechou o caderno para te ouvir.', nada: 'Nada não' });
  }
  /** No balcão: se a pessoa tem um caso para contar, ele vem antes do cardápio. */
  balcao(quem) {
    const J = this.jogo;
    if (!J.missoes.ofertaDe(quem)) return this.cardapio(quem);
    J.atende(quem, { oi: BALCAO[quem].oi, opcoes: [['Ver o cardápio', () => this.cardapio(quem)]] });
  }
  /** Quem disse ao papagaio que o Juca estava com saudade ganha dele a primeira bebida do dia, sem álcool. */
  _cortesia(quem, i) {
    return (
      quem === 'juca' &&
      i.bebida &&
      estado.marcas['volta-do-louro'] === 'saudade' &&
      this.jogo.represa.eco.voltou &&
      this.brinde !== this.dia
    );
  }

  cardapio(quem) {
    const J = this.jogo;
    const F = BALCAO[quem];
    const A = atendente(quem);
    const pe = cria('div.caixa');
    let aba = 'comer';
    const f = J.folha('Boia Bar', null, {
      classe: 'lado',
      fechar: 'Sair',
      pe,
      aoFechar: () => {
        J.semTela = false;
      },
    });
    J.semTela = true;
    const pinta = () => {
      f.corpo.replaceChildren(
        A,
        fichas(
          ABAS.map(([id, nome]) => [id, nome, id === aba]),
          (id) => {
            aba = id;
            pinta();
          },
        ),
        cria(
          'div.prateleira',
          CARDAPIO[aba].map((i) =>
            cria(
              'button.peca',
              [
                cria('b', i.nome),
                cria('small', i.nota),
                cria('span', this._cortesia(quem, i) ? 'Por conta do Juca' : reais(i.preco)),
              ],
              {
                disabled: estado.dinheiro < i.preco && !this._cortesia(quem, i),
                onclick: () => pede(i),
              },
            ),
          ),
        ),
      );
      rodape(pe, { linha: reais(estado.dinheiro), nota: 'no bolso. Toque para pedir.', botoes: [] });
    };
    const pede = (i) => {
      som.clique();
      if (i.alcool && estado.corpo.alcool > 48) {
        come(0, 8);
        A.fala(F.chega);
        return;
      }
      const brinde = this._cortesia(quem, i);
      if (brinde) this.brinde = this.dia;
      else movimenta(-i.preco, `Boia Bar: ${i.nome}`, 'compra');
      come(i.fome ?? 0, i.bebida ?? 0);
      if (i.alcool) bebe(i.alcool, i.alegra);
      else if (i.alegra) cabeca(i.alegra);
      A.fala(brinde ? 'Essa é minha. Você me trouxe o louro, eu te trago o copo.' : F[aba]);
      pinta();
    };
    pinta();
    A.fala(quem === 'juca' && !this.jogo.represa.eco.voltou ? [...F.oi, ...SEM_LOURO] : F.oi);
  }

  danca() {
    const J = this.jogo;
    const j = J.jogador;
    const jeito = floor(random() * 3);
    const a = random() * 6;
    J.trava(true);
    J.semTela = true;
    j.vel = 0;
    j.faz(9, (k, t) => dancando(t, jeito));
    J.camera.planta([j.x + 3, j.y + 1.3, j.z + 3], [j.x, j.y + 1, j.z], 42, (c, pos, mira, t) => {
      const g = a + t * 0.32;
      pos.set(j.x + sin(g) * 3.4, j.y + 1.25 + sin(t * 0.5) * 0.25, j.z + cos(g) * 3.4);
      mira.set(j.x, j.y + 1, j.z);
    });
    J.daqui(8.6, () => {
      J.semTela = false;
      j.solta();
      J.camera.solta(j);
      J.trava(false);
      const primeira = this.dancou !== this.dia;
      this.dancou = this.dia;
      cabeca(primeira ? 6 : 1, primeira ? 'Dançar sem pensar em boleto' : undefined);
      J.hud.radio(
        'pacoca',
        sorteia(
          estilo() < 9
            ? [
                'Olha o moço de chinelo! Esse aí paga as contas dançando!',
                'Quem dança de chinelo não tem medo de nada!',
              ]
            : ['Alô, o estilo chegou! Abre a roda!', 'Esse passo aí eu não sei o nome, mas eu respeito!'],
        ),
      );
    });
  }
  entraVip() {
    const J = this.jogo;
    const fama = estado.rede.seguidores >= FAMOSO;
    if (!fama && !this.amigo) movimenta(-CAMAROTE, 'Camarote do Boia Bar', 'compra');
    estado.represa.vip = this.dia;
    salva();
    J.hud.aviso(
      this.amigo
        ? 'O segurança olhou para o Montanha. O Montanha piscou. A corda caiu.'
        : fama
          ? 'Entrou de graça. Seguidor paga entrada.'
          : 'Camarote liberado até fechar.',
      3,
    );
  }

  /** Está no bar ou no caminho dele, a pé e fora d'água? */
  _dentro(j) {
    if (j.veiculo || j.nadando || j.y > 3) return false;
    const w = BAR.passarela;
    return (
      (j.x > BAR.x0 - 0.5 && j.x < BAR.x1 + 0.5 && j.z > BAR.z0 - 0.5 && j.z < BAR.z1 + 0.5) ||
      (Math.abs(j.x - w.x) < w.meia + 0.3 && j.z >= BAR.z1 && j.z < 14.6)
    );
  }
  ofertas(tenta, j) {
    if (j.veiculo || !this._dentro(j)) return;
    if (!this.pago) {
      const pode = estado.dinheiro >= PULSEIRA;
      tenta(1, 2, {
        rotulo: pode ? 'PAGAR A PULSEIRA, R$ 80' : 'SEM DINHEIRO PARA A PULSEIRA',
        forte: 0.4,
        faz: () => pode && this.entra(),
      });
      return;
    }
    if (this.tocando) tenta(dist2d(j.x, j.z, 701.4, -51.4), 3.3, { rotulo: 'DANÇAR', faz: () => this.danca() });
    const p = this.P.vipPorta;
    if (!this.vip && !this.trabalha) {
      const fama = this.amigo || estado.rede.seguidores >= FAMOSO;
      const pode = fama || estado.dinheiro >= CAMAROTE;
      tenta(dist2d(j.x, j.z, p.x, p.z), 1.7, {
        rotulo: fama ? 'ENTRAR NO CAMAROTE' : pode ? 'CAMAROTE, R$ 300' : 'CAMAROTE: R$ 300 OU 5 MIL SEGUIDORES',
        forte: 0.3,
        faz: () => pode && this.entraVip(),
      });
    }
  }
  passo(dt) {
    const J = this.jogo;
    const j = J.jogador;
    const w = BAR.passarela;
    const pago = this.pago;
    const dentro = this._dentro(j);
    // porta: abre para quem pagou e para quem está saindo
    this._tranca(this.porta, !pago && !(j.z < 15.2 && Math.abs(j.x - w.x) < 4));
    this._tranca(
      this.corda,
      !this.vip && !this.trabalha && !(j.z < BAR.vip.z1 && j.x < BAR.vip.x1 && j.x > BAR.vip.x0),
    );
    const M = J.pessoa('montanha');
    const canto = this.P.porteiro;
    const lugar = pago ? canto : { x: w.x, z: 16, yaw: 0 };
    if (!this.folga && !M.vai && !J.dialogo.aberto && dist2d(M.x, M.z, lugar.x, lugar.z) > 0.3) M.vai = { ...lugar };
    this._musica(dt, j);
    if (!dentro || pago || !this.aberto || J.dialogo.aberto || J.cartaoAberto) {
      if (!dentro) this.tempo = max(0, this.tempo - dt);
      return;
    }
    const antes = this.tempo;
    this.tempo += dt;
    const passou = (s) => antes < s && this.tempo >= s;
    if (passou(1)) J.hud.radio('montanha', 'Chegou pelo lago, é? Bonito. Também paga.');
    if (passou(13)) J.hud.radio('montanha', 'Eu vou contar até dez. Em verso.');
    if (passou(26)) this._bota();
  }
  _bota() {
    const J = this.jogo;
    this.tempo = 0;
    J.corpo.pula(0.1, 'O Montanha te levou no colo até a portaria. E foi recitando no caminho.', {
      noEscuro: () => J.reposiciona({ x: 688.3, z: 20.5, yaw: Math.PI }),
      aoVoltar: () => J.hud.radio('montanha', 'Foi a versão curta. A próxima tem doze estrofes.'),
    });
  }
  /** Lounge de dia, baile do meio da tarde em diante; de longe chega abafado pela água. */
  _musica(dt, j) {
    if ((this.tSom = (this.tSom ?? 0) - dt) > 0) return;
    this.tSom = 0.25;
    const h = estado.tempo.hora;
    const d = dist2d(j.x, j.z, this.P.dj.x, this.P.dj.z);
    if (!this.tocando || d > 130) {
      if (som.tocando) som.musica(null);
      return;
    }
    const baile = h >= 16 || h < 2 || fimDeSemana(estado.tempo.dia);
    som.musica(baile ? 'baile' : 'lounge', limita(1.08 - d / 120, 0, 1) ** 1.6 * 0.85, d > 32 ? 1 : 0);
  }
  larga() {
    this.tempo = 0;
    this.dancou = 0;
    if (som.tocando) som.musica(null);
  }
}
