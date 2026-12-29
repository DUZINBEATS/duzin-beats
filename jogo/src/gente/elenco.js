// Desenha todo mundo com poucas chamadas: cada peça (braço, camisa, tênis, cabeça...) é uma malha repetida,
// e cada pessoa é uma linha de textura com a pose, o tom de pele e o rosto. Rosto é a MESMA malha para todos:
// a tabela `rostos` diz quanto cada vértice anda para virar cada pessoa.
import * as THREE from 'three';
import { ilumina, pisa, SOL, FORCA_SOMBRA } from '../grafico/luz.js';
import { avista } from '../grafico/horizonte.js';
import { pacote } from '../nucleo/acervo.js';
import { folga } from '../nucleo/folga.js';
import { Panos } from './panos.js';
import { ALTURA } from './passo.js';
import { BARBA, HEROI, leHeroi } from './heroi.js';
import { leFolhas } from './folhas.js';
import { Estudio, leEstudio } from './estudio.js';
import { lin, tomDePele } from './figurino.js';
import { MAO, mexe, escreve } from './maos.js';
import { SK, CS, SN, F, G, IRIS, LARG, T } from './esqueleto.js';
import { FRAGMENTO, VERTICE_P, LONGE_V, LONGE_F, SOMBRA_V } from './elenco-shader.js';

const { sin, cos, min, max } = Math;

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

/** Malhas e imagens do elenco, lidas antes de haver cena: é o que `prepara` espera receber. */
export async function leElenco() {
  const { meta, v } = await pacote('gente');
  const [folhas, heroi, estudio, enfeites] = await Promise.all([
    leFolhas(meta.relevos),
    leHeroi(),
    leEstudio(),
    pacote('enfeites'),
  ]);
  return { meta, v, folhas, heroi, estudio, enfeites };
}

const CELULAR = { c1: lin('#141418'), pano: null, c2: lin('#0a0a0c'), asp: 0.3, c3: lin('#ffffff'), met: 0 };
const CHOPE = { c1: lin('#d8d4cc'), pano: null, c2: lin('#d8d4cc'), asp: 0.2, c3: lin('#c98a1e'), met: 0 };
const VP = new THREE.Matrix4();
const BOLA = new THREE.Sphere();

// boné e chapéu são feitos na cabeça de referência: meia largura, testa, nuca, topo e altura do olho (CRANIO em enfeites.py)
const MOLDE = [0.08, 0.12, -0.085, 1.8, 1.684];
const CHAPEU = /^(bone|boneTras|chapeu)$/;
/** Quanto o molde estica para caber na cabeça da pessoa: escala e deslocamento por eixo. Cabelão não aceita chapéu (null). */
function medida([larg, testa, nuca, topo], olho) {
  if (larg > 0.0995) return null;
  const x = larg / MOLDE[0];
  const y = (topo - olho) / (MOLDE[3] - MOLDE[4]);
  const z = (testa - max(nuca, -0.105)) / (MOLDE[1] - MOLDE[2]); // coque e rabo ficam para fora
  return [x, y, z, olho - y * MOLDE[4], testa - z * MOLDE[1]];
}

const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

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

  /** Recebe o que `leElenco` leu e monta tudo com a placa r. aoAndar(0..1) entre um passo e outro. */
  async prepara(r, lido, aoAndar = () => {}) {
    const { meta, v, folhas, heroi } = lido;
    this.estudio = new Estudio(this.cena, this.u, this.envMap, this.panos);
    await this.estudio.prepara(r, lido.estudio, (f) => aoAndar(f * 0.4));
    await folga();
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
    for (const k in folhas) this.u[k].value = folhas[k];
    const enf = lido.enfeites.meta.pecas;
    for (const nome in enf) if (enf[nome].camada >= 0) enf[nome].camada += meta.relevos;
    for (const nome in meta.pecas)
      if (!enf[nome]) for (let l = 0; l < meta.pecas[nome].lods; l++) this._monta(nome, l, meta.pecas[nome], v);
    for (const nome in enf) for (let l = 0; l < enf[nome].lods; l++) this._monta(nome, l, enf[nome], lido.enfeites.v);
    aoAndar(0.6);
    await folga();
    await this.panos.prepara((f) => aoAndar(0.6 + f * 0.4));
    const h = (this.heroi = heroi);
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
    }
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

  /** Quadro novo. cam: câmera que vai ver (quem está fora do quadro nem entra na fila); dt: tempo desde o outro. */
  comeca(cam = null, dt = 0) {
    for (const p of this.pecas.values()) p.n = 0;
    this.estudio?.comeca();
    this.dt = dt;
    this.vista = cam
      ? (this._vista ??= new THREE.Frustum()).setFromProjectionMatrix(
          VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
        )
      : null;
    this.n = 0;
    this.contato.count = 0;
    this.longe = false;
    this.panos.quadro();
  }
  /** Quem for desenhado daqui em diante está longe: sem sombra projetada. */
  daquiPraLonge() {
    this.longe = true;
  }
  /** O que muda de imagem neste quadro sobe para a placa agora, antes do desenho. */
  entrega(r, dt) {
    this.panos.entrega(r);
    this.estudio.armario.quadro(r, dt);
  }
  termina() {
    this.estudio?.termina();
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
    const est = this.estudio.veste(v);
    const id = this.ID[v.rosto] ?? 7;
    const f = est ? est.s : id >= 12 ? 1 : 0;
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
    const longa = c && /^(camisa|moletom|canguru|jaqueta|terno|blusa)$/.test(c.peca);
    const aberta = !c || /^(regata|cropped|vestido)$/.test(c.peca);
    const curta = !b || /^(bermuda|bermudaJeans|short|saia)$/.test(b.peca) || c?.peca === 'vestido';
    const cab = lin(v.cabelo ?? '#14100f');
    if (est) {
      const chapeu = medida(est.cranio, est.olho);
      for (const x of v.mais ?? []) {
        const naCabeca = CHAPEU.test(x.peca);
        if (naCabeca && !chapeu) continue;
        const o = { ...roupa(x, x.pano, 0.7), met: x.met ?? 1, chapeu: naCabeca };
        poe(tem(x.peca), o, naCabeca || /^(capuz|lupa)$/.test(x.peca) ? 'cara' : undefined);
      }
      const d = new Float32Array(44);
      d.set([...pele, v.corpo ?? 0]);
      d.set([...cab, 0], (F.CABELO - 48) * 4);
      d.set([0, 0, 0, SK.ombroX[f]], (F.BAIXO - 48) * 4);
      d.set([0, 0, 0, -1], (F.PE - 48) * 4);
      const mao = Float32Array.from([...MAO.solta, ...MAO.solta]);
      return {
        est,
        d,
        itens,
        f,
        S,
        k: v.esc ?? (f ? 0.92 : 1),
        pisca: (this.fio = (this.fio + 2.39) % 6.28),
        mao,
        chapeu,
        tat: v.tat,
      };
    }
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
    const he = v.rosto === 'icaro' && this.heroi;
    const corte = v.corte ?? (f ? 'longo' : 'disfarcado');
    const carta = {
      longo: 'cabeloLongoM',
      rabo: 'cabeloRaboM',
      coque: 'cabeloCoqueM',
      tranca: 'cabeloTrancaM',
      chanel: 'cabeloChanelM',
      solto: 'cabeloSoltoH',
    }[corte];
    const capuz = (v.mais ?? []).some((x) => x.peca === 'capuz');
    const tapa = capuz || (v.mais ?? []).some((x) => /^(bone|chapeu)/.test(x.peca)) || v.mascara;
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
    const cara = (nome, asp, cor = pele) =>
      poe(nome, { c1: cor, pano: null, c2: pele, asp, c3: pele, met: capuz ? 2 : 0 }, 'cara'); // met 2 = rosto na sombra do capuz
    cara(he ? 'heroi' : 'cabeca', 0.9, lin(v.mascara ?? '#0c0c0e'));
    if (he) {
      cara('heroiCilio', 0.5);
      if (volume > 0.002 && !tapa)
        for (const p of volume > 0.012 ? ['heroiCasca', 'heroiMecha'] : ['heroiCasca']) cara(p, 0.6);
    } else if (carta && !capuz) cara(carta, 0.5);
    else if (volume && !tapa) cara('casca', 0.6);
    for (const x of v.mais ?? [])
      poe(
        tem(x.peca),
        { ...roupa(x, x.pano, 0.7), met: x.met ?? 1 },
        /^(bone|boneTras|chapeu|capuz|lupa|celular|copo)$/.test(x.peca) ? 'cara' : undefined,
      );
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
    if (this.anota) this.anota[2].set(P);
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
      else if (this.pega) this._alcanca(A, N, Z, B, s, k);
      if (this.anota) this.anota[q].set(Z);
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
  /** A mão já está no lugar (Z): dobra o cotovelo para o ombro chegar nela. Faltou braço, ele estica um pouco. */
  _alcanca(A, N, Z, B, s, k) {
    const l1 = SK.braco * k;
    const l2 = SK.ante * k;
    const S = [A[3], A[7], A[11]];
    const W = [Z[3], Z[7], Z[11]];
    const u = [W[0] - S[0], W[1] - S[1], W[2] - S[2]];
    const D = Math.hypot(...u);
    const estica = max(1, D / (l1 + l2) / 0.995);
    const a1 = l1 * estica;
    const a2 = l2 * estica;
    const a = (a1 * a1 - a2 * a2 + D * D) / (2 * D);
    const h = Math.sqrt(max(0, a1 * a1 - a * a));
    // cotovelo para baixo e para fora
    const q = [0, 4, 8].map((i) => B[i] * s * 0.5 - B[i + 1] * 0.85);
    for (let i = 0; i < 3; i++) u[i] /= D;
    const j = q[0] * u[0] + q[1] * u[1] + q[2] * u[2];
    for (let i = 0; i < 3; i++) q[i] -= u[i] * j;
    const m = Math.hypot(...q) || 1;
    const E = [0, 1, 2].map((i) => S[i] + u[i] * a + (q[i] / m) * h);
    // o antebraço dobra para o +z do braço; o eixo x é o mesmo nos dois
    const y1 = [0, 1, 2].map((i) => (S[i] - E[i]) / a1);
    const y2 = [0, 1, 2].map((i) => (E[i] - W[i]) / a2);
    let x = cruz(y2, y1);
    const n = Math.hypot(...x);
    x = n > 1e-4 ? x.map((v) => v / n) : [A[0] / k, A[4] / k, A[8] / k];
    for (const [M, y, p] of [
      [A, y1, S],
      [N, y2, E],
    ]) {
      const z = cruz(x, y);
      for (let i = 0; i < 3; i++) {
        M[i * 4] = x[i] * k;
        M[i * 4 + 1] = y[i] * k;
        M[i * 4 + 2] = z[i] * k;
        M[i * 4 + 3] = p[i];
      }
    }
  }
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

  /** p (pose): ver poses.js. Primeira pessoa: `so` = 'bracos' desenha só braços e mãos; 'corpo', tudo menos a cabeça. */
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
    const e = raiz.elements;
    const some = this.vista && !this.anota && !this.pega && !this._ve(e, 1.5);
    const risca = !this.longe && this.sombraLigada && (!so || so === 'sombra') && (!some || this._ve(e, 4));
    if (some && !risca) return;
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
    D[base + 57 * 4 + 2] = so === 'bracos' ? 1 : 0;
    const q = base + F.CHAO * 4;
    for (let k = 0; k < 4; k++) D[q + k] = this.chao[k];
    const d = this.dist;
    if (r.est) return this._deEstudio(r, l, base, v, p, so, some, risca);
    if (risca) this._bota('sombra' + r.S, l);
    if (so === 'sombra' || some) return;
    if (r.tat) D[base + F.PE * 4 + 3] = this.panos.pano(r.tat, true);
    if (d > this.raio[1] && !so) {
      this._bota('longe' + r.S, l);
      return;
    }
    const L = d > this.raio[0] && !so ? '.1' : '.0';
    for (const x of r.itens)
      if (!so || (so === 'bracos' ? x.so === 'braco' : x.so !== 'cara')) this._bota(x.nome + L, l, x);
    this._bota((p.punho ? 'punhos' : 'maos') + r.S + L, l, r.maos);
    if (p.celular) this._bota('celularH' + L, l, CELULAR);
    if (p.copo) this._bota('copoH' + L, l, p.copo === true ? CHOPE : { ...CHOPE, c3: lin(p.copo) });
  }

  _ve(e, raio) {
    return this.enxerga(e[12], e[13], e[14], raio);
  }
  /** Está na tela e nenhuma parede esconde? Com raio 4 conta também a sombra que ela joga no chão. */
  enxerga(x, y, z, raio = 4) {
    BOLA.center.set(x, y + 0.9, z);
    BOLA.radius = raio;
    return this.vista.intersectsSphere(BOLA) && avista(x, z, raio * 0.6, y + 2.1);
  }
  /** O resto da ficha de quem é de estúdio: roupa, careta, olhar e dedos; depois as peças entram na fila. */
  _deEstudio(r, l, base, v, p, so, some, risca) {
    const { est } = r;
    const D = this.d;
    const d = this.dist;
    const E = this.estudio;
    D.set(est.d, base + G.ROUPA * 4);
    const c = base + G.FACE * 4;
    D[c] = D[base + F.CARA * 4];
    D[c + 1] = D[base + F.CARA * 4 + 1];
    D[c + 2] = p.riso ?? v.riso ?? 0;
    D[c + 3] = p.bravo ?? v.bravo ?? 0;
    D[c + 4] = p.triste ?? v.triste ?? 0;
    D[c + 5] = D[base + F.IRIS * 4 + 3];
    mexe(
      r.mao,
      p.dedosE ?? (p.punho ? MAO.punho : MAO.solta),
      p.dedosD ?? (p.celular ? MAO.celular : p.copo ? MAO.copo : p.punho ? MAO.punho : MAO.solta),
      this.dt || 1,
    );
    escreve(r.mao, D, base + G.DEDOS * 4);
    if (risca) E.risca(est, l, d);
    if (so === 'sombra' || some) return;
    if (d < 9) {
      if (v.cima?.pano) D[base + G.PANO * 4 + 3] = this.panos.pano(v.cima.pano, true);
      if (r.tat) D[base + F.PE * 4 + 3] = this.panos.pano(r.tat, true);
    }
    const nivel = so || d < this.raio[0] ? 0 : d < this.raio[1] ? 1 : 2;
    E.poe(est, l, D, base, nivel, d, so);
    if (so === 'bracos' || d > this.raio[1] * 1.7) return;
    const L = nivel ? '.1' : '.0';
    for (const x of r.itens)
      if (!so || x.so !== 'cara') this._bota(x.nome + L, x.chapeu ? this._comChapeu(base, r.chapeu) : l, x);
    if (p.celular) this._bota('celularH' + L, l, CELULAR);
    if (p.copo) this._bota('copoH' + L, l, p.copo === true ? CHOPE : { ...CHOPE, c3: lin(p.copo) });
  }
  /** Mais uma linha para a mesma pessoa, com o osso da cabeça já na medida do chapéu. Devolve o número dela. */
  _comChapeu(base, [x, y, z, sobe, avanca]) {
    const D = this.d;
    const l = this.n < this.max ? this.n++ : this.max - 1;
    const b = l * LARG * 4;
    D.copyWithin(b, base, base + LARG * 4);
    for (let i = b + 36; i < b + 48; i += 4) {
      D[i + 3] += D[i + 1] * sobe + D[i + 2] * avanca;
      D[i] *= x;
      D[i + 1] *= y;
      D[i + 2] *= z;
    }
    return l;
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
