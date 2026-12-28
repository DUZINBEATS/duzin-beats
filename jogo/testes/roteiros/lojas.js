// tela: {"w":844,"h":390,"toque":true}
// As lojas vendem de verdade: provador, barbeiro, moto e carro (à vista e no carnê), oficina, posto, galão, garagem e carnê atrasado.
estado.marcas.acordou = true;
jogo.comeca();
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
J.acao = null;
jogo.camera.solta(J);
jogo.trava(false);
jogo.semTela = false;
const L = jogo.lojas,
  pega = (raiz, t) => {
    const l = [...document.querySelectorAll(raiz + ' button')];
    return l.find((q) => q.textContent.trim() === t) ?? l.find((q) => q.textContent.includes(t));
  },
  clica = (t, raiz = '#tela') => {
    const b = pega(raiz, t);
    if (!b) throw new Error(`sem botão ${t}`);
    b.click();
  },
  bola = (n) => document.querySelectorAll('#tela .cores button')[n].click();
const encosta = (tipo) => {
    const b = L.de(tipo);
    J.poe(b.x, b.z, b.yaw);
    robo.roda(0.4);
    return b;
  },
  sai = () => {
    document.querySelector('#tela .fecha').click();
    robo.roda(0.2);
  },
  hora = (h) => {
    estado.tempo.hora = h;
    jogo.corpo.hInt = h;
    robo.roda(0.3);
  };
estado.corpo.fome = 90;
estado.corpo.aperto = 5;
hora(14);

// 1. roupa: prova, soma, paga, veste; fora da hora não abre
estado.dinheiro = 100000;
encosta('roupa');
confere('balcão da loja de roupa oferece as roupas', jogo.contexto?.rotulo === 'VER AS ROUPAS', jogo.contexto?.rotulo);
jogo.contexto.faz();
robo.roda(0.2);
clica('PATRÃO recorte');
clica('Pés');
clica('Tênis branco');
const conta = document.querySelector('#tela .conta b').textContent;
confere(
  'provar não cobra nada',
  estado.dinheiro === 100000 && estado.visual.camisa === 'camiseta-velha',
  estado.visual.camisa,
);
confere('a conta soma as duas peças', /408,00/.test(conta), conta);
clica('Levar');
confere(
  'pagou, ficou no armário e vestiu',
  estado.dinheiro === 100000 - 40800 &&
    estado.armario.includes('patrao-diagonal') &&
    estado.visual.pe === 'tenis-branco',
  estado.dinheiro,
);
clica('doze molas');
confere(
  'sem dinheiro o botão trava e diz quanto falta',
  /Falta/.test(document.querySelector('#tela .botoes').textContent) &&
    document.querySelector('#tela .botoes button').disabled,
);
await retrato('loja_roupa');
sai();
confere(
  'sair da loja devolve o controle, com a roupa que é dele',
  J.livre && !jogo.camera.cena && !jogo.semTela && estado.visual.pe === 'tenis-branco',
);
hora(22);
encosta('roupa');
confere('de noite a loja está fechada', /FECHADO/.test(jogo.contexto?.rotulo ?? ''), jogo.contexto?.rotulo);
hora(14);

// 2. barbeiro
encosta('barbearia');
jogo.contexto.faz();
robo.roda(0.2);
clica('Moicano');
clica('Cor');
clica('Nevou');
await retrato('barbeiro');
const antes = estado.dinheiro;
clica('Pode cortar');
await clareou();
robo.roda(0.5);
confere(
  'cortou e pintou',
  estado.visual.corte === 'moicano' && estado.visual.tinta === 'platinado',
  estado.visual.corte,
);
confere('cobrou corte e cor', antes - estado.dinheiro === 8500, antes - estado.dinheiro);
confere('levantou da cadeira', J.livre && !J.acao && !jogo.camera.cena);

// 3. moto no carnê, no Neco
estado.dinheiro = 100000;
encosta('usados');
confere('cavalete do Neco oferece moto e carro', jogo.contexto?.rotulo === 'VER MOTO E CARRO', jogo.contexto?.rotulo);
jogo.contexto.faz();
robo.roda(0.2);
clica('Ligeira 125');
bola(3);
confere('à vista trava sem dinheiro', pega('#tela', 'À vista').disabled);
clica('Carnê');
await retrato('carne');
clica('Assinar');
robo.roda(0.3);
const v = jogo.veiculo('ligeira125'),
  c = estado.carnes[0];
confere(
  'a moto é dele, na cor escolhida',
  v?.dono === 'meu' && v.visual.cor === estado.garagem.ligeira125.cor,
  v?.visual.cor,
);
confere(
  'pagou a entrada e deve vinte parcelas',
  estado.dinheiro === 44000 && c?.faltam === 20 && c.parcela === 13700,
  JSON.stringify(c),
);
confere('o jogador voltou a aparecer', !J.oculto && !L.mostra);
J.poe(v.x + 0.9, v.z, 0);
robo.roda(0.3);
robo.usa();
robo.roda(1.4);
confere('dá para montar nela', J.veiculo === v);
J.desmonta();
robo.roda(1);

// 4. carnê: paga sozinho; sem dinheiro atrasa, e na terceira levam
eventos.emite('dia', {});
confere('a parcela sai sozinha', estado.dinheiro === 44000 - 13700 && c.faltam === 19, estado.dinheiro);
estado.dinheiro = 0;
eventos.emite('dia', {});
eventos.emite('dia', {});
confere('duas atrasadas: ainda está com ele', !!jogo.veiculo('ligeira125') && c.atraso === 2, c.atraso);
eventos.emite('dia', {});
J.poe(v.x + 6, v.z + 2, 0);
robo.roda(2.5);
confere(
  'na terceira levaram a moto',
  !jogo.veiculo('ligeira125') && !estado.garagem.ligeira125 && !estado.carnes.length,
);
estado.dinheiro = 5000000;
encosta('usados');
jogo.contexto.faz();
robo.roda(0.2);
confere('nome sujo só compra à vista', pega('#tela', 'Carnê').disabled && !pega('#tela', 'À vista').disabled);
clica('Drible GT');
clica('À vista');
robo.roda(0.3);
const d = jogo.veiculo('drible');
confere('comprou o carro à vista', !!d && estado.dinheiro === 5000000 - 2490000, estado.dinheiro);

// 5. oficina: conserta, pinta e vende
d.dano = estado.dano.drible = 0.5;
encosta('oficina');
jogo.contexto.faz();
robo.roda(0.2);
const caixa = estado.dinheiro;
clica('Consertar');
confere('consertou e cobrou', d.dano === 0 && estado.dinheiro < caixa, caixa - estado.dinheiro);
clica('Pintura');
bola(5);
clica('Fazer');
confere('pintou', d.visual.cor === '#1f5a3c' && estado.garagem.drible.cor === '#1f5a3c', d.visual.cor);
await retrato('oficina');
clica('Vender');
const quer = estado.dinheiro;
pega('#tela .botoes', 'Vender').click();
confere('pergunta antes de vender', !!pega('#tela', 'Vender mesmo') && !!jogo.veiculo('drible'));
clica('Vender mesmo');
confere(
  'vendeu por sessenta por cento',
  !jogo.veiculo('drible') && estado.dinheiro - quer === 1494000,
  estado.dinheiro - quer,
);
confere('a Magrela não tem botão de vender', !pega('#tela', 'Vender'));
sai();

// 6. posto e galão
estado.garagem.ligeira = {};
estado.tanque.ligeira = 0.1;
jogo.meus();
const m = jogo.veiculo('ligeira'),
  b = L.bombas[0];
m.leva(b.x - 2.4, b.z, 0);
J.poe(b.x - 4, b.z, 1.57);
J.monta(m);
robo.roda(0.4);
confere('encostado na bomba dá para abastecer', jogo.contexto?.rotulo === 'ABASTECER', jogo.contexto?.rotulo);
const g = estado.dinheiro;
jogo.contexto.faz();
clica('R$ 20');
robo.roda(3);
confere(
  'vinte reais viram 3,4 litros',
  Math.abs(m.combustivel - (0.1 + 2000 / 589 / 14)) < 0.01 && g - estado.dinheiro === 2000,
  m.combustivel,
);
J.desmonta();
robo.roda(1);
m.combustivel = 0;
m.leva(-300, 101.2, Math.PI / 2);
J.poe(-300, 102.6, Math.PI);
robo.roda(0.4);
confere('tanque seco: dá para chamar o Neco', /GASOLINA/.test(jogo.contexto?.rotulo ?? ''), jogo.contexto?.rotulo);
jogo.contexto.faz();
await clareou();
robo.roda(0.5);
confere('o galão põe um pouco no tanque', Math.abs(m.combustivel - 0.3) < 0.02, m.combustivel);

// 7. aplicativo Garagem e conversa com quem atende
confere('celular abre a Garagem', jogo.celular.abre('garagem'));
const linhas = [...document.querySelectorAll('#celular .linha')].map((q) => q.textContent);
confere(
  'a garagem mostra o que é dele',
  linhas.some((t) => /Magrela/.test(t)) && linhas.some((t) => /Ligeira 160.*tanque/.test(t)),
  linhas.join(' | '),
);
[...document.querySelectorAll('#celular .linha')].find((q) => /Magrela/.test(q.textContent)).click();
clica('Trazer', '#celular');
robo.roda(0.3);
const bk = jogo.veiculo('magrela');
confere('trouxe a bicicleta para perto', Math.hypot(bk.x - J.x, bk.z - J.z) < 16, Math.hypot(bk.x - J.x, bk.z - J.z));
const n = jogo.pessoa('neco');
J.poe(n.x, n.z - 1.9, 0);
robo.roda(0.3);
jogo.assuntos.neco();
robo.roda(0.6);
robo.conversa(0);
robo.roda(0.4);
confere(
  'conversar com o Neco leva para a venda',
  /Usados/.test(document.querySelector('#tela header')?.textContent ?? ''),
  document.querySelector('#tela header')?.textContent,
);
if (jogo.cartaoAberto) sai();
