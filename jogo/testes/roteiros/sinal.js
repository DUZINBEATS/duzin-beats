// tela: {"w":844,"h":390,"toque":true}
// Semáforo: carro para no vermelho, anda no verde, pedestre atravessa na vez dele, quem fura leva multa, de madrugada pisca.
const { SINAIS, corDoSinal, CICLO } = jogo.sinais;
estado.marcas.acordou = true;
jogo.comeca();
estado.tempo.hora = 14;
const { transito, pedestres, jogador, hud } = jogo;
const poe = (x, z, yaw = 0) => {
  if (jogador.veiculo) jogador.desmonta();
  jogador.poe(x, z, yaw);
};

// 1) carros: do lado do cruzamento, dois minutos olhando quem passa da linha no vermelho
let furou = 0;
let quem = '';
let passou = 0;
let parados = 0;
let maiorFila = 0;
const antes = new Map();
const S = SINAIS[1];
poe(S.x + 10, S.z + 10);
const olha = () => {
  let fila = 0;
  for (const c of transito.carros)
    for (const s of SINAIS) {
      const dx = c.x - s.x;
      const dz = c.z - s.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
      const k = c;
      const f = c.f;
      if (!f?.reta) {
        antes.delete(k);
        continue;
      }
      const emX = Math.abs(Math.sin(c.yaw)) > 0.707;
      const resta = f.total - c.s;
      const dentro = resta < c.tam + 2.8;
      /* o bico passou mais de 1 m da linha, que fica 3,9 m antes da faixa */ const a = antes.get(k);
      if (a && a.f === f && !a.dentro && dentro && c.vel > 0.8) {
        passou++;
        if (jogo.sinais.haQuanto(s.k, emX, jogo.t) > 0.5) {
          furou++;
          quem ||= `, ${c.modelo} a ${c.vel.toFixed(1)} m/s, ${jogo.sinais.haQuanto(s.k, emX, jogo.t).toFixed(1)} s depois, vai virar ${c.prox}, esperava ${(a.linha ?? 0).toFixed(1)} m antes, paciência ${(c.paciencia ?? 0).toFixed(1)}`;
        } /* quem para com o bico em cima da faixa logo depois de fechar não furou */
      }
      antes.set(k, { f, dentro, linha: resta - c.tam - 3.9 });
      if (c.vel < 0.3 && resta < 40) fila++;
    }
  maiorFila = Math.max(maiorFila, fila);
  if (fila) parados++;
};
for (let i = 0; i < 1200; i++) {
  robo.roda(0.1);
  olha();
  if (i % 300 === 299) await espera(0);
}
confere('carros passam no sinal', passou >= 6, `${passou} passaram em 120 s`);
confere('nenhum carro fura o vermelho', furou === 0, `${furou} furaram${quem}`);
confere('forma fila no vermelho', parados > 20, `${parados} vezes com alguém parado, maior fila ${maiorFila}`);
await retrato('sinal_dia');

// 2) o trânsito não engarrafa: em um ciclo inteiro ninguém fica preso mais que uma volta
const preso = new Map();
let pior = 0;
for (let i = 0; i < (CICLO * 2.4) / 0.25; i++) {
  robo.roda(0.25);
  for (const c of transito.carros) {
    const p = c.vel < 0.3 ? (preso.get(c) ?? 0) + 0.25 : 0;
    preso.set(c, p);
    pior = Math.max(pior, p);
  }
  if (i % 60 === 59) await espera(0);
}
confere(
  'ninguém fica preso além do vermelho',
  pior < CICLO * 1.7,
  `pior espera ${pior.toFixed(1)} s, ciclo ${CICLO.toFixed(1)} s`,
);

// 3) pedestre: atravessa na faixa, e só na vez dele
let cruzou = 0;
let errado = 0;
const vistos = new Set();
for (const p of pedestres.gente) if (p.cruza?.indo) vistos.add(p.cruza); // quem já vinha atravessando não conta
for (let i = 0; i < 1500; i++) {
  robo.roda(0.1);
  for (const p of pedestres.gente) {
    const c = p.cruza;
    if (c?.indo && !vistos.has(c)) {
      vistos.add(c);
      cruzou++;
      if (![0, 0.05, 0.1].some((d) => jogo.sinais.podeAtravessar(c.k, c.emX, jogo.t - d, estado.tempo.hora))) errado++;
    }
  }
  if (i % 300 === 299) await espera(0);
}
confere('pedestres atravessam na faixa', cruzou > 0, `${cruzou} travessias em 150 s`);
confere('pedestre só começa no verde dele', errado === 0, `${errado} fora da hora`);

// 4) jogador de moto fura o vermelho onde tem câmera: multa de R$ 293,47 e 7 pontos
const C = SINAIS[2];
const moto =
  jogo.poeVeiculo?.({ id: 'teste', modelo: 'ligeira', x: C.x - 30, z: C.z + 2.9, yaw: Math.PI / 2, dono: 'meu' }) ??
  jogo.garanteVeiculo('ligeira');
poe(C.x - 31, C.z + 4, Math.PI / 2);
jogador.monta(moto);
hud.aviso('', 0);
const limpa = () => {
  for (const c of [...transito.carros]) if (Math.hypot(c.x - C.x, c.z - C.z) < 60) transito.tira(c);
}; // o teste empurra a moto: sem carro no caminho
const corre = async (espera0) => {
  for (let i = 0; i < 700; i++) {
    const u = corDoSinal(C.k, true, jogo.t, estado.tempo.hora);
    const h = jogo.sinais.haQuanto(C.k, true, jogo.t);
    if (espera0 === 'vermelho' ? h > 1 && h < 3 : u === 2 && corDoSinal(C.k, true, jogo.t + 5, estado.tempo.hora) === 2)
      break;
    robo.roda(0.1);
  }
  moto.leva?.(C.x - 26, C.z + 2.9, Math.PI / 2);
  moto.poeVel?.(11, 0);
  for (let i = 0; i < 40; i++) {
    limpa();
    if (!jogador.veiculo) jogador.monta(moto);
    moto.leva?.(C.x - 26 + i * 1.1, C.z + 2.9, Math.PI / 2);
    moto.poeVel?.(11, 0);
    robo.roda(1 / 30);
  }
};
const n0 = estado.multas.length;
await corre('verde');
confere('verde não multa', estado.multas.length === n0, `${estado.multas.length - n0} multas`);
await corre('vermelho');
const m = estado.multas.at(-1);
confere(
  'furar o vermelho multa',
  estado.multas.length === n0 + 1 && m?.valor === 29347 && estado.docs.pontos === 7,
  JSON.stringify(m ?? null) + ' pontos ' + estado.docs.pontos,
);
await retrato('sinal_multa');

// 5) madrugada: pisca no amarelo e ninguém é multado
estado.tempo.hora = 2;
const n1 = estado.multas.length;
robo.roda(0.5);
confere('de madrugada pisca', corDoSinal(C.k, true, jogo.t, 2) === 3);
moto.leva?.(C.x - 26, C.z + 2.9, Math.PI / 2);
for (let i = 0; i < 40; i++) {
  limpa();
  if (!jogador.veiculo) jogador.monta(moto);
  moto.leva?.(C.x - 26 + i * 1.1, C.z + 2.9, Math.PI / 2);
  moto.poeVel?.(11, 0);
  robo.roda(1 / 30);
}
confere('de madrugada não multa', estado.multas.length === n1);
estado.tempo.hora = 21;
jogador.desmonta();
poe(S.x - 10.5, S.z + 9.5, 2.6);
robo.roda(1);
await retrato('sinal_noite');
