// Desenha todo mundo com poucas chamadas: cada peça (braço, camisa, tênis, cabeça...) é uma malha repetida,
// e cada pessoa é uma linha de textura com a pose, o tom de pele e o rosto. Rosto é a MESMA malha para todos:
// a tabela `rostos` diz quanto cada vértice anda para virar cada pessoa.
import * as THREE from 'three';
import { ilumina, pisa, SOL, FORCA_SOMBRA } from '../mundo/luz.js';
import { pacote, pixels } from '../nucleo/acervo.js';
import { Panos } from './panos.js';

import { ALTURA } from './passo.js';
import { H, BARBA, HEROI, carregaHeroi, HEROI_V, HEROI_OSSOS, HEROI_F, HEROI_COR, HEROI_NORMAL } from './heroi.js';
export * from './poses.js';

const { sin, cos, min, max } = Math;
const LARG = 60;
/** Esqueleto de repouso, em metros (o mesmo de ferramentas/gente/molde.py). */
export const SK = {
  quadril: 0.95,
  cintura: 1.06,
  peito: 1.19,
  cabeca: 1.585,
  ombroY: 1.42,
  ombroX: [0.187, 0.17],
  coxaX: 0.095,
  coxa: 0.432,
  canela: 0.443,
  torn: 0.075,
  braco: 0.262,
  ante: 0.262,
  z: -0.01,
};
const ABRE = 0.62;
const CS = cos(ABRE);
const SN = sin(ABRE);
/** Gente de jogo é mais larga que gente de verdade: quanto cada parte engrossa, para os lados e para a frente. A altura fica em passo.js (ALTURA). */
const LARGO = [
  //  quadril       cintura       peito         cabeça          braço         antebraço     mão           coxa          canela        pé
  [
    [1.1, 1.08],
    [1.12, 1.09],
    [1.08, 1.08],
    [1.035, 1.035],
    [1.11, 1.11],
    [1.1, 1.1],
    [1.07, 1.07],
    [1.12, 1.1],
    [1.1, 1.1],
    [1.06, 1.03],
  ], // homem
  [
    [1.1, 1.08],
    [1.05, 1.05],
    [1.05, 1.05],
    [1.03, 1.03],
    [1.07, 1.07],
    [1.06, 1.06],
    [1.03, 1.03],
    [1.11, 1.09],
    [1.07, 1.07],
    [1.04, 1.02],
  ], // mulher
];
const F = { PELE: 48, CARA: 49, CABELO: 50, TINTA: 51, CIMA: 52, BAIXO: 53, PE: 54, CHAO: 55, IRIS: 56 };
/** Quem é cada rosto: ordem do pacote. Os 12 primeiros são homens. */
const IRIS = [
  '#2a180e',
  '#5a3d1e',
  '#20130c',
  '#33200f',
  '#3a3a34',
  '#2a190f',
  '#1f120b',
  '#1d110b',
  '#3d2814',
  '#24150c',
  '#2d1b10',
  '#4a3418',
  '#2a190f',
  '#4a3318',
  '#3c2917',
  '#4a2c12',
  '#1d110b',
  '#5d4522',
  '#26160d',
  '#5a4a24',
];
const T = {
  PELE: 0,
  PANO: 1,
  SAPATO: 2,
  COISA: 3,
  ROSTO: 4,
  OLHO: 5,
  CASCA: 6,
  FIO: 7,
  METAL: 8,
  VISOR: 9,
  TELA: 10,
  BOLA: 11,
  BICHO: 12,
};
const PERNAS = new Set(['jeans', 'alfaiate', 'bermuda', 'bermudaJeans', 'legging', 'short', 'saia', 'saiaLonga']);

// ---------------------------------------------------------------- matrizes 3×4 por linhas
const M = () => new Float32Array(12);
/** o = p · T(x,y,z) · Rx · Ry · Rz */
function junta(o, p, x, y, z, rx, ry, rz) {
  const a = cos(rx);
  const b = sin(rx);
  const c = cos(ry);
  const d = sin(ry);
  const e = cos(rz);
  const f = sin(rz);
  const m0 = c * e;
  const m1 = -c * f;
  const m4 = a * f + b * e * d;
  const m5 = a * e - b * f * d;
  const m6 = -b * c;
  const m8 = b * f - a * e * d;
  const m9 = b * e + a * f * d;
  const m10 = a * c;
  for (let r = 0; r < 12; r += 4) {
    const p0 = p[r];
    const p1 = p[r + 1];
    const p2 = p[r + 2];
    o[r] = p0 * m0 + p1 * m4 + p2 * m8;
    o[r + 1] = p0 * m1 + p1 * m5 + p2 * m9;
    o[r + 2] = p0 * d + p1 * m6 + p2 * m10;
    o[r + 3] = p0 * x + p1 * y + p2 * z + p[r + 3];
  }
  return o;
}
let gD = null;
let gBase = 0;
/** Escreve um osso na ficha da pessoa, já descontando onde a junta fica no molde. */
function grava(o, m, x, y, z, l, c = 1, s = 0, sy = 1) {
  const i = gBase + o * 12;
  const sx = l[0];
  const sz = l[1];
  for (let r = 0; r < 12; r += 4) {
    const u = m[r] * sx;
    const w = m[r + 1] * sy;
    const a = u * c - w * s;
    const b = u * s + w * c;
    const g = m[r + 2] * sz;
    gD[i + r] = a;
    gD[i + r + 1] = b;
    gD[i + r + 2] = g;
    gD[i + r + 3] = m[r + 3] - a * x - b * y - g * z;
  }
}
const k0 = new THREE.Color();
const cores = new Map();
const lin = (h) => {
  let c = cores.get(h);
  if (!c) {
    k0.set(h);
    cores.set(h, (c = [k0.r, k0.g, k0.b]));
  }
  return c;
};
/** O tom que a gente escolhe é o que se vê; a luz quente do jogo puxa para o laranja, então a tinta entra um pouco mais fria. */
const tomDePele = (h) => {
  const c = lin(h);
  const m = (c[0] + c[1] + c[2]) / 3;
  return [m + (c[0] - m) * 0.8, m + (c[1] - m) * 0.8 + 0.002, m + (c[2] - m) * 0.8];
};

// ---------------------------------------------------------------- shader
const DECL = `uniform highp sampler2D gente, rostos; attribute vec4 osso, extra; attribute vec3 dF; attribute float linha, idc;
  int gL; vec4 gA, gB, gC; vec3 gP, gN;
  #define LER(i) texelFetch(gente, ivec2(i, gL), 0)
`;
const OSSOS = `gL = int(linha + .5); gP = position + dF*LER(${F.PELE}).w; gN = normal.xyz;
  { int tp = int(osso.w + .5);
    if (idc > .5) { int i = int(idc + .5) - 1; vec4 ca = LER(${F.CARA}); int l = int(ca.z + .5)*2; vec4 d = texelFetch(rostos, ivec2(i, l), 0); gP += d.xyz + normal.xyz*d.w;
      if (tp == ${T.ROSTO}) { gN = normalize(gN + texelFetch(rostos, ivec2(i, l + 1), 0).xyz); gP += texelFetch(rostos, ivec2(i, 40), 0).xyz*ca.x + texelFetch(rostos, ivec2(i, 41), 0).xyz*ca.y; if (ca.w > .5) gP += gN*.0035; } }
    if (tp == ${T.CASCA}) gP += gN*extra.x*LER(${F.TINTA}).w;
    if (tp == ${T.PELE}) { float s = position.x >= 0. ? 1. : -1., m = LER(${F.CIMA}).w, ox = LER(${F.BAIXO}).w;
      if (osso.x > 3.5 && osso.x < 9.5) { vec3 e = vec3(s*${SN.toFixed(5)}, -${CS.toFixed(5)}, 0.), o = vec3(s*ox, 1.42, -.01); float t = dot(gP - o, e); if (m > .1) gP = mix(gP, o + e*t, .30*smoothstep(m - .01, m - .04, t)); }
      else if (osso.x > 9.5 && position.y > .2) { float b = LER(${F.IRIS + 1}).x; gP.xz = mix(gP.xz, vec2(s*${SK.coxaX}, 0.), .22*smoothstep(b + .015, b + .06, gP.y)); } }
    ${HEROI_OSSOS(F)}
    int a = int(osso.x + .5)*3, b = int(osso.y + .5)*3; float w = osso.z/255.; gA = mix(LER(b), LER(a), w); gB = mix(LER(b+1), LER(a+1), w); gC = mix(LER(b+2), LER(a+2), w); }`;
const VERTICE = (v) =>
  v
    .replace(
      '#include <common>',
      `#include <common>\n${DECL} attribute vec4 c1, c2, c3; attribute vec2 uvm, uvP; ${HEROI_V}
    flat varying vec4 vC1, vC2, vC3, vT; varying vec3 vB, vNr; varying vec2 vU, vE, vP; varying float vArm; flat varying float vOx;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `${OSSOS} vec3 objectNormal = normalize(vec3(dot(gA.xyz, gN), dot(gB.xyz, gN), dot(gC.xyz, gN)));`,
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.)));
    if (int(osso.w + .5) == ${T.PANO} && extra.w > .001) { // calça: o que estiver acima da barra da camisa, nesta pose, encolhe para dentro dela
      vec4 a = LER(0), b = LER(1), c = LER(2); mat3 R = mat3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z); vec3 t = vec3(a.w, b.w, c.w), L = ((transformed - t)*R)/vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])); float h = LER(58).w;
      L.xz = mix(L.xz, vec2(0., .002) + L.xz*vec2(.80, .85), smoothstep(h - .025, h + .02, L.y)*smoothstep(.21, .13, L.z)); transformed = R*L + t; }
    else if (int(osso.w + .5) == ${T.PANO} && osso.x + osso.y + osso.z < .5) { // barra da camisa: olha as duas coxas e sai de dentro delas, para fora do corpo, escorregando um pouco para o joelho
      vec4 cx = LER(58); float g = .04*max(LER(${F.PELE}).w, 0.); vec2 d = normalize(vec2(position.x, position.z + .01));
      for (int q = 0; q < 2; q++) { float s = q == 0 ? 1. : -1.; int o = q == 0 ? 30 : 39; vec4 a = LER(o), b = LER(o + 1), c = LER(o + 2); mat3 R = mat3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z); vec3 t = vec3(a.w, b.w, c.w), L = ((transformed - t)*R)/vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2]));
        vec2 r = vec2(L.x*s > ${SK.coxaX} ? cx.y : .12, d.y > 0. ? cx.x : cx.z) + g, p = vec2(L.x*s - ${SK.coxaX}, L.z)/r, v = vec2(d.x*s, d.y)/r, p2 = p*p; if (dot(p2, p2) >= 1.) continue;
        float A = dot(v, v), h = dot(p, v), e = (sqrt(max(h*h - A*(dot(p, p) - 1.4142), 0.)) - h)/A; for (int i = 0; i < 2; i++) { vec2 k = p + v*e, k3 = k*k*k; e -= (dot(k3, k) - 1.)/(4.*dot(k3, v)); }
        e = max(e, 0.)*smoothstep(1.03, .93, L.y); L.x += d.x*e; L.z += d.y*e; L.y -= e*.4; transformed = R*L + t; } }
    vC1 = c1; vC2 = c2; vC3 = c3; vT = vec4(osso.w, extra.z*255., LER(${F.PE}).w, extra.w*255.); vB = position; vNr = normal.xyz; vU = uvm; vE = extra.xy; vP = uvP*2. - .5; vOx = LER(${F.BAIXO}).w;
    { bvec2 br = bvec2(osso.x > 3.5 && osso.x < 9.5, osso.y > 3.5 && osso.y < 9.5); float w = osso.z/255.; vArm = (br.x ? w : 0.) + (br.y ? 1. - w : 0.); if (LER(57).z > .5) vArm -= 10.; } // primeira pessoa: só os braços
    #ifdef HEROI_
      if (int(osso.w + .5) == ${H.MECHA}) vNr = vec3(mBoca.xy, 0.);
    #endif
    #ifdef CARA_
      vCara = LER(${F.CARA}); vIris = LER(${F.IRIS});
    #endif
    #ifdef CABELO_
      vCab = LER(${F.CABELO}); vTin = LER(${F.TINTA}); vPel = LER(${F.PELE}).rgb;
    #endif`,
    )
    .replace(
      'void main() {',
      `#ifdef CARA_
      flat varying vec4 vCara, vIris;
    #endif
    #ifdef CABELO_
      flat varying vec4 vCab, vTin; flat varying vec3 vPel;
    #endif
    void main() {`,
    );
const COMUM = `
    precision highp sampler2DArray; uniform sampler2DArray relevos, panos, heroi;
    flat varying vec4 vC1, vC2, vC3, vT; varying vec3 vB, vNr; varying vec2 vU, vE, vP; varying float vArm; flat varying float vOx;
    float ruF(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
    float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(ruF(i), ruF(i + vec2(1, 0)), f.x), mix(ruF(i + vec2(0, 1)), ruF(i + 1.), f.x), f.y); }
    // a tela da roupa: 1,2 m; frente à esquerda, costas à direita, mangas na faixa de baixo (ver panos.js)
    vec2 naTela(vec3 p, vec3 n) {
      float s = p.x >= 0. ? 1. : -1.;
      if (vArm > .5 || (vArm < -5. && vArm > -9.5)) { vec3 r = p - vec3(s*vOx, 1.42, -.01); float t = dot(r, vec3(s*${SN.toFixed(5)}, -${CS.toFixed(5)}, 0.)), a = atan(r.z, dot(r, vec3(s*${CS.toFixed(5)}, ${SN.toFixed(5)}, 0.))); return vec2(clamp(t/.6, 0., 1.)*.5 + (s < 0. ? .5 : 0.), (a*.159155 + .5)*.285); }
      return vec2(n.z > 0. ? clamp((p.x + .3)/1.2, .002, .498) : .5 + clamp((.3 - p.x)/1.2, .002, .498), .29 + clamp((p.y - .75)/1.2, 0., .709));
    }
    vec2 naPerna(vec3 p) { float s = p.x >= 0. ? 1. : -1., a = atan(p.z, (p.x - s*.095)*s); return vec2((s < 0. ? .5 : 0.) + (a*.159155 + .5)*.5, clamp((p.y - .05)/1.05, 0., 1.)); }
    vec4 pinta(vec2 q, float c, vec2 dx, vec2 dy) { return c > 99.5 ? textureGrad(heroi, vec3(q, c - 100.), dx, dy) : textureGrad(panos, vec3(q, c), dx, dy); }
    #ifdef CARA_
      uniform sampler2DArray caras; flat varying vec4 vCara, vIris;
    #endif
    #ifdef CABELO_
      uniform sampler2DArray couros, cartas; flat varying vec4 vCab, vTin; flat varying vec3 vPel;
      float couro(vec2 u) { int c = int(vCab.w + .5) & 63; return texture(couros, vec3(u, float(c/4)))[c % 4]; }
      float estampa(vec2 u) { return texture(couros, vec3(u, 2.)).a; }
    #endif ${HEROI_F}`;
const COR = `
    if (vArm < -9.1) discard;
    int tp = int(vT.x + .5); vec3 tom; float asp = .85, mtl = 0., pele = 0.; vec3 brilho_ = vec3(0.); vec4 rl = vec4(.5, .5, .5, 0.);
    #if !defined(FIOS_)
      if (vT.y < 200.) rl = texture(relevos, vec3(vU, vT.y));
    #endif
    vec2 tx = dFdx(vB.xy)/1.2, ty = dFdy(vB.xy)/1.2;
    #if defined(HEROI_)
${HEROI_COR(T)}
    #elif defined(FIOS_)
      if (tp == ${T.CASCA}) {
        float h = couro(vU), L = smoothstep(.36, 1., h), alt = vE.x; vec2 g = vU*430. + vec2(sin(alt*7. + vU.y*300.), cos(alt*6. + vU.x*280.))*.42; vec2 q = floor(g); float n = ruF(q), r = length(fract(g) - .5), cacho = ruido(vU*104.)*.65 + ruido(vU*61. + 7.)*.35, topo = L*(.30 + .75*cacho)*(.80 + .20*n), px = length(fwidth(vU))*430.;
        float fio = step(alt, topo + .04)*(1. - smoothstep(-.12, .12, r - mix(.82, .26, clamp(alt/max(topo, .05), 0., 1.)))), media = clamp((L*(.26 + .75*cacho) - alt)*5. + .5, 0., 1.)*mix(1., .55, alt); float cob = mix(fio, media, smoothstep(.45, 1.1, px));
        if (L < .02 || cob < .06) discard; diffuseColor.a = cob;
        vec3 ra = vCab.rgb, po = vTin.rgb; tom = mix(ra, po, smoothstep(.15, .55, alt)); if (vCab.w > 63.5) tom = mix(tom, vCab.rgb*.6, estampa(vU)); tom *= (.30 + .75*alt + .35*cacho*cacho)*mix(.75 + .5*n, 1., smoothstep(.45, 1.1, px)); asp = .55;
      } else {
        vec4 t = texture(cartas, vec3(vU, vT.y)); if (t.g < .25) discard; diffuseColor.a = smoothstep(.25, .7, t.g); tom = mix(vCab.rgb, vTin.rgb, smoothstep(1.72, 1.52, vB.y)*step(.001, vTin.w))*t.r*t.r*3.2*vE.y; asp = .5;
      }
    #elif defined(CARA_)
      if (tp == ${T.OLHO}) {
        vec2 e = vNr.xy - vec2(vCara.x*0. + vIris.w, 0.); float r = length(e), n = ruido(vec2(atan(e.y, e.x)*14., r*30.)); vec3 br = vec3(.62, .56, .52)*(1. - .35*smoothstep(.55, .95, abs(vNr.x))); br = mix(br, vec3(.45, .12, .09), .22*smoothstep(.5, .95, abs(vNr.x))*ruido(vNr.xy*40.));
        vec3 ir = vIris.rgb*(1.3 + 1.6*n)*(.7 + .9*smoothstep(.1, .36, r)); tom = mix(ir, br, smoothstep(.375, .43, r)); tom = mix(vec3(.004), tom, smoothstep(.15, .19, r)); tom *= mix(.32, 1., smoothstep(.62, .05, vNr.y)); asp = .05; rl = vec4(.5, .5, .5, 0.);
      } else if (vE.x > .5) { tom = vec3(.10, .018, .016); asp = .4; }
      else {
        vec4 r = texture(caras, vec3(vU, vCara.z)); vec3 k = r.rgb*r.rgb; tom = mix(vPel*k*2., k, r.a); asp = mix(.66, .36, rl.a); pele = 1. - r.a;
        float h = couro(vU), c = pow(clamp(h/.34, 0., 1.), .60), n = ruF(floor(vU*900.))*.5 + ruF(floor(vU*520.))*.5; vec3 cb = mix(vCab.rgb, vTin.rgb, .55*smoothstep(.45, 1., h)); if (vCab.w > 63.5) cb = mix(cb, vCab.rgb*.6, estampa(vU));
        tom = mix(tom, cb*(.55 + .6*n), clamp(c*1.08 - (1. - c)*.55*n, 0., 1.)*smoothstep(0., .03, h)); if (c > .5) { asp = .7; pele = 0.; }
        if (vCara.w > .5 && !(abs(vB.y - 1.666) < .0165 && vB.z > .05 && abs(vB.x) < .056)) { tom = vC1.rgb*(.8 + .4*ruido(vB.xy*vec2(900., 500.))); asp = .95; pele = 0.; }
        #ifndef LONGE
          if (vT.z > -.5 && vB.y < 1.57) { float i = 1. - pinta(naTela(vB, vNr), vT.z, tx, ty).r; tom = mix(tom, tom*vec3(.10, .13, .15) + vec3(.004, .006, .007), i*.93); }
        #endif
      }
    #else
      if (tp == ${T.PELE}) { tom = mix(vPele, vC1.rgb, rl.a); asp = .56; pele = 1.; if (vC1.w > .5) { asp = mix(asp, .9, rl.a); pele = 1. - rl.a; }
        #ifndef LONGE
          if (vT.z > -.5) { float i = 1. - pinta(naTela(vB, vNr), vT.z, tx, ty).r; i *= pele; tom = mix(tom, tom*vec3(.10, .13, .15) + vec3(.004, .006, .007), i*.93); }
        #endif
      } else if (tp == ${T.PANO}) {
        vec3 a = vC1.rgb, b = vC2.rgb; if (vC1.w > .5) { vec4 t = pinta(vT.w > .5 ? naPerna(vB) : naTela(vB, vNr), vC1.w, tx, ty); a = mix(mix(a, b, t.g), vC3.rgb, t.b)*t.r*2.; } tom = mix(a, b, rl.a*step(-.5, vC3.w)); asp = vC2.w;
        #ifndef LONGE
          vec2 f = vU*vec2(520., 700.); tom *= .90 + .20*ruido(f); 
        #endif
        if (!gl_FrontFacing) tom *= .35;
      } else if (tp == ${T.SAPATO}) { float a = rl.a; tom = a < .25 ? vC1.rgb : a < .62 ? vC2.rgb : a < .87 ? (vC3.w > .5 ? vPele : vec3(.62)) : vC3.rgb; asp = a < .25 ? vC2.w : .6; float s = smoothstep(.05, .0, vB.y)*(.35 + .5*ruido(vB.zx*90.)); tom = mix(tom, vec3(.16, .12, .08), s*.55); }
      else {
        tom = vE.x < .25 ? vC1.rgb : vE.x < .75 ? vC2.rgb : vC3.rgb; asp = vC2.w; mtl = 0.;
        if (vC1.w > .5 && all(greaterThan(vP, vec2(.01))) && all(lessThan(vP, vec2(.99)))) { vec4 t = pinta(vP, vC1.w, dFdx(vP), dFdy(vP)); tom = mix(mix(tom, vC2.rgb, t.g), vC3.rgb, t.b)*t.r*2.; }
        if (tp == ${T.METAL}) { mtl = 1.; asp = vC2.w; tom *= .75 + .5*ruido(vB.xy*700.); } else if (tp == ${T.VISOR}) { mtl = .9*step(.5, vC3.w); asp = .05; } else if (tp == ${T.TELA}) { vec2 u = vU; float l = step(.82, u.y) + step(.5, fract(u.y*7.))*step(abs(u.x - .5), .38)*.5; tom = vec3(.01); brilho_ = mix(vec3(.05, .09, .16), vec3(.5, .75, .95), l*.8)*1.1; }
        else if (tp == ${T.BOLA}) { vec3 p = abs(normalize(vB)); float d = max(dot(p, vec3(0., .5257, .8507)), max(dot(p, vec3(.5257, .8507, 0.)), dot(p, vec3(.8507, 0., .5257)))); tom = mix(vC1.rgb, vC2.rgb, smoothstep(.930, .938, d)); tom *= .8 + .3*ruido(vB.xy*60.); asp = .5; }
        else if (tp == ${T.BICHO}) { vec2 q = vB.zy*vec2(260., 90.) + ruido(vB.zy*30.)*6.; float p = ruido(q)*.6 + ruido(q*2.3 + vB.x*90.)*.4; tom = mix(mix(vC1.rgb, vC2.rgb, smoothstep(.04, .46, vE.x)), vC3.rgb, smoothstep(.56, .82, vE.x)); tom *= (.72 + .5*p)*(.86 + .28*ruido(vB.zy*14.)); asp = vE.x > .95 ? .12 : .8; }
        else asp = .75;
      }
    #endif
    float oc = rl.b*2.*vE.y; diffuseColor.rgb = tom*mix(1., min(oc, 1.25), .8);`;
const NORMAL = `#include <normal_fragment_maps>
    #if !defined(LONGE) && !defined(FIOS_)
      { vec2 rg = rl.rg*2. - 1.; rg *= tp == ${T.PELE} || tp == ${T.ROSTO} || tp == ${H.PELE} ? 1.15 : 1.35; float f = 1.; 
        if (pele > .5) { float e = 1./max(length(fwidth(vB))*900., 1.); vec2 g = vU*(tp == ${T.ROSTO} || tp == ${H.PELE} ? 700. : 520.); rg += (vec2(ruido(g), ruido(g + 37.)) - .5)*(tp == ${H.PELE} ? .16 : .34)*min(e, 1.); }
        vec3 d1 = dFdx(-vViewPosition), d2 = dFdy(-vViewPosition); vec2 u1 = dFdx(vU), u2 = dFdy(vU); vec3 p2 = cross(d2, normal), p1 = cross(normal, d1), tt = p2*u1.x + p1*u2.x, bb = p2*u1.y + p1*u2.y; float iv = inversesqrt(max(dot(tt, tt), dot(bb, bb)) + 1e-22);
        if (tp != ${T.OLHO} && dot(rg, rg) > 1e-5) normal = normalize(tt*iv*rg.x + bb*iv*rg.y + normal*sqrt(max(1. - dot(rg, rg), .05))); }
    #endif${HEROI_NORMAL}`;
const LUZ_DA_PELE = `
    reflectedLight.indirectDiffuse *= min(oc, 1.);
    { vec3 nn = normal, vv = normalize(vViewPosition); float be = pow(1. - clamp(dot(nn, vv), 0., 1.), 3.);
      #if NUM_DIR_LIGHTS > 0
        float nl = dot(nn, directLight.direction); if (pele > .3) reflectedLight.directDiffuse += directLight.color*diffuseColor.rgb*vec3(.10, .035, .02)*RECIPROCAL_PI*smoothstep(-.4, .2, nl)*(1. - smoothstep(.05, .6, nl))*3.14;
      #endif
      reflectedLight.indirectDiffuse *= 1. + be*(pele > .3 ? .5 : .8);
      #ifdef STANDARD
        reflectedLight.indirectSpecular *= mix(.35*min(oc, 1.), 1., mtl);
      #endif
    }`;
const FRAGMENTO = (f) =>
  f
    .replace('#include <common>', `#include <common>${COMUM}\n flat varying vec3 vPele;`)
    .replace('#include <color_fragment>', COR)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = asp;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mtl; totalEmissiveRadiance += brilho_;')
    .replace('#include <normal_fragment_maps>', NORMAL)
    // o reflexo entra só no brilho: a luz difusa do céu já vem da luz do ambiente
    .replace(
      '#include <lights_fragment_maps>',
      THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, ''),
    )
    .replace('#include <aomap_fragment>', LUZ_DA_PELE);
const VERTICE_P = (v) =>
  VERTICE(v)
    .replace('flat varying float vOx;', 'flat varying float vOx; flat varying vec3 vPele;')
    .replace('vC1 = c1;', `vPele = LER(${F.PELE}).rgb; vC1 = c1;`);

// quem está longe: uma malha só, pintada por zona
const LONGE_V = (v) =>
  v
    .replace(
      '#include <common>',
      `#include <common>\n${DECL} flat varying vec3 vPele, vCi, vBa, vPe, vCa; flat varying vec3 vLim; varying vec3 vB; varying float vZ, vArm;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `${OSSOS} vec3 objectNormal = normalize(vec3(dot(gA.xyz, gN), dot(gB.xyz, gN), dot(gC.xyz, gN)));`,
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.))); vB = position; vZ = osso.w; vArm = osso.x > 3.5 && osso.x < 9.5 ? 1. : 0.;
    vPele = LER(${F.PELE}).rgb; vec4 a = LER(${F.CIMA}); vCi = a.rgb; vec4 b = LER(${F.BAIXO}); vBa = b.rgb; vPe = LER(${F.PE}).rgb; vCa = LER(${F.TINTA}).rgb; vLim = vec3(a.w, LER(${F.IRIS + 1}).x, b.w);`,
    );
const LONGE_F = (f) =>
  f
    .replace(
      '#include <common>',
      '#include <common>\n flat varying vec3 vPele, vCi, vBa, vPe, vCa, vLim; varying vec3 vB; varying float vZ, vArm;',
    )
    .replace(
      '#include <color_fragment>',
      `{ int z = int(vZ + .5); vec3 c = z == 0 ? vPele : z == 1 ? vCi : z == 2 ? vBa : z == 3 ? vPe : vCa; float s = vB.x >= 0. ? 1. : -1.;
      if (z == 1 && vArm > .5 && dot(vB - vec3(s*vLim.z, 1.42, -.01), vec3(s*${SN.toFixed(4)}, -${CS.toFixed(4)}, 0.)) > vLim.x) c = vPele; if (z == 2 && vB.y < vLim.y) c = vPele; diffuseColor.rgb = c*(.80 + .2*smoothstep(.2, 1.5, vB.y)); }`,
    );
const SOMBRA_V = `${DECL.replace('attribute vec4 osso, extra;', 'attribute vec4 osso; const vec4 extra = vec4(0.);')} uniform vec3 sol; varying float vF;
  void main(){ ${OSSOS} vec3 p = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.))); vec4 c = LER(${F.CHAO});
    float t = max(0., (p.y - c.x - c.y*(p.z - c.z))/(sol.y - c.y*sol.z)); p -= sol*t; p.y += .035; vF = c.w; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); if (c.w < .02) gl_Position = vec4(0., 0., 2., 1.); }`;

// ---------------------------------------------------------------- dados do pacote
function camadas(folhas, n) {
  const t = new THREE.DataArrayTexture(folhas, n, n, folhas.length / (n * n * 4));
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
}
/** Imagem 1024² com os quatro canais lado a lado → uma camada RGBA de 512². */
function quatro(im, d, o) {
  const N = 512;
  const p = im.data;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const a = (y * 1024 + x) * 4;
      const i = o + (y * N + x) * 4;
      d[i] = p[a];
      d[i + 1] = p[a + 2048];
      d[i + 2] = p[a + 2097152];
      d[i + 3] = p[a + 2099200];
    }
}

export class Elenco {
  constructor(cena, { max: gente = 128, envMap = null } = {}) {
    this.cena = cena;
    this.max = gente;
    this.raio = [8, 24];
    this.panos = new Panos();
    this.d = new Float32Array(LARG * 4 * gente);
    const t = (this.t = new THREE.DataTexture(this.d, LARG, gente, THREE.RGBAFormat, THREE.FloatType));
    t.needsUpdate = true;
    this.u = {
      gente: { value: t },
      rostos: { value: null },
      relevos: { value: null },
      caras: { value: null },
      couros: { value: null },
      cartas: { value: null },
      panos: { value: this.panos.t },
      heroi: { value: this.panos.h },
      ...HEROI,
    };
    this.envMap = envMap;
    this.pecas = new Map();
    this.raiz = new THREE.Matrix4();
    this.eul = new THREE.Euler();
    this.J = Array.from({ length: 12 }, M);
    this.chao = [0, 0, 0, 0];
    this.dist = 5;
    this.sombraLigada = true;
    this.fio = 0;
    // sombra de contato: uma manchinha escura embaixo de cada corpo e veículo
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(8,7,10,.62)');
    gr.addColorStop(0.5, 'rgba(8,7,10,.34)');
    gr.addColorStop(1, 'rgba(8,7,10,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    this.contato = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      160,
    );
    this.contato.frustumCulled = false;
    this.contato.renderOrder = 1;
    cena.add(this.contato);
    this.comeca();
  }

  _mat(tipo, longe) {
    const nome = tipo + (longe ? 'L' : '');
    const feito = (this._mats ??= {})[nome];
    if (feito) return feito;
    const m = longe
      ? new THREE.MeshLambertMaterial({
          side: tipo === 'corpo' || /fios/i.test(tipo) ? THREE.DoubleSide : THREE.FrontSide,
        })
      : new THREE.MeshStandardMaterial({
          envMap: this.envMap,
          envMapIntensity: 0.9,
          side: tipo === 'corpo' || /fios/i.test(tipo) ? THREE.DoubleSide : THREE.FrontSide,
        });
    if (/fios/i.test(tipo) && !longe)
      Object.assign(m, {
        alphaToCoverage: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.ZeroFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }); // a borda some aos poucos sem furar o canvas
    m.defines = {
      ...(m.defines ?? {}),
      ...(longe ? { LONGE: 1 } : {}),
      ...(tipo === 'cara'
        ? { CARA_: 1, CABELO_: 1 }
        : tipo === 'fios'
          ? { FIOS_: 1, CABELO_: 1 }
          : tipo === 'heroi'
            ? { HEROI_: 1, CARA_: 1, CABELO_: 1 }
            : tipo === 'heroiFios'
              ? { HEROI_: 1, FIOS_: 1, CARA_: 1, CABELO_: 1 }
              : {}),
    };
    return (this._mats[nome] = ilumina(m, {
      vertice: VERTICE_P,
      fragmento: FRAGMENTO,
      uniforms: this.u,
      chave: 'gente' + nome,
    }));
  }

  /** Abre o pacote e monta tudo. aoAndar(0..1) entre um passo e outro. */
  async prepara(aoAndar = () => {}) {
    const { meta, v } = pacote('gente');
    const N = 512;
    const C = N * N * 4;
    const folga = () => new Promise((f) => setTimeout(f));
    this.meta = meta;
    this.ID = Object.fromEntries(meta.nomes.map((n, i) => [n, i]));
    this.corte = Object.fromEntries(meta.cortes.map((n, i) => [n, i]));
    const q = v.rostos;
    const tb = new Float32Array(1002 * 42 * 4);
    for (let i = 0; i < 1002; i++)
      for (let l = 0; l < 42; l++)
        for (let k = 0; k < 4; k++) tb[(l * 1002 + i) * 4 + k] = (q[i * 168 + l * 4 + k] / 32000) * meta.escRosto[l];
    const tr = new THREE.DataTexture(tb, 1002, 42, THREE.RGBAFormat, THREE.FloatType);
    tr.needsUpdate = true;
    this.u.rostos.value = tr;
    const nr = meta.relevos;
    const rel = new Uint8Array(C * nr);
    const cou = new Uint8Array(C * 3);
    const car = new Uint8Array(C * 20);
    const cta = new Uint8Array(C * 6);
    const total = nr + 3 + 5 + 2;
    let feito = 0;
    const anda = async () => {
      aoAndar(++feito / total);
      await folga();
    };
    const lote = async (n, f) => {
      for (let i = 0; i < n; i += 4) {
        await Promise.all(
          Array.from({ length: min(4, n - i) }, async (_, k) => {
            await f(i + k);
            await anda();
          }),
        );
      }
    };
    await lote(nr, async (i) => quatro(await pixels('gente-r' + i), rel, i * C));
    await lote(3, async (i) => quatro(await pixels('gente-c' + i), cou, i * C));
    await lote(5, async (s) => {
      const p = (await pixels('gente-f' + s)).data;
      for (let c = 0; c < 4; c++)
        for (let y = 0, o = (s * 4 + c) * C; y < N; y++)
          for (let x = 0; x < N; x++, o += 4) {
            const a = (y * 2048 + c * N + x) * 4;
            car[o] = p[a];
            car[o + 1] = p[a + 1];
            car[o + 2] = p[a + 2];
            car[o + 3] = p[a + 4194304];
          }
    });
    await lote(2, async (s) => {
      const p = (await pixels('gente-h' + s)).data;
      for (let c = 0; c < 4 && s * 4 + c < 6; c++)
        for (let y = 0, o = (s * 4 + c) * C; y < N; y++)
          for (let x = 0; x < N; x++, o += 4) {
            const a = (y * 2048 + c * N + x) * 4;
            cta[o] = p[a];
            cta[o + 1] = p[a + 4194304];
            cta[o + 3] = 255;
          }
    });
    this.u.relevos.value = camadas(rel, N);
    this.u.couros.value = camadas(cou, N);
    this.u.caras.value = camadas(car, N);
    this.u.cartas.value = camadas(cta, N);
    for (const nome in meta.pecas)
      for (let l = 0; l < meta.pecas[nome].lods; l++) this._monta(nome, l, meta.pecas[nome], v);
    await this.panos.prepara(async () => {
      await folga();
    });
    const h = (this.heroi = await carregaHeroi());
    if (h)
      for (const nome in h.meta.pecas)
        for (let l = 0; l < h.meta.pecas[nome].lods; l++) this._monta(nome, l, h.meta.pecas[nome], h.v);
    this.pronto = true;
    return this;
  }
  _monta(nome, lod, i, v) {
    const k = `${nome}.${lod}.`;
    const p = v[k + 'p'];
    const n = p.length / 3;
    const g = new THREE.InstancedBufferGeometry();
    const pos = new Float32Array(n * 3);
    const nor = new Int8Array(n * 4);
    const osso = new Uint8Array(n * 4);
    const ex = new Uint8Array(n * 4);
    const o = v[k + 'o'];
    const e = v[k + 'e'];
    const nn = v[k + 'n'];
    const perna = PERNAS.has(nome.slice(0, -1)) ? 1 : 0;
    const cam = i.camada < 0 ? 255 : i.camada;
    const avental = nome.startsWith('avental');
    let tipos = 0;
    for (let j = 0; j < n; j++) {
      for (let c = 0; c < 3; c++) {
        pos[j * 3 + c] = p[j * 3 + c] * i.e + i.c[c];
        nor[j * 4 + c] = nn[j * 3 + c];
        osso[j * 4 + c] = o[j * 3 + c];
      }
      osso[j * 4 + 3] = e[j * 3 + 2];
      ex[j * 4] = e[j * 3];
      ex[j * 4 + 1] = e[j * 3 + 1];
      ex[j * 4 + 2] = cam;
      ex[j * 4 + 3] = perna;
      tipos |= 1 << e[j * 3 + 2];
      if (avental) {
        const q = max(0, min(1, (1.02 - pos[j * 3 + 1]) / 0.14));
        pos[j * 3] *= 1 + 0.12 * q;
        if (pos[j * 3 + 2] > -0.03) pos[j * 3 + 2] += 0.034 * q;
      }
    } // a saia do avental cai por fora da coxa
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uvm', new THREE.BufferAttribute(v[k + 'u'], 2, true));
    g.setAttribute('osso', new THREE.BufferAttribute(osso, 4));
    g.setAttribute('extra', new THREE.BufferAttribute(ex, 4, true));
    if (v[k + 'd']) {
      const d = v[k + 'd'];
      const f = new Float32Array(n * 3);
      for (let j = 0; j < n * 3; j++) f[j] = d[j] * i.d;
      g.setAttribute('dF', new THREE.BufferAttribute(f, 3));
    }
    if (v[k + 'k']) g.setAttribute('idc', new THREE.BufferAttribute(Float32Array.from(v[k + 'k']), 1));
    if (v[k + 'P']) g.setAttribute('uvP', new THREE.BufferAttribute(v[k + 'P'], 2, true));
    for (const [q, a] of [
      ['mp', 'mPisca'],
      ['mb', 'mBoca'],
      ['mr', 'mRiso'],
    ])
      if (v[k + q]) {
        const f = new Float32Array(n * 3);
        const w = v[k + q];
        for (let j = 0; j < n * 3; j++) f[j] = w[j] * i[q];
        g.setAttribute(a, new THREE.BufferAttribute(f, 3));
      }
    g.setIndex(new THREE.BufferAttribute(v[k + 'i'], 1));
    if (!lod) this._mede(nome, pos, osso, perna);
    const longe = nome.startsWith('longe');
    const cabeca = tipos & (1 << T.ROSTO);
    const fios = tipos & ((1 << T.CASCA) | (1 << T.FIO));
    const q = longe ? this.max : /^heroi/.test(nome) ? 4 : lod ? 72 : 40;
    if (longe) {
      const m = (this._ml ??= ilumina(new THREE.MeshLambertMaterial(), {
        vertice: LONGE_V,
        fragmento: LONGE_F,
        uniforms: this.u,
        chave: 'genteX',
      }));
      const s = new THREE.InstancedBufferGeometry();
      for (const a in g.attributes) s.setAttribute(a, g.attributes[a]);
      s.setIndex(g.index);
      this._poe(nome, g, m, q, true);
      this._ms ??= Object.assign(
        new THREE.ShaderMaterial({
          uniforms: { sol: { value: SOL }, gente: this.u.gente, rostos: this.u.rostos, forca: FORCA_SOMBRA },
          vertexShader: SOMBRA_V,
          fragmentShader:
            'uniform float forca; varying float vF; void main(){ if (vF*forca < .02) discard; gl_FragColor = vec4(.035,.03,.05, .55*vF*forca); }',
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
        {
          stencilWrite: true,
          stencilRef: 1,
          stencilFunc: THREE.NotEqualStencilFunc,
          stencilZPass: THREE.ReplaceStencilOp,
        },
      );
      const b = this._poe('sombra' + nome.at(-1), s, this._ms, q, true);
      b.o.renderOrder = 1;
      b.o.receiveShadow = false;
      return;
    }
    this._poe(
      nome + '.' + lod,
      g,
      this._mat(
        nome === 'heroi' ? 'heroi' : /^heroi/.test(nome) ? 'heroiFios' : cabeca ? 'cara' : fios ? 'fios' : 'corpo',
        lod > 0,
      ),
      q,
    );
  }
  /** Calça: até onde a coxa vai para a frente, para o lado e para trás. Camisa: onde a barra acaba. O shader usa para um não furar o outro. */
  _mede(nome, p, o, perna) {
    let f = 0;
    let l = 0;
    let t = 0;
    const R = new Float32Array(8).fill(9);
    for (let j = 0, n = p.length / 3; j < n; j++) {
      const x = p[j * 3];
      const y = p[j * 3 + 1];
      const z = p[j * 3 + 2];
      if (perna) {
        if (y > 0.74 && y < 0.93) {
          f = max(f, z);
          t = max(t, -z);
          l = max(l, Math.abs(x) - SK.coxaX);
        }
      } else if (o[j * 4] < 3 && o[j * 4 + 1] < 3 && y > 0.7) {
        const a = Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * 7.99);
        R[a] = min(R[a], y);
      }
    }
    (this.medida ??= {})[nome] = perna ? [f + 0.008, l + 0.007, t + 0.006] : R.sort()[3] + 0.014;
  }
  _poe(nome, g, m, q, soLinha) {
    const p = { nome, g, n: 0, max: q };
    if (soLinha) {
      p.b = new THREE.InstancedBufferAttribute(new Float32Array(q), 1);
      p.b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('linha', p.b);
      p.passo = 1;
    } else {
      p.b = new THREE.InstancedInterleavedBuffer(new Float32Array(q * 13), 13);
      p.b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('linha', new THREE.InterleavedBufferAttribute(p.b, 1, 0));
      g.setAttribute('c1', new THREE.InterleavedBufferAttribute(p.b, 4, 1));
      g.setAttribute('c2', new THREE.InterleavedBufferAttribute(p.b, 4, 5));
      g.setAttribute('c3', new THREE.InterleavedBufferAttribute(p.b, 4, 9));
      p.passo = 13;
    }
    g.instanceCount = 0;
    p.o = new THREE.Mesh(g, m);
    p.o.frustumCulled = false;
    p.o.receiveShadow = true;
    p.o.visible = false;
    this.cena.add(p.o);
    this.pecas.set(nome, p);
    return p;
  }

  comeca() {
    for (const p of this.pecas.values()) p.n = 0;
    this.n = 0;
    this.contato.count = 0;
    this.longe = false;
    this.panos.quadro();
  }
  /** Quem for desenhado daqui em diante está longe: sem sombra projetada. */
  daquiPraLonge() {
    this.longe = true;
  }
  termina() {
    for (const p of this.pecas.values()) {
      p.o.visible = p.n > 0;
      p.g.instanceCount = p.n;
      if (p.n) {
        p.b.clearUpdateRanges();
        p.b.addUpdateRange(0, p.n * p.passo);
        p.b.needsUpdate = true;
      }
    }
    if (this.n) this.t.needsUpdate = true;
    this.contato.instanceMatrix.needsUpdate = true;
  }
  /** Diz de quem são as próximas peças: onde cai a sombra e quanto detalhe merece. dist = até a câmera. */
  dono(d, x, z, dist = 99) {
    this.chao = pisa(d, x, z);
    this.dist = dist;
    return this;
  }
  mancha(x, y, z, w, c, yaw = 0, pitch = 0) {
    if (this.contato.count >= 160) return;
    const m = (this._m ??= new THREE.Matrix4());
    m.makeRotationFromEuler(this.eul.set(pitch, yaw, 0, 'YXZ'));
    const e = m.elements;
    for (let i = 0; i < 3; i++) {
      e[i] *= w;
      e[8 + i] *= c;
    }
    m.setPosition(x, y + 0.03, z);
    this.contato.setMatrixAt(this.contato.count++, m);
  }
  /** Matriz de alguém em pé no mundo. */
  emPe(x, y, z, yaw, inclina = 0, rola = 0) {
    return this.raiz.makeRotationFromEuler(this.eul.set(inclina, yaw, rola, 'YXZ')).setPosition(x, y, z);
  }

  /**
   * v: { rosto, pele, corpo (0 normal, 1 gordo, -0.35 magro), esc, corte, cabelo, tinta, estampa, volume,
   *   cima/baixo/pe: { peca, cor, cor2, cor3, pano, asp }, mais: [{ peca, cor, cor2, cor3, pano, asp }], tat, mascara }
   */
  _receita(v) {
    const id = this.ID[v.rosto] ?? 7;
    const f = id >= 12 ? 1 : 0;
    const S = f ? 'M' : 'H';
    const tem = (n) => (this.pecas.has(n + S + '.0') ? n + S : this.pecas.has(n + 'H.0') ? n + 'H' : n + 'M');
    const pele = tomDePele(v.pele ?? '#8a5a3b');
    const itens = [];
    const c = v.cima;
    const b = v.baixo;
    const s = v.pe;
    const palma = [min(1, pele[0] * 1.35 + 0.1), min(1, pele[1] * 1.3 + 0.055), min(1, pele[2] * 1.25 + 0.04)];
    const roupa = (o, pn, asp) => ({
      c1: lin(o.cor ?? '#888888'),
      pano: pn,
      c2: lin(o.cor2 ?? o.cor ?? '#eeeeee'),
      asp: o.asp ?? asp,
      c3: lin(o.cor3 ?? '#101012'),
      met: o.met ?? 0,
    });
    const poe = (nome, o, so) => itens.push({ nome, so, ...o });
    const corpo = (nome, so) =>
      poe(tem(nome), { c1: palma, pano: null, liso: 0, c2: pele, asp: 0.6, c3: pele, met: 0 }, so);
    const longa = c && /^(camisa|moletom|jaqueta|terno|blusa)$/.test(c.peca);
    const aberta = !c || /^(regata|cropped|vestido)$/.test(c.peca);
    const curta = !b || /^(bermuda|bermudaJeans|short|saia)$/.test(b.peca) || c?.peca === 'vestido';
    if (!longa) corpo('bracos', 'braco');
    if (aberta) {
      const t = c?.peca === 'cropped' || !c ? (c?.cor ?? v.top ?? '#17171a') : c.cor;
      poe(tem('tronco'), { c1: f ? lin(t) : pele, pano: null, liso: f, c2: pele, asp: 0.6, c3: pele, met: 0 });
    }
    if (c) poe(tem(c.peca), roupa(c, c.pano, 0.88), 'braco');
    if (b && c?.peca !== 'vestido') poe(tem(b.peca), roupa(b, b.pano ?? (/eans/.test(b.peca) ? 'jeans' : null), 0.86));
    if (curta) corpo('pernas');
    if (!s || s.peca === 'chinelo') corpo('pes');
    if (s) poe(tem(s.peca), { ...roupa(s, null, 0.6), met: f && s.peca === 'sapato' ? 1 : 0 });
    const he = v.rosto === 'caique' && this.heroi;
    const corte = v.corte ?? (f ? 'longo' : 'disfarcado');
    const carta = {
      longo: 'cabeloLongoM',
      rabo: 'cabeloRaboM',
      coque: 'cabeloCoqueM',
      tranca: 'cabeloTrancaM',
      chanel: 'cabeloChanelM',
      solto: 'cabeloSoltoH',
    }[corte];
    const tapa = (v.mais ?? []).some((x) => /^(bone|chapeu|capacete)/.test(x.peca)) || v.mascara;
    const couro = he
      ? (he.corte[corte] ?? 0) + 16 * (BARBA[v.barba] ?? 0)
      : (this.corte[carta ? 'cheio' : corte === 'careca' ? 'raspado' : corte] ?? 0);
    const volume = he
      ? (v.volume ?? he.volume[corte] ?? 0.014)
      : carta || corte === 'careca' || corte === 'raspado'
        ? 0
        : (v.volume ??
          { curto: 0.012, cheio: 0.024, moicano: 0.022, trancas: 0.007, calvo: 0.007, americano: 0.017 }[corte] ??
          0.014);
    poe(he ? 'heroi' : 'cabeca', { c1: lin(v.mascara ?? '#0c0c0e'), pano: null, c2: pele, asp: 0.9, c3: pele, met: 0 });
    if (he) {
      poe('heroiCilio', { c1: pele, pano: null, c2: pele, asp: 0.5, c3: pele, met: 0 });
      if (volume > 0.002 && !tapa)
        for (const p of volume > 0.012 ? ['heroiCasca', 'heroiMecha'] : ['heroiCasca'])
          poe(p, { c1: pele, pano: null, c2: pele, asp: 0.6, c3: pele, met: 0 });
    } else if (carta && !(v.mais ?? []).some((x) => x.peca === 'capacete'))
      poe(carta, { c1: pele, pano: null, c2: pele, asp: 0.5, c3: pele, met: 0 });
    else if (volume && !tapa) poe('casca', { c1: pele, pano: null, c2: pele, asp: 0.6, c3: pele, met: 0 });
    for (const x of v.mais ?? []) poe(tem(x.peca), { ...roupa(x, x.pano, 0.7), met: x.met ?? 1 });
    const cab = lin(v.cabelo ?? '#14100f');
    const tin = lin(v.tinta ?? v.cabelo ?? '#14100f');
    const d = new Float32Array(44);
    const bota = (t, q, w) => {
      const i = (t - 48) * 4;
      d[i] = q[0];
      d[i + 1] = q[1];
      d[i + 2] = q[2];
      d[i + 3] = w;
    };
    bota(F.PELE, pele, v.corpo ?? 0);
    bota(F.CARA, [0, 0, id], v.mascara ? 1 : 0);
    bota(F.CABELO, cab, couro + (v.estampa ? 64 : 0));
    bota(F.TINTA, tin, carta ? (v.tinta ? 0.01 : 0) : volume);
    bota(
      F.CIMA,
      c ? lin(c.cor ?? '#888888') : f ? lin(v.top ?? '#17171a') : pele,
      longa ? 9 : aberta && c?.peca !== 'cropped' ? 0.02 : 0.17,
    );
    bota(F.BAIXO, b ? lin(b.cor ?? '#444444') : pele, SK.ombroX[f]);
    bota(F.PE, s ? lin(s.cor ?? '#3a3a42') : pele, -1);
    bota(F.IRIS, lin(v.olho ?? IRIS[id]), 0);
    d[(F.IRIS + 1 - 48) * 4] = !b ? 9 : curta ? (b.peca === 'short' ? 0.78 : b.peca === 'saia' ? 0.6 : 0.47) : 0.05;
    d.set((b && this.medida[tem(b.peca)]) || [0.118, 0.085, 0.1], 40);
    d[43] = c ? this.medida[tem(c.peca)] || 9 : 9;
    return {
      d,
      itens,
      f,
      S,
      longa,
      k: v.esc ?? (f ? 0.92 : 1),
      pisca: (this.fio = (this.fio + 2.39) % 6.28),
      maos: { c1: palma, pano: null, liso: 0, c2: pele, asp: 0.6, c3: pele, met: 0 },
      tat: v.tat,
    };
  }

  _ossos(l, raiz, p, k, f) {
    const J = this.J;
    const e = raiz.elements;
    const B = J[0];
    const D = this.d;
    const base = l * LARG * 4;
    const poe = grava;
    gD = D;
    gBase = base;
    const OX = SK.ombroX[f];
    const Q0 = SK.quadril;
    const G = LARGO[f];
    const XO = OX * G[2][0];
    const XC = SK.coxaX * G[0][0]; // raiz vem por colunas
    for (let r = 0; r < 3; r++) {
      B[r * 4] = e[r] * k;
      B[r * 4 + 1] = e[4 + r] * k;
      B[r * 4 + 2] = e[8 + r] * k;
      B[r * 4 + 3] = e[12 + r];
    }
    const H = junta(J[1], B, p.lado, Q0 - p.desce, 0, 0, p.quadY, p.quadZ);
    const Q = junta(J[2], H, 0, 0, 0, p.quadX, 0, 0);
    poe(0, Q, 0, Q0, 0, G[0]);
    const W = junta(J[3], Q, 0, SK.cintura - Q0, SK.z, p.tronco * 0.45, p.giro * 0.4 - p.quadY * 0.5, -p.quadZ * 0.65);
    poe(1, W, 0, SK.cintura, SK.z, G[1]);
    const P = junta(
      J[4],
      W,
      0,
      SK.peito - SK.cintura,
      0,
      p.tronco * 0.55,
      p.giro * 0.6 - p.quadY * 0.5,
      -p.quadZ * 0.35,
    );
    poe(2, P, 0, SK.peito, SK.z, G[2]);
    poe(
      3,
      junta(J[5], P, 0, SK.cabeca - SK.peito, 0.014, p.cabX - (p.tronco + p.quadX) * 0.72, p.cabY, p.cabZ),
      0,
      SK.cabeca,
      0.004,
      G[3],
      1,
      0,
      G[3][0],
    );
    for (let q = 0; q < 2; q++) {
      const s = q ? -1 : 1;
      const d = q * 3;
      const om = q ? p.omD : p.omE;
      const ab = (q ? p.abD : p.abE) + (q ? p.folgaD : p.folgaE) * (f ? 1 : 0.3);
      const g = q ? p.gD : p.gE;
      const ct = q ? p.cotD : p.cotE;
      const ma = q ? p.maoD : p.maoE;
      const tw = -s * (q ? p.tD : p.tE);
      const bx = s * (OX + SN * SK.braco);
      const by = SK.ombroY - CS * SK.braco;
      const A = junta(J[6], P, s * XO, SK.ombroY - SK.peito, 0, om, 0, s * ab);
      const U = g ? junta(J[7], A, 0, 0, 0, 0, -s * g, 0) : A;
      const N = junta(J[8], U, 0, -SK.braco, 0, ct, tw * 0.45, 0);
      const Z = junta(J[9], N, 0, -SK.ante, 0, ma, tw * 0.55, -s * (q ? p.dD : p.dE));
      if (this.pega) for (let i = 0, P2 = this.pega[q]; i < 12; i++) Z[i] = i % 4 === 3 ? P2[i] : P2[i] * k; // mão num lugar exato: volante
      if (this.reto) this._reto(A, N, Z, B, s);
      poe(4 + d, A, s * OX, SK.ombroY, SK.z, G[4], CS, s * SN);
      poe(5 + d, N, bx, by, SK.z, G[5], CS, s * SN);
      poe(
        6 + d,
        Z,
        s * (OX + SN * (SK.braco + SK.ante)),
        SK.ombroY - CS * (SK.braco + SK.ante),
        SK.z,
        G[6],
        CS,
        s * SN,
      );
      const cx = q ? p.cxD : p.cxE;
      const jl = q ? p.jlD : p.jlE;
      const pe = (q ? p.peD : p.peE) ?? max(-0.7, min(0.6, -(cx + jl)));
      const X = junta(J[10], H, s * XC, 0, 0, cx, 0, s * (p.abre + (q ? p.lD : p.lE)));
      poe(10 + d, X, s * SK.coxaX, Q0, 0, G[7]);
      const N2 = junta(J[11], X, 0, -SK.coxa, 0, jl, 0, 0);
      poe(11 + d, N2, s * SK.coxaX, Q0 - SK.coxa, 0, G[8]);
      poe(12 + d, junta(J[9], N2, 0, -SK.canela, 0, pe, 0, 0), s * SK.coxaX, SK.torn, 0, G[9]);
    }
  }
  /** Primeira pessoa: a mão fica onde está e o braço sai reto do punho para o canto de baixo da tela, como a gente vê de verdade. Cotovelo e ombro ficam fora do quadro. */
  _reto(A, N, Z, B, s) {
    const [dx, dy, dz] = this.reto;
    const y0 = B[0] * s * dx + B[1] * dy + B[2] * dz;
    const y1 = B[4] * s * dx + B[5] * dy + B[6] * dz;
    const y2 = B[8] * s * dx + B[9] * dy + B[10] * dz;
    const k = Math.hypot(y0, y1, y2);
    let x0 = N[0];
    let x1 = N[4];
    let x2 = N[8];
    const j = (x0 * y0 + x1 * y1 + x2 * y2) / (k * k);
    x0 -= y0 * j;
    x1 -= y1 * j;
    x2 -= y2 * j;
    const h = k / Math.hypot(x0, x1, x2);
    x0 *= h;
    x1 *= h;
    x2 *= h;
    const z0 = (x1 * y2 - x2 * y1) / k;
    const z1 = (x2 * y0 - x0 * y2) / k;
    const z2 = (x0 * y1 - x1 * y0) / k;
    for (const [m, l] of [
      [N, SK.ante],
      [A, SK.ante + SK.braco],
    ]) {
      m[0] = x0;
      m[4] = x1;
      m[8] = x2;
      m[1] = y0;
      m[5] = y1;
      m[9] = y2;
      m[2] = z0;
      m[6] = z1;
      m[10] = z2;
      m[3] = Z[3] + y0 * l;
      m[7] = Z[7] + y1 * l;
      m[11] = Z[11] + y2 * l;
    }
  }
  _bota(nome, l, o) {
    const p = this.pecas.get(nome);
    if (!p || p.n >= p.max) return;
    const a = p.b.array;
    const i = p.n++ * p.passo;
    a[i] = l;
    if (p.passo === 1) return;
    a[i + 1] = o.c1[0];
    a[i + 2] = o.c1[1];
    a[i + 3] = o.c1[2];
    a[i + 4] = o.liso ?? this.panos.pano(o.pano, o.heroi);
    a[i + 5] = o.c2[0];
    a[i + 6] = o.c2[1];
    a[i + 7] = o.c2[2];
    a[i + 8] = o.asp;
    a[i + 9] = o.c3[0];
    a[i + 10] = o.c3[1];
    a[i + 11] = o.c3[2];
    a[i + 12] = o.met;
  }

  /** p (pose): ver poses.js. `so` = 'bracos' desenha só braços e mãos (primeira pessoa). */
  pessoa(raiz, v, p, so) {
    if (this.n >= this.max || !this.pronto) return;
    let r = v._r;
    if (!r)
      Object.defineProperty(v, '_r', {
        value: (r = this._receita(v)),
        enumerable: false,
        configurable: true,
        writable: true,
      });
    const l = this.n++;
    const D = this.d;
    const base = l * LARG * 4;
    this._ossos(l, raiz, p, r.k * (ALTURA + (1 - ALTURA) * (p.inteiro ?? 0)), r.f);
    D.set(r.d, base + 192);
    const t = performance.now() * 0.001;
    const i = base + F.CARA * 4;
    D[i] = p.olhos === 0 ? 1 : max(0, 1 - Math.abs(((t * 0.31 + r.pisca) % 1) - 0.5) * 60);
    D[i + 1] = min(1, p.boca ?? 0);
    D[base + F.IRIS * 4 + 3] = sin(t * 0.7 + r.pisca * 5) * 0.12 * (sin(t * 0.23 + r.pisca) > 0 ? 1 : 0.2);
    D[base + 57 * 4 + 2] = so ? 1 : 0;
    const q = base + F.CHAO * 4;
    for (let k = 0; k < 4; k++) D[q + k] = this.chao[k];
    if (!this.longe && this.sombraLigada && (!so || so === 'sombra')) this._bota('sombra' + r.S, l);
    if (so === 'sombra') return;
    if (r.tat) D[base + F.PE * 4 + 3] = this.panos.pano(r.tat, true);
    const d = this.dist;
    if (d > this.raio[1] && !so) {
      this._bota('longe' + r.S, l);
      return;
    }
    const L = d > this.raio[0] && !so ? '.1' : '.0';
    for (const x of r.itens) if (!so || x.so === 'braco') this._bota(x.nome + L, l, x);
    this._bota((p.punho ? 'punhos' : 'maos') + r.S + L, l, r.maos);
    if (p.celular)
      this._bota(
        'celularH' + L,
        l,
        (this._cel ??= { c1: lin('#141418'), pano: null, c2: lin('#0a0a0c'), asp: 0.3, c3: lin('#ffffff'), met: 0 }),
      );
    if (p.copo)
      this._bota(
        'copoH' + L,
        l,
        (this._copo ??= {
          c1: lin('#d8d4cc'),
          pano: null,
          c2: lin('#d8d4cc'),
          asp: 0.2,
          c3: lin(p.copo === true ? '#c98a1e' : p.copo),
          met: 0,
        }),
      );
  }

  /** Vira-lata: quatro patas em diagonal, rabo que abana mais quando está parado perto de gente. */
  cachorro(x, y, z, yaw, fase, vel, t, pelo = '#a8713c', deita = 0) {
    if (this.n >= this.max || !this.pronto) return;
    const l = this.n++;
    const base = l * LARG * 4;
    const D = this.d;
    const J = this.J;
    const e = this.emPe(x, y, z, yaw).elements;
    const B = J[0];
    D.fill(0, base, base + LARG * 4);
    for (let r = 0; r < 3; r++) {
      B[r * 4] = e[r];
      B[r * 4 + 1] = e[4 + r];
      B[r * 4 + 2] = e[8 + r];
      B[r * 4 + 3] = e[12 + r];
    }
    const poe = (o, m, px, py, pz) => {
      const i = base + o * 12;
      for (let r = 0; r < 12; r += 4) {
        D[i + r] = m[r];
        D[i + r + 1] = m[r + 1];
        D[i + r + 2] = m[r + 2];
        D[i + r + 3] = m[r + 3] - m[r] * px - m[r + 1] * py - m[r + 2] * pz;
      }
    };
    const a = min(0.62, vel * 0.16);
    const corre = max(0, min(1, (vel - 2.5) / 3));
    const pula = Math.abs(sin(fase)) * 0.05 * corre;
    const resp = sin(t * 5) * 0.004 * (vel < 0.2 ? 1 : 0);
    const C = junta(
      J[1],
      B,
      0,
      0.43 + pula + resp - deita * 0.27,
      0,
      sin(fase * 2) * 0.05 * corre,
      sin(fase) * 0.03,
      0,
    );
    poe(0, C, 0, 0.43, 0);
    poe(
      1,
      junta(
        J[2],
        C,
        0,
        0.06,
        0.22,
        -0.05 + sin(t * 0.7) * 0.12 - sin(fase * 2) * 0.05 * a,
        sin(t * 0.43) * 0.5 * (1 - corre),
        0,
      ),
      0,
      0.49,
      0.22,
    );
    for (const s of [0, 1]) {
      const S = s ? -1 : 1;
      poe(
        13 + s,
        junta(J[3], J[2], S * 0.055, 0.2, 0.13, 0, 0, S * (0.1 + sin(fase * 2 + s) * 0.25 * a + corre * 0.4)),
        S * 0.055,
        0.69,
        0.35,
      );
    }
    for (let k = 0; k < 4; k++) {
      const S = k % 2 ? -1 : 1;
      const tr = k > 1;
      const f = fase + (corre > 0.5 ? (tr ? Math.PI * 0.9 : 0) + (S > 0 ? 0.35 : 0) : k === 0 || k === 3 ? 0 : Math.PI);
      const q = sin(f) * a;
      const dob = max(0, cos(f)) * a;
      const up = junta(J[4], C, S * 0.062, 0, tr ? -0.2 : 0.185, tr ? q * 0.9 - deita * 1.3 : q - deita * 1.4, 0, 0);
      poe(3 + (tr ? 4 : 0) + (S > 0 ? 0 : 2), up, S * 0.062, 0.43, tr ? -0.2 : 0.185);
      const jy = tr ? 0.275 : 0.255;
      const jz = tr ? -0.175 : 0.165;
      poe(
        4 + (tr ? 4 : 0) + (S > 0 ? 0 : 2),
        junta(
          J[5],
          up,
          S * 0.014,
          jy - 0.43,
          tr ? 0.025 : -0.02,
          tr ? -dob * 1.1 + deita * 2.2 : dob * 1.5 + deita * 2.6,
          0,
          0,
        ),
        S * 0.076,
        jy,
        jz,
      );
    }
    const ab = sin(t * (vel < 0.3 ? 9 : 5)) * (vel < 0.3 ? 0.5 : 0.22);
    const R = junta(J[6], C, 0, 0.045, -0.265, -corre * 0.5, 0, ab * 0.6);
    poe(11, R, 0, 0.475, -0.265);
    poe(12, junta(J[7], R, 0, 0.145, -0.12, 0, 0, ab), 0, 0.62, -0.385);
    for (let k = 0; k < 4; k++) D[base + F.CHAO * 4 + k] = this.chao[k];
    const c = (this._caes ??= new Map());
    let it = c.get(pelo);
    if (!it) {
      const q = lin(pelo);
      c.set(
        pelo,
        (it = {
          c1: q,
          pano: null,
          c2: [min(1, q[0] * 1.7 + 0.06), min(1, q[1] * 1.8 + 0.06), min(1, q[2] * 2.2 + 0.05)],
          asp: 0.8,
          c3: [q[0] * 0.07, q[1] * 0.07, q[2] * 0.1],
          met: 0,
        }),
      );
    }
    if (this.dist < 40) this._bota('caoH' + (this.dist > 12 ? '.1' : '.0'), l, it);
  }
  /** Peça solta no mundo: bola, caixa, celular no chão. */
  solta(nome, x, y, z, rx = 0, ry = 0, o = {}, esc = 1) {
    if (this.n >= this.max || !this.pronto) return;
    const l = this.n++;
    const base = l * LARG * 4;
    const m = this.emPe(x, y, z, ry, rx).elements;
    const D = this.d;
    D.fill(0, base, base + LARG * 4);
    for (let r = 0; r < 3; r++) {
      D[base + r * 4] = m[r] * esc;
      D[base + r * 4 + 1] = m[4 + r] * esc;
      D[base + r * 4 + 2] = m[8 + r] * esc;
      D[base + r * 4 + 3] = m[12 + r];
    }
    const c = (this._soltas ??= new Map());
    const k = nome + (o.cor ?? '') + (o.cor2 ?? '');
    let e = c.get(k);
    if (!e)
      c.set(
        k,
        (e = {
          c1: lin(o.cor ?? '#f2efe8'),
          pano: null,
          c2: lin(o.cor2 ?? '#1b1c22'),
          asp: 0.6,
          c3: lin(o.cor3 ?? '#d8433b'),
          met: 0,
        }),
      );
    this._bota(nome + '.0', l, e);
  }
  bola(x, y, z, rx = 0, ry = 0, raio = 1) {
    this.solta('bolaH', x, y, z, rx, ry, {}, raio);
  }
}
