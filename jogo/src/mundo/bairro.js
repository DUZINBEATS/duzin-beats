// Mestre de obras: chama quem constrói cada pedaço, um passo por vez (a tela de carregar respira entre eles),
// e no fim entrega tudo para a cena em poucas chamadas de desenho.
import * as THREE from 'three';
import { K, r } from './pecas.js';
import { materialCenario } from './texturas.js';
import { pintaMapasDeLuz } from './luz.js';
import { Lote } from './malha.js';
import { chao } from './chao.js';
import { marcas, encostados } from './rua.js';
import { naPlanta, noMundo } from './medida.js';
import { favela, mirante } from './favela.js';
import { quarteiroes, patioDaOficina, feira, campo, praca, orla, postes, miudezas } from './centro.js';
import { baixada, viaduto, servicos, chique, condominio, parque, pier, mata, horizonte } from './distrito.js';
import { casaDaMae } from './casa.js';
import { poeSinais } from './sinais.js';
import { serra } from './represa_obra.js';
import { lugares } from './represa_lugares.js';

const morro = (parte) => () => favela(parte, 6);
// Cada passo tem a sua semente de sorteio: mexer num canto da vila não troca a cor das casas do outro.
// `mundo` = o passo já trabalha na medida do mundo; os outros desenham na planta e a régua estica.
const PASSOS = [
  [1987, chao],
  [1987, marcas, 'mundo'],
  [-2050361820, morro(0)],
  [-2115545750, morro(1)],
  [395401597, morro(2)],
  [-997394870, morro(3)],
  [1498399877, morro(4)],
  [1023509068, morro(5)],
  [-906876672, mirante],
  [-433228596, quarteiroes],
  [195862956, casaDaMae],
  [
    -2147232433,
    () => {
      patioDaOficina();
      noMundo(feira);
      campo();
      praca();
    },
  ],
  [-2042078939, orla],
  [987387605, baixada],
  [
    1129507893,
    () => {
      viaduto();
      servicos();
    },
  ],
  [1779826960, chique],
  [-443877041, condominio],
  [
    -15686765,
    () => {
      parque();
      pier();
    },
  ],
  [-926930829, mata],
  [
    777339269,
    () => {
      horizonte();
      postes();
      miudezas();
    },
  ],
  [31, poeSinais, 'mundo'],
  [32, encostados, 'mundo'],
  [50, serra, 'mundo'],
  [51, lugares, 'mundo'],
];

/** Fios em pedaços: de longe somem, para não virarem chuvisco na tela. */
function entregaFios(cena) {
  const partes = new Map();
  let n = 0;
  for (const f of K.fios) {
    const k = Math.floor(f[0] / 90) * 4096 + Math.floor(f[2] / 90);
    let l = partes.get(k);
    if (!l) partes.set(k, (l = []));
    l.push(...f);
    n += f.length;
  }
  const mat = new THREE.LineBasicMaterial({ color: '#2f2c33', transparent: true, opacity: 0.75 });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <fog_fragment>',
      '#include <fog_fragment>\ngl_FragColor.a *= smoothstep(150., 25., vFogDepth);',
    );
  };
  const P = new Float32Array(n);
  const B = [];
  let k = 0;
  for (const l of partes.values()) {
    const c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = 0; i < l.length; i++) {
      const e = i % 3;
      if (l[i] < c[e]) c[e] = l[i];
      if (l[i] > c[e + 3]) c[e + 3] = l[i];
    }
    P.set(l, k);
    B.push({
      caixa: c,
      de: k / 3,
      nb: l.length / 3,
      nd: 0,
      b: [(c[0] + c[3]) / 2, (c[2] + c[5]) / 2, Math.hypot(c[3] - c[0], c[5] - c[2]) / 2],
      t: [0, 0, 0],
    });
    k += l.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000);
  new Lote(cena, new THREE.LineSegments(g, mat), B, { d: 150 });
}

/** Constrói a vila inteira. aoAndar(fração) é chamado entre um passo e outro. */
export async function constroiBairro(cena, aoAndar = () => {}) {
  const respira = () => new Promise((r) => setTimeout(r, 0));
  const N = PASSOS.length + 4;
  let feito = 0;
  const anda = async () => {
    aoAndar(++feito / N);
    await respira();
  };
  for (const [semente, faz, medida] of PASSOS) {
    r.semente(semente);
    if (medida === 'mundo') faz();
    else naPlanta(faz);
    await anda();
  }
  pintaMapasDeLuz(K.luzes, K.tetos);
  await anda();
  const mat = materialCenario();
  const dec = materialCenario({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  K.obra.entrega(cena, mat, { sombra: true });
  K.dec.entrega(cena, dec, { sombra: false, base: 260 });
  K.longe.entrega(cena, mat, { sombra: false, base: 1e9 });
  await anda();
  K.placas.entrega(cena);
  await anda();
  K.mercadoria.entrega(cena);
  entregaFios(cena);
  K.fios.length = 0;
  await anda();
  return { luzes: K.luzes, vagas: K.vagas, pontos: K.pontos, tetos: K.tetos };
}
