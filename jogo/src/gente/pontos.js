// Onde dá para fazer alguma coisa na rua: balcão, banco, porta de casa, beira do mar.
// Cada lugar sabe de que ponto da calçada se chega nele em linha reta, sem nada no meio.
import { livre } from '../mundo/mapa/colisao.js';
import { altura, BEIRA_MAR } from '../mundo/mapa/mapa.js';
import { ROTAS, zona } from './rotas.js';

const { hypot, sin, cos, min, max, PI } = Math;
const LONGE = 10; // da calçada até o lugar
const CELA = 24;
const chave = (x, z) => Math.floor(x / CELA) * 1024 + Math.floor(z / CELA);

/** Balcão que abre de noite, ou só de manhã. O resto é das 8 às 20. */
const ABRE = {
  padaria: [6, 21],
  bar: [10, 26],
  acai: [11, 23],
  lanchonete: [10, 25],
  farmacia: [7, 23],
  mercado: [7, 21],
  restaurante: [11.5, 24],
  cafe: [7, 20],
  conveniencia: [0, 24],
  banca: [6, 17],
};

/** O ponto de calçada mais perto de (x, z) de onde se chega lá andando reto. null = não tem. */
function saida(x, z, y, solto) {
  let m = null;
  let md = LONGE;
  for (let i = 0; i < ROTAS.length; i++) {
    const { p, roda } = ROTAS[i];
    for (let k = 0; k < (roda ? p.length : p.length - 1); k++) {
      const a = p[k];
      const b = p[(k + 1) % p.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz || 1;
      const t = min(0.98, max(0.02, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const X = a[0] + dx * t;
      const Z = a[1] + dz * t;
      const d = hypot(x - X, z - Z);
      if (d < md && abre(X, Z, x, z, d, y, solto)) {
        md = d;
        m = { x: X, z: Z, rota: i };
      }
    }
  }
  return m;
}
/** Dá para ir reto? `solto` = quantos metros do fim não contam (a porta encosta na parede, o balcão fica dentro da loja). */
function abre(X, Z, x, z, d, y, solto) {
  for (let a = 0.3; a < d - solto; a += 0.45) {
    const k = a / d;
    const px = X + (x - X) * k;
    const pz = Z + (z - Z) * k;
    const h = altura(px, pz);
    if (Math.abs(h - y) > 0.75 || !livre(px, pz, 0.26, h)) return false;
  }
  return true;
}

export class Pontos {
  /** pontos = o que a obra anotou no mundo (mundo.pontos). */
  constructor(pontos = {}) {
    this.todos = [];
    this.portas = [];
    this.grade = new Map();
    for (const b of pontos.balcoes ?? []) {
      const [das, ate] = ABRE[b.tipo] ?? [8, 20];
      this._poe({ tipo: 'balcao', loja: b.tipo, x: b.x, z: b.z, yaw: b.yaw, das, ate }, 1.3);
    }
    for (const b of pontos.bancos ?? []) this._banco(b);
    for (const b of pontos.portas ?? []) {
      const x = b.x + sin(b.yaw) * 0.75;
      const z = b.z + cos(b.yaw) * 0.75;
      this._poe({ tipo: 'porta', x, z, yaw: b.yaw + PI, porta: b, zona: zona(x, z) }, 0.5);
    }
    for (let x = -370; x < 370; x += 31)
      this._poe({ tipo: 'mar', x, z: BEIRA_MAR - 41.3, yaw: ((x * 7) % 5) * 0.08, das: 6, ate: 23 }, 0.3);
  }
  /** Banco de praça: dois lugares, de frente para o lado aberto (na orla, para o mar). */
  _banco({ x, z, eixo }) {
    const emX = eixo === 'x';
    const olha = (s) => {
      const X = emX ? x : x + s * 1.2;
      const Z = emX ? z + s * 1.2 : z;
      return livre(X, Z, 0.3, altura(X, Z)) ? 1 : 0;
    };
    const mar = emX && z > 90;
    const s = mar || olha(1) >= olha(-1) ? 1 : -1;
    const yaw = emX ? (s > 0 ? 0 : PI) : (s * PI) / 2;
    for (const l of [-0.5, 0.5]) {
      const px = emX ? x + l : x;
      const pz = emX ? z : z + l;
      // chega pela frente e senta: o corpo fica em cima do banco, os pés no chão da frente
      this._poe(
        {
          tipo: 'banco',
          x: px + sin(yaw) * 0.62,
          z: pz + cos(yaw) * 0.62,
          yaw,
          senta: { x: px, z: pz },
          das: 6,
          ate: 23,
        },
        0.3,
      );
    }
  }
  _poe(o, solto) {
    o.y = altura(o.x, o.z);
    const s = saida(o.x, o.z, o.y, solto);
    if (!s) return;
    o.sai = s;
    o.dono = null;
    this.todos.push(o);
    if (o.tipo === 'porta') this.portas.push(o);
    const c = chave(s.x, s.z);
    if (!this.grade.has(c)) this.grade.set(c, []);
    this.grade.get(c).push(o);
  }
  /** Lugar vago cuja entrada está ao alcance de um passo de (x, z), nesta hora. */
  aqui(x, z, hora, serve) {
    const l = this.grade.get(chave(x, z));
    if (!l) return null;
    for (const o of l) {
      if (o.dono || Math.abs(o.sai.x - x) > 1.1 || Math.abs(o.sai.z - z) > 1.1) continue;
      if (o.das !== undefined && !(hora >= o.das && hora < o.ate) && !(o.ate > 24 && hora < o.ate - 24)) continue;
      if (serve(o)) return o;
    }
    return null;
  }
}
