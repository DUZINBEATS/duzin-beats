// Tudo que precisa sobreviver a fechar o jogo. Nada de Three.js aqui dentro.
import { eventos } from './eventos.js';
import { W } from '../mundo/medida.js';

const CHAVE = 'vila-maracuja.v2';
const inicial = () => ({
  versao: 1, mapa: 2, // mapa 2 = rua larga: posição guardada antes disso está na planta e é levada para o lugar novo
  dinheiro: 0, // centavos
  extrato: [], // últimos lançamentos
  vida: { honesta: 0, errada: 0 }, // missões concluídas de cada lado
  missoes: {}, // id -> { vezes, melhor }
  marcas: {}, // decisões de história, ex.: zeca: 'recusou'
  recordes: { grau: 0 },
  opcoes: { vista: 1, som: true, vozes: true, sensibilidade: 1, grafico: 'auto', qps: false }, // grafico: auto | bonito | leve

  tempo: { dia: 1, hora: 8 }, // hora com fração: 8.5 = 8h30
  corpo: { fome: 46, aperto: 34, cabeca: 58, saude: 100, vicio: 0 }, // fome 100 = de barriga cheia | aperto 100 = não deu tempo | cabeca 100 = feliz, 0 = no fundo | vicio 0 = limpo
  saude: { receita: null, usos: [], barato: null, limpo: 0, caps: 0 }, // receita: { preco } | usos: horas em que usou | barato: efeito que está valendo
  bolso: {}, // o que ele carrega: id -> quantidade (ver vida/saude.js e vida/balcoes.js)
  lacos: { mae: 70, amigos: 30, chefe: 0, amor: 0 },
  rumo: 0, // -100 vida errada ... 100 vida honesta
  policia: { procurado: 0, piso: 0, prisoes: 0, multas: 0, retrato: null, procura: null, motivos: {}, denuncia: 0 }, // piso = de onde a barra não baixa | procura: id do veículo que eles procuram
  docs: { cnh: 0, tentativas: 0, pontos: 0 }, multas: [], // multas: { tipo, valor, dia, vence, paga }
  // cnh: dia em que tirou (0 = não tem)
  garagem: { magrela: {} }, // id -> {} pago, ou { restam, parcela, atraso } no carnê
  usando: 'magrela', // último veículo meu que usei
  tanque: {}, dano: {}, // id do veículo -> combustível (0..1) e lataria amassada
  gente: {}, // id -> { nivel, xp, num, dia } (ver vida/gente.js)
  carreira: { entregador: 0, bico: 0, empresario: 0, crime: 0 }, // experiência em cada caminho
  arma: null, porte: false, // arma: { legal } | porte: documento
  armario: ['camiseta-velha', 'bermuda-velha', 'chinelo'],
  visual: { corte: 'risquinho', tinta: 'natural', camisa: 'camiseta-velha', calca: 'bermuda-velha', pe: 'chinelo', cabeca: null, olhos: null, pescoco: null, pulso: null, ombro: null, tatuagens: [] },
  moradia: { onde: 'mae', minhas: [], atraso: 0 }, // onde: mae | rua | id de CASAS
  negocios: {}, // id -> { caixa, estoque, preco, gente, seguranca, vermelho }
  celular: { conversas: {}, vistos: {}, destino: null, fotos: [], papel: 0 }, // conversas: id -> [{ eu, t, dia, hora }]
});

/** Completa um salvamento antigo com os campos que nasceram depois dele. */
const objeto = (v) => v && typeof v === 'object' && !Array.isArray(v);
const junta = (base, salvo) => { for (const k in salvo) base[k] = objeto(base[k]) && objeto(salvo[k]) ? junta(base[k], salvo[k]) : salvo[k]; return base; };

/** A rua alargou: moto, bicicleta e destino marcado mudam junto, para ninguém achar a Magrela dentro de uma parede. */
function muda(s) { for (const p of [...Object.values(s.garagem ?? {}), s.celular?.destino, s.onde]) if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) Object.assign(p, W(p.x, p.z)); s.mapa = 2; }

function carrega() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.versao === 1) { if (!(salvo.mapa >= 2)) muda(salvo); return junta(inicial(), salvo); }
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
