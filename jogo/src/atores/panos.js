// Rosto, cabelo, pele e roupa: cada camada é pintada num canvas quando alguém precisa dela.
//   pano:  R = claridade (128 = neutro), G = quanto entra a cor 2, B = quanto entra a cor 3
//   rosto: RGB = pinta por cima da pele (128 = neutro), A = tinta que cobre (olho, sobrancelha, barba)
// Tronco ocupa o alto do quadro (frente no meio); a faixa de baixo é da manga, com o ombro à esquerda.
import * as THREE from 'three';
import { sorteador } from '../nucleo/util.js';

const N = 256, { PI, sin, cos, abs, max, min } = Math;
const tela = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); };
const cinza = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

// ---------------------------------------------------------------- pincéis
/** Traço macio: várias passadas, da larga à fina. */
function risco(g, pts, larg, cor, vezes = 4) {
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = cor;
  for (let k = 0; k < vezes; k++) { g.lineWidth = larg * (1 - k / (vezes + 0.6)); g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); }
}
function mancha(g, x, y, rx, ry, cor, miolo = 0) { // cor: 'r,g,b' e força
  const [c, a] = cor; g.save(); g.translate(x, y); g.scale(rx, ry); const f = g.createRadialGradient(0, 0, miolo, 0, 0, 1); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(0.55, `rgba(${c},${a * 0.45})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
}
function granulado(g, forca, s = 5, lado = 1) { const r = sorteador(s), d = g.getImageData(0, 0, N, N), p = d.data; for (let y = 0; y < N; y += lado) for (let x = 0; x < N; x += lado) { const v = (r() - 0.5) * forca; for (let a = 0; a < lado; a++) for (let b = 0; b < lado; b++) { const i = ((y + a) * N + x + b) * 4; p[i] += v; p[i + 1] += v; p[i + 2] += v; } } g.putImageData(d, 0, 0); }
const texto = (g, t, x, y, px, cor, larg = 90, fonte = '"Lilita One"') => { g.fillStyle = cor; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${px}px ${fonte}, sans-serif`; g.fillText(t, x, y, larg); };

// ---------------------------------------------------------------- rosto
const X = (x) => (x / 0.19 + 0.5) * N, Y = (y) => (1 - (y - 1.535) / 0.19) * N, S = N / 0.19;
/** o: { fem, idade 0..1, sobrancelha, olho, barba, batom, sorriso } ; alt = olho fechado e boca aberta. */
function pintaRosto(g, m, o, alt) {
  const r = sorteador(o.semente ?? 3), pelo = o.pelo ?? '26,18,16', velho = o.idade ?? 0, f = o.fem ? 1 : 0;
  g.fillStyle = cinza(128); g.fillRect(0, 0, N, N); m.fillStyle = '#000'; m.fillRect(0, 0, N, N);
  const P = (c, a) => [c, a], sombra = '78,62,64', luz = '176,166,158';
  // volumes da pele
  mancha(g, X(0), Y(1.712), 60, 26, P(luz, 0.25)); mancha(g, X(0), Y(1.565), 34, 18, P(luz, 0.2));
  for (const s of [1, -1]) {
    mancha(g, X(s * 0.033), Y(1.6675), 34, 21, P(sombra, 0.42)); mancha(g, X(s * 0.02), Y(1.671), 13, 15, P(sombra, 0.3));
    mancha(g, X(s * 0.046), Y(1.635), 30, 20, P('168,112,104', 0.34 + f * 0.2)); mancha(g, X(s * 0.041), Y(1.6445), 22, 11, P(luz, 0.3));
    mancha(g, X(s * 0.07), Y(1.61), 26, 60, P(sombra, 0.5)); mancha(g, X(s * 0.0165), Y(1.645), 8, 26, P(sombra, 0.32)); mancha(g, X(s * 0.0165), Y(1.6255), 7, 9, P(sombra, 0.34));
    risco(g, [[X(s * 0.0175), Y(1.625)], [X(s * 0.028), Y(1.612)], [X(s * 0.031), Y(1.594)]], 4 + velho * 2, `rgba(${sombra},${0.08 + velho * 0.17})`);
    if (velho > 0.3) { risco(g, [[X(s * 0.02), Y(1.6525)], [X(s * 0.033), Y(1.648)], [X(s * 0.047), Y(1.6535)]], 4, `rgba(${sombra},${velho * 0.24})`); for (let k = 0; k < 3; k++) risco(g, [[X(s * 0.049), Y(1.664 - k * 0.003)], [X(s * 0.061), Y(1.669 - k * 0.006)]], 1.6, `rgba(${sombra},${velho * 0.3})`, 2); }
  }
  if (velho > 0.4) for (let k = 0; k < 3; k++) risco(g, [[X(-0.035), Y(1.7 + k * 0.008)], [X(0), Y(1.703 + k * 0.009)], [X(0.035), Y(1.7 + k * 0.008)]], 2.6, `rgba(${sombra},${velho * 0.17})`);
  risco(g, [[X(0), Y(1.676)], [X(0), Y(1.638)]], 9, `rgba(${luz},.1)`); mancha(g, X(0), Y(1.6335), 10, 8, P('190,176,166', 0.45)); mancha(g, X(0), Y(1.6165), 17, 7, P(sombra, 0.5)); mancha(g, X(0), Y(1.6085), 5, 8, P(sombra, 0.2)); mancha(g, X(0), Y(1.5795), 24, 8, P(sombra, 0.45));
  granulado(g, 9, 7, 2);
  const cobre = (faz) => { faz(g, false); faz(m, true); }, br = (mask, cor) => (mask ? '#fff' : cor);
  // olhos
  for (const s of [1, -1]) {
    const e = (x) => X(s * x), abre = 1 + 0.12 * f, contorno = (c, baixo = 1) => { c.beginPath(); c.moveTo(e(0.0178), Y(1.6605)); c.bezierCurveTo(e(0.0225), Y(1.6675 * 1 + 0.0004 * f), e(0.035), Y(1.6625 + 0.0078 * abre), e(0.0472), Y(1.6632)); c.bezierCurveTo(e(0.041), Y(1.6625 - 0.0068 * baixo), e(0.027), Y(1.6625 - 0.0072 * baixo), e(0.0178), Y(1.6605)); c.closePath(); };
    if (!alt) {
      cobre((c, k) => { contorno(c); c.fillStyle = br(k, '#e9e0d6'); c.fill(); c.save(); contorno(c); c.clip(); c.fillStyle = br(k, o.olho ?? '#3b2416'); c.beginPath(); c.arc(e(0.0325), Y(1.6628), 0.0061 * S, 0, 7); c.fill(); if (!k) { c.fillStyle = 'rgba(120,76,40,.55)'; c.beginPath(); c.arc(e(0.0325), Y(1.6612), 0.0036 * S, 0, 7); c.fill(); c.fillStyle = '#0c0808'; c.beginPath(); c.arc(e(0.0325), Y(1.6628), 0.0028 * S, 0, 7); c.fill(); const t = c.createLinearGradient(0, Y(1.67), 0, Y(1.657)); t.addColorStop(0, 'rgba(30,18,18,.75)'); t.addColorStop(0.5, 'rgba(30,18,18,.12)'); t.addColorStop(1, 'rgba(60,30,30,.18)'); c.fillStyle = t; c.fillRect(0, 0, N, N); c.fillStyle = '#fff'; c.beginPath(); c.arc(e(0.0325) - 2.6, Y(1.6652), 1.5, 0, 7); c.fill(); } c.restore(); });
      cobre((c, k) => { c.strokeStyle = br(k, 'rgba(18,10,10,1)'); c.lineCap = 'round'; c.lineWidth = 2.2 + f * 1.1; c.beginPath(); c.moveTo(e(0.0178), Y(1.6606)); c.bezierCurveTo(e(0.0225), Y(1.668), e(0.035), Y(1.6628 + 0.0078 * abre), e(0.0478), Y(1.6633)); if (f) c.lineTo(e(0.0512), Y(1.6662)); c.stroke(); });
      risco(g, [[e(0.019), Y(1.6675)], [e(0.032), Y(1.6755)], [e(0.0495), Y(1.6665)]], 3, 'rgba(66,46,46,.3)', 3); risco(g, [[e(0.022), Y(1.657)], [e(0.033), Y(1.6535)], [e(0.046), Y(1.6605)]], 2, 'rgba(70,48,48,.3)', 2);
      if (f && o.batom) mancha(g, e(0.034), Y(1.671), 20, 8, ['110,70,92', 0.5]);
    } else { mancha(g, e(0.0325), Y(1.6635), 21, 11, ['150,138,132', 0.6]); cobre((c, k) => { c.strokeStyle = br(k, 'rgba(24,14,14,1)'); c.lineWidth = 2.4 + f; c.lineCap = 'round'; c.beginPath(); c.moveTo(e(0.0185), Y(1.6595)); c.quadraticCurveTo(e(0.033), Y(1.6535), e(0.0478), Y(1.6615)); c.stroke(); }); }
    // sobrancelha, fio a fio
    const q = o.fina ?? f; for (let k = 0; k < 46; k++) { const t = k / 45, x = 0.0135 + t * 0.0365, y = 1.6785 + (0.0066 + q * 0.0016) * sin(min(1, t * 1.25) * 1.75) - 0.0045 * max(0, t - 0.72) * 3, w = (1 - q * 0.5) * 0.0082 * (0.55 + 0.45 * sin(min(1, t * 1.5 + 0.2) * 1.6)) * (1 - 0.75 * max(0, t - 0.6)); cobre((c, z) => { c.strokeStyle = z ? 'rgba(255,255,255,.62)' : `rgb(${pelo})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(e(x), Y(y - w * 0.5 + (r() - 0.5) * 0.0004)); c.lineTo(e(x + 0.0042), Y(y + w * 0.5)); c.stroke(); }); }
  }
  // nariz e boca
  cobre((c, k) => { for (const s of [1, -1]) { c.fillStyle = k ? 'rgba(255,255,255,.8)' : '#1c0e0d'; c.beginPath(); c.ellipse(X(s * 0.0077), Y(1.6207), 0.0041 * S, 0.0017 * S, -s * 0.35, 0, 7); c.fill(); } });
  const sr = (o.sorriso ?? 0.4) * 0.0022, cor = o.batom ?? (f ? '158,78,80' : '122,72,70'), forca = o.batom ? 0.88 : 0.8, ab = alt ? 0.0062 : 0;
  g.fillStyle = `rgba(${cor},${forca})`; g.beginPath(); g.moveTo(X(-0.0245), Y(1.5952 + sr)); g.quadraticCurveTo(X(-0.012), Y(1.602 + ab * 0.35), X(-0.006), Y(1.6034 + ab * 0.35)); g.quadraticCurveTo(X(0), Y(1.6005 + ab * 0.35), X(0.006), Y(1.6034 + ab * 0.35)); g.quadraticCurveTo(X(0.012), Y(1.602 + ab * 0.35), X(0.0245), Y(1.5952 + sr)); g.quadraticCurveTo(X(0.013), Y(1.5838 - ab), X(0), Y(1.5832 - ab)); g.quadraticCurveTo(X(-0.013), Y(1.5838 - ab), X(-0.0245), Y(1.5952 + sr)); g.fill();
  mancha(g, X(0), Y(1.5885 - ab), 15, 4.5, ['214,170,162', 0.42]);
  if (alt) cobre((c, k) => { c.save(); c.beginPath(); c.ellipse(X(0), Y(1.594), 0.0172 * S, 0.0078 * S, 0, 0, 7); c.clip(); c.fillStyle = br(k, '#2c0d0f'); c.fillRect(0, 0, N, N); c.fillStyle = br(k, '#efe7da'); c.fillRect(X(-0.014), Y(1.6025), 0.028 * S, 0.0045 * S); if (!k) { c.fillStyle = '#8a3a3c'; c.beginPath(); c.ellipse(X(0), Y(1.5868), 0.0105 * S, 0.0034 * S, 0, 0, 7); c.fill(); } c.restore(); });
  else cobre((c, k) => { c.strokeStyle = k ? 'rgba(255,255,255,.75)' : '#2a1212'; c.lineWidth = 1.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(-0.0238), Y(1.5956 + sr)); c.quadraticCurveTo(X(-0.008), Y(1.5945 - sr * 0.6), X(0), Y(1.5958 - sr * 0.5)); c.quadraticCurveTo(X(0.008), Y(1.5945 - sr * 0.6), X(0.0238), Y(1.5956 + sr)); c.stroke(); });
  // barba: fios curtos onde ela cresce
  const fio = (x, y, a, dx = 0, l = 4) => cobre((c, k) => { c.strokeStyle = k ? `rgba(255,255,255,${a})` : `rgb(${o.corBarba ?? pelo})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x) + dx, Y(y) + l); c.stroke(); });
  const b = o.barba, naBoca = (x, y) => (x / 0.027) ** 2 + ((y - 1.5925) / 0.0115) ** 2 < 1;
  if (b === 'cheia' || b === 'rala') for (let k = 0; k < (b === 'cheia' ? 2600 : 900); k++) { const a = (r() * 2 - 1) * 1.5, t = r(), x = sin(a) * (0.078 - 0.012 * t), alto = 1.604 + 0.05 * max(0, abs(x) - 0.036) / 0.036, y = 1.538 + (alto - 1.538) * t ** 0.8; if (abs(x) < 0.03 && y > 1.576 && !(abs(abs(x) - 0.026) < 0.006) && !(y < 1.582)) continue; if (naBoca(x, y)) continue; fio(x, y, b === 'cheia' ? 0.5 : 0.16, (r() - 0.5) * 2); }
  if (b === 'cavanhaque' || b === 'cheia') for (let k = 0; k < 520; k++) { const x = (r() * 2 - 1) * 0.0245, y = 1.543 + r() * 0.04; if (naBoca(x, y) || (x / 0.026) ** 2 + ((y - 1.56) / 0.027) ** 2 > 1) continue; fio(x, y, 0.55, x * 40); }
  if (b === 'cavanhaque') for (const s of [1, -1]) for (let k = 0; k < 90; k++) { const t = r(); fio(s * (0.0255 + r() * 0.004), 1.606 - t * 0.04, 0.45, s); }
  if (b === 'bigode' || b === 'cheia' || b === 'cavanhaque' || b === 'bigodinho') { const g1 = b === 'bigodinho' ? 0.0028 : 0.0072; for (let k = 0; k < (b === 'bigodinho' ? 170 : 420); k++) { const x = (r() * 2 - 1) * 0.0265, y = 1.6055 + r() * g1 - abs(x) * 0.16; if (abs(x) < 0.0022 && b !== 'cheia') continue; fio(x, y, b === 'bigodinho' ? 0.42 : 0.6, x * 90, 3.4); } }
}

// ---------------------------------------------------------------- couro cabeludo (u = volta da cabeça, v = altura)
const linha = [[0, 44], [28, 43], [48, 38], [62, 25], [76, 9], [88, 5], [104, -2], [128, -20], [180, -27]];
const bordaDoCabelo = (g) => { for (let k = 1; k < linha.length; k++) if (g <= linha[k][0]) return linha[k - 1][1] + ((linha[k][1] - linha[k - 1][1]) * (g - linha[k - 1][0])) / (linha[k][0] - linha[k - 1][0]); return -27; };
function pintaCouro(g, jeito) {
  const d = g.createImageData(N, N), r = sorteador(9), p = d.data, passo = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const G = abs((x + 0.5) / N - 0.5) * 360, lat = (1 - (y + 0.5) / N) * 180 - 90, b = bordaDoCabelo(G), n = r(); let v = 0;
    const dentro = passo(b - 1.6, b + 1.2, lat);
    if (jeito === 'cheio') v = dentro; else if (jeito === 'raspado') v = dentro * (0.42 + n * 0.16); else if (jeito === 'careca') v = dentro * (0.1 + n * 0.09);
    else if (jeito === 'degrade' || jeito === 'risquinho') { v = dentro * (0.1 + 0.9 * passo(b < 20 ? 4 : b, 34, lat)) * (0.8 + n * 0.3); if (G < 60) v = dentro; if (jeito === 'risquinho') for (const k of [0, 7]) if (G > 62 && G < 118 && abs(lat - (20 + k + (G - 90) * 0.12)) < 1.5) v = 0; }
    else if (jeito === 'trancas') v = dentro * (abs(sin(sin((G / 180) * PI) * cos((lat / 180) * PI) * 15.5)) > 0.24 ? 1 : 0.25);
    const i = (y * N + x) * 4; p[i] = min(255, v * 255); p[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
}
function pintaFios(g, jeito) {
  const r = sorteador(jeito.length * 7); g.fillStyle = cinza(jeito === 'crespo' ? 86 : 108); g.fillRect(0, 0, N, N);
  const emenda = (x, y, f) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) if (x + a > -30 && x + a < N + 30 && y + b > -30 && y + b < N + 30) f(x + a, y + b); };
  if (jeito === 'crespo') for (let k = 0; k < 2300; k++) { const c = 60 + r() * 130, R = 2.5 + r() * 4.5; emenda(r() * N, r() * N, (x, y) => { g.strokeStyle = cinza(c | 0, 0.55); g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, R, r() * 6, r() * 6 + 3.6); g.stroke(); }); }
  else if (jeito === 'cachos') for (let k = 0; k < 420; k++) { const c = 66 + r() * 130, R = 6 + r() * 9; emenda(r() * N, r() * N, (x, y) => { for (let q = 0; q < 3; q++) { g.strokeStyle = cinza((c - q * 14) | 0, 0.6); g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, max(1, R - q * 2.6), 0.4, 4.4); g.stroke(); } }); }
  else for (let k = 0; k < 900; k++) { const c = 66 + r() * 120, x0 = r() * N, y0 = r() * N, l = 60 + r() * 120; emenda(x0, y0, (x, y) => { g.strokeStyle = cinza(c | 0, 0.35); g.lineWidth = 1 + r() * 1.6; g.beginPath(); g.moveTo(x, y - l / 2); g.quadraticCurveTo(x + (r() - 0.5) * 10, y, x + (r() - 0.5) * 6, y + l / 2); g.stroke(); }); }
}

// ---------------------------------------------------------------- pano
const TX0 = 0, TY = (y) => (1 - (0.25 + (0.75 * (y - 0.83)) / 0.66)) * N, TU = (u) => u * N; // tronco: altura em metros, volta 0..1
const MS = (s) => (s / 0.55) * N, MA = (a) => (1 - (0.005 + 0.24 * a)) * N; // manga: metros desde o ombro, volta 0..1
const CY = (y) => (1 - y / 1.06) * N; // calça: altura em metros
function dobras(L, solta = 1, s = 1) {
  const r = sorteador(s * 13 + 1); L.fillStyle = cinza(128); L.fillRect(0, 0, N, N);
  const par = (pts, w, f) => { risco(L, pts, w, cinza(40, 0.05 * f)); risco(L, pts.map(([x, y]) => [x + w * 0.45, y - w * 0.4]), w * 0.8, cinza(236, 0.035 * f)); };
  for (const c of [0.25, 0.75]) for (const q of [-1, 1]) for (let k = 0; k < 4; k++) par([[TU(c + q * 0.03), TY(1.335 - k * 0.02)], [TU(c + q * 0.1), TY(1.3 - k * 0.045)], [TU(c + q * (0.17 + r() * 0.05)), TY(1.3 - k * 0.06 + r() * 0.03)]], 9, solta); // saindo do sovaco
  for (let k = 0; k < 17; k++) { const x = r() * N, y = 1.13 - r() * 0.2; par([[x, TY(y)], [x + (r() - 0.5) * 46, TY(y - 0.03)], [x + (r() - 0.5) * 90, TY(y - 0.05 - r() * 0.07)]], 10 + r() * 7, solta * 0.9); }
  for (let k = 0; k < 14; k++) { const x = r() * N; par([[x, TY(0.98)], [x + (r() - 0.5) * 16, TY(0.9)], [x + (r() - 0.5) * 20, TY(0.835)]], 10, solta * 0.8); }
  mancha(L, TU(0.5), TY(1.17), 40, 26, ['70,70,70', 0.25]); mancha(L, TU(0), TY(1.2), 14, 60, ['60,60,60', 0.3]); mancha(L, TU(1), TY(1.2), 14, 60, ['60,60,60', 0.3]);
  for (let k = 0; k < 15; k++) { const x = 20 + r() * 230, y = MA(r()); par([[x, y], [x + 8 + r() * 14, y - 10], [x + (r() - 0.5) * 30, y - 24]], 8, solta); } // manga
  granulado(L, 7, s); return L;
}
const gola = (L, G, cor2 = true, y = 1.448) => { for (let k = 0; k <= 32; k++) { const u = k / 32, h = y + 0.012 - 0.028 * (0.5 - 0.5 * cos(u * PI * 2)) + 0.006; L.fillStyle = cinza(100, 0.5); L.fillRect(TU(u) - 5, TY(h - 0.003), 10, 2); if (cor2) { G.fillStyle = '#fff'; G.fillRect(TU(u) - 5, TY(h + 0.05), 10, TY(h) - TY(h + 0.05)); } } };
const costura = (L, y, v = 74) => { L.fillStyle = cinza(v, 0.45); L.fillRect(0, y, N, 1.6); L.fillStyle = cinza(190, 0.25); L.fillRect(0, y + 2, N, 1.2); };
const barras = (L) => { costura(L, TY(0.853)); L.fillStyle = cinza(70, 0.4); L.fillRect(MS(0.146), MA(1), 1.8, N * 0.25); };
const botoes = (L, G, de, ate, n) => { L.fillStyle = cinza(62, 0.5); L.fillRect(TU(0.5) - 5, TY(de), 1.6, TY(ate) - TY(de)); L.fillStyle = cinza(170, 0.35); L.fillRect(TU(0.5) - 3.2, TY(de), 1.2, TY(ate) - TY(de)); for (let k = 0; k < n; k++) { const y = TY(de + ((ate - de) * (k + 0.5)) / n); G.fillStyle = '#fff'; G.beginPath(); G.arc(TU(0.5), y, 2.3, 0, 7); G.fill(); L.strokeStyle = cinza(60, 0.6); L.lineWidth = 1; L.beginPath(); L.arc(TU(0.5), y, 2.6, 0, 7); L.stroke(); } };
const bolso = (L, u, y, w = 22, h = 22) => { L.strokeStyle = cinza(66, 0.55); L.lineWidth = 1.6; L.strokeRect(TU(u) - w / 2, TY(y), w, h); L.fillStyle = cinza(170, 0.14); L.fillRect(TU(u) - w / 2, TY(y), w, 5); };
/** Colarinho dobrado, cor 2 no pano e sombra embaixo. */
const colarinho = (L, G) => { G.fillStyle = '#fff'; G.fillRect(0, 0, N, TY(1.452)); for (const s of [-1, 1]) { G.beginPath(); G.moveTo(TU(0.5), TY(1.448)); G.lineTo(TU(0.5 + s * 0.045), TY(1.375)); G.lineTo(TU(0.5 + s * 0.13), TY(1.43)); G.lineTo(TU(0.5 + s * 0.2), TY(1.47)); G.lineTo(TU(0.5), TY(1.49)); G.fill(); risco(L, [[TU(0.5 + s * 0.012), TY(1.43)], [TU(0.5 + s * 0.046), TY(1.371)], [TU(0.5 + s * 0.14), TY(1.424)]], 4, cinza(50, 0.12)); } };
/** Peito e costas de pele, para regata e sem camisa. */
function musculos(L, f = 1) {
  L.fillStyle = cinza(128); L.fillRect(0, 0, N, N * 0.75);
  for (const s of [-1, 1]) { risco(L, [[TU(0.5 + s * 0.02), TY(1.262)], [TU(0.5 + s * 0.09), TY(1.247)], [TU(0.5 + s * 0.155), TY(1.3)]], 9, cinza(50, 0.1 * f)); mancha(L, TU(0.5 + s * 0.075), TY(1.31), 24, 18, ['172,166,160', 0.3 * f]); risco(L, [[TU(0.5 + s * 0.055), TY(1.2)], [TU(0.5 + s * 0.06), TY(0.95)]], 9, cinza(60, 0.05 * f)); mancha(L, TU(0.5 + s * 0.083), TY(1.285), 3.4, 3.4, ['70,38,34', 0.8]); for (const y of [1.175, 1.115, 1.055]) risco(L, [[TU(0.5 + s * 0.006), TY(y)], [TU(0.5 + s * 0.05), TY(y + 0.004)]], 6, cinza(56, 0.06 * f)); for (const c of [0, 1]) mancha(L, TU(abs(c - 0.085)), TY(1.32), 18, 30, ['166,160,156', 0.22 * f]); }
  risco(L, [[TU(0.5), TY(1.36)], [TU(0.5), TY(0.95)]], 6, cinza(56, 0.08 * f)); mancha(L, TU(0.5), TY(1.035), 3, 4.6, ['40,24,22', 0.8]); for (const c of [0, 1]) risco(L, [[TU(c), TY(1.42)], [TU(c), TY(0.95)]], 9, cinza(56, 0.11 * f)); granulado(L, 6, 3, 2);
}
const ombreira = (B) => { B.fillStyle = '#fff'; B.fillRect(0, 0, N, N * 0.75); }; // tudo pele; depois o pano apaga
function regata(L, G, B, { alca = 0.045, decote = 1.33, cava = 1.3 } = {}) {
  const T = document.createElement('canvas'); T.width = T.height = N; const t = T.getContext('2d'); dobras(t, 0.7, 4); musculos(L); ombreira(B);
  const forma = (c) => { c.beginPath(); c.moveTo(0, TY(0.8)); c.lineTo(N, TY(0.8)); for (const [u, y] of [[1, 1.4], [1 - 0.05, 1.42], [0.93, 1.49], [0.93 - alca * 1.2, 1.49], [0.8, cava + 0.03], [0.75, cava - 0.01], [0.7, cava + 0.01], [0.5 + 0.075 + alca, 1.49], [0.5 + 0.075, 1.49], [0.5 + 0.055, decote + 0.03], [0.5, decote], [0.5 - 0.055, decote + 0.03], [0.5 - 0.075, 1.49], [0.5 - 0.075 - alca, 1.49], [0.3, cava + 0.01], [0.25, cava - 0.01], [0.2, cava + 0.03], [0.07 + alca * 1.2, 1.49], [0.07, 1.49], [0.05, 1.42], [0, 1.4]]) c.lineTo(TU(u), TY(y)); c.closePath(); };
  L.save(); forma(L); L.clip(); L.drawImage(T, 0, 0); L.restore(); B.fillStyle = '#000'; forma(B); B.fill(); L.strokeStyle = cinza(60, 0.5); L.lineWidth = 2; forma(L); L.stroke(); G.strokeStyle = '#fff'; G.lineWidth = 4; forma(G); G.stroke();
}
function flores(G, B, n, s, cor3 = true, y0 = 0, y1 = N) { const r = sorteador(s); for (let k = 0; k < n; k++) { const x = r() * N, y = y0 + r() * (y1 - y0), R = 7 + r() * 6, a0 = r() * 6; for (const dx of [-N, 0, N]) { if (cor3) { B.fillStyle = '#fff'; for (let q = 0; q < 3; q++) { const a = a0 + q * 2.2; B.beginPath(); B.ellipse(x + dx + cos(a) * R * 1.3, y + sin(a) * R * 1.3, R * 0.9, R * 0.32, a, 0, 7); B.fill(); } } G.fillStyle = '#fff'; for (let q = 0; q < 5; q++) { const a = a0 + (q / 5) * 2 * PI; G.beginPath(); G.ellipse(x + dx + cos(a) * R * 0.5, y + sin(a) * R * 0.5, R * 0.56, R * 0.4, a, 0, 7); G.fill(); B.fillStyle = '#000'; B.beginPath(); B.ellipse(x + dx + cos(a) * R * 0.5, y + sin(a) * R * 0.5, R * 0.56, R * 0.4, a, 0, 7); B.fill(); } } } }
function perna(L, s = 1, f = 1) {
  const r = sorteador(s * 17); L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); const par = (pts, w, k) => { risco(L, pts, w, cinza(40, 0.055 * k * f)); risco(L, pts.map(([x, y]) => [x + 2, y - w * 0.5]), w * 0.7, cinza(236, 0.035 * k * f)); };
  for (let k = 0; k < 9; k++) { const y = 0.86 - k * 0.012 - r() * 0.05, q = r() < 0.5 ? 1 : -1; par([[TU(0.5 - q * 0.02), CY(y + 0.02)], [TU(0.5 + q * 0.12), CY(y)], [TU(0.5 + q * 0.26), CY(y + 0.03)]], 8, 1); }
  for (let k = 0; k < 9; k++) { const c = k % 2 ? 0 : 1, y = 0.54 - r() * 0.1; par([[TU(c), CY(y)], [TU(abs(c - 0.14)), CY(y + 0.012)], [TU(abs(c - 0.27)), CY(y + 0.03)]], 8, 1.1); } // atrás do joelho
  for (let k = 0; k < 13; k++) { const x = r() * N, y = 0.09 + r() * 0.13; par([[x - 26, CY(y)], [x, CY(y - 0.012)], [x + 26, CY(y + 0.004)]], 8, 1.2); }
  for (const c of [0.25, 0.75]) mancha(L, TU(c), CY(0.5), 14, 130, ['70,70,70', 0.22]); granulado(L, 7, s);
}
const cos_ = (L, y = 1.0) => { L.fillStyle = cinza(74, 0.5); L.fillRect(0, CY(y), N, 1.8); };
function braguilha(L, G, cor2) { cos_(L, 1.004); L.strokeStyle = cinza(60, 0.6); L.lineWidth = 1.6; L.beginPath(); L.moveTo(TU(0.5), CY(1.0)); L.lineTo(TU(0.5), CY(0.885)); L.stroke(); for (const s of [-1, 1]) { L.beginPath(); L.moveTo(TU(0.5 + s * 0.12), CY(1.0)); L.quadraticCurveTo(TU(0.5 + s * 0.135), CY(0.96), TU(0.5 + s * 0.23), CY(0.95)); L.stroke(); if (cor2) { G.strokeStyle = 'rgba(255,255,255,.7)'; G.lineWidth = 1; G.setLineDash([3, 2]); G.beginPath(); G.moveTo(TU(0.5 + s * 0.112), CY(0.998)); G.quadraticCurveTo(TU(0.5 + s * 0.13), CY(0.952), TU(0.5 + s * 0.23), CY(0.942)); G.stroke(); G.setLineDash([]); } for (const c of [0, 1]) { L.strokeRect(TU(abs(c - 0.085)) - 12, CY(0.975), 24, 17); } } }

const PANOS = {
  liso(L) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); granulado(L, 5, 2); },
  pele(L) { // braços em cima da metade de baixo, pernas na de cima
    L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); const V = (v) => (1 - v) * N; mancha(L, TU(0.5), V(0.13), 26, 26, ['168,162,158', 0.28]); mancha(L, TU(0.5), V(0.24), 40, 5, ['80,66,64', 0.3]); mancha(L, TU(0), V(0.24), 24, 7, ['80,60,58', 0.4]); mancha(L, TU(1), V(0.24), 24, 7, ['80,60,58', 0.4]);
    for (let k = 0; k < 4; k++) risco(L, [[TU(0.42 + k * 0.05), V(0.3)], [TU(0.45 + k * 0.03), V(0.38)], [TU(0.44 + k * 0.04), V(0.46)]], 3, 'rgba(96,84,96,.06)'); mancha(L, TU(0.5), V(0.765), 30, 10, ['84,68,66', 0.32]); mancha(L, TU(0.5), V(0.75), 14, 7, ['168,160,156', 0.3]); mancha(L, TU(0.5), V(0.87), 9, 34, ['164,158,152', 0.25]); granulado(L, 7, 11, 2);
  },
  // camisas -----------------------------------------------------------------
  lisa(L, G) { dobras(L); gola(L, G, false); barras(L); },
  frase(L, G, B, a) { PANOS.lisa(L, G); (a ?? 'MARÉ').split('/').forEach((t, i, l) => texto(G, t, TU(0.5), TY(1.28) + (i - (l.length - 1) / 2) * 21, l.length > 1 ? 20 : 27, '#fff', 74)); },
  time(L, G, B, a = '10') { dobras(L, 0.85, 3); G.fillStyle = '#fff'; G.fillRect(0, TY(1.27), N, 26); gola(L, G); G.fillRect(MS(0.13), MA(1), 9, N * 0.25); B.fillStyle = '#fff'; G.fillStyle = '#000'; for (const x of [0, N]) { texto(G, a, x, TY(1.215), 46, '#000', 60); } texto(G, 'UNIÃO', TU(0.5), TY(1.247), 17, '#000', 56); G.fillStyle = '#fff'; G.beginPath(); G.arc(TU(0.585), TY(1.335), 6, 0, 7); G.fill(); barras(L); },
  listrada(L, G) { dobras(L); G.fillStyle = '#fff'; for (let y = 0.86; y < 1.42; y += 0.075) G.fillRect(0, TY(y + 0.034), N, TY(y) - TY(y + 0.034)); for (let s = 0.02; s < 0.55; s += 0.075) G.fillRect(MS(s), MA(1), MS(0.034), N * 0.25); gola(L, G, false); barras(L); },
  florida(L, G, B) { dobras(L); flores(G, B, 34, 8); gola(L, G, false); botoes(L, G, 1.42, 0.85, 6); colarinho(L, G); barras(L); },
  botao(L, G) { dobras(L, 0.9); botoes(L, G, 1.42, 0.85, 7); colarinho(L, G); bolso(L, 0.6, 1.33); barras(L); },
  polo(L, G) { dobras(L, 0.8); botoes(L, G, 1.43, 1.31, 2); colarinho(L, G); G.fillStyle = '#fff'; G.fillRect(MS(0.14), MA(1), 6, N * 0.25); barras(L); },
  moletom(L, G) { dobras(L, 1.35); gola(L, G, false, 1.45); L.strokeStyle = cinza(56, 0.6); L.lineWidth = 2.2; L.beginPath(); L.moveTo(TU(0.38), TY(0.95)); L.lineTo(TU(0.41), TY(1.07)); L.lineTo(TU(0.59), TY(1.07)); L.lineTo(TU(0.62), TY(0.95)); L.closePath(); L.stroke(); for (const s of [-1, 1]) risco(G, [[TU(0.5 + s * 0.025), TY(1.43)], [TU(0.5 + s * 0.032), TY(1.3)]], 3, '#fff', 1); costura(L, TY(0.89), 60); L.fillStyle = cinza(80, 0.35); for (let k = 0; k < 64; k++) L.fillRect(k * 4, TY(0.885), 1.4, TY(0.83) - TY(0.885)); L.fillRect(MS(0.47), MA(1), 3, N * 0.25); },
  social(L, G, B, a) { dobras(L, 0.7, 6); botoes(L, G, 1.42, 0.85, 7); colarinho(L, G); if (a === 'gravata') { B.fillStyle = '#fff'; B.beginPath(); B.moveTo(TU(0.482), TY(1.44)); B.lineTo(TU(0.518), TY(1.44)); B.lineTo(TU(0.51), TY(1.405)); B.lineTo(TU(0.528), TY(1.08)); B.lineTo(TU(0.5), TY(1.045)); B.lineTo(TU(0.472), TY(1.08)); B.lineTo(TU(0.49), TY(1.405)); B.fill(); G.fillStyle = '#000'; G.fillRect(TU(0.47), TY(1.41), TU(0.06), TY(1.06) - TY(1.41)); } L.fillStyle = cinza(70, 0.5); L.fillRect(MS(0.47), MA(1), 2, N * 0.25); barras(L); },
  blazer(L, G, B) { dobras(L, 0.55, 5); G.fillStyle = '#fff'; G.beginPath(); G.moveTo(TU(0.5 - 0.09), TY(1.5)); G.lineTo(TU(0.5), TY(1.12)); G.lineTo(TU(0.5 + 0.09), TY(1.5)); G.fill(); for (const s of [-1, 1]) { L.fillStyle = cinza(168, 0.2); L.beginPath(); L.moveTo(TU(0.5 + s * 0.075), TY(1.47)); L.lineTo(TU(0.5 + s * 0.16), TY(1.36)); L.lineTo(TU(0.5 + s * 0.12), TY(1.33)); L.lineTo(TU(0.5 + s * 0.15), TY(1.31)); L.lineTo(TU(0.5), TY(1.12)); L.closePath(); L.fill(); risco(L, [[TU(0.5 + s * 0.16), TY(1.36)], [TU(0.5 + s * 0.12), TY(1.33)], [TU(0.5 + s * 0.15), TY(1.31)]], 3, cinza(40, 0.2)); risco(L, [[TU(0.5 + s * 0.15), TY(1.31)], [TU(0.5), TY(1.115)]], 3.5, cinza(36, 0.24)); L.fillStyle = cinza(60, 0.6); L.fillRect(TU(0.5 + s * 0.12) - 12, TY(1.03), 24, 2.4); } risco(L, [[TU(0.5), TY(1.12)], [TU(0.515), TY(0.83)]], 3, cinza(40, 0.25)); B.fillStyle = '#fff'; for (const y of [1.09, 1.02]) { B.beginPath(); B.arc(TU(0.488), TY(y), 2.6, 0, 7); B.fill(); } G.fillStyle = '#fff'; G.fillRect(TU(0.6) - 7, TY(1.335), 14, 4); L.fillStyle = cinza(66, 0.5); L.fillRect(MS(0.48), MA(1), 2, N * 0.25); },
  farda(L, G, B, a = 'PM') { dobras(L, 0.8, 7); botoes(L, G, 1.42, 0.97, 6); gola(L, G, false); for (const s of [-1, 1]) { bolso(L, 0.5 + s * 0.09, 1.34, 26, 24); L.fillStyle = cinza(60, 0.4); L.fillRect(TU(0.5 + s * 0.09) - 13, TY(1.34) + 7, 26, 1.6); } B.fillStyle = '#fff'; B.fillRect(0, TY(0.965), N, TY(0.925) - TY(0.965)); G.fillStyle = '#fff'; G.fillRect(TU(0.5) - 7, TY(0.963), 14, 9); G.fillRect(TU(0.415) - 12, TY(1.355), 24, 7); G.beginPath(); G.arc(TU(0.59), TY(1.365), 5, 0, 7); G.fill(); for (const x of [0, N]) texto(G, a, x, TY(1.3), 30, '#fff', 90); G.fillRect(MS(0.05), MA(0.9), 10, 30); },
  regata(L, G, B) { regata(L, G, B); }, blusinha(L, G, B) { regata(L, G, B, { alca: 0.014, decote: 1.315, cava: 1.33 }); }, biquini(L, G, B) { musculos(L, 0.5); ombreira(B); B.fillStyle = '#000'; for (const s of [-1, 1]) { B.beginPath(); B.ellipse(TU(0.5 + s * 0.068), TY(1.277), 17, 17, 0, 0, 7); B.fill(); } B.fillRect(0, TY(1.262), N, 5); },
  nu(L, G, B) { musculos(L); ombreira(B); B.fillRect(0, 0, N, N); }, nuMulher(L, G, B) { PANOS.biquini(L, G, B); },
  // calças ------------------------------------------------------------------
  jeans(L, G) { perna(L, 2, 1.1); for (let k = 0; k < 90; k++) { L.fillStyle = cinza(k % 2 ? 150 : 100, 0.05); L.fillRect(0, k * 3, N, 1.4); } mancha(L, TU(0.5), CY(0.7), 34, 52, ['196,196,196', 0.42]); mancha(L, TU(0), CY(0.76), 26, 34, ['190,190,190', 0.3]); mancha(L, TU(1), CY(0.76), 26, 34, ['190,190,190', 0.3]); mancha(L, TU(0.5), CY(0.48), 26, 16, ['190,190,190', 0.35]); for (const u of [0.27, 0.73]) { L.fillStyle = cinza(60, 0.5); L.fillRect(TU(u), CY(0.95), 1.6, N); G.fillStyle = 'rgba(255,255,255,.55)'; for (let y = CY(0.95); y < N; y += 5) G.fillRect(TU(u) + 3, y, 1.1, 3); } G.fillStyle = 'rgba(255,255,255,.5)'; for (const y of [0.09, 0.515, 0.995]) G.fillRect(0, CY(y), N, 1.2); braguilha(L, G, true); },
  tactel(L, G) { perna(L, 3, 1.2); G.fillStyle = '#fff'; for (const u of [0.25, 0.75]) G.fillRect(TU(u) - 7, CY(0.95), 14, N); L.fillStyle = cinza(70, 0.3); for (let k = 0; k < 50; k++) L.fillRect(k * 5.2, CY(1.03), 2, 9); risco(G, [[TU(0.49), CY(1.0)], [TU(0.475), CY(0.94)]], 2.4, '#fff', 1); risco(G, [[TU(0.51), CY(1.0)], [TU(0.53), CY(0.945)]], 2.4, '#fff', 1); },
  sarja(L, G) { perna(L, 5, 0.9); braguilha(L, G, false); for (const u of [0.27, 0.73]) { L.fillStyle = cinza(74, 0.4); L.fillRect(TU(u), CY(0.95), 1.4, N); } },
  alfaiate(L, G, B) { perna(L, 6, 0.6); braguilha(L, G, false); risco(L, [[TU(0.5), CY(0.88)], [TU(0.5), CY(0.05)]], 3, cinza(200, 0.16)); risco(L, [[TU(0.512), CY(0.88)], [TU(0.512), CY(0.05)]], 3, cinza(60, 0.12)); B.fillStyle = '#fff'; B.fillRect(0, CY(1.028), N, 7); G.fillStyle = '#fff'; G.fillRect(TU(0.5) - 5, CY(1.03), 10, 8); },
  farda2(L, G, B) { perna(L, 7, 1); braguilha(L, G, false); for (const u of [0.25, 0.75]) { L.strokeStyle = cinza(60, 0.6); L.lineWidth = 1.8; L.strokeRect(TU(u) - 19, CY(0.66), 38, 34); L.fillStyle = cinza(60, 0.4); L.fillRect(TU(u) - 19, CY(0.66) + 10, 38, 1.8); } B.fillStyle = '#fff'; B.fillRect(0, CY(1.03), N, 11); },
  malha(L) { perna(L, 4, 0.35); }, florSaia(L, G, B) { PANOS.pregas(L); flores(G, B, 26, 21, true, CY(1), N); },
  pregas(L) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); for (let k = 0; k < 16; k++) { const x = (k / 16) * N; risco(L, [[x, CY(0.98)], [x + 3, CY(0.7)], [x + (k % 3) * 3, CY(0.48)]], 12, cinza(k % 2 ? 40 : 230, 0.06)); } cos_(L, 0.995); granulado(L, 6, 8); },
  sunga(L, G) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); G.fillStyle = '#fff'; for (const u of [0.25, 0.75]) G.fillRect(TU(u) - 8, 0, 16, N); cos_(L); },
  // pés: de lado, calcanhar à esquerda --------------------------------------
  tenis(L, G, B) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); const y = (h) => (1 - h / 0.115) * N; G.fillStyle = '#fff'; G.fillRect(0, y(0.021), N, N); G.beginPath(); G.ellipse(N * 0.96, y(0.02), 42, 34, 0, 0, 7); G.fill(); L.fillStyle = cinza(60, 0.6); L.fillRect(0, y(0.0215), N, 3); L.fillRect(0, y(0.009), N, 2.4); L.fillStyle = cinza(86, 0.4); for (let k = 0; k < 40; k++) L.fillRect(k * 6.6, y(0.006), 3, 18); B.fillStyle = '#fff'; B.beginPath(); for (const [i, [a, b]] of [[0.24, 0.03], [0.36, 0.068], [0.44, 0.045], [0.56, 0.062], [0.6, 0.05], [0.45, 0.03], [0.37, 0.05], [0.3, 0.026]].entries()) B[i ? 'lineTo' : 'moveTo'](a * N, y(b)); B.fill(); G.strokeStyle = '#fff'; G.lineWidth = 5; for (let k = 0; k < 5; k++) { const x = 0.42 + k * 0.055; G.beginPath(); G.moveTo(x * N, y(0.115)); G.lineTo((x + 0.012) * N, y(0.09 - k * 0.0105)); G.stroke(); L.fillStyle = cinza(70, 0.5); L.fillRect((x + 0.03) * N, 0, 3, y(0.092 - k * 0.0105)); } L.fillStyle = cinza(30, 0.55); L.fillRect(0, 0, N * 0.36, y(0.099)); granulado(L, 8, 5); },
  sapato(L, G) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); const y = (h) => (1 - h / 0.115) * N; G.fillStyle = '#fff'; G.fillRect(0, y(0.012), N, N); G.fillRect(0, y(0.022), N * 0.27, N); mancha(L, N * 0.83, y(0.04), 40, 18, ['230,226,220', 0.5]); risco(L, [[N * 0.66, y(0.02)], [N * 0.63, y(0.04)], [N * 0.64, y(0.07)]], 4, cinza(40, 0.25)); L.fillStyle = cinza(24, 0.6); L.fillRect(0, 0, N * 0.36, y(0.098)); granulado(L, 5, 5); },
  bota(L, G) { PANOS.sapato(L, G); },
  chinelo(L, G) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); G.fillStyle = '#fff'; G.fillRect(0, N * 0.3, N, N * 0.5); },
  // enfeites ----------------------------------------------------------------
  mochila(L, G, B) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); for (const x of [0.22, 0.78]) { L.fillStyle = cinza(60, 0.5); L.fillRect(x * N, 0, 3, N); } risco(L, [[0, N * 0.18], [N, N * 0.18]], 3, cinza(40, 0.5), 1); risco(G, [[0, N * 0.2], [N, N * 0.2]], 2, '#fff', 1); L.fillStyle = cinza(74, 0.4); L.fillRect(0, 0, N, N * 0.05); mancha(L, N * 0.5, N * 0.45, 90, 80, ['176,176,176', 0.3]); granulado(L, 12, 6); },
  avental(L, G, B, a) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); const r = sorteador(3); for (let k = 0; k < 12; k++) { const x = r() * N; risco(L, [[x, N * 0.5], [x + (r() - 0.5) * 20, N]], 12, cinza(r() < 0.5 ? 50 : 226, 0.05)); } L.strokeStyle = cinza(70, 0.5); L.lineWidth = 2; L.strokeRect(6, 4, N - 12, N - 10); L.strokeRect(N * 0.3, N * 0.55, N * 0.4, N * 0.2); if (a) texto(G, a, N / 2, N * 0.24, 34, '#fff', 200); granulado(L, 6, 4); },
  bone(L, G, B, a) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); for (let k = 0; k < 6; k++) { L.fillStyle = cinza(74, 0.45); L.fillRect((k / 6) * N, N * 0.5, 2.4, N * 0.5); } if (a) texto(G, a, N * 0.5, N * 0.6, 26, '#fff', 60); granulado(L, 6, 4); },
  capacete(L, G, B, a) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); G.fillStyle = '#fff'; G.beginPath(); G.moveTo(0, N * 0.36); for (let k = 0; k <= 16; k++) G.lineTo((k / 16) * N, N * (0.3 + 0.05 * cos((k / 16) * 2 * PI))); for (let k = 16; k >= 0; k--) G.lineTo((k / 16) * N, N * (0.36 + 0.05 * cos((k / 16) * 2 * PI))); G.fill(); L.fillStyle = cinza(40, 0.5); L.fillRect(N * 0.29, N * 0.72, N * 0.42, 3); if (a) for (const x of [N * 0.12, N * 0.88]) texto(G, a, x, N * 0.5, 30, '#fff', 50); },
  colete(L, G, B, a = '') { dobras(L, 0.6, 9); G.fillStyle = '#fff'; G.fillRect(0, TY(1.09), N, 13); G.fillRect(0, TY(1.02), N, 9); for (const u of [0.38, 0.62, 0.1, 0.9]) G.fillRect(TU(u) - 6, 0, 12, TY(1.09)); L.fillStyle = cinza(50, 0.5); L.fillRect(TU(0.5) - 1, 0, 2.4, N * 0.75); gola(L, G, false, 1.4); B.fillStyle = '#fff'; for (const x of [0, N]) a.split('/').forEach((t, i) => texto(B, t, x, TY(1.3) + i * 24, i ? 26 : 19, '#fff', 100)); },
  blindado(L, G, B, a = 'POLÍCIA') { dobras(L, 0.35, 10); for (const s of [-1, 1]) for (const k of [0, 1]) { L.fillStyle = cinza(100, 0.7); L.fillRect(TU(0.5 + s * 0.07) - 13, TY(1.16 - k * 0.09), 26, 24); L.strokeStyle = cinza(40, 0.6); L.lineWidth = 2; L.strokeRect(TU(0.5 + s * 0.07) - 13, TY(1.16 - k * 0.09), 26, 24); } for (const x of [0, N]) texto(G, a, x, TY(1.3), 24, '#fff', 100); texto(G, a, TU(0.5), TY(1.27), 15, '#fff', 60); },
  cao(L, G, B) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); granulado(L, 34, 9, 2); const v = (a, b) => [0, (1 - b) * N, N, (b - a) * N]; G.fillStyle = '#fff'; G.fillRect(...v(0.3, 0.6)); L.fillStyle = cinza(84, 0.8); L.fillRect(...v(0.62, 0.85)); L.fillStyle = cinza(14); L.fillRect(...v(0.9, 1)); },
  bola(L, G) { L.fillStyle = cinza(134); L.fillRect(0, 0, N, N); for (const [y, n, o] of [[0.06, 1, 0], [0.32, 5, 0], [0.68, 5, 0.1], [0.94, 1, 0]]) for (let k = 0; k <= n; k++) { G.fillStyle = '#fff'; G.beginPath(); const e = 1 / max(0.25, sin(y * PI)); G.ellipse(((k / n + o) % 1.0001) * N, y * N, 15 * e, 20, 0, 0, 7); G.fill(); } granulado(L, 14, 4); },
  bag(L, G, B, a = 'VEM/VILA') { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); L.strokeStyle = cinza(60, 0.7); L.lineWidth = 6; L.strokeRect(4, 4, N - 8, N - 8); a.split('/').forEach((t, i) => texto(G, t, N / 2, N * 0.38 + i * 62, 66, '#fff', 210)); G.fillStyle = '#fff'; G.fillRect(0, N * 0.86, N, 12); granulado(L, 8, 4); },
  celular(L, G) { L.fillStyle = cinza(60); L.fillRect(0, 0, N, N); G.fillStyle = '#fff'; G.fillRect(16, 16, N - 32, N - 32); },
  fio(L, G) { L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); L.fillStyle = cinza(26); L.fillRect(0, N * 0.85, N, N); const t = L.createLinearGradient(0, N * 0.5, 0, N * 0.8); t.addColorStop(0, cinza(210)); t.addColorStop(1, cinza(70)); L.fillStyle = t; L.fillRect(0, N * 0.5, N, N * 0.3); },
};
/** Rostos de quem passa na rua. A segunda camada de cada um tem o olho fechado e a boca aberta. */
export const ROSTOS = {
  moco: {}, rapaz: { sorriso: 0.9, semente: 5, barba: 'rala' }, bigode: { idade: 0.45, barba: 'bigode', semente: 6 }, barbudo: { barba: 'cheia', idade: 0.2, semente: 7 }, senhor: { idade: 0.9, pelo: '150,146,140', semente: 8, sorriso: 0.2 }, cavanhaque: { barba: 'cavanhaque', idade: 0.3, semente: 9, sorriso: 0 },
  moca: { fem: 1, sorriso: 0.8 }, maquiada: { fem: 1, batom: '178,52,66', sorriso: 0.6, semente: 4 }, mae: { fem: 1, idade: 0.42, sorriso: 0.5, semente: 5 }, avo: { fem: 1, idade: 1, pelo: '168,162,156', sorriso: 0.9, semente: 6 }, serio: { sorriso: -0.8, idade: 0.35, semente: 12 },
};

export class Panos {
  constructor(max = 96) {
    this.d = new Uint8Array(N * N * 4 * max); this.max = max; this.n = 0; this.onde = new Map(); this.g = [tela(), tela(), tela()];
    const t = (this.t = new THREE.DataArrayTexture(this.d, N, N, max)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; this.novo = true;
  }
  _guarda(i, junta) {
    const [a, b, c] = this.g.map((g) => g.getImageData(0, 0, N, N).data), o = i * N * N * 4, d = this.d;
    // canvas começa em cima; a textura, embaixo
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = ((N - 1 - y) * N + x) * 4, q = o + (y * N + x) * 4; junta(d, q, a, b, c, p); }
    if (!this.novo) this.t.addLayerUpdate(i); this.t.needsUpdate = true;
  }
  _limpa() { const [L, G, B] = this.g; for (const g of this.g) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; } L.fillStyle = cinza(128); L.fillRect(0, 0, N, N); for (const g of [G, B]) { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); } return this.g; }
  _vaga(chave, q = 1) { let i = this.onde.get(chave); if (i === undefined) { if (this.n + q > this.max) return 0; i = this.n; this.n += q; this.onde.set(chave, i); return [i]; } return i; }
  /** 'jeans', 'time:7', 'frase:MARÉ/ALTA'... devolve o número da camada. */
  pano(chave) {
    const i = this._vaga(chave); if (!Array.isArray(i)) return i;
    const [nome, a] = chave.split(':'), [L, G, B] = this._limpa(); (PANOS[nome] ?? PANOS.liso)(L, G, B, a);
    this._guarda(i[0], (d, q, l, g, b, p) => { d[q] = l[p]; d[q + 1] = g[p]; d[q + 2] = b[p]; d[q + 3] = 255; }); return i[0];
  }
  couro(jeito) { const i = this._vaga('couro:' + jeito); if (!Array.isArray(i)) return i; const [L] = this._limpa(); if (jeito !== 'nada') pintaCouro(L, jeito); else { L.fillStyle = '#000'; L.fillRect(0, 0, N, N); } this._guarda(i[0], (d, q, l, g, b, p) => { d[q] = d[q + 1] = d[q + 2] = l[p]; d[q + 3] = 255; }); return i[0]; }
  fios(jeito) { const i = this._vaga('fios:' + jeito); if (!Array.isArray(i)) return i; const [L] = this._limpa(); pintaFios(L, jeito); this._guarda(i[0], (d, q, l, g, b, p) => { d[q] = l[p]; d[q + 1] = d[q + 2] = 0; d[q + 3] = 255; }); return i[0]; }
  /** Duas camadas: normal e a de piscar/falar. o = nome em ROSTOS ou a receita pronta. */
  rosto(o) {
    const op = typeof o === 'string' ? ROSTOS[o] ?? {} : o, i = this._vaga('rosto:' + (typeof o === 'string' ? o : JSON.stringify(o)), 2); if (!Array.isArray(i)) return i;
    for (const k of [0, 1]) { const [L, G] = this._limpa(); pintaRosto(L, G, op, k === 1); this._guarda(i[0] + k, (d, q, l, g, b, p) => { d[q] = l[p]; d[q + 1] = l[p + 1]; d[q + 2] = l[p + 2]; d[q + 3] = g[p]; }); }
    return i[0];
  }
  /** Chame uma vez por quadro: até a primeira subida, a textura vai inteira. */
  subiu() { this.novo = false; }
}
