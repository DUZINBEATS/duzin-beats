// Tudo que precisa sobreviver a fechar o jogo. Nada de Three.js aqui dentro.
import { eventos } from './eventos.js';

const CHAVE = 'vila-maracuja.v2';
const inicial = () => ({
  versao: 1,
  dinheiro: 0, // centavos
  extrato: [], // últimos lançamentos
  vida: { honesta: 0, errada: 0 }, // missões concluídas de cada lado
  missoes: {}, // id -> { vezes, melhor }
  marcas: {}, // decisões de história, ex.: zeca: 'recusou'
  recordes: { grau: 0 },
  opcoes: { som: true, vozes: true, sensibilidade: 1, grafico: 'auto' }, // grafico: auto | bonito | leve

  tempo: { dia: 1, hora: 8 }, // hora com fração: 8.5 = 8h30
  corpo: { fome: 72, aperto: 15 }, // fome 100 = de barriga cheia | aperto 100 = não deu tempo
  lacos: { mae: 70, amigos: 30, chefe: 0, amor: 0 },
  rumo: 0, // -100 vida errada ... 100 vida honesta
  policia: { procurado: 0, prisoes: 0 },
  garagem: { magrela: {} }, // id -> {} pago, ou { restam, parcela, atraso } no carnê
  usando: 'magrela', // último veículo meu que usei
  armario: ['camiseta-velha', 'bermuda-velha', 'chinelo'],
  visual: { corte: 'americano', tinta: 'natural', camisa: 'camiseta-velha', calca: 'bermuda-velha', pe: 'chinelo', cabeca: null, olhos: null, pescoco: null, pulso: null, ombro: null, tatuagens: [] },
  moradia: { onde: 'mae', minhas: [], atraso: 0 }, // onde: mae | rua | id de CASAS
  negocios: {}, // id -> { caixa, estoque, preco, gente, seguranca, vermelho }
  celular: { conversas: {}, vistos: {}, destino: null },
});

/** Completa um salvamento antigo com os campos que nasceram depois dele. */
const objeto = (v) => v && typeof v === 'object' && !Array.isArray(v);
const junta = (base, salvo) => { for (const k in salvo) base[k] = objeto(base[k]) && objeto(salvo[k]) ? junta(base[k], salvo[k]) : salvo[k]; return base; };

function carrega() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.versao === 1) return junta(inicial(), salvo);
  } catch { /* sem armazenamento: joga sem salvar */ }
  return inicial();
}

export const estado = carrega();

export function salva() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* idem */ }
}

/** Única porta de entrada e saída de dinheiro. origem: 'honesta' | 'errada' | 'negocio' | 'casa'. */
export function movimenta(valor, motivo, origem = 'honesta') {
  if (!valor) return;
  estado.dinheiro += valor;
  estado.extrato.unshift({ valor, motivo, origem, dia: estado.tempo.dia });
  estado.extrato.length = Math.min(estado.extrato.length, 40);
  salva();
  eventos.emite('dinheiro', { valor, motivo, origem });
}

export function apagaProgresso() {
  const opcoes = estado.opcoes;
  for (const k in estado) delete estado[k];
  Object.assign(estado, inicial(), { opcoes });
  salva();
}
