// A conta do que a parede da frente esconde: some o que está atrás, fica o que está do lado, em cima ou na frente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tapa, olhaEmVolta, escapa, avista } from '../../src/grafico/horizonte.js';
import { altura } from '../../src/mundo/mapa/mapa.js';

// uma casa de 10 × 8 × 6 metros, 20 metros ao norte de quem olha, num canto plano e sem mais nada
const X = 4000;
const Z = 4000;
const chao = altura(X, Z);
tapa(X - 5, chao, Z + 20, X + 5, chao + 6, Z + 28);
olhaEmVolta(X, chao + 1.7, Z, 470);
const caixa = (x0, y0, z0, x1, y1, z1) => new Float32Array([X + x0, chao + y0, Z + z0, X + x1, chao + y1, Z + z1]);

test('atrás da casa some; do lado, em cima e na frente fica', () => {
  assert.equal(escapa(caixa(-3, 0, 45, 3, 4, 50), 0), false, 'casa baixa atrás');
  assert.equal(escapa(caixa(-3, 0, 45, 3, 40, 50), 0), true, 'prédio alto atrás passa por cima');
  assert.equal(escapa(caixa(20, 0, 45, 26, 4, 50), 0), true, 'do lado');
  assert.equal(escapa(caixa(-3, 0, 8, 3, 4, 12), 0), true, 'na frente');
  assert.equal(escapa(caixa(-3, 0, -50, 3, 4, -45), 0), true, 'nas costas');
  assert.equal(escapa(caixa(-30, 0, 45, 30, 4, 50), 0), true, 'mais larga que a casa: sobra dos lados');
});
test('gente e carro seguem a mesma regra', () => {
  assert.equal(avista(X, Z + 45, 0.6, chao + 1.8), false);
  assert.equal(avista(X + 25, Z + 45, 0.6, chao + 1.8), true);
  assert.equal(
    avista(X, Z + 24, 0.6, chao + 1.8),
    true,
    'dentro da casa quem decide é a parede desenhada, não a conta',
  );
});
test('volume suspenso ou miúdo não esconde nada', () => {
  tapa(X - 5, chao + 3, Z - 30, X + 5, chao + 9, Z - 22); // marquise
  tapa(X + 60, chao, Z - 1, X + 61, chao + 6, Z + 1); // poste gordo
  olhaEmVolta(X, chao + 1.6, Z, 470);
  assert.equal(avista(X, Z - 60, 0.6, chao + 1.8), true);
  assert.equal(avista(X + 90, Z, 0.6, chao + 1.8), true);
});
test('com a tela apontada, só o que ela mostra entra na conta', () => {
  olhaEmVolta(X, chao + 1.65, Z, 470, 0, 0.7); // olhando para a casa
  assert.equal(escapa(caixa(-3, 0, 45, 3, 4, 50), 0), false, 'atrás da casa continua escondido');
  assert.equal(escapa(caixa(20, 0, 45, 26, 4, 50), 0), true, 'do lado aparece');
  assert.equal(escapa(caixa(-3, 0, -50, 3, 4, -45), 0), true, 'fora da tela quem corta é a câmera');
  olhaEmVolta(X, chao + 1.65, Z, 470, Math.PI, 0.7); // deu as costas
  assert.equal(avista(X, Z + 45, 0.6, chao + 1.8), true, 'fora do leque conta como à vista');
  olhaEmVolta(X, chao + 1.65, Z, 470, -0.3, 0.7); // virou de volta: a conta tem que ser refeita mesmo parado
  assert.equal(avista(X, Z + 45, 0.6, chao + 1.8), false, 'e volta a esconder');
});
