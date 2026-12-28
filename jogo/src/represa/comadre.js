// O Poço de noite: uma coruja na trilha, um lençol na pedra e uma voz que não combina com ninguém.
// Durante a história quem manda são as etapas (missoes/represa/poco.js); depois dela, a Comadre continua aparecendo sozinha.
import * as THREE from 'three';
import { estado } from '../nucleo/estado.js';
import { som } from '../nucleo/som.js';
import { dist2d, limita, suave } from '../nucleo/util.js';
import { Malha, cor } from '../grafico/malha.js';
import { altura } from '../mundo/mapa/mapa.js';
import { CORUJA, Passaro } from '../mundo/vivo/passaro.js';
import { noBanco } from '../gente/poses/montado.js';
import { TRAPICHE } from './passeio.js';

const { sin, cos, atan2, PI } = Math;
/** onde ela canta, do lado da queda */
export const PEDRA = { x: 606.4, z: -162.9, yaw: 0.2 };
const PORTAO = { x: 622.1, z: -111.8, y: 0.25, yaw: 0.5 };
const MOCA = 0.8; // a de verdade é menor que o Montanha
const M = new THREE.Matrix4();
const N = new THREE.Matrix4();
const G = new THREE.Vector3();

/** Dois metros de pano caindo da cabeça: anéis com prega, mais larga embaixo. */
function lencol() {
  const m = new Malha();
  const CORTE = [
    [1.99, 0.004],
    [1.98, 0.05],
    [1.95, 0.09],
    [1.9, 0.123],
    [1.84, 0.138],
    [1.77, 0.138],
    [1.7, 0.122],
    [1.645, 0.112],
    [1.6, 0.15],
    [1.545, 0.226],
    [1.46, 0.276],
    [1.32, 0.292],
    [1.05, 0.302],
    [0.72, 0.33],
    [0.41, 0.366],
    [0.4, 0.367, '#7fa9d6'], // barra azul: é lençol de casa
    [0.3, 0.379, '#7fa9d6'],
    [0.29, 0.38],
    [0, 0.42],
  ];
  const LADOS = 40;
  const ponto = (i, k) => {
    const [y, r] = CORTE[i];
    const a = (k / LADOS) * 2 * PI;
    const solto = limita((1.62 - y) / 1.62, 0, 1);
    const prega = sin(9 * a + 1.4 * sin(2 * a)) * 0.6 + sin(5 * a + 2) * 0.4;
    const R = r * (1 + prega * 0.17 * solto);
    return [
      sin(a) * R,
      y + (i === CORTE.length - 1 ? 0.05 + 0.05 * sin(5 * a + 1) : 0),
      cos(a) * R * 0.78,
      prega * solto,
    ];
  };
  const linha = [];
  const branco = cor('#eef2f8');
  for (let i = 0; i < CORTE.length; i++)
    for (let k = 0; k <= LADOS; k++) {
      const p = ponto(i, k);
      const a = ponto(i, k + 1);
      const b = ponto(Math.min(i + 1, CORTE.length - 1), k);
      const c = i ? p : ponto(1, k);
      const d = i ? b : ponto(2, k);
      const ux = a[0] - p[0] || cos((k / LADOS) * 2 * PI) * 1e-3;
      const uy = a[1] - p[1];
      const uz = a[2] - p[2] || -sin((k / LADOS) * 2 * PI) * 1e-3;
      const fim = i === CORTE.length - 1;
      const o = fim ? ponto(i - 1, k) : null;
      const vx = fim ? p[0] - o[0] : d[0] - c[0];
      const vy = fim ? p[1] - o[1] : d[1] - c[1];
      const vz = fim ? p[2] - o[2] : d[2] - c[2];
      let nx = vy * uz - vz * uy;
      let ny = vz * ux - vx * uz;
      let nz = vx * uy - vy * ux;
      const l = Math.hypot(nx, ny, nz) || 1;
      if (!i) [nx, ny, nz] = [0, l, 0];
      linha.push(
        m.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, CORTE[i][2] ? cor(CORTE[i][2]) : branco, 0.74 + p[3] * 0.3),
      );
    }
  const L = LADOS + 1;
  for (let i = 0; i < CORTE.length - 1; i++)
    for (let k = 0; k < LADOS; k++) {
      const a = linha[i * L + k];
      const b = linha[i * L + k + 1];
      const c = linha[(i + 1) * L + k];
      const d = linha[(i + 1) * L + k + 1];
      m.face(a, c, d);
      m.face(a, d, b);
    }
  return m.geo();
}

export class Comadre {
  constructor(jogo, P) {
    this.jogo = jogo;
    this.P = P;
    this.fase = null; // null | 'vai' | 'volta' | 'barco'
    this.t = 0;
    this.onde = null; // { x, y, z, yaw, tam }: onde o lençol está agora
    this.canta = null; // { x, z, alma }: de onde vem a voz
    this.pano = new THREE.Mesh(lencol(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0a0d12' }));
    this.pano.matrixAutoUpdate = false;
    this.pano.frustumCulled = false;
    this.pano.visible = false;
    jogo.cena.add(this.pano);
    this.coruja = new Passaro(jogo.cena, CORUJA);
    this.ponto = TRAPICHE.pe; // de onde recomeçar
  }
  get porteiro() {
    return this.jogo.pessoa('montanha');
  }
  _fala(quem, texto, daqui = 0) {
    const J = this.jogo;
    const f = this.fase;
    J.daqui(daqui, () => this.fase === f && J.hud.radio(quem, texto));
  }

  // ---------------------------------------------------------------- a noite da história
  /** O Montanha "foi ao dentista", a catraca está destravada e alguém já está na pedra. */
  arma() {
    const { bar, entradas } = this.jogo.represa;
    this.larga();
    bar.folga = entradas.livre = true;
    Object.assign(this.porteiro, { ...PEDRA, y: altura(PEDRA.x, PEDRA.z), yaw0: PEDRA.yaw, some: true, vai: null });
    this.fase = 'vai';
    this.ponto = TRAPICHE.pe;
    this.ditos = new Set();
    this.onde = { ...PEDRA, y: altura(PEDRA.x, PEDRA.z), tam: 1.04 };
    this.jogo.lanterna.liga();
    this._fala('icaro', 'Onze por cento de bateria. Combina com a minha coragem.', 1);
  }
  /** Cai o lençol. */
  revela() {
    this.porteiro.some = false;
    this.onde = { ...this.onde, x: PEDRA.x - 0.55, z: PEDRA.z + 0.45, y: this.onde.y - 0.02, tam: 0.62, baixo: 0.16 };
    this.canta = null;
    som.respinga(0.4);
  }
  /** Cantou de novo. E o Montanha está de boca fechada. */
  outra() {
    this.jogo.camera.planta([610.4, 0.7, -155.4], [606.9, 0.75, -163], 40);
    this.canta = { x: 614, z: -164, alma: true };
  }
  foge() {
    const p = this.porteiro;
    const J = this.jogo;
    if (this.fase !== 'volta') {
      J.represa.bar.folga = J.represa.entradas.livre = true;
      som.respinga(0.9);
      J.rastro.gotas(PEDRA.x + 0.6, -0.6, PEDRA.z + 1.6, 10, 1.6);
    }
    if (!J.represa.passeio.v) J.represa.passeio.encosta();
    p.some = true;
    this.fase = 'volta';
    this.ditos = new Set();
    this.ponto = { x: 607.4, z: -159.6, yaw: 0.1 };
    this.bate = 0;
    this.canta = { x: 614, z: -164, alma: true };
    const m = this.P.moldura;
    this.onde = { x: m.x, y: m.y, z: m.z - 0.35, yaw: PI, tam: MOCA };
    J.lanterna.liga();
    this._fala('icaro', 'Ele já está no barco. Dois metros de homem e já está no barco.', 1.2);
  }
  /** Ícaro e Montanha no banco de trás da lancha, e alguém no portão. */
  barco() {
    const J = this.jogo;
    const j = J.jogador;
    const v = J.represa.passeio.v;
    this.fase = 'barco';
    this.canta = null;
    this.onde = null;
    J.lanterna.liga(false);
    j.acao = null;
    j.nadando = false;
    j.monta(v);
    const [x, y, z] = v.M.bancos[3];
    j.banco = { x, y, z };
    J.camera.planta([631.6, 0.5, -95.2], [626.2, 0.1, -103.6], 40);
    J.lanterna.aponta([633.2, 1.9, -93.6], [627.4, -0.3, -100.6], 0.5);
  }
  noPortao() {
    this.onde = { ...PORTAO, tam: MOCA };
  }
  deFrente() {
    this.jogo.camera.planta([625.4, 0.75, -106.4], [622.1, 1.15, -111.8], 30);
    this.canta = { ...PORTAO, alma: true };
  }
  larga() {
    if (this.fase) {
      const { bar, entradas, passeio } = this.jogo.represa;
      const p = this.porteiro;
      bar.folga = entradas.livre = false;
      Object.assign(p, { ...this.P.porteiro, yaw0: this.P.porteiro.yaw, some: false });
      p.y = altura(p.x, p.z);
      passeio.larga();
    }
    this.fase = this.onde = this.canta = this.voo = null;
    this.pano.visible = this.coruja.visivel = false;
    this.jogo.lanterna.larga();
    som.canto(0);
  }

  // ---------------------------------------------------------------- o que acontece no caminho
  passo(dt) {
    const J = this.jogo;
    const j = J.jogador;
    this.t += dt;
    if (this.fase === 'vai') this._trilha(j);
    else if (this.fase === 'volta') this._corre(j, dt);
    else if (!this.fase) this._moradora(j);
    if (this.voo && (this.voo.t += dt / 1.9) >= 1) {
      this.voo = null;
      this.coruja.visivel = false;
    }
    const c = this.canta;
    const d = c ? dist2d(c.x, c.z, j.x, j.z) : 99;
    som.canto(c ? limita(1.05 - d / 72, 0, 1) ** 1.5 : 0, c?.alma);
  }
  _uma(nome, sim) {
    return sim && !this.ditos.has(nome) && !!this.ditos.add(nome);
  }
  _trilha(j) {
    const J = this.jogo;
    if (this._uma('voz', j.z < -112.5 && j.x < 632)) {
      this.canta = { ...PEDRA };
      this._fala('icaro', 'É o vento. … Vento afinado.', 1.6);
    }
    if (this._uma('coruja', j.z < -120.5)) {
      const s = sin(j.yaw);
      const c = cos(j.yaw);
      const em = (frente, lado, sobe) => [j.x + s * frente + c * lado, j.y + sobe, j.z + c * frente - s * lado];
      this.voo = { t: 0, a: em(9, 11, 5.6), b: em(2.2, 0.6, 0.6), c: em(5, -13, 6.4) };
      som.rasga();
      J.camera.treme(0.16);
      this._fala('icaro', 'Rasga-mortalha! Minha vó dizia que… Não. Não vou lembrar disso agora.', 1);
    }
    if (this._uma('deque', j.z < -130.5)) {
      J.lanterna.falha = 1.8;
      this._fala('icaro', 'Boa noite, moça! Eu vim da parte da Cássia! É sobre… o aluguel!', 1.7);
    }
    if (this._uma('pe', j.nadando && dist2d(j.x, j.z, PEDRA.x, PEDRA.z) < 16)) {
      som.respinga(0.7);
      J.rastro.gotas(j.x, j.y + 1.4, j.z, 8, 1.2);
      J.camera.treme(0.3);
      this._fala('icaro', 'Alguma coisa pegou no meu pé! Alga. É alga. Alga com dedo.', 0.2);
    }
  }
  _corre(j, dt) {
    const J = this.jogo;
    if ((this.bate -= dt) < 0) {
      this.bate = 0.85;
      som.coracao(0.9);
      if (sin(this.t * 3.1) > 0.7) J.lanterna.falha = 0.5;
    }
    const m = this.P.moldura;
    if (this._uma('moldura', dist2d(j.x, j.z, m.x, m.z) < 9.5 || j.z > -140)) {
      this.onde = null;
      J.lanterna.falha = 0.8;
      som.rasga();
      this._fala('icaro', 'Ela estava na MOLDURA! A assombração tira FOTO!', 0.5);
      this.canta = { x: m.x, z: m.z - 6, alma: true };
    }
    if (this._uma('trilha', j.z > -124 && !j.nadando)) this._fala('divino', 'Corre não, sô! Molha o tapete do barco!');
  }
  /** Depois da história: de noite ela continua lá. Chegou perto, sumiu. */
  _moradora(j) {
    const h = estado.tempo.hora;
    const d = dist2d(j.x, j.z, PEDRA.x, PEDRA.z);
    const vem = estado.missoes['comadre-do-poco'] && !this.jogo.missoes.atual && (h >= 22 || h < 4) && d < 80;
    if (!vem) {
      this.onde = this.canta = null;
      this.foi = false;
    } else if (!this.foi) {
      this.onde ??= { ...PEDRA, y: altura(PEDRA.x, PEDRA.z), tam: MOCA };
      this.canta ??= { ...PEDRA, alma: true };
      if (d < 15) {
        this.foi = true;
        this.onde = this.canta = null;
        som.respinga(0.3);
        this.jogo.hud.radio('icaro', 'Sumiu. Eu só queria perguntar se ela aceita pedido.');
      }
    }
  }

  // ---------------------------------------------------------------- na tela
  desenha(q) {
    const o = this.onde;
    this.pano.visible = !!o;
    const L = this.jogo.lanterna;
    if (o) {
      const vai = sin(this.t * 0.9) * 0.05;
      const vem = sin(this.t * 0.63 + 1) * 0.035;
      const y = o.y + (o.baixo ? 0 : 0.04 + sin(this.t * 0.7) * 0.03);
      // pano: balança pela barra, presa em cima
      M.makeShear(0, 0, -vai, -vem, 0, 0);
      N.makeRotationY(o.yaw + sin(this.t * 0.31) * 0.18).setPosition(o.x + vai, y, o.z + vem);
      this.pano.matrixWorld.multiplyMatrices(N, M).scale(G.set(o.tam, o.tam * (o.baixo ?? 1), o.tam));
      const luz = L.chega(o.x, y + 1.2, o.z);
      const k = 2.4 + luz * 15; // clareia a cor, e não o brilho próprio: assim a prega continua aparecendo
      this.pano.material.color.setRGB(k * 0.94, k * 0.97, k * 1.05);
    }
    const v = this.voo;
    if (v) {
      const k = v.t;
      const p = [0, 1, 2].map(
        (i) => (1 - k) ** 2 * v.a[i] + 2 * k * (1 - k) * (v.b[i] * 2 - (v.a[i] + v.c[i]) / 2) + k * k * v.c[i],
      );
      const f = this.anterior ?? v.a;
      const yaw = atan2(p[0] - f[0], p[2] - f[2]) || 0;
      this.anterior = p;
      this.coruja.voa(p[0], p[1], p[2], yaw, {
        t: this.t,
        bate: 13,
        sobe: limita((k - 0.5) * 0.9, -0.4, 0.4),
        rola: 0.2,
      });
      const luz = L.chega(...p) * 0.8 + suave(limita(1 - Math.abs(k - 0.5) * 3, 0, 1)) * 0.12;
      this.coruja.mat.emissive.setRGB(luz * 0.6, luz * 0.55, luz * 0.45);
    } else this.anterior = null;
    if (this.fase === 'barco') this._montanhaNoBarco(q);
  }
  _montanhaNoBarco(q) {
    const v = this.jogo.represa.passeio.v;
    if (!v) return;
    const [x, y, z] = v.M.bancos[1];
    M.multiplyMatrices(v.raiz, N.makeTranslation(x, y, z));
    q.elenco.dono(this, v.x, v.z, 5);
    q.elenco.pessoa(M, this.porteiro.v, noBanco({ x, y, z }, { dir: 0, roll: v.roll, t: q.t + 3 }));
  }
}
