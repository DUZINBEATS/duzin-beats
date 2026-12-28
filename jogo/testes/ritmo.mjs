// Prova da cadência sem navegador: um aparelho de mentira com tela, placa de vídeo e economia de bateria.
// Uso: node testes/ritmo.mjs   (leva menos de um segundo)
const { Ritmo, ESCADA } = await import(process.env.RITMO ?? new URL('../src/nucleo/ritmo.js', import.meta.url));
let falhas = 0;
const custo = (q, d, peso) => peso * (0.3 + 0.7 * ((d * d) / 4) * [0.62, 0.82, 1][q]);
/** tique = de quanto em quanto a tela aceita quadro; minimo = intervalo entre avisos; peso = ms da placa no topo; relógio de 1 ms, como no Safari.
 * trava = [de, até]: segundos em que o aparelho segura a tela em 30; toque = a pessoa tocou em Jogar depois de a capa medir a tela em T. */
function roda({
  tique = 16.6667,
  minimo = 16.6667,
  peso,
  seg = 40,
  js = 4,
  quem = () => 'pe',
  T = 1000 / 60,
  trava = null,
  toque = false,
}) {
  let q = 2;
  let d = 2;
  let mudou = 0;
  let agora = 0;
  let jogo = 0;
  let ult = 0;
  let livre = 0;
  let zero = null;
  let sorte = 7;
  const R = new Ritmo((a, b) => {
    q = a;
    d = b;
    mudou++;
  });
  const rnd = () => (sorte = (sorte * 16807) % 2147483647) / 2147483647;
  const hist = [];
  R.nitidezMax = 2;
  R.T = T;
  R._passo();
  R.prende('auto');
  R.vai(0);
  if (toque) R.toque?.();
  mudou = 0;
  while (agora < seg * 1000) {
    const preso = trava && agora / 1000 >= trava[0] && agora / 1000 < trava[1];
    const tq = preso ? 1000 / 30 : tique;
    agora = Math.ceil(Math.max(agora + (preso ? tq : minimo) - 0.01, livre) / tq - 1e-6) * tq;
    const s = agora / 1000;
    R.situa(quem(s));
    const dt = R.bate(Math.round(5000 + agora));
    if (!dt) continue;
    if (zero === null) zero = agora;
    else {
      jogo += dt;
      hist.push([s, agora - ult, q, d]);
    }
    ult = agora;
    R.custou(js);
    livre = agora + js + custo(q, d, typeof peso === 'function' ? peso(s) : peso) + (rnd() - 0.5) * 1.2;
  }
  const fps = (a, b) => {
    const l = hist.filter((h) => h[0] >= a && h[0] < b);
    return 1000 / (l.reduce((x, h) => x + h[1], 0) / l.length);
  };
  return {
    q,
    d,
    mudou,
    T: R.T,
    n: R.n,
    vel: jogo / ((ult - zero) / 1000),
    fps,
    pior: Math.max(...hist.map((h) => h[1])),
    R,
    em: (s) => hist.find((h) => h[0] >= s),
  };
}
const confere = (nome, ok, info) => {
  if (!ok) falhas++;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}${info ? ' (' + info + ')' : ''}`);
};
const n1 = (v) => v.toFixed(1);
const PRO = { tique: 8.3333 };
{
  const r = roda({ peso: 9 });
  confere(
    'aparelho folgado fica no bonito a 60',
    r.d === 2 && r.q === 2 && r.mudou === 0 && r.fps(0, 40) > 59.5,
    `${n1(r.fps(0, 40))} quadros`,
  );
}
for (const [nome, op] of [
  ['tela de 60', {}],
  ['tela de 120 do iPhone', PRO],
])
  for (const peso of [18, 24, 30]) {
    const r = roda({ ...op, peso });
    const f = r.fps(3, 40);
    confere(
      `${nome}, placa ${peso} ms: em 3 s já está liso e continua`,
      f > 57.5,
      `${n1(f)} quadros, termina em q${r.q} ${r.d}x, ${r.mudou} trocas`,
    );
  }
{
  const r = roda({ ...PRO, peso: 18, seg: 240 });
  confere('não fica subindo e descendo o gráfico', r.mudou <= 12, `${r.mudou} trocas em 4 minutos`);
}
{
  const r = roda({ tique: 33.3333, minimo: 33.3333, peso: 9 });
  confere(
    'economia de bateria: descobre a tela de 30 e devolve o gráfico bonito',
    r.T > 33 && r.q === 2 && r.d === 2 && r.pior < 210,
    `parou no máximo ${r.pior.toFixed(0)} ms`,
  );
}
{
  const r = roda({ peso: 9, T: 1000 / 30 });
  confere(
    'mediu a tela errado (30 em vez de 60): se corrige sozinho',
    r.T < 17 && r.fps(2, 40) > 59.5,
    `${n1(r.fps(2, 40))} quadros`,
  );
}
{
  const r = roda({ tique: 8.3333, minimo: 8.3333, peso: 6, js: 2 });
  confere(
    'tela que avisa 120 vezes: anda a 60 certinho',
    r.n === 2 && Math.abs(r.fps(2, 40) - 60) < 0.5,
    `${n1(r.fps(2, 40))} quadros`,
  );
}
{
  const quem = (s) => ((s > 5 && s < 20) || (s > 30 && s < 45) ? 'roda' : 'pe');
  const r = roda({ ...PRO, peso: (s) => (quem(s) === 'roda' ? 18 : 8), quem, seg: 60 });
  const a = r.em(25);
  const b = r.fps(30.2, 45);
  confere('desceu da bike: o gráfico bonito volta na hora', a[2] === 2 && a[3] === 2);
  confere('subiu de novo: já sabe o degrau, não engasga', b > 58, `${n1(b)} quadros`);
}
{
  const v = [
    roda({ ...PRO, peso: 18 }),
    roda({ ...PRO, peso: 45 }),
    roda({ peso: 45 }),
    roda({ tique: 33.3333, minimo: 33.3333, peso: 9 }),
    roda({ tique: 8.3333, minimo: 8.3333, peso: 6 }),
    roda({ peso: 9, T: 1000 / 30 }),
  ].map((r) => r.vel);
  confere(
    'o jogo anda sempre no tempo do relógio',
    v.every((x) => Math.abs(x - 1) < 0.015),
    v.map((x) => x.toFixed(3)).join(' '),
  );
}
for (const [nome, op] of [
  ['tela de 60', {}],
  ['tela de 120 do iPhone', PRO],
])
  for (const peso of [12, 18, 24]) {
    const f = roda({ ...op, peso, js: 6, T: 1000 / 30, toque: true }).fps(3, 40);
    confere(`${nome}, capa segurada em 30 e placa ${peso} ms: depois do toque anda a 60`, f > 57.5, `${n1(f)} quadros`);
  }
for (const peso of [8, 18, 24]) {
  const r = roda({ ...PRO, peso, js: 6, trava: [10, 25], seg: 60 });
  const a = r.fps(12, 25);
  const b = r.fps(27, 60);
  confere(
    `celular trava em 30 no meio do jogo e solta (placa ${peso} ms): volta aos 60`,
    a > 29 && b > 57.5,
    `${n1(a)} travado, ${n1(b)} depois`,
  );
}
{
  const r = roda({ ...PRO, peso: 24, js: 6, trava: [0, 40], seg: 90 });
  const f = r.fps(52, 90);
  confere(
    'travado desde a capa (Modo Pouca Energia) e desligado depois: percebe sozinho',
    f > 57.5 && !r.R.travada,
    `${n1(f)} quadros`,
  );
}
{
  const r = roda({ ...PRO, peso: (s) => (s < 10 ? 45 : 12), js: 6, seg: 60 });
  const f = r.fps(16, 60);
  confere(
    'caiu para 30 firmes num aperto: volta aos 60 em poucos segundos',
    r.fps(4, 10) < 45 && f > 57.5,
    `${n1(r.fps(4, 10))} no aperto, ${n1(f)} depois`,
  );
}
{
  const r = roda({ ...PRO, peso: 60, js: 6, seg: 240 });
  confere(
    'aparelho fraco de verdade fica nos 30 firmes, sem ficar tentando toda hora',
    r.fps(60, 240) > 28.5 && r.mudou < 30,
    `${n1(r.fps(60, 240))} quadros, ${r.mudou} trocas em 4 minutos`,
  );
}
{
  let k = 0;
  const l = [];
  for (const ms of [4, 12, 20, 40, 90, 300]) {
    const R = new Ritmo(() => {});
    R.nitidezMax = 2;
    R.prende('auto');
    await R.calibra(async () => ms);
    l.push(R.degrau);
    if (ESCADA[R.degrau][2] < 60) k++;
  }
  confere('a capa nunca escolhe 30 quadros', k === 0, `degraus ${l.join(' ')}`);
}
console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo');
process.exit(falhas ? 1 : 0);
