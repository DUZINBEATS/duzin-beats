// Veículo longe é figura: a foto dele, tirada aqui mesmo na abertura, em dezesseis ângulos. Dois triângulos no lugar de três mil.
// A foto não guarda cor: guarda quanto de cada ponto é lataria, quanto é cinza e quanto é lanterna. A tinta entra na hora de desenhar.
import * as THREE from 'three';
import { ilumina } from '../grafico/luz.js';

const ANGULOS = 16;
const W = 96; // cada foto, em pontos
const A = 48;
const BORDA = 3;
const SOBE = 0.07; // a câmera de rua olha um tiquinho de cima
const VOLTA = Math.PI * 2;

/** ID = número de cada material da frota; n = quantos materiais; ficha COR1 = onde mora a cor da lataria. */
export class Figuras {
  constructor({ fichas, pal, ID, COR1 }) {
    this.pal = pal;
    this.ID = ID;
    this.nomes = new Map(); // modelo -> { k: linha na folha, R: meia largura, H: altura, longe: a partir de quantos metros }
    this.L = [];
    this.u = { fichas, figuras: { value: null }, medidas: { value: [] } };
    this.COR1 = COR1;
  }
  /** g = malha mais leve do modelo. */
  soma(nome, g) {
    const p = g.attributes.position.array;
    let R = 0;
    let H = 0;
    for (let i = 0; i < p.length; i += 3) {
      R = Math.max(R, Math.hypot(p[i], p[i + 2]));
      H = Math.max(H, p[i + 1]);
    }
    const f = { k: this.L.length, R: R * 1.02, H: H * 1.02, longe: 58 * Math.min(2.4, Math.max(0.72, R / 2.25)), g };
    this.nomes.set(nome, f);
    this.L.push(f);
    this.u.medidas.value.push(new THREE.Vector2(f.R, f.H));
  }
  material() {
    const n = this.L.length;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    return ilumina(m, {
      chave: 'figuras' + n,
      uniforms: this.u,
      vertice: (v) =>
        v
          .replace(
            '#include <common>',
            `#include <common>
            uniform highp sampler2D fichas; uniform vec2 medidas[${n}]; attribute float linha; varying vec2 vFig; flat varying vec3 vLata;
            vec3 figD; float figR;`,
          )
          .replace(
            '#include <beginnormal_vertex>',
            `int fL = int(linha), fK = int(fract(linha)*64. + .5);
            vec4 fA = texelFetch(fichas, ivec2(0, fL), 0), fB = texelFetch(fichas, ivec2(1, fL), 0), fC = texelFetch(fichas, ivec2(2, fL), 0);
            vLata = texelFetch(fichas, ivec2(${this.COR1}, fL), 0).rgb;
            vec3 figO = vec3(fA.w, fB.w, fC.w), figV = cameraPosition - figO; figD = normalize(figV);
            vec3 objectNormal = normalize(figD*vec3(.8, 0., .8) + vec3(0., 1., 0.));`,
          )
          .replace(
            '#include <begin_vertex>',
            `figR = medidas[fK].x; float figS = figR*${SOBE};
            float figN = mod(floor(atan(dot(figV, vec3(fA.x, fB.x, fC.x)), dot(figV, vec3(fA.z, fB.z, fC.z)))/${(VOLTA / ANGULOS).toFixed(6)} + .5), ${ANGULOS}.);
            vec3 transformed = figO + normalize(cross(vec3(0., 1., 0.), figD))*position.x*figR + vec3(fA.y, fB.y, fC.y)*(position.y*(medidas[fK].y + 2.*figS) - figS);
            vFig = (vec2(figN, float(fK)) + vec2(position.x*.5 + .5, position.y)*vec2(${1 - (2 * BORDA) / W}, ${1 - (2 * BORDA) / A}) + vec2(${BORDA / W}, ${BORDA / A}))*vec2(${1 / ANGULOS}, ${1 / n});`,
          )
          .replace(
            '#include <fog_vertex>',
            `#include <fog_vertex>
            { vec4 c = projectionMatrix*viewMatrix*vec4(transformed + figD*figR*.8, 1.); gl_Position.z = c.z/c.w*gl_Position.w; } // na frente do chão e da guia`,
          ),
      fragmento: (f) =>
        f
          .replace(
            '#include <common>',
            '#include <common>\nuniform sampler2D figuras; varying vec2 vFig; flat varying vec3 vLata;',
          )
          .replace(
            '#include <color_fragment>',
            'vec4 fg = texture2D(figuras, vFig); if (fg.a < .5) discard; fg.rgb /= fg.a; fg.rgb *= fg.rgb; diffuseColor.rgb = vLata*fg.r + vec3(.94, .97, 1.)*fg.g + vec3(.62, .012, .014)*fg.b;',
          ),
    });
  }
  /** Tira as fotos. De novo quando a placa de vídeo perde a memória. */
  retrata(r) {
    const n = this.L.length;
    this.alvo ??= new THREE.WebGLRenderTarget(ANGULOS * W, n * A, {
      stencilBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const { ID } = this;
    const m = (this.mRetrato ??= new THREE.ShaderMaterial({
      uniforms: { pal: { value: this.pal } },
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 q; uniform vec4 pal[${this.pal.length}]; varying vec3 vC;
        void main() { int m = int(q.y + .5); float luz = mix(1., q.x/255., .8)*(.58 + .32*normal.y), cinza = dot(pal[m].rgb, vec3(.3, .6, .1)); vC = vec3(0.);
          if (m == ${ID.PINTURA} || m == ${ID.LONA}) vC.r = luz; else if (m == ${ID.LANTERNA}) vC.b = luz; else vC.g = luz*(m == ${ID.PINTURA2} || m == ${ID.ESTOFADO} ? .03 : m == ${ID.ARO} ? .22 : m == ${ID.VIDRO} ? .045 : cinza);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(sqrt(vC), 1.); }',
    }));
    const cena = new THREE.Scene();
    const cam = new THREE.OrthographicCamera();
    const cor = r.getClearColor(new THREE.Color()).clone();
    const alfa = r.getClearAlpha();
    const auto = r.autoClear;
    r.setRenderTarget(this.alvo);
    r.setClearColor('#000000', 0);
    r.clear(true, true, false);
    r.autoClear = false;
    for (const f of this.L) {
      const g = new THREE.BufferGeometry();
      for (const a of ['position', 'normal', 'q']) g.setAttribute(a, f.g.attributes[a]);
      g.setIndex(f.g.index);
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      cena.add(o);
      cam.left = -f.R;
      cam.right = f.R;
      cam.bottom = -f.R * SOBE;
      cam.top = f.H + f.R * SOBE;
      cam.near = 1;
      cam.far = 60;
      cam.updateProjectionMatrix();
      for (let k = 0; k < ANGULOS; k++) {
        const a = (k * VOLTA) / ANGULOS;
        cam.position.set(Math.sin(a) * 30, 30 * SOBE, Math.cos(a) * 30);
        cam.lookAt(0, 0, 0);
        this.alvo.viewport.set(k * W + BORDA, f.k * A + BORDA, W - 2 * BORDA, A - 2 * BORDA);
        r.setRenderTarget(this.alvo);
        r.render(cena, cam);
      }
      cena.remove(o);
    }
    this.alvo.viewport.set(0, 0, ANGULOS * W, n * A);
    r.setRenderTarget(null);
    r.setClearColor(cor, alfa);
    r.autoClear = auto;
    this.u.figuras.value = this.alvo.texture;
  }
}
/** O papel em que a foto é colada. */
export function papel() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
