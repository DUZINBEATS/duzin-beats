// Cadência. O olho perdoa 30 quadros certinhos, mas não perdoa 60 que viram 40. Aqui se decide quando desenhar,
// quanto tempo de jogo cada quadro anda e quando o aparelho precisa de um gráfico mais leve ou aguenta um melhor.
// Regras da casa: o jogo anda sempre no tempo do relógio (nem câmera lenta, nem acelerado); quadro que passa da hora
// é atraso, mesmo na tela de 120 em que ele dura "só" 25 ms; pesou, alivia em meio segundo e de uma vez, não de degrau em degrau.
const TELAS = [30, 48, 50, 60, 72, 75, 90, 120, 144, 165].map((h) => 1000 / h), { max, min, round, abs } = Math;

/** Tudo que muda com a força do aparelho. miudo e vista = até onde se vê a miudeza e os prédios (a neblina fecha antes); raio = distância de cada nível de malha. */
export const QUALIDADE = [
  { nome: 'leve', miudo: 46, vista: 270, neblina: [60, 290], gente: 16, carros: 13, vePessoa: 44, raio: [4.5, 13], raioV: [5, 15], sombra: false },
  { nome: 'médio', miudo: 70, vista: 370, neblina: [80, 460], gente: 28, carros: 19, vePessoa: 62, raio: [6.5, 19], raioV: [6, 21], sombra: true },
  { nome: 'bonito', miudo: 92, vista: 470, neblina: [90, 640], gente: 38, carros: 24, vePessoa: 75, raio: [8, 24], raioV: [7, 26], sombra: true },
];
/** Do melhor para o mais leve: [qualidade, nitidez, quadros por segundo, peso estimado]. No fim da escada, 30 firmes valem mais que 45 pulando. */
export const ESCADA = [[2, 2, 60, 1], [2, 1.75, 60, 0.82], [2, 1.5, 60, 0.66], [2, 1.25, 60, 0.52], [1, 1.25, 60, 0.41], [1, 1.05, 60, 0.32], [0, 1, 60, 0.22], [0, 0.85, 60, 0.18], [1, 1, 30, 0.3], [0, 1, 30, 0.22], [0, 0.8, 30, 0.17]];
const perto = (ms) => TELAS.reduce((a, b) => (abs(b - ms) < abs(a - ms) ? b : a)), JANELA = 550, ESPERA = 12e3;

export class Ritmo {
  /** muda(q, nitidez) aplica um degrau no jogo. */
  constructor(muda) {
    this.muda = muda; this.T = 1000 / 60; this.n = 1; this.ult = this.ant = 0; this.am = []; this.degrau = 1; this.topo = 0; this.fim = ESCADA.length - 1; this.nitidezMax = min(globalThis.devicePixelRatio || 1, 2); this.fps = 60; this.js = 0; this.resto = 0;
    this.onde = 'pe'; this.memoria = { pe: this._folha(0), roda: this._folha(0) }; this.sonda = 0; this.sondou = -1e9; this.curtos = 0; this.curto = 0; this.zera();
  }
  /** O que se aprendeu numa situação: até onde já tentou subir, quanto esperar para tentar de novo. */
  _folha(degrau) { return { degrau, espera: ESPERA, subiu: -1e9, novo: true }; }
  zera() { this.quadros = this.atrasos = this.desde = this.ruim = this.calma = this.pior = 0; this.menor = 1e9; }
  get rotulo() { const [q, d, h] = ESCADA[this.degrau]; return `${round(this.fps)} qps · jogo ${this.js.toFixed(0)} ms · ${QUALIDADE[q].nome} · ${min(d, this.nitidezMax).toFixed(2)}x${h < 60 ? ' · 30 firmes' : ''}`; }
  /** Quanto tempo o jogo gastou pensando neste quadro (fora a placa de vídeo). */
  custou(ms) { this.js += (ms - this.js) * 0.05; }

  /** Conta a batida da tela por um instante, sem desenhar nada. */
  mede() { return new Promise((ok) => { let n = 0; this.ant = performance.now(); const f = (t) => { this.escuta(t); if (++n > 27) ok(); else requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(ok, 1500); }); }
  /** Mede a batida da tela. Só vale quando nada pesado está sendo desenhado (capa, pausa). */
  escuta(agora) { const ms = agora - this.ant; this.ant = agora; this.ult = 0; if (ms > 3 && ms < 60) this.am.push(ms); if (this.am.length < 24) return; this.am.sort((a, b) => a - b); this.T = perto(this.am[12]); this.am.length = 0; this._passo(); }
  /** Tela de 120 anda a 60: gasta menos bateria e esquenta menos. A de 90 fica em 90, porque 45 pula. */
  _passo() { this.n = max(1, round(1000 / ESCADA[this.degrau][2] / this.T - 0.01)); }

  /** A cada aviso da tela: devolve quanto tempo o jogo anda (s), ou 0 para esperar o próximo aviso. */
  bate(agora) {
    const cru = agora - this.ant; this.ant = agora;
    if (this.sonda) { // para de desenhar por uns quadros e vê se a tela continua lenta sozinha
      this.sonda--; if (this.sonda < 3) this.am.push(cru); if (this.sonda) return 0; this.am.sort((a, b) => a - b); const ms = this.am[1]; this.am.length = 0; this.sondou = agora;
      if (ms > this.T * 1.5) { this.T = perto(ms); this.vai(this.antes); } else if (this.degrau < this.fim) this.vai(this.degrau + 1); this._passo(); this.zera();
    }
    // a tela está avisando mais rápido do que se pensava (mediram na hora errada, ou acabou a economia de bateria)
    if (cru < this.T * 0.75) { this.curto += cru; if (++this.curtos >= 10) { this.T = perto(this.curto / this.curtos); this.curtos = this.curto = 0; this._passo(); this.zera(); } } else this.curtos = this.curto = 0;
    const hora = this.n * this.T; if (!this.ult) { this.ult = agora; return hora / 1000; } const ms = agora - this.ult; if (ms < hora - this.T * 0.5) return 0;
    this.ult = agora; if (ms > 400) { this.zera(); this.resto = 0; return hora / 1000; } // voltou de outra aba ou de uma tela pesada
    this.quadros++; this.desde += ms; this.pior = max(this.pior, ms); this.menor = min(this.menor, ms); this.fps += (1000 / ms - this.fps) * 0.06; if (ms > hora + max(4, this.T * 0.3)) this.atrasos++; if (this.desde > JANELA && this.quadros > 11) this._julga(agora, hora);
    // anda em passos redondos de meia batida, sem o tremor do relógio, e devolve aos poucos o que sobrou: no fim bate com o tempo real
    const meia = this.T > 12 ? this.T / 2 : this.T; let dt = max(1, round(ms / meia)) * meia; this.resto += ms - dt; const volta = max(-1.2, min(1.2, this.resto * 0.12)); this.resto -= volta; dt += volta; return min(0.1, max(0.004, dt / 1000));
  }
  /** Duas vezes por segundo: este degrau está cabendo? */
  _julga(agora, hora) {
    const a = this.atrasos / this.quadros, media = this.desde / this.quadros, M = this.memoria[this.onde], [q, , , peso] = ESCADA[this.degrau], igual = this.pior - this.menor < 4 && media > this.T * 1.8; this.quadros = this.atrasos = this.desde = this.pior = 0; this.menor = 1e9;
    if (a > 0.45 || (a > 0.12 && ++this.ruim > 1)) {
      this.ruim = this.calma = 0; const cisma = igual && a > 0.95 && agora - this.sondou > 20e3; if (this.degrau >= this.fim) { if (cisma) this._desconfia(this.antes ?? this.degrau); return; }
      // já aliviou bastante e não mudou nada, todo quadro atrasado igual: ou a tela mudou de batida (economia de bateria), ou a conta é outra
      if (cisma && this.mediaAntes && media > this.mediaAntes * 0.93 && this.pesoAntes > peso * 1.2) return this._desconfia(this.antes); if (!this.mediaAntes || agora - this.caiu > 4000) this.antes = this.degrau; this.mediaAntes = media; this.pesoAntes = peso; this.caiu = agora;
      if (agora - M.subiu < 15e3) M.espera = min(240e3, M.espera * 2); // subiu cedo demais: da próxima vez espera o dobro
      let k = this.degrau + 1; if (a > 0.45) { // a tela arredonda o tempo para cima: o quadro de 33 ms pode ter custado 18. Desconta uma parte antes de escolher o degrau
        const cabe = peso * (hora / (media - this.T * 0.4)) * 1.02; while (k < this.fim && ESCADA[k][2] === 60 && ESCADA[k][3] > cabe) k++; if (this.js > hora * 0.6) while (k < this.fim && ESCADA[k][0] === q && ESCADA[k][2] === 60) k++; if (k > 7 && this.degrau < 7 && media < hora * 2.4) k = min(7, this.fim); } M.degrau = k; M.novo = false; this.vai(k); return;
    }
    if (a > 0.12) return; this.ruim = 0; this.mediaAntes = 0; if (a > 0.04) { this.calma = 0; return; } this.calma += media * 1; if (!this.calmaDesde || this.calma <= media) this.calmaDesde = agora;
    if (agora - this.calmaDesde > M.espera && this.degrau > this.topo) { this.calmaDesde = agora; this.calma = 0; M.subiu = agora; M.degrau = this.degrau === 8 ? 7 : this.degrau - 1; this.vai(M.degrau); }
  }
  _desconfia(volta) { this.antes = volta ?? this.degrau; this.sonda = 5; this.am.length = 0; this.mediaAntes = 0; }
  /** A pé ou em cima de alguma coisa: cada situação lembra o degrau que coube, então subir na bike não repete a queda. */
  situa(onde) { if (onde === this.onde) return; const A = this.memoria[this.onde], B = this.memoria[onde]; A.degrau = this.degrau; A.novo = false; this.onde = onde; if (B.novo) { B.degrau = max(B.degrau, this.degrau); B.espera = A.espera; } this.calma = 0; this.calmaDesde = 0; this.mediaAntes = 0; if (this.modo !== 'fixo') this.vai(B.degrau); }
  vai(k) { k = max(this.topo, min(this.fim, k)); if (k === this.degrau && this.pronto) return; const [qa, da] = ESCADA[this.degrau], [q, d] = ESCADA[k], igual = this.pronto && qa === q && min(da, this.nitidezMax) === min(d, this.nitidezMax); this.degrau = k; this.pronto = true; this._passo(); this.zera(); this.calmaDesde = 0; if (!igual) { this.ult = 0; this.muda(q, min(d, this.nitidezMax)); } }
  /** Escolha do jogador: 'auto' anda na escada toda; 'bonito' e 'leve' ficam no seu pedaço. */
  prende(modo) { this.modo = modo; this.topo = modo === 'leve' ? 6 : 0; this.fim = modo === 'bonito' ? 3 : ESCADA.length - 1; for (const s of ['pe', 'roda']) this.memoria[s] = this._folha(modo === 'leve' ? 6 : 0); this.vai(modo === 'leve' ? 6 : modo === 'bonito' ? min(this.degrau, 3) : this.degrau); }

  /** Atrás da capa: mede(q, nitidez) desenha a cena pesada e devolve quantos ms levou. Desce a escada até caber. */
  async calibra(mede) {
    const cabe = 1000 / 60 * 0.74; let k = this.topo; while (k < this.fim && min(ESCADA[k + 1][1], this.nitidezMax) === this.nitidezMax && ESCADA[k + 1][0] === ESCADA[k][0]) k++; this.topo = max(this.topo, k);
    for (; k < this.fim; ) { const [q, d, h] = ESCADA[k], ms = await mede(q, min(d, this.nitidezMax)); this.medido = ms; if (ms < cabe * (h < 60 ? 2 : 1)) break; k += ms > cabe * 4 ? 4 : ms > cabe * 2 ? 2 : 1; }
    this.pronto = false; k = min(k, this.fim); for (const s of ['pe', 'roda']) this.memoria[s] = this._folha(k); this.vai(k);
  }
}
