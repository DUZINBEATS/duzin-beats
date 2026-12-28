// Cadência. O olho perdoa 30 quadros certinhos, mas não perdoa 60 que viram 40. Aqui se decide quando desenhar,
// quanto tempo de jogo cada quadro anda e quando o aparelho precisa de um gráfico mais leve ou aguenta um melhor.
const TELAS = [30, 48, 50, 60, 72, 75, 90, 120, 144, 165].map((h) => 1000 / h);

/** Tudo que muda com a força do aparelho. miudo e vista = até onde se vê a miudeza e os prédios (a neblina fecha antes); raio = distância de cada nível de malha. */
export const QUALIDADE = [
  { nome: 'leve', miudo: 46, vista: 270, neblina: [60, 290], gente: 16, carros: 13, vePessoa: 44, raio: [4.5, 13], raioV: [5, 15], sombra: false },
  { nome: 'médio', miudo: 70, vista: 370, neblina: [80, 460], gente: 28, carros: 19, vePessoa: 62, raio: [6.5, 19], raioV: [6, 21], sombra: true },
  { nome: 'bonito', miudo: 92, vista: 470, neblina: [90, 640], gente: 38, carros: 24, vePessoa: 75, raio: [8, 24], raioV: [7, 26], sombra: true },
];
/** Do melhor para o mais leve: [qualidade, nitidez, quadros da tela por quadro do jogo]. No fim da escada, 30 firmes valem mais que 45 pulando. */
const ESCADA = [[2, 2, 1], [2, 1.75, 1], [2, 1.5, 1], [2, 1.25, 1], [1, 1.25, 1], [1, 1.05, 1], [0, 1, 1], [0, 0.85, 1], [1, 1, 2], [0, 1, 2], [0, 0.8, 2]];

export class Ritmo {
  /** muda(q, nitidez) aplica um degrau no jogo. */
  constructor(muda) { this.muda = muda; this.T = 1000 / 60; this.n = 1; this.ult = 0; this.ant = 0; this.am = []; this.degrau = 1; this.teto = 0; this.fim = ESCADA.length - 1; this.nitidezMax = Math.min(globalThis.devicePixelRatio || 1, 2); this.zera(); this.fps = 60; }
  zera() { this.quadros = this.atrasos = this.calma = this.pior = this.igual = 0; this.desde = 0; this.menor = 1e9; }
  get rotulo() { const [q, d] = ESCADA[this.degrau]; return `${Math.round(this.fps)} qps · ${QUALIDADE[q].nome} · ${Math.min(d, this.nitidezMax).toFixed(2)}x${this.n > 1 ? ' · 30 firmes' : ''}`; }

  /** Conta a batida da tela por um instante, sem desenhar nada. */
  mede() { return new Promise((ok) => { let n = 0; this.ant = performance.now(); const f = (t) => { this.escuta(t); if (++n > 27) ok(); else requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(ok, 1500); }); }
  /** Mede a batida da tela. Só vale quando nada pesado está sendo desenhado (capa, pausa). */
  escuta(agora) { const ms = agora - this.ant; this.ant = agora; this.ult = 0; if (ms > 3 && ms < 60) this.am.push(ms); if (this.am.length < 24) return; this.am.sort((a, b) => a - b); const m = this.am[12]; this.am.length = 0; this.T = TELAS.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)); this._passo(); }
  /** Tela de 120 anda a 60: gasta menos bateria e esquenta menos. */
  _passo() { const [, , k] = ESCADA[this.degrau], alvo = k > 1 ? 1000 / 30 : 1000 / 60; this.n = Math.max(1, Math.round(alvo / this.T)); }

  /** A cada aviso da tela: devolve quanto tempo o jogo anda (s), ou 0 para esperar o próximo aviso. */
  bate(agora) {
    this.ant = agora; if (!this.ult) { this.ult = agora; return (this.n * this.T) / 1000; } const ms = agora - this.ult; if (ms < (this.n - 0.5) * this.T) return 0;
    this.ult = agora; if (ms > 400) { this.zera(); return (this.n * this.T) / 1000; } // voltou de outra aba ou de uma tela pesada
    const q = Math.max(this.n, Math.round(ms / this.T)); this.quadros++; this.desde += ms; this.fps += (1000 / ms - this.fps) * 0.06; if (q > this.n) this.atrasos++; this.menor = Math.min(this.menor, ms); this.pior = Math.max(this.pior, ms); if (this.desde > 1500) this._julga(); return Math.min(0.1, (q * this.T) / 1000);
  }
  _julga() {
    const a = this.atrasos / this.quadros, reto = this.pior - this.menor < this.T * 0.45, ms = (this.pior + this.menor) / 2; this.quadros = this.atrasos = this.desde = this.pior = 0; this.menor = 1e9;
    // todos atrasados por igual, mesmo já tendo aliviado o gráfico: foi a tela que mudou de batida (economia de bateria), não o jogo que pesou
    if (a > 0.95 && reto) { if (++this.igual > 2) { this.T = TELAS.reduce((x, y) => (Math.abs(y - ms) < Math.abs(x - ms) ? y : x)); this.igual = 0; this.teto = this.topo ?? 0; this.vai(this.antes ?? this.degrau); this._passo(); return; } this.antes ??= this.degrau; } else { this.igual = 0; this.antes = null; } if (a > 0.14) { this.calma = 0; this.ruim = (this.ruim ?? 0) + 1; if (this.ruim > 1 || a > 0.4) { this.ruim = 0; this.teto = Math.max(this.teto, this.degrau + 1); this.vai(this.degrau + 1); } }
    else { this.ruim = 0; if (a < 0.02 && ++this.calma > 40 && this.degrau > this.teto) { this.calma = 0; this.vai(this.degrau - 1); } if (this.calma > 160) this.teto = Math.max(0, this.degrau - 1); }
  }
  vai(k) { k = Math.max(this.topo ?? 0, Math.min(this.fim, k)); if (k === this.degrau && this.pronto) return; this.degrau = k; this.pronto = true; const [q, d] = ESCADA[k]; this._passo(); this.zera(); this.ult = 0; this.muda(q, Math.min(d, this.nitidezMax)); }
  /** Escolha do jogador: 'auto' anda na escada toda; 'bonito' e 'leve' ficam no seu pedaço. */
  prende(modo) { this.modo = modo; this.topo = modo === 'leve' ? 6 : 0; this.fim = modo === 'bonito' ? 3 : ESCADA.length - 1; this.teto = this.topo; this.vai(modo === 'leve' ? 6 : modo === 'bonito' ? Math.min(this.degrau, 3) : this.degrau); }

  /** Atrás da capa: mede(q, nitidez) desenha a cena pesada e devolve quantos ms levou. Desce a escada até caber. */
  async calibra(mede) {
    const cabe = 1000 / 60 * 0.74; let k = this.topo ?? 0; while (k < this.fim && Math.min(ESCADA[k + 1][1], this.nitidezMax) === this.nitidezMax && ESCADA[k + 1][0] === ESCADA[k][0]) k++;
    for (; k < this.fim; ) { const [q, d, n] = ESCADA[k], ms = await mede(q, Math.min(d, this.nitidezMax)); this.medido = ms; if (ms < cabe * (n > 1 ? 2 : 1)) break; k += ms > cabe * 4 ? 4 : ms > cabe * 2 ? 2 : 1; }
    this.pronto = false; this.teto = Math.min(k, this.fim); this.vai(k);
  }
}
