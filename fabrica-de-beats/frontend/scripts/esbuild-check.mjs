// Build de VERIFICAÇÃO sem Vite (usado onde não há rede para instalar dependências).
// O build oficial é `npm run build` (Vite). Gera dist/ com o mesmo layout (index.html + assets/app.js + assets/app.css).
import { createRequire } from "node:module";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { build } = require("esbuild"); // CommonJS: respeita NODE_PATH
const nodePaths = process.env.NODE_PATH ? process.env.NODE_PATH.split(":") : [];
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/assets", { recursive: true });
await build({ entryPoints: ["src/main.tsx"], bundle: true, format: "esm", target: "es2022", jsx: "automatic", outdir: "dist/assets", entryNames: "app", loader: { ".css": "css" }, define: { "process.env.NODE_ENV": '"production"' }, nodePaths, logLevel: "info", legalComments: "none" });
copyFileSync("public/favicon.svg", "dist/favicon.svg");
writeFileSync("dist/index.html", `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>Fábrica de Beats</title><link rel="icon" type="image/svg+xml" href="/favicon.svg"/><link rel="stylesheet" href="/assets/app.css"/></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>`);
console.log("dist/ pronto");
