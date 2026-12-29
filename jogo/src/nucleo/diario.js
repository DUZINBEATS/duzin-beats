// Caixa-preta das travadas. Quando a tela engasga, guarda o que o jogo estava fazendo naquele instante; o marcador de FPS
// e o aplicativo Teste mostram. Assim o print de quem joga já diz onde está o problema, sem adivinhação.
const { max, round } = Math;
const LENTO = 1.5; // serviço mais curto que isto não trava ninguém
const GUARDA = 12;
const RASTRO = 3; // a placa pode engasgar um ou dois quadros depois do culpado

/** As travadas que valem a pena contar, a mais nova primeiro: { t, ms, pensou, fase, notas, onde }. Lista cheia: sai a menor. */
export const travadas = [];
let agora = []; // serviços deste quadro: [nome, ms]
const antes = []; // os dos últimos quadros, o mais novo na frente
let pensou = 0;
let fase = '';

/** Avisa que este quadro fez um serviço fora da rotina. ms = quanto levou, se deu para medir. */
export function anota(nome, ms = 0) {
  if (agora.length < 24) agora.push([nome, ms]);
}
/** Faz o serviço e anota se demorou. */
export function mede(nome, faz) {
  const t = performance.now();
  const r = faz();
  const ms = performance.now() - t;
  if (ms > LENTO) anota(nome, ms);
  return r;
}
/** O quadro que acabou de ser pedido à placa: quanto o processador levou nele, e quanto disso foi nas regras do jogo. */
export function acabou(js, regras = 0) {
  antes.unshift(agora);
  agora = antes.length > RASTRO ? antes.pop() : [];
  agora.length = 0;
  pensou = js;
  fase = regras > js / 2 ? 'nas regras' : 'no desenho';
}
/**
 * Chegou o aviso do próximo quadro, `passou` ms depois do anterior, quando devia levar `hora`. Se demorou demais, o culpado
 * é o quadro de antes: entra para a lista. Devolve a travada, ou null.
 */
export function confere(passou, hora, t, onde) {
  if (passou < max(48, hora * 2.3) || passou > 4000) return null;
  const notas = antes.flatMap((l) =>
    l.sort((a, b) => b[1] - a[1]).map(([n, ms]) => (ms > LENTO ? `${n} ${round(ms)}` : n)),
  );
  const nova = { t, ms: round(passou), pensou: round(pensou), fase, notas: [...new Set(notas)].slice(0, 4), onde };
  travadas.unshift(nova);
  if (travadas.length > GUARDA) {
    let k = 1; // a que acabou de acontecer fica sempre
    for (let i = 2; i < travadas.length; i++) if (travadas[i].ms <= travadas[k].ms) k = i;
    travadas.splice(k, 1);
  }
  return nova;
}
/** Uma linha para gente ler. Se o processador ficou com menos da metade do tempo, quem segurou foi a placa ou o celular. */
export function conta(v) {
  const culpa = v.pensou > v.ms * 0.5 ? `jogo ${v.pensou} ms ${v.fase}` : 'placa ou celular';
  return `travou ${v.ms} ms · ${culpa}${v.notas.length ? ` (${v.notas.join(', ')})` : ''}`;
}
