# O que eu pesquisei para o jogo, e onde li

Serve para o jogo falar do Brasil sem inventar regra. Onde está escrito "resumo da busca", eu li só o resumo do buscador, não a página inteira: vale conferir antes de usar fora do jogo. O jogo simplifica tudo isto e não é orientação médica nem jurídica.

## Rosto de gente conhecida e marca de verdade

- **O personagem é inspirado no estilo do TrapLaudo, não é ele.** Usar a imagem de alguém para ganhar dinheiro sem autorização dá indenização mesmo sem provar prejuízo: [Súmula 403 do STJ](https://arquivocidadao.stj.jus.br/index.php/sumula-403), [Conjur](https://www.conjur.com.br/2009-out-29/imagem-publicada-autorizacao-indenizacao-sumula-stj//?print=1). O GTA contrata: a voz do CJ é do rapper [Young Maylay](https://en.wikipedia.org/wiki/Young_Maylay). Para ter o rosto dele de verdade, precisa de autorização dele.
- **Refrigerante, celular, moto, roupa: tudo com nome inventado.** Não achei outra "Sabiá Cola", "Guaraná Guará" nem "uaiFone", mas não achar na busca não é prova; o INPI não foi consultado. Paródia que lembra a marca pelo som é tranquila num protótipo seu e arriscada se o jogo for vendido.
- **Moto Ligeira 160:** o modelo que você mandou é de rafaazx1000, licença CC BY 4.0 segundo o próprio arquivo; por isso o crédito aparece no jogo e não pode sair.

## Material pronto que entrou no jogo

- **Pode usar textura do GTA 5?** Não: é da Rockstar. E o jogo dela ocupa dezenas de gigabytes, contra os 16 MB que esta página aguenta. O caminho é foto de domínio público, tratada para caber no celular.
- **Fotos de chão, parede e nuvem:** [Poly Haven](https://polyhaven.com), CC0. Panoramas usados: abandoned_waterworks, abandoned_workshop, brick_factory_01, chapmans_drive, construction_yard, derelict_highway_noon, derelict_underpass, kloofendal_48d_partly_cloudy, lush_dirt_path, noon_grass, old_depot, red_wall, rooftop_day, spiaggia_di_mondello, stone_alley_03, vignaioli. Texturas: rock_05, sandstone_cracks, mossy_rock, brown_planks_04, bark_brown_02. Só entrou pedaço de chão, parede e céu: nenhuma pessoa, placa, pichação ou ponto turístico. As receitas estão em `ferramentas/cenario/`.
- **Folhas das plantas:** modelos do Sketchfab com licença CC BY, baixados do acervo [Objaverse](https://huggingface.co/datasets/allenai/objaverse), que guarda a licença de cada um. Autores e links no [README](../README.md); o crédito é obrigatório.
- **O que eu recusei:** modelo com licença que obriga a abrir o jogo (CC BY-SA) ou proíbe vender (NC); com marca de verdade à mostra; e dois que pareciam tirados de dentro de jogo comprado (nome das peças no padrão da produtora).
- **Povo da vila (corpo, rosto, roupa):** biblioteca [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), licença MIT, baixada da versão em [GLB no Hugging Face](https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb). Os rostos do jogo são mistura de vários, para ninguém ser cópia de ninguém; avatar de criança não foi usado. O texto da licença anda junto (`assets/gente/LICENCA-ROCKETBOX.txt` e nos créditos). A biblioteca pede para citar Gonzalez-Franco e outros, 2020 ([artigo](https://doi.org/10.3389/frvir.2020.561558)).
- **Movimento gravado de gente de verdade, para a próxima parte:** [Rocketbox, 326 movimentos](https://huggingface.co/datasets/codepawl/rocketbox-motions-glb) (MIT) e [100STYLE](https://www.ianxmason.com/100style/) (CC BY 4.0, 100 jeitos de andar).
- **Desenhar muita fatia num comando só** (`WEBGL_multi_draw`) existe no Chrome e no Safari do iPhone desde o 15, e não no Firefox: [Can I use](https://caniuse.com/wf-webgl-multi-draw), [MDN](https://developer.mozilla.org/docs/Web/API/WEBGL_multi_draw). Sem ele, o jogo manda uma por uma.
- **Capacete e mochila prontos** foram testados e tirados a seu pedido. Só voltam com uma foto do que você quer.

## Figurino da série Rauls (só o jeito de vestir; marca e desenho são inventados)

- Homem: calça skinny com camiseta justa cheia de letra de grife, correntes, anéis, óculos esportivo; a grife é o troféu ([Netflix Tudum](https://www.netflix.com/tudum/pt-br/destaques/moda-e-desejo-de-ascensao-em-rauls), [Steal the Look](https://stealthelook.com.br/os-codigos-de-estilo-de-rauls-o-que-o-figurino-da-serie-revela-sobre-a-moda-periferica/), [Portal RND](https://portalrnd.com.br/rauls-moda-estilo-dos-rauls/)).
- Mulher: vestido justo, salto, cropped, jaqueta curta, cabelo longo e liso, unha de gel (as mesmas fontes).
- As páginas não abriram daqui; o que está escrito veio do resumo da busca, não da leitura do texto inteiro.
- No jogo: Capivara e Patrão no lugar das grifes. Ninguém é tratado como bandido por causa da roupa.

## Quadros por segundo no celular

Resumo da busca, não li as páginas inteiras.

- **Modo Pouca Energia do iPhone segura página da internet em 30 quadros por segundo**, mesmo com o celular folgado: [WebKit, defeito 168837](https://bugs.webkit.org/show_bug.cgi?id=168837).
- **Página dentro de outra página (é o caso deste jogo) também fica em 30 até o primeiro toque:** [Popmotion](https://popmotion.io/blog/20180104-when-ios-throttles-requestanimationframe/). O jogo media a tela na capa, antes do toque, e podia ficar preso nesse 30. Consertado.
- **Celular quente:** o Safari tem freio por calor, mas não achei confirmação de para quantos quadros ele baixa.

## Trânsito

- **Furar o vermelho:** gravíssima, R$ 293,47 e 7 pontos. [AutoPapo](https://autopapo.com.br/noticia/multa-sinal-vermelho-valor-pontos-cnh/), [CTB, art. 208](https://www.ctbdigital.com.br/artigo/art208).
- **Semáforo piscando de madrugada** existe em várias cidades: [Gazeta do Povo](https://www.gazetadopovo.com.br/curitiba/255-semaforos-de-curitiba-ficam-em-alerta-na-madrugada-saiba-quais-e-confira-dicas-de-seguranca-9t24xseofu3m6cav80uiuw5w9).
- **Lei seca:** R$ 2.934,70 e 12 meses sem dirigir, e recusar o bafômetro dá no mesmo. [Correio Braziliense](https://www.correiobraziliense.com.br/aqui/2026/04/24/fui-pego-na-lei-seca-qual-o-valor-da-multa-e-como-posso-recorrer/), [Garagem 360](https://garagem360.com.br/lei-seca-adota-novos-codigos-em-outubro/).
- **Carteira mudou em dezembro de 2025:** autoescola deixou de ser obrigatória, as provas continuam e o mínimo de aula prática caiu de 20 para 2 horas. [Olhar Digital](https://olhardigital.com.br/2025/12/09/carros-e-tecnologia/cnh-novas-regras-comecam-a-valer-nesta-terca-feira-9/), [Band](https://www.band.com.br/noticias/contran-aprova-novas-regras-e-acaba-com-aulas-obrigatorias-em-autoescolas-para-a-cnh-202512011259). Não confirmei se mudou de novo em 2026. No jogo você vai poder escolher: autoescola ou direto na prova.

## Polícia

- **Enquadro:** o STJ decidiu que revista só por "atitude suspeita", sem motivo concreto, é ilegal (RHC 158580/BA). [Migalhas, decisão em PDF](https://www.migalhas.com.br/arquivos/2022/4/5C7C592486F9E5_rhc-158580.pdf), [Jus.com.br](https://jus.com.br/artigos/106195/novos-contornos-da-busca-pessoal-a-partir-da-recente-jurisprudencia-do-stj). Resumo da busca. No jogo, perguntar o motivo vai ser uma opção de verdade, e cor de pele não entra na conta.
- **Porte de arma:** idade mínima de 25 anos. [gov.br](https://www.gov.br/pt-br/servicos/obter-porte-de-arma-de-fogo). O Ícaro tem 22: a parte legal só abre depois de passar um tempo na história.

## Saúde, cabeça e bebida

- **SUS e UPA 24h são de graça:** [Ministério da Saúde, SUS](https://www.gov.br/saude/pt-br/sus), [UPA](https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/u/upa). No jogo o público é de graça e custa o dia; o particular é rápido e cobra.
- **Tristeza não é depressão:** tristeza tem motivo e passa; depressão dura semanas e tira a vontade. [Ministério da Saúde](https://gov.br/saude/depressao), [Tua Saúde](https://www.tuasaude.com/news/2026/07/13/saber-a-diferenca-entre-tristeza-e-depressao-muda-a-forma-de-buscar-ajuda/).
- **Antidepressivo demora semanas para fazer efeito**, precisa de receita, não combina com álcool e não se larga de repente. [Araujo, citando o NIMH](https://araujo.com.br/blog/antidepressivos-como-funcionam/), [MSD Manuals](https://www.msdmanuals.com/pt/profissional/multimedia/table/antidepressivos), [RCPsych em português](https://www.rcpsych.ac.uk/mental-health/translations/portuguese/antidepressants). Por isso no jogo o remédio não vai ser cura na hora.
- **Crise de ansiedade:** respirar devagar ajuda; dor no peito ou desmaio é SAMU 192. [Tua Saúde](https://www.tuasaude.com/news/2026/09/02/crise-de-ansiedade-com-coracao-acelerado-como-respirar-sem-ignorar-sintomas-diferentes/).
- **CVV 188:** de graça, 24 horas, para quem está mal. [CONASS](https://www.conass.org.br/prevencao-ao-suicidio-conta-com-ligacao-gratuita-em-todo-pais/).
- **CAPS AD** atende vício de graça: [Ministério da Saúde, CAPS](https://www.gov.br/saude/pt-br/caps).
- **"Dar PT"** vem de "perda total": [Auditório Ibirapuera](https://www.auditorioibirapuera.com.br/qual-e-o-significado-de-dar-pt/). Apagão de memória por bebida: [NIAAA, em português](https://pubs.niaaa.nih.gov/sites/default/files/publications/Blackouts_Portuguese.pdf). Pessoa desacordada: SAMU 192, deitar de lado, não deixar sozinha.
- **Energético com álcool esconde a bebedeira:** a pessoa se sente sóbria e bebe mais. [UAI](https://www.uai.com.br/app/noticia/saude/2017/03/29/noticias-saude,204198/amp.html), [Rede D'Or](https://www.rededorsaoluiz.com.br/noticias/artigo/energetico-e-alcool-podem-causar-fibrilacao-atrial-coma-alcoolico-e-outras-consequencias-graves). No jogo o copão vai esconder a barra de bêbado.

## Capitólio-MG, inspiração da Represa do Tucano

Resumo da busca, não li as páginas inteiras.

- Paredão de quartzito com mais de 20 metros, água verde: [Correio Braziliense](https://www.correiobraziliense.com.br/cbradar/criado-por-uma-hidreletrica-em-1963-esse-paraiso-com-nome-romano-atrai-viajantes-com-paredoes-de-20-metros-e-aguas-cristalinas-em-minas-gerais/).
- Passeio de lancha com parada em cachoeira, cânion e bar flutuante; tem cachoeira com ingresso à parte: [Melhores Destinos](https://guia.melhoresdestinos.com.br/passeios-em-capitolio-243-3207-p.html), [Viagens e Caminhos](https://www.viagensecaminhos.com/2023/02/o-que-fazer-em-capitolio.html).
- Bar flutuante com lancha parada em volta: [UAI](https://www.uai.com.br/cidades/2026/04/25/a-cidade-que-vira-praia-em-minas-gerais-1-440-km2-de-espelho-dagua-e-canions-de-20-metros/).
- Som alto é proibido nos cânions: [Acessa](https://www.acessa.com/noticias/2023/01/amp/121125-capitolio-troca-balada-por-contemplacao-em-canions-de-furnas.html).

## Jet, barco e preço na placa

Resumo da busca, não li as páginas inteiras.

- **Jet só com carteira** (Motonauta ou Arrais) ou com a habilitação especial de aluguel: [Marinha](https://www.marinha.mil.br/cftp/informacoes-motoaquatica), [Portaria 96/2023](https://legismap.com.br/phocadownload/anexos/Anexo_DPC_DGN_MB_96-2023.pdf). No jogo a Keila dá o colete, a aulinha e a carteirinha de aluguel.
- **Preço:** em Búzios, R$ 400 por 30 minutos: [Garagem 360](https://garagem360.com.br/?p=227560). Não achei o de Capitólio; os R$ 90 por 3 minutos do jogo são chute meu.
- **Preço na placa vale:** o cliente pode exigir o que está anunciado (CDC, artigos 30 e 35); erro grosseiro é julgado caso a caso: [TJDFT](https://www.tjdft.jus.br/institucional/imprensa/campanhas-e-produtos/direito-facil/edicao-semanal/consumidor-pode-exigir-que-oferta-seja-cumprida). É a discussão que dá para ter com a Tati da Pulseira.

## Referência de sensação de jogo

- **Projeto Grau 2:** as páginas não abriram daqui; li só o resumo da busca: grau controlado no acelerador, RL no freio da frente, borrachão, tombo se segurar o botão demais. [App Store](https://apps.apple.com/br/app/projeto-grau-2/id6816267506), [Game Over Drive](https://gameoverdrive.com.br/projeto-grau-2-como-baixar-jogar-desbloquear-motos/).
- **GTA 5:** guias de quem mexe na direção dos carros falam de aderência, divisão de tração e trava do volante; nenhum mede a "sensação". [Handling-Tools](https://eddlm.github.io/Handling-Tools/guide), [Grand Theft Wiki](https://www.grandtheftwiki.com/Handling).

Nada foi copiado de nenhum jogo: código, modelos, textos e animações são feitos aqui.

## A lei da história principal

O que segura a trama de [HISTORIA.md](HISTORIA.md), conferido em 29/12/2026. No jogo ninguém cita artigo, só "é lei".

- Quem mora de favor não ganha direito ao lugar pelo tempo: "não induzem posse os atos de mera permissão ou tolerância"
  (Código Civil, art. 1.208). É por isso que o Heitor precisa de um papel dizendo que a vila mora de favor.
  Fontes: [IRIB](https://www.irib.org.br/usucapiao-extraordinaria-comodato-verbal-entre-parentes-mera-tolerancia-ou-permissao-animus-domini-ausencia-aquisicao-da-propriedade-impossibilidade/),
  [Migalhas](https://www.migalhas.com.br/depeso/333847/a-possibilidade-de-usucapiao-no-comodato).
- "Ébrio habitual" é relativamente incapaz (art. 4º, II), e o que ele assina sozinho pode ser anulado (art. 171, I).
  Fonte: [GEN Jurídico](https://blog.grupogen.com.br/juridico/2017/03/21/decodificando-o-codigo-civil-11-o-regime-de-incapacidades-do-codigo-civil-brasileiro-parte-2/).
- O prazo é de quatro anos, contado de quando a incapacidade termina (art. 178, III).
  Fonte: [texto do artigo](https://juridico.ai/leis/codigo-civil/art-178/).
- **Simplificado de propósito:** "tem que ser notório" não está no texto da lei, e não achei fonte que trate exatamente desse
  caso. Contar o prazo a partir da morte e resolver tudo numa manhã também é licença da história.
- CAPS AD atende de graça e sem encaminhamento, inclusive a família.
  Fontes: [Ministério da Saúde](https://www.gov.br/saude/pt-br/caps), [UFRGS](https://www.ufrgs.br/das/adicao-a-alcool-e-ou-outras-drogas/).
