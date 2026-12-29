// Suspensão por raio. De cada roda desce um raio até o chão; o que ele acha (asfalto, guia, lombada, buraco, degrau,
// laje) aperta a mola daquela roda, e é a soma das molas que segura o corpo no ar. Roda sem chão não segura nada:
// nem peso, nem curva, nem freio.
import { CFG } from '../config.js';
import { limita, amortece, difAng } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura } from '../mundo/mapa/mapa.js';
import { pisoSolido } from '../mundo/mapa/colisao.js';

const { sin, cos, abs, min, max, hypot, sqrt, atan2 } = Math;
/** Cinco raios por roda, abertos no sentido em que ela rola: é o pneu redondo que sobe a guia, não um ponto. */
const LEQUE = [0, 0.35, -0.35, 0.7, -0.7].map((o) => [o, 1 - sqrt(1 - o * o)]);
/** Curso da mola, em metros: quanto a roda entra na lata e quanto fica pendurada antes de sair do chão. */
const CURSO = { carro: [0.11, 0.1], moto: [0.09, 0.075], bike: [0.02, 0.02] };
const DEGRAU = { carro: 0.42, moto: 0.56, bike: 0.5 };

let meio = 0;
/** Altura em que uma roda de raio R descansa em (x, z), vindo de cima. (s, c) = rumo dela. Deixa em `meio` o chão bem embaixo do cubo. */
function raio(x, z, y, R, s, c, fina) {
  let h = -99;
  for (let k = 0; k < 5; k++) {
    const o = LEQUE[k][0] * R;
    const px = x + s * o;
    const pz = z + c * o;
    const g = max(altura(px, pz, fina), pisoSolido(px, pz, y, 0.05));
    if (!k) meio = g;
    h = max(h, g - LEQUE[k][1] * R);
  }
  return h;
}

const F = new Float64Array(4); // onde está cada roda: para a frente, para a esquerda
const L = new Float64Array(4);
const H = new Float64Array(4); // chão que o raio achou agora
const V = new Float64Array(4); // e a que velocidade ele sobe ou desce embaixo da roda
/** Lê as rodas em F e L e joga os raios em H. Devolve o chão médio bem embaixo dos cubos. */
function olhaOChao(v) {
  const P = v.p;
  const carro = v.tipo === 'carro';
  const n = carro ? 4 : 2;
  const e = P.entreEixos / 2;
  const s = sin(v.yaw);
  const c = cos(v.yaw);
  const y = max(v.y, v.medio ?? v.y);
  let soma = 0;
  for (let i = 0; i < n; i++) {
    const f = (F[i] = (carro ? i < 2 : i < 1) ? e : -e);
    const l = (L[i] = carro ? (i & 1 ? -P.bitola : P.bitola) : 0);
    const r = f > 0 ? v.yaw + v.esterco : v.yaw;
    H[i] = raio(v.x + s * f + c * l, v.z + c * f - s * l, y, P.R, sin(r), cos(r), !carro);
    soma += meio;
  }
  return soma / n;
}
/** Inclinação do chão embaixo das rodas: para a frente (+ = descida) e de lado (+ = esquerda mais alta). */
const ladeira = (carro, e) => -atan2(carro ? (H[0] + H[1] - H[2] - H[3]) / 2 : H[0] - H[1], e * 2);
const tombo = (carro, t) => (carro ? atan2((H[0] + H[2] - H[1] - H[3]) / 2, t * 2) : 0);

/** Põe o veículo parado já assentado nas quatro rodas, sem esperar a mola trabalhar. */
export function assenta(v) {
  const carro = v.tipo === 'carro';
  const n = carro ? 4 : 2;
  v.medio = null;
  v.y = altura(v.x, v.z);
  v.medio = olhaOChao(v);
  v.y = 0;
  for (let i = 0; i < n; i++) {
    v.y += H[i] / n;
    v.piso[i] = H[i];
    v.susp[i] = 0;
  }
  v.pitch = v.chassiP = v.pitchChao = v.inclina = ladeira(carro, v.p.entreEixos / 2);
  v.chassiR = tombo(carro, v.p.bitola);
  if (carro) v.roll = v.chassiR;
}

/** Mola solta: devolve a nova velocidade de quem está em x e quer chegar no alvo. */
const puxa = (x, vx, alvo, w, z, dt) => vx + ((alvo - x) * w * w - vx * 2 * z * w) * dt;

/** Um passo da suspensão. Devolve quanto ele bateu de frente quando o degrau é alto demais para subir. */
export function apoia(v, dt) {
  const P = v.p;
  const carro = v.tipo === 'carro';
  const n = carro ? 4 : 2;
  const e = P.entreEixos / 2;
  const g = CFG.pe.gravidade;
  const w = P.mola * 1.25;
  const [sobe, pende] = CURSO[carro ? 'carro' : v.bike ? 'bike' : 'moto'];
  const desce = max(pende, g / (w * w)); // carro mole fica com a roda mais pendurada
  const chao = olhaOChao(v);
  const alto = carro ? max(H[0], H[1], H[2], H[3]) : max(H[0], H[1]);
  if (!v.noAr && alto - max(v.y, v.medio ?? v.y) > DEGRAU[carro ? 'carro' : v.bike ? 'bike' : 'moto']) return abs(v.v);
  const pc = ladeira(carro, e);
  // empinada, a roda de cima não sente buraco: o corpo segue a ladeira de sempre
  const so = carro ? 0 : min(1, max(v.grau, v.rl) * 9);
  v.inclina = amortece(v.inclina ?? pc, pc, so ? 3 : 30, dt);
  if (so) {
    const f = Math.tan(-v.inclina) * e * 2;
    if (v.grau > 0) H[0] += (H[1] + f - H[0]) * so;
    else H[1] += (H[0] - f - H[1]) * so;
  }
  v.pitchChao = pc;

  const queda = v.vy;
  const antes = v.vy + v.vPitch * e; // o ponto em cima da roda de trás, onde vai o baú

  // cada roda é uma mola com amortecedor; as contas são por quilo de veículo
  const k = (w * w) / n;
  const a = (2.3 * P.amort * w) / n;
  const iP = e * e * 1.5625; // resistência a girar para a frente e de lado
  const iR = carro ? P.bitola * P.bitola * 1.93 : 1;
  for (let i = 0; i < n; i++) {
    if (v.noAr) v.piso[i] = H[i];
    H[i] = amortece(v.piso[i], H[i], 48, dt); // o pneu amassa um pouco antes de empurrar a mola
    V[i] = (H[i] - v.piso[i]) / dt;
  }
  const m = 2;
  const h = dt / m;
  let tocam = 0;
  for (let q = 1; q <= m; q++) {
    let forca = 0;
    let mP = 0;
    let mR = 0;
    let fundo = 0;
    tocam = 0;
    for (let i = 0; i < n; i++) {
      const piso = H[i] - V[i] * (dt - q * h);
      const s = piso - (v.y - sin(v.chassiP) * F[i] + (carro ? sin(v.chassiR) * L[i] : 0));
      const sv = V[i] - (v.vy - v.vPitch * F[i] + (carro ? v.vRoll * L[i] : 0));
      const toca = s > -desce - 0.05;
      v.toca[i] = toca ? 1 : 0;
      if (toca) {
        tocam++;
        // amortecedor de verdade é macio para entrar e duro para voltar: engole a lombada em vez de jogar o carro para cima
        let f = g / n + k * s + a * (sv > 0 ? 0.4 * min(sv, 4) : 1.7 * max(sv, -4));
        // fim de curso: batente de borracha. Na bicicleta não tem mola nem batente, tem perna: a guia dá um pulinho, não um salto
        if (s > sobe && !v.bike) f += k * 4 * (s - sobe);
        if (f > 0) {
          forca += f;
          mP -= f * F[i];
          mR += f * L[i];
        }
        fundo = max(fundo, s - sobe - 0.05);
      }
    }
    v.vy += (forca - g) * h;
    if (tocam) {
      v.vPitch += (mP / iP) * h;
      if (carro) v.vRoll += (mR / iR) * h;
    } else {
      // no ar o bico acompanha a queda e o corpo volta a ficar em pé
      v.vPitch = puxa(v.chassiP, v.vPitch, limita(-v.vy * 0.035, -0.3, 0.34), 2.6, 0.46, h);
      if (carro) v.vRoll = puxa(v.chassiR, v.vRoll, 0, 2, 0.5, h);
    }
    v.y += v.vy * h;
    v.chassiP += v.vPitch * h;
    if (carro) v.chassiR += v.vRoll * h;
    if (fundo > 0) {
      v.y += fundo;
      v.vy = max(v.vy, 0);
    }
  }

  // peso que vai para a frente no freio e para fora na curva: é a lata que mergulha e tomba, a roda continua no chão
  const solto = tocam ? 1 : 0;
  v.vCedeP = puxa(v.cedeP, v.vCedeP, -limita(v.ax * P.mergulho, -0.075, 0.075) * solto, P.mola, P.amort, dt);
  v.cedeP += v.vCedeP * dt;
  v.pitch = v.chassiP + v.cedeP;
  if (carro) {
    v.vCedeR = puxa(v.cedeR, v.vCedeR, limita(v.ay * P.rola, -0.11, 0.11) * solto, P.mola * 0.9, P.amort, dt);
    v.cedeR += v.vCedeR * dt;
    v.roll = v.chassiR + v.cedeR;
  }

  const voava = v.noAr;
  v.noAr = !tocam && v.y - chao > 0.06;
  if (!v.noAr) {
    if (voava && v.tempoAr > 0.35 && queda < -7 && !carro && abs(difAng(pc, v.pitch)) > 0.7) v.tomba();
  }
  v.tempoAr = v.noAr ? v.tempoAr + dt : 0;
  v.medio = chao;
  // o tranco é o empurrão para cima que o baú leva além do que a mola engole; somado do começo ao fim, dá um aviso só
  const chute = v.vy + v.vPitch * e - antes - CFG.carga.tolerancia * dt;
  if (chute > 0) v.tranco += chute;
  else if (v.tranco) {
    if (v.tranco > 0.08) eventos.emite('solavanco', { forca: v.tranco, veiculo: v });
    v.tranco = 0;
  }

  // a roda desenhada fica onde o raio bateu; o resto do código só quer saber quanto de cada eixo está no chão
  for (let i = 0; i < n; i++) {
    v.piso[i] = H[i];
    const corpo = v.y - sin(v.pitch) * F[i] + (carro ? sin(v.roll) * L[i] : 0);
    v.susp[i] = amortece(v.susp[i], v.toca[i] ? limita(H[i] - corpo, -desce, sobe) : -desce, 60, dt);
  }
  const frente = carro ? (v.toca[0] + v.toca[1]) / 2 : v.toca[0];
  const tras = carro ? (v.toca[2] + v.toca[3]) / 2 : v.toca[1];
  v.pegaF = amortece(v.pegaF, frente, 22, dt);
  v.pegaT = amortece(v.pegaT, tras, 22, dt);
  return 0;
}
/** Quanto o corpo está mexendo na mola: serve para saber se já assentou. */
export const balanco = (v) => hypot(v.vy, v.vPitch, v.tipo === 'carro' ? v.vRoll : 0);
