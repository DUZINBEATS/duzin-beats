// Quem passa o dia na represa: gente do bar, da prainha, da fila e do mirante. Quem tem nome mora em gente/personagens.js.
import { sorteador } from '../nucleo/util.js';
import { sorteia } from '../gente/tipos.js';
import { acenando, comCopo, fotografando, tomandoSol } from '../gente/poses/cena.js';

const { sin, cos } = Math;
const r = sorteador(2611);

/** Saia, short e vestido abrem na coxa dobrada: quem senta ou deita vai de calça. */
const deCalca = (v) => {
  if (v.cima?.peca === 'vestido') v.cima = { ...v.cima, peca: 'cropped' };
  if (/^(short|saia|saiaLonga)$/.test(v.baixo?.peca) || !v.baixo)
    v.baixo =
      r() < 0.5
        ? { peca: 'legging', cor: r.item(['#17181c', '#2b2f45', '#1f4d4a']) }
        : { peca: 'jeans', cor: '#4a5f78' };
  return v;
};

/** Põe todo mundo no lugar. P = mundo.pontos.represa; os lugares vazios ficam para o jogador encostar. */
export function povoa(pedestres, P) {
  let n = 0;
  const rico = () => sorteia(n % 5 < 2 ? 'granfino' : 'granfina', 700 + n++ * 3);
  const poe = (o) => pedestres.poe({ yaw0: o.yaw, grupo: 'represa', ...o });
  const bar = (o) => poe({ das: 10 + r() * 3, ate: 20 + r() * 6, v: rico(), ...o });

  // de pé no balcão, de copo na mão, deixando vaga para pedir
  for (const k of [0, 3, 6, 9]) {
    const p = P.balcao[k];
    bar({ tipo: 'danca', ...p, yaw: p.yaw + r.entre(-0.7, 0.7), pose: (t) => comCopo(t, k) });
  }
  for (const [k, p] of P.mesa.entries()) if (k % 5 < 3) bar({ tipo: 'senta', ...p, v: deCalca(rico()) });
  for (const [k, p] of P.danca.entries())
    if (k % 6 !== 4)
      bar({
        tipo: 'danca',
        ...p,
        das: 13 + (k % 5),
        ate: 26,
        jeitoDanca: k,
        ...(k % 4 === 3 ? { pose: (t) => comCopo(t, 1) } : null),
      });
  for (const [k, p] of P.vip.entries())
    if (k !== 2)
      bar({ tipo: 'danca', ...p, das: 12, ate: 26, jeitoDanca: k + 1, pose: k % 2 ? null : (t) => comCopo(t, k) });
  for (const [k, p] of P.sol.entries()) {
    const praia = p.z > 0;
    const o = {
      ...p,
      grupo: praia ? 'lago' : 'represa',
      das: 9,
      ate: 17.6,
      v: deCalca(praia ? sorteia('praia', 640 + k * 7) : rico()),
    };
    if (p.sentado) bar({ tipo: 'senta', ...o });
    else if (k % 4 !== 1)
      bar({
        tipo: 'danca',
        ...o,
        x: p.x - sin(p.yaw) * 0.2,
        z: p.z - cos(p.yaw) * 0.2,
        pose: (t) => tomandoSol(t, k),
      });
  }
  // prainha: metade na areia, metade com água pela cintura
  for (const [k, p] of P.praia.entries())
    poe({
      tipo: k % 3 === 1 ? 'festa' : 'danca',
      ...p,
      yaw: k < 4 ? r.entre(0, 6.2) : r.entre(-0.6, 0.6),
      grupo: 'lago',
      das: 9,
      ate: 18,
      v: sorteia('praia', 610 + k * 5),
      pose: k % 3 === 1 ? null : k < 4 ? (t) => comCopo(t, k) : k % 2 ? acenando : null,
      jeitoDanca: k,
    });
  // fila da pulseira: eles estão na fila desde ontem e continuam comentando
  for (const p of P.fila)
    poe({ tipo: 'danca', ...p, yaw: -2.4, das: 10, ate: 24, v: rico(), pose: (t) => comCopo(t, 2) });
  // o Doutor Evaristo mora no mesmo banco do balcão, de copo na mão
  const doutor = pedestres.nomeados.evaristo;
  Object.assign(doutor, P.balcao[7], { yaw0: P.balcao[7].yaw, pose: (t) => comCopo(t, 0) });
  poe({ tipo: 'danca', ...P.mirante, das: 7, ate: 19, v: sorteia('granfina', 655), pose: fotografando });
  poe({
    tipo: 'fixo',
    ...P.segurancaVip,
    das: 11,
    ate: 26,
    tom: 120,
    v: sorteia('trabalhador', 662, 'seguranca'),
    jeito: 'bracos',
  });
}
