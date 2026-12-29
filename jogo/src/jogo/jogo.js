// Amarra os sistemas. passo(dt) é só lógica (dá para testar sem desenhar); desenha() é só tela.
// Um sistema novo entra em `sistemas` com o que precisar: passo(dt), ofertas(tenta, j), desenha(q) e alvo().
import '../celular/resenha.js';
import * as THREE from 'three';
import { eventos } from '../nucleo/eventos.js';
import { estado, movimenta, salva, apagaProgresso, trocaVida, noTeste } from '../nucleo/estado.js';
import { entrada } from '../nucleo/entrada.js';
import { som } from '../nucleo/som.js';
import { deCapuz } from '../gente/falas.js';
import { comCapuz } from '../vida/visual.js';
import { folga } from '../nucleo/folga.js';
import { anota, mede } from '../nucleo/diario.js';
import { pacote } from '../nucleo/acervo.js';
import { pesoDasFolhas, refazFolhas } from '../grafico/folha.js';
import { dist2d, limita, reais, sorteia, suave } from '../nucleo/util.js';
import { Ritmo, QUALIDADE } from '../nucleo/ritmo.js';
import { REVELA } from '../grafico/revela.js';
import { constroiBairro } from '../mundo/obra/bairro.js';
import { mapaDeReflexo, LUZ, Clarao } from '../grafico/luz.js';
import { criaAmbiente, leCeu } from '../mundo/vivo/ambiente.js';
import { CASA, naCasa } from '../mundo/obra/vila/casa.js';
import { Soltos } from '../mundo/vivo/soltos.js';
import { rota, naMao, Setas, Marco } from '../mundo/mapa/gps.js';
import { livre, caixas } from '../mundo/mapa/colisao.js';
import { altura, agua, tipoEm, T, LOMBADAS, GRAFO, BEIRA_MAR, VILA_X1, ruaEm, zonaEm } from '../mundo/mapa/mapa.js';
import { praLonge, CACHOEIRAS } from '../mundo/mapa/represa.js';
import { Elenco, leElenco } from '../gente/elenco.js';
import { leMateriais } from '../grafico/texturas.js';
import { leFolhagem, matas } from '../grafico/folhagem.js';
import { olhaDaqui } from '../grafico/lote.js';
import { Lente } from '../grafico/lente.js';
import { Frota } from '../veiculos/frota.js';
import { Veiculo } from '../veiculos/veiculo.js';
import { Barco } from '../veiculos/barco.js';
import { MODELOS } from '../veiculos/modelos.js';
import { Jogador } from '../gente/jogador.js';
import { Transito } from '../veiculos/transito.js';
import { Estacionados } from '../veiculos/estacionados.js';
import { Pedestres } from '../gente/pedestres.js';
import { PERSONAGENS } from '../gente/personagens.js';
import { Camera } from './camera.js';
import { Rastro } from '../mundo/vivo/rastro.js';
import { Sinais } from '../mundo/vivo/sinais.js';
import { Fiscal } from '../vida/multas.js';
import { Corpo } from '../vida/corpo.js';
import { Lar } from '../vida/lar.js';
import { Lojas } from '../lojas/lojas.js';
import { Carnes } from '../lojas/carne.js';
import { Pesca } from '../vida/pesca.js';
import { Lanterna } from '../vida/lanterna.js';
import { Rede } from '../celular/biscoito.js';
import { Represa } from '../represa/represa.js';
import { Teste, semeia } from '../vida/modo-teste.js';
import { Missoes } from '../missoes/motor.js';
import { HONESTA } from '../missoes/honesta.js';
import { REPRESA } from '../missoes/represa/index.js';
import { Minimapa } from '../tela/minimapa.js';
import { Mapao } from '../tela/mapao.js';
import { Celular } from '../celular/celular.js';
import { TIPOS } from '../missoes/tipos.js';
import { Painel } from '../veiculos/painel.js';
import { Hud, Dialogo, cartao, cortina, folha, $, mostra } from '../tela/hud.js';

const olhar = new THREE.Vector3();
const Z = new THREE.Vector3();
const V = new THREE.Vector3();
const FAROL = { y: 0.8, z: 0.7 };
const foco = { x: 0, z: 0, vx: 0, vz: 0 };
const nasce = (op) => new (MODELOS[op.modelo ?? op.id].tipo === 'barco' ? Barco : Veiculo)(op);
const { sin, cos, hypot, max, min, abs } = Math;

export class Jogo {
  /** Monta tudo aos poucos, contando o andamento (0 a 1) para a barra da capa. */
  static async cria(tela, aoAndar = () => {}) {
    const j = new Jogo(tela);
    await j._monta(aoAndar);
    return j;
  }
  constructor(tela) {
    this.tela = tela;
    this.t = 0;
    this.estadoJogo = 'capa';
    this.quadros = 0;
    this.sistemas = [];
    this.agenda = [];
    this.travas = 0;
    const r = (this.r = new THREE.WebGLRenderer({
      canvas: tela,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    }));
    r.debug.checkShaderErrors = /q\d/.test(location.hash); // perguntar se o shader deu erro segura a abertura; só os testes (#q2) precisam da resposta
    r.shadowMap.enabled = true;
    r.shadowMap.autoUpdate = false;
    r.toneMapping = REVELA;
    r.toneMappingExposure = 0.92;
    this.dpr = min(devicePixelRatio || 1, 1.5);
    this.cena = new THREE.Scene();
    this.lente = new Lente();
    this.cena.add(this.lente.acabamento);
    this.ritmo = new Ritmo((q, dpr) => this.qualidade(q, dpr));
  }
  async _monta(anda) {
    const { cena, r } = this;
    const lidos = Promise.all([leElenco(), pacote('motos'), pacote('carros'), leMateriais(), leFolhagem(), leCeu()]); // leitura e descompactação correm enquanto a cidade é construída
    lidos.catch(() => {}); // se falhar, quem reclama é o await lá embaixo
    const mundo = (this.mundo = await constroiBairro(cena, (f) => anda(f * 0.55)));
    this.ambiente = criaAmbiente(cena, r);
    const envMap = (this.envMap = mapaDeReflexo(r));
    anda(0.58);
    await folga();
    this.elenco = new Elenco(cena, { max: 128, envMap });
    const [gente, motos, carros] = await lidos;
    await this.elenco.prepara(r, gente, (f) => anda(0.58 + f * 0.24));
    anda(0.83);
    await folga();
    this.frota = new Frota(cena, envMap, { max: 96 }).carrega(motos).carrega(carros);
    this.frota.prepara();
    this.painel = new Painel(this.frota);
    anda(0.92);
    await folga();
    this.postes = new Clarao(cena, 1500);
    for (const l of mundo.luzes) if (l.claro) this.postes.poe(l.x, l.y, l.z, l.claro, l.cor);
    this.postes.manda();
    this.claroes = new Clarao(cena, 240);
    this.veiculos = [];
    this.jogador = new Jogador(CASA.cama.pe.x, CASA.cama.pe.z, 0);
    this.transito = new Transito(24);
    this.estacionados = new Estacionados(mundo.vagas);
    this.pedestres = new Pedestres(38);
    this.soltos = new Soltos(cena);
    this.setas = new Setas(cena);
    this.rastro = new Rastro(cena);
    this.sinais = new Sinais(cena);
    this.transito.naRua = this.pedestres.naRua;
    this.marco = new Marco(cena);
    this.camera = new Camera();
    this.mapa = new Minimapa($('mapa'));
    this.hud = new Hud();
    this.dialogo = new Dialogo(this.hud);
    this.missoes = new Missoes(this, [...HONESTA, ...REPRESA]);
    this.mapao = new Mapao(this);
    this.celular = new Celular(this);
    this.caixas = caixas;
    this.alt = altura;
    this.grafo = GRAFO;
    this.lombadas = LOMBADAS;
    this.contexto = null;
    this.rota = null;
    this.tRota = 0;
    this.corpos = [];
    this.meus();
    this.assuntos = {}; // id de quem tem nome -> o que ele resolve, além de conversar
    this.tarefa = null; // atividade fora de missão: { titulo, texto, tempo, resta, total, alvo } (ver represa/marina.js)
    this.sistemas.push(
      (this.corpo = new Corpo(this)),
      (this.lar = new Lar(this)),
      (this.fiscal = new Fiscal(this)),
      (this.teste = new Teste(this)),
      (this.lojas = new Lojas(this)),
      (this.carnes = new Carnes(this)),
      (this.rede = new Rede(this)),
      (this.pesca = new Pesca(this)),
      (this.lanterna = new Lanterna(this)),
      (this.represa = new Represa(this)),
    );
    this._ouve();
    this.ambiente.acerta(estado.tempo.hora);
    this.horaLuz = estado.tempo.hora;
    this.redimensiona();
    for (const m of matas) m.retrata(r);
    this.frota.figuras.retrata(r);
    this.ambiente.sombra.refaz();
    await this._esquenta((f) => anda(0.92 + f * 0.07));
    cena.updateMatrixWorld(true);
    cena.matrixWorldAutoUpdate = false;
    await this._calibra();
    anda(1); // daqui em diante só o céu, o sol e o marco da missão mudam de lugar, e cada um avisa quando anda
  }
  /** Desenha tudo uma vez, pequenininho, atrás da capa: shader, textura e malha sobem agora e não no meio da rua. */
  /** A placa de vídeo esqueceu tudo (acontece quando o celular volta de outro aplicativo): refaz o que só morava nela. */
  async recupera() {
    const velho = this.envMap;
    this.envMap = mapaDeReflexo(this.r);
    this.cena.traverse(({ material: m }) => {
      if (m?.envMap === velho) m.envMap = this.envMap;
    });
    await refazFolhas();
    await this.elenco.estudio.armario.enche(this.r);
    for (const m of matas) m.retrata(this.r);
    this.frota.figuras.retrata(this.r);
    this.ambiente.sombra.refaz();
    this.lente.refaz();
    this.semPlaca = false;
  }
  /** O que o jogo ocupa agora. testes/roteiros/peso.js cobra o teto. */
  peso() {
    let triangulos = 0;
    let bytes = 0;
    this.cena.traverse(({ geometry: g }) => {
      if (!g) return;
      triangulos += (g.index?.count ?? 0) / 3;
      bytes += g.index?.array.byteLength ?? 0;
      for (const a of Object.values(g.attributes)) bytes += (a.array ?? a.data?.array)?.byteLength ?? 0;
    });
    const { memory, programs } = this.r.info;
    return {
      triangulos: Math.round(triangulos),
      malhasMB: +(bytes / 1048576).toFixed(1),
      folhasMB: +(pesoDasFolhas() / 1048576).toFixed(1),
      malhas: memory.geometries,
      texturas: memory.textures,
      programas: programs.length,
    };
  }
  async _esquenta(anda) {
    const { r, cena } = this;
    const c = this.camera.c;
    const T = [];
    const S = r.getDrawingBufferSize(new THREE.Vector2());
    this.voo();
    c.updateMatrixWorld();
    cena.traverse((o) => {
      if (o.isMesh || o.isLine || o.isPoints)
        T.push({ o, v: o.visible, f: o.frustumCulled, i: o.geometry.instanceCount, n: o.count });
    });
    try {
      if (r.extensions.has('KHR_parallel_shader_compile')) await r.compileAsync(cena, c);
      else r.compile(cena, c);
    } catch {
      /* o desenho abaixo compila o que faltar */
    }
    anda(0.4);
    for (const q of T) {
      q.o.visible = false;
      q.o.frustumCulled = false;
      if (q.o.geometry.isInstancedBufferGeometry && !q.i) q.o.geometry.instanceCount = 1;
      if (q.o.isInstancedMesh && !q.n) q.o.count = 1;
    }
    r.setViewport(0, 0, 48, 24);
    for (let k = 0; k < T.length;) {
      let peso = 0;
      const de = k;
      for (; k < T.length && (k === de || peso < 9e4) && k - de < 24; k++) {
        T[k].o.visible = true;
        peso += (T[k].o.geometry.index?.count ?? 3000) / 3;
      }
      r.render(cena, c);
      for (let i = de; i < k; i++) T[i].o.visible = false;
      anda(0.4 + (0.6 * k) / T.length);
      await folga();
    }
    for (const q of T) {
      q.o.visible = q.v;
      q.o.frustumCulled = q.f;
      if (q.o.geometry.isInstancedBufferGeometry) q.o.geometry.instanceCount = q.i;
      if (q.o.isInstancedMesh) q.o.count = q.n;
    }
    this.lente.esquenta(r);
    r.setViewport(0, 0, S.x / r.getPixelRatio(), S.y / r.getPixelRatio());
  }
  /** Mede o aparelho com a rua cheia na tela e escolhe o gráfico antes de o jogo aparecer. */
  async _calibra() {
    const R = this.ritmo;
    const fixo = /q([0-2])/.exec(location.hash);
    const gl = this.r.getContext();
    const px = new Uint8Array(4);
    const c = this.camera.c;
    await R.mede();
    R.prende(estado.opcoes.grafico);
    if (fixo) {
      R.modo = 'fixo';
      this.qualidade(+fixo[1], min(devicePixelRatio || 1, 1.5));
      return;
    }
    const desenha = () => {
      const t = performance.now();
      c.position.set(16, 3.4, 25);
      c.lookAt(2, 7, -84);
      this.camera._lente(1, 62, this.w / this.h);
      c.updateMatrixWorld();
      for (const p of this.pedestres.gente) p.fora = false;
      this.elenco.comeca();
      this.frota.comeca(c);
      this.transito.desenha(this.frota, this.elenco, this.camera, false);
      this.estacionados.desenha(this.frota, this.elenco, this.camera);
      this.pedestres.desenha(this.elenco, this.camera, 0);
      this.elenco.termina();
      this.frota.termina();
      this.ambiente.atualiza(0, c, { x: 10, z: 10 }, this.Q);
      this.r.render(this.cena, c);
      const js = performance.now() - t;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return performance.now() - t - js * 0.7;
    }; // no jogo de verdade a placa desenha enquanto o processador já pensa no quadro seguinte: não é tempo somado
    await R.calibra(async (q, d) => {
      this.qualidade(q, d);
      const l = [];
      for (let k = 0; k < 9; k++) {
        const ms = desenha();
        if (k > 1 || ms > 90) l.push(ms);
        if (ms > 90) break;
        await folga();
      }
      return l.sort((a, b) => a - b)[l.length >> 1];
    });
  }

  // ---------------------------------------------------------------- consultas usadas pelas missões
  veiculo(id) {
    return this.veiculos.find((v) => v.id === id);
  }
  pessoa(id) {
    return this.pedestres.nomeados[id];
  }
  /** Cria no mundo o que está na garagem salva. */
  meus() {
    let k = 0;
    for (const id in estado.garagem) {
      if (this.veiculo(id) || estado.garagem[id].patio) continue;
      const g = estado.garagem[id];
      const p = g.x !== undefined ? g : { x: CASA.porta.x - 2.6 - k * 1.6, z: CASA.porta.z - 2, yaw: Math.PI / 2 };
      k++;
      const v = nasce({
        id,
        modelo: g.modelo ?? id,
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        cor: g.cor,
        visual: g.visual,
        dono: 'meu',
        combustivel: estado.tanque[id] ?? 1,
      });
      v.dano = estado.dano[id] ?? 0;
      v.leva(p.x, p.z, p.yaw);
      this.veiculos.push(v);
    }
  }
  poeVeiculo(op) {
    const v = op instanceof Veiculo ? op : nasce(op);
    v.leva(v.x, v.z, v.yaw);
    this.veiculos.push(v);
    return v;
  }
  tiraVeiculo(v) {
    const i = this.veiculos.indexOf(v);
    if (i >= 0) this.veiculos.splice(i, 1);
    if (this.jogador.veiculo === v) this.jogador.desmonta();
  }
  /** Missão precisa do veículo: se ele ficou longe, alguém traz para perto. */
  garanteVeiculo(id) {
    const j = this.jogador;
    const v = id ? this.veiculo(id) : null;
    if (v && j.veiculo !== v && dist2d(v.x, v.z, j.x, j.z) > 25) this.traz(v);
  }
  /** Deixa o veículo perto do jogador: encostado no meio-fio e no sentido da mão; se não houver rua, no primeiro canto livre. */
  traz(v) {
    const j = this.jogador;
    const carro = v.tipo === 'carro';
    v.tombada = false;
    const g = this._meioFio(j, carro, v);
    if (g) {
      v.leva(g.x, g.z, g.yaw);
      return true;
    }
    for (const d of [1.7, 2.4, 3.2, 4.4])
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 6.283 + 0.4;
        const x = j.x + sin(a) * d;
        const z = j.z + cos(a) * d;
        if (!naCasa(x, z) && livre(x, z, carro ? 1.5 : 0.7, j.y) && abs(altura(x, z) - altura(j.x, j.z)) < 0.5) {
          v.leva(x, z, j.yaw);
          return true;
        }
      }
    return false;
  }
  _meioFio(j, carro, v) {
    const rua = (x, z) => {
      const t = tipoEm(x, z);
      return t === T.ASFALTO || t === T.PARALELO;
    };
    let P = null;
    for (let d = 1; d < 17 && !P; d += 0.8)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 6.2832;
        const x = j.x + sin(a) * d;
        const z = j.z + cos(a) * d;
        if (rua(x, z) && abs(altura(x, z) - altura(j.x, j.z)) < 1) {
          P = { x, z };
          break;
        }
      }
    if (!P) return null;
    let nx = 0;
    let nz = 0;
    for (let k = 1; k < 12; k++) {
      nx += rua(P.x + k, P.z) + rua(P.x - k, P.z);
      nz += rua(P.x, P.z + k) + rua(P.x, P.z - k);
    }
    const emX = nx >= nz;
    const lado = (emX ? j.z - P.z : j.x - P.x) >= 0 ? 1 : -1;
    const off = carro ? 1.05 : 0.75;
    for (const s of [0, 1.6, -1.6, 3.2, -3.2, 5, -5, 7, -7, 9.5, -9.5, 12, -12]) {
      const px = emX ? P.x + s : P.x;
      const pz = emX ? P.z : P.z + s;
      if (!rua(px, pz)) continue;
      let q = 0;
      while (q < 12.5 && rua(px + (emX ? 0 : lado * q), pz + (emX ? lado * q : 0))) q += 0.1;
      if (q >= 12.5) continue; // cruzamento: não tem calçada deste lado
      const x = emX ? px : px + lado * (q - off);
      const z = emX ? pz + lado * (q - off) : pz;
      const e = carro ? 1.7 : 0.7;
      const r = carro ? 0.9 : 0.4;
      let ok = true;
      for (const o of [-e, 0, e]) if (!livre(x + (emX ? o : 0), z + (emX ? 0 : o), r, altura(x, z))) ok = false;
      for (const o of this.veiculos) if (o !== v && dist2d(o.x, o.z, x, z) < (carro ? 4 : 2)) ok = false;
      for (const o of this.transito.carros) if (dist2d(o.x, o.z, x, z) < 4.5) ok = false;
      if (ok) return { x, z, yaw: emX ? (lado * Math.PI) / 2 : lado > 0 ? Math.PI : 0 };
    }
    return null;
  }
  cliente(d) {
    const n = this.pedestres.nomeados;
    let c = n.cliente;
    if (!c)
      c = n.cliente = this.pedestres.poe({ tipo: 'fixo', id: 'cliente', x: d.x, z: d.z, yaw: 0, yaw0: 0, tom: 220 });
    const base = this.pedestres.soltos[Math.floor(Math.random() * max(1, this.pedestres.soltos.length))];
    Object.assign(c, { x: d.x, z: d.z, y: altura(d.x, d.z), nome: d.nome, vel: 0, some: false });
    if (d.v ?? base) c.v = d.v ?? base.v;
    this.hud.nomeCliente = d.nome;
  }
  rotaAPe(x, z) {
    const j = this.jogador;
    return dist2d(x, z, j.x, j.z) > 30 ? rota(j.x, j.z, x, z).pontos.slice(1) : [];
  }
  reposiciona(p) {
    if (!p) return;
    this.jogador.poe(p.x, p.z, p.yaw);
    this.camera.corta(p.yaw);
  }
  /** Marca algo para daqui a tantos segundos de jogo (não anda na pausa). */
  daqui(seg, faz) {
    this.agenda.push({ t: this.t + seg, faz });
  }
  trava(sim) {
    this.travas = max(0, this.travas + (sim ? 1 : -1));
    entrada.bloqueada = this.travas > 0;
    if (sim) entrada.solta();
  }

  // ---------------------------------------------------------------- reações
  _ouve() {
    eventos.em('naoguardou', () =>
      this.hud.aviso('Este navegador não está deixando guardar o jogo. Se fechar a página, o progresso some.', 9),
    );
    const longe = (e) => dist2d(e.x, e.z, this.jogador.x, this.jogador.z);
    const hud = this.hud;
    const eu = (e) => e.veiculo === this.jogador.veiculo;
    eventos.em('solavanco', (e) => {
      if (!eu(e)) return;
      som.tranco(e.forca);
      if (e.forca > 0.3) this.camera.treme(limita(e.forca * 0.1, 0, 0.26));
    });
    eventos.em('batida', (e) => {
      if (
        e.x !== undefined &&
        e.forca > 3.5 &&
        e.veiculo.motorizado &&
        hypot(e.x - this.jogador.x, e.z - this.jogador.z) < 60
      )
        this.rastro.faiscas(e.x, e.veiculo.y + 0.45, e.z, Math.min(16, e.forca * 1.4) | 0, e.veiculo.vx, e.veiculo.vz);
      if (!eu(e)) return;
      som.batida(e.forca);
      this.camera.treme(limita(e.forca * 0.03, 0, 0.36));
      if (e.forca > 6) this.lente.bate((e.forca - 4) * 0.08);
    });
    eventos.em('tombo', (e) => {
      if (eu(e) && e.naAgua) {
        som.respinga(1);
        this.camera.treme(0.2);
        this.rastro.gotas(e.veiculo.x, e.veiculo.y + 0.2, e.veiculo.z, 14, 2.4);
        this.jogador.cai(e.veiculo);
        hud.aviso(
          sorteia(['Comeu água! O jet te espera ali.', 'Mergulho não programado.', 'Bebeu metade da represa.']),
          2.4,
        );
      } else if (eu(e)) {
        som.batida(6);
        this.camera.treme(0.32);
        this.lente.bate(1);
        this.jogador.cai(e.veiculo);
        hud.aviso(
          sorteia([
            'Eita! Levanta e sacode a poeira.',
            'Foi pro chão. Ralou o cotovelo.',
            'Ainda bem que ninguém filmou. Ou filmou?',
          ]),
          2.4,
        );
      }
    });
    eventos.em('queda', () => {
      som.batida(4);
      this.camera.treme(0.25);
      this.lente.bate(0.8);
    });
    eventos.em('pouso', (e) => {
      som.passo(6.5);
      if (e.v > 7) som.passo(3);
    });
    eventos.em('pulo', () => som.passo(3));
    eventos.em('rolou', () => som.passo(5));
    eventos.em('escalou', () => som.passo(4));
    eventos.em('esbarrao', () => {
      som.batida(1.2);
    });
    eventos.em('mergulho', (e) => {
      const j = this.jogador;
      som.respinga(min(1, 0.4 + e.v * 0.08));
      this.rastro.gotas(j.x, altura(j.x, j.z) + agua(j.x, j.z), j.z, 12, 1.2 + e.v * 0.12, j.mx * 0.3, j.mz * 0.3);
    });
    eventos.em('porta', (e) => {
      if (longe(e.veiculo) < 25) som.porta(e.bateu);
    });
    eventos.em('grito', (e) => {
      if (e.forca || longe(e.quem) < 16) hud.balao(e.quem, e.texto, e.alt);
    });
    eventos.em('buzinaram', (e) => {
      som.buzina(e.quem);
      hud.balao(e.quem, sorteia(['Anda, ô!', 'Vai morar aí?', 'Tem gente trabalhando!', 'Tá dormindo, filho?']), 2.2);
    });
    eventos.em('bateram', (e) => {
      if (longe(e) < 40) {
        som.batida(e.forca);
        hud.balao(e.quem, sorteia(['Olha o estrago!', 'Vai pagar meu para-choque!', 'Cê é cego?!']), 2.3);
      }
    });
    eventos.em('chute', (e) => {
      if (longe(e) < 28) som.chute();
    });
    eventos.em('gol', (e) => {
      if (longe(e) < 60) hud.balao(this.pedestres.jogo[this.quadros % 8], 'GOOOL!', 2.2);
    });
    eventos.em('dinheiro', (e) => (e.valor > 0 ? som.moeda() : som.gasta()));
    eventos.em('missao', (e) => {
      if (e.tipo === 'falha') som.falha();
      else if (e.tipo === 'inicio') estado.celular.destino = null;
      this.sug = null;
      this.tPinos = 0;
    });
    eventos.em('laco', (e) => {
      if (e.nome && !e.calado && abs(e.valor) >= 2)
        hud.aviso(`${e.nome} ${e.valor > 0 ? 'confia mais em você' : 'perdeu um pouco da confiança'}`, 2.2);
    });
    eventos.em('guincho', ({ veiculo: v }) => {
      v.leva();
      hud.aviso(`Alguém tirou ${v.artigo === 'a' ? 'a' : 'o'} ${v.nome} do meio da rua. Está no ponto de sempre.`, 3.5);
    });
    eventos.em('caiunagua', (e) => {
      if (dist2d(e.veiculo.x, e.veiculo.z, this.jogador.x, this.jogador.z) > 60) return;
      const v = e.veiculo;
      som.respinga(min(1, e.v * 0.2));
      if (eu(e)) this.camera.treme(min(0.16, e.v * 0.035));
      this.rastro.gotas(v.x, v.y + 0.1, v.z, 8, 0.8 + e.v * 0.35, v.vx * 0.4, v.vz * 0.4);
    });
    eventos.em('fimrl', (e) => {
      if (eu(e) && !e.caiu && e.segundos > 0.8) hud.aviso(`RL de ${e.segundos.toFixed(1).replace('.', ',')} s`, 1.4);
    });
    eventos.em('fimgrau', (e) => {
      if (!eu(e) || e.caiu || e.segundos < 1.5) return;
      const s = e.segundos.toFixed(1).replace('.', ',');
      if (e.segundos > estado.recordes.grau) {
        estado.recordes.grau = e.segundos;
        salva();
        hud.aviso(`Novo recorde no grau: ${s} s`, 2.4);
      } else hud.aviso(`Grau de ${s} s`, 1.4);
    });
    eventos.em('montou', ({ veiculo: v }) => {
      if (v.dono === 'meu' && !v.barco) estado.usando = v.id;
    });
    eventos.em('desmontou', ({ veiculo: v }) => this.guarda(v));
    eventos.em('visual', () => this.jogador.veste());
  }
  /** Lembra onde o veículo ficou, quanto tem no tanque e o amassado. */
  guarda(v) {
    if (v.dono !== 'meu') return;
    const g = estado.garagem[v.id];
    if (g) Object.assign(g, { x: +v.x.toFixed(2), z: +v.z.toFixed(2), yaw: +v.yaw.toFixed(3) });
    estado.tanque[v.id] = v.combustivel;
    estado.dano[v.id] = v.dano;
    salva();
  }

  conversa(com, falas, aoFim) {
    const n = typeof com === 'object' ? com : this.pessoa(com);
    const j = this.jogador;
    if (!n || this.dialogo.aberto) return;
    if (!j.veiculo) j.yaw = Math.atan2(n.x - j.x, n.z - j.z);
    n.yaw = Math.atan2(j.x - n.x, j.z - n.z);
    j.vel = 0;
    j.celular = false;
    if (j.veiculo) j.veiculo.v = 0;
    if (n.x !== undefined)
      this.camera.enquadra(j, { ...n, y: n.y + (n.alto ?? 0) }, n.tipo === 'senta' ? 0.45 : (n.baixo ?? 0));
    this.trava(true);
    this.dialogo.abre(falas, () => {
      this.camera.solta(j);
      this.trava(false);
      aoFim?.();
    });
  }
  /**
   * Conversa de balcão: a pessoa cumprimenta, você escolhe, e a escolha só acontece depois que a conversa fecha.
   * opcoes: [[texto, faz, { nota, se, trava }]]. Missão aberta com a mesma pessoa entra sozinha no topo da lista.
   */
  atende(quem, { oi, texto = 'O que vai ser?', opcoes = [], nada = 'Só passei para dar um oi', sai }) {
    const m = this.missoes.ofertaDe(quem);
    const l = m ? [[m.pergunta ?? m.titulo, () => this.missoes.inicia(m)], ...opcoes] : opcoes;
    let depois = null;
    this.conversa(
      quem,
      [
        { quem, texto: sorteia([oi].flat()) },
        {
          titulo: this.hud.nome(quem),
          texto,
          opcoes: [
            ...l.map(([t, faz, op = {}], valor) => ({
              ...op,
              valor,
              texto: t,
              faz: () => {
                depois = faz;
              },
            })),
            {
              valor: 99,
              texto: nada,
              faz: () => {
                depois = () => sai && this.hud.radio(quem, sorteia([sai].flat()));
              },
            },
          ],
        },
      ],
      () => depois?.(),
    );
  }
  /** Conversa sem ninguém na frente: pensamento, telefone, escolha. */
  pergunta(falas, aoFim) {
    this.trava(true);
    this.jogador.vel = 0;
    this.dialogo.abre(falas, () => {
      this.trava(false);
      aoFim?.();
    });
  }
  cartao(op) {
    this.trava(true);
    this.cartaoAberto = true;
    cartao(op, () => {
      this.trava(false);
      this.cartaoAberto = false;
    });
  }
  folha(titulo, conteudo, op = {}) {
    this.trava(true);
    this.cartaoAberto = true;
    return folha(titulo, conteudo, {
      ...op,
      aoFechar: () => {
        this.trava(false);
        this.cartaoAberto = false;
        op.aoFechar?.();
      },
    });
  }

  // ---------------------------------------------------------------- começo, pausa
  comeca() {
    this.estadoJogo = 'jogo';
    mostra($('capa'), false);
    mostra($('hud'), true);
    entrada.solta();
    const j = this.jogador;
    document.body.classList.toggle('noTeste', noTeste());
    const novo = !estado.missoes['pao-da-mae'];
    if (novo && !estado.marcas.acordou) return this.lar.acorda(true);
    const p = estado.onde;
    if (p) j.poe(p.x, p.z, p.yaw);
    this.camera.alterna(estado.opcoes.vista ?? 1);
    this.camera.corta(j.yaw);
    if (novo && !noTeste()) this.missoes.inicia(this.missoes.lista[0]); // fechou o jogo no meio da primeira missão: ela recomeça, senão ficaria sem rumo
    if (noTeste()) {
      if (!estado.marcas.viuTeste) {
        estado.marcas.viuTeste = true;
        this.hud.letreiro('Modo teste', 'Moto, carro e dinheiro no bolso. Só não vai se acostumar.', 4.6);
      }
      this.hud.aviso('Tudo que dá para testar está no celular, no aplicativo Teste.', 5);
    }
  }
  pausa(sim = this.estadoJogo === 'jogo') {
    if (sim && this.celular.aberto) return this.celular.fecha();
    if (this.estadoJogo === 'capa' || this.cartaoAberto || cortina.fechada) return;
    this.estadoJogo = sim ? 'pausa' : 'jogo';
    mostra($('pausa'), sim);
    som.suspende(sim);
    entrada.solta();
    if (sim) {
      this.lembra();
      this.aoPausar?.();
    }
  }
  lembra() {
    const j = this.jogador;
    const v = j.veiculo;
    const p = v?.volta ?? j; // condução dos outros não fica guardada: quem fechar o jogo no meio volta para o lugar de onde saiu
    estado.onde = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3) };
    if (v) this.guarda(v);
    salva();
  }
  chama(qual) {
    const j = this.jogador;
    const v = qual ?? this.veiculo(estado.usando) ?? this.veiculos.find((q) => q.dono === 'meu' && !q.barco);
    if (!v) return 'Você não tem condução nenhuma.';
    if (j.veiculo) return 'Você já está dirigindo.';
    if (naCasa(j.x, j.z)) return 'Sai de casa primeiro.';
    const custo = v.bike ? 0 : 1000;
    if (custo > estado.dinheiro)
      return `O Neco cobra ${reais(custo)} para trazer ${v.artigo === 'a' ? 'a' : 'o'} ${v.nome}.`;
    if (!this.traz(v)) return 'Sem espaço aqui. Vai para um lugar mais aberto.';
    if (custo) movimenta(-custo, `Guincho: ${v.nome}`, 'compra');
    this.guarda(v);
    return `Trouxeram ${v.artigo === 'a' ? 'a' : 'o'} ${v.nome}${custo ? ' por ' + reais(custo) : ''}.`;
  }
  zera() {
    if (noTeste()) return this.teste.zera();
    apagaProgresso();
    location.reload();
  }
  /** Passa da história para o modo teste, ou volta. A cidade é a mesma; a vida de cada um fica guardada no seu canto. */
  troca(qual) {
    if (this.estadoJogo !== 'capa') {
      this.missoes.larga();
      this.lembra();
    }
    if (trocaVida(qual) && noTeste()) semeia();
    this.abreVida();
  }
  /** Monta no mundo a vida que está em `estado` (condução, roupa, hora, bolso) e entra nela. */
  abreVida() {
    this.missoes.larga();
    for (const s of this.sistemas) s.larga?.();
    this.tarefa = null;
    this.jogador.veiculo = null;
    this.agenda.length = 0;
    for (const v of [...this.veiculos]) this.tiraVeiculo(v);
    this.meus();
    this.jogador.veste();
    const h = estado.tempo.hora;
    this.corpo.hInt = Math.floor(h);
    this.ambiente.acerta(h);
    this.horaLuz = h;
    this.sug = this.alvo = this.rota = this.trilho = null;
    this.tRota = this.tPinos = 0;
    this.celular._conta();
    this.comeca();
    this.lembra();
  }

  // ---------------------------------------------------------------- lógica
  _contexto() {
    const j = this.jogador;
    if (this.dialogo.aberto || this.cartaoAberto || cortina.fechada || j.caidoPor > 0 || j.acao) return null;
    const m = this.missoes.acao();
    if (m || j.segura?.ocupa) return m ?? null; // de mão cheia, só o que a missão pede
    let melhor = null;
    /** d = distância até o jogador, r = alcance; o.forte ganha de quem está mais perto. */
    const tenta = (d, r, o) => {
      const n = d - (o.forte ?? 0) * 3;
      if (d < r && (!melhor || n < melhor.n)) melhor = { n, ...o };
    };
    for (const s of this.sistemas) s.ofertas?.(tenta, j);
    if (j.veiculo)
      return (
        melhor ?? (j.veiculo.rapidez < 3 && !j.veiculo.guia ? { rotulo: 'DESCER', faz: () => j.desmonta() } : null)
      );
    for (const v of this.veiculos)
      if (v.dono !== 'venda' && !v.guia)
        tenta(v.barco ? v.perto(j.x, j.z) - 0.5 : dist2d(j.x, j.z, v.x, v.z) - (v.tipo === 'carro' ? 0.9 : 0), 1.9, {
          rotulo:
            v.dono === 'alheio' ? 'PEGAR DE NOVO' : (v.tipo === 'carro' ? 'ENTRAR ' : 'SUBIR ') + v.no.toUpperCase(),
          forte: this.missoes.etapa?.tipo === 'montar' ? 0.9 : 0.12,
          faz: () => {
            j.embarca(v);
            this.camera.desvio = 0;
          },
        });
    for (const [id, p] of Object.entries(this.pedestres.nomeados)) {
      if (id === 'cliente' || p.fora) continue;
      const oferta = this.missoes.ofertaDe(id);
      tenta(dist2d(j.x, j.z, p.x, p.z), 3.4, {
        rotulo: 'FALAR COM ' + p.nome.toUpperCase(),
        forte: oferta ? 0.4 : 0,
        faz: () => (this.assuntos[id] ? this.assuntos[id]() : oferta ? this.missoes.inicia(oferta) : this.papo(id)),
      });
    }
    for (const c of this.pedestres.caes)
      tenta(dist2d(j.x, j.z, c.x, c.z), 1.5, {
        rotulo: 'FAZER CARINHO',
        faz: () => {
          this.pedestres.carinho(c);
          som.latido();
          this.hud.balao(c, 'Au!', 1.1);
          eventos.emite('carinho', { cao: c });
        },
      });
    return melhor;
  }
  /** Prosa solta com quem tem nome. O módulo de laços troca isto por conversa com nível. */
  papo(id) {
    const l = PERSONAGENS[id].solta;
    this._volta = (this._volta ?? -1) + 1;
    const estranho = comCapuz() && this._volta % 2 === 0; // de capuz, uma conversa sim, uma não, começa pelo capuz
    this.conversa(id, [{ quem: id, texto: estranho ? deCapuz(id) : l[this._volta % l.length] }]);
  }

  passo(dt) {
    if (this.mapao.aberto) {
      if (entrada.pulso('mapa') || entrada.pulso('pausa')) this.mapao.fecha();
      return;
    }
    if (entrada.pulso('mapa') && this.mapao.abre()) return;
    if (entrada.pulso('celular')) this.celular.aberto ? this.celular.fecha() : this.celular.abre();
    this.t += dt;
    const j = this.jogador;
    for (let i = 0; i < this.agenda.length; i++) if (this.agenda[i].t <= this.t) this.agenda.splice(i--, 1)[0].faz();
    entrada.atualiza();
    if (entrada.pulso('camera') && !this.camera.cena) this.hud.aviso(this.camera.alterna(), 1);
    if (this.dialogo.aberto && (entrada.pulso('interagir') || entrada.pulso('espaco'))) this.dialogo.avanca();
    this.dialogo.atualiza(dt);
    if (entrada.pulso('buzina') && j.veiculo && !entrada.bloqueada) {
      som.buzina(j.veiculo);
      eventos.emite('buzina', { x: j.x, z: j.z });
    }
    if (entrada.pulso('foto') && !this.dialogo.aberto && !this.cartaoAberto) this.foto();
    if (entrada.pulso('capuz') && !this.dialogo.aberto) j.capuz();
    if (entrada.pulso('objetivo')) this.hud.lembra();
    // passos curtos: a física é a mesma a 30 ou a 120 quadros por segundo
    const n = max(1, Math.ceil(dt / (1 / 60) - 0.05));
    const h = dt / n;
    for (let k = 0; k < n; k++) {
      j.atualiza(h, entrada, this.camera);
      for (const v of this.veiculos)
        if (v !== j.veiculo && !v.piloto && (!v.quieto || (v.barco && abs(v.x - j.x) + abs(v.z - j.z) < 130)))
          v.atualiza(h);
    }
    for (const v of this.veiculos)
      if (!v.escondido && (v.rapidez > 0.5 || v === j.veiculo)) {
        this.rastro.veiculo(v, dt);
        if (v.barco) this.ambiente.esteira.risca(v, this.t);
      }
    this.rastro.passo(dt);
    const hora = estado.tempo.hora;
    this.sinais.atualiza(dt, this.t, hora);
    this.transito.atualiza(dt, this.t, j, this.veiculos, this.camera, this.corpos, hora);
    this.pedestres.precisa = this.missoes.etapa?.com;
    this.pedestres.atualiza(dt, this.t, j, this.camera, hora);
    this.soltos.atualiza(dt, [j.onde]);
    this.missoes.atualiza(dt);
    for (const s of this.sistemas) s.passo?.(dt);
    this.celular.passo(dt);
    if (!j.veiculo && j.vel > 0.5) {
      const p = Math.floor(j.fase / Math.PI);
      if (p !== this._pe) {
        this._pe = p;
        if (!j.noAr) this._pisou(j);
      }
    }
    const usa = !entrada.bloqueada && entrada.pulso('interagir');
    this.tCtx = (this.tCtx ?? 0) - dt;
    if (entrada.bloqueada || this.celular.aberto) this.contexto = null;
    else if (usa || this.tCtx <= 0) {
      this.tCtx = 0.09;
      this.contexto = this._contexto();
    }
    if (this.contexto && usa) {
      const c = this.contexto;
      if (!c.firme) this.contexto = null; // firme: botão de segurar, não some debaixo do dedo
      som.clique();
      c.faz();
    }
    // GPS: missão manda; depois a tarefa; sem nenhuma das duas, o lugar marcado no celular
    const lida = this.missoes.etapa ?? this.tarefa?.alvo;
    if (!this.dialogo.aberto) this.alvo = this.missoes.etapa ? this.missoes.alvo() : (lida ?? estado.celular.destino);
    this.tRota -= dt;
    if (this.tRota <= 0) {
      this.tRota = 0.5;
      const a = this.alvo;
      const vale = a && (lida || estado.celular.destino);
      const seco = !j.veiculo?.barco && !j.nadando && !a?.naAgua; // no lago não tem rua: só o marco lá na frente
      mede('caminho do GPS', () => {
        this.rota = vale && seco && dist2d(a.x, a.z, j.x, j.z) > 14 ? rota(j.x, j.z, a.x, a.z).pontos : null;
        this.trilho = this.rota && naMao(this.rota);
      });
      if (vale && !lida && dist2d(a.x, a.z, j.x, j.z) < 7) {
        estado.celular.destino = null;
        this.hud.aviso('Você chegou.', 2);
      }
    }
    // solto na vila: o convite aparece um pouco e some; quem quer escolher abre o mapa ou a agenda
    if (!this.missoes.atual && this.tarefa) this.hud.objetivo(this.tarefa.texto, this.tarefa.titulo);
    else if (!this.missoes.atual && !this.dialogo.aberto) {
      const s = this.missoes.sugestao();
      const id = s?.id ?? '';
      if (id !== this.sug) {
        this.sug = id;
        this.tSug = 11;
      }
      this.tSug -= dt;
      this.hud.objetivo(s && this.tSug > 0 ? s.convite : null, s ? s.titulo : '');
    }
    if ((this.tPinos = (this.tPinos ?? 0) - dt) <= 0) {
      this.tPinos = 0.5;
      this._marcas();
    }
    if (abs(hora - this.horaLuz) > 0.004) {
      this.horaLuz = hora;
      this.ambiente.acerta(hora);
    }
    if ((this.tSalva = (this.tSalva ?? 25) - dt) < 0) {
      this.tSalva = 25;
      this.lembra();
    }
  }
  /** O que aparece no mapinha e em cima da cabeça de quem tem assunto com você. */
  _marcas() {
    const j = this.jogador;
    const D = estado.celular.destino;
    const l = [];
    const perto = [];
    for (const v of this.veiculos)
      if (v.dono === 'meu' && v !== j.veiculo && !v.escondido)
        l.push({
          x: v.x,
          z: v.z,
          cor: '#6d7480',
          icone: v.barco ? 'barco' : v.tipo === 'carro' ? 'carro' : v.bike ? 'bici' : 'moto',
          tam: 8,
        });
    for (const p of this.missoes.pontos()) {
      const T = TIPOS[p.tipo];
      const d = dist2d(p.x, p.z, j.x, j.z);
      l.push({ x: p.x, z: p.z, cor: T.cor, icone: T.icone, tam: 12 });
      if (d < 55 && !(D && dist2d(D.x, D.z, p.x, p.z) < 2))
        perto.push({ x: p.x, y: altura(p.x, p.z) + (p.quem ? 2.25 : 1.7), z: p.z, d, cor: T.cor, svg: T.svg });
    }
    this.mapa.marcas = l;
    this.hud.pinos(perto.sort((a, b) => a.d - b.d).slice(0, 4));
    this.hud.rua((this.lugar = ruaEm(j.x, j.z) ?? zonaEm(j.x, j.z)));
  }
  /** Cada passada: som do chão, poeira na terra e na areia, respingo na água rasa. */
  _pisou(j) {
    const w = agua(j.x, j.z);
    const t = tipoEm(j.x, j.z);
    const fofo = t === T.AREIA || t === T.TERRA || t === T.GRAMA || t === T.MORRO;
    if (w > 0.03) {
      som.respinga(0.3 + j.vel * 0.05);
      if (this.rastro && j.vel > 1)
        this.rastro.gotas(j.x, j.y + w, j.z, j.vel > 3 ? 3 : 1, 0.6 + j.vel * 0.16, j.mx * 0.4, j.mz * 0.4);
      return;
    }
    som.passo(j.vel, fofo ? 0 : 1);
    if (fofo && j.vel > 3 && t !== T.GRAMA) this.rastro.poeira(j.x, j.y, j.z, j.mx * 0.1, j.mz * 0.1, 0.25);
  }
  /** Atrás da capa a rua continua viva. */
  vitrine(dt) {
    this.t += dt;
    const h = estado.tempo.hora;
    this.sinais.atualiza(dt, this.t, h);
    this.transito.atualiza(dt, this.t, this.jogador, this.veiculos, this.camera, [], h);
    this.pedestres.atualiza(dt, this.t, this.jogador, this.camera, h);
  }
  /** Foto posada: a câmera vai para o lugar certo, ele faz a pose, clique, e a vida continua. aoFim roda com a foto já no celular. */
  retrato({ pos, alvo, fov = 46, pose, seg = 2.4, aoFim }) {
    const j = this.jogador;
    this.trava(true);
    this.semTela = true;
    j.vel = 0;
    j.celular = false;
    if (pose && !j.veiculo) j.faz(seg + 0.6, (k, t) => pose(t));
    this.camera.planta(pos, alvo, fov);
    this.daqui(seg * 0.7, () => {
      som.camera();
      this._clique = true;
    });
    this.daqui(seg, () => {
      this.semTela = false;
      if (!j.veiculo) j.solta();
      this.camera.solta(j);
      this.trava(false);
      aoFim?.();
    });
  }
  /** Foto sem a tela por cima; vai para o celular. */
  foto() {
    const h = this.hud.raiz;
    if (h.classList.contains('foto')) {
      h.classList.remove('foto');
      return;
    }
    h.classList.add('foto');
    som.camera();
    this._clique = true;
    clearTimeout(this._tFoto);
    this._tFoto = setTimeout(() => h.classList.remove('foto'), 2600);
  }
  _revela() {
    this._clique = false;
    const c = (this._cFoto ??= Object.assign(document.createElement('canvas'), { width: 400, height: 225 }));
    const g = c.getContext('2d');
    const W = this.tela.width;
    const H = this.tela.height;
    const r = min(W / 16, H / 9);
    const w = r * 16;
    const h = r * 9;
    try {
      g.drawImage(this.tela, (W - w) / 2, (H - h) / 2, w, h, 0, 0, 400, 225);
      const f = estado.celular.fotos;
      f.unshift(c.toDataURL('image/jpeg', 0.8));
      f.length = min(f.length, 6);
      if (estado.celular.papel) estado.celular.papel = min(6, estado.celular.papel + 1);
      salva();
    } catch {
      /* sem memória para guardar: a foto só não fica no celular */
    }
    const b = $('lente');
    b.classList.remove('flash');
    void b.offsetWidth;
    b.classList.add('flash');
    eventos.emite('foto', { x: this.jogador.x, z: this.jogador.z, yaw: this.camera.yaw });
  }

  // ---------------------------------------------------------------- tela
  /** q: 0 leve, 1 médio, 2 bonito. nitidez = pontos desenhados por ponto da tela. */
  qualidade(q, nitidez = this.dpr) {
    const Q = (this.Q = QUALIDADE[q]);
    anota(`gráfico ${Q.nome} ${nitidez.toFixed(2)}x`);
    LUZ.qual.value = q;
    if (this.q !== q) {
      this.ambiente.sombra.qualidade(q);
      this.q = q;
    }
    this.elenco.sombraLigada = Q.sombra;
    this.elenco.raio = Q.raio;
    this.frota.raio = Q.raioV;
    this.transito.quantos = Q.carros;
    this.pedestres.quantos = Q.gente;
    this.pedestres.ve = Q.vePessoa;
    this.cena.fog.near = Q.neblina[0];
    this.cena.fog.far = Q.neblina[1];
    if (abs(this.dpr - nitidez) > 0.01 || !this.w) {
      this.dpr = nitidez;
      this.redimensiona();
    }
  }
  redimensiona() {
    const w = innerWidth;
    const h = innerHeight;
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
  }
  voo() {
    const a = this.t * 0.045 + 0.5;
    const c = this.camera.c;
    const x = sin(a) * 82;
    const z = 38 + cos(a) * 74;
    c.position.set(x, 21 + sin(a * 1.7) * 6, z);
    c.lookAt(-x * 0.2, 7, -84);
    this.camera.yaw = Math.atan2(-x, -84 - z);
    this.camera._lente(1, 55, this.w / this.h);
  } // câmera passeando atrás da capa

  /** Farol, lanterna e giroflex: mancha de luz no chão para os 4 mais importantes e clarão para todos por perto. */
  _farois(q) {
    const P = LUZ.farolP.value;
    const D = LUZ.farolD.value;
    let n = 0;
    const noite = LUZ.noite.value;
    const poe = (v, forca) => {
      if (n > 3) return;
      const e = v.raiz.elements;
      Z.set(e[8], e[9], e[10]).normalize();
      const l = this.frota.luzes(v.M.malha).frente[0] ?? FAROL;
      V.set(0, l.y, l.z + 0.04).applyMatrix4(v.raiz);
      P[n].set(V.x, V.y, V.z, forca);
      D[n].set(Z.x, Z.y - 0.13, Z.z).normalize();
      n++;
    };
    const j = this.jogador;
    const { forca, p, d } = this.lanterna;
    if (forca) {
      P[0].set(p.x, p.y, p.z, forca);
      D[0].set(d.x, d.y, d.z);
      n = 1;
    }
    if (noite > 0.2) {
      if (j.veiculo?.motorizado) poe(j.veiculo, noite);
      for (let k = n, ja = -1; k < 4; k++) {
        let m = null;
        let md = 3600;
        for (const c of this.transito.carros) {
          const dx = c.x - j.x;
          const dz = c.z - j.z;
          const d = dx * dx + dz * dz;
          if (d > ja && d < md) {
            md = d;
            m = c;
          }
        }
        if (!m) break;
        ja = md;
        poe(m, noite * 0.85);
      }
    }
    for (; n < 4; n++) P[n].set(0, -99, 0, 0);
    const cl = this.claroes;
    cl.zera();
    const olho = q.cam.position;
    // lâmpada só brilha para quem está na frente dela, e o próprio veículo tampa a do outro lado
    const luz = (v, freio) => {
      const e = v.raiz.elements;
      const { frente, tras } = this.frota.luzes(v.M.malha);
      for (let k = 0; k < 2; k++)
        for (const l of k ? tras : frente) {
          const s = k ? -1 : 1;
          V.set(l.x, l.y, l.z + 0.03 * s).applyMatrix4(v.raiz);
          const dx = olho.x - V.x;
          const dy = olho.y - V.y;
          const dz = olho.z - V.z;
          const d = ((dx * e[8] + dy * e[9] + dz * e[10]) * s) / (Math.hypot(dx, dy, dz) || 1);
          const f = suave(limita((d + 0.05) / 0.6, 0, 1));
          if (f < 0.02) continue;
          if (k) cl.poe(V.x, V.y, V.z, freio ? 0.3 : 0.17, '#ff2a18', (freio ? 1.1 : 0.6) * f, 0.09);
          else cl.poe(V.x, V.y, V.z, 0.32, '#fff0cc', 0.95 * f, 0.09);
        }
    };
    if (noite > 0.05) {
      for (const c of this.transito.carros) if (hypot(c.x - olho.x, c.z - olho.z) < 150) luz(c, c.freio);
      if (j.veiculo?.motorizado && !j.veiculo.barco && this.camera.modo !== 'primeira') luz(j.veiculo, j.veiculo.frear);
    }
    for (const s of this.sistemas) s.claroes?.(cl, noite);
    this.sinais.perto = q.cam.position;
    this.sinais.claroes(cl, noite);
    cl.manda();
    this.postes.acende();
  }

  desenha(dt) {
    const cam = this.camera;
    const j = this.jogador;
    const capa = this.estadoJogo === 'capa';
    const v = j.veiculo;
    const E = this.elenco;
    const F = this.frota;
    if (capa) this.voo();
    else cam.atualiza(dt, j, entrada, this.w / this.h);
    cam.c.updateMatrixWorld();
    olhaDaqui(cam.c);
    cam.c.getWorldDirection(olhar);
    cam.dirYaw = Math.atan2(olhar.x, olhar.z);
    const eu = cam.modo === 'primeira' && !cam.cena && !capa;
    const noite = LUZ.noite.value > 0.2;
    const q = { elenco: E, frota: F, cam, noite, t: this.t };
    E.comeca(cam.c, dt);
    F.comeca(cam.c);
    if (!capa) {
      j.fala = this.dialogo.aberto ? this.dialogo.falante === 'icaro' : null;
      j.desenha(E, cam);
    }
    for (const o of this.veiculos)
      if (!o.escondido) {
        const meu = o === v;
        o.desenha(F, E, meu ? (eu ? 1.5 : cam.dJogador) : dist2d(o.x, o.z, cam.position.x, cam.position.z), {
          farol: meu && noite && o.motorizado ? 1 : 0,
          dentro: meu && eu && o.tipo === 'carro',
        });
        if (
          meu &&
          o.motorizado &&
          !o.barco &&
          (eu || o.tipo === 'moto') &&
          ((this.nPainel = (this.nPainel ?? 0) + 1) & 3) === 1
        )
          this.painel.atualiza(o);
      }
    this.transito.desenha(F, E, cam, noite);
    this.estacionados.desenha(F, E, cam);
    this.pedestres.desenha(E, cam, this.t, this.dialogo.falante);
    for (const s of this.sistemas) s.desenha?.(q);
    E.termina();
    F.termina();
    this._farois(q);
    // dentro de casa a lâmpada manda
    const casa = !capa && naCasa(cam.position.x, cam.position.z);
    if (casa) {
      LUZ.dentro.value.set(CASA.x0, CASA.z0, CASA.x1, CASA.z1);
      const k = noite ? (estado.marcas.luzCortada ? 0.1 : 0.62) : 0.44;
      LUZ.luzDentro.value.set(k * 1.05, k * 0.93, k * 0.76);
    } else LUZ.dentro.value.set(1e6, 1e6, 1e6, 1e6);
    foco.x = capa ? 0 : cam.position.x * 0.35 + (j.x + olhar.x * 12) * 0.65;
    foco.z = capa ? 0 : cam.position.z * 0.35 + (j.z + olhar.z * 12) * 0.65;
    foco.vx = capa ? 0 : v ? v.vx : j.mx;
    foco.vz = capa ? 0 : v ? v.vz : j.mz;
    this.ambiente.atualiza(this.t, cam.c, foco, this.Q);
    if (!capa) this._tela(dt, v, cam);
    this.rastro.manda(cam.c, this.h * this.dpr);
    // o que muda a cada quadro sobe para a placa antes de começar: textura enviada no meio do desenho obriga o celular a guardar e reabrir a tela inteira
    E.entrega(this.r, dt);
    for (const x of [E.t, F.t, this.painel.tx])
      if (x && x.version !== x.foi) {
        this.r.initTexture(x);
        x.foi = x.version;
      }
    // por dentro do carro a cabine fica parada em volta da tela: ali a velocidade se vê só pelo vidro
    // e o gráfico leve não tem borrão: copiar a tela pesa mais que o resto do quadro
    const corre = v && this.q > 0 && !capa && !cam.cena && !(eu && v.tipo === 'carro');
    this.lente.mira(cam.c, corre ? v.rapidez : 0, v ?? j, eu);
    this.lente.desenha(
      this.r,
      this.cena,
      cam.c,
      dt,
      estado.opcoes,
      capa ? 0 : limita((estado.corpo.alcool - 14) / 80, 0, 1),
    );
    if (this._clique) mede('revelar a foto', () => this._revela());
    this._estreia();
    entrada.fimDoQuadro();
  }
  /** Programa ou imagem que a placa nunca tinha visto custa caro na primeira vez: anota quando acontece com o jogo andando. */
  _estreia() {
    const { programs, memory } = this.r.info;
    const n = programs.length;
    const t = memory.textures;
    const g = memory.geometries;
    if (n > this.nProgramas) anota(`${n - this.nProgramas} programa novo na placa`);
    if (t > this.nImagens) anota(`${t - this.nImagens} imagem nova na placa`);
    if (g > this.nMalhas) anota(`${g - this.nMalhas} malha nova na placa`);
    this.nProgramas = n;
    this.nImagens = t;
    this.nMalhas = g;
  }
  _tela(dt, v, cam) {
    const viv = !this.dialogo.aberto && !cortina.fechada;
    const a = this.alvo;
    const j = this.jogador;
    $('hud').classList.toggle('conversa', !viv || !!this.semTela);
    this.marco.poe(viv && !this.semTela ? a : null, a?.raio);
    this.marco.atualiza(this.t, cam.c);
    this.setas.atualiza(viv ? this.trilho : null, this.t);
    const k = (this.nTela = (this.nTela ?? -1) + 1) % 3;
    const fora = v?.grau > 0.12 || v?.rl > 0.12;
    this.hud.atualiza(dt, cam.c, this.w, this.h);
    if (fora || this._grau) this.hud.grau(viv ? v : null);
    this._grau = fora;
    if (k === 0) {
      this.hud.modo({
        veiculo: viv && !this.cartaoAberto ? v : null,
        contexto: this.contexto,
        livre: !j.acao && !j.segura?.parado,
      });
      const T = this.missoes.etapa ? null : this.tarefa;
      this.hud.corrida(T ?? this.missoes.dados, T ?? this.missoes.etapa);
    }
    if (k === 1 && viv)
      this.mapa.desenha(j, cam.cena ? j.yaw : cam.yaw, a, this.rota, LUZ.noite.value, v?.rapidez ?? 0);
    if ((this.tSom = (this.tSom ?? 0) + dt) < 0.045) return;
    const ds = this.tSom;
    this.tSom = 0;
    if (!som.ligado) return;
    let gente = 0;
    for (const p of this.pedestres.gente) if (!p.fora && p.d < 22) gente++;
    som.ambiente(ds, {
      veiculo: v,
      distMar: j.x > VILA_X1 ? max(0, praLonge(j.x, j.z)) + 26 : max(0, BEIRA_MAR - 6 - j.z),
      distQueda: j.x > VILA_X1 ? CACHOEIRAS.reduce((m, c) => min(m, hypot(c.x - j.x, c.z - j.z)), 999) : 999,
      distSirene: this.sirene ?? null,
      gente: limita(gente / 12, 0, 1),
      noite: LUZ.noite.value > 0.6 ? 1 : 0,
      dentro: cam.dentro,
    });
  }
}
