// Porta de casa que abre: por um instante aparecem o vão escuro e a folha girando na dobradiça, em cima da porta pintada na parede.
import * as THREE from 'three';
import { Malha } from '../../grafico/malha.js';
import { materialCenario } from '../../grafico/texturas.js';
import { eventos } from '../../nucleo/eventos.js';

const JUNTAS = 3; // portas abertas ao mesmo tempo, no máximo
const ABRE = 0.4;
const FECHA = 0.5;
const GIRO = 1.7;
const VAO = '#4b3629'; // madeira escura de dia; de noite acende como vitrine: tem gente em casa

const macio = (k) => k * k * (3 - 2 * k);
const A = new THREE.Matrix4();
const B = new THREE.Matrix4();

function folha(w, h, hex) {
  const m = new Malha();
  m.caixa(0, 0.02, -0.022, w, h, 0.022, hex, { fundo: true });
  for (const [a, b] of [
    [0.08, 0.44],
    [0.52, 0.9],
  ])
    m.caixa(w * 0.16, h * a, -0.034, w * 0.84, h * b, 0.034, hex, { fundo: true });
  m.caixa(w * 0.86, h * 0.46, -0.075, w * 0.93, h * 0.5, 0.075, '#c9ccd1', { fundo: true });
  return m;
}
function vao(w, h) {
  const m = new Malha();
  const x = w / 2;
  m.quad([-x, 0.03, 0], [x, 0.03, 0], [x, h, 0], [-x, h, 0], VAO, 0.75, 1);
  return m;
}

export class Portas {
  constructor(cena) {
    const mat = materialCenario();
    const peca = (m) => {
      const o = new THREE.Mesh(m.geo(true), mat);
      o.matrixAutoUpdate = false;
      o.visible = false;
      cena.add(o);
      return o;
    };
    this.vagas = Array.from({ length: JUNTAS }, () => ({
      vao: peca(vao(0.9, 2)),
      folha: peca(folha(0.9, 2, VAO)),
      porta: null,
      t: 0,
      fica: 0,
    }));
  }
  /** Abre a porta p ({ x, y, z, yaw, w, h, hex }) por `fica` segundos. false: já tem porta demais aberta. */
  abre(p, fica = 1.6) {
    const s = this.vagas.find((q) => q.porta === p) ?? this.vagas.find((q) => !q.porta);
    if (!s) return false;
    if (s.porta === p) {
      s.fica = Math.max(s.fica, s.t - ABRE + fica); // já estava aberta: só demora mais a fechar
      return true;
    }
    s.porta = p;
    s.t = 0;
    s.fica = fica;
    for (const [o, m] of [
      [s.vao, vao(p.w, p.h)],
      [s.folha, folha(p.w, p.h, p.hex)],
    ]) {
      o.geometry.dispose();
      o.geometry = m.geo(true);
    }
    A.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z);
    s.vao.matrixWorld.multiplyMatrices(A, B.makeTranslation(0, 0, 0.127));
    eventos.emite('porta', { veiculo: p, bateu: false });
    return true;
  }
  passo(dt) {
    for (const s of this.vagas) {
      const { porta: p } = s;
      if (!p) continue;
      s.t += dt;
      const fecha = s.t - ABRE - s.fica;
      if (fecha > FECHA) {
        s.porta = null;
        s.vao.visible = s.folha.visible = false;
        eventos.emite('porta', { veiculo: p, bateu: true });
        continue;
      }
      const k = fecha > 0 ? 1 - macio(fecha / FECHA) : macio(Math.min(1, s.t / ABRE));
      A.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z);
      B.makeRotationY(-GIRO * k).setPosition(-p.w / 2, 0, 0.1);
      s.folha.matrixWorld.multiplyMatrices(A, B);
      s.vao.visible = s.folha.visible = true;
    }
  }
}
