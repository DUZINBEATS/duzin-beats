// tela: {"w":844,"h":390,"toque":true}
// Modo teste: começa com moto, carro e dinheiro, pega qualquer veículo, viaja pelo mapa, muda a hora e não encosta na história.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = { vezes: 1 };
estado.dinheiro = 7750;
const vivo = (i) => {
  const e = document.getElementById(i);
  return !e.hidden && !!e.offsetParent;
};
const meus = () =>
  jogo.veiculos
    .filter((v) => v.dono === 'meu')
    .map((v) => v.id)
    .sort()
    .join(' ');
const chega = async () => {
  await clareou();
  robo.roda(0.3);
};
confere('a capa tem os dois caminhos', vivo('joga') && vivo('testa'), tem('joga') + ' | ' + tem('testa'));
await retrato('capa');
document.getElementById('testa').click();
await espera(300);
robo.roda(0.5);
confere(
  'começa com moto, carro e R$ 1 milhão',
  estado.dinheiro === 100000000 && meus() === 'beijaflor drible ligeira magrela',
  meus(),
);
await retrato('comeco');
const perto = jogo.veiculos.filter((v) => mundo.W && Math.hypot(v.x - J.x, v.z - J.z) < 17).length;
confere('tudo na porta de casa', perto === 4, perto);
confere(
  'ninguém dentro de ninguém',
  jogo.veiculos.every((a) => jogo.veiculos.every((b) => a === b || Math.hypot(a.x - b.x, a.z - b.z) > 2.2)),
);
// todos os veículos do painel, trocando sem descer
const limpa = () => {
  for (const c of [...jogo.transito.carros]) if (Math.hypot(c.x + 300, c.z - 101) < 90) jogo.transito.tira(c);
};
J.monta(jogo.veiculo('ligeira'));
J.veiculo.leva(-300, 101.2, 1.571);
const T = jogo.teste;
const foram = [];
for (const id of [
  'ligeira125',
  'quebrada',
  'tatu',
  'drible',
  'chalana',
  'curio',
  'guara',
  'tie',
  'beijaflor',
  'ligeira',
]) {
  limpa();
  T.pega(id);
  const v = J.veiculo;
  if (v?.modelo !== id) {
    foram.push('não veio ' + id);
    continue;
  }
  const x = v.x;
  robo.segura('acel');
  robo.roda(1.6);
  robo.solta();
  if (v.x - x < 3) foram.push(id + ' não andou ' + (v.x - x).toFixed(1));
  v.v = 0;
  v.leva(-300, 101.2, 1.571);
}
confere('os dez veículos chegam na hora e andam', !foram.length, foram.join(', '));
confere('o trocado sai da rua', jogo.veiculos.filter((v) => v.dono === 'meu').length <= 4, meus());
J.veiculo.combustivel = 0.1;
robo.roda(0.2);
confere('o tanque seca igual ao da história', J.veiculo.combustivel <= 0.1, J.veiculo.combustivel);
estado.marcas.tanqueSemFundo = true;
robo.roda(0.2);
confere('com a chave ligada o tanque não tem fundo', J.veiculo.combustivel === 1);
delete estado.marcas.tanqueSemFundo;
// volante: aparece no carro, setas na moto, e some se a pessoa preferir setas
robo.roda(0.1);
jogo.desenha(0.03);
jogo.desenha(0.03);
jogo.desenha(0.03);
confere('na moto, setas', vivo('setas') && !vivo('volante'));
limpa();
T.pega('drible');
robo.roda(0.1);
for (let i = 0; i < 3; i++) jogo.desenha(0.03);
confere('no carro, volante', vivo('volante') && !vivo('setas'));
const V = document.getElementById('volante');
const q = V.getBoundingClientRect();
const cx = q.left + q.width / 2;
const cy = q.top + q.height / 2;
const v = J.veiculo;
const y0 = v.yaw;
v.v = 8;
const X = [];
{
  const pe = (t, a) =>
    V.dispatchEvent(
      new PointerEvent(t, {
        pointerId: 9,
        pointerType: 'touch',
        bubbles: true,
        clientX: cx + Math.sin(a) * q.width * 0.42,
        clientY: cy - Math.cos(a) * q.width * 0.42,
      }),
    );
  V.setPointerCapture = () => {};
  pe('pointerdown', 0);
  for (let a = 0; a < 1.2; a += 0.1) pe('pointermove', a);
  robo.roda(0.8);
  X.push(entrada.x, y0 - v.yaw);
  await retrato('volante');
  pe('pointerup', 1.2);
  robo.roda(0.5);
  X.push(entrada.x, v.esterco);
}
confere(
  'girar o volante para a direita vira o carro para a direita',
  X[0] > 0.4 && X[0] < 0.65 && X[1] > 0.1,
  X.map((n) => n.toFixed(2)).join(' '),
);
confere('soltou, ele volta', X[2] === 0 && Math.abs(X[3]) < 0.02);
estado.opcoes.volante = false;
for (let i = 0; i < 3; i++) jogo.desenha(0.03);
confere('dá para trocar por setas', vivo('setas') && !vivo('volante'));
estado.opcoes.volante = true;
jogo.camera.alterna(3);
robo.roda(0.3);
await retrato('por-dentro');
jogo.camera.alterna(1);
// viagem com condução e a pé, hora e dinheiro
v.v = 0;
const fora = [];
for (const p of ['mirante', 'carros', 'pier', 'marina', 'boiabar', 'mirantetucano', 'pedraverde']) {
  T.vai({ id: p });
  await chega();
  const L = mundo.LOCAIS[p];
  if (Math.hypot(J.x - L.x, J.z - L.z) > 30 || (J.veiculo ? J.veiculo.modelo !== 'drible' : false))
    fora.push(`${p} ${J.x.toFixed(0)},${J.z.toFixed(0)} ${J.veiculo?.id}`);
  if (!Number.isFinite(J.y)) fora.push(p + ' NaN');
}
confere('viaja pelo mapa com o carro', !fora.length, fora.join(' | '));
if (J.veiculo) {
  J.veiculo.v = 0;
  J.desmonta();
  robo.roda(0.8);
}
T.vai({ id: 'padaria' });
await chega();
confere(
  'viaja a pé',
  !J.veiculo && Math.hypot(J.x - mundo.LOCAIS.padaria.x, J.z - mundo.LOCAIS.padaria.z) < 6 && J.livre,
);
T.barco('lancha');
await chega();
confere('a lancha já nasce na água', J.veiculo?.modelo === 'lancha' && mundo.agua(J.x, J.z) > 1);
T.vai({ id: 'padaria' });
await chega();
T.hora(21);
robo.roda(0.2);
await retrato('noite');
confere('vira noite', Math.abs(estado.tempo.hora - 21) < 0.1);
T.hora(15);
const f0 = estado.corpo.fome;
jogo.corpo.anda(5);
confere('fome parada', estado.corpo.fome === f0);
confere(
  'missões abertas e repetíveis',
  jogo.missoes.abertas().length === jogo.missoes.lista.length && !!jogo.missoes.ofertaDe('cida'),
);
// a caixa-preta: um quadro que demora de propósito aparece no marcador de FPS e na lista do aplicativo.
// O marcador fica com a pior dos últimos segundos, e aqui o primeiro quadro já engasga: a forçada tem de ser a maior de todas.
{
  estado.opcoes.qps = true;
  document.getElementById('qps').hidden = false;
  const passo = jogo.passo;
  let vez = 0;
  jogo.passo = (dt) => {
    passo.call(jogo, dt);
    if (++vez !== 3) return;
    const t = performance.now();
    while (performance.now() - t < 2600);
  };
  jogo.manual = false;
  const viu = await ate(() => /travou \d+ ms · jogo \d+ ms nas regras/.test(tem('qps')), 20000);
  jogo.manual = true;
  delete jogo.passo;
  confere('a travada aparece no marcador, com o culpado', viu, tem('qps'));
  await retrato('travou');
  document.getElementById('qps').hidden = true;
  estado.opcoes.qps = false;
}
jogo.celular.abre('teste');
await espera(350);
await foto('painel');
confere('o painel lista os dez', document.querySelectorAll('#cel-tela .linha').length >= 10);
confere('e a travada fica na lista do aplicativo', /Travadas[^]*travou \d+ ms/.test(tem('cel-tela')));
jogo.celular.fecha();
// sair e voltar: cada vida no seu lugar
estado.dinheiro = 55500;
jogo.troca('historia');
robo.roda(0.4);
confere('a história voltou intacta', estado.dinheiro === 7750 && meus() === 'magrela', estado.dinheiro + ' ' + meus());
confere('sem painel de teste na história', !document.body.classList.contains('noTeste'));
jogo.pausa(true);
await espera(100);
confere('a pausa oferece o teste', /Ir para o modo teste/.test(tem('p-teste')) && !vivo('p-painel'));
jogo.pausa(false);
jogo.troca('teste');
robo.roda(0.3);
confere('o teste continua de onde parou', estado.dinheiro === 55500);
T.zera();
robo.roda(0.3);
confere('dá para zerar o teste', estado.dinheiro === 100000000 && meus() === 'beijaflor drible ligeira magrela');
estado.opcoes.qps = true;
jogo.lembra();
// recarrega
confere('recarregou na história', estado.dinheiro === 7750 && /Continuar/.test(tem('joga')), estado.dinheiro);
confere('as opções valem para as duas', estado.opcoes.qps === true);
document.getElementById('testa').click();
await espera(300);
robo.roda(0.3);
confere('o teste ficou salvo', estado.dinheiro === 100000000 && jogo.veiculos.length >= 4, estado.dinheiro);
