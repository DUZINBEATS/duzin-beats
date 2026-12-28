// A cabeça do Ícaro é só dele: malha inteira, pele de foto (domínio público, MakeHuman) com luz suave assada,
// cílios, barba e cabelo em camadas. Os dados saem de ferramentas/gente/heroi.py. Quem desenha é o Elenco.
import * as THREE from 'three';
import { pacote, pixels, tem } from '../nucleo/acervo.js';
import { folha } from '../grafico/folha.js';
import { quatro } from './folhas.js';
import { fazMecha, fazPelo, TELHA } from './pelo.js';

export const H = { PELE: 13, FIO: 14, CASCA: 15, MECHA: 16 };
export const BARBA = { fino: 1, cavanhaque: 2, cheia: 3 };
const uni = (value) => ({ value });
export const HEROI = { hCor: uni(null), hRel: uni(null), hCorte: uni(null), hPelo: uni(null), hMecha: uni(null) };

const N = 512;
const CAMADA = N * N * 4;

function textura(d, w, h, prof) {
  const t = prof ? new THREE.DataArrayTexture(d, w, h, prof) : new THREE.DataTexture(d, w, h);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
/** Pele: em cima a cor, embaixo onde a cor é fixa (boca, sobrancelha) e onde muda com o tom escolhido. */
async function pele() {
  const p = (await pixels('icaro-cor')).data;
  const meio = p.length / 2;
  const d = new Uint8Array(meio);
  for (let i = 0; i < meio; i += 4) {
    d[i] = p[i];
    d[i + 1] = p[i + 1];
    d[i + 2] = p[i + 2];
    d[i + 3] = p[i + meio];
  }
  return d;
}
async function relevo() {
  const d = new Uint8Array(CAMADA);
  quatro(await pixels('icaro-rel'), N, d);
  return d;
}
const cortes = (n) => async () => {
  const d = new Uint8Array(CAMADA * n);
  const le = async (_, i) => quatro(await pixels('icaro-c' + i), N, d, i * CAMADA);
  await Promise.all(Array.from({ length: n }, le));
  return d;
};

/** Malha, pele, cortes e cabelo do protagonista. Pode correr enquanto a cidade é construída: não toca na cena. */
export async function leHeroi() {
  if (!tem('icaro')) return null;
  const { meta, v } = await pacote('icaro');
  const n = meta.cortes.length / 2 + 2;
  const poe = async (onde, faz, ...tamanho) => (HEROI[onde].value = folha(textura(await faz(), ...tamanho), faz));
  await poe('hCor', pele, 1024, 1024);
  await poe('hRel', relevo, N, N);
  await poe('hCorte', cortes(n), N, N, n);
  const fios = await poe('hPelo', () => fazPelo(), TELHA.n, TELHA.n, TELHA.fatias);
  fios.wrapS = fios.wrapT = THREE.RepeatWrapping;
  await poe('hMecha', () => fazMecha(), 256, 256);
  return {
    meta,
    v,
    corte: Object.fromEntries(meta.cortes.map((c, i) => [c, i])),
    volume: Object.fromEntries(meta.cortes.map((c, i) => [c, meta.volume[i]])),
  };
}

/** Comprimento do cabelo (metros) naquele ponto do couro. w = corte + 16·barba + 64·estampa. */
const CORTE = `
  vec2 corteH(vec2 u, float w, float lod) { int c = int(w + .5) & 15; vec4 t = lod < 0. ? texture(hCorte, vec3(u, float(c/2))) : textureLod(hCorte, vec3(u, float(c/2)), lod); vec2 r = c % 2 == 0 ? t.xy : t.zw; return vec2(r.x*r.x, r.y); }
  /** Cortes em que o topo é penteado para cima. */
  float penteado(float w) { int c = int(w + .5) & 15; return c <= 3 || c == 6 ? 1. : 0.; }`;
export const HEROI_V = `
  #ifdef HEROI_
    uniform highp sampler2DArray hCorte; attribute vec3 mPisca, mBoca, mRiso; varying float vAlto; ${CORTE.replaceAll('texture(hCorte, vec3(u, float(c/2)))', 'textureLod(hCorte, vec3(u, float(c/2)), 0.)')}
  #endif`;
/** No meio do OSSOS: careta, piscada e a altura de cada camada de cabelo. */
export const HEROI_OSSOS = (F) => `
  #ifdef HEROI_
    { vec4 ca = LER(${F.CARA}); gP += mPisca*ca.x + mBoca*ca.y + mRiso*LER(${F.IRIS + 1}).w; vAlto = 0.;
      float cw = LER(${F.CABELO}).w, sobe = penteado(cw); vec3 rumo = normalize(mix(gN, normalize(gN*.42 + vec3(0., .8, -.08)), sobe*smoothstep(1.690, 1.715, position.y)));
      if (tp == ${H.CASCA}) { vec2 c = corteH(uvm, cw, 2.); vAlto = extra.x*c.x*LER(${F.TINTA}).w*1.06; vec3 pende = normalize(gN*vec3(1., .2, 1.) + vec3(0., -.55, .25)); gP += rumo*vAlto + pende*vAlto*extra.x*.22*(1. - sobe); }
      if (tp == ${H.MECHA}) { vec2 c = corteH(uvm, cw, 2.); float L = c.x*LER(${F.TINTA}).w*mBoca.z, m = extra.x, ok = step(.0085, L)*step(.53, c.y); gP = position + mRiso*(1. - .30*m)*smoothstep(.006, .018, L) + (normalize(rumo + mPisca)*m + mPisca*m*m*.55)*L*1.10; gP *= ok; } }
  #endif`;
export const HEROI_F = `
  #ifdef HEROI_
    uniform sampler2D hCor, hRel, hMecha; uniform sampler2DArray hCorte, hPelo; varying float vAlto; ${CORTE}
    float comprido(vec2 u) { vec2 c = corteH(u, vCab.w, -1.); return c.x*vTin.w*smoothstep(-.0005, .0005, (c.y - .5)*.032); }
    /** Onde cai a telha de fios: em cima é planta, dos lados é cilindro (19 telhas na volta). */
    vec4 fios(vec3 p, float z, float lod) {
      vec3 q = p - vec3(0., 1.665, .035); float r = length(q.xz), th = atan(r, q.y); vec2 u;
      if (th + (ruido(q.xz*190. + q.y*70.) - .5)*.30 < .98) u = q.xz/max(r, 1e-5)*th*.092; else u = vec2(atan(q.x, -q.z)*.090718, -q.y);
      float e = max(1., vTin.w/${TELHA.alto}); return textureLod(hPelo, vec3(u/${TELHA.lado}/mix(1., e, .3), floor(clamp(z/(${TELHA.alto}*e), 0., .999)*${TELHA.fatias}.)), lod);
    }
  #endif`;
/** Primeiro ramo da cor. */
/** Cada cachinho olha para um lado: é o que quebra o brilho liso de capacete. */
export const HEROI_NORMAL = `
    #if defined(HEROI_) && defined(FIOS_)
      if (tp == ${H.CASCA}) normal = normalize(normal + (vec3(ruido(vB.xy*430.), ruido(vB.yz*430. + 7.), ruido(vB.zx*430. + 13.)) - .5)*.6);
      else if (tp == ${H.MECHA}) normal = normalize(normalize(vNormal) + (vec3(ruido(vNr.xy*vec2(40., 9.)), ruido(vNr.yx*31. + 7.), .5) - .5)*.5);
    #endif`;
export const HEROI_COR = (T) => `
      float mpx = length(fwidth(vB)), nivel = log2(max(mpx/${(TELHA.lado / TELHA.n).toFixed(7)}, 1.)), longe_ = smoothstep(1.2, 3.0, nivel);
      if (tp == ${T.OLHO}) {
        vec2 e = vNr.xy - vec2(vIris.w, .02); float r = length(e), a = atan(e.y, e.x), n = ruido(vec2(a*11., r*16.))*.6 + ruido(vec2(a*27., r*9.))*.4, veia = smoothstep(.62, .9, ruido(vNr.xy*vec2(14., 34.) + 5.))*smoothstep(.45, .9, abs(vNr.x));
        vec3 br = mix(vec3(.60, .52, .465), vec3(.46, .20, .15), .30*smoothstep(.50, .95, abs(vNr.x)) + .35*veia); vec3 ir = vIris.rgb*(.75 + 1.9*n)*(.55 + 1.2*smoothstep(.14, .36, r)); ir *= 1. - .75*smoothstep(.385, .455, r);
        tom = mix(ir, br, smoothstep(.435, .485, r)); tom = mix(vec3(.0025), tom, smoothstep(.165, .195, r)); float palp = mix(.22, 1., smoothstep(.40, -.06, vNr.y))*mix(1., .55, smoothstep(-.18, -.50, vNr.y))*mix(1., .5, smoothstep(.55, .95, abs(vNr.x))); tom *= palp; asp = .08; rl = vec4(.5, .5, .5, 0.);
        vec3 re = reflect(-normalize(vViewPosition), normalize(vNormal)); brilho_ = vec3(.55, .60, .66)*smoothstep(.930, .955, dot(re, normalize(vec3(-.32, .60, .73))))*palp*.9;
      } else if (tp == ${H.FIO}) { float a = texture(hCorte, vec3(vU, 5.)).a; if (a < .15) discard; diffuseColor.a = smoothstep(.15, .75, a); tom = vec3(.006, .004, .003); asp = 1.; mtl = 1.; } // metal preto = não pega brilho do céu
      else if (tp == ${H.CASCA}) {
        float L = comprido(vU), z = vAlto, f = z/max(L, 1e-5); if (L < .0008 || f > 1.02) discard; vec4 t = fios(vB, z, nivel); float cheio = smoothstep(.0012, .0070, L), T_ = mix(1.02, .40 + .70*t.b, cheio);
        float cob = smoothstep(mix(.22, .13, longe_), mix(.55, .40, longe_), t.r)*mix(step(f, T_), smoothstep(T_ + .10, T_ - .12, f), longe_)*mix(.34, 1., cheio); if (cob < .08) discard; diffuseColor.a = cob;
        tom = mix(vCab.rgb, vTin.rgb, smoothstep(.05, .45, f + (L < .004 ? .3 : 0.))); if (vCab.w > 63.5) tom = mix(tom, vCab.rgb*.8, texture(hCorte, vec3(vU, 6.)).x);
        float b = t.g*1.6; tom = (tom + .005)*mix(b, b*b, .5*longe_)*mix(.22, 1.35, f*sqrt(f)); asp = .55; mtl = .45;
      } else if (tp == ${H.MECHA}) {
        vec4 t = texture(hMecha, vec2(vNr.y + (vNr.x*.94 + .03)*.25, vE.x)); float cob = smoothstep(mix(.30, .14, longe_), mix(.62, .42, longe_), t.r); if (cob < .08) discard; diffuseColor.a = cob;
        tom = mix(vCab.rgb, vTin.rgb, smoothstep(.10, .55, vE.x)); if (vCab.w > 63.5) tom = mix(tom, vCab.rgb*.8, texture(hCorte, vec3(vU, 6.)).x); float b = t.g*1.6; tom = (tom + .005)*b*mix(.30, 1.25, vE.x); asp = .52; mtl = .45;
      } else {
        vec4 r = texture(hCor, vU); vec3 k = r.rgb*r.rgb; rl = texture(hRel, vU); tom = mix(vPel*k*2., k, r.a); pele = 1. - r.a; float som = rl.b*2.; rl.b = .5; asp = mix(1., mix(.68, .40, rl.a), smoothstep(.25, .85, som)); // a sombra já vem na cor
        vec4 bb = texture(hCorte, vec3(vU, 5.)); int bi = (int(vCab.w + .5) >> 4) & 3; float ba = bi == 1 ? bb.r : bi == 2 ? bb.g : bi == 3 ? bb.b : 0.; if (vE.x < .5 && ba > .01) { tom = mix(tom, (vCab.rgb + .004)*.9, ba); pele *= 1. - ba; }
        float L = vE.x < .5 ? comprido(vU) : 0.; if (L > .00015) { // couro: de pontinho de máquina até a raiz escura embaixo do cabelo
          float pt = fios(vB, 0., nivel).r, m = smoothstep(.0001, .0014, L), ch = smoothstep(.0020, .0085, L); vec3 cb = mix(vCab.rgb, vTin.rgb, .65); if (vCab.w > 63.5) cb = mix(cb, vCab.rgb*.8, texture(hCorte, vec3(vU, 6.)).x);
          tom *= mix(vec3(1.), vec3(.66, .68, .72), m*.8); float cob = clamp(mix(.42 + .55*pt, 1., ch)*m, 0., 1.); tom = mix(tom, (cb + .004)*mix(.85, .5, ch), cob*mix(.80 + .20*pt, 1., ch)); pele *= 1. - cob; asp = mix(asp, .8, cob); }
        if (vCara.w > .5 && !(abs(vB.y - 1.662) < .0165 && vB.z > .05 && abs(vB.x) < .056)) { tom = vC1.rgb*(.8 + .4*ruido(vB.xy*vec2(900., 500.))); asp = .95; pele = 0.; }
        #ifndef LONGE
          if (vT.z > -.5 && vB.y < 1.57) { float i = 1. - pinta(naTela(vB, vNr), vT.z, tx, ty).r; tom = mix(tom, tom*vec3(.10, .13, .15) + vec3(.004, .006, .007), i*.93); }
        #endif
      }`;
