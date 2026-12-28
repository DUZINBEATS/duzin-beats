// Salvar, reabrir, tombo, batida e um minuto solto.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
estado.dinheiro = 7750;
document.getElementById('joga').click();
await espera(300);
J.poe(...W(60, 26), 0.5);
robo.roda(1);
jogo.pausa(true);
await espera(200);
// recarrega
confere('o botão diz Continuar', /Continuar/.test(tem('joga')), tem('joga'));
document.getElementById('joga').click();
await espera(300);
robo.roda(0.6);
confere(
  'voltou de onde parou',
  estado.dinheiro === 7750 && Math.abs(J.x - W(60, 26)[0]) < 1,
  `${estado.dinheiro}, ${J.x.toFixed(1)}`,
);
const m = jogo.poeVeiculo({ id: 'teste', modelo: 'ligeira', x: 66, z: 17.1, yaw: -1.57, dono: 'meu' });
J.monta(m);
let vm = 0;
robo.segura('acel');
robo.roda(2.6, () => {
  vm = Math.max(vm, m.v);
});
confere('a moto anda', vm > 12, (vm * 3.6).toFixed(0) + ' km/h');
robo.solta();
robo.roda(0.1);
m.tomba(1);
robo.roda(0.3);
confere('caiu da moto', !J.veiculo);
robo.roda(5);
confere('levantou', J.livre);
const c = jogo.poeVeiculo({ id: 'carro', modelo: 'tatu', x: 52, z: -62.6, yaw: Math.PI, dono: 'meu' });
J.monta(c);
robo.segura('acel');
robo.roda(3);
confere('bater amassa', (c.dano ?? 0) > 0, (c.dano ?? 0).toFixed(2));
robo.solta();
J.desmonta();
robo.roda(0.5);
confere('desceu', !J.veiculo);
robo.roda(50);
confere(
  'nada virou NaN',
  jogo.veiculos.every((v) => [v.x, v.y, v.z, v.yaw].every(Number.isFinite)) && Number.isFinite(J.x),
);
