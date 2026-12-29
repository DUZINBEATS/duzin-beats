// Carros parados na rua. Só viram veículo de verdade quando alguém leva um embora.
import * as THREE from 'three';
import { sorteador } from '../nucleo/util.js';
import { altura } from '../mundo/mapa/mapa.js';
import { pisa } from '../grafico/luz.js';
import { MODELOS, VAGA, tamanho } from './modelos.js';
import { E } from './transito.js';

const { sin, cos, hypot, atan2 } = Math;

/** A vaga guarda espaço para o maior carro; a batida é do tamanho do que parou nela. */
function encaixa(v, [w, alto, f, t], sn, cs) {
  const c = v.caixa;
  const deitado = Math.abs(sn) > 0.5;
  const menos = (deitado ? sn : cs) > 0 ? t : f;
  const mais = f + t - menos;
  c.x0 = v.x - (deitado ? menos : w);
  c.x1 = v.x + (deitado ? mais : w);
  c.z0 = v.z - (deitado ? w : menos);
  c.z1 = v.z + (deitado ? w : mais);
  c.topo = v.y + alto;
}
/** Os que estão parados na calçada, na garagem e no pátio. Só viram veículo de verdade quando alguém mexe neles. */
export class Estacionados {
  constructor(vagas) {
    const s = sorteador(88);
    this.lista = vagas.map((v, i) => {
      const op = VAGA[v.modelo] ?? VAGA.hatch;
      const modelo = op[Math.floor(s() * op.length)];
      const M = MODELOS[modelo];
      const e = (M.fisica.entreEixos ?? 1.3) / 2;
      const sn = sin(v.yaw);
      const cs = cos(v.yaw);
      const hf = altura(v.x + sn * e, v.z + cs * e);
      const ht = altura(v.x - sn * e, v.z - cs * e);
      const moto = M.tipo !== 'carro';
      if (!moto && v.caixa) encaixa(v, tamanho(M), sn, cs);
      const raiz = new THREE.Matrix4()
        .makeRotationFromEuler(E.set(-atan2(hf - ht, e * 2), v.yaw, moto ? 0.1 : 0))
        .setPosition(v.x, (hf + ht) / 2, v.z);
      return {
        i,
        modelo,
        M,
        x: v.x,
        z: v.z,
        yaw: v.yaw,
        caixa: v.caixa,
        raiz,
        foi: false,
        e: { ...M.visual, cor: modelo === 'viatura' ? M.cor : v.cor, sujo: s.entre(0.15, 0.8) },
      };
    });
  }
  perto(x, z, raio) {
    let m = null;
    let md = raio;
    for (const v of this.lista) {
      if (v.foi) continue;
      const d = hypot(v.x - x, v.z - z);
      if (d < md) {
        md = d;
        m = v;
      }
    }
    return m;
  }
  /** Alguém levou: some daqui e a caixa de batida some junto. Devolve o que o Veiculo precisa. */
  leva(v) {
    v.foi = true;
    if (v.caixa) {
      v.caixa.topo = -99;
      v.caixa.base = -99;
    }
    return { modelo: v.modelo, x: v.x, z: v.z, yaw: v.yaw, visual: { ...v.e } };
  }
  desenha(fr, elenco, cam) {
    for (const v of this.lista) {
      if (v.foi) continue;
      const d = hypot(v.x - cam.position.x, v.z - cam.position.z);
      const q = d * 1.35;
      if (d > 140) continue;
      if (d < 45)
        elenco.mancha(
          v.x,
          altura(v.x, v.z),
          v.z,
          v.M.tipo === 'carro' ? 2.3 : 0.8,
          v.M.tipo === 'carro' ? 4.4 : 2,
          v.yaw,
        );
      fr.poe(v.M.malha, v.raiz, v.e, q, d < 55 ? pisa(v, v.x, v.z) : null);
      for (const x of v.M.extras ?? []) fr.poe(x, v.raiz, v.e, q, null);
    } // q: parado, ele troca mais cedo para o modelo leve
  }
}
