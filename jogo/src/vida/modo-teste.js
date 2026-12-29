// Modo teste: uma vida à parte, que já nasce com moto, carro e dinheiro, para experimentar tudo sem esperar.
// A história fica em outra gaveta (nucleo/estado.js) e nada feito aqui mexe nela. O painel é o aplicativo Teste, no celular.
import { estado, salva, noTeste, movimenta, apagaProgresso } from '../nucleo/estado.js';
import { som } from '../nucleo/som.js';
import { eventos } from '../nucleo/eventos.js';
import { travadas, conta } from '../nucleo/diario.js';
import { ROUPAS } from './visual.js';
import { LOCAIS, ZS, altura, agua } from '../mundo/mapa/mapa.js';
import { CASA, naCasa } from '../mundo/obra/vila/casa.js';
import { livre } from '../mundo/mapa/colisao.js';
import { MODELOS, kmh } from '../veiculos/modelos.js';
import { registra, linha, secao, nota, botao } from '../celular/celular.js';
import { DESENHO } from '../tela/minimapa.js';
import { cortina, cria } from '../tela/hud.js';

const { PI, sin, cos, atan2, floor } = Math;
const FORTUNA = 100000000;
const LESTE = PI / 2;
const MOTOS = ['ligeira125', 'ligeira', 'quebrada'];
const BARCOS = ['jet', 'lancha'];
const CARROS = ['tatu', 'drible', 'chalana', 'curio', 'guara', 'tie', 'beijaflor'];
const LAGO = { x: 596, z: -44, yaw: 1.7 };
const HORAS = [
  ['Manhã', 8],
  ['Tarde', 15],
  ['Pôr do sol', 17.6],
  ['Noite', 21],
  ['Madrugada', 2],
];
/** Lugares do painel. rua = onde a condução cai quando não é na porta. */
const AV = (z, nome, calcada) => ({ nome, x: -372, z: calcada, yaw: LESTE, rua: { x: -372, z, yaw: LESTE } });
const LUGARES = [
  { nome: 'Casa', id: 'casa' },
  { nome: 'Padaria', id: 'padaria' },
  { nome: 'Oficina do Neco', id: 'oficina' },
  AV(ZS[0].c + 3.15, 'Avenida do Sabiá', ZS[0].c + ZS[0].m + 2),
  AV(ZS[2].c + 2.6, 'Avenida da Praia', ZS[2].c + ZS[2].m + 4),
  { nome: 'Mirante', id: 'mirante', yaw: 0 },
  { nome: 'Lagoa', id: 'lagoa' },
  { nome: 'Tiê Motors', id: 'carros' },
  { nome: 'Condomínio', id: 'condominio' },
  { nome: 'Shopping', id: 'shopping' },
  { nome: 'Posto Maré', id: 'posto' },
  { nome: 'Píer', id: 'pier', yaw: 0 },
  { nome: 'Represa: marina', id: 'marina' },
  { nome: 'Represa: Boia Bar', id: 'boiabar', yaw: PI },
  { nome: 'Represa: poço', id: 'poco', yaw: PI, ape: true }, // só se chega de barco
  { nome: 'Represa: mirante', id: 'mirantetucano' },
  { nome: 'Represa: Pedra Verde', id: 'pedraverde', yaw: LESTE },
];

/** O começo de uma vida de teste: tarde de sol, dinheiro no bolso e a garagem encostada na porta de casa. */
export function semeia() {
  const x = CASA.porta.x;
  const z = CASA.porta.z;
  const vaga = (dx, dz) => ({ x: x + dx, z: z + dz, yaw: LESTE });
  Object.assign(estado, {
    dinheiro: FORTUNA,
    usando: 'ligeira',
    onde: { x: x + 1.8, z: z - 2.2, yaw: LESTE + 0.3 },
    garagem: {
      magrela: vaga(-4.6, -1.1),
      ligeira: vaga(5.4, -4.75),
      drible: vaga(10, -5.05),
      beijaflor: vaga(16, -5.05),
    },
  });
  Object.assign(estado.tempo, { hora: 15 });
  Object.assign(estado.corpo, { fome: 90, aperto: 8, cabeca: 82, saude: 100 });
  estado.marcas.acordou = true;
  estado.missoes['pao-da-mae'] = { vezes: 1, melhor: 0, dia: 1 };
  salva();
}

export class Teste {
  constructor(jogo) {
    this.jogo = jogo;
    this.antes = {};
  }
  passo() {
    const v = noTeste() && estado.marcas.tanqueSemFundo && this.jogo.jogador.veiculo;
    if (v) v.combustivel = 1;
  }

  /** Veste ou devolve uma peça sem passar na loja. A roupa de capuz já vem com ele na cabeça. */
  veste(id) {
    const V = estado.visual;
    const { parte, capuz } = ROUPAS[id];
    const usa = V[parte] === id;
    if (!estado.armario.includes(id)) estado.armario.push(id);
    if (!usa) this.antes[parte] = V[parte];
    V[parte] = usa ? (this.antes[parte] ?? (parte === 'camisa' ? 'camiseta-velha' : null)) : id;
    if (capuz) V.capuz = !usa;
    salva();
    eventos.emite('visual', {});
  }
  /** Traz a condução na hora. Quem já está dirigindo troca sem descer: a outra volta para a garagem. */
  pega(id) {
    const J = this.jogo;
    const j = J.jogador;
    const M = MODELOS[id];
    const velho = j.veiculo;
    const a = M.artigo;
    J.celular.fecha();
    if (!j.veiculo && !j.livre) return;
    if (velho?.modelo === id) {
      velho.dano = 0;
      J.hud.aviso(`${M.nome}: consertad${a} e de tanque cheio.`, 2.2);
      return;
    }
    let v = J.veiculo(id);
    if (!v) {
      estado.garagem[id] = {};
      J.meus();
      v = J.veiculo(id);
    }
    v.dano = 0;
    v.combustivel = 1;
    if (velho && !velho.barco && this._cabe(velho, v)) {
      const { x, z, yaw } = velho;
      j.veiculo = null;
      this._recolhe(velho);
      v.leva(x, z, yaw);
      j.monta(v);
      J.guarda(v);
      J.hud.aviso(M.nota, 3.4);
      return;
    }
    if (velho) {
      velho.v = 0;
      j.desmonta();
    }
    if (!J.traz(v)) {
      this._recolhe(v);
      J.hud.aviso('Não coube aqui. Vai para um lugar mais aberto.', 2.6);
      return;
    }
    J.guarda(v);
    J.hud.aviso(
      `${a === 'a' ? 'A' : 'O'} ${M.nome} está ${naCasa(j.x, j.z) ? 'na porta de casa' : 'no meio-fio'}. Chega perto e sobe.`,
      3.2,
    );
  }
  _cabe(velho, v) {
    if (v.tipo !== 'carro') return true;
    const s = sin(velho.yaw);
    const c = cos(velho.yaw);
    for (const o of [-1.5, 0, 1.5]) if (!livre(velho.x + s * o, velho.z + c * o, 0.95, velho.y)) return false;
    return true;
  }
  /** Sai da rua. A Magrela nunca some: volta para a porta de casa, porque tem missão que pede ela. */
  _recolhe(v) {
    if (v.bike) {
      v.leva(CASA.porta.x - 4.6, CASA.porta.z - 1.1, LESTE);
      this.jogo.guarda(v);
      return;
    }
    delete estado.garagem[v.id];
    this.jogo.tiraVeiculo(v);
  }

  /** Barco só existe na água: ele já aparece em cima dele, no meio da represa. */
  barco(id) {
    const J = this.jogo;
    const j = J.jogador;
    if (cortina.fechada || j.caidoPor > 0 || J.dialogo.aberto) return;
    J.celular.fecha();
    J.trava(true);
    cortina(
      MODELOS[id].nome,
      () => {
        const v = j.veiculo;
        if (v) v.leva(v.x, v.z, v.yaw);
        j.poe(LAGO.x, LAGO.z, LAGO.yaw);
        const velho = J.veiculo('barco-de-teste');
        if (velho) J.tiraVeiculo(velho);
        const novo = J.poeVeiculo({ id: 'barco-de-teste', modelo: id, ...LAGO, dono: 'emprestado' });
        novo.volta = { ...LOCAIS.marina, yaw: 0 };
        j.monta(novo);
        J.camera.corta(novo.yaw);
        J.tRota = 0;
      },
      () => J.trava(false),
      0.5,
    );
  }

  /** Vai direto para um lugar { nome, x, z } ou { id } do mapa, com condução e tudo. */
  vai(p) {
    const J = this.jogo;
    const j = J.jogador;
    if (cortina.fechada || j.caidoPor > 0 || J.dialogo.aberto) return;
    J.celular.fecha();
    J.mapao.fecha();
    J.trava(true);
    const l = p.id ? { ...LOCAIS[p.id], ...p } : p;
    cortina(
      l.nome,
      () => {
        const v = j.veiculo;
        const g = J._meioFio(l, false, v);
        const q = this._pe(l);
        if (v) v.leva(v.x, v.z, v.yaw);
        const leva = v && !v.barco && !l.ape;
        j.poe(q.x, q.z, l.yaw ?? (g ? atan2(l.x - g.x, l.z - g.z) : 0));
        if (leva) {
          if (l.rua) v.leva(l.rua.x, l.rua.z, l.rua.yaw);
          if (l.rua || J.traz(v)) {
            j.monta(v);
            J.guarda(v);
          }
        }
        J.camera.corta(j.veiculo?.yaw ?? j.yaw);
        J.tRota = 0;
        estado.celular.destino = null;
        J.lembra();
      },
      () => J.trava(false),
      0.5,
    );
  }
  /** Chão firme mais perto do ponto pedido: nem dentro de casa, nem na água, nem dentro da parede. */
  _pe(p) {
    const serve = (x, z) => {
      const y = altura(x, z);
      return livre(x, z, 0.4, y) && agua(x, z) < 0.3 && !naCasa(x, z);
    };
    if (serve(p.x, p.z)) return p;
    for (let d = 1; d < 40; d += 1)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 2 * PI;
        const x = p.x + sin(a) * d;
        const z = p.z + cos(a) * d;
        if (serve(x, z)) return { x, z };
      }
    return p;
  }
  hora(h) {
    const J = this.jogo;
    estado.tempo.hora = h;
    J.corpo.hInt = floor(h);
    J.ambiente.acerta(h);
    J.horaLuz = h;
    J.hud.relogio(h);
    salva();
  }
  zera() {
    apagaProgresso();
    semeia();
    this.jogo.abreVida();
  }
}

const fichas = (...l) =>
  cria(
    'div.fichas',
    l.filter(Boolean).map(([t, faz, liga]) =>
      cria('button' + (liga ? '.liga' : ''), t, {
        onclick: () => {
          som.clique();
          faz();
        },
      }),
    ),
  );
registra({
  id: 'teste',
  nome: 'Teste',
  cor: '#e9a91c',
  tinta: '#17181b',
  ordem: 0,
  icone: `<path d="${DESENHO.raio}"/>`,
  some: () => !noTeste(),
  abre: (cel) => {
    const J = cel.jogo;
    const T = J.teste;
    const aqui = J.jogador.veiculo?.modelo;
    const h = estado.tempo.hora;
    const C = estado.marcas;
    const carro = (id) => {
      const M = MODELOS[id];
      return linha({
        ico: `<path d="${DESENHO[M.tipo]}"/>`,
        cor: M.cor,
        titulo: M.nome,
        sub: `até ${kmh(M)} km/h`,
        lado: id === aqui ? 'é esse' : 'pegar',
        faz: () => (M.tipo === 'barco' ? T.barco(id) : T.pega(id)),
      });
    };
    return {
      corpo: [
        nota('Aqui é tudo de graça e nada mexe na sua história. Toque num veículo para ele chegar na hora.'),
        secao('Motos', MOTOS.map(carro)),
        secao('Carros', CARROS.map(carro)),
        secao('Barcos, já na represa', BARCOS.map(carro)),
        secao(
          'Ir para',
          fichas(...LUGARES.map((p) => [p.nome, () => T.vai(p)])),
          nota('No mapa grande dá para ir a qualquer lugar: toque nele e em “Ir agora”.'),
        ),
        secao(
          'Roupa do corre',
          fichas(
            ...['moletom', 'touca'].map((id) => [
              ROUPAS[id].nome,
              () => {
                T.veste(id);
                cel.refaz();
              },
              estado.visual[ROUPAS[id].parte] === id,
            ]),
          ),
          nota('Com o moletom aparece o botão do capuz no canto da tela.'),
        ),
        secao(
          'Travadas',
          ...(travadas.length
            ? travadas.map((v) => nota(`${v.onde}: ${conta(v)}`))
            : [nota('Nenhuma até agora. Se a tela engasgar, o que aconteceu aparece aqui: tire um print e me mande.')]),
        ),
        secao(
          'Hora do dia',
          fichas(
            ...HORAS.map(([n, v]) => [
              n,
              () => {
                T.hora(v);
                cel.refaz();
              },
              Math.abs(h - v) < 1.2,
            ]),
          ),
        ),
        secao(
          'Dinheiro',
          fichas(
            ['+ R$ 1.000', () => movimenta(100000, 'Dinheiro de teste', 'teste')],
            ['+ R$ 100.000', () => movimenta(10000000, 'Dinheiro de teste', 'teste')],
            ['Ficar duro', () => movimenta(-estado.dinheiro, 'Ficou duro de propósito', 'teste')],
          ),
        ),
        secao(
          'Corpo e tanque',
          linha({
            titulo: 'Fome e banheiro',
            sub: 'Parados, você testa sem interrupção.',
            lado: C.corpoAnda ? 'normais' : 'parados',
            faz: () => {
              C.corpoAnda = !C.corpoAnda;
              salva();
              cel.refaz();
            },
          }),
          linha({
            titulo: 'Tanque',
            sub: 'Normal gasta de verdade: dá para testar o posto e o galão do Neco.',
            lado: C.tanqueSemFundo ? 'sem fundo' : 'normal',
            faz: () => {
              C.tanqueSemFundo = !C.tanqueSemFundo;
              salva();
              cel.refaz();
            },
          }),
        ),
        secao('Missões', nota('As missões prontas ficam todas abertas e dá para repetir. Estão no mapa e na Agenda.')),
        botao('Voltar para a história', () => {
          cel.fecha();
          J.troca('historia');
        }),
        botao(
          'Começar o teste do zero',
          () => {
            cel.fecha();
            T.zera();
          },
          { fraco: true },
        ),
      ],
    };
  },
});
