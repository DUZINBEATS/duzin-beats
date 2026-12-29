// Junta tudo (código, Three.js, estilo, fontes e assets/) em UM arquivo HTML que abre sozinho, até sem internet.
// node build.mjs [saida.html] [entrada.js] [--legivel]   saída padrão: ../public/jogo.html, servido pelo site em /jogo.html
// --legivel: sem encurtar os nomes, para as ferramentas de medir mostrarem quem é quem.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const opcoes = process.argv.slice(2);
const minify = !opcoes.includes('--legivel');
const [saida = join(aqui, '../public/jogo.html'), entrada = join(aqui, 'src/main.js')] = opcoes.filter(
  (o) => !o.startsWith('--'),
);
const LIMITE = (+process.env.LIMITE_MB || 15.5) * 1024 * 1024; // a página publicada aceita até 16 MB

const ler = (p) => readFileSync(join(aqui, p));
const base64 = (p) => ler(p).toString('base64');

async function codigo() {
  const js = await build({
    entryPoints: [entrada],
    bundle: true,
    minify,
    format: 'iife',
    target: ['es2020', 'safari15'],
    write: false,
    legalComments: 'inline',
    nodePaths: [join(aqui, 'node_modules')],
    tsconfigRaw: '{}', // a configuração do site, na pasta de cima, não entra aqui
    banner: { js: '"use strict";' },
  });
  return js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); // dentro do código isso fecharia a página antes da hora
}
async function estilo() {
  const css = await build({ entryPoints: [join(aqui, 'src/tela/estilo.css')], minify: true, write: false });
  return css.outputFiles[0].text;
}
function fontes() {
  const fonte = (nome, peso, arq) =>
    `@font-face{font-family:"${nome}";font-weight:${peso};font-display:block;src:url(data:font/woff2;base64,${base64('node_modules/@fontsource/' + arq)}) format("woff2")}`;
  return [
    fonte('Permanent Marker', 400, 'permanent-marker/files/permanent-marker-latin-400-normal.woff2'),
    fonte('Barlow Condensed', 600, 'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2'),
    fonte('Barlow Condensed', 800, 'barlow-condensed/files/barlow-condensed-latin-800-normal.woff2'),
    fonte(
      'Barlow Condensed',
      '900;font-style:italic',
      'barlow-condensed/files/barlow-condensed-latin-900-italic.woff2',
    ),
    fonte('Rubik', 500, 'rubik/files/rubik-latin-500-normal.woff2'),
    fonte('Rubik', 700, 'rubik/files/rubik-latin-700-normal.woff2'),
  ].join('');
}
/** Malhas, rostos e vozes: cada arquivo de assets/ vira um texto no fim da página, com o próprio nome (quem lê é nucleo/acervo.js). */
function acervo() {
  const vistos = new Set();
  return readdirSync(join(aqui, 'assets'), { recursive: true })
    .filter((a) => /\.(bin|webp|mp3)$/.test(a))
    .sort()
    .map((a) => {
      const id = basename(a, extname(a));
      if (vistos.has(id)) throw new Error(`dois arquivos com o nome ${id} em assets/`);
      vistos.add(id);
      return `<script type="text/plain" id="a-${id}">${base64('assets/' + a)}</script>`;
    })
    .join('\n');
}

const [js, css] = await Promise.all([codigo(), estilo()]);
const html = ler('src/index.html')
  .toString()
  .replace('/*FONTES*/', fontes)
  .replace('/*ESTILO*/', () => css)
  .replace('/*CODIGO*/', () => js)
  .replace('<!--ACERVO-->', acervo);
const bytes = Buffer.byteLength(html);
if (bytes > LIMITE) throw new Error(`a página passou do limite: ${(bytes / 1048576).toFixed(1)} MB`);
mkdirSync(dirname(saida), { recursive: true });
writeFileSync(saida, html);
console.log(`${saida}: ${(bytes / 1024).toFixed(0)} KB`);
