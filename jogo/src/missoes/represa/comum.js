// O que as histórias da represa têm em comum: o jet que a marina empresta e devolve, e quem precisa ter jogado o quê.
export const feita = (id) => (s) => s.missoes[id];
export const seg = (s) => s.toFixed(1).replace('.', ',') + ' s';

const marina = (m) => m.jogo.represa.marina;
export const regata = (m) => m.jogo.represa.regata;
export const montaJet = (id, objetivo, fala) => ({
  tipo: 'montar',
  veiculo: id,
  objetivo,
  aoIniciar(m) {
    marina(m).empresta(id, 'jet emprestado');
    m.jogo.hud.radio('keila', fala);
  },
});
export const devolveJet = {
  tipo: 'fazer',
  em: (m) => marina(m).vaga,
  vel: 4,
  rotulo: 'DEVOLVER O JET',
  objetivo: 'Devolva o jet na marina',
  aoIniciar: (m) => regata(m).larga(),
  faz: (m, segue) => marina(m).encosta(segue),
};
/** Acabou, deu errado ou desistiu: as boias somem e a marina recolhe o jet quando ele descer. */
export const solta = (jogo) => {
  const { marina: M, regata } = jogo.represa;
  if (M.emprestado) M.emprestado.acabou = true;
  regata.larga();
};
