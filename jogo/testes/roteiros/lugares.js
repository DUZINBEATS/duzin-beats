// Ninguém e nenhum endereço dentro de parede.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
document.getElementById('joga').click();
await espera(300);
robo.roda(0.3);
const { solido, livre, altura, pisoSolido, LOCAIS, ENTREGAS } = mundo;
const dentro = [];
const preso = [];
let n = 0;
const ve = (nome, x, z, _r = 0.3, alcance = 1.3) => {
  n++;
  const y = Math.max(altura(x, z), pisoSolido(x, z, altura(x, z) + 0.3));
  const s = [0.4, 1.0, 1.6].some((h) => solido(x, y + h, z));
  let perto = 0;
  for (let a = 0; a < 16; a++) {
    const px = x + Math.sin((a * Math.PI) / 8) * alcance;
    const pz = z + Math.cos((a * Math.PI) / 8) * alcance;
    if (livre(px, pz, 0.3, altura(px, pz))) perto++;
  }
  if (s) dentro.push(`${nome} ${x},${z}`);
  else if (perto < 1) preso.push(`${nome} ${x},${z}`);
};
for (const [id, p] of Object.entries(jogo.pedestres.nomeados)) ve('pessoa ' + id, p.x, p.z, 0.3, 2.6);
for (const [k, l] of Object.entries(LOCAIS)) ve('local ' + k, l.x, l.z);
for (const e of ENTREGAS) ve('entrega ' + e.nome, e.x, e.z);
for (const v of jogo.veiculos) ve('veiculo ' + v.id, v.x, v.z, 0.4);
confere('ninguém dentro de parede', !dentro.length, `${n} conferidos ${dentro.join('; ')}`);
confere('dá para chegar perto de todos', !preso.length, preso.join('; '));
