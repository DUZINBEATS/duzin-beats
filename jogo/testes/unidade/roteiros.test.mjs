// Todo roteiro compila com os mesmos nomes que o jogar.mjs entrega: pega nome repetido antes de abrir o navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DENTRO } from '../ajudantes.mjs';

const PASTA = new URL('../roteiros/', import.meta.url);
const Roteiro = Object.getPrototypeOf(async function () {}).constructor;

for (const f of readdirSync(PASTA))
  test(`roteiro ${f}`, () => {
    const texto = readFileSync(new URL(f, PASTA), 'utf8');
    for (const parte of texto.split(/^\/\/ recarrega$/m)) assert.doesNotThrow(() => new Roteiro(...DENTRO, parte));
    assert.match(texto, /confere\(/, 'roteiro que não confere nada');
  });
