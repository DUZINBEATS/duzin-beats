// Moto e carro: a vitrine de quem vende e o balcão da oficina para o que já é seu (conserto, pintura, adesivo, roda e venda).
import { estado, salva, movimenta } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { reais, limita, sorteia, dist2d } from '../nucleo/util.js';
import { MODELOS, kmh } from '../atores/garagem.js';
import { Veiculo } from '../atores/veiculo.js';
import { cabeca } from '../vida/corpo.js';
import { simula, assina, doVeiculo, quitacao, nomeSujo, VEZES, LIMITE } from '../vida/carne.js';
import { VENDEDORES } from '../vida/vendedores.js';
import { estudio, atendente, fichas, rodape } from './provador.js';
import { barra } from './celular.js';
import { cria } from './hud.js';

const { sin, max, round } = Math;
export const CORES = [
  ['Vermelho', '#a50d0c'],
  ['Preto', '#101114'],
  ['Branco', '#e7e5df'],
  ['Prata', '#b9bcc0'],
  ['Azul', '#1d3f7a'],
  ['Verde', '#1f5a3c'],
  ['Amarelo', '#d9a21a'],
  ['Laranja', '#d8571e'],
  ['Roxo', '#4a2a6b'],
  ['Rosa', '#c2457e'],
  ['Vinho', '#54161f'],
  ['Turquesa', '#1f8a8a'],
];
const KITS = [
  ['nenhum', 'Sem adesivo'],
  ['ligeira', 'Original'],
  ['quebrada', 'Quebrada'],
  ['tricolor', 'Tricolor'],
];
const AROS = [
  ['Preto', '#1b1c1e'],
  ['Prata', '#a9adb2'],
  ['Dourado', '#c9a227'],
  ['Vermelho', '#a3202a'],
  ['Branco', '#e3e0d8'],
  ['Azul', '#1f55b5'],
];
const meio = (v) => round(v / 1000) * 1000;
const aDela = (M) => (M.artigo === 'a' ? 'a' : 'o');
const fina = (M) => (M.preco ?? 0) >= 10000000;
const tabela = (M) => {
  const c = M.tipo === 'carro';
  const f = fina(M);
  return { cor: f ? 900000 : c ? 120000 : 35000, kit: 18000, aro: f ? 1200000 : c ? 140000 : 25000 };
};
/** Quanto o Neco paga: sessenta por cento, menos o amassado, menos o que falta do carnê. */
export const paga = (id) => {
  const M = MODELOS[estado.garagem[id]?.modelo ?? id];
  const c = doVeiculo(id);
  return max(0, meio(M.preco * 0.6 * (1 - (estado.dano[id] ?? 0) * 0.5)) - (c ? quitacao(c) : 0));
};
export const conserto = (id, dano) => {
  const M = MODELOS[estado.garagem[id]?.modelo ?? id];
  return dano < 0.01 ? 0 : max(1500, round((M.preco * 0.1 * dano + (M.tipo === 'bike' ? 1500 : 4000)) / 100) * 100);
};

/** Palco: um veículo de mostruário no lugar combinado, a câmera passeando em volta e o resto da rua fora da frente. */
function palco(jogo, op) {
  const L = jogo.lojas;
  const V = op.vitrine;
  const j = jogo.jogador;
  const sumidos = jogo.veiculos.filter((v) => !v.escondido && dist2d(v.x, v.z, V.x, V.z) < 3.6);
  const parado = jogo.estacionados.lista.filter((v) => !v.foi && dist2d(v.x, v.z, V.x, V.z) < 2.6);
  const t0 = jogo.t;
  let mexeu = false;
  let S = null;
  sumidos.forEach((v) => {
    v.escondido = true;
  });
  parado.forEach((v) => {
    v.foi = true;
  });
  j.oculto = true;
  const mostra = (modelo, cor, visual) => {
    const v = new Veiculo({ id: 'mostra', modelo, x: V.x, z: V.z, yaw: V.yaw, cor, visual, dono: 'venda' });
    v.leva(V.x, V.z, V.yaw);
    if (V.y != null) {
      v.y = v.base = V.y;
      v._matriz();
    }
    L.mostra = v;
    return v;
  };
  S = estudio(jogo, {
    titulo: op.titulo,
    yaw: V.gira,
    alto: () => (L.mostra?.tipo === 'carro' ? 1.9 : 1.62),
    largo: () => (L.mostra?.tipo === 'carro' ? 4.75 : 2.5),
    sobe: 0.17,
    fov: 44,
    centro: () => {
      const v = L.mostra;
      if (S && !mexeu) S.E.yaw = V.gira + 0.36 * sin((jogo.t - t0) * 0.42);
      return v ? [v.x, v.y + (v.tipo === 'carro' ? 0.62 : 0.56), v.z] : [V.x, 0.6, V.z];
    },
    gira: (dx, dy, E) => {
      mexeu = true;
      E.yaw = limita(E.yaw - dx * 0.008, V.gira - 1.3, V.gira + 1.15);
      E.sobe = limita(E.sobe + dy * 0.003, 0.02, 0.6);
    },
    aoFechar: () => {
      L.mostra = null;
      j.oculto = false;
      sumidos.forEach((v) => {
        v.escondido = false;
      });
      parado.forEach((v) => {
        v.foi = false;
      });
      op.aoFechar?.();
    },
  });
  S.mostra = mostra;
  S.livre = !sumidos.length;
  return S;
}
const bolinhas = (l, qual, faz) =>
  cria(
    'div.cores',
    l.map(([nome, hex]) => {
      const b = cria('button' + (hex === qual ? '.liga' : ''), null, {
        ariaLabel: nome,
        title: nome,
        onclick: () => {
          som.clique();
          faz(hex);
        },
      });
      b.style.setProperty('--cor', hex);
      return b;
    }),
  );
const medida = (nome, k, texto) =>
  cria('div.medida', [cria('span', nome), barra(limita(k * 100, 4, 100), '#f2b632'), cria('b', texto)]);
const ficha = (M) => {
  const f = M.fisica;
  const carro = M.tipo === 'carro';
  const s = (f.acel ?? 7) / 13.6;
  return [
    medida('Velocidade', (f.vmax ?? 25) / 47, `${kmh(M)} km/h`),
    medida('Arrancada', s, s > 0.8 ? 'foguete' : s > 0.5 ? 'esperta' : s > 0.4 ? 'honesta' : 'com fé'),
    medida(
      'Curva',
      carro ? ((f.aderencia ?? 1.72) - 1.15) / 0.95 : 0.6,
      carro ? ((f.aderencia ?? 1.72) > 1.9 ? 'gruda' : f.cg > 0.6 ? 'balança' : 'segura') : 'deita',
    ),
  ];
};

/** Loja de moto e carro. lista = modelos | vitrine = { x, z, y, yaw, gira } */
export function revenda(jogo, { quem, titulo, lista, vitrine, escolhido }) {
  const F = VENDEDORES[quem];
  const A = atendente(quem);
  const S = palco(jogo, {
    titulo,
    vitrine,
    aoFechar: () => {
      if (!levou) jogo.hud.radio(quem, sorteia(F.sai));
    },
  });
  const tem = (id) => !!estado.garagem[id];
  let id = escolhido ?? lista.find((q) => !tem(q)) ?? lista[0];
  let cor = null;
  let assinando = false;
  let levou = false;
  const troca = (q) => {
    id = q;
    cor = MODELOS[q].cor;
    assinando = false;
    S.mostra(q, cor);
    A.fala(F.prova);
    monta();
  };
  const monta = () => {
    const M = MODELOS[id];
    const s = simula(M.preco);
    const d = estado.dinheiro;
    const sujo = nomeSujo();
    const cores = CORES.some(([, h]) => h === M.cor) ? CORES : [['De fábrica', M.cor], ...CORES];
    S.corpo.replaceChildren(
      A,
      fichas(
        lista.map((q) => [q, MODELOS[q].nome + (tem(q) ? ' ✓' : ''), q === id]),
        troca,
      ),
      cria('h3.modelo', M.nome),
      cria('p.nota', M.nota),
      bolinhas(cores, cor, (h) => {
        cor = h;
        S.mostra(id, cor);
        monta();
      }),
      ...ficha(M),
      cria(
        'p.nota',
        tem(id)
          ? `${aDela(M).toUpperCase()} ${M.nome} já é ${M.artigo === 'a' ? 'sua' : 'seu'}. Conserto, pintura e venda são no balcão do Neco.`
          : `Carnê: ${reais(s.entrada)} de entrada e ${VEZES} parcelas de ${reais(s.parcela)}, uma por dia. No fim sai ${reais(s.total)}.`,
      ),
    );
    if (tem(id))
      return rodape(S.pe, {
        linha: 'É ' + (M.artigo === 'a' ? 'sua' : 'seu'),
        nota: `Você tem ${reais(d)}.`,
        botoes: [],
      });
    if (assinando)
      return rodape(S.pe, {
        linha: `${reais(s.entrada)} agora`,
        nota: `Juro: ${reais(s.total - M.preco)}. Com ${LIMITE} parcelas atrasadas, levam ${aDela(M)} ${M.nome} de volta e você perde o que pagou.`,
        botoes: [
          ['Assinar', () => compra(true)],
          [
            'Voltar',
            () => {
              assinando = false;
              monta();
            },
            { fraco: true },
          ],
        ],
      });
    rodape(S.pe, {
      linha: reais(M.preco),
      nota: sujo ? `Nome sujo por mais ${sujo} ${sujo > 1 ? 'dias' : 'dia'}: só à vista.` : `Você tem ${reais(d)}.`,
      botoes: [
        ['À vista', () => compra(false), { trava: d < M.preco }],
        [
          'Carnê',
          () => {
            assinando = true;
            A.fala(F.carne);
            monta();
          },
          { fraco: true, trava: d < s.entrada || !!sujo },
        ],
      ],
    });
    if (d < s.entrada) A.fala(F.falta);
  };
  const compra = (carne) => {
    const M = MODELOS[id];
    const primeira = !Object.keys(estado.garagem).some((q) => MODELOS[estado.garagem[q].modelo ?? q]?.tipo === M.tipo);
    if (carne) assina(id, M.nome, M.preco, quem);
    else movimenta(-M.preco, M.nome, 'compra');
    levou = true;
    const naVitrine = vitrine.y == null && S.livre;
    estado.garagem[id] = { cor, ...(naVitrine ? { x: vitrine.x, z: vitrine.z, yaw: vitrine.yaw } : {}) };
    estado.tanque[id] = 0.35;
    estado.dano[id] = 0;
    S.fecha();
    jogo.meus();
    const v = jogo.veiculo(id);
    if (!naVitrine) jogo.traz(v);
    jogo.guarda(v);
    estado.usando = id;
    salva();
    som.sobe();
    jogo.hud.letreiro(
      M.nome,
      primeira
        ? M.tipo === 'carro'
          ? 'Seu primeiro carro. Ninguém vai saber disso, menos a rua inteira.'
          : 'Sua primeira moto. A Magrela entendeu, mas ficou sentida.'
        : `Agora é ${M.artigo === 'a' ? 'sua' : 'seu'}. O tanque veio quase vazio: o posto fica na baixada.`,
      5,
    );
    jogo.hud.radio(quem, sorteia(F.compra));
    cabeca(M.preco > 5e7 ? 14 : primeira ? 12 : 6, `Comprou: ${M.nome}`);
    eventos.emite('comprou', { id, modelo: id, preco: M.preco, carne, primeira, tipo: M.tipo });
  };
  troca(id);
  A.fala(F.oi());
  return S;
}

/** Balcão da oficina: o que já é seu. Tudo aparece no veículo antes de pagar. */
export function oficina(jogo, { vitrine, escolhido }) {
  const F = VENDEDORES.neco;
  const A = atendente('neco');
  const S = palco(jogo, { titulo: 'Oficina do Neco', vitrine, aoFechar: () => {} });
  const meus = () => jogo.veiculos.filter((v) => v.dono === 'meu' && !v.barco);
  const pior = meus()
    .filter((v) => v.dano > 0.08)
    .sort((a, b) => b.dano - a.dano)[0];
  let id = escolhido ?? pior?.id ?? estado.usando;
  let aba = 'conserto';
  let prova = {};
  let vendendo = false;
  if (!meus().some((v) => v.id === id)) id = meus()[0]?.id;
  const troca = (q) => {
    id = q;
    prova = {};
    vendendo = false;
    const v = jogo.veiculo(q);
    if (v.bike && aba !== 'conserto') aba = 'conserto';
    mostra();
    A.fala(v.bike ? F.bike : F.meu);
    monta();
  };
  const mostra = () => {
    const v = jogo.veiculo(id);
    S.mostra(v.modelo, prova.cor ?? v.visual.cor, { ...v.visual, ...prova, cor: prova.cor ?? v.visual.cor });
  };
  const monta = () => {
    const v = jogo.veiculo(id);
    const M = v.M;
    const P = tabela(M);
    const d = estado.dinheiro;
    const longe = dist2d(v.x, v.z, vitrine.x, vitrine.z) > 45 && !v.bike ? 1000 : 0;
    const abas = v.bike
      ? [['conserto', 'Conserto']]
      : [
          ['conserto', 'Conserto'],
          ['cor', 'Pintura'],
          ...(M.tipo === 'moto' ? [['kit', 'Adesivo']] : []),
          ['aro', 'Roda'],
          ['vender', 'Vender'],
        ];
    const dentro = [];
    const c = conserto(id, v.dano);
    const inteira = round((1 - v.dano) * 100);
    let total = 0;
    let botoes;
    let linha;
    let aviso = `Você tem ${reais(d)}.${longe ? ' O guincho até aqui já está na conta (R$ 10).' : ''}`;
    if (aba === 'conserto') {
      dentro.push(
        medida('Lataria', inteira / 100, `${inteira}%`),
        cria(
          'p.nota',
          c
            ? 'Amassado, solda, alinhamento e a opinião do Neco, que vem junto.'
            : 'Inteira. O Neco ficou até sem assunto.',
        ),
      );
      total = c ? c + longe : 0;
      linha = c ? reais(total) : 'Nada para consertar';
      botoes = [
        [
          'Consertar',
          () =>
            faz(total, 'Conserto', () => {
              v.dano = estado.dano[id] = 0;
            }),
          { trava: !c || d < total },
        ],
      ];
    } else if (aba === 'vender') {
      const p = paga(id);
      const k = doVeiculo(id);
      dentro.push(
        cria(
          'p.nota',
          `${F.vendeu[0]} ${v.dano > 0.05 ? 'O amassado entrou no desconto.' : ''} ${k ? `O que falta do carnê (${reais(quitacao(k))}) já saiu da conta.` : ''}`,
        ),
      );
      linha = reais(p);
      aviso = vendendo ? `Tem certeza? ${aDela(M).toUpperCase()} ${M.nome} vai embora hoje.` : aviso;
      botoes = vendendo
        ? [
            ['Vender mesmo', vende],
            [
              'Não, fica',
              () => {
                vendendo = false;
                monta();
              },
              { fraco: true },
            ],
          ]
        : [
            [
              'Vender',
              () => {
                vendendo = true;
                monta();
              },
            ],
          ];
    } else {
      const atual = aba === 'kit' ? (v.visual.kit ?? 'nenhum') : v.visual[aba];
      const q = prova[aba] ?? atual;
      const usa = (x) => {
        if (x === atual) delete prova[aba];
        else prova[aba] = x;
        mostra();
        monta();
      };
      dentro.push(
        aba === 'kit'
          ? fichas(
              KITS.map(([k, n]) => [k, n, k === q]),
              usa,
            )
          : bolinhas(aba === 'cor' ? CORES : AROS, q, usa),
      );
      const muda = Object.keys(prova);
      total = muda.reduce((s, k) => s + P[k], 0) + (muda.length ? longe : 0);
      dentro.push(
        cria(
          'p.nota',
          `Pintura ${reais(P.cor)}${M.tipo === 'moto' ? `, adesivo ${reais(P.kit)}` : ''}, roda ${reais(P.aro)}. Pode juntar tudo e pagar de uma vez.`,
        ),
      );
      linha = total ? reais(total) : 'Escolha e veja nela';
      if (M.artigo === 'o' && !total) linha = 'Escolha e veja nele';
      botoes = [
        [
          'Fazer',
          () =>
            faz(
              total,
              muda.length > 1 ? 'Serviço completo' : { cor: 'Pintura', kit: 'Adesivo', aro: 'Roda' }[muda[0]],
              () => {
                Object.assign(v.visual, prova);
                const g = estado.garagem[id];
                if (prova.cor) g.cor = prova.cor;
                g.visual = {
                  ...(g.visual ?? {}),
                  ...(prova.kit ? { kit: prova.kit } : {}),
                  ...(prova.aro ? { aro: prova.aro } : {}),
                };
                prova = {};
              },
            ),
          { trava: !total || d < total },
        ],
      ];
      if (total > d) A.fala(F.falta);
    }
    S.corpo.replaceChildren(
      A,
      fichas(
        meus().map((q) => [q.id, q.nome, q.id === id]),
        troca,
        'meus',
      ),
      v.bike
        ? ''
        : fichas(
            abas.map(([a, n]) => [a, n, a === aba]),
            (a) => {
              aba = a;
              vendendo = false;
              monta();
            },
            'abas',
          ),
      cria('h3.modelo', v.nome),
      ...dentro,
    );
    rodape(S.pe, { linha, nota: aviso, botoes });
  };
  const faz = (total, oque, aplica) => {
    const v = jogo.veiculo(id);
    movimenta(-total, `${oque}: ${v.nome}`, 'compra');
    aplica();
    if (jogo.jogador.veiculo !== v && dist2d(v.x, v.z, vitrine.x, vitrine.z) > 45)
      v.leva(vitrine.x, vitrine.z, vitrine.yaw);
    jogo.guarda(v);
    som.gasta();
    A.fala(F.feito);
    cabeca(1.5, oque);
    mostra();
    monta();
  };
  const vende = () => {
    const v = jogo.veiculo(id);
    const p = paga(id);
    const k = doVeiculo(id);
    if (k) estado.carnes.splice(estado.carnes.indexOf(k), 1);
    movimenta(p, `Vendeu: ${v.nome}`, 'compra');
    jogo.tiraVeiculo(v);
    delete estado.garagem[id];
    delete estado.dano[id];
    delete estado.tanque[id];
    estado.usando = 'magrela';
    som.moeda();
    eventos.emite('vendeu', { id, valor: p });
    salva();
    A.fala(F.vendeu.slice(1));
    aba = 'conserto';
    vendendo = false;
    prova = {};
    id = meus()[0].id;
    mostra();
    monta();
  };
  troca(id);
  A.fala(F.oi());
  return S;
}
