// tela: {"w":844,"h":390,"toque":true}
// O eco respondão: gritar no cânion, achar o papagaio três vezes pelo tempo da resposta, levar no ombro e a conversa no balcão.
robo.historia({ feitas: ['bolo-da-lurdes', 'gelo-do-divino', 'historia-de-pescador'] });
const E = jogo.represa.eco;
const M = jogo.missoes;
const { pinta } = robo;

J.poe(530.6, -8.4, Math.PI);
jogo.camera.corta(Math.PI);
robo.roda(0.5);
confere('o Divino oferece a história', jogo.contexto?.rotulo?.includes('DIVINO'), jogo.contexto?.rotulo);
robo.usa();
robo.conversa(0);
robo.roda(0.5);
if (M.atual?.m.id !== 'eco-respondao') M.inicia(M.ofertaDe('divino'));
robo.conversa(0);
robo.roda(0.4);
confere('começou o eco', M.atual?.m.id === 'eco-respondao' && M.etapa?.tipo === 'montar', M.etapa?.tipo);
J.monta(jogo.veiculo('jet-do-eco'));
robo.roda(0.3);
confere('no jet, a busca começa', E.fase === 'caca' && M.etapa.tipo === 'esperar', E.fase);

// da marina à boca do cânion, por fora das ilhas
for (const [x, z] of [
  [600, -50],
  [690, -88],
  [773.5, -78],
  [773.5, -103],
])
  confere(
    `navega até ${x}, ${z}`,
    robo.navega(x, z, { r: 3.5, vmax: z < -95 ? 8 : 17 }) >= 0,
    `${J.x.toFixed(0)}, ${J.z.toFixed(0)}`,
  );

// três vezes: chega perto do galho dele e grita
const grita = () => {
  robo.roda(6, () => (jogo.contexto?.rotulo === 'GRITAR' ? false : undefined));
  const r = jogo.contexto?.rotulo;
  if (r === 'GRITAR') robo.aperta('interagir');
  robo.roda(1.8);
  return r;
};
const MEIO = [
  [773.5, -103],
  [763, -132],
  [780, -160],
  [775, -186],
  [796, -212],
];
let em = 0;
const ateGalho = (g) => {
  // segue o fio do cânion até o trecho mais perto do galho
  let k = 0;
  MEIO.forEach(([x, z], i) => {
    if (Math.hypot(x - g.x, z - g.z) < Math.hypot(MEIO[k][0] - g.x, MEIO[k][1] - g.z)) k = i;
  });
  while (em !== k) {
    em += Math.sign(k - em);
    if (robo.navega(...MEIO[em], { r: 5, max: 30, vmax: 8 }) < 0) return false;
  }
  const [x, z] = MEIO[k];
  const d = Math.hypot(g.x - x, g.z - z);
  const q = Math.max(0, (d - 9) / d);
  robo.navega(x + (g.x - x) * q, z + (g.z - z) * q, { r: 3.5, para: true, max: 14, vmax: 8 });
  return !!J.veiculo;
};
const longe = grita();
confere('no cânion o botão é gritar', longe === 'GRITAR', longe);
for (let n = 1; n <= 3; n++) {
  const g = E.galhos[E.galho];
  confere(`chega no galho ${E.galho}`, ateGalho(g), `${J.x.toFixed(0)}, ${J.z.toFixed(0)}`);
  for (let i = 0; i < 4 && E.achou < n; i++) grita();
  confere(`achou ${n} de 3`, E.achou === n, `a ${Math.hypot(J.x - g.x, J.z - g.z).toFixed(1)} m`);
  if (n === 1) {
    pinta(4);
    await foto('voo');
  }
  robo.roda(7);
}
confere('ele pousou no ombro', E.fase === 'ombro' && jogo.dialogo.aberto, E.fase);
pinta(8);
await foto('ombro');
robo.conversa({ 'volta-do-louro': 'amendoim' });
robo.roda(0.5);
confere('a escolha ficou', estado.marcas['volta-do-louro'] === 'amendoim');
confere('agora é levar para o bar', M.etapa?.viagem === true, M.etapa?.tipo);

// volta: sai do cânion e chega pelo leste do bar, devagar, como quem quer nota
while (em > 0) robo.navega(...MEIO[--em], { r: 5, max: 30, vmax: 8 });
for (const [x, z] of [
  [773.5, -78],
  [735, -52],
])
  confere(`volta por ${x}, ${z}`, robo.navega(x, z, { r: 4, vmax: 12 }) >= 0, `${J.x.toFixed(0)}, ${J.z.toFixed(0)}`);
pinta(4);
await foto('viagem');
robo.navega(716.5, -47.5, { r: 2.5, para: true, max: 40, vmax: 12 });
robo.roda(1);
await clareou();
await ate(() => jogo.dialogo.aberto, 9000);
confere('a cena do balcão abriu', jogo.dialogo.aberto && E.fase === 'balcao', E.fase);
pinta(10);
await foto('balcao');
const nota = E.nota;
const viu = {};
for (let i = 0; i < 90 && jogo.dialogo.aberto; i++) {
  const f = jogo.dialogo.fala;
  if (f?.opcoes) {
    jogo.dialogo.escolhe(f.opcoes[1]); // chamar num canto
    continue;
  }
  if (['evaristo', 'cassia'].includes(f?.quem) && !viu[f.quem]) {
    viu[f.quem] = true;
    pinta(8);
    await foto(f.quem);
  }
  jogo.dialogo.avanca();
}
robo.roda(0.6);
confere('o Doutor ficou devendo uma', estado.marcas['conta-do-doutor'] === 'canto');
confere('a viagem calma tem nota boa', nota >= 5 && nota <= 10, String(nota));
confere('terminou', !!estado.missoes['eco-respondao'] && jogo.cartaoAberto);
robo.cartao(0);
robo.roda(1);

// depois da história ele mora no balcão e troca fofoca por amendoim
estado.represa.pulseira = estado.tempo.dia;
J.poe(688.4, -47.6, Math.PI);
robo.roda(1);
confere(
  'mora no balcão',
  E.fase === 'balcao' && jogo.contexto?.rotulo === 'FALAR COM O PAPAGAIO',
  jogo.contexto?.rotulo,
);
robo.usa();
let fofocou = '';
for (let i = 0; i < 12 && jogo.dialogo.aberto; i++) {
  const f = jogo.dialogo.fala;
  if (f?.opcoes) jogo.dialogo.escolhe(f.opcoes[0]);
  else {
    if (i > 1) fofocou = f?.texto;
    jogo.dialogo.avanca();
  }
}
confere('contou uma fofoca', fofocou.length > 8, fofocou);
J.poe(773.5, -103, 0);
confere('e o cânion voltou a ser só pedra', E.voltou);
