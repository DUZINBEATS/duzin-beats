// O jogo cabe no celular: nenhum número daqui sobe sem alguém decidir. Passou do teto? Ache o que engordou (npm run medir).
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
robo.roda(1);
jogo.desenha(0.033);
// programas: 53 porque a gente de estúdio trouxe três (corpo, fio e sombra), o carro de longe virou figura, com o dele,
// e a lente tem mais três (grão, borrão e tontura)
const TETO = { triangulos: 1.75e6, malhasMB: 62, folhasMB: 0.1, malhas: 420, texturas: 75, programas: 53 };
const peso = jogo.peso();
for (const [nome, teto] of Object.entries(TETO))
  confere(`${nome} até ${teto.toLocaleString('pt-BR')}`, peso[nome] <= teto, peso[nome].toLocaleString('pt-BR'));
const pagina = document.documentElement.outerHTML.length / 1048576;
confere('a página tem até 10 MB', pagina < 10, pagina.toFixed(1) + ' MB');

// andar e dirigir não podem deixar resto: depois de rodar bastante, o mesmo tanto de malha e de textura
J.poe(...W(-60, 14), Math.PI / 2);
robo.anda(W(60, 14)[0], W(60, 14)[1], 3, 40);
for (let i = 0; i < 30; i++) {
  jogo.passo(1 / 60);
  jogo.desenha(1 / 60);
}
const depois = jogo.peso();
confere(
  'nada vazou na placa',
  depois.malhas <= peso.malhas + 4 && depois.texturas <= peso.texturas + 4,
  JSON.stringify(depois),
);
confere('nenhuma folha ficou em dobro', depois.folhasMB <= 0.1, depois.folhasMB + ' MB');
