// Quem mora na vila. Não é gente sorteada na hora: cada um tem nome, casa num bairro, temperamento e sempre a mesma cara.
// Quem anda na rua é escolhido daqui, então o vizinho de hoje é o mesmo de amanhã, e lembra do que você fez.
import { sorteador } from '../nucleo/util.js';
import { ehMulher, sorteia } from './tipos.js';
import { QUEM } from './rotas.js';

const NOMES = {
  dona: 'Creuza Zuleide Conceição Socorro Iracema Glória Nilza Edna Lindalva Penha Ivone Graça Eunice Djanira Odete Alzira Benedita Hilda'.split(
    ' ',
  ),
  seu: 'Nivaldo Osvaldo Genival Moacir Damião Josué Valdir Jairo Aristides Raimundo Expedito Sebastião Lourival Ananias Otacílio Hermes'.split(
    ' ',
  ),
  ela: 'Marli Cleide Jussara Solange Rosângela Eliete Vanusa Gisele Fabiana Priscila Suelen Tainá Rayssa Kauane Raquel Simone Débora Janaína Elisângela Michele Thalita Bianca Larissa Karina'.split(
    ' ',
  ),
  ele: 'Adilson Cleber Edmilson Wesley Kauã Ailton Robson Sandro Juninho Gerson Everton Douglas Luciano Marquinhos Jeferson Alex Welington Tonico Leandro Anderson Vinícius Patrick Emerson Rodrigo'.split(
    ' ',
  ),
  madame: 'Fernanda Beatriz Helena Letícia Isadora Eduarda Vivian Regina Stella Cecília Antonella Mirella'.split(' '),
  doutor: 'Otávio Henrique Gustavo Rodolfo Caio Leopoldo Augusto Fábio Murilo Lorenzo Bernardo Renato'.split(' '),
};
const DE_RESPEITO = new Set(['senhora', 'tiozinho', 'igreja']); // chama de Dona e de Seu
const QUANTOS = { morro: 46, centro: 46, baixada: 26, rico: 24, praia: 26 };

/** zona -> [{ id, nome, tipo, zona, mulher, tom, humor (0 ranzinza … 1 alegre), v, p (na rua agora, ou null) }] */
export const MORADORES = {};
const porId = new Map();
{
  const r = sorteador(2207);
  const usados = new Set();
  for (const [zona, n] of Object.entries(QUANTOS)) {
    MORADORES[zona] = Array.from({ length: n }, (_, i) => {
      const tipo = QUEM[zona][i % QUEM[zona].length];
      const semente = 900 + porId.size * 17;
      const v = sorteia(tipo, semente);
      const mulher = ehMulher(v);
      const respeito = DE_RESPEITO.has(tipo);
      const lista =
        zona === 'rico' && tipo !== 'trabalhador'
          ? mulher
            ? NOMES.madame
            : NOMES.doutor
          : respeito
            ? mulher
              ? NOMES.dona
              : NOMES.seu
            : mulher
              ? NOMES.ela
              : NOMES.ele;
      let nome = '';
      for (let k = 0; k < 12 && (!nome || usados.has(zona + nome)); k++) nome = r.item(lista);
      usados.add(zona + nome);
      const m = {
        id: zona + i,
        nome: (respeito ? (mulher ? 'Dona ' : 'Seu ') : '') + nome,
        tipo,
        zona,
        mulher,
        tom: (mulher ? 265 : 150) + Math.round(r() * 50),
        humor: r(),
        v,
        p: null,
      };
      porId.set(m.id, m);
      return m;
    });
  }
}
export const morador = (id) => porId.get(id);

const DA_NOITE = new Set(['cria', 'moca', 'torcedor', 'trabalhador', 'rico', 'rica', 'estudante']);
/** Alguém do bairro que está em casa e sairia a esta hora. null = ninguém. */
export function quemSai(zona, hora, r) {
  const l = MORADORES[zona] ?? MORADORES.centro;
  const noite = hora < 5.5 || hora > 21.5;
  for (let k = 0; k < 10; k++) {
    const m = r.item(l);
    if (!m.p && (!noite || DA_NOITE.has(m.tipo))) return m;
  }
  return null;
}
/** Quanta gente a hora pede, de 0 a 1: madrugada vazia, saída da escola e volta do trabalho cheias. */
const FLUXO = [
  [0, 0.4],
  [2, 0.22],
  [4.5, 0.2],
  [6.5, 0.75],
  [8, 1],
  [10, 0.85],
  [12, 1],
  [14.5, 0.8],
  [17.5, 1],
  [19.5, 0.9],
  [21.5, 0.6],
  [24, 0.4],
];
export function fluxo(hora) {
  const i = FLUXO.findIndex(([h]) => h > hora);
  const [a, x] = FLUXO[Math.max(0, i - 1)];
  const [b, y] = FLUXO[i < 0 ? FLUXO.length - 1 : i];
  return b === a ? x : x + ((y - x) * (hora - a)) / (b - a);
}
