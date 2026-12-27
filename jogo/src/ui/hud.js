// Interface por cima do 3D. Só DOM; nenhuma regra de jogo mora aqui.
import * as THREE from 'three';
import { reais, relogio, limita } from '../nucleo/util.js';
import { som } from '../nucleo/som.js';
import { PERSONAGENS } from '../atores/personagens.js';
import { estado, salva } from '../nucleo/estado.js';
import { CFG } from '../config.js';

const $ = (id) => document.getElementById(id);
const v3 = new THREE.Vector3();
const troca = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };
const mostra = (el, sim) => { if (el.hidden === !!sim) el.hidden = !sim; };

export class Hud {
  constructor() {
    this.nomeCliente = 'Cliente';
    this.baloes = Array.from({ length: 3 }, () => { const e = document.createElement('div'); e.className = 'balao'; e.hidden = true; $('baloes').append(e); return { e, ate: 0, quem: null }; });
    this.t = 0; this.saldo = estado.dinheiro; this.fila = []; this.radioAte = 0; this.avisoAte = 0;
    troca($('dinheiro'), reais(estado.dinheiro));
  }
  nome(id) { return id === 'cliente' ? this.nomeCliente : PERSONAGENS[id]?.nome ?? id; }

  objetivo(texto, titulo) {
    mostra($('objetivo'), texto); if (!texto) return;
    troca($('obj-titulo'), titulo ?? ''); mostra($('obj-titulo'), titulo); troca($('obj-texto'), texto);
  }
  corrida(d, etapa) {
    const viva = etapa?.tipo === 'levar'; mostra($('obj-corrida'), viva); if (!viva) return;
    troca($('tempo'), relogio(d.resta)); $('tempo').classList.toggle('pouco', d.resta < 20);
    troca($('carga-nome'), etapa.carga.nome); $('carga-nivel').style.width = d.carga.toFixed(0) + '%';
    $('carga-nivel').style.background = d.carga > 65 ? '#2f9a63' : d.carga > 35 ? '#e9a21f' : '#d8433b';
  }
  sacode() { const e = $('carga'); e.classList.remove('sacode'); void e.offsetWidth; e.classList.add('sacode'); }

  modo({ veiculo, contexto }) {
    mostra($('b-pular'), !veiculo); mostra($('b-acel'), veiculo); mostra($('b-freio'), veiculo); mostra($('b-buzina'), veiculo); mostra($('b-grau'), veiculo?.tipo === 'moto');
    const vel = $('velocidade'); mostra(vel, veiculo); if (veiculo) troca(vel.firstElementChild, String(Math.round(veiculo.rapidez * 3.6)));
    const c = $('contexto'); mostra(c, contexto); if (contexto) troca($('contexto-texto'), contexto.rotulo);
  }
  grau(v) {
    const on = v && v.grau > 0.12; mostra($('grau'), on); if (!on) return;
    const G = CFG.grau, g = (x) => limita(x / G.limite, 0, 1) * 180;
    $('grau-agulha').setAttribute('transform', `rotate(${g(v.grau)} 60 60)`);
    troca($('grau-tempo'), v.tempoGrau.toFixed(1).replace('.', ',') + ' s');
    $('grau').classList.toggle('bom', v.grau > G.zona[0] && v.grau < G.zona[1]);
  }

  aviso(texto, seg = 3) { this.fila.push([texto, seg]); }
  radio(quem, texto) { troca($('radio-quem'), this.nome(quem)); troca($('radio-texto'), texto); mostra($('radio'), true); this.radioAte = this.t + 5; som.fala(PERSONAGENS[quem]?.tom ?? 220); }
  balao(quem, texto, alt = 2.05, dur = 3) {
    if (this.baloes.some((b) => b.quem === quem && b.ate > this.t)) return;
    const b = this.baloes.reduce((m, o) => (o.ate < m.ate ? o : m)); b.quem = quem; b.alt = alt; b.ate = this.t + dur; b.e.textContent = texto;
  }

  atualiza(dt, cam, w, h) {
    this.t += dt;
    if (this.saldo !== estado.dinheiro) { const d = estado.dinheiro - this.saldo; this.saldo = Math.abs(d) < 60 ? estado.dinheiro : Math.round(this.saldo + d * Math.min(1, dt * 5)); troca($('dinheiro'), reais(this.saldo)); }
    if (this.t > this.avisoAte) { const n = this.fila.shift(); mostra($('aviso'), n); if (n) { troca($('aviso'), n[0]); this.avisoAte = this.t + n[1]; } }
    if (this.t > this.radioAte) mostra($('radio'), false);
    for (const b of this.baloes) {
      if (b.ate <= this.t || !b.quem) { mostra(b.e, false); continue; }
      v3.set(b.quem.x, (b.quem.y ?? 0) + b.alt, b.quem.z).project(cam);
      const some = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1; mostra(b.e, !some);
      if (!some) b.e.style.transform = `translate(${((v3.x + 1) * w) / 2}px,${((1 - v3.y) * h) / 2}px) translate(-50%,-100%)`;
    }
  }
}

/** Conversa com texto correndo e escolhas que viram marcas na história. */
export class Dialogo {
  constructor(hud) {
    this.hud = hud; this.aberto = false; this.falas = []; this.fala = null; this.falante = null;
    $('dialogo').addEventListener('pointerup', (e) => { if (!e.target.closest('button')) this.avanca(); });
  }
  abre(falas, aoFim) { this.falas = [...falas]; this.aoFim = aoFim; this.aberto = true; mostra($('dialogo'), true); this._proxima(); }
  _proxima() {
    const f = this.falas.shift();
    if (!f) { this.aberto = false; this.falante = null; this.fala = null; mostra($('dialogo'), false); this.aoFim?.(); return; }
    this.fala = f; $('opcoes').replaceChildren();
    if (f.opcoes) {
      this.falante = null; troca($('dialogo-quem'), 'Nando'); troca($('dialogo-texto'), 'O que você responde?'); this.n = 1e9; mostra($('dialogo-seta'), false);
      f.opcoes.forEach((o) => { const b = document.createElement('button'); b.textContent = o.texto; b.addEventListener('click', () => this.escolhe(o)); $('opcoes').append(b); });
      return;
    }
    mostra($('dialogo-seta'), true); this.falante = f.quem; this.n = 0; this.bip = 0;
    troca($('dialogo-quem'), this.hud.nome(f.quem)); $('dialogo').dataset.lado = f.quem === 'nando' ? 'eu' : 'outro'; $('dialogo-texto').textContent = '';
  }
  escolhe(o) { som.clique(); estado.marcas[this.fala.marca] = o.valor; salva(); this.falas.unshift(...(o.resposta ?? [])); this._proxima(); }
  avanca() {
    if (!this.aberto || this.fala.opcoes) return;
    if (this.n < this.fala.texto.length) { this.n = 1e9; $('dialogo-texto').textContent = this.fala.texto; } else { som.clique(); this._proxima(); }
  }
  atualiza(dt) {
    if (!this.aberto || !this.fala?.texto || this.n >= this.fala.texto.length) return;
    this.n += dt * 48; const n = Math.min(this.fala.texto.length, Math.floor(this.n));
    $('dialogo-texto').textContent = this.fala.texto.slice(0, n);
    if (n - this.bip >= 3) { this.bip = n; som.fala(PERSONAGENS[this.fala.quem]?.tom ?? 240); }
  }
}

export function cartao({ titulo, texto, linhas = [], total, tom, botoes }, aoFechar) {
  const c = $('cartao'); c.dataset.tom = tom; troca($('cartao-titulo'), titulo); troca($('cartao-texto'), texto ?? ''); mostra($('cartao-texto'), texto);
  $('cartao-linhas').replaceChildren(...[...linhas, ...(linhas.length > 1 ? [['Total', total]] : [])].map(([n, v]) => { const l = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = n; b.textContent = reais(v); l.append(a, b); return l; }));
  $('cartao-botoes').replaceChildren(...botoes.map(([t, fn], i) => { const b = document.createElement('button'); b.textContent = t; b.className = i ? 'fraco' : 'forte'; b.addEventListener('click', () => { som.clique(); mostra(c, false); aoFechar(); fn(); }); return b; }));
  mostra(c, true); $('cartao-botoes').firstElementChild.focus({ preventScroll: true });
}
export { $, mostra, troca };
