// Os programas da placa que desenham a gente de estúdio: todo mundo numa chamada, o fio solto do cabelo em outra e a sombra em outra.
// Cada pedaço de tira (64 cantos) busca os próprios vértices em textura; por isso não há malha por peça.
import { SK, CS, SN, F, G } from './esqueleto.js';

/** Largura das duas texturas de dados. */
export const LADO = { vertices: 1024, tiras: 2048 };
const linha = (n, t) => `ivec2(${n} & ${t - 1}, ${n} >> ${Math.log2(t)})`;

/** Uma cor que cabe num número: três casas de 8 bits, em raiz. */
const APERTA = 'vec3 aperta(float x) { vec3 c = mod(floor(vec3(x, x/256., x/65536.)), 256.)/255.; return c*c*5.; }';

const DECL = (meta) => `
  ${APERTA}
  uniform highp usampler2D eVert, eTira; uniform highp sampler2D gente; uniform vec4 eMao[40];
  attribute vec4 pedaco;
  #define ponto normal.x // o número do canto viaja no lugar da normal: sem esse nome o Three.js acha que a malha não tem normal e sombreia por face
  int gL, gCasa, gZona, gI; vec3 gP, gN, gRP, gRN; vec2 gU; vec4 gA, gB, gC; float gBraco;
  #define LER(i) texelFetch(gente, ivec2(i, gL), 0)
  #define ENTRE(x) clamp(x, 0., 1.)
  float b8(uint v, int s) { return float(int(v << (24 - s)) >> 24); }
  void roda(vec3 j, vec3 e, float a) { float c = cos(a), s = sin(a); vec3 v = gP - j; gP = j + v*c + cross(e, v)*s + e*dot(e, v)*(1. - c); gN = gN*c + cross(e, gN)*s + e*dot(e, gN)*(1. - c); }
  /** Barriga, quadril, busto e grossura de braço e perna: o mesmo campo empurra blusa e calça, então a emenda não abre. */
  void corpulencia() {
    vec4 f = LER(${G.FORMA}); if (abs(f.x) + f.y + f.z < .001) return;
    vec3 p = gP, d = vec3(0.); float y = p.y, s = p.x >= 0. ? 1. : -1., b = exp(-pow((y - 1.06)/.17, 2.)), q = exp(-pow((y - .90)/.13, 2.)), t = exp(-pow((y - 1.32)/.14, 2.));
    d.x = p.x*(f.x*(.24*b + .16*q + .07*t) + f.y*.11*q);
    d.z = f.x*(b*mix(-.024, .080, smoothstep(-.07, .10, p.z)) + q*mix(-.020, .018, smoothstep(-.07, .07, p.z)) + t*mix(-.010, .016, smoothstep(-.05, .08, p.z))) - f.y*.030*q*smoothstep(.02, -.09, p.z);
    vec2 m = vec2(abs(p.x) - .080, y - 1.285)/.064; d.z += f.z*.032*exp(-dot(m, m))*smoothstep(.02, .09, p.z);
    float c = smoothstep(.95, .78, y)*smoothstep(.04, .30, y); d.xz += (p.xz - vec2(s*${SK.coxaX}, 0.))*(f.x*.15 + f.y*.08)*c;
    vec3 e = vec3(s*${SN.toFixed(5)}, -${CS.toFixed(5)}, 0.), o = vec3(s*LER(${F.BAIXO}).w, ${SK.ombroY}, ${SK.z}); float l = dot(p - o, e); vec3 r = p - o - e*l;
    gP += mix(d, r*f.x*.15*smoothstep(-.02, .10, l)*smoothstep(.54, .46, l), gBraco);
  }
  void corpo(bool fino) {
    int li = int(pedaco.z + .5); gCasa = li & 3; gL = li >> 2;
    int it = int(pedaco.x + .5) + int(ponto + .5), iv = int(texelFetch(eTira, ${linha('it', LADO.tiras)}, 0).r); gI = iv; iv += int(pedaco.y + .5);
    uvec4 q = texelFetch(eVert, ${linha('iv', LADO.vertices)}, 0);
    gP = vec3(float(q.x & 65535u), float(q.x >> 16), float(q.y & 65535u))*${meta.passo.toFixed(12)} + vec3(${meta.canto.map((x) => x.toFixed(4)).join(', ')});
    vec2 o = vec2(b8(q.y, 16), b8(q.y, 24))/127.; gN = vec3(o, 1. - abs(o.x) - abs(o.y)); if (gN.z < 0.) gN.xy = (1. - abs(o.yx))*vec2(o.x >= 0. ? 1. : -1., o.y >= 0. ? 1. : -1.); gN = normalize(gN);
    gU = vec2(float(q.z & 65535u), float(q.z >> 16))/4095.;
    int a = int(q.w & 15u), b = int((q.w >> 4) & 15u), dedo = int((q.w >> 18) & 7u) - 1; float w = float((q.w >> 8) & 255u)/255., nivel = float(q.w >> 24)/20.; gZona = int((q.w >> 16) & 3u);
    gBraco = (a > 3 && a < 10 ? w : 0.) + (b > 3 && b < 10 ? 1. - w : 0.); gRP = gP; gRN = gN;
    if (gCasa < 2) corpulencia();
    if (fino) {
      if (pedaco.w > -.5) { // cabeça: careta, piscada e para onde o olho vai
        int im = int(pedaco.w + .5) + gI; uvec4 m = texelFetch(eVert, ${linha('im', LADO.vertices)}, 0); vec4 f = LER(${G.FACE}), g = LER(${G.FACE + 1});
        gP += (vec3(b8(m.x, 0), b8(m.x, 8), b8(m.x, 16))*f.x + vec3(b8(m.x, 24), b8(m.y, 0), b8(m.y, 8))*f.y + vec3(b8(m.y, 16), b8(m.y, 24), b8(m.z, 0))*f.z + vec3(b8(m.z, 8), b8(m.z, 16), b8(m.z, 24))*f.w + vec3(b8(m.w, 0), b8(m.w, 8), b8(m.w, 16))*g.x)*${meta.morfo.toFixed(10)};
        if (gZona == 2) { vec4 e = LER(${G.OLHO}); vec3 c = vec3(gRP.x >= 0. ? e.x : -e.x, e.yz), v = gRP - c; if (dot(v, v) < .00024) { roda(c, vec3(0., 1., 0.), g.y); roda(c, vec3(1., 0., 0.), -g.z); } }
      }
      if (dedo >= 0) { // dobra da ponta para a palma, cada junta no lugar de repouso dela
        float s = gRP.x >= 0. ? 1. : -1.; int h = ${G.DEDOS} + (s > 0. ? 0 : 2), k = (int(LER(${G.FORMA}).w + .5)*5 + dedo)*4; vec4 c4 = LER(h), c5 = LER(h + 1); vec3 lado = vec3(s, 1., 1.), eixo = eMao[k + 3].xyz*vec3(1., s, s), j0 = eMao[k].xyz*lado, j1 = eMao[k + 1].xyz*lado, j2 = eMao[k + 2].xyz*lado;
        vec3 t = clamp(vec3(nivel, nivel - 1., nivel - 2.), 0., 1.)*(dedo == 0 ? vec3(.45, .85, 1.05)*c5.x : vec3(1.35, 1.70, 1.10)*c4[dedo - 1]);
        roda(j2, eixo, t.z); roda(j1, eixo, t.y); roda(j0, eixo, t.x);
        if (dedo == 0) roda(j0, normalize(j1 - j0), c5.y*ENTRE(nivel)); else roda(j0, normalize(cross(eixo, j1 - j0)), (float(dedo) - 2.4)*c5.z*ENTRE(nivel)*s);
      }
    }
    gA = mix(LER(b*3), LER(a*3), w); gB = mix(LER(b*3 + 1), LER(a*3 + 1), w); gC = mix(LER(b*3 + 2), LER(a*3 + 2), w);
  }
  vec3 noMundo(vec3 p) { return vec3(dot(gA, vec4(p, 1.)), dot(gB, vec4(p, 1.)), dot(gC, vec4(p, 1.))); }`;

export const VERTICE = (meta) => (v) =>
  v
    .replace(
      '#include <common>',
      `#include <common>\n${DECL(meta)}
      varying vec4 vB; varying vec3 vNr, vTinta; varying vec3 vU; flat varying ivec2 vQ;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      'corpo(true); vec3 objectNormal = normalize(vec3(dot(gA.xyz, gN), dot(gB.xyz, gN), dot(gC.xyz, gN)));',
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = noMundo(gP); int casa = ${G.ROUPA} + gCasa*3;
      vec4 t0 = LER(casa); vTinta = gZona == 1 ? LER(casa + 1).rgb : gZona == 2 ? aperta(t0.w) : t0.rgb; vB = vec4(gRP, gBraco); vNr = gRN; vU = vec3(gU, gZona == 0 ? 1. : 0.); vQ = ivec2(gL, gCasa);`,
    );

const COMUM = (forte) => `
  precision highp sampler2DArray; uniform highp sampler2D gente; uniform sampler2DArray eMini, ePerto, panos, heroi;
  varying vec4 vB; varying vec3 vNr, vTinta; varying vec3 vU; flat varying ivec2 vQ;
  #define LER(i) texelFetch(gente, ivec2(i, vQ.x), 0)
  float ruF(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
  float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(ruF(i), ruF(i + vec2(1, 0)), f.x), mix(ruF(i + vec2(0, 1)), ruF(i + 1.), f.x), f.y); }
  // a tela da roupa: 1,2 m; frente à esquerda, costas à direita, mangas na faixa de baixo (ver panos.js)
  vec2 naTela(vec3 p, vec3 n) {
    float s = p.x >= 0. ? 1. : -1.;
    if (vB.w > .5) { vec3 r = p - vec3(s*LER(${F.BAIXO}).w, ${SK.ombroY}, ${SK.z}); float t = dot(r, vec3(s*${SN.toFixed(5)}, -${CS.toFixed(5)}, 0.)), a = atan(r.z, dot(r, vec3(s*${CS.toFixed(5)}, ${SN.toFixed(5)}, 0.))); return vec2(clamp(t/.6, 0., 1.)*.5 + (s < 0. ? .5 : 0.), (a*.159155 + .5)*.285); }
    return vec2(n.z > 0. ? clamp((p.x + .3)/1.2, .002, .498) : .5 + clamp((.3 - p.x)/1.2, .002, .498), .29 + clamp((p.y - .75)/1.2, 0., .709));
  }
  vec4 pinta(vec2 q, float c, vec2 dx, vec2 dy) { return c > 99.5 ? textureGrad(heroi, vec3(q, c - 100.), dx, dy) : textureGrad(panos, vec3(q, c), dx, dy); }
  ${APERTA}
  const float FORTE = ${forte.toFixed(3)};`;

const COR = `
  vec4 qual_ = LER(${G.ROUPA} + vQ.y*3 + 2), pl = LER(${F.PELE}); vec2 ux = dFdx(vU.xy), uy = dFdy(vU.xy); vec4 fo = vec4(0.);
  if (qual_.z < 1.) fo = textureGrad(eMini, vec3(vU.xy, qual_.x), ux, uy);
  if (qual_.z > 0.) fo = mix(fo, textureGrad(ePerto, vec3(vU.xy, qual_.y), ux, uy), qual_.z);
  float pele = fo.a, asp; vec3 tinta = vTinta;
  #ifdef FIO_
    if (pele < .18) discard; diffuseColor.a = smoothstep(.18, .62, pele); pele = 0.; asp = .55;
  #else
    vec2 tx = dFdx(vB.xy)/1.2, ty = dFdy(vB.xy)/1.2; vec4 c2 = LER(${G.PANO}); asp = LER(${G.PANO + 1}).w;
    if (vQ.y == 0 && c2.w > -.5 && vU.z > .5) { vec4 t = pinta(naTela(vB.xyz, vNr), c2.w, tx, ty); tinta = mix(mix(tinta, c2.rgb, t.g), LER(${G.PANO + 1}).rgb, t.b)*t.r*2.; }
    if (vQ.y == 1) asp = .86; else if (vQ.y == 2) asp = .62; else if (vQ.y == 3) asp = vU.z > .5 ? .60 : .22;
  #endif
  vec3 tom = fo.rgb*FORTE*mix(tinta, pl.rgb*qual_.w*.93, pele); asp = mix(asp, .54, pele);
  #ifndef FIO_
    if (!gl_FrontFacing) tom *= vQ.y == 3 ? .22 : mix(.4, 1., pele); // dentro da boca e do nariz é escuro; pele por dentro da manga, não
    { float tat = LER(${F.PE}).w; if (tat > -.5 && pele > .02 && vB.y < 1.57 && vQ.y == 0) { float i = (1. - pinta(naTela(vB.xyz, vNr), tat, tx, ty).r)*pele; tom = mix(tom, tom*vec3(.10, .13, .15) + vec3(.004, .006, .007), i*.93); } }
    if (vQ.y == 3 && vU.z < .5) tom *= .74; // olho e dente ficam na sombra da pálpebra e do lábio
    if (vQ.y == 3) { // máscara de malha: cobre tudo menos o olho
      vec4 ol = LER(${G.OLHO});
      if (ol.w > .5 && !(abs(vB.y - ol.y) < .0165 && vB.z > ol.z - .02 && abs(vB.x) < .056)) { tom = aperta(ol.w)*(.8 + .4*ruido(vB.xy*vec2(900., 500.))); asp = .95; pele = 0.; }
    }
    float som_ = 1.; if (vQ.y == 3) { float cz = LER(${G.FACE + 1}).w; if (cz > .01) som_ = mix(1., mix(1., .36, smoothstep(1.655, 1.74, vB.y))*mix(.42, 1., smoothstep(.05, .125, vB.z)), cz); }
    tom *= som_;
  #else
    float som_ = 1.;
  #endif
  diffuseColor.rgb = tom;`;

const LUZ_DA_PELE = `
  { vec3 nn = normal, vv = normalize(vViewPosition); float be = pow(1. - clamp(dot(nn, vv), 0., 1.), 3.);
    #if NUM_DIR_LIGHTS > 0
      float nl = dot(nn, directLight.direction); reflectedLight.directDiffuse += pele*directLight.color*diffuseColor.rgb*vec3(.10, .035, .02)*RECIPROCAL_PI*smoothstep(-.4, .2, nl)*(1. - smoothstep(.05, .6, nl))*3.14;
    #endif
    reflectedLight.indirectDiffuse *= 1. + be*mix(.8, .5, pele); reflectedLight.directSpecular *= mix(.35, 1., max(pele, vQ.y > 1 ? 1. : 0.)); reflectedLight.indirectSpecular *= .35*som_; }`;

export const FRAGMENTO = (meta, tresLuzes) => (f) =>
  f
    .replace('#include <common>', `#include <common>${COMUM(meta.forte)}`)
    .replace('#include <color_fragment>', COR)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = asp;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;')
    // o reflexo entra só no brilho: a luz difusa do céu já vem da luz do ambiente
    .replace('#include <lights_fragment_maps>', tresLuzes)
    .replace('#include <aomap_fragment>', LUZ_DA_PELE);

export const SOMBRA = (meta) => `${DECL(meta)} uniform vec3 sol; varying float vF;
  void main() { corpo(false); vec3 p = noMundo(gP); vec4 c = LER(${F.CHAO});
    float t = max(0., (p.y - c.x - c.y*(p.z - c.z))/(sol.y - c.y*sol.z)); p -= sol*t; p.y += .035; vF = c.w; gl_Position = c.w < .02 ? vec4(0., 0., 2., 1.) : projectionMatrix*viewMatrix*vec4(p, 1.); }`;
