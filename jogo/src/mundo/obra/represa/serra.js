// Levanta a Represa do Tucano: terreno, paredão, estrada, túnel e mata, nesta ordem.
import { terreno } from './terreno.js';
import { borda, vesteParedao } from './paredao.js';
import { estrada, tunel, patios, mata } from './estrada.js';

export function serra() {
  borda.length = 0;
  terreno();
  vesteParedao(borda);
  borda.length = 0;
  estrada();
  tunel();
  patios();
  mata();
}
