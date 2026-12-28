// Mapa com cara de foto aérea: pré-desenhado uma vez; por quadro só gira e cola um recorte.
import { RETANGULOS, T, LOCAIS, MUNDO, BEIRA_MAR } from '../mundo/mapa.js';
import { caixas } from '../mundo/colisao.js';
import { sorteador } from '../nucleo/util.js';

const E = 2, X0 = MUNDO.x0, Z0 = MUNDO.z0, W = MUNDO.x1 - X0, H = MUNDO.z1 - Z0, FIM_AREIA = BEIRA_MAR, { sin, cos, abs, min } = Math;
const COR = { [T.MATO]: '#4b5f35', [T.ASFALTO]: '#54565a', [T.CALCADA]: '#a29d92', [T.LOTE]: '#8f8574', [T.TERRA]: '#94704c', [T.AREIA]: '#d8c594', [T.VIELA]: '#6d6c6b', [T.ESCADA]: '#8d857b', [T.CALCADAO]: '#c2b9a7', [T.MORRO]: '#6b6543', [T.GRAMA]: '#5f7d3c', [T.BECO]: '#7b7671', [T.DEGRAU]: '#837d76', [T.PARALELO]: '#77716a', [T.DECK]: '#8a6746' };
const D = (p) => new Path2D(p);
/** Desenhinho de cada lugar, numa caixa de 24. */
export const DESENHO = {
  casa: 'M4 12 12 5l8 7v8h-5v-5H9v5H4z', comida: 'M7 4v7a2 2 0 0 0 1 1.7V20h2v-7.3a2 2 0 0 0 1-1.7V4H9.8v5H8.7V4zM15 4c-1.6 1-2.2 3-2.2 5.5 0 1.8.8 2.7 1.7 3V20h2V4z', oficina: 'M20 7.5 16.8 10.7 13.3 7.2 16.5 4a5 5 0 0 0-6.3 6.5L4 16.7 7.3 20l6.2-6.2A5 5 0 0 0 20 7.5z', bar: 'M5 5h11v3h2.5a1.5 1.5 0 0 1 1.5 1.5V14a1.5 1.5 0 0 1-1.5 1.5H16V20H5zM16 10v3.5h2V10z',
  tesoura: 'M5 4l7 8 7-8 1 1-6.5 9a3 3 0 1 1-1.5 1.2L12 14l0 1.2a3 3 0 1 1-1.5-1.2L4 5z', roupa: 'M8 4 3 7.5 5 11l2-1v10h10V10l2 1 2-3.5L16 4a4 4 0 0 1-8 0z', escudo: 'M12 3 4.5 6v6c0 4.5 3.2 7.7 7.5 9 4.3-1.3 7.5-4.5 7.5-9V6z', cruz: 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z', coracao: 'M12 20C5 15 3.5 11.5 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 2.5-1.5 6-8.5 11z', bomba: 'M5 4h8v7h1.5a2 2 0 0 1 2 2v3.5a1 1 0 0 0 2 0V9L16 6.5 17 5.5l3.5 3.5v7.5a3 3 0 0 1-6 0V13H13v7H5zM7 6v4h4V6z', carro: 'M5 11l2-5h10l2 5 1.5 1v6h-3v-2h-11v2h-3v-6zM7 11h10l-1.2-3.2H8.2z', sacola: 'M5 8h14l1 12H4zM8 8a4 4 0 0 1 8 0h-2a2 2 0 0 0-4 0z', arvore: 'M12 3l6 8h-3l4 5h-6v4h-2v-4H5l4-5H6z', portao: 'M4 20V9l8-5 8 5v11h-2.5V11h-3v9h-2V11h-1v9h-2V11h-3v9z', fogo: 'M12 3c1 4 5 5.5 5 10.5A5 5 0 0 1 7 13.5C7 11 8.5 10 9 8c1.5 1 2 2 2 3.5C12.5 9.5 12.5 6 12 3z', estrela: 'm12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z', caveira: 'M12 3c-4.5 0-8 3-8 7.5 0 2.7 1.3 4.3 3 5.5V20h10v-4c1.7-1.2 3-2.8 3-5.5C20 6 16.5 3 12 3zM8.5 13.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm7 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
  conversa: 'M4 5.5A2 2 0 0 1 6 3.5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.5L7 20v-4.5H6a2 2 0 0 1-2-2z', raio: 'M13.5 2.5 5 13.5h5.5l-1.3 8L18 10h-5.7z', maleta: 'M9 4.5h6V7h5v12.5H4V7h5zM10.8 6.3V7h2.4v-.7z', nota: 'M9 4l10-1.5v12a3 3 0 1 1-2-2.8V6.4L11 7.3v8.9a3 3 0 1 1-2-2.8z',
  dinheiro: 'M12.9 3v1.7c2 .3 3.4 1.5 3.7 3.4h-2.5c-.2-.8-.9-1.3-2.1-1.3-1.3 0-2 .6-2 1.4 0 1 .9 1.3 2.9 1.8 2.5.6 4 1.5 4 3.7 0 2-1.5 3.3-4 3.6V19h-1.9v-1.7c-2.3-.3-3.8-1.6-4-3.7h2.6c.1 1 1 1.6 2.5 1.6 1.4 0 2.2-.5 2.2-1.4 0-1-.9-1.3-2.9-1.8-2.5-.6-4-1.5-4-3.6 0-1.9 1.3-3.2 3.6-3.6V3z',
  bici: 'M6 11.5a4 4 0 1 1-.1 0zm0 1.8a2.2 2.2 0 1 0 .1 0zM18 11.5a4 4 0 1 1-.1 0zm0 1.8a2.2 2.2 0 1 0 .1 0zM8.5 7.5h3V9h-.8l.6 1.3h4L14.5 7H17v1.5h-1.3l2.9 6.8-1.4.6-1.3-3.1-3 3.3H6v-1.5h5.7L9.2 9h-.7z', moto: 'M5.8 12.5a3.7 3.7 0 1 1-.1 0zm0 2a1.7 1.7 0 1 0 .1 0zM18.2 12.5a3.7 3.7 0 1 1-.1 0zm0 2a1.7 1.7 0 1 0 .1 0zM4 8.5h6l2.5 1.7h3L14 6.5h3.5V8h-1.3l2.3 5.3-1.6.7-.9-2-3.1 5H9.8c0-2.7-1.6-4.5-4.6-4.8L4 11z',
};
export const ICONE = Object.fromEntries(Object.entries(DESENHO).map(([k, v]) => [k, D(v)]));
export const QUAL = { casa: 'casa', padaria: 'comida', mirante: 'estrela', oficina: 'oficina', bar: 'bar', barbearia: 'tesoura', acai: 'comida', roupa: 'roupa', delegacia: 'escudo', saude: 'cruz', motel: 'coracao', posto: 'bomba', desmanche: 'caveira', carros: 'carro', condominio: 'portao', grife: 'roupa', shopping: 'sacola', lagoa: 'arvore', viaduto: 'fogo', cruzeiro: 'cruz', pier: 'estrela' };

export class Minimapa {
  constructor(tela) {
    this.g = tela.getContext('2d', { alpha: false }); this.w = tela.width; this.h = tela.height; this.marcas = [];
    const f = document.createElement('canvas'); f.width = W * E; f.height = H * E; const g = f.getContext('2d', { alpha: false }), r = sorteador(9); g.scale(E, E); g.translate(-X0, -Z0);
    g.fillStyle = '#2d6f7c'; g.fillRect(X0, Z0, W, H); for (const [t, x0, x1, z0, z1] of RETANGULOS) { g.fillStyle = COR[t] ?? COR[T.MATO]; g.fillRect(x0, z0, x1 - x0, min(z1, t === T.AREIA || t === T.MATO ? FIM_AREIA : z1) - z0); }
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(X0, FIM_AREIA - 1, W, 2.2); // espuma
    for (let k = 0; k < 5200; k++) { const x = X0 + r() * W, z = Z0 + r() * (FIM_AREIA - Z0); g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.06)'; const s = r.entre(0.6, 3.4); g.fillRect(x, z, s, s); }
    // telhados: sombra, telha/laje/zinco e a cumeeira
    const l = caixas.filter((c) => c.topo > 2.5 && !(c.base > 1) && c.x1 - c.x0 > 2.2 && c.z1 - c.z0 > 2.2 && c.x1 - c.x0 < 46); g.fillStyle = 'rgba(0,0,0,.42)'; for (const c of l) g.fillRect(c.x0 + 0.9, c.z0 + 1, c.x1 - c.x0, c.z1 - c.z0);
    for (const c of l) { const morro = c.z1 < -75, w = c.x1 - c.x0, d = c.z1 - c.z0; g.fillStyle = r.item(morro ? ['#a6694b', '#8f8a84', '#9b958d', '#b0704f', '#77828a', '#a89f94'] : ['#a55a3b', '#b0663f', '#9a948b', '#8a5038', '#a7a199', '#6d7a80']); g.fillRect(c.x0, c.z0, w, d); g.fillStyle = 'rgba(255,255,255,.13)'; w > d ? g.fillRect(c.x0, c.z0, w, d / 2) : g.fillRect(c.x0, c.z0, w / 2, d); if (r() < 0.3) { g.fillStyle = '#3f7fb5'; g.beginPath(); g.arc(c.x0 + w * r.entre(0.25, 0.75), c.z0 + d * r.entre(0.25, 0.75), 0.75, 0, 7); g.fill(); } }
    this.fundo = f;
  }
  /** alvo = objetivo; marcas = [{x, z, cor, icone, tam, longe}]: missões abertas e o que se mexe (polícia, encontro, corrida). */
  desenha(j, yaw, alvo, pontos, noite = 0, rapido = 0) {
    const g = this.g, w = this.w, h = this.h, z = w / (150 + min(90, rapido * 5)), cx = w / 2, cy = h * 0.62, a = yaw - Math.PI, ca = cos(a), sa = sin(a); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2d6f7c'; g.fillRect(0, 0, w, h);
    g.translate(cx, cy); g.rotate(a); g.scale(z, z); g.translate(-j.x, -j.z); g.drawImage(this.fundo, X0, Z0, W, H);
    if (noite > 0.05) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(8,12,34,${0.55 * noite})`; g.fillRect(0, 0, w, h); g.translate(cx, cy); g.rotate(a); g.scale(z, z); g.translate(-j.x, -j.z); }
    if (pontos) { g.lineJoin = g.lineCap = 'round'; for (const [c, t] of [['rgba(0,0,0,.5)', 6.5], ['#ffcf3a', 4]]) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); pontos.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z)); g.stroke(); } }
    const marca = (p, cor, icone, tam, preso) => {
      const dx = (p.x - j.x) * z, dz = (p.z - j.z) * z; let x = dx * ca - dz * sa, y = dx * sa + dz * ca; const m = tam + 3, k = min(1, x ? (cx - m) / abs(x) : 1, y ? (y < 0 ? cy - m : h - cy - m) / abs(y) : 1); if (k < 1 && !preso) return; x = cx + x * k; y = cy + y * k; g.setTransform(1, 0, 0, 1, x, y);
      if (k < 1) { const t = Math.atan2(y - cy, x - cx); g.save(); g.rotate(t); g.fillStyle = cor; g.beginPath(); g.moveTo(tam + 6, 0); g.lineTo(tam - 3, -6); g.lineTo(tam - 3, 6); g.fill(); g.restore(); }
      g.beginPath(); g.arc(0, 0, tam, 0, 7); g.fillStyle = cor; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(10,11,14,.85)'; g.stroke(); if (icone) { const e = (tam * 1.42) / 24; g.scale(e, e); g.translate(-12, -12); g.fillStyle = '#fff'; g.fill(ICONE[icone]); }
    };
    for (const id in LOCAIS) { const l = LOCAIS[id]; marca(l, l.cor, QUAL[id], 10); } for (const m of this.marcas) marca(m, m.cor, m.icone, m.tam ?? 8, m.longe); if (alvo) marca(alvo, '#e0483f', 'estrela', 12, true);
    g.setTransform(1, 0, 0, 1, cx, cy); g.rotate(yaw - (j.yaw ?? yaw)); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#101216'; g.stroke();
  }
}
