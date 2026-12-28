"""Os rostos da vila: forma (MakeHuman, CC0) e o que muda em cada um. Ninguém aqui é uma pessoa real."""
def idade(anos): return .5 + (anos - 25) / 130 if anos >= 25 else .5 - (25 - anos) / 50
P, B, I = 'pardo', 'branco', 'indio'
def g(sexo, anos, afr, asi, cau, musculo=.5, peso=.5, **x): return dict(sexo=sexo, idade=idade(anos), anos=anos, etnia=(afr, asi, cau), musculo=musculo, peso=peso, altura=.52, proporcao=x.pop('proporcao', .7), extras=x.pop('forma', {}), cara=x)

GENTE = {
    # ---- quem tem nome
    'caique': g('male', 25, .22, .14, .64, .62, .28, forma={'head/head-scale-horiz-decr': .37, 'head/head-oval': .3, 'head/head-fat-decr': .6, 'cheek/*-cheek-bones-incr': .42, 'cheek/*-cheek-inner-decr': .42, 'chin/chin-height-decr': .45, 'chin/chin-bones-incr': .18, 'chin/chin-prominent-incr': .15, 'eyes/*-eye-scale-incr': .36, 'eyes/*-eye-corner2-up': .18,
                                                            'eyebrows/eyebrows-trans-down': .7, 'nose/nose-width2-decr': .3, 'nose/nose-width3-decr': .2, 'nose/nose-point-width-decr': .3, 'mouth/mouth-lowerlip-volume-incr': .5, 'mouth/mouth-upperlip-volume-incr': .45, 'mouth/mouth-scale-horiz-decr': .3, 'forehead/forehead-scale-vert-decr': .5, 'neck/neck-scale-horiz-decr': .25}, proporcao=1.,
                sobr=9, risco=1, olho='#3a2414', batom=(.40, .20, .18), forca=.42),  # estilo de trap: rosto fino, maxilar marcado; a cara é inventada
    'zeca': g('male', 24, .22, .12, .66, .45, .46, forma={'head/head-round': .35, 'nose/nose-point-up': .3, 'cheek/*-cheek-volume-incr': .25, 'mouth/mouth-angles-up': .5, 'ears/*-ear-wing-incr': .35}, sobr=2, olho='#5a3d1e', barba='rala', sorriso=.5),
    'neco': g('male', 46, .86, .04, .10, .7, .58, forma={'head/head-square': .4, 'nose/nose-width2-incr': .35, 'chin/chin-width-incr': .3}, sobr=1, bigode='cheio', barba='curta', olho='#20130c'),
    'tiao': g('male', 61, .35, .15, .5, .4, .86, forma={'head/head-round': .5, 'neck/neck-double-incr': .6, 'nose/nose-point-width-incr': .4, 'cheek/*-cheek-volume-incr': .5}, sobr=6, bigode='grosso', grisalho=.65, olho='#33200f'),
    'lobo': g('male', 50, .2, .08, .72, .6, .6, forma={'head/head-rectangular': .45, 'nose/nose-hump-incr': .4, 'chin/chin-prominent-incr': .3, 'eyes/*-eye-height2-decr': .3, 'forehead/forehead-temple-incr': .2}, sobr=8, barba='cavanhaque', grisalho=.35, olho='#3a3a34', sorriso=-.3),
    'jonas': g('male', 66, .6, .15, .25, .35, .3, forma={'cheek/*-cheek-volume-decr': .6, 'cheek/*-cheek-bones-incr': .4, 'nose/nose-point-down': .3}, sobr=9, barba='cheia', grisalho=.85, olho='#2a190f', sujo=1),
    'bira': g('male', 63, .93, .02, .05, .45, .55, forma={'head/head-oval': .3, 'nose/nose-width2-incr': .3, 'mouth/mouth-angles-up': .5, 'mouth/mouth-laugh-lines-in': .4}, sobr=1, bigode='grosso', grisalho=.9, olho='#1f120b', sorriso=.7),
    # ---- quem passa na rua
    'cria1': g('male', 21, .9, .03, .07, .55, .4, forma={'head/head-oval': .3, 'nose/nose-width1-incr': .2}, sobr=3, bigode='fino', olho='#1d110b'),
    'cria2': g('male', 24, .3, .2, .5, .55, .46, forma={'chin/chin-width-incr': .3, 'eyes/*-eye-corner2-up': .3}, sobr=5, barba='desenhada', olho='#3d2814', risco=1),
    'norte': g('male', 38, .22, .48, .3, .5, .5, forma={'head/head-square': .3, 'head/head-scale-vert-decr': .3, 'cheek/*-cheek-bones-incr': .5}, sobr=7, bigode='cheio', olho='#24150c'),
    'moreno': g('male', 33, .5, .15, .35, .55, .6, forma={'head/head-round': .25}, sobr=2, barba='cheia', olho='#2d1b10'),
    'senhor': g('male', 68, .25, .15, .6, .35, .62, forma={'nose/nose-scale-vert-incr': .3, 'ears/*-ear-scale-incr': .4}, sobr=10, bigode='cheio', grisalho=.95, olho='#4a3418'),
    # ---- mulheres
    'mae': g('female', 46, .48, .14, .38, .4, .6, forma={'cheek/*-cheek-volume-incr': .3, 'mouth/mouth-angles-up': .3}, sobr=2, olho='#2a190f', batom=(.42, .17, .15), forca=.35),
    'cida': g('female', 53, .2, .1, .7, .4, .76, forma={'head/head-round': .4, 'cheek/*-cheek-volume-incr': .5, 'neck/neck-double-incr': .3}, sobr=6, olho='#4a3318', batom=(.5, .1, .12), forca=.7),
    'lurdes': g('female', 80, .38, .16, .46, .3, .5, forma={'mouth/mouth-angles-up': .4, 'nose/nose-point-down': .2}, sobr=10, grisalho=1, olho='#3c2917', batom=(.45, .2, .18), forca=.25),
    'luana': g('female', 23, .5, .2, .3, .45, .45, forma={'eyes/*-eye-scale-incr': .35, 'mouth/mouth-lowerlip-volume-incr': .35, 'mouth/mouth-upperlip-volume-incr': .3, 'nose/nose-width1-decr': .3, 'eyes/*-eye-corner2-up': .4}, sobr=4, olho='#4a2c12', batom=(.55, .12, .16), forca=.6, make=.7),
    'moca1': g('female', 25, .92, .03, .05, .5, .5, forma={'eyes/*-eye-scale-incr': .25, 'cheek/*-cheek-bones-incr': .35}, sobr=3, olho='#1d110b', batom=(.36, .07, .1), forca=.55, make=.5),
    'moca2': g('female', 27, .15, .1, .75, .45, .45, forma={'nose/nose-scale-horiz-decr': .2, 'eyes/*-eye-scale-incr': .2}, sobr=5, olho='#5d4522', batom=(.55, .14, .18), forca=.5, make=.4),
    'irma': g('female', 55, .55, .12, .33, .4, .66, forma={'head/head-square': .2, 'mouth/mouth-angles-down': .15}, sobr=7, grisalho=.3, olho='#26160d'),
    'safira': g('female', 29, .4, .12, .48, .45, .44, forma={'eyes/*-eye-scale-incr': .4, 'eyes/*-eye-corner2-up': .5, 'cheek/*-cheek-bones-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .55, 'mouth/mouth-upperlip-volume-incr': .5, 'nose/nose-width1-decr': .4}, sobr=4, olho='#5a4a24', batom=(.62, .05, .1), forca=.95, make=1),
}
