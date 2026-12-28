// A esteira de espuma que barco deixa na represa. Uma fita só para todos: cada pedaço nasce na popa, alarga e some
// sozinho na placa, sem ninguém mexer nele de novo.
import * as THREE from 'three';
import { REP } from '../mapa/represa.js';

const N = 300;
const { sin, cos, abs, hypot } = Math; // pedaços ao todo; cada um tem 4 cantos

export class Esteira {
  /** u = os valores de hora, ruído e névoa que a água usa. */
  constructor(cena, u) {
    const g = new THREE.BufferGeometry();
    const idx = new Uint16Array(N * 6);
    const din = (n) => new THREE.BufferAttribute(new Float32Array(N * 4 * n), n).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    this.p = din(3);
    this.q = din(4);
    for (let k = 0; k < N * 4; k++) this.q.array[k * 4 + 2] = -99;
    g.setAttribute('position', this.p);
    g.setAttribute('q', this.q);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.n = 0;
    this.ate = -99;
    this.m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: u,
        // position = (x, lado de -1 a 1, z); q = (para onde é o lado x, z; quando nasceu; força + largura inteira de 100 em 100)
        vertexShader: `attribute vec4 q; uniform float t; varying vec4 v; varying vec2 w;
        void main(){ float idade = t - q.z, f = fract(q.w), meia = floor(q.w)*.01; meia += (1. - exp(-idade*.55))*(1.1 + 2.6*f);
          vec3 a = vec3(position.x + q.x*position.y*meia, ${(REP.nivel + 0.035).toFixed(3)}, position.z + q.y*position.y*meia); v = vec4(position.y, idade, f, meia); w = a.xz; gl_Position = projectionMatrix*viewMatrix*vec4(a, 1.); }`,
        fragmentShader: `uniform sampler2D nuvem; uniform float t, noite; uniform vec3 nevoa; varying vec4 v; varying vec2 w;
        void main(){ float s = abs(v.x), n = texture2D(nuvem, w*.21 + t*.006).g, m = texture2D(nuvem, w*.83 - t*.011).r;
          float meio = (1. - smoothstep(.05, .7, s))*exp(-v.y*.75), crista = smoothstep(.5, .84, s)*(1. - smoothstep(.88, 1., s))*exp(-v.y*.5), a = v.z*(meio*1.5 + crista*1.15 + .22*(1. - s)*exp(-v.y*.3));
          a = min(.94, a*1.25)*smoothstep(.36, .66, n*.55 + m*.42 + a*.34); if (a < .012) discard;
          vec3 c = mix(vec3(.80,.94,.92), vec3(.97,1.,1.), smoothstep(.2, .8, a))*mix(1., .30, noite); gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 2;
    this.m.visible = false;
    this.m.matrixAutoUpdate = false;
    cena.add(this.m);
  }
  /** Um pedaço novo entre a última popa deste barco e a de agora. */
  risca(v, t) {
    const av = abs(v.v);
    const e = (v._est ??= { x: 0, z: 0, a: 0, b: 0, t: 0, w: 0, vivo: false });
    const f = v.noAr ? 0 : Math.min(0.98, Math.max(0, (av - 1.1) / 7));
    if (f < 0.03) {
      e.vivo = false;
      return;
    }
    const s = sin(v.yaw);
    const c = cos(v.yaw);
    const popa = v.jet ? -1.35 : -3.2;
    const x = v.x + s * popa;
    const z = v.z + c * popa;
    const d = hypot(x - e.x, z - e.z);
    if (e.vivo && d < 0.5 + av * 0.055) return;
    const w = Math.round((v.jet ? 0.4 : 0.92) * 100) + f;
    if (e.vivo && d < 5) {
      const i = this.n;
      const P = this.p.array;
      const Q = this.q.array;
      this.n = (i + 1) % N;
      for (let k = 0; k < 4; k++) {
        const o = i * 12 + k * 3;
        const r = i * 16 + k * 4;
        const velho = k < 2;
        P[o] = velho ? e.x : x;
        P[o + 1] = k & 1 ? 1 : -1;
        P[o + 2] = velho ? e.z : z;
        Q[r] = velho ? e.a : c;
        Q[r + 1] = velho ? e.b : -s;
        Q[r + 2] = velho ? e.t : t;
        Q[r + 3] = velho ? e.w : w;
      }
      this.p.addUpdateRange(i * 12, 12);
      this.p.needsUpdate = true;
      this.q.addUpdateRange(i * 16, 16);
      this.q.needsUpdate = true;
      this.ate = t + 9;
    }
    e.x = x;
    e.z = z;
    e.a = c;
    e.b = -s;
    e.t = t;
    e.w = w;
    e.vivo = true;
  }
  passo(t) {
    this.m.visible = t < this.ate;
  }
}
