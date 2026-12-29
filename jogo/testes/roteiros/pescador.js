// tela: {"w":844,"h":390,"toque":true}
// História de pescador: a vara da Neuza, três fisgadas (a terceira toca), a conversa pelo celular e o balde.
robo.historia({ feitas: ['bolo-da-lurdes', 'gelo-do-divino'] });
const M = jogo.missoes;
const P = jogo.pesca;
robo.aceita('neuza');
confere('a Neuza emprestou a vara', M.atual?.m.id === 'historia-de-pescador' && !!estado.represa.vara, M.etapa?.tipo);
J.poe(600, 15.4, Math.PI);
jogo.camera.corta(Math.PI);
robo.roda(0.4);
confere('na beira aparece jogar a linha', !!jogo.contexto?.rotulo, jogo.contexto?.rotulo);
/** Joga, espera morder, puxa sem estourar a linha. */
const pega = async (nome) => {
  robo.usa();
  robo.roda(40, () => (P.f && P.f.fase !== 'mordeu' ? undefined : false));
  const mordeu = P.f?.fase === 'mordeu';
  robo.roda(0.1);
  robo.usa();
  let foi = !nome;
  robo.roda(60, () => {
    if (P.f?.fase !== 'briga') return false;
    if (P.f.T < 0.6) robo.segura('interagir');
    else if (P.f.T > 0.8) robo.solta();
    if (!foi && P.f.D < 6) {
      foi = true;
      robo.pinta(3);
    }
  });
  robo.solta();
  if (nome) await foto(nome);
  robo.roda(1.1);
  return `${mordeu ? 'mordeu' : 'não mordeu'}, ${P.f?.peixe.tipo} ${P.f?.peixe.kg.toFixed(2)} kg`;
};
for (const [i, tipo] of ['tilapia', 'traira', 'celular'].entries()) {
  const r = await pega(i ? null : 'briga');
  confere(`fisgada ${i + 1}: ${tipo}`, r.includes(tipo), r);
  if (i < 2) {
    robo.conversa(0);
    robo.roda(0.4);
  }
}
robo.pinta();
await foto('celular');
robo.conversa(0);
robo.roda(0.4);
robo.aceita('neuza');
confere('história fechada', !!estado.missoes['historia-de-pescador'], robo.cartaz);
confere('a Neuza comprou o peixe do balde', estado.represa.balde.length === 0 && robo.cartaz.includes('Tilápia'));
