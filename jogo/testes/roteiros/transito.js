// O trânsito flui e contorna quem está plantado na rua.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
document.getElementById('joga').click();
await espera(300);
const T = jogo.transito;
const par = new Map();
const ant = new Map();
let preso = 0;
let soma = 0;
let n = 0;
let passou = 0;
let fila = 0;
J.poe(40, -57.35, 0);
robo.roda(1); // plantado na faixa de dentro da avenida
robo.roda(110, () => {
  let f = 0;
  for (const c of T.carros) {
    soma += Math.abs(c.vel);
    n++;
    const k = Math.abs(c.vel) < 0.25 ? (par.get(c) ?? 0) + 1 / 60 : 0;
    par.set(c, k);
    if (k > 25) preso++;
    if (Math.abs(c.vel) < 0.3 && Math.hypot(c.x - J.x, c.z - J.z) < 40) f++;
    if (Math.abs(c.z + 60.5) < 11) {
      const a = ant.get(c);
      if (a !== undefined && (a - J.x) * (c.x - J.x) < 0 && Math.abs(a - c.x) < 3) passou++;
      ant.set(c, c.x);
    }
  }
  fila = Math.max(fila, f);
});
confere('ninguém parado mais de 25 s', !preso);
confere('média da rua', soma / n > 5, ((soma / n) * 3.6).toFixed(0) + ' km/h');
confere('contornam o pedestre plantado', passou > 2 && fila < 6, `${passou} passaram, fila ${fila}`);
confere('ninguém me atropelou parado', J.livre);
// numa rua de uma faixa por lado só dá para passar indo um pouco para a contramão
passou = 0;
ant.clear();
J.poe(36, 22.9, 0);
robo.roda(1);
robo.roda(80, () => {
  for (const c of T.carros)
    if (Math.abs(c.z - 20) < 7.5 && Math.abs(Math.sin(c.yaw)) > 0.8) {
      const a = ant.get(c);
      if (a !== undefined && a < J.x && c.x >= J.x && c.x - a < 3) passou++;
      ant.set(c, c.x);
    } else ant.delete(c);
});
confere('na rua simples também contornam', passou > 0, `${passou} passaram do lado dele`);
