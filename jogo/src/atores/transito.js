// Trânsito: cada motorista anda pela mão direita, escolhe a esquina, dá seta (às vezes) e freia para gente, lombada,
// enchente e quem está na frente. Na avenida são duas faixas por lado: ele troca antes da esquina em que vai virar. Só existe trânsito perto do jogador: quem ficou longe renasce fora da vista.
import * as THREE from 'three';
import { amortece, amorteceAng, limita, difAng, sorteador } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura, agua, LOMBADAS, GRAFO, FAIXAS, ESQUINA, XS, noCondominio } from '../mundo/mapa.js';
import { moveis } from '../mundo/colisao.js';
import { pisa } from '../mundo/luz.js';
import { SINAL_NO, corDoSinal, VERMELHO, AMARELO, PISCA } from '../mundo/sinais.js';
import { MODELOS, VAGA } from './garagem.js';
import { montado, garupa } from './poses.js';
import { sorteia } from './tipos.js';

const { sin, cos, abs, hypot, sqrt, min, max, atan2 } = Math;
const r = sorteador(515);
const N = GRAFO.nos;
const viz = N.map(() => []);
for (const [a, b, peso] of GRAFO.arestas)
  if (peso < 3 && !N[a].solta && !N[b].solta && !noCondominio(N[a].x, N[a].z) && !noCondominio(N[b].x, N[b].z)) {
    viz[a].push(b);
    viz[b].push(a);
  }
const NOS = N.map((_, i) => i).filter((i) => viz[i].length);
const subida = (a, b) => N[a].morro || N[b].morro;
/** Centro de cada faixa de quem vai de a para b, do meio da rua para fora. */
const pistas = (a, b) => FAIXAS(subida(a, b) ? 5 : emX(a, b) ? N[a].mz : N[a].mx).meio;
/** Quanto a esquina ocupa para quem chega nela indo em pé (z) ou deitado (x): até a beira de dentro da faixa de pedestre. */
const boca = (n, deitado) => ESQUINA(deitado ? N[n].mx : N[n].mz).faixa[0];
const PARE = 3.9; // PARE = do fim do trecho até a linha onde se para

const feitos = new Map();
const fecha = (p, o) => {
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, s, total: s.at(-1), ...o };
};
const emX = (a, b) => N[a].z === N[b].z;
const eixo = (a, b) => {
  const dx = N[b].x - N[a].x;
  const dz = N[b].z - N[a].z;
  const l = hypot(dx, dz);
  return [dx / l, dz / l];
};
/** Para que lado se vira na esquina b: 0 reto, 1 esquerda (ou volta), 2 direita. x leste, z sul: vetorial positivo = direita. */
function virada(a, b, c) {
  if (a === c) return 1;
  const [ax, az] = eixo(a, b);
  const [bx, bz] = eixo(b, c);
  const v = ax * bz - az * bx;
  return abs(v) < 0.3 ? 0 : v > 0 ? 2 : 1;
}
/** Trecho da esquina a até a esquina b: entra na faixa i e chega na faixa o, trocando no meio do quarteirão. */
function faixa(a, b, i = 0, o = i) {
  const k = (a * 256 + b) * 4 + i * 2 + o;
  let f = feitos.get(k);
  if (f) return f;
  const [dx, dz] = eixo(a, b);
  const l = pistas(a, b);
  const ma = boca(a, dx !== 0);
  const mb = boca(b, dx !== 0);
  const L = hypot(N[b].x - N[a].x, N[b].z - N[a].z) - ma - mb;
  const p = [];
  const em = (s, v) => p.push([N[a].x + dx * (ma + s) - dz * v, N[a].z + dz * (ma + s) + dx * v]);
  const q = L * 0.34;
  const w = min(26, L * 0.4);
  em(0, l[i]);
  if (i !== o)
    for (let n = 0; n <= 8; n++) {
      const u = n / 8;
      em(q + w * u, l[i] + (l[o] - l[i]) * u * u * (3 - 2 * u));
    }
  em(L, l[o]);
  const duas = l.length > 1;
  feitos.set(
    k,
    (f = fecha(p, {
      a,
      b,
      i,
      o,
      reta: true,
      morro: subida(a, b),
      larga: duas,
      troca: q + w / 2,
      cabe: l.map((_, n) => (duas ? (n ? [-1.4, 4.2] : [-4.2, 0.5]) : [-1.4, 6.2])),
    })),
  );
  return f; // cabe = quanto dá para sair da faixa, à direita (−) e à esquerda (+)
}
/** Curva da esquina b, de quem vem de a pela faixa i e vai para c: à direita cai na faixa de fora, à esquerda na de dentro. */
function curva(a, b, c, i = 0) {
  const k = 1e6 + ((a * 256 + b) * 256 + c) * 2 + i;
  let f = feitos.get(k);
  if (f) return f;
  const vira = virada(a, b, c);
  const cabe = pistas(b, c).length - 1;
  const o = vira === 2 ? cabe : vira === 1 ? 0 : min(i, cabe);
  const e = faixa(a, b, i).p.at(-1);
  const s = faixa(b, c, o).p[0];
  const [ax, az] = eixo(a, b);
  const [bx, bz] = eixo(b, c);
  const d = hypot(s[0] - e[0], s[1] - e[1]);
  const volta = a === c;
  const q = d * (volta ? 1.1 : 0.4);
  const p = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const u = 1 - t;
    const A = u * u * u;
    const B = 3 * u * u * t;
    const C = 3 * u * t * t;
    const D = t * t * t;
    p.push([
      A * e[0] + B * (e[0] + ax * q) + C * (s[0] - bx * q) + D * s[0],
      A * e[1] + B * (e[1] + az * q) + C * (s[1] - bz * q) + D * s[1],
    ]);
  }
  feitos.set(
    k,
    (f = fecha(p, {
      a: b,
      b: c,
      de: a,
      no: b,
      i,
      o,
      reta: false,
      vira,
      v: volta ? 2.8 : vira === 0 ? 99 : vira === 2 ? 4.7 : 6.4,
    })),
  );
  return f;
}
/** Quem está passando pela esquina atrapalha quem quer entrar nela? Mesma origem: um segue o outro. De frente: só se alguém virar à esquerda. De lado: quase sempre. */
const cruzam = (p, q) =>
  p.de === q.de
    ? false
    : emX(p.de, p.no) === emX(q.de, q.no)
      ? p.vira === 1 || q.vira === 1
      : !(p.vira === 2 && q.vira === 2);
const P = { x: 0, z: 0, yaw: 0 };
function ponto(f, s) {
  let i = 1;
  while (i < f.s.length - 1 && f.s[i] < s) i++;
  const a = f.p[i - 1];
  const b = f.p[i];
  const l = f.s[i] - f.s[i - 1] || 1;
  const t = (s - f.s[i - 1]) / l;
  P.x = a[0] + (b[0] - a[0]) * t;
  P.z = a[1] + (b[1] - a[1]) * t;
  P.yaw = atan2(b[0] - a[0], b[1] - a[1]);
  return P;
}

const CORES = [
  '#d8d6d0',
  '#b9b7b1',
  '#8c8f93',
  '#26272b',
  '#17181b',
  '#8a1c20',
  '#1f3f6b',
  '#5d6a72',
  '#a8937a',
  '#d9d9d6',
  '#3c4a3f',
  '#7a7d80',
];
// quem passa em cada parte da cidade: [modelo, peso]
const QUEM = {
  rico: [
    ['curio', 5],
    ['guara', 4],
    ['tie', 0.6],
    ['beijaflor', 0.4],
    ['taxi', 1.6],
    ['drible', 0.6],
    ['ligeira', 2],
  ],
  povo: [
    ['tatu', 5],
    ['drible', 3.4],
    ['chalana', 2.6],
    ['curio', 3],
    ['onibus', 1.6],
    ['ligeira', 4],
    ['ligeira125', 2],
    ['taxi', 1],
    ['tatuFirma', 1],
  ],
};
// rascunho do motorista que está dirigindo agora: x, z, seno, cosseno, meio comprimento, quanto conta a largura do outro, folga
const V = new Float64Array(7);
const poca = [];
let nPoca = 0;
/** Tem algo no caminho? Guarda a menor folga em V[6] e diz se foi este que apertou. */
function olha(x, z, raio) {
  const dx = x - V[0];
  const dz = z - V[1];
  const a = dx * V[2] + dz * V[3];
  if (a <= 0 || a >= 28 || abs(dx * V[3] - dz * V[2]) >= 0.85 + raio * V[5]) return false;
  const f = a - V[4] - raio;
  if (f >= V[6]) return false;
  V[6] = f;
  return true;
}
const culpado = { x: 0, z: 0, r: 0 };
const culpa = (x, z, r) => {
  culpado.x = x;
  culpado.z = z;
  culpado.r = r;
  return culpado;
};
/** Corpo que empurra: os objetos são reaproveitados de um quadro para o outro. */
function movel(x, z, raio, vx, vz, dono) {
  const m = poca[nPoca] ?? (poca[nPoca] = { x: 0, z: 0, r: 0, vx: 0, vz: 0, dono: null });
  nPoca++;
  m.x = x;
  m.z = z;
  m.r = raio;
  m.vx = vx;
  m.vz = vz;
  m.dono = dono;
  moveis.push(m);
}
const sorteiaPeso = (l) => {
  let t = r() * l.reduce((s, x) => s + x[1], 0);
  for (const [k, p] of l) if ((t -= p) < 0) return k;
  return l[0][0];
};
const TAM = (M) => (M.tipo === 'carro' ? (M.malha === 'onibus' ? 5.4 : 2.15) : 1);
const M4 = new THREE.Matrix4();
const T4 = new THREE.Matrix4();
const E = new THREE.Euler(0, 0, 0, 'YXZ');

export class Transito {
  constructor(quantos = 24) {
    this.carros = [];
    this.naRua = [];
    this.hora = 12;
    this.cruz = new Map();
    this.quantos = quantos;
    this.pilotos = Array.from({ length: 8 }, (_, i) => {
      const v = sorteia(i % 3 ? 'trabalhador' : 'cria', 300 + i, i % 2 ? 'mototaxi' : undefined);
      if (!(i % 2))
        v.mais = [
          ...v.mais.filter((x) => !/bone|chapeu/.test(x.peca)),
          {
            peca: 'capacete',
            cor: ['#17181c', '#8c1a1f', '#d8d6d0', '#1f3f6b'][i >> 1],
            cor2: '#17181c',
            cor3: '#0c0c0e',
          },
        ];
      return v;
    });
    this.garupas = [31, 32, 33].map((s) => {
      const v = sorteia('moca', s);
      v.mais = [{ peca: 'capacete', cor: '#b9527a', cor2: '#17181c', cor3: '#0c0c0e' }];
      return v;
    });
  }

  _cria(modelo) {
    const M = MODELOS[modelo];
    const c = {
      modelo,
      M,
      tipo: M.tipo === 'carro' ? 'carro' : 'moto',
      cor: M.cor,
      tam: TAM(M),
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      vel: 0,
      s: 0,
      giro: 0,
      esterco: 0,
      dx: 0,
      dz: 0,
      ix: 0,
      iz: 0,
      dyaw: 0,
      susto: 0,
      preso: 0,
      parado: 0,
      raiz: new THREE.Matrix4(),
      e: { ...M.visual, cor: '', sujo: 0, esterco: 0, giroF: 0, giroT: 0, freio: 0, farol: 0, seta: 0, sirene: 0 },
      seta: 0,
      freio: 0,
    };
    if (!/taxi|onibus|viatura|Firma/.test(modelo)) c.cor = r.item(CORES);
    c.max = M.malha === 'onibus' ? 8 : c.tipo === 'moto' ? r.entre(9.5, 13) : r.entre(8.4, 11.5);
    c.sujo = r.entre(0.12, 0.65);
    c.educado = r() < 0.55;
    if (c.tipo === 'moto') {
      c.piloto = r.item(this.pilotos);
      c.carona = r() < 0.22 ? r.item(this.garupas) : null;
    }
    c.levouBatida = (f, quem, nx = 0, nz = 0) => {
      const p = (c.tipo === 'moto' ? 1.1 : M.malha === 'onibus' ? 0.12 : 0.55) * min(f, 14);
      c.ix += nx * p;
      c.iz += nz * p;
      c.dyaw += limita((nx * cos(c.yaw) - nz * sin(c.yaw)) * f * 0.018, -0.35, 0.35);
      c.vel *= 0.35;
      c.susto = max(c.susto, 1.4 + f * 0.22);
      if (f > 2.4) eventos.emite('bateram', { quem: c, forca: f, x: c.x, z: c.z });
    };
    return c;
  }
  /** Põe o motorista numa rua perto do jogador, longe dos olhos dele. */
  _nasce(c, j, cam, inicio = false) {
    for (let k = 0; k < 26; k++) {
      const a = r.item(NOS);
      const b = r.item(viz[a]);
      const i = r() < 0.5 ? 0 : pistas(a, b).length - 1;
      const f = faixa(a, b, i);
      if (f.morro && (c.tipo !== 'moto' || c.M.malha === 'onibus')) continue;
      if (c.M.malha === 'onibus' && !f.larga && k < 18) continue;
      const s = r() * max(4, f.total - 28);
      const p = ponto(f, s);
      /* com espaço para frear no sinal */ const dx = p.x - j.x;
      const dz = p.z - j.z;
      const d = hypot(dx, dz);
      if (d < (inicio ? 24 : 85) || d > 215) continue;
      if (!inicio && d < 165 && (dx * sin(cam.yaw) + dz * cos(cam.yaw)) / d > 0.25) continue;
      if (this.carros.some((o) => o !== c && o.f && hypot(o.x - p.x, o.z - p.z) < 15)) continue;
      this._larga(c);
      this._entra(c, a, b, i);
      Object.assign(c, {
        s: min(s, c.f.total - 1),
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        vel: c.max * 0.7,
        dx: 0,
        dz: 0,
        ix: 0,
        iz: 0,
        dyaw: 0,
        susto: 0,
        preso: 0,
        parado: 0,
        contorna: null,
        desvio: 0,
      });
      c.y = altura(p.x, p.z);
      return true;
    }
    return false;
  }
  /** Entra no quarteirão a→b pela faixa i, já sabendo onde vai virar e em que faixa precisa chegar. */
  _entra(c, a, b, i) {
    const op = viz[b].filter((n) => n !== a && (c.tipo === 'moto' || !subida(b, n)));
    const reto = op.find((n) => virada(a, b, n) === 0);
    c.prox = !op.length ? a : reto !== undefined && r() < (c.tam > 4 ? 0.8 : 0.6) ? reto : r.item(op);
    const v = virada(a, b, c.prox);
    const fora = pistas(a, b).length - 1;
    c.f = faixa(a, b, i, v === 2 ? fora : v === 1 ? 0 : c.tam > 4 ? fora : i);
  }
  _larga(c) {
    for (const [k, l] of this.cruz) {
      const i = l.indexOf(c);
      if (i >= 0) l.splice(i, 1);
      if (!l.length) this.cruz.delete(k);
    }
  }
  /** Esquina sem sinal: entra quem não cruza com ninguém que já está nela. Quem vem da rua menor espera a avenida passar. */
  _cede(c, f, cv) {
    const l = this.cruz.get(f.b);
    if (l)
      for (const o of l) if (o !== c && cruzam(cv, o.f.reta ? curva(o.f.a, o.f.b, o.prox, o.f.o) : o.f)) return true;
    if (f.larga || !pistas(f.b, viz[f.b].find((n) => emX(f.b, n) !== emX(f.a, f.b)) ?? f.a)[1]) return false;
    for (const o of this.carros) {
      const g = o.f;
      if (o === c || !g || !g.reta || g.b !== f.b || !g.larga || o.vel < 2) continue;
      if (g.total - o.s < 9 + o.vel * 2.2 && cruzam(cv, curva(g.a, g.b, o.prox, g.o))) return true;
    }
    return false;
  }
  /** Tira um motorista da rua (virou carro roubado, viatura em perseguição…). Devolve como ele estava. */
  tira(c) {
    const q = { modelo: c.modelo, cor: c.cor, x: c.x, z: c.z, yaw: c.yaw, v: c.vel, visual: { sujo: c.sujo } };
    this._larga(c);
    this.carros.splice(this.carros.indexOf(c), 1);
    return q;
  }
  perto(x, z, raio, filtro = () => true) {
    let m = null;
    let md = raio;
    for (const c of this.carros) {
      const d = hypot(c.x - x, c.z - z);
      if (d < md && c.f && filtro(c)) {
        md = d;
        m = c;
      }
    }
    return m;
  }

  /** corpos: outros móveis que os motoristas respeitam: { x, z, raio, v?, yaw? }. */
  atualiza(dt, t, jogador, veiculos, cam, corpos = [], hora = 12) {
    this.hora = hora;
    moveis.length = 0;
    nPoca = 0;
    const j = jogador.onde;
    const quer = Math.round(this.quantos * (hora < 5 || hora > 22 ? 0.4 : hora < 7 ? 0.7 : 1));
    if (this.carros.length < quer) {
      const rico = j.x > XS[7] + 6;
      const c = this._cria(sorteiaPeso(rico ? QUEM.rico : QUEM.povo));
      if (this._nasce(c, j, cam, !this.cheio)) this.carros.push(c);
    } else this.cheio = true;
    for (let q = this.carros.length - 1; q >= 0; q--) {
      const c = this.carros[q];
      const dj = hypot(c.x - j.x, c.z - j.z);
      if (dj > 235) {
        this._larga(c);
        if (this.carros.length > quer || r() < 0.5) {
          this.carros.splice(q, 1);
          continue;
        }
        if (!this._nasce(c, j, cam)) {
          this.carros.splice(q, 1);
          continue;
        }
      }
      this._dirige(c, dt, t, jogador, j, dj, veiculos, corpos);
      // batida empurra de verdade; andando, o motorista volta para a faixa
      c.dx += c.ix * dt;
      c.dz += c.iz * dt;
      const k = Math.exp(-4.2 * dt);
      c.ix *= k;
      c.iz *= k;
      const volta = 1 - Math.exp(-0.42 * c.vel * dt);
      c.dx -= c.dx * volta;
      c.dz -= c.dz * volta;
      c.dyaw -= c.dyaw * volta;
      const p = ponto(c.f, c.s);
      const ya = c.yaw;
      const ds = c.desvio;
      c.desvio = amortece(
        ds,
        c.contorna && c.contorna.re <= 0 ? c.contorna.lado : 0,
        1.5 * min(1, abs(c.vel) / 1.6),
        dt,
      );
      const vai = atan2((c.desvio - ds) / dt, max(c.vel, 1.2));
      c.x = p.x + c.dx + cos(p.yaw) * c.desvio;
      c.z = p.z + c.dz - sin(p.yaw) * c.desvio;
      c.yaw = amorteceAng(
        c.yaw,
        p.yaw +
          c.dyaw +
          limita(vai, -0.6, 0.6) -
          limita(((c.dx * cos(p.yaw) - c.dz * sin(p.yaw)) * 0.2 * c.vel) / 8, -0.3, 0.3),
        9,
        dt,
      );
      const w = difAng(ya, c.yaw) / dt;
      c.esterco = amortece(
        c.esterco,
        c.vel > 0.4 ? limita((w * (c.M.fisica.entreEixos ?? 1.3)) / c.vel, -0.5, 0.5) : c.esterco,
        8,
        dt,
      );
      c.giro += (c.vel * dt) / (c.M.fisica.R ?? 0.3156);
      const e = c.tam * 0.6;
      const sn = sin(c.yaw);
      const cs = cos(c.yaw);
      const perto = dj < 130;
      if (perto) {
        const hf = altura(c.x + sn * e, c.z + cs * e, c.tipo === 'moto');
        const ht = altura(c.x - sn * e, c.z - cs * e, c.tipo === 'moto');
        c.y = amortece(c.y, (hf + ht) / 2, 18, dt);
        c.pitch = amortece(c.pitch, -atan2(hf - ht, e * 2), 12, dt);
      } else c.y = altura(c.x, c.z);
      c.roll = amortece(
        c.roll,
        c.tipo === 'moto'
          ? limita(-Math.atan((c.vel * w) / 9.8), -0.6, 0.6)
          : limita(-c.vel * w * 0.006, -0.05, 0.05) * -1,
        7,
        dt,
      );
      if (c.tipo === 'moto' && c.vel < 0.5) c.roll = amortece(c.roll, 0.07, 4, dt);
      if (dj < 75) {
        const n = c.tam > 4 ? 5 : c.tam > 1.5 ? 3 : 1;
        const raio = c.tam > 4 ? 1.28 : c.tam > 1.5 ? (c.M.fisica.raio ?? 0.84) + 0.06 : 0.42;
        const vx = sn * c.vel + c.ix;
        const vz = cs * c.vel + c.iz;
        for (let i = 0; i < n; i++) {
          const o = n === 1 ? 0 : -(c.tam - raio) + (2 * (c.tam - raio) * i) / (n - 1);
          movel(c.x + sn * o, c.z + cs * o, raio, vx, vz, c);
        }
      }
    }
    // veículos parados também são sólidos
    for (const v of veiculos)
      if (v !== jogador.veiculo && !v.semCorpo && hypot(v.x - j.x, v.z - j.z) < 90) {
        const moto = v.tipo === 'moto';
        const sn = sin(v.yaw);
        const cs = cos(v.yaw);
        for (let k = moto ? 0 : -1; k <= (moto ? 0 : 1); k++)
          movel(v.x + sn * v.p.comprimento * k, v.z + cs * v.p.comprimento * k, moto ? 0.36 : v.p.raio, v.vx, v.vz, v);
      }
  }

  _dirige(c, dt, t, jogador, j, dj, veiculos, corpos) {
    const cn = c.contorna;
    const yb = cn ? ponto(c.f, c.s).yaw : c.yaw;
    const sn = sin(yb);
    const cs = cos(yb);
    const f = c.f;
    const resta = f.total - c.s;
    let largado = null;
    let quem = null;
    V[0] = c.x + (cn ? cs * (cn.lado - c.desvio) : 0);
    V[1] = c.z - (cn ? sn * (cn.lado - c.desvio) : 0);
    V[2] = sn;
    V[3] = cs;
    V[4] = c.tam;
    V[5] = c.tipo === 'moto' ? 0.7 : 1;
    V[6] = 99; // quem está contornando olha pelo caminho que vai fazer
    for (const o of this.carros)
      if (o !== c && abs(o.x - c.x) < 30 && abs(o.z - c.z) < 30 && !(o.espera !== undefined && o.espera === f.no)) {
        olha(o.x, o.z, 0.8);
        if (o.tam > 4) {
          olha(o.x + sin(o.yaw) * 4, o.z + cos(o.yaw) * 4, 1);
          olha(o.x - sin(o.yaw) * 4, o.z - cos(o.yaw) * 4, 1);
        } else {
          olha(o.x - sin(o.yaw) * o.tam * 0.7, o.z - cos(o.yaw) * o.tam * 0.7, 0.7);
        }
      }
    if (dj < 34) {
      const rj = j.tipo === 'carro' ? 1.5 : 0.55;
      if (olha(j.x, j.z, rj)) quem = culpa(j.x, j.z, rj);
      const ve = j.v ?? j.vel ?? 0;
      if (abs(ve) > 1) {
        const vx = sin(j.yaw) * ve;
        const vz = cos(j.yaw) * ve;
        olha(j.x + vx * 0.4, j.z + vz * 0.4, 0.45);
        olha(j.x + vx * 0.85, j.z + vz * 0.85, 0.45);
      }
    }
    for (const v of veiculos)
      if (v !== j && abs(v.x - c.x) < 28 && abs(v.z - c.z) < 28) {
        const rv = v.tipo === 'carro' ? 1.6 : 0.6;
        if (olha(v.x, v.z, rv)) {
          largado = v;
          quem = culpa(v.x, v.z, rv);
        }
      }
    for (const o of corpos)
      if (abs(o.x - c.x) < 26 && abs(o.z - c.z) < 26)
        if (olha(o.x, o.z, o.raio ?? 0.4)) quem = culpa(o.x, o.z, o.raio ?? 0.4);
    for (const p of this.naRua) if (abs(p.x - c.x) < 20 && abs(p.z - c.z) < 20) olha(p.x, p.z, 0.6);
    const folga = V[6];
    let vermelho = false;
    // velocidade da rua, esquina, lombada, água
    let alvo = c.max * (f.morro ? 0.62 : f.larga ? ((c.s < f.troca ? f.i : f.o) ? 1.15 : 1.35) : 1) * (c.pressa ?? 1);
    if (!f.reta) alvo = min(alvo, f.v * (c.tipo === 'moto' ? 1.15 : c.tam > 4 ? 0.75 : 1));
    c.espera = undefined;
    if (f.reta) {
      const cv = curva(f.a, f.b, c.prox, f.o);
      c.seta = resta < 32 && cv.vira && c.educado ? cv.vira : 0;
      if (cv.v < 90) alvo = min(alvo, sqrt(cv.v * cv.v + 2 * 2.6 * max(0, resta - 1)));
      // semáforo: para antes da faixa de pedestre; no amarelo, só passa quem não consegue mais parar
      const sg = SINAL_NO[f.b];
      const cor = sg < 0 ? PISCA : corDoSinal(sg, emX(f.a, f.b), t, this.hora);
      const linha = resta - c.tam - PARE;
      const chega = linha < 0.3 ? 0 : sqrt(5 * linha);
      if (cor !== PISCA) {
        if (cor === VERMELHO ? linha > (c.vel < 3 ? -2 : -1) : cor === AMARELO && linha > (c.vel * c.vel) / 8) {
          vermelho = resta < 70;
          if (linha < 7) c.espera = f.b;
          alvo = min(alvo, chega);
        } else if (cv.vira === 1 && linha > -1 && linha < 8 && (c.paciencia ?? 0) < 5 && this._vemDeFrente(c, f)) {
          c.paciencia = (c.paciencia ?? 0) + dt;
          c.espera = f.b;
          alvo = min(alvo, chega);
        } else if (linha < -1) c.paciencia = 0;
      } else if (resta < 14 + c.tam) {
        let l = this.cruz.get(f.b);
        if (!l) this.cruz.set(f.b, (l = []));
        if (!l.includes(c)) {
          if (linha > -1 && (c.paciencia ?? 0) < 6 && this._cede(c, f, cv)) {
            c.espera = f.b;
            alvo = min(alvo, chega);
            if (c.vel < 1.5) c.paciencia = (c.paciencia ?? 0) + dt;
          } else {
            l.push(c);
            c.paciencia = 0;
          }
        }
      }
    } else c.seta = c.educado ? f.vira : 0;
    if (dj < 140) {
      for (const l of LOMBADAS) {
        const d =
          l.eixo === 'x'
            ? abs(l.x - c.x) + (abs(l.z - c.z) > l.meia ? 99 : 0)
            : abs(l.z - c.z) + (abs(l.x - c.x) > l.meia ? 99 : 0);
        if (d < 8) alvo = min(alvo, c.tipo === 'moto' ? 4.6 : 3.2 + d * 0.25);
      }
      if (agua(c.x, c.z) > 0.08) alvo = min(alvo, 3);
    }
    if (c.susto > 0) {
      c.susto -= dt;
      alvo = 0;
    }
    if (folga < 10) alvo = min(alvo, max(0, (folga - 1.7) * 1.05));
    const antes = c.vel;
    c.vel = amortece(c.vel, alvo, alvo < c.vel ? 3.6 : 0.85, dt);
    if (folga < 1.1) c.vel = min(c.vel, 0.04);
    if (alvo === 0 && c.vel < 0.1) c.vel = 0;
    c.freio = (antes - c.vel) / dt > 1.2 || c.vel < 0.2 ? 1 : 0;
    // veículo largado no meio da rua: depois de um tempo o guincho leva
    c.travado = largado && c.vel < 0.4 ? (c.travado ?? 0) + dt : 0;
    if (c.travado > 14 && hypot(largado.x - jogador.x, largado.z - jogador.z) > 25) {
      c.travado = 0;
      eventos.emite('guincho', { veiculo: largado });
    }
    c.preso = c.vel < 0.4 && c.susto <= 0 && c.espera === undefined && !vermelho ? c.preso + dt : 0;
    if (c.preso > (c.pressa ? 1 : 3)) {
      c.preso = 0;
      if (dj < 16) eventos.emite('buzinaram', { x: c.x, z: c.z, quem: c });
      if (quem && !cn) this._contorna(c, quem, resta);
    }
    if (cn) {
      if (cn.re > 0) {
        cn.re -= dt;
        c.vel = amortece(c.vel, -1.5, 5, dt);
        if (this.carros.some((o) => o !== c && this._atras(c, o))) cn.re = 0;
      } else {
        c.vel = min(c.vel, 3.4);
        cn.t += dt;
        if (c.s > cn.ate || cn.t > 9 || !f.reta) c.contorna = null;
      }
    }
    c.s = max(0, c.s + c.vel * dt);
    while (c.s >= c.f.total) {
      c.s -= c.f.total;
      if (c.f.reta) c.f = curva(c.f.a, c.f.b, c.prox, c.f.o);
      else {
        this._entra(c, c.f.a, c.f.b, c.f.o);
        this._larga(c);
      }
    }
  }

  /** Para virar à esquerda, a vez é de quem vem reto do outro lado. */
  _vemDeFrente(c, f) {
    for (const o of this.carros) {
      const g = o.f;
      if (o === c || !g || o.vel < 1) continue;
      const de = g.reta ? g.a : g.de;
      const no = g.reta ? g.b : g.no;
      if (no !== f.b || de === f.a || emX(de, no) !== emX(f.a, f.b)) continue;
      if (g.reta ? g.total - o.s < 30 && virada(g.a, g.b, o.prox) !== 1 : g.vira !== 1) return true;
    }
    return false;
  }
  _atras(c, o) {
    const dx = o.x - c.x;
    const dz = o.z - c.z;
    const a = dx * sin(c.yaw) + dz * cos(c.yaw);
    return a < 0 && a > -(c.tam + o.tam + 1.2) && abs(dx * cos(c.yaw) - dz * sin(c.yaw)) < 1.6;
  }
  /** Alguém plantado na frente: dá uma rezinha e passa por fora, pela direita se couber, senão pela contramão livre. */
  _contorna(c, o, resta) {
    if (!c.f.reta || c.f.morro) return;
    const p = ponto(c.f, c.s);
    const sn = sin(p.yaw);
    const cs = cos(p.yaw);
    const lado = (x, z) => (x - p.x) * cs - (z - p.z) * sn;
    const longe = (x, z) => (x - p.x) * sn + (z - p.z) * cs;
    const a = longe(o.x, o.z);
    const l = lado(o.x, o.z);
    const vao = (c.tipo === 'moto' ? 0.75 : c.tam > 4 ? 1.75 : 1.35) + o.r;
    if (resta < a + c.tam + 3) return;
    const livre = (q) =>
      !this.carros.some((k) => k !== c && abs(lado(k.x, k.z) - q) < 2 && longe(k.x, k.z) > -2 && longe(k.x, k.z) < 32);
    const [dir, esq] = c.f.cabe[c.s < c.f.troca ? c.f.i : c.f.o];
    let q = l - vao;
    if (q < dir || !livre(q)) {
      q = l + vao;
      if (q > esq || !livre(q)) return;
    }
    c.contorna = { lado: q, ate: c.s + a + c.tam + 1.5, re: a - c.tam - o.r < 3.4 ? 1.1 : 0, t: 0 };
  }

  desenha(fr, elenco, cam, noite) {
    for (const c of this.carros) {
      const d = hypot(c.x - cam.position.x, c.z - cam.position.z);
      if (d > 230) continue;
      const chao = d < 70 ? pisa(c, c.x, c.z) : null;
      c.raiz.makeRotationFromEuler(E.set(c.pitch, c.yaw, c.roll)).setPosition(c.x, c.y, c.z);
      const e = c.e;
      e.cor = c.cor;
      e.sujo = c.sujo;
      e.esterco = c.esterco;
      e.giroF = e.giroT = c.giro;
      e.freio = c.freio;
      e.farol = noite ? 1 : 0;
      e.seta = c.seta;
      e.sirene = c.sirene ?? 0;
      if (d < 60)
        elenco.mancha(
          c.x,
          altura(c.x, c.z),
          c.z,
          c.tipo === 'moto' ? 0.75 : c.tam > 4 ? 3.2 : 2.3,
          c.tam * 2.1,
          c.yaw,
          c.pitch,
        );
      fr.poe(c.M.malha, c.raiz, c.e, d, chao);
      for (const x of c.M.extras ?? []) fr.poe(x, c.raiz, c.e, d, null);
      if (c.piloto && d < 80) {
        const m = c.M;
        elenco.dono(c, c.x, c.z, d);
        elenco.pessoa(
          M4.multiplyMatrices(c.raiz, T4.makeTranslation(0, m.piloto.y, m.piloto.z)),
          c.piloto,
          montado(m, { esterco: c.esterco, roll: c.roll }),
        );
        if (c.carona && d < 45)
          elenco.pessoa(M4.multiplyMatrices(c.raiz, T4.makeTranslation(0, m.garupa.y, m.garupa.z)), c.carona, garupa());
      }
    }
  }
}

/** Os que estão parados na calçada, na garagem e no pátio. Só viram veículo de verdade quando alguém mexe neles. */
export class Estacionados {
  constructor(vagas) {
    const s = sorteador(88);
    this.lista = vagas.map((v, i) => {
      const op = VAGA[v.modelo] ?? VAGA.hatch;
      const modelo = op[Math.floor(s() * op.length)];
      const M = MODELOS[modelo];
      const e = (M.fisica.entreEixos ?? 1.3) / 2;
      const sn = sin(v.yaw);
      const cs = cos(v.yaw);
      const hf = altura(v.x + sn * e, v.z + cs * e);
      const ht = altura(v.x - sn * e, v.z - cs * e);
      const moto = M.tipo !== 'carro';
      const raiz = new THREE.Matrix4()
        .makeRotationFromEuler(E.set(-atan2(hf - ht, e * 2), v.yaw, moto ? 0.1 : 0))
        .setPosition(v.x, (hf + ht) / 2, v.z);
      return {
        i,
        modelo,
        M,
        x: v.x,
        z: v.z,
        yaw: v.yaw,
        caixa: v.caixa,
        raiz,
        foi: false,
        e: { ...M.visual, cor: modelo === 'viatura' ? M.cor : v.cor, sujo: s.entre(0.15, 0.8) },
      };
    });
  }
  perto(x, z, raio) {
    let m = null;
    let md = raio;
    for (const v of this.lista) {
      if (v.foi) continue;
      const d = hypot(v.x - x, v.z - z);
      if (d < md) {
        md = d;
        m = v;
      }
    }
    return m;
  }
  /** Alguém levou: some daqui e a caixa de batida some junto. Devolve o que o Veiculo precisa. */
  leva(v) {
    v.foi = true;
    if (v.caixa) {
      v.caixa.topo = -99;
      v.caixa.base = -99;
    }
    return { modelo: v.modelo, x: v.x, z: v.z, yaw: v.yaw, visual: { ...v.e } };
  }
  desenha(fr, elenco, cam) {
    for (const v of this.lista) {
      if (v.foi) continue;
      const d = hypot(v.x - cam.position.x, v.z - cam.position.z);
      const q = d * 1.35;
      if (d > 140) continue;
      if (d < 45)
        elenco.mancha(
          v.x,
          altura(v.x, v.z),
          v.z,
          v.M.tipo === 'carro' ? 2.3 : 0.8,
          v.M.tipo === 'carro' ? 4.4 : 2,
          v.yaw,
        );
      fr.poe(v.M.malha, v.raiz, v.e, q, d < 55 ? pisa(v, v.x, v.z) : null);
      for (const x of v.M.extras ?? []) fr.poe(x, v.raiz, v.e, q, null);
    } // q: parado, ele troca mais cedo para o modelo leve
  }
}
