# duzin-beats

| Pasta | O que é |
| --- | --- |
| [`jogo/`](jogo) | **Vila Maracujá**, jogo 3D de mundo aberto que roda no navegador do celular. É aqui que o trabalho acontece: comece pelo [README do jogo](jogo/README.md) |
| `public/jogo.html` | o jogo montado, em um arquivo só. É gerado: não edite à mão |
| `app/`, `public/`, `*.config.*` | site em [Next.js](https://nextjs.org), ainda no modelo de fábrica. Ele serve o jogo em `/jogo.html` |

## Abrir o jogo

Abra `public/jogo.html` no navegador. Ou suba o site e entre em `http://localhost:3000/jogo.html`:

```bash
npm install
npm run dev
```

## Mexer no jogo

```bash
cd jogo
npm install
npm run build
```
