// tela: {"w":844,"h":390,"toque":true}
// Celular: abre, todos os aplicativos abrem, conversa vai e volta, agenda marca GPS, foto fica guardada.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = { vezes: 1 };
for (const id of ['mae', 'cida', 'zeca', 'ruan']) estado.celular.vistos['gente-' + id] = 1;
document.getElementById('joga').click();
await espera(500);
const q = (i) => document.getElementById(i);
const C = jogo.celular;
const meio = (e) => {
  const b = e.getBoundingClientRect();
  return [b.left + b.width / 2, b.top + b.height / 2];
};
const acha = (t, s = 'button') => [...q('cel-tela').querySelectorAll(s)].find((e) => e.textContent.includes(t));
J.poe(...W(-14, 26), 1.571);
jogo.camera.corta(1.571);
robo.roda(0.8);
await dedo(...meio(q('b-celular')));
robo.roda(0.3);
await espera(300);
confere('abre no botão', C.aberto && !q('celular').hidden);
await retrato('inicio');
confere(
  'os aplicativos cabem na tela',
  [...q('cel-tela').querySelectorAll('.app')].every((e) => {
    const a = e.getBoundingClientRect();
    const b = q('cel-tela').getBoundingClientRect();
    return a.left >= b.left && a.right <= b.right;
  }),
);
const x0 = J.x;
entrada._presas.add('cima');
robo.roda(1);
entrada.solta();
confere('dá para andar com ele na mão', Math.abs(J.x - x0) > 0.8, (J.x - x0).toFixed(1));
const cabe = () => {
  const r = q('celular').getBoundingClientRect();
  return (
    r.top >= 0 &&
    r.bottom <= innerHeight &&
    r.right <= innerWidth &&
    [...q('cel-tela').querySelectorAll('*')].every(
      (e) =>
        e.scrollWidth <= e.clientWidth + 2 ||
        getComputedStyle(e).display === 'inline' ||
        e.closest('svg') ||
        getComputedStyle(e).overflow !== 'visible',
    )
  );
};
for (const nome of ['Resenha', 'Vida', 'Banco Jaca', 'Agenda', 'Fotos', 'Ajustes']) {
  C.inicio();
  acha(nome).click();
  confere('abre ' + nome, q('cel-tela').querySelector('header b')?.textContent === nome && cabe());
  await foto(nome.toLowerCase().replace(' ', '-'));
}
C.inicio();
acha('Resenha').click();
acha('Dona Marlene').click();
const m0 = estado.lacos.mae;
const ops = [...q('cel-tela').querySelectorAll('footer .acao')];
confere('tem o que dizer', ops.length === 2, ops.map((o) => o.textContent).join(' | '));
ops[0].click();
robo.roda(0.2);
confere('digitando', q('cel-tela').textContent.includes('…'));
robo.roda(4);
confere(
  'ela responde',
  q('cel-tela').querySelectorAll('.fala:not(.eu)').length === 1,
  q('cel-tela').querySelector('.fala:not(.eu)')?.textContent,
);
confere('mãe gosta', estado.lacos.mae === m0 + 1);
await foto('conversa');
q('cel-volta').click();
confere('volta para a lista', !!acha('Dona Cida'));
C.fecha();
const bolo = () => eventos.emite('recado', { de: 'cida', texto: 'Menino, tem bolo pra entregar. Vem ligeiro!' });
bolo();
await espera(350);
await foto('recado');
C.leu('cida');
bolo();
confere('recado aparece', !q('toque').hidden && tem('recados') === '1', tem('recados'));
await dedo(...meio(q('toque')));
confere('toque abre a conversa', C.aberto && q('cel-tela').textContent.includes('Vem ligeiro'));
confere('marca como lida', C.novos('cida') === 0);
C.inicio();
acha('Agenda').click();
acha('O bolo da Dona Lurdes').click();
confere('agenda liga o GPS', estado.celular.destino?.nome === 'Dona Cida');
C.fecha();
const n = estado.celular.fotos.length;
robo.aperta('foto');
robo.roda(0.1);
jogo.desenha(0.033);
confere(
  'foto guardada',
  estado.celular.fotos.length === n + 1 && estado.celular.fotos[0].length > 6000,
  `${Math.round(estado.celular.fotos[0].length / 1024)} KB`,
);
await espera(2800);
C.abre('fotos');
q('cel-tela').querySelector('.album .album button').click();
confere('foto vira papel de parede', estado.celular.papel === 1);
await foto('album');
C.inicio();
await foto('papel');
C.inicio();
acha('Mapa').click();
confere('aplicativo Mapa abre o mapa', jogo.mapao.aberto && !C.aberto);
jogo.mapao.fecha();
J.t = 0;
robo.aperta('celular');
robo.roda(0.1);
confere('T abre', C.aberto);
jogo.pausa();
confere('Esc fecha o celular antes de pausar', !C.aberto && jogo.estadoJogo === 'jogo');
