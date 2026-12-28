// Lanterna do celular: braço esticado e um facho que segue o olhar, na luz que sobra dos faróis (grafico/luz.js).
// Serve em qualquer noite. Quem acende, apaga e faz falhar é a história.
import { amortece, difAng, limita } from '../nucleo/util.js';

const { sin, cos } = Math;

export class Lanterna {
  constructor(jogo) {
    this.jogo = jogo;
    this.forca = 0; // quanto o facho ilumina agora
    this.falha = 0; // segundos de mau contato
    this.fixa = 0; // luz de cena: força, ou 0
    this.t = 0;
    this.vira = 0;
    this.p = { x: 0, y: -99, z: 0 };
    this.d = { x: 0, y: 0, z: 1 };
    this.mao = { braco: (p) => this._braco(p), desenha: (j, cam, maos) => this._desenha(j, cam, maos) };
  }
  get acesa() {
    return this.jogo.jogador.segura === this.mao;
  }
  liga(sim = true) {
    const j = this.jogo.jogador;
    if (sim) {
      j.celular = false;
      j.segura = this.mao;
    } else if (this.acesa) j.segura = null;
  }
  /** Luz de cena: parada, de um ponto para outro (só ilumina, não depende da mão de ninguém). */
  aponta(de, para, forca = 0.5) {
    const l = Math.hypot(para[0] - de[0], para[1] - de[1], para[2] - de[2]) || 1;
    this.fixa = forca;
    Object.assign(this.p, { x: de[0], y: de[1], z: de[2] });
    Object.assign(this.d, { x: (para[0] - de[0]) / l, y: (para[1] - de[1]) / l, z: (para[2] - de[2]) / l });
  }
  passo(dt) {
    this.t += dt;
    this.falha -= dt;
    if (this.fixa) return void (this.forca = this.fixa);
    const pisca = this.falha > 0 && sin(this.t * 41) + sin(this.t * 27) < 0.9;
    this.forca = amortece(this.forca, this.acesa ? (pisca ? 0.03 : 0.75) : 0, 30, dt);
    if (this.forca < 0.004) this.forca = 0;
  }
  /** Braço direito para a frente, na altura do peito, apontando para onde a câmera olha. */
  _braco(p) {
    Object.assign(p, { omD: -0.98 + this.sobe, cotD: -0.62, abD: 0.1, gD: 0.05, tD: 0.2, maoD: 0, dD: 0, folgaD: 0 });
    p.giro += this.vira * 0.35;
    p.celular = true;
  }
  _desenha(j, cam, maos) {
    this.vira = limita(difAng(j.yaw, cam.yaw), -1, 1);
    this.sobe = limita((cam.pitch - 0.16) * 0.5, -0.4, 0.35);
    const yaw = j.yaw + this.vira;
    const a = maos?.[1];
    const s = sin(yaw);
    const c = cos(yaw);
    if (a && !j.nadando) Object.assign(this.p, { x: a[3] + s * 0.16, y: a[7], z: a[11] + c * 0.16 });
    else Object.assign(this.p, { x: j.x + s * 0.45, y: j.y + 1.62, z: j.z + c * 0.45 }); // na água vai no dente
    const cai = limita(cam.pitch * 0.75, -0.7, 0.5);
    Object.assign(this.d, { x: s * cos(cai), y: -sin(cai), z: c * cos(cai) });
  }
  /** Quanto da luz chega neste ponto: os bonecos soltos não passam pela luz da cidade e acendem na conta. */
  chega(x, y, z) {
    const dx = x - this.p.x;
    const dy = y - this.p.y;
    const dz = z - this.p.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    const k = (dx * this.d.x + dy * this.d.y + dz * this.d.z) / l;
    return this.forca * limita((k - 0.8) / 0.17, 0, 1) * limita((46 - l) / 40, 0, 1);
  }
  larga() {
    this.liga(false);
    this.fixa = 0;
    this.forca = 0;
  }
}
