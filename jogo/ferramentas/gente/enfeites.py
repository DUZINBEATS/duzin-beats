"""Acessório por cima da gente de estúdio: corrente, óculos, relógio, bolsa, avental, colete, boné e o que vai na mão.

python enfeites.py <pasta das peças> <pasta de trabalho do estúdio> <assets/gente>

As peças vêm de props.py, mais.py e roupas.py, feitas sobre um corpo mais estreito. Aqui cada ponto anda para fora (ou para dentro)
até ficar à mesma altura da roupa nova que tinha da antiga, para homem e para mulher. Saem enfeites.bin e enfeites-r0.webp (relevo).
"""

import os, pickle, sys

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from acervo import direcao, grava, ordena  # noqa: E402
from repouso import SK  # noqa: E402
from tela import reduz  # noqa: E402

PELE, PANO, SAPATO, COISA, ROSTO, OLHO, CASCA, FIO, METAL, VISOR, TELA, BOLA, BICHO = range(13)
CS, SN = np.cos(0.62), np.sin(0.62)
OMBRO_X = (0.187, 0.17)
PESCOCO = 1.535  # daqui para cima é cabeça: alça e corrente não olham para ela
# cabeça antiga e a de referência: meia largura, testa, nuca, topo e altura do olho. O jogo ajusta da referência para a de cada um.
VELHA = (0.0727, 0.1409, -0.0596, 1.7722, 1.6643)
CRANIO = (0.08, 0.12, -0.085, 1.80, 1.684)
CIMA_H = 'h-camiseta h-polo h-camisa h-regata h-dobrada'.split()
CIMA_M = 'm-babylook m-regata m-camisa m-social m-academia'.split()


@njit(parallel=True, cache=True)
def _saida(O, D, A, B, C):
    """Onde o raio sai da malha pela última vez (o triângulo mais longe do centro)."""
    r = np.full(len(O), -1.0)
    for i in prange(len(O)):
        o, d = O[i], D[i]
        for t in range(len(A)):
            e1, e2 = B[t] - A[t], C[t] - A[t]
            p0, p1, p2 = d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]
            k = e1[0] * p0 + e1[1] * p1 + e1[2] * p2
            if abs(k) < 1e-12:
                continue
            s0, s1, s2 = o[0] - A[t][0], o[1] - A[t][1], o[2] - A[t][2]
            u = (s0 * p0 + s1 * p1 + s2 * p2) / k
            if u < -1e-4 or u > 1.0001:
                continue
            q0, q1, q2 = s1 * e1[2] - s2 * e1[1], s2 * e1[0] - s0 * e1[2], s0 * e1[1] - s1 * e1[0]
            v = (d[0] * q0 + d[1] * q1 + d[2] * q2) / k
            if v < -1e-4 or u + v > 1.0001:
                continue
            x = (e2[0] * q0 + e2[1] * q1 + e2[2] * q2) / k
            if x > r[i]:
                r[i] = x
    return r


class Molde:
    """Várias malhas vestidas ao mesmo tempo. so(V, I, O) escolhe os triângulos que contam."""

    def __init__(self, malhas):
        T = [V[I] for V, I in malhas]
        T = np.concatenate(T).astype(np.float64)
        self.t = [np.ascontiguousarray(T[:, k]) for k in range(3)]

    def ate(self, O, D):
        return _saida(np.ascontiguousarray(O), np.ascontiguousarray(D), *self.t)


def _estudio(pasta, tipo, nome, braco=False, pescoco=False):
    """Uma peça de estúdio já construída: tronco (ou só o braço, se pedir)."""
    with open(os.path.join(pasta, f'{tipo}-{nome}.pkl'), 'rb') as a:
        M, _ = pickle.load(a)
    I = M['lods'][0]
    m = M['O'][:, 4:10].sum(1) > 0.5
    k = m[I].all(1) if braco else ~m[I].any(1)
    if tipo == 'cabeca':
        k = (M['zona'][I] == 0).all(1)
        if pescoco:
            k &= M['V'][I][:, :, 1].max(1) < PESCOCO
    return M['V'], I[k]


def _velha(pasta, nome, braco=False):
    z = np.load(os.path.join(pasta, nome + '.npz'))
    if nome == 'cabeca':
        return z['V'], z['I'][z['V'][z['I']][:, :, 1].max(1) < PESCOCO]
    if 'B' not in z.files:
        return z['V'], z['I']
    B, w = z['B'], z['w']
    br = ((B > 3) & (B < 10)) * np.stack([w, 1 - w], 1)
    m = br.sum(1) > 0.5
    return z['V'], z['I'][m[z['I']].all(1) if braco else ~m[z['I']].any(1)]


def _tronco(V):
    """Centro do raio: o eixo do corpo; do peito para cima, o ponto entre os ombros."""
    O = np.zeros_like(V)
    O[:, 1] = np.minimum(V[:, 1], 1.30)
    O[:, 2] = SK['z']
    return O


def _braco(V, sexo):
    s = np.where(V[:, 0] >= 0, 1.0, -1.0)
    o = np.stack([s * OMBRO_X[sexo], np.full(len(V), SK['ombroY']), np.full(len(V), SK['z'])], 1)
    e = np.stack([s * SN, np.full(len(V), -CS), np.zeros(len(V))], 1)
    return o + e * ((V - o) * e).sum(1, keepdims=True)


def _pedacos(V, I):
    """Pedaço de cada vértice, colando os que ocupam o mesmo lugar."""
    _, g = np.unique(np.round(V / 1e-4).astype(np.int64), axis=0, return_inverse=True)
    g = g.ravel()
    a, b = np.concatenate([I[:, 0], I[:, 1]]), np.concatenate([I[:, 1], I[:, 2]])
    n = g.max() + 1
    return connected_components(coo_matrix((np.ones(len(a)), (g[a], g[b])), shape=(n, n)), directed=False)[1][g]


def _alisa(V, I, x, voltas):
    """Espalha pelos vizinhos um número por vértice."""
    _, g = np.unique(np.round(V / 1e-4).astype(np.int64), axis=0, return_inverse=True)
    g = g.ravel()
    n = g.max() + 1
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    a = np.concatenate([g[e[:, 0]], g[e[:, 1]]])
    b = np.concatenate([g[e[:, 1]], g[e[:, 0]]])
    k = np.maximum(np.bincount(a, minlength=n), 1)
    y = np.bincount(g, x, n) / np.bincount(g, minlength=n)
    for _ in range(voltas):
        y = 0.5 * y + 0.5 * np.bincount(a, y[b], n) / k
    return y[g]


def assenta(z, centro, velho, novo, folga=0.003, teto=0.05, voltas=12, duro=None, cai=None):
    """Leva cada ponto da altura que tinha sobre o corpo velho para a mesma altura sobre o novo.
    duro: que pedaço não entorta; cai: dessa altura para baixo o pano desce reto, sem voltar para dentro."""
    V, I = z['V'].astype(np.float64), z['I']
    O = centro(V)
    d = V - O
    r = np.linalg.norm(d, axis=1)
    d /= np.maximum(r, 1e-9)[:, None]
    a, b = velho.ate(O, d), novo.ate(O, d)
    if cai:
        for f in np.linspace(0, 1, 9)[1:]:
            q = O.copy()
            q[:, 1] = np.where(V[:, 1] < cai, V[:, 1] + (cai - V[:, 1]) * f, O[:, 1])
            b = np.where(V[:, 1] < cai, np.maximum(b, novo.ate(q, d)), b)
    tem = (a > 0) & (b > 0)
    h = np.clip(r - a, folga, teto)
    anda = np.where(tem, b + h - r, 0)
    if not tem.all():  # ponto solto no ar segue os vizinhos
        k = _alisa(V, I, tem.astype(float), 60)
        anda = np.where(tem, anda, _alisa(V, I, anda, 60) / np.maximum(k, 1e-3))
    s = _alisa(V, I, anda, voltas)
    s = np.maximum(s, np.where(tem, b + folga - r, -9))
    N = V + d * s[:, None]
    if duro:  # caixa, fivela e aba andam juntas, num passo só
        p = _pedacos(V, I)
        g = np.isin(p, [k for k in np.unique(p) if duro(V[p == k]).all()])
        q = d[g] * (anda[g] * tem[g])[:, None]
        N[g] = V[g] + q[np.argmax(anda[g] * tem[g])]
    z = dict(z)
    z['V'] = N
    z['N'] = _normais(N, I, z['N'])
    return z


def _normais(V, I, velha):
    _, g = np.unique(np.round(np.concatenate([V / 1e-4, velha / 0.7], 1)).astype(np.int64), axis=0, return_inverse=True)
    g = g.ravel()
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    n = np.zeros((g.max() + 1, 3))
    for k in range(3):
        np.add.at(n, g[I[:, k]], f)
    n = n[g]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    vira = (n * velha).sum(1) < 0
    n[vira] *= -1
    return n


def barriga(V):
    """O mesmo campo de estudio-shader.js (corpulencia) com corpo = 1: quanto cada ponto anda em quem engorda."""
    sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    x, y, z = V.T
    b, q, t = (np.exp(-(((y - c) / w) ** 2)) for c, w in ((1.06, 0.17), (0.90, 0.13), (1.32, 0.14)))
    f = lambda a, c, u, v: a + (c - a) * sm(u, v, z)
    d = np.zeros_like(V)
    d[:, 0] = x * (0.24 * b + 0.16 * q + 0.07 * t)
    d[:, 2] = b * f(-0.024, 0.080, -0.07, 0.10) + q * f(-0.020, 0.018, -0.07, 0.07) + t * f(-0.010, 0.016, -0.05, 0.08)
    return d


def cabeca(z):
    """Boné, chapéu e capuz: da cabeça antiga para a de referência."""
    z = dict(z)
    V = z['V'].astype(np.float64).copy()
    a, b = VELHA, CRANIO
    V[:, 0] *= b[0] / a[0]
    V[:, 1] = b[4] + (V[:, 1] - a[4]) * (b[3] - b[4]) / (a[3] - a[4])
    V[:, 2] = b[2] + (V[:, 2] - a[2]) * (b[1] - b[2]) / (a[1] - a[2])
    z['V'] = V
    return z


def chapeu(voltas=44):
    """Chapéu de palha na cabeça de referência: aba que sobe do lado e desce na frente, copa com vinco e dois apertos, fita."""
    t = np.linspace(0, 2 * np.pi, voltas + 1)
    fr, la = np.cos(t), np.sin(t)  # t = 0 na testa
    meia, funda, z0, y0 = 0.0865, 0.110, 0.0165, 1.738
    aneis = []  # raio a mais, altura, quanto da copa sobra, linha da folha, fita

    def anel(fora, alto, copa=1.0, linha=0.0, fita=0.0, aba=0.0):
        x, z = la * (meia * copa + fora), fr * (funda * copa + fora)
        # aba: de lado enrola para cima, na frente e atrás cai um pouco
        y = np.full_like(t, y0 + alto) + aba**2 * (0.020 * la**2 - 0.012 * fr**2 - 0.004 * fr)
        # o chapéu pende um dedo para a frente
        y -= 0.05 * z
        if copa < 1:  # vinco no comprido e um aperto de cada lado da frente
            k = 1 - copa
            y -= 0.026 * np.exp(-((x / 0.020) ** 2)) * np.clip(k * 2.6, 0, 1) * (1 + 0.5 * fr)
            x *= 1 - 0.20 * np.exp(-(((np.abs(la) - 0.62) / 0.34) ** 2)) * (fr > 0) * np.clip(k * 5, 0, 1) * fr
        aneis.append((np.stack([x, y, z + z0], 1), linha, np.full_like(t, fita)))

    A = 0.062
    for f in (0.0, 0.35, 0.7, 1.0):
        anel(A * f, -0.0035, linha=0.27 - 0.25 * f, aba=f)  # por baixo
    for f in (1.0, 0.7, 0.35, 0.06):
        anel(A * f, 0.0, linha=0.02 + 0.25 * (1 - f), aba=f)
    for h, fita in ((0.001, 1), (0.026, 1), (0.0262, 0), (0.050, 0), (0.074, 0)):
        anel(0.0016 if fita else -0.0004 - 0.10 * h, h, linha=0.28 + 3.0 * h, fita=fita)
    for c, h in ((0.86, 0.093), (0.72, 0.099), (0.50, 0.100), (0.26, 0.099), (0.02, 0.098)):
        anel(-0.006, h, copa=c, linha=0.52 + 0.45 * (1 - c))
    n = len(t)
    V = np.concatenate([a[0] for a in aneis])
    u = np.abs((np.tile(t / (np.pi / 2), len(aneis)) + 1) % 2 - 1)  # a folha se repete espelhada a cada quarto de volta
    uv = np.stack([0.02 + 0.96 * u, np.repeat([a[1] for a in aneis], n)], 1)
    I = []
    for i in range(len(aneis) - 1):
        for j in range(n - 1):
            a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1
            I += [(a, b, c), (b, d, c)]
    I = np.array(I)
    N = np.zeros_like(V)
    # quinas vivas: borda da aba, pé da copa e fita
    corta = {3, 7, 9}
    grupo = np.cumsum([1 if i - 1 in corta else 0 for i in range(len(aneis))])
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    _, g = np.unique(np.concatenate([np.round(V / 1e-4), np.repeat(grupo, n)[:, None]], 1).astype(np.int64), axis=0, return_inverse=True)
    g = g.ravel()
    s = np.zeros((g.max() + 1, 3))
    for k in range(3):
        np.add.at(s, g[I[:, k]], f)
    N = s[g] / np.maximum(np.linalg.norm(s[g], axis=1, keepdims=True), 1e-12)
    m = np.concatenate([a[2] for a in aneis])
    ao = np.ones(len(V))
    ao[: 4 * n] = np.repeat([0.45, 0.6, 0.75, 0.85], n)
    B = np.tile([3, 0], (len(V), 1))
    return dict(V=V, N=N, uv=uv, I=I, B=B, w=np.ones(len(V)), m=m, ao=ao)


def _palha(n):
    """Folha de relevo do trançado: normal em R e G, luz em B."""
    y, x = np.mgrid[0:n, 0:n] + 0.5
    a, b = x / 8, y / 6
    fio = lambda q: np.sqrt(np.maximum(1 - (2 * (q % 1) - 1) ** 2, 0))
    cima = (np.floor(a) + np.floor(b)) % 2 < 1
    h = np.where(cima, fio(b) * (0.75 + 0.25 * fio(a)), fio(a) * (0.75 + 0.25 * fio(b)))
    r = np.random.default_rng(3)
    tom = r.uniform(0.82, 1.08, (n, n))[np.floor(b).astype(int) % n, np.floor(a).astype(int) % n]
    gy, gx = np.gradient(h)
    im = np.stack([0.5 - gx * 0.7, 0.5 - gy * 0.7, 0.5 * tom * (0.70 + 0.36 * h), np.zeros_like(h)], 2)
    return np.clip(im * 255 + 0.5, 0, 255).astype(np.uint8)


def saia(z):
    """A barra do avental fica por fora da coxa que anda."""
    V = z['V']
    q = np.clip((1.02 - V[:, 1]) / 0.2, 0, 1)
    V[:, 0] *= 1 + 0.06 * q
    V[:, 2] += np.where(V[:, 2] > -0.03, 0.022 * q, 0)
    return z


def oculos(z, cabecas, olho):
    """A armação fica na frente do olho sem entrar no nariz; a haste abre até passar por fora da têmpora."""
    z = dict(z)
    V = z['V'].astype(np.float64).copy()
    velho = np.array([0.0291, 1.6643, 0.1156])
    V[:, 1] += olho[1] - velho[1]
    V[:, 2] += olho[2] - velho[2]
    frente = V[:, 2] > V[:, 2].max() - 0.030
    V[:, 0] *= olho[0] / velho[0]
    M = Molde(cabecas)
    O = V.copy()
    O[:, 2] = 0.0
    r = M.ate(O[frente], np.tile([0.0, 0.0, 1.0], (frente.sum(), 1)))
    V[:, 2] += max(0.0, np.percentile(r + 0.0015 - V[frente, 2], 97))
    s = np.where(V[:, 0] >= 0, 1.0, -1.0)
    O = V.copy()
    O[:, 0] = 0
    r = M.ate(O[~frente], np.stack([s[~frente], np.zeros((~frente).sum()), np.zeros((~frente).sum())], 1))
    x = np.abs(V[:, 0])
    falta = np.zeros(len(V))
    falta[~frente] = np.maximum(r + 0.002 - x[~frente], 0)
    largo = np.percentile(falta[~frente], 90)
    k = np.clip((V[frente, 2].min() + 0.004 - V[:, 2]) / 0.045, 0, 1)
    V[:, 0] = s * (x + np.where(frente, 0, largo * k))
    z['V'] = V
    z['N'] = _normais(V, z['I'], z['N'])
    return z


def principal(pecas, estudio, saida):
    abre = lambda n: {k: v for k, v in np.load(os.path.join(pecas, n + '.npz')).items()}
    velho = Molde([_velha(pecas, n) for n in ('camisetaH', 'troncoH', 'jeansH', 'cabeca')])
    nuca = Molde([_velha(pecas, n) for n in ('troncoH', 'cabeca')])
    bracoV = Molde([_velha(pecas, 'bracosH', True)])
    E = lambda tipo, l, **o: [_estudio(estudio, tipo, n, **o) for n in l]
    nuca_ = [E('cabeca', ['zeca'], pescoco=True), E('cabeca', ['mae'], pescoco=True)]
    roupa = [Molde(E('cima', CIMA_H) + nuca_[0]), Molde(E('cima', CIMA_M) + nuca_[1])]
    calca = [
        E('baixo', ['h-jeans', 'h-social', 'h-bermuda']),
        E('baixo', ['m-jeans', 'm-social', 'm-minissaia', 'm-saialapis']),
    ]
    inteiro = [
        Molde(E('cima', CIMA_H) + nuca_[0] + calca[0]),
        Molde(E('cima', CIMA_M) + nuca_[1] + calca[1]),
    ]
    farda = Molde(E('cima', ['h-camiseta', 'h-farda', 'h-camisa', 'h-polo']) + nuca_[0])
    leve = [
        Molde(E('cima', ['h-camiseta', 'h-regata', 'h-nu']) + nuca_[0]),
        Molde(E('cima', ['m-babylook', 'm-regata']) + nuca_[1]),
    ]
    bracoN = [Molde(E('cima', ['h-camiseta'], braco=True)), Molde(E('cima', ['m-regata'], braco=True))]
    olhos = [(0.0319, 1.684, 0.09), (0.0312, 1.6789, 0.0926)]

    P, tipo = {}, {}

    def poe(nome, z, t, gordo=False):
        n = len(z['V'])
        z.setdefault('m', np.zeros(n))
        z.setdefault('ao', np.ones(n))
        p = z['V'].copy()
        if nome.startswith('avental'):
            p[:, 1] = np.maximum(p[:, 1], 1.02)
        z['D'] = barriga(p) if gordo else np.zeros((n, 3))
        P[nome], tipo[nome] = z, t

    for s, S in enumerate('HM'):
        poe('correntinha' + S, assenta(abre('correntinhaH'), _tronco, nuca, leve[s], 0.0025, 0.012), METAL, True)
        caixa = lambda V: V[:, 1] < 1.12
        poe('bolsa' + S, assenta(abre('bolsaH'), _tronco, velho, inteiro[s], 0.004, 0.03, duro=caixa), COISA, True)
        poe('avental' + S, saia(assenta(abre('aventalH'), _tronco, velho, inteiro[s], 0.007, 0.02, 30, cai=1.03)), COISA, True)
        poe(
            'relogio' + S,
            assenta(abre('relogioH'), lambda V, s=s: _braco(V, s), bracoV, bracoN[s], 0.001, 0.02, 40),
            METAL,
        )
        z = oculos(abre('lupaH'), E('cabeca', [['zeca', 'neco', 'lobo'], ['mae', 'luana', 'keila']][s]), olhos[s])
        poe('lupa' + S, z, np.where(z['m'] > 0.5, VISOR, COISA))
    poe('correnteH', assenta(abre('correnteH'), _tronco, nuca, leve[0], 0.003, 0.016), METAL, True)
    z = abre('regataH')
    z['V'] = z['V'] + z['N'] * 0.013
    poe('coleteH', assenta(z, _tronco, velho, farda, 0.012, 0.024, 20), PANO, True)
    for n in ('boneH', 'boneTrasH'):
        poe(n, cabeca(abre(n)), COISA)
    poe('chapeuH', chapeu(), COISA)
    costas = lambda V: V[:, 2] < -0.12
    poe('bagH', assenta(abre('bagH'), _tronco, velho, roupa[0], 0.004, 0.40, duro=costas), COISA, True)
    for n, t in dict(celularH=TELA, copoH=VISOR, bibliaM=COISA, cavacoH=COISA, bolaH=BOLA, caixaH=COISA, caoH=BICHO).items():
        z = abre(n)
        poe(n, z, np.where(z['m'] > 0.9, TELA, COISA) if t == TELA else t)
    _escreve(P, tipo, saida, abre)


ALVO0 = {'corrente': 2600, 'correntinha': 1800, 'relogio': 1500}
ALVO1 = {'corrente': 420, 'correntinha': 300, 'relogio': 260, 'lupa': 160, 'colete': 230}


def _menos(z, alvo, erro):
    if len(z['I']) <= alvo:
        return z
    at = np.concatenate([z['N'] * 0.03, z['uv'] * 0.25, z['m'][:, None] * 0.2], 1)
    I = reduz(z['V'], z['I'], int(alvo), attr=at, peso=np.ones(at.shape[1]), erro=erro)
    u, i = np.unique(I, return_inverse=True)
    return {k: (i.reshape(-1, 3) if k == 'I' else v[u] if len(v) == len(z['V']) else v) for k, v in z.items()}


def _escreve(P, tipo, saida, abre):
    """Mesmo formato do pacote do elenco: por peça e nível, ponto, normal, folha, osso, extra, barriga e triângulos."""
    N = 256
    quarto = {'boneH': 0, 'boneTrasH': 0, 'chapeuH': 1, 'coleteH': 2}
    lisa = np.full((N, N, 4), 128, np.uint8)
    lisa[..., 3] = 0
    q = [lisa] * 4
    for n, img in (('boneH', abre('boneH').get('img')), ('coleteH', abre('regataH').get('img'))):
        if img is not None:
            q[quarto[n]] = img.reshape(N, 2, N, 2, 4).astype(float).mean((1, 3)).round().astype(np.uint8)
    q[1] = _palha(N)
    im = np.concatenate([np.concatenate(q[:2], 1), np.concatenate(q[2:], 1)], 0)
    im = np.concatenate([np.concatenate([im[..., 0], im[..., 1]], 1), np.concatenate([im[..., 2], im[..., 3]], 1)], 0)
    Image.fromarray(im).save(os.path.join(saida, 'enfeites-r0.webp'), quality=80, method=6)
    vet, meta = {}, {}
    for nome, z in P.items():
        raiz = nome[:-1]
        t = np.broadcast_to(np.asarray(tipo[nome]), len(z['V'])).copy()
        z = {**z, 't': t}
        z0 = _menos(z, ALVO0.get(raiz, 9e9), 0.05)
        for lod, y in enumerate((z0, _menos(z0, ALVO1.get(raiz, max(40, len(z0['I']) * 0.3)), 0.25))):
            o, I = ordena(y['V'], y['I'])
            k = f'{nome}.{lod}.'
            i = meta.setdefault(nome, {'lods': 2})
            if not lod:
                lo, hi = y['V'].min(0), y['V'].max(0)
                i['c'] = ((lo + hi) / 2).round(5).tolist()
                i['e'] = float((hi - lo).max() / 2 / 32000)
                i['camada'] = 0 if nome in quarto else -1
                d = np.abs(y['D']).max()
                i['d'] = float(d / 127) if d > 1e-4 else 0
            vet[k + 'p'] = np.round(np.clip((y['V'][o] - i['c']) / i['e'], -32767, 32767)).astype(np.int16)
            vet[k + 'n'] = direcao(y['N'][o])
            g = quarto.get(nome, 0)
            uv = np.clip(y['uv'][o], 0, 1) * (0.5 if nome in quarto else 1) + (
                [g % 2 * 0.5, g // 2 * 0.5] if nome in quarto else [0, 0]
            )
            vet[k + 'u'] = np.round(uv * 65535).astype(np.uint16)
            B, w = y['B'][o], y['w'][o]
            vet[k + 'o'] = np.stack([B[:, 0], B[:, 1], np.round(w * 255)], 1).astype(np.uint8)
            x = lambda a: np.round(np.clip(a[o], 0, 1) * 255)
            vet[k + 'e'] = np.stack([x(y['m']), x(y['ao']), y['t'][o]], 1).astype(np.uint8)
            if i['d']:
                vet[k + 'd'] = np.round(np.clip(y['D'][o] / i['d'], -127, 127)).astype(np.int8)
            if 'uvP' in y:
                vet[k + 'P'] = np.round(np.clip(y['uvP'][o] * 0.5 + 0.25, 0, 1) * 65535).astype(np.uint16)
            vet[k + 'i'] = I.astype(np.uint16).reshape(-1, 1)
    arq = os.path.join(saida, 'enfeites.bin')
    grava(arq, vet, {'pecas': meta, 'relevos': 1})
    print(len(P), 'peças', os.path.getsize(arq) // 1024, 'KB', {n: len(vet[n + '.0.i']) // 3 for n in P})


if __name__ == '__main__':
    principal(*sys.argv[1:4])
