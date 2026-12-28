// Junta tudo (código, Three.js, estilo e fontes) em UM arquivo HTML que abre sozinho,
// até sem internet. Saída: ../public/jogo.html, servido pelo site em /jogo.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const ler = (p) => readFileSync(join(aqui, p));
const saida = process.argv[2] ?? join(aqui, '../public/jogo.html');
const entradaJs = process.argv[3] ?? join(aqui, 'src/main.js');

const js = await build({
  entryPoints: [entradaJs],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15'],
  write: false,
  legalComments: 'inline',
  nodePaths: [join(aqui, 'node_modules')],
  tsconfigRaw: '{}',
  banner: { js: '"use strict";' },
}); // a configuração do site, na pasta de cima, não entra aqui
const css = await build({ entryPoints: [join(aqui, 'src/ui/estilo.css')], minify: true, write: false });

const fonte = (nome, peso, arq) =>
  `@font-face{font-family:"${nome}";font-weight:${peso};font-display:block;src:url(data:font/woff2;base64,${ler('node_modules/@fontsource/' + arq).toString('base64')}) format("woff2")}`;
const fontes = [
  fonte('Permanent Marker', 400, 'permanent-marker/files/permanent-marker-latin-400-normal.woff2'),
  fonte('Barlow Condensed', 600, 'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2'),
  fonte('Barlow Condensed', 800, 'barlow-condensed/files/barlow-condensed-latin-800-normal.woff2'),
  fonte('Barlow Condensed', '900;font-style:italic', 'barlow-condensed/files/barlow-condensed-latin-900-italic.woff2'),
  fonte('Rubik', 500, 'rubik/files/rubik-latin-500-normal.woff2'),
  fonte('Rubik', 700, 'rubik/files/rubik-latin-700-normal.woff2'),
].join('');

// </script> dentro do código fecharia a tag antes da hora
const codigo = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
mkdirSync(dirname(saida), { recursive: true });
// malhas, mapas de relevo, rostos e vozes: cada arquivo de assets/ vira um texto no fim da página (ver nucleo/acervo.js)
const pasta = join(aqui, 'assets'),
  acervo = existsSync(pasta)
    ? readdirSync(pasta)
        .filter((a) => /\.(bin|webp|mp3)$/.test(a))
        .map(
          (a) =>
            `<script type="text/plain" id="a-${a.replace(/\.\w+$/, '')}">${ler('assets/' + a).toString('base64')}</script>`,
        )
        .join('\n')
    : '';
const html = ler('src/index.html')
  .toString()
  .replace('/*FONTES*/', () => fontes)
  .replace('/*ESTILO*/', () => css.outputFiles[0].text)
  .replace('/*CODIGO*/', () => codigo)
  .replace('<!--ACERVO-->', () => acervo);
writeFileSync(saida, html);
console.log(`${saida}: ${(html.length / 1024).toFixed(0)} KB`);
