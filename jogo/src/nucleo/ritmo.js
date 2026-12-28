// Cadência. O olho perdoa 30 quadros certinhos, mas não perdoa 60 que viram 40. Aqui se decide quando desenhar,
// quanto tempo de jogo cada quadro anda e quando o aparelho precisa de um gráfico mais leve ou aguenta um melhor.
// Regras da casa: o jogo anda sempre no tempo do relógio (nem câmera lenta, nem acelerado); quadro que passa da hora
// é atraso, mesmo na tela de 120 em que ele dura "só" 25 ms; pesou, alivia em meio segundo e de uma vez, não de degrau em degrau.

const TELAS = [30, 48, 50, 60, 72, 75, 90, 120, 144, 165].map((h) => 1000 / h);
const { max, min, round, abs } = Math;

/** Tudo que muda com a força do aparelho. miudo e vista = até onde se vê a miudeza e os prédios (a neblina fecha antes); raio = distância de cada nível de malha. */
export const QUALIDADE = [
  {
    nome: 'leve',
    miudo: 46,
    vista: 270,
    neblina: [60, 290],
    gente: 16,
    carros: 13,
    vePessoa: 44,
    raio: [4.5, 13],
    raioV: [5, 15],
    sombra: false,
  },
  {
    nome: 'médio',
    miudo: 70,
    vista: 370,
    neblina: [80, 460],
    gente: 28,
    carros: 19,
    vePessoa: 62,
    raio: [6.5, 19],
    raioV: [6, 21],
    sombra: true,
  },
  {
    nome: 'bonito',
    miudo: 92,
    vista: 470,
    neblina: [90, 640],
    gente: 38,
    carros: 24,
    vePessoa: 75,
    raio: [8, 24],
    raioV: [7, 26],
    sombra: true,
  },
];
/** Do melhor para o mais leve: [qualidade, nitidez, quadros por segundo, peso estimado]. No fim da escada, 30 firmes valem mais que 45 pulando. */
export const ESCADA = [
  [2, 2, 60, 1],
  [2, 1.75, 60, 0.82],
  [2, 1.5, 60, 0.66],
  [2, 1.25, 60, 0.52],
  [1, 1.25, 60, 0.41],
  [1, 1.05, 60, 0.32],
  [0, 1, 60, 0.22],
  [0, 0.85, 60, 0.18],
  [1, 1, 30, 0.3],
  [0, 1, 30, 0.22],
  [0, 0.8, 30, 0.17],
];
const perto = (ms) => TELAS.reduce((a, b) => (abs(b - ms) < abs(a - ms) ? b : a));
const JANELA = 550;
const ESPERA = 12e3;
const SESSENTA = 1000 / 60;
const SONDA = 4;
const ULTIMO60 = 7;
const SAI = { 8: 5, 9: 6, 10: 7 }; // SAI: degrau de 30 que coube inteiro numa batida vai para este de 60

export class Ritmo {
  /** muda(q, nitidez) aplica um degrau no jogo. aoTravar(sim): o aparelho passou a segurar (ou soltou) a tela em 30. */
  constructor(muda) {
    this.muda = muda;
    this.aoTravar = null;
    this.T = SESSENTA;
    this.n = 1;
    this.ult = this.ant = 0;
    this.am = [];
    this.degrau = 1;
    this.topo = 0;
    this.fim = ESCADA.length - 1;
    this.nitidezMax = min(globalThis.devicePixelRatio || 1, 2);
    this.fps = 60;
    this.js = 0;
    this.resto = 0;
    this.onde = 'pe';
    this.memoria = { pe: this._folha(0), roda: this._folha(0) };
    this.sonda = 0;
    this.sondou = this.caiu = -1e9;
    this.folga = 0;
    this.travada = false;
    this.pedida = null;
    this.soma = this.tiques = this.mediaAntes = this.pesoAntes = 0;
    this.antes = 0;
    this.desenhou = this.espia = false;
    this.placa = 0;
    this.zera();
  }
  /** O que se aprendeu numa situação: até onde já tentou subir, quanto esperar para tentar de novo. */
  _folha(degrau) {
    return { degrau, espera: ESPERA, subiu: -1e9, novo: true };
  }
  zera() {
    this.quadros = this.atrasos = this.desde = this.ruim = this.calma = this.pior = this.coube = this.vezes = 0;
    this.menor = 1e9;
  }
  get rotulo() {
    const [q, d, h] = ESCADA[this.degrau];
    return `${round(this.fps)} qps · jogo ${this.js.toFixed(0)} ms${this.placa ? ` · placa ${this.placa.toFixed(0)} ms` : ''} · ${QUALIDADE[q].nome} ${min(d, this.nitidezMax).toFixed(2)}x · tela ${round(1000 / this.T)}${this.travada ? ' (celular travado em 30)' : h < 60 ? ' · 30 firmes' : ''}`;
  }
  /** Quanto tempo o jogo gastou pensando neste quadro (fora a placa de vídeo). */
  custou(ms) {
    this.js += (ms - this.js) * 0.05;
  }
  /**
   * Só com o marcador de FPS ligado: quanto a placa de vídeo leva para acabar este quadro. Põe uma bandeira no fim dos
   * comandos e pergunta, entre uma tarefa e outra, se ela já passou. Conta também o tempo do navegador entregar os comandos.
   */
  mira(gl) {
    if (this.mirando) return;
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!s) return;
    gl.flush();
    this.mirando = true;
    const t0 = performance.now();
    const canal = (this.canal ??= new MessageChannel());
    canal.port1.onmessage = () => {
      const ms = performance.now() - t0;
      if (ms < 90 && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) return canal.port2.postMessage(0);
      gl.deleteSync(s);
      this.mirando = false;
      this.placa = this.placa ? this.placa + (ms - this.placa) * 0.3 : ms;
    };
    canal.port2.postMessage(0);
  }

  /** Guarda a batida da tela. Trava: o aparelho entrega 30 mesmo sem nada para desenhar (economia de bateria, celular quente). */
  _tela(T) {
    this.T = T;
    const t = T > 28;
    if (t !== this.travada) {
      this.travada = t;
      this.aoTravar?.(t);
    }
    this._passo();
    this.zera();
  }
  /** Antes do primeiro toque o Safari segura página embutida em 30: o que se mediu na capa não vale. Chamar quando a pessoa toca em Jogar. */
  toque() {
    this._tela(min(this.T, SESSENTA));
    this.sondou = -1e9;
    this.soma = this.tiques = this.sonda = 0;
    this.am.length = 0;
    this.ult = 0;
  }
  /** Conta a batida da tela por um instante, sem desenhar nada. Na capa, 30 é só suspeita. */
  mede() {
    return new Promise((ok) => {
      const fim = () => {
        clearTimeout(limite);
        this.T = min(this.T, SESSENTA);
        this.travada = false;
        this._passo();
        ok();
      };
      const limite = setTimeout(fim, 700);
      this.ant = performance.now();
      const f = (t) => (this.escuta(t, 10) ? fim() : requestAnimationFrame(f));
      requestAnimationFrame(f);
    });
  }
  /** Mede a batida da tela com n intervalos; devolve se já decidiu. Só vale quando nada pesado está sendo desenhado (pausa, mapa). */
  escuta(agora, n = 24) {
    const ms = agora - this.ant;
    this.ant = agora;
    this.ult = 0;
    if (ms > 3 && ms < 60) this.am.push(ms);
    if (this.am.length < n) return false;
    this.am.sort((a, b) => a - b);
    const T = perto(this.am[n >> 1]);
    this.am.length = 0;
    this.sondou = agora;
    this._tela(T);
    return true;
  }
  /** Tela de 120 anda a 60: gasta menos bateria e esquenta menos. A de 90 fica em 90, porque 45 pula. */
  _passo() {
    this.n = max(1, round(1000 / ESCADA[this.degrau][2] / this.T - 0.01));
  }

  /** A cada aviso da tela: devolve quanto tempo o jogo anda (s), ou 0 para esperar o próximo aviso. */
  bate(agora) {
    const cru = agora - this.ant;
    this.ant = agora;
    if (this.desenhou) {
      this.desenhou = false;
      this.vezes++;
      if (cru < this.T * 1.3) this.coube++;
    }
    if (this.espia) {
      this.espia = false;
      if (cru < 25) this._tela(cru > 15 ? SESSENTA : perto(cru));
    } else if (this.travada && !this.sonda && agora - this.sondou > 9e3) {
      this.sondou = agora;
      this.espia = true;
      return 0;
    } // travada em 30: de vez em quando pula UM desenho e vê se o aparelho já soltou
    if (this.sonda) {
      // para de desenhar por uns quadros e vê se a tela continua lenta sozinha. O menor intervalo é o que ela consegue
      if (--this.sonda < SONDA - 1) this.am.push(cru);
      if (this.sonda) return 0;
      const T = perto(min(...this.am));
      const p = this.pedida;
      this.am.length = 0;
      this.sondou = agora;
      this.soma = this.tiques = 0;
      this._tela(T);
      this.pedida = null;
      this.mediaAntes = 0;
      if (p?.a && T < p.media * 0.8) this._alivia(agora, p.a, p.media, this.n * this.T);
      else if (this.travada && agora - this.caiu < 5000) this.vai(this.antes); // não era o gráfico: devolve o que tirou
    }
    // a tela está avisando mais rápido do que se pensava: em doze avisos seguidos, a média não mente
    this.soma += cru;
    if (++this.tiques === 12) {
      const m = this.soma / 12;
      this.soma = this.tiques = 0;
      if (m < this.T * 0.8) this._tela(m > 15.5 ? SESSENTA : perto(m));
    }
    const hora = this.n * this.T;
    if (!this.ult) {
      this.ult = agora;
      this.desenhou = true;
      return hora / 1000;
    }
    const ms = agora - this.ult;
    if (ms < hora - this.T * 0.5) return 0;
    this.ult = agora;
    this.desenhou = true;
    if (ms > 400) {
      this.zera();
      this.resto = 0;
      return hora / 1000;
    } // voltou de outra aba ou de uma tela pesada
    this.quadros++;
    this.desde += ms;
    this.pior = max(this.pior, ms);
    this.menor = min(this.menor, ms);
    this.fps += (1000 / ms - this.fps) * 0.06;
    if (ms > hora + max(4, this.T * 0.3)) this.atrasos++;
    if (this.desde > JANELA && this.quadros > 11) this._julga(agora, hora);
    // anda em passos redondos de meia batida, sem o tremor do relógio, e devolve aos poucos o que sobrou: no fim bate com o tempo real
    const meia = this.T > 12 ? this.T / 2 : this.T;
    let dt = max(1, round(ms / meia)) * meia;
    this.resto += ms - dt;
    const volta = max(-1.2, min(1.2, this.resto * 0.12));
    this.resto -= volta;
    dt += volta;
    return min(0.1, max(0.004, dt / 1000));
  }
  /** Duas vezes por segundo: este degrau está cabendo? */
  _julga(agora, hora) {
    const a = this.atrasos / this.quadros;
    const media = this.desde / this.quadros;
    const M = this.memoria[this.onde];
    const emVao = this.mediaAntes && media > this.mediaAntes * 0.93 && this.pesoAntes > ESCADA[this.degrau][3] * 1.2;
    const igual = this.pior - this.menor < 4 && media > hora * 1.4;
    const cabe = this.vezes > 8 && this.coube > this.vezes * 0.9;
    this.coube = this.vezes = 0;
    this.quadros = this.atrasos = this.desde = this.pior = 0;
    this.menor = 1e9;
    if (a > 0.45 || (a > 0.12 && ++this.ruim > 1)) {
      this.ruim = this.calma = 0; // todo quadro atrasado e do mesmo tamanho: ou é a placa, ou o aparelho travou a tela. Pergunta a ele antes de estragar o gráfico
      if (igual && a > 0.95 && (agora - this.sondou > 20e3 || (emVao && agora - this.sondou > 3e3)))
        return this._desconfia(a, media);
      return this._alivia(agora, a, media, hora);
    }
    if (this.degrau > ULTIMO60 && cabe && this.n > 1) {
      if (++this.folga > 2 && agora - M.subiu > M.espera / 6) {
        this.folga = 0;
        M.subiu = agora;
        M.degrau = SAI[this.degrau];
        return this.vai(M.degrau);
      }
    } else this.folga = 0; // o desenho inteiro coube numa batida: 30 não é preciso
    if (a > 0.12) return;
    this.ruim = 0;
    this.mediaAntes = 0;
    if (a > 0.04) {
      this.calma = 0;
      return;
    }
    this.calma += media * 1;
    if (!this.calmaDesde || this.calma <= media) this.calmaDesde = agora;
    if (agora - this.calmaDesde > M.espera && this.degrau > this.topo) {
      this.calmaDesde = agora;
      this.calma = 0;
      M.subiu = agora;
      M.degrau = this.degrau === 8 ? ULTIMO60 : this.degrau - 1;
      this.vai(M.degrau);
    }
  }
  /** Não coube: escolhe de uma vez o degrau que cabe. */
  _alivia(agora, a, media, hora) {
    const M = this.memoria[this.onde];
    const [q, , , peso] = ESCADA[this.degrau];
    if (this.degrau >= this.fim) return;
    if (agora - M.subiu < 15e3) M.espera = min(240e3, M.espera * 2); // subiu cedo demais: da próxima vez espera o dobro
    if (!this.mediaAntes || agora - this.caiu > 4000) this.antes = this.degrau;
    this.mediaAntes = media;
    this.pesoAntes = peso;
    this.caiu = agora;
    let k = this.degrau + 1;
    if (a > 0.45) {
      // a tela arredonda o tempo para cima: o quadro de 33 ms pode ter custado 18. Desconta uma parte antes de escolher o degrau
      const cabe = peso * (hora / (media - this.T * 0.4)) * 1.02;
      while (k < this.fim && ESCADA[k][2] === 60 && ESCADA[k][3] > cabe) k++;
      if (this.js > hora * 0.6) while (k < this.fim && ESCADA[k][0] === q && ESCADA[k][2] === 60) k++;
      if (k > ULTIMO60 && this.degrau < ULTIMO60 && media < hora * 2.4) k = min(ULTIMO60, this.fim);
    }
    M.degrau = k;
    M.novo = false;
    this.vai(k);
  }
  /** Conversa, loja, tela escura: ninguém nota uns quadros parados. Boa hora de ver se a trava soltou. */
  sossego(agora) {
    if (this.travada && !this.sonda && agora - this.sondou > 9e3) this._desconfia(0, 0);
  }
  _desconfia(a, media) {
    this.pedida = { a, media };
    this.sonda = SONDA;
    this.am.length = 0;
  }
  /** A pé ou em cima de alguma coisa: cada situação lembra o degrau que coube, então subir na bike não repete a queda. */
  situa(onde) {
    if (onde === this.onde) return;
    const A = this.memoria[this.onde];
    const B = this.memoria[onde];
    A.degrau = this.degrau;
    A.novo = false;
    this.onde = onde;
    if (B.novo) {
      B.degrau = max(B.degrau, this.degrau);
      B.espera = A.espera;
    }
    this.calma = 0;
    this.calmaDesde = 0;
    if (this.modo !== 'fixo') this.vai(B.degrau);
  }
  vai(k) {
    k = max(this.topo, min(this.fim, k));
    if (k === this.degrau && this.pronto) return;
    const [qa, da] = ESCADA[this.degrau];
    const [q, d] = ESCADA[k];
    const igual = this.pronto && qa === q && min(da, this.nitidezMax) === min(d, this.nitidezMax);
    this.degrau = k;
    this.pronto = true;
    this._passo();
    this.zera();
    this.calmaDesde = 0;
    if (!igual) {
      this.ult = 0;
      this.muda(q, min(d, this.nitidezMax));
    }
  }
  /** Escolha do jogador: 'auto' anda na escada toda; 'bonito' e 'leve' ficam no seu pedaço. */
  prende(modo) {
    this.modo = modo;
    this.topo = modo === 'leve' ? 6 : 0;
    this.fim = modo === 'bonito' ? 3 : ESCADA.length - 1;
    for (const s of ['pe', 'roda']) this.memoria[s] = this._folha(modo === 'leve' ? 6 : 0);
    this.vai(modo === 'leve' ? 6 : modo === 'bonito' ? min(this.degrau, 3) : this.degrau);
  }

  /** Atrás da capa: mede(q, nitidez) desenha a cena pesada e devolve quantos ms levou. Desce a escada até caber, mas nunca até os degraus de 30: isso só se decide jogando. */
  async calibra(mede) {
    const cabe = SESSENTA * 0.78;
    const ultimo = min(this.fim, max(ULTIMO60, this.topo));
    let k = this.topo;
    while (
      k < this.fim &&
      min(ESCADA[k + 1][1], this.nitidezMax) === this.nitidezMax &&
      ESCADA[k + 1][0] === ESCADA[k][0]
    )
      k++;
    this.topo = max(this.topo, k);
    for (; k < ultimo;) {
      const [q, d] = ESCADA[k];
      const ms = await mede(q, min(d, this.nitidezMax));
      this.medido = ms;
      if (ms < cabe) break;
      k += ms > cabe * 4 ? 4 : ms > cabe * 2 ? 2 : 1;
    }
    this.pronto = false;
    k = min(k, ultimo);
    for (const s of ['pe', 'roda']) this.memoria[s] = this._folha(k);
    this.vai(k);
  }
}
