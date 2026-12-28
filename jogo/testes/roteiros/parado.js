// Parado ele não vira estátua: olha para os lados, coça a cabeça, mexe os braços. Andou, para com isso na hora.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
await espera(200);
jogo.manual = true;
const C = jogo.camera,
  E = jogo.elenco;
J.poe(...W(-40, 13.6), 0.4);
C.corta(0.4);
const pega = () => {
    E.comeca();
    let g;
    const o = E.pessoa.bind(E);
    E.pessoa = (m, v, p, so) => {
      g = [p.omE, p.omD, p.cotE, p.cotD, p.cabY, p.cabX, p.giro, p.tE, p.tD];
    };
    J.desenha(E, C);
    E.pessoa = o;
    E.termina();
    return g;
  },
  dif = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
const roda = (seg, faz) => {
  for (let i = 0; i < seg * 60; i++) {
    jogo.passo(1 / 60);
    faz?.(pega(), i / 60);
    entrada.fimDoQuadro();
  }
};
let base = null,
  cedo = 0,
  mexe = 0,
  salto = 0,
  ult = null;
roda(1.2, (g, s) => {
  if (s > 0.5) {
    base ??= g;
    cedo = Math.max(cedo, dif(g, base));
  }
});
roda(32, (g) => {
  mexe = Math.max(mexe, dif(g, base));
  if (ult) salto = Math.max(salto, dif(g, ult));
  ult = g;
});
confere('assim que para ele só respira', cedo < 0.12, cedo.toFixed(2));
confere('depois faz os gestos', mexe > 1, `maior movimento ${mexe.toFixed(1)} rad`);
confere('sem tranco entre um gesto e outro', salto < 0.42, `pior quadro ${salto.toFixed(2)} rad`);
confere('contando o tempo parado', J.toa > 20, `${J.toa.toFixed(0)} s`);
entrada._alav.y = 1;
roda(0.5, () => {});
confere('andou, o gesto acaba', J.toa === 0 && J.vel > 1);
entrada._alav.y = 0;
robo.solta();
const nomeados = Object.values(jogo.pedestres.nomeados),
  p = nomeados.find((n) => n.id === 'cida') ?? nomeados[0];
J.poe(p.x, p.z - 6.5, 0);
C.corta(0);
let var1 = new Set();
for (let i = 0; i < 900; i++) {
  jogo.passo(1 / 60);
  jogo.t += 0;
  if (i % 20) continue;
  E.comeca();
  const o = E.pessoa.bind(E);
  E.pessoa = (m, v, q) => {
    if (v === p.v) var1.add(`${q.cabY.toFixed(1)}|${q.omE.toFixed(1)}|${q.omD.toFixed(1)}`);
  };
  jogo.pedestres.desenha(E, C, jogo.t, null);
  E.pessoa = o;
  E.termina();
}
confere('quem está parado na rua também se mexe', var1.size > 6, `${p.id}: ${var1.size} poses em 15 s`);
await retrato('parado');
