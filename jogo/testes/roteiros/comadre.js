// tela: {"w":844,"h":390,"toque":true}
// A Comadre do Poço, inteira e a pé: trilha de noite com lanterna, coruja, nado até a pedra, fuga e a conversa na lancha.
robo.historia({
  feitas: ['bolo-da-lurdes', 'gelo-do-divino', 'campea-de-2023', 'quem-segura-a-bandeja'],
  hora: 16,
});
const M = jogo.missoes;
const K = () => jogo.represa.comadre;
const anda = (l) => {
  for (const [x, z, r = 0.8] of l) robo.anda(x, z, r, 40);
};
robo.aceita('cassia');
await ate(() => jogo.dialogo.aberto, 9000);
confere('de noite, no trapiche', estado.tempo.hora > 19 || estado.tempo.hora < 5, estado.tempo.hora.toFixed(1));
robo.conversa(0);
robo.roda(0.4);
confere('com a lanterna acesa', jogo.lanterna.forca > 0.1 || jogo.lanterna.acesa === true);
let coruja = false;
anda([
  [622.4, -99.5],
  [622.2, -106],
  [621.8, -113.6],
  [616.4, -119.6],
]);
robo.roda(6, () => {
  coruja ||= !!K().voo;
  jogo.camera.yaw = Math.atan2(614.6 - J.x, -122.4 - J.z);
  entrada._alav.y = 1;
  return Math.hypot(614.6 - J.x, -122.4 - J.z) < 0.7 ? false : undefined;
});
robo.solta();
entrada._alav.y = 0;
confere('a coruja dá o susto', coruja);
robo.pinta();
await foto('trilha');
anda([
  [612.6, -128],
  [609.8, -133.6, 1.4],
  [612.8, -136.6, 0.6],
  [612.8, -140.5],
]);
confere('entrou na água', J.nadando === true);
anda([[607.2, -159.6, 1.3]]);
confere('na pedra dá para chamar', !!jogo.contexto?.rotulo, jogo.contexto?.rotulo);
robo.usa();
robo.conversa(0);
robo.roda(0.3);
confere('fugiu com relógio', M.dados?.resta > 40, String(M.dados?.resta?.toFixed(0)));
anda([
  [612.6, -141, 1],
  [612.6, -135.4],
]);
confere('saiu da água', !J.nadando);
anda([
  [612.6, -128],
  [616.4, -119.6],
  [621.8, -113.4],
  [622.2, -106],
  [622.2, -99.5],
  [625, -97.8],
]);
confere('chegou antes do fim', M.dados?.resta > 0, String(M.dados?.resta?.toFixed(0)));
robo.usa();
robo.roda(1.2);
await clareou();
robo.pinta(8);
await foto('lancha');
robo.conversa({ 'segredo-da-comadre': 'guarda' });
robo.roda(0.5);
await clareou();
for (let i = 0; i < 4 && !estado.missoes['comadre-do-poco']; i++) {
  if (M.etapa?.tipo === 'falar') robo.aceita(M.etapa.com, { 'segredo-da-comadre': 'guarda' });
  robo.conversa({ 'segredo-da-comadre': 'guarda' });
  robo.roda(1);
}
confere('história fechada', !!estado.missoes['comadre-do-poco'], robo.cartaz || M.etapa?.tipo);
confere('camarote de graça para sempre', jogo.represa.bar.amigo === true);
