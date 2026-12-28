// O celular. Aqui mora a casca (tela de início, cabeçalho, voltar) e os aplicativos que só leem o estado.
// Quem tem assunto próprio registra o seu: registra({ id, nome, cor, icone, emblema(jogo), abre(cel) }).
import { estado, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { reais, limita, diaDaSemana } from '../nucleo/util.js';
import { PERSONAGENS } from '../atores/personagens.js';
import { estilo } from '../vida/visual.js';
import { $, cria, hora, mostra, troca } from './hud.js';

const { round, abs, min, max } = Math;
export const APPS = [];
/** ordem = lugar na tela de início. */
export function registra(app) {
  const i = APPS.findIndex((a) => a.id === app.id);
  if (i >= 0) APPS[i] = app;
  else APPS.push(app);
  APPS.sort((a, b) => (a.ordem ?? 50) - (b.ordem ?? 50));
}

// desenhos dos ícones, numa caixa de 24: cheios, sem contorno
const I = {
  resenha:
    '<path d="M4 5.5C4 4.1 5.1 3 6.5 3h11C18.9 3 20 4.1 20 5.5v7c0 1.4-1.1 2.5-2.5 2.5H11l-4.6 4.2c-.5.5-1.4.1-1.4-.6V15A2.5 2.5 0 0 1 4 12.5z"/><path d="M8 7.2h8v1.6H8zM8 10.4h5.4V12H8z" fill="var(--fundo)"/>',
  vida: '<path d="M12 20.5C4.8 15.6 3 12 3 8.8A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 9 2.4c0 3.2-1.8 6.8-9 11.7z"/><path d="M5.5 11.6h3.2l1.5-3 2.6 5.4 1.5-2.4h4.2v1.5h-3.4L12.8 17 10.2 11.6l-.6 1.5H5.5z" fill="var(--fundo)"/>',
  banco: '<path d="M12 3 21 8v2H3V8zM5 11.5h2.6V17H5zm5.7 0h2.6V17h-2.6zm5.7 0H19V17h-2.6zM3 18.5h18V21H3z"/>',
  lugares:
    '<path d="M12 2.5a7 7 0 0 1 7 7c0 4.6-7 12-7 12s-7-7.4-7-12a7 7 0 0 1 7-7z"/><circle cx="12" cy="9.5" r="2.7" fill="var(--fundo)"/>',
  fotos:
    '<path d="M3.5 7h4L9 4.8h6L16.5 7h4v12.2h-17z"/><circle cx="12" cy="13" r="3.7" fill="var(--fundo)"/><circle cx="12" cy="13" r="1.9"/>',
  ajustes:
    '<path d="m10.4 2.8-.5 2.4-1.9 1-2.3-.8-1.6 2.8 1.8 1.6v2.3L4.1 13.8l1.6 2.8 2.3-.8 1.9 1 .5 2.4h3.2l.5-2.4 1.9-1 2.3.8 1.6-2.8-1.8-1.6V9.8l1.8-1.6-1.6-2.8-2.3.8-1.9-1-.5-2.4z"/><circle cx="12" cy="11" r="2.7" fill="var(--fundo)"/>',
  entrega:
    '<path d="M2.5 5h11v10h-11zM14.5 8.5H18l3.5 3.6V15h-7z"/><circle cx="7" cy="17" r="2.3"/><circle cx="17.5" cy="17" r="2.3"/>',
  evento: '<path d="M9 3.5 20 2v12.7a3 3 0 1 1-2-2.8V6.6l-7 1V17a3 3 0 1 1-2-2.8z"/>',
  garagem: '<path d="m5.5 11 1.9-5h9.2l1.9 5 1.5 1.2V18h-3v-2H7v2H4v-5.8zM8.9 7.7 7.8 11h8.4l-1.1-3.3z"/>',
  carreira:
    '<path d="M9 4.5h6V7h5.5v12h-17V7H9zM10.8 6.2V7h2.4v-.8zM3.5 12h7v1.5h3V12h7v1.4h-7V15h-3v-1.6h-7z" fill-rule="evenodd"/>',
  negocios: '<path d="M4 4h16l1.5 5a2.5 2.5 0 0 1-3.5 2.3V20h-5v-5.5h-3V20H6v-8.7A2.5 2.5 0 0 1 2.5 9z"/>',
  casa: '<path d="M12 3.2 21.5 11H19v9.5h-5V14h-4v6.5H5V11H2.5z"/>',
  gente:
    '<circle cx="8.5" cy="8" r="3.5"/><path d="M2 20c0-4 2.5-6.5 6.5-6.5S15 16 15 20z"/><circle cx="16.8" cy="9" r="2.7"/><path d="M16 13.3c3.7-.3 6 2 6 5.7h-5.3c-.1-2.2-.7-4.2-1.9-5.5z"/>',
};
export const icone = (n) => {
  const s = document.createElement('span');
  s.className = 'ico';
  s.innerHTML = `<svg viewBox="0 0 24 24">${I[n] ?? n}</svg>`;
  return s;
};

// ---------------------------------------------------------------- pecinhas que os aplicativos usam
/** Linha de lista: { titulo, sub, lado, faz, ico, cor, novo } */
export const linha = ({ titulo, sub, lado, faz, ico, cor, novo, apagada }) =>
  cria(
    (faz ? 'button' : 'div') + '.linha' + (apagada ? '.apagada' : ''),
    [
      ico && bolha(ico, cor),
      cria('span.meio', [cria('b', titulo), sub && cria('small', sub)]),
      lado != null && (lado.nodeType ? lado : cria('span.lado', String(lado))),
      novo ? cria('em.novo', novo > 9 ? '9+' : String(novo)) : null,
    ],
    faz
      ? {
          onclick: () => {
            som.clique();
            faz();
          },
        }
      : null,
  );
const bolha = (t, cor = '#8a8f96') => {
  const e = cria('span.bolha', String(t).length > 2 ? null : t);
  e.style.background = cor;
  if (String(t).length > 2) e.append(icone(t));
  return e;
};
export const secao = (titulo, ...dentro) => cria('section', [titulo && cria('h4', titulo), ...dentro.flat()]);
export const nota = (t) => cria('p.nota', t);
export const botao = (t, faz, op = {}) =>
  cria('button.acao' + (op.fraco ? '.fraco' : ''), t, {
    onclick: () => {
      som.clique();
      faz();
    },
    disabled: !!op.trava,
  });
export const barra = (v, cor = '#3d8f58') => {
  const i = cria('i.barrinha', [cria('b')]);
  i.firstChild.style.cssText = `width:${limita(v, 0, 100)}%;background:${cor}`;
  return i;
};

/** Cor e inicial de cada contato, sempre as mesmas. */
export const corDe = (id) =>
  ['#a5532f', '#3c6e71', '#7b4b94', '#b0893b', '#4a6fa5', '#7a5c3e', '#9c3d54', '#4f7f4a'][
    [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 8
  ];
export const inicial = (id) =>
  (PERSONAGENS[id]?.nome ?? id).replace(/^(Dona|Seu|Tio|Irmã|Doutora) /, '')[0].toUpperCase();

export class Celular {
  constructor(jogo) {
    this.jogo = jogo;
    this.pilha = [];
    this.raiz = $('celular');
    this.tela = $('cel-tela');
    this.aberto = false;
    this.tRel = 0;
    $('cel-casa').onclick = () => {
      som.clique();
      if (this.pilha.length) this.inicio();
      else this.fecha();
    };
    $('cel-volta').onclick = () => {
      som.clique();
      this.volta();
    };
    eventos.em('recado', (r) => this._chegou(r));
    this._conta();
  }
  get semMao() {
    const j = this.jogo.jogador;
    return j.veiculo && j.veiculo.rapidez > 1.2;
  }
  abre(id) {
    const J = this.jogo,
      j = J.jogador;
    if (J.dialogo.aberto || J.cartaoAberto || J.semTela || j.caidoPor > 0 || j.acao) return false;
    if (this.semMao) {
      J.hud.aviso('Celular andando dá multa. E dá tombo. Para primeiro.', 2.4);
      return false;
    }
    this.aberto = true;
    j.celular = true;
    J.hud.raiz.classList.add('comCelular');
    mostra(this.raiz, true);
    this.raiz.classList.remove('sobe');
    void this.raiz.offsetWidth;
    this.raiz.classList.add('sobe');
    som.clique();
    this.pilha = [];
    if (id) this.vai(id);
    else this._mostra();
    return true;
  }
  fecha() {
    if (!this.aberto) return;
    this.aberto = false;
    this.jogo.jogador.celular = false;
    this.jogo.hud.raiz.classList.remove('comCelular');
    mostra(this.raiz, false);
    this.tela.replaceChildren();
    this.pilha = [];
    salva();
  }
  inicio() {
    this.pilha = [];
    this._mostra();
  }
  /** Abre um aplicativo pelo id, ou empilha uma tela: fn(cel) => { titulo, cor, corpo }. */
  vai(q) {
    this.pilha.push(typeof q === 'string' ? this._app(q) : q);
    this._mostra();
  }
  volta() {
    if (!this.pilha.length) return this.fecha();
    this.pilha.pop();
    this._mostra();
  }
  refaz() {
    if (this.aberto) {
      const r = this.tela.querySelector('.rola'),
        y = r?.scrollTop ?? 0;
      this._mostra();
      const n = this.tela.querySelector('.rola');
      if (n) n.scrollTop = y;
    }
  }
  _app(id) {
    const a = APPS.find((x) => x.id === id);
    return Object.assign(() => ({ titulo: a.nome, cor: a.cor, tinta: a.tinta, ...a.abre(this) }), { id });
  }

  _mostra() {
    const q = this.pilha.at(-1);
    this.raiz.classList.toggle('emApp', !!q);
    if (!q) return this._inicio();
    const c = q(this);
    if (!c || !this.aberto) return;
    this.raiz.style.setProperty('--app', c.cor ?? '#22252a');
    this.raiz.style.setProperty('--appTinta', c.tinta ?? '#fff');
    this.tela.replaceChildren(
      cria('header', [
        cria('button.volta', '‹', {
          onclick: () => {
            som.clique();
            this.volta();
          },
          ariaLabel: 'Voltar',
        }),
        cria('b', c.titulo),
        c.canto,
      ]),
      cria('div.rola' + (c.classe ? '.' + c.classe : ''), [c.corpo].flat(3).filter(Boolean)),
      ...(c.pe ? [cria('footer', [c.pe].flat().filter(Boolean))] : []),
    );
    c.pronto?.();
  }
  _inicio() {
    const T = estado.tempo,
      g = cria(
        'div.grade',
        APPS.filter((a) => !a.some?.()).map((a) => {
          const n = a.emblema?.(this.jogo) ?? 0,
            q = cria(
              'button.app',
              [
                cria('span.quadro', [icone(a.icone ?? a.id), n ? cria('em.novo', n > 9 ? '9+' : String(n)) : null]),
                cria('small', a.nome),
              ],
              {
                onclick: () => {
                  som.clique();
                  this.vai(a.id);
                },
              },
            );
          const s = q.firstChild.style;
          s.background = a.cor;
          s.setProperty('--fundo', a.cor);
          s.color = a.tinta ?? '#fff';
          return q;
        }),
      );
    this.tela.replaceChildren(
      cria('div.hora', [cria('b', hora(T.hora)), cria('span', `${diaDaSemana(T.dia)}, dia ${T.dia}`)]),
      cria('div.rola', [g]),
    );
    const foto = estado.celular.papel ? estado.celular.fotos[estado.celular.papel - 1] : null;
    this.raiz.style.setProperty('--papel', foto ? `url(${foto})` : 'none');
  }
  passo(dt) {
    if (!this.aberto) return;
    const j = this.jogo.jogador;
    if (this.semMao || j.caidoPor > 0 || j.acao || this.jogo.dialogo.aberto || this.jogo.cartaoAberto)
      return this.fecha();
    j.celular = !j.veiculo;
    if ((this.tRel -= dt) < 0) {
      this.tRel = 1;
      troca($('cel-hora'), hora(estado.tempo.hora));
      const b = this.tela.querySelector('.hora b');
      if (b) troca(b, hora(estado.tempo.hora));
    }
  }

  // ---------------------------------------------------------------- recados
  /** Recado que chega: { de, texto, calado }. Guarda na conversa e avisa. */
  _chegou({ de, texto, calado }) {
    const C = estado.celular.conversas,
      l = (C[de] ??= []);
    l.push({ t: texto, dia: estado.tempo.dia, hora: +estado.tempo.hora.toFixed(2), novo: 1 });
    if (l.length > 40) l.splice(0, l.length - 40);
    salva();
    this._conta();
    if (calado) return this.refaz();
    if (this.aberto) this.refaz();
    som.recado();
    const t = $('toque');
    troca($('toque-quem'), PERSONAGENS[de]?.curto ?? PERSONAGENS[de]?.nome ?? de);
    troca($('toque-texto'), texto);
    t.hidden = true;
    void t.offsetWidth;
    mostra(t, true);
    clearTimeout(this._tt);
    this._tt = setTimeout(() => mostra(t, false), 5200);
    t.onclick = () => {
      mostra(t, false);
      if (this.aberto || this.abre()) {
        this.pilha = [];
        this.vai('resenha');
        APPS.find((a) => a.id === 'resenha')?.conversa?.(this, de);
      }
    };
  }
  novos(de) {
    const C = estado.celular.conversas;
    return (de ? [C[de] ?? []] : Object.values(C)).reduce((s, l) => s + l.filter((m) => m.novo).length, 0);
  }
  leu(de) {
    for (const m of estado.celular.conversas[de] ?? []) delete m.novo;
    this._conta();
  }
  _conta() {
    this.jogo.hud?.recados(APPS.reduce((s, a) => s + (a.some?.() ? 0 : (a.emblema?.(this.jogo) ?? 0)), 0));
  }
}

// ---------------------------------------------------------------- aplicativo VIDA: as barras
const cor = (v, inv) => {
  const k = inv ? 100 - v : v;
  return k < 25 ? '#c8402f' : k < 50 ? '#d08a2a' : '#3d8f58';
};
const medidor = (nome, v, frase, inv) =>
  cria('div.medidor', [
    cria('span', [cria('b', nome), cria('small', frase)]),
    cria('em', String(round(v))),
    barra(v, cor(v, inv)),
  ]);
const frase = (v, l) => l[min(l.length - 1, Math.floor(limita(v, 0, 99.9) / (100 / l.length)))];
const EXTRAS = []; /** Outros módulos somam blocos à tela de vida: fn() => Node | null */
export const somaNaVida = (fn) => EXTRAS.push(fn);
registra({
  id: 'vida',
  nome: 'Vida',
  cor: '#b23a48',
  icone: 'vida',
  ordem: 2,
  emblema: () => (estado.corpo.saude < 30 ? 1 : 0) + (estado.corpo.cabeca < 16 ? 1 : 0),
  abre: () => {
    const c = estado.corpo,
      L = estado.lacos,
      P = estado.policia,
      e = limita(estilo() * 1.6, 0, 100),
      r = estado.rumo;
    const lado = cria('div.rumo', [
      cria('span', [
        cria('b', 'Rumo da vida'),
        cria(
          'small',
          abs(r) < 12
            ? 'No meio do caminho. Dá para ir para qualquer lado.'
            : r > 0
              ? 'Vida honesta: devagar, mas ninguém bate na sua porta.'
              : 'Vida errada: dinheiro rápido, sono leve.',
        ),
      ]),
      cria('i', [cria('b')]),
      cria('span.pontas', [cria('small', 'errada'), cria('small', 'honesta')]),
    ]);
    lado.querySelector('i b').style.left = `${50 + r / 2}%`;
    return {
      corpo: [
        c.cabeca < 22 &&
          cria('div.aviso188', [
            cria('b', 'Tá pesado? Fala com alguém.'),
            cria('p', 'No jogo é só uma barra. Na vida real, o CVV atende de graça, 24 horas, pelo telefone 188.'),
          ]),
        secao(
          'Corpo e cabeça',
          medidor(
            'Felicidade',
            c.cabeca,
            frase(c.cabeca, ['No fundo do poço', 'Triste', 'Levando', 'De boa', 'Feliz da vida']),
          ),
          medidor(
            'Saúde',
            c.saude,
            estado.saude.receita
              ? 'Tem receita para comprar na farmácia'
              : frase(c.saude, ['Mal se aguenta em pé', 'Machucado', 'Dolorido', 'Inteiro']),
          ),
          medidor(
            'Barriga',
            c.fome,
            frase(c.fome, ['Fraco de fome', 'Com fome', 'Dá pra aguentar', 'De barriga cheia']),
          ),
          medidor('Banheiro', c.aperto, frase(c.aperto, ['Tranquilo', 'Já já', 'Apertado', 'Corre']), true),
          c.vicio > 0.5 &&
            medidor(
              'Vício',
              c.vicio,
              frase(c.vicio, [
                'O corpo começou a pedir',
                'Pede todo dia',
                'Manda em você',
                'Já não é você quem escolhe',
              ]),
              true,
            ),
        ),
        P.procurado > 0.5 &&
          secao(
            'Polícia',
            medidor(
              'Procurado',
              P.procurado,
              P.piso > 1
                ? 'Sua ficha não deixa a barra zerar'
                : frase(P.procurado, ['De olho', 'Estão atrás de você', 'Todo mundo procurando', 'Cercado']),
              true,
            ),
          ),
        secao(
          'Gente',
          medidor('Mãe', L.mae, frase(L.mae, ['Não quer te ver', 'Magoada', 'Preocupada', 'Orgulhosa'])),
          medidor('Amigos', L.amigos, frase(L.amigos, ['Sumiram', 'De vez em quando', 'Tão contigo', 'Irmandade'])),
          medidor(
            'Dona Cida',
            L.chefe,
            frase(L.chefe, ['Mal te conhece', 'Tá testando', 'Confia', 'Te trata como filho']),
          ),
          medidor(
            'Amor',
            L.amor ?? 0,
            (L.amor ?? 0) < 1 ? 'Ninguém por enquanto' : frase(L.amor, ['Começando', 'Firme', 'Sério', 'É ela']),
          ),
        ),
        secao(
          'Como te olham',
          medidor('Elegância', e, frase(e, ['Simples', 'Arrumado', 'No estilo', 'Chama atenção', 'Outro patamar'])),
          lado,
        ),
        ...EXTRAS.map((f) => f()).filter(Boolean),
      ],
    };
  },
});

// ---------------------------------------------------------------- BANCO JACA
const CONTAS = []; /** Outros módulos somam contas a pagar: fn() => { nome, valor, sub, paga() } | null */
export const somaConta = (fn) => CONTAS.push(fn);
export const contas = () =>
  CONTAS.map((f) => f())
    .flat()
    .filter(Boolean);
registra({
  id: 'banco',
  nome: 'Banco Jaca',
  cor: '#3f6b3a',
  icone: 'banco',
  ordem: 3,
  emblema: () => contas().filter((c) => c.urgente).length,
  abre: (cel) => ({
    corpo: [
      cria('div.saldo', [
        cria('small', 'Saldo'),
        cria('b', reais(estado.dinheiro)),
        estado.dinheiro < 0 && cria('small', 'No vermelho. O banco cobra 2% por dia.'),
      ]),
      contas().length > 0 &&
        secao(
          'Para pagar',
          contas().map((c) =>
            linha({
              titulo: c.nome,
              sub: c.sub,
              lado: botao(
                reais(c.valor),
                () => {
                  if (estado.dinheiro < c.valor) return cel.jogo.hud.aviso('Saldo insuficiente.', 2);
                  c.paga();
                  cel.refaz();
                },
                { trava: estado.dinheiro < c.valor },
              ),
            }),
          ),
        ),
      secao(
        'Extrato',
        estado.extrato.length
          ? estado.extrato
              .slice(0, 24)
              .map((x) =>
                linha({
                  titulo: x.motivo,
                  sub: `dia ${x.dia}`,
                  lado: cria(
                    'span.lado' + (x.valor < 0 ? '.sai' : '.entra'),
                    (x.valor > 0 ? '+' : '−') + reais(abs(x.valor)).replace('R$ ', ''),
                  ),
                }),
              )
          : nota('Nada por aqui ainda. O primeiro dinheiro a gente nunca esquece.'),
      ),
    ],
  }),
});

// ---------------------------------------------------------------- FOTOS
registra({
  id: 'fotos',
  nome: 'Fotos',
  cor: '#6b5b95',
  icone: 'fotos',
  ordem: 12,
  abre: (cel) => ({
    classe: 'album',
    corpo: [
      botao('Tirar foto', () => {
        cel.fecha();
        cel.jogo.foto();
      }),
      estado.celular.fotos.length
        ? cria(
            'div.album',
            estado.celular.fotos.map((f, i) => {
              const b = cria('button', null, {
                ariaLabel: `Foto ${i + 1}`,
                onclick: () => {
                  som.clique();
                  estado.celular.papel = estado.celular.papel === i + 1 ? 0 : i + 1;
                  salva();
                  cel.refaz();
                },
              });
              b.style.backgroundImage = `url(${f})`;
              if (estado.celular.papel === i + 1) b.className = 'escolhida';
              return b;
            }),
          )
        : nota('Sem fotos. Aperte o botão da câmera na rua e ela aparece aqui.'),
      estado.celular.fotos.length > 0 &&
        nota('Toque numa foto para usar como papel de parede. Ficam guardadas as seis últimas.'),
    ],
  }),
});

// ---------------------------------------------------------------- AJUSTES
registra({
  id: 'ajustes',
  nome: 'Ajustes',
  cor: '#5a5f66',
  icone: 'ajustes',
  ordem: 90,
  abre: (cel) => {
    const o = estado.opcoes,
      N = { auto: 'automático', bonito: 'bonito', leve: 'leve' };
    return {
      corpo: [
        secao(
          'Aparelho',
          linha({
            titulo: 'Som',
            lado: o.som ? 'ligado' : 'desligado',
            faz: () => {
              som.alterna();
              salva();
              cel.refaz();
            },
          }),
          linha({
            titulo: 'Gráfico',
            lado: N[o.grafico],
            faz: () => {
              const l = Object.keys(N);
              o.grafico = l[(l.indexOf(o.grafico) + 1) % 3];
              salva();
              cel.jogo.ritmo.prende(o.grafico);
              cel.refaz();
            },
          }),
          linha({
            titulo: 'Virar o carro',
            sub: 'Na tela do celular.',
            lado: o.volante ? 'volante' : 'setas',
            faz: () => {
              o.volante = !o.volante;
              salva();
              cel.refaz();
            },
          }),
          linha({
            titulo: 'Trazer minha condução',
            sub: 'Bicicleta é de graça. Moto e carro o Neco cobra.',
            faz: () => {
              cel.fecha();
              cel.jogo.hud.aviso(cel.jogo.chama(), 3);
            },
          }),
          linha({
            titulo: 'Pausar o jogo',
            faz: () => {
              cel.fecha();
              cel.jogo.pausa(true);
            },
          }),
        ),
      ],
    };
  },
});
