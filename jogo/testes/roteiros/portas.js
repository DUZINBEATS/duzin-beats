// tela: {"w":844,"h":390,"toque":true}
// Entrar e sair do carro pela porta, luz no lugar da lâmpada e o que aparece na tela perto da água e do dinheiro grande.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = { vezes: 1 };
jogo.comeca();
jogo.missoes.atual = null;
const { sin, cos, abs, hypot, max } = Math;
const LARGO = { x: -320, z: 98.2, yaw: Math.PI / 2 };
const limpa = () => {
  for (const c of [...jogo.transito.carros]) if (hypot(c.x - LARGO.x, c.z - LARGO.z) < 60) jogo.transito.tira(c);
};
/** Onde ele está, contado do carro: l para a esquerda, a para a frente. */
const noCarro = (v) => {
  const dx = J.x - v.x;
  const dz = J.z - v.z;
  return { l: dx * cos(v.yaw) - dz * sin(v.yaw), a: dx * sin(v.yaw) + dz * cos(v.yaw) };
};
const poePerto = (v, l, a) =>
  J.poe(v.x + cos(v.yaw) * l + sin(v.yaw) * a, v.z - sin(v.yaw) * l + cos(v.yaw) * a, v.yaw, v.y);
const passa = (seg, cada) => {
  for (let k = 0; k < seg * 60; k++) {
    limpa();
    jogo.passo(1 / 60);
    if (cada?.() === false) return (k + 1) / 60;
  }
  return seg;
};

const ruins = [];
let pior = 0;
let demora = 0;
for (const modelo of ['tatu', 'drible', 'chalana', 'curio', 'guara', 'tie', 'beijaflor']) {
  limpa();
  const v = jogo.poeVeiculo({ id: 'prova-' + modelo, modelo, dono: 'meu', ...LARGO });
  passa(0.3);
  const M = v.M;
  const [w, , f, t] = jogo.frota.modelos.get(M.malha).info.tam.map(abs);
  // esquerda, direita, na frente do capô e atrás do porta-malas
  for (const [nome, l, a, lado] of [
    ['esquerda', 2, 0, 1],
    ['direita', -2, 0, -1],
    ['frente', 0.25, f + 0.9, 1],
    ['trás', -0.25, -t - 0.9, -1],
  ]) {
    J.veiculo = null;
    J.acao = null;
    poePerto(v, l, a);
    passa(0.1);
    let abriu = 0;
    let dentro = 0;
    J.embarca(v);
    const s = passa(4, () => {
      const p = noCarro(v);
      abriu = max(abriu, lado > 0 ? v.portaE : v.portaD);
      // antes de a porta abrir ninguém pode estar para dentro da lataria
      if (abriu < 0.5) dentro = max(dentro, Math.min(w - abs(p.l), p.a > 0 ? f - p.a : t + p.a));
      return !J.veiculo;
    });
    demora = max(demora, s);
    pior = max(pior, dentro);
    if (J.veiculo !== v || abriu < 0.9 || dentro > 0.05)
      ruins.push(`${modelo} ${nome}: porta ${abriu.toFixed(2)}, dentro ${dentro.toFixed(2)}`);
    passa(0.6);
    if (v.portaE || v.portaD) ruins.push(`${modelo} ${nome}: porta ficou aberta`);
  }
  // sai
  J.desmonta();
  let abriu = 0;
  passa(3, () => ((abriu = max(abriu, v.portaE, v.portaD)), !!J.acao));
  const p = noCarro(v);
  if (J.veiculo || abriu < 0.9 || abs(p.l) < w)
    ruins.push(`${modelo} saindo: ${p.l.toFixed(2)} porta ${abriu.toFixed(2)}`);
  passa(0.6);
  if (v.portaE || v.portaD) ruins.push(`${modelo} saindo: porta ficou aberta`);
  jogo.tiraVeiculo(v);
}
confere(
  'entra e sai pela porta em todo carro, de qualquer lado',
  !ruins.length,
  ruins.join(' · ') || `até ${demora.toFixed(1)} s`,
);
confere('o corpo não passa pela lataria', pior < 0.05, `${(pior * 100).toFixed(1)} cm`);

// com um carro encostado de um lado, sai pelo outro
const v = jogo.poeVeiculo({ id: 'prova-a', modelo: 'drible', dono: 'meu', ...LARGO });
const outro = jogo.poeVeiculo({
  id: 'prova-b',
  modelo: 'tatu',
  dono: 'meu',
  x: LARGO.x,
  z: LARGO.z - 1.95,
  yaw: LARGO.yaw,
});
passa(0.2);
J.poe(v.x, v.z + 2, 0, v.y);
J.monta(v);
passa(0.2);
J.desmonta();
passa(3, () => !!J.acao);
const lado = noCarro(v).l * noCarro(outro).l;
confere(
  'com a porta tampada, sai pelo outro lado',
  !J.veiculo && abs(noCarro(v).l) > 0.8 && lado > 0,
  noCarro(v).l.toFixed(2),
);
jogo.tiraVeiculo(v);
jogo.tiraVeiculo(outro);

// a luz nasce na lâmpada: uma de cada lado, na frente e atrás; quem tem barra de luz atrás tem mais uma no meio
const semLuz = [];
for (const m of ['tatu', 'drible', 'chalana', 'curio', 'guara', 'tie', 'beijaflor', 'onibus', 'ligeira160']) {
  const L = jogo.frota.modelos.has(m) ? jogo.frota.luzes(m) : null;
  if (!L) {
    semLuz.push(m + ' sem modelo');
    continue;
  }
  const moto = m === 'ligeira160';
  const certo = (l, z) =>
    (moto ? l.length === 1 : l.length > 1 && l.length < 4) &&
    l.every((p) => p.y > 0.4 && p.y < 1.4 && Math.sign(p.z) === z) &&
    (moto ? abs(l[0].x) < 0.05 : l[0].x * l.at(-1).x < 0);
  if (!certo(L.frente, 1) || !certo(L.tras, -1)) semLuz.push(m);
}
confere('farol e lanterna no lugar da lâmpada', !semLuz.length, semLuz.join(', '));

// dinheiro grande não encosta no relógio
estado.dinheiro = 100000000;
jogo.passo(1 / 60);
jogo.desenha(1 / 60);
await espera(80);
const caixa = (id) => document.getElementById(id).getBoundingClientRect();
const [d, r] = [caixa('dinheiro'), caixa('relogio')];
const vao = d.left < r.left ? r.left - d.right : d.left - r.right;
confere('dinheiro e relógio separados', vao >= 8, `${vao.toFixed(0)} px`);

// nadando, ele aparece no meio da tela, não no rodapé
J.poe(600, -60, 0);
for (let k = 0; k < 150; k++) jogo.passo(1 / 60);
for (let k = 0; k < 3; k++) jogo.desenha(1 / 60);
const P = jogo.camera.position
  .clone()
  .set(J.x, J.y + 1.45, J.z)
  .project(jogo.camera.c);
confere('nadador no meio da tela', J.nadando && P.y > -0.45 && P.y < 0.5, P.y.toFixed(2));
await foto('nadando');
