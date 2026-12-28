// O corpo dele: arrancar, frear, meia-volta, pulo, mureta, muro, queda, nado, montar e descer. E a câmera firme na corrida.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
document.getElementById('joga').click();
await espera(500);
const C = jogo.camera,
  falso = { dono() {}, mancha() {}, emPe() {}, pessoa() {} };
await retrato('comeco');
const quadro = () => {
  jogo.passo(1 / 60);
  entrada.fimDoQuadro();
  C.atualiza(1 / 60, J, entrada, 844 / 390);
  J.desenha(falso, C);
};
const roda = (seg, antes) => {
    for (let i = 0; i < seg * 60; i++) {
      if (antes?.(i / 60) === false) return i / 60;
      quadro();
    }
    return seg;
  },
  poe = (x, z, yaw, y) => {
    robo.solta();
    J.poe(...W(x, z), yaw, y);
    C.corta(yaw);
    roda(0.2);
  };
const vai = (y = 1, x = 0) => {
    entrada._alav.x = x;
    entrada._alav.y = y;
  },
  corre = () => {
    vai();
    entrada._toques.add('turbo');
  },
  frente = (d) => mundo.apoioNaFrente(J.x, J.z, J.y, Math.sin(J.yaw), Math.cos(J.yaw), 2.35, d);
const ateMuro = (d, como) => {
  roda(8, () => {
    if (frente(d)) return false;
    como();
  });
  entrada.aperta('espaco');
};

poe(-60, 14, 1.571);
let t = roda(4, () => {
  if (J.vel > CFG.pe.correr * 0.93) return false;
  corre();
});
confere('arranca com peso', t > 0.9 && t < 2.6, `${t.toFixed(2)} s até correr`);
roda(1, corre);
const x0 = J.x;
robo.solta();
t = roda(3, () => (J.vel > 0 ? undefined : false));
confere('freia sem patinar', J.x - x0 > 0.8 && J.x - x0 < 3, `${(J.x - x0).toFixed(1)} m em ${t.toFixed(2)} s`);
poe(-60, 14, 1.571);
roda(2, corre);
t = roda(3, () => {
  if (Math.sin(J.yaw) < -0.8 && J.vel > 2) return false;
  vai(-1);
  entrada._toques.add('turbo');
});
confere('meia-volta fincando o pé', t > 0.25 && t < 1.3, `${t.toFixed(2)} s`);
poe(-60, 14, 1.571);
let alto = 0;
const y0 = J.y;
entrada.aperta('espaco');
t = roda(2, (s) => {
  alto = Math.max(alto, J.y - y0);
  if (s > 0.3 && !J.noAr) return false;
});
confere('pulo', alto > 0.6 && alto < 0.9, `${alto.toFixed(2)} m, ${t.toFixed(2)} s`);
poe(-43, -9, 0);
ateMuro(1.2, corre);
let anda = 0;
roda(1, () => {
  anda = Math.max(anda, J.y);
  corre();
});
confere(
  'passa por cima do banco sem parar',
  J.z > W(-43, -4)[1] && !J.noAr && J.vel > 2,
  `z ${J.z.toFixed(1)}, vel ${J.vel.toFixed(1)}`,
);
poe(-229, -40.2, 0);
ateMuro(0.8, () => vai());
roda(1.6);
confere('escala o contêiner', J.y > 1.9, `altura ${J.y.toFixed(2)}`);
poe(-60, 14, 1.571);
roda(1.6, corre);
J.y += 3.3;
J.noAr = true;
J.vy = 0;
let rolou = false;
roda(1.6, () => {
  rolou ||= !!J.acao;
  corre();
});
confere('cai correndo e rola', rolou && J.caidoPor <= 0 && J.vel > 2, `vel ${J.vel.toFixed(1)}`);
poe(-60, 14, 1.571);
J.y += 6;
J.noAr = true;
roda(1.4);
const chao = J.caidoPor > 0;
roda(2.5);
confere('queda alta derruba e ele levanta', chao && J.livre);
poe(-60, 146, 0);
roda(9, corre);
const fundo = mundo.agua(J.x, J.z);
confere(
  'nada quando não dá pé',
  J.nadando && Math.abs(J.y - (mundo.altura(J.x, J.z) + fundo - 1.42)) < 0.15,
  `fundo ${fundo.toFixed(1)} m, vel ${J.vel.toFixed(1)}`,
);
await retrato('nado');
C.yaw = J.yaw = Math.PI;
roda(14, corre);
confere(
  'volta a andar na areia',
  !J.nadando && J.vel > CFG.pe.trotar * 0.9,
  `vel ${J.vel.toFixed(1)}, fôlego ${J.gas.toFixed(2)}`,
);

const m = jogo.veiculo('magrela');
robo.solta();
J.poe(m.x + 0.9, m.z - 0.4, 0);
C.corta(0);
roda(0.2);
const rot = robo.usa();
confere('monta passando a perna', J.veiculo === m, rot);
J.desmonta();
confere('desce com gesto', !!J.acao);
roda(0.8);
confere('e fica livre', J.livre && !J.veiculo);
const d = [];
for (let i = 0; i < 4; i++) {
  poe(-60, 20, 1.571);
  roda(1.2, corre);
  d.push(C.modo === 'primeira' ? 0 : +C.dist.toFixed(1));
  entrada.aperta('camera');
  quadro();
}
confere('quatro câmeras', d.includes(0) && new Set(d).size === 4, d.join(' · '));
C.alterna(1);
let pior = 0,
  n = 0;
for (const [x, z, yaw] of [
  [-10, 26.3, 1.571],
  [-60, 13.8, 1.571],
  [20, -52, -1.571],
]) {
  poe(x, z, yaw);
  roda(0.6, corre);
  let a, b;
  roda(6, () => {
    corre();
    const y = C.position.y,
      q = C.dist;
    if (a) {
      const ay = Math.abs(y - 2 * a[0] + a[1]),
        ad = Math.abs(q - 2 * b[0] + b[1]);
      pior = Math.max(pior, ay, ad);
      if (ay > 0.004 || ad > 0.01) n++;
    }
    a = [y, a?.[0] ?? y];
    b = [q, b?.[0] ?? q];
  });
}
confere('câmera firme na corrida', n === 0, `pior ${(pior * 1000).toFixed(1)} mm por quadro²`);
await retrato('corrida');
