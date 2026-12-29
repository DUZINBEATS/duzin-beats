// O que cada vendedor fala. Cada um tem um jeito só: Kelly acha tudo perfeito, Wanderley mede você pelo pé, Promoção inventa a conta,
// Régua conversa mais do que corta, Neco promete para quinta e Seu Juarez financia sonho.
// oi(): ao abrir | prova: ao experimentar | peca[id]: comentário da peça | falta: sem dinheiro | compra | sai: foi embora sem levar.
import { estilo } from '../vida/visual.js';
import { EU } from '../gente/personagens.js';

export const VENDEDORES = {
  kelly: {
    oi: () => [
      'Oi, meu amor! Pode provar tudo. Só não pode devolver nada.',
      'Entra, entra! Hoje tá tudo perfeito. Ontem também tava.',
      'Veio só olhar? Ninguém vem só olhar. Senta que eu te conheço.',
    ],
    prova: [
      'Ficou perfeito.',
      'Perfeito. De novo.',
      'Eu falo “perfeito” pra todo mundo, mas em você eu quase acredito.',
      'Se apertar, laceia. Se sobrar, encolhe. Roupa boa se resolve sozinha.',
      'Dá uma voltinha. Isso. Perfeito dos dois lados.',
      'Já vi modelo com menos cara de modelo.',
    ],
    peca: {
      uniao: 'Edição do vice. A do campeão a gente nunca precisou fazer.',
      capivara: 'Capivara não briga com ninguém e todo mundo respeita. Igual você de polo.',
      capivaraListra: 'Listrada! Emagrece, engorda e estica. Depende de quem olha.',
      patraoDiagonal: 'PATRÃO. A roupa já chega mandando.',
      patraoFaixa: 'Vermelha assim, até o semáforo te respeita.',
      patraoFita: 'Essa fita aí não é enfeite, é aviso.',
      patraoZiper: 'O zíper sobe em dia de reunião e desce em dia de baile.',
      'corta-vento': 'Corta vento, corta papo e corta o orçamento.',
      moletom: 'Quarenta graus e você de capuz. Perfeito. Só não entra no banco assim.',
      floral: 'Com essa você entra na praia e o mar bate palma.',
      xadrez: 'Xadrez é festa junina o ano inteiro.',
      tactel: 'Seca rápido. Se cair no mar, sai pronto pra outra.',
      'jeans-azul': 'Calça jeans: vai do culto ao baile sem trocar de assunto.',
      'jeans-grafite': 'Essa vai com tudo. Até com a sua cara de sono.',
      agasalho: 'Calça de treino. O treino é opcional.',
      'tenis-branco': 'Branco! Dura limpo até a primeira poça. Ali fora tem uma.',
      'mola-preto': 'Doze molas. Se cair do segundo andar, sobe pro terceiro.',
      'mola-prata': 'Esse brilha tanto que a polícia pede pra abaixar o farol.',
      'bone-capivara': 'Aba reta é caráter.',
      'bone-patrao': 'Esconde o cabelo e mostra a intenção.',
      'bone-tras': 'Pra trás é mais estiloso. O sol é que discorda.',
      'lupa-fogo': 'Dá pra ver o futuro. Meio alaranjado, mas dá.',
      'lupa-gelo': 'Com essa ninguém sabe se você tá olhando ou dormindo.',
      correntinha: 'Prata! Se ficar verde é porque você tem personalidade.',
      relogio: 'Marca a hora certinha. Chegar nela já é com você.',
      bolsa: 'Cabe celular, chave e um segredo pequeno.',
    },
    falta: [
      'Eu reservo até as seis. Às seis e um eu vendo pra outro.',
      'Tira uma pecinha que a conta entra. Tira a mais feia. Não tem feia. Tira a mais cara.',
    ],
    compra: [
      'Ai, vai arrasar. A sacola é por minha conta!',
      'Perfeito! Essa é de verdade.',
      'Se alguém perguntar onde comprou, fala. Se perguntar quanto, muda de assunto.',
    ],
    sai: [
      'Vai embora assim, sem nada? Tá. Perfeito também.',
      'Volta, viu? Eu guardo na cabeça o que ficou bom. Ficou tudo.',
    ],
  },
  wanderley: {
    oi: () =>
      estilo() < 9
        ? [
            'Bom dia. O provador é aqui fora. Lá dentro o senhor pode encostar em alguma coisa.',
            'Pois não? A entrega é pelos fundos. Ah. É cliente. Entendi.',
            'Interessante o chinelo. Ousado.',
          ]
        : estilo() < 24
          ? ['Boa tarde. Vejo que o senhor… tentou.', 'Pois não. Só olhando, imagino.']
          : ['Senhor! Que prazer. Água? Café? Um elogio?', `Seu ${EU.nome}! Eu sempre soube. Desde hoje.`],
    prova: [
      'Caiu bem. No senhor, eu não esperava.',
      'O tecido conversa com a pele. Baixinho.',
      'Respire pouco. Vestir bem é respirar pouco.',
      'Agora sim. Agora eu abriria a porta.',
    ],
    peca: {
      social: 'Social branca. O senhor já parece alguém que atrasa pagamento com elegância.',
      'polo-garca': 'Vinho. A cor de quem escolhe o vinho pelo preço, mas pelo mais alto.',
      terno: 'Com esse terno o gerente do banco se levanta. E olha que ele não gosta.',
      linho: 'Linho amassa. Linho amassado é elegância. O seu amassado de hoje era outra coisa.',
      alfaiate: 'O vinco é tão reto que dá pra medir parede.',
      sapato: 'Couro legítimo. O senhor pisa e o chão pede licença.',
      'corrente-ouro': 'Discreta. De longe. De muito longe.',
      'relogio-ouro': 'Atrasa dois minutos. Quem usa não corre.',
    },
    falta: ['Nós parcelamos. Em uma vez.', 'O valor é esse mesmo. Eu também levei um susto no meu primeiro dia.'],
    compra: [
      'Excelente escolha. O chinelo eu descarto, ou o senhor tem apego?',
      'Foi um prazer. O próximo já pode entrar pela frente, inclusive o senhor.',
      'Vai na sacola de papel grosso. Metade do preço é a sacola.',
    ],
    sai: ['Volte sempre. Quando puder. Quando puder mesmo.', 'Obrigado pela visita. O vidro a gente limpa.'],
  },
  promocao: {
    oi: () => [
      'Chega mais, chega mais! Era cinquenta, hoje é quarenta e nove e noventa!',
      'Olha a promoção! Eu sou a Promoção. A mercadoria é essa aí.',
      'Pode pegar, pode cheirar, só não pode perguntar de onde veio.',
    ],
    prova: [
      'Original! Original de mim mesmo.',
      'Se desbotar, é tendência. Se encolher, é infantil.',
      'Olha o caimento! Caiu do caminhão desse jeito mesmo.',
      'Ficou tão bom que eu vou ter que cobrar dois real a mais. Brincadeira. Um.',
    ],
    peca: {
      'camiseta-branca': 'Branca básica. Combina com tudo, menos com molho.',
      'camiseta-vila': 'Camiseta da Vila! Eu mesmo desenhei. A Vila não sabe.',
      regata: 'Vem com ar-condicionado: é esse buraco dos lados.',
      'tactel-azul': 'Essa já foi à praia duas vezes. Sabe até o caminho.',
      'tenis-velho': 'Seminovo. O antigo dono só andava pra frente.',
      'bone-uniao': 'Boné oficial! Oficial da minha tia, que costura.',
      touca: 'Touca pra frio. Neve. Aqui na praia. Não perguntei nada e você não me viu.',
    },
    falta: ['Quanto você tem aí? Isso não é dinheiro, é troco.', 'Fiado eu não faço. Meu pai fez uma vez e eu nasci.'],
    compra: [
      'Fechou! Não aceito devolução, reclamação nem nota de cem.',
      'Leva na sacolinha de mercado, que ninguém suspeita.',
      'Garantia até a esquina! Corre.',
    ],
    sai: [
      'Vai olhar o preço dos outros! Os outros sou eu ali na frente.',
      'Volta aqui! Faço por quarenta e nove e oitenta!',
    ],
  },
  regua: {
    oi: () => [
      `Senta aí, ${EU.vulgo}. Só o pezinho? Duas horas no máximo.`,
      'Fala, campeão. Vai de quê? E o jogo, viu? Eu vi. Foi roubado.',
      'Pode sentar. A cadeira gira, mas quem fica tonto é o cliente anterior.',
    ],
    prova: ['Esse fica na régua. Régua sou eu.', 'Fica a sua cara. Aí o problema já não é meu.'],
    peca: {
      cheio: 'Sem corte? Então veio conversar. Conversa eu também cobro.',
      curto: 'Social. Sua mãe chora e o gerente do banco dá bom dia.',
      raspado: 'Máquina um. Rápido, barato e sem volta.',
      disfarcado: 'Disfarçado. Ninguém vai notar a orelha. Que orelha? Esquece.',
      navalhado: 'Na régua, que é meu nome, minha profissão e minha chuteira.',
      americano: 'Americano. Nunca fui, mas o corte já vem com sotaque.',
      risquinho: 'Dois riscos. O terceiro é erro, por isso eu paro no dois.',
      moicano: 'Moicano! Coragem eu corto com gosto.',
      trancas: 'Três horas. Dá tempo de eu contar o jogo inteiro, com acréscimo.',
      careca: 'Na zero. Economiza xampu e a gente vê a hora na sua testa.',
      natural: 'Natural. Deus já passou a tinta.',
      platinado: 'Nevou! Arde um pouquinho. Arde bastante. Arde.',
      loiro: 'Reflexo dourado. De longe é sol, de perto é boleto.',
      vermelho: 'Vermelho! Cuidado que os carros vão parar.',
      azul: 'Azul da União. Se cair de divisão, eu pinto de graça. Já caiu? Então não.',
      estampa: 'Carimbo no loiro. É obra de arte que cresce.',
    },
    falta: ['Falta um pouquinho. Eu corto só de um lado, serve?', 'Fiado eu corto. O fiado, não o cabelo.'],
    corta: [
      'Tchic, tchic, tchic…',
      'Tchic, tchic… e aí o juiz, não, você não vai acreditar…',
      'Zzzzt. Não mexe. Não mexe. Mexeu.',
    ],
    compra: [
      'Ficou na régua! Passa a mão. Passa. Viu?',
      'Pronto. Não toma vento de lado até amanhã.',
      'Se reclamarem, manda vir aqui. Se elogiarem, também.',
    ],
    sai: [
      'Só veio pela conversa, né? Tá certo. É a melhor parte.',
      'Cabelo não espera, hein. Já cresceu desde que você sentou.',
    ],
  },
  neco: {
    oi: () => [
      `Fala, ${EU.vulgo}! Aqui é tudo revisado. Por mim. Semana retrasada.`,
      'Pode olhar. Só não encosta naquela que a porta cai.',
      'Usado é o carro que já provou que anda.',
    ],
    prova: [
      'Esse motor canta. Desafina, mas canta.',
      'Único dono! Um de cada vez.',
      'Esse barulho é charme. Aquele outro é o rolamento.',
      'Vidro elétrico: dá choque, mas sobe.',
    ],
    falta: [
      'Falta dinheiro e sobra vontade. Normal. Volta quando inverter.',
      'Se não dá à vista, dá no carnê. Se não dá no carnê, dá na bicicleta.',
    ],
    carne: [
      'Vinte parcelinhas, uma por dia, que nem remédio. E o gosto é parecido.',
      'Assina aqui, aqui e aqui. Aqui é só pra eu ver se a caneta pega.',
    ],
    compra: [
      'É sua! Se fizer barulho, é normal. Se parar de fazer, me liga.',
      'Parabéns! Troca o óleo, reza e não empresta.',
    ],
    sai: [
      'Tranquilo. O carro também não ia sair daqui sozinho.',
      'Vai lá pensar. Só não pensa muito, que alguém compra. Ou enferruja.',
    ],
    meu: [
      'Hm. Já vi pior. Hoje de manhã. Era o meu.',
      'Isso aí fica pronto quinta. Brincadeira. Fica pronto agora.',
      'Você dirige com raiva ou é a rua mesmo?',
    ],
    bike: 'Era do seu pai, essa. Nem se você quiser vender eu compro.',
    feito: ['Pronto! Era quinta, mas eu caprichei.', 'Tá nova. Quase. Tá quase nova.', 'Se cair de novo, cai devagar.'],
    vendeu: [
      'Pago sessenta por cento. Os outros quarenta são saudade.',
      'Vou cuidar bem dela. Vou vender ela amanhã, mas cuidar bem hoje.',
    ],
  },
  juarez: {
    oi: () =>
      estilo() < 12
        ? ['Boa tarde! Pode olhar à vontade. Com os olhos.', 'Está perdido, meu jovem? O ponto de ônibus é ali.']
        : [
            'Doutor! Eu estava guardando esse aqui pro senhor. Eu guardo pra todos, mas o senhor veio.',
            'Seja bem-vindo! Um cafezinho? Uma dívida?',
          ],
    prova: [
      'Sente o cheiro de carro novo. Sentiu? Já valorizou.',
      'Esse o senhor não estaciona. O senhor expõe.',
      'Só teve um dono: a vontade dos outros.',
      'Zero a cem antes do senhor falar “financiamento”.',
    ],
    falta: ['O banco pediu um minutinho pra parar de rir.', 'Está quase! Quase é uma palavra bonita.'],
    carne: [
      'A gente financia até sonho. Sonho com vinte por cento de entrada.',
      'São só vinte parcelas, doutor. Uma por dia. Passa voando. O dinheiro, principalmente.',
    ],
    compra: [
      'Parabéns, doutor! Chaveiro, cafezinho e a sensação de que dava pra ter sido mais barato.',
      'É do senhor! Cuidado com lombada, vizinho e cunhado.',
    ],
    sai: [
      'Volte sempre, doutor! O vidro é blindado, pode encostar o nariz.',
      'Leva um folheto. O folheto é grátis. É a única coisa.',
    ],
  },
};
