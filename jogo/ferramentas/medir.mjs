// Quanto o jogo pesa e onde o processador gasta o tempo. Os desenhos viram nada: aqui se mede só o que é nosso.
//   npm run medir                         abertura (tempo por função) e memória
//   npm run medir -- quadro moto 14       um quadro a pé, de bike, moto ou carro na vila, de jet no lago ou a pé no bar
//   npm run medir -- igual A.html B.html  as mesmas doze fotos nas duas versões: quantos pontos mudaram
// O número vale para comparar uma versão com a outra na mesma máquina. Nunca meça com outra coisa pesada rodando.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire('/')('playwright');
const [modo = 'tudo', ...resto] = process.argv.slice(2);
const NADA = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'generateMipmap'];
const MB = 1048576;

async function abre(html, { semDesenho = true, antes } = {}) {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  if (semDesenho)
    await p.addInitScript((nomes) => {
      const { prototype: P } = WebGL2RenderingContext;
      for (const n of nomes) P[n] = function () {};
      const pede = P.getExtension; // o desenho em fila mora numa extensão: sem anular também, só ele desenharia de verdade
      P.getExtension = function (nome) {
        const e = pede.call(this, nome);
        if (nome === 'WEBGL_multi_draw') for (const k in e) if (typeof e[k] === 'function') e[k] = () => {};
        return e;
      };
    }, NADA);
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  const c = await p.context().newCDPSession(p);
  await antes?.(c);
  await p.goto('file://' + html + '#q2');
  await p.waitForFunction(() => window.jogo && !document.getElementById('joga').disabled, null, { timeout: 1e5 });
  return { b, p, c };
}
/** Perfil do navegador → tempo próprio e total de cada função. */
function funcoes({ nodes, samples, timeDeltas }, divide = 1, linhas = 24) {
  const no = new Map(nodes.map((n) => [n.id, { ...n, s: 0 }]));
  const pai = new Map(nodes.flatMap((n) => (n.children ?? []).map((f) => [f, n.id])));
  samples.forEach((id, i) => (no.get(id).s += timeDeltas[i] / 1000));
  const nome = ({ callFrame: f }) => `${f.functionName || '(sem nome)'}:${f.lineNumber}`;
  const proprio = {};
  const total = {};
  for (const n of no.values()) {
    proprio[nome(n)] = (proprio[nome(n)] ?? 0) + n.s;
    const vistos = new Set();
    for (let q = n.id; n.s && q !== undefined; q = pai.get(q)) {
      const k = nome(no.get(q));
      if (!vistos.has(k)) total[k] = (total[k] ?? 0) + n.s;
      vistos.add(k);
    }
  }
  console.log('  próprio     total  função');
  for (const [k, s] of Object.entries(proprio)
    .sort((a, b) => b[1] - a[1])
    .slice(0, linhas))
    console.log(`${(s / divide).toFixed(2).padStart(9)} ${((total[k] ?? 0) / divide).toFixed(2).padStart(9)}  ${k}`);
}
const perfila = async (c) => {
  await c.send('Profiler.enable');
  await c.send('Profiler.setSamplingInterval', { interval: 400 });
  await c.send('Profiler.start');
};
const comeca = (p, hora = 14) =>
  p.evaluate((hora) => {
    jogo.manual = true;
    estado.marcas.acordou = true;
    estado.missoes['pao-da-mae'] = 1;
    jogo.missoes.atual = null;
    jogo.comeca();
    estado.tempo.hora = hora;
    jogo.ambiente.acerta(hora);
  }, hora);

async function abertura(html) {
  const t = Date.now();
  const { b, c } = await abre(html, { antes: perfila });
  const ms = Date.now() - t;
  const { profile } = await c.send('Profiler.stop');
  console.log(`\nABERTURA: ${ms} ms (tempos por função em ms)`);
  funcoes(profile);
  await b.close();
}
async function memoria(html) {
  const { b, p, c } = await abre(html);
  await comeca(p);
  const le = async (nome) => {
    for (let i = 0; i < 2; i++) await c.send('HeapProfiler.collectGarbage');
    const h = await c.send('Runtime.getHeapUsage');
    const v = (h.backingStorageSize ?? 0) / MB;
    console.log(`  ${nome}: ${(h.usedSize / MB).toFixed(1)} MB de objetos + ${v.toFixed(1)} MB de vetores`);
  };
  console.log('\nMEMÓRIA do processador, com o lixo recolhido');
  await le('ao abrir');
  await p.evaluate(() => {
    for (let i = 0; i < 1800; i++) {
      entrada._alav.y = 1;
      jogo.passo(1 / 60);
      jogo.desenha(1 / 60);
    }
  });
  await le('depois de 30 s de rua');
  console.log('  ' + JSON.stringify(await p.evaluate(() => jogo.peso())));
  await b.close();
}
const QUARTEIRAO = [
  [-60, 22.5],
  [64, 22.5],
  [72.5, 14],
  [72.5, -42],
  [64, -47.5],
  [-64, -47.5],
  [-72.5, -42],
  [-72.5, 14],
];
/** Na represa os números já são do mundo: a volta do lago em torno do Boia Bar e o vai e vem da passarela. */
const NO_LAGO = {
  jet: [
    [640, -22],
    [652, -84],
    [724, -84],
    [736, -22],
  ],
  bar: [
    [688.5, -39],
    [697, -45],
    [688.5, -39],
    [688.5, 9],
  ],
};
/** Uma volta sempre igual: 3 s de aquecimento e 16 s medidos. */
async function quadro(html, como = 'moto', hora = 14) {
  const { b, p, c } = await abre(html);
  const volta = { como, lago: como in NO_LAGO, volta: NO_LAGO[como] ?? QUARTEIRAO };
  await comeca(p, +hora);
  await p.evaluate(({ como, lago, volta }) => {
    const J = jogo.jogador;
    const cantos = volta.map(([x, z]) => (lago ? { x, z } : mundo.W(x, z)));
    const { x, z } = cantos[0];
    const yaw = Math.PI / 2;
    let k = 1;
    let v = null;
    if (lago) estado.represa.pulseira = estado.tempo.dia;
    J.poe(x, z, yaw);
    if (como !== 'pe' && como !== 'bar') {
      const modelo = { moto: 'ligeira', carro: 'drible', jet: 'jet' }[como];
      v = modelo ? jogo.poeVeiculo({ modelo, id: 'medir', x, z, yaw, dono: 'meu' }) : jogo.veiculo('magrela');
      v.leva(x, z, yaw);
      J.monta(v);
    }
    window.anda = (n) => {
      const t = performance.now();
      for (let i = 0; i < n; i++) {
        const o = J.onde;
        const falta = Math.hypot(cantos[k].x - o.x, cantos[k].z - o.z);
        if (falta < 7) k = (k + 1) % cantos.length;
        const rumo = Math.atan2(cantos[k].x - o.x, cantos[k].z - o.z);
        entrada._toques.clear();
        if (!v) {
          jogo.camera.yaw = rumo;
          entrada._alav.y = 1;
          entrada._toques.add('turbo');
        } else {
          if (!J.veiculo) {
            J.caidoPor = 0;
            v.leva(v.x, v.z, rumo);
            J.monta(v);
          }
          const e = Math.atan2(Math.sin(rumo - v.yaw), Math.cos(rumo - v.yaw));
          entrada._alav.x = Math.max(-1, Math.min(1, -e * 2));
          if (v.v < (falta < 16 ? 5.5 : 11)) entrada._toques.add('acel');
          else if (falta < 16 && v.v > 7) entrada._toques.add('freio');
        }
        jogo.passo(1 / 60);
        jogo.desenha(1 / 60);
      }
      return (performance.now() - t) / n;
    };
    window.anda(180);
  }, volta);
  await perfila(c);
  const N = 960;
  const ms = await p.evaluate((n) => window.anda(n), N);
  const { profile } = await c.send('Profiler.stop');
  console.log(`\nQUADRO de ${como} às ${hora}h: ${ms.toFixed(2)} ms de processador (por função, em milésimos de ms)`);
  funcoes(profile, N / 1000, 30);
  await b.close();
}
/** Mesmas câmeras nas duas versões, só o cenário: conta os pontos que mudaram. */
async function igual(a, b, hora = 14) {
  const LUGARES = [
    [-60, 1.7, 23, 60, 3, 20],
    [0, 2, -60, 200, 6, -60],
    [8, 1.8, 20, 8, 4, -120],
    [20, 1.8, 100, -120, 4, 101],
    [40, 9, 150, 0, 6, 60],
    [0, 26, -205, 40, 0, 40],
    [290, 3, 20, 300, 4, -60],
    [-230, 2, 45, -300, 5, 20],
    [430, 9.5, -60, 560, 4, -60],
    [540, 4, 5, 700, 6, -120],
    [688, 3, 14, 700, 4, -180],
    [622, 2, -112, 610, 9, -165],
  ];
  const tira = async (html) => {
    const { b, p } = await abre(resolve(html), { semDesenho: false });
    await comeca(p, +hora);
    const fotos = [];
    for (const l of LUGARES)
      fotos.push(
        await p.evaluate(([x, y, z, ax, ay, az]) => {
          const { c } = jogo.camera;
          const r = jogo.r;
          for (const q of [jogo.elenco, jogo.frota]) {
            q.comeca(c);
            q.termina();
          }
          for (const n of ['claroes', 'rastro', 'soltos']) if (jogo[n]?.o) jogo[n].o.visible = false;
          c.position.set(x, y, z);
          c.lookAt(ax, ay, az);
          jogo.camera._lente(1, 62, innerWidth / innerHeight);
          c.updateMatrixWorld();
          const foco = { x: x + (ax - x) * 0.2, z: z + (az - z) * 0.2, vx: 0, vz: 0 };
          jogo.ambiente.sombra.refaz(foco.x, foco.z);
          for (let k = 0; k < 12; k++) jogo.ambiente.atualiza(0, c, foco, jogo.Q);
          r.info.reset();
          r.render(jogo.cena, c);
          const gl = r.getContext();
          const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
          gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
          let s = '';
          for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode(...px.subarray(i, i + 32768));
          return { px: btoa(s), comandos: r.info.render.calls, tri: r.info.render.triangles };
        }, l),
      );
    await b.close();
    return fotos;
  };
  const [A, B] = await Promise.all([tira(a), tira(b)]);
  A.forEach((f, i) => {
    const p = Buffer.from(f.px, 'base64');
    const q = Buffer.from(B[i].px, 'base64');
    let mudou = 0;
    let forte = 0;
    for (let k = 0; k < p.length; k += 4) {
      const d = Math.max(...[0, 1, 2].map((n) => Math.abs(p[k + n] - q[k + n])));
      if (d > 2) mudou++;
      if (d > 24) forte++;
    }
    const pct = (n) => ((400 * n) / p.length).toFixed(3) + '%';
    const mil = (n) => Math.round(n / 1000);
    console.log(
      `  lugar ${i}: ${pct(mudou)} mudou, ${pct(forte)} muito | ${f.comandos} → ${B[i].comandos} comandos, ${mil(f.tri)} → ${mil(B[i].tri)} mil triângulos`,
    );
  });
}

if (modo === 'igual') await igual(...resto);
else {
  const pasta = mkdtempSync(join(tmpdir(), 'maracuja-'));
  const html = process.env.JOGO ?? join(pasta, 'jogo.html');
  if (!process.env.JOGO) {
    const r = spawnSync(process.execPath, ['build.mjs', html, '--legivel'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      stdio: 'inherit',
    });
    if (r.status) process.exit(r.status);
  }
  try {
    if (modo === 'quadro') await quadro(html, ...resto);
    if (modo === 'tudo' || modo === 'abertura') await abertura(html);
    if (modo === 'tudo' || modo === 'memoria') await memoria(html);
  } finally {
    rmSync(pasta, { recursive: true });
  }
}
