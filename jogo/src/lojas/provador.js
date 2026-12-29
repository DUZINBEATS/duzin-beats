// Provador, barbearia e guarda-roupa: a mesma câmera de estúdio, o boneco girando com o dedo e a folha do lado (embaixo, com o celular em pé).
import { estado, salva, movimenta } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { som } from '../nucleo/som.js';
import { reais, limita, sorteia } from '../nucleo/util.js';
import { ROUPAS, PARTES, CORTES, TINTAS_CABELO, estilo } from '../vida/visual.js';
import { PERSONAGENS } from '../gente/personagens.js';
import { andando } from '../gente/poses/andar.js';
import { sentado } from '../gente/poses/cena.js';
import { gesto } from '../gente/poses/gestos.js';
import { cabeca } from '../vida/corpo.js';
import { cria } from '../tela/hud.js';

const { sin, cos } = Math;

/** Abre a folha com o estúdio atrás. op: { titulo, centro(), alto, largo, yaw, fov, longe, sobe, gira(dx, dy, E), aoFechar, pe, fechar }. Devolve { corpo, pe, E, fecha }. */
export function estudio(jogo, op) {
  const j = jogo.jogador;
  const pe = cria('div.caixa');
  const f = jogo.folha(op.titulo, null, {
    classe: 'lado',
    fechar: op.fechar ?? 'Sair',
    pe,
    aoFechar: () => {
      op.aoFechar?.();
      solta();
    },
  });
  const raiz = f.raiz;
  raiz.classList.add('estudio');
  rolou = {};
  jogo.semTela = true;
  const E = jogo.camera.estudio({ ...op, folha: raiz.firstElementChild });
  let dedo = null;
  const desce = (e) => {
    if (e.target !== raiz) return;
    dedo = { id: e.pointerId, x: e.clientX, y: e.clientY };
    raiz.setPointerCapture?.(e.pointerId);
  };
  const anda = (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    op.gira?.(e.clientX - dedo.x, e.clientY - dedo.y, E);
    dedo.x = e.clientX;
    dedo.y = e.clientY;
  };
  const sobe = () => {
    dedo = null;
  };
  raiz.addEventListener('pointerdown', desce);
  raiz.addEventListener('pointermove', anda);
  raiz.addEventListener('pointerup', sobe);
  raiz.addEventListener('pointercancel', sobe);
  let solto = false;
  const solta = () => {
    if (solto) return;
    solto = true;
    raiz.removeEventListener('pointerdown', desce);
    raiz.removeEventListener('pointermove', anda);
    raiz.removeEventListener('pointerup', sobe);
    raiz.removeEventListener('pointercancel', sobe);
    raiz.classList.remove('estudio');
    jogo.semTela = false;
    if (!op.fica?.()) jogo.camera.solta(j);
  };
  return { corpo: f.corpo, pe, E, fecha: f.fecha, raiz };
}

/** Quem atende fala dentro da folha: a voz é a mesma da rua, e o texto fica até a próxima. */
export function atendente(id) {
  const t = cria('p', '');
  const e = cria('div.atende', [cria('b', PERSONAGENS[id]?.curto ?? PERSONAGENS[id]?.nome ?? ''), t]);
  let ultima = '';
  e.fala = (...l) => {
    const op = l.flat().filter((x) => x && x !== ultima);
    if (!op.length) return;
    ultima = sorteia(op);
    t.textContent = ultima;
    e.classList.remove('nova');
    void e.offsetWidth;
    e.classList.add('nova');
    som.fala(PERSONAGENS[id]?.tom ?? 220);
  };
  return e;
}
let rolou = {}; // onde cada fileira de abas parou: a folha é remontada a cada toque e não pode voltar para o começo
export const fichas = (l, faz, fila = '') => {
  const e = cria(
    'div.fichas',
    l.map(([id, nome, liga]) =>
      cria('button' + (liga ? '.liga' : ''), nome, {
        onclick: () => {
          som.clique();
          rolou[fila] = e.scrollLeft;
          faz(id);
        },
      }),
    ),
  );
  requestAnimationFrame(() => {
    e.scrollLeft = rolou[fila] ?? 0;
    const b = e.querySelector('.liga');
    if (!b) return;
    const a = b.offsetLeft - e.offsetLeft;
    if (a + b.offsetWidth > e.scrollLeft + e.clientWidth - 14) e.scrollLeft = a + b.offsetWidth - e.clientWidth + 34;
    else if (a < e.scrollLeft + 14) e.scrollLeft = a - 34;
  });
  return e;
};
const carta = (r, { usa, lado, faz }) =>
  cria('button.peca' + (usa ? '.usa' : ''), [cria('b', r.nome), r.nota && cria('small', r.nota), cria('span', lado)], {
    onclick: () => {
      som.clique();
      faz();
    },
  });
/** Rodapé de compra: o que leva, quanto custa, quanto tem. */
export function rodape(pe, { linha, nota, botoes }) {
  pe.replaceChildren(
    cria('div.conta', [cria('b', linha), nota && cria('small', nota)]),
    cria(
      'div.botoes',
      botoes.map(([t, faz, op = {}]) =>
        cria('button.' + (op.fraco ? 'fraco' : 'forte'), t, {
          disabled: !!op.trava,
          onclick: () => {
            som.clique();
            faz();
          },
        }),
      ),
    ),
  );
}

const SOLTAS = ['cabeca', 'olhos', 'pescoco', 'pulso', 'ombro']; // o que dá para usar ou não usar
const meu = (id) => !ROUPAS[id].preco || estado.armario.includes(id);

/** Provador de verdade: veste tudo que quiser, gira, confere, e só paga no fim. loja: moda | grife | camelo. */
export function provador(jogo, { loja, quem, titulo, falas, volta }) {
  const j = jogo.jogador;
  const prova = {};
  const y0 = j.yaw;
  const A = atendente(quem);
  const ids = Object.keys(ROUPAS).filter((id) => ROUPAS[id].loja === loja);
  const partes = Object.keys(PARTES).filter((p) => ids.some((id) => ROUPAS[id].parte === p));
  let parte = partes[0];
  let antes = estilo();
  let comprou = false;
  const S = estudio(jogo, {
    titulo,
    centro: () => [j.x, j.y + 0.93, j.z],
    alto: 1.98,
    largo: 1.15,
    yaw: y0,
    sobe: 0.1,
    fov: 40,
    gira: (dx) => {
      j.yaw += dx * 0.011;
    },
    aoFechar: () => {
      j.acao = null;
      j.veste();
      j.yaw = volta ?? y0;
      if (!comprou) falas.sai && jogo.hud.radio(quem, sorteia(falas.sai));
    },
  });
  const confere = () => {
    const nome = sorteia(['palma', 'relogio', 'cintura', 'olha', 'pescoco']);
    const T = { palma: 3.4, relogio: 3.2, cintura: 4.2, olha: 4.8, pescoco: 3.4 }[nome];
    j.faz(T, (k, t) => {
      andando(0, 0, t);
      return gesto(nome, k * T);
    });
  };
  const troca = (id) => {
    const p = ROUPAS[id].parte;
    const tinha = prova[p] === id || (prova[p] === undefined && estado.visual[p] === id);
    if (tinha) {
      if (prova[p] !== undefined) delete prova[p];
      else if (SOLTAS.includes(p)) prova[p] = null;
    } else prova[p] = id;
    j.veste(ROUPAS[id].capuz && !tinha ? { ...prova, capuz: true } : prova); // o capuz já aparece na cabeça
    if (!tinha) {
      confere();
      A.fala(falas.peca?.[id] ?? falas.peca?.[ROUPAS[id].v.cima?.pano] ?? falas.prova);
    }
    monta();
  };
  const monta = () => {
    const leva = Object.values(prova).filter((id) => id && !meu(id));
    const total = leva.reduce((s, id) => s + ROUPAS[id].preco, 0);
    const falta = total - estado.dinheiro;
    const mudou = Object.entries(prova).some(([p, id]) => estado.visual[p] !== id);
    const agora = estilo(prova);
    S.corpo.replaceChildren(
      A,
      fichas(
        partes.map((p) => [p, PARTES[p], p === parte]),
        (p) => {
          parte = p;
          monta();
        },
      ),
      cria(
        'div.prateleira',
        ids
          .filter((id) => ROUPAS[id].parte === parte)
          .map((id) => {
            const usa = prova[parte] === id || (prova[parte] === undefined && estado.visual[parte] === id);
            return carta(ROUPAS[id], {
              usa,
              lado: meu(id) ? (usa ? 'vestindo' : 'é sua') : reais(ROUPAS[id].preco),
              faz: () => troca(id),
            });
          }),
      ),
    );
    rodape(S.pe, {
      linha: total ? reais(total) : `Estilo ${agora}`,
      nota: `${agora !== antes ? `Estilo ${antes} → ${agora}. ` : ''}Você tem ${reais(estado.dinheiro)}.`,
      botoes: [
        [
          falta > 0
            ? `Falta ${reais(falta)}`
            : total
              ? `Levar ${leva.length > 1 ? `${leva.length} peças` : ''}`.trim()
              : 'Vestir',
          paga,
          { trava: !mudou || falta > 0 },
        ],
      ],
    });
    if (falta > 0) A.fala(falas.falta);
  };
  const paga = () => {
    const leva = Object.values(prova).filter((id) => id && !meu(id));
    for (const id of leva) {
      movimenta(-ROUPAS[id].preco, ROUPAS[id].nome, 'compra');
      estado.armario.push(id);
    }
    const ganho = estilo(prova) - antes;
    for (const p in prova) {
      estado.visual[p] = prova[p];
      delete prova[p];
    }
    salva();
    eventos.emite('visual', {});
    comprou = true;
    antes = estilo();
    if (leva.length) {
      som.gasta();
      cabeca(limita(1 + ganho * 0.35, 1, 6), 'Roupa nova');
    }
    A.fala(leva.length ? falas.compra : falas.prova);
    confere();
    monta();
  };
  A.fala(falas.oi());
  monta();
  return S;
}

/** Barbearia: ele senta, a câmera fica no lugar do espelho e o corte muda na hora. b = { x, y, z, yaw } da cadeira. */
export function barbearia(jogo, { quem, titulo, falas, cadeira, volta }) {
  const j = jogo.jogador;
  const prova = {};
  const A = atendente(quem);
  const V = estado.visual;
  const barbeiro = jogo.pessoa(quem);
  const casa = barbeiro && { x: barbeiro.x, z: barbeiro.z, yaw: barbeiro.yaw, yaw0: barbeiro.yaw0 };
  let aba = 'corte';
  let pagou = false;
  const s = sin(cadeira.yaw);
  const c = cos(cadeira.yaw);
  const veste = () => j.veste({ ...prova, cabeca: null, olhos: null });
  j.poe(cadeira.x, cadeira.z, cadeira.yaw, cadeira.y);
  j.faz(
    1e9,
    (k, t) => {
      const p = sentado(t);
      p.cabY *= 0.18;
      p.cabX = 0;
      return p;
    },
    { fica: true },
  );
  veste();
  if (barbeiro) {
    Object.assign(barbeiro, {
      x: cadeira.x - s * 0.62 - c * 0.34,
      z: cadeira.z - c * 0.62 + s * 0.34,
      yaw: cadeira.yaw + 0.35,
      yaw0: cadeira.yaw + 0.35,
      pose: cortando,
    });
  }
  const S = estudio(jogo, {
    titulo,
    centro: () => [j.x + s * 0.02, j.y + 1.215, j.z + c * 0.02],
    alto: 0.66,
    largo: 0.52,
    yaw: cadeira.yaw + 0.35,
    sobe: 0.03,
    fov: 34,
    longe: 1.12,
    gira: (dx, dy, E) => {
      E.yaw -= dx * 0.011;
      E.sobe = limita(E.sobe + dy * 0.004, -0.12, 0.62);
    },
    fica: () => pagou,
    aoFechar: () => {
      if (!pagou) {
        levanta();
        jogo.hud.radio(quem, sorteia(falas.sai));
      }
    },
  });
  const levanta = () => {
    j.acao = null;
    j.poe(volta.x, volta.z, volta.yaw);
    j.veste();
    if (barbeiro) Object.assign(barbeiro, casa, { pose: null });
    jogo.camera.corta(volta.yaw);
  };
  const atual = () => ({ corte: prova.corte ?? V.corte, tinta: prova.tinta ?? V.tinta });
  const preco = () =>
    (prova.corte && prova.corte !== V.corte ? CORTES[prova.corte].preco : 0) +
    (prova.tinta && prova.tinta !== V.tinta ? TINTAS_CABELO[prova.tinta].preco : 0);
  const monta = () => {
    const T = aba === 'corte' ? CORTES : TINTAS_CABELO;
    const q = atual();
    const total = preco();
    const falta = total - estado.dinheiro;
    const mudou = q.corte !== V.corte || q.tinta !== V.tinta;
    S.corpo.replaceChildren(
      A,
      fichas(
        [
          ['corte', 'Corte', aba === 'corte'],
          ['tinta', 'Cor', aba === 'tinta'],
        ],
        (p) => {
          aba = p;
          monta();
        },
      ),
      cria(
        'div.prateleira',
        Object.keys(T).map((id) =>
          carta(T[id], {
            usa: q[aba] === id,
            lado: V[aba] === id ? 'o seu' : T[id].preco ? reais(T[id].preco) : 'de graça',
            faz: () => {
              prova[aba] = id;
              veste();
              A.fala(falas.peca[id] ?? falas.prova);
              monta();
            },
          }),
        ),
      ),
    );
    rodape(S.pe, {
      linha: total ? reais(total) : 'Só olhando',
      nota: `Você tem ${reais(estado.dinheiro)}.`,
      botoes: [[falta > 0 ? `Falta ${reais(falta)}` : 'Pode cortar', corta, { trava: !mudou || falta > 0 }]],
    });
    if (falta > 0) A.fala(falas.falta);
  };
  const corta = () => {
    const total = preco();
    const q = atual();
    const tempo = 0.4 + (q.corte === 'trancas' && V.corte !== 'trancas' ? 2.6 : 0) + (q.tinta !== V.tinta ? 0.8 : 0);
    const nome = [q.corte !== V.corte && CORTES[q.corte].nome, q.tinta !== V.tinta && TINTAS_CABELO[q.tinta].nome]
      .filter(Boolean)
      .join(' + ');
    pagou = true;
    if (total) movimenta(-total, `Barbearia: ${nome}`, 'compra');
    som.gasta();
    S.fecha();
    jogo.corpo.pula(tempo, sorteia(falas.corta), {
      noEscuro: () => {
        Object.assign(V, q);
        salva();
        jogo.camera.solta(j);
        levanta();
      },
      aoVoltar: () => {
        cabeca(3, 'Cabelo na régua');
        jogo.hud.radio(quem, sorteia(falas.compra));
      },
    });
  };
  A.fala(falas.oi());
  monta();
  return S;
}
/** Barbeiro trabalhando: uma mão segura o pente, a outra abre e fecha a tesoura. */
function cortando(t) {
  const p = andando(0, 0, t);
  const a = sin(t * 9) * 0.05;
  const b = sin(t * 0.7) * 0.12;
  p.omE = -1.44 + b * 0.6;
  p.omD = -1.54 - b * 0.6;
  p.cotE = -0.76;
  p.cotD = -0.71 + a;
  p.gE = 0.92;
  p.gD = 0.9;
  p.abE = -0.04;
  p.abD = -0.05;
  p.cabX = 0.26;
  p.cabY = b;
  p.tronco = 0.1;
  p.dD = a * 3;
  return p;
}

/** Guarda-roupa de casa: troca o que já é seu. */
export function guardaRoupa(jogo) {
  const j = jogo.jogador;
  const y0 = (j.yaw = 0);
  const S = estudio(jogo, {
    titulo: 'Guarda-roupa',
    centro: () => [j.x, j.y + 0.93, j.z],
    alto: 1.95,
    largo: 1.0,
    yaw: y0,
    sobe: 0.12,
    fov: 52,
    longe: 2.45,
    fechar: 'Pronto',
    gira: (dx) => {
      j.yaw += dx * 0.011;
    },
    aoFechar: () => {
      j.yaw = y0;
    },
  });
  const monta = () => {
    S.corpo.replaceChildren(
      ...Object.entries(PARTES)
        .map(([q, nome]) => {
          const minhas = estado.armario.filter((id) => ROUPAS[id]?.parte === q);
          if (!minhas.length) return null;
          return cria('section', [
            cria('h3', nome),
            cria(
              'div.prateleira',
              minhas.map((id) => {
                const usa = estado.visual[q] === id;
                return carta(ROUPAS[id], {
                  usa,
                  lado: usa ? 'vestindo' : 'vestir',
                  faz: () => {
                    estado.visual[q] = usa && SOLTAS.includes(q) ? null : id;
                    salva();
                    eventos.emite('visual', {});
                    monta();
                  },
                });
              }),
            ),
          ]);
        })
        .filter(Boolean),
    );
    rodape(S.pe, {
      linha: `Estilo ${estilo()}`,
      nota: 'Roupa muda como te olham na festa, na paquera e no retrato que a polícia tem de você.',
      botoes: [],
    });
  };
  monta();
}
