// tela: {"w":844,"h":390,"toque":true}
// A represa funciona de ponta a ponta: jet alugado, passeio de lancha, Biscoito, pulseira do Boia Bar, camarote, catraca do poço e portão.
estado.marcas.acordou = true;
jogo.comeca();
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
J.acao = null;
jogo.camera.solta(J);
jogo.trava(false);
jogo.semTela = false;
const R = jogo.represa;
const clica = (t, raiz = '#tela') => {
  const b = [...document.querySelectorAll(raiz + ' button')].find((q) => q.textContent.includes(t));
  if (!b) throw new Error(`sem botão ${t}`);
  b.click();
};
const leva = (x, z, yaw = 0) => {
  J.poe(x, z, yaw);
  robo.roda(0.4);
};
const rotulo = () => jogo.contexto?.rotulo ?? null;
const hora = (h) => {
  estado.tempo.hora = h;
  jogo.corpo.hInt = h;
  robo.roda(0.2);
};
Object.assign(estado.corpo, { fome: 90, aperto: 5, alcool: 0 });
hora(15);

// 1. jet: sem dinheiro não aluga, bêbado também não
const M = R.marina;
estado.dinheiro = 3000;
leva(535.2, -8.25, Math.PI);
confere('a Keila atende no balcão', rotulo()?.startsWith('FALAR COM KEILA'), rotulo());
jogo.contexto.faz();
robo.roda(0.2);
while (!jogo.dialogo.fala?.opcoes) jogo.dialogo.avanca();
confere('sem noventa reais a opção fica trancada', jogo.dialogo.fala.opcoes[0].trava() === true);
robo.conversa(9);
estado.dinheiro = 100000;
estado.corpo.alcool = 30;
M.keila();
robo.conversa();
robo.roda(0.3);
confere('bebeu, não pilota', !M.aluguel && estado.dinheiro === 100000);
estado.corpo.alcool = 0;

// 2. aluga, roda no lago, passa do tempo, devolve no píer
M.keila();
robo.conversa(0);
robo.roda(0.3);
const A = M.aluguel;
confere('pagou noventa e o jet é dele', !!A && estado.dinheiro === 91000 && jogo.tarefa?.texto.includes('jet'));
confere(
  'as três vagas têm água de verdade',
  M.jets.every((v) => mundo.agua(v.x, v.z) > 1),
);
leva(A.v.x, A.v.z + 2.6, Math.PI);
confere('do píer dá para subir', rotulo() === 'SUBIR NO JET DA KEILA', rotulo());
robo.usa();
robo.roda(2.4);
confere('montado, o relógio corre', J.veiculo === A.v && A.fase === 'usa' && A.resta < 180);
robo.segura('acel');
robo.roda(6);
robo.solta();
confere('o jet anda de verdade', Math.hypot(J.x - A.vaga.x, J.z - A.vaga.z) > 45 && J.y < 0, J.z.toFixed(1));
A.v.leva(620, -45, 0); // no embalo ele iria até a pedra
robo.roda(185, () => (A.fase === 'usa' ? undefined : false));
confere('acabou o tempo: tem quarenta segundos para voltar', A.fase === 'volta' && A.resta > 38);
robo.roda(42, () => (A.fase === 'volta' ? undefined : false));
robo.roda(8);
A.v.leva(A.vaga.x + 1.5, A.vaga.z - 5, 0.6);
robo.roda(0.4);
confere('perto da vaga ele devolve', rotulo() === 'DEVOLVER O JET', rotulo());
const antes = estado.dinheiro;
jogo.contexto.faz();
robo.roda(7);
confere(
  'cobrou a hora extra',
  antes - estado.dinheiro >= 700 && antes - estado.dinheiro < 1200,
  antes - estado.dinheiro,
);
confere(
  'ele ficou em pé no píer e o jet voltou para a vaga',
  !J.veiculo && J.y > -0.1 && !M.aluguel && !M.chega && !jogo.tarefa && M.barcos.every((b) => !b.escondido),
  `${J.x.toFixed(1)} ${J.y.toFixed(2)} ${J.z.toFixed(1)}`,
);

// 3. largou o jet no meio do lago: a Keila busca e cobra
M.aluga();
const B = M.aluguel;
J.monta(B.v);
robo.roda(0.3);
B.v.leva(650, -85, 0);
robo.roda(0.2);
J.veiculo = null;
leva(530, 5, 0);
const d0 = estado.dinheiro;
robo.roda(16);
confere('abandonou: resgate de cinquenta', !M.aluguel && d0 - estado.dinheiro === 5000, d0 - estado.dinheiro);

// 4. passeio do Divino: vai até o cânion sozinho, tira a foto, posta e volta para o cais
const P = R.passeio;
let batidas = 0;
eventos.em('batida', (e) => e.veiculo === P.v && e.forca > 0.35 && batidas++);
P.embarca(false);
await ate(() => P.v && J.veiculo === P.v);
await clareou();
confere('ele vai de passageiro, o Divino pilota', !!J.banco && !!P.v.guia && jogo.pessoa('divino').some === true);
const dur = robo.roda(100, () => (P.saindo ? false : undefined));
confere(
  'chega ao fundo do cânion sem ralar a lancha',
  P.saindo && dur > 40 && dur < 90 && batidas === 0,
  `${dur.toFixed(0)} s, ${batidas} batidas`,
);
jogo.manual = true;
for (let k = 0; k < 24; k++) {
  jogo.passo(1 / 6);
  if (k > 12) jogo.desenha(1 / 60);
}
await foto('represa-canion');
await ate(() => document.querySelector('.legendas'));
confere('a foto abre o Biscoito com três legendas', document.querySelectorAll('.legendas button').length === 3);
clica('boleto');
await ate(() => !P.v);
await clareou();
const Rd = estado.rede;
confere(
  'postou: ganhou seguidor e a mãe comentou',
  Rd.seguidores > 30 && Rd.posts.length === 1 && Rd.posts[0].falas.length > 0,
);
confere(
  'voltou para o cais e o Divino para o balcão',
  !J.veiculo && Math.abs(J.x - 530.4) < 1 && !jogo.pessoa('divino').some,
);
confere(
  'no mesmo dia o mesmo lugar não rende de novo',
  jogo.rede.rende('canion') === 0 && jogo.rede.rende('poco') > 40,
);
robo.roda(1);
jogo.celular.abre('biscoito');
confere(
  'o aplicativo mostra a foto e os comentários',
  !!document.querySelector('#celular .post') && /seguidores/.test(document.getElementById('celular').textContent),
);
await foto('represa-biscoito');
jogo.celular.fecha();
estado.rede.posts[0].dia = -6;
const seg = Rd.seguidores;
eventos.emite('dia', { dia: estado.tempo.dia + 1 });
confere('sumiu da rede, perde seguidor', Rd.seguidores < seg, `${seg} → ${Rd.seguidores}`);

// 4b. quem não pilota vai de carona até o poço e volta
P.carona();
await ate(() => P.espera);
await clareou();
robo.roda(0.5);
confere(
  'o Divino deixa no trapiche e espera',
  J.x > 623 && J.y > -0.6 && jogo.pessoa('divino').some === true,
  `${J.x.toFixed(1)} ${J.y.toFixed(2)}`,
);
const q = J.x;
leva(622.1, -109, Math.PI);
robo.vai(q, -97.6, 1, 20);
confere(
  'na volta é só chegar perto',
  rotulo() === 'VOLTAR COM O DIVINO',
  `${rotulo()} em ${J.x.toFixed(1)} ${J.z.toFixed(1)}`,
);
jogo.contexto.faz();
await ate(() => !P.v);
await clareou();
confere('e ele volta para a marina', Math.abs(J.z + 8.25) < 1 && !jogo.pessoa('divino').some);

// 5. pulseira: de chinelo ela cobra mais; a placa manda
const Bar = R.bar;
estado.dinheiro = 100000;
leva(688.5, 18, Math.PI);
robo.anda(688.5, 6, 0.8, 5);
confere('sem pulseira a passarela não abre', J.z > 15.4, J.z.toFixed(1));
Bar.tati();
robo.conversa(0);
robo.roda(5);
confere('reclamou do preço e pagou o da placa', Bar.pago && estado.dinheiro === 92000, estado.dinheiro);
leva(688.5, 18, Math.PI);
robo.anda(688.5, -34, 1, 60);
confere(
  'com pulseira ele chega ao bar a pé',
  J.z < -32 && Math.abs(J.y + 0.34) < 0.2,
  `${J.z.toFixed(1)} ${J.y.toFixed(2)}`,
);

// 6. balcão, dança e camarote
estado.corpo.fome = 40;
Bar.cardapio('juca');
clica('Porção de tilápia');
confere('a tilápia mata a fome e pesa no bolso', estado.corpo.fome > 78 && estado.dinheiro === 92000 - 7800);
clica('Com álcool');
for (let k = 0; k < 8; k++) clica('Caipirinha');
confere(
  'depois da conta o Juca nega e dá água',
  estado.corpo.alcool > 48 && estado.corpo.alcool < 70,
  estado.corpo.alcool,
);
document.querySelector('#tela .fecha').click();
robo.roda(0.3);
confere('fechou o cardápio e a tela voltou', !jogo.semTela);
leva(701.4, -51.4);
confere('na pista dá para dançar', rotulo() === 'DANÇAR', rotulo());
jogo.contexto.faz();
robo.roda(9.5);
confere('dançou e ficou solto', !J.acao && !jogo.semTela && !jogo.camera.cena);
leva(676, -50.7, Math.PI);
robo.anda(676, -56, 0.8, 3);
confere('o camarote é fechado', J.z > -52.3, J.z.toFixed(1));
leva(676, -50.7, Math.PI);
confere('e custa trezentos', rotulo() === 'CAMAROTE, R$ 300', rotulo());
jogo.contexto.faz();
robo.roda(0.3);
robo.anda(676, -56, 0.8, 5);
confere('pagou, entrou', J.z < -54, J.z.toFixed(1));

// 7. chegou pelo lago sem pagar: avisa em verso e leva para a portaria
estado.represa.pulseira = 0;
estado.dinheiro = 100;
leva(699, -44);
robo.roda(27);
await ate(() => J.z > 15);
await clareou();
confere('sem pulseira ele não fica', J.z > 15 && Math.abs(J.x - 688.3) < 1, J.z.toFixed(1));
confere('de longe a dança não aparece mais', rotulo() !== 'DANÇAR');

// 8. poço e portão do Pedra Verde
estado.dinheiro = 9000;
leva(622.1, -109.4, Math.PI);
robo.anda(622.1, -115, 0.8, 4);
confere('a catraca segura', J.z > -112.2, J.z.toFixed(1));
leva(622.1, -110.4, Math.PI);
confere('entrada de quarenta', rotulo() === 'PAGAR ENTRADA, R$ 40', rotulo());
jogo.contexto.faz();
robo.roda(0.3);
robo.anda(622.1, -115, 0.8, 5);
confere('pagou, passou', J.z < -114 && estado.dinheiro === 5000);
leva(610, -136.9);
confere('no pé da cachoeira tem foto', rotulo() === 'TIRAR FOTO', rotulo());
const E = R.entradas;
leva(733.5, 45.8, Math.PI / 2);
robo.anda(746, 45.8, 0.8, 4);
confere('o condomínio não abre para quem não tem cem mil', J.x < 740 && E.braco.k < 0.1, J.x.toFixed(1));
estado.dinheiro = 10000000;
leva(734.5, 46.6, Math.PI / 2);
robo.roda(1.4);
robo.anda(748, 46.6, 0.8, 8);
confere('com cem mil a cancela sobe', J.x > 745 && E.braco.k > 0.5, J.x.toFixed(1));
await foto('represa-portao');
estado.dinheiro = 5000;
leva(760, 30);
robo.roda(27);
await ate(() => J.x < 735);
await clareou();
confere('quem pulou o muro sai com o Seu Gilmar', J.x < 735 && E.invasao < 2, J.x.toFixed(1));
