# Como o jogo é montado

Leia isto antes de mexer. O passo a passo de cada tarefa comum (missão, loja, veículo, pessoa, lugar) está em [COMO-FAZER.md](COMO-FAZER.md).

## O caminho de um clique até a tela

`build.mjs` junta código, estilo, fontes e `assets/` em **um** HTML que abre sozinho, sem internet. `src/main.js` liga a capa, a pausa e o relógio; `src/jogo/jogo.js` monta o mundo e roda cada quadro:

1. `jogo.passo(dt)`: entrada → física (passos fixos de 1/60) → semáforo, trânsito, gente, missões, sistemas da vida, celular.
2. `jogo.desenha(dt)`: câmera → jogador → veículos → trânsito → gente → sistemas → luz da hora → tela → placa de vídeo.

Os dois são separados de propósito: o teste roda dez minutos de jogo em segundos, sem desenhar.

## Pastas de `src/`

| Pasta | O que tem | Não pode |
| --- | --- | --- |
| `nucleo/` | progresso salvo (`estado`, `cofre`), toque e teclado, som, eventos, cadência dos quadros, leitura do acervo | saber de cenário, gente ou loja |
| `grafico/` | malha, material, folhagem, luz, sombra, cor da imagem | saber de gente, veículo ou missão |
| `mundo/mapa/` | números do mapa: ruas, alturas, lugares, colisão, GPS. Sem desenho | importar qualquer outra pasta além do núcleo |
| `mundo/obra/` | quem constrói o cenário parado: casas, lojas, praia, represa | rodar depois da capa |
| `mundo/vivo/` | o que se mexe no cenário: céu, água, semáforo, poeira, espuma | |
| `gente/` | corpo, roupa, rosto, poses, pedestres, personagens, falas | |
| `veiculos/` | física de moto, carro, bicicleta e barco; trânsito; pintura e painel | |
| `jogo/` | a cola: monta tudo, câmera, contexto do botão de ação | ser importada por alguém além de `main.js` |
| `missoes/` | motor e os arquivos de história (só dados); `represa/` tem um arquivo por lugar | |
| `represa/` | o que funciona na represa: marina, passeio, bar, entradas, regata, bandeja, Comadre, papagaio | |
| `vida/` | fome, casa, multa, roupa, pesca, lanterna, modo teste | |
| `lojas/` | quem vende, provador, revenda, carnê | |
| `celular/` | o aparelho, os aplicativos e as conversas | |
| `tela/` | placar, mapa, conversa, estilo | |

Quem fala com quem sem se conhecer usa o barramento de `nucleo/eventos.js`. `testes/unidade/arquitetura.test.mjs` reprova importação que fura a tabela e importação em círculo.

## Planta e mundo

Os prédios são escritos na **planta** (`mundo/mapa/planta.js`: rua de 10 m, coordenada redonda). A régua de `medida.js` leva a planta para o **mundo**, onde a rua tem 15 m e a avenida, 22 ou 23 m. Quarteirão não estica: só desliza. Física, trânsito, gente, GPS, missão e progresso salvo usam só o mundo (`mapa.js`); `W(x, z)` converte um ponto da planta. A represa já nasceu em coordenada de mundo (`represa.js`).

x cresce para o leste, z para o sul (praia +, morro −). Ângulo 0 olha para +z e cresce virando à esquerda.

## Cenário

Cada construtor joga caixas, quadrados e cilindros numa `Malha`; no fim, tudo que é parado e do mesmo material vira **uma malha só** (`grafico/lote.js`), com uma fatia por quadrado de 20 m. Placas pintadas moram em duas folhas grandes (`mundo/obra/placas.js`).

**Só vai para a placa o que aparece.** A cada quadro, `olhaDaqui(cam)` faz três cortes em cada fatia, e gente, veículo, planta e semáforo passam pelos mesmos:

1. está fora da vista da câmera (*frustum culling*)? não desenha;
2. está atrás de parede (*occlusion culling*)? não desenha. `grafico/horizonte.js` guarda, para 1.024 direções em volta da câmera, a altura que as paredes por perto já tampam, só no pedaço que a tela mostra; quem fica inteiro abaixo dela some da lista. Só tampa quem foi marcado na obra com `tapa` (casa e prédio com o pé no chão);
3. está longe (*LOD*)? vão só as peças grossas: `NIVEL` em `lote.js` diz a que distância saem o detalhe, a peça fina e a comum.

Para ver o que um corte errado esconderia, desligue com `mundo.CORTE.ligado = false`; o roteiro `corte` compara a foto com e sem.

A cor da parede escolhe a textura: `material(TX.TIJOLO, '#b0623c')`. Uma cor tem um material só no jogo inteiro. A lista de materiais (`grafico/materiais.js`) é gerada junto com as imagens `assets/cenario/chao-*.webp` por `ferramentas/cenario/materiais.py`; cada imagem é cinza e guarda claridade, eixo de cor e relevo, e a cor vem do vértice. Assim um reboco só serve para cem casas.

Planta não entra na malha do cenário: `mundo/obra/plantas.js` descreve cada variedade (fícus, mangueira, ipê, coqueiro…) e `grafico/folhagem.js` desenha todas em lote, de perto com folhas recortadas de foto e de longe com um retrato tirado na abertura. As nuvens são uma foto (`nuvens.webp`) que gira devagar; a cor delas vem da hora do dia (`mundo/vivo/ambiente.js`).

**A lente** (`grafico/lente.js`) mexe na foto pronta, cada efeito com um botão na pausa: granulado e canto escuro (uma folha transparente, vai na mesma viagem da cena); borrão de velocidade e tela torta (copiam a tela e só rodam quando têm o que mostrar). No gráfico leve não há borrão.

Depois da capa a cena para de recalcular posição sozinha (`matrixWorldAutoUpdate = false`): objeto solto que anda chama o próprio `updateMatrixWorld()`. Gente e veículo não precisam: a posição deles vai numa textura de fichas.

## Gente e veículos

Cada pessoa é uma linha de textura com ossos, pele e cores (`gente/elenco.js`), e cada veículo também (`veiculos/frota.js`). A pose é um objeto de ângulos (`gente/poses/`), que `elenco` transforma em ossos. São duas famílias de corpo:

- **O povo** (`gente/estudio*.js`): cabeça, blusa e calça saem prontas de um pacote (`assets/gente/estudio.bin`), em seis níveis de detalhe, e a pessoa inteira é desenhada numa lista só. `figurino.js` traduz a roupa com nome de gente (`camisa`, `jeans`, `chinelo`) para a peça certa de homem ou de mulher; `armario.js` guarda as folhas: as pequenas vêm todas numa imagem só, feita pelo empacotador, e a grande abre só para quem está perto; `maos.js` mexe os dedos.
- **O Ícaro** (`gente/heroi.js`, `assets/heroi/`): corpo, rosto, cabelo e roupa só dele. O dono do jogo aprovou assim: **não trocar sem ele pedir.**

`encosto.js` serve às duas: a mão e o antebraço param na roupa em qualquer pose. O contorno de cada peça já vem medido no pacote. Pose que precisa tocar o corpo usa `encostaE`/`encostaD`.

Veículo a mais de 58 m (carro médio) vira **figura**: dois triângulos com o retrato dele, tirado na abertura em dezesseis ângulos (`veiculos/figuras.js`).

**Roda e batida.** `veiculos/suspensao.js` solta cinco raios por roda e cada uma acha o próprio chão, com mola e amortecedor; é por isso que o carro sobe a guia uma roda de cada vez. Quem anda rápido usa `varre` e `anda` (`mundo/mapa/colisao.js`), que procuram a primeira parede no caminho inteiro do passo (*CCD*): nada atravessa muro, nem a 200 por hora com o jogo travando.

Entrar no carro é medido, não ensaiado: `gente/porta.js` sabe onde fica o vão da porta de cada modelo, e braço e perna se dobram para alcançar (`pega()` e `perna()` em `poses/base.js`).

## Quadros por segundo

`nucleo/ritmo.js` mede a tela e escolhe um degrau de `ESCADA` (qualidade, nitidez, 60 ou 30). Regras para não estragar:

- nada de criar objeto ou vetor novo a cada quadro: use os guardados no módulo;
- textura que muda sobe com `initTexture` antes do desenho, nunca no meio;
- textura grande passa por `folha(t, refaz)` (`grafico/folha.js`): depois de subir para a placa, a cópia do processador é jogada fora, e `refaz` monta de novo se o celular apagar a memória da placa;
- trabalho longo na abertura chama `await folga()` (`nucleo/folga.js`) entre um pedaço e outro;
- serviço fora da rotina de cada quadro (gravar, pintar, mandar textura) passa por `mede('nome', ...)` ou `anota('nome')` de `nucleo/diario.js`: se a tela engasgar, o marcador de FPS e o aplicativo Teste dizem qual foi.

`npm run medir` diz quanto pesa e quanto demora; `npm run medir -- quadro moto 14` mostra onde o processador gasta o quadro.

## Progresso salvo

`estado` (`nucleo/estado.js`) é tudo que sobrevive a fechar o jogo, em centavos e coordenada de mundo. `cofre.js` guarda com reserva: gravação estragada abre a cópia do último dia do jogo. São duas vidas que não se misturam (história e modo teste) e uma gaveta de opções que vale para as duas. Campo novo entra em `inicial()` com o valor de fábrica; progresso antigo é completado sozinho.

## Testes

| Comando | O que faz | Tempo |
| --- | --- | --- |
| `npm run verificar` | formatação, ESLint, código morto e provas de unidade | segundos |
| `npm run teste` | monta e joga os roteiros de `testes/roteiros` no Chromium | alguns minutos |
| `node testes/jogar.mjs bolo` | um roteiro só (`JOGO=arquivo.html` para outro montado) | menos de 1 min |

O robô (`testes/robo.js`) anda, dirige, conversa e aperta botão como gente. Máquina cheia anda devagar: roteiro espera a coisa acontecer (`await ate(...)`), nunca um tempo fixo.
