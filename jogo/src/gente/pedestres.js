// Gente da vila. Quem anda na rua nasce perto do jogador, no lugar certo para o tipo (cria no morro, granfino no Jardim),
// e some quando fica longe. Feirantes, pelada, bar e quem tem nome ficam no lugar deles.
import { sorteador, amortece, amorteceAng, limita, dist2d } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura } from '../mundo/mapa/mapa.js';
import { W, levaCaixa } from '../mundo/mapa/medida.js';
import { resolve, livre } from '../mundo/mapa/colisao.js';
import { PERSONAGENS } from './personagens.js';
import { ehMulher, sorteia } from './tipos.js';
import { podeAtravessar } from '../mundo/vivo/sinais.js';
import { passada } from './passo.js';
import { RAIZ, emenda } from './poses/base.js';
import { andando } from './poses/andar.js';
import { tombado } from './poses/movimento.js';
import {
  falando,
  vendendo,
  acenando,
  sentado,
  noCelular,
  bracosCruzados,
  dancando,
  maosAoAlto,
  ouvindo,
} from './poses/cena.js';
import { aToa } from './poses/gestos.js';
import { QUEM, CAMPO, ROTAS, zona, grade, chave } from './rotas.js';
import { FALAS } from './falas.js';
import { comCapuz } from '../vida/visual.js';

const { sin, cos, abs, hypot, atan2, max, min, sign } = Math;

const r = sorteador(404);

/** Para onde ir quando tem coisa na frente: escolhe um lado, contorna e só larga dele quando o caminho abre. Fica em D. */
const D = { x: 0, z: 0 };
function desvia(p, ux, uz, dt, raio = 0.3) {
  D.x = ux;
  D.z = uz;
  if (p.d > 62) return;
  const s = resolve(p.x + ux * 0.8, p.z + uz * 0.8, raio, p.y);
  if (!s.bateu) {
    if (p.lado && (p.tLado -= dt) < 0) p.lado = 0;
    return;
  }
  const nx = s.nx;
  const nz = s.nz;
  p.tLado = 0.35;
  if (!p.lado) {
    // procura dos dois lados o passo mais curto de onde já dá para seguir em frente
    let m = 99;
    p.lado = -nz * ux + nx * uz >= 0 ? 1 : -1;
    for (let i = 0, g = p.lado; i < 2; i++, g = -g)
      for (let q = 0.35; q < min(m, 3.2); q += 0.45) {
        const x = p.x - nz * g * q;
        const z = p.z + nx * g * q;
        if (!livre(x, z, raio, p.y)) break;
        if (livre(x + ux * 0.9, z + uz * 0.9, raio, p.y)) {
          m = q;
          p.lado = g;
          break;
        }
      }
  }
  const a = -nz * p.lado + ux * 0.3 + nx * 0.12;
  const b = nx * p.lado + uz * 0.3 + nz * 0.12;
  const l = hypot(a, b) || 1;
  D.x = a / l;
  D.z = b / l;
}

const elencoDe = new Map();
/** Alguém do tipo certo. Os bonecos são poucos por tipo e se repetem longe um do outro. */
function figurante(tipo) {
  let l = elencoDe.get(tipo);
  if (!l) elencoDe.set(tipo, (l = []));
  if (l.length < 7) {
    const v = sorteia(tipo, 40 + l.length * 13 + tipo.length * 101);
    l.push(v);
    return v;
  }
  return r.item(l);
}

export class Pedestres {
  constructor(quantos = 38) {
    this.gente = [];
    this.naRua = [];
    this.quantos = quantos;
    this.ve = 75;
    this.soltos = [];
    this.rotas = ROTAS;
    const poe = (this.poe = (o) => {
      const p = {
        tipo: 'anda',
        x: 0,
        z: 0,
        yaw: 0,
        vel: 0,
        fase: r.entre(0, 6),
        caido: 0,
        foge: 0,
        medo: 0,
        fx: 0,
        fz: 0,
        calado: r.entre(0, 6),
        ritmo: r.entre(1.05, 1.6),
        grupo: 'centro',
        v: null,
        t0: r.entre(0, 9),
        tom: 200,
        ...o,
      };
      p.v ??= figurante('trabalhador');
      p.y = altura(p.x, p.z);
      this.gente.push(p);
      return p;
    });
    // feira: quem vende e quem compra
    for (let k = 0; k < 9; k++)
      for (const s of [-1, 1])
        if (r.chance(0.75) && !(s > 0 && k === 4) && !(s < 0 && k === 8))
          poe({
            tipo: 'vende',
            x: s * 5.8,
            z: -40.5 + k * 4.9 + 1.8,
            yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2,
            grupo: 'feira',
            das: 6,
            ate: 17,
            v: sorteia('feirante', 60 + k * 2 + s),
          });
    for (let k = 0; k < 7; k++) {
      const x = (k % 2 ? 1 : -1) * r.entre(1.7, 2.3);
      const z = -39.5 + k * 6;
      poe({
        tipo: 'anda',
        rota: {
          p: [
            [x, z],
            [x, z + r.entre(5, 11)],
          ],
        },
        alvo: 1,
        x,
        z,
        ritmo: 0.7,
        para: true,
        das: 6,
        ate: 17,
        grupo: 'centro',
        v: sorteia(r.item(['senhora', 'trabalhador', 'moca', 'igreja']), 90 + k),
      });
    }
    // bar do Tião, praça e trailer
    for (const [i, [x, z, yaw, tipo]] of [
      [-110.8, 81.4, 1.57, 'tiozinho'],
      [-100.2, 81.4, -1.57, 'tiozinho'],
      [-109, 82.6, 3.1, 'torcedor'],
    ].entries())
      poe({ tipo: 'senta', ...W(x, z), yaw, grupo: 'bar', das: 10, ate: 25, v: sorteia(tipo, 140 + i) });
    for (const [i, [x, z, yaw, tipo]] of [
      [-43, -4.9, 0, 'senhora'],
      [-27, -14.9, 0.2, 'tiozinho'],
    ].entries())
      poe({ tipo: 'senta', ...W(x, z), yaw, das: 6, ate: 21, v: sorteia(tipo, 150 + i) });
    // posto: dois frentistas entre as bombas
    for (const [i, x] of [-192.5, -184.2].entries())
      poe({
        tipo: 'fixo',
        ...W(x, 64 + i),
        yaw: i ? 1.57 : -1.57,
        yaw0: i ? 1.57 : -1.57,
        grupo: 'posto',
        das: i ? 7 : 0,
        ate: i ? 22 : 24,
        tom: i ? 150 : 175,
        v: sorteia('trabalhador', 210 + i, 'frentista'),
      });
    // festa no mirante
    for (const [i, [x, z, yaw, tipo]] of [
      [-6, -177, 2.4, 'senhora'],
      [-3.4, -179.4, 1, 'moca'],
      [5.5, -178.4, -1.2, 'cria'],
      [9, -177, 3, 'tiozinho'],
      [-11, -178, 2.8, 'igreja'],
    ].entries())
      poe({ tipo: 'festa', ...W(x, z), yaw, grupo: 'festa', v: sorteia(tipo, 160 + i) });

    this.nomeados = {};
    for (const [id, p] of Object.entries(PERSONAGENS))
      if (p.v)
        this.nomeados[id] = poe({
          tipo: 'fixo',
          id,
          nome: p.nome,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          yaw0: p.yaw,
          v: p.v,
          tom: p.tom,
          alto: p.alto,
          das: p.das,
          ate: p.ate,
        });

    // pelada: 4 contra 4
    this.bola = { ...CAMPO, y: 0.25, vx: 0, vz: 0, vy: 0, rx: 0, ry: 0 };
    this.jogo = [];
    for (let k = 0; k < 8; k++) {
      const t = k % 2;
      const casa = [CAMPO.x - 15 + (k >> 1) * 5 + (t ? 13 : 0), CAMPO.z - 12 + (((k >> 1) * 8 + t * 4) % 28)];
      this.jogo.push(
        poe({
          tipo: 'bola',
          x: casa[0],
          z: casa[1],
          casa,
          time: t,
          grupo: 'bola',
          das: 8,
          ate: 21,
          v: sorteia('cria', 170 + k, t ? 'jogador2' : 'jogador1'),
        }),
      );
    }
    this.caes = [
      ['#a8713c', -8, 27, [-30, 20, 25.8, 27]],
      ['#23201f', -40, -97.6, [-60, -12, -98.4, -97.2]],
      ['#c9b592', -232, 26.6, [-262, -226, 25.8, 27]],
    ].map(([pelo, a, b, l]) => {
      const { x, z } = W(a, b);
      const c = levaCaixa({ x0: l[0], x1: l[1], z0: l[2], z1: l[3] });
      return {
        pelo,
        x,
        z,
        area: [c.x0, c.x1, c.z0, c.z1],
        y: altura(x, z),
        yaw: 0,
        fase: 0,
        vel: 0,
        amigo: 0,
        alvo: null,
        espera: 2,
        deita: 0,
      };
    });
    eventos.em('crime', (e) => this.panico(e.x, e.z, e.peso > 14 ? 34 : 16));
  }
  get cao() {
    return this.caes[0];
  }
  /** Quem está vendo o que acontece aqui (para o crime ter testemunha). */
  testemunhas(x, z, raio) {
    return this.gente.filter((p) => !p.fora && p.caido <= 0 && p.tipo !== 'bola' && dist2d(p.x, p.z, x, z) < raio);
  }
  panico(x, z, raio) {
    let n = 0;
    for (const p of this.gente)
      if (!p.fora && p.tipo !== 'fixo' && p.tipo !== 'vende' && dist2d(p.x, p.z, x, z) < raio) {
        p.medo = r.entre(3, 7);
        const d = dist2d(p.x, p.z, x, z) || 1;
        p.fx = (p.x - x) / d;
        p.fz = (p.z - z) / d;
        if (n++ < 2) this._fala(p, 'panico', true);
      }
  }

  /** Acha uma calçada perto do jogador e fora da vista dele. */
  _nasce(j, cam, hora, inicio) {
    for (let k = 0; k < 14; k++) {
      const l = grade.get(chave(j.x + r.entre(-80, 80), j.z + r.entre(-80, 80)));
      if (!l) continue;
      const [i, seg, x, z] = r.item(l);
      const d = dist2d(x, z, j.x, j.z);
      if (d > 88 || d < (inicio ? 9 : 26)) continue;
      if (!inicio && d < 62 && ((x - cam.position.x) * sin(cam.yaw) + (z - cam.position.z) * cos(cam.yaw)) / d > 0.2)
        continue;
      const rota = ROTAS[i];
      const zn = zona(x, z);
      const noite = hora < 5.5 || hora > 21.5;
      if (rota.beco && zn === 'morro' && r() < 0.35) continue;
      if (this.soltos.some((p) => dist2d(p.x, p.z, x, z) < 2.4)) continue;
      const n = rota.p.length;
      const vai = r() < 0.5;
      const jeito = r() < (rota.beco ? 0.4 : 0.2) ? r.item(['celular', 'bracos', 'celular', 'escuta']) : 'anda';
      const o = rota.beco ? (rota.larg > 1.7 ? 0.25 : 0) : r.entre(-0.45, 0.45);
      if (!livre(x + o, z + o, 0.32, altura(x + o, z + o))) continue;
      const v = figurante(
        noite && zn !== 'rico' ? r.item(['cria', 'moca', 'torcedor', 'trabalhador']) : r.item(QUEM[zn]),
      );
      const p = this.poe({
        tipo: 'anda',
        x: x + o,
        z: z + o,
        rota,
        alvo: vai ? (seg + 1) % n : seg,
        passo: vai ? 1 : -1,
        desvio: o,
        jeito,
        grupo: zn,
        v,
        yaw: r.entre(0, 6.28),
        solto: true,
        tom: ehMulher(v) ? 290 : 170,
      });
      if (jeito !== 'anda') {
        p.yaw = r.entre(0, 6.28);
        for (let q = 0; q < 6 && !livre(p.x + sin(p.yaw) * 1.5, p.z + cos(p.yaw) * 1.5, 0.3, p.y); q++) p.yaw += 1.05;
      }
      this.soltos.push(p);
      return; // parado não fica de cara para a parede
    }
  }

  atualiza(dt, t, jogador, cam, hora = 12) {
    this.t = t;
    this.hora = hora;
    this.naRua.length = 0;
    const jv = jogador.veiculo;
    const jx = jogador.x;
    const jz = jogador.z;
    const rapido = jv ? jv.rapidez : 0;
    const noite = hora < 5.5 || hora > 21.5;
    const quer = Math.round(this.quantos * (noite ? 0.45 : 1));
    if (this.soltos.length < quer) for (let k = this.cheio ? 1 : 4; k--;) this._nasce(jogador, cam, hora, !this.cheio);
    else this.cheio = true;
    for (let i = this.soltos.length - 1; i >= 0; i--) {
      const p = this.soltos[i];
      if (dist2d(p.x, p.z, jx, jz) > 104) {
        this.soltos.splice(i, 1);
        this.gente.splice(this.gente.indexOf(p), 1);
      }
    }
    for (const p of this.gente) {
      p.fora =
        p.some ||
        (p.das !== undefined &&
          !(hora >= p.das && hora < p.ate) &&
          !(p.ate > 24 && hora < p.ate - 24) &&
          !(p.id && p.id === this.precisa)); // quem a missão mandou procurar espera, mesmo depois do expediente
      if (p.fora) continue;
      const d = dist2d(p.x, p.z, jx, jz);
      if (d > 120 && p.tipo !== 'bola') continue;
      p.calado -= dt;
      p.d = d;
      if (p.cruza?.indo) this.naRua.push(p);
      if (p.caido > 0) {
        p.caido -= dt;
        p.vel = 0;
        if (p.qx || p.qz) {
          this._poe(p, p.x + p.qx * dt, p.z + p.qz * dt, 0.3);
          p.qx = amortece(p.qx, 0, 2.8, dt);
          p.qz = amortece(p.qz, 0, 2.8, dt);
          if (abs(p.qx) + abs(p.qz) < 0.05) p.qx = p.qz = 0;
        }
        if (p.caido <= 0) this._fala(p, 'susto', true);
        continue;
      }

      // atropelamento e susto
      if (jv && p.tipo !== 'fixo' && d < 26) {
        const s = sin(jv.yaw);
        const c = cos(jv.yaw);
        const dx = p.x - jv.x;
        const dz = p.z - jv.z;
        const f = dx * s + dz * c;
        const l = dx * c - dz * s;
        const dir = sign(jv.v) || 1;
        const moto = jv.tipo === 'moto';
        const meio = moto ? 0.95 : 2.15;
        const larg = moto ? 0.6 : 1.12;
        if (abs(f) < meio && abs(l) < larg && abs(p.y - jv.y) < 1.4) {
          if (rapido > 4.2) {
            this.derruba(p, s * sign(jv.v) * rapido, c * sign(jv.v) * rapido);
            jv.v *= moto ? 0.5 : 0.8;
            eventos.emite('atropelou', { pessoa: p, v: rapido });
            eventos.emite('batida', { forca: 4, veiculo: jv, mole: true });
            eventos.emite('infracao', { tipo: 'atropelamento', x: p.x, z: p.z });
            continue;
          }
          const e = larg - abs(l);
          this._poe(p, p.x + c * sign(l || 1) * e, p.z - s * sign(l || 1) * e);
        } else if (rapido > 3 && f * dir > 0 && f * dir < 2 + rapido * 0.6 && abs(l) < 1.5 && p.foge <= 0) {
          p.foge = 0.55;
          let g = sign(l || r() - 0.5);
          if (
            !livre(p.x + c * g * 1.1, p.z - s * g * 1.1, 0.3, p.y) &&
            livre(p.x - c * g * 1.6, p.z + s * g * 1.6, 0.3, p.y)
          )
            g = -g;
          p.fx = c * g;
          p.fz = -s * g;
          if (r.chance(0.35)) this._fala(p, 'susto');
        }
      } else if (!jv && d < 0.62 && p.tipo !== 'fixo' && p.tipo !== 'senta') {
        const k = (0.62 - d) / (d || 1);
        this._poe(p, p.x + (p.x - jx) * k, p.z + (p.z - jz) * k);
        if (jogador.vel > 4 && p.calado < 6) this._fala(p, 'esbarra', true);
      }
      if (p.foge > 0 || p.medo > 0) {
        const v = p.foge > 0 ? 3.6 : 4.8;
        p.foge -= dt;
        p.medo -= dt;
        if (p.foge > 0) this._passo(p, p.fx, p.fz, v, dt, 14);
        else {
          desvia(p, p.fx, p.fz, dt);
          this._passo(p, D.x, D.z, v, dt, 14);
        }
        continue;
      }

      if (p.tipo === 'anda') this._anda(p, dt, jogador, d);
      else if (p.tipo === 'bola') this._pelada(p, dt);
      else if (p.vai) this._caminha(p, dt);
      else if (p.tipo === 'fixo') {
        const perto = d < 6;
        p.yaw = amorteceAng(p.yaw, perto && !p.preso ? atan2(jx - p.x, jz - p.z) : p.yaw0, 5, dt);
        p.vel = 0;
        p.perto = perto;
      }
      if (p.tipo !== 'fixo' && d < 5.5 && p.calado <= 0 && r.chance(dt * 0.7))
        this._fala(p, comCapuz() && r.chance(0.55) ? (noite ? 'capuzNoite' : 'capuzDia') : p.grupo);
    }
    this._separa();
    this._bola(dt, jogador);
    for (const c of this.caes) if (dist2d(c.x, c.z, jx, jz) < 90) this._cao(c, dt, jogador);
  }
  /** Duas pessoas não ocupam o mesmo lugar. Só perto, onde dá para ver. */
  _separa() {
    const l = (this._junto ??= []);
    l.length = 0;
    for (let i = 0; i < this.gente.length; i++) {
      const p = this.gente[i];
      if (!p.fora && p.d < 26 && p.caido <= 0) l.push(p);
    }
    for (let i = 0; i < l.length; i++)
      for (let k = i + 1; k < l.length; k++) {
        const a = l[i];
        const b = l[k];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const q = dx * dx + dz * dz;
        if (q > 0.27 || q < 1e-6) continue;
        const d = Math.sqrt(q);
        const e = (0.52 - d) / d;
        const ma = a.vel > 0.2;
        const mb = b.vel > 0.2;
        if (ma) this._poe(a, a.x - dx * e * (mb ? 0.5 : 1), a.z - dz * e * (mb ? 0.5 : 1));
        if (mb) this._poe(b, b.x + dx * e * (ma ? 0.5 : 1), b.z + dz * e * (ma ? 0.5 : 1));
      }
  }
  /** Vai ao chão levando o embalo da batida: devagar, tomba; rápido, sai rolando. */
  derruba(p, vx = 0, vz = 0) {
    const v = hypot(vx, vz);
    const k = v > 0.1 ? min(1, 7 / v) * 0.6 : 0;
    p.caido = 3.2;
    if (v > 0.5) p.yaw = atan2(vx, vz);
    p.voo = v > 5.5 ? 1 : 0;
    p.qx = vx * k;
    p.qz = vz * k;
  }
  _fala(p, grupo, forca) {
    p.calado = 9 + r() * 11;
    p.falaAte = 2.2;
    eventos.emite('grito', { quem: p, alt: 1.95, texto: r.item(FALAS[grupo] ?? FALAS.centro), forca });
  }
  /** Ninguém atravessa parede: a posição sempre passa pela colisão (de longe, onde não se vê, não precisa). */
  _poe(p, x, z, raio = 0.27) {
    if (p.d < 62) {
      const s = resolve(x, z, raio, p.y);
      x = s.x;
      z = s.z;
    }
    p.x = x;
    p.z = z;
    p.y = altura(x, z);
  }
  _passo(p, ux, uz, v, dt, gira = 7) {
    p.vel = amortece(p.vel, v, 6, dt);
    const x = p.x;
    const z = p.z;
    this._poe(p, x + ux * p.vel * dt, z + uz * p.vel * dt);
    p.yaw = amorteceAng(p.yaw, atan2(ux, uz), gira, dt);
    const a = hypot(p.x - x, p.z - z) / (dt || 1);
    p.fase += passada(min(p.vel, a + 0.15)) * dt;
  }

  /** Quem tem lugar certo muda de lugar andando. p.vai = { x, z, yaw, ritmo, ao } */
  _caminha(p, dt) {
    const v = p.vai;
    const dx = v.x - p.x;
    const dz = v.z - p.z;
    const l = hypot(dx, dz);
    if (l < 0.14) {
      p.vai = null;
      p.vel = 0;
      p.yaw0 = v.yaw ?? p.yaw;
      v.ao?.();
    } else this._passo(p, dx / l, dz / l, min(v.ritmo ?? 1.35, l * 2.4 + 0.25), dt, 9);
  }
  _anda(p, dt, jogador, d) {
    if (p.jeito && p.jeito !== 'anda') {
      p.vel = 0;
      return;
    }
    if (p.cruza) {
      this._atravessa(p, dt);
      return;
    }
    const n = p.rota.p.length;
    const a = p.rota.p[p.alvo];
    const ax = a[0] + (p.desvio ?? 0);
    const az = a[1] + (p.desvio ?? 0);
    const dx = ax - p.x;
    const dz = az - p.z;
    const l = hypot(dx, dz);
    if (l < 0.5) {
      const e = p.rota.esquinas?.[p.alvo];
      if (e && r() < 0.45) {
        p.cruza = { ...r.item(e), indo: false, t: 0 };
        return;
      }
      const s = p.passo ?? 1;
      let k = p.alvo + s;
      if (p.rota.roda) k = (k + n) % n;
      else if (k < 0 || k >= n) {
        p.passo = -s;
        k = p.alvo - s;
      }
      p.alvo = k;
      if (p.para) p.pausa = 2 + r() * 4;
    }
    if (p.pausa > 0) {
      p.pausa -= dt;
      p.vel = amortece(p.vel, 0, 8, dt);
      p.yaw = amorteceAng(p.yaw, p.x > 0 ? 1.57 : -1.57, 5, dt);
      return;
    }
    let ox = 0;
    let oz = 0;
    if (d < 1.4 && !jogador.veiculo) {
      ox = ((p.x - jogador.x) / (d || 1)) * 1.3;
      oz = ((p.z - jogador.z) / (d || 1)) * 1.3;
    }
    const ux = dx / (l || 1) + ox;
    const uz = dz / (l || 1) + oz;
    const k = hypot(ux, uz) || 1;
    desvia(p, ux / k, uz / k, dt);
    // vira o corpo antes de andar para o lado; se empacou, desiste e volta por onde veio
    p.rx = amortece(p.rx ?? D.x, D.x, 9, dt);
    p.rz = amortece(p.rz ?? D.z, D.z, 9, dt);
    const q = hypot(p.rx, p.rz) || 1;
    this._passo(p, p.rx / q, p.rz / q, p.ritmo, dt);
    if (l < 0.5) p.indo = -1;
    else if (p.indo !== p.alvo || l < p.menor - 0.3) {
      p.indo = p.alvo;
      p.menor = l;
      p.tEmpaca = 0;
    } else if ((p.tEmpaca += dt) > 7) {
      p.tEmpaca = 0;
      p.indo = -1;
      p.lado = 0;
      p.passo = -(p.passo ?? 1);
      p.alvo = limita(p.rota.roda ? (p.alvo + p.passo + n) % n : p.alvo + p.passo, 0, n - 1);
    }
  }

  /** Espera o boneco verde na beira da calçada, atravessa na faixa e segue pelo outro quarteirão. */
  _atravessa(p, dt) {
    const c = p.cruza;
    const x = c.x + (p.desvio ?? 0);
    const z = c.z + (p.desvio ?? 0);
    const dx = x - p.x;
    const dz = z - p.z;
    const l = hypot(dx, dz) || 1;
    if (!c.indo) {
      p.vel = amortece(p.vel, 0, 8, dt);
      p.yaw = amorteceAng(p.yaw, atan2(dx, dz), 6, dt);
      if (podeAtravessar(c.k, c.emX, this.t, this.hora)) c.indo = true;
      else if ((c.t += dt) > 45) p.cruza = null;
      return;
    }
    if (l > 0.6) {
      this._passo(p, dx / l, dz / l, max(p.ritmo, 2), dt);
      return;
    }
    const o = ROTAS[c.rota];
    const n = o.p.length;
    p.rota = o;
    p.passo ??= 1;
    p.alvo = (c.canto + p.passo + n) % n;
    p.cruza = null;
  }

  _pelada(p, dt) {
    const b = this.bola;
    const golX = CAMPO.x + (p.time ? -21 : 21);
    const perto =
      this.jogo
        .filter((o) => o.time === p.time && o.caido <= 0)
        .reduce((m, o) => (dist2d(o.x, o.z, b.x, b.z) < dist2d(m.x, m.z, b.x, b.z) ? o : m), p) === p;
    const ax = perto ? b.x : p.casa[0] + (b.x - CAMPO.x) * 0.45;
    const az = perto ? b.z : p.casa[1] + (b.z - CAMPO.z) * 0.3;
    const dx = ax - p.x;
    const dz = az - p.z;
    const l = hypot(dx, dz);
    const v = l < 0.6 && !perto ? 0 : perto ? 4.6 : 2.8;
    p.vel = amortece(p.vel, v, 5, dt);
    if (l > 0.05) {
      p.x += (dx / l) * p.vel * dt;
      p.z += (dz / l) * p.vel * dt;
      p.yaw = amorteceAng(p.yaw, atan2(dx, dz), 9, dt);
    }
    p.fase += passada(p.vel) * dt;
    p.y = altura(p.x, p.z);
    p.chute = (p.chute ?? 0) - dt;
    if (perto && l < 0.75 && b.y < 0.9 && p.chute <= 0) {
      p.chute = 0.7;
      const gx = golX - b.x;
      const gz = CAMPO.z + 2 - b.z + r.entre(-7, 7);
      const g = hypot(gx, gz);
      const f = r.chance(0.25) ? 13 : r.entre(5, 8);
      b.vx = (gx / g) * f;
      b.vz = (gz / g) * f;
      b.vy = r.entre(0.5, f * 0.35);
      eventos.emite('chute', { x: b.x, z: b.z });
    }
  }
  _bola(dt, j) {
    const b = this.bola;
    const d = dist2d(b.x, b.z, j.x, j.z);
    if (d < 0.7 && b.y < 1.2 && abs(j.y) < 2) {
      const f = max(4, j.rapidez * 1.5);
      b.vx = ((b.x - j.x) / (d || 1)) * f;
      b.vz = ((b.z - j.z) / (d || 1)) * f;
      b.vy = f * 0.3;
      eventos.emite('chute', { x: b.x, z: b.z });
    }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.vy -= 12 * dt;
    b.y += b.vy * dt;
    const v = hypot(b.vx, b.vz);
    b.rx += (v / 0.11) * dt;
    if (v > 0.2) b.ry = atan2(b.vx, b.vz);
    if (b.y < 0.25) {
      b.y = 0.25;
      b.vy = abs(b.vy) > 1 ? -b.vy * 0.55 : 0;
      const k = Math.exp(-1.1 * dt);
      b.vx *= k;
      b.vz *= k;
    }
    const { x: X, z: Z } = CAMPO;
    if (abs(b.x - X) > 21.5) {
      if (abs(b.z - Z) < 2.4 && b.y < 2.2) {
        eventos.emite('gol', { x: b.x, z: b.z, time: b.x > X ? 0 : 1 });
        Object.assign(b, { x: X, z: Z, vx: 0, vz: 0, vy: 3 });
        this.jogo.forEach((p) => {
          p.x = p.casa[0];
          p.z = p.casa[1];
          p.vel = 0;
        });
        return;
      }
      b.vx *= -0.6;
      b.x = limita(b.x, X - 21.5, X + 21.5);
    }
    if (abs(b.z - Z) > 18) {
      b.vz *= -0.6;
      b.z = limita(b.z, Z - 18, Z + 18);
    }
  }

  _cao(c, dt, j) {
    const d = dist2d(c.x, c.z, j.x, j.z);
    c.amigo -= dt;
    c.espera -= dt;
    let ax;
    let az;
    let v = 0;
    const [x0, x1, z0, z1] = c.area;
    if (c.amigo > 0 && d < 40) {
      ax = j.x;
      az = j.z;
      v = d > 2 ? min(6.5, 1.5 + d * 0.7) : 0;
    } else {
      if (!c.alvo || dist2d(c.x, c.z, ...c.alvo) < 0.6) {
        if (c.espera > 0 && c.alvo) v = 0;
        else {
          c.alvo = [r.entre(x0, x1), r.entre(z0, z1)];
          c.espera = 6 + r() * 12;
        }
      }
      [ax, az] = c.alvo;
      if (dist2d(c.x, c.z, ax, az) >= 0.6) v = 1.2;
    }
    c.vel = amortece(c.vel, v, 5, dt);
    c.deita = amortece(c.deita, v === 0 && c.espera > 3 && c.amigo <= 0 ? 1 : 0, 3, dt);
    if (c.vel > 0.1) {
      const l = hypot(ax - c.x, az - c.z) || 1;
      c.d = d;
      desvia(c, (ax - c.x) / l, (az - c.z) / l, dt, 0.22);
      c.yaw = amorteceAng(c.yaw, atan2(D.x, D.z), 7, dt);
      this._poe(c, c.x + sin(c.yaw) * c.vel * dt, c.z + cos(c.yaw) * c.vel * dt, 0.2);
    }
    c.fase += c.vel * dt * 6;
    c.y = altura(c.x, c.z);
  }
  carinho(c = this.cao) {
    c.amigo = 60;
  }

  /** Quem está parado não fica igual poste: cada um no seu ritmo olha em volta, coça a cabeça, cruza o braço... O peso entra e sai macio. */
  _aToa(p, tt, dt, lista) {
    p.sem ??= Math.floor(Math.abs(p.t0) * 37 + p.x * 3.1) % 997;
    const par = p.vel < 0.08;
    if (par) p.nP = (p.nP ?? (Math.abs(p.sem) % 9) + 1) + dt;
    else if (!(p.kT > 0.02)) p.nP = 0;
    p.kT = limita((p.kT ?? 0) + (par && p.nP > 0.8 ? dt * 2.5 : -dt * 5), 0, 1);
    if (p.kT > 0.01) aToa(p.nP, p.sem, p.kT * p.kT * (3 - 2 * p.kT), lista);
  }
  desenha(elenco, cam, t, falandoId) {
    const cx = cam.position.x;
    const cz = cam.position.z;
    const fx = sin(cam.dirYaw);
    const fz = cos(cam.dirYaw);
    const ate = this.ve;
    const ve = (x, z) => {
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      return d2 < ate * ate && (d2 < 25 || dx * fx + dz * fz > -1) ? Math.sqrt(d2) : -1;
    };
    // quem passa entre a câmera e o jogador não é desenhado: as costas dele tomavam a tela toda
    const meio = cam.cena?.limpa
      ? cam.cena.limpa.limpa - 0.35
      : cam.modo === 'terceira' && !cam.cena
        ? cam.dJogador - 0.55
        : 0;
    const tapa = (x, z) => {
      const dx = x - cx;
      const dz = z - cz;
      const a = dx * fx + dz * fz;
      return a > -0.3 && a < meio && Math.abs(dx * fz - dz * fx) < 0.85 - (0.4 * a) / meio;
    };
    for (const c of this.caes) {
      const d = ve(c.x, c.z);
      if (d >= 0 && elenco.enxerga(c.x, c.y, c.z, 2)) {
        elenco.dono(c, c.x, c.z, d).mancha(c.x, c.y, c.z, 0.45, 0.85, c.yaw);
        elenco.cachorro(c.x, c.y, c.z, c.yaw, c.fase, c.vel, t, c.pelo, c.deita);
      }
    }
    const b = this.bola;
    const db = ve(b.x, b.z);
    if (db >= 0) {
      elenco.dono(b, b.x, b.z, db).mancha(b.x, 0.14, b.z, 0.3, 0.3);
      elenco.bola(b.x, b.y, b.z, b.rx, b.ry);
    }
    const lista = (this._l ??= []);
    lista.length = 0;
    for (const p of this.gente) {
      if (p.fora) continue;
      const d = ve(p.x, p.z);
      const dentro = cam.cena && d < 0.95 && cam.position.y - p.y < 2.4; // câmera de cena pousada em cima de alguém
      if (d >= 0 && !dentro && !tapa(p.x, p.z) && elenco.enxerga(p.x, p.y, p.z)) {
        p.dc = d;
        lista.push(p);
      }
    }
    lista.sort((a, b) => a.dc - b.dc);
    let longe = false;
    for (const p of lista) {
      if (!longe && p.dc > 32) {
        longe = true;
        elenco.daquiPraLonge();
      }
      const h = p.y;
      const tt = t + p.t0;
      elenco.dono(p, p.x, p.z, p.dc);
      if (p.dc < 45) elenco.mancha(p.x, h, p.z, 0.6, 0.6);
      if (p.caido > 0) {
        const q = tombado(3.2 - p.caido, p.caido, tt, p.voo);
        elenco.pessoa(
          elenco.emPe(p.x + sin(p.yaw) * RAIZ.z, h + RAIZ.y, p.z + cos(p.yaw) * RAIZ.z, p.yaw, RAIZ.inclina, RAIZ.rola),
          p.v,
          q,
        );
        continue;
      }
      const m = elenco.emPe(p.x, h + (p.alto ?? 0), p.z, p.yaw);
      let pose;
      const dt = limita(tt - (p.tA ?? tt), 0, 0.1);
      const vivo = p.dc < 28;
      p.tA = tt;
      if (p.pose) pose = p.pose(tt);
      else if (p.id && !p.vai) {
        const chave = p.id === falandoId ? 1 : p.perto ? 2 : 3;
        pose = chave === 1 ? falando(tt) : chave === 2 ? ouvindo(tt) : andando(0, 0, tt);
        if (vivo && chave > 1) this._aToa(p, tt, dt, chave === 2 ? 'perto' : 'solto');
        if (vivo) emenda((p.em ??= {}), pose, chave, dt);
      } else if (p.tipo === 'vende') pose = vendendo(tt);
      else if (p.tipo === 'senta') {
        pose = sentado(tt);
        if (vivo) this._aToa(p, tt, dt, 'senta');
      } else if (p.tipo === 'festa') pose = sin(tt * 0.6) > 0.3 ? acenando(tt) : dancando(tt, 1);
      else if (p.tipo === 'danca') pose = dancando(tt, p.jeitoDanca ?? 0);
      else if (p.rendido) pose = maosAoAlto(tt);
      else if (p.jeito === 'celular' && p.vel < 0.2) pose = noCelular(tt);
      else {
        const para = p.vel < 0.2;
        pose =
          para && p.jeito === 'bracos'
            ? bracosCruzados(tt)
            : para && p.jeito === 'escuta'
              ? ouvindo(tt)
              : andando(p.fase, p.vel, tt);
        if (vivo) this._aToa(p, tt, dt, para && (p.jeito === 'bracos' || p.jeito === 'escuta') ? 'perto' : 'espera');
      }
      elenco.pessoa(m, p.v, pose);
    }
  }
}
