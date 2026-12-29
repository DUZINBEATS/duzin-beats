// O corte por parede (grafico/horizonte.js) tira do desenho o que está escondido. Não pode comer nada que apareça:
// a mesma vista, com ele e sem ele, tem que sair igual, e com bem menos triângulo.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
const C = jogo.camera;
const gl = jogo.r.getContext();
const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
const tira = () => {
  jogo.desenha(0);
  const p = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p);
  return p;
};
const LUGARES = [
  ['rua', -14, 22, 2.2],
  ['avenida', 0, -57, 3.2],
  ['pé do morro', 0, -100, 2.4],
  ['alto do morro', -20, -150, 2.4],
  ['mirante', -23, -218, 3.4],
  ['baixada', -250, 10, 2.2],
  ['feira', 0, 0, 2.2],
  ['rico', 215, 20, 2.6],
  ['condomínio', 290, 20, 2.6],
  ['praia', 89, 119, 2.2],
  ['marina', 532, -3, 2.6],
  ['Pedra Verde', 800, 44, 2.4],
];
let com = 0;
let sem = 0;
for (const [nome, x, z, alto] of LUGARES) {
  J.poe(x, z, 0);
  const y = mundo.altura(x, z) + alto;
  let pior = 0;
  for (const yaw of [0.4, 2.5, 4.6]) {
    C.planta([x, y, z], [x + Math.sin(yaw) * 10, y - 0.6, z + Math.cos(yaw) * 10], 58);
    jogo.passo(1 / 60);
    for (let i = 0; i < 10; i++) jogo.desenha(0);
    const a = tira();
    com += jogo.r.info.render.triangles;
    mundo.CORTE.ligado = false;
    const b = tira();
    sem += jogo.r.info.render.triangles;
    mundo.CORTE.ligado = true;
    let n = 0;
    for (let i = 0; i < a.length; i += 4)
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
    pior = Math.max(pior, n);
  }
  // uma lasca de carro passando no fundo é aceitável: 160 pontos são 0,03% da tela
  confere(`${nome}: a tela sai igual`, pior <= 160, `${pior} pontos de ${w * h}`);
}
confere('desenha bem menos', com < sem * 0.88, `${Math.round(com / 36)} em vez de ${Math.round(sem / 36)} triângulos`);
