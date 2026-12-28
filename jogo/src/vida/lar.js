// A casa onde ele mora: acordar, cama, geladeira, banheiro, guarda-roupa e televisão.
import { estado, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { dist2d, mistura, suave } from '../nucleo/util.js';
import { CASA, daCasa } from '../mundo/obra/vila/casa.js';
import { mescla } from '../gente/poses/base.js';
import { andando } from '../gente/poses/andar.js';
import { dormindo, acordando, sonolento, comendo } from '../gente/poses/cena.js';
import { cortina } from '../tela/hud.js';
import { cabeca, come, laco } from './corpo.js';
import { guardaRoupa } from '../lojas/provador.js';
import { EU } from '../gente/personagens.js';

const C = CASA.cama;
const PES = daCasa(-25.2, 36.87).z;
const COLCHAO = 0.56; // topo da colcha
/** Deitado de costas: os pés no fim da cama, a cabeça no travesseiro. */
const DEITADO = (j) => ({
  x: C.x - 0.03,
  y: j.alt(C.x, C.z) + COLCHAO + 0.125,
  z: PES,
  yaw: C.yaw,
  inclina: -Math.PI / 2,
});
export class Lar {
  constructor(jogo) {
    this.jogo = jogo;
  }
  get naMae() {
    return estado.moradia.onde === 'mae';
  }

  /** Cena de acordar. A primeira é a abertura do jogo. */
  acorda(primeira = false) {
    const j = this.jogo;
    const p = j.jogador;
    const cam = j.camera;
    j.trava(true);
    j.semTela = true;
    p.veste({ pe: null });
    p.poe(C.x, C.z, C.yaw);
    const deita = () => DEITADO(j);
    p.faz(1e9, (k, t) => dormindo(t), { fica: true, raiz: deita });
    if (cam.modo === 'primeira') cam.alterna(1);
    cam.planta([C.x + 1.75, j.alt(C.x, C.z) + 1.62, C.z - 1.25], [C.x - 0.05, j.alt(C.x, C.z) + 0.62, C.z + 0.55], 42);
    const levanta = () => {
      const y0 = j.alt(C.pe.x, C.pe.z);
      const Q = 0.95;
      const d0 = DEITADO(j);
      p.acao = null;
      p.x = C.x;
      p.z = C.z;
      cam.planta([C.x + 2.6, y0 + 1.5, C.z - 1.9], [C.x + 0.35, y0 + 0.72, C.z + 0.02], 46);
      // o quadril faz o caminho: do meio do colchão para a beira, depois para cima. A raiz é achada a partir dele
      const A = { x: d0.x, y: d0.y, z: PES + Q };
      const B = { x: C.x + 0.4, y: y0 + COLCHAO + 0.1, z: C.z + 0.02 };
      const pe = { x: C.pe.x - 0.28, y: y0 + Q, z: C.pe.z };
      const desce = 0.29;
      p.faz(
        5.2,
        (k, t) =>
          k < 0.4
            ? acordando(k / 0.4, t)
            : k < 0.74
              ? sonolento(t)
              : mescla(
                  () => sonolento(t),
                  () => andando(0, 0, t),
                  suave((k - 0.74) / 0.26),
                ),
        {
          raiz: (k) => {
            const w = k / 0.4;
            const s = suave(w / 0.5);
            const g = suave((w - 0.36) / 0.4);
            const e = suave((w - 0.12) / 0.8);
            const q = suave((k - 0.74) / 0.26);
            const yaw = C.yaw - (g * Math.PI) / 2;
            const i = (-Math.PI / 2) * (1 - s);
            const Qk = Q - desce * (k < 0.4 ? suave((w - 0.64) / 0.36) : 1 - q);
            const h =
              k < 0.74
                ? {
                    x: mistura(A.x, B.x, e),
                    y: mistura(A.y, B.y, e) + Math.sin(e * Math.PI) * 0.03,
                    z: mistura(A.z, B.z, e),
                  }
                : { x: mistura(B.x, pe.x, q), y: mistura(B.y, pe.y, q), z: mistura(B.z, pe.z, q) };
            return {
              x: h.x - Qk * Math.sin(yaw) * Math.sin(i),
              y: h.y - Qk * Math.cos(i),
              z: h.z - Qk * Math.cos(yaw) * Math.sin(i),
              yaw,
              inclina: i,
            };
          },
          aoFim: () => {
            p.veste();
            p.poe(C.pe.x - 0.28, C.pe.z, Math.PI / 2);
            cam.solta(p);
            cam.corta(Math.PI * 0.8, 0.2);
            j.semTela = false;
            j.trava(false);
            estado.marcas.acordou = true;
            salva();
            if (primeira) this._primeira();
          },
        },
      );
    };
    if (!primeira) return j.daqui(0.9, levanta);
    const c = document.getElementById('cortina');
    c.classList.add('fecha');
    document.getElementById('cortina-texto').textContent = 'Vila Maracujá\nterça-feira, 8 da manhã';
    cortina.fechada = true;
    setTimeout(() => som.despertador(), 700);
    setTimeout(() => {
      c.classList.remove('fecha');
      cortina.fechada = false;
      som.despertador();
      j.daqui(0.7, () => j.hud.balao(p, 'Só mais cinco minutos...', 0.75, 2.4));
      j.daqui(3, levanta);
    }, 2900);
  }
  _primeira() {
    const j = this.jogo;
    const m = j.missoes.lista.find((x) => x.id === 'pao-da-mae');
    j.hud.letreiro(EU.nome, '22 anos. Tem uma bicicleta, uma mãe brava e a vila inteira pela frente.', 5);
    j.hud.balao(j.pessoa('mae'), `${EU.nome.toUpperCase()}! Levanta, menino!`, 2.05, 4);
    setTimeout(() => j.missoes.inicia(m), 60);
  }

  dorme() {
    const j = this.jogo;
    const h = estado.tempo.hora;
    const ate = h > 19.5 || h < 5 ? (7 - h + 24) % 24 : 3;
    const p = j.jogador;
    p.poe(C.x, C.z, C.yaw);
    p.faz(1e9, (k, t) => dormindo(t), { fica: true, raiz: () => DEITADO(j) });
    j.corpo.pula(ate, ate > 4 ? 'Dormiu.' : 'Tirou um cochilo.', {
      dormindo: true,
      noEscuro: () => {
        cabeca(ate > 4 ? 9 : 3);
        eventos.emite('dormiu', { horas: ate });
      },
      aoVoltar: () => this.acorda(),
    });
  }
  banheiro() {
    const j = this.jogo;
    j.corpo.pula(0.1, '', {
      noEscuro: () => {
        som.descarga();
        estado.corpo.aperto = 0;
        if (estado.marcas.bermudaSuja) {
          delete estado.marcas.bermudaSuja;
          j.hud.aviso('Banho tomado, roupa trocada. Ninguém viu nada.', 3);
        }
        cabeca(1);
      },
    });
  }
  geladeira() {
    const j = this.jogo;
    const d = estado.tempo.dia;
    const M = estado.moradia;
    if (M.geladeira?.dia !== d) M.geladeira = { dia: d, n: 0 };
    const L = estado.lacos.mae;
    if (L < 30) return j.hud.aviso('A geladeira está com um bilhete: “compra a sua”.', 3);
    if (M.geladeira.n >= 2) return j.hud.aviso('Não sobrou nada. Amanhã tem mais.', 2.5);
    M.geladeira.n++;
    j.jogador.faz(2.4, (k, t) => comendo(t), {
      aoFim: () => {
        come(34, 6);
        som.sobe();
        j.hud.aviso(M.geladeira.n === 1 ? 'Arroz, feijão e ovo da mãe. Encheu.' : 'Comeu o que era da janta...', 2.4);
        if (M.geladeira.n === 2) laco('mae', -2);
        salva();
      },
    });
  }
  tv() {
    const j = this.jogo;
    j.corpo.pula(1, 'Uma hora de novela com a mãe.', {
      noEscuro: () => {
        cabeca(3);
        laco('mae', 2);
      },
    });
  }

  ofertas(tenta, j) {
    if (!this.naMae || j.veiculo) return;
    const d = (p) => dist2d(j.x, j.z, p.x, p.z);
    const J = this.jogo;
    if (d(CASA.banheiro) > 14) return;
    if (J.missoes.atual?.m.id === 'pao-da-mae' && J.missoes.atual.i === 0) {
      tenta(d(CASA.banheiro), 1.3, { rotulo: 'USAR O BANHEIRO', faz: () => this.banheiro() });
      return;
    }
    tenta(d(C.pe), 1.1, {
      rotulo: estado.tempo.hora > 19.5 || estado.tempo.hora < 5 ? 'DORMIR' : 'TIRAR UM COCHILO',
      faz: () => this.dorme(),
    });
    tenta(d(CASA.banheiro), 1.3, { rotulo: 'USAR O BANHEIRO', faz: () => this.banheiro() });
    tenta(d(CASA.geladeira), 1.35, { rotulo: 'ABRIR A GELADEIRA', faz: () => this.geladeira() });
    tenta(d(CASA.guardaRoupa), 1.2, { rotulo: 'ABRIR O GUARDA-ROUPA', faz: () => guardaRoupa(J) });
    tenta(d(CASA.tv), 1.2, { rotulo: 'VER TELEVISÃO', faz: () => this.tv() });
  }
}
