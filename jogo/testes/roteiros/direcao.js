// tela: {"w":844,"h":390,"toque":true}
// Bike, moto e carro no jeito certo: deita pouco devagar, grau que se equilibra no gás, RL, borrachão, freio de mão. E a câmera que sente a velocidade.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
await espera(200);
estado.tempo.hora = 10;
jogo.ambiente.acerta(10);
const C = jogo.camera,
  falso = { dono() {}, mancha() {}, emPe() {}, pessoa() {} },
  G = 57.2958;
let v;
const quadro = () => {
    jogo.passo(1 / 60);
    entrada.fimDoQuadro();
    C.atualiza(1 / 60, J, entrada, 844 / 390);
  },
  roda = (seg, antes) => {
    for (let i = 0; i < seg * 60; i++) {
      if (antes?.(i / 60) === false) return i / 60;
      quadro();
    }
    return seg;
  };
const t = (...l) => {
    robo.solta();
    entrada._alav.x = entrada._alav.y = 0;
    for (const k of l) entrada._toques.add(k);
  },
  vira = (x) => {
    entrada._alav.x = x;
  };
const monta = (modelo, x = -329, z = 101.2, yaw = Math.PI / 2) => {
  if (J.veiculo) {
    J.desmonta();
    J.acao = null;
  }
  if (v && v.id !== 'magrela') jogo.tiraVeiculo(v);
  v =
    modelo === 'magrela'
      ? jogo.veiculo('magrela')
      : jogo.poeVeiculo({ modelo, id: 'teste-' + modelo, x, z, yaw, dono: 'meu' });
  v.leva(x, z, yaw);
  Object.assign(v, { v: 0, lat: 0, giro: 0, grau: 0, vGrau: 0, rl: 0, vRl: 0, tombada: false });
  J.caidoPor = 0;
  J.acao = null;
  J.monta(v);
  C.alterna(1);
  C.corta(yaw);
  t();
  roda(0.2);
};
const livre = () => {
  const perto = (o) => Math.abs(o.z - v.z) < 18 && Math.abs(o.x - v.x) < 70;
  for (const c of jogo.transito.carros.filter(perto)) jogo.transito.tira(c);
  for (const p of jogo.pedestres.gente) if (perto(p)) p.x += 400;
}; // rua só dele: aqui se mede a direção, não o trânsito
const ate = (kmh, seg = 14) =>
  roda(seg, () => {
    livre();
    if (v.rapidez * 3.6 >= kmh) return false;
    t('acel');
  });
const inclina = (kmh) => {
  ate(kmh);
  let m = 0;
  roda(1.1, () => {
    livre();
    t(...(v.rapidez * 3.6 < kmh ? ['acel'] : []));
    vira(1);
    m = Math.max(m, Math.abs(v.roll));
  });
  t();
  return m * G;
};

monta('magrela');
const b18 = inclina(18);
confere('bike a 18 km/h deita pouco', b18 > 8 && b18 < 23, `${b18.toFixed(0)}° (era 41°)`);
monta('ligeira');
const m20 = inclina(20);
confere('moto devagar quase não deita', m20 < 22, `${m20.toFixed(0)}° (era 47°)`);
monta('ligeira');
const m60 = inclina(60);
confere('moto correndo deita de verdade', m60 > 24 && m60 < 46, `${m60.toFixed(0)}°`);

monta('ligeira');
roda(0.8);
const d0 = C.dist,
  f0 = C.c.fov;
ate(75);
roda(0.6, () => {
  livre();
  t('acel');
});
const d1 = C.dist,
  f1 = C.c.fov;
roda(0.45, () => {
  livre();
  t('freio');
});
const d2 = C.dist;
confere(
  'acelerou: a câmera fica para trás e abre',
  d1 > d0 * 1.15 && f1 > f0 + 7,
  `${d0.toFixed(1)} → ${d1.toFixed(1)} m, ${f0.toFixed(0)}° → ${f1.toFixed(0)}°`,
);
confere('freou: a câmera chega perto', d2 < d1 - 0.35, `${d2.toFixed(1)} m`);
monta('ligeira');
C.alterna(3);
roda(0.6);
const g0 = C.c.fov;
ate(70);
roda(0.5, () => {
  livre();
  t('acel');
});
confere(
  'em primeira pessoa também sente a velocidade',
  C.c.fov > g0 + 5 && C.modo === 'primeira',
  `${g0.toFixed(0)}° → ${C.c.fov.toFixed(0)}°`,
);
jogo.desenha(1 / 60);
await retrato('primeira');

monta('ligeira');
ate(35);
let caiu = roda(6, () => {
  livre();
  if (v.tombada || J.caidoPor > 0) return false;
  t('acel', 'turbo');
});
confere('grau sem cuidado: vira para trás', caiu > 0.7 && caiu < 5.9, `${caiu.toFixed(1)} s`);
monta('ligeira');
ate(35);
let meio = 0,
  tempo = 0;
roda(8, () => {
  livre();
  if (v.tombada || J.caidoPor > 0) return false;
  const a = v.grau * G;
  t(...(a < 40 ? ['acel', 'turbo'] : a < 52 ? ['acel'] : []));
  if (a > 25) tempo += 1 / 60;
});
confere('grau dosando no gás: segura', !v.tombada && tempo > 5, `${tempo.toFixed(1)} s no ar`);
let desce = roda(3, () => {
  livre();
  t();
  if (v.grau < 0.02) return false;
});
confere('soltou tudo: a roda desce sem tombo', desce < 2.5 && !v.tombada, `${desce.toFixed(1)} s`);
monta('ligeira');
ate(55);
let rl = 0;
roda(2.5, () => {
  livre();
  if (v.tombada) return false;
  t(...(v.rl * G < 34 ? ['espaco'] : []));
  rl = Math.max(rl, v.rl * G);
});
confere('RL no freio da frente', rl > 20 && !v.tombada, `${rl.toFixed(0)}°`);
monta('ligeira', -66, 103.5);
let a0 = v.yaw,
  gira = 0;
roda(2.2, () => {
  livre();
  t('acel', 'espaco');
  vira(1);
  const d = v.yaw - a0;
  gira += Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  a0 = v.yaw;
});
confere('borrachão parado: a traseira gira', gira * G > 90, `${(gira * G).toFixed(0)}°`);
monta('drible');
ate(58);
a0 = v.yaw;
gira = 0;
roda(1.6, () => {
  livre();
  t('espaco');
  vira(1);
  const d = v.yaw - a0;
  gira += Math.atan2(Math.sin(d), Math.cos(d));
  a0 = v.yaw;
});
confere('carro: freio de mão roda a traseira', Math.abs(gira) * G > 75, `${Math.abs(gira * G).toFixed(0)}°`);
t();
