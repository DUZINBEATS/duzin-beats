// Guarda-roupa: troca o que já é seu, com o boneco girando na frente.
import { estado, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { ROUPAS, PARTES, estilo } from '../vida/visual.js';
import { reais } from '../nucleo/util.js';
import { cria } from './hud.js';

/** Lista de peças em cartões. op: { preco, faz(id), marcado(id) } */
export function prateleira(ids, { faz, marcado = () => false, preco = false }) {
  return cria('div.prateleira', ids.map((id) => { const r = ROUPAS[id], b = cria('button.peca' + (marcado(id) ? '.usa' : ''), [cria('b', r.nome), r.nota && cria('small', r.nota), cria('span', preco ? reais(r.preco) : marcado(id) ? 'vestindo' : 'vestir')], { onclick: () => faz(id) }); return b; }));
}
export function abreGuardaRoupa(jogo) {
  const j = jogo.jogador, cam = jogo.camera; j.yaw = 0; const s = Math.sin(j.yaw), c = Math.cos(j.yaw); cam.planta([j.x + s * 2.1 - c * 0.5, j.y + 1.35, j.z + c * 2.1 + s * 0.5], [j.x - c * 0.55, j.y + 0.98, j.z + s * 0.55], 46);
  const f = jogo.folha('Guarda-roupa', null, { classe: 'lado', aoFechar: () => { cam.solta(j); } });
  const monta = () => {
    f.corpo.replaceChildren(cria('p.nota', `Estilo ${estilo()}. Roupa muda como te olham: na porta da festa, na paquera e no retrato que a polícia tem de você.`), ...Object.entries(PARTES).map(([q, nome]) => { const meus = estado.armario.filter((id) => ROUPAS[id]?.parte === q); if (!meus.length) return null; const tira = !['camisa', 'calca', 'pe'].includes(q) && estado.visual[q];
      return cria('section', [cria('h3', nome), prateleira(meus, { marcado: (id) => estado.visual[q] === id, faz: (id) => { estado.visual[q] = tira === id ? null : id; salva(); eventos.emite('visual', {}); monta(); } })]); }).filter(Boolean));
  }; monta();
}
