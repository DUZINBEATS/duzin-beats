// A marina: barco dos outros balançando no píer e o jet de aluguel da Keila, com relógio, hora extra e resgate.
import { estado, movimenta } from '../nucleo/estado.js';
import { dist2d, mistura, reais, sorteia, suave } from '../nucleo/util.js';
import { poeCaixa } from '../mundo/mapa/colisao.js';
import { REP } from '../mundo/mapa/represa.js';
import { Barco } from '../veiculos/barco.js';

const { abs, sin, cos, min, max, floor } = Math;
const PRECO = 9000;
const TEMPO = 180;
const TOLERA = 40;
const EXTRA = 100; // centavos por segundo depois da tolerância
const TETO = 6000;
const RESGATE = 5000;
const SOLTO = { acel: 0, freio: 0, mao: 0, dir: 0 };
const COR = { '#f08a24': 'laranja', '#2f9a8f': 'verde', '#c2457e': 'rosa' };

/** Casco parado vira degraus de verdade (popa, piso, proa, painel e bordas): dá para pisar no barco dos outros, e ele segura quem bate. */
function casco(b) {
  const deitado = abs(sin(b.yaw)) > 0.7; // atravessado: o comprimento corre em x
  const f = (deitado ? sin(b.yaw) : cos(b.yaw)) > 0 ? 1 : -1;
  const poe = (z0, z1, l0, l1, y) => {
    const a = min(f * z0, f * z1);
    const c = max(f * z0, f * z1);
    const topo = REP.nivel + y;
    return deitado
      ? poeCaixa(b.x + a, b.x + c, b.z + l0, b.z + l1, topo, -5)
      : poeCaixa(b.x + l0, b.x + l1, b.z + a, b.z + c, topo, -5);
  };
  const l = b.jet
    ? [poe(-1.5, 1.45, -0.52, 0.52, 0.66)]
    : [
        poe(-3.5, 0.6, -1.12, 1.12, 0.21),
        poe(0.6, 3.1, -0.95, 0.95, 0.72),
        poe(-0.1, 0.62, -1.1, 1.1, 1.05),
        poe(-2.6, -0.1, 0.98, 1.17, 0.6),
        poe(-2.6, -0.1, -1.17, -0.98, 0.6),
      ];
  return l.map((c) => ({ c, topo: c.topo }));
}

export class Marina {
  constructor(jogo, P) {
    this.jogo = jogo;
    this.P = P;
    this.aluguel = null;
    this.chega = null; // jet devolvido, voltando sozinho para a vaga
    this.barcos = P.barcos.map((b, i) => {
      const v = new Barco({ ...b, id: 'atracado' + i, dono: 'outro' });
      v.leva(b.x, b.z, b.yaw);
      v.degraus = casco(v);
      return v;
    });
    this.jets = this.barcos.filter((v) => v.jet && dist2d(v.x, v.z, P.keila.x, P.keila.z) < 32);
    jogo.assuntos.keila = () => this.keila();
  }
  _mostra(b, sim) {
    b.escondido = !sim;
    for (const d of b.degraus) {
      d.c.topo = sim ? d.topo : -99;
      d.c.base = sim ? -5 : -99;
    }
  }

  keila() {
    const J = this.jogo;
    if (this.aluguel)
      return J.conversa('keila', [
        { quem: 'keila', texto: 'O jet é aquele ali. Eu sou só a dona, não adianta montar em mim.' },
      ]);
    if (estado.corpo.alcool > 6)
      return J.conversa('keila', [
        { quem: 'keila', texto: 'Sopra aqui. … Não precisava. Eu senti daí.' },
        { quem: 'keila', texto: 'Jet, hoje, nem em foto. Volta amanhã com água dentro e não debaixo.' },
      ]);
    J.atende('keila', {
      oi: [
        'Três minutos, noventa reais. Quatro minutos, eu perco a calma.',
        'Já pilotou? Moto não conta. Moto para quando você para.',
        'Fala comigo. Campeã regional três vezes, mas hoje eu tô atendendo.',
      ],
      opcoes: [
        [
          'Alugar um jet por 3 minutos',
          () => this.aluga(),
          { nota: () => `R$ 90. Você tem ${reais(estado.dinheiro)}`, trava: () => estado.dinheiro < PRECO },
        ],
      ],
      sai: ['Olhar é de graça. Olhar demais é aluguel.', 'Vai lá. O lago não sai daí. O jet, sim.'],
    });
  }
  aluga() {
    const J = this.jogo;
    const vaga = sorteia(this.jets);
    const cor = COR[vaga.visual.cor] ?? 'da ponta';
    movimenta(-PRECO, 'Aluguel de jet', 'compra');
    this._mostra(vaga, false);
    const v = J.poeVeiculo({
      id: 'jet-alugado',
      modelo: 'jet',
      nome: 'jet da Keila',
      x: vaga.x,
      z: vaga.z,
      yaw: vaga.yaw,
      cor: vaga.visual.cor,
      dono: 'alugado',
    });
    v.volta = this.P.jet;
    const alvo = { x: vaga.x, z: vaga.z, alt: 1.9, naAgua: true };
    this.aluguel = { v, vaga, alvo, fase: 'espera', resta: TEMPO, extra: 0 };
    J.tarefa = { titulo: 'Jet da Keila', texto: `Suba no jet ${cor}`, alvo };
    J.hud.radio('keila', `Colete, aulinha e carteirinha de aluguel. Pronto. O teu é o ${cor}. Solta o gás e ele para.`);
  }
  /** Fim do aluguel: guarda o relógio e devolve quem estava com o jet. */
  _fecha() {
    const a = this.aluguel;
    this.aluguel = null;
    this.jogo.tarefa = null;
    return a;
  }
  _cobra(valor, motivo) {
    const q = min(floor(valor), max(0, estado.dinheiro));
    if (q > 0) movimenta(-q, motivo, 'compra');
    return q;
  }
  devolve() {
    const J = this.jogo;
    const a = this._fecha();
    a.v.dono = 'venda'; // ninguém sobe mais nele
    a.v.guia = () => SOLTO; // e quem está em cima vai junto até a vaga
    this.chega = { v: a.v, vaga: a.vaga, k: 0 };
    const extra = this._cobra(a.extra, 'Hora extra do jet');
    J.daqui(1.4, () =>
      J.hud.radio(
        'keila',
        extra
          ? `Hora extra, ${reais(extra)}. Relógio eu não discuto. Eu só ganho dele.`
          : a.v.dano > 0.04
            ? 'Esse risco aí já tava antes? … Tava. Fui eu, em 2022, comemorando.'
            : sorteia(['No horário e inteiro. Você não é daqui, é?', 'Devolveu com sorriso. Então valeu os noventa.']),
      ),
    );
  }
  /** Passou de todos os limites, ou largou o jet no meio do lago: ela vai buscar. */
  _busca() {
    const J = this.jogo;
    const j = J.jogador;
    const a = this._fecha();
    const tira = () => {
      J.tiraVeiculo(a.v);
      this._mostra(a.vaga, true);
    };
    const multa = this._cobra(a.extra + (j.veiculo === a.v ? 0 : RESGATE), 'Resgate do jet');
    if (j.veiculo !== a.v) {
      tira();
      return J.hud.radio(
        'keila',
        `Achei meu jet boiando sozinho, com cara de abandonado. ${multa ? reais(multa) + ' de resgate.' : 'Você me deve essa.'}`,
      );
    }
    J.corpo.pula(0.1, 'A Keila veio te buscar. Rebocado, na frente de todo mundo.', {
      noEscuro: () => {
        j.veiculo = j.acao = null;
        tira();
        J.reposiciona(this.P.jet);
      },
      aoVoltar: () => J.hud.radio('keila', `Total: ${reais(multa)} de hora extra. O reboque foi por prazer.`),
    });
  }
  _desiste() {
    const a = this._fecha();
    this.jogo.tiraVeiculo(a.v);
    this._mostra(a.vaga, true);
    movimenta(PRECO, 'Jet devolvido sem uso', 'compra');
    this.jogo.hud.radio('keila', 'Nem subiu? Toma seus noventa. De medroso eu não cobro.');
  }
  larga() {
    for (const a of [this.aluguel, this.chega])
      if (a) {
        this.jogo.jogador.veiculo = null;
        this.jogo.tiraVeiculo(a.v);
        this._mostra(a.vaga, true);
      }
    this.aluguel = this.chega = null;
  }

  ofertas(tenta, j) {
    const a = this.aluguel;
    if (!a || a.fase === 'espera') return;
    const perto = j.veiculo === a.v || a.v.perto(j.x, j.z) < 2.4;
    if (perto && a.v.rapidez < 2.5 && dist2d(a.v.x, a.v.z, a.vaga.x, a.vaga.z) < 9)
      tenta(0, 1, { rotulo: 'DEVOLVER O JET', forte: 1, faz: () => this.devolve() });
  }
  passo(dt, perto) {
    const J = this.jogo;
    const j = J.jogador;
    if (perto) {
      const c = J.camera.position;
      for (const b of this.barcos) if (!b.escondido && abs(b.x - c.x) + abs(b.z - c.z) < 170) b.balanca(dt);
    }
    if (this.chega) this._encosta(dt);
    const a = this.aluguel;
    if (!a) return;
    const longe = dist2d(j.x, j.z, a.v.x, a.v.z);
    if (a.fase === 'espera') {
      if (j.veiculo === a.v) this._fase('usa', { texto: 'O lago é seu. Devolva o jet no píer', tempo: true }, TEMPO);
      else if (longe > 90) this._desiste();
      return;
    }
    if (J.dialogo.aberto || J.cartaoAberto) return;
    a.so = j.veiculo === a.v || longe < 120 ? 0 : (a.so ?? 0) + dt;
    if (a.so > 15) return this._busca();
    a.resta -= dt;
    a.t.resta = max(0, a.resta);
    if (a.fase === 'usa') {
      if (a.resta < 60 && !a.avisou) {
        a.avisou = true;
        J.hud.radio('keila', 'Falta um minuto! E não, “só mais uma volta” não é um minuto.');
      }
      if (a.resta <= 0) {
        this._fase('volta', { texto: 'Acabou o tempo. Devolva o jet no píer', tempo: true, alvo: a.alvo }, TOLERA);
        J.hud.radio('keila', 'Acabaram seus três minutinhos! Volta, que tem fila.');
      }
    } else if (a.fase === 'volta') {
      if (a.resta <= 0) {
        this._fase('extra', { texto: 'Hora extra: R$ 1 por segundo', alvo: a.alvo }, 0);
        J.hud.radio('keila', 'Ligou o taxímetro, hein!');
      }
    } else {
      a.extra += EXTRA * dt;
      const q = floor(a.extra / 1000);
      if (q !== a.q) {
        a.q = q;
        if (q) a.t.texto = `Hora extra: já são R$ ${q * 10}`;
      }
      if (a.extra >= TETO) this._busca();
    }
  }
  _fase(fase, t, resta) {
    const a = this.aluguel;
    a.fase = fase;
    a.resta = resta;
    a.t = this.jogo.tarefa = { titulo: 'Jet da Keila', resta, total: resta, ...t };
  }
  /** O jet devolvido desliza até a vaga, ele pula para o píer e o jet vira o barco parado de antes. */
  _encosta(dt) {
    const c = this.chega;
    const { v, vaga } = c;
    if (this.jogo.jogador.acao?.veiculo === v) return;
    if (!c.k)
      Object.assign(c, { x: v.x, z: v.z, yaw: vaga.yaw + Math.atan2(sin(v.yaw - vaga.yaw), cos(v.yaw - vaga.yaw)) });
    c.k = min(1, c.k + dt / 1.8);
    const k = suave(c.k);
    v.leva(mistura(c.x, vaga.x, k), mistura(c.z, vaga.z, k), mistura(c.yaw, vaga.yaw, k));
    if (c.k < 1) return;
    if (this.jogo.jogador.veiculo === v)
      return void this.jogo.jogador.desmonta({ x: vaga.x - sin(vaga.yaw) * 2.6, z: vaga.z - cos(vaga.yaw) * 2.6 });
    this.chega = null;
    this.jogo.tiraVeiculo(v);
    this._mostra(vaga, true);
  }
  desenha(q) {
    const c = q.cam.position;
    for (const b of this.barcos) {
      const d = b.escondido ? 999 : dist2d(b.x, b.z, c.x, c.z);
      if (d < 150) b.desenha(q.frota, q.elenco, d);
    }
  }
}
