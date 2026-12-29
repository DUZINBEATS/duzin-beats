// Roupa, cabeça, acessório e estampa de cada pessoa têm que existir nos pacotes: nome errado deixa gente sem perna na rua.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { figurino } from '../../src/gente/figurino.js';
import { PERSONAGENS } from '../../src/gente/personagens.js';
import { FARDAS, TIPOS, sorteia } from '../../src/gente/tipos.js';

const RAIZ = new URL('../../', import.meta.url);
/** Só o cabeçalho do pacote: as fichas das peças. */
const fichas = (nome) => {
  const b = inflateRawSync(readFileSync(new URL(`assets/gente/${nome}.bin`, RAIZ)));
  return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))).meta;
};
const { pecas } = fichas('estudio');
const enfeites = fichas('enfeites').pecas;
const estampas = readFileSync(new URL('src/gente/panos.js', RAIZ), 'utf8');
const E = {
  pecas,
  qual: new Map(pecas.map((p, i) => [p.tipo + '/' + p.id, i])),
  perfis: pecas.map(() => new Float32Array(17 * 32)),
  panos: { pano: (n) => assert.match(estampas, new RegExp(`^  ${n}\\(d`, 'm'), 'estampa ' + n) ?? 1 },
};
const confere = (quem, v) => {
  const r = figurino(E, v);
  assert.ok(r, `${quem}: cabeça ${v.cabeca} não está no pacote`);
  const [blusa, calca, pe] = r.casas;
  assert.ok(blusa >= 0, `${quem}: blusa ${v.cima?.peca}`);
  // só o avental comprido vem com perna e pé na mesma peça
  if (pecas[blusa].id !== 'm-avental') assert.ok(calca >= 0 && pe >= 0, `${quem}: ${v.baixo?.peca}, ${v.pe?.peca}`);
  for (const i of [blusa, calca, pe])
    if (i >= 0) assert.equal(pecas[i].s, r.s, `${quem}: ${pecas[i].id} é do outro corpo`);
  for (const { peca } of v.mais ?? [])
    assert.ok(peca + 'H' in enfeites || peca + 'M' in enfeites, `${quem}: acessório ${peca}`);
};

test('toda pessoa com nome se veste com peça que existe', () => {
  for (const [id, { v }] of Object.entries(PERSONAGENS)) if (v?.cabeca) confere(id, v);
});

test('quem é sorteado para a rua também', () => {
  for (const tipo of Object.keys(TIPOS)) for (let s = 0; s < 60; s++) confere(`${tipo} ${s}`, sorteia(tipo, s));
  for (const farda of Object.keys(FARDAS))
    for (let s = 0; s < 20; s++) confere(farda, sorteia('trabalhador', s, farda));
});
