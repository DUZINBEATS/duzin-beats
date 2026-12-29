// Colisão contínua: nada atravessa parede, por mais rápido que ande e por mais devagar que o celular esteja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { poeCaixa, varre, anda, moveis } from '../../src/mundo/mapa/colisao.js';

// um canto vazio do mundo, longe de tudo
const X = 6000;
const Z = 6000;
const muro = poeCaixa(X - 40, X + 40, Z, Z + 0.12); // muro de 12 centímetros
const poste = poeCaixa(X + 100, X + 100.2, Z, Z + 0.2);

test('moto a 30 m/s não passa pelo muro, com o quadro liso ou travado', () => {
  for (const qps of [60, 30, 15, 8, 4])
    for (const z of [0.5, 1.3, 2.9, 7.4]) {
      const p = anda(X, Z - z, 0, 30 / qps, 0.38, 0, null, 1 / qps);
      assert.ok(p.z <= Z - 0.379 || p.z < Z - z + 30 / qps + 1e-6, `${qps} qps: parou em ${p.z - Z}`);
      assert.ok(p.z < Z, `${qps} qps, saindo de ${z} m: atravessou`);
    }
});
test('de lado ela raspa e continua; por perto ela passa sem encostar', () => {
  const raspa = anda(X, Z - 0.5, 6, 3, 0.38, 0, null, 0.2);
  assert.ok(raspa.bateu && raspa.z < Z - 0.37 && raspa.x > X + 5, 'escorrega pelo muro');
  assert.equal(varre(X + 98, Z + 0.7, 4, 0, 0.38, 0), 1, 'passou a 12 cm do poste');
  assert.ok(varre(X + 98, Z + 0.5, 4, 0, 0.38, 0) < 1, 'a 10 cm a menos ela pega no canto do poste');
  assert.equal(varre(X, Z - 5, 0, 10, 0.38, muro.topo + 1), 1, 'por cima do muro não conta');
});
test('já encostado, sair ou raspar é livre; entrar com tudo não é', () => {
  assert.equal(varre(X, Z - 0.38, 3, -1, 0.38, 0), 1);
  assert.equal(varre(X, Z - 0.38, 0, 3, 0.38, 0), 0);
});
test('carro que vem de frente: a velocidade dele entra na conta', () => {
  moveis.push({ x: X, z: Z + 200, r: 0.2, w: 0.8, t: 2, f: 2, s: 0, c: -1, vx: 0, vz: -20, dono: {} });
  const parado = varre(X, Z + 180, 0, 15, 0.38, 0, null, 0);
  const vindo = varre(X, Z + 180, 0, 15, 0.38, 0, null, 0.5);
  moveis.length = 0;
  assert.equal(parado, 1);
  assert.ok(vindo < 0.75 && vindo > 0.6, `encosta em ${vindo}`);
});
test('a conta exata bate com andar de milímetro em milímetro', () => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const dist = (x, z) =>
    Math.hypot(Math.max(0, Math.abs(x - X - 100.1) - 0.1), Math.max(0, Math.abs(z - Z - 0.1) - 0.1));
  assert.ok(poste);
  for (let k = 0; k < 400; k++) {
    const x = X + 100 + r() * 3;
    const z = Z + r() * 3;
    if (dist(x, z) < 0.42) continue;
    const dx = r() * 5;
    const dz = r() * 5;
    const t = varre(x, z, dx, dz, 0.4, 0);
    let q = 1;
    for (let i = 0; i <= 5000; i++)
      if (dist(x + (dx * i) / 5000, z + (dz * i) / 5000) < 0.4) {
        q = i / 5000;
        break;
      }
    assert.ok(Math.abs(t - q) < 0.02 || (q === 1 && t > 0.98), `caso ${k}: ${t} × ${q}`);
  }
});
