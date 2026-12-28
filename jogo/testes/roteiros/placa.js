// O celular apaga a memória da placa quando o jogo fica atrás de outro aplicativo. O jogo tem que voltar inteiro.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
estado.tempo.hora = 15;
jogo.ambiente.acerta(15);
J.poe(...W(20, 24), 0);
robo.roda(1);
const tela = document.getElementById('palco');
const gl = jogo.r.getContext();
/** O que está na tela, em pontos: a mesma cena sempre dá a mesma imagem. */
const olha = () => {
  jogo.desenha(0.0001);
  const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
  gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
};
const compara = (a, b) => {
  let n = 0;
  for (let k = 0; k < a.length; k += 4)
    if (Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2])) > 24) n++;
  return (400 * n) / a.length;
};
olha();
const antes = olha();
const foi = new Promise((f) => tela.addEventListener('webglcontextlost', f, { once: true }));
const apaga = gl.getExtension('WEBGL_lose_context');
apaga.loseContext();
await foi;
confere(
  'sem placa, o jogo pausa e para de desenhar',
  jogo.semPlaca === true && jogo.estadoJogo === 'pausa',
  jogo.estadoJogo,
);
await espera(120);
apaga.restoreContext();
confere('refez as folhas sozinho', await ate(() => jogo.semPlaca === false, 40000));
jogo.pausa(false);
for (let i = 0; i < 4; i++) olha();
const pct = compara(antes, olha());
confere('voltou igual ao que era', pct < 1.5, pct.toFixed(2) + '% dos pontos mudaram');
confere('sem erro na placa', gl.getError() === 0);
await foto('voltou');
robo.roda(1);
confere('o jogo continua andando', J.livre);
