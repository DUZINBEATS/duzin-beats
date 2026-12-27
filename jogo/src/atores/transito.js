// Trânsito: cada veículo segue uma volta fechada pela mão direita, respeita quem está
// na frente, freia para lombada e enchente. A viatura circula e hoje só chama atenção;
// as consequências entram ouvindo o evento 'infracao' (ver jogo/README.md).
import * as THREE from 'three';
import { amortece, amorteceAng } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura, agua, LOMBADAS } from '../mundo/mapa.js';
import { moveis } from '../mundo/colisao.js';
import { daSombra, pisa, mostraSombra } from '../mundo/luz.js';
import { malha, carroInteiro, onibus, motoInteira } from './modelos.js';
import { pilotando, garupa } from './elenco.js';

/** Retângulo de cantos redondos, sentido horário visto de cima (norte para cima). */
function volta(x0, x1, z0, z1, r, inverte) {
  const p = [], arco = (cx, cz, a0) => { for (let k = 0; k <= 6; k++) { const a = a0 + (k / 6) * (Math.PI / 2); p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  arco(x0 + r, z0 + r, Math.PI); arco(x1 - r, z0 + r, Math.PI * 1.5); arco(x1 - r, z1 - r, 0); arco(x0 + r, z1 - r, Math.PI / 2);
  if (inverte) p.reverse();
  p.push(p[0]);
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, s, total: s[s.length - 1] };
}
const VOLTAS = [
  volta(-137.5, 137.5, -47.5, 88.25, 5.5, false),
  volta(-142.5, 142.5, -52.5, 91.75, 8, true),
  volta(-67.5, 67.5, 22.5, 84.75, 5.5, false),
];
function ponto(v, s) {
  s = ((s % v.total) + v.total) % v.total;
  let i = 1; while (v.s[i] < s) i++;
  const a = v.p[i - 1], b = v.p[i], l = v.s[i] - v.s[i - 1] || 1, t = (s - v.s[i - 1]) / l;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), reta: l > 6 };
}

const FROTA = [
  // [volta, posição, tipo, cor, velocidade]
  [0, 30, 'seda', '#e9e6df', 9.5], [0, 190, 'onibus', '#f4e7cf', 7.5], [0, 420, 'hatch', '#c0392b', 9], [0, 600, 'moto', '#2f9a63', 10],
  [1, 60, 'policia', '#f4f4f2', 8], [1, 260, 'picape', '#3a3a42', 9], [1, 450, 'hatch', '#d9a441', 9], [1, 650, 'seda', '#2f5f8a', 9.5],
  [2, 40, 'hatch', '#7f8a3a', 8], [2, 170, 'moto', '#d8433b', 9], [2, 270, 'seda', '#8a8f96', 8.5],
];
const TAM = { hatch: 1.9, seda: 2.1, picape: 2.2, policia: 2.1, onibus: 4.4, moto: 0.9 };
const PILOTO = { pele: '#6b4129', cabelo: '#f4f0e6', corte: 'capacete', camisa: '#3a3a42', calca: '#2b3a55', extra: 'colete', corExtra: '#ffc629' };
const PASSAGEIRA = { pele: '#c68a5e', cabelo: '#d8647a', corte: 'capacete', camisa: '#3fa79f', calca: '#3b5c8a' };

export class Transito {
  constructor(cena, mat) {
    this.carros = FROTA.map(([v, s, tipo, pintura, vel]) => {
      const o = new THREE.Mesh(malha((m) => {
        if (tipo === 'onibus') onibus(m, pintura, '#2f86c4');
        else if (tipo === 'moto') motoInteira(m, pintura, {}, new THREE.Matrix4());
        else if (tipo === 'policia') carroInteiro(m, 'seda', pintura, { faixa: '#23405c', sirene: true });
        else carroInteiro(m, tipo, pintura);
      }), mat);
      o.rotation.order = 'YXZ'; o.receiveShadow = true; cena.add(o);
      const c = { o, volta: VOLTAS[v], v, s, tipo, max: vel, vel, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, preso: 0, susto: 0, tam: TAM[tipo] };
      c.levouBatida = (f) => { c.susto = Math.max(c.susto, 1 + f * 0.25); c.vel *= 0.3; };
      Object.assign(c, ponto(c.volta, s)); c.y = altura(c.x, c.z); pisa(c, c.x, c.z); daSombra(o, c);
      return c;
    });
    this.viatura = this.carros.find((c) => c.tipo === 'policia');
    this.viatura.alerta = 0;
    this.luzes = [-0.24, 0.24].map((x, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: i ? '#4a8cff' : '#ff4a4a', transparent: true, opacity: 0.6, depthWrite: false })); l.position.set(x, 1.55, -0.45); l.visible = false; this.viatura.o.add(l); return l; });
    eventos.em('infracao', (e) => {
      const p = this.viatura; if (p.alerta > 0 || Math.hypot(p.x - e.x, p.z - e.z) > 45) return;
      p.alerta = 5; eventos.emite('grito', { quem: p, alt: 2.4, texto: e.tipo === 'grau' ? 'Baixa essa moto aí, rapaz!' : 'Ô! Devagar aí!' });
    });
  }

  atualiza(dt, t, jogador, veiculos) {
    moveis.length = 0;
    const estorvos = [jogador.onde, ...veiculos];
    for (const c of this.carros) {
      // quem está na frente?
      let folga = 99, largado = null; const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      const olha = (x, z, r) => { const dx = x - c.x, dz = z - c.z, f = dx * sn + dz * cs, l = Math.abs(dx * cs - dz * sn); if (f > 0 && f < 26 && l < 1.15 + r) folga = Math.min(folga, f - c.tam - r); };
      for (const o of this.carros) if (o !== c && o.v === c.v) { let d = o.s - c.s; d = ((d % c.volta.total) + c.volta.total) % c.volta.total; if (d < 26) folga = Math.min(folga, d - c.tam - o.tam); }
      for (const e of estorvos) if (Math.abs(e.x - c.x) < 28 && Math.abs(e.z - c.z) < 28) { const f0 = folga; olha(e.x, e.z, e.tipo === 'carro' ? 1.6 : 0.6); if (folga < f0 && e !== jogador.onde) largado = e; }
      // quem vai cruzar na frente daqui a pouco também conta: motorista atento freia antes
      const eu = jogador.onde, ve = eu.v ?? eu.vel ?? 0; if (Math.abs(ve) > 1 && Math.abs(eu.x - c.x) < 30 && Math.abs(eu.z - c.z) < 30) for (const q of [0.45, 0.9]) olha(eu.x + Math.sin(eu.yaw) * ve * q, eu.z + Math.cos(eu.yaw) * ve * q, 0.5);
      const adiante = ponto(c.volta, c.s + 5);
      let alvo = c.max * (adiante.reta && c.reta !== false ? 1 : 0.52);
      for (const l of LOMBADAS) { const d = l.eixo === 'x' ? Math.abs(l.x - c.x) + (Math.abs(l.z - c.z) > l.meia ? 99 : 0) : Math.abs(l.z - c.z) + (Math.abs(l.x - c.x) > l.meia ? 99 : 0); if (d < 7) alvo = Math.min(alvo, 3.6); }
      if (agua(c.x, c.z) > 0.08) alvo = Math.min(alvo, 3.2);
      if (c.susto > 0) { c.susto -= dt; alvo = 0; }
      if (folga < 9) alvo = Math.min(alvo, Math.max(0, (folga - 1.6) * 1.1));
      c.vel = amortece(c.vel, alvo, alvo < c.vel ? 4.5 : 1.1, dt);
      if (folga < 1) c.vel = Math.min(c.vel, 0.05);
      // veículo largado no meio da rua: depois de um tempo o guincho leva embora
      c.travado = largado && c.vel < 0.4 ? (c.travado ?? 0) + dt : 0;
      if (c.travado > 14 && Math.hypot(largado.x - jogador.x, largado.z - jogador.z) > 25) { c.travado = 0; largado.leva(); eventos.emite('guincho', { veiculo: largado }); }
      c.preso = c.vel < 0.4 && c.susto <= 0 ? c.preso + dt : 0;
      if (c.preso > 3.5) { c.preso = 0; if (Math.hypot(c.x - jogador.x, c.z - jogador.z) < 14) eventos.emite('buzinaram', { x: c.x, z: c.z, quem: c }); }

      c.s = (c.s + c.vel * dt) % c.volta.total;
      const p = ponto(c.volta, c.s);
      c.x = p.x; c.z = p.z; c.reta = p.reta; c.yaw = amorteceAng(c.yaw, p.yaw, 9, dt);
      const e = c.tam * 0.62, hf = altura(c.x + sn * e, c.z + cs * e), ht = altura(c.x - sn * e, c.z - cs * e);
      c.y = amortece(c.y, (hf + ht) / 2, 14, dt); c.pitch = amortece(c.pitch, -Math.atan2(hf - ht, e * 2), 12, dt);
      const n = c.tam > 4 ? 4 : c.tam > 1 ? 2 : 1, r = c.tipo === 'onibus' ? 1.3 : c.tipo === 'moto' ? 0.5 : 0.95, vx = Math.sin(c.yaw) * c.vel, vz = Math.cos(c.yaw) * c.vel;
      for (let k = 0; k < n; k++) { const q = n === 1 ? 0 : -(c.tam - r) + ((2 * (c.tam - r)) * k) / (n - 1); moveis.push({ x: c.x + Math.sin(c.yaw) * q, z: c.z + Math.cos(c.yaw) * q, r, vx, vz, dono: c }); }
    }
    // veículos parados do jogador também são sólidos
    for (const v of veiculos) if (v !== jogador.veiculo) for (const q of v.tipo === 'moto' ? [0] : [-1.1, 0, 1.1]) moveis.push({ x: v.x + Math.sin(v.yaw) * q, z: v.z + Math.cos(v.yaw) * q, r: v.tipo === 'moto' ? 0.45 : 0.85, vx: 0, vz: 0, dono: v });

    const p = this.viatura; if (p.alerta > 0) p.alerta -= dt;
    this.luzes.forEach((l, i) => (l.visible = p.alerta > 0 && Math.floor(t * 6) % 2 === i));
  }

  desenha(elenco, cam) {
    for (const c of this.carros) {
      const d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z);
      c.o.visible = d < 190; if (!c.o.visible) continue;
      c.o.position.set(c.x, c.y, c.z); c.o.rotation.set(c.pitch, c.yaw, 0);
      if (d < 70) pisa(c, c.x, c.z); mostraSombra(c, d < 70);
      if (d < 70) elenco.mancha(c.x, altura(c.x, c.z), c.z, c.tipo === 'moto' ? 0.9 : c.tipo === 'onibus' ? 3.2 : 2.5, c.tam * 2.4, c.yaw, c.pitch);
      if (c.tipo === 'moto' && d < 80) {
        c.o.updateMatrixWorld(); elenco.dono(c, c.x, c.z, d);
        const m = elenco.raiz.copy(c.o.matrixWorld), e = m.elements;
        const anda = (z, y) => { e[12] += e[8] * z + e[4] * y; e[13] += e[9] * z + e[5] * y; e[14] += e[10] * z + e[6] * y; };
        anda(-0.2, 0.06); elenco.pessoa(m, PILOTO, pilotando(0));
        if (c.v === 2) { anda(-0.44, 0.08); elenco.pessoa(m, PASSAGEIRA, garupa()); }
      }
    }
  }
}
