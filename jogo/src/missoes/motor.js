// Motor de missões. Uma missão é um objeto com etapas; cada tipo de etapa está em ETAPAS.
// Para criar missão nova, normalmente basta escrever dados (ver honesta.js).
import { eventos } from '../nucleo/eventos.js';
import { estado, salva, movimenta } from '../nucleo/estado.js';
import { dist2d, limita } from '../nucleo/util.js';
import { CFG } from '../config.js';

/** Cada etapa: inicia(e, m), atualiza(e, m, dt) e alvo(e, m) -> ponto do marcador. */
export const ETAPAS = {
  // { tipo:'falar', com:'cida', falas:[...] | (dados)=>[...], objetivo, auto }
  falar: {
    atualiza(e, m) { if (e.auto && m.pertoDe(e.com, 7) && m.jogo.jogador.rapidez < 2.5) m.conversa(e); },
    alvo: (e, m) => m.jogo.pessoa(e.com),
    acao(e, m) { return m.pertoDe(e.com, 3.4) && m.jogo.jogador.rapidez < 1.5 ? { rotulo: `FALAR COM ${m.jogo.pessoa(e.com).nome.toUpperCase()}`, faz: () => m.conversa(e) } : null; },
  },
  // { tipo:'montar', veiculo:'baguete' }
  montar: {
    atualiza(e, m) { if (m.jogo.jogador.veiculo?.id === e.veiculo) m.proxima(); },
    alvo: (e, m) => { const v = m.jogo.veiculo(e.veiculo); return { x: v.x, z: v.z, alt: 2.1 }; },
  },
  // { tipo:'levar', destino:{x,z}, tempo, carga:{nome}, radio:[{em|restante|perto, quem, texto}], volta: índice }
  levar: {
    inicia(e, m) { const d = m.dados; d.resta = typeof e.tempo === 'function' ? e.tempo(m) : e.tempo; d.total = d.resta; d.carga = 100; d.ditos = new Set(); d.grau = 0; },
    atualiza(e, m, dt) {
      const d = m.dados, j = m.jogo.jogador; d.resta -= dt;
      e.radio?.forEach((r, i) => {
        if (d.ditos.has(i)) return;
        if ((r.em && d.total - d.resta >= r.em) || (r.restante && d.resta <= r.restante) || (r.perto && dist2d(j.x, j.z, r.perto.x, r.perto.z) < r.perto.r)) { d.ditos.add(i); m.jogo.hud.radio(r.quem, r.texto); }
      });
      if (d.carga <= 0) return m.falha(e.falhaCarga ?? `${e.carga.nome} não sobreviveu à viagem.`);
      if (d.resta <= 0) return m.falha(e.falhaTempo ?? 'O tempo acabou.');
      const p = e.destino; if (dist2d(j.x, j.z, p.x, p.z) < (p.r ?? 5) && j.rapidez < 3) m.proxima();
    },
    alvo: (e) => ({ ...e.destino, raio: (e.destino.r ?? 5) * 0.7 }),
  },
  // { tipo:'ir', destino:{x,z,r} }
  ir: {
    atualiza(e, m) { const j = m.jogo.jogador, p = e.destino; if (dist2d(j.x, j.z, p.x, p.z) < (p.r ?? 5) && j.rapidez < 4) m.proxima(); },
    alvo: (e) => ({ ...e.destino, raio: (e.destino.r ?? 5) * 0.7 }),
  },
};

export class Missoes {
  constructor(jogo, lista) {
    this.jogo = jogo; this.lista = lista; this.atual = null;
    const meu = (v) => !v || v === jogo.jogador.veiculo;
    eventos.em('solavanco', (e) => meu(e.veiculo) && this._machuca(e.forca * CFG.carga.danoTranco));
    eventos.em('batida', (e) => meu(e.veiculo) && this._machuca(e.forca * CFG.carga.danoBatida));
    eventos.em('grau', (e) => meu(e.veiculo) && this._machuca(CFG.carga.danoGrau * e.dt));
    eventos.em('tombo', () => this._machuca(CFG.carga.danoTombo));
  }
  get etapa() { return this.atual?.etapas[this.atual.i]; }
  get dados() { return this.atual?.dados; }

  _machuca(v) {
    const e = this.etapa; if (e?.tipo !== 'levar' || !e.carga) return;
    this.dados.carga = limita(this.dados.carga - v, 0, 100);
    if (v > 3) this.jogo.hud.sacode();
  }

  /** Missões liberadas agora, na ordem em que foram escritas. */
  abertas() { return this.lista.filter((m) => (m.repete || !estado.missoes[m.id]) && (!m.requer || m.requer(estado))); }
  ofertaDe(id) { return this.atual ? null : this.abertas().find((m) => m.quem === id); }
  /** O que sugerir a quem está solto no bairro. */
  sugestao() { return this.atual ? null : this.abertas()[0]; }

  inicia(m) {
    this.atual = { m, i: -1, dados: {}, etapas: typeof m.etapas === 'function' ? m.etapas(this.jogo) : m.etapas };
    eventos.emite('missao', { tipo: 'inicio', id: m.id });
    this.proxima();
  }
  proxima() { this._vai(this.atual.i + 1); }
  _vai(i) {
    const a = this.atual; a.i = i; const e = a.etapas[i];
    if (!e) return this._conclui();
    this.jogo.hud.objetivo(e.objetivo, a.m.titulo);
    ETAPAS[e.tipo].inicia?.(e, this);
    e.aoIniciar?.(this);
    if (i === 0 && e.tipo === 'falar') this.conversa(e);
  }
  conversa(e) {
    if (this.jogo.dialogo.aberto) return;
    const falas = typeof e.falas === 'function' ? e.falas(this.dados, this.jogo) : e.falas;
    this.jogo.conversa(e.com, falas, () => this.proxima());
  }
  pertoDe(id, r) { const p = this.jogo.pessoa(id), j = this.jogo.jogador; return dist2d(p.x, p.z, j.x, j.z) < r; }

  atualiza(dt) { const e = this.etapa; if (e && !this.jogo.dialogo.aberto && !this.parada) ETAPAS[e.tipo].atualiza?.(e, this, dt); }
  acao() { const e = this.etapa; return e ? ETAPAS[e.tipo].acao?.(e, this) ?? null : null; }
  alvo() {
    const e = this.etapa; if (e) return ETAPAS[e.tipo].alvo(e, this);
    const s = this.sugestao(); return s ? this.jogo.pessoa(s.quem) : null;
  }

  falha(motivo) {
    const { m, i, etapas } = this.atual; this.parada = true;
    eventos.emite('missao', { tipo: 'falha', id: m.id });
    this.jogo.cartao({ titulo: 'Não deu', texto: motivo, tom: 'ruim', botoes: [
      ['Tentar de novo', () => { this.parada = false; this.jogo.reposiciona(m.refaz); this._vai(etapas[i].volta ?? 0); }],
      ['Desistir', () => { this.parada = false; this.atual = null; this.jogo.hud.objetivo(null); }],
    ] });
  }
  _conclui() {
    const { m, dados } = this.atual; this.atual = null;
    const linhas = m.recompensa?.(dados, this.jogo) ?? [], total = linhas.reduce((s, l) => s + l[1], 0);
    const reg = (estado.missoes[m.id] ??= { vezes: 0, melhor: 0 }); reg.vezes++; reg.melhor = Math.max(reg.melhor, total);
    if (!m.repete) estado.vida[m.vida]++;
    if (total) movimenta(total, m.titulo, m.vida); else salva();
    m.aoConcluir?.(dados, this.jogo);
    this.jogo.hud.objetivo(null);
    eventos.emite('missao', { tipo: 'fim', id: m.id });
    this.jogo.cartao({ titulo: m.fim?.titulo ?? 'Missão cumprida', texto: m.fim?.texto, linhas, total, tom: 'bom', botoes: [[m.fim?.botao ?? 'Continuar', () => m.depois?.(this.jogo)]] });
  }
}
