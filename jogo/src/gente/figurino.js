// Figurino: transforma o visual de alguém (o mesmo `v` de personagens.js, tipos.js e vida/visual.js) nas peças de estúdio.
// Lá a roupa tem nome de gente (camiseta, jeans, chinelo); aqui cada nome vira uma peça do pacote, conforme o sexo e o que vai junto.
import * as THREE from 'three';
import { G } from './esqueleto.js';
import { perfilDe } from './encosto.js';

/** Blusas: [homem, mulher]. */
const CIMA = {
  camiseta: ['h-camiseta', 'm-babylook'],
  polo: ['h-polo', 'm-camisa'],
  regata: ['h-regata', 'm-academia'],
  botao: ['h-camisa', 'm-camisa'],
  camisa: ['h-social', 'm-social'],
  jaqueta: ['h-vento', 'm-moletom'],
  canguru: ['h-canguru', 'm-moletom'],
  moletom: ['h-canguru', 'm-moletom'],
  terno: ['h-terno', 'm-blazer'],
  blusa: ['h-henley', 'm-social'],
  cropped: ['h-regata', 'm-regata'],
  dupla: ['h-regata', 'm-regata'], // regata por cima de outra: cor1 é a de baixo
  tunica: ['h-camiseta', 'm-alcinha'],
  estampada: ['h-camisa', 'm-estampada'],
  sueter: ['h-henley', 'm-sueter'],
  dobrada: ['h-dobrada', 'm-camisa'],
  aberto: ['h-aberto', 'm-moletom'],
  agasalho: ['h-agasalho', 'm-moletom'],
  vento: ['h-vento', 'm-moletom'],
  farda: ['h-farda', 'm-camisa'],
  gari: ['h-gari', 'm-moletom'],
  obra: ['h-obra', 'm-moletom'],
  vestido: ['h-camiseta', 'm-vestido'], // a perna vem de m-pernas
  avental: ['h-dobrada', 'm-avental'],
  nu: ['h-nu', 'm-academia'],
};
const BAIXO = {
  jeans: ['h-jeans', 'm-jeans'],
  alfaiate: ['h-social', 'm-social'],
  agasalho: ['h-agasalho', 'm-legging'],
  legging: ['h-agasalho', 'm-legging'],
  bermuda: ['h-bermuda', 'm-bermuda'],
  bermudaJeans: ['h-bermuda', 'm-bermuda'],
  short: ['h-esporte', 'm-short'],
  saia: ['h-bermuda', 'm-minissaia'],
  saiaLonga: ['h-social', 'm-saialapis'],
  saiaJeans: ['h-bermuda', 'm-saiajeans'],
  claro: ['h-jeans', 'm-jeansclaro'],
  escuro: ['h-jeansescuro', 'm-jeans'],
  cargo: ['h-cargo', 'm-legging'],
  preta: ['h-social', 'm-preta'],
  calcao: ['h-calcao', 'm-bermuda'],
  farda: ['h-farda', 'm-social'],
  obra: ['h-obra', 'm-legging'],
};
/** Sapato: de que calça ele vem. Quem está de perna de fora troca a calça junto, porque a perna e o pé são uma peça só. */
const PE = {
  tenis: ['h-jeans', 'm-legging'],
  mola: ['h-cargo', 'm-legging'],
  sapato: ['h-social', 'm-social'],
  bota: ['h-obra', 'm-jeans'],
  salto: ['h-social', 'm-minissaia'],
  sapatilha: ['h-social', 'm-jeansclaro'],
  baixinho: ['h-social', 'm-preta'],
  chuteira: ['h-calcao', 'm-bermuda'],
  coturno: ['h-farda', 'm-jeans'],
  chinelo: ['h-chinelo', 'm-short'],
};
/** Perna de fora: com que sapatos a peça combina, porque o tornozelo de cada um termina numa altura. O primeiro é o dela. */
const DE_FORA = {
  'h-bermuda': ['h-bermuda'],
  'h-esporte': ['h-esporte'],
  'h-calcao': ['h-calcao'],
  'h-chinelo': ['h-chinelo'],
  'm-short': ['m-short', 'm-bermuda', 'm-minissaia'],
  'm-pernas': ['m-short', 'm-bermuda', 'm-minissaia'],
  'm-bermuda': ['m-bermuda'],
  'm-minissaia': ['m-minissaia'],
  'm-saiajeans': ['m-saiajeans', 'm-minissaia'],
  'm-saialapis': ['m-saialapis', 'm-minissaia'],
};

const k0 = new THREE.Color();
const cores = new Map();
export const lin = (h) => {
  let c = cores.get(h);
  if (!c) {
    k0.set(h);
    cores.set(h, (c = [k0.r, k0.g, k0.b]));
  }
  return c;
};
/** O tom que a gente escolhe é o que se vê; a luz quente do jogo puxa para o laranja, então a tinta entra um pouco mais fria. */
export const tomDePele = (h) => {
  const c = lin(h);
  const m = (c[0] + c[1] + c[2]) / 3;
  return [m + (c[0] - m) * 0.8, m + (c[1] - m) * 0.8 + 0.002, m + (c[2] - m) * 0.8];
};
/** Nome comum ou nome de peça → nome da peça de estúdio. */
const acha = (mapa, nome, s) => mapa[nome]?.[s] ?? nome;
const vezes = (cor, [r, g, b, k]) => (cor ? lin(cor).map((x) => x * k) : [r * k, g * k, b * k]);
/** Três cores num número só (ver `aperta` em estudio-shader.js). */
const aperta = ([r, g, b]) =>
  [r, g, b].reduce((s, x, i) => s + Math.round(Math.sqrt(Math.min(1, x / 5)) * 255) * 256 ** i, 0);

/** Devolve { casas: [blusa, calça, sapato, cabeça], s, d: ficha fixa a partir de G.ROUPA } ou null se a cabeça não é de estúdio. */
export function figurino(E, v) {
  const ca = E.qual.get('cabeca/' + v.cabeca);
  if (ca === undefined) return null;
  const s = E.pecas[ca].s;
  const cima = acha(CIMA, v.cima?.peca ?? 'nu', s);
  let baixo =
    cima === 'm-avental' ? null : cima === 'm-vestido' ? 'm-pernas' : acha(BAIXO, v.baixo?.peca ?? 'jeans', s);
  let pe = baixo && acha(PE, v.pe?.peca ?? 'tenis', s);
  if (pe === 'h-chinelo') baixo = pe; // homem de chinelo anda de perna de fora
  const cabe = DE_FORA[baixo];
  if (pe === 'm-legging' && cabe?.includes('m-bermuda')) pe = 'm-bermuda'; // tênis para perna de fora
  if (cabe ? !cabe.includes(pe) : pe === 'm-short') pe = cabe ? cabe[0] : 'm-jeansclaro';
  const casas = [cima, baixo, pe].map((n, i) => (n ? (E.qual.get((i ? 'baixo/' : 'cima/') + n) ?? -1) : -1));
  casas.push(ca);
  const d = new Float32Array((G.FORMA + 1 - G.ROUPA) * 4);
  const tinta = [
    [v.cima?.cor, v.cima?.cor1 ?? v.cima?.cor2, v.cima?.cor3],
    [v.baixo?.cor],
    [null, v.pe?.cor],
    [v.cabelo ?? '#14100f'],
  ];
  for (let k = 0; k < 4; k++) {
    if (casas[k] < 0) continue;
    const { cor } = E.pecas[casas[k]];
    const o = k * 12;
    if (cor[0]) d.set(vezes(tinta[k][0], cor[0]), o);
    if (cor[1]) d.set(vezes(tinta[k][1], cor[1]), o + 4);
    if (cor[2]) d[o + 3] = aperta(vezes(tinta[k][2], cor[2]));
    d[o + 8] = casas[k];
    d[o + 11] = cor.pele?.[3] ?? 1;
  }
  const est = (d2, t) => d.set(d2, (t - G.ROUPA) * 4);
  const pano = v.cima?.pano ? E.panos.pano(v.cima.pano) : -1;
  est([...lin(v.cima?.cor2 ?? '#eeeeee'), pano], G.PANO);
  est([...lin(v.cima?.cor3 ?? '#101012'), v.cima?.asp ?? 0.88], G.PANO + 1);
  est([...E.pecas[ca].olhos[0], v.mascara ? Math.max(1, aperta(lin(v.mascara))) : 0], G.OLHO);
  est([v.corpo ?? 0, v.quadril ?? 0, v.busto ?? 0, s], G.FORMA);
  return {
    casas,
    s,
    d,
    cranio: E.pecas[ca].cranio,
    olho: E.pecas[ca].olhos[0][1],
    semFio: !!v.mascara,
    perfil: perfilDe(E.perfis[casas[0]], E.perfis[casas[1]], v.corpo ?? 0, v.quadril ?? 0),
  };
}
