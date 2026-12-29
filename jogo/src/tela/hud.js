// Interface por cima do 3D. Só DOM; nenhuma regra de jogo mora aqui.
import * as THREE from 'three';
import { reais, relogio, limita, valor } from '../nucleo/util.js';
import { som } from '../nucleo/som.js';
import { comCapuz, temCapuz } from '../vida/visual.js';
import { PERSONAGENS, EU } from '../gente/personagens.js';
import { estado, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { entrada } from '../nucleo/entrada.js';
import { CFG } from '../config.js';

export const $ = (id) => document.getElementById(id);
const v3 = new THREE.Vector3();
export const troca = (el, texto) => {
  if (el.textContent !== texto) el.textContent = texto;
};
export const mostra = (el, sim) => {
  if (el.hidden === !!sim) el.hidden = !sim;
};
/** cria('b.classe', texto | filhos, { onclick }) */
export const cria = (t, dentro, op) => {
  const [tag, ...c] = t.split('.');
  const e = document.createElement(tag || 'div');
  if (c.length) e.className = c.join(' ');
  if (Array.isArray(dentro)) e.append(...dentro.filter((x) => x != null && x !== false));
  else if (dentro != null) e.textContent = dentro;
  if (op) Object.assign(e, op);
  return e;
};
export const hora = (h) => {
  const m = Math.floor((((h % 24) + 24) % 24) * 60 + 1e-6);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor((m % 60) / 5) * 5).padStart(2, '0');
};

export class Hud {
  constructor() {
    this.nomeCliente = 'Cliente';
    this.t = 0;
    this.saldo = estado.dinheiro;
    this.fila = [];
    this.radioResta = 0;
    this.objResta = 0;
    this.objT = null;
    this.avisoAte = 0;
    this.apAte = 0;
    this.baloes = Array.from({ length: 4 }, () => {
      const e = cria('div.balao');
      e.hidden = true;
      $('baloes').append(e);
      return { e, ate: 0, quem: null };
    });
    this.raiz = $('hud');
    this.aneis = { fome: $('v-fome'), aperto: $('v-aperto'), cabeca: $('v-cabeca') };
    troca($('dinheiro'), reais(estado.dinheiro));
    this.alfinetes = Array.from({ length: 4 }, () => {
      const e = cria('div.pino', [cria('i'), cria('small')]);
      e.hidden = true;
      $('baloes').append(e);
      return { e, p: null };
    });
  }
  nome(id) {
    return id === 'cliente' ? this.nomeCliente : (PERSONAGENS[id]?.nome ?? id);
  }

  /** A missão mora numa plaquinha no canto. O texto passa como legenda embaixo quando muda, ou quando ele toca na plaquinha. */
  objetivo(texto, titulo) {
    mostra($('objetivo'), texto);
    if (!texto) {
      this.objT = null;
      this.objResta = 0;
      return;
    }
    troca($('obj-titulo'), titulo || 'Agora');
    if (texto !== this.objT) {
      this.objT = texto;
      troca($('obj-texto'), texto);
      this.lembra();
    }
  }
  lembra() {
    if (this.objT) this.objResta = 4.5 + this.objT.length * 0.055;
  }
  corrida(d, etapa) {
    const viva = etapa && d?.resta !== undefined && etapa.tempo;
    mostra($('obj-corrida'), viva);
    if (!viva) return;
    troca($('tempo'), relogio(d.resta));
    $('tempo').classList.toggle('pouco', d.resta < 20);
    mostra($('carga'), etapa.carga);
    if (!etapa.carga) return;
    troca($('carga-nome'), etapa.carga.nome);
    $('carga-nivel').style.width = d.carga.toFixed(0) + '%';
    $('carga-nivel').style.background = d.carga > 65 ? '#57b36a' : d.carga > 35 ? '#f2b632' : '#e0483f';
  }
  sacode() {
    const e = $('carga');
    e.classList.remove('sacode');
    void e.offsetWidth;
    e.classList.add('sacode');
  }

  modo({ veiculo: v, contexto, livre = true }) {
    const m = v?.tipo === 'moto';
    const eu = v && !v.guia;
    const motor = v?.motorizado && !v.barco;
    this.raiz.classList.toggle('dirigindo', !!v);
    mostra($('b-pular'), !v && livre);
    mostra($('b-corre'), !v && livre);
    mostra($('b-acel'), eu);
    mostra($('b-freio'), eu);
    mostra($('b-buzina'), eu);
    mostra($('b-grau'), eu && m);
    mostra($('b-mao'), eu && (!v.barco || v.jet));
    if (v && this.eMoto !== m) {
      this.eMoto = m;
      $('b-mao-uso').setAttribute('href', m ? '#i-rl' : '#i-mao');
      $('b-mao').setAttribute('aria-label', m ? 'Freio da frente (RL)' : 'Freio de mão');
    }
    const roda = eu && (v.tipo === 'carro' || (v.barco && !v.jet)) && estado.opcoes.volante;
    mostra($('setas'), eu && !roda);
    mostra($('volante'), roda);
    if (!roda && entrada._roda.id !== null) entrada._roda.zera?.();
    mostra($('b-capuz'), temCapuz());
    $('b-capuz').classList.toggle('liga', comCapuz());
    mostra($('painel'), v);
    if (v) {
      troca($('vel'), String(Math.round(v.rapidez * 3.6)));
      mostra($('marcha').parentElement, motor);
      mostra($('tanque'), motor || (v.barco && eu));
      if (v.barco) {
        $('tanque-nivel').style.width = (v.combustivel * 100).toFixed(0) + '%';
        $('tanque').classList.toggle('pouco', v.combustivel < 0.15);
      }
      if (motor) {
        troca($('marcha'), v.marcha < 0 ? 'R' : v.marcha === 0 ? 'N' : String(v.marcha));
        $('tanque-nivel').style.width = (v.combustivel * 100).toFixed(0) + '%';
        $('tanque').classList.toggle('pouco', v.combustivel < 0.15);
      }
    }
    const c = $('contexto');
    mostra(c, contexto);
    if (contexto) troca($('contexto-texto'), contexto.rotulo);
  }
  grau(v) {
    if (!v || (v.grau <= 0.12 && v.rl <= 0.12)) return this.ponteiro(null);
    const rl = v.rl > 0;
    const G = rl ? CFG.grau.rl : CFG.grau;
    const a = rl ? v.rl : v.grau;
    this.ponteiro({
      k: a / G.limite,
      texto: (rl ? 'RL ' : '') + (rl ? v.tempoRl : v.tempoGrau).toFixed(1).replace('.', ',') + ' s',
      bom: a > G.zona[0] && a < G.zona[1],
    });
  }
  /** Número grande no meio da tela: largada, contagem. */
  contagem(texto) {
    const e = $('contagem');
    troca(e, texto);
    e.hidden = true;
    void e.offsetWidth;
    mostra(e, true);
    clearTimeout(this.tConta);
    this.tConta = setTimeout(() => mostra(e, false), 820);
  }
  /** O mostrador redondo: k de 0 a 1, com a faixa boa entre 0,46 e 0,84. Serve ao grau e à linha de pesca. */
  ponteiro(o) {
    mostra($('grau'), o);
    this.raiz.classList.toggle('mostrador', !!o); // a legenda sobe para não ficar embaixo dele
    if (!o) return;
    $('grau-agulha').setAttribute('transform', `rotate(${limita(o.k, 0, 1) * 180} 60 60)`);
    troca($('grau-tempo'), o.texto);
    $('grau').classList.toggle('bom', o.bom);
  }
  /** Barras do corpo: fome (cheia = bem), aperto (cheia = mal), cabeça (cheia = bem). */
  corpo({ fome, aperto, cabeca }) {
    const p = (e, v, mal, k) => {
      e.style.setProperty('--p', Math.round(v));
      e.style.setProperty('--k', k);
      e.classList.toggle('alerta', mal);
    };
    p(this.aneis.fome, fome, fome < 18, fome < 30 ? '#ffb27a' : '#f3f1ec');
    p(this.aneis.aperto, aperto, aperto > 86, aperto > 70 ? '#ffb27a' : '#9fc7e8');
    p(this.aneis.cabeca, cabeca, cabeca < 16, cabeca < 32 ? '#ffb27a' : cabeca > 70 ? '#9be6a8' : '#e6d9a8');
  }
  procurado(nivel, visto) {
    mostra($('procurado'), nivel > 0.5);
    if (nivel <= 0.5) return;
    $('procurado-nivel').style.width = limita(nivel, 0, 100).toFixed(0) + '%';
    $('procurado').classList.toggle('visto', !!visto);
  }
  relogio(h) {
    troca($('relogio'), hora(h));
  }
  rua(n) {
    troca($('rua'), n ?? '');
  }
  /** Alfinete em cima de quem tem missão, só de perto. */
  pinos(l) {
    this.alfinetes.forEach((a, i) => {
      const p = (a.p = l[i] ?? null);
      if (!p) return mostra(a.e, false);
      if (a.svg !== p.svg) {
        a.svg = p.svg;
        a.e.firstChild.innerHTML = `<svg viewBox="0 0 24 24">${p.svg}</svg>`;
      }
      a.e.firstChild.style.background = p.cor;
      troca(a.e.lastChild, p.d > 7 ? Math.round(p.d) + ' m' : '');
    });
  }
  recados(n) {
    mostra($('recados'), n);
    if (n) troca($('recados'), n > 9 ? '9+' : String(n));
  }

  aviso(texto, seg = 3) {
    if (this.fila.length < 4 && this.fila[this.fila.length - 1]?.[0] !== texto) this.fila.push([texto, seg]);
  }
  radio(quem, texto) {
    troca($('radio-quem'), this.nome(quem));
    troca($('radio-texto'), texto);
    this.radioResta = 3 + texto.length * 0.045;
    som.fala(PERSONAGENS[quem]?.tom ?? 220);
  }
  balao(quem, texto, alt = 2.05, dur = 3) {
    if (this.baloes.some((b) => b.quem === quem && b.ate > this.t)) return;
    const b = this.baloes.reduce((m, o) => (o.ate < m.ate ? o : m));
    b.quem = quem;
    b.alt = alt;
    b.ate = this.t + dur;
    b.e.textContent = texto;
  }
  /** Letreiro de quem acabou de entrar na sua história. */
  apresenta(id) {
    const p = PERSONAGENS[id];
    if (!p || estado.celular.vistos['gente-' + id]) return;
    estado.celular.vistos['gente-' + id] = 1;
    salva();
    this.letreiro(p.nome, p.quem);
  }
  letreiro(a, b, seg = 3.6) {
    troca($('ap-nome'), a);
    troca($('ap-quem'), b);
    const e = $('apresenta');
    this.apFala = !$('dialogo').hidden;
    e.classList.toggle('legenda', !this.apFala);
    e.hidden = true;
    void e.offsetWidth;
    mostra(e, true);
    this.apAte = this.t + seg;
  }

  atualiza(dt, cam, w, h) {
    this.t += dt;
    if (this.saldo !== estado.dinheiro) {
      const d = estado.dinheiro - this.saldo;
      this.saldo = Math.abs(d) < 60 ? estado.dinheiro : Math.round(this.saldo + d * Math.min(1, dt * 5));
      const quanto =
        Math.abs(this.saldo) < 1e6 ? reais(this.saldo) : reais(Math.round(this.saldo / 100) * 100).slice(0, -3);
      troca($('dinheiro'), quanto);
      $('dinheiro').classList.toggle('gordo', quanto.length > 10);
    }
    if (this.t > this.avisoAte) {
      const n = this.fila.shift();
      mostra($('aviso'), n);
      if (n) {
        troca($('aviso'), n[0]);
        this.avisoAte = this.t + n[1];
      }
    } // uma coisa de cada vez no meio da tela: o letreiro da pessoa, depois o recado, depois o que a missão pede
    const conversa = this.raiz.classList.contains('conversa');
    const ap = this.t < this.apAte && !(this.apFala && $('dialogo').hidden);
    if (!ap) mostra($('apresenta'), false);
    if (this.radioResta > 0 && !conversa && !ap) this.radioResta -= dt;
    const rad = this.radioResta > 0 && !ap;
    mostra($('radio'), rad);
    if (this.objResta > 0 && !conversa && !ap && !rad) this.objResta -= dt;
    mostra($('obj-texto'), this.objResta > 0 && !ap && !rad);
    for (const a of this.alfinetes) {
      const p = a.p;
      if (!p) continue;
      v3.set(p.x, p.y, p.z).project(cam);
      const some =
        v3.z > 1 ||
        Math.abs(v3.x) > 1 ||
        Math.abs(v3.y) > 0.96 ||
        this.baloes.some((b) => b.ate > this.t && b.quem && Math.hypot(b.quem.x - p.x, b.quem.z - p.z) < 1);
      mostra(a.e, !some);
      if (!some)
        a.e.style.transform = `translate(${(((v3.x + 1) * w) / 2).toFixed(1)}px,${(((1 - v3.y) * h) / 2).toFixed(1)}px) translate(-50%,-100%)`;
    }
    for (const b of this.baloes) {
      if (b.ate <= this.t || !b.quem) {
        mostra(b.e, false);
        continue;
      }
      v3.set(b.quem.x, (b.quem.y ?? 0) + b.alt, b.quem.z).project(cam);
      const some = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1;
      mostra(b.e, !some);
      if (!some)
        b.e.style.transform = `translate(${((v3.x + 1) * w) / 2}px,${((1 - v3.y) * h) / 2}px) translate(-50%,-100%)`;
    }
  }
}

/** Escurece a tela, troca o que tiver que trocar no escuro e clareia. */
export function cortina(texto, noEscuro, aoVoltar, seg = 1.1) {
  const c = $('cortina');
  troca($('cortina-texto'), texto ?? '');
  c.classList.add('fecha');
  cortina.fechada = true;
  setTimeout(() => {
    try {
      noEscuro?.();
    } finally {
      setTimeout(
        () => {
          c.classList.remove('fecha');
          cortina.fechada = false;
          aoVoltar?.();
        },
        seg * 1000 + (texto ? Math.min(2600, texto.length * 34) : 0),
      );
    }
  }, 580);
}

/** Conversa com texto correndo e escolhas que viram marcas na história.
 *  Fala: { quem, texto } ou { marca, opcoes: [{ valor, texto, nota, se, resposta: [falas], faz() }] } ou { faz() }. */
export class Dialogo {
  constructor(hud) {
    this.hud = hud;
    this.aberto = false;
    this.falas = [];
    this.fala = null;
    this.falante = null;
    $('dialogo').addEventListener('pointerup', (e) => {
      if (!e.target.closest('button')) this.avanca();
    });
  }
  abre(falas, aoFim) {
    this.falas = [...falas];
    this.aoFim = aoFim;
    this.aberto = true;
    mostra($('dialogo'), true);
    this._proxima();
  }
  _proxima() {
    const f = this.falas.shift();
    if (!f) {
      this.aberto = false;
      this.falante = null;
      this.fala = null;
      mostra($('dialogo'), false);
      const fim = this.aoFim;
      this.aoFim = null;
      fim?.();
      return;
    }
    if (typeof f === 'function') {
      const n = f();
      if (Array.isArray(n)) this.falas.unshift(...n);
      return this._proxima();
    }
    this.fala = f;
    $('opcoes').replaceChildren();
    $('dialogo').classList.toggle('escolha', !!f.opcoes);
    if (f.opcoes) {
      this.falante = null;
      troca($('dialogo-quem'), f.titulo ?? EU.nome);
      troca($('dialogo-texto'), f.texto ?? 'O que você faz?');
      this.n = 1e9;
      mostra($('dialogo-seta'), false);
      f.opcoes
        .filter((o) => !o.se || o.se())
        .forEach((o) =>
          $('opcoes').append(
            cria('button', [o.texto, o.nota && cria('small', valor(o.nota))], {
              onclick: () => this.escolhe(o),
              disabled: !!o.trava?.(),
            }),
          ),
        );
      return;
    }
    mostra($('dialogo-seta'), true);
    this.falante = f.quem;
    this.n = 0;
    this.bip = 0;
    f.texto = valor(f.texto);
    troca($('dialogo-quem'), this.hud.nome(f.quem));
    $('dialogo-texto').textContent = '';
    if (f.quem !== 'icaro') this.hud.apresenta(f.quem);
    eventos.emite('falou', { quem: f.quem, texto: f.texto });
  }
  escolhe(o) {
    som.clique();
    const m = this.fala.marca;
    if (m) {
      estado.marcas[m] = o.valor;
      salva();
      eventos.emite('escolha', { marca: m, opcao: o.valor });
    }
    const extra = o.faz?.();
    this.falas.unshift(...(valor(o.resposta) ?? []), ...(Array.isArray(extra) ? extra : []));
    if (o.acaba) this.falas = this.falas.slice(0, (valor(o.resposta) ?? []).length);
    this._proxima();
  }
  avanca() {
    if (!this.aberto || !this.fala || this.fala.opcoes) return;
    if (this.n < this.fala.texto.length) {
      this.n = 1e9;
      $('dialogo-texto').textContent = this.fala.texto;
    } else {
      som.clique();
      this._proxima();
    }
  }
  atualiza(dt) {
    if (!this.aberto || !this.fala?.texto || this.fala.opcoes || this.n >= this.fala.texto.length) return;
    this.n += dt * 46;
    const n = Math.min(this.fala.texto.length, Math.floor(this.n));
    $('dialogo-texto').textContent = this.fala.texto.slice(0, n);
    if (n - this.bip >= 3 && !eventos.vozAberta) {
      this.bip = n;
      som.fala(this.fala.quem === 'icaro' ? 178 : (PERSONAGENS[this.fala.quem]?.tom ?? 240));
    }
  }
}

export function cartao({ titulo, texto, linhas = [], total, tom, botoes }, aoFechar) {
  const c = $('cartao');
  c.dataset.tom = tom;
  troca($('cartao-titulo'), titulo);
  troca($('cartao-texto'), texto ?? '');
  mostra($('cartao-texto'), texto);
  $('cartao-linhas').replaceChildren(
    ...[...linhas, ...(linhas.length > 1 && total !== undefined ? [['Total', total]] : [])].map(([n, v]) =>
      cria('div', [cria('span', n), cria('b', typeof v === 'number' ? reais(v) : v)]),
    ),
  );
  $('cartao-botoes').replaceChildren(
    ...botoes.map(([t, fn], i) =>
      cria(i ? 'button.fraco' : 'button.forte', t, {
        onclick: () => {
          som.clique();
          mostra(c, false);
          aoFechar?.();
          fn?.();
        },
      }),
    ),
  );
  mostra(c, true);
  $('cartao-botoes').firstElementChild.focus({ preventScroll: true });
}

/** Folha grande por cima do jogo (loja, guarda-roupa, celular em telas pequenas). Devolve { corpo, fecha }. */
export function folha(titulo, conteudo, { aoFechar, classe = '', fechar = 'Fechar', pe = null } = {}) {
  const t = $('tela');
  const corpo = cria('div.corpo');
  const fecha = () => {
    mostra(t, false);
    t.replaceChildren();
    folha.aberta = null;
    som.clique();
    aoFechar?.();
  };
  t.replaceChildren(
    cria('div.folha.rola' + (classe ? '.' + classe : ''), [
      cria('header', [cria('h2', titulo), cria('button.fecha', fechar, { onclick: fecha })]),
      corpo,
      pe && cria('footer', [pe]),
    ]),
  );
  corpo.append(...[conteudo].flat().filter(Boolean));
  mostra(t, true);
  return (folha.aberta = { corpo, fecha, raiz: t });
}
