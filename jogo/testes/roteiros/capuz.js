// tela: {"w":844,"h":390,"toque":true}
// O moletom preto de zíper: vende na loja, tem botão para o capuz e cobre o cabelo e o boné.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.comeca();
jogo.manual = true;
jogo.missoes.atual = null;
J.acao = null;
jogo.camera.solta(J);
J.poe(-44, 27, 0.35);
robo.roda(0.4);
const botao = document.getElementById('b-capuz');
const pinta = () => {
  for (let i = 0; i < 4; i++) jogo.desenha(1 / 60);
};
const usa = (peca) => (J.v.mais ?? []).some((x) => x.peca === peca);

pinta();
confere('sem moletom não tem botão', botao.hidden);
Object.assign(estado.visual, { camisa: 'moletom', cabeca: 'bone-patrao' });
J.veste();
robo.roda(0.3);
pinta();
confere('com moletom o botão aparece', !botao.hidden);
confere('capuz caído nas costas e boné na cabeça', usa('capuzCaido') && usa('bone') && !usa('capuz'));

robo.aperta('capuz');
robo.roda(1.3);
confere('capuz na cabeça tira o boné', usa('capuz') && !usa('bone') && !usa('capuzCaido') && estado.visual.capuz);
confere('depois do gesto ele volta a ficar livre', J.livre);
for (let i = 0; i < 3; i++) pinta();
confere('botão aceso', botao.classList.contains('liga'));
await foto('capuz');

// andando, é num puxão só: não para no meio da rua
entrada._alav.y = 1;
robo.roda(1.2);
const v = J.vel;
robo.aperta('capuz');
robo.roda(0.1);
confere('andando não para para tirar', v > 1 && J.vel > 1 && !estado.visual.capuz, `${v} ${J.vel}`);
entrada._alav.y = 0;
robo.roda(1);

// de capuz, quem conhece implica
robo.aperta('capuz');
robo.roda(1.2);
jogo._volta = 1;
jogo.papo('tiao');
robo.roda(0.1);
const disse = jogo.dialogo.fala?.texto ?? '';
confere('quem conhece fala do capuz', /tira isso/i.test(disse), disse);
robo.conversa(0);

// a touca cobre o rosto e convive com o capuz
estado.visual.cabeca = 'touca';
J.veste();
confere('touca com capuz', J.v.mascara && usa('capuz'));
estado.visual.camisa = 'camiseta-velha';
J.veste();
robo.roda(0.2);
pinta();
confere('sem a roupa, o capuz some junto', !usa('capuz') && botao.hidden);
