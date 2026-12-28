// A casa em ordem: quem pode importar quem (docs/ARQUITETURA.md), nada em círculo, nenhum arquivo estragado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const JOGO = fileURLToPath(new URL('../..', import.meta.url));
const SRC = join(JOGO, 'src');
const arquivos = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.js'));
const importa = new Map(
  arquivos.map((f) => {
    const texto = readFileSync(join(SRC, f), 'utf8');
    const l = [...texto.matchAll(/^(?:import|export)\b[^;]*?from '([^']+)'/gm)].map((m) =>
      m[1].startsWith('.') ? relative(SRC, join(SRC, dirname(f), m[1])) : m[1],
    );
    return [f, l];
  }),
);
/** pasta → de onde ela pode importar, além dela mesma. O que não está aqui é livre, menos `jogo/`, que é só de main.js. */
const PODE = {
  'nucleo/': ['three', 'mundo/mapa/medida.js'],
  'grafico/': ['three', 'nucleo/', 'mundo/mapa/'],
  'mundo/mapa/': ['three', 'nucleo/'],
  'mundo/obra/': ['three', 'nucleo/', 'grafico/', 'mundo/'],
  'mundo/vivo/': ['three', 'nucleo/', 'grafico/', 'mundo/'],
};

test('todo import aponta para arquivo que existe', () => {
  const faltam = [];
  for (const [f, l] of importa)
    for (const a of l)
      if (a.endsWith('.js') && !a.startsWith('three/') && !existsSync(join(SRC, a))) faltam.push(`${f} → ${a}`);
  assert.deepEqual(faltam, []);
});

test('cada pasta só conhece quem ela pode conhecer', () => {
  const furos = [];
  for (const [f, l] of importa) {
    const regra = Object.keys(PODE).find((p) => f.startsWith(p));
    for (const a of l) {
      if (a.startsWith('jogo/') && !f.startsWith('jogo/') && f !== 'main.js') furos.push(`${f} → ${a}`);
      if (regra && !a.startsWith(regra) && !PODE[regra].some((p) => a.startsWith(p))) furos.push(`${f} → ${a}`);
    }
  }
  assert.deepEqual(furos, []);
});

test('ninguém importa em círculo', () => {
  const estado = new Map();
  const roda = (f, caminho) => {
    if (estado.get(f) === 'pronto') return;
    assert.notEqual(estado.get(f), 'abrindo', 'círculo: ' + [...caminho, f].join(' → '));
    estado.set(f, 'abrindo');
    for (const a of importa.get(f) ?? []) if (importa.has(a)) roda(a, [...caminho, f]);
    estado.set(f, 'pronto');
  };
  for (const f of arquivos) roda(f, []);
});

test('nenhum arquivo de texto do repositório está vazio ou cheio de zeros', () => {
  const raiz = join(JOGO, '..');
  const lista = execFileSync('git', ['ls-files', '-z'], { cwd: raiz, encoding: 'utf8' }).split('\0').filter(Boolean);
  const ruins = lista.filter((f) => {
    if (!/\.(js|mjs|ts|tsx|py|css|html|md|json|svg)$/.test(f) || !existsSync(join(raiz, f))) return false;
    const b = readFileSync(join(raiz, f));
    return !b.length || b.includes(0);
  });
  assert.deepEqual(ruins, []);
});

test('segredo e dado pessoal não moram no código', () => {
  const ruim =
    /\bsk_[a-f0-9]{20,}|xi-api-key|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|[\w.+-]+@(gmail|hotmail|outlook|yahoo)\./i;
  const achados = [];
  for (const pasta of ['src', 'testes', 'ferramentas', 'docs'])
    for (const f of readdirSync(join(JOGO, pasta), { recursive: true })) {
      if (!/\.(js|mjs|py|css|html|md|json)$/.test(f) || f.endsWith('arquitetura.test.mjs')) continue;
      if (ruim.test(readFileSync(join(JOGO, pasta, f), 'utf8'))) achados.push(join(pasta, f));
    }
  assert.deepEqual(achados, []);
});
