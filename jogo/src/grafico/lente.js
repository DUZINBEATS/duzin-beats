// O que a lente faz com a foto depois de pronta: granulado e canto escuro, borrão de velocidade nas beiradas e a tela
// torta de quem bebeu ou levou pancada. O primeiro é uma folha transparente por cima, quase de graça; os outros dois
// copiam a tela e só rodam enquanto têm o que mostrar.
import * as THREE from 'three';

const { sin, cos, floor, max, min, random, hypot } = Math;
const LADO = 256;

/** Folha que cobre a tela: um triângulo só, sem câmera. */
const TELA = `
varying vec2 u;
void main() { u = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

/**
 * Por cima da foto: cor + foto·alfa. Grão claro acende o escuro, grão escuro apaga o claro, e o canto da lente segura a luz.
 * O alfa da tela não muda, senão a página aparece por trás do jogo.
 */
const ACABAMENTO = {
  vertexShader: TELA,
  fragmentShader: `
uniform sampler2D grao; uniform vec3 muda; uniform float canto;   // muda: onde a folha de grão começa neste quadro, e quanto aparece
varying vec2 u;
void main() {
  float n = (texture2D(grao, gl_FragCoord.xy*${(1 / LADO).toFixed(8)} + muda.xy).r - .5)*muda.z;
  vec2 d = u - .5;
  float v = 1. - canto*smoothstep(.16, .56, dot(d, d)*1.15);
  gl_FragColor = vec4(vec3(max(n, 0.)*v), (1. - abs(n))*v);
}`,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.SrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/** Borrão de velocidade: cada ponto escorre para longe de onde o veículo está indo. O veículo e o miolo da tela ficam nítidos. */
const CORRE = {
  vertexShader: TELA,
  fragmentShader: `
uniform sampler2D foto; uniform vec4 rumo, meu; uniform float base;   // rumo: centro, força, aspecto | meu: centro e raio do que não borra
varying vec2 u;
void main() {
  vec2 d = u - rumo.xy;
  float beira = smoothstep(.17, .5, length((u - .5)*vec2(1., .72)));
  float livre = smoothstep(1., 1.9, length((u - meu.xy)/meu.zw))*smoothstep(base, base + .16, u.y + .001);
  float k = rumo.z*beira*livre;
  if (k < .0012) discard;                                               // o que já está na tela serve
  d *= min(1., .62/max(length(d), 1e-3))*k;
  float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 c = vec3(0.);
  for (int i = 0; i < 7; i++) c += texture2D(foto, u - d*(float(i) + j)/7.).rgb;
  gl_FragColor = vec4(c/7., 1.);
}`,
};

/** Cabeça rodando: a cena ondula, dobra em duas e a cor se separa nas beiradas. */
const TONTO = {
  vertexShader: TELA,
  fragmentShader: `
uniform sampler2D foto; uniform vec3 roda;                            // roda: tempo, bebida, pancada (0 a 1)
varying vec2 u;
void main() {
  float b = roda.y, t = roda.x;
  vec2 d = u - .5;
  vec2 p = .5 + d*(1. - .02*b) + vec2(sin(u.y*5.1 + t*1.3), cos(u.x*4.3 + t*1.1))*.0065*b;
  vec2 e = d*(.018*b + .034*roda.z);
  vec2 g = vec2(cos(t*.77), sin(t*1.13)*.6)*.017*b;
  vec3 c = vec3(texture2D(foto, p + e).r, texture2D(foto, p).g, texture2D(foto, p - e).b);
  c = mix(c, texture2D(foto, p + g).rgb, .42*min(1., b*1.4));
  float fim = dot(d, d)*(1.1*b + 1.7*roda.z);
  gl_FragColor = vec4(c*(1. - min(.8, fim)), 1.);
}`,
};

/** Grão de filme: a média de dois sorteios, para não ter ponto gritando. */
function folhaDeGrao() {
  const d = new Uint8Array(LADO * LADO);
  for (let i = 0; i < d.length; i++) d[i] = (random() + random()) * 127.5;
  const t = new THREE.DataTexture(d, LADO, LADO, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const F = new THREE.Vector3();
const S = new THREE.Vector2();

export class Lente {
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const foto = (this.foto = { value: null });
    const faz = (de, uniforms) => {
      const m = new THREE.ShaderMaterial({ ...de, uniforms, depthTest: false, depthWrite: false, transparent: true });
      m.toneMapped = false;
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      return o;
    };
    this.muda = { value: new THREE.Vector3() };
    this.rumo = { value: new THREE.Vector4(0.5, 0.5, 0, 1) };
    this.meu = { value: new THREE.Vector4(0.5, 0.5, 0.1, 0.1) };
    this.base = { value: 0 };
    this.roda = { value: new THREE.Vector3() };
    this.acabamento = faz(ACABAMENTO, { grao: { value: folhaDeGrao() }, muda: this.muda, canto: { value: 0.36 } });
    this.corre = faz(CORRE, { foto, rumo: this.rumo, meu: this.meu, base: this.base });
    this.tonto = faz(TONTO, { foto, roda: this.roda });
    this.acabamento.renderOrder = 99;
    this.cam = new THREE.Camera();
    this.pancada = 0;
    this.t = this.tGrao = 0;
  }
  /** Pancada na cabeça: a tela treme de cor por um instante. forca: 0 a 1. */
  bate(forca) {
    this.pancada = min(1, max(this.pancada, forca));
  }
  /** Quanto borra: v = velocidade em m/s, alvo = o veículo, primeira = visto de cima dele. */
  mira(cam, v, alvo, primeira) {
    const forca = max(0, v - 13) * 0.0026;
    this.rumo.value.z = min(0.075, forca);
    if (!forca) return;
    const raio = alvo.p.comprimento;
    F.copy(cam.position);
    F.x += sin(alvo.yaw) * 60;
    F.z += cos(alvo.yaw) * 60;
    F.project(cam);
    // de lado, o ponto de fuga cai fora da tela: puxa para perto, senão a conta escorre infinito
    const longe = max(1, hypot(F.x, F.y) / 2.4);
    this.rumo.value.x = 0.5 + F.x / longe / 2;
    this.rumo.value.y = 0.5 + F.y / longe / 2;
    this.base.value = primeira ? 0.4 : -1;
    if (primeira) return void this.meu.value.set(0.5, -9, 0.1, 0.1);
    const d = max(1, F.set(alvo.x, alvo.y + raio * 0.6, alvo.z).distanceTo(cam.position));
    F.project(cam);
    const alto = (raio * cam.projectionMatrix.elements[5]) / d / 2;
    this.meu.value.set(0.5 + F.x / 2, 0.5 + F.y / 2, (alto / cam.aspect) * 0.95, alto * 0.95);
  }
  /** Desenha a cena e passa a lente por cima. op = o que o jogador deixou ligado; bebida: 0 a 1. */
  desenha(r, cena, cam, dt, op, bebida) {
    this.t += dt;
    this.pancada = max(0, this.pancada - dt * 1.5);
    // filme roda a 24: grão que troca a cada quadro vira chuvisco
    if ((this.tGrao += dt) > 1 / 25) {
      this.tGrao = 0;
      this.muda.value.set(floor(random() * LADO) / LADO, floor(random() * LADO) / LADO, 0);
    }
    this.muda.value.z = op.granulado ? 0.13 : 0;
    const tonto = op.tontura ? max(bebida, this.pancada) : 0;
    const corre = op.borrao ? this.rumo.value.z : 0;
    const folha = tonto > 0.02 ? this.tonto : corre > 0.004 ? this.corre : null;
    // sem borrão nem tontura, o grão vai na mesma viagem da cena: é a última folha dela
    const so = this.acabamento;
    so.visible = !folha;
    r.render(cena, cam);
    if (!folha) return;
    this.roda.value.set(this.t, bebida, this.pancada);
    this._passa(r, folha, true);
    so.visible = true;
    this._passa(r, so, false);
  }
  _passa(r, folha, copia) {
    if (copia) {
      r.getDrawingBufferSize(S);
      const i = this.foto.value?.image;
      if (!i || i.width !== S.x || i.height !== S.y) {
        this.foto.value?.dispose();
        const t = (this.foto.value = new THREE.FramebufferTexture(S.x, S.y));
        t.minFilter = t.magFilter = THREE.LinearFilter;
      }
      r.copyFramebufferToTexture(this.foto.value);
    }
    r.autoClear = r.info.autoReset = false; // desenha por cima, e a conta do quadro soma em vez de começar de novo
    r.render(folha, this.cam);
    r.autoClear = r.info.autoReset = true;
  }
  /** Compila os três atrás da capa, e não na primeira arrancada. */
  esquenta(r) {
    for (const f of [this.corre, this.tonto, this.acabamento]) this._passa(r, f, f !== this.acabamento);
  }
  /** A placa esqueceu tudo: a cópia da tela nasce de novo quando precisar. */
  refaz() {
    this.foto.value = null;
  }
}
