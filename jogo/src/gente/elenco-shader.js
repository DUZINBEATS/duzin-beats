// Os programas da placa que desenham o corpo do Ícaro e os acessórios de todo mundo: de perto, de longe e só a sombra.
// A gente de estúdio tem o dela em estudio-shader.js.
import * as THREE from 'three';
import { H, HEROI_V, HEROI_OSSOS, HEROI_F, HEROI_COR, HEROI_NORMAL } from './heroi.js';
import { SK, CS, SN, F, T } from './esqueleto.js';

// ---------------------------------------------------------------- shader
const DECL = `uniform highp sampler2D gente; attribute vec4 osso, extra; attribute vec3 dF; attribute float linha;
  int gL; vec4 gA, gB, gC; vec3 gP, gN;
  #define LER(i) texelFetch(gente, ivec2(i, gL), 0)
`;
/** Quanto a coxa deste lado está dobrada como quem senta: 0 em pé, 1 sentado. */
const COLO = `
  float colo(float x) {
    vec3 h = normalize(vec3(LER(0).z, LER(1).z, LER(2).z));
    float e = -dot(normalize(vec3(LER(30).y, LER(31).y, LER(32).y)), h), d = -dot(normalize(vec3(LER(39).y, LER(40).y, LER(41).y)), h);
    return smoothstep(.4, .8, mix(d, e, smoothstep(-.07, .07, x)))*(.25 + .75*smoothstep(.1, .5, min(e, d)));
  }`;
const OSSOS = `gL = int(linha + .5); gP = position + dF*LER(${F.PELE}).w; gN = normal.xyz;
  { int tp = int(osso.w + .5);
    if (tp == ${T.PELE}) { float s = position.x >= 0. ? 1. : -1., m = LER(${F.CIMA}).w, ox = LER(${F.BAIXO}).w;
      if (osso.x > 3.5 && osso.x < 9.5) { vec3 e = vec3(s*${SN.toFixed(5)}, -${CS.toFixed(5)}, 0.), o = vec3(s*ox, 1.42, -.01); float t = dot(gP - o, e); if (m > .1) gP = mix(gP, o + e*t, .30*smoothstep(m - .01, m - .04, t)); }
      else if (osso.x > 9.5 && position.y > .2) { float b = LER(${F.IRIS + 1}).x; gP.xz = mix(gP.xz, vec2(s*${SK.coxaX}, 0.), .22*smoothstep(b + .015, b + .06, gP.y)); } }
    ${HEROI_OSSOS(F)}
    int a = int(osso.x + .5)*3, b = int(osso.y + .5)*3; float w = osso.z/255.; gA = mix(LER(b), LER(a), w); gB = mix(LER(b+1), LER(a+1), w); gC = mix(LER(b+2), LER(a+2), w); }`;
const VERTICE = (v) =>
  v
    .replace(
      '#include <common>',
      `#include <common>\n${DECL} ${COLO} attribute vec4 c1, c2, c3; attribute vec2 uvm, uvP; ${HEROI_V}
    flat varying vec4 vC1, vC2, vC3, vT; varying vec3 vB, vNr; varying vec2 vU, vE, vP; varying float vArm; flat varying float vOx;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `${OSSOS} vec3 objectNormal = normalize(vec3(dot(gA.xyz, gN), dot(gB.xyz, gN), dot(gC.xyz, gN)));`,
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.))); float recua = 0.;
    if (int(osso.w + .5) == ${T.PANO} && extra.w > .001) { // calça: o que estiver acima da barra da camisa, nesta pose, encolhe para dentro dela
      vec4 a = LER(0), b = LER(1), c = LER(2); mat3 R = mat3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z); vec3 t = vec3(a.w, b.w, c.w), L = ((transformed - t)*R)/vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])); float h = LER(58).w;
      recua = smoothstep(h - .10, h, L.y)*smoothstep(.20, .12, L.z)*(1. - colo(L.x));
      L.xz = mix(L.xz, vec2(0., .002) + L.xz*vec2(.80, .85), smoothstep(h - .025, h + .02, L.y)*smoothstep(.21, .13, L.z)); transformed = R*L + t; }
    else if (int(osso.w + .5) == ${T.PANO} && osso.x + osso.y + osso.z < .5) { // barra da camisa: olha as duas coxas e sai de dentro delas, para fora do corpo, escorregando um pouco para o joelho
      vec4 cx = LER(58); float g = .04*max(LER(${F.PELE}).w, 0.); vec2 d = normalize(vec2(position.x, position.z + .01)); float k = colo(position.x);
      if (k > 0.) { vec3 p = vec3(gP.x, mix(gP.y, max(gP.y, .90 + (gP.y - cx.w)*.3), k*smoothstep(-.02, .08, gP.z)), gP.z); transformed = vec3(dot(gA, vec4(p, 1.)), dot(gB, vec4(p, 1.)), dot(gC, vec4(p, 1.))); } // sentado, a barra da frente some na dobra do colo
      for (int q = 0; q < 2; q++) { float s = q == 0 ? 1. : -1.; int o = q == 0 ? 30 : 39; vec4 a = LER(o), b = LER(o + 1), c = LER(o + 2); mat3 R = mat3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z); vec3 t = vec3(a.w, b.w, c.w), L = ((transformed - t)*R)/vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2]));
        vec2 r = vec2(L.x*s > ${SK.coxaX} ? cx.y : .12, d.y > 0. ? cx.x : cx.z) + g, p = vec2(L.x*s - ${SK.coxaX}, L.z)/r, v = vec2(d.x*s, d.y)/r, p2 = p*p; if (dot(p2, p2) >= 1.) continue;
        float A = dot(v, v), h = dot(p, v), e = (sqrt(max(h*h - A*(dot(p, p) - 1.4142), 0.)) - h)/A; for (int i = 0; i < 2; i++) { vec2 k = p + v*e, k3 = k*k*k; e -= (dot(k3, k) - 1.)/(4.*dot(k3, v)); }
        e = max(e, 0.)*smoothstep(1.03, .93, L.y)*(1. - k); L.x += d.x*e; L.z += d.y*e; L.y -= e*.4; transformed = R*L + t; } }
    if (int(osso.w + .5) == ${T.PELE} && osso.x > 9.5) { float b = LER(${F.IRIS + 1}).x; recua = 1.6*smoothstep(b + .06, b + .13, gP.y); } // perna por baixo da calça
    vC1 = c1; vC2 = c2; vC3 = c3; vT = vec4(osso.w, extra.z*255., LER(${F.PE}).w, extra.w*255.); vB = position; vNr = normal.xyz; vU = uvm; vE = extra.xy; vP = uvP*2. - .5; vOx = LER(${F.BAIXO}).w;
    { bvec2 br = bvec2(osso.x > 3.5 && osso.x < 9.5, osso.y > 3.5 && osso.y < 9.5); float w = osso.z/255.; vArm = (br.x ? w : 0.) + (br.y ? 1. - w : 0.); if (LER(57).z > .5) vArm -= 10.; } // primeira pessoa na moto: só os braços
    #ifdef HEROI_
      if (int(osso.w + .5) == ${H.MECHA}) vNr = vec3(mBoca.xy, 0.);
      vCara = LER(${F.CARA}); vIris = LER(${F.IRIS}); vCab = LER(${F.CABELO}); vTin = LER(${F.TINTA}); vPel = LER(${F.PELE}).rgb;
    #endif`,
    )
    // quem está por baixo (perna na calça, calça na camisa) perde: mesmo lugar na tela, um pouco mais fundo
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
    if (recua > 0.) { vec4 q = projectionMatrix*vec4(mvPosition.xyz*(1. + .05*recua/length(mvPosition.xyz)), 1.); gl_Position.z = q.z/q.w*gl_Position.w; }`,
    )
    .replace(
      'void main() {',
      `#ifdef HEROI_
      flat varying vec4 vCara, vIris, vCab, vTin; flat varying vec3 vPel;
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
    #ifdef HEROI_
      flat varying vec4 vCara, vIris, vCab, vTin; flat varying vec3 vPel;
    #endif ${HEROI_F}`;
const COR = `
    if (vArm < -9.1) discard;
    int tp = int(vT.x + .5); vec3 tom; float asp = .85, mtl = 0., pele = 0.; vec3 brilho_ = vec3(0.); vec4 rl = vec4(.5, .5, .5, 0.);
    #if !defined(FIOS_)
      if (vT.y < 200.) rl = texture(relevos, vec3(vU, vT.y));
    #endif
    vec2 tx = dFdx(vB.xy)/1.2, ty = dFdy(vB.xy)/1.2;
    #ifdef HEROI_
${HEROI_COR(T)}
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
    float oc = rl.b*2.*vE.y;
    #ifdef HEROI_
      if (vC3.w > 1.5) oc *= mix(1., .36, smoothstep(1.655, 1.74, vB.y))*mix(.42, 1., smoothstep(.05, .125, vB.z)); // dentro do capuz é escuro
    #endif
    diffuseColor.rgb = tom*mix(1., min(oc, 1.25), .8);`;
const NORMAL = `#include <normal_fragment_maps>
    #if !defined(LONGE) && !defined(FIOS_)
      { vec2 rg = rl.rg*2. - 1.; rg *= tp == ${T.PELE} || tp == ${H.PELE} ? 1.15 : 1.35; float f = 1.; 
        if (pele > .5) { float e = 1./max(length(fwidth(vB))*900., 1.); vec2 g = vU*(tp == ${H.PELE} ? 700. : 520.); rg += (vec2(ruido(g), ruido(g + 37.)) - .5)*(tp == ${H.PELE} ? .16 : .34)*min(e, 1.); }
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
        if (tp == ${T.PANO}) reflectedLight.directSpecular *= .35; // algodão não brilha feito cetim
        reflectedLight.indirectSpecular *= mix(.35*min(oc, 1.), 1., mtl);
      #endif
    }`;
export const FRAGMENTO = (f) =>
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
export const VERTICE_P = (v) =>
  VERTICE(v)
    .replace('flat varying float vOx;', 'flat varying float vOx; flat varying vec3 vPele;')
    .replace('vC1 = c1;', `vPele = LER(${F.PELE}).rgb; vC1 = c1;`);

// quem está longe: uma malha só, pintada por zona
export const LONGE_V = (v) =>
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
export const LONGE_F = (f) =>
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
export const SOMBRA_V = `${DECL.replace('attribute vec4 osso, extra;', 'attribute vec4 osso; const vec4 extra = vec4(0.);')} uniform vec3 sol; varying float vF;
  void main(){ ${OSSOS} vec3 p = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.))); vec4 c = LER(${F.CHAO});
    float t = max(0., (p.y - c.x - c.y*(p.z - c.z))/(sol.y - c.y*sol.z)); p -= sol*t; p.y += .035; vF = c.w; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); if (c.w < .02) gl_Position = vec4(0., 0., 2., 1.); }`;
