// O relevo das roupas do Ícaro e dos acessórios. Cada arquivo traz os quatro canais lado a lado; aqui eles viram camadas de textura.
import * as THREE from 'three';
import { pixels } from '../nucleo/acervo.js';
import { folha } from '../grafico/folha.js';

const N = 512;
const CAMADA = N * N * 4;

/** Quatro imagens por vez: a leitura corre fora do fio principal, mas memória de celular não é infinita. */
async function lote(n, faz) {
  for (let i = 0; i < n; i += 4) await Promise.all(Array.from({ length: Math.min(4, n - i) }, (_, k) => faz(i + k)));
}
/** Quatro canais lado a lado numa imagem de 2n × 2n → RGBA de n × n, a partir do byte o. */
export function quatro(im, n, d, o = 0) {
  const p = im.data;
  const W = n * 2;
  const lado = n * 4;
  const baixo = n * W * 4;
  for (let y = 0, i = o; y < n; y++)
    for (let a = y * W * 4, fim = a + lado; a < fim; a += 4, i += 4) {
      d[i] = p[a];
      d[i + 1] = p[a + lado];
      d[i + 2] = p[a + baixo];
      d[i + 3] = p[a + baixo + lado];
    }
}
/** Um arquivo por camada: as roupas dele e, por último, a dos acessórios. Pode correr enquanto a cidade é construída: não toca na cena. */
export async function leRelevos(n) {
  const nomes = [...Array.from({ length: n }, (_, i) => 'roupas-r' + i), 'enfeites-r0'];
  const le = async () => {
    const d = new Uint8Array(CAMADA * nomes.length);
    await lote(nomes.length, async (i) => quatro(await pixels(nomes[i]), N, d, i * CAMADA));
    return d;
  };
  const t = new THREE.DataArrayTexture(await le(), N, N, nomes.length);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return folha(t, le);
}
