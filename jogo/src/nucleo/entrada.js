// Teclado, mouse e toque viram as mesmas ações. O resto do jogo só lê `entrada`.
import { limita } from './util.js';

const TECLAS = {
  KeyW: 'cima',
  ArrowUp: 'cima',
  KeyS: 'baixo',
  ArrowDown: 'baixo',
  KeyA: 'esq',
  ArrowLeft: 'esq',
  KeyD: 'dir',
  ArrowRight: 'dir',
  ShiftLeft: 'turbo',
  ShiftRight: 'turbo',
  KeyG: 'turbo',
  Space: 'espaco',
  KeyE: 'interagir',
  KeyF: 'interagir',
  Enter: 'interagir',
  KeyC: 'camera',
  KeyV: 'camera',
  KeyH: 'buzina',
  KeyP: 'pausa',
  Escape: 'pausa',
  KeyT: 'celular',
  Tab: 'celular',
  KeyK: 'capacete',
  KeyO: 'foto',
  KeyM: 'mapa',
};

export const entrada = {
  x: 0,
  y: 0, // alavanca: x direita, y frente
  turbo: false, // a pé: correr | na moto: grau
  acel: 0,
  freio: 0,
  mao: 0,
  buzina: false, // mao = freio de mão (no carro) ou freio forte (na moto)
  olharX: 0,
  olharY: 0, // arrasto acumulado no quadro
  bloqueada: false, // diálogo ou menu aberto
  toque: false,
  _presas: new Set(),
  _toques: new Set(),
  _pulsos: new Set(),
  _alav: { id: null, ox: 0, oy: 0, x: 0, y: 0 },
  _roda: { id: null, a: 0, x: 0, zera: null }, // volante na tela: a = quanto girou (rad), x = -1 a 1

  /** Verdadeiro uma única vez por aperto. */
  pulso(nome) {
    return this._pulsos.delete(nome);
  },
  aperta(nome) {
    this._pulsos.add(nome);
  },
  /** Verdadeiro enquanto o dedo (ou a tecla) estiver em cima. */
  presa(nome) {
    return this._presas.has(nome) || this._toques.has(nome);
  },

  atualiza() {
    const p = (n) => this.presa(n);
    if (this.bloqueada) {
      this.x = this.y = this.acel = this.freio = this.mao = 0;
      this.turbo = this.buzina = false;
      return;
    }
    const tx = (p('dir') ? 1 : 0) - (p('esq') ? 1 : 0);
    const ty = (p('cima') ? 1 : 0) - (p('baixo') ? 1 : 0);
    this.x = tx || this._roda.x || this._alav.x;
    this.y = ty || this._alav.y;
    this.turbo = p('turbo');
    this.acel = p('cima') || p('acel') ? 1 : 0;
    this.freio = p('baixo') || p('freio') ? 1 : 0;
    this.mao = p('espaco') ? 1 : 0;
    this.buzina = p('buzina');
  },
  fimDoQuadro() {
    this.olharX = this.olharY = 0;
    this._pulsos.clear();
  },
  solta() {
    this._presas.clear();
    this._toques.clear();
    this._alav.x = this._alav.y = 0;
    this._alav.id = null;
    this._roda.zera?.();
  },
};

/** Volante na tela: o dedo gira o aro como num de verdade; quem pega no miolo só arrasta para o lado. Largou, volta sozinho. */
function ligaVolante(caixa, aoTocar) {
  const V = entrada._roda;
  const aro = caixa.querySelector('svg');
  const GIRO = 2.2;
  let cx = 0;
  let cy = 0;
  let R = 1;
  let px = 0;
  let py = 0;
  let miolo = false;
  const mostra = () => {
    aro.style.transform = `rotate(${V.a.toFixed(3)}rad)`;
  };
  V.zera = () => {
    V.id = null;
    V.a = V.x = 0;
    caixa.classList.remove('preso');
    mostra();
  };
  caixa.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (V.id !== null) return;
    if (e.pointerType === 'touch' && !entrada.toque) {
      entrada.toque = true;
      aoTocar();
    }
    const q = caixa.getBoundingClientRect();
    cx = q.left + q.width / 2;
    cy = q.top + q.height / 2;
    R = q.width / 2;
    px = e.clientX;
    py = e.clientY;
    miolo = Math.hypot(px - cx, py - cy) < R * 0.36;
    V.id = e.pointerId;
    caixa.setPointerCapture(e.pointerId);
    caixa.classList.add('preso');
  });
  caixa.addEventListener('pointermove', (e) => {
    if (e.pointerId !== V.id) return;
    const ax = px - cx;
    const ay = py - cy;
    const bx = e.clientX - cx;
    const by = e.clientY - cy;
    const r = Math.hypot(bx, by) / R;
    let d;
    if (miolo) d = (e.clientX - px) / (R * 0.62);
    else d = Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * limita(r / 0.4, 0, 1); // perto do centro um pixel viraria meia volta
    px = e.clientX;
    py = e.clientY;
    V.a = limita(V.a + d, -GIRO, GIRO);
    V.x = V.a / GIRO;
    mostra();
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'])
    caixa.addEventListener(n, (e) => {
      if (e.pointerId === V.id) V.zera();
    });
}

export function ligaEntrada({ palco, alavanca, pino, botoes, volante, aoTocar }) {
  if (volante) ligaVolante(volante, aoTocar);
  addEventListener('keydown', (e) => {
    const a = TECLAS[e.code];
    if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('button,input') && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Tab')) return;
    e.preventDefault();
    if (!e.repeat) {
      entrada.aperta(a);
      entrada._presas.add(a);
    }
  });
  addEventListener('keyup', (e) => {
    const a = TECLAS[e.code];
    if (a) entrada._presas.delete(a);
  });
  addEventListener('blur', () => entrada.solta());
  addEventListener('contextmenu', (e) => e.preventDefault());
  // O Safari do iPhone ignora touch-action em alguns gestos; isto segura o zoom.
  addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.cancelable && !e.target.closest?.('.rola')) e.preventDefault();
    },
    { passive: false },
  );

  const olhares = new Map();
  const RAIO = 54;

  palco.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !entrada.toque) {
      entrada.toque = true;
      aoTocar();
    }
    palco.setPointerCapture(e.pointerId);
    const al = entrada._alav;
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && al.id === null) {
      al.id = e.pointerId;
      al.ox = e.clientX;
      al.oy = e.clientY;
      alavanca.style.left = e.clientX + 'px';
      alavanca.style.top = e.clientY + 'px';
      alavanca.classList.add('viva');
      pino.style.transform = '';
    } else olhares.set(e.pointerId, [e.clientX, e.clientY]);
  });
  palco.addEventListener('pointermove', (e) => {
    const al = entrada._alav;
    if (e.pointerId === al.id) {
      let dx = e.clientX - al.ox;
      let dy = e.clientY - al.oy;
      const d = Math.hypot(dx, dy);
      if (d > RAIO) {
        dx *= RAIO / d;
        dy *= RAIO / d;
      }
      pino.style.transform = `translate(${dx}px,${dy}px)`;
      const zona = (v) => {
        const s = Math.abs(v / RAIO);
        return s < 0.12 ? 0 : Math.sign(v) * limita((s - 0.12) / 0.8, 0, 1);
      };
      al.x = zona(dx);
      al.y = -zona(dy);
      return;
    }
    const o = olhares.get(e.pointerId);
    if (!o) return;
    entrada.olharX += e.clientX - o[0];
    entrada.olharY += e.clientY - o[1];
    o[0] = e.clientX;
    o[1] = e.clientY;
  });
  const fim = (e) => {
    olhares.delete(e.pointerId);
    const al = entrada._alav;
    if (e.pointerId === al.id) {
      al.id = null;
      al.x = al.y = 0;
      alavanca.classList.remove('viva');
      alavanca.style.left = alavanca.style.top = '';
      pino.style.transform = '';
    }
  };
  palco.addEventListener('pointerup', fim);
  palco.addEventListener('pointercancel', fim);

  for (const b of botoes) {
    const a = b.dataset.acao;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.pointerType === 'touch' && !entrada.toque) {
        entrada.toque = true;
        aoTocar();
      }
      b.setPointerCapture(e.pointerId);
      b.classList.add('apertado');
      entrada._toques.add(a);
      entrada.aperta(a);
    });
    const solta = () => {
      b.classList.remove('apertado');
      entrada._toques.delete(a);
    };
    b.addEventListener('pointerup', solta);
    b.addEventListener('pointercancel', solta);
    b.addEventListener('lostpointercapture', solta);
  }
}
