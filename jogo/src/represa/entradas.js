// Quem entra onde: a catraca do poço e o portão do Pedra Verde, com o regulamento do Seu Gilmar decorado.
import { estado, movimenta, salva } from '../nucleo/estado.js';
import { dist2d, sorteia } from '../nucleo/util.js';
import { PEDRA_VERDE } from '../mundo/mapa/represa.js';
import { Cancela } from '../mundo/vivo/cancela.js';

const { abs } = Math;
const POCO = 4000;
const VISITA = 10000000; // cem mil reais na conta: artigo da página quatro
const FORA = { x: 733, z: 47.2, yaw: -Math.PI / 2 };

export class Entradas {
  constructor(jogo, P) {
    this.jogo = jogo;
    this.P = P;
    this.braco = new Cancela(jogo.cena, { x: PEDRA_VERDE.x0 + 1.4, z: PEDRA_VERDE.portao.z });
    this.autorizado = false; // entrega com o cliente esperando (missoes/represa.js)
    this.livre = false; // catraca destravada: noite sem ninguém na bilheteria (represa/comadre.js)
    this.invasao = 0;
    jogo.assuntos.gilmar = () => this.gilmar();
  }
  get pagouPoco() {
    return this.livre || estado.represa.poco === estado.tempo.dia;
  }
  /** Morador, visita com dinheiro na conta ou entrega autorizada. */
  get podeEntrar() {
    return (
      this.autorizado || estado.dinheiro >= VISITA || estado.moradia.minhas.some((c) => String(c).startsWith('pedra-'))
    );
  }
  gilmar() {
    const J = this.jogo;
    if (this.podeEntrar)
      return J.conversa('gilmar', [
        {
          quem: 'gilmar',
          texto: sorteia([
            'Doutor! Página um: “sorria para quem pode”. Pode entrar.',
            'Boa tarde. O portão abre sozinho. Eu fico aqui para dar respeito.',
          ]),
        },
      ]);
    J.atende('gilmar', {
      oi: [
        'Visita só com cem mil na conta. Não é preconceito, é regulamento. Página quatro.',
        'Boa tarde. Nome, documento e saldo.',
      ],
      texto: 'Atrás dele, o lago, as mansões e uma cancela de plástico.',
      opcoes: [
        ['E se eu só olhar?', () => J.hud.radio('gilmar', 'Olhar pode. Daqui.')],
        [
          'Quem escreveu esse regulamento?',
          () => J.hud.radio('gilmar', 'Eu. Menos a página quatro. A página quatro foi em assembleia.'),
        ],
        [
          'Vim fazer uma entrega',
          () =>
            J.hud.radio(
              'gilmar',
              'Entrega é artigo doze: foto no portão, e o morador autoriza. Cadê o pedido? Pois é.',
            ),
        ],
      ],
      nada: 'Um dia eu volto',
      sai: ['É o que diz o artigo final: “volte sempre que puder”. O grifo é meu.'],
    });
  }

  ofertas(tenta, j) {
    const c = this.P.catraca;
    if (!j.veiculo && !this.pagouPoco && j.z > c.z - 1.2) {
      const pode = estado.dinheiro >= POCO;
      tenta(dist2d(j.x, j.z, c.x, c.z), 2.2, {
        rotulo: pode ? 'PAGAR ENTRADA, R$ 40' : 'ENTRADA R$ 40: FALTA DINHEIRO',
        forte: 0.6,
        faz: () => pode && this.pagaPoco(),
      });
    }
  }
  pagaPoco() {
    movimenta(-POCO, 'Entrada do Poço do Tucano', 'compra');
    estado.represa.poco = estado.tempo.dia;
    salva();
    this.jogo.hud.aviso('A catraca aceita pix, cartão e choro. O choro ela só devolve.', 3.4);
  }
  passo(dt) {
    const j = this.jogo.jogador;
    // catraca: abre para quem pagou e para quem está saindo
    const c = this.P.catraca;
    const trava = !this.pagouPoco && !(j.z < c.z - 1.3 && dist2d(j.x, j.z, c.x, c.z) < 9);
    c.caixa.topo = trava ? c.y + 1.1 : -99;
    this._portao(dt, j);
  }
  _portao(dt, j) {
    const J = this.jogo;
    const g = this.P.cancela;
    const C = PEDRA_VERDE;
    const seco = !j.nadando && !j.veiculo?.barco;
    const dentro = seco && j.x > C.x0 + 1.6 && j.x < C.x1 && j.z > -6 && j.z < C.z1;
    const d = dist2d(j.x, j.z, g.x + 1.6, g.z);
    const pode = this.podeEntrar;
    const abre = d < 11 && abs(j.z - g.z) < 7 && (pode || dentro);
    this.braco.passo(dt, abre, d < 90);
    const aberta = this.braco.k > 0.45;
    g.caixa.topo = aberta ? -99 : 1.3;
    if (d < 9 && !pode && !dentro) {
      this.espera = (this.espera ?? 0) + dt;
      if (this.espera > 1.2 && !this.falou && !J.dialogo.aberto) {
        this.falou = true;
        J.hud.radio('gilmar', 'Pois não? Morador, visita ou engano?');
      }
    } else if (d > 22) {
      this.espera = 0;
      this.falou = false;
    }
    // pulou o muro ou chegou pela água
    if (!dentro || pode || J.dialogo.aberto || J.cartaoAberto) {
      this.invasao = dentro ? 0 : Math.max(0, this.invasao - dt);
      return;
    }
    const antes = this.invasao;
    this.invasao += dt;
    const passou = (s) => antes < s && this.invasao >= s;
    if (passou(2)) J.hud.radio('gilmar', 'Senhor? O senhor está em desacordo com o artigo nono. “Muro não é escada.”');
    if (passou(13)) J.hud.radio('gilmar', 'Tô indo aí. Devagar, por causa do joelho. Mas tô indo.');
    if (passou(26)) this._bota(j);
  }
  _bota(j) {
    const J = this.jogo;
    const v = j.veiculo;
    this.invasao = 0;
    J.corpo.pula(0.2, 'O Seu Gilmar te acompanhou até a saída, lendo o regulamento em voz alta. Inteiro.', {
      noEscuro: () => {
        if (v) {
          v.leva(FORA.x, FORA.z, FORA.yaw);
          J.camera.corta(FORA.yaw);
        } else J.reposiciona(FORA);
      },
      aoVoltar: () => J.hud.radio('gilmar', 'Quarenta e uma páginas. Da próxima vez, tem prova.'),
    });
  }
  larga() {
    this.invasao = 0;
    this.autorizado = false;
  }
}
