export const limita = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mistura = (a, b, t) => a + (b - a) * t;
/** Aproxima a de b de forma independente do FPS. */
export const amortece = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const suave = (t) => {
  t = limita(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** Menor diferença entre dois ângulos, de -PI a PI. */
export function difAng(de, para) {
  let d = (para - de) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export const amorteceAng = (a, b, k, dt) => a + difAng(a, b) * (1 - Math.exp(-k * dt));

/** Sorteio com semente: o bairro nasce igual em todo aparelho. */
export function sorteador(semente) {
  let s = semente >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Volta (ou pula) para um ponto conhecido da sequência. */
  r.semente = (v) => {
    s = v | 0;
  };
  r.entre = (a, b) => a + (b - a) * r();
  r.item = (l) => l[Math.floor(r() * l.length)];
  r.chance = (p) => r() < p;
  return r;
}

/** Dinheiro é guardado em centavos inteiros. */
export const reais = (centavos) =>
  'R$ ' + (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const relogio = (s) => {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

export const sorteia = (l) => l[Math.floor(Math.random() * l.length)];
export const entre = (a, b) => a + Math.random() * (b - a);
/** Pega o valor ou, se for função, o que ela devolve. */
export const valor = (v, ...a) => (typeof v === 'function' ? v(...a) : v);

/** O jogo começa numa terça: dia 1 = terça. */
export const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
export const diaDaSemana = (d) => DIAS[((d % 7) + 7) % 7];
export const fimDeSemana = (d) => d % 7 > 3 && d % 7 < 7; // sexta, sábado e domingo
