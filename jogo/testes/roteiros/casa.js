// Geladeira, banheiro e guarda-roupa.
estado.missoes['pao-da-mae'] = 1;
estado.marcas.acordou = true;
document.getElementById('joga').click();
await espera(500);
const vai = (x, z, yaw) => {
  J.poe(...W(x, z), yaw);
  robo.roda(0.4);
  return robo.usa();
};
const f = estado.corpo.fome;
vai(-18.9, 32.6, 1.57);
robo.roda(3);
confere('comeu em casa', estado.corpo.fome > f, estado.corpo.fome.toFixed(0));
estado.corpo.aperto = 90;
vai(-20.6, 36.4, 0);
for (let i = 0; i < 30; i++) {
  robo.roda(0.2);
  await espera(90);
}
confere('foi ao banheiro', estado.corpo.aperto < 10 && jogo.travas === 0, estado.corpo.aperto.toFixed(0));
vai(-24.4, 34.6, -1.57);
await espera(300);
confere('abriu o guarda-roupa', jogo.cartaoAberto || !document.getElementById('tela').hidden);
await retrato('roupa');
