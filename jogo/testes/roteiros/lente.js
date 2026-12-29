// tela: {"w":960,"h":480}
// O que a lente faz com a imagem: em velocidade borra a beirada e deixa a moto nítida, entorta só quem bebeu ou apanhou,
// e cada botão da pausa desliga o seu.
robo.historia();
jogo.qualidade(1, 1);
const O = estado.opcoes;
const tela = jogo.r.domElement;
const papel = document.createElement('canvas');
const g = papel.getContext('2d', { willReadFrequently: true });
papel.width = 160;
papel.height = 160;
/** Um pedaço da tela, ponto por ponto: (cx, cy) de 0 a 1. */
const olha = (cx, cy, L = 160) => {
  jogo.desenha(0);
  g.clearRect(0, 0, 160, 160);
  const x = Math.min(tela.width - L, Math.max(0, Math.round(tela.width * cx - L / 2)));
  const y = Math.min(tela.height - L, Math.max(0, Math.round(tela.height * cy - L / 2)));
  g.drawImage(tela, x, y, L, L, 0, 0, L, L);
  return g.getImageData(0, 0, L, L).data;
};
const difere = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i + 1] - b[i + 1]);
  return s / (a.length / 4);
};
/** Quanto a opção muda naquele pedaço, com a câmera congelada. */
const muda = (id, cx, cy, L) => {
  jogo.camera.atualiza = () => {};
  O[id] = true;
  const com = olha(cx, cy, L);
  O[id] = false;
  const sem = olha(cx, cy, L);
  O[id] = true;
  delete jogo.camera.atualiza;
  return difere(com, sem);
};

const m = jogo.poeVeiculo({
  id: 'da-lente',
  modelo: 'ligeira',
  nome: 'x',
  cor: '#b03a2e',
  dono: 'eu',
  x: -230,
  z: -57.35,
  yaw: Math.PI / 2,
});
J.poe(-230, -55, 0, 0);
J.monta(m);
J.acao = null;
jogo.camera.corta(Math.PI / 2);
const corre = (vel, seg) => {
  for (let i = 0; i < seg * 60; i++) {
    m.v = vel;
    m.yaw = Math.PI / 2;
    jogo.passo(1 / 60);
  }
  for (let i = 0; i < 9; i++) jogo.desenha(1 / 60);
};
O.granulado = false;
corre(8, 0.6);
const sobra = muda('borrao', 0.1, 0.72);
confere('devagar não tem borrão', sobra < 1, sobra.toFixed(2));
corre(28, 1.2);
const beira = muda('borrao', 0.1, 0.72);
const meio = muda('borrao', jogo.lente.meu.value.x, 1 - jogo.lente.meu.value.y, 40);
confere('a 100 por hora a beirada borra', beira > 2, beira.toFixed(2));
confere('e a moto fica nítida', meio < beira / 4, meio.toFixed(2));
jogo.qualidade(0, 1);
for (let i = 0; i < 12; i++) jogo.desenha(1 / 60); // sombra e LOD se acomodam no gráfico novo
const leve = muda('borrao', 0.1, 0.72);
confere('no gráfico leve não tem borrão', leve < 1, leve.toFixed(2));
jogo.qualidade(1, 1);

corre(6, 0.5);
const reta = muda('tontura', 0.2, 0.5);
confere('sóbrio a tela fica reta', reta < 1, reta.toFixed(2));
estado.corpo.alcool = 70;
const torta = muda('tontura', 0.2, 0.5);
confere('bêbado a tela entorta', torta > 4, torta.toFixed(2));
estado.corpo.alcool = 0;
jogo.lente.bate(1);
const dor = muda('tontura', 0.05, 0.5);
confere('pancada também', dor > 4, dor.toFixed(2));
robo.roda(0.1);
for (let i = 0; i < 60; i++) jogo.desenha(1 / 60);
const passou = muda('tontura', 0.05, 0.5);
confere('e passa', passou < 1, passou.toFixed(2));

const grao = muda('granulado', 0.3, 0.3);
confere('granulado aparece, mas é fino', grao > 0.4 && grao < 5, grao.toFixed(2));
O.granulado = true;
estado.corpo.alcool = 70;
corre(28, 0.4);
let furo = 0;
for (const [x, y] of [
  [0.1, 0.1],
  [0.5, 0.5],
  [0.9, 0.9],
]) {
  const d = olha(x, y);
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) furo++;
}
confere('a página não aparece por trás do jogo', furo === 0, furo);
estado.corpo.alcool = 0;

jogo.pausa(true);
for (const id of ['granulado', 'borrao', 'tontura']) {
  const b = document.getElementById('p-' + id);
  b.click();
  confere(`botão desliga: ${id}`, O[id] === false && b.textContent.endsWith('não'), b.textContent);
  b.click();
  confere(`e liga de novo: ${id}`, O[id] === true && b.textContent.endsWith('sim'));
}
await retrato('lente-pausa');
