// Junta tudo (código, Three.js, estilo e fontes) em UM arquivo HTML que abre sozinho,
// até sem internet. Saída: ../public/jogo.html, servido pelo site em /jogo.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const ler = (p) => readFileSync(join(aqui, p));
const saida = process.argv[2] ?? join(aqui, '../public/jogo.html');
const entradaJs = process.argv[3] ?? join(aqui, 'src/main.js');

const js = await build({ entryPoints: [entradaJs], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], write: false, legalComments: 'inline', nodePaths: [join(aqui, 'node_modules')] });
const css = await build({ entryPoints: [join(aqui, 'src/ui/estilo.css')], minify: true, write: false });

const fonte = (nome, peso, arq) => `@font-face{font-family:"${nome}";font-weight:${peso};font-display:block;src:url(data:font/woff2;base64,${ler('node_modules/@fontsource/' + arq).toString('base64')}) format("woff2")}`;
const fontes = [
  fonte('Lilita One', 400, 'lilita-one/files/lilita-one-latin-400-normal.woff2'),
  fonte('Rubik', 500, 'rubik/files/rubik-latin-500-normal.woff2'),
  fonte('Rubik', 700, 'rubik/files/rubik-latin-700-normal.woff2'),
].join('');

// </script> dentro do código fecharia a tag antes da hora
const codigo = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = ler('src/index.html').toString()
  .replace('/*FONTES*/', () => fontes)
  .replace('/*ESTILO*/', () => css.outputFiles[0].text)
  .replace('/*CODIGO*/', () => codigo);
mkdirSync(dirname(saida), { recursive: true });
writeFileSync(saida, html);
console.log(`${saida}: ${(html.length / 1024).toFixed(0)} KB`);
