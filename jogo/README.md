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
| [`assets/`](assets) | malhas e imagens prontas: Ícaro (`heroi/`), povo (`gente/`), veículos, cenário |
| [`ferramentas/`](ferramentas) | o que gera `assets/` (Python + Blender) e o medidor |
| [`testes/`](testes) | robô que joga, roteiros e provas de unidade |
| [`docs/`](docs) | [arquitetura](docs/ARQUITETURA.md) · [como fazer](docs/COMO-FAZER.md) · [árvore do que falta](docs/ARVORE.md) · [mudanças](docs/MUDANCAS.md) · [pesquisa](docs/PESQUISA.md) |

## Créditos

- Moto Ligeira 160: a partir de ["CG 160"](https://sketchfab.com/3d-models/cg-160-0900747144084e538244f8c504161baa), de [rafaazx1000](https://sketchfab.com/rafaazx1000), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (lida nos dados do próprio arquivo). Mudou: marca e nome tirados, malha refeita em três níveis, cores novas. **Este crédito não pode sair, nem do jogo nem daqui.**
- Folhas das plantas: recortadas de modelos do Sketchfab com licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (lida na ficha de cada um no acervo Objaverse), remontadas numa folha só. **Também não pode sair, nem do jogo nem daqui.**

  | Modelo | Autor | O que virou |
  | --- | --- | --- |
  | ["Coconut Palm"](https://sketchfab.com/3d-models/none-26e787f2ff2e4c0fb004c3b0210805a3) e ["Curly Palm"](https://sketchfab.com/3d-models/none-00f2b57dd0e844edbeb116034fa471ec) | [evolveduk](https://sketchfab.com/evolveduk) | coqueiro e palmeira |
  | ["Mango Tree"](https://sketchfab.com/3d-models/none-4b186052228d43d8b3fbb63213677de8) | [stealth86](https://sketchfab.com/stealth86) | mangueira |
  | ["Chinese Banyan (Ficus Microcarpa)"](https://sketchfab.com/3d-models/none-2a0dbcdf8f5d48f5ad79987c7a8170ce) | [Valery.Li](https://sketchfab.com/Valery.Li) | fícus da calçada |
  | ["Tropical plant"](https://sketchfab.com/3d-models/none-7365d3fc0eb148028c751364dd172952) | [adam127](https://sketchfab.com/adam127) | bananeira |
  | ["Tropical Plant"](https://sketchfab.com/3d-models/none-3ee280726f1f496e9b2377d43b4cbb2d) | [alint](https://sketchfab.com/alint) | folhagem de vaso |
  | ["Plant Bush"](https://sketchfab.com/3d-models/none-42cb7fad10ba44ecbc9ae9cf5fdd63b6) | [Batuhan13](https://sketchfab.com/Batuhan13) | samambaia |
  | ["Photorealistic Bush"](https://sketchfab.com/3d-models/none-8db54bf299954daa9ee29b233e923672) | [Adrian Sheremet](https://sketchfab.com/adriansheremet) | moita e cerca viva |
  | ["Real Bush"](https://sketchfab.com/3d-models/none-62618c3260b142cfb7ef499d75a8d21a) | [Marbles studio](https://sketchfab.com/marblesstudio) | mato |

- Fotos do chão, das paredes e das nuvens: [Poly Haven](https://polyhaven.com), domínio público (CC0).
- Corpo, rosto e roupa do povo da vila: a partir da [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), Copyright (c) 2020 Microsoft, licença [MIT](assets/gente/LICENCA-ROCKETBOX.txt), na cópia em GLB de [codepawl](https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb). Mudou: rostos misturados entre si, roupas repintadas, malha refeita em seis níveis. **O texto da licença tem que ir junto com toda cópia: está em Pausa > Créditos.** Estudo: Gonzalez-Franco et al., 2020, doi:10.3389/frvir.2020.561558.
- Corpo do Ícaro: base MakeHuman, dados CC0. Rosto, roupa, cabelo e texturas feitos para o jogo.
- Motor 3D: Three.js (MIT). Compactação: fflate (MIT). Letras: Permanent Marker (Apache 2.0), Barlow Condensed e Rubik (OFL).

Nomes de pessoas, lugares, lojas, marcas e veículos são inventados.
