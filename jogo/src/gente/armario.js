// O armário: a imagem de cada roupa e cabeça da gente de estúdio, guardada na placa em dois tamanhos.
// Pequena, de todo mundo, sempre pronta. Grande, só de quem está perto: entra uma por quadro, quando alguém chega,
// e toma o lugar da que está há mais tempo sem uso.
import * as THREE from 'three';
import { imagem } from '../nucleo/acervo.js';
import { mede } from '../nucleo/diario.js';

const MINI = 128;
const PERTO = 512;
const JUNTAS = 2; // imagens abrindo ao mesmo tempo
const APARECE = 0.25; // segundos para a grande tomar o lugar da pequena

/** Camadas de textura que a própria placa pinta, com todos os tamanhos menores (mip) à parte. */
function camadas(lado, n) {
  const t = new THREE.WebGLArrayRenderTarget(lado, lado, n, {
    depthBuffer: false,
    colorSpace: THREE.SRGBColorSpace,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: 2,
  });
  t.texture.mipmaps = Array.from({ length: Math.log2(lado) + 1 }, () => ({}));
  return t;
}

export class Armario {
  /** bytes: todas as imagens em fila; fichas[i].f = [começo, tamanho]. grandes = quantas folhas grandes cabem ao mesmo tempo. */
  constructor(bytes, fichas, grandes) {
    this.bytes = bytes;
    this.fichas = fichas;
    this.mini = camadas(MINI, fichas.length);
    this.perto = camadas(PERTO, grandes);
    this.onde = new Int16Array(fichas.length).fill(-1); // folha grande de cada peça
    this.dono = new Int16Array(grandes).fill(-1);
    this.uso = new Float64Array(grandes);
    this.chegou = new Float64Array(fichas.length);
    this.quer = new Float32Array(fichas.length); // quanto alguém precisa da grande: 0 = ninguém
    this.abertas = []; // [peça, imagem] esperando a vez de subir
    this.abrindo = new Set();
    this.vida = 0; // muda quando a placa esquece tudo: imagem pedida antes disso não vale mais
    this.t = 0;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.tela = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { fonte: { value: null }, parte: { value: new THREE.Vector4() }, nivel: { value: 0 } },
        vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        // parte: altura da cor na imagem, altura e largura da máscara, altura usada da camada
        fragmentShader: `uniform sampler2D fonte; uniform vec4 parte; uniform float nivel; varying vec2 vU;
          vec4 le(vec2 u, vec2 canto, vec2 lado, float n) { vec2 m = .5*exp2(n)/vec2(textureSize(fonte, 0)); return textureLod(fonte, canto + clamp(u*lado, m, lado - m), n); }
          void main() {
            vec2 u = vec2(vU.x, min(vU.y/parte.w, 1.)); float m = le(u, vec2(0., parte.x), parte.zy, max(nivel - log2(1./parte.z), 0.)).g;
            gl_FragColor = vec4(le(u, vec2(0.), vec2(1., parte.x), nivel).rgb, m <= .0031308 ? 12.92*m : 1.055*pow(m, 1./2.4) - .055);
          }`,
      }),
    );
    this.tela.frustumCulled = false;
  }
  async _abre(i) {
    const [o, n] = this.fichas[i].f;
    return imagem(this.bytes.subarray(o, o + n));
  }
  /** Copia uma imagem aberta para a camada, em todos os tamanhos. */
  _passa(r, i, img, alvo, camada) {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.flipY = false;
    t.needsUpdate = true;
    const u = this.tela.material.uniforms;
    const lado = alvo.width;
    const inteira = this.fichas[i].tipo === 'cabeca' ? 1 : 2; // a máscara da roupa tem metade do tamanho
    const h = img.height / (1 + 1 / inteira);
    u.fonte.value = t;
    u.parte.value.set(h / img.height, 1 - h / img.height, 1 / inteira, h / img.width);
    const antes = r.getRenderTarget();
    for (let n = 0; n < alvo.texture.mipmaps.length; n++) {
      alvo.viewport.set(0, 0, lado >> n, lado >> n);
      r.setRenderTarget(alvo, camada, n);
      u.nivel.value = n + Math.log2(PERTO / lado);
      r.render(this.tela, this.cam);
    }
    r.setRenderTarget(antes);
    t.dispose();
    img.close();
  }
  /** As pequenas, todas. Vale para a abertura e para quando o celular apaga a placa. */
  async enche(r, aoAndar) {
    const n = this.fichas.length;
    this.vida++;
    this.onde.fill(-1);
    this.dono.fill(-1);
    for (const [, img] of this.abertas.splice(0)) img.close();
    for (let i = 0; i < n; i += 6) {
      const l = Array.from({ length: Math.min(6, n - i) }, (_, k) => i + k);
      const imgs = await Promise.all(l.map((k) => this._abre(k)));
      l.forEach((k, j) => this._passa(r, k, imgs[j], this.mini, k));
      aoAndar?.((i + l.length) / n);
    }
  }
  /** Alguém com esta peça está perto. Devolve a camada da folha grande, ou -1 se ela ainda não chegou. */
  pede(i, urgencia) {
    const c = this.onde[i];
    if (c >= 0) this.uso[c] = this.t;
    else if (urgencia > this.quer[i]) this.quer[i] = urgencia;
    return c;
  }
  /** Quanto da folha grande já aparece (0 a 1). */
  nitida(i) {
    return Math.min(1, (this.t - this.chegou[i]) / APARECE);
  }
  /** Uma vez por quadro, antes de desenhar: sobe no máximo uma folha e manda abrir a próxima da fila. */
  quadro(r, dt) {
    this.t += dt;
    const pronta = this.abertas.shift();
    if (pronta) {
      const [i, img] = pronta;
      let c = 0;
      for (let k = 1; k < this.dono.length; k++) if (this.uso[k] < this.uso[c] || this.dono[k] < 0) c = k;
      if (this.dono[c] >= 0 && this.uso[c] >= this.t - dt * 1.5)
        img.close(); // todas em uso agora: fica na pequena
      else {
        if (this.dono[c] >= 0) this.onde[this.dono[c]] = -1;
        this.dono[c] = i;
        this.onde[i] = c;
        this.uso[c] = this.chegou[i] = this.t;
        mede('roupa de perto', () => this._passa(r, i, img, this.perto, c));
      }
    }
    if (this.abrindo.size < JUNTAS) {
      let i = -1;
      for (let k = 0; k < this.quer.length; k++)
        if (this.quer[k] > 0 && !this.abrindo.has(k) && (i < 0 || this.quer[k] > this.quer[i])) i = k;
      if (i >= 0) this._chama(i);
    }
    this.quer.fill(0);
  }
  async _chama(i) {
    const { vida } = this;
    this.abrindo.add(i);
    const img = await this._abre(i);
    this.abrindo.delete(i);
    if (vida === this.vida && this.onde[i] < 0) this.abertas.push([i, img]);
    else img.close();
  }
}
