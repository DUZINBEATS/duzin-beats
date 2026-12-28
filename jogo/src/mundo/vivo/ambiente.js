// Céu, sol, lua, mar, lagoa, rua alagada e pipas. A hora do dia manda em tudo aqui.
import * as THREE from 'three';
import { NIVEL_MAR, NIVEL_ENCHENTE, NIVEL_LAGOA, LAGOA, BEIRA_MAR, ENCHENTE } from '../mapa/mapa.js';
import { REP, GRADE_BEIRA, terra } from '../mapa/represa.js';
import { Malha } from '../../grafico/malha.js';
import { nivelDeDetalhe, SERRA } from '../../grafico/lote.js';
import { SOL, LUZ, forcaDaSombra } from '../../grafico/luz.js';
import { Sombras } from '../../grafico/sombra.js';
import { reflexoDoCeu } from '../../grafico/texturas.js';
import { criaQuedas } from './quedas.js';
import { Esteira } from './esteira.js';
import { limita, mistura, suave } from '../../nucleo/util.js';

// ---------------------------------------------------------------- a luz de cada hora
// zenite, meio e horizonte pintam o céu; sol e chao são as luzes; exp = exposição; noite acende os postes.
const HORAS = [
  {
    h: 0,
    zen: '#050b1e',
    meio: '#0c1834',
    hor: '#1b2745',
    sol: '#8fb0ff',
    fs: 0.62,
    alto: '#5f7fc4',
    baixo: '#3a3550',
    fh: 0.62,
    nev: '#151d33',
    halo: '#2a3a66',
    exp: 1.12,
    noite: 1,
    nuv: '#2a3350',
    somb: '#0c1226',
  },
  {
    h: 4.6,
    zen: '#08102a',
    meio: '#18264a',
    hor: '#33375a',
    sol: '#8fb0ff',
    fs: 0.5,
    alto: '#6f87c4',
    baixo: '#403a52',
    fh: 0.64,
    nev: '#232a45',
    halo: '#3a4570',
    exp: 1.1,
    noite: 1,
    nuv: '#3a4262',
    somb: '#151b33',
  },
  {
    h: 5.7,
    zen: '#2c4f8c',
    meio: '#8f8bb0',
    hor: '#ffae78',
    sol: '#ffb27a',
    fs: 1.2,
    alto: '#a9b8e0',
    baixo: '#a07a6a',
    fh: 1.1,
    nev: '#c9a79a',
    halo: '#ff9a5a',
    exp: 1.0,
    noite: 0.55,
    nuv: '#ffc9a0',
    somb: '#8a7a9a',
  },
  {
    h: 7,
    zen: '#2f78b8',
    meio: '#8fc3dc',
    hor: '#ffdcae',
    sol: '#ffd09a',
    fs: 3.4,
    alto: '#cfe2ff',
    baixo: '#c9a07a',
    fh: 1.55,
    nev: '#e2d8c6',
    halo: '#ffbd70',
    exp: 0.92,
    noite: 0,
    nuv: '#fff0dc',
    somb: '#b8bccc',
  },
  {
    h: 9.5,
    zen: '#1b6fc0',
    meio: '#7cc4e4',
    hor: '#e9f0e2',
    sol: '#fff0d2',
    fs: 4.3,
    alto: '#d6eaff',
    baixo: '#cfae84',
    fh: 1.7,
    nev: '#d9e4e4',
    halo: '#ffe0a4',
    exp: 0.9,
    noite: 0,
    nuv: '#ffffff',
    somb: '#b9c4d4',
  },
  {
    h: 14,
    zen: '#1a6cbe',
    meio: '#79c2e6',
    hor: '#eaf0e4',
    sol: '#fff1d6',
    fs: 4.4,
    alto: '#d6eaff',
    baixo: '#cfae84',
    fh: 1.7,
    nev: '#dbe5e4',
    halo: '#ffe2a8',
    exp: 0.9,
    noite: 0,
    nuv: '#ffffff',
    somb: '#b9c4d4',
  },
  {
    h: 16.4,
    zen: '#1f6db4',
    meio: '#8cc6da',
    hor: '#ffe2b4',
    sol: '#ffdda6',
    fs: 4.2,
    alto: '#cfe2ff',
    baixo: '#cfa67a',
    fh: 1.65,
    nev: '#e4dcc8',
    halo: '#ffc478',
    exp: 0.92,
    noite: 0,
    nuv: '#fff4e2',
    somb: '#b0b6c8',
  },
  {
    h: 17.7,
    zen: '#34569a',
    meio: '#c08f9a',
    hor: '#ff9a4c',
    sol: '#ff9a55',
    fs: 2.6,
    alto: '#b8b8e0',
    baixo: '#b07a5e',
    fh: 1.25,
    nev: '#d9a27c',
    halo: '#ff8a3c',
    exp: 0.98,
    noite: 0.25,
    nuv: '#ffb884',
    somb: '#8a7090',
  },
  {
    h: 18.6,
    zen: '#16234e',
    meio: '#54466f',
    hor: '#c96a4c',
    sol: '#c98a9a',
    fs: 0.6,
    alto: '#8090c4',
    baixo: '#5f4a5a',
    fh: 0.86,
    nev: '#6f5868',
    halo: '#a5523c',
    exp: 1.08,
    noite: 0.85,
    nuv: '#8a5f78',
    somb: '#33304c',
  },
  {
    h: 19.6,
    zen: '#070e24',
    meio: '#111d3c',
    hor: '#28304e',
    sol: '#8fb0ff',
    fs: 0.55,
    alto: '#6480c0',
    baixo: '#3f3a54',
    fh: 0.66,
    nev: '#1c243c',
    halo: '#2f3e68',
    exp: 1.12,
    noite: 1,
    nuv: '#303a58',
    somb: '#0e142a',
  },
  { h: 24 },
];
HORAS[HORAS.length - 1] = { ...HORAS[0], h: 24 };
for (const e of HORAS) for (const k in e) if (typeof e[k] === 'string') e[k] = new THREE.Color(e[k]);

/** Mistura as duas horas vizinhas em `out`. */
function luzDaHora(h, out) {
  let i = 1;
  while (HORAS[i].h < h) i++;
  const a = HORAS[i - 1];
  const b = HORAS[i];
  const t = suave((h - a.h) / (b.h - a.h));
  for (const k in a) {
    if (k === 'h') continue;
    if (a[k].isColor) (out[k] ??= new THREE.Color()).copy(a[k]).lerp(b[k], t);
    else out[k] = mistura(a[k], b[k], t);
  }
  return out;
}
/** De dia o sol vai do leste ao oeste passando pelo norte alto; de noite entra a lua. Devolve a altura. */
function poeSol(h) {
  const dia = h > 5.4 && h < 18.35;
  const t = dia ? (h - 5.4) / 12.95 : ((h + 24 - 18.35) % 24) / 11.05;
  const a = Math.PI * t;
  const alt = Math.sin(a);
  SOL.set(Math.cos(a) * 0.95, dia ? 0.14 + alt * 0.98 : 0.3 + alt * 0.75, dia ? 0.52 : 0.4).normalize(); // vem um pouco da praia: a fachada que olha o mar pega luz
  return dia;
}

const CEU = `
  uniform sampler2D nuvem; uniform vec3 sol, zen, meio, hor, halo; uniform float t, noite;
  vec3 ceuLimpo(vec3 d) {
    float h = max(d.y, 0.), s = max(dot(d, sol), 0.);
    vec3 c = mix(mix(hor, halo, .55*pow(max(dot(normalize(d.xz + 1e-4), normalize(sol.xz)), 0.), 3.)*(1. - noite)), meio, smoothstep(0., .20, h)); c = mix(c, zen, smoothstep(.10, .72, h));
    return c + halo * (.30*pow(s, 7.) + .5*pow(s, 60.)) * (1. - .6*noite);
  }`;

/** Ruído em camadas que emenda nas bordas, para as nuvens e a água. */
function texturaRuido(n = 256) {
  const d = new Uint8Array(n * n * 4);
  const h = (x, y, s) => {
    let k = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
  const r = (u, v, p, s) => {
    const x = u * p;
    const y = v * p;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const f = x - i;
    const g = y - j;
    const a = f * f * (3 - 2 * f);
    const b = g * g * (3 - 2 * g);
    const q = (di, dj) => h((i + di) % p, (j + dj) % p, s);
    return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b;
  };
  const f = (u, v, p, s) =>
    r(u, v, p, s) * 0.5 +
    r(u, v, p * 2, s + 1) * 0.25 +
    r(u, v, p * 4, s + 2) * 0.13 +
    r(u, v, p * 8, s + 3) * 0.07 +
    r(u, v, p * 16, s + 4) * 0.05;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const u = x / n;
      const v = y / n;
      d[i] = f(u, v, 4, 1) * 255;
      d[i + 1] = f(u, v, 7, 20) * 255;
      d[i + 2] = f(u, v, 5, 40) * 255;
      d[i + 3] = 255;
    }
  const tx = new THREE.DataTexture(d, n, n);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.magFilter = THREE.LinearFilter;
  tx.minFilter = THREE.LinearMipmapLinearFilter;
  tx.generateMipmaps = true;
  tx.needsUpdate = true;
  return tx;
}

const VERT =
  'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }';

export function criaAmbiente(cena, r) {
  cena.fog = new THREE.Fog('#dfe3dc', 90, 640);
  const E = {};
  const u = {
    nuvem: { value: texturaRuido() },
    sol: { value: SOL },
    t: { value: 0 },
    nevoa: { value: cena.fog.color },
    noite: LUZ.noite,
    zen: { value: null },
    meio: { value: null },
    hor: { value: null },
    halo: { value: null },
    nuv: { value: null },
    somb: { value: null },
  };

  const ceu = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: u,
      vertexShader:
        'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position,1.)).xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 nuv, somb; ${CEU}
      float h3(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.71)))*43758.55); }
      void main(){
        vec3 v = normalize(d), c = ceuLimpo(v);
        if (noite > .3 && v.y > .02) { // estrelas
          vec3 q = v*150., i = floor(q); float e = h3(i); if (e > .9965) { float r = length(fract(q) - .5); c += vec3(.9,.95,1.) * smoothstep(.34, .02, r) * (.4 + .6*fract(e*911.)) * (.75 + .25*sin(t*2.5 + e*4000.)) * smoothstep(.4, 1., noite) * smoothstep(.02, .2, v.y); }
        }
        float s = dot(v, sol);
        if (noite < .7) c += vec3(1.,.95,.8) * smoothstep(.9986, .9993, s) * (1. - noite);
        else { float m = smoothstep(.99885, .99905, s), k = texture2D(nuvem, v.xy*6. + .3).r; c = mix(c, vec3(.93,.95,1.)*(.78 + .3*k), m); }
        if (v.y > .015) {
          vec2 p = v.xz / (v.y + .16) * .19 + t*.0011;
          float f = texture2D(nuvem, p).r*.68 + texture2D(nuvem, p*2.7 + t*.0008).g*.32;
          float g = texture2D(nuvem, p + sol.xz*.035).r*.68 + texture2D(nuvem, (p + sol.xz*.035)*2.7).g*.32; // mais denso na direção do sol = lado escuro
          float a = smoothstep(.50, .66, f) * smoothstep(.015, .14, v.y);
          c = mix(c, mix(somb, nuv, smoothstep(.10, -.05, g - f + (f - .56)*.55)), a*.92);
        }
        gl_FragColor = vec4(min(c, 1.), 1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  ceu.renderOrder = 4;
  ceu.frustumCulled = false; // depois de tudo que é sólido: só pinta onde sobrou céu
  ceu.matrixAutoUpdate = true;
  cena.add(ceu);

  // ------------------------------------------------------------- luzes: a segunda só empresta o mapa de sombra da vila toda
  const hemi = new THREE.HemisphereLight('#fff', '#fff', 1);
  cena.add(hemi);
  const luz = (bias, nb) => {
    const l = new THREE.DirectionalLight('#fff', 0);
    l.castShadow = true;
    Object.assign(l.shadow, { autoUpdate: false, needsUpdate: false, bias, normalBias: nb });
    cena.add(l, l.target);
    return l;
  };
  const perto = luz(-0.0007, 0.06);
  const longe = luz(-0.0012, 0.6);
  const sombra = new Sombras(r, perto, longe);

  // ------------------------------------------------------------- águas
  const agua = (geo, x, y, z, ordem, frag, op = {}) => {
    const m = new THREE.Mesh(
      geo.rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: u,
        vertexShader: VERT,
        fragmentShader: `varying vec3 w; uniform vec3 nevoa; ${CEU} ${frag}`,
        ...op,
      }),
    );
    m.position.set(x, y, z);
    m.renderOrder = ordem;
    m.updateMatrixWorld();
    m.matrixAutoUpdate = false;
    cena.add(m);
    return m;
  };
  const mar = agua(
    new THREE.PlaneGeometry(2400, 760),
    0,
    NIVEL_MAR,
    BEIRA_MAR - 5 + 380,
    2,
    `
    void main(){
      float beira = ${BEIRA_MAR.toFixed(2)} + 1.1*sin(t*.55 + w.x*.045) + .5*sin(w.x*.21 + t*.9), f = w.z - beira;
      if (f < 0.) discard;
      vec3 V = cameraPosition - w; float d = length(V); V /= d; vec2 p = w.xz;
      vec3 a = texture2D(nuvem, p*.021 + vec2(t*.006, -t*.012)).rgb, b = texture2D(nuvem, p*.083 + vec2(-t*.018, -t*.02)).rgb;
      vec2 o = (a.rg - .5)*.55 + (b.gb - .5)*.5;
      vec3 N = normalize(vec3(o.x, 1.15 + d*.012, o.y)); float fr = .03 + .97*pow(1. - max(dot(N, V), 0.), 5.), dia = 1. - noite*.86;
      vec3 c = mix(vec3(.13,.60,.56), vec3(.015,.19,.36), smoothstep(0., 95., f)) * (.85 + .4*b.r) * dia;
      vec3 R = reflect(-V, N); R.y = abs(R.y);
      c = mix(c, ceuLimpo(R), min(fr*.9, .75)); c += mix(vec3(1.,.9,.68), vec3(.55,.65,.9), noite) * pow(max(dot(R, sol), 0.), mix(180., 60., noite)) * mix(1.6, .7, noite);
      float esp = smoothstep(1.4, .0, f) + .85*smoothstep(.75,.0,abs(f - 7. - 2.2*sin(t*.5 + w.x*.08))) + .6*smoothstep(.5,.0,abs(f - 15. - 3.*sin(t*.4 + w.x*.05 + 2.)));
      esp *= smoothstep(.28, .6, texture2D(nuvem, p*.19 + t*.01).g + .18*smoothstep(2., 0., f));
      c = mix(c, vec3(.98,.97,.93)*mix(1., .32, noite), clamp(esp,0.,1.)*.92);
      c = mix(c, mix(nevoa, meio, .5), smoothstep(200., 760., d)*.85);
      gl_FragColor = vec4(c, mix(.66, 1., smoothstep(0., 14., f)));
      #include <colorspace_fragment>
    }`,
  );
  const parada = (cor, turva) => `
    void main(){
      vec3 V = cameraPosition - w; float d = length(V); V /= d; vec2 o = texture2D(nuvem, w.xz*.13 + vec2(t*.012, t*.007)).rg - .5;
      vec3 N = normalize(vec3(o.x*.35, 1. + d*.01, o.y*.35)); float fr = .06 + .94*pow(1. - max(dot(N,V),0.), 4.);
      vec3 R = reflect(-V, N); R.y = abs(R.y);
      vec3 c = mix(${cor}*(.85 + .5*o.x)*(1. - noite*.84), ceuLimpo(R)*.92, fr*.8); c += mix(vec3(1.,.9,.68), vec3(.5,.6,.85), noite)*pow(max(dot(R, sol), 0.), 120.)*.8;
      c = mix(c, nevoa, smoothstep(90., 640., d)); gl_FragColor = vec4(c, ${turva});
      #include <colorspace_fragment>
    }`;
  {
    const e = ENCHENTE;
    agua(
      new THREE.PlaneGeometry(e.x1 - e.x0, e.z1 - e.z0 - 0.1),
      (e.x0 + e.x1) / 2,
      NIVEL_ENCHENTE,
      (e.z0 + e.z1) / 2,
      1,
      parada('vec3(.40,.31,.19)', '.88'),
    );
  }
  agua(
    new THREE.CircleGeometry(1, 40).scale(LAGOA.rx * 1.16, LAGOA.rz * 1.16, 1),
    LAGOA.x,
    NIVEL_LAGOA,
    LAGOA.z,
    1,
    parada('vec3(.10,.33,.28)', '.9'),
  );

  // a represa: verde-esmeralda, clara no raso, com o paredão refletido. `fundo`: r = distância até a margem, g = fundura, b = altura da terra, a = distância até a margem, de longe
  const G = GRADE_BEIRA;
  const dl = new Uint8Array(G.l * G.a * 4);
  for (let j = 0; j < G.a; j++)
    for (let i = 0; i < G.l; i++) {
      const k = j * G.l + i;
      const h = terra(REP.x0 + i * G.passo, REP.z0 + j * G.passo);
      dl[k * 4] = limita((G.d[k] + 14) / 18, 0, 1) * 255;
      dl[k * 4 + 1] = limita((REP.nivel - h) / 5.4, 0, 1) * 255;
      dl[k * 4 + 2] = limita((h - REP.nivel) / 36, 0, 1) * 255;
      dl[k * 4 + 3] = limita(-G.d[k] / 64, 0, 1) * 255;
    }
  const fundo = new THREE.DataTexture(dl, G.l, G.a);
  fundo.magFilter = fundo.minFilter = THREE.LinearFilter;
  fundo.needsUpdate = true;
  const L = { x0: 536, x1: 990, z0: -256, z1: 24 };
  const lago = agua(
    new THREE.PlaneGeometry(L.x1 - L.x0, L.z1 - L.z0),
    (L.x0 + L.x1) / 2,
    REP.nivel,
    (L.z0 + L.z1) / 2,
    0.5,
    `
    uniform sampler2D fundo; uniform float qual; vec2 noFundo(vec2 p){ return (p - vec2(${REP.x0.toFixed(1)}, ${REP.z0.toFixed(1)}))/${G.passo.toFixed(1)}/vec2(${G.l}., ${G.a}.) + .5/vec2(${G.l}., ${G.a}.); }
    void main(){
      vec4 g = texture2D(fundo, noFundo(w.xz)); float m = g.r*18. - 14.; if (m > .9) discard;
      vec3 V = cameraPosition - w; float d = length(V); V /= d; vec2 p = w.xz;
      vec3 a = texture2D(nuvem, p*.034 + vec2(t*.008, -t*.006)).rgb, b = texture2D(nuvem, p*.15 + vec2(-t*.016, t*.012)).rgb; vec2 o = (a.rg - .5)*.20 + (b.gb - .5)*.26 + (texture2D(nuvem, p*.62 + vec2(t*.05, -t*.036)).rb - .5)*.34*smoothstep(150., 10., d);
      vec3 N = normalize(vec3(o.x, 1.25 + d*.010, o.y)); float fr = .035 + .965*pow(1. - max(dot(N, V), 0.), 5.), dia = 1. - noite*.87;
      vec2 o2 = o + (texture2D(nuvem, p*1.9 + vec2(-t*.05, t*.08)).gb - .5)*.62*smoothstep(110., 4., d); // ondinha miúda: só ela pega o brilho do sol
      vec3 c = mix(vec3(.23,.60,.41), vec3(.014,.225,.145), smoothstep(.04, .72, g.g)) * (.84 + .36*b.r) * dia;
      vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; vec3 e = ceuLimpo(R);
      float pedra = 0.; if (qual > .5 && fr > .07) { // o raio anda na água até a margem mais perto; lá, vê se a pedra é mais alta que ele
        float s = 1.5, l = max(length(R.xz), .25), m2 = 9.; vec3 q; for (int i = 0; i < 8; i++) { q = w + R*s; m2 = texture2D(fundo, noFundo(q.xz)).a*64.; if (m2 < .5) break; s += max(m2*.97, 1.2)/l; }
        if (m2 < 5.) { vec2 z = q.xz + R.xz/l*(m2 + 4.5); float h = texture2D(fundo, noFundo(z)).b*36. + ${REP.nivel.toFixed(1)}, f = smoothstep(-1., 2.2, h - q.y)*smoothstep(1.5, 6., h), k = texture2D(nuvem, vec2(z.x + z.y, q.y*4.)*.017).r;
          e = mix(e, mix(vec3(.12,.22,.08), mix(vec3(.30,.21,.13), vec3(.60,.46,.31), k), smoothstep(.5, 3.5, h - q.y))*mix(vec3(1.), sol.yyy*.6 + .7, .7)*dia, f); pedra = f; }
      }
      c = mix(c, e, min(fr*.92, mix(.8, .52, pedra))); vec3 S = reflect(-V, normalize(vec3(o2.x, 1.25 + d*.010, o2.y))); c += mix(vec3(1.,.92,.72), vec3(.55,.65,.9), noite)*pow(max(dot(S, sol), 0.), mix(240., 70., noite))*mix(mix(.75, 1.5, smoothstep(8., 70., d)), .6, noite);
      float esp = smoothstep(-.9, -.1, m + .28*sin(t*.9 + p.x*.6 + p.y*.5)) * smoothstep(.36, .62, b.r + .12); c = mix(c, vec3(.93,.96,.92)*mix(1., .3, noite), esp*.55);
      c = mix(c, nevoa, smoothstep(110., 660., d)*.9);
      gl_FragColor = vec4(c, mix(.42, 1., smoothstep(.02, .34, g.g)) * mix(1., .9, fr) * smoothstep(.9, .3, m));
      #include <colorspace_fragment>
    }`,
    { uniforms: { ...u, fundo: { value: fundo }, qual: LUZ.qual } },
  );
  const quedas = criaQuedas(cena, u, CEU);
  const esteira = new Esteira(cena, u);

  // ------------------------------------------------------------- pipas sobre o morro
  const mp = new Malha();
  const w = 0.9;
  for (const v of [1, -1]) mp.quad([0, -w * 1.2, 0], [w * v, 0, 0], [0, w, 0], [-w * v, 0, 0], '#ffffff');
  for (let j = 0; j < 7; j++)
    for (const v of [1, -1])
      mp.quad(
        [-0.07 * v, -1.3 - j * 0.42, 0],
        [0.07 * v, -1.3 - j * 0.42, 0],
        [0.07 * v, -1.05 - j * 0.42, 0],
        [-0.07 * v, -1.05 - j * 0.42, 0],
        j % 2 ? '#ffffff' : '#ffe45e',
      );
  const pipas = new THREE.InstancedMesh(mp.geo(), new THREE.MeshBasicMaterial({ vertexColors: true }), 6);
  ['#e0524d', '#2f86c4', '#f4c542', '#5cb85c', '#d8647a', '#7a3fa0'].forEach((h, i) =>
    pipas.setColorAt(i, new THREE.Color(h)),
  );
  pipas.frustumCulled = false;
  cena.add(pipas);
  const ob = new THREE.Object3D();
  let quadro = 0;

  const amb = {
    hora: -1,
    ceu,
    mar,
    sombra,
    esteira,
    luzes: { perto, longe, hemi },
    dia: true,
    estado: E,
    /** Muda tudo o que depende da hora (0 a 24). */
    acerta(h) {
      this.hora = h;
      this.dia = poeSol(h);
      luzDaHora(h, E);
      u.zen.value = E.zen;
      u.meio.value = E.meio;
      u.hor.value = E.hor;
      u.halo.value = E.halo;
      u.nuv.value = E.nuv;
      u.somb.value = E.somb;
      cena.fog.color.copy(E.nev);
      LUZ.brilho.value.set(E.halo.r, E.halo.g, E.halo.b).multiplyScalar(this.dia ? 0.5 : 0.12);
      LUZ.noite.value = E.noite;
      perto.position.copy(SOL).multiplyScalar(100);
      perto.updateMatrixWorld();
      perto.color.copy(E.sol);
      perto.intensity = E.fs;
      longe.color.copy(E.sol);
      hemi.color.copy(E.alto);
      hemi.groundColor.copy(E.baixo);
      hemi.intensity = E.fh;
      r.toneMappingExposure = E.exp;
      // na troca do sol pela lua ninguém tem sombra: assim ela não pula de lado
      const troca = limita(Math.min(Math.abs(h - 5.4), Math.abs(h - 18.35)) / 0.45, 0, 1);
      perto.shadow.intensity = 0.94 * troca;
      perto.intensity *= 0.25 + 0.75 * troca;
      forcaDaSombra(troca * (this.dia ? 1 : 0.75));
      reflexoDoCeu.ceuAlto.value.copy(E.meio).lerp(E.zen, 0.25);
      reflexoDoCeu.ceuBaixo.value.copy(E.hor);
    },
    /** Antes de desenhar: céu acompanha a câmera, blocos longe somem, sombras vencidas são refeitas. */
    atualiza(t, cam, foco, Q) {
      const p = cam.position;
      ceu.position.set(p.x, 0, p.z);
      ceu.updateMatrixWorld();
      u.t.value = t;
      sombra.passo(foco.x, foco.z, foco.vx, foco.vz);
      if (quadro++ % 8 === 0) nivelDeDetalhe(p.x, p.z, Q?.miudo, Q?.vista);
      lago.visible = quedas.visible = p.x > SERRA.x0;
      esteira.passo(t);
      pipas.visible = this.dia && p.z < 60 && p.x < SERRA.x0;
      if (!pipas.visible) return;
      for (let i = 0; i < 6; i++) {
        ob.position.set(
          -85 + i * 33 + Math.sin(t * 0.5 + i * 2) * 5,
          42 + (i % 3) * 6 + Math.sin(t * 0.8 + i) * 2.5,
          -120 - (i % 2) * 40 + Math.cos(t * 0.4 + i) * 4,
        );
        ob.rotation.set(0.2, Math.sin(t * 0.6 + i) * 0.5, Math.sin(t * 1.6 + i * 1.3) * 0.35);
        pipas.setMatrixAt(i, ob.matrix.compose(ob.position, ob.quaternion, ob.scale));
      }
      pipas.instanceMatrix.needsUpdate = true;
    },
  };
  amb.acerta(9);
  return amb;
}
