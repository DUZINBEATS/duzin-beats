// Semáforos: onde ficam, que cor está agora (a mesma conta vale para motorista, pedestre e jogador),
// o poste com braço e as lâmpadas. De madrugada pisca no amarelo e cada um olha os dois lados.
import * as THREE from 'three';
import { em, faixa, placa, Y } from '../obra/pecas.js';
import { poeCaixa } from '../mapa/colisao.js';
import { GRAFO, ZS, FAIXAS, ESQUINA } from '../mapa/mapa.js';
import { MEIA, paraX, paraZ } from '../mapa/medida.js';

export const VERMELHO = 0;
export const AMARELO = 1;
const VERDE = 2;
export const PISCA = 3;
const TV = 12.5;
const TA = 2.6;
const TR = 1.6;
const MEIO = TV + TA + TR;
/** Quanto dura a volta completa. */
const CICLO = MEIO * 2;
/** Cruzamentos com sinal. olho = tem câmera de fiscalização. */
export const SINAIS = [
  [-70, 20, 1],
  [70, 20, 0],
  [140, 20, 1],
  [-215, 20, 0],
  [0, 90, 1],
  [-140, 90, 0],
  [140, 90, 1],
  [-140, -50, 1],
  [70, -50, 0],
  [215, 90, 1],
].map(([px, pz, olho], k) => {
  // na medida da planta
  const x = paraX(px, 20);
  const z = paraZ(pz);
  const s = ZS.find((q) => q.c === z);
  return {
    k,
    x,
    z,
    m: s.m,
    canteiro: s.canteiro,
    olho: !!olho,
    no: GRAFO.nos.findIndex((n) => n.x === x && n.z === z),
    fase: (k * 7.3) % CICLO,
  };
});
/** Nó do mapa de ruas → número do sinal, ou -1. */
export const SINAL_NO = new Int8Array(GRAFO.nos.length).fill(-1);
for (const s of SINAIS) SINAL_NO[s.no] = s.k;

export const madrugada = (hora) => hora < 5;
/** Cor para quem chega andando no eixo leste-oeste (emX) ou norte-sul. */
export function corDoSinal(k, emX, t, hora) {
  if (hora < 5) return PISCA;
  const u = (t + SINAIS[k].fase + (emX ? 0 : MEIO)) % CICLO;
  return u < TV ? VERDE : u < TV + TA ? AMARELO : VERMELHO;
}
/** Há quantos segundos está vermelho para este eixo (0 se não está). */
export function haQuanto(k, emX, t) {
  const u = (t + SINAIS[k].fase + (emX ? 0 : MEIO)) % CICLO;
  return u < TV + TA ? 0 : u - TV - TA;
}
/** Pedestre que cruza a rua leste-oeste (carros em X) pode começar? Sobra tempo de chegar do outro lado. */
export function podeAtravessar(k, carrosEmX, t, hora) {
  if (hora < 5) return true;
  const u = (t + SINAIS[k].fase + (carrosEmX ? 0 : MEIO)) % CICLO;
  return u > TV + TA + TR * 0.7 && u < TV + TA + TR + 3.2;
}

// ---------------------------------------------------------------- postes, faixa de parada e lâmpadas
const LENTES = [];
const PRETO = '#1a1b1e';
const FERRO = '#6c7177';
const BR = '#e9e6de';
const lente = (k, emX, tipo, x, y, z, yaw, r) => LENTES.push({ k, emX, tipo, x, y, z, yaw, r }); // tipo: 0 vermelho, 1 amarelo, 2 verde, 5 pare e 7 siga do pedestre

/** Caixa preta com três lentes viradas para quem vem. ux,uz = para onde a caixa olha. */
function foco(m, k, emX, x, y, z, ux, uz, anteparo) {
  const L = uz !== 0;
  const D = m.det;
  const w = 0.36;
  const h = 1.08;
  m.bloco(x, y, z, L ? w : 0.22, h, L ? 0.22 : w, PRETO);
  if (anteparo) m.bloco(x - ux * 0.09, y, z - uz * 0.09, L ? 0.62 : 0.03, 1.34, L ? 0.03 : 0.62, '#101113');
  for (let i = 0; i < 3; i++) {
    const q = y + 0.33 - i * 0.33;
    lente(k, emX, i, x + ux * 0.118, q, z + uz * 0.118, Math.atan2(ux, uz), 0.135);
    D.bloco(x + ux * 0.19, q + 0.15, z + uz * 0.19, L ? 0.3 : 0.16, 0.02, L ? 0.16 : 0.3, PRETO);
  }
}
function focoPedestre(m, k, carrosEmX, x, y, z, ux, uz) {
  const L = uz !== 0;
  m.det.bloco(x + ux * 0.16, y, z + uz * 0.16, L ? 0.26 : 0.16, 0.52, L ? 0.16 : 0.26, PRETO);
  for (const [i, t] of [
    [0.12, 5],
    [-0.12, 7],
  ])
    lente(k, carrosEmX, t, x + ux * 0.247, y + i, z + uz * 0.247, Math.atan2(ux, uz), 0.088);
}
export function poeSinais() {
  for (const s of SINAIS)
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      // quem anda em (dx,dz) tem a direita em (-dz, dx): o poste fica do outro lado do cruzamento, à direita
      const rx = -dz;
      const rz = dx;
      const emX = dx !== 0;
      const meia = emX ? s.m : MEIA.rua;
      const cruza = emX ? MEIA.rua : s.m;
      const F = FAIXAS(meia).meio;
      const px = s.x + dx * (cruza + 0.8) + rx * (meia + 0.8);
      const pz = s.z + dz * (cruza + 0.8) + rz * (meia + 0.8);
      const m = em(px, pz);
      const braco = meia + 0.8 - F[0] + 0.25;
      const topo = Y + 5.75;
      m.cil(px, Y, pz, 0.1, 0.075, 5.75, 8, FERRO);
      m.cil(px, Y, pz, 0.17, 0.15, 0.3, 8, '#55595e');
      poeCaixa(px - 0.11, px + 0.11, pz - 0.11, pz + 0.11, topo).fina = true;
      const ax = px - rx * braco;
      const az = pz - rz * braco;
      m.bloco((px + ax) / 2, topo - 0.06, (pz + az) / 2, emX ? 0.09 : braco, 0.09, emX ? braco : 0.09, FERRO);
      m.det.bloco(px - rx * 0.5, topo - 0.45, pz - rz * 0.5, emX ? 0.05 : 0.9, 0.05, emX ? 0.9 : 0.05, FERRO);
      // uma caixa em cima de cada faixa, e outra baixa no mastro
      for (const f of F) {
        const v = meia + 0.8 - f;
        foco(m, s.k, emX, px - rx * v, topo - 0.72, pz - rz * v, -dx, -dz, true);
      }
      foco(m, s.k, emX, px - dx * 0.24, Y + 3.15, pz - dz * 0.24, -dx, -dz, false);
      // pedestre: um foco para cada faixa que sai desta esquina, virado para a esquina da frente
      focoPedestre(m, s.k, true, px, Y + 2.25, pz, 0, -Math.sign(pz - s.z));
      focoPedestre(m, s.k, false, px, Y + 2.25, pz, -Math.sign(px - s.x), 0);
      if (s.olho) {
        m.bloco(px - rx * 0.75, topo + 0.17, pz - rz * 0.75, emX ? 0.42 : 0.2, 0.2, emX ? 0.2 : 0.42, '#d9dcdf');
        m.det.bloco(px - rx * 0.75 - dx * 0.24, topo + 0.17, pz - rz * 0.75 - dz * 0.24, 0.12, 0.12, 0.12, PRETO);
        if (emX)
          placa(
            { texto: 'SINAL FISCALIZADO', fundo: '#f4f4f0', tinta: '#17181b' },
            px - dx * 0.14,
            Y + 4.05,
            pz - dz * 0.14,
            0.95,
            0.34,
            Math.atan2(-dx, -dz),
          );
      }
      // linha de parada, antes da faixa de pedestre
      const b = ESQUINA(cruza).linha;
      const l0 = emX && s.canteiro ? s.canteiro : 0.2;
      const l1 = meia - 0.45;
      if (emX) {
        const a = s.x - dx * b;
        const c = s.x - dx * (b + 0.4);
        const e = s.z + rz * l0;
        const f = s.z + rz * l1;
        faixa(Math.min(a, c), Math.max(a, c), Math.min(e, f), Math.max(e, f), BR, 0.03);
      } else {
        const a = s.z - dz * b;
        const c = s.z - dz * (b + 0.4);
        const e = s.x + rx * l0;
        const f = s.x + rx * l1;
        faixa(Math.min(e, f), Math.max(e, f), Math.min(a, c), Math.max(a, c), BR, 0.03);
      }
    }
}

const ACESA = {
  0: [5.2, 0.3, 0.12],
  1: [4.6, 2.5, 0.16],
  2: [0.2, 3.7, 1.9],
  5: [4.2, 0.34, 0.16],
  7: [0.3, 3.4, 1.6],
};
const APAGADA = {
  0: [0.085, 0.018, 0.016],
  1: [0.085, 0.055, 0.014],
  2: [0.014, 0.065, 0.045],
  5: [0.06, 0.014, 0.012],
  7: [0.012, 0.05, 0.03],
};
const BRILHO = { 0: '#ff2a18', 1: '#ffb21a', 2: '#22f0a0', 5: '#ff3a26', 7: '#3cf0a4' };

/** As lâmpadas acendem e apagam; os postes já foram para a malha da rua. */
export class Sinais {
  constructor(cena) {
    Object.assign(this, { SINAIS, CICLO, corDoSinal, haQuanto, podeAtravessar });
    const g = new THREE.CircleGeometry(1, 12);
    const m = new THREE.MeshBasicMaterial(); // de longe a lente cresce um pouco, senão some
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        'vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float longe = clamp((-mvPosition.z - 22.) * .012, 0., 1.4); mvPosition = modelViewMatrix * instanceMatrix * vec4(position * (1. + longe), 1.); gl_Position = projectionMatrix * mvPosition;',
      );
    };
    const o = (this.o = new THREE.InstancedMesh(g, m, LENTES.length));
    const M = new THREE.Matrix4();
    const S = new THREE.Matrix4();
    this.cor = new THREE.Color();
    this.aceso = new Int8Array(LENTES.length).fill(-1);
    this.vaga = new Int16Array(LENTES.length).fill(-1); // em que lugar da fila de desenho cada lente está
    LENTES.forEach((l, i) => {
      M.makeRotationY(l.yaw)
        .multiply(S.makeScale(l.r, l.r, l.r))
        .setPosition(l.x, l.y, l.z);
      o.setMatrixAt(i, M);
      o.setColorAt(i, this.cor.setRGB(...APAGADA[l.tipo]));
    });
    this.M = o.instanceMatrix.array.slice();
    o.frustumCulled = false;
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    o.instanceColor.setUsage(THREE.DynamicDrawUsage);
    cena.add(o);
    this.tempo = 0;
    this.x = this.z = 1e9;
  }
  /** Só entram na fila as lentes que ainda dão um ponto na tela. Refaz quando a câmera anda. */
  _escolhe({ x, z }) {
    if (Math.hypot(x - this.x, z - this.z) < 12) return;
    this.x = x;
    this.z = z;
    const { o, vaga, M } = this;
    let n = 0;
    LENTES.forEach((l, i) => {
      vaga[i] = -1;
      if (Math.hypot(l.x - x, l.z - z) > 230) return;
      vaga[i] = n;
      o.instanceMatrix.array.set(M.subarray(i * 16, i * 16 + 16), n * 16);
      o.instanceColor.array.set((this.aceso[i] > 0 ? ACESA : APAGADA)[l.tipo], n * 3);
      n++;
    });
    o.count = n;
    o.visible = n > 0;
    o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
  }
  _acesa(l, t, hora) {
    const c = corDoSinal(l.k, l.emX, t, hora);
    if (c === PISCA) return l.tipo === 1 && t % 1 < 0.55;
    if (l.tipo < 3) return c === l.tipo;
    const u = haQuanto(l.k, l.emX, t);
    const pode = u > TR * 0.7;
    if (l.tipo === 5) return !pode || u > TR + 12;
    return pode && (u < TR + 3.6 || (u < TR + 12 && t % 0.7 < 0.4)); // o boneco verde pisca quando está acabando
  }
  atualiza(dt, t, hora) {
    this.t = t;
    this.hora = hora;
    if (this.perto) this._escolhe(this.perto);
    if ((this.tempo -= dt) > 0) return;
    this.tempo = 0.1;
    let mudou = false;
    for (let i = 0; i < LENTES.length; i++) {
      const l = LENTES[i];
      const a = this._acesa(l, t, hora) ? 1 : 0;
      if (a === this.aceso[i]) continue;
      this.aceso[i] = a;
      if (this.vaga[i] < 0) continue;
      const c = (a ? ACESA : APAGADA)[l.tipo];
      this.o.instanceColor.setXYZ(this.vaga[i], c[0], c[1], c[2]);
      mudou = true;
    }
    if (mudou) this.o.instanceColor.needsUpdate = true;
  }
  claroes(cl, noite) {
    if (noite < 0.05) return;
    const j = this.perto;
    if (!j) return;
    for (let i = 0; i < LENTES.length; i++) {
      const l = LENTES[i];
      if (!this.aceso[i] || l.tipo > 3) continue;
      const dx = l.x - j.x;
      const dz = l.z - j.z;
      if (dx * dx + dz * dz < 13000)
        cl.poe(l.x + Math.sin(l.yaw) * 0.05, l.y, l.z + Math.cos(l.yaw) * 0.05, 0.42, BRILHO[l.tipo], 0.75);
    }
  }
}
