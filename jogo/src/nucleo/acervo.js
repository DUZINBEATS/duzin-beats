// Lê os dados prontos (malhas, mapas, vozes) que o build.mjs embute no fim da página.
// O formato é escrito por ferramentas/acervo.py: cabeçalho JSON + vetores em diferença, bytes separados por casa.
import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';

const TIPO = { i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, u4: Uint32Array, f4: Float32Array };

export const tem = (id) => !!document.getElementById('a-' + id);
/** Bytes de um arquivo embutido. O texto sai da página depois de lido, a não ser que alguém possa pedir de novo (fica). */
function bytes(id, fica = false) {
  const e = document.getElementById('a-' + id);
  if (!e) throw new Error('falta o arquivo ' + id);
  const t = e.textContent;
  if (!fica) e.remove();
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t);
  const s = atob(t);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
/** Descompacta fora do fio principal; navegador antigo faz aqui mesmo. */
async function abre(b) {
  try {
    const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  } catch {
    return inflateSync(b);
  }
}
/** Abre um pacote: { meta, v: { nome: vetor } }, cada vetor linha a linha. */
export async function pacote(id) {
  const r = await abre(bytes(id));
  const n = new DataView(r.buffer, r.byteOffset).getUint32(0, true);
  const cab = JSON.parse(new TextDecoder().decode(r.subarray(4, 4 + n)));
  const v = {};
  for (const [nome, [t, linhas, col, o]] of Object.entries(cab.v)) {
    const T = TIPO[t];
    const a = new T(linhas * col);
    const casa = T.BYTES_PER_ELEMENT;
    const N = linhas * col;
    const q = new Uint8Array(a.buffer);
    const p = 4 + n + o;
    for (let b = 0; b < casa; b++)
      for (let c = 0, k = p + b * N; c < col; c++)
        for (let l = 0; l < linhas; l++) q[(l * col + c) * casa + b] = r[k++];
    if (t !== 'f4') for (let i = col; i < N; i++) a[i] += a[i - col];
    v[nome] = a;
  }
  return { meta: cab.meta, v };
}
/** Imagem embutida → pixels. Vem sem transparência; máscara é guardada como outro pedaço da mesma folha. */
export async function pixels(id) {
  const img = await createImageBitmap(new Blob([bytes(id, true)]), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  img.close?.();
  const d = g.getImageData(0, 0, c.width, c.height);
  c.width = c.height = 0; // o navegador do iPhone só devolve a memória da tela quando ela encolhe
  return d;
}
