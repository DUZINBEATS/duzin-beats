// Letreiros pintados: todos num atlas só, para custarem uma única chamada de desenho.
// Primeiro junta os pedidos; na entrega arruma por altura, pinta e calcula onde cada um ficou.
import * as THREE from 'three';
import { ilumina } from '../../grafico/luz.js';
import { folha } from '../../grafico/folha.js';
import { aqui, firme } from '../mapa/medida.js';

const L = 2048;

export class Placas {
  constructor() {
    this.p = [];
    this.i = [];
    this.n = [];
    this.a = [];
    this.q = [];
    this.vistas = new Map();
  }
  /** pintura: { texto, sub, fundo, tinta, tintaSub, sombra, borda, estilo, desenho, px, acesa } */
  _pede(pt, prop) {
    const chave = JSON.stringify([
      pt.texto,
      pt.sub,
      pt.fundo,
      pt.tinta,
      pt.desenho?.name,
      pt.n,
      pt.lista?.[0],
      pt.parede,
      pt.cor,
      pt.desenho && Math.round(prop * 3),
    ]);
    let v = this.vistas.get(chave);
    if (!v) {
      const w = pt.px ?? (prop > 3 ? 500 : 250);
      this.vistas.set(chave, (v = { pt, w, h: Math.max(8, Math.round(w / prop)) }));
    }
    return v;
  }
  /** Prateleiras: do letreiro mais alto para o mais baixo. Se não couber, encolhe todos um pouco. */
  _arruma() {
    const l = [...this.vistas.values()].sort((a, b) => b.h - a.h || b.w - a.w);
    for (let k = 1; ; k *= 0.92) {
      let x = 0;
      let y = 0;
      let linha = 0;
      let cabe = true;
      for (const v of l) {
        v.W = Math.round(v.w * k);
        v.H = Math.max(6, Math.round(v.h * k));
        if (x + v.W + 6 > L) {
          x = 0;
          y += linha;
          linha = 0;
        }
        if (y + v.H + 6 > L) {
          cabe = false;
          break;
        }
        v.x = x + 3;
        v.y = y + 3;
        x += v.W + 6;
        linha = Math.max(linha, v.H + 6);
      }
      if (cabe) return Math.min(L, Math.ceil((y + linha) / 64) * 64);
    }
  }
  _pinta(g, { pt, x, y, W: w, H: h }) {
    g.save();
    g.beginPath();
    g.rect(x - 2, y - 2, w + 4, h + 4);
    g.clip();
    g.fillStyle = pt.fundo;
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.translate(x, y);
    if (pt.desenho) pt.desenho(g, w, h, pt);
    if (pt.borda) {
      g.strokeStyle = pt.borda;
      g.lineWidth = h * 0.05;
      g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
    }
    if (pt.texto) {
      const mao = pt.estilo === 'mao';
      const linhas = pt.texto.split('\n');
      const alt = (pt.sub ? h * 0.56 : h * 0.72) / linhas.length;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      linhas.forEach((t, i) => {
        let f = alt * (mao ? 0.8 : 0.95);
        const fonte = () => {
          g.font = mao
            ? `700 ${f}px "Rubik",sans-serif`
            : `${pt.estilo === 'reto' ? '800' : 'italic 900'} ${f}px "Barlow Condensed",sans-serif`;
        };
        fonte();
        const lim = w * 0.88;
        if (g.measureText(t).width > lim) {
          f *= lim / g.measureText(t).width;
          fonte();
        }
        const cy = (pt.sub ? h * 0.38 : h * 0.52) + (i - (linhas.length - 1) / 2) * alt;
        if (pt.sombra) {
          g.fillStyle = pt.sombra;
          g.fillText(t, w / 2 + f * 0.06, cy + f * 0.07);
        }
        g.fillStyle = pt.tinta;
        g.fillText(t, w / 2, cy);
      });
      if (pt.sub) {
        let f = h * 0.2;
        g.font = `700 ${f}px "Rubik",sans-serif`;
        const lim = w * 0.88;
        if (g.measureText(pt.sub).width > lim) {
          f *= lim / g.measureText(pt.sub).width;
          g.font = `700 ${f}px "Rubik",sans-serif`;
        }
        g.fillStyle = pt.tintaSub ?? pt.tinta;
        g.fillText(pt.sub, w / 2, h * 0.8);
      }
    }
    g.restore();
  }
  /** Cantos: baixo-esq, baixo-dir, cima-dir, cima-esq (de quem lê). */
  poe(pt, ...q) {
    const [a, b, c, d] = q.map(([x, y, z]) => {
      const [X, Z] = aqui(x, z);
      return [X, y, Z];
    });
    const larg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const alt = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const i = this.p.length / 3;
    const n = new THREE.Vector3()
      .subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))
      .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a)))
      .normalize();
    this.q.push(this._pede(pt, larg / alt));
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) {
      this.n.push(n.x, n.y, n.z);
      this.a.push(pt.acesa ?? 0.08);
    }
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Letreiro de parede: à noite tem luz própria, a não ser que pt.acesa diga outra coisa. */
  naFachada(f, pt, u0, u1, v0, v1, o) {
    this.poe(
      { acesa: pt.estilo === 'mao' ? 0.05 : 0.75, ...pt },
      f.p(u0, v0, o),
      f.p(u1, v0, o),
      f.p(u1, v1, o),
      f.p(u0, v1, o),
    );
  }
  /** Placa solta virada para yaw (0 = sul). dupla = legível dos dois lados. */
  solta(pt, x, y, z, w, h, yaw, dupla = false) {
    firme(x, z, () => this._solta(pt, x, y, z, w, h, yaw, dupla));
  }
  _solta(pt, x, y, z, w, h, yaw, dupla) {
    const lado = (g) => {
      const rx = Math.cos(g);
      const rz = -Math.sin(g);
      const fx = Math.sin(g) * 0.03;
      const fz = Math.cos(g) * 0.03;
      this.poe(
        pt,
        [x - (rx * w) / 2 + fx, y, z - (rz * w) / 2 + fz],
        [x + (rx * w) / 2 + fx, y, z + (rz * w) / 2 + fz],
        [x + (rx * w) / 2 + fx, y + h, z + (rz * w) / 2 + fz],
        [x - (rx * w) / 2 + fx, y + h, z - (rz * w) / 2 + fz],
      );
    };
    lado(yaw);
    if (dupla) lado(yaw + Math.PI);
  }
  entrega(cena) {
    const A = this._arruma();
    const tela = document.createElement('canvas');
    const pinta = () => {
      tela.width = L;
      tela.height = A;
      const ctx = tela.getContext('2d');
      for (const v of this.vistas.values()) this._pinta(ctx, v);
    };
    pinta();
    const uv = [];
    for (const v of this.q) {
      const u0 = v.x / L;
      const u1 = (v.x + v.W) / L;
      const v0 = 1 - (v.y + v.H) / A;
      const v1 = 1 - v.y / A;
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('acesa', new THREE.Float32BufferAttribute(this.a, 1));
    g.setIndex(this.i);
    const t = folha(new THREE.CanvasTexture(tela), pinta);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const m = ilumina(
      new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      {
        chave: 'placas',
        vertice: (v) =>
          v
            .replace('#include <common>', '#include <common>\nattribute float acesa; varying float vAcesa;')
            .replace('#include <uv_vertex>', '#include <uv_vertex>\nvAcesa = acesa;'),
        fragmento: (f) =>
          f
            .replace('#include <common>', '#include <common>\nvarying float vAcesa;')
            .replace(
              '#include <map_fragment>',
              '#include <map_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*noite*vAcesa;',
            ),
      },
    );
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    cena.add(o);
  }
}
