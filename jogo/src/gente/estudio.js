// A gente de estúdio: corpo, roupa, mão e cabeça prontos. Qualquer blusa serve com qualquer calça, sapato e cabeça do mesmo sexo.
// Uma pessoa é uma lista de pedaços de tira; a placa busca os vértices de cada pedaço em textura (estudio-shader.js).
// Por isso a rua cheia sai em três chamadas: os corpos, o fio solto dos cabelos e as sombras. As imagens ficam no armário.
import * as THREE from 'three';
import { crus, pacote } from '../nucleo/acervo.js';
import { folga } from '../nucleo/folga.js';
import { folha } from '../grafico/folha.js';
import { ilumina, SOL, FORCA_SOMBRA } from '../grafico/luz.js';
import { Armario } from './armario.js';
import { figurino } from './figurino.js';
import { G } from './esqueleto.js';
import { perfis } from './encosto.js';
import { FRAGMENTO, LADO, SOMBRA, VERTICE } from './estudio-shader.js';

const VAGAS = { corpo: 4096, fio: 1024, sombra: 3072 }; // pedaços por quadro
const FOLHAS_GRANDES = 22;
const NITIDO = 11; // m: até aqui a pessoa merece a folha grande

/** Malha e imagens, lidas antes de haver cena. */
export async function leEstudio() {
  return { ...(await pacote('estudio', true)), folhas: crus('estudio-folhas') };
}

/** Vértices (posição, normal, folha, ossos, dedo) e, em seguida, o quanto cada um anda em cada careta da cabeça. */
function vertices({ v }) {
  const n = v.z.length;
  const m = v.m.length / 15;
  const d = new Uint32Array(LADO.vertices * Math.ceil((n + m) / LADO.vertices) * 4);
  for (let i = 0, k = 0; i < n; i++) {
    d[k++] = v.p[i * 3] | (v.p[i * 3 + 1] << 16);
    d[k++] = v.p[i * 3 + 2] | ((v.n[i * 2] & 255) << 16) | ((v.n[i * 2 + 1] & 255) << 24);
    d[k++] = v.u[i * 2] | (v.u[i * 2 + 1] << 16);
    d[k++] = v.o[i] | (v.w[i] << 8) | (v.z[i] << 16) | (v.d[i] << 24);
  }
  const b = new Int8Array(d.buffer, n * 16);
  for (let i = 0; i < m; i++) for (let k = 0; k < 15; k++) b[i * 16 + k] = v.m[i * 15 + k];
  return d;
}
/** Tiras de triângulos. No arquivo cada número é "quanto falta para o maior já visto", que é pequeno e aperta bem. */
function tiras({ meta, v }) {
  const a = v.i;
  const d = new Uint16Array(LADO.tiras * Math.ceil(a.length / LADO.tiras));
  const { pecas } = meta;
  for (let p = 0; p < pecas.length; p++) {
    const fim = pecas[p + 1]?.i ?? a.length;
    for (let j = pecas[p].i, topo = -1; j < fim; j++) {
      const x = topo + 1 - ((a[j] - (j ? a[j - 1] : 0)) & 65535);
      if (x > topo) topo = x;
      d[j] = x;
    }
  }
  return d;
}
const inteira = (d, largura, formato, tipo, refaz) => {
  const t = new THREE.DataTexture(
    d,
    largura,
    d.length / largura / (formato === THREE.RGBAIntegerFormat ? 4 : 1),
    formato,
    tipo,
  );
  t.needsUpdate = true;
  return folha(t, refaz);
};

/** A malha de um pedaço (64 cantos em tira), repetida quantas vezes for preciso. */
class Fila {
  constructor(cena, m, vagas, n) {
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        Float32Array.from({ length: n }, (_, i) => i),
        1,
      ),
    );
    const q = [];
    for (let i = 0; i < n - 2; i++) q.push(...(i & 1 ? [i + 1, i, i + 2] : [i, i + 1, i + 2]));
    g.setIndex(q);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(vagas * 4), 4);
    this.b.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('pedaco', this.b);
    g.instanceCount = 0;
    this.vagas = vagas;
    this.n = 0;
    const o = (this.o = new THREE.Mesh(g, m));
    o.frustumCulled = false;
    o.receiveShadow = true;
    o.visible = false;
    cena.add(o);
  }
  /** Põe k pedaços: começo na tira, primeiro vértice da peça, linha da pessoa e casa, começo das caretas. */
  poe(tira, k, base, casa, careta, passo) {
    const a = this.b.array;
    if (this.n + k > this.vagas) k = this.vagas - this.n;
    for (let j = 0, i = this.n * 4; j < k; j++) {
      a[i++] = tira + j * passo;
      a[i++] = base;
      a[i++] = casa;
      a[i++] = careta;
    }
    this.n += k;
  }
  termina() {
    this.o.visible = this.n > 0;
    this.g.instanceCount = this.n;
    if (!this.n) return;
    this.b.clearUpdateRanges();
    this.b.addUpdateRange(0, this.n * 4);
    this.b.needsUpdate = true;
  }
}

export class Estudio {
  constructor(cena, u, envMap, panos) {
    this.cena = cena;
    this.panos = panos;
    this.envMap = envMap;
    this.u = {
      ...u,
      eVert: { value: null },
      eTira: { value: null },
      eMini: { value: null },
      ePerto: { value: null },
      eMao: { value: null },
    };
  }
  async prepara(r, lido, aoAndar) {
    const { meta } = lido;
    const { cena, u, envMap } = this;
    this.r = r;
    this.meta = meta;
    this.pecas = meta.pecas;
    this.qual = new Map(meta.pecas.map((p, i) => [p.tipo + '/' + p.id, i]));
    this.nVert = lido.v.z.length;
    this.perfis = perfis(lido);
    const outra = () => pacote('estudio', true);
    u.eVert.value = inteira(vertices(lido), LADO.vertices, THREE.RGBAIntegerFormat, THREE.UnsignedIntType, async () =>
      vertices(await outra()),
    );
    u.eTira.value = inteira(tiras(lido), LADO.tiras, THREE.RedIntegerFormat, THREE.UnsignedShortType, async () =>
      tiras(await outra()),
    );
    u.eMao.value = Float32Array.from(
      [0, 1].flatMap((s) => meta.maos[s].flatMap((dedo) => dedo.flatMap((p) => [...p, 0]))),
    );
    await folga();
    this.armario = new Armario(lido.folhas, meta.pecas, meta.miudas, FOLHAS_GRANDES);
    u.eMini.value = this.armario.mini.texture;
    u.ePerto.value = this.armario.perto.texture;
    await this.armario.enche(r, aoAndar);
    const tresLuzes = THREE.ShaderChunk.lights_fragment_maps.replace(
      /iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/,
      '',
    );
    const material = (fio) => {
      const m = new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.9, side: THREE.DoubleSide });
      if (fio)
        Object.assign(m, {
          alphaToCoverage: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.ZeroFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
        }); // a borda do fio some aos poucos sem furar o canvas
      m.defines = { ...m.defines, ...(fio ? { FIO_: 1 } : {}) };
      return ilumina(m, {
        vertice: VERTICE(meta),
        fragmento: FRAGMENTO(meta, tresLuzes),
        uniforms: u,
        chave: 'estudio' + (fio ? 'F' : ''),
      });
    };
    const sombra = Object.assign(
      new THREE.ShaderMaterial({
        uniforms: { ...u, sol: { value: SOL }, forca: FORCA_SOMBRA },
        vertexShader: SOMBRA(meta),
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
        forceSinglePass: true,
      },
    );
    const n = meta.pontos;
    this.corpo = new Fila(cena, material(false), VAGAS.corpo, n);
    this.fio = new Fila(cena, material(true), VAGAS.fio, n);
    this.sombra = new Fila(cena, sombra, VAGAS.sombra, n);
    this.sombra.o.renderOrder = 1;
    this.sombra.o.receiveShadow = false;
    this.filas = [this.corpo, this.fio, this.sombra];
  }
  /** O visual de alguém vira peças, cores e o pedaço da ficha que não muda. */
  veste(v) {
    return figurino(this, v);
  }
  comeca() {
    for (const f of this.filas) f.n = 0;
  }
  termina() {
    for (const f of this.filas) f.termina();
  }
  _peca(fila, l, casa, i, nivel, grupo) {
    const p = this.pecas[i];
    const [ini, k] = p.lods[nivel * 2 + grupo];
    if (k) fila.poe(p.i + ini, k, p.b, l * 4 + casa, p.m === undefined ? -1 : this.nVert + p.m, this.meta.pontos - 2);
  }
  /** Sombra no chão: sempre a versão mais leve que ainda parece gente. */
  risca(e, l, dist) {
    const n = dist < 7 ? 1 : 2;
    const [ci, ba, pe, ca] = e.casas;
    this._peca(this.sombra, l, 0, ci, n, 0);
    this._peca(this.sombra, l, 0, ci, n, 1);
    if (ba >= 0) this._peca(this.sombra, l, 1, ba, n, 0);
    if (pe >= 0) this._peca(this.sombra, l, 2, pe, n, 1);
    if (ca >= 0) this._peca(this.sombra, l, 3, ca, n, 0);
  }
  /**
   * Põe uma pessoa na fila. e: o que `veste` devolveu; l: linha dela na ficha; D e base: onde a ficha começa;
   * so: 'bracos' (só braço e mão) ou 'corpo' (tudo menos a cabeça), para a primeira pessoa.
   */
  poe(e, l, D, base, nivel, dist, so) {
    const { armario: A, corpo, fio } = this;
    const [ci, ba, pe, ca] = e.casas;
    const o = base + (G.ROUPA + 2) * 4;
    for (let k = 0; k < 4; k++) {
      const i = e.casas[k];
      if (i < 0) continue;
      const c = dist < NITIDO ? A.pede(i, 1 / (dist + 0.1)) : -1;
      D[o + k * 12 + 1] = c;
      D[o + k * 12 + 2] = c < 0 ? 0 : A.nitida(i);
    }
    this._peca(corpo, l, 0, ci, nivel, 1);
    if (so === 'bracos') return;
    this._peca(corpo, l, 0, ci, nivel, 0);
    if (ba >= 0) this._peca(corpo, l, 1, ba, nivel, 0);
    if (pe >= 0) this._peca(corpo, l, 2, pe, nivel, 1);
    if (so || ca < 0) return;
    this._peca(corpo, l, 3, ca, nivel, 0);
    if (!e.semFio) this._peca(fio, l, 3, ca, nivel, 1);
  }
}
