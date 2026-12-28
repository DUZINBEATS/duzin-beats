// O bolo da Dona Lurdes, de bicicleta até o mirante, e o convite do Zeca.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
document.getElementById('joga').click();
await espera(500);
J.poe(...W(21, 28.9), 0);
robo.roda(0.5);
robo.usa();
confere('Cida oferece o bolo', jogo.missoes.atual?.m.id === 'bolo-da-lurdes');
robo.conversa();
const m = jogo.veiculo('magrela');
robo.vai(m.x + 0.8, m.z, 1);
robo.usa();
confere('montou na Magrela', J.veiculo === m);
await retrato('saida');
const r = robo.dirige({ vmax: 7.5, curva: 3.5, max: 195, cautela: 2.5, ate: () => jogo.missoes.atual?.i !== 2 });
confere(
  'chegou no mirante a tempo',
  jogo.missoes.atual?.i === 3,
  `${r.t.toFixed(0)} s, bolo ${jogo.missoes.atual?.dados?.carga?.toFixed?.(0)}`,
);
robo.roda(1);
if (!jogo.dialogo.aberto) robo.usa();
await retrato('lurdes');
robo.conversa();
robo.roda(0.5);
if (J.veiculo) J.desmonta();
const z = jogo.pessoa('zeca');
robo.vai(z.x, z.z, 1.6);
robo.usa();
robo.roda(1.2);
confere('Zeca conversa', jogo.dialogo.aberto);
await retrato('zeca');
robo.conversa({ zeca: 'recusou' });
robo.roda(0.3);
J.poe(...W(21, 28.9), 0);
robo.roda(0.6);
robo.usa();
robo.conversa();
robo.roda(1);
confere('Cida pagou', !!estado.missoes['bolo-da-lurdes'] && estado.dinheiro > 3000, estado.dinheiro);
await retrato('fim');
