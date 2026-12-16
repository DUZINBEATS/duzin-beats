import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Em desenvolvimento o Vite repassa /api e /health ao Flask (mesma origem: sem CORS, cookies SameSite=Strict funcionam).
export default defineConfig({
  plugins: [react()],
  // CSS puro, sem plugins PostCSS. Config explícita impede que um postcss.config de uma pasta acima
  // (ex.: outro projeto na raiz do repositório) seja carregado e quebre o build.
  css: { postcss: { plugins: [] } },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:5000", changeOrigin: false },
      "/health": { target: "http://127.0.0.1:5000", changeOrigin: false },
    },
  },
  build: { target: "es2022", sourcemap: false, outDir: "dist", assetsInlineLimit: 0 },
});
