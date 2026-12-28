// Pescaria: joga a linha, espera a boia afundar de verdade, fisga na hora e puxa sem deixar a linha arrebentar.
// Vale em qualquer beira de água funda (represa, praia, píer, lagoa) para quem tem a vara de bambu. Quem compra o peixe é a Neuza.
import * as THREE from 'three';
import { estado, movimenta, salva } from '../nucleo/estado.js';
import { entrada } from '../nucleo/entrada.js';
import { som } from '../nucleo/som.js';
import { limita, mistura, reais, sorteia, suave } from '../nucleo/util.js';
import { Malha } from '../grafico/malha.js';
import { VILA_X1, agua, altura } from '../mundo/mapa/mapa.js';
import { livre } from '../mundo/mapa/colisao.js';
import { BAR } from '../mundo/mapa/represa.js';
import { cabeca, come } from './corpo.js';

const { sin, cos, min, max, hypot, random, round, PI } = Math;
/** kg: [menor, maior] | preco: centavos por quilo | nativo: está em época de namoro, tem que voltar | vem: chance de aparecer */
export const PEIXES = {
  tilapia: { nome: 'Tilápia', kg: [0.4, 1.9], forca: 0.5, preco: 1600, cor: '#a59c98', vem: 5 },
  tucunare: { nome: 'Tucunaré', kg: [0.8, 4.4], forca: 1, preco: 2600, cor: '#c39a35', vem: 2 },
  traira: { nome: 'Traíra', kg: [0.5, 2.6], forca: 0.8, preco: 1500, cor: '#7c654c', nativo: true, vem: 2 },
  piau: { nome: 'Piau', kg: [0.3, 1.5], forca: 0.6, preco: 1500, cor: '#b9b69a', nativo: true, vem: 1.6 },
  lambari: { nome: 'Lambari', kg: [0.02, 0.05], forca: 0.12, preco: 1500, cor: '#c9cfd0', nativo: true, vem: 1.2 },
  tainha: { nome: 'Tainha', kg: [0.8, 3.2], forca: 0.7, preco: 1700, cor: '#9aa3a8', vem: 4 },
  robalo: { nome: 'Robalo', kg: [0.7, 4], forca: 0.95, preco: 2800, cor: '#c4bb9a', vem: 2 },
  sardinha: { nome: 'Sardinha', kg: [0.05, 0.12], forca: 0.15, preco: 1200, cor: '#8fa4b5', vem: 2.4 },
  bota: { nome: 'Uma bota', lixo: true, forca: 0.3, vem: 0.9 },
  celular: { nome: 'Um celular', lixo: true, forca: 0.2, vem: 0 },
};
const ONDE = {
  represa: ['tilapia', 'tilapia', 'tucunare', 'traira', 'piau', 'lambari', 'bota'],
  mar: ['tainha', 'robalo', 'sardinha', 'bota'],
  lagoa: ['tilapia', 'traira', 'lambari', 'bota'],
};
const BALDE = 5;
const POR_DIA = 6;
const LINHA = 14; // pontos da linha
const VARA = 3.4;
const ACHOU = {
  tilapia: ['Tilápia. Veio de fora, ficou e abriu restaurante.', 'Tilápia boa. Nem reclamou.'],
  tucunare: ['Tucunaré! Esse puxa como quem deve.', 'Tucunaré. Bravo, bonito e com pinta de dono.'],
  traira: ['Traíra. O nome já avisa.', 'Traíra: cheia de espinho e de motivo.'],
  piau: ['Piau. Três pintas, nenhuma culpa.', 'Piau, listrado de presidiário e inocente.'],
  lambari: ['Você brigou com isso. Alguém viu.', 'O lambari agradece a atenção.'],
  tainha: ['Tainha. A praia inteira virou para olhar.', 'Tainha gorda. Alguém já acendeu a brasa.'],
  robalo: ['Robalo! Peixe de restaurante com guardanapo.', 'Robalo. Esse aí tem sobrenome.'],
  sardinha: ['Sardinha. Falta só a lata.', 'Uma sardinha. O cardume manda lembranças.'],
  bota: [
    'Pé esquerdo, número 38. O direito ainda está pescando alguém.',
    'Uma bota. Quem perdeu foi embora pulando num pé só.',
  ],
};
const PERDEU = {
  cedo: ['Cedo demais. Ele só cheirou.', 'Calma. Era só a boia pensando na vida.'],
  tarde: ['Levou a minhoca e nem agradeceu.', 'Demorou. O peixe já está contando para os outros.'],
  arrebentou: [
    'A linha arrebentou. O peixe tinha uns oito quilos. Por aí.',
    'Arrebentou. Agora ele é maior a cada vez que você contar.',
  ],
  soltou: ['Linha frouxa: ele cuspiu o anzol e foi trabalhar.', 'Escapou. Peixe não gosta de quem não insiste.'],
};
const G = new THREE.Vector3();
const B = new THREE.Vector3();
const M = new THREE.Matrix4();

const kilos = (kg) => (kg < 1 ? `${round(kg * 1000)} g` : `${kg.toFixed(1).replace('.', ',')} kg`);
const comprido = (kg) => 0.35 * Math.cbrt(kg / 0.7); // metros
/** Quanto a Neuza paga, em reais redondos. */
export const vale = (p) => round((PEIXES[p.tipo].preco * p.kg) / 100) * 100;

function malhas() {
  const peixe = new Malha(); // um metro de peixe, cabeça para cima (+y): ele aparece pendurado na linha
  peixe.bolota(0, -0.42, 0, 0.075, 0.42, 0.155, '#ffffff', { det: 2, irreg: 0, sombra: 0 });
  peixe.bolota(0, -0.42, -0.02, 0.06, 0.4, 0.158, '#8d8d8d', { det: 2, irreg: 0, sombra: 0 });
  peixe.bolota(0, -0.79, 0, 0.022, 0.12, 0.05, '#e9e9e9', { det: 1, irreg: 0, sombra: 0 });
  for (const s of [1, -1]) {
    peixe.bolota(s * 0.045, -0.13, 0.045, 0.014, 0.02, 0.02, '#f3ead0', { det: 0, irreg: 0, sombra: 0 });
    peixe.bolota(s * 0.053, -0.13, 0.045, 0.01, 0.011, 0.011, '#0c0c0e', { det: 0, irreg: 0, sombra: 0 });
    const f = (a, b, c, hex) => (s > 0 ? peixe.tri(a, b, c, hex) : peixe.tri(a, c, b, hex));
    f([0, -0.84, 0], [0, -1, 0.17], [0, -0.93, 0], '#a8a8a8');
    f([0, -0.84, 0], [0, -0.93, 0], [0, -1, -0.17], '#a8a8a8');
    f([0, -0.24, -0.14], [0, -0.42, -0.25], [0, -0.68, -0.09], '#9a9a9a');
    f([0, -0.5, 0.14], [0, -0.68, 0.2], [0, -0.7, 0.08], '#bcbcbc');
    f([s * 0.07, -0.28, 0.03], [s * 0.13, -0.42, 0.06], [s * 0.07, -0.36, -0.01], '#bcbcbc');
  }
  const bota = new Malha();
  bota.bloco(0, -0.2, 0, 0.1, 0.3, 0.12, '#4a3526', {});
  bota.bloco(0, -0.38, 0.06, 0.1, 0.1, 0.27, '#42301f', {});
  bota.bloco(0, -0.44, 0.06, 0.115, 0.035, 0.29, '#1c1713', {});
  const celular = new Malha();
  celular.bloco(0, -0.13, 0, 0.085, 0.17, 0.016, '#17181c', {});
  celular.bloco(0, -0.13, 0.009, 0.074, 0.15, 0.004, '#8fd0ff', {});
  const boia = new Malha();
  boia.bolota(0, 0.02, 0, 0.1, 0.1, 0.1, '#e23b2e', { det: 2, irreg: 0, sombra: 0.2 });
  boia.bolota(0, -0.03, 0, 0.098, 0.08, 0.098, '#f5f1e6', { det: 2, irreg: 0, sombra: 0.2 });
  boia.cil(0, 0.08, 0, 0.012, 0.012, 0.16, 5, '#f5f1e6');
  return { peixe, bota, celular, boia };
}

export class Pesca {
  constructor(jogo) {
    this.jogo = jogo;
    this.f = null; // a pescaria de agora: { fase, t, x, z, d, peixe, T, D, … }
    this.fila = []; // missão: o que vem no anzol, na ordem
    this.t = 0;
    const m = malhas();
    const mesh = (malha) => {
      const o = new THREE.Mesh(malha.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
      o.matrixAutoUpdate = false;
      o.frustumCulled = false;
      o.visible = false;
      jogo.cena.add(o);
      return o;
    };
    this.peixe = mesh(m.peixe);
    this.trecos = { bota: mesh(m.bota), celular: mesh(m.celular) };
    this.boia = mesh(m.boia);
    this.vara = this._vara(jogo.cena);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINHA * 3), 3));
    this.linha = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#eef4f4', transparent: true, opacity: 0.75 }));
    this.linha.frustumCulled = false;
    this.linha.matrixAutoUpdate = false;
    this.linha.visible = false;
    jogo.cena.add(this.linha);
    this.ponta = new THREE.Vector3();
    this.mao = { parado: true, braco: (p) => this._braco(p), desenha: (j, cam, maos) => this._desenha(j, maos) };
    jogo.assuntos.neuza = () => this.neuza();
  }
  /** Bambu de verdade enverga: anéis ao longo do comprido, redobrados a cada quadro. */
  _vara(cena) {
    const ANEIS = 11;
    const LADOS = 5;
    const p = [];
    const n = [];
    const c = [];
    const i = [];
    for (let a = 0; a < ANEIS; a++) {
      const z = -0.42 + (a / (ANEIS - 1)) * VARA;
      const r = mistura(0.018, 0.0045, a / (ANEIS - 1));
      const no = a % 2 ? 0.72 : 1;
      for (let l = 0; l < LADOS; l++) {
        const g = (l / LADOS) * PI * 2;
        p.push(cos(g) * r, sin(g) * r, z);
        n.push(cos(g), sin(g), 0);
        c.push(0.56 * no, 0.36 * no, 0.1 * no);
        if (a) {
          const k = (a - 1) * LADOS;
          const m = (l + 1) % LADOS;
          i.push(k + l, k + m, k + LADOS + m, k + l, k + LADOS + m, k + LADOS + l);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(i);
    this.reta = Float32Array.from(p);
    const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    o.visible = false;
    cena.add(o);
    return o;
  }
  _enverga(k) {
    const a = this.vara.geometry.attributes.position;
    const r = this.reta;
    for (let i = 0; i < a.count; i++) {
      const z = r[i * 3 + 2];
      const u = max(0, z) / VARA;
      a.array[i * 3 + 1] = r[i * 3 + 1] + u * u * u * k; // +y na mão é para trás do punho: a ponta cede para a água
      a.array[i * 3 + 2] = z - u * u * k * 0.25;
    }
    a.needsUpdate = true;
  }

  // ---------------------------------------------------------------- onde e quando
  get tem() {
    return estado.represa.vara;
  }
  /** Um ponto de água funda à frente dele, ao alcance da linha. */
  _agua(j) {
    if (j.veiculo || j.nadando || j.noAr || agua(j.x, j.z) > 0.25) return null;
    const s = sin(j.yaw);
    const c = cos(j.yaw);
    for (const d of [10, 9, 8, 7, 6]) {
      const x = j.x + s * d;
      const z = j.z + c * d;
      if (agua(x, z) > 0.8 && agua(j.x + s * (d - 2), j.z + c * (d - 2)) > 0.3 && livre(x, z, 0.6, altura(x, z)))
        return { x, z, d };
    }
    return null;
  }
  ofertas(tenta, j) {
    const f = this.f;
    if (f) {
      const o = {
        espera: { rotulo: f.mexe ? 'FISGAR' : 'RECOLHER', faz: () => (f.mexe ? this._cedo() : this.larga()) },
        mordeu: { rotulo: 'FISGAR!', faz: () => this._fisga() },
        briga: { rotulo: 'SEGURE PARA PUXAR', firme: true, faz: () => {} },
      }[f.fase];
      if (o) tenta(-9, 1, { forte: 3, ...o });
      return;
    }
    if (!this.tem || j.rapidez > 0.4) return;
    const noBar = j.x > BAR.x0 - 1 && j.x < BAR.x1 + 1 && j.z > BAR.z0 - 1 && j.z < BAR.z1 + 1; // a Cássia proibiu depois do gancho no chapéu
    if (!noBar && this._agua(j))
      tenta(1.5, 2, { rotulo: 'PESCAR', forte: this.fila.length ? 0.6 : -0.3, faz: () => this.comeca() });
  }
  _sorteia(x) {
    const id = this.fila.shift();
    const lugar = x > VILA_X1 ? 'represa' : this.jogo.jogador.z > 60 ? 'mar' : 'lagoa';
    const l = ONDE[lugar];
    let n = random() * l.reduce((s, k) => s + PEIXES[k].vem, 0);
    const tipo = id ?? l.find((k) => (n -= PEIXES[k].vem) <= 0) ?? l[0];
    const P = PEIXES[tipo];
    this.daFila = !!id;
    if (P.lixo) return { tipo, kg: 0.6 };
    const h = estado.tempo.hora;
    const boa = (h > 5 && h < 8) || (h > 17 && h < 19.5) ? 1.3 : 1; // de manhãzinha e no fim da tarde o peixe grande sai de casa
    return { tipo, kg: min(P.kg[1], mistura(P.kg[0], P.kg[1], random() ** 1.9) * boa) };
  }

  // ---------------------------------------------------------------- a pescaria
  comeca() {
    const J = this.jogo;
    const j = J.jogador;
    const p = this._agua(j);
    if (!p) return J.hud.aviso('Aqui a água é rasa. Só dá para pescar pedra.', 2.4);
    j.vel = 0;
    j.celular = false;
    j.segura = this.mao;
    this.f = { fase: 'lanca', t: 0, ...p, T: 0, D: p.d, foge: 0, mexe: 0, lado: 0, peixe: this._sorteia(p.x) };
    const s = sin(j.yaw);
    const c = cos(j.yaw);
    const y = j.y;
    J.camera.planta([j.x, y + 1.8, j.z], [p.x, y, p.z], 50, (cam, pos, mira, t) => {
      const f = this.f ?? { T: 0 };
      const k = suave(min(1, t / 1.2));
      const perto = f.fase === 'briga' ? f.T * 0.35 : 0;
      const tras = mistura(3.4, 2.5, k) - perto;
      pos.set(j.x - s * tras - c * 1.05, y + 1.95 + sin(t * 0.6) * 0.02, j.z - c * tras + s * 1.05);
      mira.set(j.x + s * 5.4, y + 0.15, j.z + c * 5.4);
    });
    this._diz('Linha na água. Espere a boia afundar');
  }
  _diz(texto) {
    const J = this.jogo;
    if (J.missoes.atual) J.hud.objetivo(texto, J.missoes.atual.m.titulo);
    else J.tarefa = texto ? { titulo: 'Pescaria', texto } : null;
  }
  _cedo() {
    const f = this.f;
    f.mexe = 0;
    f.t = 0;
    f.toca = 2.5 + random() * 3;
    this.jogo.hud.aviso(sorteia(PERDEU.cedo), 2.4);
  }
  _fisga() {
    const f = this.f;
    Object.assign(f, { fase: 'briga', t: 0, T: 0.35, frouxo: 0, puxa: 1, troca: 0.8 });
    som.respinga(0.8);
    this.jogo.rastro.gotas(f.x, this.nivel(f), f.z, 9, 1.6);
    this._diz('Segure para puxar. Agulha no verde: nem frouxa, nem arrebentando');
  }
  _perde(motivo) {
    this.jogo.hud.aviso(sorteia(PERDEU[motivo]), 3.2);
    if (motivo === 'arrebentou') som.tranco(0.8);
    else som.respinga(0.4);
    this.larga();
  }
  nivel(f) {
    return altura(f.x, f.z) + agua(f.x, f.z);
  }
  passo(dt) {
    this.t += dt;
    const f = this.f;
    if (!f) return;
    const J = this.jogo;
    const j = J.jogador;
    if (j.veiculo || j.caidoPor > 0 || j.nadando) return this.larga();
    f.t += dt;
    if (J.dialogo.aberto || J.cartaoAberto) return;
    // empurrou a alavanca de propósito: quer ir embora
    f.quer = hypot(entrada.x, entrada.y) > 0.5 && (f.fase === 'espera' || f.fase === 'mordeu') ? (f.quer ?? 0) + dt : 0;
    if (f.quer > 0.3) return this.larga();
    this[f.fase]?.(f, dt, J, j);
  }
  lanca(f, dt, J) {
    if (f.t < 1.5) {
      if (f.t > 0.75 && !f.foi) {
        f.foi = true;
        som.passo(4, 0);
      }
      return;
    }
    som.respinga(0.25);
    J.rastro.gotas(f.x, this.nivel(f), f.z, 4, 0.8);
    Object.assign(f, { fase: 'espera', t: 0, toca: 1.8 + random() * 2.4, falsas: Math.floor(random() * 2.6) });
  }
  /** Boia parada, beliscada de mentira e, uma hora, a de verdade. */
  espera(f, dt, J) {
    f.mexe = max(0, f.mexe - dt);
    if (f.t < f.toca) return;
    f.t = 0;
    if (f.falsas-- > 0) {
      f.mexe = 0.7;
      f.toca = 1.7 + random() * 2.6;
      som.respinga(0.08);
      return;
    }
    f.fase = 'mordeu';
    f.mexe = 0;
    som.respinga(0.55);
    J.rastro.gotas(f.x, this.nivel(f), f.z, 7, 1.2);
    J.tCtx = 0; // o botão tem que aparecer agora, não daqui a pouco
  }
  mordeu(f) {
    if (f.t > 1.15) this._perde('tarde');
  }
  briga(f, dt, J) {
    const P = PEIXES[f.peixe.tipo];
    const forca = P.forca * mistura(0.75, 1.15, limita(f.peixe.kg / 3, 0, 1));
    const puxando = entrada.presa('interagir');
    f.troca -= dt;
    if (f.troca <= 0) {
      f.puxa = f.puxa > 0.5 ? 0.12 : 1; // corre, cansa, corre
      f.troca = 0.7 + random() * 1.1;
    }
    f.agora = mistura(f.agora ?? 1, f.puxa, 1 - Math.exp(-5 * dt));
    const p = f.agora * forca;
    f.T = limita(f.T + (puxando ? 0.62 + 0.85 * p : -1 + 0.45 * p) * dt, 0, 1.06);
    f.D += (puxando ? -(0.9 + 1.7 * f.T) * (1 - 0.35 * p) : 0.95 * p) * dt;
    f.D = min(f.D, f.d + 4);
    f.lado = sin(f.t * 1.7) * (0.5 + p) * min(1, f.D / 5);
    f.frouxo = f.T < 0.05 ? f.frouxo + dt : 0;
    f.ruim = f.T > 0.97 ? (f.ruim ?? 0) + dt : 0;
    if ((f.tique = (f.tique ?? 0) - dt) < 0) {
      f.tique = puxando ? 0.11 : 0.3;
      if (puxando) som.linha(f.T);
      const q = this._isca(f, J.jogador);
      J.rastro.gotas(q.x, this.nivel(f), q.z, puxando ? 2 : 1, 0.5 + p * 0.7);
    }
    J.hud.ponteiro({
      k: f.T,
      texto: `${max(0, f.D - 1.4)
        .toFixed(1)
        .replace('.', ',')} m`,
      bom: f.T > 0.46 && f.T < 0.84,
    });
    if (f.ruim > 0.22) return this._perde('arrebentou');
    if (f.frouxo > 1.5) return this._perde('soltou');
    if (f.D < 1.5) this._pegou(f, J);
  }
  /** Onde a linha entra na água durante a briga. */
  _isca(f, j) {
    const s = (f.x - j.x) / f.d;
    const c = (f.z - j.z) / f.d;
    const D = f.D ?? f.d;
    return G.set(j.x + s * D + c * f.lado, 0, j.z + c * D - s * f.lado);
  }
  _pegou(f, J) {
    J.hud.ponteiro(null);
    som.respinga(0.9);
    const q = this._isca(f, J.jogador);
    J.rastro.gotas(q.x, this.nivel(f), q.z, 12, 1.8);
    Object.assign(f, { fase: 'mostra', t: 0 });
    const j = J.jogador;
    const s = sin(j.yaw);
    const c = cos(j.yaw);
    J.camera.planta(
      [j.x + s * 2.4 - c * 0.5, j.y + 1.25, j.z + c * 2.4 + s * 0.5],
      [j.x + c * 0.12, j.y + 0.86, j.z - s * 0.12],
      46,
    );
    J.trava(true);
    J.daqui(0.9, () => {
      J.trava(false);
      if (this.f !== f) return;
      if (this.aoPegar?.(f.peixe, () => this.larga())) return;
      this.escolhe(f.peixe, () => this.larga());
    });
  }
  /** O que fazer com o que veio no anzol. aoFim(destino): 'balde' | 'agua' | 'lixo'. */
  escolhe(p, aoFim) {
    const J = this.jogo;
    const P = PEIXES[p.tipo];
    const R = estado.represa;
    const recorde = !P.lixo && p.kg > (estado.recordes.peixe || 0.3);
    if (recorde) estado.recordes.peixe = p.kg;
    let depois = null;
    const vai = (destino, foto) => () => {
      depois = () => {
        const fim = () => {
          if (destino === 'balde') R.balde.push(p);
          if (destino === 'agua') cabeca(1, P.nativo ? 'Devolveu o que não era seu' : undefined);
          if (destino === 'lixo') cabeca(1, 'O lago ficou um pouco mais limpo');
          salva();
          aoFim(destino);
        };
        if (!foto) return fim();
        const c = J.camera.cena;
        J.retrato({
          pos: c.pos.toArray(),
          alvo: c.alvo.toArray(),
          fov: 42,
          seg: 1.6,
          aoFim: () => J.rede.oferece('pesca', fim),
        });
      };
    };
    const cheio = R.balde.length >= BALDE;
    J.pergunta(
      [
        {
          titulo: P.lixo ? P.nome : `${P.nome}, ${kilos(p.kg)}${recorde ? '. Recorde seu!' : ''}`,
          texto: sorteia(ACHOU[p.tipo]),
          opcoes: P.lixo
            ? [{ valor: 'lixo', texto: 'Levar para o lixo', faz: vai('lixo') }]
            : P.nativo
              ? [
                  { valor: 'solta', texto: 'Devolver', nota: 'É nativo, está em época de namoro', faz: vai('agua') },
                  { valor: 'foto', texto: 'Foto e devolver', faz: vai('agua', true) },
                  {
                    valor: 'esconde',
                    texto: 'Esconder no balde',
                    nota: 'A Neuza vai perceber',
                    trava: () => cheio,
                    faz: vai('balde'),
                  },
                ]
              : [
                  {
                    valor: 'balde',
                    texto: 'Pôr no balde',
                    nota: cheio ? 'O balde está cheio' : `A Neuza paga ${reais(vale(p))}`,
                    trava: () => cheio,
                    faz: vai('balde'),
                  },
                  { valor: 'foto', texto: 'Foto e balde', trava: () => cheio, faz: vai('balde', true) },
                  { valor: 'solta', texto: 'Devolver', nota: 'Hoje ele ganhou', faz: vai('agua') },
                ],
        },
      ],
      () => depois?.(),
    );
  }
  larga() {
    const J = this.jogo;
    const f = this.f;
    if (!f) return;
    this.f = null;
    if (f.fase !== 'mostra' && this.daFila) this.fila.unshift(f.peixe.tipo); // na missão, o peixe que escapou volta
    J.hud.ponteiro(null);
    if (J.jogador.segura === this.mao) J.jogador.segura = null;
    for (const o of [this.vara, this.linha, this.boia, this.peixe, ...Object.values(this.trecos)]) o.visible = false;
    J.camera.solta(J.jogador);
    if (!J.missoes.atual && J.tarefa?.titulo === 'Pescaria') J.tarefa = null;
  }

  // ---------------------------------------------------------------- a banca da Neuza
  neuza() {
    const J = this.jogo;
    const R = estado.represa;
    const bons = R.balde.filter((p) => !PEIXES[p.tipo].nativo);
    const nativos = R.balde.length - bons.length;
    const hoje = R.vendeu.dia === estado.tempo.dia ? R.vendeu.n : 0;
    const leva = bons.slice(0, max(0, POR_DIA - hoje));
    const total = leva.reduce((s, p) => s + vale(p), 0);
    const compra = (preco, nome, fome, bebida, alegra, fala) => [
      nome,
      () => {
        movimenta(-preco, `Neuza: ${nome}`, 'compra');
        come(fome, bebida);
        cabeca(alegra);
        J.hud.radio('neuza', fala);
      },
      {
        nota: () => `${reais(preco).slice(0, -3)}. Você tem ${reais(estado.dinheiro)}`,
        trava: () => estado.dinheiro < preco,
      },
    ];
    J.atende('neuza', {
      oi: R.balde.length
        ? ['Deixa eu ver esse balde. Não conta o tamanho, deixa eu ver.', 'Trouxe peixe ou trouxe história?']
        : [
            'Peixe frito, limão e cadeira na sombra. O resto é com a água.',
            'Senta, meu filho. Tilápia sai em cinco minutos.',
          ],
      opcoes: [
        [
          `Vender ${leva.length === 1 ? 'o peixe' : `os ${leva.length} peixes`}`,
          () => {
            R.vendeu = { dia: estado.tempo.dia, n: hoje + leva.length };
            R.balde = R.balde.filter((p) => !leva.includes(p));
            movimenta(total, 'Peixe para a Neuza', 'honesta');
            J.hud.radio(
              'neuza',
              sorteia(['Pesei. A balança não é minha amiga nem sua.', 'Fresco! Esse ainda sabe nadar.']),
            );
          },
          { nota: reais(total), se: () => leva.length > 0 },
        ],
        [
          'Devolver os nativos que eu escondi',
          () => {
            R.balde = R.balde.filter((p) => !PEIXES[p.tipo].nativo);
            cabeca(-2, 'A Neuza olhou para o balde e depois para você');
            J.hud.radio('neuza', 'Esse aqui tava de aliança, menino. Devolve e pede desculpa.');
          },
          { nota: 'Ela não compra peixe em época de namoro', se: () => nativos > 0 },
        ],
        compra(4500, 'Tilápia frita', 46, 0, 4, 'Come com a mão, que garfo é para quem tem pressa de ser rico.'),
        compra(1000, 'Coco gelado', 3, 9, 1, 'Canudo é por conta da casa. A casa sou eu.'),
      ],
      sai: ['Volta com fome.', 'Vai com Deus e com protetor.'],
    });
    if (bons.length && !leva.length) J.hud.aviso('A geladeira da Neuza encheu. Amanhã ela compra mais.', 3);
  }

  // ---------------------------------------------------------------- desenho
  _braco(p) {
    const f = this.f;
    if (!f) return;
    const briga = f.fase === 'briga';
    const mostra = f.fase === 'mostra';
    const T = briga ? f.T : 0;
    const t = this.t;
    p.celular = p.copo = false;
    p.punho = true;
    if (mostra) {
      // peixe pendurado na linha, na altura do peito, e a vara apoiada do outro lado
      const k = suave(min(1, f.t / 0.5));
      Object.assign(p, {
        omE: mistura(-0.4, -1.12, k),
        cotE: mistura(-1.1, -0.92, k),
        gE: 0.1,
        abE: 0.12,
        tE: 0,
        maoE: 0,
        dE: 0,
      });
      Object.assign(p, { omD: 0.05, cotD: -0.95, gD: 0, abD: 0.3, tD: 0, maoD: 0, dD: 0 });
      p.cabY = 0.1;
      p.cabX = 0.05;
      return;
    }
    // lança: braço para trás e chicoteia; depois, vara na frente da barriga; na briga ele deita para trás
    const L = f.fase === 'lanca' ? f.t : 9;
    const ida = suave(limita(L / 0.6, 0, 1)) * (1 - suave(limita((L - 0.62) / 0.24, 0, 1)));
    Object.assign(p, {
      omD: -0.5 - ida * 1.25 - T * 0.32,
      cotD: -1.12 - ida * 0.75 - T * 0.25,
      abD: 0.1,
      gD: 0.12,
      tD: 0,
      maoD: 0,
      dD: 0,
      omE: -0.32 - ida * 1.15 - T * 0.25,
      cotE: -1.42 - ida * 0.6,
      abE: 0.06,
      gE: 0.62,
      tE: 0,
      maoE: 0,
      dE: 0,
    });
    p.tronco -= T * 0.16 + ida * 0.1;
    p.cabX = 0.12 + T * 0.1;
    p.cabY = briga ? -f.lado * 0.12 : sin(t * 0.4) * 0.05;
    if (briga) p.giro = f.lado * 0.05;
  }
  _desenha(j, maos) {
    const f = this.f;
    if (!f) return;
    const m = this.vara.matrix;
    const a = maos?.[1];
    if (a) m.set(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11], 0, 0, 0, 1);
    else m.makeRotationY(j.yaw).setPosition(j.x, j.y + 1.1, j.z);
    const mostra = f.fase === 'mostra';
    const L = f.fase === 'lanca' ? f.t : 9;
    const briga = f.fase === 'briga';
    const T = briga ? f.T : 0;
    // a vara cruza a palma na diagonal: sai do polegar para a frente
    if (mostra) M.makeRotationY(-0.55);
    else M.makeRotationX(1.12 - T * 0.24);
    M.setPosition(0.032, -0.085, 0);
    m.multiply(M);
    const chicote = L > 0.55 && L < 1.1 ? sin((L - 0.55) * 11) * (1.1 - L) * 1.2 : 0;
    const k = mostra ? 0 : -(0.1 + T * 1.15 + (f.fase === 'mordeu' ? 0.35 : 0)) + chicote;
    this._enverga(k);
    this.vara.matrixWorld.copy(m);
    this.vara.visible = true;
    const ponta = this.ponta.set(0, k, VARA - 0.42 - k * k * 0.05).applyMatrix4(m);
    // o que está na outra ponta: boia, peixe brigando ou peixe na mão
    const n = this.nivel(f);
    const b = B.set(f.x, n, f.z);
    if (L < 0.74) b.copy(ponta).setY(ponta.y - 0.35);
    else if (L < 1.5) {
      const u = (L - 0.74) / 0.76;
      b.lerpVectors(ponta, b, u);
      b.y += sin(u * PI) * 1.6;
    } else if (briga) b.copy(this._isca(f, j)).setY(n);
    else {
      const onda = sin(this.t * 1.7) * 0.025;
      const treme = f.mexe > 0 ? sin(this.t * 24) * 0.03 - 0.055 : 0;
      b.y += f.fase === 'mordeu' ? -0.5 : onda + treme;
    }
    const treco = this.trecos[f.peixe.tipo];
    const pego = treco ?? this.peixe;
    this.boia.visible = !mostra && !briga;
    pego.visible = mostra;
    if (mostra) {
      const e = maos?.[0];
      if (e) b.set(e[3] - e[1] * 0.1, e[7] - e[5] * 0.1, e[11] - e[9] * 0.1);
      else b.set(j.x, j.y + 1.3, j.z);
      const tam = treco ? 1 : comprido(f.peixe.kg) * 1.25; // um pouquinho maior que o de verdade: é foto de pescador
      const bate = Math.exp(-f.t * 1.1) * sin(f.t * 17) * 0.5;
      M.makeRotationY(j.yaw + (treco ? 0.3 : 0.35 - PI / 2) + bate).scale(G.setScalar(tam)); // de lado para a câmera
      M.setPosition(b.x, b.y - 0.1, b.z);
      pego.matrixWorld.copy(M);
      if (!treco) pego.material.color.set(PEIXES[f.peixe.tipo].cor);
    } else {
      M.makeRotationZ(sin(this.t * 1.3) * 0.16).setPosition(b);
      this.boia.matrixWorld.copy(M);
    }
    const p = this.linha.geometry.attributes.position;
    const frouxa = briga ? 0.5 * (1 - min(1, T * 2.4)) : f.fase === 'mordeu' ? 0.1 : mostra ? 0.02 : 0.75;
    for (let i = 0; i < LINHA; i++) {
      const u = i / (LINHA - 1);
      p.array[i * 3] = mistura(ponta.x, b.x, u);
      p.array[i * 3 + 1] = max(mistura(ponta.y, b.y, u) - frouxa * 4 * u * (1 - u), mostra ? -99 : n - 0.4);
      p.array[i * 3 + 2] = mistura(ponta.z, b.z, u);
    }
    p.needsUpdate = true;
    this.linha.visible = !mostra;
  }
}
