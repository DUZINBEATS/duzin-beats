// Letreiros pintados: todos num atlas só, para custarem uma única chamada de desenho.
import * as THREE from 'three';

const L = 1024, A = 2048;

export class Placas {
  constructor() {
    this.tela = document.createElement('canvas');
    this.tela.width = L; this.tela.height = A;
    this.g = this.tela.getContext('2d');
    this.p = []; this.uv = []; this.i = []; this.n = [];
    this.vistas = new Map(); this.x = 0; this.y = 0; this.linha = 0;
  }
  /** pintura: { texto, sub, fundo, tinta, sombra, borda, estilo, desenho } */
  _pinta(pt, prop) {
    const chave = JSON.stringify([pt.texto, pt.sub, pt.fundo, pt.desenho?.name]);
    if (this.vistas.has(chave)) return this.vistas.get(chave);
    const w = pt.px ?? (prop > 3 ? 500 : 250), h = Math.round(w / prop);
    if (this.x + w + 6 > L) { this.x = 0; this.y += this.linha + 6; this.linha = 0; }
    if (this.y + h > A) { console.warn('atlas de placas cheio:', pt.texto); this.y = 0; }
    const x = this.x + 3, y = this.y + 3, g = this.g;
    this.x += w + 6; this.linha = Math.max(this.linha, h);
    g.save();
    g.beginPath(); g.rect(x - 2, y - 2, w + 4, h + 4); g.clip();
    g.fillStyle = pt.fundo; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.translate(x, y);
    if (pt.desenho) pt.desenho(g, w, h);
    if (pt.borda) { g.strokeStyle = pt.borda; g.lineWidth = h * 0.05; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); }
    if (pt.texto) {
      const mao = pt.estilo === 'mao', linhas = pt.texto.split('\n');
      const alt = (pt.sub ? h * 0.56 : h * 0.72) / linhas.length;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      linhas.forEach((t, i) => {
        let f = alt * (mao ? 0.8 : 0.95);
        const fonte = () => { g.font = mao ? `700 ${f}px "Rubik",sans-serif` : `${f}px "Lilita One",sans-serif`; };
        fonte();
        const lim = w * 0.88; if (g.measureText(t).width > lim) { f *= lim / g.measureText(t).width; fonte(); }
        const cy = (pt.sub ? h * 0.38 : h * 0.52) + (i - (linhas.length - 1) / 2) * alt;
        if (pt.sombra) { g.fillStyle = pt.sombra; g.fillText(t, w / 2 + f * 0.06, cy + f * 0.07); }
        g.fillStyle = pt.tinta; g.fillText(t, w / 2, cy);
      });
      if (pt.sub) {
        let f = h * 0.2; g.font = `700 ${f}px "Rubik",sans-serif`;
        const lim = w * 0.88; if (g.measureText(pt.sub).width > lim) { f *= lim / g.measureText(pt.sub).width; g.font = `700 ${f}px "Rubik",sans-serif`; }
        g.fillStyle = pt.tintaSub ?? pt.tinta; g.fillText(pt.sub, w / 2, h * 0.8);
      }
    }
    g.restore();
    const r = { u0: x / L, u1: (x + w) / L, v0: 1 - (y + h) / A, v1: 1 - y / A };
    this.vistas.set(chave, r);
    return r;
  }
  /** Cantos: baixo-esq, baixo-dir, cima-dir, cima-esq (de quem lê). */
  poe(pt, a, b, c, d) {
    const larg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), alt = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const r = this._pinta(pt, larg / alt), i = this.p.length / 3;
    const n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a))).normalize();
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) this.n.push(n.x, n.y, n.z);
    this.uv.push(r.u0, r.v0, r.u1, r.v0, r.u1, r.v1, r.u0, r.v1);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  naFachada(f, pt, u0, u1, v0, v1, o) { this.poe(pt, f.p(u0, v0, o), f.p(u1, v0, o), f.p(u1, v1, o), f.p(u0, v1, o)); }
  /** Placa solta virada para yaw (0 = sul). dupla = legível dos dois lados. */
  solta(pt, x, y, z, w, h, yaw, dupla = false) {
    const lado = (g) => {
      const rx = Math.cos(g), rz = -Math.sin(g), fx = Math.sin(g) * 0.03, fz = Math.cos(g) * 0.03;
      this.poe(pt, [x - (rx * w) / 2 + fx, y, z - (rz * w) / 2 + fz], [x + (rx * w) / 2 + fx, y, z + (rz * w) / 2 + fz],
        [x + (rx * w) / 2 + fx, y + h, z + (rz * w) / 2 + fz], [x - (rx * w) / 2 + fx, y + h, z - (rz * w) / 2 + fz]);
    };
    lado(yaw); if (dupla) lado(yaw + Math.PI);
  }
  entrega(cena) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    const t = new THREE.CanvasTexture(this.tela);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t }));
    o.receiveShadow = true; o.matrixAutoUpdate = false;
    cena.add(o);
  }
}
