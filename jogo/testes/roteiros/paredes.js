// Ninguém atravessa parede: nem quem anda na rua, nem o olho do jogador em beco, a pé e de bike.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
await espera(200);
jogo.manual = true;
const C = jogo.camera;
const P = jogo.pedestres;
// 1. gente: uma pessoa anda de ponta a ponta em uma de cada quatro rotas, ora num sentido, ora no outro
const longe = { x: 9e3, z: 9e3, vel: 0, veiculo: null };
let ruins = 0;
let andou = 0;
let onde = '';
let presas = 0;
let rotas = 0;
for (let i = 0; i < P.rotas.length; i += 4) {
  const o = P.rotas[i];
  const n = o.p.length;
  const s = (i / 4) % 2 ? -1 : 1;
  const k0 = s > 0 ? 0 : n - 1;
  const des = o.beco ? 0 : (i / 4) % 3 ? 0.4 : -0.4;
  const a = o.p[k0];
  const q = mundo.resolve(a[0] + des, a[1] + des, 0.32, mundo.altura(a[0], a[1]));
  const p = {
    tipo: 'anda',
    x: q.x,
    z: q.z,
    y: mundo.altura(q.x, q.z),
    yaw: 0,
    vel: 0,
    fase: 0,
    ritmo: 1.4,
    rota: { p: o.p, roda: o.roda, beco: o.beco, larg: o.larg },
    alvo: o.roda ? (k0 + s + n) % n : k0 + s,
    passo: s,
    desvio: des,
    d: 10,
    jeito: 'anda',
  };
  rotas++;
  let tot = 0;
  let ant = p.alvo;
  let chegou = 0;
  for (let k = 0; k < (o.roda ? n : n - 1); k++)
    tot += Math.hypot(o.p[(k + 1) % n][0] - o.p[k][0], o.p[(k + 1) % n][1] - o.p[k][1]);
  const lim = (tot / 1.4) * 1.5 + 20;
  const dt = 1 / 20;
  for (let t = 0; t < lim && chegou < (o.roda ? n : n - 1); t += dt) {
    const x = p.x;
    const z = p.z;
    P._anda(p, dt, longe, 1e4);
    andou += Math.hypot(p.x - x, p.z - z);
    if (!mundo.livre(p.x, p.z, 0.2, p.y)) {
      ruins++;
      onde ||= `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
    }
    if (p.alvo !== ant) {
      chegou++;
      ant = p.alvo;
    }
  }
  if (chegou < (o.roda ? n : n - 1)) presas++;
}
confere(
  'gente da rua não atravessa parede',
  ruins === 0 && andou > 2000,
  `${(andou / 1000).toFixed(1)} km em ${rotas} rotas${onde ? ', primeira em ' + onde : ''}`,
);
confere('e ninguém fica preso', presas === 0, `${presas}`);
// 2. câmera: corre por becos e esquinas; entre o olho e ele nunca pode ter parede
const ve = () => {
  const c = C.position;
  const x = J.onde.x;
  const y = J.onde.y + 1.3;
  const z = J.onde.z;
  const dx = c.x - x;
  const dy = c.y - y;
  const dz = c.z - z;
  const d = Math.hypot(dx, dy, dz);
  return mundo.alcance(x, y, z, dx / d, dy / d, dz / d, d, 0) < d - 0.03;
}; // poste, galho e fio passam na frente de propósito
const quadro = () => {
  jogo.passo(1 / 60);
  entrada.fimDoQuadro();
  C.atualiza(1 / 60, J, entrada, 844 / 390);
};
const becos = mundo.BECOS.filter((b) => b.eixo === 'z' && b.x1 - b.x0 > 0.9 && b.z1 - b.z0 > 7);
let tapa = 0;
let q = 0;
let nb = 0;
for (let i = 0; i < becos.length; i += 6) {
  const b = becos[i];
  const x = (b.x0 + b.x1) / 2;
  nb++;
  robo.solta();
  J.poe(x, b.z0 + 0.6, 0);
  C.alterna(nb % 3);
  C.corta(0);
  for (let k = 0; k < 170; k++) {
    entrada._alav.y = 1;
    entrada._alav.x = k > 110 ? (nb % 2 ? 0.8 : -0.8) : 0;
    quadro();
    q++;
    if (ve()) tapa++;
  }
  entrada._alav.x = entrada._alav.y = 0;
}
confere(
  'câmera nunca fica atrás de parede no beco',
  tapa === 0 && nb > 8,
  `${q} quadros em ${nb} becos, ${tapa} tapados`,
);
robo.solta();
const m = jogo.veiculo('magrela');
tapa = q = 0;
for (const [x, z, yaw] of [
  [-300, 17.5, 1.571],
  [70, -10, 3.14],
  [-140, 60, 0],
]) {
  m.leva(...W(x, z), yaw);
  if (J.veiculo !== m) J.monta(m);
  C.alterna(1);
  C.corta(yaw);
  for (let k = 0; k < 420; k++) {
    robo.solta();
    if (m.rapidez < 7) entrada._toques.add('acel');
    entrada._alav.x = k % 140 > 95 ? 0.6 : 0;
    quadro();
    q++;
    if (ve()) tapa++;
  }
}
robo.solta();
entrada._alav.x = 0;
confere('nem de bike', tapa === 0, `${q} quadros, ${tapa} tapados`);
await retrato('bike');
