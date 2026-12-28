// tela: {"w":390,"h":780,"toque":true}
// Celular em pé: nada por cima de nada, com missão correndo.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
document.getElementById('joga').click();
await espera(400);
const sobra = () => {
  const r = [],
    ok = (e) => {
      const c = getComputedStyle(e);
      return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05;
    },
    l = [
      ...document.querySelectorAll(
        '#hud button, #painel, #obj-texto, #radio, #dinheiro, #relogio, #corpo, #contexto, #alavanca, #volante, #mapa, #aviso',
      ),
    ]
      .filter((e) => e.offsetParent && ok(e))
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(([, b]) => b.width > 3);
  for (const [e, b] of l)
    if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
      r.push('fora: ' + (e.id || e.className));
  for (let i = 0; i < l.length; i++)
    for (let k = i + 1; k < l.length; k++) {
      const [A, a] = l[i],
        [B, b] = l[k],
        w = Math.min(a.right, b.right) - Math.max(a.left, b.left),
        h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 4 && h > 4 && !A.contains(B) && !B.contains(A)) r.push(`${A.id || A.className} x ${B.id || B.className}`);
    }
  return r.join('; ');
};
J.poe(...W(21, 28.9), 0);
robo.roda(0.5);
robo.usa();
robo.conversa();
robo.roda(0.4);
await retrato('a-pe');
confere('a pé nada encavala', !sobra(), sobra());
const v = jogo.veiculo('magrela');
v.leva(16, 22.9, 1.571);
J.poe(16, 24.1, 1.571);
J.monta(v);
robo.roda(0.5);
await retrato('bike');
confere('na bike nada encavala', !sobra(), sobra());
const vivo = (i) => !document.getElementById(i).hidden;
confere('plaquinha da missão no canto', vivo('objetivo') && vivo('obj-corrida'));
const m = jogo.poeVeiculo({ id: 'teste', modelo: 'ligeira', x: 10, z: 22.9, yaw: 1.57, dono: 'meu' });
J.desmonta();
J.monta(m);
robo.roda(9);
await retrato('moto');
confere('na moto nada encavala', !sobra(), sobra());
confere('botão do RL na moto', vivo('b-mao') && document.getElementById('b-mao-uso').getAttribute('href') === '#i-rl');
const k = jogo.poeVeiculo({ id: 'carro', modelo: 'drible', x: -40, z: 22.9, yaw: 1.57, dono: 'meu' });
J.veiculo = null;
J.monta(k);
estado.dinheiro = 100000000;
robo.roda(0.6);
for (let i = 0; i < 40; i++) jogo.desenha(0.1);
await retrato('carro');
confere('no carro nada encavala', !sobra() && !document.getElementById('volante').hidden, sobra());
