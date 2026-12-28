// Motor de missões. Uma missão é um objeto com etapas; cada tipo de etapa está em ETAPAS.
// Para criar missão nova, normalmente basta escrever dados (ver honesta.js). Outros módulos podem somar tipos: ETAPAS.novo = {...}
import { eventos } from '../nucleo/eventos.js';
import { estado, salva, movimenta, noTeste } from '../nucleo/estado.js';
import { dist2d, limita, valor } from '../nucleo/util.js';
import { CFG } from '../config.js';
import { TIPOS, tipoDe } from './tipos.js';

const { max, min } = Math;
const chegou = (m, p, vel = 4) => {
  const j = m.jogo.jogador;
  return dist2d(j.x, j.z, p.x, p.z) < (p.r ?? 5) && j.rapidez < vel;
};
/** Tempo, avisos no rádio e prazo: serve para qualquer etapa com `tempo`. */
function corre(e, m, dt) {
  const d = m.dados;
  const j = m.jogo.jogador;
  if (e.tempo) d.resta -= dt;
  d.passou += dt;
  e.radio?.forEach((r, i) => {
    if (d.ditos.has(i)) return;
    if (
      (r.em !== undefined && d.passou >= r.em) ||
      (r.restante && d.resta <= r.restante) ||
      (r.perto && dist2d(j.x, j.z, r.perto.x, r.perto.z) < r.perto.r)
    ) {
      d.ditos.add(i);
      m.jogo.hud.radio(r.quem, r.texto);
    }
  });
  if (e.carga?.derrete) d.carga = max(0, d.carga - e.carga.derrete * dt);
  if (e.carga && d.carga <= 0) {
    m.falha(e.falhaCarga ?? `${e.carga.nome} não sobreviveu à viagem.`);
    return false;
  }
  if (e.tempo && d.resta <= 0) {
    m.falha(e.falhaTempo ?? 'O tempo acabou.');
    return false;
  }
  return true;
}
const zera = (e, m) => {
  const d = m.dados;
  d.resta = valor(e.tempo, m) ?? undefined;
  d.total = d.resta;
  d.carga = 100;
  d.passou = 0;
  d.ditos = new Set();
};

/** Cada etapa: inicia(e, m), atualiza(e, m, dt), alvo(e, m) -> ponto do marcador e acao(e, m) -> botão de contexto. */
const ETAPAS = {
  // { tipo:'falar', com:'cida', falas:[...] | (dados, jogo)=>[...], objetivo, auto }
  falar: {
    atualiza(e, m) {
      if (e.auto && m.pertoDe(e.com, 6) && m.jogo.jogador.rapidez < 2.5 && m.jogo.jogador.caidoPor <= 0) m.conversa(e);
    },
    alvo: (e, m) => m.jogo.pessoa(e.com),
    acao(e, m) {
      return m.pertoDe(e.com, 3.7) && m.jogo.jogador.rapidez < 1.5
        ? { rotulo: `FALAR COM ${m.jogo.hud.nome(e.com).toUpperCase()}`, faz: () => m.conversa(e) }
        : null;
    },
  },
  // { tipo:'montar', veiculo:'magrela' }
  montar: {
    inicia(e, m) {
      m.jogo.garanteVeiculo?.(e.veiculo);
    },
    atualiza(e, m) {
      if (m.jogo.jogador.veiculo && (!e.veiculo || m.jogo.jogador.veiculo.id === e.veiculo)) m.proxima();
    },
    alvo: (e, m) => {
      const v = m.jogo.veiculo(e.veiculo) ?? m.jogo.veiculos[0];
      return { x: v.x, z: v.z, alt: 2.1 };
    },
  },
  // { tipo:'levar', destino:{x,z,r}, tempo, carga:{nome, derrete: % por segundo}, radio:[{em|restante|perto, quem, texto}], volta: índice }
  levar: {
    inicia: zera,
    atualiza(e, m, dt) {
      if (corre(e, m, dt) && chegou(m, valor(e.destino, m), 3)) m.proxima();
    },
    alvo: (e, m) => {
      const p = valor(e.destino, m);
      return { ...p, raio: (p.r ?? 5) * 0.7 };
    },
  },
  // { tipo:'ir', destino:{x,z,r}, tempo?, se?(m) }
  ir: {
    inicia: zera,
    atualiza(e, m, dt) {
      if (corre(e, m, dt) && chegou(m, valor(e.destino, m)) && (!e.se || e.se(m))) m.proxima();
    },
    alvo: (e, m) => {
      const p = valor(e.destino, m);
      return { ...p, raio: min(4, (p.r ?? 5) * 0.7) };
    },
  },
  // { tipo:'passar', pontos:[{x,z,r}], tempo?, carga?, livre?, para?, aoPassar?(m, ponto) }
  // circuito (na ordem) ou várias entregas (livre = na ordem que quiser; para = tem que parar em cada uma)
  passar: {
    inicia(e, m) {
      zera(e, m);
      m.dados.faltam = [...valor(e.pontos, m)];
      m.dados.passados = 0;
    },
    proximo(e, m) {
      const l = m.dados.faltam;
      if (!e.livre) return l[0];
      const j = m.jogo.jogador;
      const d = (p) => dist2d(p.x, p.z, j.x, j.z);
      return l.reduce((a, b) => (d(b) < d(a) ? b : a));
    },
    atualiza(e, m, dt) {
      if (!corre(e, m, dt)) return;
      const p = this.proximo(e, m);
      if (!chegou(m, p, e.para ? 3 : 1e3)) return;
      m.dados.faltam.splice(m.dados.faltam.indexOf(p), 1);
      m.dados.passados++;
      e.aoPassar?.(m, p);
      if (!m.dados.faltam.length) m.proxima();
    },
    alvo(e, m) {
      const p = this.proximo(e, m);
      return { naAgua: e.naAgua, ...p, raio: (p.r ?? 5) * 0.7 };
    },
  },
  // { tipo:'fazer', em:{x,z,r}, rotulo, faz?(m, segue), apé?, vel?, semMarco? } — espera o jogador apertar o botão num lugar
  // (vel = até que velocidade vale; semMarco = nada de seta, o lugar tem que ser achado no olho)
  fazer: {
    inicia: zera,
    atualiza(e, m, dt) {
      corre(e, m, dt);
    },
    alvo: (e, m) => {
      if (e.semMarco) return null;
      const p = valor(e.em, m);
      return { ...p, raio: min(2, p.r ?? 2) };
    },
    acao(e, m) {
      const p = valor(e.em, m);
      const j = m.jogo.jogador;
      return !m.ocupada &&
        dist2d(j.x, j.z, p.x, p.z) < (p.r ?? 2.2) &&
        j.rapidez < (e.vel ?? 1.5) &&
        (!e.apé || !j.veiculo)
        ? {
            rotulo: valor(e.rotulo, m),
            faz: () => {
              if (e.faz) {
                m.ocupada = true;
                e.faz(m, () => {
                  m.ocupada = false;
                  m.proxima();
                });
              } else m.proxima();
            },
          }
        : null;
    },
  },
  // { tipo:'esperar', ate(m, dt) => bool, alvo? } — condição livre
  esperar: {
    inicia(e, m) {
      zera(e, m);
    },
    atualiza(e, m, dt) {
      if (corre(e, m, dt) && e.ate(m, dt)) m.proxima();
    },
    alvo: (e, m) => valor(e.alvo, m) ?? null,
  },
  // { tipo:'cena', faz(m, segue) } — corre sozinha e chama segue()
  cena: {
    inicia(e, m) {
      e.faz(m, () => m.proxima());
    },
    alvo: () => null,
  },
};

export class Missoes {
  constructor(jogo, lista) {
    this.jogo = jogo;
    this.lista = lista;
    this.atual = null;
    const meu = (v) => !v || v === jogo.jogador.veiculo;
    eventos.em('solavanco', (e) => meu(e.veiculo) && this.machuca(e.forca * CFG.carga.danoTranco));
    eventos.em('batida', (e) => meu(e.veiculo) && this.machuca(e.forca * CFG.carga.danoBatida));
    eventos.em('grau', (e) => meu(e.veiculo) && this.machuca(CFG.carga.danoGrau * e.dt));
    eventos.em('tombo', (e) => meu(e.veiculo) && this.machuca(CFG.carga.danoTombo));
  }
  get etapa() {
    return this.atual?.etapas[this.atual.i];
  }
  get dados() {
    return this.atual?.dados;
  }
  /** Tira v por cento do que ele está levando, se a etapa tiver carga. */
  machuca(v) {
    const e = this.etapa;
    if (!e?.carga || !e.tempo) return;
    this.dados.carga = limita(this.dados.carga - v, 0, 100);
    if (v > 3) this.jogo.hud.sacode();
  }

  feita(id) {
    return !!estado.missoes[id];
  }
  /** Missões liberadas agora, na ordem em que foram escritas. */
  abertas() {
    if (noTeste()) {
      const vezes = (m) => estado.missoes[m.id]?.vezes ?? 0;
      return [...this.lista].sort((a, b) => vezes(a) - vezes(b));
    } // no teste está tudo aberto; a menos jogada vem primeiro
    return this.lista.filter((m) => (m.repete || !estado.missoes[m.id]) && (!m.requer || m.requer(estado, this.jogo)));
  }
  ofertaDe(id) {
    return this.atual ? null : this.abertas().find((m) => m.quem === id);
  }
  /** O que sugerir a quem está solto no bairro: primeiro história, depois bico. */
  sugestao() {
    if (this.atual || this.parada || noTeste()) return null;
    const a = this.abertas().filter((m) => !m.quieta && tipoDe(m) !== 'rapida');
    return a.find((m) => !m.repete) ?? a[0];
  }
  /** Onde estão as missões abertas agora, juntando as da mesma pessoa: [{ x, z, y, tipo, quem, lista }]. */
  pontos() {
    if (this.atual) return [];
    const l = new Map();
    for (const m of this.abertas()) {
      if (m.quieta && !noTeste()) continue;
      const p = valor(m.onde, this.jogo) ?? this.jogo.pessoa(m.quem);
      if (!p) continue;
      const k = m.quem ?? `${Math.round(p.x)},${Math.round(p.z)}`;
      const t = tipoDe(m);
      const q = l.get(k);
      if (!q) l.set(k, { x: p.x, z: p.z, y: p.y ?? 0, tipo: t, quem: m.quem, lista: [m] });
      else {
        if (TIPOS[t].peso > TIPOS[q.tipo].peso) {
          q.tipo = t;
          q.lista.unshift(m);
        } else q.lista.push(m);
      }
    }
    return [...l.values()];
  }

  inicia(m) {
    if (this.atual?.m === m) return;
    this.atual = { m, i: -1, dados: {}, etapas: null };
    this.ocupada = false;
    this.atual.etapas = typeof m.etapas === 'function' ? m.etapas(this.jogo, this.atual.dados) : m.etapas;
    eventos.emite('missao', { tipo: 'inicio', id: m.id });
    m.aoIniciar?.(this.jogo, this.atual.dados);
    this.proxima();
  }
  proxima() {
    if (this.atual) this._vai(this.atual.i + 1);
  }
  vaiPara(nome) {
    const i = this.atual.etapas.findIndex((e) => e.nome === nome);
    this._vai(i);
  }
  _vai(i) {
    const a = this.atual;
    a.i = i;
    const e = a.etapas[i];
    if (!e) return this._conclui();
    if (e.pula?.(a.dados, this.jogo)) return this._vai(i + 1);
    this.jogo.hud.objetivo(valor(e.objetivo, a.dados), a.m.titulo);
    ETAPAS[e.tipo].inicia?.(e, this);
    if (this.atual !== a || a.i !== i) return;
    e.aoIniciar?.(this);
    if (i === 0 && e.tipo === 'falar' && (!e.longe || this.pertoDe(e.com, 3.7))) this.conversa(e);
  }
  conversa(e) {
    if (this.jogo.dialogo.aberto || this.jogo.cartaoAberto) return;
    const a = this.atual;
    const falas = typeof e.falas === 'function' ? e.falas(this.dados, this.jogo) : e.falas;
    this.jogo.conversa(e.com, falas, () => {
      if (this.atual === a) this.proxima();
    });
  }
  pertoDe(id, r) {
    const p = this.jogo.pessoa(id);
    const j = this.jogo.jogador;
    return !!p && dist2d(p.x, p.z, j.x, j.z) < r;
  }

  atualiza(dt) {
    const e = this.etapa;
    if (e && !this.jogo.dialogo.aberto && !this.parada && !this.ocupada) ETAPAS[e.tipo].atualiza?.(e, this, dt);
  }
  acao() {
    const e = this.etapa;
    return e && !this.parada ? (ETAPAS[e.tipo].acao?.(e, this) ?? null) : null;
  }
  alvo() {
    const e = this.etapa;
    return e ? ETAPAS[e.tipo].alvo(e, this) : null;
  }

  /** Larga a missão sem cartão nem bronca: quem jogava foi viver outra vida. */
  larga() {
    const a = this.atual;
    this.atual = null;
    this.parada = this.ocupada = false;
    if (a) {
      a.m.aoFalhar?.(this.jogo, a.dados);
      this.jogo.hud.objetivo(null);
    }
  }
  falha(motivo, { sozinha = false } = {}) {
    if (!this.atual || this.parada) return;
    const { m, i, etapas, dados } = this.atual;
    this.parada = true;
    eventos.emite('missao', { tipo: 'falha', id: m.id });
    m.aoFalhar?.(this.jogo, dados);
    const larga = () => {
      this.parada = false;
      this.atual = null;
      this.ocupada = false;
      this.jogo.hud.objetivo(null);
      if (m.perde) {
        estado.marcas['perdeu-' + m.id] = estado.tempo.dia;
        salva();
      }
    };
    if (sozinha) return larga(); // preso, por exemplo: não tem cartão
    this.jogo.cartao({
      titulo: 'Não deu',
      texto: motivo,
      tom: 'ruim',
      botoes: [
        ...(m.semVolta
          ? []
          : [
              [
                'Tentar de novo',
                () => {
                  this.parada = false;
                  this.ocupada = false;
                  this.jogo.reposiciona(valor(m.refaz, this.jogo));
                  this._vai(etapas[i].volta ?? 0);
                },
              ],
            ]),
        [m.semVolta ? 'Seguir a vida' : 'Desistir', larga],
      ],
    });
  }
  _conclui() {
    const { m, dados } = this.atual;
    this.atual = null;
    const linhas = m.recompensa?.(dados, this.jogo) ?? [];
    const total = linhas.reduce((s, l) => s + (typeof l[1] === 'number' ? l[1] : 0), 0);
    const reg = (estado.missoes[m.id] ??= { vezes: 0, melhor: 0 });
    reg.vezes++;
    reg.melhor = max(reg.melhor, total);
    reg.dia = estado.tempo.dia;
    if (!m.repete) estado.vida[m.vida] = (estado.vida[m.vida] ?? 0) + 1;
    if (total) movimenta(total, m.titulo, m.vida);
    m.aoConcluir?.(dados, this.jogo);
    salva();
    this.jogo.hud.objetivo(null);
    eventos.emite('missao', { tipo: 'fim', id: m.id, vida: m.vida, carreira: m.carreira, repete: !!m.repete, dados });
    const fim = valor(m.fim, dados, this.jogo);
    if (fim === false) return m.depois?.(this.jogo, dados);
    this.jogo.cartao({
      titulo: fim?.titulo ?? 'Missão cumprida',
      texto: fim?.texto,
      linhas,
      total: linhas.length ? total : undefined,
      tom: fim?.tom ?? 'bom',
      botoes: [[fim?.botao ?? 'Continuar', () => m.depois?.(this.jogo, dados)]],
    });
  }
}
