// O protagonista: um corpo com peso. Arranca, freia, faz curva inclinado, dá meia-volta, pula, passa muro, rola, nada,
// monta e desce. A física mora aqui; o desenho de cada gesto, em poses.js.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { limita, amortece, amorteceAng, difAng, suave, mistura } from '../nucleo/util.js';
import { altura, agua, LIMITE } from '../mundo/mapa/mapa.js';
import { anda, livre, solido, pisoSolido, apoioNaFrente } from '../mundo/mapa/colisao.js';
import { eventos } from '../nucleo/eventos.js';
import { aBordo, desembarca, assento } from './abordo.js';
import { passada } from './passo.js';
import { copia, puxa, gira, RAIZ, NEUTRA } from './poses/base.js';
import { andando, falandoAndando, pisa, pes } from './poses/andar.js';
import { pulando, rolando, tombado, passandoMuro, subindo, boiando, nadando } from './poses/movimento.js';
import { montado, montando, noBanco } from './poses/montado.js';
import { falando, ouvindo } from './poses/cena.js';
import { aToa, gesto } from './poses/gestos.js';
import { montaVisual, temCapuz } from '../vida/visual.js';
import { estado } from '../nucleo/estado.js';
import { som } from '../nucleo/som.js';
import { tamanho } from '../veiculos/modelos.js';
import { vaoDaPorta, peloVao, giroNoVao, noVao } from './porta.js';

const T = new THREE.Matrix4();
const rel = new THREE.Matrix4();
const V = new THREE.Vector3();
const { sin, cos, hypot, atan2, max, min, abs, sign, PI } = Math;
/** Chão de verdade embaixo de alguém: terreno ou laje. */
const chaoDe = (x, z, y) => max(altura(x, z), pisoSolido(x, z, y));
/** Para onde o braço aponta em primeira pessoa, do punho para trás: para fora, para baixo e para trás. */
const RETO = [0.38, -0.42, -0.82];
const MAOS = [new Float64Array(12), new Float64Array(12)];
const VOLANTE = { y: -0.375, z: 0.43, r: 0.185, s: Math.sin(0.42), c: Math.cos(0.42) }; // o volante de cada carro (ferramentas/carros/interior.py), medido do olho
/** O que a mão do jogador manda enquanto ele está preso no lugar: nada. */
const ENTRA = 1.5; // segundos da mão na maçaneta até sentado
const SAI = 1.3;
/** Sair é entrar de trás para a frente; a porta leva um instante para abrir e o corpo espera por ela. */
const saindo = (k) => 1 - limita((k - 0.16) / 0.8, 0, 1) * 0.8;
const QUIETO = { x: 0, y: 0, turbo: false, pulso: () => false };
const OP = { manco: 0, agacha: 0, cansado: 0, ar: 0, lado: 0 };

export class Jogador {
  constructor(x, z, yaw) {
    Object.assign(this, {
      x,
      z,
      yaw,
      vy: 0,
      vel: 0,
      fase: 0,
      noAr: false,
      veiculo: null,
      caidoPor: 0,
      vx: 0,
      vz: 0,
      t: 0,
      folego: 1,
      gas: 1,
      acao: null,
      manco: 0,
      celular: false,
      extras: [],
      velVis: 0,
    });
    // mx, mz: velocidade no mundo · giroV: quão depressa o corpo vira · ac: aceleração de agora · ag: joelho dobrado · pivo: meia-volta
    Object.assign(this, {
      mx: 0,
      mz: 0,
      giroV: 0,
      ac: 0,
      curva: 0,
      cai_: 0,
      ag: 0,
      agV: 0,
      pivo: false,
      prepara: 0,
      olha: 0,
      olhaV: 0,
      ar: 0,
      nadando: false,
      ladeira: 0,
      lado: 1,
      tAr: 0,
      corrido: 0,
      queda: 2.3,
      voo: 0,
      dtv: 0,
      mist: 0,
      jeito: '',
      offE: 0,
      offD: 0,
      yv: null,
      cansado: 0,
      toa: 0,
      nToa: 0,
      fala: null,
    }); // toa: há quanto tempo está parado sem nada para fazer · fala: numa conversa, true = é ele falando
    this.y = altura(x, z);
    this.segura = null; // o que leva na mão (ver desenha)
    this.ombro = null; // quem vai no ombro (idem)
    this.maos = [new Float64Array(12), new Float64Array(12), new Float64Array(12)];
    this.pose = { ...NEUTRA };
    this.ultima = copia(NEUTRA, {});
    this.velha = copia(NEUTRA, {});
    this.veste();
  }
  /** Refaz o boneco com o que está salvo. prova = { camisa: 'id', corte: 'id', ... } só para experimentar. */
  veste(prova) {
    this.v = montaVisual({ ...prova, extra: [...this.extras] });
  }
  /** Põe ou tira o capuz. Parado, as duas mãos vão à nuca; andando ou pilotando, é num puxão só. */
  capuz(sim = !estado.visual.capuz) {
    if (!temCapuz() || this.nadando) return;
    const troca = () => {
      estado.visual.capuz = sim;
      this.veste();
      som.pano();
    };
    if (!this.livre || this.vel > 0.6 || this.noAr) return this.acao ? undefined : troca();
    let foi = false;
    this.faz(
      0.95,
      (k, t) => {
        if (k > 0.52 && !foi) {
          foi = true;
          troca();
        }
        const u = 0.6 * min(1, 2.6 * min(k, 1 - k));
        andando(0, 0, t);
        gesto('nuca', u, 1, 0.9);
        return gesto('nuca', u, 0, 0.9);
      },
      { aoFim: () => foi || troca() },
    );
  }
  get rapidez() {
    return this.veiculo ? this.veiculo.rapidez : this.vel;
  }
  get onde() {
    return this.veiculo ?? this;
  }
  get livre() {
    return !this.acao && !this.veiculo && this.caidoPor <= 0;
  }

  atualiza(dt, ent, cam) {
    this.t += dt;
    this.dtv += dt;
    this.agV += (-139 * this.ag - 23.6 * this.agV) * dt;
    this.ag = limita(this.ag + this.agV * dt, 0, 1.15);
    if (this.acao) return this._acao(dt);
    if (this.veiculo) {
      const v = this.veiculo;
      const moto = v.tipo === 'moto'; // v.guia: outra pessoa está dirigindo e ele vai de carona
      v.atualiza(
        dt,
        v.guia
          ? v.guia(dt)
          : {
              acel: ent.acel,
              freio: ent.freio,
              mao: ent.mao > 0,
              dir: ent.x,
              grau: moto && ent.turbo,
              folego: v.bike ? this.folego * (this.gas < 0.12 ? 0.75 : 1) : 1,
            },
      );
      if (this.veiculo) {
        this.x = v.x;
        this.y = v.y;
        this.z = v.z;
        this.yaw = v.yaw;
      }
      this.gas = min(1, this.gas + dt * 0.12);
      this.cansado = max(0, this.cansado - dt * 0.1);
      return;
    }
    if (this.caidoPor > 0) {
      // rolando no chão depois de um tombo
      this.caidoPor -= dt;
      this.vx = amortece(this.vx, 0, 2.6, dt);
      this.vz = amortece(this.vz, 0, 2.6, dt);
      this._move(this.vx * dt, this.vz * dt, dt);
      this.vel = this.mx = this.mz = this.giroV = this.ac = 0;
      if (this.nadando) this.caidoPor = min(this.caidoPor, 0.15);
      return; // caiu na água: já sai nadando
    }
    this._anda(dt, ent, cam);
  }

  _anda(dt, ent, cam) {
    if (this.segura?.parado) ent = QUIETO; // pescando, por exemplo: as mãos estão ocupadas e o pé fica
    const P = CFG.pe;
    const m = min(1, hypot(ent.x, ent.y));
    const primeira = cam.modo === 'primeira' && !cam.cena;
    const r = limita((this.vel - 1.2) / 4.2, 0, 1);
    const fundo = agua(this.x, this.z);
    const agora = this.vel;
    let alvo = 0;
    let d = 0;
    let rumo = this.yaw;
    let corre = false;
    if (m > 0.05) {
      const fx = sin(cam.yaw);
      const fz = cos(cam.yaw);
      rumo = atan2(fx * ent.y - fz * ent.x, fz * ent.y + fx * ent.x);
      d = difAng(this.yaw, rumo);
      if (this.gas < 0.03) this.semGas = true;
      else if (this.gas > 0.28) this.semGas = false;
      corre = ent.turbo && !this.semGas && this.folego >= 0.95; // zerou o fôlego: trota até recuperar um pouco
      if (this.nadando) alvo = corre ? P.nadaForte : P.nada * max(0.5, m);
      else {
        alvo = corre ? P.correr : m > 0.75 ? P.trotar : mistura(0.9, P.andar, min(1, m / 0.6));
        alvo *=
          (this.folego < 0.95 ? 0.72 : 1) *
          (1 - limita(fundo * 0.62, 0, 0.7)) *
          (1 - 0.35 * this.manco) *
          (1 - 0.45 * limita(this.ladeira, 0, 0.7));
        if (this.celular || cam.dentro) alvo = min(alvo, P.andar);
      }
    }
    this.gas = limita(this.gas + dt * (corre ? -0.055 : m > 0.05 ? 0.09 : 0.16), 0, 1);
    this.cansado = amortece(this.cansado, limita((0.75 - this.gas) / 0.55, 0, 1), 0.7, dt);
    this.ar += dt * mistura(1.7, 6.2, this.cansado);

    if (primeira) {
      // pelos olhos dele: anda para qualquer lado sem precisar virar o corpo
      const a = alvo > 0.1 ? 9 : 12;
      const dx = sin(rumo) * alvo - this.mx;
      const dz = cos(rumo) * alvo - this.mz;
      const l = hypot(dx, dz);
      const k = l > a * dt ? (a * dt) / l : 1;
      const q = this.noAr ? 0.12 : 1;
      this.mx += dx * k * q;
      this.mz += dz * k * q;
      this.vel = hypot(this.mx, this.mz);
      if (alvo === 0 && this.vel < 0.08) this.vel = this.mx = this.mz = 0;
      this.yaw = this.vel > 0.15 ? atan2(this.mx, this.mz) : cam.yaw;
      this.giroV = this.curva = 0;
      this.ac = 0;
    } else {
      // meia-volta correndo: finca o pé, freia, e só então vira
      if (!this.pivo) this.pivo = agora > 2.6 && abs(d) > 1.95 && m > 0.4 && !this.noAr && !this.nadando;
      else if (m <= 0.05 || abs(d) < 0.9 || this.noAr) this.pivo = false;
      const fincado = this.pivo && agora > 1.5;
      const teto = this.nadando ? 2.6 : mistura(10, 3.7, r);
      let pede = limita(d * mistura(9, 5.5, r), -teto, teto);
      let responde = mistura(18, 10, r);
      if (fincado) {
        alvo = 0;
        pede = sign(d) * 1.6;
      } else if (this.pivo) {
        alvo = min(alvo, 1.4);
        pede = sign(d) * 11;
        responde = 26;
      } else alvo *= 1 - 0.4 * limita((abs(d) - 0.6) / 1.6, 0, 1);
      if (this.noAr) pede *= 0.18;
      this.giroV = amortece(this.giroV, pede, responde, dt);
      this.yaw += this.giroV * dt;
      if (this.yaw > PI) this.yaw -= 2 * PI;
      else if (this.yaw < -PI) this.yaw += 2 * PI;
      const sobe = agora < 1.7 ? 6.6 : agora < P.trotar ? 4.9 : 2.9;
      const desce = fincado ? 17 : this.nadando ? 2.4 : m > 0.05 ? 6.5 : 7.5 + 4.5 * r;
      this.ac = amortece(
        this.ac,
        limita((alvo - agora) * 9, -desce, this.nadando ? 2.2 : sobe) * (this.noAr ? 0.12 : 1),
        16,
        dt,
      );
      this.vel = max(0, agora + this.ac * dt);
      if (!alvo && this.vel < 0.07) this.vel = this.ac = 0;
      this.mx = sin(this.yaw) * this.vel;
      this.mz = cos(this.yaw) * this.vel;
    }
    this.curva = amortece(this.curva, limita(this.giroV * this.vel * 0.021, -0.27, 0.27), 9, dt);
    this.cai_ = amortece(this.cai_, this.noAr || this.nadando ? 0 : limita(this.ac * 0.03, -0.2, 0.19), 10, dt);

    if (this.nadando) {
      // na beira do deque: o botão de pular, ou nadar contra ela, puxa o corpo para cima
      this.tBeira = m > 0.5 && this.vel < 0.75 ? (this.tBeira ?? 0) + dt : 0;
      if (this.tBeira > 0.5 || ent.pulso('espaco')) {
        const f =
          apoioNaFrente(this.x, this.z, this.y, sin(this.yaw), cos(this.yaw), P.boia + 1.2, 1.05) ?? this._beira();
        this.tBeira = 0;
        if (f) return this._obstaculo(f);
      }
    } else if (ent.pulso('espaco') && !this.noAr && this.prepara <= 0) {
      const f = apoioNaFrente(
        this.x,
        this.z,
        this.y,
        sin(this.yaw),
        cos(this.yaw),
        this.folego < 0.95 ? P.sobe : P.escala,
        0.95 + this.vel * 0.13,
      );
      if (f) return this._obstaculo(f);
      this.prepara = this.vel > 2 ? 0.035 : 0.085;
      this.agV += this.vel > 2 ? 3 : 8;
    }
    if (this.noAr && this.tAr > 0.06 && m > 0.3 && !primeira) {
      // pulou de longe e alcançou a beirada: agarra e sobe
      const f = apoioNaFrente(this.x, this.z, this.y, sin(this.yaw), cos(this.yaw), P.agarra, 0.7);
      if (f && f.y - this.y > 0.3) return this._obstaculo(f);
    }
    if (this.prepara > 0 && (this.prepara -= dt) <= 0) {
      this.vy = P.pulo;
      this.noAr = true;
      this.tAr = 0;
      this.lado = sin(this.fase) > 0 ? -1 : 1;
      this.corrido = limita((this.vel - 1.5) / 2.5, 0, 1);
      this.agV = min(this.agV, 0);
      eventos.emite('pulo', { v: this.vel });
    }

    const x0 = this.x;
    const z0 = this.z;
    this._move(this.mx * dt, this.mz * dt, dt);
    if (this.acao || this.caidoPor > 0) return;
    const real = hypot(this.x - x0, this.z - z0) / dt;
    if (real < this.vel * 0.35 && !this.noAr) {
      if (this.vel > 5) {
        this.agV += 2.4;
        eventos.emite('esbarrao', { v: this.vel });
      }
      const k = Math.exp(-7 * dt);
      const novo = real + 0.3 + (this.vel - real - 0.3) * k;
      if (novo < this.vel) {
        this.mx *= novo / this.vel;
        this.mz *= novo / this.vel;
        this.vel = novo;
      }
    }
    // pé anda o que o corpo andou; virando parado, dá passinhos
    const vv = min(this.vel, real + 0.35);
    const passinho = this.vel < 0.3 ? min(0.75, abs(this.giroV) * 0.17) : 0;
    this.velVis = passinho > 0.12 ? max(vv, passinho) : vv > 0.15 ? vv : 0;
    this.fase += passada(this.velVis) * dt;
    if (this.nadando) this.fase += (0.6 + this.vel * 1.3) * dt;
    let l = 0;
    if (this.vel > 0.3 && !this.noAr && !this.nadando) {
      const s = this.mx / this.vel;
      const c = this.mz / this.vel;
      const g = chaoDe(this.x + s * 0.5, this.z + c * 0.5, this.y + 0.5) - this.y;
      if (abs(g) < 0.6) l = g / 0.5;
    }
    this.ladeira = amortece(this.ladeira, l, 7, dt);
  }

  /** Muro, caixa ou banca na frente: passa por cima sem parar se o outro lado estiver livre; senão, sobe. */
  _obstaculo(f) {
    const h = f.y - this.y;
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const v = this.vel;
    const de = { x: this.x, y: this.y, z: this.z };
    if (h <= 1.25)
      for (let d = hypot(f.x - this.x, f.z - this.z) + 0.55; d < 2.5; d += 0.3) {
        const x = this.x + s * d;
        const z = this.z + c * d;
        const g = chaoDe(x, z, this.y + 0.1);
        if (
          g > this.y + 0.3 ||
          solido(x, g + 0.5, z) ||
          solido(x, g + 1.3, z) ||
          solido(x - s * 0.3, f.y + 0.75, z - c * 0.3) ||
          !livre(x, z, 0.28, max(g, this.y - 0.4))
        )
          continue;
        const fim = max(g, this.y - 0.5);
        const topo = f.y - 0.42;
        this.acao = {
          t: 0,
          dur: limita(d / max(2.9, v * 0.8), 0.42, 0.72),
          sai: max(v * 0.86, 2),
          cai: g < fim - 0.3,
          mist: 0.1,
          pose: (k) => passandoMuro(k, h, v * 0.86),
          move: (k) => {
            const q = sin(PI * limita(k, 0, 1)) ** 0.8;
            this.x = mistura(de.x, x, k);
            this.z = mistura(de.z, z, k);
            this.y = mistura(mistura(de.y, fim, k), max(topo, mistura(de.y, fim, k)), q);
          },
        };
        eventos.emite('escalou', { h });
        return;
      }
    const a = h > 1.5 ? 0 : 1;
    this.acao = {
      t: 0,
      dur: h <= 0.8 ? 0.5 : h <= 1.5 ? 0.78 : 1.2,
      sai: h <= 0.8 ? min(v, 1.6) : 0,
      mist: 0.12,
      pose: (k) => subindo(k, h),
      move: (k) => {
        const p = suave(limita((k - 0.14) / 0.56, 0, 1));
        const q = suave(limita((k - 0.4) / 0.45, 0, 1));
        const pulo = a ? 0 : sin(limita(k / 0.3, 0, 1) * PI * 0.5) * 0.18 * (1 - p);
        this.x = mistura(de.x, f.x, q);
        this.z = mistura(de.z, f.z, q);
        this.y = mistura(de.y, f.y, p) + pulo;
      },
    };
    eventos.emite('escalou', { h });
  }
  /** Nadando contra a beira: o primeiro chão firme logo à frente (deque, pedra, barranco baixo), se der para puxar o corpo. */
  _beira() {
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const ate = this.y + CFG.pe.boia + 1.5;
    for (let d = 0.35; d < 1.5; d += 0.15) {
      const x = this.x + s * d;
      const z = this.z + c * d;
      const px = x + s * 0.3;
      const pz = z + c * 0.3;
      const h = chaoDe(px, pz, ate);
      if (h > ate) return null; // paredão
      if (agua(x, z) < 0.9 && abs(h - chaoDe(x, z, ate)) < 0.5 && livre(px, pz, 0.26, h + 0.02))
        return { x: px, z: pz, y: h };
    }
    return null;
  }
  /** Rolamento: de quem pousa correndo, ou de quem se joga para o lado. */
  rola(v = max(3.2, this.vel * 0.75), yaw = this.yaw) {
    this.yaw = yaw;
    const s = sin(yaw);
    const c = cos(yaw);
    this.vel = 0;
    this.acao = {
      t: 0,
      dur: 0.82,
      sai: v * 0.9,
      mist: 0.08,
      pose: (k) => rolando(k, this.t),
      solto: true,
      move: (k, dt) => this._move(s * v * dt, c * v * dt, dt),
    };
    eventos.emite('rolou', {});
  }

  _acao(dt) {
    const a = this.acao;
    a.t += dt;
    const k = min(1, a.t / a.dur);
    if (a.move) a.move(k, dt);
    else if (a.para) {
      const s = suave(k);
      this.x = mistura(a.de.x, a.para.x, s);
      this.z = mistura(a.de.z, a.para.z, s);
      this.y = mistura(a.de.y, a.para.y ?? a.de.y, s);
    }
    this.vel = this.mx = this.mz = this.giroV = this.ac = 0;
    if (k < 1 || a.fica) return;
    this.acao = null;
    if (!a.solto) {
      this.noAr = !!a.cai;
      this.vy = 0;
    }
    if (a.cai) {
      this.vy = -1;
      this.tAr = 0.3;
      this.corrido = 1;
    }
    if (a.sai) {
      this.vel = a.sai;
      this.mx = sin(this.yaw) * a.sai;
      this.mz = cos(this.yaw) * a.sai;
      this.fase = 1.2;
    }
    a.aoFim?.();
  }

  _move(dx, dz, dt) {
    const P = CFG.pe;
    const x0 = this.x;
    const z0 = this.z;
    const s = anda(this.x, this.z, dx, dz, P.raio, this.y, null, dt);
    this.x = limita(s.x, LIMITE.x0, LIMITE.x1);
    this.z = limita(s.z, LIMITE.z0, LIMITE.z1);
    let h = chaoDe(this.x, this.z, this.y);
    if (h - this.y > 0.55 && !this.noAr) {
      this.x = x0;
      this.z = z0;
      h = chaoDe(x0, z0, this.y);
    }
    const w = agua(this.x, this.z);
    const boia = w > 1 ? altura(this.x, this.z) + w - P.boia : -99;
    if (boia > h && this.y < boia + 0.3) {
      // fundo demais para pisar: a água segura
      if (this.noAr) {
        eventos.emite('mergulho', { v: -this.vy });
        this.noAr = false;
      }
      this.nadando = true;
      this.vy += ((boia - this.y) * 26 - this.vy * 7) * dt;
      this.y = max(h, this.y + this.vy * dt);
      return;
    }
    if (this.nadando) {
      this.nadando = false;
      this.vy = 0;
    }
    this.vy -= P.gravidade * dt;
    this.y += this.vy * dt;
    if (this.y <= h || (!this.noAr && this.y - h < 0.42)) {
      const vy = this.vy;
      const caiu = this.noAr;
      this.y =
        this.y < h
          ? min(h, this.y + 5 * dt + max(0, h - this.y - 0.25))
          : max(h, this.y - 7 * dt - max(0, this.y - h - 0.25));
      this.vy = 0;
      this.noAr = false;
      if (caiu) this._pousa(-vy);
    } else {
      if (!this.noAr) {
        this.noAr = true;
        this.tAr = 0;
        this.corrido = limita((this.vel - 1.5) / 2.5, 0, 1);
        this.lado = sin(this.fase) > 0 ? -1 : 1;
      }
      this.tAr += dt;
    }
  }
  /** v = velocidade do impacto: 4,6 é um pulo; 9 é cair de uma laje; 12 machuca. */
  _pousa(v) {
    if (this.acao || this.caidoPor > 0) return;
    if (v > 11.8) {
      this.voo = this.vel > 3 ? 1 : 0;
      this.caidoPor = this.queda = this.voo ? 2.4 : 2.1;
      this.vx = this.mx * 0.6;
      this.vz = this.mz * 0.6;
      eventos.emite('queda', { v });
      return;
    }
    if (v > 8.2 && this.vel > 2.2) {
      eventos.emite('pouso', { v });
      return this.rola();
    }
    if (v < 2.5) return;
    this.agV += v * 2.9;
    const k = 1 - limita((v - 3) * 0.075, 0, 0.6);
    this.vel *= k;
    this.mx *= k;
    this.mz *= k;
    this.fase = this.lado > 0 ? 0.25 : 0.25 + PI;
    eventos.emite('pouso', { v });
  }

  monta(v) {
    v.tombada = false;
    v.vRoll = 0;
    v.roll = 0;
    this.veiculo = v;
    this.acao = null;
    this.vel = this.mx = this.mz = this.giroV = this.ac = this.ag = this.agV = 0;
    this.nadando = false;
    this.celular = false;
    eventos.emite('montou', { veiculo: v });
  }
  /** Vai até o lado do veículo, passa a perna (ou entra pela porta) e senta. */
  embarca(v) {
    if (!this.livre) return;
    if (v.barco) aBordo(this, v);
    else {
      v.tombada = false;
      v.vRoll = 0;
      this.celular = false;
      this.fase = 0;
      if (v.tipo === 'moto') this._subeNaMoto(v);
      else this._entraNoCarro(v);
    }
    eventos.emite('embarcou', { veiculo: v });
  }
  _subeNaMoto(v) {
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const lado = (this.x - v.x) * c - (this.z - v.z) * s >= 0 ? 1 : -1;
    const dz = v.M.piloto.z;
    const px = v.x + c * 0.55 * lado + s * dz;
    const pz = v.z - s * 0.55 * lado + c * dz;
    const de = { x: this.x, z: this.z, y: this.y };
    const D = hypot(px - de.x, pz - de.z);
    const vai = limita(D / 2.1, 0.1, 0.75);
    const senta = 0.62;
    const dur = vai + senta;
    const rumo = D > 0.3 ? atan2(px - de.x, pz - de.z) : v.yaw;
    const chao = chaoDe(px, pz, this.y + 0.3);
    this.acao = {
      t: 0,
      dur,
      mist: 0.12,
      veiculo: v,
      move: (k, dt) => {
        const t = k * dur;
        if (t < vai) {
          const q = t / vai;
          this.x = mistura(de.x, px, q);
          this.z = mistura(de.z, pz, q);
          this.y = mistura(de.y, chao, q);
          this.yaw = amorteceAng(this.yaw, q < 0.6 ? rumo : v.yaw, 15, dt);
          this.fase += passada(min(2.1, D / vai)) * dt;
        } else {
          this.x = px;
          this.z = pz;
          this.y = chao;
          this.yaw = amorteceAng(this.yaw, v.yaw, 18, dt);
          if (abs(v.roll) > 0.01) v.roll = amortece(v.roll, 0, 8, dt);
        }
      },
      pose: (k) => {
        const t = k * dur;
        return t < vai
          ? andando(this.fase, min(2.1, D / vai), this.t)
          : montando((t - vai) / senta, v.M, lado, v.giroPedal);
      },
      // o corpo sai do lado da moto e vai para o banco
      onde: (k) => this._noBanco(v, suave(limita((k * dur - vai) / senta / 0.9 - 0.12, 0, 1))),
      aoFim: () => this.monta(v),
    };
  }
  /** Onde o corpo está no caminho entre o lado da moto (q = 0) e o banco (q = 1). */
  _noBanco(v, q) {
    if (q <= 0) return null;
    V.set(0, v.M.piloto.y, v.M.piloto.z).applyMatrix4(v.raiz);
    return {
      x: mistura(this.x, V.x, q),
      y: mistura(this.y, V.y, q) + sin(q * PI) * 0.08,
      z: mistura(this.z, V.z, q),
    };
  }

  /** Onde ele fica em pé para mexer na porta deste lado. */
  _naPorta(v, lado) {
    const R = vaoDaPorta(v, lado);
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const l = R.L * lado;
    return { x: v.x + c * l + s * R.A, z: v.z - s * l + c * R.A, L: l };
  }
  /** Carro: dá a volta se precisar, puxa a maçaneta, espera a porta abrir, entra, senta e bate a porta. */
  _entraNoCarro(v) {
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const l0 = (this.x - v.x) * c - (this.z - v.z) * s;
    const a0 = (this.x - v.x) * s + (this.z - v.z) * c;
    const lado = l0 >= 0 ? 1 : -1;
    const P = this._naPorta(v, lado);
    // vindo da frente ou de trás, passa primeiro pela quina: ninguém corta caminho por dentro do capô
    const via = [{ x: this.x, z: this.z }];
    if (abs(l0) < abs(P.L) - 0.12) via.push({ x: v.x + c * P.L + s * a0, z: v.z - s * P.L + c * a0 });
    via.push(P);
    const trecho = via.slice(1).map((b, i) => hypot(b.x - via[i].x, b.z - via[i].z));
    const D = trecho.reduce((m, d) => m + d, 0);
    const vai = limita(D / 2.5, 0.08, 1.3);
    const dur = vai + ENTRA;
    const y0 = this.y;
    const chao = chaoDe(P.x, P.z, this.y + 0.3);
    const R = vaoDaPorta(v, lado, chao - v.y);
    this.acao = {
      t: 0,
      dur,
      mist: 0.12,
      veiculo: v,
      move: (k, dt) => {
        const t = k * dur;
        if (t < vai) {
          let d = (t / vai) * D;
          let i = 0;
          while (i < trecho.length - 1 && d > trecho[i]) d -= trecho[i++];
          const q = trecho[i] > 1e-3 ? min(1, d / trecho[i]) : 1;
          const a = via[i];
          const b = via[i + 1];
          this.x = mistura(a.x, b.x, q);
          this.z = mistura(a.z, b.z, q);
          this.y = mistura(y0, chao, t / vai);
          if (trecho[i] > 0.2 && vai - t > 0.16) this.yaw = amorteceAng(this.yaw, atan2(b.x - a.x, b.z - a.z), 15, dt);
          else this.yaw = amorteceAng(this.yaw, v.yaw - lado * 1.2, 14, dt);
          this.fase += passada(min(2.5, D / vai)) * dt;
          return;
        }
        const n = (t - vai) / ENTRA;
        this.x = P.x;
        this.z = P.z;
        this.y = chao;
        this.yaw = amorteceAng(this.yaw, v.yaw + giroNoVao(n, lado), 24, dt);
        if (n > 0.07 && n < 0.72) v.seguraPorta(lado);
      },
      pose: (k) => {
        const t = k * dur;
        return t < vai
          ? andando(this.fase, min(2.5, D / vai), this.t)
          : noVao((t - vai) / ENTRA, R, difAng(v.yaw, this.yaw));
      },
      onde: (k) => {
        const n = (k * dur - vai) / ENTRA;
        return n > 0.2 ? peloVao(n, R, V).applyMatrix4(v.raiz) : null;
      },
      aoFim: () => this.monta(v),
    };
  }
  /** Desce do lado livre. Devolve falso se ainda estiver rápido. onde: lugar já escolhido para descer do barco. */
  desmonta(onde) {
    const v = this.veiculo;
    if (!v || v.rapidez > 3.5) return false;
    if (v.barco) {
      desembarca(this, v, onde);
      eventos.emite('desmontou', { veiculo: v });
      return true;
    }
    const moto = v.tipo === 'moto';
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    v.v = v.lat = v.giro = 0;
    this.veiculo = null;
    const [, , f, t] = tamanho(v.M);
    const longe = moto ? 1.9 : max(f, t) + 0.5;
    const opcoes = [
      ...(moto
        ? [
            { x: v.x + c * 0.75, z: v.z - s * 0.75 },
            { x: v.x - c * 0.75, z: v.z + s * 0.75 },
          ]
        : [this._naPorta(v, 1), this._naPorta(v, -1)]),
      { x: v.x - s * longe, z: v.z - c * longe },
      { x: v.x + s * longe, z: v.z + c * longe },
    ];
    const n = max(
      0,
      opcoes.findIndex((o) => livre(o.x, o.z, CFG.pe.raio, v.y)),
    );
    const { x, z } = opcoes[n];
    this.x = x;
    this.z = z;
    this.y = chaoDe(x, z, v.y);
    this.yaw = v.yaw;
    this.vy = 0;
    this.noAr = false;
    this.yv = null;
    if (n < 2) {
      const lado = n ? -1 : 1;
      const R = moto ? null : vaoDaPorta(v, lado, this.y - v.y);
      this.acao = {
        t: 0,
        dur: moto ? 0.5 : SAI,
        mist: 0,
        veiculo: v,
        move: (k, dt) => {
          this.x = x;
          this.z = z;
          if (moto) return;
          this.yaw = amorteceAng(this.yaw, v.yaw + giroNoVao(saindo(k), lado, true), 24, dt);
          if (k < 0.8) v.seguraPorta(lado);
        },
        pose: (k) =>
          moto ? montando(1 - k, v.M, lado, v.giroPedal) : noVao(saindo(k), R, difAng(v.yaw, this.yaw), true),
        onde: (k) =>
          moto ? this._noBanco(v, 1 - suave(limita(k / 0.85, 0, 1))) : peloVao(saindo(k), R, V).applyMatrix4(v.raiz),
      };
    }
    eventos.emite('desmontou', { veiculo: v });
    return true;
  }
  /** Arremessado da moto. */
  cai(v) {
    this.veiculo = null;
    const f = limita(v.v, -4, 11) * 0.6;
    this.x = v.x;
    this.z = v.z;
    this.y = v.y + 0.5;
    this.yaw = v.yaw;
    this.acao = null;
    this.voo = f > 1.5 ? 1 : 0;
    this.yv = null;
    this.vx = sin(v.yaw) * f;
    this.vz = cos(v.yaw) * f;
    this.vy = v.barco ? 3.4 : 2.6;
    this.noAr = true;
    this.caidoPor = this.queda = 2.4;
    this.banco = null;
  }
  /** Derrubado por um carro ou por um soco. */
  derruba(vx, vz, sobe = 2.2) {
    if (this.veiculo) return;
    this.acao = null;
    this.vx = vx;
    this.vz = vz;
    this.vy = sobe;
    this.noAr = true;
    const v = hypot(vx, vz);
    this.voo = v > 3 ? 1 : 0;
    if (v > 0.5) this.yaw = atan2(vx, vz);
    this.caidoPor = this.queda = 2.4;
  }
  poe(x, z, yaw, y) {
    Object.assign(this, {
      x,
      z,
      yaw,
      vy: 0,
      vel: 0,
      mx: 0,
      mz: 0,
      giroV: 0,
      ac: 0,
      ag: 0,
      agV: 0,
      curva: 0,
      cai_: 0,
      pivo: false,
      prepara: 0,
      noAr: false,
      nadando: false,
      caidoPor: 0,
      veiculo: null,
      acao: null,
      yv: null,
      jeito: '',
    });
    this.y = y ?? altura(x, z);
  }
  /** Faz uma cena curta: pose(k, t) por dur segundos, andando de onde está até `para` se for dado. */
  faz(dur, pose, { para = null, aoFim, fica = false, raiz = null } = {}) {
    this.vel = 0;
    this.celular = false;
    this.acao = { t: 0, dur, pose, para, de: { x: this.x, y: this.y, z: this.z }, aoFim, fica, raiz };
  }
  solta() {
    const a = this.acao;
    this.acao = null;
    a?.aoFim?.();
  }

  /** Matriz do quadril de quem está pilotando. */
  _naMoto(v, onde = v.M.piloto) {
    rel.multiplyMatrices(v.raiz, T.makeTranslation(onde.x ?? 0, onde.y, onde.z));
    return onde.yaw ? rel.multiply(T.makeRotationY(onde.yaw)) : rel;
  }

  /** Primeira pessoa no carro: as duas mãos no volante, dez para as duas, rodando junto com ele até onde o braço alcança. */
  _aoVolante(elenco, v) {
    const V2 = VOLANTE;
    const gira = 0.95 * Math.tanh((v.esterco * 3.6) / 0.95);
    const e = rel.multiplyMatrices(
      v.raiz,
      T.makeTranslation(v.p.volanteX ?? 0.36, v.M.olhoY ?? 1.14, v.M.olhoZ ?? -0.12),
    ).elements;
    for (let q = 0; q < 2; q++) {
      const a = (q ? -1 : 1) * 1.02 + gira;
      const sa = sin(a);
      const ca = cos(a);
      const M = MAOS[q];
      const por = 0.62;
      const pc = cos(por);
      const ps = sin(por); // r: do centro para o aro, t: ao longo do aro, n: do volante para o motorista
      const r = [sa, ca * V2.c, ca * V2.s];
      const t = [ca, -sa * V2.c, -sa * V2.s];
      const n = [0, V2.s, -V2.c];
      const d = [-n[0] * pc - r[0] * ps, -n[1] * pc - r[1] * ps, -n[2] * pc - r[2] * ps];
      const z = [-(t[1] * d[2] - t[2] * d[1]), -(t[2] * d[0] - t[0] * d[2]), -(t[0] * d[1] - t[1] * d[0])];
      const p = [
        V2.r * r[0] - d[0] * 0.066 + z[0] * 0.012,
        V2.y + V2.r * r[1] - d[1] * 0.066 + z[1] * 0.012,
        V2.z + V2.r * r[2] - d[2] * 0.066 + z[2] * 0.012,
      ];
      for (let i = 0; i < 3; i++) {
        const l = (o) => e[i] * o[0] + e[4 + i] * o[1] + e[8 + i] * o[2];
        M[i * 4] = l(t);
        M[i * 4 + 1] = -l(d);
        M[i * 4 + 2] = l(z);
        M[i * 4 + 3] = l(p) + e[12 + i];
      }
    }
    // o banco fica para trás do olho; em primeira pessoa o corpo chega um pouco à frente para o braço alcançar o volante
    const R = (v.vao ??= vaoDaPorta(v, 1));
    peloVao(1, R, V);
    elenco.dono(this, v.x, v.z, 1);
    elenco.pega = MAOS;
    elenco.pessoa(
      rel.multiplyMatrices(v.raiz, T.makeTranslation(V.x, V.y, V.z + 0.1)),
      this.v,
      noVao(1, R, 0),
      'corpo',
    );
    elenco.pega = null;
  }
  /** Troca de gesto sem estalo: guarda a última pose e mistura com a nova. */
  _emenda(p, jeito, tempo) {
    if (jeito !== this.jeito) {
      if (this.jeito && tempo > 0) {
        copia(this.ultima, this.velha);
        this.mist = 1;
        this.tMist = tempo;
      } else this.mist = 0;
      this.jeito = jeito;
    }
    if (this.mist > 0) {
      puxa(this.velha, suave(this.mist));
      this.mist -= this.dtv / this.tMist;
    }
    copia(p, this.ultima);
    return p;
  }
  _emPe(cam, chao) {
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const dt = this.dtv;
    if (this.yv === null || abs(this.yv - this.y) > 0.6 || this.noAr || this.nadando) this.yv = this.y;
    else this.yv = amortece(this.yv, this.y, 15, dt);
    // cabeça acompanha a câmera, como quem procura alguma coisa
    const olha = difAng(this.yaw, cam.yaw);
    const quer =
      cam.modo === 'primeira' || cam.cena || abs(olha) > 2.1
        ? 0
        : limita(olha, -1.15, 1.15) * (this.vel > 5 ? 0.45 : 0.8);
    this.olha = amortece(this.olha, quer, 4.5, dt);
    this.olhaV = amortece(this.olhaV, limita((cam.pitch - 0.16) * 0.5, -0.35, 0.35) * (quer ? 1 : 0), 4.5, dt);
    if (this.nadando) {
      const k = (this.nk = amortece(this.nk ?? 0, limita((this.vel - 0.25) / 0.7, 0, 1), 5, dt));
      const p = k > 0.5 ? nadando(this.fase, k) : boiando(this.t);
      const a = mistura(0.12, 1.34, suave(k));
      gira(a, 1.12, 0, mistura(1.12, 1.33, suave(k)) + sin(this.t * 1.9) * 0.025);
      return this._emenda(p, k > 0.5 ? 'nada' : 'boia', 0.3);
    }
    if (this.noAr && this.y - chao > 0.12) {
      const p = pulando(this.vy, this.corrido, this.lado, this.tAr);
      p.cabY += this.olha * 0.5;
      return this._emenda(p, 'ar', 0.11);
    }
    OP.manco = this.manco;
    OP.agacha = this.ag;
    OP.cansado = this.cansado;
    OP.ar = this.ar;
    const quieto = this.vel < 0.1 && this.velVis < 0.05 && !this.celular;
    const papo = quieto && this.fala !== null;
    const p =
      papo && this.fala ? falando(this.t) : papo ? ouvindo(this.t) : andando(this.fase, this.velVis, this.t, OP);
    let fez = false;
    // parado faz um tempo, o corpo arruma o que fazer sozinho: olha para os lados, coça a cabeça, puxa a camisa
    if (quieto && !papo && this.cansado < 0.3 && this.ag < 0.05) {
      if (!this.toa) this.nToa = (this.nToa + 17) % 911;
      this.toa += dt;
    } else this.toa = 0;
    if (this.celular) falandoAndando(this.t, this.velVis);
    else if (papo) p.cabX += this.olhaV * 0.5;
    else {
      const k = this.velVis > 0.2 ? 1 : 0.75;
      p.cabY = p.cabY * (1 - k * min(1, abs(this.olha) * 2)) + this.olha;
      p.giro += this.olha * 0.16;
      p.cabX += this.olhaV;
      if ((fez = this.toa > 1.4)) aToa(this.toa - 1.4, this.nToa);
    }
    // cada pé no seu degrau
    const q = pes();
    const base = (l, z) => {
      const g = chaoDe(this.x + c * l + s * z, this.z - s * l + c * z, this.y + 0.42) - this.yv;
      return abs(g) > 0.5 ? 0 : g;
    };
    const e = base(0.095, q[1]);
    const d = base(-0.095, q[3]);
    this.offE = amortece(this.offE, e, 17, dt);
    this.offD = amortece(this.offD, d, 17, dt);
    const b = sin(this.curva) * 0.095;
    pisa(this.offE + b, this.offD - b, this.cai_, Math.atan(this.ladeira) * 0.6);
    const jeito = papo ? (this.fala ? 'fala' : 'ouve') : fez ? 'toa' : 'chao';
    return this._emenda(
      p,
      jeito,
      this.jeito === 'ar' ? 0.1 : jeito === 'chao' && this.jeito !== 'chao' ? 0.24 : papo ? 0.3 : 0.17,
    );
  }
  /**
   * segura = { braco?(pose, j), desenha(j, cam, maos | null) }: o que ele leva na mão; ombro = { noOmbro(j, cam, peito | null) }: quem vai no ombro dele.
   * maos = [mão esquerda, mão direita, peito], 3x4 no mundo; null quando o corpo não aparece na tela.
   */
  desenha(elenco, cam) {
    const s = this.segura;
    const m = this.maos;
    m[0].fill(0);
    elenco.anota = s || this.ombro ? m : null;
    if (!this.oculto) this._corpo(elenco, cam); // oculto = vitrine de moto e carro: a câmera é só do veículo
    elenco.anota = null;
    const tem = m[0].some(Boolean) ? m : null;
    s?.desenha(this, cam, tem);
    this.ombro?.noOmbro(this, cam, tem && m[2]);
  }
  _corpo(elenco, cam) {
    const eu = cam.modo === 'primeira' && !cam.cena;
    const v = this.veiculo;
    if (v) {
      this.dtv = 0;
      this.jeito = '';
      if (v.tipo === 'carro') {
        if (eu) this._aoVolante(elenco, v);
        return;
      }
      elenco.dono(this, v.x, v.z, eu ? 1 : (cam.dJogador ?? 5));
      const b = v.barco && !(v.jet && !this.banco) ? assento(v, this) : null;
      const p = b
        ? b.pose
          ? b.pose(this.t) // de pé no convés, por exemplo
          : noBanco(b, { dir: v.dir, roll: v.roll, t: this.t })
        : montado(v.M, {
            esterco: v.esterco,
            grau: v.grau - v.rl,
            roll: v.roll,
            dir: v.dir,
            forca: v.bike ? v.acelera : 0,
            giroP: v.bike ? v.giroPedal : null,
          });
      copia(p, this.ultima);
      elenco.reto = eu ? RETO : null;
      elenco.pessoa(this._naMoto(v, b ?? undefined), this.v, p, eu ? 'bracos' : undefined);
      elenco.reto = null;
      return;
    }
    if (eu && this.caidoPor <= 0 && !this.acao) {
      this.dtv = 0;
      return;
    }
    const h = chaoDe(this.x, this.z, this.y + 0.2);
    elenco.dono(this, this.x, this.z, cam.dJogador ?? 5);
    this.chao[0] = h;
    if (h > altura(this.x, this.z) + 0.1) this.chao[1] = 0;
    if (this.y - h < 1.5 && !this.nadando) elenco.mancha(this.x, h, this.z, 0.62, 0.62);
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    const a = this.acao;
    let x = this.x;
    let y = this.y;
    let z = this.z;
    let p;
    RAIZ.inclina = RAIZ.rola = RAIZ.y = RAIZ.z = 0;
    if (a?.pose) {
      const k = min(1, a.t / a.dur);
      const r = a.raiz?.(k);
      p = a.pose(k, this.t);
      if (r) {
        copia(p, this.ultima);
        this.jeito = 'acao';
        this.dtv = 0;
        elenco.pessoa(elenco.emPe(r.x, r.y, r.z, r.yaw, r.inclina ?? 0), this.v, p);
        return;
      }
      const o = a.onde?.(k);
      if (o) {
        x = o.x;
        y = o.y;
        z = o.z;
      }
      p = this._emenda(p, a, a.mist ?? 0);
      this.yv = null;
    } else if (this.caidoPor > 0) {
      p = this._emenda(tombado(this.queda - this.caidoPor, this.caidoPor, this.t, this.voo), 'caido', 0.12);
      this.yv = null;
    } else {
      p = this._emPe(cam, h);
      y = this.yv;
      RAIZ.rola = -this.curva;
    }
    this.segura?.braco?.(p, this);
    this.some = !cam.cena && cam.dist < (this.some ? 0.76 : 0.6); // câmera espremida na parede: some do quadro em vez de mostrar o boneco por dentro
    this.dtv = 0;
    elenco.pessoa(
      elenco.emPe(x + s * RAIZ.z, y + RAIZ.y, z + c * RAIZ.z, this.yaw, RAIZ.inclina, RAIZ.rola),
      this.v,
      p,
      this.some ? 'sombra' : undefined,
    );
  }
}
