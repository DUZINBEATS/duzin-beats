// Rua larga: medida de cada rua, carro dentro da faixa, feira fechada para carro, seta do GPS pela direita e salvamento antigo no lugar certo.
estado.marcas.acordou = true;
estado.missoes['pao-da-mae'] = 1;
jogo.missoes.atual = null;
jogo.comeca();
await espera(200);
estado.tempo.hora = 14;
const { tipoEm, T, ZS, XS, FAIXAS } = mundo;
const rua = (x, z) => {
  const t = tipoEm(x, z);
  return t === T.ASFALTO || t === T.PARALELO || t === T.VIELA;
}; // VIELA = a rua do morro

// 1. largura no meio do quarteirão: asfalto de guia a guia, contando o canteiro, e a calçada
const mede = (x, z, dx, dz) => {
  const vai = (s) => {
    let d = 0;
    while (
      d < 30 &&
      (rua(x + dx * s * d, z + dz * s * d) || (d < 3 && tipoEm(x + dx * s * d, z + dz * s * d) === T.GRAMA))
    )
      d += 0.05;
    return d;
  };
  return vai(1) + vai(-1);
};
const meioX = (XS[5] + XS[6]) / 2;
const lr = mede(meioX, ZS[1].c, 0, 1);
const ls = mede(meioX, ZS[0].c, 0, 1);
const lp = mede(meioX, ZS[2].c, 0, 1);
const ln = mede(XS[6], (ZS[1].c + ZS[2].c) / 2, 1, 0);
confere(
  'rua comum com 15 m',
  Math.abs(lr - 15) < 0.3 && Math.abs(ln - 15) < 0.3,
  `${lr.toFixed(1)} e ${ln.toFixed(1)} m (era 10)`,
);
confere(
  'avenidas com 22 e 23 m e canteiro',
  Math.abs(ls - 22) < 0.3 &&
    Math.abs(lp - 23) < 0.3 &&
    tipoEm(meioX, ZS[0].c) === T.GRAMA &&
    tipoEm(meioX, ZS[2].c) === T.GRAMA,
  `${ls.toFixed(1)} e ${lp.toFixed(1)} m (eram 10 e 14)`,
);

// 2. trânsito: todo carro com as rodas no asfalto, na faixa, na mão certa e sem entrar um no outro
const TR = jogo.transito;
let fora = 0;
let ondeFora = '';
let torto = 0;
let batidos = 0;
let ondeBate = '';
let n = 0;
let contra = 0;
const tipos = new Set();
const duas = [0, 0];
let trocas = 0;
const faixaDe = new Map();
for (const [px, pz] of [
  [0, 11],
  [0, -52.5],
  [-60, 86],
  [240, 11],
]) {
  J.poe(px, pz, 0);
  TR.carros.length = 0;
  TR.cruz.clear();
  TR.cheio = false;
  robo.roda(6);
  for (let k = 0; k < 150; k++) {
    robo.roda(0.25);
    for (const c of TR.carros) {
      n++;
      tipos.add(c.modelo);
      const sn = Math.sin(c.yaw);
      const cs = Math.cos(c.yaw);
      const l = c.tipo === 'moto' ? 0.3 : c.tam > 4 ? 1.1 : 0.78;
      const e = c.tam * 0.85;
      let ok = true;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) if (!rua(c.x + sn * e * a + cs * l * b, c.z + cs * e * a - sn * l * b)) ok = false;
      if (!ok) {
        fora++;
        ondeFora ||= `${c.modelo} ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`;
      }
      const f = c.f;
      if (f?.reta && !c.contorna && Math.abs(c.desvio) < 0.1 && Math.hypot(c.dx, c.dz) < 0.2 && f.i === f.o) {
        const emX = Math.abs(sn) > 0.707;
        const r = emX ? ZS.find((q) => Math.abs(q.c - c.z) < 14) : null;
        const x = emX ? null : XS.find((q) => Math.abs(q - c.x) < 9);
        const lat = emX ? r && (c.z - r.c) * Math.sign(sn) : x !== undefined && (c.x - x) * -Math.sign(cs);
        if (lat !== false && lat !== undefined && c.z > -75) {
          if (lat < 0) contra++;
          const m = FAIXAS(emX ? r.m : 7.5).meio;
          const d = Math.min(...m.map((q) => Math.abs(q - lat)));
          if (d > 0.35) torto++;
          if (m.length > 1) duas[lat > 5 ? 1 : 0]++;
        }
      }
      if (f?.reta && f.larga) {
        const v = faixaDe.get(c);
        if (v !== undefined && v !== f.o && c.s > f.troca) trocas++;
        faixaDe.set(c, c.s > f.troca ? f.o : f.i);
      }
      for (const o of TR.carros)
        if (o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 5) {
          const q = (o.x - c.x) * sn + (o.z - c.z) * cs;
          const w = Math.abs((o.x - c.x) * cs - (o.z - c.z) * sn);
          if (
            Math.abs(q) < (c.tam + o.tam) * 0.8 &&
            w < (c.tipo === 'moto' ? 0.35 : 0.8) + (o.tipo === 'moto' ? 0.35 : 0.8) - 0.25 &&
            Math.abs(Math.cos(c.yaw - o.yaw)) > 0.8
          ) {
            batidos++;
            ondeBate ||= `${c.modelo} e ${o.modelo} em ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`;
          }
        }
    }
  }
  await espera(0);
}
confere('carro sempre no asfalto', fora / n < 0.002, `${fora} de ${n}${ondeFora ? ', primeiro ' + ondeFora : ''}`);
confere('no meio da faixa e na mão certa', torto / n < 0.01 && contra === 0, `${torto} tortos, ${contra} na contramão`);
confere(
  'usam as duas faixas da avenida',
  duas[0] > 40 && duas[1] > 40,
  `dentro ${duas[0]}, fora ${duas[1]}, ${trocas} trocas`,
);
confere('um não entra no outro', batidos / n < 0.003, `${batidos} de ${n}${ondeBate ? ', primeiro ' + ondeBate : ''}`);

// 3. feira: moto e bicicleta passam pelo vão, carro não
const tenta = (modelo) => {
  const v = jogo.poeVeiculo({ id: 'teste-' + modelo, modelo, x: 0, z: 13, yaw: Math.PI, dono: 'meu' });
  J.monta(v);
  for (const p of jogo.pedestres.gente) if (Math.abs(p.x) < 3) p.x += 400;
  robo.roda(3.2, () => {
    for (const c of [...TR.carros]) if (Math.hypot(c.x - v.x, c.z - v.z) < 30) TR.tira(c);
    robo.segura(...(v.v < 6 ? ['acel'] : []));
  });
  robo.solta();
  const z = v.z;
  J.desmonta();
  J.acao = null;
  jogo.tiraVeiculo(v);
  return z;
};
const zc = tenta('tatu');
const zm = tenta('ligeira');
confere(
  'na feira carro não entra, moto entra',
  zc > 6.5 && zm < 2,
  `carro parou em ${zc.toFixed(1)}, moto foi até ${zm.toFixed(1)}`,
);

// 4. GPS: a seta vai pela direita, no asfalto, fora do canteiro
let pontos = 0;
let ruins = 0;
let pior = '';
const L = Object.values(mundo.LOCAIS);
const E = mundo.ENTREGAS;
for (let i = 0; i < L.length; i++)
  for (const e of [E[i % E.length], L[(i * 7 + 3) % L.length]]) {
    estado.celular.destino = null;
    J.poe(L[i].x, L[i].z, 0);
    estado.celular.destino = { x: e.x, z: e.z, nome: 'x', r: 1 };
    jogo.tRota = 0;
    jogo.passo(1 / 60);
    const t = jogo.trilho;
    if (!t) continue;
    for (let k = 1; k < t.length - 1; k++) {
      const a = t[k - 1];
      const b = t[k];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 3; s < l - 3; s += 3) {
        const x = a.x + ((b.x - a.x) * s) / l;
        const z = a.z + ((b.z - a.z) * s) / l;
        pontos++;
        if (tipoEm(x, z) === T.GRAMA || tipoEm(x, z) === T.CALCADA || tipoEm(x, z) === T.LOTE) {
          ruins++;
          pior ||= `${x.toFixed(0)}, ${z.toFixed(0)} tipo ${tipoEm(x, z)}`;
        }
      }
    }
  }
estado.celular.destino = null;
confere(
  'seta do GPS no asfalto e na mão',
  pontos > 1500 && ruins / pontos < 0.01,
  `${ruins} de ${pontos}${pior ? ', primeira ' + pior : ''}`,
);

// 5. quem salvou no mapa antigo: a bicicleta e o destino mudam junto com a rua
estado.garagem.magrela = { x: -30, z: 25.4, yaw: 1.57 };
estado.celular.destino = { x: 71, z: 88, nome: 'Praia', r: 6 };
estado.mapa = 1;
jogo.salvou = true;
const s = JSON.parse(JSON.stringify(estado));
localStorage.setItem('vila-maracuja.v2', JSON.stringify(s));
estado.garagem.magrela = {};
Object.defineProperty(localStorage, 'setItem', { value() {} });
// recarrega
const [bx, bz] = W(-30, 25.4);
const [dx, dz] = W(71, 88);
const g = estado.garagem.magrela;
const d = estado.celular.destino;
const m = jogo.veiculo('magrela');
confere(
  'salvamento antigo vai para o lugar novo',
  estado.mapa === 2 &&
    Math.hypot(g.x - bx, g.z - bz) < 0.1 &&
    Math.hypot(d.x - dx, d.z - dz) < 0.1 &&
    mundo.livre(m.x, m.z, 0.4, m.y, m),
  `bike em ${g.x.toFixed(1)}, ${g.z.toFixed(1)}, destino ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`,
);
