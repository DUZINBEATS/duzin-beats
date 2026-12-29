# O que mudou em cada versão

A mais nova em cima.

## Teste 9A: povo de estúdio e jogo que só desenha o que aparece (29/12/2026)

**Gente**

- O povo inteiro foi trocado: corpo, rosto, cabelo e roupa de estúdio (biblioteca Rocketbox, da Microsoft, de uso livre), com os rostos misturados entre si para ninguém ser igual a ninguém. São 32 pessoas com nome, mais quem passa na rua. Os dedos mexem.
- O Ícaro não mudou: é o do Teste 8, ponto por ponto.
- Mão na cintura, no bolso, atrás das costas ou braço cruzado: a mão para em cima da roupa, em todo mundo.

**Mais leve**

- O que está fora da tela não é desenhado; agora o que está atrás de casa e prédio também não (_occlusion culling_).
- Casa longe vai só com o grosso (_LOD_); carro longe vira uma figura de dois triângulos, com 16 ângulos (_LOD 2D_).
- Abertura mais rápida do que a do Teste 8, mesmo com o povo novo (4,4 → 4,0 s na máquina de teste): a roupa de quem está longe vem pronta numa folha só, e a de perto só abre quando alguém chega perto.
- Medido, em triângulos por quadro: rua 301 mil → 164 mil; pé do morro 335 mil → 127 mil; alto do morro 288 mil → 63 mil; feira 326 mil → 196 mil. A placa simulada daqui trabalha 10% menos na rua e 38% menos no morro; o processador ficou igual.

**Carro, moto e bicicleta**

- De cada roda desce um raio até o chão, e cada roda tem a sua mola: sobe guia uma roda de cada vez, inclina na ladeira, afunda no buraco.
- Colisão contínua: a 216 km/h com a tela a 8 quadros, a parede segura.
- A bicicleta subia a guia voando 60 cm; agora dá um pulinho. Encomenda sente tranco de verdade: guia machuca mais na bicicleta, menos na moto e quase nada no carro; lombada só machuca quem passa correndo.

**Imagem** (cada um com o seu botão na pausa)

- Granulado de filme; borrão nas beiradas acima de uns 50 km/h, com o veículo nítido; tela torta para quem bebeu demais, caiu ou bateu forte.
- Conserto: mexer em "Gráfico" na pausa, montado, apagava a câmera.

**Travada**

- Caixa-preta: quando a tela engasga, o marcador de FPS mostra por 8 segundos quanto durou, de quem foi a culpa (jogo ou placa) e o que estava sendo feito. O aplicativo Teste guarda as 12 que mais pesaram, com o lugar.

## Teste 8: represa com missões e visual novo (29/12/2026)

**Represa do Tucano**

- Lugar inteiro para andar: marina com jet e lancha de aluguel, passeio com o Divino, bar que boia com pulseira e camarote, cachoeira com entrada, prainha, cânion, mirante e o condomínio Pedra Verde.
- Missões com história, uma puxando a outra: o gelo do Divino, a campeã de 2023 (corrida de jet), história de pescador, quem segura a bandeja, a Comadre do Poço e o eco respondão. Cada missão é jogada inteira por um robô antes de sair. Repetíveis: circuito das boias e bico de garçom.
- Pesca em qualquer beira funda, depois que a Neuza empresta a vara. Biscoito, a rede de fotos, em versão pequena.

**Visual**

- Chão, parede, telha, pedra e areia feitos de foto; nuvem de foto; coqueiro, mangueira, fícus, ipê e bananeira com folha de verdade. Cores mais calmas. A cidade ficou com menos triângulos do que antes.

**Consertos das cinco fotos de 29/12**

- Ele abre a porta, abaixa, senta e fecha, sem atravessar a lataria. Cabine de verdade em primeira pessoa, com painel, corpo e braços.
- Luz sai da lâmpada e não atravessa mais a moto. Boné novo, que cabe na cabeça. Dinheiro não encosta no relógio. Título da loja inteiro. Quem nada aparece no meio da tela.

**Roupa**

- Moletom preto de zíper com capuz (Garagem da Moda), com botão para pôr e tirar; touca ninja (banca do Promoção). O povo comenta.
- Capacete e mochila saíram do jogo inteiro, a pedido.
- Sentado na moto, no carro ou no banco, a camisa cai em cima da perna, sem remendo de outra cor.

## Mais leve e organizado (28/12/2026)

- Memória: 90 MB a menos do lado do processador (146 → 56 MB), já com a represa dentro. Textura que já está na placa não fica mais em dobro.
- Abertura: a represa entrou e o jogo abre no mesmo tempo de antes (3,8 s na máquina de teste; sem a otimização seriam 5,8 s). Imagens e pacotes são lidos enquanto a cidade é construída.
- O jogo volta inteiro quando o celular apaga a memória da placa (trocar de aplicativo e voltar). Antes não era testado.
- Progresso com cópia de reserva; foto só é regravada quando muda; aviso se o navegador não deixar guardar.
- Código em pastas por assunto, sem as 2.600 linhas que ninguém usava; provas de unidade; documentação.

## Lojas (28/12/2026)

- Roupa com provador, barbeiro, moto e carro à vista ou no carnê, oficina, posto e galão, aplicativo Garagem.

## Teste 7 (28/12/2026)

- Rua larga, avenida com canteiro, mapa maior.
- Modo teste com moto, carro e dinheiro; volante no carro.
- FPS preso em 30: a tela medida na capa não prende mais o jogo.

## Teste 6 (28/12/2026)

- Moto, bicicleta e carro com direção nova; grau, RL e borrachão; câmera com efeito de velocidade.
- Câmera e pessoas não atravessam parede; gestos de quem está parado; corpo mais largo.

## Testes 4 e 5 (28/12/2026)

- Corrida, pulo, escalada e natação; câmera em quatro distâncias; semáforo; mapa grande com GPS; celular com conversas.

## Testes 1 a 3 (27 e 28/12/2026)

- Primeira versão jogável: vila, morro, praia, bicicleta, missões do pão, do bolo e da conta de luz; Ícaro com rosto próprio; acordar em casa; fome e banheiro.
