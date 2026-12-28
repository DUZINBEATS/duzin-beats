// O que o verificador cobra. Erro aqui é defeito de verdade: nome que não existe, variável esquecida, caso repetido.
import js from '@eslint/js';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';

/** O que os roteiros recebem prontos (ver testes/jogar.mjs). */
const DO_ROTEIRO = ['J', 'espera', 'ate', 'clareou', 'retrato', 'tem', 'W', 'foto', 'dedo', 'puxa', 'confere', 'robo'];
/** O que o jogo deixa à mão no navegador para teste e console (ver src/main.js). */
const DO_JOGO = ['jogo', 'entrada', 'estado', 'eventos', 'mundo', 'CFG', 'poses'];
const leitura = (nomes) => Object.fromEntries(nomes.map((n) => [n, 'readonly']));

export default defineConfig([
  globalIgnores(['node_modules', 'assets', 'testes/saida']),
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': [
        'error',
        { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'one-var': ['error', 'never'], // uma declaração por linha: cada mudança aparece sozinha no histórico
      'no-dupe-else-if': 'off', // `if (r.chance(.5)) … else if (r.chance(.5))` é sorteio: cada chamada joga o dado de novo
      'prefer-const': ['error', { destructuring: 'all' }],
    },
  },
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  {
    files: ['*.{js,mjs}', 'ferramentas/**/*.mjs', 'testes/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, ...leitura([...DO_JOGO, ...DO_ROTEIRO]) } },
  },
  {
    files: ['testes/robo.js', 'testes/roteiros/*.js'],
    languageOptions: { globals: { ...globals.browser, ...leitura(DO_JOGO), ...leitura(DO_ROTEIRO) } },
  },
]);
