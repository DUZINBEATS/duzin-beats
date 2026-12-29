// O eco do cânion: grite e conte. Quanto mais depressa a resposta volta, mais perto está quem responde, e quem responde é um papagaio.
// Na história ele foge de galho em galho e desce o lago no ombro do Ícaro; depois dela, mora no balcão do Boia Bar e o cânion volta a repetir direito.
import { estado, movimenta } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { dist2d, limita, sorteia } from '../nucleo/util.js';
import { BAR, LINHA_DO_CANION } from '../mundo/mapa/represa.js';
import { LOURO, Passaro } from '../mundo/vivo/passaro.js';
import { cabeca } from '../vida/corpo.js';
import { PERSONAGENS } from '../gente/personagens.js';

const { sin, cos, atan2, abs, max, min, round, hypot } = Math;
const PERTO = 17; // a que distância ele se entrega
const AMENDOIM = 300;
/** onde ele mora: no balcão, entre o Juca e a Cássia */
const POLEIRO = { x: 688.55, y: BAR.y + 1.14, z: -49.05, yaw: 0.1 };

/** [o que ele grita, sílabas, o que volta] */
const RESPONDE = [
  ['Ôôôô!', 2, 'Tá chamando quem?'],
  ['Tem alguém aí?', 4, 'Tem fila!'],
  ['Quem é você?', 3, 'Mesa oito!'],
  ['Cadê o eco?', 4, 'Foi almoçar!'],
  ['Eu te ouvi!', 4, 'Ouviu nada!'],
  ['Repete comigo!', 5, 'Repete você!'],
  ['Bom dia!', 3, 'Dez por cento!'],
  ['Desce daí!', 4, 'Desce mais uma!'],
  ['Quanto é um mais um?', 6, 'Com couvert, quatro!'],
  ['Fala alguma coisa bonita!', 8, 'Caipirinha de maracujá!'],
  ['Eu vou aí, hein!', 5, 'Traz gelo!'],
  ['Você é um eco ou não é?', 8, 'Isso é com a gerência!'],
];
const REPETE = [
  ['Ôôôô!', 2, 'ôôô… ôôô…'],
  ['Tem alguém aí?', 4, '…guém aí… …aí…'],
  ['Trem bão!', 2, '…em bão… …bão…'],
  ['Eu sou o Asa!', 5, '…ou o Asa… …asa…'],
  ['Eu vou ficar rico!', 6, '…car rico… …rico…'],
  ['Mãe, tô bem!', 3, '…tô bem… …bem…'],
];
/** o que ele solta no ombro, a caminho do bar */
const SEGREDOS = [
  'O Montanha chora em propaganda de margarina!',
  'A Tati sorriu em 2019! Eu vi! Era soluço!',
  'O Paçoca só tem três músicas! TRÊS!',
  'A Cássia conversa com a calculadora! E ela RESPONDE!',
  'O jacaré do Divino era um tronco! Eu conheço o tronco!',
];
const PRESSA = [
  'DEVAGAR! Eu sou passarinho de GAIOLA!',
  'Minha pena! Aquela era a de domingo!',
  'Isso é jet ou é processador de papagaio?',
];
const LERDEZA = [
  'Se eu soubesse, tinha vindo voando.',
  'O caranguejo passou. De costas.',
  'Acelera, que o amendoim vence em março!',
];
/** Fofoca por um amendoim: quase todas servem para alguma coisa. [texto, quando vale] */
const FOFOCA = [
  ['Cinco mil seguidores e a corda do camarote cai SOZINHA!', () => estado.rede.seguidores < 5000],
  ['Foto no Poço dá mais biscoito! Foto no camarote dá mais AINDA!', () => estado.rede.seguidores < 5000],
  ['A Neuza empresta a vara! O peixe não empresta NADA!', () => !estado.represa.vara],
  ['O Tobias tá no mirante! Vendendo a VISTA! Cinco reais!', () => !estado.missoes['vista-particular']],
  ['Tem senhora sozinha na mansão! Oito quartos e um café frio!', () => !estado.missoes['pagina-quatro']],
  ['Cem mil na conta e o Gilmar abre a cancela SORRINDO!', () => estado.dinheiro < 1e7],
  ['O Wanderley olha primeiro pro PÉ! Vai de sapato!'],
  ['O Neco fala “quinta”! Nunca fala QUAL quinta!'],
  ['O Juarez faz carnê até de PÃO!'],
  ['A Lurdes sabe de tudo! E eu sei da LURDES!'],
  ['O Doutor é DOUTOR no RG! Só no RG!'],
  ['O Régua corta “só o pezinho” e entrega OUTRA PESSOA!'],
];
const NO_MICROFONE = [
  'ATENÇÃO, MESA OITO! A CONTA ESTÁ ESFRIANDO!',
  'ACHARAM UMA DENTADURA NO SOFÁ DO CAMAROTE! ELA ESTÁ SORRINDO!',
  'QUEM PEDIU GELO JÁ PODE BEBER A ÁGUA!',
  'PROMOÇÃO! PAGUE DOIS E LEVE UM! LEVE UM!',
  'O DONO DA LANCHA BRANCA FAVOR ACORDAR!',
];
const NO_OMBRO = {
  poco: 'Aqui tem mulher que canta. Eu não venho de noite. Eu tenho PENA.',
  mirante: 'Bonito. Eu vejo isso toda vez que eu voo. Você não sabe o que perde.',
  marina: 'Cheiro de gasolina e boleto!',
  prainha: 'Sol, areia e gente pelada de juízo!',
  canion: 'Foi aqui que eu fiz carreira solo.',
};
const LUGARES = [
  ['poco', 610, -137, 16],
  ['mirante', 528, -81, 14],
  ['marina', 548, -4, 26],
  ['prainha', 628, 24, 34],
];

/** nome -> câmera, alvo, abertura */
const QUADRO = {
  todos: [[690.7, 1.3, -46.2], [686.9, 0.72, -49.4], 46],
  cassia: [[689.4, 1.12, -47.9], [690.9, 1.05, -50.1], 32],
  doutor: [[685.1, 1.05, -49.5], [682.85, 0.98, -51], 34],
};

/** Está entre os paredões? */
function noCanion(j) {
  if (j.z > -98) return false;
  for (let i = 1; i < LINHA_DO_CANION.length; i++) {
    const [ax, az, ar] = LINHA_DO_CANION[i - 1];
    const [bx, bz, br] = LINHA_DO_CANION[i];
    const k = limita(((j.x - ax) * (bx - ax) + (j.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    if (hypot(j.x - ax - (bx - ax) * k, j.z - az - (bz - az) * k) < ar + (br - ar) * k + 5) return true;
  }
  return false;
}

export class Eco {
  constructor(jogo, P) {
    this.jogo = jogo;
    this.galhos = P.galhos;
    this.louro = new Passaro(jogo.cena, LOURO);
    this.t = 0;
    this.k = 0;
    this.fase = null; // null | 'caca' | 'ombro' | 'balcao'
    this.passeia = false; // no ombro sem história nenhuma, só de companhia
    this.pousado = null; // { x, y, z, yaw }
    this.voo = null; // { a, b, c | () => c, t, dur, fim }
    this.espera = null; // a resposta que está vindo
    this.humor = { olha: 0, quer: 0, abre: 0, t: 0 };
    eventos.em('batida', (e) => this._sacode(e, 2.2, 'PÕE NA CONTA DELE!'));
    eventos.em('solavanco', (e) => this._sacode(e, 0.35));
  }
  get dentro() {
    return noCanion(this.jogo.jogador);
  }
  get voltou() {
    return !!estado.missoes['eco-respondao'];
  }
  /** O que o Ícaro prometeu para ele voltar. */
  get trato() {
    return estado.marcas['volta-do-louro'];
  }

  // ---------------------------------------------------------------- gritar e contar
  /** Procurar: ele começa longe e foge duas vezes. */
  arma() {
    this.larga();
    this.fase = 'caca';
    this.achou = 0;
    this.gritos = 0;
    this.antes = 0;
    this.galho = sorteia([1, 2]);
    this.pousado = this.galhos[this.galho];
  }
  _grita() {
    const J = this.jogo;
    const j = J.jogador;
    const lista = this.voltou && this.fase !== 'caca' ? REPETE : RESPONDE;
    const [grito, n, volta] = lista[this.k++ % lista.length];
    const onde = this.fase === 'caca' ? this.louro.raiz.elements : null;
    const d = onde ? dist2d(j.x, j.z, onde[12], onde[14]) : 34 + 20 * abs(sin(this.k * 2.3));
    J.hud.balao(j, grito, 2.05, 1.9);
    som.grito(205, n);
    this.gritos++;
    this.espera = { t: 0, seg: 0.34 + d * 0.021, d, volta, n };
  }
  _responde(e) {
    const J = this.jogo;
    const caca = this.fase === 'caca';
    const honesto = this.voltou && !caca;
    const f = limita(1.15 - e.d / 110, 0.25, 1);
    som.grito(honesto ? 205 : 640, honesto ? 2 : min(6, e.n + 1), f * (honesto ? 0.4 : 0.9), honesto ? 2 : 1);
    J.hud.contagem(e.seg.toFixed(1).replace('.', ',') + ' s');
    if (caca && !this.voo && e.d < PERTO) return this._achou();
    J.hud.radio('eco', e.d < 40 && !honesto ? e.volta.toUpperCase() : e.volta);
    if (!caca || this.voo) return;
    const dif = e.seg - this.antes;
    if (this.antes && abs(dif) > 0.12)
      J.hud.aviso(dif < 0 ? 'Respondeu mais rápido: esquentou' : 'Demorou mais: esfriou', 2.2);
    this.antes = e.seg;
    if (this.gritos === 6)
      J.daqui(2.5, () => {
        if (this.fase === 'caca') J.hud.radio('divino', 'Cê já gritou seis vez, sô. Olha os galho seco no paredão!');
      });
  }
  /** Chegou perto: ele sai voando por cima da sua cabeça. Na terceira vez, o cansaço ganha. */
  _achou() {
    const J = this.jogo;
    const j = J.jogador;
    const jet = j.veiculo?.jet;
    if (this.achou >= 2 && !jet) return J.hud.radio('eco', 'SOBE NESSE BARCO! Eu converso, mas eu não NADO!');
    this.achou++;
    this.gritos = this.antes = 0;
    som.asas();
    const a = this.pousado;
    const de = [a.x, a.y, a.z];
    const cima = [j.x, j.y + 3.3, j.z];
    if (this.achou < 3) {
      this.galho = this.achou === 1 ? 0 : 3;
      const g = this.galhos[this.galho];
      this._voa(
        de,
        cima,
        () => [g.x, g.y, g.z],
        11,
        () => {
          this.pousado = g;
        },
      );
      J.hud.radio('eco', this.achou === 1 ? 'MAIS UMA! MAIS UMA!' : 'FECHA A CONTA! FECHA A CONTA!');
      const fala =
        this.achou === 1
          ? 'Passou um trem verde na minha cabeça!'
          : 'É um papagaio. Eu tô perdendo discussão para um PAPAGAIO.';
      J.daqui(2.4, () => this.fase === 'caca' && J.hud.radio('icaro', fala));
      return;
    }
    J.hud.radio('eco', 'TÁ BOM! TÁ BOM! Alguém aí tem amendoim?');
    this._voa(
      de,
      [j.x, j.y + 3, j.z + 2],
      () => this._ombro(j),
      9,
      () => {
        this.fase = 'ombro';
      },
    );
  }
  _voa(a, b, c, vel, fim) {
    const d = c();
    const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + hypot(d[0] - b[0], d[1] - b[1], d[2] - b[2]);
    this.pousado = null;
    this.voo = { a, b, c, t: 0, dur: limita(l / vel, 1.1, 6), fim };
  }

  // ---------------------------------------------------------------- no ombro
  /** Ombro esquerdo no mundo: o corpo desenhado diz onde está; sem corpo na tela, um lugar por perto serve. */
  _ombro(j) {
    const p = this.peito;
    if (p) return [0, 4, 8].map((i) => p[i] * 0.165 + p[i + 1] * 0.272 + p[i + 2] * -0.012 + p[i + 3]);
    return [j.x + cos(j.yaw) * 0.17, j.y + 1.42, j.z - sin(j.yaw) * 0.17];
  }
  _sacode(e, quanto, grito) {
    if (this.fase !== 'ombro' || e.veiculo !== this.jogo.jogador.veiculo) return;
    this.humor.abre = 1;
    this.tira = (this.tira ?? 0) + (e.forca ?? 0.5) * quanto;
    if (grito && !this.passeia && this.mudo <= 0) this._diz(grito);
  }
  _diz(texto, mudo = 5.5) {
    this.mudo = mudo;
    this.jogo.hud.radio('loro', texto);
  }
  /** A viagem até o bar vale nota: batida, solavanco e pressa descontam. */
  viaja() {
    this.fase = 'ombro';
    this.tira = 0;
    this.mudo = 3;
    this.lerdo = 0;
    this.i = 0;
  }
  get nota() {
    return limita(round((10 - (this.tira ?? 0)) * 2) / 2, 1, 10);
  }
  _viagem(j, dt) {
    const v = j.veiculo;
    if (!v) return;
    this.mudo -= dt;
    if (v.rapidez > 14.5) this.tira += dt * 0.32;
    this.lerdo = v.rapidez < 3 ? this.lerdo + dt : 0;
    if (this.mudo > 0) return;
    if (v.rapidez > 14.5) this._diz(PRESSA[this.i++ % PRESSA.length], 7);
    else if (this.lerdo > 5) this._diz(LERDEZA[this.i++ % LERDEZA.length], 9);
    else if (v.rapidez > 5) this._diz(SEGREDOS[this.i++ % SEGREDOS.length], 6.5);
  }

  // ---------------------------------------------------------------- morando no bar
  noBalcao() {
    this.fase = 'balcao';
    this.voo = null;
    this.pousado = POLEIRO;
  }
  /** Os outros do balcão, cada um no seu enquadramento. */
  quadro(nome) {
    const [pos, alvo, fov] = QUADRO[nome];
    this.jogo.camera.planta(pos, alvo, fov);
  }
  /** O Doutor fica no banco dele até a história acabar, seja a hora que for. */
  plateia(sim) {
    const d = this.jogo.pessoa('evaristo');
    Object.assign(d, sim ? { das: 0, ate: 48 } : { das: PERSONAGENS.evaristo.das, ate: PERSONAGENS.evaristo.ate });
  }
  /** Os dois no jet, de frente, com o jet parando. */
  retrato() {
    const J = this.jogo;
    const v = J.jogador.veiculo;
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const em = (lado, sobe, frente) => [v.x + c * lado + s * frente, v.y + sobe, v.z - s * lado + c * frente];
    v.v *= 0.25;
    v.lat = v.giro = 0;
    J.camera.planta(em(1.05, 1.12, 1.35), em(0.1, 0.98, -0.3), 40, (cam, pos, mira) => {
      pos.set(...em(1.05, 1.12, 1.35));
      mira.set(...em(0.1, 0.98, -0.3));
    });
  }
  /** Fala dele com a cara dele na tela. */
  plano() {
    const p = POLEIRO;
    this.jogo.camera.planta([p.x + 0.55, p.y + 0.34, p.z + 1.05], [p.x - 0.02, p.y + 0.13, p.z], 32);
    this.humor.abre = 0.8;
  }
  _papo() {
    const J = this.jogo;
    const j = J.jogador;
    const hoje = J.represa.bar.dia;
    const gratis = this.trato === 'amendoim' && this.brinde !== hoje;
    this.plano();
    j.yaw = atan2(POLEIRO.x - j.x, POLEIRO.z - j.z);
    J.pergunta(
      [
        {
          quem: 'loro',
          texto: sorteia([
            'Olha quem chegou! O jet!',
            'Boa tarde! Mesa para um? Coitado!',
            'Consumação mínima: um amendoim!',
          ]),
        },
        {
          titulo: 'Dose Dupla',
          texto: 'Doze anos de balcão. Ele não guarda segredo: ele guarda preço.',
          opcoes: [
            {
              valor: 'amendoim',
              texto: gratis ? 'O amendoim de hoje' : 'Dar um amendoim',
              nota: gratis ? 'Trato é trato' : 'R$ 3 por uma fofoca',
              trava: () => !gratis && estado.dinheiro < AMENDOIM,
              faz: () => {
                if (gratis) {
                  this.brinde = hoje;
                  cabeca(3, 'Um papagaio te esperando no balcão');
                } else movimenta(-AMENDOIM, 'Amendoim do louro', 'compra');
              },
              resposta: () => {
                const l = FOFOCA.filter(([, se]) => !se || se());
                return [{ quem: 'loro', texto: l[this.k++ % l.length][0] }];
              },
            },
            {
              valor: 'ombro',
              texto: 'Vamos dar uma volta?',
              nota: 'Ele vai no seu ombro',
              se: () => this.trato === 'amendoim',
              faz: () => {
                this.passeia = true;
              },
              resposta: [{ quem: 'loro', texto: 'Juca, fecha meu caixa! Eu vou para a RUA!' }],
            },
            {
              valor: 'nada',
              texto: 'Só vim te ver',
              resposta: [{ quem: 'loro', texto: 'Olhar é de graça. Voltar é que é CARO!' }],
            },
          ],
        },
      ],
      () => {
        J.camera.solta(j);
        if (!this.passeia) return;
        const p = POLEIRO;
        this.mudo = 14;
        this._voa(
          [p.x, p.y, p.z],
          [j.x + 0.5, j.y + 2.5, j.z],
          () => this._ombro(j),
          4,
          () => {
            this.fase = 'ombro';
          },
        );
      },
    );
  }
  _companhia(j, dt) {
    this.mudo -= dt;
    if (this.mudo > 0) return;
    const aqui = LUGARES.find(([, x, z, r]) => dist2d(j.x, j.z, x, z) < r)?.[0] ?? (noCanion(j) ? 'canion' : null);
    if (!aqui || aqui === this.lugar) return;
    this.lugar = aqui;
    this._diz(NO_OMBRO[aqui], 20);
  }
  /** Volta sozinho para o balcão. */
  _embora(texto) {
    const J = this.jogo;
    const p = this._ombro(J.jogador);
    this.passeia = false;
    this.fase = null;
    J.hud.radio('loro', texto);
    this._voa(
      p,
      [p[0] + 9, p[1] + 9, p[2] - 9],
      () => [p[0] + 34, p[1] + 21, p[2] - 30],
      11,
      () => {},
    );
  }

  // ---------------------------------------------------------------- a cara de um sistema
  ofertas(tenta, j) {
    const J = this.jogo;
    const livre = !J.missoes.atual;
    if (!this.espera && !this.voo && (livre || this.fase === 'caca') && !J.tarefa && noCanion(j))
      tenta(0, 1, { rotulo: 'GRITAR', forte: 0.1, faz: () => this._grita(), firme: true });
    if (livre && !j.veiculo && this.fase === 'balcao' && !this.passeia)
      tenta(dist2d(j.x, j.z, POLEIRO.x, POLEIRO.z + 0.7), 1.25, {
        rotulo: 'FALAR COM O PAPAGAIO',
        forte: 0.3,
        faz: () => this._papo(),
      });
  }
  passo(dt) {
    const J = this.jogo;
    const j = J.jogador;
    const h = this.humor;
    this.t += dt;
    h.abre = max(0, h.abre - dt * 1.4);
    if ((h.t -= dt) < 0) {
      h.t = 0.5 + 1.6 * abs(sin(this.t * 7.7));
      h.quer = 1.1 * sin(this.t * 3.1);
    }
    h.olha += (h.quer - h.olha) * min(1, dt * 14); // a cabeça dele anda aos trancos
    if (this.espera && (this.espera.t += dt) >= this.espera.seg) {
      const e = this.espera;
      this.espera = null;
      this._responde(e);
    }
    const v = this.voo;
    if (v && (v.t += dt) >= v.dur) {
      this.voo = null;
      v.fim();
    }
    if (this.fase === 'ombro') {
      if (!this.passeia) {
        if (J.missoes.etapa?.viagem) this._viagem(j, dt);
      } else if (j.nadando) this._embora('ÁGUA NÃO! Água é para o GELO!');
      else this._companhia(j, dt);
    } else if (this.fase === 'balcao' || (!this.fase && !this.voo)) {
      const mora = this.voltou && !J.missoes.atual && J.represa.bar.aberto;
      if (mora) this.noBalcao();
      else if (!J.missoes.atual) this.fase = this.pousado = null;
      if (mora && this.trato === 'microfone' && !J.dialogo.aberto && J.represa.bar._dentro(j)) this._anuncia(dt);
    }
    j.ombro = this.fase === 'ombro' || (this.voo && this.fase !== null) || this.passeia ? this : null;
  }
  _anuncia(dt) {
    if ((this.tMic = (this.tMic ?? 9) - dt) > 0) return;
    this.tMic = 46;
    som.grito(640, 5, 0.6, 1);
    this.humor.abre = 1;
    this.jogo.hud.radio('loro', NO_MICROFONE[this.k++ % NO_MICROFONE.length]);
  }
  larga() {
    this.fase = this.voo = this.espera = this.pousado = this.peito = null;
    this.passeia = false;
    this.lugar = null;
    this.jogo.jogador.ombro = null;
    this.louro.visivel = false;
  }

  /** Quem desenha o corpo avisa onde ficou o peito dele neste quadro. */
  noOmbro(j, cam, peito) {
    this.peito = peito;
    if (this.fase !== 'ombro' || this.voo) return;
    if (!peito || (cam.modo === 'primeira' && !cam.cena)) return void (this.louro.visivel = false);
    const [x, y, z] = this._ombro(j);
    const h = this.humor;
    const v = limita((j.rapidez - 9) / 9, 0, 0.7);
    this.louro.pousa(x, y, z, atan2(peito[2], peito[10]), {
      olha: [h.olha, 0.05, sin(this.t * 0.9) * 0.15],
      abre: max(h.abre, v),
      inclina: v * 0.6,
      t: this.t,
    });
  }
  desenha() {
    const v = this.voo;
    const p = this.pousado;
    const h = this.humor;
    if (v) this.louro.cruza(v.a, v.b, v.c(), limita(v.t / v.dur, 0, 1), { t: this.t, bate: 17 });
    else if (p)
      this.louro.pousa(p.x, p.y, p.z, p.yaw + sin(this.t * 0.4) * 0.25, {
        olha: [h.olha, 0.1, sin(this.t * 1.3) * 0.2],
        abre: h.abre,
        t: this.t,
      });
    else if (this.fase !== 'ombro') this.louro.visivel = false;
  }
}
