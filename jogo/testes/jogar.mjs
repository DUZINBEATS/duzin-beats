// Joga o jogo sozinho no Chromium e confere. Cada arquivo de roteiros/ é uma parte independente.
// Uso: npm run teste                 roda tudo, três por vez
//      node testes/jogar.mjs bolo    roda só a parte pedida (JOGO=/caminho/jogo.html para outro arquivo)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const eu = fileURLToPath(import.meta.url);
const aqui = dirname(eu);
const pedidas = process.argv.slice(2);
const todas = readdirSync(join(aqui, 'roteiros'))
  .map((f) => f.replace('.js', ''))
  .sort();
if (pedidas.length !== 1) {
  const fila = pedidas.length ? pedidas : todas;
  const res = [];
  const roda = async () => {
    for (let n; (n = fila.shift());)
      await new Promise((ok) => {
        let s = '';
        const f = spawn(process.execPath, [eu, n]);
        f.stdout.on('data', (d) => (s += d));
        f.stderr.on('data', (d) => (s += d));
        f.on('close', (c) => {
          console.log(`== ${n}\n${s.trimEnd()}`);
          res.push(c);
          ok();
        });
      });
  };
  await Promise.all([roda(), roda(), roda()]);
  console.log(res.some(Boolean) ? '\nTEM FALHA' : '\nTUDO CERTO');
  process.exit(res.some(Boolean) ? 1 : 0);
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
const parte = pedidas[0];
const codigo = readFileSync(join(aqui, 'roteiros', parte + '.js'), 'utf8');
const op = JSON.parse(/^\/\/ tela: (.*)$/m.exec(codigo)?.[1] ?? '{}');
const fotos = join(aqui, 'saida');
mkdirSync(fotos, { recursive: true });
const b = await pw.chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const p = await (
  await b.newContext({
    viewport: { width: op.w ?? 960, height: op.h ?? 480 },
    hasTouch: !!op.toque,
    isMobile: !!op.toque,
  })
).newPage();
const erros = new Set();
let falhas = 0;
p.on('pageerror', (e) => erros.add('ERRO ' + e.message + ' ' + (e.stack ?? '').split('\n')[1]));
p.on('console', (m) => {
  if (/error|warning/.test(m.type()) && !/GPU stall|Automatic fallback|swiftshader|AudioContext/i.test(m.text()))
    erros.add(m.type() + ' ' + m.text().slice(0, 500));
});
const abre = async () => {
  await p.waitForFunction(() => window.jogo && !document.getElementById('joga').hidden, null, { timeout: 70000 });
  await p.evaluate(() => {
    jogo.manual = true;
  });
  await p.addScriptTag({ path: join(aqui, 'robo.js') });
};
await p.exposeFunction('foto', (nome) => p.screenshot({ path: join(fotos, `${parte}-${nome}.png`) }));
await p.exposeFunction('dedo', (x, y) => (op.toque ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)));
await p.exposeFunction('puxa', async (a, b, c, d) => {
  await p.mouse.move(a, b);
  await p.mouse.down();
  for (let k = 1; k < 9; k++) await p.mouse.move(a + ((c - a) * k) / 8, b + ((d - b) * k) / 8);
  await p.mouse.up();
}); // toque e arrasto de verdade, pelo navegador
await p.exposeFunction('confere', (nome, ok, info = '') => {
  if (!ok) falhas++;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${nome}${info === '' ? '' : ' · ' + info}`);
});
const roda = (c) =>
  p.evaluate(async (c) => {
    const espera = (ms) => new Promise((r) => setTimeout(r, ms));
    const ate = async (fn, ms = 15000) => {
      for (const t = performance.now(); !fn(); await espera(40)) if (performance.now() - t > ms) return false;
      return true;
    };
    /* máquina cheia anda devagar: espere a coisa acontecer, nunca um tempo fixo */ const clareou = async () => {
      await espera(60);
      return ate(() => !document.getElementById('cortina').classList.contains('fecha'));
    };
    /* a tela escura já abriu */ const retrato = async (n) => {
      jogo.desenha(0.033);
      jogo.desenha(0.033);
      await foto(n);
    };
    const J = jogo.jogador;
    const tem = (id) => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim();
    const W = (x, z) => {
      const p = mundo.W(x, z);
      return [p.x, p.z];
    };
    /* W: da planta para o mundo */ await new (Object.getPrototypeOf(async function () {}).constructor)(
      'J',
      'espera',
      'ate',
      'clareou',
      'retrato',
      'tem',
      'W',
      c,
    )(J, espera, ate, clareou, retrato, tem, W);
  }, c);
try {
  await p.goto('file://' + (process.env.JOGO ?? join(aqui, '../../public/jogo.html')) + '#q2'); // qualidade fixa: o mesmo tanto de gente e de carro em qualquer máquina
  for (const [i, c] of codigo.split(/^\/\/ recarrega$/m).entries()) {
    if (i) await p.reload();
    await abre();
    await roda(c);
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
