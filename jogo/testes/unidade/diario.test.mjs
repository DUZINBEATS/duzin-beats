// A caixa-preta: culpa o quadro de antes, separa jogo de placa e não confunde pausa com travada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { anota, acabou, confere, conta, travadas } from '../../src/nucleo/diario.js';

const HORA = 1000 / 60;
test('quadro no tempo não vira queixa', () => {
  acabou(5);
  assert.equal(confere(17, HORA, 0, 'rua'), null);
  assert.equal(confere(34, HORA, 0, 'rua'), null, 'um quadro perdido ainda não é travada');
  assert.equal(travadas.length, 0);
});
test('a culpa é do quadro que acabou, com o serviço mais demorado na frente', () => {
  anota('imagem nova');
  anota('gravar o progresso', 62);
  acabou(90);
  anota('isto já é do quadro seguinte', 99);
  const v = confere(120, HORA, 1000, 'Rua Maracujá');
  assert.equal(conta(v), 'travou 120 ms · jogo 90 ms no desenho (gravar o progresso 62, imagem nova)');
  assert.equal(v.onde, 'Rua Maracujá');
});
test('processador folgado: quem segurou foi a placa ou o celular', () => {
  for (let i = 0; i < 4; i++) acabou(8);
  assert.equal(conta(confere(200, HORA, 2000, 'rua')), 'travou 200 ms · placa ou celular');
});
test('diz se o tempo foi nas regras ou no desenho', () => {
  acabou(70, 60);
  assert.equal(conta(confere(90, HORA, 3000, 'rua')), 'travou 90 ms · jogo 70 ms nas regras');
  acabou(70, 10);
  assert.equal(conta(confere(90, HORA, 3000, 'rua')), 'travou 90 ms · jogo 70 ms no desenho');
});
test('a placa engasga até dois quadros depois do culpado, e depois o serviço é esquecido', () => {
  for (let i = 0; i < 3; i++) acabou(5);
  anota('roupa de perto');
  acabou(6);
  acabou(5);
  acabou(5);
  assert.deepEqual(confere(80, HORA, 4000, 'rua').notas, ['roupa de perto']);
  acabou(5);
  assert.deepEqual(confere(80, HORA, 4100, 'rua').notas, []);
});
test('voltar de outro aplicativo não conta, e a lista não cresce sem fim', () => {
  assert.equal(confere(9000, HORA, 0, 'rua'), null);
  for (let i = 0; i < 40; i++) confere(100, HORA, i, 'rua');
  assert.equal(travadas.length, 12);
});
test('lista cheia: a travada grande fica, a pequena mais velha sai', () => {
  confere(900, HORA, 100, 'morro');
  for (let i = 0; i < 30; i++) confere(60 + i, HORA, 200 + i, 'rua');
  assert.equal(travadas.length, 12);
  assert.ok(travadas.some((v) => v.ms === 900 && v.onde === 'morro'));
  assert.equal(travadas[0].t, 229); // a que acabou de acontecer está sempre na frente
});
