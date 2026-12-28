// Cores da represa e de que material é cada uma: a mesma cor é sempre a mesma pedra, palha, grama ou areia.
import { TX, material } from '../../../grafico/texturas.js';

export const ROCHA = ['#c2965f', '#b5854f', '#9a8d7e', '#a86a44', '#d0b78f', '#85796c'];
const PALHA = ['#c2a269', '#ad8d57', '#93774a'];
material(TX.ROCHA, ROCHA, '#dcccaa', '#5f554b');
material(TX.PALHA, PALHA);
material(TX.GRAMA, '#7a9a48', '#8c9a50', '#5f8a3c', '#97a257');
material(TX.TERRA, '#b0764a', '#a5835c');
material(TX.AREIA, '#e8cf9c', '#d8c08e', '#8f9a6c');
