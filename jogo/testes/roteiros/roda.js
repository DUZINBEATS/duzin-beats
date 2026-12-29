// tela: {"w":844,"h":390,"toque":true}
// Raio em cada roda e colisão contínua: a roda fica no chão, o corpo balança na mola, e ninguém atravessa parede correndo.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
jogo.transito.carros.length = 0;
jogo.pedestres.gente.length = 0;
const C = (o) => ({ acel: 0, freio: 0, dir: 0, grau: false, mao: false, folego: 1, ...o });
let n = 0;
const nasce = (modelo, x, z, yaw, v = 0) => {
  const m = jogo.poeVeiculo({ id: 'roda' + n++, modelo, x, z, yaw, dono: 'meu' });
  m.v = v;
  return m;
};
/** Distância, em metros, entre a borracha de cada roda e o chão embaixo dela. */
const folga = (v) => {
  const carro = v.tipo === 'carro';
  const e = v.p.entreEixos / 2;
  let pior = 0;
  for (let i = 0; i < (carro ? 4 : 2); i++) {
    const f = (carro ? i < 2 : i < 1) ? e : -e;
    const l = carro ? (i & 1 ? -v.p.bitola : v.p.bitola) : 0;
    const corpo = v.y - Math.sin(v.pitch) * f + (carro ? Math.sin(v.roll) * l : 0);
    pior = Math.max(pior, Math.abs(corpo + v.susp[i] - v.piso[i]));
  }
  return pior;
};

// parado com duas rodas na calçada: cada roda no seu chão, corpo torto
const meia = nasce('tatu', ...W(-30, 14.95), Math.PI / 2);
for (let i = 0; i < 90; i++) meia.atualiza(1 / 60);
const alto = Math.max(...meia.piso) - Math.min(...meia.piso);
confere('duas rodas em cima da guia', alto > 0.1 && Math.abs(meia.roll) > 0.06, `${(alto * 100).toFixed(0)} cm`);
confere('roda nenhuma flutua nem afunda', folga(meia) < 0.012, `${(folga(meia) * 1000).toFixed(1)} mm`);
jogo.tiraVeiculo(meia);

// lombada: devagar o corpo sobe menos que a roda; correndo, todas saem do chão ou a mola engole, mas nunca atravessa o asfalto
const L = jogo.lombadas.find((l) => l.eixo === 'x');
for (const modelo of ['tatu', 'tie', 'guara', 'ligeira', 'magrela']) {
  const v = nasce(modelo, L.x - 9, L.z + 3, Math.PI / 2, modelo === 'magrela' ? 5.5 : 9);
  let entra = 0;
  let sobe = 0;
  for (let i = 0; i < 130; i++) {
    v.atualiza(1 / 60, C({ acel: 0.2 }));
    if (!v.noAr) entra = Math.max(entra, folga(v));
    sobe = Math.max(sobe, v.y - mundo.altura(v.x, v.z));
  }
  confere(`${modelo}: a lombada não joga para o alto`, sobe < 0.14, `${(sobe * 100).toFixed(0)} cm`);
  confere(`${modelo}: roda acompanha o chão`, entra < 0.06, `${(entra * 100).toFixed(1)} cm`);
  jogo.tiraVeiculo(v);
}

// rampa: sai do chão, cai e para de balançar logo
const salto = nasce('drible', ...W(-20, 118), Math.PI / 2, 14);
salto.y += 1.6;
salto.noAr = true;
let voou = 0;
let parou = 0;
for (let i = 0; i < 150; i++) {
  salto.atualiza(1 / 60, C({ acel: 0.3 }));
  if (salto.noAr) voou += 1 / 60;
  else if (!parou && Math.abs(salto.vy) < 0.05) parou = i / 60;
}
confere('caiu de 1,6 m e assentou', voou > 0.25 && parou > 0 && parou < 1.6, `${voou.toFixed(2)} s no ar`);
jogo.tiraVeiculo(salto);

// parede fina na areia: em qualquer velocidade e com o celular travando
const [ax, az] = W(-60, 128);
mundo.poeCaixa(ax + 40, ax + 40.1, az - 12, az + 12, 3, -2);
for (const [modelo, v0] of [
  ['magrela', 12],
  ['ligeira', 30],
  ['quebrada', 40],
  ['tatu', 27],
  ['tie', 60],
])
  for (const qps of [60, 20, 8]) {
    const v = nasce(modelo, ax, az, Math.PI / 2, v0);
    let maior = -1e9;
    for (let t = 0; t < 2.4; t += 1 / qps) {
      v.v = Math.max(v.v, t < 0.2 ? v0 : 0);
      v.atualiza(1 / qps, C({ acel: 1 }));
      maior = Math.max(maior, v.x);
    }
    confere(
      `${modelo} a ${Math.round(v0 * 3.6)} km/h, ${qps} qps: a parede segura`,
      maior < ax + 40,
      `${(ax + 40 - maior).toFixed(2)} m`,
    );
    jogo.tiraVeiculo(v);
  }
// quem é arremessado também não passa
J.poe(ax + 30, az, Math.PI / 2);
J.derruba(38, 0, 2);
for (let i = 0; i < 40; i++) jogo.passo(1 / 60);
confere('gente arremessada para na parede', J.x < ax + 40, `${(ax + 40 - J.x).toFixed(2)} m`);
