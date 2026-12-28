# Vila Maracujá

Jogo 3D de mundo aberto no navegador, com a vida de um jovem de uma vila brasileira inventada. Roda no celular (toque) e no computador (teclado e mouse). Um arquivo HTML só: `../public/jogo.html`.

## Rodar

```bash
npm install
npm run build        # gera ../public/jogo.html
npm run teste        # monta e joga sozinho no Chromium (precisa do Playwright)
node testes/jogar.mjs bolo   # uma parte só
node testes/ritmo.mjs        # só o controle de quadros por segundo, em telas simuladas de 60 e 120 Hz (menos de 1 s)
```

`JOGO=/caminho/jogo.html node testes/jogar.mjs direcao paredes` joga outro arquivo montado. Cada sistema tem o seu roteiro em `testes/roteiros`.

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `src/nucleo` | estado salvo, entrada (toque/teclado), som, eventos, ritmo dos quadros |
| `src/mundo` | mapa, ruas, morro, lojas (`comercio.js`), casa, luz, céu, água |
| `src/atores` | jogador, veículos, trânsito, gente, corpo e poses |
| `src/missoes` | motor de missões e os arquivos de história (só dados) |
| `src/vida` | corpo (fome, banheiro, cabeça), casa, aparência |
| `src/ui` | tela, minimapa, painel, diálogos |
| `ferramentas` | geram os arquivos de `assets/` (carros, moto, gente); só são usadas quando a arte muda |
| `testes` | robô que joga e os roteiros |

Um sistema novo entra em `jogo.sistemas` com `passo(dt)`, `ofertas(tenta, jogador)` e `desenha(quadro)`. Uma missão nova é um objeto com `etapas`, sem código de motor.

## Créditos

- Moto Ligeira 160: a partir de ["CG 160"](https://sketchfab.com/3d-models/cg-160-0900747144084e538244f8c504161baa), de [rafaazx1000](https://sketchfab.com/rafaazx1000), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mudou: marca e nome tirados, malha refeita em três níveis, cores novas.
- Base dos corpos: MakeHuman, dados CC0. Rostos, roupas, cabelos e texturas feitos para o jogo.
- Motor 3D: Three.js (MIT). Letras: Permanent Marker (Apache 2.0), Barlow Condensed e Rubik (OFL).

Nomes de pessoas, lugares, lojas, marcas e veículos são inventados.
