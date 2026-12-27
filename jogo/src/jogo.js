// Amarra os sistemas. passo(dt) é só lógica (dá para testar sem desenhar); desenha() é só tela.
import * as THREE from 'three';
import { CFG } from './config.js';
import { eventos } from './nucleo/eventos.js';
import { estado, salva, apagaProgresso } from './nucleo/estado.js';
import { entrada } from './nucleo/entrada.js';
import { som } from './nucleo/som.js';
import { dist2d, limita, reais } from './nucleo/util.js';
import { constroiBairro } from './mundo/bairro.js';
import { criaLataria, sombras } from './mundo/luz.js';
import { cenarioLeve } from './mundo/texturas.js';
import { criaAmbiente } from './mundo/ambiente.js';
import { Soltos } from './mundo/soltos.js';
import { rota, Setas, Marco } from './mundo/gps.js';
import { livre, caixas } from './mundo/colisao.js';
import { altura, LOMBADAS, GRAFO } from './mundo/mapa.js';
import { Elenco } from './atores/elenco.js';
import { Veiculo } from './atores/veiculo.js';
import { Jogador } from './atores/jogador.js';
import { Transito } from './atores/transito.js';
import { Pedestres } from './atores/pedestres.js';
import { PERSONAGENS } from './atores/personagens.js';
import { Camera } from './camera.js';
import { Missoes } from './missoes/motor.js';
import { HONESTA, ABERTURA, CONTA_DE_LUZ } from './missoes/honesta.js';
import { Minimapa } from './ui/minimapa.js';
import { Hud, Dialogo, cartao, $, mostra } from './ui/hud.js';

const olhar = new THREE.Vector3();

export class Jogo {
  constructor(tela) {
    this.tela = tela; this.t = 0; this.estadoJogo = 'capa'; this.quadros = 0;
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = true;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 0.92;
    this.dpr = Math.min(devicePixelRatio || 1, CFG.video.dprMax); this.lentos = 0; this.rapidos = 0; this.media = 16;

    this.cena = new THREE.Scene();
    const lataria = criaLataria(this.r);
    constroiBairro(this.cena, { lataria });
    this.ambiente = criaAmbiente(this.cena, CFG.video);
    this.elenco = new Elenco(this.cena);
    this.veiculos = [
      new Veiculo(this.cena, lataria, { id: 'baguete', nome: 'Baguete', tipo: 'moto', x: 29.5, z: 26.2, yaw: -Math.PI / 2, pintura: '#d8433b', bau: '#e9a21f' }),
      new Veiculo(this.cena, lataria, { id: 'caramujo', nome: 'Caramujo', tipo: 'carro', x: -17, z: 17, yaw: -Math.PI / 2, pintura: '#4aa3a0', modelo: 'hatch' }),
      new Veiculo(this.cena, lataria, { id: 'mare', nome: 'moto da praia', tipo: 'moto', x: 36, z: 101, yaw: -Math.PI / 2, pintura: '#2f86c4' }),
      new Veiculo(this.cena, lataria, { id: 'jatoba', nome: 'picape do Neco', tipo: 'carro', x: 47, z: 17, yaw: -Math.PI / 2, pintura: '#c98d2f', modelo: 'picape' }),
    ];
    this.jogador = new Jogador(-23.6, 26.2, Math.PI / 2);
    this.transito = new Transito(this.cena, lataria);
    this.pedestres = new Pedestres();
    this.soltos = new Soltos(this.cena);
    this.setas = new Setas(this.cena); this.marco = new Marco(this.cena);
    this.camera = new Camera(); this.camera.yaw = Math.PI / 2;
    this.mapa = new Minimapa($('mapa'));
    this.hud = new Hud(); this.dialogo = new Dialogo(this.hud);
    this.missoes = new Missoes(this, HONESTA);
    this.caixas = caixas; this.alt = altura; this.grafo = GRAFO; // para os testes
    this.contexto = null; this.rota = null; this.tRota = 0; this.lombadas = LOMBADAS;
    this.leve = false; this.ajustaGrafico();
    this._ouve();
    this.redimensiona();
  }

  // ---------------------------------------------------------------- consultas usadas pelas missões
  veiculo(id) { return this.veiculos.find((v) => v.id === id); }
  pessoa(id) { return this.pedestres.nomeados[id]; }
  cliente(d) {
    const n = this.pedestres.nomeados; let c = n.cliente;
    if (!c) { const base = this.pedestres.gente.find((p) => p.tipo === 'anda'); c = n.cliente = { ...base, tipo: 'fixo', id: 'cliente', rota: null, v: { ...base.v } }; this.pedestres.gente.push(c); }
    // o pedido chega na porta: a pessoa espera entre o ponto e a parede
    Object.assign(c, { x: d.x, z: d.z, y: altura(d.x, d.z), nome: d.nome, yaw: 0, yaw0: 0, vel: 0 }); this.hud.nomeCliente = d.nome;
  }
  reposiciona(p) {
    this.jogador.veiculo?.primeiraPessoa(false); this.jogador.poe(p.x, p.z, p.yaw); this.veiculo('baguete').leva();
    this.camera.yaw = p.yaw; this.camera.desvio = 0;
  }

  // ---------------------------------------------------------------- reações
  _ouve() {
    const longe = (e) => dist2d(e.x, e.z, this.jogador.x, this.jogador.z), hud = this.hud;
    eventos.em('solavanco', (e) => { if (e.veiculo !== this.jogador.veiculo) return; som.tranco(e.forca); if (e.forca > 0.3) this.camera.treme(limita(e.forca * 0.12, 0, 0.3)); });
    eventos.em('batida', (e) => { if (e.veiculo !== this.jogador.veiculo) return; som.batida(e.forca); this.camera.treme(limita(e.forca * 0.035, 0, 0.4)); });
    eventos.em('tombo', (e) => { if (e.veiculo === this.jogador.veiculo) { som.batida(6); this.camera.treme(0.35); this.jogador.cai(e.veiculo); hud.aviso(['Eita! Levanta e sacode a poeira.', 'Foi pro chão! Capacete salvou.', 'Ralou o joelho, mas a moto liga.'][this.quadros % 3], 2.2); } });
    eventos.em('grito', (e) => { if (e.forca || longe(e.quem) < 16) hud.balao(e.quem, e.texto, e.alt); });
    eventos.em('buzinaram', (e) => { som.buzina(false); hud.balao(e.quem, ['Anda, ô!', 'Vai morar aí?', 'Tem gente trabalhando!'][this.quadros % 3], 2.2); });
    eventos.em('chute', (e) => { if (longe(e) < 28) som.chute(); });
    eventos.em('gol', (e) => { if (longe(e) < 60) { const p = this.pedestres.jogo[this.quadros % 8]; hud.balao(p, 'GOOOL!', 2.2); } });
    eventos.em('dinheiro', (e) => { if (e.valor > 0) som.moeda(); });
    eventos.em('missao', (e) => { if (e.tipo === 'falha') som.falha(); });
    eventos.em('guincho', (e) => hud.aviso(`O guincho levou: ${e.veiculo.nome}. Está no ponto de sempre.`, 3));
    let tFiscal = 0;
    eventos.em('grau', (e) => { if (e.segundos > 0.6 && this.t - tFiscal > 1) { tFiscal = this.t; eventos.emite('infracao', { tipo: 'grau', x: e.veiculo.x, z: e.veiculo.z }); } });
    eventos.em('fimgrau', (e) => {
      if (e.caiu || e.segundos < 1.5) return;
      const s = e.segundos.toFixed(1).replace('.', ',');
      if (e.segundos > estado.recordes.grau) { estado.recordes.grau = e.segundos; salva(); hud.aviso(`Novo recorde no grau: ${s} s`, 2.4); } else hud.aviso(`Grau de ${s} s`, 1.4);
    });
  }

  conversa(com, falas, aoFim) {
    const n = this.pessoa(com), j = this.jogador;
    if (!j.veiculo) j.yaw = Math.atan2(n.x - j.x, n.z - j.z);
    j.vel = 0; if (j.veiculo) j.veiculo.v = 0;
    this.camera.enquadra(j, n); entrada.bloqueada = true;
    this.dialogo.abre(falas, () => { this.camera.solta(j); entrada.bloqueada = false; aoFim?.(); });
  }
  cartao(op) { entrada.bloqueada = true; this.cartaoAberto = true; cartao(op, () => { entrada.bloqueada = false; this.cartaoAberto = false; }); }

  // ---------------------------------------------------------------- começo, pausa
  comeca() {
    this.estadoJogo = 'jogo'; mostra($('capa'), false); mostra($('hud'), true);
    entrada.solta(); this.camera.yaw = this.jogador.yaw; this.camera.pitch = 0.2;
    if (!estado.missoes['bolo-da-lurdes'] && !estado.marcas.abertura) { estado.marcas.abertura = true; this.conversa('mae', ABERTURA, () => { this.jogador.yaw = this.camera.yaw = Math.PI / 2; }); }
  }
  pausa(sim = this.estadoJogo === 'jogo') {
    if (this.estadoJogo === 'capa' || this.cartaoAberto) return;
    this.estadoJogo = sim ? 'pausa' : 'jogo'; mostra($('pausa'), sim); som.suspende(sim); entrada.solta();
  }
  trazMoto() {
    const j = this.jogador; if (j.veiculo) return;
    const m = this.veiculo('baguete');
    for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.8], [0, -1.8], [2.6, 2], [-2.6, -2]]) if (livre(j.x + a, j.z + b, 0.8, j.y) && Math.abs(altura(j.x + a, j.z + b) - j.y) < 0.6) { m.leva(j.x + a, j.z + b, j.yaw); return true; }
    m.leva(); return false;
  }
  zera() { apagaProgresso(); location.reload(); }

  // ---------------------------------------------------------------- lógica
  _contexto() {
    const j = this.jogador; if (this.dialogo.aberto || this.cartaoAberto || j.caidoPor > 0) return null;
    const m = this.missoes.acao(); if (m) return m;
    if (j.veiculo) return j.veiculo.rapidez < 3 ? { rotulo: 'DESCER', faz: () => j.desmonta() } : null;
    let melhor = null; const tenta = (d, r, o) => { if (d < r && (!melhor || d < melhor.d)) melhor = { d, ...o }; };
    for (const v of this.veiculos) tenta(dist2d(j.x, j.z, v.x, v.z) - (v.tipo === 'carro' ? 0.8 : 0), 2.5, { rotulo: (v.tipo === 'moto' ? 'SUBIR NA ' : v.id === 'jatoba' ? 'ENTRAR NA ' : 'ENTRAR NO ') + v.nome.toUpperCase(), faz: () => { j.monta(v); this.camera.desvio = 0; } });
    for (const [id, p] of Object.entries(this.pedestres.nomeados)) {
      if (id === 'cliente') continue;
      const oferta = this.missoes.ofertaDe(id);
      tenta(dist2d(j.x, j.z, p.x, p.z), 2.6, { rotulo: 'FALAR COM ' + p.nome.toUpperCase(), faz: () => (oferta ? this.missoes.inicia(oferta) : this.conversa(id, [{ quem: id, texto: this._papo(id) }])) });
    }
    const c = this.pedestres.cao; tenta(dist2d(j.x, j.z, c.x, c.z), 1.5, { rotulo: 'FAZER CARINHO', faz: () => { this.pedestres.carinho(); som.latido(); this.hud.balao(c, 'Au!', 1.1); } });
    return melhor;
  }
  _papo(id) {
    if (id === 'mae' && estado.missoes['bolo-da-lurdes'] && !estado.missoes['conta-de-luz']) return `Falta ${reais(Math.max(0, CONTA_DE_LUZ - estado.dinheiro))} pra conta de luz, filho. Mas vai com calma.`;
    if (id === 'zeca' && estado.marcas.zeca === 'talvez') return 'Tô ajeitando aquele corre. Quando for a hora, eu te chamo.';
    if (id === 'zeca' && estado.marcas.zeca === 'recusou') return 'Relaxa, não vou insistir. Cada um sabe da sua ladeira.';
    const l = PERSONAGENS[id].solta; this._volta = (this._volta ?? -1) + 1; return l[this._volta % l.length];
  }

  passo(dt) {
    this.t += dt; const j = this.jogador;
    entrada.atualiza();
    if (entrada.pulso('camera')) { j.veiculo?.primeiraPessoa(false); const m = this.camera.alterna(); this.hud.aviso(m === 'primeira' ? 'Primeira pessoa' : 'Terceira pessoa', 1); }
    if (this.dialogo.aberto && (entrada.pulso('interagir') || entrada.pulso('espaco'))) this.dialogo.avanca();
    this.dialogo.atualiza(dt);
    if (entrada.pulso('buzina') && j.veiculo && !entrada.bloqueada) som.buzina(j.veiculo.tipo === 'moto');

    // passos curtos: a física é a mesma a 30 ou a 120 quadros por segundo
    const n = Math.max(1, Math.ceil(dt / (1 / 60) - 0.05)), h = dt / n;
    for (let k = 0; k < n; k++) {
      j.atualiza(h, entrada, this.camera);
      for (const v of this.veiculos) if (v !== j.veiculo && (v.rapidez > 0 || v.tombada || v.noAr || Math.abs(v.roll) > 0.01)) v.atualiza(h);
    }
    this.transito.atualiza(dt, this.t, j, this.veiculos);
    this.pedestres.atualiza(dt, this.t, j, this.veiculos);
    this.soltos.atualiza(dt, [j.onde]);
    this.missoes.atualiza(dt);

    this.contexto = entrada.bloqueada ? null : this._contexto();
    if (this.contexto && entrada.pulso('interagir')) { const c = this.contexto; this.contexto = null; c.faz(); }

    // GPS
    this.alvo = this.dialogo.aberto ? this.alvo : this.missoes.alvo(); this.tRota -= dt;
    if (this.tRota <= 0) { this.tRota = 0.5; const a = this.alvo; this.rota = a && this.missoes.etapa && dist2d(a.x, a.z, j.x, j.z) > 14 ? rota(j.x, j.z, a.x, a.z).pontos : null; }
    if (!this.missoes.atual && !this.dialogo.aberto) { const s = this.missoes.sugestao(); this.hud.objetivo(s ? s.convite : null, s ? 'Vila Maracujá' : ''); }
  }

  // ---------------------------------------------------------------- tela
  /** auto começa bonito e só cai para leve se o aparelho não aguentar nem com a nitidez no chão. */
  ajustaGrafico(leve = estado.opcoes.grafico === 'leve') {
    if (this.leve !== leve) cenarioLeve(leve);
    this.leve = leve; sombras.ligadas = !leve; this.elenco.sombraLigada = !leve;
  }
  redimensiona() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h;
    this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false);
  }
  /** Baixa ou sobe a nitidez conforme o aparelho aguenta. */
  _ritmo(ms) {
    if (ms > 250) return; // voltou de outra aba
    this.media += (ms - this.media) * 0.05;
    if (++this.quadros % 45) return;
    const V = CFG.video;
    if (this.media > V.alvoMs * 1.25 && this.dpr > V.dprMin) { this.dpr = Math.max(V.dprMin, this.dpr - 0.2); this.redimensiona(); this.folga = 0; }
    else if (this.media > V.alvoMs * 1.6 && !this.leve && estado.opcoes.grafico === 'auto') { this.ajustaGrafico(true); this.media = V.alvoMs; }
    else if (this.media < V.alvoMs * 0.88 && this.dpr < Math.min(devicePixelRatio || 1, V.dprMax)) { if ((this.folga = (this.folga ?? 0) + 1) > 8) { this.folga = 0; this.dpr = Math.min(V.dprMax, devicePixelRatio || 1, this.dpr + 0.1); this.redimensiona(); } }
  }

  voo() { // câmera passeando atrás da capa
    const a = this.t * 0.045 + 0.5, c = this.camera.c, x = Math.sin(a) * 74, z = 34 + Math.cos(a) * 66;
    c.position.set(x, 21 + Math.sin(a * 1.7) * 6, z); c.lookAt(-x * 0.2, 7, -70); this.camera._lente(1, 55, this.w / this.h);
  }

  desenha(dt) {
    const cam = this.camera, j = this.jogador;
    if (this.estadoJogo === 'capa') this.voo(); else cam.atualiza(dt, j, entrada, this.w / this.h);
    cam.c.updateMatrixWorld(); cam.c.getWorldDirection(olhar); cam.dirYaw = Math.atan2(olhar.x, olhar.z);
    const v = j.veiculo; v?.primeiraPessoa(cam.modo === 'primeira' && !cam.cena);

    this.elenco.comeca();
    if (this.estadoJogo !== 'capa' || dist2d(j.x, j.z, cam.position.x, cam.position.z) < 80) j.desenha(this.elenco, cam);
    for (const q of this.veiculos) { const d = dist2d(q.x, q.z, cam.position.x, cam.position.z); q.raiz.visible = d < 170; q.manchas(this.elenco, d); }
    this.transito.desenha(this.elenco, cam);
    this.pedestres.desenha(this.elenco, cam, this.t, this.dialogo.falante);
    this.elenco.termina();
    this.ambiente.atualiza(this.t, cam);

    if (this.estadoJogo !== 'capa') {
      $('hud').classList.toggle('conversa', this.dialogo.aberto);
      const a = this.alvo, viv = !this.dialogo.aberto;
      this.marco.poe(viv ? a : null, a?.raio); this.marco.atualiza(this.t, cam); this.setas.atualiza(viv ? this.rota : null, this.t);
      this.hud.modo({ veiculo: viv && !this.cartaoAberto ? v : null, contexto: this.contexto }); this.hud.grau(viv ? v : null); this.hud.corrida(this.missoes.dados, this.missoes.etapa);
      this.hud.atualiza(dt, cam.c, this.w, this.h);
      if ((this.nMapa = (this.nMapa ?? 0) + 1) % 2 === 0) this.mapa.desenha(j, cam.cena ? j.yaw : cam.yaw, a, this.rota);
      const p = this.transito.viatura;
      som.ambiente(dt, { veiculo: v, acel: v ? entrada.acel : 0, distMar: Math.max(0, 128 - j.z), distSirene: p.alerta > 0 ? dist2d(p.x, p.z, j.x, j.z) : null });
    }
    this.r.render(this.cena, cam.c);
    entrada.fimDoQuadro();
  }
}
