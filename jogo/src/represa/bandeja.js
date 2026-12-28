// Bandeja na mão: ela inclina com a arrancada, a freada e a curva. Passou do ponto, derrama; e gente no caminho empurra.
// Quem manda no serviço é a missão; aqui moram a física, o desenho e o cliente que tem de estar no lugar dele.
import * as THREE from 'three';
import { dist2d, limita } from '../nucleo/util.js';
import { som } from '../nucleo/som.js';
import { Malha } from '../grafico/malha.js';

const { sin, cos, hypot, max } = Math;
const FOLGA = 0.17; // inclinação (rad) que ainda segura o copo
const M = new THREE.Matrix4();
const T = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const P = new THREE.Vector3();
const UM = new THREE.Vector3(1, 1, 1);

/** nome -> desenho, com o pé em y = 0 */
const COISAS = {
  agua: (m) => copo(m, '#dff1f7', '#b9e2f0'),
  drinque: (m) => {
    copo(m, '#e9f3ea', '#c9d64a');
    m.cil(0.03, 0.02, 0, 0.004, 0.004, 0.19, 4, '#c2457e');
    m.bolota(-0.03, 0.135, 0, 0.022, 0.022, 0.012, '#8fbf3f', { det: 1, irreg: 0 });
  },
  cerveja: (m) => {
    copo(m, '#f3e6c0', '#e0a02c');
    m.cil(0, 0.115, 0, 0.036, 0.037, 0.022, 12, '#fdfaf0');
  },
  gelo: (m) => {
    copo(m, '#e6eef2', '#d7e8ef');
    for (const [x, y, z] of [
      [0.01, 0.09, 0],
      [-0.012, 0.115, 0.01],
      [0.008, 0.13, -0.012],
    ])
      m.bloco(x, y, z, 0.026, 0.024, 0.026, '#f5fbff', {});
  },
  tilapia: (m) => {
    m.cil(0, 0, 0, 0.07, 0.105, 0.014, 16, '#f4f1ea');
    m.bolota(0, 0.032, 0, 0.034, 0.022, 0.08, '#b9793a', { det: 1, irreg: 0.1 });
    m.bolota(0.05, 0.026, 0.02, 0.018, 0.014, 0.018, '#8fbf3f', { det: 1, irreg: 0 });
  },
  cafe: (m) => {
    m.bloco(0.012, 0, 0.018, 0.12, 0.003, 0.12, '#fbf8f0', {}); // o guardanapo com o poema
    m.cil(0, 0.004, 0, 0.045, 0.06, 0.008, 14, '#f4f1ea');
    m.cil(0, 0.012, 0, 0.026, 0.034, 0.048, 12, '#f4f1ea', { topo: '#3a2113' });
  },
};
function copo(m, vidro, dentro) {
  m.cil(0, 0, 0, 0.028, 0.035, 0.125, 12, vidro, { topo: dentro });
  m.cil(0, 0.012, 0, 0.0285, 0.0345, 0.1, 12, dentro);
}

export class Bandeja {
  constructor(jogo) {
    this.jogo = jogo;
    const mesh = (faz) => {
      const m = new Malha();
      faz(m);
      const o = new THREE.Mesh(m.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
      o.matrixAutoUpdate = false;
      o.frustumCulled = false;
      o.visible = false;
      jogo.cena.add(o);
      return o;
    };
    this.prato = mesh((m) => {
      m.cil(0, -0.012, 0, 0.17, 0.185, 0.012, 24, '#2b2e34', { topo: '#3a3e46' });
      m.cil(0, 0, 0, 0.187, 0.19, 0.014, 24, '#8d9299', { tampas: false });
    });
    this.coisas = {};
    for (const [nome, faz] of Object.entries(COISAS))
      this.coisas[nome] = Array.from({ length: nome === 'cafe' || nome === 'gelo' ? 1 : 2 }, () => mesh(faz));
    this.carga = null; // o que está em cima agora
    this.mao = { ocupa: true, braco: (p) => this._braco(p), desenha: (j, cam, maos) => this._desenha(j, cam, maos) };
    this.t = 0;
  }
  /** Põe a bandeja na mão com estas coisas em cima. */
  pega(itens) {
    const j = this.jogo.jogador;
    this.larga();
    const conta = {};
    this.carga = itens.map((nome, i) => {
      const l = this.coisas[nome];
      const o = l[(conta[nome] = (conta[nome] ?? -1) + 1) % l.length];
      const g = (i / itens.length) * 6.283 + 0.6;
      const r = itens.length > 1 ? 0.085 : 0;
      return { o, x: cos(g) * r, z: sin(g) * r };
    });
    Object.assign(this, { ix: 0, iz: 0, wx: 0, wz: 0, vx: j.mx, vz: j.mz });
    j.segura = this.mao;
    j.celular = false;
    som.clique();
  }
  larga() {
    const j = this.jogo.jogador;
    if (j.segura === this.mao) j.segura = null;
    this.prato.visible = false;
    for (const l of Object.values(this.coisas)) for (const o of l) o.visible = false;
    this.carga = null;
  }
  /** O chão puxa para trás quando ele arranca e para fora quando ele vira: é a aceleração que derruba copo. */
  passo(dt) {
    this.t += dt;
    if (!this.carga) return;
    const j = this.jogo.jogador;
    if (j.veiculo || j.nadando || j.caidoPor > 0) {
      this.jogo.missoes.machuca(999);
      return this.larga();
    }
    const vx = j.mx;
    const vz = j.mz;
    const ax = limita((vx - this.vx) / max(dt, 1e-3), -16, 16);
    const az = limita((vz - this.vz) / max(dt, 1e-3), -16, 16);
    this.vx = vx;
    this.vz = vz;
    const passo = hypot(vx, vz) > 4.6 ? 0.9 : 0; // correndo, a passada sozinha já sacode
    this.wx += (-58 * this.ix - 7.5 * this.wx - ax * 1.15 + sin(this.t * 17) * passo * 9) * dt;
    this.wz += (-58 * this.iz - 7.5 * this.wz - az * 1.15 + cos(this.t * 15) * passo * 9) * dt;
    this.ix = limita(this.ix + this.wx * dt, -0.6, 0.6);
    this.iz = limita(this.iz + this.wz * dt, -0.6, 0.6);
    const i = hypot(this.ix, this.iz);
    let perde = max(0, i - FOLGA) * 210 * dt;
    // gente dançando no meio do caminho
    this.livreDe = (this.livreDe ?? 0) - dt;
    if (this.livreDe <= 0)
      for (const p of this.jogo.pedestres.gente)
        if (!p.fora && p.d < 0.72 && p.tipo !== 'fixo') {
          perde += 9;
          this.livreDe = 1.2;
          this.wx += (j.x - p.x) * 5;
          this.wz += (j.z - p.z) * 5;
          this.jogo.hud.balao(p, 'Opa!', 1.95, 1.2);
          break;
        }
    if (j.noAr) perde += 60 * dt;
    if (perde > 0) {
      this.jogo.missoes.machuca(perde);
      this.pinga = (this.pinga ?? 0) + perde;
      if (this.pinga > 3) {
        this.pinga = 0;
        som.respinga(0.12);
        this.jogo.rastro.gotas(j.x - sin(j.yaw + 1.3) * -0.3, j.y + 1.5, j.z - cos(j.yaw + 1.3) * -0.3, 2, 0.5);
      }
    }
  }
  /** Mão espalmada ao lado do ombro, cotovelo dobrado: garçom que sabe. */
  _braco(p) {
    p.celular = p.copo = false;
    Object.assign(p, { omD: -0.42, cotD: -2.0, abD: 0.42, gD: -0.35, tD: -0.5, maoD: 0, dD: -0.9, folgaD: 0 });
    p.cabY += 0.06;
  }
  _desenha(j, cam, maos) {
    if (!this.carga) return;
    const a = maos?.[1];
    const s = sin(j.yaw);
    const c = cos(j.yaw);
    // em cima da palma; em primeira pessoa, na altura do peito
    if (a) P.set(a[3] + s * 0.03 - c * 0.05, a[7] + 0.135, a[11] + c * 0.03 + s * 0.05);
    else P.set(j.x + s * 0.5 - c * 0.22, j.y + 1.3, j.z + c * 0.5 + s * 0.22);
    E.set(this.iz, 0, -this.ix);
    Q.setFromEuler(E);
    M.compose(P, Q, UM);
    this.prato.matrixWorld.copy(M);
    this.prato.visible = true;
    for (const k of this.carga) {
      const x = k.x + this.ix * 0.09;
      const z = k.z + this.iz * 0.09;
      k.o.matrixWorld.copy(M).multiply(T.makeTranslation(x, 0.003, z));
      k.o.visible = true;
    }
  }
}
/** Quem vai ser servido tem que estar lá, mesmo que a hora dele seja outra. Devolve como desfazer. */
export function segura(pedestres, pontos) {
  const l = [];
  for (const p of pontos) {
    const g = pedestres.gente.reduce((a, b) => {
      const d = dist2d(b.x, b.z, p.x, p.z);
      return d < 0.9 && (!a || d < a.d) ? { b, d } : a;
    }, null)?.b;
    if (!g) continue;
    l.push([g, g.das, g.ate]);
    p.quem = g;
    if (g.das !== undefined) Object.assign(g, { das: 0, ate: 48 });
  }
  return () => {
    for (const [g, das, ate] of l) Object.assign(g, { das, ate });
  };
}
