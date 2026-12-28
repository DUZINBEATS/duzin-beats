// Coisinhas que voam quando alguém passa por cima: caixote, cone, laranja.
import * as THREE from 'three';
import { sorteador, limita } from '../../nucleo/util.js';
import { altura, LIMITE } from '../mapa/mapa.js';
import { W } from '../mapa/medida.js';
import { eventos } from '../../nucleo/eventos.js';
import { Malha } from '../../grafico/malha.js';

const r = sorteador(77);
export class Soltos {
  constructor(cena) {
    const caixote = new Malha();
    for (let k = 0; k < 3; k++)
      caixote.caixa(-0.26, 0.02 + k * 0.12, -0.2, 0.26, 0.11 + k * 0.12, 0.2, k % 2 ? '#b5824a' : '#c9955a', {
        fundo: true,
      });
    const cone = new Malha();
    cone.caixa(-0.2, 0, -0.2, 0.2, 0.05, 0.2, '#26242a');
    cone.cil(0, 0.05, 0, 0.15, 0.1, 0.2, 8, '#f0652f');
    cone.cil(0, 0.25, 0, 0.1, 0.07, 0.15, 8, '#fbf6ea');
    cone.cil(0, 0.4, 0, 0.07, 0.03, 0.2, 8, '#f0652f');
    const laranja = new Malha();
    laranja.bolota(0, 0.09, 0, 0.09, 0.09, 0.09, '#f08a24', { det: 0, irreg: 0.05 });
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const L = { caixote: [], cone: [], laranja: [] };
    for (let k = 0; k < 12; k++) {
      const s = k % 2 ? 1 : -1;
      const z = -36.5 + k * 3.4;
      L.caixote.push([s * r.entre(2.1, 2.5), z, r.entre(0, 6)]);
      if (k % 3 === 0)
        for (let j = 0; j < 4; j++) L.laranja.push([s * r.entre(1.2, 2.4), z + 1 + r.entre(-0.6, 0.6), 0]);
    }
    L.cone.push([-1.1, 7.9, 0], [1.3, 8.4, 0], [-1.2, -45.1, 0]);
    for (const [x, z] of [
      [73.2, -13.4],
      [72.6, -18.6],
      [71.4, -13.6],
      [26, 116],
      [26, 120],
    ]) {
      const p = W(x, z);
      L.cone.push([p.x, p.z, 0]);
    }
    this.lotes = [
      [caixote, L.caixote],
      [cone, L.cone],
      [laranja, L.laranja],
    ].map(([m, l]) => {
      const o = new THREE.InstancedMesh(m.geo(), mat, l.length);
      o.frustumCulled = false;
      cena.add(o);
      return {
        o,
        itens: l.map(([x, z, g]) => ({
          x,
          z,
          y: altura(x, z),
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: g,
          gx: 0,
          acordado: true,
        })),
      };
    });
    this.ob = new THREE.Object3D();
  }
  atualiza(dt, corpos) {
    for (const { o, itens } of this.lotes) {
      let mudou = false;
      itens.forEach((i, k) => {
        for (const c of corpos) {
          const v = Math.abs(c.v ?? c.vel ?? 0);
          const dx = i.x - c.x;
          const dz = i.z - c.z;
          const d = Math.hypot(dx, dz);
          const a = c.tipo === 'carro' ? 1.3 : 0.7;
          if (d < a && v > 1 && i.y - c.y < 1) {
            const s = Math.sin(c.yaw);
            const q = Math.cos(c.yaw);
            i.vx = s * v * 0.75 + (dx / (d || 1)) * 2;
            i.vz = q * v * 0.75 + (dz / (d || 1)) * 2;
            i.vy = 1.6 + v * 0.22;
            i.gx = r.entre(-9, 9);
            i.acordado = true;
            if (v > 3) eventos.emite('chute', { x: i.x, z: i.z });
          }
        }
        if (!i.acordado) return;
        mudou = true;
        i.vy -= 14 * dt;
        i.x += i.vx * dt;
        i.y += i.vy * dt;
        i.z += i.vz * dt;
        i.rx += i.gx * dt;
        i.ry += i.gx * 0.4 * dt;
        const h = altura(i.x, i.z);
        if (i.y <= h) {
          i.y = h;
          i.vy = i.vy < -2 ? -i.vy * 0.3 : 0;
          const f = Math.exp(-6 * dt);
          i.vx *= f;
          i.vz *= f;
          i.gx *= f;
          if (Math.hypot(i.vx, i.vz) < 0.15 && !i.vy) {
            i.acordado = false;
            i.vx = i.vz = i.gx = 0;
          }
        }
        i.x = limita(i.x, LIMITE.x0, LIMITE.x1);
        this.ob.position.set(i.x, i.y, i.z);
        this.ob.rotation.set(i.rx, i.ry, 0);
        this.ob.updateMatrix();
        o.setMatrixAt(k, this.ob.matrix);
      });
      if (mudou) o.instanceMatrix.needsUpdate = true;
    }
  }
}
