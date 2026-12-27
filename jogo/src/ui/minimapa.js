// Mapa pré-desenhado uma vez; por quadro só gira e cola um recorte.
import { RETANGULOS, T, LOCAIS, LIMITE } from '../mundo/mapa.js';
import { caixas } from '../mundo/colisao.js';

const E = 2, X0 = -180, Z0 = -215, W = 360, H = 460;
const COR = { [T.MATO]: '#7fae5c', [T.ASFALTO]: '#5b5563', [T.CALCADA]: '#d9cdb6', [T.LOTE]: '#cbb999', [T.TERRA]: '#cf9a62', [T.AREIA]: '#f5e0a6', [T.VIELA]: '#6f6775', [T.ESCADA]: '#e67a58', [T.CALCADAO]: '#efe3c8', [T.MORRO]: '#b8946a', [T.GRAMA]: '#8cc05c' };

export class Minimapa {
  constructor(tela) {
    this.g = tela.getContext('2d'); this.t = tela.width;
    const f = document.createElement('canvas'); f.width = W * E; f.height = H * E;
    const g = f.getContext('2d'); g.scale(E, E); g.translate(-X0, -Z0);
    g.fillStyle = '#3fa9b8'; g.fillRect(X0, Z0, W, H);
    for (const [t, x0, x1, z0, z1] of RETANGULOS) { g.fillStyle = COR[t]; g.fillRect(x0, z0, x1 - x0, Math.min(z1, t === T.AREIA ? 134 : t === T.MATO ? 134 : z1) - z0); }
    g.fillStyle = 'rgba(90,50,60,.34)';
    for (const c of caixas) if (c.topo > 2.5 && c.x1 - c.x0 > 2.5 && c.x1 - c.x0 < 30 && c.x0 > LIMITE.x0 - 6) g.fillRect(c.x0, c.z0, c.x1 - c.x0, c.z1 - c.z0);
    this.fundo = f;
  }
  desenha(j, yaw, alvo, pontos) {
    const g = this.g, t = this.t, z = t / 118; // 118 m de lado a lado
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7fae5c'; g.fillRect(0, 0, t, t);
    const cy = t * 0.6;
    g.translate(t / 2, cy); g.rotate(yaw - Math.PI); g.scale(z, z); g.translate(-j.x, -j.z);
    g.drawImage(this.fundo, X0, Z0, W, H);
    if (pontos) { g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pontos.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z)); g.stroke(); }
    const bola = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.45; g.strokeStyle = '#3a1038'; g.stroke(); };
    for (const l of Object.values(LOCAIS)) bola(l.x, l.z, 3, l.cor);
    // posição do alvo, presa na borda quando está longe
    if (alvo) {
      const dx = alvo.x - j.x, dz = alvo.z - j.z, a = yaw - Math.PI, rx = (dx * Math.cos(a) - dz * Math.sin(a)) * z, ry = (dx * Math.sin(a) + dz * Math.cos(a)) * z;
      g.setTransform(1, 0, 0, 1, 0, 0); const m = 12; let px = t / 2 + rx, py = cy + ry;
      const k = Math.min(1, rx ? (t / 2 - m) / Math.abs(rx) : 1, ry ? (ry < 0 ? cy - m : t - cy - m) / Math.abs(ry) : 1); px = t / 2 + rx * k; py = cy + ry * k;
      bola(px, py, 9, '#d8433b');
    }
    g.setTransform(1, 0, 0, 1, t / 2, cy); g.rotate(yaw - (j.yaw ?? yaw));
    g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath();
    g.fillStyle = '#fff6e0'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3a1038'; g.stroke();
  }
}
