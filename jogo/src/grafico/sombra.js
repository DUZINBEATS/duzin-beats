// Sombra do sol, feita aos poucos. O cenário não anda: o mapa só vence quando o sol gira ou o jogador se afasta.
// Refazer tudo num quadro só dava tranco; então o próximo mapa é desenhado escondido, um pedaço por quadro,
// e entra no lugar do outro quando fica pronto. `perto` é nítido e segue o jogador; `longe` cobre a vila toda.
import * as THREE from 'three';
import { SOL } from './luz.js';
import { lotes, planos, aparece, emFila } from './lote.js';
import { matas } from './folhagem.js';
import { VILA_X1 } from '../mundo/mapa/mapa.js';
import { limita } from '../nucleo/util.js';
import { anota } from '../nucleo/diario.js';

const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const O = new THREE.Vector3();
const M = new THREE.Matrix4();
const CIMA = new THREE.Vector3(0, 1, 0);
/** O mapa de longe cobre um lado da serra por vez. O túnel está nos dois, então a troca acontece no escuro. */
const VILA = { x0: -460, x1: 484, z0: -284, z1: 214 };
const LESTE = { x0: 408, x1: 1000, z0: -262, z1: 150 };
const DIVISA = 448;
const MEIO = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

function alvo(n) {
  const t = new THREE.WebGLRenderTarget(n, n, {
    format: THREE.RedFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    generateMipmaps: false,
    stencilBuffer: false,
  });
  const d = (t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedShortType));
  d.compareFunction = THREE.LessEqualCompare;
  d.minFilter = d.magFilter = THREE.LinearFilter;
  return { t, m: new THREE.Matrix4(), sol: new THREE.Vector3(), x: 1e9, z: 1e9 };
}

/** Um mapa na tela e outro no forno. fila: fatias do cenário que faltam desenhar no do forno. */
class Mapa {
  constructor(r, luz, n) {
    this.r = r;
    this.luz = luz;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
    this.cam.matrixAutoUpdate = false;
    this.fila = [];
    this.i = -1;
    this.n = 0;
    this.tamanho(n);
  }
  tamanho(n) {
    if (this.n === n) return;
    this.n = n;
    for (const a of [this.a, this.b]) a?.t.dispose();
    this.a = alvo(n);
    this.b = alvo(n);
    this.i = -1;
    this.luz.shadow.mapSize.set(n, n);
    this.luz.shadow.map = this.a.t;
    for (const q of [this.a, this.b]) {
      this.r.setRenderTarget(q.t);
      this.r.clear(true, true, false);
    }
    this.r.setRenderTarget(null);
  }
  get noForno() {
    return this.i >= 0;
  }
  /** Prepara o próximo: de onde o sol está agora, olhando para (x, y, z), com meia largura `larg` (ou o lado inteiro da serra em que x está). */
  comeca(x, y, z, larg, S) {
    anota('sombra nova');
    const c = this.cam;
    const q = this.b;
    this.larg = larg;
    Z.copy(SOL);
    X.crossVectors(CIMA, Z).normalize();
    Y.crossVectors(Z, X);
    q.x = x;
    q.z = z;
    q.sol.copy(SOL);
    if (larg) {
      // anda de texel em texel, senão a borda da sombra treme
      const px = (larg * 2) / this.n;
      O.set(x, y, z);
      const a = O.dot(X);
      const b = O.dot(Y);
      O.addScaledVector(X, Math.round(a / px) * px - a).addScaledVector(Y, Math.round(b / px) * px - b);
      O.addScaledVector(Z, 170);
      c.left = c.bottom = -larg;
      c.right = c.top = larg;
      c.near = 20;
      c.far = 330;
    } else {
      const V = x > DIVISA ? LESTE : VILA;
      q.lado = V;
      O.set((V.x0 + V.x1) / 2, 0, (V.z0 + V.z1) / 2).addScaledVector(Z, 650);
      let a = 1e9;
      let b = -1e9;
      let d = 1e9;
      let e = -1e9;
      for (const px of [V.x0, V.x1])
        for (const pz of [V.z0, V.z1])
          for (const py of [0, 40]) {
            const u = (px - O.x) * X.x + (py - O.y) * X.y + (pz - O.z) * X.z;
            const v = (px - O.x) * Y.x + (py - O.y) * Y.y + (pz - O.z) * Y.z;
            a = Math.min(a, u);
            b = Math.max(b, u);
            d = Math.min(d, v);
            e = Math.max(e, v);
          }
      c.left = a;
      c.right = b;
      c.bottom = d;
      c.top = e;
      c.near = 100;
      c.far = 1300;
    }
    c.matrix.makeBasis(X, Y, Z).setPosition(O);
    c.matrixWorld.copy(c.matrix);
    c.matrixWorldInverse.copy(c.matrix).invert();
    c.updateProjectionMatrix();
    M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    q.m.multiplyMatrices(MEIO, M);
    planos(c);
    this.fila.length = 0;
    for (let i = 0; i < S.L.n; i++) if (S.L.nb[i] && aparece(S.L.C, i * 6)) this.fila.push(i);
    this.i = 0;
  }
  /** Desenha até `tri` triângulos do próximo mapa. Devolve true quando ele ficou pronto e entrou em cena. */
  anda(r, S, tri) {
    const F = this.fila;
    const nb = S.L.nb;
    const de = this.i;
    let k = de;
    let soma = 0;
    while (k < F.length && (k === de || soma + nb[F[k]] / 3 <= tri)) soma += nb[F[k++]] / 3;
    S.F = F;
    S.de = de;
    S.ate = k;
    r.setRenderTarget(this.b.t);
    r.autoClear = false;
    if (de === 0) r.clear(true, true, false);
    r.render(S.cena, this.cam);
    if (k >= F.length) for (const m of matas) m.assombra(r, this.cam, this.b.x, this.b.z, this.larg * 1.5);
    r.setRenderTarget(null);
    r.autoClear = true;
    this.i = k;
    if (k < F.length) return false;
    const q = this.b;
    this.b = this.a;
    this.a = q;
    this.i = -1;
    this.luz.shadow.map = q.t;
    this.luz.shadow.matrix.copy(q.m);
    return true;
  }
}

/** Por qualidade: tamanho dos mapas, meia largura do de perto e quantos triângulos por quadro. */
const JEITO = [
  { perto: 16, larg: 0, longe: 1024, tri: 9e3 },
  { perto: 1024, larg: 46, longe: 1536, tri: 16e3 },
  { perto: 2048, larg: 66, longe: 2048, tri: 24e3 },
];

export class Sombras {
  constructor(r, perto, longe) {
    this.r = r;
    this.cena = new THREE.Scene();
    this.cena.matrixWorldAutoUpdate = false;
    this.L = lotes.find((l) => l.sombra);
    this.J = JEITO[2];
    const m = new THREE.ShaderMaterial({
      vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }',
      side: THREE.BackSide,
      colorWrite: false,
    });
    const L = this.L;
    const g = new THREE.BufferGeometry();
    const o = new THREE.Mesh(g, m);
    g.setAttribute('position', L.o.geometry.attributes.position);
    g.setIndex(L.o.geometry.index); // a mesma malha do cenário, só com a posição
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    this.cena.add(o);
    const inicios = new Int32Array(L.n);
    const quantos = new Int32Array(L.n);
    o.onBeforeRender = () => {
      const n = this.ate - this.de;
      for (let k = 0; k < n; k++) {
        const i = this.F[this.de + k];
        inicios[k] = L.de[i] * g.index.array.BYTES_PER_ELEMENT;
        quantos[k] = L.nb[i];
      }
      g.setDrawRange(n ? L.de[this.F[this.de]] : 0, n ? quantos[0] : 0);
    };
    o.onAfterRender = (r) => {
      if (this.ate - this.de > 1) emFila(r, o, inicios, quantos, 1, this.ate - this.de);
    };
    this.perto = new Mapa(r, perto, this.J.perto);
    this.longe = new Mapa(r, longe, this.J.longe);
  }
  qualidade(q) {
    this.J = JEITO[q];
    this.perto.tamanho(this.J.perto);
    this.longe.tamanho(this.J.longe);
    this.refaz();
  }
  /** O mapa nasce um pouco à frente de quem corre: assim dura mais e refaz menos vezes. */
  _comecaPerto(x, z) {
    const f = this.J.larg / 66;
    x += limita((this.vx ?? 0) * 0.9, -14, 14) * f;
    z += limita((this.vz ?? 0) * 0.9, -14, 14) * f;
    this.perto.comeca(x, z < -75 && x > -208 && x < 208 ? 12 : x > VILA_X1 && x < 520 ? 6 : 2, z, this.J.larg, this);
  }
  /** Faz tudo de uma vez. Só atrás da capa, da cortina ou quando a placa de vídeo perdeu a memória. */
  refaz(x = this.x ?? 0, z = this.z ?? 0) {
    this.x = x;
    this.z = z;
    this.longe.comeca(x, 0, z, 0, this);
    this.longe.anda(this.r, this, 1e9);
    if (this.J.larg) {
      this._comecaPerto(x, z);
      this.perto.anda(this.r, this, 1e9);
    }
  }
  /** Um passinho por quadro. x, z = onde o jogador está. Devolve quantos mapas estão no forno. */
  passo(x, z, vx = 0, vz = 0) {
    this.x = x;
    this.z = z;
    this.vx = vx;
    this.vz = vz;
    const { perto: P, longe: L, J, r } = this;
    if (P.noForno) P.anda(r, this, J.tri);
    else if (L.noForno && !(J.larg && this._venceu(x, z))) L.anda(r, this, J.tri);
    else if (J.larg && this._venceu(x, z)) this._comecaPerto(x, z);
    else if (L.a.sol.distanceToSquared(SOL) > 0.0016 || L.a.lado !== (x > DIVISA ? LESTE : VILA))
      L.comeca(x, 0, z, 0, this);
  }
  /** O mapa de perto venceu? Quem dá um salto (acordar, viajar) refaz na hora. */
  _venceu(x, z) {
    const a = this.perto.a;
    const d = Math.hypot(x - a.x, z - a.z);
    if (d > this.J.larg * 0.6) {
      if (d > 150 && this.longe.a.lado !== (x > DIVISA ? LESTE : VILA)) {
        this.refaz(x, z);
        return false;
      }
      this._comecaPerto(x, z);
      this.perto.anda(this.r, this, 1e9);
      return false;
    }
    return (
      d > 9 + Math.min(7, Math.hypot(this.vx, this.vz) * 0.6) * (this.J.larg / 66) ||
      a.sol.distanceToSquared(SOL) > 0.00005
    );
  }
}
