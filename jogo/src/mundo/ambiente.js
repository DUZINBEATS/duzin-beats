// Céu, sol, mar, água parada na rua e pipas.
import * as THREE from 'three';
import { NIVEL_MAR, NIVEL_ENCHENTE } from './mapa.js';
import { Malha } from './malha.js';
import { SOL } from './luz.js';

const NEVOA = '#dfe3dc', CEU = `
  uniform sampler2D nuvem; uniform vec3 sol; uniform float t;
  vec3 ceuLimpo(vec3 d) {
    float h = max(d.y, 0.);
    vec3 c = mix(vec3(.98,.86,.68), vec3(.55,.79,.90), smoothstep(0., .17, h));
    c = mix(c, vec3(.10,.42,.76), smoothstep(.12, .75, h));
    float s = max(dot(d, sol), 0.);
    return c + vec3(1.,.72,.38) * (.30*pow(s, 7.) + .55*pow(s, 60.));
  }`;

/** Ruído em camadas que emenda nas bordas, para as nuvens e a água. */
function texturaRuido(n = 256) {
  const d = new Uint8Array(n * n * 4), h = (x, y, s) => { let k = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const r = (u, v, p, s) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (di, dj) => h((i + di) % p, (j + dj) % p, s); return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b; };
  const f = (u, v, p, s) => r(u, v, p, s) * 0.5 + r(u, v, p * 2, s + 1) * 0.25 + r(u, v, p * 4, s + 2) * 0.13 + r(u, v, p * 8, s + 3) * 0.07 + r(u, v, p * 16, s + 4) * 0.05;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, u = x / n, v = y / n; d[i] = f(u, v, 4, 1) * 255; d[i + 1] = f(u, v, 7, 20) * 255; d[i + 2] = f(u, v, 5, 40) * 255; d[i + 3] = 255; }
  const tx = new THREE.DataTexture(d, n, n); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
  return tx;
}

export function criaAmbiente(cena, cfg) {
  cena.fog = new THREE.Fog(NEVOA, 90, 620);
  const u = { nuvem: { value: texturaRuido() }, sol: { value: SOL }, t: { value: 0 }, nevoa: { value: new THREE.Color(NEVOA) } };

  const ceu = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; ${CEU}
      void main(){
        vec3 v = normalize(d), c = ceuLimpo(v);
        if (v.y > .015) {
          vec2 p = v.xz / (v.y + .16) * .19 + t*.0011;
          float f = texture2D(nuvem, p).r*.68 + texture2D(nuvem, p*2.7 + t*.0008).g*.32;
          float g = texture2D(nuvem, p + sol.xz*.035).r*.68 + texture2D(nuvem, (p + sol.xz*.035)*2.7).g*.32; // mais denso na direção do sol = lado escuro
          float a = smoothstep(.50, .66, f) * smoothstep(.015, .14, v.y);
          vec3 luz = mix(vec3(.72,.76,.84), vec3(1.,.985,.95), smoothstep(.10, -.05, g - f + (f - .56)*.55));
          c = mix(c, luz, a*.94);
        }
        c += vec3(1.,.95,.8) * smoothstep(.9986, .9993, dot(v, sol));
        gl_FragColor = vec4(min(c, 1.), 1.);
      }`,
  }));
  ceu.renderOrder = -10; ceu.frustumCulled = false; cena.add(ceu);

  cena.add(new THREE.HemisphereLight('#cfe6ff', '#cfa67a', 1.75));
  const sol = new THREE.DirectionalLight('#ffdfae', 4.1);
  sol.position.copy(SOL).multiplyScalar(300).add(new THREE.Vector3(0, 0, -20));
  sol.target.position.set(0, 0, -20);
  cena.add(sol, sol.target);
  // Mapa de sombra desenhado uma vez só: sol de verdade a custo de quase nada por quadro.
  sol.castShadow = true;
  const s = sol.shadow;
  s.mapSize.set(cfg.sombra, cfg.sombra);
  Object.assign(s.camera, { left: -205, right: 205, top: 165, bottom: -165, near: 60, far: 560 });
  s.bias = -0.0006; s.normalBias = 0.2; s.intensity = 0.92;

  // mar: raso esverdeado, fundo azul, reflexo do céu, brilho do sol e espuma na beira
  const mar = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 600, 1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec3 w; uniform vec3 nevoa; ${CEU}
        void main(){
          float beira = 133.8 + 1.1*sin(t*.55 + w.x*.045) + .5*sin(w.x*.21 + t*.9);
          float f = w.z - beira;
          if (f < 0.) discard;
          vec3 V = cameraPosition - w; float d = length(V); V /= d;
          vec2 p = w.xz;
          vec3 a = texture2D(nuvem, p*.021 + vec2(t*.006, -t*.012)).rgb, b = texture2D(nuvem, p*.083 + vec2(-t*.018, -t*.02)).rgb;
          vec2 o = (a.rg - .5)*.55 + (b.gb - .5)*.5;
          vec3 N = normalize(vec3(o.x, 1.15 + d*.012, o.y));
          float fr = .03 + .97*pow(1. - max(dot(N, V), 0.), 5.);
          vec3 c = mix(vec3(.13,.60,.56), vec3(.015,.19,.36), smoothstep(0., 95., f));
          c *= .85 + .4*b.r;
          vec3 R = reflect(-V, N); R.y = abs(R.y);
          c = mix(c, ceuLimpo(R), min(fr*.9, .75));
          c += vec3(1.,.9,.68) * pow(max(dot(R, sol), 0.), 180.) * 1.6;
          float esp = smoothstep(1.4, .0, f) + .85*smoothstep(.75,.0,abs(f - 7. - 2.2*sin(t*.5 + w.x*.08))) + .6*smoothstep(.5,.0,abs(f - 15. - 3.*sin(t*.4 + w.x*.05 + 2.)));
          esp *= smoothstep(.28, .6, texture2D(nuvem, p*.19 + t*.01).g + .18*smoothstep(2., 0., f));
          c = mix(c, vec3(.98,.97,.93), clamp(esp,0.,1.)*.92);
          c = mix(c, mix(nevoa, vec3(.72,.84,.88), .5), smoothstep(200., 640., d)*.85);
          gl_FragColor = vec4(c, mix(.66, 1., smoothstep(0., 14., f)));
        }`,
    }),
  );
  mar.position.set(0, NIVEL_MAR, 130 + 300); mar.renderOrder = 2; cena.add(mar);

  // rua alagada: água barrenta que reflete o céu
  const poca = new THREE.Mesh(new THREE.PlaneGeometry(54, 9.9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `varying vec3 w; ${CEU}
      void main(){
        vec3 V = normalize(cameraPosition - w); vec2 o = texture2D(nuvem, w.xz*.13 + vec2(t*.012, t*.007)).rg - .5;
        vec3 N = normalize(vec3(o.x*.35, 1., o.y*.35)); float fr = .06 + .94*pow(1. - max(dot(N,V),0.), 4.);
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 c = mix(vec3(.40,.31,.19)*(.85 + .5*o.x), ceuLimpo(R)*.92, fr*.8);
        gl_FragColor = vec4(c, .88);
      }`,
  }));
  poca.position.set(-35, NIVEL_ENCHENTE, -50); poca.renderOrder = 1; cena.add(poca);

  // pipas sobre o morro
  const mp = new Malha(), w = 0.9;
  for (const v of [1, -1]) { mp.quad([0, -w * 1.2, 0], [w * v, 0, 0], [0, w, 0], [-w * v, 0, 0], '#ffffff'); }
  for (let j = 0; j < 7; j++) for (const v of [1, -1]) mp.quad([-0.07 * v, -1.3 - j * 0.42, 0], [0.07 * v, -1.3 - j * 0.42, 0], [0.07 * v, -1.05 - j * 0.42, 0], [-0.07 * v, -1.05 - j * 0.42, 0], j % 2 ? '#ffffff' : '#ffe45e');
  const pipas = new THREE.InstancedMesh(mp.geo(), new THREE.MeshBasicMaterial({ vertexColors: true }), 6);
  ['#e0524d', '#2f86c4', '#f4c542', '#5cb85c', '#d8647a', '#7a3fa0'].forEach((h, i) => pipas.setColorAt(i, new THREE.Color(h)));
  pipas.frustumCulled = false; cena.add(pipas);
  const ob = new THREE.Object3D();

  return {
    sol,
    atualiza(t, cam) {
      ceu.position.set(cam.position.x, 0, cam.position.z);
      u.t.value = t;
      for (let i = 0; i < 6; i++) {
        ob.position.set(-85 + i * 33 + Math.sin(t * 0.5 + i * 2) * 5, 42 + (i % 3) * 6 + Math.sin(t * 0.8 + i) * 2.5, -120 - (i % 2) * 40 + Math.cos(t * 0.4 + i) * 4);
        ob.rotation.set(0.2, Math.sin(t * 0.6 + i) * 0.5, Math.sin(t * 1.6 + i * 1.3) * 0.35);
        pipas.setMatrixAt(i, ob.matrix.compose(ob.position, ob.quaternion, ob.scale));
      }
      pipas.instanceMatrix.needsUpdate = true;
    },
  };
}
