// Mapa de tela cheia: arrasta, aproxima com dois dedos, mostra tudo que está aberto para fazer e marca para onde ir.
// O jogo fica parado enquanto ele está aberto.
import { estado, salva, noTeste } from '../nucleo/estado.js';
import { som } from '../nucleo/som.js';
import { LOCAIS, MUNDO, RUAS, ZONAS, XS, ZS, BEIRA_MAR, ruaEm, zonaEm } from '../mundo/mapa/mapa.js';
import { rota } from '../mundo/mapa/gps.js';
import { dist2d, limita, valor } from '../nucleo/util.js';
import { TIPOS, tipoDe } from '../missoes/tipos.js';
import { ICONE, QUAL } from './minimapa.js';
import { $, cria, mostra } from './hud.js';

const { PI, abs, min, max, round, hypot } = Math;
const LARG = MUNDO.x1 - MUNDO.x0;
const ALT = MUNDO.z1 - MUNDO.z0;
const FIM = BEIRA_MAR; // FIM = linha da água
const GRUPOS = {
  ...Object.fromEntries(Object.entries(TIPOS).map(([id, t]) => [id, { nome: t.curto, cor: t.cor }])),
  lugares: { nome: 'Lugares', cor: '#8a9099' },
  lojas: { nome: 'Lojas', cor: '#5d7f8c' },
};
const DA_LOJA = {
  padaria: 'comida',
  mercado: 'sacola',
  bar: 'bar',
  lanche: 'comida',
  acai: 'comida',
  farmacia: 'cruz',
  roupa: 'roupa',
  barbearia: 'tesoura',
  salao: 'tesoura',
  oficina: 'oficina',
  construcao: 'oficina',
  lan: 'estrela',
  pousada: 'casa',
  saude: 'cruz',
  delegacia: 'escudo',
  adega: 'bar',
  banco: 'dinheiro',
  autoescola: 'carro',
  vendinha: 'sacola',
  feira: 'comida',
  cafe: 'comida',
  restaurante: 'comida',
  grife: 'roupa',
  banca: 'roupa',
  usados: 'moto',
  carros: 'carro',
};
const metros = (d) => (d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : max(10, round(d / 10) * 10) + ' m');

export class Mapao {
  constructor(jogo) {
    Object.assign(this, {
      jogo,
      aberto: false,
      x: 0,
      z: 0,
      k: 2.2,
      sel: null,
      some: new Set(['lojas']),
      dedos: new Map(),
      pinos: [],
      pontos: null,
      pedido: false,
    });
    this.raiz = $('mapao');
    this.tela = $('mapao-tela');
    this.g = this.tela.getContext('2d', { alpha: false });
    this._liga();
  }
  _liga() {
    const t = this.tela;
    const D = this.dedos;
    let anda = 0;
    let quando = 0;
    let dist = 0;
    const meio = () => {
      let x = 0;
      let y = 0;
      for (const p of D.values()) {
        x += p.x;
        y += p.y;
      }
      return [x / D.size, y / D.size];
    };
    const abre2 = () => {
      const [a, b] = [...D.values()];
      return hypot(a.x - b.x, a.y - b.y);
    };
    t.addEventListener('pointerdown', (e) => {
      t.setPointerCapture(e.pointerId);
      D.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (D.size === 1) {
        anda = 0;
        quando = performance.now();
      } else {
        anda = 99;
        dist = abre2();
      }
    });
    t.addEventListener('pointermove', (e) => {
      const p = D.get(e.pointerId);
      if (!p) return;
      const [mx, my] = meio();
      anda += hypot(e.clientX - p.x, e.clientY - p.y);
      p.x = e.clientX;
      p.y = e.clientY;
      const [nx, ny] = meio();
      if (anda < 7) return;
      this.x -= (nx - mx) / this.k;
      this.z -= (ny - my) / this.k;
      if (D.size === 2) {
        const d = abre2();
        this.zoom(d / dist, nx, ny);
        dist = d;
      }
      this.pede();
    });
    const fim = (e) => {
      if (!D.delete(e.pointerId)) return;
      if (!D.size && anda < 7 && performance.now() - quando < 600 && e.type === 'pointerup')
        this._toca(e.clientX, e.clientY);
    };
    t.addEventListener('pointerup', fim);
    t.addEventListener('pointercancel', fim);
    t.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
      },
      { passive: false },
    );
    $('mapao-fecha').onclick = () => this.fecha();
    $('mapao-mais').onclick = () => {
      som.clique();
      this.zoom(1.45);
    };
    $('mapao-menos').onclick = () => {
      som.clique();
      this.zoom(1 / 1.45);
    };
    $('mapao-eu').onclick = () => {
      som.clique();
      const j = this.jogo.jogador;
      this.x = j.x;
      this.z = j.z;
      this.k = max(this.k, 2.2);
      this.pede();
    };
  }
  get larg() {
    return this.jogo.w;
  }
  get alto() {
    return this.jogo.h;
  }

  abre(ponto) {
    const J = this.jogo;
    const j = J.jogador;
    if (this.aberto || J.estadoJogo !== 'jogo' || J.dialogo.aberto || J.cartaoAberto || J.semTela || j.caidoPor > 0)
      return false;
    J.celular?.fecha();
    this.aberto = true;
    J.trava(true);
    som.clique();
    som.abafa?.(true);
    this.x = (ponto ?? j).x;
    this.z = (ponto ?? j).z;
    this.k = limita(this.k, 1.5, 4);
    this.sel = null;
    mostra(this.raiz, true);
    this._junta();
    this._filtros();
    this._cartao();
    this._rota();
    this.pede();
    return true;
  }
  fecha() {
    if (!this.aberto) return;
    this.aberto = false;
    this.dedos.clear();
    som.clique();
    som.abafa?.(false);
    mostra(this.raiz, false);
    this.jogo.trava(false);
    this.jogo.tRota = 0;
  }
  zoom(f, px = this.larg / 2, py = this.alto / 2) {
    const k = limita(this.k * f, max(this.larg / LARG, this.alto / (FIM + 40 - MUNDO.z0)) * 0.9, 7);
    const a = this.x + (px - this.larg / 2) / this.k;
    const b = this.z + (py - this.alto / 2) / this.k;
    this.k = k;
    this.x = a - (px - this.larg / 2) / k;
    this.z = b - (py - this.alto / 2) / k;
    this.pede();
  }
  pede() {
    if (this.pedido || !this.aberto) return;
    this.pedido = true;
    requestAnimationFrame(() => {
      this.pedido = false;
      if (this.aberto) this.desenha();
    });
  }

  // ---------------------------------------------------------------- o que tem no mapa
  _junta() {
    const J = this.jogo;
    const l = (this.pinos = []);
    for (const id in LOCAIS) {
      const p = LOCAIS[id];
      l.push({
        grupo: 'lugares',
        id,
        x: p.x,
        z: p.z,
        nome: p.nome,
        cor: p.cor,
        icone: QUAL[id],
        tam: 11,
        sub: zonaEm(p.x, p.z),
      });
    }
    for (const b of J.mundo.pontos.balcoes ?? [])
      if (!l.some((p) => p.grupo === 'lugares' && dist2d(p.x, p.z, b.x, b.z) < 13))
        l.push({
          grupo: 'lojas',
          x: b.x,
          z: b.z,
          nome: b.nome,
          cor: '#5d7f8c',
          icone: DA_LOJA[b.tipo] ?? 'sacola',
          tam: 9,
          sub: zonaEm(b.x, b.z),
        });
    for (const c of J.mundo.pontos.caixas ?? [])
      l.push({
        grupo: 'lojas',
        x: c.x,
        z: c.z,
        nome: 'Caixa eletrônico',
        cor: '#3f7a4a',
        icone: 'dinheiro',
        tam: 8,
        sub: 'Fora do ar por enquanto',
      });
    for (const v of J.veiculos)
      if (v.dono === 'meu' && v !== J.jogador.veiculo)
        l.push({
          grupo: 'meu',
          x: v.x,
          z: v.z,
          nome: v.nome[0].toUpperCase() + v.nome.slice(1),
          cor: '#e9e6de',
          tinta: '#17181b',
          icone: v.barco ? 'barco' : v.tipo === 'carro' ? 'carro' : v.bike ? 'bici' : 'moto',
          tam: 10,
          sub: 'Onde você deixou',
        });
    for (const p of J.missoes.pontos())
      l.push({
        grupo: p.tipo,
        x: p.x,
        z: p.z,
        nome: p.lista[0].titulo,
        cor: TIPOS[p.tipo].cor,
        icone: TIPOS[p.tipo].icone,
        tam: 15,
        missoes: p.lista,
        quem: p.quem,
      });
  }
  _filtros() {
    const n = {};
    for (const p of this.pinos) n[p.grupo] = (n[p.grupo] ?? 0) + (p.missoes?.length ?? 1);
    $('mapao-filtros').replaceChildren(
      ...Object.entries(GRUPOS)
        .filter(([id]) => n[id])
        .map(([id, g]) => {
          const b = cria(
            'button' + (this.some.has(id) ? '' : '.liga'),
            [cria('i'), g.nome, TIPOS[id] && cria('em', String(n[id]))],
            {
              onclick: () => {
                som.clique();
                this.some.has(id) ? this.some.delete(id) : this.some.add(id);
                this._filtros();
                this.pede();
              },
            },
          );
          b.firstChild.style.background = g.cor;
          b.setAttribute('aria-pressed', String(!this.some.has(id)));
          return b;
        }),
    );
  }
  _ve(p) {
    return !this.some.has(p.grupo) && (p.grupo !== 'lojas' || this.k > 1.25);
  }
  _rota() {
    const D = estado.celular.destino;
    const j = this.jogo.jogador;
    this.pontos = null;
    if (D) {
      const r = rota(j.x, j.z, D.x, D.z);
      this.pontos = r.pontos;
      this.metros = r.metros;
    }
  }
  /** Marca (ou desmarca) o lugar no GPS. */
  marca(p) {
    const D = estado.celular.destino;
    estado.celular.destino = D && dist2d(D.x, D.z, p.x, p.z) < 1 ? null : { x: p.x, z: p.z, nome: p.nome, r: 6 };
    this.jogo.tRota = 0;
    salva();
    this._rota();
    this._cartao();
    this.pede();
  }
  _toca(px, py) {
    let m = null;
    let md = 30;
    for (const p of this.pinos) {
      if (!this._ve(p)) continue;
      const [x, y] = this._tela(p);
      const d = hypot(x - px, y - py) - (p.missoes ? 7 : 0);
      if (d < md) {
        md = d;
        m = p;
      }
    }
    if (m) {
      som.clique();
      this.sel = m;
      this._cartao();
      return this.pede();
    }
    const x = this.x + (px - this.larg / 2) / this.k;
    const z = this.z + (py - this.alto / 2) / this.k;
    if (x < MUNDO.x0 || x > MUNDO.x1 || z < MUNDO.z0 || z > FIM + 6) return;
    som.clique();
    this.sel = null;
    const D = estado.celular.destino;
    if (D && hypot((D.x - x) * this.k, (D.z - z) * this.k) < 26) return this.marca(D);
    estado.celular.destino = null;
    this.marca({ x: round(x * 10) / 10, z: round(z * 10) / 10, nome: ruaEm(x, z) ?? zonaEm(x, z) });
  }
  _cartao() {
    const ja = (p) =>
      noTeste() &&
      cria('button.fraco', 'Ir agora', {
        onclick: () => {
          som.clique();
          this.jogo.teste.vai({ nome: p.nome ?? 'Ponto marcado', x: p.x, z: p.z });
        },
      }); // só no modo teste
    const c = $('mapao-cartao');
    const D = estado.celular.destino;
    const s = this.sel;
    const j = this.jogo.jogador;
    const v = j.veiculo;
    const tempo = (d) => {
      const t = d / (v?.motorizado ? 11 : v ? 5.2 : 3.6);
      return `${metros(d)}, ${t < 50 ? 'menos de 1' : round(t / 60)} min ${v?.motorizado ? 'dirigindo' : v ? 'pedalando' : 'a pé'}`;
    };
    if (!s && !D) {
      c.replaceChildren(
        cria('p.dica', 'Toque num desenho para ver o que é. Toque em qualquer rua para marcar no GPS.'),
      );
      return;
    }
    if (!s) {
      c.replaceChildren(
        cria('small', 'No GPS'),
        cria('b', D.nome ?? 'Ponto marcado'),
        cria('p', `${zonaEm(D.x, D.z)}. ${tempo(this.metros)}.`),
        cria('button.fraco', 'Tirar do GPS', {
          onclick: () => {
            som.clique();
            this.marca(D);
          },
        }),
        ja(D) || '',
      );
      return;
    }
    const ali = D && dist2d(D.x, D.z, s.x, s.z) < 1;
    const d = rota(j.x, j.z, s.x, s.z).metros;
    const ir = cria(ali ? 'button.fraco' : 'button.forte', ali ? 'Tirar do GPS' : 'Marcar no GPS', {
      onclick: () => {
        som.clique();
        this.marca(s);
      },
    });
    const quem = s.quem && this.jogo.hud.nome(s.quem);
    if (!s.missoes) {
      const tem = this.jogo.lojas.noMapa(s.x, s.z);
      c.replaceChildren(
        cria('small', s.sub),
        cria('b', s.nome),
        tem && cria('p', tem),
        cria('p', tempo(d) + '.'),
        ir,
        ja(s) || '',
      );
      return;
    }
    c.replaceChildren(
      ...s.missoes.slice(0, 4).map((m) => {
        const t = TIPOS[tipoDe(m)];
        const q = cria('div.uma', [
          cria('small', t.nome + (m.paga ? ' · ' + valor(m.paga) : '')),
          cria('b', m.titulo),
          m.convite && cria('p', m.convite),
        ]);
        q.firstChild.style.color = t.cor;
        return q;
      }),
      cria('p', `${quem ? 'Com ' + quem + '. ' : ''}${tempo(d)}. Vá até lá para começar.`),
      ir,
      ja(s) || '',
    );
  }

  // ---------------------------------------------------------------- desenho
  _tela(p) {
    return [(p.x - this.x) * this.k + this.larg / 2, (p.z - this.z) * this.k + this.alto / 2];
  }
  desenha() {
    const g = this.g;
    const w = this.larg;
    const h = this.alto;
    const q = min(devicePixelRatio || 1, 2);
    const k = this.k;
    if (this.tela.width !== round(w * q) || this.tela.height !== round(h * q)) {
      this.tela.width = round(w * q);
      this.tela.height = round(h * q);
    }
    this.x = limita(this.x, MUNDO.x0 + 40, MUNDO.x1 - 40);
    this.z = limita(this.z, MUNDO.z0 + 30, FIM);
    g.setTransform(q, 0, 0, q, 0, 0);
    g.fillStyle = '#2d6f7c';
    g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = 'high';
    const [ox, oy] = this._tela({ x: MUNDO.x0, z: MUNDO.z0 });
    g.drawImage(this.jogo.mapa.fundo, ox, oy, LARG * k, ALT * k);
    g.fillStyle = 'rgba(14,16,20,.16)';
    g.fillRect(0, 0, w, h);
    this.ditos = [];
    this._nomes(g, w, h, k);
    g.lineJoin = g.lineCap = 'round';
    const linha = (pts, l) => {
      if (!pts?.length) return;
      for (const [c, t] of l) {
        g.strokeStyle = c;
        g.lineWidth = t;
        g.beginPath();
        pts.forEach((p, i) => {
          const [x, y] = this._tela(p);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        });
        g.stroke();
      }
    };
    linha(this.pontos, [
      ['rgba(12,14,18,.75)', 8],
      ['#ffcf3a', 4.5],
    ]);
    const vai = (t) => {
      for (const p of this.pinos) if (this._ve(p) && (p.missoes ? 1 : 0) === t) this._pino(g, p, p === this.sel);
    };
    vai(0);
    vai(1);
    for (const p of [...this.pinos].sort(
      (a, b) => (b === this.sel) - (a === this.sel) || (b.grupo === 'lugares') - (a.grupo === 'lugares'),
    ))
      if (this._ve(p)) this._legenda(g, p);
    const D = estado.celular.destino;
    if (D) {
      const [x, y] = this._tela(D);
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.beginPath();
      g.ellipse(x, y, 7, 3, 0, 0, 7);
      g.fill();
      g.strokeStyle = '#101216';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - 30);
      g.stroke();
      g.strokeStyle = '#fff';
      g.lineWidth = 2.4;
      g.stroke();
      g.fillStyle = '#e0483f';
      g.strokeStyle = '#101216';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + 1, y - 31);
      g.lineTo(x + 21, y - 24.5);
      g.lineTo(x + 1, y - 17);
      g.closePath();
      g.fill();
      g.stroke();
    }
    const j = this.jogo.jogador;
    const [x, y] = this._tela(j);
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath();
    g.arc(0, 0, 21, 0, 7);
    g.fill();
    g.rotate(PI - j.yaw);
    g.beginPath();
    g.moveTo(0, -14);
    g.lineTo(9.5, 11);
    g.lineTo(0, 5.5);
    g.lineTo(-9.5, 11);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = '#101216';
    g.stroke();
    g.restore();
  }
  _pino(g, p, aceso) {
    const [x, y] = this._tela(p);
    const t = p.tam * (p.missoes ? 1 : limita(0.72 + this.k * 0.12, 0.8, 1.25));
    if (x < -20 || y < -20 || x > this.larg + 20 || y > this.alto + 20) return;
    g.save();
    g.translate(x, y);
    if (aceso) {
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.beginPath();
      g.arc(0, 0, t + 8, 0, 7);
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, t, 0, 7);
    g.fillStyle = p.cor;
    g.fill();
    g.lineWidth = p.missoes ? 2.6 : 1.8;
    g.strokeStyle = aceso || p.missoes ? '#fff' : 'rgba(10,11,14,.85)';
    g.stroke();
    const e = (t * 1.42) / 24;
    g.scale(e, e);
    g.translate(-12, -12);
    g.fillStyle = p.tinta ?? '#fff';
    g.fill(ICONE[p.icone] ?? ICONE.estrela);
    g.restore();
    if (p.missoes?.length > 1) {
      g.fillStyle = '#17181b';
      g.beginPath();
      g.arc(x + t * 0.8, y - t * 0.8, 8, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '800 12px "Barlow Condensed"';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(p.missoes.length), x + t * 0.8, y - t * 0.8 + 0.5);
    }
  }
  /** Nome embaixo do desenho, só quando cabe: um não escreve em cima do outro. */
  _legenda(g, p) {
    if (
      p.missoes ||
      !(p === this.sel || (this.k > 3.2 && p.grupo !== 'meu') || (this.k > 2.1 && p.grupo === 'lugares'))
    )
      return;
    const [x, y0] = this._tela(p);
    const y = y0 + p.tam * limita(0.72 + this.k * 0.12, 0.8, 1.25) + 9;
    const m = p.nome.length * 2.9 + 4;
    if (x < -60 || x > this.larg + 60 || y < 0 || y > this.alto + 20) return;
    if (this.ditos.some((d) => abs(d[0] - x) < d[2] + m && abs(d[1] - y) < 13)) return;
    this.ditos.push([x, y, m]);
    this._texto(g, p.nome, x, y, '600 12px "Barlow Condensed"', '#fff');
  }
  _texto(g, t, x, y, f, c, giro = 0) {
    g.save();
    g.translate(x, y);
    if (giro) g.rotate(giro);
    g.font = f;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(12,14,18,.82)';
    g.strokeText(t, 0, 0);
    g.fillStyle = c;
    g.fillText(t, 0, 0);
    g.restore();
  }
  _nomes(g, w, h, k) {
    if (k > 1.7)
      for (const r of RUAS)
        for (const m of r.x !== undefined ? [0, 1] : [1, 3, 5, 7, 9]) {
          const p =
            r.x !== undefined ? { x: r.x, z: (ZS[m].c + ZS[m + 1].c) / 2 } : { x: (XS[m] + XS[m + 1]) / 2, z: r.z };
          const [x, y] = this._tela(p);
          if (x > -60 && y > -60 && x < w + 60 && y < h + 60)
            this._texto(
              g,
              r.nome,
              x,
              y,
              `600 ${limita(4.2 * k, 10, 15)}px "Barlow Condensed"`,
              'rgba(255,255,255,.86)',
              r.x !== undefined ? -PI / 2 : 0,
            );
        }
    if (k < 2.6)
      for (const [nome, , cx, cz] of ZONAS)
        if (cx !== undefined) {
          const [x, y] = this._tela({ x: cx, z: cz });
          this._texto(g, nome, x, y, `400 ${limita(9 * k, 13, 22)}px "Permanent Marker"`, 'rgba(255,240,205,.92)');
        }
  }
}
