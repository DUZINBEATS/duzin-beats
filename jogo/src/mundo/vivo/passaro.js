// Um pássaro de verdade no tamanho e no jeito: corpo, cabeça que gira sozinha e duas asas que batem e dobram.
// É ele que faz a coruja do Poço e o papagaio do Juca; muda só a tabela de penas.
import * as THREE from 'three';
import { Malha } from '../../grafico/malha.js';

const { sin } = Math;
export const CORUJA = {
  corpo: '#c9a878',
  barriga: '#f3ece0',
  cabeca: '#cfae7e',
  cara: '#fbf7ef',
  testa: '#cfae7e',
  bico: '#d8c7a4',
  asa: '#c39f6c',
  ponta: '#efe6d6',
  cauda: '#d5b98c',
  olho: '#0c0b0d',
  disco: true,
  tamanho: 1.15,
};
export const LOURO = {
  corpo: '#3f9a3a',
  barriga: '#6cbf4c',
  cabeca: '#4aa53f',
  cara: '#f2c93a',
  testa: '#3f86c9',
  bico: '#2d2b2c',
  asa: '#2f8436',
  ponta: '#c8382c',
  cauda: '#3c9140',
  olho: '#141013',
  tamanho: 1,
};
const LISO = { det: 2, irreg: 0, sombra: 0.25 };
const G = new THREE.Vector3();

/** Tudo com o bico para +z e a barriga para baixo, como quem voa. */
function malhas(P) {
  const corpo = new Malha();
  corpo.bolota(0, 0, 0, 0.056, 0.054, 0.118, P.corpo, LISO);
  corpo.bolota(0, -0.014, 0.014, 0.049, 0.047, 0.098, P.barriga, LISO);
  corpo.bolota(0, 0.022, 0.082, 0.04, 0.042, 0.05, P.corpo, LISO);
  for (const [x, c] of [
    [-0.016, P.cauda],
    [0.016, P.cauda],
    [0, P.ponta],
  ])
    corpo.bolota(x, x ? 0.004 : -0.004, x ? -0.17 : -0.155, 0.016, 0.006, 0.095, c, { ...LISO, det: 1 });
  for (const s of [-1, 1]) corpo.bolota(s * 0.02, -0.055, -0.012, 0.01, 0.02, 0.014, P.bico, { ...LISO, det: 1 });

  const cabeca = new Malha(); // origem no pescoço
  cabeca.bolota(0, 0.032, 0.012, 0.045, 0.044, 0.05, P.cabeca, LISO);
  if (P.disco) {
    for (const s of [-1, 1]) {
      cabeca.bolota(s * 0.019, 0.034, 0.046, 0.026, 0.034, 0.014, P.cara, LISO);
      cabeca.bolota(s * 0.018, 0.038, 0.059, 0.009, 0.0105, 0.006, P.olho, { ...LISO, det: 1 });
    }
    cabeca.bolota(0, 0.018, 0.062, 0.006, 0.014, 0.008, P.bico, { ...LISO, det: 1 });
  } else {
    cabeca.bolota(0, 0.056, 0.036, 0.027, 0.018, 0.026, P.testa, LISO);
    for (const s of [-1, 1]) {
      cabeca.bolota(s * 0.026, 0.028, 0.03, 0.02, 0.026, 0.026, P.cara, LISO);
      cabeca.bolota(s * 0.042, 0.039, 0.034, 0.005, 0.0095, 0.0095, '#e9853a', { ...LISO, det: 1 });
      cabeca.bolota(s * 0.0455, 0.039, 0.035, 0.0035, 0.006, 0.006, P.olho, { ...LISO, det: 1 });
    }
    cabeca.bolota(0, 0.032, 0.066, 0.014, 0.018, 0.02, P.bico, LISO);
    cabeca.bolota(0, 0.018, 0.078, 0.009, 0.017, 0.01, P.bico, LISO);
  }
  const asa = (s) => {
    const m = new Malha(); // origem no ombro, aberta para o lado
    const pena = (x, z, cx, cz, c, y = 0) => m.bolota(s * x, y, z, cx, 0.008, cz, c, LISO);
    pena(0.095, -0.012, 0.115, 0.062, P.asa);
    pena(0.2, -0.03, 0.125, 0.05, P.asa, 0.001);
    pena(0.285, -0.05, 0.095, 0.036, P.cauda, 0.002);
    pena(0.16, -0.055, 0.1, 0.034, P.ponta, -0.002);
    pena(0.045, 0.02, 0.045, 0.024, P.testa, 0.003);
    return m;
  };
  return [corpo, cabeca, asa(1), asa(-1)];
}

export class Passaro {
  constructor(cena, P) {
    this.tam = P.tamanho;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mat = mat;
    this.partes = malhas(P).map((m) => {
      const o = new THREE.Mesh(m.geo(), mat);
      o.matrixAutoUpdate = false;
      o.frustumCulled = false;
      o.visible = false;
      cena.add(o);
      return o;
    });
    this.raiz = new THREE.Matrix4();
  }
  set visivel(sim) {
    for (const o of this.partes) o.visible = sim;
  }
  get visivel() {
    return this.partes[0].visible;
  }
  /**
   * raiz já posta em `this.raiz`. asa = ângulo da batida (rad), aberta 0 a 1, cabeca = [vira, abaixa, tomba].
   */
  _monta(asa, aberta, cabeca) {
    const [corpo, cab, e, d] = this.partes;
    const R = this.raiz.scale(G.setScalar(this.tam));
    corpo.matrixWorld.copy(R);
    T.makeTranslation(0, 0.045, 0.105);
    cab.matrixWorld.multiplyMatrices(R, T).multiply(A.makeRotationFromEuler(E.set(cabeca[1], cabeca[0], cabeca[2])));
    for (const [o, s] of [
      [e, 1],
      [d, -1],
    ]) {
      const f = 1 - aberta;
      T.makeTranslation(s * 0.04, 0.026 - f * 0.012, 0.055);
      o.matrixWorld
        .multiplyMatrices(R, T)
        .multiply(A.makeRotationFromEuler(E.set(0, s * 1.5 * f, s * asa * aberta, 'YZX')))
        .multiply(A.makeRotationX(-1.2 * f * 1))
        .multiply(A.makeScale(1 - 0.34 * f, 1, 1));
    }
  }
  /** No ar: bate = velocidade da batida (0 plana). */
  voa(x, y, z, yaw, { sobe = 0, rola = 0, t = 0, bate = 14 } = {}) {
    this.visivel = true;
    this.raiz.makeRotationFromEuler(E.set(-sobe, yaw, rola, 'YXZ')).setPosition(x, y, z);
    this._monta(bate ? sin(t * bate) * 0.75 + 0.1 : 0.12 + sin(t * 2) * 0.05, 1, [0, sobe * 0.6, 0]);
  }
  /** No ar, num arco de a até c que passa por b no meio do caminho (k de 0 a 1). Devolve onde ele está. */
  cruza(a, b, c, k, op) {
    const u = 1 - k;
    const p = [0, 0, 0];
    const d = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const m = b[i] * 2 - (a[i] + c[i]) / 2;
      p[i] = u * u * a[i] + 2 * k * u * m + k * k * c[i];
      d[i] = u * (m - a[i]) + k * (c[i] - m);
    }
    const sobe = Math.atan2(d[1], Math.hypot(d[0], d[2]));
    this.voa(p[0], p[1], p[2], Math.atan2(d[0], d[2]), { sobe: Math.max(-0.5, Math.min(0.5, sobe)), ...op });
    return p;
  }
  /** Pousado, de peito erguido. olha = [vira, abaixa, tomba] da cabeça; abre = 0 a 1 de asa aberta (susto, equilíbrio). */
  pousa(x, y, z, yaw, { olha = [0, 0, 0], abre = 0, t = 0, inclina = 0 } = {}) {
    this.visivel = true;
    const p = -0.92 + inclina;
    this.raiz.makeRotationFromEuler(E.set(p, yaw, 0, 'YXZ')).setPosition(x, y + 0.115 * this.tam, z);
    this._monta(0.35 + sin(t * 22) * 0.4 * abre, abre, [olha[0], olha[1] - p * 0.95, olha[2]]);
  }
}
const T = new THREE.Matrix4();
const A = new THREE.Matrix4();
const E = new THREE.Euler();
