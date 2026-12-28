// tela: {"w":844,"h":390,"toque":true}
// Mapa grande: abre tocando no mapinha, arrasta, aproxima, escolhe missão, marca no GPS e chega.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = { vezes: 1 };
estado.missoes['bolo-da-lurdes'] = { vezes: 1 };
document.getElementById('joga').click();
await espera(500);
const q = (i) => document.getElementById(i);
const M = jogo.mapao;
const meio = (e) => {
  const b = e.getBoundingClientRect();
  return [b.left + b.width / 2, b.top + b.height / 2];
};
J.poe(...W(-14, 26), 1.571);
jogo.camera.corta(1.571);
robo.roda(1);
await retrato('rua');
confere(
  'alfinete em cima de quem tem missão',
  [...document.querySelectorAll('.pino')].some((e) => !e.hidden),
);
confere('nome da rua', tem('rua') === 'Rua Maracujá', tem('rua'));
await dedo(...meio(q('mapa')));
robo.roda(0.1);
confere('abre tocando no mapinha', M.aberto && !q('mapao').hidden);
M.desenha();
await foto('aberto');
const t0 = estado.tempo.hora;
robo.roda(1);
confere('o jogo espera', estado.tempo.hora === t0);
const x0 = M.x;
const z0 = M.z;
await puxa(600, 200, 470, 260);
await espera(60);
confere('arrasta', M.x > x0 + 20 && M.z < z0 - 8, `${(M.x - x0).toFixed(0)}, ${(M.z - z0).toFixed(0)}`);
const k0 = M.k;
await dedo(...meio(q('mapao-mais')));
await dedo(...meio(q('mapao-mais')));
confere('aproxima', M.k > k0 * 1.8, M.k.toFixed(1));
await dedo(...meio(q('mapao-eu')));
confere('volta para mim', Math.hypot(M.x - J.x, M.z - J.z) < 1);
const pino = M.pinos.find((p) => p.missoes);
confere(
  'tem missão no mapa',
  !!pino,
  M.pinos
    .filter((p) => p.missoes)
    .map((p) => p.nome)
    .join(', '),
);
M.x = pino.x - 20;
M.z = pino.z;
M.desenha();
await dedo(...M._tela(pino));
await espera(60);
M.desenha();
await foto('missao');
confere('cartão da missão', tem('mapao-cartao').includes(pino.nome), tem('mapao-cartao').slice(0, 120));
q('mapao-cartao').querySelector('button').click();
confere('marca no GPS', !!estado.celular.destino, estado.celular.destino?.nome);
M.desenha();
await foto('rota');
M.k = 1.0;
M.x = 0;
M.z = -40;
M.zoom(1);
M.desenha();
await foto('longe');
for (const b of q('mapao-filtros').children) if (b.textContent.startsWith('Lugares')) b.click();
confere('filtro esconde', M.some.has('lugares'));
q('mapao-filtros').children;
M.some.delete('lugares');
estado.celular.destino = null;
M.sel = null;
M.k = 3;
M.x = 60;
M.z = 24;
M.desenha();
await dedo(422, 195);
await espera(50);
confere('toque na rua marca', !!estado.celular.destino, JSON.stringify(estado.celular.destino));
estado.celular.destino = { x: 27, z: 23, nome: 'Rua', r: 6 };
await dedo(...meio(q('mapao-fecha')));
confere('fecha', !M.aberto && !entrada.bloqueada);
robo.roda(0.6);
confere('traça a rota', jogo.rota?.length > 1, `${jogo.rota?.length} pontos`);
await retrato('gps');
robo.vai(27, 23, 4, 30);
robo.roda(0.8);
confere('chegou e desligou', !estado.celular.destino);
robo.aperta('mapa');
robo.roda(0.05);
confere('tecla M abre', M.aberto);
robo.aperta('mapa');
robo.roda(0.05);
confere('tecla M fecha', !M.aberto);
