// A Represa do Tucano jogável. O cenário vem pronto de mundo/obra/represa (pontos em mundo.pontos.represa); aqui mora o que acontece nele.
// Cada parte cuida de um lugar e tem a mesma cara de um sistema: passo, ofertas, desenha, larga.
import { VILA_X1 } from '../mundo/mapa/mapa.js';
import { BAR } from '../mundo/mapa/represa.js';
import { comCopo, joinha, posando } from '../gente/poses/cena.js';
import { estado } from '../nucleo/estado.js';
import { dist2d } from '../nucleo/util.js';
import { povoa } from './gente.js';
import { Marina } from './marina.js';
import { Passeio } from './passeio.js';
import { BoiaBar } from './boiabar.js';
import { Entradas } from './entradas.js';
import { Regata } from './regata.js';
import { Bandeja } from './bandeja.js';
import { Comadre } from './comadre.js';
import { Eco } from './eco.js';

export class Represa {
  constructor(jogo) {
    const P = jogo.mundo.pontos.represa;
    this.jogo = jogo;
    povoa(jogo.pedestres, P);
    this.marina = new Marina(jogo, P);
    this.passeio = new Passeio(jogo, P);
    this.bar = new BoiaBar(jogo, P);
    this.entradas = new Entradas(jogo, P);
    this.regata = new Regata(jogo);
    this.bandeja = new Bandeja(jogo);
    this.comadre = new Comadre(jogo, P);
    this.eco = new Eco(jogo, P);
    this.partes = [
      this.marina,
      this.passeio,
      this.bar,
      this.entradas,
      this.regata,
      this.bandeja,
      this.comadre,
      this.eco,
    ];
    this.mirantes = mirantes(P);
  }
  /** Tem gente que só aparece depois que a história dela passou por ali. */
  presenca() {
    const p = (id) => this.jogo.pessoa(id);
    p('dulce').some = !estado.represa.jetBarato;
    p('tobias').some = true;
    p('violeta').some = true;
  }
  /** Do outro lado da serra nada disto roda. */
  get perto() {
    return this.jogo.jogador.x > VILA_X1 + 40;
  }
  passo(dt) {
    const perto = this.perto;
    if (perto || this.marina.aluguel || this.marina.chega) this.marina.passo(dt, perto);
    if (perto) {
      for (const p of this.partes) p !== this.marina && p.passo(dt);
      this.presenca();
    } else if (this.esteve) {
      this.bar.larga();
      this.passeio.larga();
      this.comadre.larga();
      this.eco.larga();
    }
    this.esteve = perto;
  }
  ofertas(tenta, j) {
    if (!this.perto) return;
    for (const p of this.partes) p.ofertas?.(tenta, j);
    if (j.veiculo || this.jogo.missoes.atual) return;
    for (const f of this.mirantes)
      if (!f.se || f.se(this))
        tenta(dist2d(j.x, j.z, f.x, f.z), f.r ?? 2, { rotulo: 'TIRAR FOTO', forte: 0.25, faz: () => this.foto(f) });
  }
  /** Vai para o lugar da foto, faz a pose e oferece para postar. */
  foto(f) {
    const J = this.jogo;
    J.jogador.poe(f.x, f.z, f.yaw);
    J.retrato({ ...f.cena, pose: f.pose ?? posando, aoFim: () => J.rede.oferece(f.lugar) });
  }
  desenha(q) {
    if (!this.perto) return;
    this.marina.desenha(q);
    this.passeio.desenha(q);
    this.regata.desenha(q);
    this.comadre.desenha(q);
    this.eco.desenha();
  }
  larga() {
    for (const p of this.partes) p.larga?.();
  }
}

/** Onde vale a pena tirar foto: o pé dele, para onde olha e de onde a câmera vê. */
function mirantes(P) {
  const m = P.moldura;
  const v = P.vip[2];
  return [
    {
      lugar: 'poco',
      x: m.x,
      z: m.z,
      yaw: 0,
      cena: { pos: [m.x - 0.9, m.y + 1.2, m.z + 4.5], alvo: [m.x - 0.1, m.y + 2.2, m.z - 4], fov: 58, seg: 2.8 },
    },
    {
      lugar: 'mirante',
      x: 533.6,
      z: -81.6,
      yaw: -2.0,
      r: 2.6,
      pose: joinha,
      cena: { pos: [528.6, 8.6, -83.2], alvo: [537, 8.1, -80.4], fov: 50, seg: 2.8 },
    },
    {
      lugar: 'boiabar',
      x: BAR.x,
      z: BAR.z1 - 1.6,
      yaw: 0,
      r: 1.6,
      pose: (t) => comCopo(t, 1),
      se: (R) => R.bar.pago,
      cena: {
        pos: [BAR.x + 1.7, BAR.y + 1.35, BAR.z1 + 3.6],
        alvo: [BAR.x - 0.4, BAR.y + 1.7, BAR.z1 - 4],
        fov: 52,
        seg: 2.8,
      },
    },
    {
      lugar: 'camarote',
      x: v.x,
      z: v.z,
      yaw: v.yaw,
      r: 1.8,
      se: (R) => R.bar.vip,
      cena: { pos: [v.x + 1.4, v.y + 1.4, v.z + 3.4], alvo: [v.x - 0.2, v.y + 1.1, v.z - 1.5], fov: 50, seg: 2.8 },
    },
  ];
}
