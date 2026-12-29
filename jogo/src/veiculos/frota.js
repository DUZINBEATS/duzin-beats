// Desenha todo veículo: uma chamada por modelo e nível de detalhe. Cada veículo é uma linha de textura com
// a matriz de cada parte que se mexe (roda, guidão, garfo...) e as cores dele; o vértice sabe de que parte é.
import * as THREE from 'three';
import { ilumina, SOL, FORCA_SOMBRA } from '../grafico/luz.js';
import { avista } from '../grafico/horizonte.js';
import { KITS, pintaKits, CAMADA_LETRAS } from './adesivos.js';
import { TAMANHO, PORTA } from './modelos.js';
import { Figuras, papel } from './figuras.js';

const LARG = 48;
const F = { COR1: 36, COR2: 37, COR3: 38, LUZ: 39, KITA: 40, KITB: 41, CHAO: 42, LADO: 43 };
const { sin, cos, min, max } = Math;
/** Cor (como se vê), aspereza e metal de cada material, na ordem de ferramentas/motos/ligeira.py. */
const MATERIAIS = {
  PINTURA: ['#ffffff', 0.2, 0],
  PINTURA2: ['#ffffff', 0.24, 0],
  PLASTICO: ['#1b1c1e', 0.6, 0],
  BRILHO: ['#101113', 0.2, 0.1],
  BANCO: ['#17171a', 0.72, 0],
  ALUMINIO: ['#9b9ea2', 0.42, 0.85],
  CROMADO: ['#d2d6da', 0.12, 1],
  ACO: ['#8d9195', 0.3, 1],
  MOTOR: ['#54575b', 0.5, 0.75],
  BORRACHA: ['#1a1a1b', 0.88, 0],
  ARO: ['#ffffff', 0.3, 0.35],
  FAROL: ['#c9d0d6', 0.07, 0.35],
  PISCA: ['#d98a35', 0.12, 0.1],
  LANTERNA: ['#b0141a', 0.16, 0],
  ESPELHO: ['#dfe6ea', 0.03, 1],
  CABO: ['#141416', 0.66, 0],
  ESCAPE: ['#212225', 0.46, 0.55],
  LAMPADA: ['#ffe9c4', 0.2, 0],
  QUADRO: ['#141517', 0.38, 0.2],
  CORRENTE: ['#6d6355', 0.45, 0.85],
  PAINEL: ['#0b0f16', 0.1, 0],
  ADESIVO: ['#ffffff', 0.3, 0],
  VIDRO: ['#15191c', 0.05, 0.1],
  PLACA: ['#e8e9e6', 0.5, 0],
  TECIDO: ['#77736c', 0.95, 0],
  TUBO: ['#c5c9cd', 0.16, 1],
  SIRENE: ['#ffffff', 0.12, 0],
  LONA: ['#ffffff', 0.86, 0],
  ESTOFADO: ['#ffffff', 0.55, 0],
  ACRILICO: ['#4d6f7d', 0.06, 0.45],
};
const ORDEM = Object.keys(MATERIAIS);
const ID = Object.fromEntries(ORDEM.map((n, i) => [n, i]));
const k0 = new THREE.Color();
const lin = (hex) => {
  k0.set(hex);
  return [k0.r, k0.g, k0.b];
};

// ---------------------------------------------------------------- matrizes 3×4 por linhas
const M34 = () => new Float32Array(12);
const nada = (o) => {
  o.fill(0);
  o[0] = o[5] = o[10] = 1;
  return o;
};
function vezes(o, a, b) {
  for (let r = 0; r < 12; r += 4) {
    const x = a[r];
    const y = a[r + 1];
    const z = a[r + 2];
    for (let c = 0; c < 4; c++) o[r + c] = x * b[c] + y * b[4 + c] + z * b[8 + c] + (c === 3 ? a[r + 3] : 0);
  }
  return o;
}
/** Gira `ang` em volta do eixo (0,ey,ez) que passa por (0,py,pz). */
function giraEixo(o, ey, ez, py, pz, ang) {
  const c = cos(ang);
  const s = sin(ang);
  const t = 1 - c;
  o[0] = c;
  o[1] = -ez * s;
  o[2] = ey * s;
  o[4] = ez * s;
  o[5] = t * ey * ey + c;
  o[6] = t * ey * ez;
  o[8] = -ey * s;
  o[9] = t * ey * ez;
  o[10] = t * ez * ez + c;
  o[3] = -(o[1] * py + o[2] * pz);
  o[7] = py - (o[5] * py + o[6] * pz);
  o[11] = pz - (o[9] * py + o[10] * pz);
  return o;
}
/** Roda em volta do eixo x que passa por (y,z), mais um deslocamento (dx,dy,dz). */
function rodaX(o, y, z, ang, dy = 0, dz = 0) {
  const c = cos(ang);
  const s = sin(ang);
  o[0] = 1;
  o[1] = o[2] = o[3] = o[4] = o[8] = 0;
  o[5] = c;
  o[6] = -s;
  o[9] = s;
  o[10] = c;
  o[7] = y - (c * y - s * z) + dy;
  o[11] = z - (s * y + c * z) + dz;
  return o;
}

// ---------------------------------------------------------------- shader
const DECL = `uniform highp sampler2D fichas; attribute vec4 q; attribute float linha; int fL; vec4 fA, fB, fC;
  #define FICHA(i) texelFetch(fichas, ivec2(i, fL), 0)
`;
const OSSO = `fL = int(linha + .5); { int g = int(q.z + .5)*3; fA = FICHA(g); fB = FICHA(g+1); fC = FICHA(g+2); }`;
const VERTICE = (v) =>
  v
    .replace(
      '#include <common>',
      `#include <common>\n${DECL}\n uniform vec4 pal[${ORDEM.length}]; uniform float met[${ORDEM.length}];
    flat varying vec4 vPal, vLz, vK1, vK2; flat varying vec3 vMt; varying vec3 vO, vNo; varying vec2 vUv2, vAd; varying float vOc;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `${OSSO} vec3 objectNormal = vec3(dot(fA.xyz, normal), dot(fB.xyz, normal), dot(fC.xyz, normal));`,
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(dot(fA, vec4(position, 1.)), dot(fB, vec4(position, 1.)), dot(fC, vec4(position, 1.)));
    { int m = int(q.y + .5); vPal = pal[m]; vMt = vec3(met[m], float(m), q.z); vec4 c1 = FICHA(${F.COR1}), c2 = FICHA(${F.COR2}), c3 = FICHA(${F.COR3});
      if (m == ${ID.VIDRO} && c2.w > .5) transformed *= 0.; if (m == ${ID.PINTURA} || m == ${ID.LONA}) vPal.rgb = c1.rgb; else if (m == ${ID.PINTURA2} || m == ${ID.ESTOFADO}) vPal.rgb = c2.rgb; else if (m == ${ID.ARO}) vPal.rgb = c3.rgb;
      vLz = FICHA(${F.LUZ}); vK1 = FICHA(${F.KITA}); vK2 = FICHA(${F.KITB}); vK2.w = c1.w; vO = position; vNo = normal; vUv2 = uvm; vOc = q.x/255.; vec4 lado = FICHA(${F.LADO}); vAd = vec2((position.z - lado.x)/(lado.y - lado.x), (position.y - lado.z)/(lado.w - lado.z)); }`,
    );
const FRAGMENTO = (f) =>
  f
    .replace(
      '#include <common>',
      `#include <common>
    precision highp sampler2DArray; uniform sampler2DArray kits;
    flat varying vec4 vPal, vLz, vK1, vK2; flat varying vec3 vMt; varying vec3 vO, vNo; varying vec2 vUv2, vAd; varying float vOc;
    #ifdef COM_PAINEL
      uniform sampler2D painel;
    #endif
    float ruF(vec2 p) { p = fract(p*vec2(.3183, .3678) + .1); p *= 17.; return fract(p.x*p.y*(p.x + p.y)); }
    float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(ruF(i), ruF(i + vec2(1, 0)), f.x), mix(ruF(i + vec2(0, 1)), ruF(i + 1.), f.x), f.y); }`,
    )
    .replace(
      '#include <color_fragment>',
      `
    int mt = int(vMt.y + .5); diffuseColor.rgb = vPal.rgb; float asp = vPal.w, mtl = vMt.x;
    if (mt <= ${ID.PLASTICO} && vK1.w > -.5 && abs(vNo.x) > .22) { // adesivo: desenho de lado inteiro, cada lado com a sua metade da folha
      float e = vO.x > 0. ? 1. : 0.; vec2 u = vec2(e > .5 ? 1. - vAd.x : vAd.x, vAd.y); u.y = clamp(u.y, .004, .996)*.5 + .5*e;
      vec2 k = texture(kits, vec3(u, vK1.w)).rg*smoothstep(.22, .4, abs(vNo.x)); diffuseColor.rgb = mix(mix(diffuseColor.rgb, vK1.rgb, k.r), vK2.rgb, k.g); if (mt == ${ID.PLASTICO}) asp = mix(asp, .3, max(k.r, k.g));
    }
    #ifndef LONGE
      if (mt == ${ID.ACRILICO} && ((int(gl_FragCoord.x) + int(gl_FragCoord.y)) & 1) == 0) discard; // para-brisa de acrílico: ponto sim, ponto não = vidro fumê
      if (mt == ${ID.BANCO}) { float n = ruido(vO.zx*340.) + ruido(vO.zx*190.); diffuseColor.rgb *= .75 + .28*n; asp = .6 + .16*n; float c = abs(fract((vO.z + abs(vO.x)*.35)*11.) - .5); diffuseColor.rgb *= 1. - .3*smoothstep(.06, .0, c)*step(.72, vNo.y); }
      else if (mt == ${ID.PLASTICO}) { float n = ruido(vO.yz*420. + vO.x*300.); diffuseColor.rgb *= .8 + .4*n; }
      else if (mt == ${ID.ALUMINIO} || mt == ${ID.MOTOR}) { float n = ruido(vO.yz*60. + vO.x*70.); diffuseColor.rgb *= .82 + .3*n; asp += .12*(n - .5); }
      else if (mt == ${ID.ESCAPE}) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .11, .07), .35*smoothstep(-.1, .3, vO.z)); }
    #endif
    if (mt == ${ID.FAROL} && vUv2.x + vUv2.y > 0.) { // refletor cromado atrás da lente riscada
      vec2 c = (vUv2 - .5)*vec2(1.25, 1.); float r = length(c), risco = .5 + .5*sin(vUv2.x*70.); diffuseColor.rgb = mix(vec3(.86, .89, .92), vec3(.20, .22, .24), smoothstep(.12, .5, r))*(.72 + .28*risco); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .97, .9), smoothstep(.13, .09, r)); diffuseColor.rgb *= mix(.35, 1., smoothstep(0., .07, min(min(vUv2.x, 1. - vUv2.x), min(vUv2.y, 1. - vUv2.y))));
    } else if ((mt == ${ID.LANTERNA} || mt == ${ID.PISCA}) && vUv2.x + vUv2.y > 0.) { vec2 g = abs(fract(vUv2*vec2(9., 7.)) - .5); diffuseColor.rgb *= .62 + .75*max(g.x, g.y); }
    if (mt == ${ID.SIRENE}) diffuseColor.rgb = vO.x > .05 ? vec3(.75, .02, .02) : vO.x < -.05 ? vec3(.02, .06, .8) : vec3(.8);
    if (mt == ${ID.PLACA}) { // três letras, número, letra, dois números
      vec2 u = vUv2; float azul = step(.80, u.y); diffuseColor.rgb = mix(vec3(.82), vec3(.01, .055, .30), azul); float x = (u.x - .05)/.9*7., s = floor(x); vec2 c = vec2(fract(x), (u.y - .06)/.72);
      if (azul < .5 && s >= 0. && s < 7. && c.y > 0. && c.y < 1.) { float h = fract(sin(s*17.31 + vK2.w*917.3)*4375.5), k = (s < 3. || s == 4.) ? floor(h*26.) : 26. + floor(h*10.); vec2 g = (vec2(mod(k, 6.), 5. - floor(k/6.)) + vec2(.2 + c.x*.6, .1 + c.y*.8))/6.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), texture(kits, vec3(g, ${CAMADA_LETRAS}.)).r); }
      if (abs(u.x - .5) > .485 || abs(u.y - .5) > .47) diffuseColor.rgb = vec3(.03); }
    { // poeira e barro: mais embaixo, mais em canto
      float s = vK2.w*smoothstep(.75, .05, vO.y + (ruido(vO.zy*9.) - .5)*.35)*(.35 + .65*ruido(vO.zy*31. + vO.x*23.)); if (mt != ${ID.PLACA} && mt != ${ID.PAINEL}) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .15, .095), s*.8); asp = mix(asp, .95, s); mtl *= 1. - s*.8; } }
    diffuseColor.rgb *= mix(1., vOc, .55);`,
    )
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = asp;')
    .replace(
      '#include <metalnessmap_fragment>',
      `float metalnessFactor = mtl;
    { vec3 L = vec3(0.); if (mt == ${ID.FAROL} || (mt == ${ID.LAMPADA} && vO.z > .3 && abs(vO.x) < .12)) L = vec3(1., .95, .86)*vLz.x*3.2; else if (mt == ${ID.LANTERNA}) L = vec3(1., .03, .02)*(.05 + vLz.x*.35 + vLz.y*2.4); else if (mt == ${ID.PISCA} || mt == ${ID.LAMPADA}) L = vec3(1., .36, .03)*(vO.x > 0. ? step(.5, vLz.z)*step(vLz.z, 2.5) - step(1.5, vLz.z) + step(2.5, vLz.z) : step(1.5, vLz.z))*2.6;
      else if (mt == ${ID.SIRENE}) { float a = step(.5, fract(vLz.w)), b = step(.25, fract(fract(vLz.w)*4.)); if (vLz.w > 0.) L = vO.x > .05 ? vec3(1., .03, .02)*a*b*4. : vO.x < -.05 ? vec3(.04, .12, 1.)*(1. - a)*b*4. : vec3(0.); }
      else if (mt == ${ID.PAINEL}) {
        #ifdef COM_PAINEL
          vec3 t = texture2D(painel, vUv2).rgb; diffuseColor.rgb = t*.18; L = t*t*(.5 + .9*vLz.x);
        #else
          L = vec3(.05, .13, .3)*vLz.x;
        #endif
      }
      totalEmissiveRadiance += L; }`,
    )
    .replace(
      '#include <aomap_fragment>',
      `reflectedLight.indirectDiffuse *= vOc;
    #ifdef STANDARD
      reflectedLight.indirectSpecular *= mix(vOc*vOc, 1., .12);
    #endif`,
    );
const SOMBRA_V = `${DECL} uniform vec3 sol; varying float vF;
  void main(){ ${OSSO} vec3 p = vec3(dot(fA, vec4(position, 1.)), dot(fB, vec4(position, 1.)), dot(fC, vec4(position, 1.))); vec4 c = FICHA(${F.CHAO});
    float t = max(0., (p.y - c.x - c.y*(p.z - c.z))/(sol.y - c.y*sol.z)); p -= sol*t; p.y += .035; vF = c.w; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); if (c.w < .02) gl_Position = vec4(0., 0., 2., 1.); }`;

let gD = null;
let gR = null;
let gB = 0; // ficha, raiz e começo da linha do veículo que está sendo posto agora
/** Grupo g da malha (guidão, roda, porta…) = raiz · M. */
function grupo(g, M) {
  const o = gB + g * 12;
  const D = gD;
  const R = gR;
  for (let r = 0; r < 12; r += 4) {
    const x = R[r];
    const y = R[r + 1];
    const z = R[r + 2];
    D[o + r] = x * M[0] + y * M[4] + z * M[8];
    D[o + r + 1] = x * M[1] + y * M[5] + z * M[9];
    D[o + r + 2] = x * M[2] + y * M[6] + z * M[10];
    D[o + r + 3] = x * M[3] + y * M[7] + z * M[11] + R[r + 3];
  }
}
function tinta(t, c, w) {
  const o = gB + t * 4;
  gD[o] = c[0];
  gD[o + 1] = c[1];
  gD[o + 2] = c[2];
  gD[o + 3] = w;
}
const PARADAS = [0, 0, 0, 0];
const LADO = [-1.05, 1.05, 0.02, 1.2]; // LADO: que retângulo do lado do veículo a folha de adesivo cobre (z de trás, z da frente, y de baixo, y de cima)

const SEM_LUZ = { frente: [], tras: [] };
/** Acha as lâmpadas no próprio desenho: a lente de cada lado, pelo meio dela e pela face de fora. */
function lampadas(g) {
  const p = g.attributes.position.array;
  const q = g.attributes.q.array;
  const I = g.index.array;
  const acha = (mt, s) => {
    const l = [];
    let alto = -9; // farol de milha fica embaixo e não conta
    for (let i = 0; i < I.length; i++) if (q[I[i] * 4 + 1] === mt) alto = Math.max(alto, p[I[i] * 3 + 1]);
    for (let i = 0; i < I.length; i += 3) {
      if (q[I[i] * 4 + 1] !== mt || p[I[i] * 3 + 1] < alto - 0.2) continue;
      const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3];
      const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
      const w = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
      const x = (p[a] + p[b] + p[c]) / 3;
      const lado = Math.abs(x) < 0.12 ? 0 : Math.sign(x);
      const o = (l[lado + 1] ??= { x: 0, y: 0, z: -9, m: 0 });
      o.x += x * area;
      o.y += ((p[a + 1] + p[b + 1] + p[c + 1]) / 3) * area;
      o.m += area;
      o.z = Math.max(o.z, p[a + 2] * s, p[b + 2] * s, p[c + 2] * s);
    }
    return l.filter((o) => o?.m > 1e-4).map((o) => ({ x: o.x / o.m, y: o.y / o.m, z: o.z * s }));
  };
  return { frente: acha(ID.FAROL, 1), tras: acha(ID.LANTERNA, -1) };
}

export class Frota {
  constructor(cena, envMap, { max: n = 96 } = {}) {
    this.cena = cena;
    this.max = n;
    this.d = new Float32Array(LARG * 4 * n);
    this.t = new THREE.DataTexture(this.d, LARG, n, THREE.RGBAFormat, THREE.FloatType);
    this.t.needsUpdate = true;
    const pal = ORDEM.map((m) => new THREE.Vector4(...lin(MATERIAIS[m][0]), MATERIAIS[m][1]));
    const met = ORDEM.map((m) => MATERIAIS[m][2]);
    this.kits = { value: null };
    this.painel = { value: null };
    this.u = {
      fichas: { value: this.t },
      pal: { value: pal },
      met: { value: met },
      kits: this.kits,
      painel: this.painel,
    };
    this.envMap = envMap;
    this.figuras = new Figuras({ fichas: this.u.fichas, pal, ID, COR1: F.COR1 });
    this.modelos = new Map();
    this.pecas = [];
    this.raio = [7, 26];
    this.tmp = Array.from({ length: 4 }, M34);
    this.R = M34();
    this.frustum = new THREE.Frustum();
    this.esf = new THREE.Sphere();
    this.corta = false;
    this.mSombra = new THREE.ShaderMaterial({
      uniforms: { sol: { value: SOL }, fichas: this.u.fichas, forca: FORCA_SOMBRA },
      vertexShader: SOMBRA_V,
      fragmentShader:
        'uniform float forca; varying float vF; void main(){ if (vF*forca < .02) discard; gl_FragColor = vec4(.035,.03,.05, .55*vF*forca); }',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
  }
  /** Um material por distância, o mesmo para todos os modelos: trocar de material custa mais que trocar de malha. */
  _material(nivel, comPainel) {
    const longe = nivel >= 2;
    const nome = 'frota' + (longe ? 'L' : '') + (comPainel ? 'P' : '');
    const feito = (this._mats ??= {})[nome];
    if (feito) return feito;
    const m = longe
      ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ envMap: this.envMap, envMapIntensity: 1, side: THREE.DoubleSide });
    m.defines = { ...(m.defines ?? {}), ...(longe ? { LONGE: 1 } : {}), ...(comPainel ? { COM_PAINEL: 1 } : {}) };
    return (this._mats[nome] = ilumina(m, {
      vertice: (v) => VERTICE(v).replace(DECL, DECL + ' attribute vec2 uvm;'),
      fragmento: FRAGMENTO,
      uniforms: this.u,
      chave: nome,
    }));
  }
  /** Onde ficam as lanternas e os faróis de um modelo: { frente, tras }, listas de { x, y, z }. */
  luzes(nome) {
    return this.modelos.get(nome)?.luzes ?? SEM_LUZ;
  }
  _malha(info, v, k) {
    const p = v[k + 'p'];
    const n = p.length / 3;
    const pos = new Float32Array(p.length);
    const qv = v[k + 'q'];
    const g = new THREE.InstancedBufferGeometry();
    const g4 = new Uint8Array(n * 4);
    for (let i = 0; i < p.length; i++) pos[i] = p[i] * info.passo + info.centro[i % 3];
    for (let i = 0; i < n; i++) {
      g4[i * 4] = qv[i * 3];
      g4[i * 4 + 1] = qv[i * 3 + 1];
      g4[i * 4 + 2] = qv[i * 3 + 2];
    }
    const nor = v[k + 'n'];
    const n4 = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      n4[i * 4] = nor[i * 3];
      n4[i * 4 + 1] = nor[i * 3 + 1];
      n4[i * 4 + 2] = nor[i * 3 + 2];
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n4, 4, true));
    g.setAttribute('q', new THREE.BufferAttribute(g4, 4));
    g.setAttribute('uvm', new THREE.BufferAttribute(v[k + 'u'], 2, true));
    g.setIndex(new THREE.BufferAttribute(v[k + 'i'], 1));
    return g;
  }
  /** Recebe um pacote de veículos já lido (acervo.js). */
  carrega({ meta, v }) {
    for (const [nome, info] of Object.entries(meta.veiculos)) {
      const niveis = [];
      for (let q = 0; q < info.niveis; q++)
        niveis.push(this._peca(this._malha(info, v, `${nome}.${q}.`), this._material(q, q === 0)));
      const dentro = v[`${nome}.d.p`] ? this._peca(this._malha(info, v, `${nome}.d.`), this._material(0, true)) : null;
      const s = new THREE.InstancedBufferGeometry();
      const u = niveis.at(-1).g;
      for (const a of ['position', 'q']) s.setAttribute(a, u.attributes[a]);
      s.setIndex(u.index);
      const somb = this._peca(s, this.mSombra);
      somb.o.renderOrder = 1;
      somb.o.receiveShadow = false;
      this.modelos.set(nome, { nome, info, niveis, dentro, sombra: somb, luzes: lampadas(niveis[0].g) });
      this.figuras.soma(nome, u);
      if (info.tam) TAMANHO[nome] = [info.tam[0], info.tam[1], info.tam[2], -info.tam[3]];
      if (info.dobra) PORTA[nome] = info.dobra;
    }
    return this;
  }
  _peca(g, m) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('linha', a);
    g.instanceCount = 0;
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.receiveShadow = true;
    o.visible = false;
    this.cena.add(o);
    const p = { g, o, a, n: 0 };
    this.pecas.push(p);
    return p;
  }
  prepara() {
    this.kits.value = pintaKits();
    this.papel = this._peca(papel(), this.figuras.material());
  }

  comeca(camera) {
    for (const p of this.pecas) p.n = 0;
    this.n = 0;
    this.corta = !!camera;
    if (camera) {
      this.frustum.setFromProjectionMatrix(
        (this._pv ??= new THREE.Matrix4()).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      this.olho = camera.position;
    }
  }
  termina() {
    for (const p of this.pecas) {
      p.g.instanceCount = p.n;
      p.o.visible = p.n > 0;
      if (p.n) {
        p.a.clearUpdateRanges();
        p.a.addUpdateRange(0, p.n);
        p.a.needsUpdate = true;
      }
    }
    if (this.n) this.t.needsUpdate = true;
  }

  /**
   * raiz: Matrix4 do veículo (chão no meio do entre-eixos). e: { cor, cor2, aro, kit, kitA, kitB, sujo,
   *   esterco, giroF, giroT, suspF, suspT, farol, freio, seta (0 nada, 1 esq, 2 dir, 3 as duas), placa,
   *   portaE, portaD (0 fechada a 1 aberta), dentro (desenha a cabine), semVidro (a câmera está lá dentro) }.
   * chao: [altura, inclinação, z0, força] para a sombra.  Devolve o nível usado ou -1 se está fora da tela.
   */
  poe(nome, raiz, e, dist, chao) {
    const m = this.modelos.get(nome);
    if (!m || this.n >= this.max) return -1;
    const R = this.R;
    const w = raiz.elements;
    for (let r = 0; r < 3; r++) {
      R[r * 4] = w[r];
      R[r * 4 + 1] = w[4 + r];
      R[r * 4 + 2] = w[8 + r];
      R[r * 4 + 3] = w[12 + r];
    }
    if (this.corta) {
      this.esf.center.set(w[12], w[13] + 0.6, w[14]);
      this.esf.radius = m.info.raio ?? 1.6;
      if (
        !this.frustum.intersectsSphere(this.esf) ||
        !avista(w[12], w[14], this.esf.radius, w[13] + 0.6 + this.esf.radius)
      )
        return -1;
    }
    const l = this.n++;
    const D = this.d;
    const b = l * LARG * 4;
    const i = m.info;
    gD = D;
    gR = R;
    gB = b;
    const fig = this.figuras.nomes.get(nome);
    if (dist > fig.longe && !e.dentro) {
      D.set(R, b);
      tinta(F.COR1, this._cor(e.cor ?? '#a50d0c'), 0);
      this.papel.a.array[this.papel.n++] = l + fig.k / 64;
      return 3;
    }
    if (i.carro) this._carro(i, e, grupo);
    else this._moto(i, e, grupo);
    const K = KITS[e.kit];
    tinta(F.COR1, this._cor(e.cor ?? '#a50d0c'), e.sujo ?? 0.25);
    tinta(F.COR2, this._cor(e.cor2 ?? '#111214'), e.semVidro ? 1 : 0);
    tinta(F.COR3, this._cor(e.aro ?? '#141416'), 0);
    tinta(F.KITA, this._cor(e.kitA ?? K?.a ?? '#ffffff'), K ? K.camada : -1);
    tinta(F.KITB, this._cor(e.kitB ?? K?.b ?? '#111111'), 0);
    D.set(i.lado ?? LADO, b + F.LADO * 4);
    const o = b + F.LUZ * 4;
    D[o] = e.farol ?? 0;
    D[o + 1] = e.freio ?? 0;
    D[o + 2] = e.seta ?? 0;
    D[o + 3] = e.sirene ?? 0;
    const c = b + F.CHAO * 4;
    if (chao) for (let k = 0; k < 4; k++) D[c + k] = chao[k];
    else D[c + 3] = 0;
    const abre = m.dentro && (e.dentro || e.portaE > 0 || e.portaD > 0);
    const nv = abre ? 0 : min(m.niveis.length - 1, dist < this.raio[0] ? 0 : dist < this.raio[1] ? 1 : 2);
    const p = m.niveis[nv];
    p.a.array[p.n++] = l;
    if (abre) m.dentro.a.array[m.dentro.n++] = l;
    if (chao && chao[3] > 0.02) m.sombra.a.array[m.sombra.n++] = l;
    return nv;
  }
  _cor(hex) {
    return (this._cores ??= new Map()).get(hex) ?? (this._cores.set(hex, lin(hex)), this._cores.get(hex));
  }
  _moto(i, e, bota) {
    const [A, B, C, T] = this.tmp;
    const [, ey, ez] = i.eixo;
    const sf = e.suspF ?? 0;
    const st = e.suspT ?? 0;
    bota(0, nada(A));
    giraEixo(A, ey, ez, i.pe[1], i.pe[2], e.esterco ?? 0);
    bota(1, A);
    nada(B);
    B[7] = ey * sf;
    B[11] = ez * sf;
    vezes(C, A, B);
    bota(2, C);
    vezes(T, C, rodaX(B, i.rodaF[1], i.rodaF[2], e.giroF ?? 0));
    bota(3, T);
    const pz = -0.09;
    const L = i.rodaT[2] - pz;
    const a = Math.asin(max(-0.5, min(0.5, st / L)));
    rodaX(A, 0.36, pz, -a);
    bota(5, A);
    vezes(T, A, rodaX(B, i.rodaT[1], i.rodaT[2], e.giroT ?? 0));
    bota(4, T);
    nada(B);
    const s = 1 - max(-0.3, min(0.5, st / 0.16));
    B[5] = s;
    B[7] = 0.665 * (1 - s);
    bota(6, B);
    if (i.pedivela) bota(7, rodaX(A, i.pedivela[1], i.pedivela[2], e.giroP ?? 0));
  }
  _carro(i, e, bota) {
    const [A, B, C] = this.tmp;
    bota(0, nada(A));
    const s = e.susp ?? PARADAS;
    for (let r = 0; r < 4; r++) {
      const p = i.rodas[r];
      giraEixo(A, 1, 0, p[1], p[2], r < 2 ? (e.esterco ?? 0) : 0);
      A[3] = p[0] - (A[0] * p[0] + A[2] * p[2]);
      A[11] = p[2] - (A[8] * p[0] + A[10] * p[2]);
      A[7] = s[r];
      vezes(C, A, rodaX(B, p[1], p[2], r < 2 ? (e.giroF ?? 0) : (e.giroT ?? 0)));
      bota(1 + r, C);
    }
    for (let g = 5; g < 7; g++) {
      const d = i.dobra;
      const l = g === 5 ? 1 : -1;
      if (!d) {
        bota(g, nada(A));
        continue;
      }
      const a = (g === 5 ? e.portaE : e.portaD) ?? 0;
      if (d.sobe) {
        // porta que sobe: gira na dobradiça da frente e abre um pouco para fora
        const t = -0.3 * a * l;
        nada(B);
        B[0] = B[5] = cos(t);
        B[1] = -(B[4] = sin(t));
        B[3] = l * d.x - (B[0] * l * d.x + B[1] * d.y);
        B[7] = d.y - (B[4] * l * d.x + B[5] * d.y);
        bota(g, vezes(C, B, rodaX(A, d.y, d.z, 1.05 * a)));
        continue;
      }
      giraEixo(A, 1, 0, 0, d.z, -1.08 * a * l);
      A[3] = l * d.x - (A[0] * l * d.x + A[2] * d.z);
      A[11] = d.z - (A[8] * l * d.x + A[10] * d.z);
      bota(g, A);
    }
    if (i.volante) {
      const [, py, pz] = i.volante;
      const a = 0.42;
      giraEixo(A, sin(a), -cos(a), py, pz, (e.esterco ?? 0) * 3.6);
      A[3] += i.volante[0] * (1 - A[0]);
      A[7] -= A[4] * i.volante[0];
      A[11] -= A[8] * i.volante[0];
      bota(7, A);
    }
  }
}
