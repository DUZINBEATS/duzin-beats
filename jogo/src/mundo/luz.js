// Sol compartilhado, reflexo da lataria e sombra projetada de quem se mexe.
import * as THREE from 'three';
import { relevo, tipoEm } from './mapa.js';
import { solido } from './colisao.js';
import { Malha } from './malha.js';
import { TX, BORRACHA, CROMADO } from './texturas.js';

export const SOL = new THREE.Vector3(-0.62, 0.86, 0.5).normalize(); // aponta para o sol

/** Tinta de carro: reflete um céu de mentira desenhado uma vez só. */
export function criaLataria(r) {
  const c = new THREE.Scene(), g = new THREE.SphereGeometry(50, 24, 16), p = g.attributes.position, cor = [], k = new THREE.Color();
  const A = new THREE.Color('#4aa6dc'), M = new THREE.Color('#ffeccc'), T = new THREE.Color('#5b5148');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; y > 0 ? k.copy(M).lerp(A, Math.min(1, y * 1.8)) : k.copy(M).lerp(T, Math.min(1, -y * 14)); cor.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  c.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const m = new Malha(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, x = Math.sin(a) * 30, z = Math.cos(a) * 30; m.bloco(x, 3 + (i % 3) * 1.5, z, 7, 9 + (i % 4) * 2, 7, ['#8a5a44', '#c9a26a', '#5b7f86', '#a55f52'][i % 4]); }
  c.add(new THREE.Mesh(m.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const sol = new THREE.Mesh(new THREE.SphereGeometry(4.5, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6) })); sol.position.copy(SOL).multiplyScalar(42); c.add(sol);
  const gera = new THREE.PMREMGenerator(r), envMap = gera.fromScene(c, 0.02).texture; gera.dispose();
  const m2 = new THREE.MeshStandardMaterial({ vertexColors: true, envMap, envMapIntensity: 1.05, roughness: 0.24, metalness: 0.28 });
  // o mesmo material faz tinta, vidro, borracha e cromado: quem decide é o vértice
  m2.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tx; flat varying float vTx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTx = tx;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vTx;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        { int k = int(vTx + .5);
          if (k == ${BORRACHA}) roughnessFactor = .92;
          else if (k == ${CROMADO}) { roughnessFactor = .2; metalnessFactor = .85; }
          else if (k == ${TX.VIDRO}) { roughnessFactor = .05; metalnessFactor = .35; } }`);
  };
  return m2;
}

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
    uniforms: { sol: { value: SOL }, chao: { value: new THREE.Vector4() } }, defines: porInstancia ? { POR_INSTANCIA: 1 } : {},
    vertexShader: VERT, fragmentShader: 'varying float vF; void main(){ if (vF < .02) discard; gl_FragColor = vec4(.05,.035,.09, .5*vF); }',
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
