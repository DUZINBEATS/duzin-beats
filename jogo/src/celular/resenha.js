// RESENHA, as conversas do celular, e AGENDA, tudo que está aberto para fazer.
// Outros módulos somam botões na conversa: somaAcao((id, cel) => [{ t, faz, trava, nota }]) e linhas na agenda: somaNaAgenda((cel) => Node | null).
import { estado, salva } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { dist2d, valor } from '../nucleo/util.js';
import { PERSONAGENS } from '../gente/personagens.js';
import { TIPOS, tipoDe } from '../missoes/tipos.js';
import { zonaEm } from '../mundo/mapa/mapa.js';
import { laco } from '../vida/corpo.js';
import { cria, hora } from '../tela/hud.js';
import { registra, linha, secao, nota, botao, corDe, inicial } from './celular.js';

/** Papo de mensagem: [o que eu mando, o que a pessoa responde]. */
const PAPO = {
  mae: [
    ['Mãe, tô bem. Já comi.', 'Comeu o quê? Salgadinho não é comida, Ícaro.'],
    ['Precisa de alguma coisa da rua?', 'Preciso que você volte inteiro.'],
    ['Te amo, dona Marlene.', 'Ih. O que foi que você quebrou?'],
    ['Vou chegar tarde hoje.', 'Deixo o prato no micro-ondas. E leva casaco!'],
    ['Tá em casa?', 'Tô. Onde mais eu ia estar com essa roupa toda pra passar?'],
  ],
  cida: [
    ['Tem entrega hoje, dona Cida?', 'Sempre tem. Perna é que falta.'],
    ['O bolo de fubá saiu?', 'Saiu e já acabou. Quem cochila, meu filho…'],
    ['Obrigado pela oportunidade, viu?', 'Agradece pedalando.'],
    ['Tá movimentado aí?', 'Fila na porta e o forno apitando. Do jeito que eu gosto.'],
  ],
  zeca: [
    ['Qual a boa hoje?', 'A boa é dinheiro. O resto é consequência.'],
    ['Tá sumido, Zeca.', 'Sumido é bom. Achado é que é problema.'],
    ['Lembra da pipa no telhado da Lurdes?', 'kkkkk ela correu atrás da gente com a vassoura até a feira'],
    ['Se cuida, mano.', 'Quem se cuida não sobe na vida, Asa.'],
  ],
  ruan: [
    ['Domingo tem jogo?', 'Tem. E tu fica na zaga, que no ataque é vergonha.'],
    ['Valeu por tudo, irmão.', 'Que isso. Tamo junto. Tá tudo certo aí?'],
    ['Como tá a obra?', 'Sol na cabeça e cimento no pulmão. Mas sai.'],
    ['Bora um açaí?', 'Se for por sua conta eu já tô na porta.'],
  ],
  luana: [
    ['Boa prova hoje!', 'Me pergunta um osso. Qualquer um. Tô desesperada.'],
    ['Guarda um açaí pra mim?', 'Com tudo ou com juízo?'],
    ['Cheguei em casa.', 'Que bom. Agora dorme, que amanhã tem vida.'],
    ['Como foi o plantão?', 'Longo. Mas uma senhora me chamou de anjo, então valeu.'],
  ],
  neco: [
    ['A Magrela tá rangendo.', 'Óleo. Sempre é óleo. Quando não é óleo, é dinheiro.'],
    ['Tem moto barata aí?', 'Barata, boa e rápida. Escolhe duas.'],
    ['Consertou o rádio?', 'Esse aí não tem conserto. Igual o dono.'],
  ],
  bira: [
    ['Tio Bira, tem roda hoje?', 'Onde tem dois e um pandeiro, tem roda.'],
    ['Meu pai tocava bem?', 'Errava a letra e acertava a gente. Passa aqui que eu te conto.'],
    ['Tá bem, tio?', 'Velho, mas afinado.'],
  ],
  tiao: [
    ['Fiado?', 'Amanhã.'],
    ['Passou o jogo aí?', 'Passou. Perdemos. Mas perdemos juntos.'],
  ],
  pastora: [
    ['Irmã, ora por mim.', 'Já tô orando desde que você nasceu, menino.'],
    ['Que horas é o culto?', 'Domingo às 18h. Mas a porta não fecha.'],
  ],
  safira: [
    ['Como foi a noite?', 'Trabalhei, ri, cansei. Igual todo mundo.'],
    ['Chegou bem em casa?', 'Cheguei. Pouca gente pergunta isso, sabia?'],
  ],
  lurdes: [
    ['Bênção, dona Lurdes.', 'Deus te abençoe. Escrevi isso em vinte minutos, então dá valor.'],
    ['Sobrou bolo?', 'Sobrou farelo e saudade.'],
  ],
};
const LACO = { mae: 'mae', cida: 'chefe', ruan: 'amigos', zeca: 'amigos' };
const ACOES = [];
/** Mais um botão na conversa: fn(id, cel) => [{ t, faz, trava, nota }]. @public */
export const somaAcao = (fn) => ACOES.push(fn);
const conhece = (id) => !!estado.celular.vistos['gente-' + id];
let digita = null;
const contatos = () => {
  const C = estado.celular.conversas;
  const l = new Set([...Object.keys(C), ...Object.keys(PAPO).filter(conhece)]);
  const q = (id) => {
    const m = C[id]?.at(-1);
    return m ? m.dia * 24 + m.hora : -1;
  };
  return [...l].sort((a, b) => q(b) - q(a));
};
const escreve = (id, m) => {
  const l = (estado.celular.conversas[id] ??= []);
  l.push({ dia: estado.tempo.dia, hora: +estado.tempo.hora.toFixed(2), ...m });
  if (l.length > 40) l.splice(0, l.length - 40);
  salva();
};
/** Manda a mensagem e, daqui a pouco, a pessoa responde. */
function manda(cel, id, t, volta, aoVoltar) {
  escreve(id, { t, eu: 1 });
  som.clique();
  if (volta) {
    digita = id;
    cel.jogo.daqui(1.3 + volta.length * 0.022, () => {
      digita = null;
      eventos.emite('recado', { de: id, texto: volta, calado: cel.aberto });
      if (cel.aberto) {
        som.recado();
        cel.refaz();
      }
      aoVoltar?.();
    });
  }
  cel.refaz();
}
const quando = (m) =>
  m.dia === estado.tempo.dia ? hora(m.hora) : m.dia === estado.tempo.dia - 1 ? 'ontem' : 'dia ' + m.dia;

registra({
  id: 'resenha',
  nome: 'Resenha',
  cor: '#2f8f5b',
  icone: 'resenha',
  ordem: 1,
  emblema: (J) => J.celular?.novos() ?? 0,
  abre: (cel) => {
    const l = contatos();
    return {
      corpo: l.length
        ? l.map((id) => {
            const m = estado.celular.conversas[id]?.at(-1);
            return linha({
              titulo: PERSONAGENS[id]?.nome ?? id,
              sub: digita === id ? 'digitando…' : m ? (m.eu ? 'Você: ' : '') + m.t : 'Mandar mensagem',
              lado: m ? quando(m) : null,
              ico: inicial(id),
              cor: corDe(id),
              novo: cel.novos(id),
              faz: () => conversa(cel, id),
            });
          })
        : nota('Ninguém ainda. Conheça gente na rua e o contato aparece aqui.'),
    };
  },
  conversa: (cel, de) => conversa(cel, de),
});
function conversa(cel, id) {
  cel.vai(() => {
    cel.leu(id);
    const l = estado.celular.conversas[id] ?? [];
    const P = PAPO[id] ?? [];
    const n = l.filter((m) => m.eu).length;
    const ops = P.length ? [P[n % P.length], P[(n + 1) % P.length]].filter((x, i, a) => a.indexOf(x) === i) : [];
    const mais = ACOES.flatMap((f) => f(id, cel) ?? []);
    let dia = 0;
    const corpo = l.flatMap((m) => {
      const b = cria('p.fala' + (m.eu ? '.eu' : ''), [m.t, cria('small', hora(m.hora))]);
      if (m.dia === dia) return b;
      dia = m.dia;
      return [cria('p.dia', m.dia === estado.tempo.dia ? 'Hoje' : quando(m)), b];
    });
    const fala = ([eu, volta]) =>
      botao(
        eu,
        () =>
          manda(cel, id, eu, volta, () => {
            const q = (estado.gente[id] ??= { nivel: 0, xp: 0 });
            const agora = estado.tempo.dia * 24 + estado.tempo.hora;
            if (agora - (q.zap ?? -99) < 6) return;
            q.zap = agora;
            q.xp = (q.xp ?? 0) + 2;
            if (LACO[id]) laco(LACO[id], 1, true);
            salva();
          }),
        { fraco: 1, trava: digita === id },
      );
    return {
      titulo: PERSONAGENS[id]?.nome ?? id,
      cor: '#2f8f5b',
      classe: 'papo',
      corpo: [
        corpo.length ? corpo : nota(PERSONAGENS[id]?.quem ?? 'Diga oi.'),
        digita === id && cria('p.fala.digita', '…'),
      ],
      pe: [
        ...mais.map((a) => {
          const b = botao(a.t, () => a.faz(cel), { trava: a.trava });
          if (a.nota) b.append(cria('small', a.nota));
          return b;
        }),
        ...ops.map(fala),
      ],
      pronto: () => {
        const r = cel.tela.querySelector('.rola');
        r.scrollTop = 1e6;
      },
    };
  });
}

const DA_AGENDA = [];
/** Mais uma linha na agenda: fn(cel) => Node | null. @public */
export const somaNaAgenda = (fn) => DA_AGENDA.push(fn);
registra({
  id: 'agenda',
  nome: 'Agenda',
  cor: '#b8791f',
  ordem: 4,
  icone:
    '<path d="M4 5h3V3h2v2h6V3h2v2h3v16H4zm2 5v9h12v-9zm2 2h3v3H8zm5 0h3v1.5h-3zm0 3h3v1.5h-3z" fill-rule="evenodd"/>',
  abre: (cel) => {
    const J = cel.jogo;
    const M = J.missoes;
    const j = J.jogador;
    const D = estado.celular.destino;
    const bloco = [];
    if (M.atual)
      bloco.push(
        secao(
          'Agora',
          linha({ titulo: M.atual.m.titulo, sub: valor(M.etapa?.objetivo, M.dados) }),
          M.atual.m.semVolta
            ? null
            : botao(
                'Largar isso',
                () => {
                  cel.fecha();
                  M.falha('', { sozinha: true });
                  J.hud.aviso('Você largou. Dá para voltar depois.', 2.6);
                },
                { fraco: 1 },
              ),
        ),
      );
    const p = M.pontos();
    const por = {};
    for (const q of p) for (const m of q.lista) (por[tipoDe(m)] ??= []).push([m, q]);
    for (const [t, T] of Object.entries(TIPOS))
      if (por[t])
        bloco.push(
          secao(
            T.nome,
            por[t].map(([m, q]) => {
              const ali = D && dist2d(D.x, D.z, q.x, q.z) < 1;
              return linha({
                titulo: m.titulo,
                sub: ali ? 'indo para lá' : (q.quem ? J.hud.nome(q.quem) + ', ' : '') + zonaEm(q.x, q.z),
                lado: Math.round(dist2d(j.x, j.z, q.x, q.z) / 10) * 10 + ' m',
                ico: T.svg,
                cor: T.cor,
                faz: () => {
                  estado.celular.destino = ali
                    ? null
                    : { x: q.x, z: q.z, nome: q.quem ? J.hud.nome(q.quem) : m.titulo, r: 6 };
                  J.tRota = 0;
                  salva();
                  J.hud.aviso(ali ? 'GPS desligado' : 'GPS ligado: ' + m.titulo, 2);
                  cel.refaz();
                },
              });
            }),
          ),
        );
    bloco.push(...DA_AGENDA.map((f) => f(cel)).filter(Boolean));
    return {
      corpo: bloco.length ? bloco : nota('Nada marcado. Dá uma volta, conversa com o pessoal, que a vida te acha.'),
      pe: botao('Ver no mapa', () => {
        cel.fecha();
        J.mapao.abre();
      }),
    };
  },
});
registra({
  id: 'mapa',
  nome: 'Mapa',
  cor: '#2c6e8f',
  icone: 'lugares',
  ordem: 5,
  abre: (cel) => {
    cel.fecha();
    cel.jogo.mapao.abre();
    return {};
  },
});
