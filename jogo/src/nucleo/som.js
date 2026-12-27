// Todo o som é sintetizado na hora: nenhum arquivo, nenhuma música de terceiros.
import { estado } from './estado.js';
import { limita, amortece } from './util.js';

let ctx, mestre, ruido, motor, mar, sirene;

function geraRuido() {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
const osc = (tipo, f, destino) => {
  const o = ctx.createOscillator();
  o.type = tipo; o.frequency.value = f; o.connect(destino); o.start();
  return o;
};
const ganho = (v, destino) => { const g = ctx.createGain(); g.gain.value = v; g.connect(destino); return g; };

function nota(tipo, f, t0, dur, vol, f2) {
  const g = ganho(0, mestre), o = ctx.createOscillator(), t = ctx.currentTime + t0;
  o.type = tipo; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); o.start(t); o.stop(t + dur + 0.02);
}
function estouro(dur, vol, freq) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ganho(0, mestre), t = ctx.currentTime;
  s.buffer = ruido; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + dur);
}

export const som = {
  /** Só pode ser chamado dentro de um toque ou clique (regra dos navegadores). */
  liga() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    mestre = ganho(estado.opcoes.som ? 0.8 : 0, ctx.destination);
    ruido = geraRuido();
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = ganho(0, mestre); f.connect(g);
    motor = { f, g, a: osc('sawtooth', 50, f), b: osc('square', 25, ganho(0.5, f)), rpm: 0 };
    const s = ctx.createBufferSource(), fm = ctx.createBiquadFilter();
    s.buffer = ruido; s.loop = true; fm.type = 'lowpass'; fm.frequency.value = 420;
    mar = { g: ganho(0, mestre) }; s.connect(fm); fm.connect(mar.g); s.start();
    sirene = { g: ganho(0, mestre) }; sirene.o = osc('triangle', 700, sirene.g);
  },
  alterna() {
    estado.opcoes.som = !estado.opcoes.som;
    if (mestre) mestre.gain.value = estado.opcoes.som ? 0.8 : 0;
    return estado.opcoes.som;
  },
  suspende(sim) { if (ctx) sim ? ctx.suspend() : ctx.resume(); },

  /** Contínuos: ronco do motor (com marchas), mar e sirene. */
  ambiente(dt, { veiculo, acel, distMar, distSirene }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    let vol = 0;
    if (veiculo) {
      const v = Math.abs(veiculo.v), moto = veiculo.tipo === 'moto';
      const marcha = moto ? 5 : 7, faixa = (v % marcha) / marcha;
      const alvo = v < 0.5 ? 0.12 + acel * 0.5 : 0.3 + faixa * 0.55 + acel * 0.15 + limita(v / 40, 0, 0.3);
      motor.rpm = amortece(motor.rpm, alvo, 9, dt);
      const base = moto ? 48 : 34;
      motor.a.frequency.setTargetAtTime(base + motor.rpm * base * 2.1, t, 0.02);
      motor.b.frequency.setTargetAtTime((base + motor.rpm * base * 2.1) / 2, t, 0.02);
      motor.f.frequency.setTargetAtTime(260 + motor.rpm * 900 + acel * 300, t, 0.03);
      vol = 0.06 + acel * 0.05 + motor.rpm * 0.03;
    }
    motor.g.gain.setTargetAtTime(vol, t, 0.06);
    mar.g.gain.setTargetAtTime(limita(1 - distMar / 70, 0, 1) * (0.1 + 0.05 * Math.sin(t * 0.7)), t, 0.2);
    sirene.g.gain.setTargetAtTime(distSirene === null ? 0 : limita(1 - distSirene / 80, 0, 1) * 0.08, t, 0.05);
    sirene.o.frequency.setTargetAtTime(t % 0.9 < 0.45 ? 880 : 640, t, 0.04);
  },
  batida(f) { if (ctx) { estouro(0.25 + f * 0.02, limita(0.1 + f * 0.05, 0, 0.7), 900); nota('triangle', 90, 0, 0.18, 0.3, 45); } },
  tranco(f) { if (ctx) nota('sine', 110, 0, 0.1, limita(f * 0.12, 0.03, 0.25), 60); },
  buzina(moto) { if (ctx) { nota('square', moto ? 520 : 390, 0, 0.22, 0.05); nota('square', moto ? 660 : 490, 0, 0.22, 0.05); } },
  moeda() { if (ctx) [660, 880, 1175, 1568].forEach((f, i) => nota('triangle', f, i * 0.08, 0.22, 0.16)); },
  falha() { if (ctx) [392, 330, 247].forEach((f, i) => nota('triangle', f, i * 0.18, 0.3, 0.16)); },
  fala(tom) { if (ctx) nota('triangle', tom * (0.94 + Math.random() * 0.12), 0, 0.05, 0.07); },
  clique() { if (ctx) nota('triangle', 720, 0, 0.06, 0.1, 980); },
  latido() { if (ctx) { nota('sawtooth', 420, 0, 0.09, 0.12, 200); nota('sawtooth', 460, 0.17, 0.09, 0.12, 210); } },
  chute() { if (ctx) nota('sine', 180, 0, 0.09, 0.12, 80); },
};
