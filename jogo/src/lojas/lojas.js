// As lojas da Vila: quem abre, que horas, e o que acontece quando você encosta no balcão.
// Os pontos vêm prontos da cidade (mundo.pontos.balcoes, .vitrines, .bombas); a tela de cada loja mora em lojas/provador.js e lojas/revenda.js.
import { estado, movimenta, noTeste } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { reais, sorteia, dist2d } from '../nucleo/util.js';
import { MODELOS } from '../veiculos/modelos.js';
import { registra, linha, secao, nota, botao, barra } from '../celular/celular.js';
import { DESENHO } from '../tela/minimapa.js';
import { cria } from '../tela/hud.js';
import { provador, barbearia, rodape } from './provador.js';
import { revenda, oficina } from './revenda.js';
import { doVeiculo, quitacao, quita } from './carne.js';
import { VENDEDORES } from './vendedores.js';

const { PI, max, min, round } = Math;
const USADOS = ['ligeira125', 'ligeira', 'quebrada', 'tatu', 'drible', 'chalana', 'curio'];
const NOVOS = ['guara', 'tie', 'beijaflor'];
/** tipo do balcão -> rótulo do botão, hora que abre e fecha, quem atende e o que tem (para o cartão do mapa). */
const LOJA = {
  roupa: {
    rotulo: 'VER AS ROUPAS',
    das: 9,
    ate: 20,
    quem: 'kelly',
    tem: 'Camisa de marca, calça, tênis, boné e corrente',
    abre: (L, b) => L.roupa(b, 'moda'),
  },
  grife: {
    rotulo: 'VER AS ROUPAS',
    das: 10,
    ate: 21,
    quem: 'wanderley',
    tem: 'Social, terno, sapato, relógio e ouro',
    abre: (L, b) => L.roupa(b, 'grife'),
  },
  banca: {
    rotulo: 'VER A BANCA',
    das: 6,
    ate: 17,
    quem: 'promocao',
    tem: 'Roupa barata, direto do dono da kombi',
    abre: (L, b) => L.roupa(b, 'camelo'),
  },
  barbearia: {
    rotulo: 'CORTAR O CABELO',
    das: 8,
    ate: 20,
    quem: 'regua',
    tem: 'Corte, trança e cor',
    abre: (L, b) => L.barbeiro(b),
  },
  usados: {
    rotulo: 'VER MOTO E CARRO',
    das: 8,
    ate: 18,
    quem: 'neco',
    tem: 'Moto e carro usado, à vista ou no carnê',
    abre: (L) => L.usados(),
  },
  oficina: {
    rotulo: 'OFICINA',
    das: 8,
    ate: 18,
    quem: 'neco',
    tem: 'Conserto, pintura, adesivo e roda. Compra a sua também',
    abre: (L) => L.neco(),
  },
  carros: {
    rotulo: 'VER OS CARROS',
    das: 9,
    ate: 18,
    quem: 'juarez',
    tem: 'Carro novo e importado, à vista ou no carnê',
    abre: (L) => L.novos(),
  },
};
const LITRO = 589;
const TANQUE = { moto: 14, carro: 50 };
const GALAO = 3000;
const FRENTISTA = [
  'Completa, chefe?',
  'Vinte conto! Vai longe assim. Até a esquina.',
  'Olhei o óleo. O óleo me olhou de volta.',
  'Calibro os pneus de graça. A conversa também.',
  'Aditivada? O nome é só pra ela se sentir melhor.',
];

export class Lojas {
  constructor(jogo) {
    this.jogo = jogo;
    this.mostra = null;
    this.enche = null;
    this.quieto = 0;
    const P = jogo.mundo.pontos;
    this.balcoes = (P.balcoes ?? []).filter((b) => LOJA[b.tipo] && (b.tipo !== 'oficina' || /Neco/.test(b.nome)));
    this.bombas = P.bombas ?? [];
    this.vitrines = P.vitrines ?? {};
    // conversar com quem atende também leva ao balcão
    for (const t in LOJA) {
      const b = this.balcoes.find((q) => q.tipo === t);
      const L = LOJA[t];
      if (b && t !== 'usados' && t !== 'oficina')
        jogo.assuntos[L.quem] = () =>
          this.papo(L.quem, [[L.rotulo[0] + L.rotulo.slice(1).toLowerCase(), () => this.entra(b)]]);
    }
    jogo.assuntos.neco = () =>
      this.papo('neco', [
        ['Ver moto e carro à venda', () => this.entra(this.de('usados'))],
        ['Consertar, pintar ou vender a minha', () => this.entra(this.de('oficina'))],
      ]);
    eventos.em('comprou', (e) => this.repercute(e));
    eventos.em('dia', () => {
      this.fregues = 0;
    });
  }
  de(tipo) {
    return this.balcoes.find((b) => b.tipo === tipo);
  }
  aberta(t) {
    const h = estado.tempo.hora;
    return noTeste() || (h >= LOJA[t].das && h < LOJA[t].ate);
  }
  /** O que o mapa conta de um lugar: o que vende e se está aberto agora. */
  noMapa(x, z) {
    const l = this.balcoes.filter((b) => dist2d(b.x, b.z, x, z) < 14);
    if (this.bombas.some((b) => dist2d(b.x, b.z, x, z) < 12)) return 'Gasolina. 24 horas.';
    if (!l.length) return '';
    const { das, ate } = LOJA[l[0].tipo];
    return `${l.map((b) => LOJA[b.tipo].tem + '.').join(' ')} ${this.aberta(l[0].tipo) ? `Aberto até ${ate}h.` : `Fechado, abre às ${das}h.`}`;
  }
  /** Oi, uma frase de quem atende e o que dá para fazer ali. */
  papo(quem, opcoes) {
    const J = this.jogo;
    const F = VENDEDORES[quem];
    let depois = null;
    J.conversa(
      quem,
      [
        { quem, texto: sorteia(F.oi()) },
        {
          titulo: J.hud.nome(quem),
          texto: 'O que vai ser?',
          opcoes: [
            ...opcoes.map(([texto, faz], i) => ({
              valor: i,
              texto,
              faz: () => {
                depois = faz;
              },
            })),
            {
              valor: 9,
              texto: 'Só passei para dar um oi',
              faz: () => {
                J.pessoa(quem) && (this._oi = quem);
              },
            },
          ],
        },
      ],
      () => {
        if (depois) depois();
        else if (this._oi) {
          J.hud.radio(quem, sorteia(F.sai));
          this._oi = null;
        }
      },
    );
  }
  entra(b) {
    const J = this.jogo;
    const L = LOJA[b.tipo];
    if (!this.aberta(b.tipo)) return J.hud.aviso(`Fechado. ${b.nome} abre às ${L.das}h.`, 2.6);
    if (J.jogador.veiculo) return;
    som.clique();
    this.fregues = 1;
    L.abre(this, b);
  }
  _encosta(b) {
    const j = this.jogo.jogador;
    const y = b.yaw + PI;
    j.poe(b.x, b.z, y);
    j.celular = false;
    return y;
  }
  roupa(b, loja) {
    this._encosta(b);
    provador(this.jogo, {
      loja,
      quem: LOJA[b.tipo].quem,
      titulo: b.nome,
      falas: VENDEDORES[LOJA[b.tipo].quem],
      volta: b.yaw,
    });
  } // sai de frente para o balcão, com a câmera na rua
  barbeiro(b) {
    const c = b.cadeira ?? { x: b.x - 1.5, z: b.z + 1.15, yaw: b.yaw, y: null };
    barbearia(this.jogo, {
      quem: 'regua',
      titulo: b.nome,
      falas: VENDEDORES.regua,
      cadeira: { ...c, y: this.jogo.alt(c.x, c.z) + 0.12 },
      volta: { x: b.x, z: b.z, yaw: b.yaw + PI },
    });
  }
  usados(escolhido) {
    revenda(this.jogo, {
      quem: 'neco',
      titulo: 'Usados do Neco',
      lista: USADOS,
      vitrine: this.vitrines.usados,
      escolhido,
    });
  }
  novos() {
    revenda(this.jogo, { quem: 'juarez', titulo: 'Tiê Motors', lista: NOVOS, vitrine: this.vitrines.carros });
  }
  neco(escolhido) {
    oficina(this.jogo, { vitrine: this.vitrines.usados, escolhido });
  }

  // ---------------------------------------------------------------- posto
  /** Bomba mais perto, até o bico alcançar. */
  bomba(v) {
    let m = null;
    let d = v.tipo === 'carro' ? 4 : 3.2;
    for (const b of this.bombas) {
      const q = dist2d(v.x, v.z, b.x, b.z);
      if (q < d) {
        d = q;
        m = b;
      }
    }
    return m;
  }
  posto(v) {
    const J = this.jogo;
    const cabe = TANQUE[v.tipo] ?? 14;
    const litros = () => (1 - v.combustivel) * cabe;
    const cheio = () => max(100, Math.ceil((litros() * LITRO) / 100) * 100);
    const fala = cria('p', sorteia(FRENTISTA));
    const pe = cria('div.caixa');
    v.v = v.lat = 0;
    let pagou = false;
    const f = J.folha(
      'Posto Maré',
      [
        cria('div.atende', [cria('b', 'Valmir, frentista'), fala]),
        cria('div.medida', [
          cria('span', 'Tanque'),
          barra(v.combustivel * 100, v.combustivel < 0.2 ? '#c8402f' : '#3d8f58'),
          cria('b', `${Math.round(v.combustivel * 100)}%`),
        ]),
        cria('p.nota', `${v.nome}: cabem ${litros().toFixed(1).replace('.', ',')} litros. Comum a R$ 5,89.`),
      ],
      {
        classe: 'lado',
        fechar: 'Sair',
        pe,
        aoFechar: () => {
          J.semTela = false;
          if (!pagou) this.quieto = J.t + 7;
        },
      },
    );
    J.semTela = true;
    const op = [1000, 2000, 5000]
      .filter((q) => q < cheio())
      .map((q) => [reais(q), () => poe(q), { fraco: true, trava: estado.dinheiro < q }]);
    const poe = (q) => {
      pagou = true;
      const l = min(litros(), q / LITRO);
      movimenta(-q, `Gasolina: ${v.nome}`, 'compra');
      som.gasta();
      f.fecha();
      this.enche = { v, ate: min(1, v.combustivel + l / cabe) };
      J.hud.aviso(`${l.toFixed(1).replace('.', ',')} litros por ${reais(q)}.`, 2.8);
      this.quieto = J.t + 6;
    };
    rodape(pe, {
      linha: reais(cheio()),
      nota: `para completar. Você tem ${reais(estado.dinheiro)}.`,
      botoes: [['Completar', () => poe(cheio()), { trava: estado.dinheiro < cheio() }], ...op],
    });
  }
  /** Secou no meio da rua: o Neco vem com o galão. Quem não tem os trinta paga o que tiver. */
  galao(v) {
    const J = this.jogo;
    const custo = min(GALAO, max(0, estado.dinheiro));
    J.corpo.pula(0.35, 'O Neco chegou com um galão e três histórias.', {
      noEscuro: () => {
        v.combustivel = max(v.combustivel, 0.3);
        J.guarda(v);
        if (custo) movimenta(-custo, 'Galão do Neco', 'compra');
      },
      aoVoltar: () =>
        J.hud.radio(
          'neco',
          custo < GALAO
            ? 'O resto você me deve. Eu anoto na cabeça, que caderno eu perco.'
            : sorteia([
                'Gasolina é igual juízo: a gente só lembra quando acaba.',
                'Trinta conto. Dez do galão e vinte da minha novela que você interrompeu.',
              ]),
        ),
    });
  }

  ofertas(tenta, j) {
    const v = j.veiculo;
    if (v) {
      if (
        v.motorizado &&
        !v.barco &&
        !v.guia &&
        v.rapidez < 1.2 &&
        v.combustivel < 0.97 &&
        !this.enche &&
        this.jogo.t > this.quieto &&
        this.bomba(v)
      )
        tenta(0, 1, { rotulo: 'ABASTECER', faz: () => this.posto(v) });
      return;
    }
    for (const b of this.balcoes) {
      const L = LOJA[b.tipo];
      const ab = this.aberta(b.tipo);
      tenta(dist2d(j.x, j.z, b.x, b.z), 2.1, {
        rotulo: ab ? L.rotulo : `FECHADO, ABRE ÀS ${L.das}H`,
        forte: ab ? 0.55 : 0,
        faz: () => this.entra(b),
      });
    }
    for (const q of this.jogo.veiculos)
      if (q.dono === 'meu' && !q.barco && q.motorizado && q.combustivel <= 0.001)
        tenta(dist2d(j.x, j.z, q.x, q.z) - (q.tipo === 'carro' ? 0.9 : 0), 2.4, {
          rotulo: `PEDIR GASOLINA AO NECO, ${reais(GALAO).replace(',00', '')}`,
          forte: 0.7,
          faz: () => this.galao(q),
        });
  }
  passo(dt) {
    const e = this.enche;
    const v = this.jogo.jogador.veiculo;
    if (e) {
      e.v.combustivel = min(e.ate, e.v.combustivel + dt * 0.32);
      if (e.v.combustivel >= e.ate) {
        this.enche = null;
        this.jogo.guarda(e.v);
      }
    }
    if (v?.motorizado && !v.barco && v.dono === 'meu') {
      const q = v.combustivel;
      if (q <= 0.001 && this.seco !== v) {
        this.seco = v;
        this.jogo.hud.aviso('Acabou a gasolina. Desce e chama o Neco com o galão.', 4.5);
      } else if (q > 0.05 && this.seco === v) this.seco = null;
      if (q < 0.12 && q > 0.001 && this.jogo.t > (this.tPouca ?? 0)) {
        this.tPouca = this.jogo.t + 90;
        this.jogo.hud.aviso('Tanque na reserva. O Posto Maré fica na baixada.', 3.4);
      }
    }
  }
  desenha(q) {
    if (this.mostra) {
      const v = this.mostra;
      const c = q.cam.position;
      v.desenha(q.frota, q.elenco, dist2d(v.x, v.z, c.x, c.z), {});
    }
  }

  /** Vila pequena: comprou, todo mundo soube. */
  repercute({ id, tipo, preco, primeira }) {
    const J = this.jogo;
    const M = MODELOS[id];
    const manda = (seg, de, ...l) => J.daqui(seg, () => eventos.emite('recado', { de, texto: sorteia(l) }));
    if (preco >= 5e7) {
      manda(
        14,
        'mae',
        'Ícaro. De onde saiu esse dinheiro? Senta que a gente vai conversar. Sentado no sofá, não no carro.',
      );
      manda(26, 'zeca', `Mano, você passou aqui de ${M.nome} e eu não reconheci. Aí eu reconheci pelo chinelo.`);
      return;
    }
    if (primeira && tipo === 'moto') {
      manda(12, 'mae', 'Soube que você comprou moto. CAPACETE, Ícaro. Capacete e juízo. O capacete vende.');
      manda(
        24,
        'ruan',
        'Moto nova! Nota 5 estrelas. Já pode me buscar no treino, tô esperando na esquina.',
        'Aê, motorizado! Agora o mototáxi da Vila é de graça. Pra mim.',
      );
    } else if (primeira && tipo === 'carro') {
      manda(12, 'mae', 'Carro, meu filho? Seu pai ia querer dar uma volta. Domingo você me leva na capela. E devagar.');
      manda(24, 'zeca', 'Tem carro agora? Tô precisando de uma carona rapidinho. Rapidinho mesmo. Leva mala grande?');
    } else
      manda(
        14,
        'lurdes',
        `Me falaram que você tá com ${M.artigo === 'a' ? 'uma' : 'um'} ${M.nome}. Não é fofoca, é informação.`,
      );
  }
}

// ---------------------------------------------------------------- aplicativo Garagem
const onde = (J, v) => {
  const d = dist2d(v.x, v.z, J.jogador.x, J.jogador.z);
  return d < 12
    ? 'aqui do lado'
    : d < 950
      ? `a ${round(d / 10) * 10} m`
      : `a ${(d / 1000).toFixed(1).replace('.', ',')} km`;
};
const desenho = (v) =>
  `<path d="${DESENHO[v.barco ? 'barco' : v.tipo === 'carro' ? 'carro' : v.bike ? 'bici' : 'moto']}"/>`;
const um = (cel, id) => () => {
  const J = cel.jogo;
  const v = J.veiculo(id);
  if (!v) {
    cel.volta();
    return null;
  }
  const c = doVeiculo(id);
  const custo = v.bike ? 0 : 1000;
  const D = estado.celular;
  return {
    titulo: v.nome,
    cor: '#33506b',
    corpo: [
      nota(v.M.nota),
      secao(
        'Como está',
        linha({ titulo: 'Onde parou', lado: onde(J, v) }),
        v.motorizado && linha({ titulo: 'Tanque', lado: `${round(v.combustivel * 100)}%` }),
        linha({ titulo: 'Lataria', lado: v.dano < 0.01 ? 'inteira' : `${round((1 - v.dano) * 100)}%` }),
        !v.bike &&
          linha({
            titulo: 'Neco paga',
            sub: 'Se quiser vender, é no balcão dele.',
            lado: reais(round((v.M.preco * 0.6 * (1 - v.dano * 0.5)) / 1000) * 1000),
          }),
      ),
      c &&
        secao(
          'Carnê',
          linha({
            titulo: `Faltam ${c.faltam} de ${reais(c.parcela)}`,
            sub: c.atraso
              ? `${c.atraso} atrasada${c.atraso > 1 ? 's' : ''}. Na terceira, levam de volta.`
              : 'Uma por dia, sai sozinha se tiver saldo.',
          }),
          botao(
            `Quitar por ${reais(quitacao(c))}`,
            () => {
              if (quita(id)) {
                som.gasta();
                cel.refaz();
              }
            },
            { fraco: true, trava: estado.dinheiro < quitacao(c) },
          ),
        ),
      botao(
        custo ? `Trazer até aqui (${reais(custo)})` : 'Trazer até aqui',
        () => {
          const t = J.chama(v);
          cel.fecha();
          J.hud.aviso(t, 3);
        },
        { trava: estado.dinheiro < custo },
      ),
      botao(
        'Marcar no mapa',
        () => {
          D.destino = { x: v.x, z: v.z, nome: v.nome, r: 6 };
          J.tRota = 0;
          cel.fecha();
          J.hud.aviso(`${v.nome}: rota no mapa.`, 2.2);
        },
        { fraco: true },
      ),
    ],
  };
};
registra({
  id: 'garagem',
  nome: 'Garagem',
  cor: '#33506b',
  icone: 'garagem',
  ordem: 6,
  emblema: () => estado.carnes.filter((c) => c.atraso > 0).length,
  abre: (cel) => {
    const J = cel.jogo;
    const l = J.veiculos.filter((v) => v.dono === 'meu');
    return {
      corpo: [
        secao(
          'O que é seu',
          l.map((v) =>
            linha({
              ico: desenho(v),
              cor: v.visual.cor,
              titulo: v.nome,
              sub: [onde(J, v), v.motorizado && `tanque ${round(v.combustivel * 100)}%`, doVeiculo(v.id) && 'no carnê']
                .filter(Boolean)
                .join(' · '),
              lado: '›',
              faz: () => cel.vai(um(cel, v.id)),
            }),
          ),
        ),
        nota(
          'Moto e carro usado: Oficina do Neco, na Rua Maracujá. Zero e importado: Tiê Motors, no bairro das Garças.',
        ),
      ],
    };
  },
});
