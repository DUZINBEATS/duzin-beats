// tela: {"w":844,"h":390,"toque":true}
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
document.getElementById('joga').click();
await espera(400);
const q = (i) => document.getElementById(i);
const sobra = () => {
  const r = [],
    ok = (e) => {
      const c = getComputedStyle(e);
      return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05;
    },
    l = [
      ...document.querySelectorAll(
        '#hud button, #hud .bt, #painel, #objetivo, #obj-texto, #radio, #dinheiro, #relogio, #corpo, #contexto, #alavanca, #volante, #mapa',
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
robo.roda(0.6);
await retrato('a-pe');
confere('a pé nada encavala', !sobra(), sobra());
const m = jogo.poeVeiculo({ id: 'teste', modelo: 'ligeira', x: 10, z: 22.9, yaw: 1.57, dono: 'meu' });
J.monta(m);
robo.roda(0.5);
entrada._toques.add('acel');
robo.roda(1.6);
await retrato('moto');
confere('na moto nada encavala', !sobra(), sobra());
jogo.camera.alterna();
robo.roda(0.6);
await retrato('olho');
jogo.camera.alterna();
entrada.solta();
entrada._toques.clear();
const k = jogo.poeVeiculo({ id: 'carro', modelo: 'drible', x: -40, z: 22.9, yaw: 1.57, dono: 'meu' });
J.veiculo = null;
J.monta(k);
estado.dinheiro = 100000000;
robo.roda(0.6);
for (let i = 0; i < 40; i++) jogo.desenha(0.1);
await retrato('carro');
confere('no carro nada encavala', !sobra() && !document.getElementById('volante').hidden, sobra());
J.veiculo = null;
J.poe(...W(21, 28.9), 0);
J.monta(m);
robo.aperta('capacete');
robo.roda(0.6);
confere('capacete', J.capacete);
robo.aperta('foto');
robo.roda(0.3);
confere('modo foto esconde a tela', q('hud').classList.contains('foto'));
robo.aperta('foto');
robo.roda(0.3);
jogo.pausa(true);
await espera(120);
confere('pausa', jogo.estadoJogo === 'pausa');
await foto('pausa');
q('p-grafico').click();
q('p-grafico').click();
confere('gráfico leve', jogo.Q.nome === 'leve' && jogo.ritmo.modo === 'leve');
q('p-grafico').click();
q('p-credito').click();
await espera(120);
confere('crédito da moto aparece', document.body.innerText.includes('rafaazx1000'));
await foto('creditos');
