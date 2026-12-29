"""Encaixa a cabeça do Ícaro no corpo de estúdio.

python heroi_pescoco.py <icaro.bin inteiro, saído de heroi.py> <icaro.bin do jogo>

A cabeça dele nasce em outra medida e com o pescoço e o colo juntos. Aqui o pescoço é cortado no mesmo anel das outras cabeças,
com o mesmo contorno e o mesmo peso de osso. Os pontos continuam na medida de origem (o sombreador da pele e do cabelo depende dela):
o jogo é que leva da origem para o corpo, com a escala e o passo guardados em meta['encaixe'].
"""

import sys

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 2)[0])
from acervo import abre, direcao, grava, ordena  # noqa: E402
from estudio import pescoco  # noqa: E402
from estudio_malha import EIXO, PLANO, corta, do_plano, so, suave, un  # noqa: E402

OLHO0 = np.array([0.0, 1.6643, 0.1156])  # meio dos olhos na medida de origem
OLHO1 = np.array([0.0, 1.6835, 0.0970])  # e onde ele fica no corpo de estúdio
ESCALA = 1.045
TAM = {'int8': 127, 'int16': 32767}


def leva(P):
    return OLHO1 + (P - OLHO0) * ESCALA


def traz(P):
    return OLHO0 + (P - OLHO1) / ESCALA


def peca(meta, v, nome, lod):
    k = f'{nome}.{lod}.'
    i = meta['pecas'][nome]
    P = leva(v[k + 'p'] * i['e'] + np.array(i['c']))
    o = v[k + 'o'].astype(int)
    O = np.zeros((len(P), 16))
    q = np.arange(len(P))
    np.add.at(O, (q, o[:, 0]), o[:, 2] / 255)
    np.add.at(O, (q, o[:, 1]), 1 - o[:, 2] / 255)
    m = dict(V=P, V0=P.copy(), N=un(v[k + 'n'] / 127), U=v[k + 'u'].astype(float), O=O, I=v[k + 'i'].reshape(-1, 3).astype(int))
    m['morfos'] = {c: v[k + c].astype(float) for c in ('e', 'd', 'mp', 'mb', 'mr') if k + c in v}
    return m


def entorta(m, anda):
    """O pescoço dele nasce mais para trás da cabeça que o do corpo: escorrega até o eixo certo, sem mexer no queixo."""
    d = do_plano(m, 0)
    m['V'][:, 2] += anda * (1 - suave(-0.004, 0.058, d))
    m['V0'] = m['V'].copy()


def principal(entrada, saida):
    meta, v = abre(entrada)
    pc = pescoco(0)
    M = {(n, l): peca(meta, v, n, l) for n, i in meta['pecas'].items() for l in range(i['lods'])}
    m = M['heroi', 0]
    d = do_plano(m, 0)
    q = m['V'][(np.abs(d) < 0.006) & (np.abs(m['V'][:, 0]) < 0.02)]
    meio = (q[:, 2].min() + q[:, 2].max()) / 2
    anda = EIXO[0] - meio
    for x in M.values():
        entorta(x, anda)
    inteira = dict(M['heroi', 0])
    fora = {}
    for (nome, lod), x in M.items():
        if nome == 'heroi':
            x = pc.ajusta(x, inteira)
            d = do_plano(x, 0)
            e = d[x['I']]
            # orelha, queixo e tudo de cima do corte; do pescoço, só o tubo
            tubo = (e.min(1) >= 0) | ((e.max(1) >= 0) & (pc.folga(x['V'], d)[x['I']].max(1) < 1.6))
            x = so(x, tubo)
            x = corta(x, do_plano(x, 0))
        else:  # cabelo: só o peso, para a nuca dobrar junto com a pele
            y = pc.ajusta({**x, 'N': x['N']}, inteira)
            x = {**x, 'O': y['O']}
        x['V'] = traz(x['V'])
        k = f'{nome}.{lod}.'
        o, I = ordena(x['V'], x['I'])
        i = meta['pecas'][nome]
        if not lod:
            lo, hi = x['V'].min(0), x['V'].max(0)
            i['c'] = ((lo + hi) / 2).round(5).tolist()
            i['e'] = float((hi - lo).max() / 2 / 32000)
        fora[k + 'p'] = np.round(np.clip((x['V'][o] - i['c']) / i['e'], -32767, 32767)).astype(np.int16)
        fora[k + 'n'] = direcao(x['N'][o])
        fora[k + 'u'] = np.round(np.clip(x['U'][o], 0, 65535)).astype(np.uint16)
        B = np.argsort(-x['O'][o], axis=1)[:, :2]
        w = np.take_along_axis(x['O'][o], B, 1)
        fora[k + 'o'] = np.stack([B[:, 0], B[:, 1], np.round(w[:, 0] / w.sum(1) * 255)], 1).astype(np.uint8)
        for c, a in x['morfos'].items():
            t = v[k + c].dtype
            r = np.round(a[o])
            fora[k + c] = (np.clip(r, 0, 255) if t == np.uint8 else np.clip(r, -TAM[t.name], TAM[t.name])).astype(t)
        fora[k + 'i'] = I.astype(np.uint16).reshape(-1, 1)
        print(k, len(x['V']), 'pontos', len(I), 'triângulos')
    pe = M['heroi', 0]['V']
    c = pe[pe[:, 1] > 1.70]
    meta['encaixe'] = {
        'escala': ESCALA,
        'anda': (OLHO1 - OLHO0 * ESCALA).round(5).tolist(),
        'cranio': np.round([np.abs(c[:, 0]).max(), c[:, 2].max(), c[:, 2].min(), c[:, 1].max()], 4).tolist(),
        'olho': float(OLHO1[1]),
        'plano': list(PLANO[0]),
    }
    print(meta['encaixe'], 'pescoço andou', round(anda, 4), grava(saida, fora, meta) // 1024, 'KB')


if __name__ == '__main__':
    principal(*sys.argv[1:3])
