// As imagens do elenco: relevo das roupas, couro da pele, rostos e fios de cabelo.
// Cada arquivo traz vários pedaços lado a lado; aqui eles viram camadas de textura.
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
/** n arquivos de quatro canais, um por camada. */
const emQuatro =
  (nome, n, mais = []) =>
  async () => {
    const nomes = [...Array.from({ length: n }, (_, i) => nome + i), ...mais];
    const d = new Uint8Array(CAMADA * nomes.length);
    await lote(nomes.length, async (i) => quatro(await pixels(nomes[i]), N, d, i * CAMADA));
    return d;
  };
/** Cinco folhas com quatro rostos cada: em cima a cor, embaixo a máscara. */
async function rostos() {
  const d = new Uint8Array(CAMADA * 20);
  await lote(5, async (s) => {
    const p = (await pixels('gente-f' + s)).data;
    for (let c = 0; c < 4; c++)
      for (let y = 0, o = (s * 4 + c) * CAMADA; y < N; y++)
        for (let x = 0; x < N; x++, o += 4) {
          const a = (y * 2048 + c * N + x) * 4;
          d[o] = p[a];
          d[o + 1] = p[a + 1];
          d[o + 2] = p[a + 2];
          d[o + 3] = p[a + 4194304];
        }
  });
  return d;
}
/** Seis desenhos de cabelo solto: vermelho = onde tem fio, verde = brilho. */
async function cabelos() {
  const d = new Uint8Array(CAMADA * 6);
  await lote(2, async (s) => {
    const p = (await pixels('gente-h' + s)).data;
    for (let c = 0; c < 4 && s * 4 + c < 6; c++)
      for (let y = 0, o = (s * 4 + c) * CAMADA; y < N; y++)
        for (let x = 0; x < N; x++, o += 4) {
          const a = (y * 2048 + c * N + x) * 4;
          d[o] = p[a];
          d[o + 1] = p[a + 4194304];
          d[o + 3] = 255;
        }
  });
  return d;
}

function camadas(d) {
  const t = new THREE.DataArrayTexture(d, N, N, d.length / CAMADA);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
}
/** Lê tudo, um assunto de cada vez. Pode correr enquanto a cidade é construída: não toca na cena. */
export async function leFolhas(relevos) {
  const quem = {
    relevos: emQuatro('gente-r', relevos, ['enfeites-r0']),
    couros: emQuatro('gente-c', 3),
    caras: rostos,
    cartas: cabelos,
  };
  const pronto = {};
  for (const k in quem) pronto[k] = folha(camadas(await quem[k]()), quem[k]);
  return pronto;
}
