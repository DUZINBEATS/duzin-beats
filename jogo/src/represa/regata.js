// A regata: onze portas de boia no meio do lago, um relógio e, na hora da história, alguém que não erra curva há quarenta anos.
import { dist2d, limita } from '../nucleo/util.js';
import { som } from '../nucleo/som.js';
import { REP } from '../mundo/mapa/represa.js';
import { Boias } from '../mundo/vivo/boias.js';
import { onda } from '../veiculos/barco.js';
import { PERSONAGENS } from '../gente/personagens.js';
import { montado } from '../gente/poses/montado.js';
import * as THREE from 'three';
import { Leme, PARADO, caminho } from './leme.js';

const { hypot, max, min, abs, cos, sin } = Math;
/** A linha de largada é também a de chegada. */
const LARGADA = { x: 574, z: -30, yaw: 1.89 };
/** No mundo, na ordem: sai da marina, passa por trás do Boia Bar, contorna a ilha e volta. */
export const PORTAS = [
  [616, -44],
  [656, -80],
  [718, -87],
  [780, -56],
  [838, -36],
  [889, -58],
  [850, -88],
  [772, -79],
  [690, -91],
  [622, -62],
  [LARGADA.x, LARGADA.z],
].map(([x, z], i, l) => ({ x, z, r: 6.4, meia: i < l.length - 1 ? 5.4 : 7 }));
const TRILHO = caminho([[LARGADA.x, LARGADA.z], ...PORTAS.map((p) => [p.x, p.z]), [548, -22]]);
const FIM = TRILHO.length - 24; // a última porta fica antes do fim do caminho
const NORMAL = 15.3;
const M4 = new THREE.Matrix4();
const T4 = new THREE.Matrix4();

export class Regata {
  constructor(jogo) {
    this.jogo = jogo;
    this.boias = new Boias(jogo.cena, PORTAS.length * 2);
    this.rival = null;
    this.t = 0;
  }
  arma() {
    this.boias.arma(PORTAS, LARGADA);
  }
  /** Bota o jet do jogador e, se for corrida, o da rival, lado a lado na linha. */
  alinha(v, quem) {
    const { x, z, yaw } = LARGADA;
    const lado = quem ? 2.6 : 0;
    v.leva(x - cos(yaw) * lado, z + sin(yaw) * lado, yaw);
    v.guia = () => PARADO;
    this.jogo.camera.corta(yaw);
    if (!quem) return;
    const r = this.jogo.poeVeiculo({
      id: 'jet-da-rival',
      modelo: 'jet',
      nome: 'jet roxo',
      cor: '#6b3fa0',
      dono: 'outro',
      x: x + cos(yaw) * lado,
      z: z - sin(yaw) * lado,
      yaw,
    });
    r.piloto = quem; // quem tem piloto não é movido pelo jogo: só por aqui
    r.guia = () => PARADO;
    const v0 = PERSONAGENS[quem].v;
    this.rival = {
      v: r,
      visual: {
        ...v0,
        mascara: '#4a2c7a', // máscara de pescador: ninguém sabe quem é até o fim
        mais: [
          ...(v0.mais ?? []),
          { peca: 'bone', cor: '#4a2c7a', cor2: '#2c1a4c' },
          { peca: 'lupa', cor: '#17181c', cor2: '#17181c', cor3: '#d9a13a' },
        ],
      },
      leme: new Leme(TRILHO),
      eu: new Leme(TRILHO),
      vale: false,
    };
  }
  /** Três, dois, um. */
  conta(v, aoIr) {
    const J = this.jogo;
    const diz = (n, forte) => () => {
      J.hud.contagem(n);
      som.largada(forte);
    };
    J.daqui(0.5, diz('3'));
    J.daqui(1.4, diz('2'));
    J.daqui(2.3, diz('1'));
    J.daqui(3.2, () => {
      diz('VAI!', true)();
      v.guia = null;
      if (this.rival) this.rival.vale = true;
      aoIr();
    });
  }
  /** Quem está na frente? 1 ou 2. */
  get lugar() {
    const r = this.rival;
    return !r || r.eu.m >= r.leme.m ? 1 : 2;
  }
  get chegouRival() {
    return !!this.rival && this.rival.leme.m >= FIM;
  }
  passo(dt) {
    this.t += dt;
    this.boias.passo(this.t, (x, z) => REP.nivel + onda(x, z, this.t));
    const r = this.rival;
    if (!r || this.jogo.dialogo.aberto) return;
    const n = max(1, Math.ceil(dt * 60 - 0.05));
    for (let i = 0; i < n; i++) this._corre(r, dt / n);
  }
  _corre(r, h) {
    const v = r.v;
    const j = this.jogo.jogador;
    if (!r.vale) return v.atualiza(h, PARADO);
    r.leme.mede(v);
    r.eu.mede(j.onde, 40);
    // corre um pouco mais quando fica para trás e um pouco menos quando sobra: corrida apertada até a última boia
    const vantagem = r.eu.m - r.leme.m;
    const perto = r.leme.m > FIM - 90 ? 0.3 : 1;
    const c = r.leme.pilota(v, NORMAL + limita(vantagem / 26, -1, 1) * 1.9 * perto, 2.4);
    if (r.leme.resta < 14) return v.atualiza(h, PARADO);
    if (abs(c.torto) > 0.5) c.acel = min(c.acel, 0.6);
    v.atualiza(h, c);
    // jet com jet: os dois se empurram
    const o = j.veiculo;
    const dx = o ? v.x - o.x : 9;
    const dz = o ? v.z - o.z : 9;
    const d = hypot(dx, dz);
    if (o && d < 2.1 && d > 0.01) {
      const e = (2.1 - d) / 2 / d;
      v.x += dx * e;
      v.z += dz * e;
      o.x -= dx * e;
      o.z -= dz * e;
    }
  }
  /** Acabou a corrida: os dois jets lado a lado de frente para a câmera, e ela sem a máscara. */
  revela() {
    const r = this.rival;
    const v = this.jogo.jogador.veiculo;
    const [x, z] = [588, -40];
    r.vale = false;
    r.visual = PERSONAGENS[r.v.piloto].v;
    r.v.leva(x - 1.25, z, 0.32);
    v?.leva(x + 1.25, z, -0.32);
    this.jogo.camera.planta([x - 0.3, 0.9, z + 4.3], [x - 0.15, 0.4, z - 0.4], 33);
  }
  larga() {
    if (this.rival) this.jogo.tiraVeiculo(this.rival.v);
    this.rival = null;
    this.boias.desarma();
  }
  desenha(q) {
    const r = this.rival;
    if (!r) return;
    const v = r.v;
    const c = q.cam.position;
    const P = v.M.piloto;
    M4.multiplyMatrices(v.raiz, T4.makeTranslation(0, P.y, P.z));
    q.elenco.dono((r.corpo ??= {}), v.x, v.z, dist2d(v.x, v.z, c.x, c.z));
    q.elenco.pessoa(M4, r.visual, montado(v.M, { esterco: v.esterco, roll: v.roll, dir: v.dir }));
  }
}
