// Pagar a luz e fazer uma entrega avulsa da padaria.
Object.assign(estado.missoes, { 'pao-da-mae': 1, 'bolo-da-lurdes': 1 });
estado.marcas.acordou = true;
estado.marcas.luzVence = 7;
estado.dinheiro = 19000;
document.getElementById('joga').click();
await espera(500);
robo.roda(0.6);
J.poe(...W(-20.9, 31.9), Math.PI);
robo.roda(0.5);
robo.usa();
robo.conversa();
robo.roda(1);
confere('pagou a luz', !!estado.missoes['conta-de-luz'] && estado.dinheiro === 300, estado.dinheiro);
robo.cartao();
J.poe(...W(21, 28.9), 0);
robo.roda(0.5);
robo.usa();
confere('bico da padaria', jogo.missoes.atual?.m.id === 'bico-da-padaria');
robo.conversa();
const m = jogo.veiculo('magrela');
robo.vai(m.x + 0.8, m.z, 1);
robo.usa();
const r = robo.dirige({ vmax: 7.5, curva: 3.5, max: 110, cautela: 2.5, ate: () => jogo.missoes.atual?.i !== 2 });
robo.roda(1);
robo.conversa();
robo.roda(1);
confere(
  'entregou e recebeu',
  estado.dinheiro > 1500,
  `${r.t.toFixed(0)} s, ${estado.dinheiro}, etapa ${jogo.missoes.atual?.i ?? 'fim'}, tombos ${r.tombos}, ré ${r.res}, em ${J.onde.x.toFixed(0)}, ${J.onde.z.toFixed(0)}`,
);
