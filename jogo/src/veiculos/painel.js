// O painel digital da moto: um quadro pintado em tela 2D que a frota usa como textura.
import * as THREE from 'three';
import { estado } from '../nucleo/estado.js';
import { hora } from '../tela/hud.js';

const W = 256;
const H = 160;
const GELO = '#dff3ff';
const AZUL = '#4fc3ff';
const AMBAR = '#ffb52e';
const VERM = '#ff4636';
const APAGADO = 'rgba(120,170,200,.13)';
export class Painel {
  constructor(frota) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    this.g = c.getContext('2d');
    this.tx = new THREE.CanvasTexture(c);
    this.tx.colorSpace = THREE.SRGBColorSpace;
    this.tx.anisotropy = 4;
    frota.painel.value = this.tx;
    this.antes = '';
    this.pinta({ no: '', nome: '' }, 0, 0, 'N', 1, 0);
  }
  atualiza(v) {
    const k = Math.round(v.rapidez * 3.6);
    const r = Math.round((v.rpm ?? 0) * 18);
    const m = v.marcha === 0 || (k === 0 && !v.acelera) ? 'N' : v.marcha < 0 ? 'R' : String(v.marcha);
    const c = Math.round((v.combustivel ?? 1) * 6);
    const pisca = v.seta && Math.floor(performance.now() / 380) % 2 ? v.seta : 0;
    const chave = `${k}|${r}|${m}|${c}|${pisca}|${Math.floor(estado.tempo.hora * 12)}`;
    if (chave !== this.antes) {
      this.antes = chave;
      this.pinta(v, k, r, m, c, pisca);
    }
  }
  pinta(v, k, r, m, c, pisca) {
    const g = this.g;
    g.fillStyle = '#04070b';
    g.fillRect(0, 0, W, H);
    const bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
    bg.addColorStop(0, '#0b1a26');
    bg.addColorStop(1, '#04070b');
    g.fillStyle = bg;
    g.fillRect(4, 4, W - 8, H - 8);
    for (let i = 0; i < 18; i++) {
      const x = 14 + i * 12.8;
      const h = 12 + i * 0.75;
      g.fillStyle = i < r ? (i > 14 ? VERM : i > 11 ? AMBAR : AZUL) : APAGADO;
      g.fillRect(x, 34 - h, 9.6, h);
    } // conta-giros
    g.textBaseline = 'alphabetic';
    g.textAlign = 'right';
    g.font = 'italic 900 92px "Barlow Condensed"';
    g.fillStyle = APAGADO;
    g.fillText('188', 158, 116);
    g.fillStyle = GELO;
    g.fillText(String(k), 158, 116);
    g.textAlign = 'left';
    g.font = '800 20px "Barlow Condensed"';
    g.fillStyle = '#8fb3c6';
    g.fillText('km/h', 164, 116);
    g.strokeStyle = m === 'N' ? '#4ee07a' : AZUL;
    g.lineWidth = 3;
    g.strokeRect(202, 48, 40, 46);
    g.textAlign = 'center';
    g.font = '800 44px "Barlow Condensed"';
    g.fillStyle = m === 'N' ? '#4ee07a' : GELO;
    g.fillText(m, 222, 86);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i < c ? (c <= 1 ? VERM : GELO) : APAGADO;
      g.fillRect(16 + i * 13, 134, 10, 12);
    }
    g.textAlign = 'left';
    g.font = '800 17px "Barlow Condensed"';
    g.fillStyle = c <= 1 ? VERM : '#8fb3c6';
    g.fillText(c <= 1 ? 'RESERVA' : 'TANQUE', 98, 146);
    g.textAlign = 'right';
    g.fillStyle = GELO;
    g.font = '800 21px "Barlow Condensed"';
    g.fillText(hora(estado.tempo.hora), 240, 147);
    const seta = (x, s) => {
      g.beginPath();
      g.moveTo(x - 9 * s, 66);
      g.lineTo(x + 2 * s, 56);
      g.lineTo(x + 2 * s, 62);
      g.lineTo(x + 10 * s, 62);
      g.lineTo(x + 10 * s, 70);
      g.lineTo(x + 2 * s, 70);
      g.lineTo(x + 2 * s, 76);
      g.fill();
    };
    g.fillStyle = pisca & 1 ? '#4ee07a' : APAGADO;
    seta(26, 1);
    g.fillStyle = pisca & 2 ? '#4ee07a' : APAGADO;
    seta(182, -1);
    this.tx.needsUpdate = true;
  }
}
