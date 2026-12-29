// tela: {"w":844,"h":390,"toque":true}
// Três histórias de jet, jogadas inteiras: o gelo do Divino, a campeã de 2023 (treino, corrida e segredo) e o circuito das boias.
robo.historia({ feitas: ['bolo-da-lurdes'], dinheiro: 20000 });
const M = jogo.missoes;
const R = jogo.represa;
const { pinta } = robo;
const rota = (l, vmax = 17) => {
  for (const [x, z, r = 7] of l) if (robo.navega(x, z, { r, vmax }) < 0) return false;
  return true;
};
/** Encosta na vaga e espera a marina recolher (a cortina escura anda no relógio de verdade). */
const devolve = async () => {
  const g = R.marina.vaga;
  // devagar e de frente: atravessado, bate na ponta do píer
  robo.navega(g.x, -46, { r: 6 });
  robo.navega(g.x, -32, { r: 3, vmax: 6 });
  robo.navega(g.x, g.z, { r: 5, vmax: 5, para: true });
  robo.roda(0.3);
  const rotulo = jogo.contexto?.rotulo ?? null;
  const { m, i } = M.atual;
  robo.usa();
  await ate(() => {
    robo.roda(0.1);
    return M.atual?.m !== m || M.atual.i !== i;
  }, 15000);
  await clareou();
  robo.roda(0.3);
  return rotulo;
};
/** Passa as boias que faltam, na ordem. */
const boias = (max = 100) => {
  let t = 0;
  const i0 = M.atual?.i;
  while (M.atual?.i === i0 && t < max && !jogo.cartaoAberto) {
    const p = M.dados.faltam[0];
    const q = robo.navega(p.x, p.z, { r: 4.5, max: 0.5 });
    t += q >= 0 ? q : 0.5;
    if (!J.veiculo) {
      // caiu na água: sobe de novo, como gente
      const v = R.marina.emprestado.v;
      robo.roda(3);
      J.monta(v);
      t += 3;
    }
  }
  robo.solta();
  return t;
};

// 1. o gelo derrete: três entregas em qualquer ordem
confere('o Divino chama', robo.aceita('divino')?.includes('DIVINO'));
confere('começou o gelo', M.atual?.m.id === 'gelo-do-divino' && M.etapa?.tipo === 'montar', M.etapa?.tipo);
J.monta(jogo.veiculo('jet-do-gelo'));
robo.roda(0.2);
rota([
  [559, -27, 5],
  [590, -26, 6],
]);
robo.navega(607, 7.5, { r: 5, para: true });
confere('a prainha recebeu', M.dados.faltam.length === 2, `gelo ${M.dados.gelo}`);
rota(
  [
    [640, -70],
    [690, -84],
    [724, -66],
  ],
  14,
);
robo.navega(711.4, -49.2, { r: 5, para: true });
confere('o bar recebeu', M.dados.faltam.length === 1);
rota([[760, -30]]);
robo.navega(802.8, -3, { r: 5, para: true });
confere('a mansão recebeu', M.etapa?.tipo !== 'passar', M.etapa?.tipo);
rota(
  [
    [790, -20],
    [760, -40],
    [724, -74],
    [690, -84],
    [640, -60],
    [600, -36],
  ],
  14,
);
confere('devolve o jet na vaga', !!(await devolve()) && !J.veiculo);
robo.aceita('divino', 1);
confere('gelo entregue', !!estado.missoes['gelo-do-divino'] && jogo.cartaoAberto, robo.cartaz);
confere('ganhou um vale de passeio', estado.represa.vale > 0, String(estado.represa.vale));
robo.cartao();
robo.roda(1);

// 2. treino, corrida e o segredo
confere('a Keila chama', robo.aceita('keila', { 'aposta-da-keila': 'nada' })?.includes('KEILA'));
confere('começou a campeã', M.atual?.m.id === 'campea-de-2023', M.atual?.m.id);
const v = jogo.veiculo('jet-do-treino');
J.monta(v);
robo.roda(0.2);
const largada = async () => {
  await ate(() => !!v.guia);
  await clareou();
  robo.roda(8, () => (v.guia ? undefined : false));
};
await largada();
const treino = boias();
confere('treinou a volta inteira', treino > 20 && treino < 90, `${treino.toFixed(1)} s`);
robo.conversa(0);
await largada();
const G = R.regata;
pinta();
await foto('largada');
const corrida = boias();
confere('correu contra a rival', corrida > 20 && G.lugar >= 1, `${corrida.toFixed(1)} s, ${G.lugar}º lugar`);
await ate(() => jogo.dialogo.aberto);
await clareou();
pinta(8);
await foto('segredo');
robo.conversa({ 'segredo-da-keila': 'placa' });
robo.roda(0.4);
if (M.etapa) await devolve();
confere('terminou a campeã', !!estado.missoes['campea-de-2023'], robo.cartaz);
confere('jet mais barato para sempre', estado.represa.jetBarato === true || estado.represa.jetBarato > 0);
robo.cartao();
robo.roda(1);

// 3. o circuito, que se repete e vale medalha
estado.dinheiro = 20000;
M.inicia(M.lista.find((m) => m.id === 'circuito-das-boias'));
robo.roda(0.2);
robo.conversa(0);
robo.roda(0.4);
confere('começou o circuito', M.atual?.m.id === 'circuito-das-boias', M.etapa?.tipo);
const c = R.marina.emprestado?.v ?? jogo.veiculos.find((q) => q.jet && q.dono === 'emprestado');
if (c && J.veiculo !== c) J.monta(c);
robo.roda(0.3);
if (c?.guia || M.etapa?.tipo === 'cena') {
  await ate(() => !!c.guia);
  await clareou();
  robo.roda(8, () => (c.guia ? undefined : false));
}
const volta = boias();
confere('deu a volta', volta > 20, `${volta.toFixed(1)} s`);
robo.conversa(0);
if (M.etapa) await devolve();
confere('o recorde ficou', estado.recordes.boias > 0, `${estado.recordes.boias} s · ${robo.cartaz}`);
