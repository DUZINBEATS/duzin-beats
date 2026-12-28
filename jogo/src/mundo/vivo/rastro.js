// O que o pneu e o pé levantam: borracha no asfalto, fumaça, poeira, respingo e faísca.
// Uma malha para os riscos e uma para tudo que voa, sempre as mesmas: nada nasce nem morre no meio do jogo.
import * as THREE from 'three';
import { LUZ } from '../../grafico/luz.js';
import { altura, tipoEm, T } from '../mapa/mapa.js';

const { min, max, sin, cos, hypot, abs, random, exp } = Math;
const RISCOS = 640;
const GRAOS = 170;
const D = 9; // D = números guardados por grão: vx vy vz peso arrasto cresce vida dura alfa
const COR_CHAO = {
  [T.TERRA]: [0.42, 0.29, 0.18],
  [T.MORRO]: [0.42, 0.29, 0.18],
  [T.AREIA]: [0.72, 0.6, 0.42],
  [T.GRAMA]: [0.34, 0.31, 0.2],
  [T.MATO]: [0.34, 0.31, 0.2],
  [T.BECO]: [0.4, 0.36, 0.32],
  [T.LOTE]: [0.42, 0.36, 0.28],
};
const roda = () => ({ x: 0, z: 0, a: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, vivo: false });

export class Rastro {
  constructor(cena) {
    // ------------------------------------------------------------- riscos
    this.p = new Float32Array(RISCOS * 12);
    this.c = new Uint8Array(RISCOS * 16);
    const idx = new Uint16Array(RISCOS * 6);
    for (let i = 0; i < RISCOS; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    const g = new THREE.BufferGeometry();
    this.aP = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.BufferAttribute(this.c, 4, true).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aP);
    g.setAttribute('color', this.aC);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.riscos = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -8,
      }),
    );
    this.riscos.frustumCulled = false;
    this.riscos.renderOrder = 1;
    this.riscos.visible = false;
    this.n = 0;
    this.houve = false;
    // ------------------------------------------------------------- grãos
    this.g = new Float32Array(GRAOS * D);
    this.gp = new Float32Array(GRAOS * 3);
    this.gd = new Float32Array(GRAOS * 4);
    this.gc = new Float32Array(GRAOS * 3);
    this.k = 0;
    this.vivos = 0;
    const h = new THREE.BufferGeometry();
    const dyn = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
    this.bP = dyn(this.gp, 3);
    this.bD = dyn(this.gd, 4);
    this.bC = dyn(this.gc, 3);
    h.setAttribute('position', this.bP);
    h.setAttribute('d', this.bD);
    h.setAttribute('cor', this.bC);
    this.escala = { value: 400 };
    this.graos = new THREE.Points(
      h,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { escala: this.escala, noite: LUZ.noite, nevoa: { value: cena.fog.color } },
        vertexShader: `attribute vec4 d; attribute vec3 cor; uniform float escala; varying vec4 vC; varying vec3 vS;
        void main(){ vec4 q = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; float z = max(.1, -q.z); gl_PointSize = d.y > 0. ? clamp(d.x * escala / z, d.w * 1.7, 300.) : 0.; vC = vec4(cor, d.y * smoothstep(.3, 1.7, z)); vS = vec3(d.z, d.w, smoothstep(70., 420., z)); }`,
        // w = 0: fumaça que recebe luz; 1: gota ou faísca, dura e clara
        fragmentShader: `varying vec4 vC; varying vec3 vS; uniform float noite; uniform vec3 nevoa;
        void main(){ vec2 p = gl_PointCoord * 2. - 1.; float s = sin(vS.x), c = cos(vS.x); p = mat2(c, -s, s, c) * p; float r = dot(p, p); if (r > 1. || vC.a < .004) discard;
          float n = .72 + .28 * sin(p.x * 5.1 + vS.x * 7.) * sin(p.y * 4.3 - vS.x * 5.), a = mix((1. - r) * (1. - r) * n, 1. - r * r, vS.y);
          gl_FragColor = vec4(mix(vC.rgb * mix(1., mix(.2, .75, vS.y), noite) * (1.06 - .22 * p.y * (1. - vS.y)), nevoa, vS.z * .7), vC.a * a);
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.graos.frustumCulled = false;
    this.graos.renderOrder = 6;
    this.graos.visible = false;
    cena.add(this.riscos, this.graos);
  }

  /** Solta um grão. cresce = metros por segundo; peso = quanto cai; duro = 1 para gota e faísca. */
  solta(x, y, z, vx, vy, vz, tam, cresce, dura, alfa, r, g, b, { peso = 0, arrasto = 1.6, duro = 0 } = {}) {
    const k = this.k;
    this.k = (k + 1) % GRAOS;
    const o = k * D;
    const G = this.g;
    if (G[o + 6] <= 0) this.vivos++;
    G[o] = vx;
    G[o + 1] = vy;
    G[o + 2] = vz;
    G[o + 3] = peso;
    G[o + 4] = arrasto;
    G[o + 5] = cresce;
    G[o + 6] = G[o + 7] = dura;
    G[o + 8] = alfa;
    this.gp[k * 3] = x;
    this.gp[k * 3 + 1] = y;
    this.gp[k * 3 + 2] = z;
    this.gd[k * 4] = tam;
    this.gd[k * 4 + 1] = 0.001;
    this.gd[k * 4 + 2] = random() * 6.28;
    this.gd[k * 4 + 3] = duro;
    this.gc[k * 3] = r;
    this.gc[k * 3 + 1] = g;
    this.gc[k * 3 + 2] = b;
  }
  /** Poeira da cor do chão que está ali. */
  poeira(x, y, z, vx, vz, f = 1) {
    const c = COR_CHAO[tipoEm(x, z)] ?? [0.5, 0.48, 0.45];
    this.solta(
      x + (random() - 0.5) * 0.2,
      y + 0.12,
      z + (random() - 0.5) * 0.2,
      vx + (random() - 0.5) * 0.8,
      0.5 + random() * 0.7,
      vz + (random() - 0.5) * 0.8,
      0.35 + 0.25 * f,
      1.5 + f,
      0.7 + random() * 0.6,
      0.3 + 0.16 * f,
      c[0],
      c[1],
      c[2],
    );
  }
  /** Respingo da cor da água dali: limpa no mar e na lagoa, barrenta na enchente. */
  gotas(x, y, z, n, f, vx = 0, vz = 0) {
    const barro = z < 40 && z > -76 && x < 60;
    const r = barro ? 0.55 : 0.84;
    const g = barro ? 0.48 : 0.93;
    const b = barro ? 0.37 : 0.94;
    for (let i = 0; i < n * 2; i++) {
      const a = random() * 6.28;
      const v = (0.4 + random()) * f;
      this.solta(
        x + cos(a) * 0.12,
        y,
        z + sin(a) * 0.12,
        vx + cos(a) * v,
        (0.7 + random() * 1.1) * f,
        vz + sin(a) * v,
        0.016 + random() * random() * 0.045,
        0.02,
        0.35 + random() * 0.3,
        0.6,
        r,
        g,
        b,
        { peso: 9.8, arrasto: 0.3, duro: 1 },
      );
    }
    this.solta(x, y + 0.05, z, vx * 0.5, 0.75 * f, vz * 0.5, 0.18 + 0.14 * f, 0.9 + f * 0.5, 0.42, 0.13, r, g, b, {
      peso: 4,
    });
  }
  faiscas(x, y, z, n, vx = 0, vz = 0) {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.28;
      const v = 1 + random() * 3;
      this.solta(
        x,
        y,
        z,
        vx * 0.5 + cos(a) * v,
        0.5 + random() * 2.4,
        vz * 0.5 + sin(a) * v,
        0.012 + random() * random() * 0.022,
        0,
        0.14 + random() * 0.28,
        1,
        1,
        0.78,
        0.36,
        { peso: 9.8, arrasto: 0.4, duro: 1 },
      );
    }
  }

  /** Um pedaço de risco entre o último ponto desta roda e agora. */
  _risca(q, x, z, nx, nz, meia, f) {
    if (f < 0.04) {
      q.vivo = false;
      return;
    }
    if (q.vivo && hypot(x - q.x, z - q.z) < 0.22) return;
    const ax = x + nx * meia;
    const az = z + nz * meia;
    const bx = x - nx * meia;
    const bz = z - nz * meia;
    const ay = altura(ax, az) + 0.012;
    const by = altura(bx, bz) + 0.012;
    const a = min(1, f) * 165;
    if (q.vivo && hypot(x - q.x, z - q.z) < 2.5) {
      const i = this.n;
      const o = i * 12;
      const p = this.p;
      this.n = (i + 1) % RISCOS;
      p[o] = q.ax;
      p[o + 1] = q.ay;
      p[o + 2] = q.az;
      p[o + 3] = q.bx;
      p[o + 4] = q.by;
      p[o + 5] = q.bz;
      p[o + 6] = ax;
      p[o + 7] = ay;
      p[o + 8] = az;
      p[o + 9] = bx;
      p[o + 10] = by;
      p[o + 11] = bz;
      for (let k = 0; k < 4; k++) {
        this.c[i * 16 + k * 4] = this.c[i * 16 + k * 4 + 1] = this.c[i * 16 + k * 4 + 2] = 9;
        this.c[i * 16 + k * 4 + 3] = k < 2 ? q.a : a;
      }
      this.riscos.visible = true;
      this.aP.addUpdateRange(o, 12);
      this.aP.needsUpdate = true;
      this.aC.addUpdateRange(i * 16, 16);
      this.aC.needsUpdate = true;
    }
    q.a = q.vivo ? a : 0;
    q.x = x;
    q.z = z;
    q.ax = ax;
    q.ay = ay;
    q.az = az;
    q.bx = bx;
    q.by = by;
    q.bz = bz;
    q.vivo = true;
  }
  /** Barco: a água abre dos dois lados do casco; no jet, a turbina ainda joga um esguicho para trás. */
  _barco(v, dt) {
    const av = abs(v.v);
    if (v.noAr || av < 1.8) return;
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const k = min(1, av / 14);
    const L = v.jet ? 0.55 : 1.1;
    const W = v.jet ? 0.52 : 1.05;
    const vira = v.dir * k;
    for (const l of [1, -1]) {
      // quem vira joga mais água para fora da curva
      const f = max(0, k * (1 + l * vira * 1.3));
      if (random() < dt * (10 + 34 * f)) {
        const p = L - random() * L * 1.6;
        this.solta(
          v.x + s * p + c * l * W,
          v.y + 0.1,
          v.z + c * p - s * l * W,
          v.vx * 0.42 + c * l * (0.8 + 2.6 * f),
          0.7 + random() * (0.7 + 1.5 * f),
          v.vz * 0.42 - s * l * (0.8 + 2.6 * f),
          0.1 + 0.14 * f,
          0.9 + f,
          0.45 + random() * 0.4,
          0.16 + 0.2 * f,
          0.92,
          0.97,
          0.98,
          { peso: 5.5 },
        );
      }
      if (random() < dt * 40 * f) {
        const p = L - random() * L * 1.4;
        this.solta(
          v.x + s * p + c * l * W,
          v.y + 0.08,
          v.z + c * p - s * l * W,
          v.vx * 0.6 + c * l * (1 + 3 * f * random()),
          1 + random() * 2.2 * (0.5 + f),
          v.vz * 0.6 - s * l * (1 + 3 * f * random()),
          0.018 + random() * 0.04,
          0.02,
          0.5 + random() * 0.4,
          0.7,
          0.88,
          0.95,
          0.96,
          { peso: 9.8, arrasto: 0.3, duro: 1 },
        );
      }
    }
    if (v.jet && v.gas > 0.25 && random() < dt * 34 * v.gas)
      this.solta(
        v.x - s * 1.55,
        v.y + 0.02,
        v.z - c * 1.55,
        v.vx * 0.55 - s * 2.4 + (random() - 0.5) * 0.7,
        1.6 + random() * 2.2 * v.gas,
        v.vz * 0.55 - c * 2.4 + (random() - 0.5) * 0.7,
        0.13,
        1.1,
        0.55 + random() * 0.35,
        0.3,
        0.94,
        0.98,
        0.99,
        { peso: 7 },
      );
  }
  /** Olha um veículo por passo: risca, solta fumaça, levanta poeira ou água. */
  veiculo(v, dt) {
    if (v.barco) return this._barco(v, dt);
    // ferro no asfalto: paralama raspando no grau, ou a moto deitada escorregando
    if (v.motorizado && v.molhada < 0.04 && !v.noAr) {
      if (v.raspa && random() < dt * 60)
        this.faiscas(
          v.x - sin(v.yaw) * (v.p.entreEixos * 0.5 + 0.34),
          v.y + 0.05,
          v.z - cos(v.yaw) * (v.p.entreEixos * 0.5 + 0.34),
          2,
          v.vx * 0.8,
          v.vz * 0.8,
        );
      else if (v.tombada && v.rapidez > 2.5 && random() < dt * 9 * v.rapidez)
        this.faiscas(v.x + (random() - 0.5) * 0.8, v.y + 0.05, v.z + (random() - 0.5) * 0.8, 2, v.vx, v.vz);
    }
    const R = (v._rodas ??= [roda(), roda(), roda(), roda()]);
    const av = abs(v.v);
    const rF = v.rF ?? 0;
    const rT = v.rT ?? 0;
    if (v.noAr || (av < 0.6 && rT < 0.1)) {
      for (const q of R) q.vivo = false;
      if (v.noAr) return;
    }
    const carro = v.tipo === 'carro';
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const e = v.p.entreEixos / 2;
    const t = carro ? v.p.bitola : 0;
    const meia = carro ? 0.085 : v.bike ? 0.02 : 0.045;
    const duro = (v.solo?.[0] ?? 0) < 0.1;
    const seco = v.molhada < 0.04;
    for (let i = 0; i < 4; i++) {
      if (!carro && i & 1) continue;
      const f = i < 2 ? e : -e;
      const l = (i & 1 ? -1 : 1) * t;
      const x = v.x + s * f + c * l;
      const z = v.z + c * f - s * l;
      const r = i < 2 ? rF : rT;
      this._risca(R[i], x, z, c, -s, meia, duro && seco ? r * 3 : 0);
      if (duro && seco && r > 0.13 && !v.bike && random() < dt * (v.queima ? 24 : 20 + r * 70))
        this.solta(
          x + (random() - 0.5) * 0.3,
          v.y + 0.14,
          z + (random() - 0.5) * 0.3,
          v.vx * (0.15 + random() * 0.2) + (random() - 0.5) * 1.6,
          0.4 + random() * 0.7,
          v.vz * (0.15 + random() * 0.2) + (random() - 0.5) * 1.6,
          0.25 + random() * 0.3,
          1.5 + random() * 1.6 + r * 2,
          0.6 + random() * 0.7,
          v.queima ? 0.15 : min(0.36, 0.08 + r * 0.5),
          0.8,
          0.8,
          0.82,
        );
      else if (!duro && seco && av > 3 && i > 1 && random() < dt * min(20, av * 1.3 + r * 40))
        this.poeira(x, v.y, z, v.vx * 0.25, v.vz * 0.25, min(1.6, av / 11 + r));
      else if (!seco && av > 2.4 && random() < dt * min(20, av * 1.8))
        this.gotas(
          x,
          v.y + min(0.3, v.molhada),
          z,
          2,
          min(2.4, 0.7 + av * 0.13),
          v.vx * 0.35 + c * (l || random() - 0.5) * 1.6,
          v.vz * 0.35 - s * (l || random() - 0.5) * 1.6,
        );
    }
  }
  passo(dt) {
    if (!this.vivos) return;
    const G = this.g;
    const P = this.gp;
    const Q = this.gd;
    let n = 0;
    for (let k = 0; k < GRAOS; k++) {
      const o = k * D;
      if (G[o + 6] <= 0) continue;
      G[o + 6] -= dt;
      const u = G[o + 6] / G[o + 7];
      if (u <= 0) {
        G[o + 6] = 0;
        Q[k * 4 + 1] = 0;
        continue;
      }
      n++;
      const a = exp(-G[o + 4] * dt);
      G[o] *= a;
      G[o + 2] *= a;
      G[o + 1] = G[o + 1] * a - G[o + 3] * dt;
      P[k * 3] += G[o] * dt;
      P[k * 3 + 1] += G[o + 1] * dt;
      P[k * 3 + 2] += G[o + 2] * dt;
      Q[k * 4] += G[o + 5] * dt;
      Q[k * 4 + 1] = G[o + 8] * min(1, u * 1.5) * min(1, (1 - u) * 9 + 0.15 + Q[k * 4 + 3]);
      if (!Q[k * 4 + 3]) Q[k * 4 + 2] += dt * 0.35;
    }
    this.vivos = n;
  }
  /** Antes de desenhar: manda só o que mudou. */
  manda(cam, alturaPx) {
    const v = this.vivos > 0;
    if (v || this.graos.visible) {
      this.bP.needsUpdate = this.bD.needsUpdate = this.bC.needsUpdate = true;
    }
    this.graos.visible = v;
    this.escala.value = alturaPx * 0.5 * cam.projectionMatrix.elements[5];
  }
}
