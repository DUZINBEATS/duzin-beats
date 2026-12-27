// Desenha todo mundo (gente e cachorro) com poucas chamadas de desenho:
// cada pedaço de corpo é uma instância de membro, bola, caixa ou tronco.
import * as THREE from 'three';
import { cor } from '../mundo/malha.js';
import { materialSombra, pisa } from '../mundo/luz.js';

const CIL = 0, ESF = 1, CUB = 2, TOR = 3, MIU = 4, PERTO = 5; // k + PERTO = versão detalhada; MIU = miudezas sem sombra
const J = Array.from({ length: 8 }, () => new THREE.Matrix4());
const tmp = new THREE.Matrix4(), eul = new THREE.Euler();

/** out = pai · T(x,y,z) · Rx · Rz */
function junta(out, pai, x, y, z, rx = 0, rz = 0, ry = 0) {
  tmp.makeRotationFromEuler(eul.set(rx, ry, rz)); tmp.setPosition(x, y, z);
  return out.multiplyMatrices(pai, tmp);
}
/** Perfil torneado de altura 1, centrado. pares [raio, y]. */
const torno = (pares, lados) => new THREE.LatheGeometry(pares.map(([x, y]) => new THREE.Vector2(x, y)), lados);
const MEMBRO = [[0, -0.5], [0.3, -0.485], [0.41, -0.43], [0.44, -0.3], [0.5, 0.1], [0.5, 0.3], [0.42, 0.44], [0.26, 0.49], [0, 0.5]];
const TRONCO = [[0, -0.5], [0.4, -0.49], [0.45, -0.42], [0.42, -0.2], [0.44, 0.05], [0.5, 0.26], [0.49, 0.36], [0.4, 0.44], [0.2, 0.49], [0, 0.5]];
/** Caixa de cantos redondos: uma esfera empurrada para virar cubo. */
function almofada() {
  const g = new THREE.SphereGeometry(0.5, 16, 12), p = g.attributes.position, n = g.attributes.normal, q = 5;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], l = (Math.abs(v[0]) ** q + Math.abs(v[1]) ** q + Math.abs(v[2]) ** q) ** (1 / q), c = v.map((k) => (k / l) * 0.5), m = c.map((k) => Math.sign(k) * Math.abs(k * 2) ** (q - 1)), w = Math.hypot(...m);
    p.setXYZ(i, ...c); n.setXYZ(i, ...m.map((k) => k / w));
  }
  return g;
}
const pulaUm = (l) => l.filter((_, i) => i === 0 || i === l.length - 1 || i % 2 === 0);

export const NEUTRA = { tronco: 0, cabX: 0, cabY: 0, omE: 0, omD: 0, abE: 0.09, abD: 0.09, cotE: -0.15, cotD: -0.15, cxE: 0, cxD: 0, abre: 0.03, jlE: 0, jlD: 0, desce: 0, boca: 0 };

/** Mistura duas cores: a sombra do degradê é pele com cabelo por cima. */
const misturas = new Map();
function funde(a, b, t) { const k = a + b + t; let c = misturas.get(k); if (!c) misturas.set(k, (c = '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString())); return c; }

const tons = new Map();
/** Tom mais escuro da mesma cor, para bainha, gola e lábio. */
function sombreia(hex, f) { const k = hex + f; let t = tons.get(k); if (!t) tons.set(k, (t = '#' + new THREE.Color(hex).multiplyScalar(f * f).getHexString())); return t; }

export class Elenco {
  constructor(cena, max = 760, maxPerto = 420) {
    // contorno claro na beirada: separa a pessoa do fundo
    const mat = new THREE.MeshLambertMaterial();
    mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * (vec3(.36,.33,.32) + vec3(1.,.93,.8) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * .3);\n#include <opaque_fragment>'); };
    const longe = [torno(pulaUm(MEMBRO), 7), new THREE.SphereGeometry(0.5, 9, 7), new THREE.BoxGeometry(1, 1, 1), torno(pulaUm(TRONCO), 9), new THREE.SphereGeometry(0.5, 8, 6)];
    const perto = [torno(MEMBRO, 12), new THREE.SphereGeometry(0.5, 16, 11), almofada(), torno(TRONCO, 16), new THREE.SphereGeometry(0.5, 10, 7)];
    const escuro = materialSombra(true);
    this.m = [...longe, ...perto].map((g, k) => {
      const n = k < PERTO ? max : maxPerto, o = new THREE.InstancedMesh(g, mat, n);
      o.max = n; o.miudo = k % PERTO === MIU;
      o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      o.chao = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('chaoI', o.chao);
      for (const a of [o.instanceMatrix, o.instanceColor, o.chao]) a.setUsage(THREE.DynamicDrawUsage);
      o.frustumCulled = false; o.receiveShadow = true; o.count = 0;
      // a sombra é a mesma instância, achatada no chão
      const s = (o.sombra = new THREE.InstancedMesh(g, escuro, n)); s.instanceMatrix = o.instanceMatrix; s.frustumCulled = false; s.renderOrder = 1; s.count = 0;
      cena.add(o, s);
      return o;
    });
    // sombra de contato: uma manchinha escura embaixo de cada corpo e veículo
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(12,6,18,.6)'); gr.addColorStop(0.5, 'rgba(12,6,18,.34)'); gr.addColorStop(1, 'rgba(12,6,18,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.sombra = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 90);
    this.sombra.frustumCulled = false; this.sombra.renderOrder = 1; cena.add(this.sombra);
    this.raiz = new THREE.Matrix4(); this.chao = [0, 0, 0, 0]; this.perto = 0; this.sombraLigada = true;
  }
  comeca() { this.m.forEach((o) => (o.count = o.comSombra = 0)); this.sombra.count = 0; this.longe = false; }
  /** Quem for desenhado daqui em diante está longe: sem sombra projetada e com corpo simplificado. */
  daquiPraLonge() { for (const o of this.m) o.comSombra = o.count; this.longe = true; }
  termina() {
    for (const o of this.m) {
      o.visible = o.count > 0; o.sombra.count = o.comSombra; o.sombra.visible = o.comSombra > 0 && this.sombraLigada && !o.miudo;
      if (!o.count) continue;
      for (const a of [o.instanceMatrix, o.instanceColor, o.chao]) { a.clearUpdateRanges(); a.addUpdateRange(0, o.count * a.itemSize); a.needsUpdate = true; }
    }
    this.sombra.instanceMatrix.needsUpdate = true;
  }
  /** Diz de quem são as próximas peças: onde cai a sombra e se merece detalhe. dist = até a câmera. */
  dono(d, x, z, dist = 99) { this.chao = pisa(d, x, z); this.perto = dist < 13 ? PERTO : 0; return this; }
  mancha(x, y, z, w, c, yaw = 0, pitch = 0) {
    if (this.sombra.count >= 90) return;
    tmp.makeRotationFromEuler(eul.set(pitch, yaw, 0, 'YXZ')); eul.order = 'XYZ';
    const e = tmp.elements; for (let i = 0; i < 3; i++) { e[i] *= w; e[8 + i] *= c; }
    tmp.setPosition(x, y + 0.03, z);
    this.sombra.setMatrixAt(this.sombra.count++, tmp);
  }
  parte(k, j, x, y, z, sx, sy, sz, hex) {
    let o = this.m[k + this.perto]; if (o.count >= o.max) o = this.m[k];
    const i = o.count; if (i >= o.max) return;
    const a = o.instanceMatrix.array, e = j.elements, n = i * 16, c = cor(hex), ca = o.instanceColor.array, h = o.chao.array;
    for (let q = 0; q < 4; q++) {
      a[n + q] = e[q] * sx; a[n + 4 + q] = e[4 + q] * sy; a[n + 8 + q] = e[8 + q] * sz;
      a[n + 12 + q] = e[q] * x + e[4 + q] * y + e[8 + q] * z + e[12 + q]; h[i * 4 + q] = this.chao[q];
    }
    ca[i * 3] = c[0]; ca[i * 3 + 1] = c[1]; ca[i * 3 + 2] = c[2];
    o.count++;
  }

  /** Matriz de alguém em pé no mundo. */
  emPe(x, y, z, yaw, inclina = 0, rola = 0) {
    this.raiz.makeRotationFromEuler(eul.set(inclina, yaw, rola, 'YXZ')); eul.order = 'XYZ';
    return this.raiz.setPosition(x, y, z);
  }

  /**
   * v (visual): { pele, cabelo, corte, camisa, regata, calca, bermuda, pe, extra, corExtra, saia, esc, corpo,
   *   bone (cor, por cima do corte), corrente, espelhado (óculos), faixa e gola (camisa), tinta (cor do topo do cabelo) }
   * p (pose): ver NEUTRA. `so` = 'bracos' desenha só os braços (primeira pessoa).
   */
  pessoa(raiz, v, p, so) {
    const k = v.esc ?? 1, g = v.corpo ?? 1, B = J[0], det = this.perto > 0, longe = this.longe, esc = (v.tons ??= { pele: sombreia(v.pele, 0.8), labio: sombreia(v.pele, 0.62), camisa: sombreia(v.camisa, 0.8), calca: sombreia(v.calca, 0.78) });
    B.copy(raiz); const e = B.elements; if (k !== 1) for (let i = 0; i < 12; i++) if (i % 4 !== 3) e[i] *= k;
    const quadril = 0.9 - p.desce;
    const T = junta(J[1], B, 0, quadril, 0, p.tronco), manga = v.regata ? v.pele : v.camisa;
    for (const s of [1, -1]) { // 1 = esquerda (+x)
      const E = s > 0, O = junta(J[2], T, s * 0.2 * (0.8 + 0.2 * g), 0.5, 0, E ? p.omE : p.omD, s * (E ? p.abE : p.abD));
      this.parte(CIL, O, 0, -0.14, 0, 0.1, 0.36, 0.105, v.pele);
      if (!v.regata) { this.parte(CIL, O, 0, v.mangaLonga ? -0.13 : -0.075, 0, 0.132, v.mangaLonga ? 0.36 : 0.25, 0.145, manga); if (det && !v.mangaLonga) this.parte(MIU, O, 0, -0.18, 0, 0.132, 0.035, 0.144, esc.camisa); }
      const C = junta(J[3], O, 0, -0.28, 0, E ? p.cotE : p.cotD);
      this.parte(CIL, C, 0, -0.12, 0, v.mangaLonga ? 0.105 : 0.082, 0.3, v.mangaLonga ? 0.11 : 0.088, v.mangaLonga ? v.camisa : v.pele);
      if (!longe) this.parte(ESF, C, 0, -0.285, 0.005, 0.066, 0.115, 0.088, v.luva ?? v.pele);
      if (det) { this.parte(MIU, C, -s * 0.026, -0.265, 0.042, 0.032, 0.07, 0.034, v.luva ?? v.pele); this.parte(MIU, C, 0, -0.325, 0.012, 0.055, 0.075, 0.07, v.luva ?? v.pele); }
    }
    if (so) return;
    this.parte(TOR, T, 0, 0.29, 0, 0.43 * g, 0.64, 0.255 * g, v.camisa);
    if (v.regata) for (const s of [1, -1]) this.parte(ESF, T, s * 0.185, 0.5, 0, 0.12, 0.13, 0.13, v.pele);
    if (g > 1.12) this.parte(ESF, T, 0, 0.15, 0.028, 0.4 * g, 0.5, 0.315 * g, v.camisa);
    if (v.faixa) { this.parte(TOR, T, 0, 0.315, 0, 0.438 * g, 0.2, 0.262 * g, v.faixa); if (det) this.parte(TOR, T, 0, 0.315, 0, 0.445 * g, 0.045, 0.268 * g, v.camisa); }
    if (v.gola && !longe) { for (const s of [1, -1]) this.parte(ESF, T, s * 0.052, 0.545, 0.075, 0.085, 0.045, 0.06, v.gola); this.parte(CUB, T, 0, 0.33, 0.118 * g, 0.022, 0.4, 0.02, v.gola); }
    if (v.corrente && !longe) for (let q = 0; q < 9; q++) { const a = -1.25 + q * 0.3125, d = Math.cos(a); this.parte(MIU, T, Math.sin(a) * 0.098, 0.545 - d * 0.098, 0.07 + d * 0.058, 0.03, 0.03, 0.026, v.corrente); }
    if (det) { this.parte(TOR, T, 0, 0.0, 0, 0.405 * g, 0.07, 0.262 * g, esc.camisa); this.parte(CIL, T, 0, 0.585, 0.006, 0.17, 0.05, 0.15, esc.camisa); }
    const perna = v.saia ? v.pele : v.calca;
    for (const s of [1, -1]) {
      const E = s > 0, C = junta(J[2], B, s * 0.092, quadril, 0, E ? p.cxE : p.cxD, s * p.abre);
      this.parte(CIL, C, 0, -0.19, 0, 0.18, 0.52, 0.19, perna);
      const Q = junta(J[3], C, 0, -0.42, 0, E ? p.jlE : p.jlD);
      if (v.bermuda && !v.saia) { this.parte(CIL, Q, 0, -0.18, -0.008, 0.108, 0.46, 0.12, v.pele); this.parte(CIL, C, 0, -0.36, 0, 0.178, 0.16, 0.188, det ? esc.calca : perna); }
      else this.parte(CIL, Q, 0, -0.19, 0, 0.142, 0.48, 0.15, perna);
      const pe = v.pe ?? '#3a3a42';
      this.parte(ESF, Q, 0, -0.425, 0.05, 0.105, 0.1, 0.27, pe); if (!longe) this.parte(CUB, Q, 0, -0.462, 0.05, 0.095, 0.025, 0.25, det ? '#e9e4d8' : pe);
    }
    if (v.saia) this.parte(TOR, B, 0, quadril - 0.2, 0, 0.44 * g, 0.56, 0.38 * g, v.saia);
    else this.parte(ESF, B, 0, quadril - 0.03, 0, 0.34 * g, 0.26, 0.24 * g, v.calca);
    // cabeça
    if (!longe) this.parte(CIL, T, 0, 0.62, 0, 0.115, 0.2, 0.12, esc.pele);
    const H = junta(J[4], T, 0, 0.68, 0.01, p.cabX - p.tronco * 0.7, 0, p.cabY);
    this.parte(ESF, H, 0, 0.12, -0.008, 0.232, 0.262, 0.255, v.pele); if (!longe) this.parte(ESF, H, 0, 0.05, 0.018, 0.186, 0.182, 0.198, v.pele); // crânio e queixo
    if (v.corte === 'capacete') {
      this.parte(ESF, H, 0, 0.135, -0.012, 0.345, 0.355, 0.365, v.cabelo); this.parte(ESF, H, 0, 0.05, 0.075, 0.27, 0.16, 0.24, v.cabelo); this.parte(ESF, H, 0, 0.135, 0.062, 0.292, 0.17, 0.252, '#141c24');
      if (det) { this.parte(CUB, H, 0, 0.225, 0.13, 0.2, 0.012, 0.06, '#f6efe0'); for (const s of [-1, 1]) this.parte(ESF, H, s * 0.16, 0.13, 0.02, 0.03, 0.07, 0.07, '#26242a'); }
      return;
    }
    if (det) { // rosto
      const abre = p.boca ?? 0, pisca = Math.sin(performance.now() * 0.0011 + (v.pisca ??= Math.random() * 6) * 3) > 0.992;
      for (const s of [-1, 1]) {
        if (pisca) this.parte(MIU, H, s * 0.047, 0.115, 0.112, 0.048, 0.012, 0.02, esc.labio);
        else { this.parte(MIU, H, s * 0.045, 0.115, 0.099, 0.048, 0.033, 0.026, '#fbf8f2'); this.parte(MIU, H, s * 0.043, 0.115, 0.1085, 0.024, 0.027, 0.012, '#2a1a14'); this.parte(MIU, H, s * 0.043 - 0.005, 0.121, 0.1135, 0.006, 0.006, 0.006, '#ffffff'); }
        const br = junta(J[5], H, s * 0.048, 0.15, 0.107, 0, -s * 0.03, s * 0.3); this.parte(MIU, junta(J[6], br, 0, 0, 0, 0, Math.PI / 2), 0, 0, 0, 0.014, 0.062, 0.016, v.corte === 'careca' ? '#2a1d1a' : v.sobrancelha ?? v.cabelo);
        this.parte(MIU, H, s * 0.114, 0.1, -0.008, 0.03, 0.068, 0.045, esc.pele);
      }
      this.parte(MIU, H, 0, 0.082, 0.117, 0.034, 0.028, 0.036, v.pele); this.parte(MIU, H, 0, 0.105, 0.112, 0.02, 0.05, 0.022, v.pele);
      this.parte(MIU, H, 0, 0.038, 0.108, 0.062 - abre * 0.012, 0.014 + abre * 0.034, 0.02, abre > 0.2 ? '#4a1c1c' : esc.labio);
      if (v.bigode) this.parte(MIU, H, 0, 0.056, 0.108, 0.08, 0.02, 0.028, v.cabelo);
      if (v.barba === 'cavanhaque') { this.parte(MIU, H, 0, 0.002, 0.092, 0.07, 0.055, 0.05, v.cabelo); this.parte(MIU, H, 0, 0.056, 0.109, 0.082, 0.014, 0.024, v.cabelo); }
      else if (v.barba) this.parte(MIU, H, 0, 0.012, 0.03, 0.18, 0.12, 0.17, v.cabelo);
      if (v.espelhado) { for (const s of [-1, 1]) { this.parte(MIU, H, s * 0.052, 0.117, 0.108, 0.088, 0.05, 0.036, v.espelhado); this.parte(MIU, H, s * 0.06, 0.128, 0.121, 0.03, 0.012, 0.012, '#fff6e0'); this.parte(CUB, H, s * 0.112, 0.122, 0.045, 0.008, 0.014, 0.12, '#2b2a30'); } this.parte(CUB, H, 0, 0.12, 0.118, 0.03, 0.01, 0.01, '#2b2a30'); }
      if (v.oculos) { for (const s of [-1, 1]) this.parte(MIU, H, s * 0.047, 0.113, 0.118, 0.062, 0.05, 0.012, '#8fb3c4'); this.parte(MIU, H, 0, 0.118, 0.128, 0.03, 0.007, 0.006, '#3a3a42'); }
    } else for (const s of [-1, 1]) this.parte(MIU, H, s * 0.047, 0.115, 0.11, 0.03, 0.036, 0.024, '#1d1a1f');
    this._cabelo(H, v, det, longe);
    if (v.extra === 'avental') { const f = g > 1.12 ? 0.168 : 0.1; this.parte(CUB, T, 0, 0.17, f * g, 0.3 * g, 0.4, 0.09, '#fbf6ea'); this.parte(CUB, T, 0, 0.43, 0.105 * g, 0.2, 0.2, 0.06, '#fbf6ea'); this.parte(CUB, B, 0, quadril - 0.19, 0.155 * g, 0.37 * g, 0.44, 0.09, '#fbf6ea'); if (det) this.parte(TOR, T, 0, 0.02, 0.01, 0.42 * g, 0.035, 0.36 * g, '#e2d8c4'); }
    if (v.extra === 'mochila') { const c = v.corExtra ?? '#2f5f8a'; this.parte(CUB, T, 0, 0.31, -0.185, 0.31, 0.44, 0.18, c); this.parte(CUB, T, 0, 0.215, -0.285, 0.23, 0.18, 0.06, sombreia(c, 0.8)); if (det) for (const s of [1, -1]) this.parte(CIL, T, s * 0.115, 0.36, 0.1, 0.035, 0.42, 0.045, sombreia(c, 0.7)); }
    if (v.extra === 'colete') { this.parte(TOR, T, 0, 0.29, 0, 0.465 * g, 0.54, 0.3 * g, v.corExtra); if (det) this.parte(TOR, T, 0, 0.24, 0, 0.46 * g, 0.06, 0.305 * g, '#f4f4f2'); }
  }

  /** Tudo que cresce (ou não) em cima da cabeça. Corte novo: mais um caso aqui e um nome em vida/visual.js. */
  _cabelo(H, v, det, longe) {
    const cab = v.cabelo, topo = v.tinta ?? cab, c = v.corte, bone = v.bone ?? (c === 'bone' ? v.corExtra ?? '#d8433b' : null);
    const raspado = (t) => { const k = funde(v.pele, cab, t); this.parte(ESF, H, 0, 0.142, -0.03, 0.246, 0.225, 0.262, k); if (!longe) this.parte(ESF, H, 0, 0.105, -0.055, 0.237, 0.2, 0.206, k); };
    const cheio = () => { this.parte(ESF, H, 0, 0.172, -0.03, 0.262, 0.2, 0.262, topo); if (!longe) this.parte(ESF, H, 0, 0.12, -0.058, 0.25, 0.22, 0.2, cab); };
    // linha reta do "pezinho" na testa
    const pezinho = (z = 0.086) => { if (det) { this.parte(CUB, H, 0, 0.197, z, 0.165, 0.03, 0.035, topo); for (const s of [-1, 1]) this.parte(CUB, H, s * 0.099, 0.172, 0.052, 0.022, 0.06, 0.05, topo); } };

    if (c === 'disfarcado' || c === 'risquinho') {
      raspado(0.42); if (!longe) this.parte(ESF, H, 0, 0.172, -0.03, 0.253, 0.17, 0.262, funde(v.pele, cab, 0.74));
      if (!bone) { this.parte(ESF, H, 0, 0.207, -0.018, 0.234, 0.165, 0.24, topo); pezinho(); }
      if (c === 'risquinho' && det) for (const s of [-1, 1]) { const q = junta(J[5], H, s * 0.123, 0.15, -0.01, 0.35); this.parte(CUB, q, 0, 0, 0, 0.012, 0.012, 0.13, funde(v.pele, '#ffffff', 0.25)); this.parte(CUB, junta(J[6], H, s * 0.12, 0.118, -0.045, -0.5), 0, 0, 0, 0.012, 0.01, 0.07, funde(v.pele, '#ffffff', 0.25)); }
    } else if (c === 'americano') {
      raspado(0.55);
      if (!bone) { this.parte(ESF, H, 0, 0.215, -0.012, 0.246, 0.15, 0.262, topo); if (det) { for (let q = 0; q < 6; q++) this.parte(MIU, H, -0.085 + q * 0.034, 0.222 - Math.abs(q - 2.5) * 0.004, 0.088, 0.05, 0.062, 0.085, topo); this.parte(CUB, H, 0, 0.2, 0.098, 0.18, 0.022, 0.03, topo); } }
    } else if (c === 'moicano') {
      raspado(0.3);
      if (!bone) for (let q = 0; q < 6; q++) { const a = 1.0 - q * 0.46; this.parte(ESF, H, 0, 0.135 + Math.cos(a) * 0.125, -0.012 + Math.sin(a) * 0.128, 0.085, 0.135, 0.115, topo); }
    } else if (c === 'trancas') {
      raspado(0.5);
      if (!bone) for (let q = -2; q <= 2; q++) for (let w = 0; w < (det ? 6 : 3); w++) { const a = 0.95 - w * (det ? 0.36 : 0.7); this.parte(MIU, H, q * 0.045 * Math.cos(a * 0.35), 0.128 + Math.cos(a) * (0.128 - Math.abs(q) * 0.012), -0.012 + Math.sin(a) * 0.124, 0.034, 0.04, det ? 0.058 : 0.1, topo); }
      if (!longe) for (let q = -2; q <= 2; q++) this.parte(CIL, H, q * 0.042, 0.0, -0.118, 0.03, 0.2, 0.034, topo);
    } else if (c === 'dread') {
      if (!bone) cheio(); else raspado(0.7);
      if (!longe) for (let q = 0; q < 9; q++) { const a = 1.75 + q * 0.348; this.parte(CIL, H, Math.sin(a) * 0.118, 0.045 - (q % 2) * 0.02, -0.02 + Math.cos(a) * 0.112, 0.042, 0.27, 0.046, q % 3 ? topo : cab); }
    } else if (c !== 'careca') {
      if (bone) raspado(0.85); else cheio();
      if (!bone) {
        if (c === 'black') { this.parte(ESF, H, 0, 0.2, -0.045, 0.36, 0.3, 0.33, topo); if (det) for (let q = 0; q < 7; q++) { const a = q * 0.9; this.parte(MIU, H, Math.sin(a) * 0.115, 0.225 + Math.cos(a * 2) * 0.035, -0.045 + Math.cos(a) * 0.095, 0.15, 0.15, 0.15, topo); } }
        if (c === 'curto' && det) this.parte(ESF, H, 0.02, 0.205, 0.045, 0.2, 0.08, 0.12, topo);
        if (c === 'coque') this.parte(ESF, H, 0, 0.265, -0.1, 0.135, 0.125, 0.135, topo);
      } else if (c === 'black' && !longe) for (const s of [-1, 1]) this.parte(ESF, H, s * 0.105, 0.115, -0.055, 0.1, 0.13, 0.17, topo);
      if (c === 'longo' || c === 'cacheado') { this.parte(TOR, H, 0, 0.02, -0.085, 0.255, 0.4, 0.13, topo); if (det) for (const s of [-1, 1]) this.parte(CIL, H, s * 0.105, 0.05, 0.02, 0.055, 0.28, 0.08, topo); }
      if (c === 'cacheado' && !longe) for (let q = 0; q < 11; q++) { const a = 1.05 + q * 0.42, y = 0.16 - (q % 3) * 0.085; this.parte(MIU, H, Math.sin(a) * 0.14, y, -0.05 + Math.cos(a) * 0.125, 0.125, 0.125, 0.125, topo); }
    }
    if (bone) { this.parte(ESF, H, 0, 0.182, -0.012, 0.276, 0.2, 0.282, bone); this.parte(ESF, H, 0, 0.175, 0.15, 0.19, 0.022, 0.19, bone); }
  }

  cachorro(x, y, z, yaw, fase, vel, t, pelo = '#c98a45') {
    const B = J[0].copy(this.emPe(x, y, z, yaw)), a = Math.min(0.7, vel * 0.25), claro = '#ead0a4';
    const C = junta(J[1], B, 0, 0.36, 0, Math.PI / 2);
    this.parte(CIL, C, 0, 0, 0, 0.2, 0.5, 0.21, pelo); this.parte(ESF, B, 0, 0.36, 0.24, 0.23, 0.25, 0.22, pelo); this.parte(ESF, B, 0, 0.36, -0.24, 0.21, 0.22, 0.2, pelo);
    const H = junta(J[2], B, 0, 0.55, 0.36, Math.sin(t * 2) * 0.08, 0, Math.sin(t * 0.9) * 0.3);
    this.parte(ESF, H, 0, 0.03, 0, 0.18, 0.18, 0.2, pelo); this.parte(ESF, H, 0, -0.01, 0.12, 0.1, 0.09, 0.16, claro); this.parte(ESF, H, 0, 0.01, 0.2, 0.045, 0.04, 0.04, '#1d1a1f');
    for (const s of [-1, 1]) { this.parte(ESF, H, s * 0.045, 0.06, 0.08, 0.026, 0.03, 0.026, '#1d1a1f'); this.parte(CUB, H, s * 0.085, 0.07, -0.02, 0.035, 0.12, 0.07, '#a86c30'); }
    [[1, 0.2, 0], [-1, 0.2, Math.PI], [1, -0.2, Math.PI], [-1, -0.2, 0]].forEach(([s, q, f]) => { const L = junta(J[3], B, s * 0.07, 0.3, q, Math.sin(fase + f) * a); this.parte(CIL, L, 0, -0.14, 0, 0.06, 0.32, 0.06, s > 0 ? pelo : claro); });
    const R = junta(J[3], B, 0, 0.42, -0.32, -0.9, Math.sin(t * 11) * 0.5); this.parte(CIL, R, 0, 0.12, 0, 0.045, 0.28, 0.045, pelo);
  }
}

// ---------------------------------------------------------------- poses
const pose = { ...NEUTRA };
const limpa = () => Object.assign(pose, NEUTRA);

export function andando(fase, vel, t = 0) {
  limpa();
  if (vel < 0.15) { // respirando
    const s = Math.sin(t * 1.8);
    pose.omE = 0.04 * s; pose.omD = -0.03 * s; pose.cabY = Math.sin(t * 0.5) * 0.25; pose.tronco = 0.02 + 0.01 * s;
    return pose;
  }
  const c = Math.min(1, vel / 6), A = 0.42 + 0.5 * c, s = Math.sin(fase), k = Math.cos(fase);
  pose.cxE = -s * A; pose.cxD = s * A;
  pose.jlE = 0.12 + A * 1.25 * Math.max(0, k); pose.jlD = 0.12 + A * 1.25 * Math.max(0, -k);
  pose.omE = s * A * 0.85; pose.omD = -s * A * 0.85; pose.cotE = pose.cotD = -0.3 - 1.1 * c;
  pose.tronco = 0.04 + 0.2 * c; pose.desce = 0.02 + 0.03 * Math.abs(s);
  return pose;
}
export function pilotando(dir, grau = 0) {
  limpa();
  pose.cxE = pose.cxD = -1.12; pose.abre = 0.22; pose.jlE = pose.jlD = 1.42; pose.tronco = 0.3 - grau * 0.35;
  pose.omE = -1.32 + dir * 0.12 - grau * 0.1; pose.omD = -1.32 - dir * 0.12 - grau * 0.1; pose.abE = pose.abD = 0.3; pose.cotE = -0.42 + dir * 0.15 + grau * 0.2; pose.cotD = -0.42 - dir * 0.15 + grau * 0.2;
  pose.cabX = -0.05; pose.cabY = -dir * 0.3;
  return pose;
}
/** Ângulos de coxa e joelho para o pé chegar em (y,z) a partir do quadril. */
function perna(dy, dz) {
  const a = 0.42, b = 0.45, d = Math.min(a + b - 0.004, Math.hypot(dy, dz)), base = Math.atan2(dz, -dy);
  return [-(base + Math.acos((a * a + d * d - b * b) / (2 * a * d))), Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b))];
}
/** giro = ângulo do pedivela. Os pés acompanham o pedal de verdade. */
export function pedalando(dir, grau = 0, giro = 0, forca = 0) {
  limpa(); const L = 0.17, cy = 0.3 + 0.045 - 0.985, cz = 0.18;
  for (const s of [1, -1]) { const [c, j] = perna(cy + Math.cos(giro) * L * s, cz + Math.sin(giro) * L * s); if (s > 0) { pose.cxE = c; pose.jlE = j; } else { pose.cxD = c; pose.jlD = j; } }
  pose.abre = 0.1; pose.tronco = 0.4 + forca * 0.08 - grau * 0.4;
  pose.omE = -1.12 + dir * 0.16 - grau * 0.1; pose.omD = -1.12 - dir * 0.16 - grau * 0.1; pose.abE = pose.abD = 0.2; pose.cotE = -0.16 + dir * 0.1 + grau * 0.2; pose.cotD = -0.16 - dir * 0.1 + grau * 0.2;
  pose.cabX = -0.05 + Math.sin(giro * 2) * 0.03 * forca; pose.cabY = -dir * 0.3;
  return pose;
}
/** Deitado de lado no papelão ou na rede. */
export function deitado(t = 0) { limpa(); pose.cxE = -0.7; pose.jlE = 1.0; pose.cxD = -0.35; pose.jlD = 0.7; pose.omE = -0.9; pose.cotE = -1.6; pose.omD = -1.2; pose.cotD = -1.9; pose.tronco = 0.12 + Math.sin(t * 1.4) * 0.015; pose.cabX = 0.15; return pose; }
export function dancando(t) {
  limpa(); const s = Math.sin(t * 5.2), k = Math.abs(Math.sin(t * 5.2));
  pose.cxE = -0.15 - Math.max(0, s) * 0.45; pose.jlE = 0.2 + Math.max(0, s) * 0.8; pose.cxD = -0.15 - Math.max(0, -s) * 0.45; pose.jlD = 0.2 + Math.max(0, -s) * 0.8;
  pose.omE = -0.95 + s * 0.15; pose.omD = -1.0 - s * 0.15; pose.cotE = pose.cotD = -0.9; pose.abE = pose.abD = 0.4; pose.desce = 0.02 + k * 0.03; pose.tronco = 0.05; pose.cabY = s * 0.25;
  return pose;
}
export function maosAoAlto(t = 0) { limpa(); pose.omE = pose.omD = -2.8 + Math.sin(t * 9) * 0.03; pose.cotE = pose.cotD = -0.35; pose.abE = pose.abD = 0.3; return pose; }
export function garupa() {
  limpa(); pose.cxE = pose.cxD = -1.25; pose.abre = 0.3; pose.jlE = pose.jlD = 1.5; pose.tronco = 0.1; pose.omE = pose.omD = -0.7; pose.cotE = pose.cotD = -0.7;
  return pose;
}
export function sentado(t = 0) {
  limpa(); pose.cxE = pose.cxD = -1.5; pose.jlE = pose.jlD = 1.5; pose.omE = pose.omD = -0.5; pose.cotE = pose.cotD = -0.8; pose.cabY = Math.sin(t * 0.7) * 0.4; pose.desce = 0.42;
  return pose;
}
export function falando(t) {
  limpa(); pose.omD = -0.7 + Math.sin(t * 5) * 0.25; pose.cotD = -1.1 + Math.sin(t * 6.3) * 0.3; pose.cabX = Math.sin(t * 4) * 0.05; pose.omE = Math.sin(t * 2) * 0.06; pose.boca = Math.max(0, Math.sin(t * 11) * 0.6 + Math.sin(t * 17.3) * 0.5);
  return pose;
}
export function acenando(t) { limpa(); pose.omD = -2.7; pose.abD = 0.35 + Math.sin(t * 9) * 0.25; pose.cotD = -0.3; return pose; }
export function caido(t) { limpa(); pose.omE = -2.2; pose.omD = 0.5; pose.abE = pose.abD = 0.7; pose.cxE = -0.5; pose.jlE = 0.9; pose.abre = 0.25; pose.cabY = Math.sin(t * 3) * 0.2; return pose; }
export function pulando() { limpa(); pose.cxE = -0.7; pose.jlE = 1.1; pose.cxD = 0.3; pose.jlD = 0.7; pose.omE = pose.omD = -0.9; pose.abE = pose.abD = 0.6; return pose; }
export function vendendo(t) { limpa(); const s = Math.sin(t * 1.3); pose.omE = -0.9 + s * 0.2; pose.omD = s > 0.4 ? -2.4 : -0.9; pose.abD = 0.25; pose.cotE = pose.cotD = -0.5; pose.cabY = s * 0.5; return pose; }
