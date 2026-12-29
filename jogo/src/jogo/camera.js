// Câmera: solta atrás do ombro a pé (perto, média, longe) ou nos olhos dele; nas conversas enquadra. No veículo ela sente
// a velocidade: acelerou, fica para trás e abre a lente; freou, chega perto. Regra da casa: correndo a pé ela fica firme.
// Nada de balanço, nada de tranco em guia ou poste, nada de parede entre a lente e ele.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { limita, amortece, amorteceAng, mistura, difAng, valor } from '../nucleo/util.js';
import { altura, agua } from '../mundo/mapa/mapa.js';
import { solido, afasta, alcance } from '../mundo/mapa/colisao.js';
import { naCasa } from '../mundo/obra/vila/casa.js';
import { estado } from '../nucleo/estado.js';

const alvo = new THREE.Vector3();
const olho = new THREE.Vector3();
const mira = new THREE.Vector3();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const Ev = new THREE.Euler(0, 0, 0, 'YXZ');
const { sin, cos, min, max, hypot, abs, exp } = Math;
/** Distância de cada vista: a pé, bicicleta, moto e carro; ombro = quanto ele fica fora do centro. */
const VISTAS = [
  { nome: 'Câmera perto', pe: 1.95, bike: 2.7, moto: 3.0, carro: 4.4, ombro: 0.46 },
  { nome: 'Câmera média', pe: 3.0, bike: 3.6, moto: 4.0, carro: 5.6, ombro: 0.34 },
  { nome: 'Câmera longe', pe: 4.7, bike: 5.2, moto: 5.8, carro: 7.8, ombro: 0.28 },
  { nome: 'Primeira pessoa', pe: 3.0, bike: 3.6, moto: 4.0, carro: 5.6, ombro: 0.34 },
];
/** Segue um alvo que anda com atraso constante, dê no que der a duração do quadro (senão o atraso treme junto com ela). */
const segue = (x, antes, agora, k, dt) => {
  if (!dt) return x; // redesenhar o mesmo quadro (botão da pausa) não anda nem divide por zero
  const v = (agora - antes) / dt;
  return agora - v / k + (x - antes + v / k) * exp(-k * dt);
};
/** Quanto a câmera cede: ref = velocidade em que o efeito chega ao topo; tras = quanto ela afasta no talo; puxa = metros por m/s²; abre = graus da lente (abre1 em primeira pessoa). */
const PRESSA = {
  bike: { ref: 9, tras: 0.26, puxa: 0.115, abre: 13, abre1: 9 },
  moto: { ref: 24, tras: 0.3, puxa: 0.088, abre: 18, abre1: 14 },
  carro: { ref: 31, tras: 0.24, puxa: 0.1, abre: 16, abre1: 13 },
  barco: { ref: 19, tras: 0.22, puxa: 0.085, abre: 17, abre1: 13 },
};
/** Mola sem balanço: começa devagar e termina devagar. o[n] é o valor e o[nv] a velocidade. */
const mola = (o, n, nv, alvo, w, dt) => {
  const d = o[n] - alvo;
  const e = exp(-w * dt);
  const t = (o[nv] + w * d) * dt;
  o[n] = alvo + (d + t) * e;
  o[nv] = (o[nv] - w * t) * e;
};

export class Camera {
  constructor() {
    this.c = new THREE.PerspectiveCamera(CFG.camera.fov3, 1, 0.08, 1100);
    this.modo = 'terceira';
    Object.assign(this, {
      yaw: 0,
      pitch: 0.16,
      dist: 3.7,
      livre: 9,
      desvio: 0,
      desvioP: 0,
      tremor: 0,
      cena: null,
      fov: 58,
      ombro: 0,
      rol: 0,
      dentro: false,
      dJogador: 4,
      t: 0,
      alturaVis: null,
      alturaV: 0,
      distV: 0,
      foto: null,
      vista: 1,
      px: null,
      pz: 0,
      ax: 0,
      az: 0,
      resto: 0,
      restoP: 0,
      curva: 0,
      preso: false,
      gy: 0,
      yAntes: null,
      fx: 0,
      fz: 0,
      coice: 0,
      corre: 0,
      correV: 0,
      recuo: 0,
      recuoV: 0,
    });
    this.mira = new THREE.Vector3();
  }
  get position() {
    return this.c.position;
  }
  /** Botão da câmera: perto, média, longe, primeira pessoa. */
  alterna(n = (this.vista + 1) % 4) {
    this.vista = n;
    this.modo = n === 3 ? 'primeira' : 'terceira';
    this.desvio = this.desvioP = 0;
    estado.opcoes.vista = n;
    return VISTAS[n].nome;
  }
  treme(f) {
    this.tremor = min(0.5, this.tremor + f);
  }
  /** Coloca a câmera atrás de alguém na hora, sem viagem. */
  corta(yaw, pitch = 0.16) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.desvio = this.desvioP = 0;
    this.alturaVis = this.px = this.yAntes = null;
    this.preso = true;
    this.dist = min(2, VISTAS[this.vista].pe);
    this.distV = this.alturaV = this.resto = this.restoP = this.curva = 0;
  }

  /** Conversa: câmera por cima do ombro, com o rosto de quem fala em destaque. */
  enquadra(j, n, baixo = 0) {
    const dx = n.x - j.x;
    const dz = n.z - j.z;
    const d = hypot(dx, dz) || 1;
    const ux = dx / d;
    const uz = dz / d;
    let melhor = null;
    for (const s of [1, -1])
      for (const lado of [0.72, 0.5])
        for (const tras of [0.75, 0.35, 0]) {
          const b = max(tras, 1.55 - d);
          const x = j.x - ux * b + uz * s * lado;
          const z = j.z - uz * b - ux * s * lado;
          const y = max(altura(x, z), n.y ?? 0) + 1.56 - baixo;
          let ok = 0;
          for (let k = 1; k <= 30; k++) if (!solido(mistura(n.x, x, k / 30), y - 0.1, mistura(n.z, z, k / 30))) ok++;
          const nota = ok / 5 + b * 0.4 + lado;
          if (!melhor || nota > melhor.nota) melhor = { nota, s, pos: new THREE.Vector3(x, y, z) };
        }
    this.cena = {
      pos: melhor.pos,
      alvo: new THREE.Vector3(n.x - uz * melhor.s * 0.1, (n.y ?? 0) + 1.36 - baixo, n.z + ux * melhor.s * 0.1),
      fov: 34,
      nova: true,
    };
  }
  /** Câmera parada em algum canto. */
  planta(pos, alvoP, fov = 45, anda = null) {
    this.cena = { pos: new THREE.Vector3(...pos), alvo: new THREE.Vector3(...alvoP), fov, nova: true, anda };
  }
  /**
   * Estúdio de loja: olha um corpo de frente e empurra a imagem para o pedaço da tela que a folha não cobre, sem mexer a câmera do lugar (assim ela nunca entra na parede nem no chão).
   * centro(): ponto olhado [x, y, z] | alto, largo: metros que precisam caber | folha: elemento que cobre a tela. Devolve { yaw, sobe, perto }, que o dono gira com o dedo.
   */
  estudio({ centro, alto = 1.95, largo = 1.1, yaw = 0, sobe = 0.12, fov = 40, longe = 99, folha = null }) {
    const E = { yaw, sobe, perto: 1, limpa: 3 };
    const livre = { w: 0, h: 0, x1: 1, y1: 1 };
    this.planta([0, 2, 0], [0, 2, 1], fov, (c, pos, mira, tc) => {
      const w = innerWidth;
      const h = innerHeight;
      if (w !== livre.w || h !== livre.h) {
        const r = folha?.getBoundingClientRect();
        const lado = r && r.left > w * 0.25;
        Object.assign(livre, { w, h, x1: lado ? r.left / w : 1, y1: r && !lado ? r.top / h : 1 });
      }
      const asp = w / h;
      const t = Math.tan((fov * Math.PI) / 360) / (asp < 1 ? Math.sqrt(asp) : 1);
      const quer =
        min(longe, max(valor(alto) / (1.86 * t * livre.y1), valor(largo) / (1.9 * t * asp * livre.x1))) * E.perto;
      const d = (E.d = E.d === undefined ? quer : quer + (E.d - quer) * exp(-7 * max(0, tc - E.t)));
      const [x, y, z] = centro();
      E.t = tc; // troca de moto para carro: a câmera recua macio
      E.limpa = d;
      pos.set(x + sin(E.yaw) * d, y + E.sobe * d, z + cos(E.yaw) * d);
      mira.set(x, y, z);
      this.c.setViewOffset(w, h, (w * (1 - livre.x1)) / 2, (h * (1 - livre.y1)) / 2, w, h);
    });
    this.cena.limpa = E;
    return E;
  }
  solta(j) {
    if (this.cena) {
      this.cena = null;
      if (this.c.view?.enabled) this.c.clearViewOffset();
      this.corta(j.yaw);
    }
  }

  atualiza(dt, j, ent, aspecto) {
    const cam = this.c;
    const v = j.veiculo;
    const sens = 0.0052 * estado.opcoes.sensibilidade;
    const C = CFG.camera;
    this.t += dt;
    this.dentro = !v && naCasa(j.x, j.z);
    if (this.cena) {
      const c = this.cena;
      if (c.nova) {
        cam.position.copy(c.pos);
        this.mira.copy(c.alvo);
        this.fov = c.fov;
        c.nova = false;
        c.t = 0;
      }
      c.t += dt;
      if (c.anda) c.anda(c, cam.position, this.mira, c.t);
      cam.position.y += sin(this.t * 0.9) * 0.0005;
      cam.lookAt(this.mira);
      this._lente(dt, c.fov, aspecto);
      this.dJogador = cam.position.distanceTo(P.set(j.x, j.y + 1.2, j.z));
      return;
    }
    const mexeu = abs(ent.olharX) + abs(ent.olharY) > 0;
    const L = VISTAS[this.vista];
    this.livre = mexeu ? 0 : this.livre + dt;
    const primeira = this.modo === 'primeira';
    const vel = j.rapidez;
    if (v) {
      const q = PRESSA[v.bike ? 'bike' : v.tipo];
      mola(this, 'corre', 'correV', min(1.1, vel / q.ref), 3.4, dt);
      mola(
        this,
        'recuo',
        'recuoV',
        v.noAr ? this.recuo * 0.5 : limita((v.ax ?? 0) * q.puxa, -0.72, 0.85),
        v.ax < -2 ? 7.5 : 4.6,
        dt,
      );
      if (v !== this.noV) this.desvio = this.desvioP = 0; // subiu agora: olha para a frente
      const vira = primeira && v.tipo === 'carro' ? 1.9 : 2.7; // no banco o pescoço não dá a volta
      this.desvio = limita(this.desvio - ent.olharX * sens, -vira, vira);
      this.desvioP = limita(this.desvioP + ent.olharY * sens, -0.55, 0.9);
      if (this.livre > (vel > 1 ? 1.1 : primeira ? 3 : 99)) {
        this.desvio = amortece(this.desvio, 0, 2.6, dt);
        this.desvioP = amortece(this.desvioP, 0, 2.6, dt);
      }
      // olha para onde o carro está indo, não só para onde o bico aponta: na derrapagem dá para ver a saída da curva
      const vai = vel > 4 && v.v > 0 ? limita(Math.atan2(v.lat, v.v), -0.6, 0.6) * 0.55 : 0;
      this.yaw = primeira
        ? v.yaw + this.desvio
        : amorteceAng(this.yaw, v.yaw + vai + this.desvio, mexeu ? 15 : 3.1 + min(3.4, vel * 0.16), dt);
      this.pitch = amortece(this.pitch, 0.115 + this.desvioP, 6, dt);
    } else {
      this.corre = this.correV = this.recuo = this.recuoV = 0;
      // o dedo treme, a câmera não: o arrasto entra em uns 3 quadros
      this.resto += ent.olharX * sens;
      this.restoP += ent.olharY * sens;
      const q = 1 - exp(-32 * dt);
      const gx = this.resto * q;
      const gy = this.restoP * q;
      this.resto -= gx;
      this.restoP -= gy;
      this.yaw -= gx;
      this.pitch = limita(this.pitch + gy, primeira ? -1.25 : -0.62, 1.2);
      // joga com um polegar só: correndo de lado, a câmera vai se ajeitando atrás
      const ex = abs(ent.x) < 0.16 ? 0 : (abs(ent.x) - 0.16) * Math.sign(ent.x) * 1.19;
      this.curva = amortece(
        this.curva,
        !primeira && this.livre > 0.8 && j.vel > 1 && ent.y > -0.35 ? ex * -1.6 * min(1, j.vel / 3.5) : 0,
        5,
        dt,
      );
      this.yaw += this.curva * dt;
      if (!primeira && this.livre > 2.5 && j.vel > 1) this.pitch = amortece(this.pitch, 0.16, 1.2, dt);
    }
    this.noV = v;
    // na água a lente não pode ir abaixo da superfície: olhando para cima, quem nada saía por baixo da tela
    if (j.nadando && !primeira && this.pitch < 0.14) this.pitch = amortece(this.pitch, 0.14, 5, dt);
    const s = sin(this.yaw);
    const c = cos(this.yaw);
    if (primeira && j.caidoPor <= 0 && !j.acao) return this._primeira(dt, j, v, vel, s, c, aspecto);

    const moto = v?.tipo === 'moto';
    const o = j.onde;
    const alt = v
      ? (v.barco ? (v.jet ? 1.3 : 2.05) : moto ? 1.2 : 1.3 + (v.p.raio - 0.8) * 1.2) - this.corre * 0.1
      : this.dentro
        ? 1.5
        : j.nadando
          ? 1.6
          : 1.46;
    const pr = v && PRESSA[v.bike ? 'bike' : v.tipo];
    let dist = v
      ? (v.bike ? L.bike : moto ? L.moto : v.jet ? L.moto + 1 : L.carro + (v.p.comprimento - 1.2) * 2.2) *
        (1 + pr.tras * this.corre + this.recuo * 0.25)
      : this.dentro
        ? min(L.pe, C.distDentro)
        : L.pe;
    if (!v) dist *= 1 - 0.42 * limita((-this.pitch - 0.05) / 0.55, 0, 1); // olhando para cima ela desce e chega perto
    // corpo sobe degrau e guia de uma vez; a câmera sobe em curva
    const yv = v ? v.y : j.y;
    if (this.alturaVis === null || abs(this.alturaVis - yv) > 2.2) {
      this.alturaVis = yv;
      this.alturaV = 0;
    } else mola(this, 'alturaVis', 'alturaV', yv, v ? (v.barco ? 5 : 13) : j.noAr ? 15 : 8.5, dt);
    if (this.px === null || hypot(o.x - this.ax, o.z - this.az) > 2.5) {
      this.px = o.x;
      this.pz = o.z;
    } else {
      const k = v ? 40 : 12;
      this.px = segue(this.px, this.ax, o.x, k, dt);
      this.pz = segue(this.pz, this.az, o.z, k, dt);
    }
    this.ax = o.x;
    this.az = o.z;
    // em beco o ombro encolhe: a lente nunca encosta na parede
    let om = v ? 0 : this.dentro ? 0.24 : L.ombro;
    if (om)
      for (let d = 0.1; d <= L.ombro + 0.24; d += 0.06)
        if (solido(this.px - c * d, this.alturaVis + alt, this.pz + s * d)) {
          om = max(0, min(om, d - 0.26));
          break;
        }
    this.ombro = amortece(this.ombro, om, om < this.ombro ? 14 : 4, dt);
    alvo.set(this.px - c * this.ombro, this.alturaVis + alt, this.pz + s * this.ombro);
    if (!v) afasta(alvo, 0.2);
    const p = this.pitch + (v ? (v.pitchChao ?? 0) * 0.55 : 0);
    const cp = cos(p);
    const sp = sin(p);
    // parede empurra a câmera; poste, fio e galho passam na frente sem ela dar pulo. Olha também onde ela vai estar daqui a pouco:
    // na esquina do beco ela chega perto antes de a parede entrar na frente, e não depois
    const corte = this.yAntes === null;
    if (corte) this.gy = 0;
    else if (dt) this.gy = amortece(this.gy, limita(difAng(this.yAntes, this.yaw) / dt, -4, 4), 14, dt);
    this.yAntes = this.yaw;
    const vx = v ? v.vx : j.mx;
    const vz = v ? v.vz : j.mz;
    const ate = (h) => {
      const y = this.yaw + this.gy * h;
      return alcance(alvo.x + vx * h, alvo.y, alvo.z + vz * h, -sin(y) * cp, sp, -cos(y) * cp, dist, 0.2);
    };
    const q0 = max(0.35, ate(0));
    let q = q0;
    if (vel > 0.5 || abs(this.gy) > 0.3) q = max(0.35, min(q0, ate(0.13) + 0.1, ate(0.28) + 0.4));
    if (corte) {
      this.dist = min(this.dist, q0);
      this.distV = 0;
    } // acabou de aparecer aqui: já nasce do lado certo da parede
    if (q < this.dist - 0.001) {
      if (q < dist - 0.05) this.preso = true;
      mola(this, 'dist', 'distV', q, this.preso ? 15 : 10, dt);
      if (this.dist > q0) {
        this.dist = amortece(this.dist, q0, 30, dt);
        this.distV = min(0, this.distV);
      }
    } else {
      if (abs(q - this.dist) < 0.06) this.preso = false;
      mola(this, 'dist', 'distV', q, this.preso ? 3.6 : 11, dt);
    }
    cam.position.set(alvo.x - s * cp * this.dist, alvo.y + sp * this.dist, alvo.z - c * cp * this.dist);
    P.copy(cam.position);
    afasta(cam.position, 0.19);
    this.fx = amortece(this.fx, cam.position.x - P.x, 20, dt);
    this.fz = amortece(this.fz, cam.position.z - P.z, 20, dt);
    cam.position.x = P.x + this.fx;
    cam.position.z = P.z + this.fz;
    const chao = altura(cam.position.x, cam.position.z);
    const mar = agua(cam.position.x, cam.position.z);
    const piso = chao + max(0.28, mar > 0.15 ? mar + 0.3 : 0);
    if (cam.position.y < piso) cam.position.y = piso;
    mira.set(alvo.x + s * 4, alvo.y - (sp * 4) / max(0.3, cp) + (v ? 0.32 : 0.1), alvo.z + c * 4);
    cam.lookAt(mira);
    this.rol = amortece(
      this.rol,
      v ? (moto ? -v.roll * 0.17 : v.barco ? -v.roll * 0.12 : limita(-v.ay * 0.0016, -0.02, 0.02)) : 0,
      4,
      dt,
    );
    cam.rotateZ(this.rol);
    this.dJogador = this.dist;
    if (v && vel > 16) this.treme(min(0.01, (vel - 16) * 0.0004));
    this._treme(dt);
    this._lente(
      dt,
      (this.dentro ? 66 : C.fov3) +
        (v ? pr.abre * this.corre * min(1, 0.55 + this.corre * 0.5) + this.recuo * 4.5 : limita((vel - 4) * 1.1, 0, 3)),
      aspecto,
    );
  }

  _primeira(dt, j, v, vel, s, c, aspecto) {
    const cam = this.c;
    const pr = v && PRESSA[v.bike ? 'bike' : v.tipo];
    const rec = v ? this.recuo : 0;
    let pit = this.pitch;
    let rol = 0;
    this.dJogador = 0.5;
    if (v) {
      const moto = v.tipo === 'moto';
      const m = v.M;
      if (moto) {
        const g = v.grau;
        olho.set(0, v.bike ? 1.56 : 1.53, (m.piloto.z ?? -0.4) + (v.bike ? 0.1 : -0.06) - g * 0.1);
      } else olho.set(v.p.volanteX ?? 0.36, m.olhoY ?? 1.14, m.olhoZ ?? -0.12);
      if (v.barco) {
        const b = j.banco;
        if (b) olho.set(b.x, b.y + 1.62, b.z + 0.06);
        else olho.set(...m.olho);
      }
      olho.z -= rec * (moto ? 0.12 : 0.07);
      olho.y -= Math.max(0, -rec) * 0.03; // acelerou, a cabeça fica para trás; freou, vai para a frente
      olho.applyMatrix4(v.raiz);
      if (moto) {
        // deitado na curva a cabeça sai do lugar: em beco ela não passa da parede
        const hx = olho.x - v.x;
        const hz = olho.z - v.z;
        const h = hypot(hx, hz);
        if (h > 0.02) {
          const q = alcance(v.x, olho.y, v.z, hx / h, 0, hz / h, h, 0.14);
          if (q < h) {
            olho.x = v.x + (hx / h) * q;
            olho.z = v.z + (hz / h) * q;
          }
        }
        afasta(olho, 0.13);
      }
      v.raiz.decompose(P, Q, S);
      Ev.setFromQuaternion(Q);
      pit =
        this.desvioP +
        (moto ? 0.34 : v.jet ? 0.22 : v.barco ? 0.05 : 0.13) +
        Ev.x * (moto ? 0.72 : v.barco ? 0.55 : 0.95) -
        rec * 0.05;
      rol = Ev.z * (moto || v.barco ? 0.48 : 0.9);
    } else {
      if (this.alturaVis === null || abs(this.alturaVis - j.y) > 2.2) {
        this.alturaVis = j.y;
        this.alturaV = 0;
      } else mola(this, 'alturaVis', 'alturaV', j.y, j.noAr ? 18 : 10, dt);
      const b = min(1, j.vel / 3);
      olho.set(
        j.x + s * 0.1,
        this.alturaVis + (j.nadando ? 1.56 : 1.62) - j.ag * 0.22 + cos(j.fase * 2) * 0.007 * b,
        j.z + c * 0.1,
      );
    }
    cam.position.copy(olho);
    cam.rotation.set(-pit, this.yaw + Math.PI, -rol, 'YXZ');
    if (v && vel > 14) this.treme(min(0.012, (vel - 14) * 0.0005));
    this._treme(dt);
    this._lente(dt, CFG.camera.fov1 + (v ? pr.abre1 * this.corre + rec * 3 : 0), aspecto);
  }

  _treme(dt) {
    if (this.tremor <= 0.002) return;
    const k = this.tremor;
    this.tremor = amortece(k, 0, 7, dt);
    const t = this.t * 38;
    this.c.position.x += (sin(t) + sin(t * 1.7)) * k * 0.09;
    this.c.position.y += (sin(t * 1.31) + sin(t * 2.3)) * k * 0.1;
  }
  _lente(dt, fov, aspecto) {
    // em pé, o celular é estreito: abre a lente para não perder os lados
    if (aspecto < 1)
      fov = min(88, (2 * Math.atan(Math.tan((fov * 0.5 * Math.PI) / 180) / Math.sqrt(aspecto)) * 180) / Math.PI);
    this.fov = amortece(this.fov, fov, 4, dt);
    if (abs(this.c.fov - this.fov) > 0.02 || this.c.aspect !== aspecto) {
      this.c.fov = this.fov;
      this.c.aspect = aspecto;
      this.c.updateProjectionMatrix();
    }
  }
}
