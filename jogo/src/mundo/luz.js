// Luz compartilhada por tudo que é sólido: sol com duas sombras (nítida perto, grossa longe),
// cantos escuros, postes à noite, farol e neblina. Quem quiser essa luz passa por `ilumina`.
import * as THREE from 'three';
import { relevo, tipoEm, MUNDO } from './mapa.js';
import { solido, caixas } from './colisao.js';
import { Malha } from './malha.js';
import { TX, BORRACHA, CROMADO, LUZINHA } from './texturas.js';

export const SOL = new THREE.Vector3(-0.62, 0.86, 0.5).normalize(); // aponta para o sol (ou para a lua)

const vazio = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
/** Uniforms repartidos: mudou aqui, mudou em todos os materiais. */
export const LUZ = {
  mapaLuz: { value: vazio() }, // rgb = luz dos postes e letreiros, a = quanto de céu aquele chão enxerga
  mapaAlt: { value: vazio() }, // altura do chão
  mapaEsc: { value: new THREE.Vector4(1 / (MUNDO.x1 - MUNDO.x0), 1 / (MUNDO.z1 - MUNDO.z0), -MUNDO.x0 / (MUNDO.x1 - MUNDO.x0), -MUNDO.z0 / (MUNDO.z1 - MUNDO.z0)) },
  noite: { value: 0 }, // 0 = dia, 1 = postes acesos
  solDir: { value: SOL }, brilho: { value: new THREE.Vector3() }, // cor que a neblina ganha na direção do sol
  farolP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, farolD: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 1)) },
  dentro: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) }, luzDentro: { value: new THREE.Vector3() }, // cômodo onde o jogador está
};

const INICIO = THREE.ShaderChunk.lights_fragment_begin, A = INICIO.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), B = INICIO.indexOf('#pragma unroll_loop_end', A), FIM = INICIO.indexOf('#endif', B) + 6;
const LUZES = INICIO.slice(0, A) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    if ( receiveShadow ) directLight.color *= sombraDoSol();
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif` + INICIO.slice(FIM);

/**
 * Põe um material de Three.js nesta luz. compacta = a geometria veio de Malha.geo(true).
 * vertice/fragmento recebem o texto do shader e devolvem o texto mudado.
 */
export function ilumina(m, { compacta = false, vertice, fragmento, uniforms, chave = '' } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LUZ, uniforms);
    let v = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D mapaAlt; uniform vec4 mapaEsc; varying vec3 vMundo; varying float vAlt; ${compacta ? 'flat varying float vTx; flat varying vec3 vCanto;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            q = instanceMatrix * q;
          #endif
          vMundo = (modelMatrix * q).xyz; vAlt = vMundo.y - (texture2D(mapaAlt, vMundo.xz*mapaEsc.xy + mapaEsc.zw).r*40. - 6.); ${compacta ? 'vCanto = vMundo;' : ''} }`);
    if (compacta) v = v.replace('#include <color_vertex>', '#include <color_vertex>\nvTx = floor(color.a*255. + .5); vColor = vec4(color.rgb*color.rgb, 1.);');
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D mapaLuz; uniform vec4 mapaEsc, farolP[4], dentro; uniform vec3 farolD[4], brilho, solDir, luzDentro; uniform float noite;
        varying vec3 vMundo; varying float vAlt; ${compacta ? 'flat varying float vTx; flat varying vec3 vCanto;' : ''}`)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
        float sombraDoSol() { // perto: mapa nítido que acompanha o jogador; longe: mapa grosso da vila toda
          vec3 a = vDirectionalShadowCoord[0].xyz, b = vDirectionalShadowCoord[1].xyz; vec2 q = abs(a.xy - .5)*2.; float k = smoothstep(.82, .97, max(q.x, q.y)), s = 1.;
          DirectionalLightShadow p = directionalLightShadows[0];
          if (k < 1.) s = getShadow(directionalShadowMap[0], p.shadowMapSize, 1., p.shadowBias, p.shadowRadius, vDirectionalShadowCoord[0]);
          if (k > 0. && b.x > 0. && b.x < 1. && b.y > 0. && b.y < 1.) s = mix(s, texture(directionalShadowMap[1], vec3(b.xy, b.z + directionalLightShadows[1].shadowBias)), k);
          return mix(1., s, p.shadowIntensity);
        }
        #endif`)
      .replace('#include <lights_fragment_begin>', LUZES)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec4 ml = texture2D(mapaLuz, vMundo.xz*mapaEsc.xy + mapaEsc.zw);
        { float oc = mix(1., ml.a, clamp(1.12 - vAlt*.17, 0., 1.)); reflectedLight.indirectDiffuse *= oc;
          #ifdef STANDARD
            reflectedLight.indirectSpecular *= oc*oc;
          #endif
          if (vMundo.x > dentro.x && vMundo.x < dentro.z && vMundo.z > dentro.y && vMundo.z < dentro.w && vAlt < 3.) reflectedLight.indirectDiffuse += luzDentro*diffuseColor.rgb;
          if (noite > .01) {
            vec3 lz = ml.rgb*ml.rgb*5.2*clamp(1.4 - vAlt*.13, 0., 1.)*(.74 + .3*dot(normal, viewMatrix[1].xyz));
            for (int i = 0; i < 4; i++) if (farolP[i].w > .01) { vec3 d = vMundo - farolP[i].xyz; float l = length(d); lz += vec3(1.,.93,.78)*farolP[i].w*smoothstep(.80, .97, dot(d/l, farolD[i]))*smoothstep(46., 6., l)*min(1., l*.35)*2.6; }
            reflectedLight.directDiffuse += lz*noite*diffuseColor.rgb*RECIPROCAL_PI;
          } }`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
          float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
          gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + brilho*pow(max(dot(normalize(vMundo - cameraPosition), solDir), 0.), 7.), fogFactor );
        #endif`);
    if (vertice) v = vertice(v); if (fragmento) f = fragmento(f);
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'luz' + (compacta ? 'c' : '') + chave;
  return m;
}

/** Desenha os mapas de luz a partir das caixas de colisão (quem tapa o céu) e da lista de postes. */
export function pintaMapasDeLuz(luzes, tetos = []) {
  const L = MUNDO.x1 - MUNDO.x0, C = MUNDO.z1 - MUNDO.z0, n = L * C, X0 = MUNDO.x0, Z0 = MUNDO.z0;
  // altura do chão, a cada 2 m
  const aw = L / 2, ah = C / 2, al = new Uint8Array(aw * ah);
  for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) { const x = X0 + i * 2 + 1, z = Z0 + j * 2 + 1; al[j * aw + i] = Math.max(0, Math.min(255, ((relevo(x, z) + 6) / 40) * 255 + 0.5)); }
  const ta = new THREE.DataTexture(al, aw, ah, THREE.RedFormat); ta.magFilter = ta.minFilter = THREE.LinearFilter; ta.unpackAlignment = 1; ta.needsUpdate = true;
  LUZ.mapaAlt.value = ta;

  // o que tapa o céu
  let o = new Float32Array(n);
  for (const c of caixas) {
    const w = c.x1 - c.x0, d = c.z1 - c.z0; if (w < 1.6 || d < 1.6 || w > 130 || d > 130 || c.base > 0 || c.fina) continue;
    const y = Math.max(0, relevo((c.x0 + c.x1) / 2, c.z1)), f = Math.min(1, (Math.min(c.topo, y + 9) - y) / 4.5); if (f < 0.25) continue;
    const i0 = Math.max(0, Math.round(c.x0 - X0)), i1 = Math.min(L, Math.round(c.x1 - X0)), j0 = Math.max(0, Math.round(c.z0 - Z0)), j1 = Math.min(C, Math.round(c.z1 - Z0));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (o[j * L + i] < f) o[j * L + i] = f;
  }
  const cheio = o.slice();
  for (const [x0, x1, z0, z1] of tetos) for (let j = Math.round(z0 - Z0); j < Math.round(z1 - Z0); j++) for (let i = Math.round(x0 - X0); i < Math.round(x1 - X0); i++) o[j * L + i] = 1.1; // debaixo de teto não entra céu
  const borra = (a, R) => { // caixa separável com soma corrida
    const b = new Float32Array(n), c = new Float32Array(n), q = 1 / (2 * R + 1);
    for (let j = 0; j < C; j++) { let s = 0; for (let i = -R; i < L; i++) { if (i + R < L) s += a[j * L + i + R]; if (i - R - 1 >= 0) s -= a[j * L + i - R - 1]; if (i >= 0) b[j * L + i] = s * q; } }
    for (let i = 0; i < L; i++) { let s = 0; for (let j = -R; j < C; j++) { if (j + R < C) s += b[(j + R) * L + i]; if (j - R - 1 >= 0) s -= b[(j - R - 1) * L + i]; if (j >= 0) c[j * L + i] = s * q; } }
    return c;
  };
  o = borra(borra(o, 2), 1); const largo = borra(borra(cheio, 5), 4);

  const luz = new Float32Array(n * 3), k = new THREE.Color();
  for (const l of luzes) {
    k.set(l.cor); const R = Math.ceil(l.raio * 1.6), cx = l.x - X0, cz = l.z - Z0, f = l.forca ?? 1;
    for (let j = Math.max(0, Math.floor(cz - R)); j < Math.min(C, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(L, cx + R); i++) {
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz, d = Math.hypot(dx, dz); if (d > R) continue;
      let a = f / (1 + (d / (l.raio * 0.42)) ** 2) ** 1.5 * (1 - (d / R) ** 4); if (a < 0.012) continue;
      if (!l.livre) { let tapa = 0; for (let q = 2.4; q < d - 1.2 && tapa < 1.6; q += 1.3) tapa += cheio[Math.floor(cz + (dz * q) / d) * L + Math.floor(cx + (dx * q) / d)]; a *= Math.max(0, 1 - tapa * 0.75); }
      const p = (j * L + i) * 3; luz[p] += k.r * a; luz[p + 1] += k.g * a; luz[p + 2] += k.b * a;
    }
  }
  const d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, Math.sqrt(luz[i * 3 + c]) * 230);
    d[i * 4 + 3] = 255 * Math.max(0.27, 1 - o[i] * 0.6 - largo[i] * 0.28);
  }
  const t = new THREE.DataTexture(d, L, C); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  LUZ.mapaLuz.value = t;
}

// ---------------------------------------------------------------- lataria
/** Céu e rua de mentira, desenhados uma vez, para tudo que brilha refletir. */
export function mapaDeReflexo(r) {
  const c = new THREE.Scene(), g = new THREE.SphereGeometry(50, 24, 16), p = g.attributes.position, cor = [], k = new THREE.Color();
  const A = new THREE.Color('#4aa6dc'), M = new THREE.Color('#ffeccc'), T = new THREE.Color('#5b5148');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; y > 0 ? k.copy(M).lerp(A, Math.min(1, y * 1.8)) : k.copy(M).lerp(T, Math.min(1, -y * 14)); cor.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  c.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const m = new Malha(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, x = Math.sin(a) * 30, z = Math.cos(a) * 30; m.bloco(x, 3 + (i % 3) * 1.5, z, 7, 9 + (i % 4) * 2, 7, ['#8a5a44', '#c9a26a', '#5b7f86', '#a55f52'][i % 4]); }
  c.add(new THREE.Mesh(m.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const sol = new THREE.Mesh(new THREE.SphereGeometry(4.5, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6) })); sol.position.copy(SOL).multiplyScalar(42); c.add(sol);
  const gera = new THREE.PMREMGenerator(r), envMap = gera.fromScene(c, 0.02).texture; gera.dispose(); return envMap;
}
/** Tinta de carro. { movel, parada }: parado não acende farol. */
export function criaLataria(r, envMap = mapaDeReflexo(r)) {
  // o mesmo material faz tinta, vidro, borracha, cromado e lanterna: quem decide é o vértice
  const faz = (acende) => ilumina(new THREE.MeshStandardMaterial({ vertexColors: true, envMap, envMapIntensity: 1.05, roughness: 0.24, metalness: 0.28 }), {
    compacta: true, chave: 'lataria' + acende,
    fragmento: (f) => f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        { int k = int(vTx + .5);
          if (k == ${BORRACHA}) roughnessFactor = .92;
          else if (k == ${CROMADO}) { roughnessFactor = .2; metalnessFactor = .85; }
          else if (k == ${LUZINHA}) { roughnessFactor = .1; metalnessFactor = .2; ${acende ? 'totalEmissiveRadiance += diffuseColor.rgb*(.12 + 2.6*noite);' : ''} }
          else if (k == ${TX.VIDRO}) { roughnessFactor = .05; metalnessFactor = .35; } }`),
  });
  return { movel: faz(1), parada: faz(0) };
}

// ---------------------------------------------------------------- sombra de quem se mexe
/** Este ponto está no sol? Caminha até o sol procurando parede. */
export function noSol(x, y, z) {
  for (let d = 0.8; d < 26; d += d < 6 ? 0.8 : 1.6) if (solido(x + SOL.x * d, y + 0.9 + SOL.y * d, z + SOL.z * d)) return 0;
  return 1;
}
/** Plano do chão em volta de um ponto: [altura em z0, inclinação em z, z0, força da sombra]. */
export function planoDoChao(out, i, x, z, forca) {
  const t = tipoEm(x, z), h = relevo(x, z, t);
  out[i] = h; out[i + 1] = z > -58 ? 0 : (relevo(x, z + 1, t) - relevo(x, z - 1, t)) / 2; out[i + 2] = z; out[i + 3] = forca;
}

/** Guarda em dono.chao onde a sombra dele cai. O teste de sol é caro: um a cada 8 quadros. */
export function pisa(dono, x, z) {
  const c = (dono.chao ??= [0, 0, 0, -1]), k = (dono.solK = (dono.solK ?? (Math.abs(x * 7 + z * 3) | 0) % 8) + 1);
  if (c[3] < 0 || k % 8 === 0) dono.solAlvo = noSol(x, relevo(x, z, tipoEm(x, z)), z);
  planoDoChao(c, 0, x, z, c[3] < 0 ? dono.solAlvo : c[3] + (dono.solAlvo - c[3]) * 0.2);
  return c;
}

const FORCA = { value: 1 }; export { FORCA as FORCA_SOMBRA };
/** 0 = sol fraco demais para fazer sombra (anoitecendo, nublado). */
export const forcaDaSombra = (f) => { FORCA.value = f; };
const VERT = `uniform vec3 sol; varying float vF;
#ifdef POR_INSTANCIA
  attribute vec4 chaoI;
#else
  uniform vec4 chao;
#endif
void main(){
  vec4 p = vec4(position, 1.); vec4 c;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  #ifdef POR_INSTANCIA
    c = chaoI;
  #else
    c = chao;
  #endif
  p = modelMatrix * p;
  float t = max(0., (p.y - c.x - c.y*(p.z - c.z)) / (sol.y - c.y*sol.z));
  p.xyz -= sol * t; p.y += .035; vF = c.w;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
/** Achata a própria malha no chão, na direção do sol. O estêncil evita escurecer duas vezes. */
export function materialSombra(porInstancia) {
  const m = new THREE.ShaderMaterial({
    uniforms: { sol: { value: SOL }, chao: { value: new THREE.Vector4() }, forca: FORCA }, defines: porInstancia ? { POR_INSTANCIA: 1 } : {},
    vertexShader: VERT, fragmentShader: 'uniform float forca; varying float vF; void main(){ if (vF*forca < .02) discard; gl_FragColor = vec4(.05,.035,.09, .5*vF*forca); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  return m;
}
const porObjeto = materialSombra(false);
export const sombras = { ligadas: true };
/** Dá sombra projetada a uma malha comum. dono.chao é um array preenchido por planoDoChao. */
export function daSombra(malha, dono) {
  const s = new THREE.Mesh(malha.geometry, porObjeto);
  s.renderOrder = 1; s.frustumCulled = false; s.userData.sombra = true;
  s.onBeforeRender = () => { porObjeto.uniforms.chao.value.fromArray(dono.chao); porObjeto.uniformsNeedUpdate = true; };
  (dono.sombras ??= []).push(s); malha.add(s); return s;
}
/** Liga a sombra só de quem está perto (e só no gráfico bonito). */
export function mostraSombra(dono, perto) { const v = perto && sombras.ligadas && dono.chao[3] > 0.02; for (const s of dono.sombras) s.visible = v; }

// ---------------------------------------------------------------- clarões: poste, farol, giroflex
/** Bolinhas de luz viradas para a câmera, somadas à imagem. Fixas (postes) ou refeitas a cada quadro (carros). */
export class Clarao {
  constructor(cena, max, { sempre = false } = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    g.setAttribute('onde', this.p); g.setAttribute('cor', this.c); g.instanceCount = 0; this.g = g; this.max = max; this.k = new THREE.Color();
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { noite: sempre ? { value: 1 } : LUZ.noite },
      vertexShader: `attribute vec4 onde; attribute vec3 cor; varying vec2 u; varying vec3 vC; uniform float noite;
        void main(){ u = position.xy; vec4 q = viewMatrix * vec4(onde.xyz, 1.); float d = -q.z; vC = cor * noite * smoothstep(330., 90., d);
          q.xyz += normalize(-q.xyz) * min(.5, d*.2); q.xy += position.xy * onde.w * (1. + d*.012); gl_Position = projectionMatrix * q; if (noite < .02) gl_Position = vec4(0.,0.,2.,1.); }`,
      fragmentShader: 'varying vec2 u; varying vec3 vC; void main(){ float r = length(u); if (r > 1.) discard; float a = pow(1. - r, 2.6)*.75 + smoothstep(.2, .04, r)*.8; gl_FragColor = vec4(vC*a, 1.); }',
    });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; cena.add(o); this.o = o; if (!sempre) o.onBeforeRender = () => {};
  }
  zera() { this.g.instanceCount = 0; }
  poe(x, y, z, r, cor, f = 1) {
    const i = this.g.instanceCount; if (i >= this.max) return; this.g.instanceCount++;
    this.p.setXYZW(i, x, y, z, r); this.k.set(cor); this.c.setXYZ(i, this.k.r * f, this.k.g * f, this.k.b * f);
  }
  manda() { this.p.needsUpdate = this.c.needsUpdate = true; this.o.visible = this.g.instanceCount > 0; }
}
