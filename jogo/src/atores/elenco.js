// Desenha todo mundo (gente, cachorro, bola) com poucas chamadas: cada peça de corpo é uma malha
// repetida, e a pose de cada pessoa é uma linha de uma textura que o vértice consulta.
//   linha: 16 ossos × 3 texels (matriz 3×4), depois as cores e camadas daquela pessoa (ver FICHA).
import * as THREE from 'three';
import { cor } from '../mundo/malha.js';
import { ilumina, pisa, SOL, FORCA_SOMBRA } from '../mundo/luz.js';
import { ABRE, JUNTA, CAO, PECAS, geometria } from './corpo.js';
import { Panos } from './panos.js';
import { NEUTRA } from './poses.js';
export * from './poses.js';

const LARG = 64, { sin, cos, min, max } = Math;
/** Texel de cada dado depois dos ossos. */
const FICHA = { PELE: 48, CAMISA: 49, CAMISA2: 50, CAMISA3: 51, CALCA: 52, CALCA2: 53, PE: 54, PE2: 55, CABELO: 56, TOPO: 57, CARA: 58, CHAO: 59 };

// ---------------------------------------------------------------- matrizes 3×4 por linhas
const M = () => new Float32Array(12);
/** o = p · T(x,y,z) · Rx · Ry · Rz */
function junta(o, p, x, y, z, rx, ry, rz) {
  const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry), e = cos(rz), f = sin(rz), m0 = c * e, m1 = -c * f, m4 = a * f + b * e * d, m5 = a * e - b * f * d, m6 = -b * c, m8 = b * f - a * e * d, m9 = b * e + a * f * d, m10 = a * c;
  for (let r = 0; r < 12; r += 4) { const p0 = p[r], p1 = p[r + 1], p2 = p[r + 2]; o[r] = p0 * m0 + p1 * m4 + p2 * m8; o[r + 1] = p0 * m1 + p1 * m5 + p2 * m9; o[r + 2] = p0 * d + p1 * m6 + p2 * m10; o[r + 3] = p0 * x + p1 * y + p2 * z + p[r + 3]; }
  return o;
}
const ESCALA = [0, 1, 2, 4, 5, 6, 8, 9, 10]; // a cabeça sai um tico maior: de longe, no celular, lê melhor
const CS = cos(ABRE), SN = sin(ABRE), [OX, OY, OZ] = JUNTA.ombro;

/** Quem pinta a pele e o pano destas pessoas (camadas repartidas por todo o elenco). */
const VERT_DECL = `
  uniform highp sampler2D gente; attribute vec4 osso, iE1, iE2; attribute vec3 uvw, dF, nF, dG, nG; attribute float linha;
  int gL; vec4 gA, gB, gC; vec3 gP;
  #define LER(i) texelFetch(gente, ivec2(i, gL), 0)`;
const VERT_NORMAL = `
  gL = int(linha + .5);
  { float gor = LER(${FICHA.PELE}).w, fe = LER(${FICHA.CAMISA2}).w; int a = int(osso.x + .5)*3, b = int(osso.y + .5)*3; float w = osso.z;
    gP = position + dF*fe + dG*gor;
    #ifdef LONGE
      if (osso.w > 4.5 && osso.w < 5.5) gP += normal * LER(${FICHA.TOPO}).w;
    #endif
    gA = mix(LER(a), LER(b), w); gB = mix(LER(a+1), LER(b+1), w); gC = mix(LER(a+2), LER(b+2), w); }`;
const VERTICE = (v) => v
  .replace('#include <common>', `#include <common>\n${VERT_DECL}\n flat varying vec3 vC1, vC2, vC3; flat varying vec4 vK, vCara; varying vec3 vU, vB;`)
  .replace('#include <beginnormal_vertex>', `${VERT_NORMAL}
    vec3 nB = normal + nF*LER(${FICHA.CAMISA2}).w + nG*LER(${FICHA.PELE}).w, objectNormal = normalize(vec3(dot(gA.xyz, nB), dot(gB.xyz, nB), dot(gC.xyz, nB)));`)
  .replace('#include <begin_vertex>', `
    vec3 transformed = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.)));
    vU = uvw; vB = position; vCara = LER(${FICHA.CARA});
    { int p = int(osso.w + .5); vec4 a, b; float rug = .9; vC3 = vec3(.022);
      if (p == 0) { a = LER(${FICHA.PELE}); b = a*.45; a.w = 0.; rug = .5; }
      else if (p == 1 || p == 7 || p == 10) { a = LER(${FICHA.CAMISA}); b = LER(${FICHA.CAMISA2}); vec4 c = LER(${FICHA.CAMISA3}); vC3 = c.rgb; vCara.z = c.w; if (p == 7) vC3 = LER(${FICHA.PELE}).rgb; }
      else if (p == 2 || p == 8) { a = LER(${FICHA.CALCA}); b = LER(${FICHA.CALCA2}); vCara.z = b.w; if (p == 8) vC3 = LER(${FICHA.PELE}).rgb; }
      else if (p == 3) { a = LER(${FICHA.PE}); b = LER(${FICHA.PE2}); rug = .62; }
      else if (p == 4) { a = LER(${FICHA.PELE}); b = LER(${FICHA.CABELO}); a.w = LER(${FICHA.PE2}).w; rug = .5; }
      else if (p == 5) { a = LER(${FICHA.TOPO}); b = a*.5; a.w = iE1.w; rug = .58; }
      else { a = iE1; b = iE2; vC3 = vec3(max(iE2.w - 1., 0.)); rug = fract(iE2.w); }
      vC1 = a.rgb; vC2 = b.rgb; vK = vec4(a.w, b.w, rug, float(p)); }`);
const FRAGMENTO = (f) => f
  .replace('#include <common>', `#include <common>
    precision highp sampler2DArray; uniform sampler2DArray panos;
    #ifndef LONGE
      uniform sampler2D tatuagens;
    #endif
    flat varying vec3 vC1, vC2, vC3; flat varying vec4 vK, vCara; varying vec3 vU, vB;`)
  .replace('#include <color_fragment>', `
    int parte = int(vK.w + .5); bool naPele = parte == 0 || parte == 4; vec3 tom;
    if (parte == 4) {
      tom = vC1; float h = texture(panos, vec3(vU.xy, vK.y)).r;
      vec2 q = vec2(vB.x/.19 + .5, (vB.y - 1.535)/.19); float m = smoothstep(.0, .034, vB.z)*step(q.y, .985);
      vec4 a = texture(panos, vec3(q, vK.x)), b = texture(panos, vec3(q, vK.x + 1.)), r = mix(a, b, q.y > .5 ? vCara.x : vCara.y);
      tom = mix(tom, mix(tom*r.rgb*2., r.rgb*r.rgb, r.a), m); if (h > .5 && m*r.a < .3) naPele = false; tom = mix(tom, vC2, h);
    } else {
      vec2 q = vU.xy; if (parte == 1) q = vec2(q.x, .25 + .75*q.y); else if (parte == 7 || parte == 10) q = vec2(q.y, .005 + .24*q.x);
      vec4 t = texture(panos, vec3(q, vK.x)); tom = mix(mix(vC1, vC2, t.g), vC3, t.b)*t.r*2.;
      if ((parte == 7 && vU.y > vCara.z) || (parte == 8 && vU.y < vCara.z)) { tom = vC3; naPele = true; }
      if (parte == 1 && t.b > .5 && vCara.w > .5) naPele = true;
      #ifndef LONGE
        if (vCara.w > 1.5 && naPele) { // tatuagem: braços e pernas nas colunas, peito e costas embaixo
          vec2 k = parte == 1 ? vec2(vU.x, .44*vU.y) : vec2((vB.x < 0. ? .5 : 0.) + .5*(vB.x < 0. ? 1. - vU.x : vU.x), .46 + .54*vU.y); vec4 s = texture2D(tatuagens, k); tom = mix(tom, tom*s.rgb*s.rgb*1.1 + s.rgb*s.rgb*.035, s.a*.9);
        }
      #endif
    }
    diffuseColor.rgb = tom*mix(1., vU.z, .5);`)
  .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = naPele ? .57 : vK.z;')
  .replace('#include <aomap_fragment>', `
    reflectedLight.indirectDiffuse *= vU.z;
    { float nl = dot(normal, directLight.direction), be = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      if (naPele) reflectedLight.directDiffuse += directLight.color*diffuseColor.rgb*vec3(.17, .055, .03)*RECIPROCAL_PI*smoothstep(-.4, .2, nl)*(1. - smoothstep(.05, .6, nl)); // luz que atravessa a pele
      reflectedLight.indirectDiffuse *= 1. + be*.9; }`);

const SOMBRA_V = `${VERT_DECL.replace('attribute vec3 uvw, dF, nF, dG, nG;', 'attribute vec3 dF, dG;').replace('attribute vec4 osso, iE1, iE2;', 'attribute vec4 osso;')}
  uniform vec3 sol; varying float vF;
  void main(){ ${VERT_NORMAL.replace(/#ifdef LONGE[\s\S]*?#endif/, `if (osso.w > 4.5 && osso.w < 5.5) gP += normal * LER(${FICHA.TOPO}).w;`)}
    vec3 p = vec3(dot(gA, vec4(gP, 1.)), dot(gB, vec4(gP, 1.)), dot(gC, vec4(gP, 1.))); vec4 c = LER(${FICHA.CHAO});
    float t = max(0., (p.y - c.x - c.y*(p.z - c.z)) / (sol.y - c.y*sol.z)); p -= sol*t; p.y += .035; vF = c.w;
    gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); if (c.w < .02) gl_Position = vec4(0., 0., 2., 1.); }`;

// ---------------------------------------------------------------- do visual para as peças
const tons = new Map(), tom = (hex, f) => { const k = hex + f; let t = tons.get(k); if (!t) tons.set(k, (t = '#' + new THREE.Color(hex).multiplyScalar(f).getHexString())); return t; };
const FIOS = { curto: 'liso', longo: 'liso', coque: 'liso', disfarcado: 'crespo', americano: 'liso', risquinho: 'crespo', cacheado: 'cachos', trancas: 'crespo' };
const COURO = { careca: 'careca', disfarcado: 'degrade', americano: 'degrade', risquinho: 'risquinho', moicano: 'raspado', trancas: 'trancas' };
const VOLUME = { careca: -0.03, black: 0.03, cacheado: 0.022, dread: 0.008, longo: 0.002, coque: -0.006, curto: -0.004, moicano: 0.004 };

export class Elenco {
  constructor(cena, { max: gente = 128, perto = 16 } = {}) {
    this.cena = cena; this.max = gente; this.distPerto = perto; this.panos = new Panos();
    this.d = new Float32Array(LARG * 4 * gente);
    const t = (this.t = new THREE.DataTexture(this.d, LARG, gente, THREE.RGBAFormat, THREE.FloatType)); t.needsUpdate = true;
    const vazio = new THREE.DataTexture(new Uint8Array(4), 1, 1); vazio.needsUpdate = true; this.tatuagens = { value: vazio };
    const u = { gente: { value: t }, panos: { value: this.panos.t }, tatuagens: this.tatuagens };
    this.mPerto = ilumina(new THREE.MeshStandardMaterial({ metalness: 0 }), { vertice: VERTICE, fragmento: FRAGMENTO, uniforms: u, chave: 'gente' });
    this.mLonge = ilumina(new THREE.MeshLambertMaterial(), { vertice: VERTICE, fragmento: FRAGMENTO, uniforms: u, chave: 'genteL' }); this.mLonge.defines = { LONGE: 1 };
    this.mSombra = new THREE.ShaderMaterial({ uniforms: { sol: { value: SOL }, gente: u.gente, forca: FORCA_SOMBRA }, vertexShader: SOMBRA_V, fragmentShader: 'uniform float forca; varying float vF; void main(){ if (vF*forca < .02) discard; gl_FragColor = vec4(.05,.035,.09, .5*vF*forca); }', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    Object.assign(this.mSombra, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    this.pecas = new Map(); this.raiz = new THREE.Matrix4(); this.eul = new THREE.Euler();
    // sombra de contato: uma manchinha escura embaixo de cada corpo e veículo
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(12,6,18,.6)'); gr.addColorStop(0.5, 'rgba(12,6,18,.34)'); gr.addColorStop(1, 'rgba(12,6,18,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.contato = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 160);
    this.contato.frustumCulled = false; this.contato.renderOrder = 1; cena.add(this.contato);
    this.J = Array.from({ length: 12 }, M); this.chao = [0, 0, 0, 0]; this.perto = false; this.sombraLigada = true; this.fio = 0; this.comeca();
  }

  /** Esculpe tudo antes do jogo começar. aoAndar(0..1) entre uma peça e outra. */
  async prepara(aoAndar = () => {}) {
    const nomes = Object.keys(PECAS); let t0 = performance.now();
    for (const [i, n] of nomes.entries()) { this._peca(n); if (performance.now() - t0 > 30) { aoAndar(i / nomes.length); await new Promise((f) => setTimeout(f)); t0 = performance.now(); } }
    for (const k of ['liso', 'pele']) this.panos.pano(k); // pele é sempre a camada 1; 0 é lisa
  }
  _peca(nome) {
    let p = this.pecas.get(nome); if (p) return p;
    const cheia = nome === 'longe', q = cheia ? this.max : 56, g = geometria(nome), at = (n, i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * i), i); a.setUsage(THREE.DynamicDrawUsage); return a; };
    p = { nome, linha: at(q, 1), e1: at(q, 4), e2: at(q, 4), n: 0, max: q }; g.setAttribute('linha', p.linha); g.setAttribute('iE1', p.e1); g.setAttribute('iE2', p.e2); g.instanceCount = 0;
    p.o = new THREE.Mesh(g, cheia ? this.mLonge : this.mPerto); p.o.frustumCulled = false; p.o.receiveShadow = true; p.o.visible = false; this.cena.add(p.o); p.g = g;
    if (cheia) { // a mesma silhueta simples faz a sombra de todo mundo
      const s = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'osso', 'dF', 'dG']) s.setAttribute(k, g.attributes[k]); s.setIndex(g.index); this.sLinha = at(this.max, 1); s.setAttribute('linha', this.sLinha); s.instanceCount = 0; this.sG = s;
      this.sombra = new THREE.Mesh(s, this.mSombra); this.sombra.frustumCulled = false; this.sombra.renderOrder = 1; this.cena.add(this.sombra);
    }
    this.pecas.set(nome, p); return p;
  }

  comeca() { for (const p of this.pecas.values()) p.n = 0; this.n = this.nS = 0; this.contato.count = 0; this.longe = false; }
  /** Quem for desenhado daqui em diante está longe: sem sombra projetada. */
  daquiPraLonge() { this.longe = true; }
  termina() {
    const sobe = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
    for (const p of this.pecas.values()) { p.o.visible = p.n > 0; p.g.instanceCount = p.n; if (p.n) { sobe(p.linha, p.n); sobe(p.e1, p.n); sobe(p.e2, p.n); } }
    if (this.n) this.t.needsUpdate = true; // vai inteira: o Three só sabe mandar pedaço de uma linha por vez
    if (this.sombra) { this.sombra.visible = this.sombraLigada && this.nS > 0; this.sG.instanceCount = this.nS; if (this.nS) sobe(this.sLinha, this.nS); }
    this.contato.instanceMatrix.needsUpdate = true; this.panos.subiu();
  }
  /** Diz de quem são as próximas peças: onde cai a sombra e se merece detalhe. dist = até a câmera. */
  dono(d, x, z, dist = 99) { this.chao = pisa(d, x, z); this.perto = dist < this.distPerto; return this; }
  mancha(x, y, z, w, c, yaw = 0, pitch = 0) {
    if (this.contato.count >= 160) return; const m = (this._m ??= new THREE.Matrix4()); m.makeRotationFromEuler(this.eul.set(pitch, yaw, 0, 'YXZ'));
    const e = m.elements; for (let i = 0; i < 3; i++) { e[i] *= w; e[8 + i] *= c; } m.setPosition(x, y + 0.03, z); this.contato.setMatrixAt(this.contato.count++, m);
  }
  /** Matriz de alguém em pé no mundo. */
  emPe(x, y, z, yaw, inclina = 0, rola = 0) { return this.raiz.makeRotationFromEuler(this.eul.set(inclina, yaw, rola, 'YXZ')).setPosition(x, y, z); }

  /**
   * v: { pele, cabelo, corte, tinta, rosto (nome ou receita), fem, corpo (1 = normal), esc,
   *   camisa, cor2, cor3, pano ('lisa', 'time:7'...), mangaLonga, regata, semCamisa,
   *   calca, calca2, panoCalca, bermuda, sunga, saia, pe, pe2, sapato ('tenis'|'sapato'|'bota'|'chinelo'),
   *   extras: [{ peca, cor, cor2, pano, brilho }], tatuado } — o resto dos nomes antigos continua valendo.
   */
  _receita(v) {
    const P = this.panos, reg = v.regata || v.semCamisa, f = v.fem ? 1 : 0, corte = v.corte === 'bone' ? 'curto' : v.corte ?? 'curto', saia = !!v.saia, capa = v.corte === 'capacete';
    const pano = v.pano ?? (v.semCamisa ? (f ? 'biquini' : 'nu') : v.regata ? (f ? 'blusinha' : 'regata') : v.faixa ? 'time' : v.gola ? (v.mangaLonga ? 'social' : 'botao') : v.mangaLonga ? 'moletom' : 'lisa');
    const panoC = v.panoCalca ?? (saia ? 'pregas' : v.sunga ? 'sunga' : f && !v.bermuda ? 'malha' : v.bermuda ? 'tactel' : 'jeans'), sap = v.sapato ?? 'tenis', camisa = v.camisa ?? '#888888', calca = saia ? v.saia : v.calca ?? '#444444', pe = v.pe ?? '#3a3a42';
    const barba = v.barba ?? (v.bigode ? 'bigode' : undefined), rosto = v.rosto ?? (f ? 'moca' : barba === 'cheia' ? 'barbudo' : barba === 'cavanhaque' ? 'cavanhaque' : barba ? 'bigode' : 'moco');
    const L = reg ? 0 : v.mangaLonga ? 1.1 : 0.31, topo = v.tinta ?? v.cabelo, d = new Float32Array(44), bota = (t, hex, w) => { const c = cor(hex), i = (t - 48) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = w; };
    bota(FICHA.PELE, v.pele, max(-0.35, min(1.2, ((v.corpo ?? 1) - 1) / 0.28))); bota(FICHA.CAMISA, camisa, P.pano(pano)); bota(FICHA.CAMISA2, v.cor2 ?? v.faixa ?? v.gola ?? tom(camisa, 0.62), f); bota(FICHA.CAMISA3, reg ? v.pele : v.cor3 ?? tom(camisa, 0.4), L);
    bota(FICHA.CALCA, calca, P.pano(panoC)); bota(FICHA.CALCA2, v.calca2 ?? (panoC === 'jeans' ? '#c08a4a' : '#e9e4d8'), saia ? 0.47 : v.sunga ? 0.78 : v.bermuda ? 0.47 : 0.06); bota(FICHA.PE, pe, P.pano(sap)); bota(FICHA.PE2, v.pe2 ?? (sap === 'tenis' ? '#ece7db' : '#1c1a1c'), P.rosto(rosto));
    bota(FICHA.CABELO, v.cabelo ?? '#1d1a1f', P.couro(capa ? 'cheio' : COURO[corte] ?? 'cheio')); bota(FICHA.TOPO, topo ?? '#1d1a1f', capa ? -0.03 : VOLUME[corte] ?? -0.004);
    const pecas = [reg ? 'tronco' : 'camiseta', ...(reg ? ['bracos'] : v.mangaLonga ? ['mangaLonga'] : ['mangaCurta', 'bracos'])]; const maos = pecas.length;
    pecas.push(saia ? 'saia' : v.sunga ? 'sunga' : v.bermuda ? 'bermuda' : 'calca'); if (saia || v.bermuda || v.sunga) pecas.push('pernas'); pecas.push(sap === 'chinelo' ? 'chinelo' : 'tenis', 'cabeca');
    const extras = [], mais = (peca, c1 = '#888888', c2 = '#eeeeee', pn = 'liso', brilho = 0.85) => extras.push({ peca, e: [...cor(c1), P.pano(pn), ...cor(c2), min(0.99, brilho)] });
    const boneCor = v.bone ?? (v.corte === 'bone' ? v.corExtra ?? '#d8433b' : null);
    let cab = null; if (!capa && corte !== 'careca' && !(boneCor && ['disfarcado', 'americano', 'risquinho', 'moicano', 'curto', 'coque'].includes(corte))) cab = 'cabelo:' + (corte === 'risquinho' ? 'disfarcado' : corte);
    if (cab && boneCor && corte === 'black') cab = 'cabelo:curto';
    const fios = P.fios(FIOS[corte] ?? 'crespo');
    if (boneCor) mais('bone', boneCor, v.bone2 ?? '#f6efe0', v.panoBone ?? 'bone'); if (capa) mais('capacete', v.capacete ?? v.cabelo, '#f6efe0', v.panoCapacete ?? 'capacete', 0.24);
    if (v.extra === 'mochila') mais('mochila', v.corExtra ?? '#2f5f8a', '#e9b13b', 'mochila'); if (v.extra === 'avental') mais('avental', v.corAvental ?? '#fbf6ea', '#d8433b', v.panoAvental ?? 'avental'); if (v.extra === 'colete') mais('colete', v.corExtra ?? '#ffc629', '#f4f4f2', v.panoColete ?? 'colete');
    if (v.corrente) mais('corrente', v.corrente, v.corrente, 'liso', 0.22); if (v.espelhado || v.oculos) mais('oculos', v.espelhado ?? '#d8e4ea', '#fff6e0', 'fio', 0.12);
    for (const x of v.extras ?? []) mais(x.peca, x.cor, x.cor2, x.pano, x.brilho);
    d[(FICHA.CARA - 48) * 4 + 3] = v.tatuado ? 2 : reg ? 1 : 0;
    return { d, pecas, maos, cab, fios, extras, pisca: (this.fio = (this.fio + 2.39) % 6.28), k: v.esc ?? 1 };
  }

  _ossos(l, raiz, p, k) {
    const J = this.J, e = raiz.elements, B = J[0], D = this.d, base = l * LARG * 4; // raiz vem por colunas
    for (let r = 0; r < 3; r++) { B[r * 4] = e[r] * k; B[r * 4 + 1] = e[4 + r] * k; B[r * 4 + 2] = e[8 + r] * k; B[r * 4 + 3] = e[12 + r]; }
    const poe = (o, m, x, y, z, c = 1, s = 0) => { const i = base + o * 12; for (let r = 0; r < 12; r += 4) { const a = m[r] * c - m[r + 1] * s, b = m[r] * s + m[r + 1] * c, g = m[r + 2]; D[i + r] = a; D[i + r + 1] = b; D[i + r + 2] = g; D[i + r + 3] = m[r + 3] - a * x - b * y - g * z; } };
    const h = 0.9 - p.desce, H = junta(J[1], B, p.lado, h, 0, 0, p.quadY, p.quadZ), Q = junta(J[2], H, 0, 0, 0, p.quadX, 0, 0);
    poe(0, Q, 0, 0.9, 0);
    const W = junta(J[3], Q, 0, 0.16, -0.005, p.tronco * 0.45, p.giro * 0.4 - p.quadY * 0.5, -p.quadZ * 0.65); poe(1, W, 0, 1.06, -0.005);
    const T = junta(J[4], W, 0, 0.14, -0.005, p.tronco * 0.55, p.giro * 0.6 - p.quadY * 0.5, -p.quadZ * 0.35); poe(2, T, 0, 1.2, -0.01);
    const C = junta(J[5], T, 0, 0.329, 0.004, p.cabX - (p.tronco + p.quadX) * 0.72, p.cabY, p.cabZ); for (const e of ESCALA) C[e] *= 1.06; poe(3, C, 0, 1.545, -0.01);
    for (let q = 0; q < 2; q++) {
      const s = q ? -1 : 1, d = q * 3, om = q ? p.omD : p.omE, ab = q ? p.abD : p.abE, g = q ? p.gD : p.gE, ct = q ? p.cotD : p.cotE, ma = q ? p.maoD : p.maoE;
      const A = junta(J[6], T, s * OX, OY - 1.2, OZ + 0.01, om, 0, s * ab); poe(4 + d, A, s * OX, OY, OZ, CS, s * SN);
      const U = g ? junta(J[7], A, 0, 0, 0, 0, -s * g, 0) : A, F = junta(J[8], U, 0, -0.285, 0, ct, 0, 0); poe(5 + d, F, s * (OX + SN * 0.285), OY - CS * 0.285, OZ, CS, s * SN);
      poe(6 + d, junta(J[9], F, 0, -0.25, 0, ma, 0, 0), s * (OX + SN * 0.535), OY - CS * 0.535, OZ, CS, s * SN);
      const cx = q ? p.cxD : p.cxE, jl = q ? p.jlD : p.jlE, pe = (q ? p.peD : p.peE) ?? max(-0.7, min(0.6, -(cx + jl)));
      const X = junta(J[10], H, s * 0.09, 0, 0, cx, 0, s * p.abre); poe(10 + d, X, s * 0.09, 0.9, 0);
      const N = junta(J[11], X, 0, -0.42, 0, jl, 0, 0); poe(11 + d, N, s * 0.09, 0.48, 0); poe(12 + d, junta(J[9], N, 0, -0.405, 0, pe, 0, 0), s * 0.09, 0.075, 0);
    }
  }
  _bota(nome, l, e, w) { const p = this._peca(nome), i = p.n; if (i >= p.max) return; p.n++; p.linha.array[i] = l; if (e) { p.e1.array.set(e.length > 4 ? e.slice(0, 4) : e, i * 4); if (e.length > 4) for (let k = 0; k < 4; k++) p.e2.array[i * 4 + k] = e[4 + k]; } else { p.e1.array[i * 4 + 3] = w ?? 0; } }

  /** p (pose): ver poses.js. `so` = 'bracos' desenha só os braços (primeira pessoa). */
  pessoa(raiz, v, p, so) {
    if (this.n >= this.max) return; const r = (v._r ??= this._receita(v)), l = this.n++, D = this.d, base = l * LARG * 4;
    this._ossos(l, raiz, p, r.k); D.set(r.d, base + 48 * 4);
    const t = performance.now() * 0.001, i = base + FICHA.CARA * 4; D[i] = p.olhos === 0 || Math.sin(t * 1.13 + r.pisca * 3) > 0.988 ? 1 : 0; D[i + 1] = min(1, p.boca ?? 0);
    const q = base + FICHA.CHAO * 4; for (let k = 0; k < 4; k++) D[q + k] = this.chao[k]; if (!this.longe && !so) this.sLinha && (this.sLinha.array[this.nS++] = l);
    if (!this.perto && !so) { this._bota('longe', l, null, r.fios); for (const x of r.extras) if (x.peca !== 'corrente' && x.peca !== 'oculos') this._bota(x.peca, l, x.e); if (v.saia) this._bota('saia', l); return; }
    const n = so ? r.maos : r.pecas.length; for (let k = so ? 1 : 0; k < n; k++) this._bota(r.pecas[k], l);
    this._bota(p.punho ? 'punhos' : 'maos', l); if (so) return;
    if (r.cab) this._bota(r.cab, l, null, r.fios); for (const x of r.extras) this._bota(x.peca, l, x.e);
    if (p.celular) this._bota('celular', l, (this._cel ??= [...cor('#1b1a20'), this.panos.pano('celular'), ...cor('#bfe3ff'), 0.2]));
  }

  cachorro(x, y, z, yaw, fase, vel, t, pelo = '#c98a45') {
    if (this.n >= this.max) return; const l = this.n++, D = this.d, base = l * LARG * 4, J = this.J, e = this.emPe(x, y, z, yaw).elements, B = J[0], a = min(0.62, vel * 0.26), tr = min(1, vel * 0.5);
    for (let r = 0; r < 3; r++) { B[r * 4] = e[r]; B[r * 4 + 1] = e[4 + r]; B[r * 4 + 2] = e[8 + r]; B[r * 4 + 3] = e[12 + r]; }
    const poe = (o, m, X, Y, Z) => { const i = base + o * 12; for (let r = 0; r < 12; r += 4) { D[i + r] = m[r]; D[i + r + 1] = m[r + 1]; D[i + r + 2] = m[r + 2]; D[i + r + 3] = m[r + 3] - m[r] * X - m[r + 1] * Y - m[r + 2] * Z; } };
    const C = junta(J[1], B, 0, 0.36 + Math.abs(sin(fase)) * 0.018 * tr, 0, 0.03 * sin(fase * 2) * tr, 0.05 * sin(fase) * tr, 0); poe(0, C, 0, 0.36, 0);
    const N = junta(J[2], C, 0, 0.07, 0.2, -0.05 + 0.06 * sin(fase * 2 + 1) * tr, sin(t * 0.9) * 0.18, 0); poe(2, N, 0, 0.43, 0.2); poe(3, junta(J[3], N, 0, 0.115, 0.11, sin(t * 1.7) * 0.07 + (tr ? 0 : 0.05), sin(t * 0.9) * 0.3, sin(t * 0.6) * 0.1), 0, 0.545, 0.31);
    poe(1, junta(J[4], C, 0, 0.06, -0.27, -0.15, sin(t * 11) * 0.55, 0), 0, 0.42, -0.27);
    for (const [o, s, q, f] of [[4, 1, CAO.frente, 0], [7, -1, CAO.frente, Math.PI], [10, 1, CAO.tras, Math.PI], [13, -1, CAO.tras, 0]]) { const g = sin(fase + f) * a, X = junta(J[5], C, s * CAO.lado, 0.01, q, g, 0, 0); poe(o, X, s * CAO.lado, 0.37, q); poe(o + 1, junta(J[6], X, 0, -0.18, 0, max(0, cos(fase + f)) * a * (o > 9 ? 1.1 : -1.2) * -1, 0, 0), s * CAO.lado, 0.19, q); }
    D.fill(0, base + 48 * 4, base + 60 * 4); const q = base + FICHA.CHAO * 4; for (let k = 0; k < 4; k++) D[q + k] = this.chao[k];
    this._bota('cao', l, [...cor(pelo), this.panos.pano('cao'), ...cor('#ead0a4'), 0.85]);
  }
  /** Peça solta no mundo: bola, celular no chão. */
  solta(nome, x, y, z, rx, ry, e) { if (this.n >= this.max) return; const l = this.n++, base = l * LARG * 4, m = this.emPe(x, y, z, ry, rx).elements, D = this.d; for (let r = 0; r < 3; r++) { D[base + r * 4] = m[r]; D[base + r * 4 + 1] = m[4 + r]; D[base + r * 4 + 2] = m[8 + r]; D[base + r * 4 + 3] = m[12 + r]; } D.fill(0, base + 48 * 4, base + 60 * 4); this._bota(nome, l, e); }
  bola(x, y, z, rx = 0, ry = 0, raio = 1) { this.solta('bola', x, y, z, rx, ry, (this._bola ??= [...cor('#f4f1ea'), this.panos.pano('bola'), ...cor('#23252e'), 0.5])); }
}
