# Vila Maracujá

Jogo 3D de mundo aberto no navegador: a vida de um jovem de uma vila brasileira inventada, com o caminho honesto, o errado e o meio do caminho. Roda no celular (toque) e no computador (teclado e mouse), em **um arquivo HTML só**: `../public/jogo.html`.

## Rodar

Precisa de Node 22 ou mais novo.

```bash
npm install
npm run build        # gera ../public/jogo.html; é só abrir no navegador
```

| Comando | Para quê |
| --- | --- |
| `npm run verificar` | formatação, erros, código morto e provas de unidade (segundos) |
| `npm run teste` | monta e joga sozinho no Chromium, com o Playwright (minutos) |
| `npm run medir` | quanto pesa e onde gasta o tempo; `npm run medir -- quadro moto 14` mede um quadro |
| `npm run formatar` | arruma o código |

## Onde está cada coisa

| Pasta | O que tem |
| --- | --- |
| [`src/`](src) | o jogo ([mapa das pastas](docs/ARQUITETURA.md)) |
| [`assets/`](assets) | malhas e imagens prontas: Ícaro, gente, veículos |
| [`ferramentas/`](ferramentas) | o que gera `assets/` (Python + Blender) e o medidor |
| [`testes/`](testes) | robô que joga, roteiros e provas de unidade |
| [`docs/`](docs) | [arquitetura](docs/ARQUITETURA.md) · [como fazer](docs/COMO-FAZER.md) · [árvore do que falta](docs/ARVORE.md) · [mudanças](docs/MUDANCAS.md) · [pesquisa](docs/PESQUISA.md) |

## Créditos

- Moto Ligeira 160: a partir de ["CG 160"](https://sketchfab.com/3d-models/cg-160-0900747144084e538244f8c504161baa), de [rafaazx1000](https://sketchfab.com/rafaazx1000), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (lida nos dados do próprio arquivo). Mudou: marca e nome tirados, malha refeita em três níveis, cores novas. **Este crédito não pode sair, nem do jogo nem daqui.**
- Base dos corpos: MakeHuman, dados CC0. Rostos, roupas, cabelos e texturas feitos para o jogo.
- Motor 3D: Three.js (MIT). Compactação: fflate (MIT). Letras: Permanent Marker (Apache 2.0), Barlow Condensed e Rubik (OFL).

Nomes de pessoas, lugares, lojas, marcas e veículos são inventados.
