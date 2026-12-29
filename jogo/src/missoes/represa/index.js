// As histórias da represa: uma em cada lugar, e todas com o mesmo fio. O ajudante do Divino casou ontem e sumiu hoje.
// O que cada lugar sabe fazer mora em src/represa; aqui ficam só as etapas e o que cada um fala.
import { gelo } from './marina.js';
import { campea, voltaDaKeila } from './lago.js';
import { pescador } from './prainha.js';
import { bandeja, bicoDeGarcom } from './bar.js';
import { comadre } from './poco.js';
import { eco } from './canion.js';

export const REPRESA = [gelo, campea, voltaDaKeila, pescador, bandeja, bicoDeGarcom, comadre, eco];
