// Joga o jogo sozinho no Chromium e confere. Cada arquivo de roteiros/ é uma parte independente.
//   npm run teste                 monta e roda tudo, quatro por vez
//   node testes/jogar.mjs bolo    roda só a parte pedida (JOGO=/caminho/jogo.html para outro arquivo)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { spawn } from 'node:child_process';
import { DENTRO } from './ajudantes.mjs';

const eu = fileURLToPath(import.meta.url);
const aqui = dirname(eu);
const pedidas = process.argv.slice(2);
/** Os demorados saem na frente: assim o fim não fica esperando um só. */
const DEMORADOS = ['larga', 'lojas', 'teste', 'transito', 'telaempe', 'tela'];

if (pedidas.length !== 1) {
  const todas = readdirSync(join(aqui, 'roteiros')).map((f) => f.replace('.js', ''));
  const vez = (n) => (DEMORADOS.indexOf(n) + 1 || 99) * 100;
  const fila = pedidas.length ? pedidas : todas.sort((a, b) => vez(a) - vez(b) || a.localeCompare(b));
  const ruins = [];
  let certas = 0;
  const roda = async () => {
    for (let n; (n = fila.shift());)
      await new Promise((ok) => {
        let s = '';
        const f = spawn(process.execPath, [eu, n]);
        f.stdout.on('data', (d) => (s += d));
        f.stderr.on('data', (d) => (s += d));
        f.on('close', (c) => {
          console.log(`== ${n}\n${s.trimEnd()}`);
          certas += s.match(/^ {2}ok /gm)?.length ?? 0;
          if (c) ruins.push(n);
          ok();
        });
      });
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, availableParallelism())) }, roda));
  console.log(ruins.length ? `\nTEM FALHA em: ${ruins.join(', ')}` : `\nTUDO CERTO: ${certas} conferências`);
  process.exit(ruins.length ? 1 : 0);
}

let pw;
for (const base of [process.env.PW, import.meta.url, '/']) {
  if (pw || !base) continue;
  try {
    pw = createRequire(base)('playwright');
  } catch {
    /* tenta o próximo */
  }
}
if (!pw) throw new Error('falta o Playwright: npm install -g playwright, ou PW=/pasta/que/tem/');
const parte = pedidas[0];
const codigo = readFileSync(join(aqui, 'roteiros', parte + '.js'), 'utf8');
const op = JSON.parse(/^\/\/ tela: (.*)$/m.exec(codigo)?.[1] ?? '{}');
const fotos = join(aqui, 'saida');
mkdirSync(fotos, { recursive: true });
const b = await pw.chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const contexto = await b.newContext({
  viewport: { width: op.w ?? 960, height: op.h ?? 480 },
  hasTouch: !!op.toque,
  isMobile: !!op.toque,
});
const p = await contexto.newPage();
const erros = new Set();
let falhas = 0;
p.on('pageerror', (e) => erros.add('ERRO ' + e.message + ' ' + (e.stack ?? '').split('\n')[1]));
p.on('console', (m) => {
  if (/error|warning/.test(m.type()) && !/GPU stall|Automatic fallback|swiftshader|AudioContext/i.test(m.text()))
    erros.add(m.type() + ' ' + m.text().slice(0, 500));
});
// o jogo é um arquivo só: qualquer pedido para fora é defeito, e quebraria a versão publicada
p.on('request', (r) => {
  if (!/^(file|data|blob):/.test(r.url())) erros.add('pediu da internet: ' + r.url().slice(0, 120));
});

// toque, arrasto e foto de verdade, feitos pelo navegador
await p.exposeFunction('foto', (nome) => p.screenshot({ path: join(fotos, `${parte}-${nome}.png`) }));
await p.exposeFunction('dedo', (x, y) => (op.toque ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)));
await p.exposeFunction('puxa', async (x0, y0, x1, y1) => {
  await p.mouse.move(x0, y0);
  await p.mouse.down();
  for (let k = 1; k < 9; k++) await p.mouse.move(x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8);
  await p.mouse.up();
});
await p.exposeFunction('confere', (nome, ok, info = '') => {
  if (!ok) falhas++;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${nome}${info === '' ? '' : ' · ' + info}`);
});

const abre = async () => {
  await p.waitForFunction(() => window.jogo && !document.getElementById('joga').hidden, null, { timeout: 70000 });
  await p.evaluate(() => {
    jogo.manual = true;
  });
  await p.addScriptTag({ path: join(aqui, 'robo.js') });
};
const roda = (texto) =>
  p.evaluate(
    async ([texto, nomes]) => {
      const espera = (ms) => new Promise((r) => setTimeout(r, ms));
      // máquina cheia anda devagar: espere a coisa acontecer, nunca um tempo fixo
      const ate = async (fn, ms = 15000) => {
        for (const t = performance.now(); !fn(); await espera(40)) if (performance.now() - t > ms) return false;
        return true;
      };
      const ajuda = {
        J: jogo.jogador,
        espera,
        ate,
        /** A tela escura já abriu. */
        clareou: async () => {
          await espera(60);
          return ate(() => !document.getElementById('cortina').classList.contains('fecha'));
        },
        /** Desenha o jogo como está e tira a foto. */
        retrato: async (nome) => {
          jogo.desenha(0.033);
          jogo.desenha(0.033);
          await foto(nome);
        },
        tem: (id) => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim(),
        /** Da planta para o mundo. */
        W: (x, z) => {
          const m = mundo.W(x, z);
          return [m.x, m.z];
        },
      };
      const Roteiro = Object.getPrototypeOf(async function () {}).constructor;
      await new Roteiro(...nomes, texto)(...nomes.map((n) => ajuda[n]));
    },
    [texto, DENTRO],
  );
try {
  // #q2: qualidade fixa, o mesmo tanto de gente e de carro em qualquer máquina
  await p.goto('file://' + (process.env.JOGO ?? join(aqui, '../../public/jogo.html')) + '#q2');
  for (const [i, texto] of codigo.split(/^\/\/ recarrega$/m).entries()) {
    if (i) await p.reload();
    await abre();
    await roda(texto);
  }
} catch (e) {
  falhas++;
  console.log('  FALHA o roteiro parou · ' + e.message.slice(0, 900));
}
if (erros.size) {
  falhas++;
  console.log('  FALHA erros na página\n' + [...erros].slice(0, 10).join('\n'));
}
await b.close();
process.exit(falhas ? 1 : 0);
