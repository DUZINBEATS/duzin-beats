// Todo o som é sintetizado na hora: nenhum arquivo, nenhuma música de terceiros.
import { estado } from './estado.js';
import { limita, amortece } from './util.js';

let ctx;
let mestre;
let ruido;
let motor;
let mar;
let sirene;
let canta;
let vento;
let vozes;
let noiteS;
let musica = null;
const MES = 0.8;
const { abs, max, random } = Math;

function geraRuido() {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
  return b;
}
const osc = (tipo, f, destino) => {
  const o = ctx.createOscillator();
  typeof tipo === 'string' ? (o.type = tipo) : o.setPeriodicWave(tipo);
  o.frequency.value = f;
  o.connect(destino);
  o.start();
  return o;
};
const ganho = (v, destino) => {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(destino);
  return g;
};
const filtro = (tipo, f, q, destino) => {
  const b = ctx.createBiquadFilter();
  b.type = tipo;
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(destino);
  return b;
};
const chiado = (destino) => {
  const s = ctx.createBufferSource();
  s.buffer = ruido;
  s.loop = true;
  s.connect(destino);
  s.start(0, random());
  return s;
};

function nota(tipo, f, t0, dur, vol, f2, destino = mestre) {
  const g = ganho(0, destino);
  const o = ctx.createOscillator();
  const t = ctx.currentTime + t0;
  o.type = tipo;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function estouro(dur, vol, freq, { tipo = 'lowpass', t0 = 0, q = 0.7, destino = mestre } = {}) {
  const s = ctx.createBufferSource();
  const g = ganho(0, destino);
  const t = ctx.currentTime + t0;
  s.buffer = ruido;
  s.connect(filtro(tipo, freq, q, g));
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.start(t, random());
  s.stop(t + dur + 0.02);
}

// ---------------------------------------------------------------- a voz do Poço: melodia sem letra, bem devagar, com eco de pedra
/** [meio-tom a partir do lá, segundos]; null = respira */
const LAMENTO = [
  [0, 1.5],
  [3, 0.8],
  [7, 2.3],
  [5, 0.7],
  [3, 0.7],
  [2, 1.9],
  [null, 0.9],
  [0, 0.9],
  [-2, 0.8],
  [3, 2.4],
  [2, 0.6],
  [0, 2.7],
  [null, 1.8],
];
let voz = null;
function abreVoz() {
  const g = ganho(0, mestre);
  const eco = ctx.createDelay(1);
  eco.delayTime.value = 0.43;
  const volta = ganho(0.46, eco);
  eco.connect(volta);
  eco.connect(ganho(0.5, g));
  const boca = ganho(0, g);
  boca.connect(eco);
  const f1 = filtro('bandpass', 760, 2.6, boca);
  const f2 = filtro('bandpass', 1240, 5, ganho(0.7, boca));
  const a = osc('sawtooth', 440, ganho(0.5, f1));
  const b = osc('triangle', 440, ganho(0.9, f1));
  a.connect(ganho(0.35, f2));
  const vibra = osc('sine', 5.1, ganho(0, a.frequency));
  const prof = ganho(7, a.frequency);
  prof.connect(b.frequency);
  vibra.connect(prof);
  voz = { g, boca, a, b, t: ctx.currentTime + 0.1, k: 0 };
}

// ---------------------------------------------------------------- batidas originais, montadas nota por nota
const RITMO = {
  // cada passo é 1/16; número = força
  baile: {
    bpm: 130,
    passos: 16,
    bumbo: '8...6..8..8.6...',
    caixa: '....5......4..5.',
    chocalho: '4.2.4.2.4.2.4.2.',
    baixo: [41.2, 0, 0, 0, 41.2, 0, 0, 49, 0, 0, 55, 0, 41.2, 0, 0, 0],
    voz: [330, 0, 330, 0, 0, 392, 0, 330, 0, 0, 294, 0, 330, 0, 0, 0],
  },
  samba: {
    bpm: 98,
    passos: 16,
    bumbo: '3.......8..3....',
    caixa: '4.24.24.4.24.42.',
    chocalho: '5232523252325232',
    baixo: [98, 0, 0, 110, 0, 0, 131, 0, 98, 0, 0, 87, 0, 0, 82, 0],
    voz: [587, 0, 494, 587, 0, 659, 0, 587, 0, 494, 0, 440, 0, 494, 0, 0],
  },
  lounge: {
    bpm: 118,
    passos: 16,
    bumbo: '8...8...8...8...',
    caixa: '....4.......4...',
    chocalho: '..5...5...5...52',
    baixo: [55, 0, 0, 55, 0, 0, 65.4, 0, 55, 0, 0, 49, 0, 0, 49, 0],
    voz: [220, 0, 0, 262, 0, 0, 330, 0, 0, 294, 0, 0, 262, 0, 0, 0],
  },
};
function tocaMusica() {
  if (!musica || !ctx) return;
  const R = RITMO[musica.nome];
  const passo = 60 / R.bpm / 4;
  while (musica.t < ctx.currentTime + 0.18) {
    const k = musica.k % R.passos;
    const t0 = max(0, musica.t - ctx.currentTime);
    const d = musica.g;
    const v = (s) => (s === '.' ? 0 : +s / 9);
    let f;
    if ((f = v(R.bumbo[k]))) nota('sine', 128, t0, 0.2, f, 42, d);
    if ((f = v(R.caixa[k])))
      estouro(0.09, f * 0.6, musica.nome === 'samba' ? 2600 : 1500, { tipo: 'bandpass', t0, destino: d });
    if ((f = v(R.chocalho[k]))) estouro(0.035, f * 0.35, 7200, { tipo: 'highpass', t0, destino: d });
    if (R.baixo[k]) nota('triangle', R.baixo[k], t0, passo * 2.6, 0.42, undefined, d);
    const compasso = Math.floor(musica.k / 32) % 4;
    if (R.voz[k] && compasso !== 1)
      nota(
        musica.nome === 'samba' ? 'triangle' : 'square',
        R.voz[k] * (compasso === 3 ? 1.1225 : 1),
        t0,
        passo * 1.5,
        musica.nome === 'samba' ? 0.13 : 0.05,
        undefined,
        d,
      );
    musica.k++;
    musica.t += passo;
  }
}

export const som = {
  /** Só pode ser chamado dentro de um toque ou clique (regra dos navegadores). */
  liga() {
    if (ctx) {
      ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const teto = ctx.createDynamicsCompressor();
    teto.connect(ctx.destination);
    mestre = ganho(estado.opcoes.som ? MES : 0, teto);
    ruido = geraRuido();
    // motor: trem de pulsos (explosões) passando por escape ressonante
    const N = 24;
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    for (let i = 1; i < N; i++) {
      re[i] = 1 / Math.pow(i, 0.75);
      im[i] = i % 2 ? 0.3 / i : -0.2 / i;
    }
    const onda = ctx.createPeriodicWave(re, im);
    const g = ganho(0, mestre);
    const f = filtro('lowpass', 700, 1.2, g);
    const corpo = filtro('peaking', 180, 1.4, f);
    corpo.gain.value = 9;
    const c = ctx.createWaveShaper();
    const curva = new Float32Array(257);
    for (let i = 0; i < 257; i++) curva[i] = Math.tanh((i / 128 - 1) * 2.2);
    c.curve = curva;
    c.connect(corpo);
    const ar = ganho(0, corpo);
    const arF = filtro('bandpass', 900, 0.8, ar);
    chiado(arF);
    motor = { g, f, corpo, ar, arF, a: osc(onda, 30, ganho(0.55, c)), b: osc('sawtooth', 60, ganho(0.16, c)), rpm: 0 };
    mar = ganho(0, mestre);
    mar.f = filtro('lowpass', 420, 0.5, mar);
    chiado(mar.f);
    sirene = ganho(0, mestre);
    sirene.o = osc('triangle', 700, sirene);
    canta = ganho(0, mestre);
    const cf = filtro('bandpass', 1050, 7, canta);
    chiado(cf);
    canta.f = cf;
    vento = ganho(0, mestre);
    vento.f = filtro('bandpass', 500, 0.6, vento);
    chiado(vento.f);
    vozes = ganho(0, mestre);
    const v1 = filtro('bandpass', 480, 1.5, vozes);
    const v2 = filtro('bandpass', 1100, 2.5, ganho(0.4, vozes));
    chiado(v1);
    chiado(v2);
    noiteS = ganho(0, mestre);
    const grilo = ganho(0, noiteS);
    osc('sine', 4300, grilo);
    osc('square', 17, ganho(0.5, grilo.gain));
  },
  get ligado() {
    return !!ctx;
  },
  get ctx() {
    return ctx;
  },
  get saida() {
    return mestre;
  },
  alterna() {
    estado.opcoes.som = !estado.opcoes.som;
    if (mestre) mestre.gain.value = estado.opcoes.som ? MES : 0;
    return estado.opcoes.som;
  },
  suspende(sim) {
    if (ctx) sim ? ctx.suspend() : ctx.resume();
  },
  /** Rua ao longe enquanto o mapa está aberto: o motor cala, o resto fica baixinho. */
  abafa(sim) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (sim) for (const n of [motor.g, motor.ar, canta, vento]) n.gain.setTargetAtTime(0, t, 0.08);
    for (const n of [mar, vozes, sirene]) if (sim) n.gain.setTargetAtTime(n.gain.value * 0.3, t, 0.1);
  },

  /** Contínuos: motor pelo giro de verdade, pneu cantando, vento, mar, sirene, burburinho e grilo. */
  ambiente(dt, { veiculo: v, distMar, distQueda = 999, distSirene, gente = 0, noite = 0, dentro = false }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const abafa = dentro ? 0.3 : 1;
    let vol = 0;
    let ar = 0;
    let pneu = 0;
    let ve = 0;
    if (v) {
      const vel = v.rapidez;
      ve = limita((vel - 5) / 26, 0, 1);
      if (v.motorizado && v.combustivel > 0) {
        const moto = v.tipo === 'moto' || v.jet;
        const giro = (motor.rpm = amortece(motor.rpm, v.rpm, 14, dt));
        const base = v.barco ? (v.jet ? 38 + giro * 118 : 22 + giro * 82) : moto ? 21 + giro * 92 : 26 + giro * 128;
        motor.a.frequency.setTargetAtTime(base, t, 0.03);
        motor.b.frequency.setTargetAtTime(base * (moto ? 2 : 1.5), t, 0.03);
        motor.f.frequency.setTargetAtTime(420 + giro * 2300 + v.acelera * 900, t, 0.03);
        motor.corpo.frequency.setTargetAtTime(moto ? 210 + giro * 260 : 130 + giro * 160, t, 0.05);
        motor.arF.frequency.setTargetAtTime(500 + giro * 2600, t, 0.05);
        ar = 0.05 + giro * 0.22;
        vol = (0.07 + v.acelera * 0.07 + giro * 0.05) * (moto ? 1 : 0.8);
      }
      if (v.bike && vel > 1) {
        this._cat = (this._cat ?? 0) + dt * vel * 3.2;
        if (this._cat > 1) {
          this._cat %= 1;
          if (!v.acelera) estouro(0.012, 0.05, 5200, { tipo: 'highpass' });
        }
      }
      pneu = v.solo?.[1] > 0.8 ? limita(v.derrapa * 1.6, 0, 1) : 0;
      canta.f.frequency.setTargetAtTime(860 + vel * 16 + pneu * 260, t, 0.05);
      vento.f.frequency.setTargetAtTime(300 + ve * 900, t, 0.1);
    }
    motor.g.gain.setTargetAtTime(vol, t, 0.05);
    motor.ar.gain.setTargetAtTime(ar, t, 0.05);
    canta.gain.setTargetAtTime(pneu * 0.24, t, 0.04);
    vento.gain.setTargetAtTime(ve * ve * 0.16, t, 0.1);
    const casco = v?.barco && !v.noAr ? limita(v.rapidez / 15, 0, 1) * 0.2 : 0;
    const cai = limita(1 - distQueda / 75, 0, 1);
    mar.gain.setTargetAtTime(
      limita(1 - distMar / 80, 0, 1) * (0.12 + 0.05 * Math.sin(t * 0.7)) * abafa + casco + cai * cai * 0.55,
      t,
      0.2,
    );
    mar.f.frequency.setTargetAtTime(420 + casco * 3200 + cai * cai * 1500, t, 0.2);
    sirene.gain.setTargetAtTime(distSirene == null ? 0 : limita(1 - distSirene / 130, 0, 1) * 0.085 * abafa, t, 0.05);
    sirene.o.frequency.setTargetAtTime(660 + 330 * abs(((t * 0.55) % 2) - 1), t, 0.04);
    vozes.gain.setTargetAtTime(gente * (0.05 + 0.018 * Math.sin(t * 2.3)) * abafa, t, 0.4);
    noiteS.gain.setTargetAtTime(noite * 0.007 * abafa, t, 0.6);
    tocaMusica();
    if (!noite && !dentro && random() < dt * 0.25) {
      const f = 2300 + random() * 1600;
      for (let k = 0, n = 2 + random() * 4; k < n; k++) nota('sine', f, k * 0.11, 0.07, 0.012, f * 1.25);
    }
  },
  /** nome: baile | samba | lounge | null. vol 0..1 conforme a distância; abafado = do lado de fora. */
  musica(nome, vol = 1, abafado = 0) {
    if (!ctx) return;
    if (!nome || vol < 0.01) {
      if (musica) {
        musica.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
        const m = musica;
        setTimeout(() => m.g.disconnect(), 900);
        musica = null;
      }
      return;
    }
    if (musica?.nome !== nome) {
      if (musica) this.musica(null);
      const f = filtro('lowpass', 9000, 0.5, mestre);
      const g = ganho(0, f);
      musica = { nome, g, f, k: 0, t: ctx.currentTime + 0.05 };
    }
    musica.g.gain.setTargetAtTime(vol * 0.5, ctx.currentTime, 0.15);
    musica.f.frequency.setTargetAtTime(abafado ? 340 : 9000, ctx.currentTime, 0.1);
  },
  get tocando() {
    return musica?.nome ?? null;
  },
  batida(f) {
    if (ctx) {
      estouro(0.25 + f * 0.02, limita(0.1 + f * 0.05, 0, 0.8), 900);
      nota('triangle', 90, 0, 0.18, 0.3, 45);
      if (f > 6) estouro(0.4, 0.14, 3800, { tipo: 'highpass', t0: 0.05 });
    }
  },
  tranco(f) {
    if (ctx) nota('sine', 110, 0, 0.1, limita(f * 0.12, 0.03, 0.25), 60);
  },
  /** Alguém cantando ao longe. vol 0 a 1; alma = canta de verdade, sem falhar. Chamar a cada quadro enquanto durar. */
  canto(vol, alma = false) {
    if (!ctx || (!voz && !vol)) return;
    if (!voz) abreVoz();
    const t = ctx.currentTime;
    voz.g.gain.setTargetAtTime(vol * 0.5, t, 0.25);
    if (!vol) return void (voz.t = max(voz.t, t + 0.3));
    if (t < voz.t - 0.05) return;
    const [n, seg] = LAMENTO[voz.k++ % LAMENTO.length];
    const t0 = max(voz.t, t);
    voz.t = t0 + seg;
    if (n === null) return void voz.boca.gain.setTargetAtTime(0, t0, 0.12);
    const f = 440 * 2 ** ((n + (alma ? 5 : 0)) / 12);
    for (const o of [voz.a, voz.b]) {
      o.frequency.setTargetAtTime(f, t0, 0.07);
      if (!alma && random() < 0.3) {
        o.frequency.setTargetAtTime(f * 0.5, t0 + seg * 0.6, 0.012); // falsete de porteiro: a voz quebra e volta
        o.frequency.setTargetAtTime(f, t0 + seg * 0.6 + 0.09, 0.02);
      }
    }
    voz.boca.gain.setTargetAtTime(0.9, t0, 0.14);
    voz.boca.gain.setTargetAtTime(0.5, t0 + seg * 0.7, 0.2);
  },
  /** Grito de n sílabas; voltas = quantas vezes a pedra devolve, cada vez mais baixo. */
  grito(tom, n, vol = 1, voltas = 0) {
    if (!ctx) return;
    const boca = filtro('bandpass', tom > 400 ? 2100 : 950, 0.9, mestre);
    for (let v = 0; v <= voltas; v++)
      for (let k = 0; k < n; k++) {
        const f = tom * (1 + 0.17 * Math.sin(k * 2.1 + 0.6));
        nota('sawtooth', f, v * 0.46 + k * 0.13, 0.16, 0.5 * vol * 0.4 ** v, f * 0.84, boca);
      }
  },
  /** Asa batendo para sair do lugar. */
  asas() {
    if (ctx) for (let k = 0; k < 7; k++) estouro(0.05, 0.2, 900 + k * 60, { tipo: 'bandpass', q: 1.2, t0: k * 0.075 });
  },
  /** Coruja-das-torres: o grito que parece pano rasgando. */
  rasga() {
    if (!ctx) return;
    for (let k = 0; k < 9; k++) estouro(0.16, 0.34, 2500 + k * 170, { tipo: 'bandpass', q: 3.5, t0: k * 0.075 });
    nota('sawtooth', 1500, 0.05, 0.7, 0.05, 2300);
  },
  /** Coração na garganta: duas pancadas. */
  coracao(f = 1) {
    if (!ctx) return;
    nota('sine', 62, 0, 0.16, 0.5 * f, 40);
    nota('sine', 54, 0.2, 0.2, 0.36 * f, 36);
  },
  /** Linha de pesca esticando: quanto mais tensa (0 a 1), mais fina. */
  linha(k) {
    if (ctx) nota('triangle', 190 + 620 * k * k, 0, 0.05, 0.035 + 0.05 * k);
  },
  respinga(f = 0.5) {
    if (ctx) {
      estouro(0.16 + f * 0.25, 0.05 + f * 0.13, 1300 + f * 900, { tipo: 'bandpass', q: 0.6 });
      estouro(0.3 + f * 0.4, f * 0.08, 520, { t0: 0.03 });
    }
  },
  passo(v, duro = 1) {
    if (ctx) estouro(0.05, 0.02 + v * 0.007, duro ? 1500 : 700, { tipo: 'bandpass', q: 0.9 });
  },
  buzina(v) {
    if (!ctx) return;
    if (v?.bike) {
      nota('sine', 2093, 0, 0.5, 0.09);
      nota('sine', 2637, 0, 0.35, 0.05);
      nota('sine', 2093, 0.16, 0.5, 0.09);
      return;
    }
    const m = v?.tipo === 'moto';
    nota('square', m ? 520 : 390, 0, 0.24, 0.05);
    nota('square', m ? 660 : 490, 0, 0.24, 0.05);
  },
  moeda() {
    if (ctx) [660, 880, 1175, 1568].forEach((f, i) => nota('triangle', f, i * 0.08, 0.22, 0.13));
  },
  gasta() {
    if (ctx) [880, 660].forEach((f, i) => nota('triangle', f, i * 0.07, 0.14, 0.09));
  },
  falha() {
    if (ctx) [392, 330, 247].forEach((f, i) => nota('triangle', f, i * 0.18, 0.3, 0.16));
  },
  fala(tom) {
    if (ctx) nota('triangle', tom * (0.94 + random() * 0.12), 0, 0.05, 0.07);
  },
  clique() {
    if (ctx) nota('triangle', 720, 0, 0.06, 0.1, 980);
  },
  /** Puxão no tecido. */
  pano() {
    if (ctx) estouro(0.16, 0.13, 2100, { tipo: 'bandpass', q: 0.6 });
  },
  recado() {
    if (ctx) {
      nota('sine', 1046, 0, 0.12, 0.12);
      nota('sine', 1568, 0.12, 0.22, 0.12);
    }
  },
  sobe() {
    if (ctx) [523, 659, 784, 1046].forEach((f, i) => nota('triangle', f, i * 0.1, 0.3, 0.13));
  },
  desce() {
    if (ctx) [523, 440, 349].forEach((f, i) => nota('triangle', f, i * 0.12, 0.28, 0.1));
  },
  despertador() {
    if (ctx)
      for (let k = 0; k < 6; k++) {
        nota('square', 1318, k * 0.22, 0.09, 0.05);
        nota('square', 1760, k * 0.22 + 0.1, 0.09, 0.05);
      }
  },
  apito() {
    if (ctx) for (let k = 0; k < 3; k++) nota('square', 2400 + k * 60, k * 0.09, 0.09, 0.05, 2700);
  },
  tiro() {
    if (ctx) {
      estouro(0.3, 0.8, 1900);
      nota('triangle', 160, 0, 0.12, 0.5, 40);
    }
  },
  largada(forte) {
    if (ctx) nota('square', forte ? 1318 : 659, 0, forte ? 0.6 : 0.2, 0.09);
  },
  latido() {
    if (ctx) {
      nota('sawtooth', 420, 0, 0.09, 0.12, 200);
      nota('sawtooth', 460, 0.17, 0.09, 0.12, 210);
    }
  },
  chute() {
    if (ctx) nota('sine', 180, 0, 0.09, 0.12, 80);
  },
  descarga() {
    if (ctx) {
      estouro(1.6, 0.18, 900);
      estouro(0.9, 0.12, 2400, { tipo: 'bandpass', t0: 0.3 });
    }
  },
  /** Porta de carro: o trinco quando abre, a pancada abafada quando bate. */
  porta(bateu) {
    if (!ctx) return;
    if (bateu) {
      estouro(0.08, 0.25, 500);
      nota('sine', 130, 0, 0.09, 0.16, 70);
    } else {
      estouro(0.025, 0.12, 2600, { tipo: 'bandpass' });
      estouro(0.03, 0.09, 1500, { tipo: 'bandpass', t0: 0.05 });
    }
  },
  camera() {
    if (ctx) {
      estouro(0.04, 0.2, 4000, { tipo: 'highpass' });
      estouro(0.05, 0.2, 3000, { tipo: 'highpass', t0: 0.09 });
    }
  },
};
