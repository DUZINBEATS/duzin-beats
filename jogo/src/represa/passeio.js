// O passeio de lancha do Divino: marina, lago, cânion e a cachoeira lá do fundo. Quem dirige é ele; você olha, ouve e faz pose.
import * as THREE from 'three';
import { estado, movimenta, salva } from '../nucleo/estado.js';
import { cabeca } from '../vida/corpo.js';
import { difAng, dist2d, limita, reais, sorteia } from '../nucleo/util.js';
import { CACHOEIRAS, LINHA_DO_CANION, REP } from '../mundo/mapa/represa.js';
import { noBanco } from '../gente/poses/montado.js';
import { posando } from '../gente/poses/cena.js';

const { atan2, hypot, min, max, floor } = Math;
const PRECO = 6000;
const CARONA = 3000; // ida e volta até o Poço, para quem não pilota
const TRAPICHE = { x: 628.9, z: -97.6, yaw: 0, pe: { x: 625.2, z: -97.6, yaw: -1.9 } };
const PARADO = { acel: 0, freio: 0, mao: false, dir: 0 };
const LAGO = 9.2;
const CANION = 5.6;
/** Por onde ele passa, no mundo: contorna a ilha, passa por trás do Boia Bar e entra na garganta. */
const PONTOS = [
  [562, -36],
  [586, -48],
  [610, -66],
  [644, -84],
  [696, -89],
  [738, -86],
  [762, -89], // entre as duas boias laranja
  [773.5, -100],
  ...LINHA_DO_CANION.slice(1, 5).map(([x, z]) => [x, z]),
  [805, -225],
];
/** O caminho em passos de um metro, já arredondado. */
const TRILHO = (() => {
  const l = [];
  const p = (k) => PONTOS[limita(k, 0, PONTOS.length - 1)];
  for (let i = 0; i < PONTOS.length - 1; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const n = Math.round(dist2d(b[0], b[1], c[0], c[1]));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = (j) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      l.push({ x: q(0), z: q(1) });
    }
  }
  l.push({ x: p(99)[0], z: p(99)[1] });
  return l;
})();
const BOCA = TRILHO.findIndex((p) => p.z < -112); // daqui em diante é garganta: devagar
/** O que ele conta e em que metro do caminho. */
const HISTORIAS = [
  [3, 'Bão demais da conta! Segura aí, trem, que esse barco tem mais motor que juízo.'],
  [70, 'Ali é o Boia Bar. Uma água lá custa o preço de um galão. Só que o galão não vem com vista, né?'],
  [
    138,
    'Dizem que no fundo tem uma cidade inteira. Meu tio jura que o padre ainda toca o sino. Meu tio bebe, mas o sino eu já ouvi.',
  ],
  [
    BOCA - 6,
    'Cê tá vendo esse paredão? Tem quinhentos milhão de ano. Quinhentos milhão e três, que eu contei faz três ano.',
  ],
  [BOCA + 38, 'No cânion a gente vai devagar, uai. Som alto aqui é proibido: quem canta é a água.'],
  [BOCA + 80, 'Já pedi três mulher em casamento aqui. Duas aceitou. Uma de cada vez, uai!'],
];
const V3 = new THREE.Matrix4();
const M = new THREE.Matrix4();

export class Passeio {
  constructor(jogo, P) {
    this.jogo = jogo;
    this.P = P;
    this.v = null;
    this.piloto = {};
    jogo.assuntos.divino = () => this.divino();
  }
  get andando() {
    return !!this.v;
  }
  divino() {
    const J = this.jogo;
    const vale = estado.represa.vale > 0;
    J.atende('divino', {
      oi: [
        'Bão? Passeio até a cachoeira do cânion. Uma hora de história e quarenta minuto de barco.',
        'Ô, sô! Tava aqui falando sozinho. Já ia começar a responder.',
        'Lancha tá pronta, história também. Só falta freguês.',
      ],
      opcoes: [
        [
          vale ? 'Fazer o passeio que você me deve' : 'Passeio de lancha até a cachoeira',
          () => this.embarca(vale),
          {
            nota: () => (vale ? 'De graça' : `R$ 60. Você tem ${reais(estado.dinheiro)}`),
            trava: () => (!vale && estado.dinheiro < PRECO) || !!J.tarefa,
          },
        ],
        [
          'Só me leva no Poço do Tucano',
          () => this.carona(),
          {
            nota: 'R$ 30, ida e volta. A entrada de lá é à parte',
            trava: () => estado.dinheiro < CARONA || !!J.tarefa,
          },
        ],
      ],
      sai: [
        'Vai com Deus. E se Deus tiver barco, me avisa, que eu conserto.',
        'Tá certo. Peixe também não morde todo dia.',
      ],
    });
  }
  embarca(vale) {
    const J = this.jogo;
    const j = J.jogador;
    if (vale) estado.represa.vale--;
    else movimenta(-PRECO, 'Passeio de lancha', 'compra');
    J.corpo.pula(0.15, 'Colete no peito, protetor no nariz e o Divino já contando a primeira.', {
      noEscuro: () => {
        const [a, b] = [TRILHO[0], TRILHO[6]];
        const v = this._lancha({ x: a.x, z: a.z, yaw: atan2(b.x - a.x, b.z - a.z) });
        const [x, y, z] = v.M.bancos[0];
        v.guia = () => this._pilota();
        v.v = 3;
        this.banco = { x, y, z };
        j.acao = null;
        j.nadando = false;
        j.monta(v);
        j.banco = this.banco;
        J.camera.corta(v.yaw);
        Object.assign(this, { m: 0, h: 0, tFala: 0, parado: 0, t: 0 });
      },
    });
  }
  /** Tira a lancha dele da garagem; com ele no leme, o balcão fica vazio. */
  _lancha(onde) {
    const v = this.jogo.poeVeiculo({
      id: 'lancha-do-divino',
      modelo: 'lancha',
      nome: 'lancha do Divino',
      cor: '#1f6f8f',
      dono: 'divino',
      ...onde,
    });
    v.volta = this.P.passeio;
    this.v = v;
    this.jogo.pessoa('divino').some = true;
    return v;
  }
  /** Carona até o trapiche do Poço: ele fica encostado, esperando para trazer de volta. */
  carona() {
    const J = this.jogo;
    movimenta(-CARONA, 'Lancha até o Poço, ida e volta', 'compra');
    J.corpo.pula(0.1, 'Cinco minutos de lancha, três histórias e meia. A meia ele termina na volta.', {
      noEscuro: () => {
        this._lancha(TRAPICHE).guia = () => PARADO;
        this.espera = true;
        J.reposiciona(TRAPICHE.pe);
      },
      aoVoltar: () =>
        J.hud.radio('divino', 'Vai lá, uai. Eu espero. Só não espera a onça, que aquela história é comprida.'),
    });
  }
  /** O Divino no leme: mira um ponto alguns metros à frente no caminho e controla a velocidade. */
  _pilota() {
    const v = this.v;
    let d = 1e9;
    for (let k = this.m; k < min(TRILHO.length, this.m + 24); k++) {
      const q = dist2d(v.x, v.z, TRILHO[k].x, TRILHO[k].z);
      if (q < d) {
        d = q;
        this.m = k;
      }
    }
    const alvo = TRILHO[min(TRILHO.length - 1, this.m + 6 + floor(v.v * 0.7))];
    const resta = TRILHO.length - 1 - this.m;
    const quer = min(this.m > BOCA - 22 ? CANION : LAGO, max(0, resta - 1.5) * 0.45);
    const dir = limita(-difAng(v.yaw, atan2(alvo.x - v.x, alvo.z - v.z)) * 2.1, -1, 1);
    return {
      acel: v.v < quer ? limita((quer - v.v) * 0.7 + 0.16, 0, 1) : 0.05,
      freio: v.v > quer + 0.8 ? 0.6 : 0,
      mao: false,
      dir,
    };
  }
  passo(dt) {
    const v = this.v;
    const J = this.jogo;
    if (!v || this.saindo || J.dialogo.aberto) return;
    const j = J.jogador;
    if (this.espera) return void (dist2d(j.x, j.z, v.x, v.z) > 170 && this.larga()); // foi embora por conta própria
    if (j.veiculo !== v)
      return j.nadando || j.caidoPor > 0 ? this._volta('Caiu? Uai. Esse pedaço não tava no roteiro.') : this.larga();
    this.t += dt;
    this.tFala -= dt;
    const h = HISTORIAS[this.h];
    if (h && this.m >= h[0] && this.tFala <= 0) {
      this.h++;
      J.hud.radio('divino', h[1]);
      this.tFala = 3.6 + h[1].length * 0.045;
    }
    this.parado = v.rapidez < 0.8 && this.t > 6 ? this.parado + dt : 0;
    const chegou = this.m >= TRILHO.length - 6;
    if ((chegou && v.rapidez < 2.2 && this.tFala <= 1) || this.parado > 7) this._foto();
  }
  /** Lá no fundo: ele sobe na proa, abre os braços e a cachoeira fica atrás. */
  _foto() {
    const J = this.jogo;
    const j = J.jogador;
    const v = this.v;
    this.saindo = true;
    const q = CACHOEIRAS[1];
    const x = 806.5;
    const z = -228.5;
    const d = hypot(q.x - x, q.z - z);
    const ux = (q.x - x) / d;
    const uz = (q.z - z) / d;
    J.hud.radio('divino', 'Pronto. Essa aqui é a Véu da Comadre. Faz pose, que eu bato a foto.');
    v.leva(x, z, atan2(-uz, ux)); // de lado para a queda: o corte de câmera esconde a manobra
    const bx = x - uz * 2;
    const bz = z + ux * 2;
    j.banco = { x: 0, y: 0.73, z: 2, yaw: atan2(-ux, -uz) - v.yaw, pose: (t) => posando(t) };
    J.retrato({
      pos: [bx - ux * 6.4 - uz * 1.2, REP.nivel + 1.7, bz - uz * 6.4 + ux * 1.2],
      alvo: [bx + ux * 2, REP.nivel + 3.6, bz + uz * 2],
      fov: 54,
      seg: 3.4,
      aoFim: () => {
        j.banco = this.banco;
        J.rede.oferece('canion', () =>
          this._volta('Se gostou, conta pra todo mundo. Se não gostou, fala que foi com outro.'),
        );
      },
    });
  }
  _volta(fala = 'Ô, sô, nem deixou eu acabar a do jacaré!') {
    const J = this.jogo;
    const j = J.jogador;
    const passeio = !this.espera;
    this.saindo = true;
    J.corpo.pula(passeio ? 0.75 : 0.1, 'Na volta ele contou a do padre, a do jacaré e a do padre com o jacaré.', {
      noEscuro: () => {
        j.veiculo = j.banco = j.acao = null;
        this.larga();
        J.reposiciona(this.P.passeio);
        if (passeio) {
          estado.represa.passeios++;
          cabeca(estado.represa.passeios > 1 ? 3 : 8, 'O passeio de lancha lavou a alma');
        }
        salva();
      },
      aoVoltar: () => J.hud.radio('divino', fala),
    });
  }
  larga() {
    if (this.v) {
      const j = this.jogo.jogador;
      if (j.veiculo === this.v) j.veiculo = j.banco = null;
      this.jogo.tiraVeiculo(this.v);
      this.jogo.pessoa('divino').some = false;
    }
    this.v = null;
    this.saindo = this.espera = false;
  }
  ofertas(tenta, j) {
    if (this.espera && !this.saindo && !j.veiculo)
      tenta(this.v.perto(j.x, j.z), 3, {
        rotulo: 'VOLTAR COM O DIVINO',
        faz: () =>
          this._volta(
            sorteia([
              'Gostou? A água é a mesma desde o meu bisavô. Já deve tá gasta.',
              'Molhou o banco. Tem problema não, o banco é de barco.',
            ]),
          ),
      });
    if (this.v && j.veiculo === this.v && !this.saindo)
      tenta(0, 1, { rotulo: 'PULAR PASSEIO', faz: () => this._volta() });
  }
  desenha(q) {
    const v = this.v;
    if (!v) return;
    const L = v.M.leme;
    const D = this.jogo.pessoa('divino');
    const c = q.cam.position;
    M.multiplyMatrices(v.raiz, V3.makeTranslation(L.x, L.y, L.z));
    q.elenco.dono(this.piloto, v.x, v.z, dist2d(v.x, v.z, c.x, c.z));
    q.elenco.pessoa(M, D.v, noBanco(L, { dir: v.dir, roll: v.roll, t: q.t, fala: this.tFala > 1 && v.rapidez > 1 }));
  }
}
