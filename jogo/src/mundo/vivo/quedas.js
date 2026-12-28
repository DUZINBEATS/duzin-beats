// Quedas d'água da represa: lençol que escorre, véu por cima, espuma no pé e neblina de gota. Uma malha só para as três.
import * as THREE from 'three';
import { sorteador } from '../../nucleo/util.js';
import { CACHOEIRAS, REP, CORTE, distanciaDoCorte, antesDoCorte } from '../mapa/represa.js';

/** u = os mesmos valores de luz e hora que a água usa. ceu = funções de céu, para a cor acompanhar o dia. */
export function criaQuedas(cena, u, ceu) {
  const p = [];
  const q = [];
  const s = [];
  const ind = [];
  const r = sorteador(77);
  const V = (x, y, z, a, b, c, d, e) => {
    p.push(x, y, z);
    q.push(a, b, c, d);
    s.push(e);
    return s.length - 1;
  };
  for (const c of CACHOEIRAS) {
    const em = (d) => [c.x - c.dx * d, c.z - c.dz * d];
    let d = -9;
    while (d < 16 && distanciaDoCorte(...em(d)) < CORTE) d += 0.25; // da água para dentro, até achar a pedra
    const [bx, bz] = em(d);
    const topo = antesDoCorte(bx, bz) + 0.1;
    const queda = topo - REP.nivel;
    const lx = c.dz;
    const lz = -c.dx;
    const sem = r();
    for (const [tipo, fora, larg] of [
      [0, 0, 1],
      [1, 0.4, 0.82],
    ]) {
      const N = 17;
      const M = 6;
      let antes = -1;
      for (let i = 0; i <= N; i++) {
        const g = max0((i - 2) / (N - 2));
        const o = i < 2 ? -2.4 + i * 2.1 : 1.9 + 2 * g + fora;
        const y = topo + (i < 2 ? 0.05 : 0) - queda * g * g;
        const w = (c.larg / 2) * larg * (0.8 + 0.3 * g);
        const base = s.length;
        for (let j = 0; j <= M; j++) {
          const a = (j / M) * 2 - 1;
          V(
            bx + c.dx * o + lx * a * w,
            y,
            bz + c.dz * o + lz * a * w,
            a,
            topo - y + (i < 2 ? i - 2 : 0),
            tipo,
            w * 2,
            sem + tipo * 0.37,
          );
        }
        if (antes >= 0)
          for (let j = 0; j < M; j++)
            ind.push(antes + j, base + j, base + j + 1, antes + j, base + j + 1, antes + j + 1);
        antes = base;
      }
    }
    const px = bx + c.dx * 4.2;
    const pz = bz + c.dz * 4.2;
    const R = c.larg * 0.8 + 2;
    const b = s.length;
    for (const [a, e] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      V(px + a * R, REP.nivel + 0.04, pz + e * R, a, e, 2, R, sem);
    ind.push(b, b + 2, b + 1, b, b + 3, b + 2);
    for (let k = 0; k < 13; k++) {
      const x = px + lx * r.entre(-0.7, 0.7) * c.larg + c.dx * r.entre(-1, 2.4);
      const z = pz + lz * r.entre(-0.7, 0.7) * c.larg + c.dz * r.entre(-1, 2.4);
      const t = r.entre(1.5, 2.9);
      const e = r();
      const i = s.length;
      for (const [a, h] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        V(x, REP.nivel + 0.5, z, a, h, 3, t, e);
      ind.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('q', new THREE.Float32BufferAttribute(q, 4));
  g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1));
  g.setIndex(ind);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: u,
      vertexShader: `attribute vec4 q; attribute float s; varying vec4 k; varying vec3 w; varying float sd; uniform float t;
      void main(){ k = q; sd = s; vec3 p = position;
        if (q.z > 2.5) { float f = fract(t*.10 + s); p += vec3(sin(s*40.)*1.3*f, f*3.6, cos(s*57.)*1.3*f) + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])*q.x + vec3(0.,1.,0.)*q.y)*q.w*(.55 + .85*f); k.w = f; }
        w = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: `varying vec4 k; varying vec3 w; varying float sd; uniform vec3 nevoa; ${ceu}
      void main(){
        float a = 0., D = length(cameraPosition - w); vec3 c = vec3(.93, .98, 1.);
        if (k.z < 1.5) {
          float x = k.x*k.w*.5, v = k.z > .5 ? 1.3 : 1., n1 = texture2D(nuvem, vec2(x*.20 + sd, k.y*.013 - t*.15*v)).r, n2 = texture2D(nuvem, vec2(x*.57 + sd*2., k.y*.040 - t*.37*v)).g, f = n1*.62 + n2*.52;
          a = (1. - smoothstep(.5, 1., abs(k.x) + (n2 - .5)*.7)) * smoothstep(.34, .62, f + .10) * (k.z > .5 ? .6 : .96) * smoothstep(-2., -.4, k.y); c = mix(vec3(.42, .62, .64), vec3(.95, 1., 1.), smoothstep(.42, .72, f));
        } else if (k.z < 2.5) { float d = length(k.xy), n = texture2D(nuvem, k.xy*k.w*.09 + vec2(t*.03, t*.05)).g*.6 + texture2D(nuvem, k.xy*k.w*.21 - t*.08).r*.5; a = smoothstep(1., .1, d + (n - .5)*.8)*smoothstep(.36, .66, n + (1. - d)*.25)*.92;
        } else { float d = length(k.xy), n = texture2D(nuvem, k.xy*.17 + sd*7. + t*.013).r; a = smoothstep(1., .05, d)*smoothstep(.30, .75, n + .08)*.40*sin(k.w*3.1416); }
        c *= mix(mix(vec3(1.), sol.yyy*.35 + .72, .8), vec3(.10, .14, .20), noite); c = mix(c, nevoa, smoothstep(90., 640., D));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
    }),
  );
  m.renderOrder = 3;
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  cena.add(m);
  return m;
}
const max0 = (v) => (v > 0 ? v : 0);
