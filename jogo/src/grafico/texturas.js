// Os materiais do cenário. Cada um é uma foto de domínio público (ferramentas/cenario) numa camada de 512 px:
//   R = claridade (0,5 = a cor do vértice sem mudar)   G, B = relevo   A = eixo de cor (grama seca, ferrugem, limo, cimento à mostra)
// A cor continua vindo do vértice; a foto dá o material: tijolo, telha, reboco, asfalto...
import * as THREE from 'three';
import { MATERIAIS } from './materiais.js';
import { ACALMA, veste, cor } from './malha.js';
import { ilumina } from './luz.js';
import { folha } from './folha.js';
import { pixels } from '../nucleo/acervo.js';
import { folga } from '../nucleo/folga.js';

const N = 512;
const M = N / 2;
const CAMADA = N * N * 4;
const QUANTOS = MATERIAIS.length;
export const TX = Object.fromEntries(MATERIAIS.map((m, i) => [m.nome.toUpperCase(), i]));
/** Acabamentos sem textura própria: os dois acendem à noite. */
export const VITRINE = 43;
export const LAMPADA = 44;

// quanto cada material segura da cor pedida: [viveza, claridade]. Planta e tinta de verdade são mais apagadas do que a gente lembra
Object.assign(ACALMA, {
  [TX.GRAMA]: [0.62, 0.8],
  [TX.FOLHA]: [0.66, 0.78],
  [TX.MATA]: [0.6, 0.72],
  [TX.ASFALTO]: [0.25, 1.05],
  [TX.AREIA]: [0.74, 0.8],
  [TX.PEDRINHA]: [0.5, 0.88],
  [TX.CRU]: [0.8, 0.98],
  [TX.ZINCO]: [0.7, 0.92],
  [TX.PALHA]: [0.8, 0.9],
  [TX.REBOCO]: [0.74, 0.95],
  [TX.TIJOLO]: [0.82, 0.92],
  [TX.TELHA]: [0.74, 0.86],
  [TX.TERRA]: [0.85, 0.92],
});
/** Diz de que material é cada cor. */
export const material = (id, ...cores) => cores.flat().forEach((h) => veste(cor(h), id));

// ---------------------------------------------------------------- foto → camada
// imagem de 512 x 768: em cima a claridade; embaixo, pela metade, o eixo de cor e o relevo de grande escala
const LN = Float32Array.from({ length: 256 }, (_, i) => Math.log(Math.max(0.03, i / 128)));
const A0 = Uint16Array.from({ length: N }, (_, x) => (x & 1 ? (x - 1) / 2 : (x / 2 + M - 1) % M));
const A1 = Uint16Array.from({ length: N }, (_, x) => (A0[x] + 1) % M);
const PESO = Float32Array.from({ length: N }, (_, x) => (x & 1 ? 0.25 : 0.75));
const alto = new Float32Array(N * N);
function camada({ data: p }, d, o) {
  const baixo = N * N * 4;
  for (let y = 0, i = 0; y < N; y++) {
    const l = N - 1 - y; // a foto é de cabeça para cima; a textura cresce para o alto
    const g = PESO[l];
    const l0 = baixo + A0[l] * N * 4;
    const l1 = baixo + A1[l] * N * 4;
    for (let x = 0, c = l * N * 4; x < N; x++, i++, c += 4) {
      const f = PESO[x];
      const a = A0[x] * 4;
      const b = A1[x] * 4;
      const e = (1 - f) * (1 - g);
      const q = f * (1 - g);
      const r = (1 - f) * g;
      const s = f * g;
      const k = o + i * 4;
      d[k] = p[c];
      d[k + 3] = p[l0 + a] * e + p[l0 + b] * q + p[l1 + a] * r + p[l1 + b] * s;
      const m = M * 4;
      alto[i] = (p[l0 + m + a] * e + p[l0 + m + b] * q + p[l1 + m + a] * r + p[l1 + m + b] * s) * 0.047 + LN[p[c]];
    }
  }
  for (let y = 0, k = o; y < N; y++) {
    const cima = ((y + 1) % N) * N;
    const sob = ((y + N - 1) % N) * N;
    const aqui = y * N;
    for (let x = 0; x < N; x++, k += 4) {
      const dx = alto[aqui + ((x + 1) % N)] - alto[aqui + ((x + N - 1) % N)];
      const dy = alto[cima + x] - alto[sob + x];
      const q = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      d[k + 1] = 127.5 - dx * q;
      d[k + 2] = 127.5 - dy * q;
    }
  }
}
async function leCamadas() {
  const d = new Uint8Array(CAMADA * QUANTOS);
  for (let i = 0; i < QUANTOS; i += 4)
    await Promise.all(
      MATERIAIS.slice(i, i + 4).map(async (m, k) => {
        camada(await pixels('chao-' + m.nome), d, (i + k) * CAMADA);
        await folga();
      }),
    );
  return d;
}

const comuns = {
  atlas: { value: null },
  tabela: {
    value: MATERIAIS.flatMap((m) => [
      new THREE.Vector4(...m.cor[0], m.metros),
      new THREE.Vector4(...m.cor[1], m.relevo),
      new THREE.Vector4(m.cimento, m.brilho, m.sujo, 0),
    ]),
  },
  ceuAlto: { value: new THREE.Color('#5fb4dc') },
  ceuBaixo: { value: new THREE.Color('#ffe9c6') },
};
/** O que o vidro e o chão liso refletem, conforme a hora. */
export const reflexoDoCeu = comuns;

/** Lê as fotos enquanto a cidade é construída. Os materiais já podem existir: a textura só precisa estar pronta no primeiro desenho. */
export async function leMateriais() {
  const t = folha(new THREE.DataArrayTexture(await leCamadas(), N, N, QUANTOS), leCamadas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  comuns.atlas.value = t;
}

const v3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;
/** Sujeira de grande escala: uma folha para parede, outra para chão, cada uma com as duas pontas de cor. */
const SUJO = [TX.SUJOPAREDE, TX.SUJOCHAO].map((id) => ({ id, ...MATERIAIS[id] }));

export function materialCenario(op = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...op });
  return ilumina(m, {
    compacta: true,
    chave: 'cenario',
    uniforms: comuns,
    vertice: (v) =>
      v
        .replace(
          '#include <common>',
          `#include <common>
        uniform vec4 tabela[${QUANTOS * 3}]; flat varying vec4 vT0, vT1; flat varying vec3 vT2;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        { int k = int(vTx + .5); k = k < ${QUANTOS} ? k*3 : 0; vT0 = tabela[k]; vT1 = tabela[k + 1]; vT2 = tabela[k + 2].xyz; }`,
        ),
    fragmento: (f) =>
      f
        .replace(
          '#include <common>',
          `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray atlas; uniform vec3 ceuAlto, ceuBaixo;
        flat varying vec4 vT0, vT1; flat varying vec3 vT2; // cor 0 e tamanho · cor 1 e relevo · cimento, brilho, sujo`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        // de que lado olhar a textura: decide pela face, não pela normal lisa
        int kx = int(vTx + .5), kt = kx < ${QUANTOS} ? kx : 0; vec3 T, B, dX = dFdx(vMundo), dY = dFdy(vMundo), fn = cross(dX, dY), na = abs(fn);
        bool deitado = na.y > .72*length(fn) && kt != ${TX.VIDRO};
        if (deitado) {
          if (kt == ${TX.TELHA} || kt == ${TX.ZINCO} || kt == ${TX.PALHA}) { if (na.x > na.z) { T = vec3(0.,0.,1.); B = vec3(-sign(fn.x),0.,0.); } else { T = vec3(1.,0.,0.); B = vec3(0.,0.,-sign(fn.z)); } }
          else { T = vec3(1.,0.,0.); B = vec3(0.,0.,1.); }
        } else if (na.x > na.z) { T = vec3(0.,0.,-sign(fn.x)); B = vec3(0.,1.,0.); }
        else { T = vec3(sign(fn.z),0.,0.); B = vec3(0.,1.,0.); }
        vec2 lugar = vec2(dot(vMundo, T), dot(vMundo, B));
        vec4 tex = texture(atlas, vec3(lugar/vT0.w, float(kt)));
        diffuseColor.rgb = mix(diffuseColor.rgb*mix(vT0.rgb, vT1.rgb, tex.a), vec3(.40,.365,.32), tex.a*vT2.x)*tex.r*2.;
        if (qual > .5) { // escorrido, limo, óleo e remendo em grande escala: quebram a repetição
          float mede = max(dot(dX, dX), dot(dY, dY));
          if (deitado) { vec4 s = textureLod(atlas, vec3(vMundo.xz/${SUJO[1].metros.toFixed(1)}, ${SUJO[1].id}.), max(0., .5*log2(mede*${((N / SUJO[1].metros) ** 2).toFixed(1)}))); diffuseColor.rgb *= mix(${v3(SUJO[1].cor[0])}, ${v3(SUJO[1].cor[1])}, s.a)*s.r*2.; }
          else if (vT2.z > 0.) {
            vec4 s = textureLod(atlas, vec3(lugar/${SUJO[0].metros.toFixed(1)}, ${SUJO[0].id}.), max(0., .5*log2(mede*${((N / SUJO[0].metros) ** 2).toFixed(1)})));
            float barra = 1. - smoothstep(0., .5 + s.r*1.3, vAlt); // respingo de chuva e pé de parede
            diffuseColor.rgb *= mix(vec3(1.), mix(${v3(SUJO[0].cor[0])}, ${v3(SUJO[0].cor[1])}, s.a)*s.r*2.*mix(vec3(1.), vec3(.58,.51,.44), barra*.75), vT2.z);
          }
        }
        if (kx >= ${VITRINE}) totalEmissiveRadiance += diffuseColor.rgb * noite * (kx == ${LAMPADA} ? 3.4 : .85);`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
        if (qual > .5) { vec2 r = (tex.gb*2. - 1.)*vT1.w; normal = normalize(normal + (viewMatrix * vec4(T*r.x + B*r.y, 0.)).xyz); }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        if (vT2.y > 0. && qual > .5) { // chão liso devolve o céu de raspão e o sol de frente
          vec3 V = normalize(vViewPosition); float raspa = pow(1. - clamp(dot(normal, V), 0., 1.), 5.);
          outgoingLight += vT2.y*tex.r*(ceuBaixo*raspa*.42*ml.a + directLight.color*pow(max(dot(normal, normalize(V + directLight.direction)), 0.), 38.)*.16);
        }
        if (kt == ${TX.VIDRO}) { // vidro devolve o céu; de noite, algumas janelas têm gente em casa
          vec3 V = normalize(vViewPosition), R = inverseTransformDirection(reflect(-V, normal), viewMatrix);
          float f = pow(1. - clamp(dot(normal, V), 0., 1.), 3.);
          float faixa = smoothstep(.55, .75, sin((vMundo.x + vMundo.z)*2.1 + vMundo.y*2.6)*.5 + .5); // risco de luz na diagonal
          vec3 ref = mix(vec3(.30,.27,.25)*(1. - .85*noite), mix(ceuBaixo, ceuAlto, smoothstep(.0, .35, R.y)), smoothstep(-.12, .06, R.y + .05));
          outgoingLight = mix(vec3(.018,.030,.040) + outgoingLight*.25, ref, .12 + .10*faixa + .7*f);
          float h = fract(sin(dot(floor(vCanto*1.7 + .31), vec3(12.99, 78.23, 37.71)))*43758.55);
          if (h > .5) outgoingLight = mix(outgoingLight, mix(vec3(1.05,.62,.25), vec3(.42,.62,.95), step(.94, h))*(.55 + .75*fract(h*17.))*(.8 + .35*smoothstep(0., 1.3, vMundo.y - vCanto.y)), smoothstep(.35 + .4*fract(h*31.), .62 + .38*fract(h*31.), noite)*.92);
        }
        #include <opaque_fragment>`,
        ),
  });
}
