// O cofre: guarda o progresso no aparelho. Três cuidados:
//   reserva  se a gravação principal aparecer estragada, abre a cópia de antes em vez de começar do zero;
//   gaveta   coisa pesada que muda pouco (fotos) fica separada e só é regravada quando muda;
//   aviso    sem espaço ou sem permissão, avisa uma vez e o jogo segue.
import { eventos } from './eventos.js';
import { mede } from './diario.js';

const memoria = new Map(); // navegador que não deixa guardar: enquanto a página estiver aberta, nada se perde
let avisou = false;

function poe(chave, texto) {
  if (memoria.get(chave) === texto) return true;
  memoria.set(chave, texto);
  try {
    mede('gravar o progresso', () => localStorage.setItem(chave, texto));
    return true;
  } catch {
    return false;
  }
}
function pega(chave) {
  if (memoria.has(chave)) return memoria.get(chave);
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}
function le(chave) {
  try {
    return JSON.parse(pega(chave));
  } catch {
    return null;
  }
}

export const cofre = {
  /** O que está guardado nesta chave, ou na reserva dela. serve(vida) diz se dá para usar; null se não houver nada bom. */
  abre(chave, serve = Boolean) {
    for (const onde of [chave, chave + '.reserva']) {
      const vida = le(onde);
      if (vida && serve(vida)) return vida;
    }
    return null;
  },
  gaveta: (chave) => le(chave + '.gaveta'),
  /** Guarda. reserva = true quando este é um bom momento para renovar a cópia de segurança. */
  guarda(chave, vida, { gaveta, reserva = false } = {}) {
    const texto = JSON.stringify(vida);
    let deu = poe(chave, texto);
    if (!deu) {
      tira(chave + '.gaveta'); // falta espaço: foto perde para progresso
      memoria.delete(chave);
      deu = poe(chave, texto);
    }
    if (gaveta && deu) poe(chave + '.gaveta', JSON.stringify(gaveta));
    if (reserva && deu) poe(chave + '.reserva', texto);
    if (!deu && !avisou) {
      avisou = true;
      eventos.emite('naoguardou');
    }
    return deu;
  },
  apaga(chave) {
    for (const s of ['', '.reserva', '.gaveta']) tira(chave + s);
  },
};
function tira(chave) {
  memoria.delete(chave);
  try {
    localStorage.removeItem(chave);
  } catch {
    /* não havia o que tirar */
  }
}
