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

## Modo teste

O botão da capa abre outra vida, com salvamento próprio (`vila-maracuja.teste`); a história (`vila-maracuja.v2`) não é tocada. `src/vida/teste.js` tem o ponto de partida e o painel, que é o aplicativo Teste do celular. `noTeste()`, em `src/nucleo/estado.js`, diz em qual vida o jogo está. Sistema novo que cobra, bloqueia ou demora deve respeitar isso, e veículo ou lugar novo entra nas listas do começo desse arquivo.

## Lojas

| Loja | Quem atende | O que vende |
|---|---|---|
| Garagem da Moda | Kelly | camisa, calça, tênis, boné, lupa, corrente (9h às 20h) |
| Garça Fina | Wanderley | social, terno, sapato, ouro (10h às 21h) |
| Banca do Promoção, na feira | Promoção | roupa barata (6h às 17h) |
| Navalha Fina | Régua | corte e cor de cabelo (8h às 20h) |
| Oficina do Neco | Neco | moto e carro usado; conserto, pintura, adesivo, roda; compra o seu (8h às 18h) |
| Tiê Motors | Seu Juarez | carro novo e importado (9h às 18h) |
| Posto Maré | Valmir | gasolina, 24 horas |

O carnê (`src/vida/carne.js`) tem entrada de 20% e 20 parcelas, uma por dia de jogo; na terceira atrasada o veículo volta para a loja e o nome fica sujo por 12 dias. As falas de cada vendedor ficam em `src/vida/vendedores.js`, os preços em `src/vida/visual.js` (roupa) e `src/atores/garagem.js` (veículo).

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `src/nucleo` | estado salvo, entrada (toque/teclado), som, eventos, ritmo dos quadros |
| `src/mundo` | mapa, ruas (`rua.js`), morro, lojas (`comercio.js`), casa, luz, céu, água |
| `src/atores` | jogador, veículos, trânsito, gente, corpo e poses |
| `src/missoes` | motor de missões e os arquivos de história (só dados) |
| `src/vida` | corpo (fome, banheiro, cabeça), casa, aparência |
| `src/ui` | tela, minimapa, painel, diálogos |
| `ferramentas` | geram os arquivos de `assets/` (carros, moto, gente); só são usadas quando a arte muda |
| `testes` | robô que joga e os roteiros |

### Planta e mundo

Os prédios são escritos na **planta** (`planta.js`: rua de 10 m, coordenada redonda, fácil de desenhar). A régua de `medida.js` leva a planta para o **mundo**, onde a rua tem 15 m e a avenida, 22 ou 23 m. Quarteirão não estica: só desliza. Quem joga (física, trânsito, gente, GPS, missões, progresso salvo) usa só as medidas do mundo, em `mapa.js`; `W(x, z)` converte um ponto da planta. Progresso salvo no mapa antigo é convertido ao abrir.

O cenário parado vira **uma malha por material** (`Lote`, em `malha.js`), com uma fatia por bloco de 80 m: a cada quadro vão para a placa só as fatias à vista, da mais perto para a mais longe. Depois da capa a cena para de recalcular posição sozinha (`matrixWorldAutoUpdate = false`): objeto solto que anda precisa chamar o próprio `updateMatrixWorld()`; gente e veículo não precisam, porque a posição deles vai na textura de fichas.

Um sistema novo entra em `jogo.sistemas` com `passo(dt)`, `ofertas(tenta, jogador)` e `desenha(quadro)`. Uma missão nova é um objeto com `etapas`, sem código de motor.

## Créditos

- Moto Ligeira 160: a partir de ["CG 160"](https://sketchfab.com/3d-models/cg-160-0900747144084e538244f8c504161baa), de [rafaazx1000](https://sketchfab.com/rafaazx1000), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mudou: marca e nome tirados, malha refeita em três níveis, cores novas.
- Base dos corpos: MakeHuman, dados CC0. Rostos, roupas, cabelos e texturas feitos para o jogo.
- Motor 3D: Three.js (MIT). Letras: Permanent Marker (Apache 2.0), Barlow Condensed e Rubik (OFL).

Nomes de pessoas, lugares, lojas, marcas e veículos são inventados.
