# Como fazer

Todo sistema novo termina igual: roteiro em `testes/roteiros`, `npm run verificar`, `npm run teste`, linha em [MUDANCAS.md](MUDANCAS.md) e galho marcado em [ARVORE.md](ARVORE.md).

## Missão

Um objeto em `src/missoes/` (veja `honesta.js`), sem código de motor:

```js
{
  id: 'gas-da-lurdes', tipo: 'rapida', vida: 'honesta', quem: 'lurdes',
  titulo: 'O gás da Dona Lurdes', convite: 'Lurdes está sem gás.',
  requer: (estado) => estado.missoes['bolo-da-lurdes'],
  etapas: [
    { tipo: 'falar', com: 'lurdes', objetivo: 'Fale com a Dona Lurdes', falas: [{ quem: 'lurdes', texto: '…' }] },
    { tipo: 'montar', veiculo: 'magrela', objetivo: 'Suba na Magrela' },
    { tipo: 'levar', objetivo: 'Leve o botijão', destino: { ...W(20, 28), r: 4 }, tempo: 120, carga: { nome: 'Botijão' } },
  ],
  recompensa: () => [['Entrega', 1500]],
}
```

Tipos de etapa: `falar`, `montar`, `levar`, `ir`, `passar` (vários pontos, em ordem ou não), `fazer`, `esperar`, `cena` (`missoes/motor.js`). Tipos de missão, com cor e ícone do mapa: `missoes/tipos.js`.

Ferramentas que qualquer missão ou sistema pode usar:

| Chamada | Para quê |
| --- | --- |
| `jogo.atende(quem, { oi, texto, opcoes, sai })` | conversa de balcão: a pessoa fala e o jogador escolhe |
| `jogo.pergunta(falas, aoFim)` · `jogo.conversa(quem, falas, aoFim)` | conversa sem câmera · com câmera |
| `jogo.retrato({ pos, alvo, pose, aoFim })` | foto posada, que vai para o celular |
| `jogo.tarefa = { titulo, texto, resta, alvo }` | atividade fora de missão, com relógio e marco no mapa |
| `jogo.camera.planta(pos, alvo, fov, anda)` · `camera.solta(jogador)` | câmera parada ou andando numa cena · devolve ao jogador |
| `jogador.segura = { braco, desenha, ocupa }` | coisa na mão (vara, bandeja); `ombro` é igual, para quem pousa nele |
| `hud.contagem(texto)` · `hud.ponteiro({ k, texto, bom })` | número grande no meio · agulha de força |
| `jogo.lanterna.liga(sim)` · `lanterna.chega(x, y, z)` | lanterna do celular · quanto da luz chega num ponto |
| `p.vai = { x, z, yaw, ao }` | manda uma pessoa andar até um lugar |

## Pessoa com nome

1. Ficha em `src/gente/personagens.js`: nome, quem é (com graça), roupa, lugar (`...W(x, z)`), horário.
2. Conversa no celular: `PAPO` em `src/celular/resenha.js`.
3. Se ela resolve alguma coisa, além de conversar: `jogo.assuntos.id = () => …`.

Cada pessoa tem um jeito só de falar, e ele vale na rua, na mensagem e na postagem. Todo adulto com quem dá para paquerar tem 21 anos ou mais, escrito na ficha.

## Loja

1. Fachada e balcão: `src/mundo/obra/vila/quarteiroes.js` + `src/mundo/obra/comercio/`. `anotaBalcao` avisa o jogo onde fica.
2. O que vende e o horário: tabela `LOJA` em `src/lojas/lojas.js`.
3. Quem atende: `src/lojas/vendedores.js`.

| Loja | Quem atende | O que vende |
| --- | --- | --- |
| Garagem da Moda | Kelly | camisa, calça, tênis, boné, lupa, corrente (9h às 20h) |
| Garça Fina | Wanderley | social, terno, sapato, ouro (10h às 21h) |
| Banca do Promoção, na feira | Promoção | roupa barata (6h às 17h) |
| Navalha Fina | Régua | corte e cor de cabelo (8h às 20h) |
| Oficina do Neco | Neco | moto e carro usado; conserto, pintura, adesivo, roda; compra o seu (8h às 18h) |
| Tiê Motors | Seu Juarez | carro novo e importado (9h às 18h) |
| Posto Maré | Valmir | gasolina, 24 horas |

Preço de roupa fica em `src/vida/visual.js`; de veículo, em `src/veiculos/modelos.js`. O carnê (`src/lojas/carne.js`) tem entrada de 20% e 20 parcelas, uma por dia do jogo; na terceira atrasada o veículo volta para a loja e o nome fica sujo por 12 dias.

### Roupa

Uma linha em `ROUPAS` (`src/vida/visual.js`): parte do corpo, nome, loja, preço e a peça do acervo (`v`). `capuz: true` faz aparecer o botão do capuz; de capuz, o boné sai e o povo comenta (`capuzDia`, `capuzNoite` e `deCapuz` em `src/gente/falas.js`). Peça nova de malha: `ferramentas/gente/capuz.py` é o exemplo mais completo (recorte, pano simulado, costura).

## Veículo

1. Malha: `ferramentas/carros` ou `ferramentas/motos` geram `assets/veiculos/*.bin`.
2. Preço, força, velocidade e a piada da ficha: `MODELOS` em `src/veiculos/modelos.js`.
3. Quem vende: `USADOS` ou `NOVOS` em `src/lojas/lojas.js`; no modo teste, `MOTOS` ou `CARROS` em `src/vida/modo-teste.js`.

## Lugar

1. Números (chão, altura, rua, nome): `src/mundo/mapa/planta.js` (vila) ou `represa.js`.
2. Construtor em `src/mundo/obra/…` e uma linha em `PASSOS` (`obra/bairro.js`), com semente própria: assim mexer num lugar não muda o sorteio dos outros.
3. Ponto no mapa grande e no GPS: `LOCAIS`.

## Aplicativo do celular

`registra({ id, nome, cor, icone, ordem, abre(cel) → { titulo, corpo } })`, em `src/celular/` ou no próprio sistema. Peças prontas: `linha`, `secao`, `nota`, `botao`, `barra`.

## Sistema da vida (polícia, doença, bebida…)

Classe com `passo(dt)`, `ofertas(tenta, jogador)`, `desenha(quadro)` e `claroes(cl, noite)`, todos opcionais, posta em `jogo.sistemas`. O que cobra, bloqueia ou demora respeita `noTeste()`.

## Modo teste

O botão da capa abre outra vida, com salvamento próprio (`vila-maracuja.teste`); a história (`vila-maracuja.v2`) não é tocada. O ponto de partida, as listas de veículo e lugar e o aplicativo **Teste** do celular ficam em `src/vida/modo-teste.js`. Lá também se desliga a fome e o tanque sem fundo.

## Arte (assets/)

Só se mexe quando a arte muda; o jogo não precisa disto para rodar. As ferramentas são em Python com Blender (`bpy`) e os dados do MakeHuman (pacote `ara3d-data`, CC0), apontados por `DADOS_MH`.

```bash
python ferramentas/gente/heroi.py folhas <trabalho> assets/heroi      # rosto e cabelo do Ícaro
python ferramentas/gente/junta.py <pecas> <rostos> assets/gente       # gente toda
python ferramentas/carros/lista.py <saida.bin> <pasta> --junta        # carros
python ferramentas/motos/ligeira.py <cg160.glb> assets/veiculos/motos.bin
python ferramentas/cenario/materiais.py <rascunho> [nome…]            # foto livre → ladrilho (DADOS_HDRI, DADOS_FOTO)
python ferramentas/cenario/materiais.py <rascunho> --leva .           # leva todos e escreve src/grafico/materiais.js
python ferramentas/cenario/folhas.py assets/cenario/plantas.webp      # folhas recortadas (DADOS_PLANTAS)
python ferramentas/cenario/ceu.py assets/cenario/nuvens.webp          # nuvens (DADOS_HDRI)
```

Foto de gente de verdade, marca real e arquivo sem licença nunca entram no repositório.
