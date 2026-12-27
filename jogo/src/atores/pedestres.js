// Gente da vila: caminhantes, feirantes, pelada no campinho, convidados da festa e o caramelo.
import { sorteador, amortece, amorteceAng, limita, dist2d } from '../nucleo/util.js';
import { eventos } from '../nucleo/eventos.js';
import { altura, QUADRAS } from '../mundo/mapa.js';
import { CFG } from '../config.js';
import { PERSONAGENS } from './personagens.js';
import { andando, falando, caido, vendendo, acenando, sentado } from './elenco.js';

const r = sorteador(404);
const PELES = ['#f0c49c', '#d9a074', '#b97a50', '#8a5a3b', '#6b4129', '#4d2f20'], CAB = ['#1d1a1f', '#2a1d1a', '#5a3a2a', '#8a5a30', '#c9b08a'];
const ROUPA = ['#d8433b', '#ffc629', '#2f86c4', '#2f9a63', '#fbf6ea', '#d8647a', '#7a3fa0', '#f08c4a', '#3fa79f', '#3a3a42'], CALCA = ['#3b5c8a', '#2b2a30', '#6b4f3a', '#8f959b', '#23405c'];
const alguem = (op = {}) => ({
  pele: r.item(PELES), cabelo: r.item(CAB), corte: r.item(['curto', 'curto', 'black', 'coque', 'longo', 'bone', 'careca']), corExtra: r.item(ROUPA), camisa: r.item(ROUPA), regata: r.chance(0.25),
  calca: r.item(CALCA), bermuda: r.chance(0.5), saia: r.chance(0.15) ? r.item(ROUPA) : undefined, pe: r.item(['#f4f0e6', '#3a3a42', '#d8433b', '#e9b13b']), extra: r.chance(0.2) ? 'mochila' : undefined, esc: r.entre(0.9, 1.06), corpo: r.entre(0.92, 1.16), ...op,
});
const FALAS = {
  rua: ['Opa, bom dia!', 'Esse calor não é de Deus.', 'Diz que vai chover de novo.', 'Viu o buraco novo ali?', 'O ônibus tá atrasado, novidade.', 'Bora pra praia domingo?', 'Fala, Nando!', 'Tem troco pra cinquenta?', 'Meu primo conhece quem conserta.'],
  feira: ['Olha a banana, freguesa!', 'É doce, é mel, pode provar!', 'Três por dez, leva quatro!', 'Pastel de vento, mas com muito vento!', 'Fim de feira, tudo barato!', 'Cuidado com o tomate, ô da moto!'],
  bola: ['Toca, toca!', 'Era pênalti, juiz!', 'Tá sozinho!', 'Marca ele!'],
  festa: ['Parabéns, Dona Lurdes!', 'Cadê o bolo?', 'Guarda um pedaço pra mim.'],
  praia: ['Olha o mate, olha o biscoito!', 'Água tá uma delícia.', 'Passa protetor, menino.'],
  susto: ['Ei! Olha por onde anda!', 'Tá maluco?!', 'Quase, hein!', 'Calçada é de gente!'],
};

export class Pedestres {
  constructor() {
    this.gente = [];
    const poe = (o) => { const p = { tipo: 'anda', x: 0, z: 0, yaw: 0, vel: 0, fase: r.entre(0, 6), caido: 0, foge: 0, fx: 0, fz: 0, calado: r.entre(0, 6), alvo: 0, ritmo: r.entre(1.1, 1.7), grupo: 'rua', v: null, t0: r.entre(0, 9), ...o }; p.v ??= alguem(); if (p.rota) { p.alvo = Math.floor(r() * p.rota.length); const a = p.rota[p.alvo], b = p.rota[(p.alvo + 1) % p.rota.length], t = r(); p.x = a[0] + (b[0] - a[0]) * t; p.z = a[1] + (b[1] - a[1]) * t; p.alvo = (p.alvo + 1) % p.rota.length; } p.y = altura(p.x, p.z); this.gente.push(p); return p; };
    // calçadas
    for (const q of QUADRAS) { const a = [q.x0 - 1.3, q.z0 - 1.3], b = [q.x1 + 1.3, q.z0 - 1.3], c = [q.x1 + 1.3, q.z1 + 1.3], d = [q.x0 - 1.3, q.z1 + 1.3], v = [a, b, c, d]; for (let k = 0; k < 3; k++) poe({ rota: k % 2 ? v : [...v].reverse() }); }
    for (let k = 0; k < 5; k++) poe({ rota: [[-140, 98.6 + k * 0.5], [140, 98.6 + k * 0.5]] });
    // vielas do morro
    for (const [x0, x1, z] of [[-108, -8, -98.2], [8, 108, -92], [-108, -8, -132], [8, 108, -138.2], [-108, -8, -92], [8, 108, -132]]) poe({ rota: [[x0, z], [x1, z]] });
    for (const [x, z0, z1] of [[-2.9, -88, -60], [2.9, -164, -142], [-30, -88, -60]]) poe({ rota: [[x, z0], [x, z1]] });
    // feira: quem vende e quem compra
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) if (r.chance(0.72) && !(s > 0 && k === 4)) poe({ tipo: 'vende', x: s * 4.75, z: -37 + k * 4.9 + 1.8, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2, grupo: 'feira', v: alguem({ extra: r.chance(0.6) ? 'avental' : undefined }) });
    for (let k = 0; k < 6; k++) { const x = (k % 2 ? 1 : -1) * r.entre(1.05, 1.35), z = -34 + k * 7; poe({ rota: [[x, z], [x, z + r.entre(5, 11)]], ritmo: 0.7, para: true, grupo: 'rua' }); }
    // praia, bar e praça
    for (const [x, z] of [[-52, 120], [12, 124], [66, 119], [101, 126]]) poe({ rota: [[x, z], [x + 18, z + 3]], grupo: 'praia', v: alguem({ bermuda: true, regata: true, pe: '#e9b13b' }) });
    for (const [x, z, yaw] of [[-110.8, 81.4, 1.57], [-100.2, 81.4, -1.57]]) poe({ tipo: 'senta', x, z, yaw });
    for (const [x, z, yaw] of [[-43, -4.9, 0], [-27, -14.9, 0.2]]) poe({ tipo: 'senta', x, z, yaw });
    // festa no mirante
    for (const [x, z, yaw] of [[-6, -177, 2.4], [-3.4, -179.4, 1], [5.5, -178.4, -1.2], [9, -177, 3], [-11, -178, 2.8]]) poe({ tipo: 'festa', x, z, yaw, grupo: 'festa' });

    // nomeados
    this.nomeados = {};
    for (const [id, p] of Object.entries(PERSONAGENS)) if (p.v) this.nomeados[id] = poe({ tipo: 'fixo', id, nome: p.nome, x: p.x, z: p.z, yaw: p.yaw, yaw0: p.yaw, v: p.v });

    // pelada: 4 contra 4
    this.bola = { x: 35, z: -13, y: 0.36, vx: 0, vz: 0, vy: 0 };
    this.jogo = [];
    for (let k = 0; k < 8; k++) { const t = k % 2, casa = [20 + (k >> 1) * 5 + (t ? 13 : 0), -25 + ((k >> 1) * 8 + t * 4) % 28]; this.jogo.push(poe({ tipo: 'bola', x: casa[0], z: casa[1], casa, time: t, grupo: 'bola', v: alguem({ camisa: t ? '#ffc629' : '#2f86c4', calca: t ? '#23405c' : '#fbf6ea', bermuda: true, extra: undefined, saia: undefined, regata: false, corte: r.item(['curto', 'black', 'careca']) }) })); }

    this.cao = { x: -8, z: 27, y: 0, yaw: 0, fase: 0, vel: 0, amigo: 0, alvo: null, espera: 2, v: null };
  }

  atualiza(dt, t, jogador, veiculos) {
    const jv = jogador.veiculo, jx = jogador.x, jz = jogador.z, rapido = jv ? jv.rapidez : 0;
    let caidos = 0;
    for (const p of this.gente) {
      const d = dist2d(p.x, p.z, jx, jz);
      if (d > 120 && p.tipo !== 'bola') continue;
      p.calado -= dt;
      if (p.caido > 0) { p.caido -= dt; p.vel = 0; if (p.caido <= 0) this._fala(p, 'susto', true); caidos++; continue; }

      // atropelamento e susto
      if (jv && p.tipo !== 'fixo') {
        const s = Math.sin(jv.yaw), c = Math.cos(jv.yaw), dx = p.x - jv.x, dz = p.z - jv.z, f = dx * s + dz * c, l = dx * c - dz * s, dir = Math.sign(jv.v) || 1;
        const meio = jv.tipo === 'moto' ? 0.95 : 2.1, larg = jv.tipo === 'moto' ? 0.62 : 1.1;
        if (Math.abs(f) < meio && Math.abs(l) < larg) {
          if (rapido > 4.5) { p.caido = 2.6; jv.v *= 0.55; eventos.emite('atropelou', { pessoa: p }); eventos.emite('batida', { forca: 4, veiculo: jv, mole: true }); eventos.emite('infracao', { tipo: 'atropelamento', x: p.x, z: p.z }); continue; }
          const e = larg - Math.abs(l); p.x += c * Math.sign(l || 1) * e; p.z -= s * Math.sign(l || 1) * e;
        } else if (rapido > 3 && f * dir > 0 && f * dir < 2 + rapido * 0.55 && Math.abs(l) < 1.5 && p.foge <= 0) { p.foge = 0.55; const g = Math.sign(l || r() - 0.5); p.fx = c * g; p.fz = -s * g; if (r.chance(0.35)) this._fala(p, 'susto'); }
      }
      if (p.foge > 0) { p.foge -= dt; p.x += p.fx * 3.6 * dt; p.z += p.fz * 3.6 * dt; p.yaw = amorteceAng(p.yaw, Math.atan2(p.fx, p.fz), 14, dt); p.vel = 4; p.fase += dt * 11; p.y = altura(p.x, p.z); continue; }

      if (p.tipo === 'anda') this._anda(p, dt, t, jogador, d);
      else if (p.tipo === 'bola') this._pelada(p, dt);
      else if (p.tipo === 'fixo') { const perto = d < 7; p.yaw = amorteceAng(p.yaw, perto ? Math.atan2(jx - p.x, jz - p.z) : p.yaw0, 5, dt); p.vel = 0; p.perto = perto; }
      if (p.tipo !== 'fixo' && d < 6 && p.calado <= 0 && r.chance(dt * 0.9)) this._fala(p, p.grupo);
    }
    this._bola(dt, jogador);
    this._cao(dt, t, jogador);
    return caidos;
  }

  _fala(p, grupo, forca) { p.calado = 9 + r() * 10; eventos.emite('grito', { quem: p, alt: 2.05, texto: r.item(FALAS[grupo] ?? FALAS.rua), forca }); }

  _anda(p, dt, t, jogador, d) {
    const a = p.rota[p.alvo], dx = a[0] - p.x, dz = a[1] - p.z, l = Math.hypot(dx, dz);
    if (l < 0.5) { p.alvo = (p.alvo + 1) % p.rota.length; if (p.para) p.pausa = 2 + r() * 4; }
    if (p.pausa > 0) { p.pausa -= dt; p.vel = amortece(p.vel, 0, 8, dt); p.yaw = amorteceAng(p.yaw, p.x > 0 ? 1.57 : -1.57, 5, dt); return; }
    // desvia do jogador e dos outros a pé
    let ox = 0, oz = 0; if (d < 1.3 && !jogador.veiculo) { ox = ((p.x - jogador.x) / (d || 1)) * 1.4; oz = ((p.z - jogador.z) / (d || 1)) * 1.4; }
    const ux = dx / (l || 1) + ox, uz = dz / (l || 1) + oz, k = Math.hypot(ux, uz) || 1;
    p.vel = amortece(p.vel, p.ritmo, 4, dt); p.x += (ux / k) * p.vel * dt; p.z += (uz / k) * p.vel * dt;
    p.yaw = amorteceAng(p.yaw, Math.atan2(ux, uz), 7, dt); p.fase += p.vel * dt * 3.1; p.y = altura(p.x, p.z);
  }

  _pelada(p, dt) {
    const b = this.bola, golX = p.time ? 14 : 56, perto = this.jogo.filter((o) => o.time === p.time).reduce((m, o) => (dist2d(o.x, o.z, b.x, b.z) < dist2d(m.x, m.z, b.x, b.z) ? o : m)) === p;
    const ax = perto ? b.x : p.casa[0] + (b.x - 35) * 0.45, az = perto ? b.z : p.casa[1] + (b.z + 13) * 0.3, dx = ax - p.x, dz = az - p.z, l = Math.hypot(dx, dz);
    const v = l < 0.6 && !perto ? 0 : perto ? 4.4 : 2.6;
    p.vel = amortece(p.vel, v, 5, dt);
    if (l > 0.05) { p.x += (dx / l) * p.vel * dt; p.z += (dz / l) * p.vel * dt; p.yaw = amorteceAng(p.yaw, Math.atan2(dx, dz), 9, dt); }
    p.fase += p.vel * dt * 2.7; p.y = altura(p.x, p.z); p.chute = (p.chute ?? 0) - dt;
    if (perto && l < 0.75 && b.y < 0.9 && p.chute <= 0) { p.chute = 0.7; const gx = golX - b.x, gz = -11 - b.z + r.entre(-7, 7), g = Math.hypot(gx, gz), f = r.chance(0.25) ? 13 : r.entre(5, 8); b.vx = (gx / g) * f; b.vz = (gz / g) * f; b.vy = r.entre(0.5, f * 0.35); eventos.emite('chute', { x: b.x, z: b.z }); }
  }
  _bola(dt, j) {
    const b = this.bola, d = dist2d(b.x, b.z, j.x, j.z);
    if (d < 0.75 && b.y < 1.2) { const f = Math.max(4, j.rapidez * 1.5); b.vx = ((b.x - j.x) / (d || 1)) * f; b.vz = ((b.z - j.z) / (d || 1)) * f; b.vy = f * 0.3; eventos.emite('chute', { x: b.x, z: b.z }); }
    b.x += b.vx * dt; b.z += b.vz * dt; b.vy -= 12 * dt; b.y += b.vy * dt;
    if (b.y < 0.36) { b.y = 0.36; b.vy = Math.abs(b.vy) > 1 ? -b.vy * 0.55 : 0; const k = Math.exp(-1.1 * dt); b.vx *= k; b.vz *= k; }
    // linha de fundo, lateral e gol
    if (b.x < 13.5 || b.x > 56.5) { if (Math.abs(b.z + 13) < 2.4 && b.y < 2.2) { eventos.emite('gol', { x: b.x, z: b.z }); Object.assign(b, { x: 35, z: -13, vx: 0, vz: 0, vy: 3 }); this.jogo.forEach((p) => { p.x = p.casa[0]; p.z = p.casa[1]; p.vel = 0; }); return; } b.vx *= -0.6; b.x = limita(b.x, 13.5, 56.5); }
    if (b.z < -31 || b.z > 5) { b.vz *= -0.6; b.z = limita(b.z, -31, 5); }
  }

  _cao(dt, t, j) {
    const c = this.cao, d = dist2d(c.x, c.z, j.x, j.z); c.amigo -= dt; c.espera -= dt;
    let ax, az, v = 0;
    if (c.amigo > 0 && d < 40) { ax = j.x; az = j.z; v = d > 2 ? Math.min(6.5, 1.5 + d * 0.7) : 0; }
    else { if (!c.alvo || dist2d(c.x, c.z, ...c.alvo) < 0.6) { if (c.espera > 0 && c.alvo) v = 0; else { c.alvo = [r.entre(-30, 20), r.entre(25.8, 27)]; c.espera = 5 + r() * 6; } } [ax, az] = c.alvo; if (dist2d(c.x, c.z, ax, az) >= 0.6) v = 1.3; }
    c.vel = amortece(c.vel, v, 5, dt);
    if (c.vel > 0.1) { const g = Math.atan2(ax - c.x, az - c.z); c.yaw = amorteceAng(c.yaw, g, 7, dt); c.x += Math.sin(c.yaw) * c.vel * dt; c.z += Math.cos(c.yaw) * c.vel * dt; }
    c.fase += c.vel * dt * 6; c.y = altura(c.x, c.z);
  }
  carinho() { this.cao.amigo = 60; }

  desenha(elenco, cam, t, falandoId) {
    const cx = cam.position.x, cz = cam.position.z, fx = Math.sin(cam.dirYaw), fz = Math.cos(cam.dirYaw);
    const ve = (x, z) => { const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz; return d2 < (CFG.distPessoas * (elenco.sombraLigada ? 1 : 0.6)) ** 2 && (d2 < 36 || dx * fx + dz * fz > 0); };
    const c = this.cao; if (ve(c.x, c.z)) { elenco.dono(c, c.x, c.z, Math.hypot(c.x - cx, c.z - cz)).mancha(c.x, c.y, c.z, 0.5, 0.9, c.yaw); elenco.cachorro(c.x, c.y, c.z, c.yaw, c.fase, c.vel, t); }
    const b = this.bola; if (ve(b.x, b.z)) { elenco.dono(b, b.x, b.z).mancha(b.x, 0.14, b.z, 0.4, 0.4); elenco.parte(1, elenco.emPe(b.x, b.y, b.z, 0), 0, 0, 0, 0.42, 0.42, 0.42, '#fbf6ea'); }
    // perto primeiro, com sombra; depois quem está longe, simplificado
    for (const longe of [false, true]) { if (longe) elenco.daquiPraLonge(); for (const p of this.gente) {
      if (!ve(p.x, p.z) || Math.hypot(p.x - cx, p.z - cz) > 34 !== longe) continue;
      const h = altura(p.x, p.z), tt = t + p.t0; elenco.dono(p, p.x, p.z, Math.hypot(p.x - cx, p.z - cz)).mancha(p.x, h, p.z, 0.62, 0.62);
      if (p.caido > 0) { const k = limita(p.caido / 0.5, 0, 1); elenco.pessoa(elenco.emPe(p.x, h + 0.16 * k, p.z, p.yaw, 1.5 * k), p.v, caido(tt)); continue; }
      const m = elenco.emPe(p.x, p.tipo === 'senta' ? h + 0.0 : p.y, p.z, p.yaw);
      const pose = p.id ? (p.id === falandoId ? falando(tt) : andando(0, 0, tt)) : p.tipo === 'vende' ? vendendo(tt) : p.tipo === 'senta' ? sentado(tt) : p.tipo === 'festa' ? (Math.sin(tt * 0.6) > 0.3 ? acenando(tt) : andando(0, 0, tt)) : andando(p.fase, p.vel, tt);
      elenco.pessoa(m, p.v, pose);
    } }
  }
}
