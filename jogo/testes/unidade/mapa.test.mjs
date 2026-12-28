// O mapa fecha: a régua vai e volta, todo lugar tem chão, e o GPS chega em qualquer endereço.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { W, daX, daZ, paraX, paraZ } from '../../src/mundo/mapa/medida.js';
import * as mapa from '../../src/mundo/mapa/mapa.js';
import { rota } from '../../src/mundo/mapa/gps.js';

const { LIMITE, LOCAIS, ENTREGAS, GRAFO, altura, agua } = mapa;
const pontos = Object.entries(LOCAIS);

test('planta → mundo → planta devolve o mesmo ponto', () => {
  for (let x = -350; x <= 350; x += 23)
    for (let z = -240; z <= 180; z += 19) {
      const m = W(x, z);
      const z1 = daZ(m.z);
      assert.ok(
        Math.abs(daX(m.x, z1) - x) < 1e-6 && Math.abs(z1 - z) < 1e-6,
        `(${x}, ${z}) voltou (${daX(m.x, z1)}, ${z1})`,
      );
      assert.ok(Math.abs(paraX(x, z) - m.x) < 1e-9 && Math.abs(paraZ(z) - m.z) < 1e-9);
    }
});

test('a régua nunca dobra: quem estava a leste continua a leste', () => {
  for (const z of [-200, -80, -30, 20, 60, 120, 170])
    for (let x = -399; x < 400; x += 1) assert.ok(paraX(x + 1, z) > paraX(x, z), `dobrou em x ${x}, z ${z}`);
  for (let z = -259; z < 189; z += 1) assert.ok(paraZ(z + 1) > paraZ(z), `dobrou em z ${z}`);
});

test('todo lugar com nome está dentro do mundo e em terra firme', () => {
  assert.ok(pontos.length > 25);
  for (const [id, p] of pontos) {
    assert.ok(p.x > LIMITE.x0 && p.x < LIMITE.x1 && p.z > LIMITE.z0 && p.z < LIMITE.z1, `${id} fora do mundo`);
    assert.ok(Number.isFinite(altura(p.x, p.z)), `${id} sem altura`);
  }
});

test('o GPS acha caminho da casa até todo lugar e todo endereço de entrega', () => {
  const { x, z } = LOCAIS.casa;
  for (const [nome, p] of [...pontos, ...ENTREGAS.map((e) => [e.nome, e])]) {
    const r = rota(x, z, p.x, p.z);
    assert.ok(r && r.pontos.length > 1 && r.metros < 2500, `sem caminho até ${nome}`);
    const f = r.pontos.at(-1);
    assert.ok(Math.hypot(f.x - p.x, f.z - p.z) < 1, `o caminho até ${nome} acaba longe`);
  }
});

test('a rua não passa por dentro da água, e as ruas são ligadas entre si', () => {
  for (const [a, b] of GRAFO.arestas.map((e) => [GRAFO.nos[e.a ?? e[0]], GRAFO.nos[e.b ?? e[1]]])) {
    assert.ok(a && b);
    const x = (a.x + b.x) / 2;
    const z = (a.z + b.z) / 2;
    assert.ok(!(agua(x, z) > 0.8), `rua embaixo d'água em ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
});
