// Carnê: entrada de vinte por cento e vinte parcelas, uma por dia. Três atrasadas e o veículo volta para quem vendeu.
// A conta aparece inteira antes de assinar: quanto entra, quanto fica por dia e quanto sai no fim, com o juro dentro.
import { estado, salva, movimenta } from '../nucleo/estado.js';
import { eventos } from '../nucleo/eventos.js';
import { reais, sorteia } from '../nucleo/util.js';
import { MODELOS } from '../atores/garagem.js';
import { somaConta } from '../ui/celular.js';
import { cabeca } from './corpo.js';

export const ENTRADA = 0.2;
export const VEZES = 20;
export const JUROS = 1.22;
export const LIMITE = 3;
export const SUJO = 12;
const cheio = (v) => Math.ceil(v / 100) * 100; // sem centavos: carnê é número redondo
export function simula(preco) {
  const entrada = cheio(preco * ENTRADA);
  const parcela = cheio(((preco - entrada) * JUROS) / VEZES);
  return { entrada, parcela, vezes: VEZES, total: entrada + parcela * VEZES };
}
export const doVeiculo = (id) => estado.carnes.find((c) => c.id === id);
/** Quitar antes tira o juro do que ainda não venceu. */
export const quitacao = (c) => cheio(c.parcela * c.atraso + (c.parcela * (c.faltam - c.atraso)) / JUROS);
export const nomeSujo = () => Math.max(0, (estado.marcas.nomeSujo ?? 0) - estado.tempo.dia);

export function assina(id, nome, preco, com) {
  const s = simula(preco);
  movimenta(-s.entrada, `Entrada: ${nome}`, 'compra');
  estado.carnes.push({ id, nome, com, parcela: s.parcela, faltam: VEZES, atraso: 0 });
  salva();
  return s;
}
export function quita(id) {
  const c = doVeiculo(id);
  if (!c) return false;
  const v = quitacao(c);
  if (estado.dinheiro < v) return false;
  movimenta(-v, `Quitou: ${c.nome}`, 'compra');
  estado.carnes.splice(estado.carnes.indexOf(c), 1);
  cabeca(5, 'Carnê quitado');
  salva();
  return true;
}
/** Paga só o que está atrasado. */
function acerta(c) {
  while (c.atraso > 0 && c.faltam > 0 && estado.dinheiro >= c.parcela) {
    movimenta(-c.parcela, `Carnê: ${c.nome}`, 'compra');
    c.atraso--;
    c.faltam--;
  }
  if (!c.faltam) fim(c);
  salva();
}
const fala = (de, ...l) => eventos.emite('recado', { de, texto: sorteia(l) });
function fim(c) {
  estado.carnes.splice(estado.carnes.indexOf(c), 1);
  cabeca(8, 'Última parcela');
  if (c.com === 'juarez')
    fala('juarez', `Última parcela, doutor! ${c.nome}: agora é do senhor de verdade. Até ontem era meu também.`);
  else
    fala(
      'neco',
      `Acabou o carnê! ${c.nome} é ${MODELOS[c.id]?.artigo === 'a' ? 'sua' : 'seu'} de papel passado. Eu até chorei. Era graxa.`,
    );
}

const COBRA = {
  neco: [
    [
      'Asa, a parcela de hoje não caiu. Caiu só o meu queixo.',
      'Ô meu querido, o carnê mandou lembrança. Ele é educado no primeiro dia.',
    ],
    [
      'Duas atrasadas. Eu gosto de você. O carnê não gosta de ninguém.',
      'Segunda parcela que não vem. Tô separando a chave reserva, só por organização.',
    ],
  ],
  juarez: [
    ['Doutor, um lembrete carinhoso: a parcela venceu. O carinho é um só.'],
    ['Segundo lembrete, doutor. O carinho acabou.'],
  ],
};
const LEVOU = {
  neco: 'Passei aí com a chave reserva. Quando ajeitar a vida, a gente conversa. Sem mágoa. Só a pé.',
  juarez: 'O guincho mandou um abraço, doutor. O carro também. Seu nome ficou aqui comigo, de recordação.',
};

export class Carnes {
  constructor(jogo) {
    this.jogo = jogo;
    this.t = 0;
    eventos.em('dia', () => this.vence());
  }
  /** Virou o dia: cobra sozinho enquanto tiver saldo; sem saldo, atrasa. */
  vence() {
    for (const c of [...estado.carnes]) {
      if (c.tomar) continue;
      c.atraso++;
      const antes = c.faltam;
      acerta(c);
      if (c.faltam < antes && c.faltam > 0)
        this.jogo.hud.aviso(`Carnê: ${c.nome}, ${reais(c.parcela)}. Faltam ${c.faltam}.`, 3);
      if (c.atraso <= 0 || !c.faltam) continue;
      if (c.atraso >= LIMITE) c.tomar = true;
      else {
        fala(c.com, ...COBRA[c.com][c.atraso - 1]);
        cabeca(-3, 'Parcela atrasada');
      }
    }
    salva();
  }
  /** Ninguém arranca a moto de baixo de você: levam quando ela está parada, e nunca no meio de um serviço. */
  passo(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = 1;
    const J = this.jogo;
    const c = estado.carnes.find((q) => q.tomar);
    if (!c || J.missoes.atual || J.dialogo.aberto || J.cartaoAberto) return;
    const v = J.veiculo(c.id);
    if (v && J.jogador.veiculo === v) return;
    if (v) J.tiraVeiculo(v);
    delete estado.garagem[c.id];
    estado.carnes.splice(estado.carnes.indexOf(c), 1);
    if (estado.usando === c.id) estado.usando = 'magrela';
    estado.marcas.nomeSujo = estado.tempo.dia + SUJO;
    cabeca(-12, `Levaram: ${c.nome}`);
    salva();
    fala(c.com, LEVOU[c.com]);
    J.hud.letreiro(c.nome, `Três parcelas atrasadas: a loja levou de volta. Nome sujo por ${SUJO} dias.`, 5);
  }
}
/** No Banco Jaca: o atrasado é urgente, o resto dá para quitar com desconto. */
somaConta(() =>
  estado.carnes
    .filter((c) => !c.tomar)
    .map((c) =>
      c.atraso > 0
        ? {
            nome: `Carnê: ${c.nome}`,
            valor: c.parcela * c.atraso,
            sub: `${c.atraso} de ${LIMITE} parcelas atrasadas. Na terceira levam ${MODELOS[estado.garagem[c.id]?.modelo ?? c.id]?.artigo === 'a' ? 'a moto' : 'o carro'} de volta.`,
            urgente: true,
            paga: () => acerta(c),
          }
        : {
            nome: `Quitar: ${c.nome}`,
            valor: quitacao(c),
            sub: `Faltam ${c.faltam} de ${reais(c.parcela)}, uma por dia. Quitando agora, cai o juro.`,
            paga: () => quita(c.id),
          },
    ),
);
