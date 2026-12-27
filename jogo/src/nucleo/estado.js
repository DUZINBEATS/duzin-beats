// Tudo que precisa sobreviver a fechar o jogo. Nada de Three.js aqui dentro.
import { eventos } from './eventos.js';

const CHAVE = 'vila-maracuja.v1';
const inicial = () => ({
  versao: 1,
  dinheiro: 0, // centavos
  extrato: [], // últimos lançamentos: base do caixa das lojas no modo empresário
  vida: { honesta: 0, errada: 0 }, // missões concluídas de cada lado
  missoes: {}, // id -> { vezes, melhor }
  marcas: {}, // decisões de história, ex.: zeca: 'recusou'
  recordes: { grau: 0 },
  opcoes: { som: true, sensibilidade: 1, grafico: 'auto' }, // grafico: auto | bonito | leve
});

function carrega() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.versao === 1) {
      const base = inicial();
      return { ...base, ...salvo, vida: { ...base.vida, ...salvo.vida }, recordes: { ...base.recordes, ...salvo.recordes }, opcoes: { ...base.opcoes, ...salvo.opcoes } };
    }
  } catch { /* sem armazenamento: joga sem salvar */ }
  return inicial();
}

export const estado = carrega();

export function salva() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* idem */ }
}

/** Única porta de entrada e saída de dinheiro. origem: 'honesta' | 'errada' | 'negocio'. */
export function movimenta(valor, motivo, origem = 'honesta') {
  estado.dinheiro += valor;
  estado.extrato.unshift({ valor, motivo, origem, quando: Date.now() });
  estado.extrato.length = Math.min(estado.extrato.length, 40);
  salva();
  eventos.emite('dinheiro', { valor, motivo, origem });
}

export function apagaProgresso() {
  const opcoes = estado.opcoes;
  Object.assign(estado, inicial(), { opcoes });
  salva();
}
