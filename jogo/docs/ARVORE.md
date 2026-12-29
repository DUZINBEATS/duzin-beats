# Árvore do jogo — tudo que foi pedido, na ordem de montar

Legenda: ✅ pronto · 🔨 em obra · ⬜ falta. A ordem é de dependência: cada galho usa o que veio antes.

## Onde parou e o que vem agora

```
JÁ NO SEU CELULAR ........ Teste 9A: povo inteiro de estúdio (o Ícaro ficou como era); só desenha o que aparece; raio
│                          em cada roda e colisão que não deixa atravessar; granulado, borrão e tela torta com botão
│
TESTE 9 .................. 🔨 CARA DE JOGO DE EMPRESA (o pedido mais forte de 29/12)
│                          ✅ 1. Gente de estúdio no lugar dos bonecos: corpo e cara numa malha só, dedo que mexe
│                          ✅ 2. Corte do que não aparece (frustum, occlusion), LOD e LOD 2D; raio na roda e CCD
│                          ⬜ 3. Gente com vida própria: casa, trabalho, horário, conversa entre eles, lembra do que
│                               você fez; movimento gravado de gente de verdade (rir, sentar, dançar, telefonar)
│                          ⬜ 4. Luz que pensa: poste, janela, letreiro e farol acendem pela hora e por quem está lá
│                          🔨 5. Tela nova: sem caixinha arredondada; mapa, dinheiro, legenda, menu, loja e abertura
│                          🔨 6. Travamento: ✅ marcador que conta o que travou; ⬜ o que está longe dorme
│                          ⬜ 7. Mapa novo, um pouco maior: morro no jeito da Rocinha, mais Brasil, sem quadradinho
│
TESTE 10 ................. ⬜ OSTENTAÇÃO: roupas das fotos (boné com letra, polo com escrita, jeans claro, lupa, relógio),
│                          joalheria com ouro e relógio de luxo, estúdio de tatuagem, Pinstagram, dedo no guidão e no
│                          volante, fé (Cristo no morro, cruz, frase), colisão em tudo
│
TESTE 11 ................. ⬜ POLÍCIA E CRIME: nível de procurado, enquadro, blitz, fuga, ficar marcado; mira e tiro;
│                          primeiro roubo com o Zeca; no último nível, o assalto à joalheria com a equipe
│
JUNTO, EM TODO TESTE ..... História principal "Filho de peixe" (HISTORIA.md), um capítulo por vez, com cena animada no
│                          jeito do San Andreas; cada caminho com começo, meio e fim
│
EM SEGUIDA ............... Mulheres e paquera até o beijo → Asa narrando, xingamento, quatro celulares → dinheiro, mochila
│                          e comida → emoções, bebida e vício → balada em quatro noites → trabalho e carteira
│
POR ÚLTIMO ............... Carro e moto novos (os dois no lugar de Porsche e Ferrari, as motos de alta) → parque abandonado
```

Régua para tudo: **jogo para passar horas**. Cada 5 a 10 minutos aparece uma coisa nova (missão, lugar, pessoa, objeto ou jeito de ganhar a vida).

```
VILA MARACUJÁ
│
├─ 1. BASE — sem isso o resto não presta
│   ├─ ✅ Vila 3D, entrar e sair de moto/carro/bicicleta, 1ª e 3ª pessoa, toque e teclado
│   ├─ ✅ Começa acordando em casa; Ícaro, vulgo Asa; missões do pão, do bolo e da conta de luz
│   ├─ ✅ Jogo liso (conferido no seu celular na versão 3); medir de novo e otimizar a cada 20% pronto
│   ├─ ✅ Defeitos das fotos: frase na frente da porta, porta piscando, manchas pretas na rua
│   ├─ ✅ Fome e banheiro bem mais devagar; câmera mais perto
│   ├─ ✅ Movimento no padrão GTA 5: a pé, pulo, queda, subir muro, nadar, montar e desmontar
│   ├─ ✅ Câmera: perto no ombro, média, longe e primeira pessoa; correr sem a tela pular; a câmera e as pessoas não atravessam parede
│   ├─ ✅ Corrida mais calma; braço e coxa não entram mais na camisa
│   ├─ ✅ Marca de pneu, fumaça, poeira e respingo
│   ├─ ✅ Moto e bike no jeito do Projeto Grau 2: deita pouco devagar, grau no botão e no acelerador, RL no freio da
│   │     frente, borrachão; carro no jeito do GTA 5. Igual em 1ª e em 3ª pessoa
│   ├─ ✅ Câmera com efeito de velocidade: afasta quando acelera, chega perto quando freia (1ª e 3ª pessoa)
│   ├─ ✅ Parado, ele olha para os lados, mexe o braço, coça a cabeça (18 gestos); os NPCs também
│   ├─ ✅ Modo teste: vida separada da história, com os dez veículos, dinheiro, hora do dia, viagem para qualquer
│   │     lugar do mapa, fome parada e missões abertas. Tudo no aplicativo Teste, no celular
│   ├─ ✅ Volante no carro: na tela, girando com o dedo (ou setas, na pausa), e por dentro com as mãos nele e o painel vivo
│   ├─ ✅ Mais leve sem tirar nada: abertura, memória, gravação do progresso; volta de outro aplicativo sem travar
│   ├─ ✅ Projeto organizado: pastas por assunto, código limpo, documentação, testes automáticos e cópia de reserva
│   ├─ ✅ FPS preso em 30: consertado e confirmado nas suas fotos (58 a 61 quadros)
│   ├─ ✅ Entrar no carro de verdade: abre a porta, abaixa, senta, fecha; cabine com painel, corpo e braços
│   ├─ 🔨 Tirar tudo que tem cara de IA: gente, tela, casa, texto (29/12)
│   ├─ 🔨 Travamento: ✅ corpo e cara juntos, casa por quadrado, câmera só olha a parede do lado, marcador que diz o
│   │     que travou; ⬜ longe dorme de vez (29/12)
│   ├─ ✅ Só desenha o que aparece: fora da tela, atrás de parede, detalhe de longe e carro de longe (29/12)
│   ├─ ✅ Raio em cada roda do carro, da moto e da bicicleta, e colisão contínua (29/12)
│   ├─ ✅ Efeitos com botão: granulado, borrão de velocidade, tela torta; ⬜ fundo desfocado nas cenas da história e
│   │     na foto do celular caro (29/12)
│   ├─ ⬜ Luz inteligente: poste, janela, letreiro e farol pela hora e por quem está lá; o olho se acostuma ao escuro (29/12)
│   ├─ ⬜ Mão e dedo: acelera, freia, troca marcha, gira o volante; sombra da pessoa (29/12)
│   ├─ ⬜ Colisão em tudo (29/12)
│   ├─ ⬜ Mapa novo: morro no jeito da Rocinha, não tão grande quanto o do GTA 5, porque roda no celular (29/12)
│   ├─ ⬜ Carregar só quando chega perto: textura boa e lugar distante entram conforme ele se aproxima
│   └─ ⬜ Tiro no padrão GTA 5, mais fácil: câmera no ombro, mira que puxa, recarga, cobertura;
│         agachar e rolar só com arma na mão; mira primeiro, atira depois
│
├─ 2. LIBERDADE
│   ├─ ✅ Semáforo: carro e pedestre respeitam; quem fura o vermelho leva multa; de madrugada pisca
│   ├─ ✅ Mapa grande tipo GTA: missão marcada, escolhe qualquer uma, toca e marca destino, GPS
│   ├─ ✅ Celular: Resenha (conversas), Vida, Banco, Agenda, Mapa, Fotos, Ajustes
│   ├─ ⬜ Quatro celulares, paródia de marca: do trincado que tira foto embaçada ao mais caro; foto melhor = mais
│   │     curtida e mais seguidor
│   ├─ ⬜ Asa narrando: quando conhece alguém ele apresenta a pessoa, com graça; cada um com seu jeito de falar,
│   │     de mandar mensagem e de postar
│   ├─ ⬜ Xingamento de rua na batida, no esbarrão e na fechada; nos Ajustes: solto ou com "piii"
│   └─ ⬜ Som do Brasil: funk, samba, propaganda, carro de som, rua; voz de cada personagem (ou só o apitinho)
│
├─ 3. HISTÓRIA E MISSÕES — três tamanhos
│   ├─ 🔨 PRINCIPAL, "Filho de peixe": 5 capítulos, 31 missões, 6 finais e 1 escondido. Três perguntas decidem:
│   │     o bolso (honesto, errado, terno), o coração (Luana, as meninas, ninguém) e o copo. Escrita inteira em
│   │     HISTORIA.md; prontas: pão, bolo e conta de luz
│   ├─ ⬜ Cena animada em TODA missão: chegada → jogo → fecho, com botão de pular
│   ├─ ⬜ Cada sistema do jogo aparece e se abre por uma missão, nunca do nada num menu (tabela em HISTORIA.md)
│   ├─ ⬜ Uma história em CADA lugar da cidade; em cada uma, alguém guarda uma lembrança do pai dele
│   ├─ ⬜ SECUNDÁRIAS: a história de cada pessoa (Luana, Zeca, Ruan, Tio Bira, Seu Jonas, Neide, Neco, Lurdes,
│   │     Safira e a personagem negra), de 3 a 5 partes cada, com escolha que fica
│   ├─ 🔨 Represa, o caso do Tobias: ✅ marina, lago, prainha, bar, cachoeira e cânion; ⬜ mirante ("Vista
│   │     particular"), condomínio ("Página quatro") e o retrato de família no fim
│   ├─ ⬜ Parque abandonado, com o jogo já pronto: invade de noite com um amigo, toma susto, e a história é besta e da hora
│   ├─ ⬜ RAPIDINHAS, de 1 a 3 minutos e que se repetem: pão, água, gás, levar a mãe no posto, achar cachorro,
│   │     empurrar carro, pelada, entrega, bico
│   ├─ ⬜ Carreiras com nível (crime, empresário, entregador, bicos) e uma história curta nos níveis que mudam
│   │     a vida: 1, 5, 10, 15 e 20
│   └─ ⬜ Caminho honesto, caminho errado e meio a meio; toda escolha tem consequência
│
├─ 4. DINHEIRO
│   ├─ ⬜ Mochila (a lista do que ele carrega, sem desenho nas costas): comida, bebida, remédio, arma, coisa ilegal
│   ├─ ⬜ Lojas para comprar comida e bebida; banheiro no comércio
│   ├─ ⬜ Caixa eletrônico: dinheiro na mão x dinheiro na conta
│   ├─ ⬜ Banco no celular: guardar, investir (seguro, preso, arriscado), empréstimo
│   ├─ ⬜ Trabalho: entrega de várias lojas; corrida com passageiro (só com moto); bicos; paga mais por nível
│   ├─ ✅ Comprar moto e carro, à vista ou no carnê (três parcelas atrasadas e levam de volta); posto e galão; oficina
│   │     que conserta, pinta, põe adesivo, troca a roda e compra a sua; aplicativo Garagem no celular
│   ├─ ⬜ Documento da moto e do carro
│   ├─ ⬜ Carteira de motorista: autoescola, prova de placas e prova de rua; A para moto, B para carro
│   ├─ ✅ Concessionária de luxo (Tiê Motors)
│   ├─ ⬜ Usados com defeito à mostra; multa no celular que vence e vira apreensão
│   ├─ ⬜ Leilão de carro e moto (evento no celular): lance ao vivo, defeito visível e escondido, preço até pela
│   │     metade; depois conserta na oficina, roda assim ou revende
│   ├─ ⬜ Ter loja: estoque, preço, funcionário, segurança, assalto
│   ├─ ⬜ App do empresário no celular: contratar, pagar salário, repor estoque, pôr preço, ver o lucro do dia;
│   │     salário atrasado = funcionário vai embora ou rouba
│   └─ ⬜ Falência: vender carro e casa é OBRIGATÓRIO
│
├─ 5. CORPO, CABEÇA E VÍCIO
│   ├─ ⬜ Saúde, hospital público (de graça, perde o dia) e particular (paga), remédio
│   ├─ ⬜ Bebida: bar da esquina, adega, cerveja, pinga, uísque, gin, copão; deixa alegre e com coragem de
│   │     puxar papo; barra de BÊBADO: tonto → bêbado → chato → PT (apaga e não lembra); ressaca
│   ├─ ⬜ Energético: corre mais rápido e o fôlego dura mais; depois vem o cansaço
│   ├─ ⬜ Droga: alívio emprestado, 3 becos, abstinência, internação
│   ├─ ⬜ QUATRO VÍCIOS, cada um com a sua barra: BEBIDA · DROGA · APOSTA · LUXÚRIA. Caminhos diferentes, mesmo fim:
│   │     dinheiro some → falência; corpo cai → hospital
│   ├─ ⬜ Saída: CAPS, grupo de apoio, igreja, namorada e amigo de verdade
│   ├─ ⬜ Todas as emoções de gente: alegria, tristeza, ansiedade, raiva, medo, solidão, culpa, vergonha, confiança,
│   │     orgulho, amor, saudade, tédio, esperança. Uma cara só na tela, o resto no celular
│   ├─ ⬜ Depressão em níveis, que se constrói em dias. Tratamento: consulta, receita, antidepressivo na farmácia,
│   │     um por dia, junto com psicóloga, amigo, bola, música, igreja; largar de repente faz mal
│   ├─ ⬜ Comida do Brasil: pão na chapa, PF, feijoada, coxinha, pastel, X-tudo, cuscuz, açaí, refri de marca
│   │     inventada; três refeições por dia contam
│   └─ ⬜ Felicidade x depressão; igreja (não entra com a vida errada alta)
│
├─ 6. PERIGO
│   ├─ ⬜ Polícia: procurado, blitz, revista na mochila, apreensão, perseguição, esconderijo, roupa, surra, prisão
│   ├─ ⬜ Lei seca: bafômetro na blitz para quem bebeu e foi dirigir
│   ├─ ⬜ Enquadro na rua: mão na cabeça, virado para a parede; a chance depende da roupa, da corrente, do
│   │     nível no crime, da hora e do lugar; obedece, pergunta o motivo ou corre
│   ├─ 🔨 Roubo, que se abre por nível e o Zeca ensina: só de noite, com horário; ✅ capuz e touca, senão reconhecem;
│   │     ⬜ casa de rico, loja, alguns carros e motos, desmanche e venda no Galpão 7; ⬜ arma só mais para a frente.
│   │     A vítima tem nome e reaparece; denúncia, câmera, flagrante e prisão, como na vida real
│   ├─ ⬜ Crimes: moto, caixa, loja; nível de bico a patrão do morro
│   ├─ ⬜ Missão grande de nível alto no crime: assalto ao banco, com preparação, tiro e fuga
│   ├─ ⬜ Cassino: a casa sempre ganha no fim
│   └─ ⬜ Arma: clube de tiro e porte x compra no perigo; peso na cabeça e na mãe
│
├─ 7. GENTE
│   ├─ ✅ Povo de estúdio: 32 pessoas com nome e quem passa na rua; o Ícaro não muda sem você pedir (29/12)
│   ├─ ⬜ Vida própria: cada um tem casa, trabalho e horário; anda, senta, compra, conversa em roda, desvia, olha,
│   │     filma o grau, foge de briga, corre da chuva e lembra de quem ajudou ou esbarrou (29/12)
│   ├─ ⬜ Cada pessoa com ficha e ações, como no BitLife: conversar, elogiar, dar presente, pedir dinheiro, chamar
│   │     para sair, brigar, pedir desculpa. O rolê acontece no mapa e nem sempre sai como você espera
│   ├─ ⬜ Acontecimento do dia aparece sozinho (convite, fofoca, proposta, briga), com escolha que fica
│   ├─ ⬜ Barra e nível com cada pessoa: mãe, amigos, namorada, chefe
│   ├─ ⬜ Amigo certo x amigo errado; mulheres com barra de dinheiro e de beleza; elegância
│   ├─ ⬜ Namoro por nível (5 beijo, 15 porta fechada, 20 pedido); fiel ou traição
│   ├─ ⬜ Paquera: dar em cima, pedir o número, chamar pra dançar, até o beijo; mais fácil que namorar; "não" é "não"
│   ├─ ⬜ Luana, a namorada fiel (bonita e marcante): história própria, mais longa; ficar, terminar ou trair com a
│   │     "top"; cada escolha pesa
│   └─ ⬜ Duas barras que brigam: MULHERENGO (fica com várias, ganha fama) x FIEL (só a namorada, ganha apoio)
│
├─ 8. CASA
│   ├─ ⬜ Três casas para comprar e ENTRAR, cada uma com seu interior: simples na favela, uma na cidade, uma no
│   │     condomínio; e outras para alugar, da kitnet à mansão
│   ├─ ⬜ Hora de virar gente: na história, chega o dia de sair da casa da mãe
│   ├─ ⬜ Vida errada: mãe expulsa. Faliu e a mãe não aceita de volta: vai para a rua
│   └─ ⬜ Rua: canto do Seu Jonas, comida do lixo, roubado enquanto dorme, volta por cima
│
├─ 9. NOITE, FAMA E EVENTOS
│   ├─ ⬜ Baile de favela, roda de samba, lounge
│   ├─ ⬜ Casa de show: PISTA com mesa de combo (barato, pouca curtida) x CAMAROTE com combo (caro, chama as
│   │     meninas para subir, muito seguidor)
│   ├─ ⬜ Mulheres do job, várias e bem diferentes entre si, e as do baile (adultas, com história; sem cena de sexo)
│   ├─ 🔨 Biscoito, a rede de fotos: ✅ postar e ganhar seguidor; ⬜ vídeo de grau, publi, contato das meninas
│   ├─ ⬜ História dentro da balada, em quatro noites: Doze porções de asa, Nome na lista, O playback, Fechou o caixa
│   ├─ ⬜ Divulgação de loja no Biscoito: libera com 10 MIL seguidores; mais seguidor = mais dinheiro na conta
│   ├─ ⬜ App de eventos, cada um abre com uma coisa: corrida (carro), grau (moto), encontro de fãs
│   │     (seguidores), festa (dinheiro e companhia), só famoso (muito seguidor); polícia no fim da rua
│   ├─ ⬜ Gente famosa inventada: MC, piloto de grau, ostentação, menina do job com milhões de seguidores
│   └─ ⬜ Festa em casa; barra do evento; levar para comer e para casa
│
├─ 10. LUGARES
│   ├─ ✅ Cidade no tamanho do GTA 5: avenida larga com canteiro e duas faixas por lado, rua e calçada mais largas,
│   │     distância maior, carro parado na guia; gente e carro ficam na proporção certa
│   ├─ ⬜ Condomínio fechado: portaria, autorização, visita com R$ 100 mil, mansões
│   └─ 🔨 Represa do Tucano, inspirada em Capitólio: ✅ água verde, cânion, cachoeira com ingresso (foto lá rende
│         seguidor), bar flutuante só com gente de dinheiro, passeio de lancha, jet ski alugado, marina, corrida e
│         pesca; ⬜ comprar mansão no condomínio mais caro do jogo
│
└─ 11. VISUAL
    ├─ 🔨 Protagonista detalhado; ⬜ tela "quem é você?" com dois protagonistas
    ├─ ✅ Corpo mais largo para os lados e um pouco mais baixo, em todo mundo
    ├─ ✅ Loja de roupa, loja chique, banca de camelô e barbearia: prova no corpo, gira com o dedo e só paga no fim
    ├─ ⬜ Todo personagem com quem se fala no mesmo capricho; tatuagem
    ├─ ✅ Moletom preto com capuz (botão para pôr e tirar) e touca ninja; o povo comenta
    ├─ ✅ Capacete e mochila tirados a pedido; só voltam com foto aprovada
    ├─ ⬜ Motos e carros que faltam, incluindo as motos no estilo mandrake
    └─ ✅ Rua, prédio, céu, mar e planta feitos de foto, com cor calma (sem perder o jogo liso)
```
