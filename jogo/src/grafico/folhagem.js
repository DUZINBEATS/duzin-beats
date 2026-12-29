// Planta de verdade, barata: de perto, recortes de foto em volta do tronco; de longe, um cartaz tirado do próprio modelo.
// A luz é calculada por vértice (sol com sombra, céu, poste, farol): quem pinta o pixel só lê a foto.
import * as THREE from 'three';
import { LUZ, SOL } from './luz.js';
import { SERRA, planos, aparece } from './lote.js';
import { escapa } from './horizonte.js';
import { folha } from './folha.js';
import { pixels } from '../nucleo/acervo.js';

const N = 1024;
/** Todas as matas da cena (uma só, hoje). As sombras e o ambiente procuram aqui. */
export const matas = [];

// ---------------------------------------------------------------- a folha de recortes
/** Cor em cima, recorte embaixo (ferramentas/cenario/folhas.py): vira uma imagem só, com transparência. */
async function lePlantas() {
  const { data: p } = await pixels('plantas');
  const d = new Uint8Array(N * N * 4);
  const o = d.length;
  for (let i = 0; i < o; i += 4) {
    d[i] = p[i];
    d[i + 1] = p[i + 1];
    d[i + 2] = p[i + 2];
    d[i + 3] = p[o + i];
  }
  return d;
}

const U = {
  plantas: { value: null },
  cartazes: { value: null },
  t: { value: 0 },
  solCor: { value: new THREE.Color() },
  ceuCor: { value: new THREE.Color() },
  chaoCor: { value: new THREE.Color() },
  mapaPerto: { value: null },
  mapaLonge: { value: null },
  mPerto: { value: new THREE.Matrix4() },
  mLonge: { value: new THREE.Matrix4() },
  sombraF: { value: 1 },
  nevoaCor: { value: new THREE.Color() },
  nevoa: { value: new THREE.Vector2(100, 400) },
  celas: { value: [] }, // de cada cartaz: canto e tamanho na folha
  tamanhos: { value: [] }, // largura, altura, raio da copa e distância em que troca
};
export async function leFolhagem() {
  const t = folha(new THREE.DataTexture(await lePlantas(), N, N), lePlantas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  U.plantas.value = t;
}

// ---------------------------------------------------------------- modelo
/** Um pé de planta: vértices com cor na folha de recortes, sombra própria, quanto pega a tinta e quanto balança. */
export class Modelo {
  constructor() {
    this.P = [];
    this.N = [];
    this.U = [];
    this.E = [];
    this.I = [];
  }
  get n() {
    return this.P.length / 3;
  }
  v([x, y, z], [a, b, c], u, v, ao = 1, tinge = 0, mexe = 0) {
    const l = Math.hypot(a, b, c) || 1;
    this.P.push(x, y, z);
    this.N.push((a / l) * 127, (b / l) * 127, (c / l) * 127, 0);
    this.U.push((u / N) * 65535, (v / N) * 65535);
    this.E.push(ao * 255, tinge * 255, mexe * 255, 0);
    return this.n - 1;
  }
  quadro(a, b, c, d) {
    this.I.push(a, b, c, a, c, d);
  }
  /** Recorte plano: c = centro, u e v = meios-lados, cela [x, y, w, h] da folha. normal(p) dá a normal de cada canto. */
  carta(c, u, v, [x, y, w, h], normal, ao, tinge, mexe) {
    const i = [-1, 1, 1, -1].map((s, k) => {
      const t = k < 2 ? -1 : 1;
      const p = [0, 1, 2].map((e) => c[e] + u[e] * s + v[e] * t);
      return this.v(
        p,
        normal(p),
        x + (s > 0 ? w : 0),
        y + (t > 0 ? 0 : h),
        typeof ao === 'function' ? ao(p) : ao,
        tinge,
        mexe,
      );
    });
    this.quadro(...i);
  }
  /** Tronco ou galho: pontos com raio, pele esticada ao longo. */
  tubo(pts, lados, [x, y, w, h], { ao = () => 1, de = 1, ate = 0, tinge = 0, mexe = () => 0 } = {}) {
    let antes = -1;
    const n = pts.length - 1;
    pts.forEach(([px, py, pz, r], i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n, i + 1)];
      const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...D);
      const d = D.map((q) => q / l);
      // dois eixos atravessados ao galho
      let e = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
      const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
      const m = Math.hypot(...f);
      f.forEach((_, k) => (f[k] /= m));
      e = [f[1] * d[2] - f[2] * d[1], f[2] * d[0] - f[0] * d[2], f[0] * d[1] - f[1] * d[0]];
      const base = this.n;
      const v = y + h * (de + (ate - de) * (i / n));
      for (let k = 0; k <= lados; k++) {
        const g = (k / lados) * Math.PI * 2;
        const s = Math.sin(g);
        const c = Math.cos(g);
        const q = [f[0] * c + e[0] * s, f[1] * c + e[1] * s, f[2] * c + e[2] * s];
        const p = [px + q[0] * r, py + q[1] * r, pz + q[2] * r];
        this.v(p, q, x + 1 + (w - 2) * (k / lados), Math.min(y + h - 1, Math.max(y + 1, v)), ao(p), tinge, mexe(p));
      }
      if (antes >= 0) for (let k = 0; k < lados; k++) this.quadro(antes + k, antes + k + 1, base + k + 1, base + k);
      antes = base;
    });
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.N, Math.round), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(Uint16Array.from(this.U, Math.round), 2, true));
    g.setAttribute(
      'extra',
      new THREE.BufferAttribute(
        Uint8Array.from(this.E, (q) => Math.min(255, Math.max(0, q))),
        4,
        true,
      ),
    );
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.I), 1));
    return g;
  }
}

// ---------------------------------------------------------------- luz por vértice
const LUZ_V = `
  uniform sampler2D mapaLuz, mapaAlt; uniform vec4 mapaEsc, farolP[4]; uniform vec3 farolD[4], brilho, solDir, solCor, ceuCor, chaoCor, nevoaCor;
  uniform highp sampler2DShadow mapaPerto, mapaLonge; uniform mat4 mPerto, mLonge; uniform float noite, sombraF, t; uniform vec2 nevoa;
  varying vec2 vUv; varying vec3 vLuz, vFundo; varying vec4 vNevoa; varying float vCorte;
  float noSol(vec3 p) { // um palpite por vértice, com o ponto empurrado para fora da própria copa
    vec3 a = (mPerto*vec4(p, 1.)).xyz; vec2 e = abs(a.xy - .5);
    if (max(e.x, e.y) < .49 && a.z < 1.) return textureLod(mapaPerto, vec3(a.xy, a.z - .002), 0.);
    a = (mLonge*vec4(p, 1.)).xyz; e = abs(a.xy - .5);
    return max(e.x, e.y) < .5 ? textureLod(mapaLonge, vec3(a.xy, a.z - .002), 0.) : 1.;
  }
  // w = lugar · n = normal da copa · ao = quanto o próprio pé tapa · folga = raio da copa · passa = quanto a folha deixa atravessar
  void acende(vec3 w, vec3 n, float ao, float folga, float passa, vec3 tinta) {
    vec2 m = w.xz*mapaEsc.xy + mapaEsc.zw; vec4 ml = textureLod(mapaLuz, m, 0.); float alt = w.y - (textureLod(mapaAlt, m, 0.).r*40. - 6.);
    vec3 V = w - cameraPosition; float d = length(V); V /= d;
    float s = mix(1., noSol(w + solDir*folga), sombraF), k = dot(n, solDir);
    vec3 luz = solCor*s*(ao*.35 + .65*ao*ao)*(max(k, 0.)*.8 + .2*max(k + .6, 0.)/1.6);
    luz += mix(chaoCor, ceuCor, n.y*.5 + .5)*mix(1., ml.a, clamp(1.12 - alt*.17, 0., 1.))*ao;
    if (noite > .01) {
      vec3 lz = ml.rgb*ml.rgb*5.2*clamp(1.4 - alt*.13, 0., 1.)*(.78 - .22*n.y);
      for (int i = 0; i < 4; i++) if (farolP[i].w > .01) { vec3 q = w - farolP[i].xyz; float l = length(q); lz += vec3(1.,.93,.78)*farolP[i].w*pow(smoothstep(.62, .985, dot(q/l, farolD[i])), 1.7)*smoothstep(48., 5., l)*smoothstep(.2, 4.5, l)*2.9; }
      luz += lz*noite*ao;
    }
    vLuz = luz*tinta*RECIPROCAL_PI; // contra o sol a folha acende por dentro
    vFundo = solCor*tinta*(s*ao*passa*(.30*max(-k, 0.) + .55*pow(max(dot(V, solDir), 0.), 4.))*RECIPROCAL_PI);
    vNevoa = vec4(nevoaCor + brilho*pow(max(dot(V, solDir), 0.), 7.), smoothstep(nevoa.x, nevoa.y, -(viewMatrix*vec4(w, 1.)).z));
  }`;
/** Recorte com beirada lisa: o antisserrilhado da placa cuida do meio-tom. */
const RECORTE = `
  float recorta(float a, vec2 uv, float corte, float lado) {
    vec2 x = dFdx(uv)*lado, y = dFdy(uv)*lado; a *= 1. + max(0., .5*log2(max(dot(x, x), dot(y, y))))*.22; // de longe a média apaga a folha: devolve
    a = (a - corte)/max(fwidth(a), .001) + .5; if (a < .12) discard; return min(a, 1.);
  }`;
const PINTA = `
    k = mix(k, vNevoa.rgb, vNevoa.a); gl_FragColor = vec4(k, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;

const VENTO = `
  vec3 sopra(vec3 w, vec3 p, float mexe, float fase) { // o pé inteiro cede e volta; a folha treme em cima disso
    float f = t*1.15 + fase + w.x*.06 + w.z*.05, r = sin(f) + .45*sin(f*2.3 + 1.7);
    return vec3(.9, -.12, .5)*(r*mexe*.055) + vec3(sin(t*4.1 + p.y*3.1 + fase), cos(t*3.7 + p.x*4.3), sin(t*4.6 + p.z*3.7))*(mexe*.016);
  }`;

function material(op) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    alphaToCoverage: true, // a transparência só escolhe quantas amostras do pixel pintar: a tela continua opaca
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    ...op,
  });
}
const uniforms = {
  ...U,
  ...Object.fromEntries(
    ['mapaLuz', 'mapaAlt', 'mapaEsc', 'noite', 'solDir', 'brilho', 'farolP', 'farolD'].map((n) => [n, LUZ[n]]),
  ),
};

/** De perto. a = lugar e tamanho · b = giro, claridade, matiz e variedade. */
const materialPerto = (n) =>
  material({
    uniforms,
    vertexShader: `
      #include <common>
      ${LUZ_V} ${VENTO}
      attribute vec4 extra, a, b; uniform vec4 tamanhos[${n}]; uniform vec3 tintas[${n}];
      void main() {
        float s = sin(b.x), c = cos(b.x); vec3 p = position*a.w; p = vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s); vec3 n = vec3(normal.x*c + normal.z*s, normal.y, normal.z*c - normal.x*s);
        int k = int(b.w + .5); vec4 g = tamanhos[k]; vec3 w = a.xyz + p; w += sopra(a.xyz, position, extra.z*a.w, b.x*7.);
        vUv = uv; vec3 tinta = mix(vec3(1.), tintas[k], extra.y)*b.y; tinta.rb *= mix(vec2(1.), vec2(1. + b.z, 1. - b.z*.6), step(.01, extra.z));
        acende(w, normalize(n), extra.x, g.z*a.w, step(.02, extra.z), tinta);
        float d = distance(cameraPosition.xz, a.xz); vCorte = mix(.5, 1.06, smoothstep(g.w - 6., g.w, d));
        gl_Position = projectionMatrix*(viewMatrix*vec4(w, 1.));
      }`,
    fragmentShader: `
      uniform sampler2D plantas; varying vec2 vUv; varying vec3 vLuz, vFundo; varying vec4 vNevoa; varying float vCorte;
      #include <common>
      ${RECORTE}
      void main() {
        vec4 f = texture2D(plantas, vUv); float a = recorta(f.a, vUv, vCorte, ${N}.);
        vec3 k = f.rgb*vLuz + f.rgb*vec3(1.35, 1.2, .5)*vFundo;
        ${PINTA}
      }`,
  });
/** De longe: um retângulo em pé, sempre de frente para quem olha (ou para o sol, quando é sombra). */
const CARTAZ_V = (n) => `
  attribute vec4 a, b; uniform vec4 celas[${n}], tamanhos[${n}];
  vec3 cartaz(vec2 frente, out vec2 uvs, out vec3 lado) {
    int k = int(b.w + .5); vec4 q = celas[k]; vec2 f = normalize(frente); lado = vec3(f.y, 0., -f.x);
    float vira = fract(b.x*3.7) > .5 ? -1. : 1.; uvs = q.xy + vec2(position.x*vira + .5, position.y)*q.zw;
    return a.xyz + (lado*position.x*tamanhos[k].x + vec3(0., position.y*tamanhos[k].y, 0.))*a.w;
  }`;
const materialLonge = (n) =>
  material({
    uniforms,
    vertexShader: `
      #include <common>
      ${LUZ_V} ${CARTAZ_V(n)}
      uniform vec3 tintas[${n}];
      void main() {
        vec2 f = cameraPosition.xz - a.xz; vec3 lado; vec3 w = cartaz(f, vUv, lado); int k = int(b.w + .5); vec4 g = tamanhos[k]; float d = length(f);
        w.x += sin(t*1.15 + b.x*7. + a.x*.06 + a.z*.05)*position.y*position.y*.05*a.w;
        vec3 n = normalize(lado*position.x*1.5 + vec3(0., position.y*1.5 - .35, 0.) + vec3(f.x, 0., f.y)/d*.62);
        acende(w, n, .62 + .38*position.y, g.z*a.w, .8, vec3(b.y*(1. + b.z), b.y, b.y*(1. - b.z*.6)));
        vCorte = mix(1.06, .5, smoothstep(g.w - 6., g.w, d)); gl_Position = projectionMatrix*(viewMatrix*vec4(w, 1.));
      }`,
    fragmentShader: `
      uniform sampler2D cartazes; varying vec2 vUv; varying vec3 vLuz, vFundo; varying vec4 vNevoa; varying float vCorte;
      #include <common>
      ${RECORTE}
      void main() {
        vec4 f = texture2D(cartazes, vUv); float a = recorta(f.a, vUv, vCorte, ${N}.); vec3 c = f.rgb/max(f.a, .05); c *= c;
        vec3 k = c*vLuz + c*vec3(1.35, 1.2, .5)*vFundo;
        ${PINTA}
      }`,
  });
const materialSombra = (n) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    colorWrite: false,
    uniforms,
    vertexShader: `${CARTAZ_V(n)}
      uniform vec3 solDir; varying vec2 vUv;
      void main() { vec3 lado; vec3 w = cartaz(solDir.xz, vUv, lado); gl_Position = projectionMatrix*(viewMatrix*vec4(w, 1.)); }`,
    fragmentShader:
      'uniform sampler2D cartazes; varying vec2 vUv; void main() { if (texture2D(cartazes, vUv).a < .42) discard; gl_FragColor = vec4(1.); }',
  });
/** Tira o retrato do modelo: cor já multiplicada pela sombra própria, em raiz para caber em 8 bits. */
const materialRetrato = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { plantas: U.plantas, tinta: { value: new THREE.Color() } },
    vertexShader: `
      attribute vec4 extra; varying vec2 vUv; varying vec3 vCor; uniform vec3 tinta;
      void main() {
        vUv = uv; float ao = extra.x*.55 + .45*extra.x*extra.x; vCor = mix(vec3(1.), tinta, extra.y)*ao*(.8 + .3*normal.y + .12*normal.z);
        gl_Position = projectionMatrix*(modelViewMatrix*vec4(position, 1.));
      }`,
    fragmentShader:
      'uniform sampler2D plantas; varying vec2 vUv; varying vec3 vCor; void main() { vec4 f = texture2D(plantas, vUv); if (f.a < .5) discard; gl_FragColor = vec4(sqrt(f.rgb*vCor), 1.); }',
  });

// ---------------------------------------------------------------- a mata
const CELA = 256;
const COLUNAS = 4;
const MUDA = 1.2; // só refaz a escolha quando a câmera anda isto
/** Buffer por pé que muda de tamanho sem criar lixo. */
class Pes {
  constructor(max) {
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.max = max;
    this.n = 0;
    this.quem = new Uint16Array(max); // os que podem aparecer daqui e os que estão na placa
    this.nq = 0;
    this.na = new Uint16Array(max);
  }
  /** Dos que estão por perto, manda só os que a câmera vê. R, H = largura e altura do pé de tamanho 1. */
  mira(M, g, R, H) {
    const { quem, na, max } = this;
    let n = 0;
    let mudou = false;
    for (let k = 0; k < this.nq; k++) {
      const i = quem[k];
      const o = i * 4;
      const s = M.A[o + 3];
      const r = R * s;
      CX[0] = M.A[o] - r;
      CX[1] = M.A[o + 1] - 0.2;
      CX[2] = M.A[o + 2] - r;
      CX[3] = M.A[o] + r;
      CX[4] = M.A[o + 1] + H * s;
      CX[5] = M.A[o + 2] + r;
      if (n >= max || !aparece(CX, 0) || !escapa(CX, 0)) continue;
      if (na[n] !== i) mudou = true;
      na[n++] = i;
    }
    if (!mudou && n === this.n) return;
    this.n = 0;
    for (let k = 0; k < n; k++) this.poe(M, na[k]);
    this.manda(g);
  }
  poe(M, i) {
    if (this.n >= this.max) return;
    const o = this.n++ * 4;
    this.a.array.set(M.A.subarray(i * 4, i * 4 + 4), o);
    this.b.array.set(M.B.subarray(i * 4, i * 4 + 4), o);
  }
  manda(g) {
    g.instanceCount = this.n;
    if (!this.n) return;
    for (const q of [this.a, this.b]) {
      q.clearUpdateRanges();
      q.addUpdateRange(0, this.n * 4);
      q.needsUpdate = true;
    }
  }
}

const CX = new Float32Array(6);
export class Folhagem {
  /**
   * V = variedades { modelo, tinta, perto: fração de `miudo` em que vira cartaz, some: até onde existe (em `miudo`; 0 = até o fim da vista), raio, max }
   * L = pés [variedade, x, y, z, tamanho, giro, claridade, matiz]
   */
  constructor(cena, V, L) {
    const nv = V.length;
    const n = L.length;
    this.V = V;
    this.n = n;
    this.A = new Float32Array(n * 4);
    this.B = new Float32Array(n * 4);
    this.qual = new Uint8Array(n);
    this.lado = new Uint8Array(n);
    this.x = this.z = 1e9;
    this.p2 = new Float32Array(nv);
    this.i2 = new Float32Array(nv);
    this.s2 = new Float32Array(nv);
    L.forEach(([v, x, y, z, s, g = 0, claro = 1, matiz = 0], i) => {
      this.A.set([x, y, z, s], i * 4);
      this.B.set([g, claro, matiz, v], i * 4);
      this.qual[i] = v;
      this.lado[i] = (x < SERRA.x1 - 12 ? 1 : 0) | (x > SERRA.x0 + 8 ? 2 : 0);
    });
    // um cartaz por variedade que aparece de longe
    const C = V.filter((v) => v.some !== v.perto);
    const alto = Math.ceil(C.length / COLUNAS) * CELA;
    this.folhaL = COLUNAS * CELA;
    this.folhaA = alto;
    U.celas.value = V.map(() => new THREE.Vector4());
    U.tamanhos.value = V.map(() => new THREE.Vector4());
    uniforms.tintas = { value: V.map((v) => new THREE.Color(...(v.tinta ?? [1, 1, 1]))) };
    uniforms.celas = U.celas;
    uniforms.tamanhos = U.tamanhos;
    const mp = materialPerto(nv);
    this.perto = V.map((v, k) => {
      const g = new THREE.InstancedBufferGeometry();
      const base = v.modelo.g ?? (v.modelo.g = v.modelo.geo());
      for (const q of ['position', 'normal', 'uv', 'extra']) g.setAttribute(q, base.attributes[q]);
      g.setIndex(base.index);
      const pes = new Pes(v.max ?? 48);
      g.setAttribute('a', pes.a);
      g.setAttribute('b', pes.b);
      g.instanceCount = 0;
      const o = new THREE.Mesh(g, mp);
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      o.renderOrder = 0.3;
      cena.add(o);
      // largura e altura do retrato
      const P = v.modelo.P;
      let R = 0;
      let H = 0;
      for (let i = 0; i < P.length; i += 3) {
        R = Math.max(R, Math.abs(P[i]));
        H = Math.max(H, P[i + 1]);
      }
      U.tamanhos.value[k].set(R * 2.04, H * 1.02, v.raio, 0);
      const c = C.indexOf(v);
      if (c >= 0) {
        const e = 1.5; // folga em px para a vizinha não vazar
        U.celas.value[k].set(
          ((c % COLUNAS) * CELA + e) / this.folhaL,
          (Math.floor(c / COLUNAS) * CELA + e) / alto,
          (CELA - 2 * e) / this.folhaL,
          (CELA - 2 * e) / alto,
        );
      }
      return { o, g, pes, c };
    });
    const quadro = new THREE.BufferGeometry();
    quadro.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3),
    );
    quadro.setIndex([0, 1, 2, 0, 2, 3]);
    const faz = (m, max) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', quadro.attributes.position);
      g.setIndex(quadro.index);
      const pes = new Pes(max);
      g.setAttribute('a', pes.a);
      g.setAttribute('b', pes.b);
      g.instanceCount = 0;
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      return { o, g, pes };
    };
    this.longe = faz(materialLonge(nv), n);
    this.longe.o.renderOrder = 0.32;
    cena.add(this.longe.o);
    this.sombra = faz(materialSombra(nv), n);
    this.cenaS = new THREE.Scene();
    this.cenaS.matrixWorldAutoUpdate = false;
    this.cenaS.add(this.sombra.o);
    matas.push(this);
  }
  /** Fotografa cada variedade de frente. De novo quando a placa de vídeo perde a memória. */
  retrata(r) {
    this.alvo ??= new THREE.WebGLRenderTarget(this.folhaL, this.folhaA, {
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const c = new THREE.Scene();
    const m = (this.mRetrato ??= materialRetrato());
    const cam = new THREE.OrthographicCamera();
    const cor = r.getClearColor(new THREE.Color()).clone();
    const alfa = r.getClearAlpha();
    const auto = r.autoClear;
    r.setRenderTarget(this.alvo);
    r.setClearColor('#000000', 0);
    r.clear(true, true, false);
    r.autoClear = false;
    this.V.forEach((v, k) => {
      const { c: i, g } = this.perto[k];
      if (i < 0) return;
      const t = U.tamanhos.value[k];
      const q = U.celas.value[k];
      cam.left = -t.x / 2;
      cam.right = t.x / 2;
      cam.bottom = 0;
      cam.top = t.y;
      cam.near = 0.1;
      cam.far = 60;
      cam.position.set(0, 0, 30);
      cam.updateProjectionMatrix();
      const b = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'uv', 'extra']) b.setAttribute(n, g.attributes[n]);
      b.setIndex(g.index);
      const o = new THREE.Mesh(b, m);
      o.frustumCulled = false;
      m.uniforms.tinta.value.setRGB(...(v.tinta ?? [1, 1, 1]));
      m.uniformsNeedUpdate = true;
      c.add(o);
      this.alvo.viewport.set(q.x * this.folhaL, q.y * this.folhaA, q.z * this.folhaL, q.w * this.folhaA);
      r.setRenderTarget(this.alvo);
      r.render(c, cam);
      c.remove(o);
    });
    this.alvo.viewport.set(0, 0, this.folhaL, this.folhaA);
    r.setRenderTarget(null);
    r.setClearColor(cor, alfa);
    r.autoClear = auto;
    U.cartazes.value = this.alvo.texture;
  }
  /** Quem é planta, quem é cartaz e quem nem aparece, para a câmera em (x, z). */
  escolhe(x, z, miudo, vista) {
    if (Math.abs(x - this.x) + Math.abs(z - this.z) < MUDA && this.m === miudo) return;
    this.x = x;
    this.z = z;
    this.m = miudo;
    const { V, A, qual, p2, i2, s2, perto, longe } = this;
    V.forEach((v, k) => {
      const p = v.perto * miudo;
      U.tamanhos.value[k].w = p;
      p2[k] = (p + MUDA) ** 2;
      i2[k] = perto[k].c < 0 ? 1e12 : (p - 6 - MUDA) ** 2;
      s2[k] = (v.some ? v.some * miudo : vista) ** 2;
      perto[k].pes.nq = 0;
    });
    longe.pes.n = 0;
    const lado = (x < SERRA.x1 ? 1 : 0) | (x > SERRA.x0 ? 2 : 0);
    for (let i = 0, o = 0; i < this.n; i++, o += 4) {
      if (!(this.lado[i] & lado)) continue;
      const a = A[o] - x;
      const b = A[o + 2] - z;
      const d = a * a + b * b;
      const k = qual[i];
      const q = perto[k].pes;
      if (d < p2[k] && q.nq < q.max) q.quem[q.nq++] = i;
      if (d > i2[k] && d < s2[k]) longe.pes.poe(this, i);
    }
    longe.pes.manda(longe.g);
  }
  passo(t, cam, luzes, nevoa, Q) {
    U.t.value = t % 6283;
    U.solCor.value.copy(luzes.perto.color).multiplyScalar(luzes.perto.intensity);
    U.ceuCor.value.copy(luzes.hemi.color).multiplyScalar(luzes.hemi.intensity);
    U.chaoCor.value.copy(luzes.hemi.groundColor).multiplyScalar(luzes.hemi.intensity);
    const a = luzes.perto.shadow;
    const b = luzes.longe.shadow;
    U.mapaPerto.value = a.map.depthTexture;
    U.mapaLonge.value = b.map.depthTexture;
    U.mPerto.value = a.matrix;
    U.mLonge.value = b.matrix;
    U.sombraF.value = a.intensity;
    U.nevoaCor.value.copy(nevoa.color);
    U.nevoa.value.set(nevoa.near, nevoa.far);
    this.escolhe(cam.position.x, cam.position.z, Q?.miudo ?? 92, Q?.vista ?? 470);
    planos(cam);
    this.perto.forEach((p, k) => {
      const t = U.tamanhos.value[k];
      p.pes.mira(this, p.g, t.x * 0.55, t.y * 1.1);
    });
  }
  /** Desenha no mapa de sombra aberto. raio = 0: tudo deste lado da serra que tenha tamanho para fazer sombra de longe. */
  assombra(r, cam, x, z, raio) {
    const { A, sombra, qual, V } = this;
    const lado = x > (SERRA.x0 + SERRA.x1) / 2 ? 2 : 1;
    sombra.pes.n = 0;
    for (let i = 0, o = 0; i < this.n; i++, o += 4) {
      const v = V[qual[i]];
      if (!(this.lado[i] & lado) || this.perto[qual[i]].c < 0) continue;
      if (raio) {
        const a = A[o] - x;
        const b = A[o + 2] - z;
        if (a * a + b * b > raio * raio) continue;
      } else if (v.some) continue;
      sombra.pes.poe(this, i);
    }
    if (!sombra.pes.n || SOL.y <= 0) return;
    sombra.pes.manda(sombra.g);
    r.render(this.cenaS, cam);
  }
}
