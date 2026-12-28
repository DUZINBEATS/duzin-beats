// O corpo e o relógio: hora da vila, fome, banheiro e cabeça. E os laços, que mudam com tudo que você faz.
import { estado, salva, movimenta, noTeste } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { limita, sorteia } from '../nucleo/util.js';
import { CFG } from '../config.js';
import { LOCAIS } from '../mundo/mapa/mapa.js';
import { cortina } from '../tela/hud.js';
import { som } from '../nucleo/som.js';

const NOMES = { mae: 'Dona Marlene', amigos: 'A rapaziada', chefe: 'Dona Cida' };
/** Mexe no laço com alguém: mae, amigos, chefe, amor. */
export function laco(quem, v, calado = false) {
  const L = estado.lacos;
  const a = L[quem] ?? 0;
  L[quem] = limita(a + v, 0, 100);
  if (L[quem] !== a) eventos.emite('laco', { quem, valor: L[quem] - a, nome: NOMES[quem], calado });
}
/** Para que lado a vida está indo: -100 errada ... 100 honesta. */
function rumo(v) {
  estado.rumo = limita(estado.rumo + v, -100, 100);
  eventos.emite('rumo', { valor: v });
}
/** Cabeça: felicidade em cima, depressão embaixo. */
export function cabeca(v, motivo) {
  estado.corpo.cabeca = limita(estado.corpo.cabeca + v, 0, 100);
  if (motivo && Math.abs(v) >= 3) eventos.emite('cabeca', { valor: v, motivo });
}
export function come(v, bebida = 0) {
  const c = estado.corpo;
  c.fome = limita(c.fome + v, 0, 100);
  c.aperto = limita(c.aperto + v * 0.16 + bebida, 0, 100);
}

/** Bebida: alegra na hora e fica no sangue. Vai embora sozinha, devagar. */
export function bebe(v, alegra = 2) {
  const c = estado.corpo;
  c.alcool = limita(c.alcool + v, 0, 100);
  c.aperto = limita(c.aperto + 7, 0, 100);
  cabeca(alegra);
}
/** Para onde a cabeça vai sozinha, conforme a vida que se leva. */
function humorDeBase() {
  const { lacos: L, dinheiro, corpo, policia, moradia, marcas } = estado;
  const d = dinheiro / 100;
  let h = 44;
  h += limita(Math.log10(1 + Math.max(0, d)) * 4.4, 0, 20) - (d < 5 ? 9 : 0);
  h += (L.mae - 50) * 0.16 + (L.amigos - 30) * 0.08 + (L.amor ?? 0) * 0.12;
  h -= policia.procurado * 0.24;
  if (corpo.fome < 25) h -= 12;
  if (moradia.onde === 'rua') h -= 24;
  if (marcas.matou) h -= 26;
  if (marcas.mentira) h -= 4;
  h += limita(estado.rumo * 0.06, -8, 8);
  return limita(h, 3, 92);
}

export class Corpo {
  constructor(jogo) {
    this.jogo = jogo;
    this.avisos = {};
    this.tHud = 0;
    this.hInt = Math.floor(estado.tempo.hora);
    // honesto sobe devagar; errado desce depressa
    eventos.em('missao', (e) => {
      if (e.tipo === 'fim') rumo(e.vida === 'errada' ? -8 : e.repete ? 1 : 4);
    });
  }
  get hora() {
    return estado.tempo.hora;
  }
  /** Anda o relógio. Horas inteiras e dias novos viram eventos, mesmo num pulo de tempo. */
  anda(h, { dormindo = false, pulo = false } = {}) {
    const T = estado.tempo;
    const c = estado.corpo;
    const V = CFG.vida;
    const gasta = noTeste() && !estado.marcas.corpoAnda ? 0 : 1;
    let falta = h;
    while (falta > 1e-9) {
      const q = Math.min(falta, 0.25);
      falta -= q;
      T.hora += q;
      c.fome = limita(c.fome - (100 / V.horasFome) * q * gasta * (dormindo ? 0.35 : (this.esforco ?? 1)), 0, 100);
      c.aperto = limita(c.aperto + (100 / V.horasAperto) * q * gasta * (dormindo ? 0.3 : 1), 0, dormindo ? 78 : 100);
      c.cabeca += (humorDeBase() - c.cabeca) * 0.035 * q * (dormindo ? 1.6 : 1);
      c.alcool = Math.max(0, c.alcool - 13 * q);
      if (T.hora >= 24) {
        T.hora -= 24;
        T.dia++;
        eventos.emite('dia', { dia: T.dia });
      }
      const i = Math.floor(T.hora);
      if (i !== this.hInt) {
        this.hInt = i;
        eventos.emite('hora', { hora: i, dia: T.dia, pulo });
      }
    }
  }
  /** Passa um tempo de tela escura: dormir, ficar preso, esperar. */
  pula(horas, texto, { dormindo = false, noEscuro, aoVoltar } = {}) {
    this.jogo.trava(true);
    cortina(
      texto,
      () => {
        this.anda(horas, { dormindo, pulo: true });
        noEscuro?.();
        this.jogo.ambiente.acerta(this.hora);
        salva();
      },
      () => {
        this.jogo.trava(false);
        aoVoltar?.();
      },
    );
  }
  ate(h) {
    const d = (h - this.hora + 24) % 24;
    return d < 0.5 ? d + 24 : d;
  }

  _avisa(id, texto, seg, cada = 60) {
    if ((this.avisos[id] ?? -1e9) + cada > this.jogo.t) return;
    this.avisos[id] = this.jogo.t;
    this.jogo.hud.aviso(texto, seg);
  }
  passo(dt) {
    const j = this.jogo;
    const p = j.jogador;
    const c = estado.corpo;
    if (j.dialogo.aberto || j.cartaoAberto || cortina.fechada) return;
    const v = p.veiculo;
    this.esforco = v?.bike ? 1 + v.acelera * 0.7 : !v && p.vel > 4 ? 1.5 : 1;
    this.anda(dt / CFG.vida.segPorHora);
    p.folego = c.fome < 6 ? 0.6 : c.fome < 14 || c.aperto > 92 ? 0.82 : c.cabeca < 12 ? 0.88 : 1;
    if (c.fome < 28)
      this._avisa(
        'fome',
        c.fome < 12
          ? 'Você está fraco de fome. Coma alguma coisa logo.'
          : sorteia(['A barriga roncou.', 'Que fome. Um pastel agora ia bem.']),
        3,
        75,
      );
    if (c.aperto > 80)
      this._avisa(
        'aperto',
        c.aperto > 92 ? 'Não dá para segurar muito mais!' : 'Você precisa de um banheiro. Bar, posto e padaria têm.',
        3,
        45,
      );
    if (c.cabeca < 20) this._avisa('cabeca', 'Tá pesado aqui dentro. Conversar com alguém ajuda.', 4, 120);
    if (c.fome <= 0 && !v?.rapidez) this._desmaia();
    if (c.aperto >= 100 && !(v?.rapidez > 3)) this._acidente();
    this.tHud -= dt;
    if (this.tHud <= 0) {
      this.tHud = 0.4;
      j.hud.corpo(c);
      j.hud.relogio(this.hora);
    }
  }
  _desmaia() {
    const j = this.jogo;
    j.missoes.falha('', { sozinha: true });
    const conta = Math.min(Math.max(0, estado.dinheiro), 6000);
    this.pula(4, 'Você apagou de fome no meio da rua.', {
      noEscuro: () => {
        const p = LOCAIS.saude;
        j.jogador.poe(p.x, p.z, Math.PI);
        estado.corpo.fome = 46;
        estado.corpo.aperto = 40;
        j.camera.corta(Math.PI);
        if (conta) movimenta(-conta, 'Soro e marmita no posto', 'casa');
        cabeca(-8);
        laco('mae', -3, true);
      },
      aoVoltar: () => j.hud.aviso('A enfermeira deu soro e um sermão. Come direito.', 5),
    });
  }
  _acidente() {
    const j = this.jogo;
    estado.corpo.aperto = 8;
    cabeca(-7, 'Não deu tempo de achar banheiro');
    laco('amigos', -3, true);
    som.falha();
    j.hud.aviso('Não deu tempo... Todo mundo viu. Vai em casa trocar essa bermuda.', 5);
    const p = j.pedestres.gente.find((q) => q.d < 12 && !q.fora);
    if (p) j.hud.balao(p, 'Iiih, rapaz!', 2, 3);
    estado.marcas.bermudaSuja = true;
    salva();
  }
}
