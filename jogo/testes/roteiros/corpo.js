// Nada do corpo pode entrar no corpo: mede, com os vértices de verdade, quanto o antebraço e a mão entram na camisa
// em cada fase da passada, andando, trotando e correndo, em homem e em mulher.
const E = jogo.elenco;
const geo = (n) => E.pecas.get(n).g.attributes;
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
const casca = (peca) => {
  // até onde a camisa vai, por altura e direção
  barra = 9;
  const g = geo(peca);
  const p = g.position.array;
  const o = g.osso.array;
  const R = new Float32Array(NY * NA);
  for (let j = 0; j < p.length / 3; j++) {
    const w = o[j * 4 + 2] / 255;
    const y = p[j * 3 + 1];
    const k = linha(y);
    if ((o[j * 4] > 2 && w > 0.5) || (o[j * 4 + 1] > 2 && w < 0.5) || y > 1.36 || k < 0) continue;
    barra = Math.min(barra, y);
    const q = k * NA + gomo(p[j * 3], p[j * 3 + 2]);
    R[q] = Math.max(R[q], Math.hypot(p[j * 3], p[j * 3 + 2]));
  }
  const C = R.slice();
  for (let k = 0; k < NY; k++)
    for (let a = 0; a < NA; a++)
      for (let d = 1; d < 5 && !R[k * NA + a]; d++)
        for (const [i, j] of [
          [0, d],
          [0, -d],
          [d, 0],
          [-d, 0],
        ])
          if (k + i >= 0 && k + i < NY) R[k * NA + a] = Math.max(R[k * NA + a], C[(k + i) * NA + ((a + j + NA) % NA)]);
  return R; // buraco na malha herda do vizinho mais largo
};
const raiz = E.emPe(0, 0, 0, 0).clone();
for (const [quem, S, f] of [
  ['homem', 'H', 0],
  ['mulher', 'M', 1],
]) {
  const R = casca(`camiseta${S}.0`);
  const g = geo(`bracos${S}.0`);
  const p = g.position.array;
  const o = g.osso.array;
  for (const [nome, v] of [
    ['andando', CFG.pe.andar],
    ['trotando', CFG.pe.trotar],
    ['correndo', CFG.pe.correr],
  ]) {
    let pior = -9;
    for (let q = 0; q < 24; q++) {
      E._ossos(0, raiz, poses.andando((q / 24) * Math.PI * 2, v, 0), 1, f);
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
  const Q = [`bracos${S}.0`, `maos${S}.0`].map((n) => {
    const a = geo(n);
    return [a.position.array, a.osso.array];
  });
  const mede = (faz, ate) => {
    let pior = -9;
    for (let u = 0.1; u < ate; u += 0.2) {
      E._ossos(0, raiz, faz(u), 1, f);
      for (const [p, o] of Q)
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
