"""O guarda-roupa da gente de estúdio: de que boneco sai cada peça e o que precisa sair dela.
Números de pedaço e retângulos vêm de olhar a folha de origem (estudio.py mascara mostra os números).
manga, perna, tronco, pe: o que é pele · pula: pedaço que não entra · acerta: pedaço que o osso classificou errado
pano: pedaço claro que parece pele e não é · segunda: camiseta por baixo (cor própria) · propria: gravata, cinto, colete
nua: pedaço que é todo pele · clareia: sombra pintada de cabelo · cabelo: a nuca vem coberta de cabelo
so: usa apenas estes pedaços · minimo: larga pedaço com menos vértices que isto (rebite, furo de cinto)
pernas: a perna de fora e o pé vêm de outro boneco, com chinelo ou com o sapato dele · limpa: estampa, marca, bandeira e pulseira pintada, que saem da folha · dentro: camisa por dentro da calça"""

# bonecos usados para achar a cintura do meio de cada sexo (0 homem, 1 mulher)
MEDE = {
    0: 'male-adult-01 male-adult-04 male-adult-08 male-adult-10 male-adult-11 male-adult-12 male-adult-16 male-adult-17 '
    'male-adult-20 business-male-06 sports-male-04 police-male-01 construction-male-02 delivery-male-01'.split(),
    1: 'female-adult-01 female-adult-02 female-adult-03 female-adult-08 female-adult-12 female-adult-15 female-adult-17 '
    'female-party-01 female-party-02 business-female-04 medical-female-01 sports-female-02'.split(),
}

CIMA = {
    # ---- homem
    'h-camiseta': dict(
        nome='male-adult-16',
        pula=(37, 38, 39, 40, 41),
        limpa=((0.425, 0.525, 0.575, 0.74), (0.755, 0.812, 0.995, 0.848), (0.486, 0.418, 0.514, 0.444)),
    ),
    'h-polo': dict(nome='male-adult-01'),
    'h-camisa': dict(nome='male-adult-11', acerta={1: 0, 18: 0}),
    'h-dobrada': dict(nome='male-adult-08', manga='longa', segunda=(9,)),
    'h-agasalho': dict(nome='male-adult-10', manga='longa', pano=(1, 5), segunda=(4,)),
    'h-aberto': dict(nome='male-adult-04', manga='longa', segunda=(10, 11), limpa=((0.478, 0.49, 0.53, 0.57),)),
    'h-vento': dict(nome='male-adult-17', manga='longa', limpa=((0.505, 0.495, 0.57, 0.525),)),
    'h-canguru': dict(nome='male-adult-20', manga='longa'),
    'h-jeans': dict(nome='male-adult-12', manga='longa', segunda=(7, 8)),
    'h-social': dict(nome='business-male-06', manga='longa', dentro=True),
    'h-regata': dict(nome='sports-male-04'),
    'h-time': dict(
        nome='sports-male-02',
        limpa=(
            (0.42, 0.2, 0.56, 0.425),
            (0.435, 0.558, 0.5, 0.588, 0.13),
            (0.51, 0.55, 0.56, 0.605, 0.13),
            (0.42, 0.595, 0.58, 0.68, 0.085),
            (0.277, 0.42, 0.297, 0.47),
        ),
    ),
    'h-nu': dict(nome='sports-male-01', tronco='nu'),
    'h-terno': dict(
        nome='business-male-01',
        manga='longa',
        pano=(29, 31, 32, 34, 35, 36, 37, 38, 41, 44),
        segunda=(29, 31, 32, 34, 35, 36, 37, 38, 41, 44),
        propria=(39, 40),
    ),
    'h-farda': dict(
        nome='police-male-01',
        manga='longa',
        acerta={5: 0, 7: 0},
        limpa=((0.112, 0.5, 0.18, 0.548), (0.815, 0.495, 0.885, 0.56)),
    ),
    'h-tatica': dict(
        nome='police-male-04',
        limpa=(
            (0.555, 0.56, 0.605, 0.615),
            (0.383, 0.5, 0.458, 0.532),
            (0.125, 0.456, 0.168, 0.48),
            (0.835, 0.452, 0.882, 0.476),
        ),
    ),
    'h-gari': dict(nome='construction-male-07', manga='longa', propria=(0, 1, 2, 3)),
    'h-obra': dict(nome='construction-male-02', manga='longa', pano=(31, 32, 33, 34), segunda=(31, 32, 33, 34)),
    'h-xadrez': dict(nome='delivery-male-01', manga='longa', acerta={19: 0, 21: 0}, segunda=(17,), dentro=True),
    'h-henley': dict(nome='male-adult-06', manga='longa'),
    'h-colete': dict(nome='business-male-04', manga='longa', dentro=True, segunda=(2, 7, 11, 12, 14)),
    # ---- mulher
    'm-camiseta': dict(
        nome='female-adult-08',
        cabelo=True,
        pula=(21, 22, 23, 24),
        limpa=((0.435, 0.48, 0.555, 0.62), (0.928, 0.31, 0.962, 0.485)),
        clareia=((0.41, 0.265, 0.59, 0.43),),
    ),
    'm-regata': dict(nome='female-party-01', segunda=(8, 9, 10, 11, 18, 19, 20), limpa=((0.56, 0.735, 0.61, 0.762),)),
    'm-estampada': dict(nome='female-party-02', limpa=((0.268, 0.3, 0.31, 0.335),)),
    'm-camisa': dict(nome='female-adult-01', acerta={25: 0, 26: 0}),
    'm-alcinha': dict(
        nome='female-adult-03',
        cabelo=True,
        acerta={20: 0, 23: 0, 26: 0},
        pula=(51, 52, 53, 54, 55, 56, 60, 61),
        limpa=((0.25, 0.36, 0.33, 0.45), (0.04, 0.31, 0.08, 0.485)),
    ),
    'm-babylook': dict(
        nome='female-adult-17',
        pula=(28, 29, 30, 31),
        limpa=((0.525, 0.555, 0.56, 0.585), (0.58, 0.76, 0.615, 0.785), (0.938, 0.31, 0.965, 0.485)),
    ),
    'm-sueter': dict(nome='female-adult-02', manga='longa'),
    'm-social': dict(nome='female-adult-15', cabelo=True, manga='longa', clareia=((0.385, 0.25, 0.62, 0.41),)),
    'm-blazer': dict(
        nome='business-female-01',
        manga='longa',
        pano=(7, 22, 23, 24, 25, 26, 29, 100, 101),
        segunda=(7, 22, 23, 24, 25, 26, 29, 100, 101),
    ),
    'm-moletom': dict(nome='female-adult-12', manga='longa', pano=(0, 1), segunda=(7,), limpa=((0.522, 0.562, 0.61, 0.64),)),
    'm-academia': dict(nome='sports-female-02', clareia=((0.42, 0.17, 0.58, 0.3),), pula=(52, 53, 54, 55)),
    'm-branco': dict(nome='medical-female-01'),
    'm-vestido': dict(nome='female-adult-11', inteira=True, manga='longa', pula=(2, 3, 4, 13, *range(38, 237))),
    'm-avental': dict(nome='chef-female-01', inteira='sapato', manga='longa'),
}

# a perna de fora das mulheres, sempre a mesma: assim short, vestido e chinelo combinam
PERNAS_M = dict(nome='sports-female-01', so=(12, 13, 14, 25, 26, 27), nua=(12, 13, 14, 25, 26, 27), chinelo=True)

BAIXO = {
    # ---- homem
    'h-jeans': dict(nome='male-adult-16'),
    'h-jeansescuro': dict(nome='male-adult-12'),
    'h-cargo': dict(nome='male-adult-04'),
    'h-agasalho': dict(nome='male-adult-10'),
    'h-social': dict(nome='business-male-06', alto=True),
    'h-bermuda': dict(nome='male-adult-01', perna='bermuda'),
    'h-chinelo': dict(
        nome='male-adult-01',
        so=(0, 1),
        pernas=dict(nome='sports-male-01', nua=(2, 3, 4, 6, 7, 8), corta=0.62, chinelo=True),
    ),
    'h-esporte': dict(nome='sports-male-04', perna='bermuda'),
    'h-calcao': dict(
        nome='sports-male-02',
        nua=(10, 13),
        limpa=((0.145, 0.138, 0.2, 0.194), (0.8, 0.178, 0.86, 0.198)),
    ),
    'h-farda': dict(nome='police-male-01', alto=True),
    'h-tatica': dict(nome='police-male-04', alto=True),
    'h-obra': dict(nome='construction-male-02', alto=True, limpa=((0.84, 0.13, 0.862, 0.162),)),
    'h-botina': dict(nome='delivery-male-01', alto=True),
    # ---- mulher
    'm-jeans': dict(nome='female-adult-08'),
    'm-jeansclaro': dict(nome='female-adult-17', pe='misto'),
    'm-short': dict(nome='female-party-01', so=(21, 22, 23, 24), pernas=dict(PERNAS_M, corta=0.86, barra=0.798)),
    'm-pernas': dict(pernas=dict(PERNAS_M, corta=0.74)),
    'm-minissaia': dict(nome='female-party-02', perna='bermuda', pe='misto'),
    'm-saiajeans': dict(nome='female-adult-02', perna='bermuda', pe='misto'),
    'm-saialapis': dict(
        nome='female-adult-15',
        so=(23, 24, 25, 26, 27, 28, 29, 30),
        pernas=dict(nome='female-adult-02', so=(22, 23, *range(24, 47)), nua=(22, 23), pe='misto', corta=0.66),
    ),
    'm-preta': dict(nome='female-adult-03', acerta={20: 0, 23: 0, 26: 0}, pe='misto'),
    'm-social': dict(nome='business-female-04', alto=True),
    'm-bermuda': dict(nome='female-adult-12', perna='bermuda'),
    'm-branca': dict(nome='medical-female-01'),
    'm-legging': dict(nome='sports-female-02'),
}

# Cabeça: base dá o crânio, a orelha e o cabelo; olhos, nariz, boca e queixo vêm de outras pessoas do acervo.
# Nenhuma cabeça do jogo sai com o rosto de uma pessoa só. barba: o queixo traz a barba junto, sem clarear.
# iris: castanho, escuro, mel, verde ou azul · idade: quanta ruga entra · franja: cabelo na testa vai até a sobrancelha
# preso: cabelo curto ou amarrado, a nuca é pele · claro: cabelo que vai ser grisalho ou loiro, com menos contraste
# pula e tirafio: pedaço da malha e do fio solto que não entram (presilha, brinco)
CABECA = {
    # ---- homem
    'zeca': dict(base='business-male-05', olhos='male-adult-20', nariz='business-male-06', boca='sports-male-01', iris='mel', preso=True),
    'ruan': dict(base='sports-male-03', olhos='business-male-05', nariz='male-adult-12', boca='business-male-05', iris='escuro'),
    'neco': dict(base='male-adult-12', olhos='male-adult-04', nariz='business-male-05', boca='medical-male-03', idade=0.6, preso=True),
    'tiao': dict(base='male-adult-14', olhos='business-male-07', nariz='business-male-07', boca='medical-male-03', queixo='business-male-07', preso=True),
    'bira': dict(base='male-adult-12', olhos='male-adult-18', nariz='male-adult-04', boca='male-adult-17', queixo='male-adult-17', idade=1.2, iris='escuro', preso=True, claro=0.6),
    'lobo': dict(base='business-male-03', olhos='male-adult-05', nariz='police-male-04', boca='pilot-male-02', queixo='pilot-male-02', barba=True, idade=0.7, preso=True, claro=0.6),
    'jonas': dict(base='male-adult-02', olhos='male-adult-03', nariz='male-adult-14', boca='male-adult-05', queixo='male-adult-05', barba=True, idade=1.0, claro=0.6),
    'regua': dict(base='male-adult-08', olhos='male-adult-17', nariz='male-adult-10', boca='male-adult-15', queixo='male-adult-15', barba=True, iris='escuro', preso=True),
    'wanderley': dict(base='business-male-06', olhos='business-male-02', nariz='business-male-01', boca='male-adult-11', preso=True),
    'juarez': dict(base='male-adult-03', olhos='sports-male-04', nariz='male-adult-13', boca='medical-male-03', queixo='male-adult-14', iris='mel', preso=True, claro=0.6),
    'promocao': dict(base='male-adult-06', olhos='male-adult-04', nariz='male-adult-17', boca='male-adult-17', queixo='male-adult-17', barba=True),
    'divino': dict(base='male-adult-13', olhos='male-adult-05', nariz='business-male-07', boca='pilot-male-02', idade=0.8, iris='verde', preso=True),
    'montanha': dict(base='business-male-04', olhos='police-male-07', nariz='male-adult-21', boca='delivery-male-01', queixo='delivery-male-01', barba=True, careca=True, iris='escuro'),
    'juca': dict(base='male-adult-10', olhos='male-adult-06', nariz='business-male-03', boca='male-adult-08'),
    'pacoca': dict(base='male-adult-04', olhos='sports-male-03', nariz='male-adult-10', boca='business-male-05', iris='escuro'),
    'gilmar': dict(base='male-adult-20', olhos='medical-male-03', nariz='male-adult-14', boca='business-male-07', idade=0.5, preso=True),
    'evaristo': dict(base='male-adult-05', olhos='male-adult-03', nariz='business-male-01', boca='male-adult-05', iris='verde', preso=True, claro=0.6),
    'tobias': dict(base='male-adult-11', olhos='police-male-06', nariz='sports-male-02', boca='male-adult-01', iris='verde', preso=True),
    'heitor': dict(base='business-male-01', olhos='business-male-06', nariz='male-adult-03', boca='male-adult-20', idade=1.0, iris='azul', claro=0.6),
    'guarda': dict(base='male-adult-07', olhos='male-adult-08', nariz='sports-male-02', boca='police-male-04', preso=True),
    'praiano': dict(base='male-adult-16', olhos='male-adult-07', nariz='sports-male-01', boca='sports-male-04', queixo='sports-male-01', barba=True, iris='mel', preso=True),
    # ---- mulher
    'mae': dict(base='pilot-female-01', olhos='female-adult-02', nariz='female-adult-11', boca='female-adult-14', idade=0.8, preso=True),
    'cida': dict(base='female-adult-09', olhos='business-female-02', nariz='female-adult-07', boca='female-adult-02', queixo='business-female-02', idade=1.0, preso=True),
    'lurdes': dict(base='sports-female-01', olhos='business-female-02', nariz='female-adult-02', boca='business-female-02', queixo='female-adult-02', idade=2.0, preso=True, claro=0.6),
    'luana': dict(base='female-adult-08', olhos='female-adult-15', nariz='female-party-02', boca='female-adult-12', queixo='female-party-02', iris='mel'),
    'pastora': dict(base='business-female-04', olhos='business-female-01', nariz='female-adult-11', boca='female-adult-07', idade=0.6, preso=True),
    'safira': dict(base='female-adult-03', olhos='business-female-04', nariz='female-adult-08', boca='female-adult-05', franja=True),
    'dalva': dict(base='business-female-01', olhos='female-party-02', nariz='female-adult-11', boca='female-adult-11', idade=0.5, iris='escuro'),
    'kelly': dict(base='female-adult-02', olhos='female-party-01', nariz='female-adult-12', boca='business-female-03', preso=True),
    'keila': dict(base='female-adult-17', olhos='female-adult-01', nariz='sports-female-02', boca='female-adult-04', iris='verde', preso=True),
    'tati': dict(base='female-adult-12', olhos='female-adult-05', nariz='female-adult-13', boca='female-adult-15', franja=True, preso=True),
    'cassia': dict(base='female-party-02', olhos='female-adult-07', nariz='female-adult-09', boca='business-female-01'),
    'neuza': dict(base='female-adult-07', olhos='female-adult-02', nariz='business-female-02', boca='business-female-03', idade=1.1, preso=True),
    'dulce': dict(base='female-adult-13', olhos='female-adult-04', nariz='female-adult-09', boca='business-female-02', idade=1.4, iris='azul', preso=True, claro=0.6),
    'violeta': dict(base='female-adult-14', olhos='business-female-02', nariz='female-adult-05', boca='female-adult-02', queixo='business-female-02', idade=1.8, claro=0.6),
    'marlucia': dict(base='female-adult-05', olhos='female-adult-11', nariz='female-party-02', boca='female-adult-09'),
    'dandara': dict(base='female-adult-11', olhos='business-female-01', nariz='female-party-02', boca='business-female-01', iris='escuro', preso=True),
    'jade': dict(base='female-adult-15', olhos='female-adult-17', nariz='female-adult-03', boca='female-adult-01', iris='verde', claro=0.6),
    'agata': dict(base='female-adult-08', olhos='female-adult-07', nariz='female-adult-15', boca='sports-female-02', iris='escuro'),
    'lorena': dict(base='female-party-01', olhos='female-adult-08', nariz='female-adult-14', boca='female-adult-17'),
    'yasmin': dict(base='female-adult-01', olhos='female-party-02', nariz='business-female-04', boca='female-adult-08', iris='mel', preso=True),
}
