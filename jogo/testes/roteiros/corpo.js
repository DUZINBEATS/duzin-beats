// Nada do corpo pode entrar no corpo: mede, com os vértices de verdade, quanto o antebraço e a mão entram na camisa
// em cada fase da passada, andando, trotando e correndo: no Ícaro e na gente de estúdio, homem e mulher.
const E = jogo.elenco;
/** Peças do Ícaro: { p: posições, o: dois ossos e o peso do primeiro, t: triângulos }. */
const dele = (...nomes) =>
  nomes.map((n) => {
    const { attributes: a, index } = E.pecas.get(n + '.0').g;
    return { p: a.position.array, o: a.osso.array, t: index.array };
  });
/** Blusa de estúdio: pano, braço e mão numa malha só. */
const { meta, v: S } = await mundo.pacote('estudio', true);
const deEstudio = (id) => {
  const i = meta.pecas.findIndex((x) => x.tipo === 'cima' && x.id === id);
  const { b: de, n, i: tira, lods } = meta.pecas[i];
  const p = Float32Array.from({ length: n * 3 }, (_, j) => S.p[de * 3 + j] * meta.passo + meta.canto[j % 3]);
  const o = new Uint8Array(n * 4);
  for (let j = 0; j < n; j++) o.set([S.o[de + j] & 15, S.o[de + j] >> 4, S.w[de + j]], j * 4);
  // a tira vem como "quanto falta para o maior já visto"
  const T = [];
  let topo = -1;
  for (let j = tira; j < tira + n * 3 && j < S.i.length; j++) {
    const x = topo + 1 - ((S.i[j] - (j ? S.i[j - 1] : 0)) & 65535);
    if (x > topo) topo = x;
    T.push(x);
  }
  const [ini, k] = lods[0]; // tronco, de perto
  const t = [];
  for (let j = ini; j < ini + k * (meta.pontos - 2); j++) t.push(T[j], T[j + 1], T[j + 2]);
  return [{ p, o, t }];
};
/** O que a roupa empurra: o perfil de alguém vestido assim. */
const perfil = (v) => E.estudio.veste(v).perfil;
const D = E.d;
const NY = 40;
const NA = 36;
const vai = (o, x, y, z) => {
  const i = o * 12;
  return [
    D[i] * x + D[i + 1] * y + D[i + 2] * z + D[i + 3],
    D[i + 4] * x + D[i + 5] * y + D[i + 6] * z + D[i + 7],
    D[i + 8] * x + D[i + 9] * y + D[i + 10] * z + D[i + 11],
  ];
};
const volta = (o, p) => {
  const i = o * 12;
  const a = p[0] - D[i + 3];
  const b = p[1] - D[i + 7];
  const c = p[2] - D[i + 11];
  return [0, 1, 2].map(
    (q) =>
      (D[i + q] * a + D[i + 4 + q] * b + D[i + 8 + q] * c) / (D[i + q] ** 2 + D[i + 4 + q] ** 2 + D[i + 8 + q] ** 2),
  );
};
const linha = (y) => Math.floor((y - 0.8) / 0.02);
const gomo = (x, z) => Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * NA) % NA;
let barra = 9;
/** Até onde a camisa vai, por altura e direção: anda pela superfície, porque nas costas quase não há vértice. */
const casca = ([{ p, o, t }]) => {
  barra = 9;
  const R = new Float32Array(NY * NA);
  const doTronco = (j) => (o[j * 4 + 2] >= 128 ? o[j * 4] : o[j * 4 + 1]) <= 2;
  const N = 10;
  for (let q = 0; q < t.length; q += 3) {
    const v = [t[q], t[q + 1], t[q + 2]];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2] || !v.every(doTronco)) continue;
    for (let a = 0; a <= N; a++)
      for (let b = 0; b <= N - a; b++) {
        const [x, y, z] = [0, 1, 2].map(
          (c) => (p[v[0] * 3 + c] * a + p[v[1] * 3 + c] * b + p[v[2] * 3 + c] * (N - a - b)) / N,
        );
        const k = linha(y);
        if (y > 1.36 || k < 0) continue;
        barra = Math.min(barra, y);
        const i = k * NA + gomo(x, z);
        R[i] = Math.max(R[i], Math.hypot(x, z));
      }
  }
  return R;
};
const raiz = E.emPe(0, 0, 0, 0).clone();
for (const { quem, f = 0, blusa, braco = blusa, tudo = blusa, roupa } of [
  { quem: 'Ícaro', blusa: dele('camiseta'), braco: dele('bracos'), tudo: dele('bracos', 'maos') },
  { quem: 'homem', blusa: deEstudio('h-camiseta'), roupa: perfil({ cabeca: 'neco', cima: { peca: 'camiseta' } }) },
  {
    quem: 'mulher',
    f: 1,
    blusa: deEstudio('m-babylook'),
    roupa: perfil({ cabeca: 'luana', cima: { peca: 'camiseta' } }),
  },
]) {
  const R = casca(blusa);
  const [{ p, o }] = braco;
  for (const [nome, v] of [
    ['andando', CFG.pe.andar],
    ['trotando', CFG.pe.trotar],
    ['correndo', CFG.pe.correr],
  ]) {
    let pior = -9;
    for (let q = 0; q < 24; q++) {
      E._ossos(0, raiz, poses.andando((q / 24) * Math.PI * 2, v, 0), 1, f, roupa);
      for (let j = 0; j < p.length / 3; j++) {
        const b = o[j * 4 + 2] >= 128 ? o[j * 4] : o[j * 4 + 1];
        if (b !== 5 && b !== 6 && b !== 8 && b !== 9) continue;
        const m = vai(b, p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);
        let c = volta(2, m);
        if (c[1] < 1.19) c = volta(1, m);
        if (c[1] < 1.06) c = volta(0, m);
        const k = linha(c[1]);
        if (k < 0 || k >= NY || c[1] > 1.34) continue;
        pior = Math.max(pior, R[k * NA + gomo(c[0], c[2])] - Math.hypot(c[0], c[2]));
      }
    }
    confere(
      `${quem} ${nome}: braço fora do corpo`,
      pior < 0.006,
      pior > 0 ? `entra ${(pior * 100).toFixed(1)} cm` : `folga ${(-pior * 100).toFixed(1)} cm`,
    );
  }
  // parado, conversando e em cada gesto: a mão pode encostar na roupa, o braço não pode afundar nela
  const mede = (faz, ate) => {
    let pior = -9;
    for (let u = 0.1; u < ate; u += 0.2) {
      E._ossos(0, raiz, faz(u), 1, f, roupa);
      for (const { p, o } of tudo)
        for (let j = 0; j < p.length / 3; j++) {
          const b = o[j * 4 + 2] >= 128 ? o[j * 4] : o[j * 4 + 1];
          if (b !== 5 && b !== 6 && b !== 8 && b !== 9) continue;
          const m = vai(b, p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);
          let c = volta(2, m);
          if (c[1] < 1.19) c = volta(1, m);
          if (c[1] < 1.06) c = volta(0, m);
          const k = linha(c[1]);
          if (k < 0 || k >= NY || c[1] > 1.34 || c[1] < barra + 0.015) continue;
          pior = Math.max(pior, R[k * NA + gomo(c[0], c[2])] - Math.hypot(c[0], c[2]));
        }
    }
    return pior;
  };
  let pg = -9;
  let qual = '';
  for (const n of poses.NOMES_GESTO)
    for (const l of [0, 1]) {
      const e = mede((u) => {
        poses.andando(0, 0, u);
        return poses.gesto(n, u, l);
      }, poses.duraGesto(n));
      if (e > pg) {
        pg = e;
        qual = n;
      }
    }
  confere(
    `${quem} nos ${poses.NOMES_GESTO.length} gestos de parado: só encosta`,
    pg < 0.024,
    `pior ${(pg * 100).toFixed(1)} cm em "${qual}"`,
  );
  for (const [n, faz] of [
    ['parado', (t) => poses.andando(0, 0, t)],
    ['falando', poses.falando],
    ['ouvindo', poses.ouvindo],
    ['de braço cruzado', poses.bracosCruzados],
    ['no celular', poses.noCelular],
  ]) {
    const e = mede(faz, 3);
    confere(
      `${quem} ${n}: braço fora do corpo`,
      e < 0.012,
      e > 0 ? `entra ${(e * 100).toFixed(1)} cm` : `folga ${(-e * 100).toFixed(1)} cm`,
    );
  }
}
