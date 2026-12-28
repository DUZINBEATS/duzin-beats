"""O que anda junto com os carros: a bicicleta Magrela, o carro visto por dentro, giroflex, letreiro de táxi, escada no teto e o som da caçamba.
Uso: extras.py <guardados>   (depois: lista.py <saida.bin> <guardados> --junta)"""

import sys, os, pickle
import bpy  # antes do mathutils

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from molde import *
from tela import oclusao


def toro(c, R, r, seg, lados, mat):
    t = np.linspace(0, 2 * np.pi, lados + 1)
    m, V, N, I = gira([(R + r * np.cos(a), r * np.sin(a)) for a in t], seg, mat)
    return m, V + np.array(c), N, I


def torno(c, perf, seg, mat, lado=1):
    m, V, N, I = gira(perf, seg, mat)
    s = np.array([lado, 1, 1])
    return m, V * s + np.array(c), N * s, I if lado > 0 else I[:, ::-1]


def disco(c, r, seg, mat, lado=1):
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    V = np.concatenate([[[0, 0, 0]], np.stack([0 * a, np.cos(a) * r, np.sin(a) * r], 1)]) + np.array(c)
    i = np.arange(seg)
    I = np.stack([0 * i, i + 1, (i + 1) % seg + 1], 1)
    return mat, V, np.tile([lado, 0, 0.0], (len(V), 1)), I


def arco(c, R, a0, a1, n):
    a = np.linspace(a0, a1, n)
    return np.stack([0 * a, np.sin(a) * R, np.cos(a) * R], 1) + np.array(c)


def leva(p, M, t=(0, 0, 0)):
    m, V, N, I, *u = p
    return (m, V @ np.array(M).T + np.array(t), N @ np.array(M).T, I, *u)


def magrela(q):
    """Bicicleta de bairro: quadro de aço, garupa de carga, para-lama e campainha."""
    P = []
    a = lambda g, *ps: P.extend((g, p) for p in ps)
    L = (8, 5, 3)[q]
    F, T, C = np.array([0, 0.33, 0.53]), np.array([0, 0.33, -0.53]), np.array([0, 0.30, -0.09])
    e = un(np.array([0, 0.9455, -0.3256]))
    eixo = lambda y: np.array([0, y, 0.49 - (y - 0.33) * 0.3444])
    a(
        'corpo',
        tubo([eixo(0.71), eixo(0.90)], 0.021, L, 'PINTURA'),
        tubo([eixo(0.865), (0, 0.75, -0.24)], 0.0155, L, 'PINTURA'),
        tubo([eixo(0.745), C], 0.0185, L, 'PINTURA'),
        tubo([C, (0, 0.79, -0.249)], 0.0155, L, 'PINTURA'),
        tubo([(0, 0.78, -0.247), (0, 0.865, -0.27)], 0.0125, L, 'CROMADO'),
    )
    for s in (1, -1):
        a(
            'corpo',
            tubo(
                [(s * 0.018, 0.745, -0.24), (s * 0.045, 0.60, -0.34), (s * 0.055, 0.335, -0.53)],
                0.0085,
                max(4, L - 2),
                'PINTURA',
            ),
            tubo(
                [C + (s * 0.02, 0, -0.02), (s * 0.042, 0.31, -0.25), (s * 0.055, 0.33, -0.53)],
                0.0095,
                max(4, L - 2),
                'PINTURA',
            ),
        )
    # selim, garupa, para-lama, corrente
    a(
        'corpo',
        solido(
            lambda p: smin(
                np.linalg.norm((p - [0, 0.885, -0.33]) / [1, 0.42, 0.85], axis=1) - 0.078,
                np.linalg.norm((p - [0, 0.892, -0.20]) / [0.42, 0.33, 1.9], axis=1) - 0.046,
                0.05,
            ),
            [-0.1, 0.82, -0.44],
            [0.1, 0.95, -0.08],
            0.011,
            'BANCO',
            (420, 120, 40)[q],
        ),
    )
    if q < 2:
        a(
            'corpo',
            *[
                tubo(
                    [(s * 0.055, 0.715, -0.30), (s * 0.062, 0.725, -0.42), (s * 0.062, 0.725, -0.80)],
                    0.005,
                    5,
                    'QUADRO',
                )
                for s in (1, 0, -1)
            ],
            *[tubo([(0.062, 0.725, z), (-0.062, 0.725, z)], 0.005, 4, 'QUADRO') for z in (-0.36, -0.50, -0.64, -0.79)],
            *[tubo([(s * 0.062, 0.725, -0.70), (s * 0.058, 0.335, -0.545)], 0.0045, 4, 'QUADRO') for s in (1, -1)],
        )
        for c, g, a0, a1 in ((T, 'corpo', 0.9, 3.05), (F, 'garfo', 0.55, 2.1)):
            A = arco(c, 0.362, a0, a1, 14 if q == 0 else 8)
            n = un(A - c)
            V, N, I = [], [], []
            w = np.array([-0.03, -0.018, 0.018, 0.03])
            h = np.array([-0.012, 0, 0, -0.012])
            for k, (p, m) in enumerate(zip(A, n)):
                for x, d in zip(w, h):
                    V.append(p + m * d + [x, 0, 0])
                    N.append(m + [x * 9, 0, 0])
                if k:
                    b = 4 * (k - 1)
                    I += [[b + i, b + i + 4, b + i + 5] for i in range(3)] + [
                        [b + i, b + i + 5, b + i + 1] for i in range(3)
                    ]
            V, N, I = np.array(V), un(np.array(N)), np.array(I)
            f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
            k = (f * N[I[:, 0]]).sum(1) < 0
            I[k] = I[k][:, ::-1]
            a(g, ('PINTURA2', V, N, I))
        (
            a(
                'corpo',
                torno(
                    (0.045, *C[1:]), [(0.09, 0), (0.088, 0.003), (0.07, 0.003), (0.07, 0)], 20 if q == 0 else 12, 'ACO'
                ),
            )
            if q
            else None
        )
        a(
            'corpo',
            *[
                tubo([(0.046, C[1] + s * 0.088, C[2]), (0.046, T[1] + s * 0.036, T[2])], 0.0042, 4, 'CORRENTE')
                for s in (1, -1)
            ],
            torno((0.046, *T[1:]), [(0.037, -0.004), (0.037, 0.004), (0.01, 0.004)], 14, 'ACO'),
            bloco((0, 0.70, -0.815), (0.022, 0.022, 0.006), 0.005, 'LANTERNA', 24),
            tubo([(-0.04, 0.30, -0.20), (-0.09, 0.12, -0.30), (-0.13, 0.015, -0.33)], 0.006, 5, 'ACO'),
        )
    # garfo e guidão
    a(
        'garfo',
        tubo([eixo(0.70), eixo(0.71) + [0, 0, 0]], 0.024, L, 'PINTURA'),
        *[
            tubo(
                [
                    eixo(0.70) + [s * 0.015, 0, 0],
                    eixo(0.655) + [s * 0.044, 0, 0],
                    eixo(0.45) + [s * 0.05, 0, 0.004],
                    F + [s * 0.052, 0, 0],
                ],
                [0.0135, 0.0135, 0.011, 0.008],
                max(4, L - 2),
                'PINTURA',
            )
            for s in (1, -1)
        ],
    )
    bar = np.array(
        [(0.30, 1.055, 0.285), (0.21, 1.06, 0.305), (0.12, 1.035, 0.335), (0.05, 1.0, 0.345), (0, 1.0, 0.345)]
    )
    bar = np.concatenate([bar, (bar * [-1, 1, 1])[-2::-1]])
    a(
        'guidao',
        tubo([eixo(0.89), eixo(0.975)], 0.014, L, 'CROMADO'),
        tubo([eixo(0.965), (0, 1.0, 0.345)], 0.013, L, 'CROMADO'),
        tubo(bar, 0.011, L, 'CROMADO'),
        *[tubo([(s * 0.19, 1.0585, 0.3095), (s * 0.305, 1.055, 0.284)], 0.0165, L, 'BORRACHA') for s in (1, -1)],
    )
    if q < 2:
        a(
            'guidao',
            *[
                tubo(
                    [(s * 0.165, 1.052, 0.328), (s * 0.20, 1.035, 0.37), (s * 0.285, 1.03, 0.355)],
                    [0.007, 0.006, 0.005],
                    5,
                    'ALUMINIO',
                )
                for s in (1, -1)
            ],
            *[
                tubo([(s * 0.165, 1.045, 0.335), (s * 0.10, 0.98, 0.44), (s * 0.03, 0.80, 0.40)], 0.0028, 3, 'CABO')
                for s in (1, -1)
            ],
            solido(
                lambda p: np.maximum(
                    np.linalg.norm(p - [0.13, 1.06, 0.328], axis=1) - 0.024, 0.004 - (p[:, 1] - 1.058)
                ),
                [0.10, 1.05, 0.295],
                [0.16, 1.09, 0.36],
                0.0055,
                'CROMADO',
                90,
            ),
            bloco((0, 0.945, 0.375), (0.03, 0.02, 0.007), 0.006, 'FAROL', 24),
        )
    for c, g in ((F, 'rodaF'), (T, 'rodaT')):
        a(
            g,
            toro(c, 0.311, 0.0195, (36, 20, 12)[q], (8, 5, 3)[q], 'BORRACHA'),
            toro(c, 0.287, 0.008, (36, 20, 12)[q], (5, 4, 3)[q], 'ACO'),
            torno(
                c - [0.03, 0, 0],
                [(0.001, 0), (0.018, 0.001), (0.013, 0.012), (0.013, 0.048), (0.018, 0.059), (0.001, 0.06)],
                8,
                'ACO',
            ),
        )
        n = (28, 14, 6)[q]
        for k in range(n):
            t = 2 * np.pi * k / n
            d = 0.22 * (1 if k % 4 < 2 else -1)
            s = 1 if k % 2 else -1
            a(
                g,
                tubo(
                    [
                        c + [s * 0.024, 0.016 * np.cos(t + d * 5), 0.016 * np.sin(t + d * 5)],
                        c + [0, 0.283 * np.cos(t), 0.283 * np.sin(t)],
                    ],
                    (0.0013, 0.002, 0.004)[q],
                    3,
                    'ACO',
                ),
            )
    # pedivela
    for s in (1, -1):
        a(
            'pedivela',
            tubo([C + [s * 0.055, 0, 0], C + [s * 0.075, s * 0.17, 0]], [0.0125, 0.009], max(4, L - 3), 'ALUMINIO'),
            (
                bloco(C + [s * 0.125, s * 0.17, 0], (0.045, 0.011, 0.038), 0.006, 'PLASTICO', 44)
                if q < 2
                else bloco(C + [s * 0.125, s * 0.17, 0], (0.045, 0.011, 0.038), 0.006, 'PLASTICO', 14)
            ),
        )
    if q < 2:
        a('pedivela', toro(C + [0.046, 0, 0], 0.084, 0.005, 24 if q == 0 else 14, 4, 'ACO'))
        for k in range(5):
            t = 2 * np.pi * k / 5
            a('pedivela', tubo([C + [0.048, 0, 0], C + [0.046, 0.08 * np.cos(t), 0.08 * np.sin(t)]], 0.006, 4, 'ACO'))
    return P


def cabine(q=0):
    """O carro por dentro, medido do olho do motorista (0,0,0)."""
    P = []
    a = lambda g, *ps: P.extend((g, p) for p in ps)
    a(
        'corpo',
        solido(
            lambda p: smin(
                caixa(p, (-0.36, -0.45, 0.74), (0.80, 0.15, 0.20), 0.07),
                caixa(p, (0, -0.315, 0.665), (0.185, 0.055, 0.11), 0.045),
                0.05,
            ),
            [-1.2, -0.65, 0.5],
            [0.5, -0.2, 1.0],
            0.026,
            'PLASTICO',
            900,
        ),
        quadro((0, -0.312, 0.532), (-0.135, 0, 0), (0, 0.038, 0.010), 'PAINEL'),
        bloco((-0.36, -0.42, 0.535), (0.105, 0.052, 0.014), 0.008, 'BRILHO', 60),
        bloco((-0.36, -0.335, 0.56), (0.10, 0.022, 0.012), 0.006, 'BRILHO', 40),
        bloco((0.27, -0.36, 0.56), (0.055, 0.025, 0.012), 0.006, 'BRILHO', 40),
        bloco((-1.02, -0.36, 0.56), (0.055, 0.025, 0.012), 0.006, 'BRILHO', 40),
        bloco((-0.36, -0.66, 0.30), (0.09, 0.06, 0.30), 0.03, 'PLASTICO', 80),
        tubo([(-0.36, -0.60, 0.30), (-0.355, -0.46, 0.27)], 0.008, 6, 'ACO'),
        solido(
            lambda p: np.linalg.norm(p - [-0.355, -0.445, 0.27], axis=1) - 0.026,
            [-0.4, -0.49, 0.23],
            [-0.31, -0.4, 0.31],
            0.011,
            'BRILHO',
            80,
        ),
    )
    for x, d in ((0.40, 1), (-1.12, -1)):
        a(
            'corpo',
            tubo(
                [(x - 0.02 * d, 0.27, 0.12), (x + 0.03 * d, 0.05, 0.46), (x + 0.06 * d, -0.30, 0.90)],
                [0.034, 0.030, 0.034],
                8,
                'TECIDO',
            ),
            bloco((x + 0.08 * d, -0.37, 0.15), (0.05, 0.055, 0.72), 0.03, 'PLASTICO', 80),
            tubo([(x - 0.02 * d, 0.275, 0.12), (x - 0.02 * d, 0.27, -0.55)], 0.032, 7, 'TECIDO'),
        )
    a(
        'corpo',
        tubo([(0.40, 0.285, 0.12), (-0.36, 0.30, 0.15), (-1.12, 0.285, 0.12)], 0.036, 8, 'TECIDO'),
        quadro((-0.36, 0.30, -0.22), (-0.76, 0, 0), (0, 0, 0.36), 'TECIDO'),
        bloco((0.02, 0.245, 0.10), (0.17, 0.012, 0.055), 0.01, 'TECIDO', 40),
        bloco((-0.74, 0.245, 0.10), (0.17, 0.012, 0.055), 0.01, 'TECIDO', 40),
    )
    a(
        'corpo',
        bloco((-0.36, 0.175, 0.36), (0.125, 0.034, 0.014), 0.012, 'PLASTICO', 80),
        quadro((-0.36, 0.175, 0.345), (-0.115, 0, 0), (0, 0.027, 0), 'ESPELHO'),
        tubo([(-0.36, 0.20, 0.37), (-0.36, 0.28, 0.30)], 0.008, 5, 'PLASTICO'),
    )
    for x, d, z in ((0.68, 1, 0.66), (-1.42, -1, 0.72)):
        a(
            'corpo',
            bloco((x, -0.235, z), (0.095, 0.062, 0.04), 0.03, 'PLASTICO', 110),
            quadro((x, -0.235, z - 0.0415), (-0.066, 0, 0), (0, 0.038, 0), 'ESPELHO'),
        )
    u, w = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(0, 1, 10), indexing='ij')
    f = lambda s, t: np.stack(
        [
            -0.36 + s * (0.73 - 0.03 * t),
            -0.375
            - 0.11 * np.maximum(t, 0) ** 1.8
            - 0.055 * np.abs(s) ** 4
            + 0.012 * np.exp(-(((np.abs(s) - 0.62) / 0.07) ** 2)),
            0.97 + 1.0 * t - 0.10 * s * s * t,
        ],
        -1,
    )
    V = f(u, w).reshape(-1, 3)
    N = un(np.cross((f(u, w + 0.01) - f(u, w - 0.01)).reshape(-1, 3), (f(u + 0.01, w) - f(u - 0.01, w)).reshape(-1, 3)))
    i, j = np.meshgrid(np.arange(14), np.arange(9), indexing='ij')
    p = (i * 10 + j).ravel()
    a(
        'corpo',
        (
            'PINTURA',
            V,
            N * np.sign(N[:, 1:2]),
            np.concatenate([np.stack([p, p + 1, p + 11], 1), np.stack([p, p + 11, p + 10], 1)]),
        ),
    )
    a(
        'corpo',
        *[
            tubo([(x, -0.345, 0.955), (x - 0.30, -0.33, 0.945), (x - 0.60, -0.30, 0.93)], 0.007, 5, 'CABO')
            for x in (0.34, -0.34)
        ],
        bloco((-0.36, -0.37, 0.95), (0.76, 0.02, 0.05), 0.015, 'PLASTICO', 40),
    )
    for x in (-0.72,):
        a(
            'corpo',
            bloco((x, -0.34, -0.34), (0.23, 0.33, 0.075), 0.06, 'BANCO', 160),
            bloco((x, -0.70, -0.05), (0.24, 0.08, 0.26), 0.06, 'BANCO', 120),
            bloco((x, 0.10, -0.36), (0.12, 0.075, 0.045), 0.03, 'BANCO', 80),
        )
    # volante de três raios
    al = 0.42
    n = np.array([0, np.sin(al), -np.cos(al)])
    up = np.array([0, np.cos(al), np.sin(al)])
    R = np.stack([n, up, np.cross(n, up)], 1)
    c = np.array([0, -0.375, 0.43])
    r = [toro((0, 0, 0), 0.185, 0.0165, 40, 9, 'BORRACHA')]
    for t in (np.pi, np.pi * 0.5 - 0.12, -np.pi * 0.5 + 0.12):
        r.append(
            tubo(
                [(-0.02, 0.05 * np.cos(t), 0.05 * np.sin(t)), (-0.002, 0.178 * np.cos(t), 0.178 * np.sin(t))],
                [0.016, 0.011],
                6,
                'QUADRO',
            )
        )
    r.append(
        solido(
            lambda p: caixa(p, (-0.005, -0.01, 0), (0.022, 0.055, 0.065), 0.02),
            [-0.05, -0.09, -0.1],
            [0.04, 0.07, 0.1],
            0.011,
            'PLASTICO',
            140,
        )
    )
    r.append(leva(tubo([(-0.02, 0, 0), (-0.20, 0, 0)], 0.028, 8, 'PLASTICO'), np.eye(3)))
    a('volante', *[leva(x, R, c) for x in r])
    return P


def giroflex(q=0):
    a = [
        ('corpo', bloco((0, 1.448, -0.22), (0.56, 0.018, 0.10), 0.015, 'PLASTICO', 60)),
        ('corpo', bloco((0, 1.50, -0.22), (0.06, 0.038, 0.085), 0.02, 'ALUMINIO', 50)),
    ]
    return a + [('corpo', bloco((s * 0.32, 1.50, -0.22), (0.235, 0.042, 0.09), 0.03, 'SIRENE', 90)) for s in (1, -1)]


def letreiro(q=0):
    return [
        ('corpo', bloco((0, 1.505, -0.2), (0.17, 0.06, 0.07), 0.025, 'LAMPADA', 70)),
        ('corpo', bloco((0, 1.45, -0.2), (0.19, 0.012, 0.085), 0.01, 'PLASTICO', 40)),
    ]


def escada(q=0):
    P = [('corpo', bloco((0, 1.462, z), (0.60, 0.014, 0.018), 0.010, 'PLASTICO', 36)) for z in (0.02, -1.15)]
    P += [('corpo', bloco((s * 0.19, 1.50, -0.35), (0.013, 0.032, 1.62), 0.006, 'ALUMINIO', 24, 0.03)) for s in (1, -1)]
    P += [
        ('corpo', tubo([(0.19, 1.50, z), (-0.19, 1.50, z)], 0.013, 6, 'ALUMINIO')) for z in np.arange(-1.85, 1.2, 0.30)
    ]
    return P + [
        (
            'corpo',
            tubo([(-0.30, 1.47, z), (-0.21, 1.545, z), (0.21, 1.545, z + 0.02), (0.30, 1.47, z)], 0.006, 4, 'LANTERNA'),
        )
        for z in (0.05, -1.12)
    ]


def som(q=0):
    z = -1.86
    P = [
        ('corpo', bloco((0, 0.80, -1.45), (0.655, 0.36, 0.40), 0.02, 'PLASTICO', 60, 0.03)),
        ('corpo', bloco((0, 1.17, -1.45), (0.655, 0.012, 0.40), 0.008, 'ALUMINIO', 30, 0.03)),
    ]
    g = np.array([[0, 0, 1.0], [0, 1, 0], [-1, 0, 0]])
    for x in (0.34, -0.34):
        P += [
            (
                'corpo',
                leva(
                    torno(
                        (0, 0, 0),
                        [
                            (0.235, 0),
                            (0.23, 0.018),
                            (0.205, 0.014),
                            (0.195, 0.002),
                            (0.08, -0.055),
                            (0.075, -0.035),
                            (0.001, -0.022),
                        ],
                        24,
                        m,
                    ),
                    g,
                    (x, 0.76, z),
                ),
            )
            for m in ('BRILHO',)
        ] + [('corpo', leva(toro((0, 0, 0), 0.225, 0.010, 24, 6, 'CROMADO'), g, (x, 0.76, z - 0.012)))]
    return P + [
        (
            'corpo',
            leva(
                torno((0, 0, 0), [(0.062, 0), (0.058, 0.02), (0.02, -0.02), (0.001, -0.02)], 14, 'ALUMINIO'),
                g,
                (x, 1.075, z),
            ),
        )
        for x in (0.48, 0.17, -0.17, -0.48)
    ]


BICI = dict(
    carro=0,
    eixo=un(np.array([0, 0.9455, -0.3256])).round(5).tolist(),
    pe=[0, 0.33, 0.49],
    rodaF=[0, 0.33, 0.53],
    rodaT=[0, 0.33, -0.53],
    pedivela=[0, 0.30, -0.09],
    lado=[-0.87, 0.87, 0, 1.1],
    raio=1.3,
)
LISTA = dict(
    magrela=(magrela, 3, BICI, ['corpo', 'guidao', 'garfo', 'rodaF', 'rodaT', 'balanca', 'mola', 'pedivela']),
    **{
        n: (
            f,
            1,
            dict(carro=1, rodas=[[0, 0, 0]] * 4, raio=3.2, lado=[-2, 2, 0, 1.5], **x),
            ['corpo', '', '', '', '', '', '', 'volante'],
        )
        for n, f, x in (
            ('cabine', cabine, dict(volante=[0, -0.375, 0.43])),
            ('giroflex', giroflex, {}),
            ('letreiro', letreiro, {}),
            ('escada', escada, {}),
            ('som', som, {}),
        )
    },
)
if __name__ == '__main__':
    guard = sys.argv[1]
    for nome in sys.argv[2:] or LISTA:
        f, nv, meta, grupos = LISTA[nome]
        ns = []
        for q in range(nv):
            P = f(q)
            V = np.concatenate([p[1] for _, p in P])
            N = np.concatenate([p[2] for _, p in P])
            o = np.cumsum([0] + [len(p[1]) for _, p in P])
            I = np.concatenate([p[3] + k for (_, p), k in zip(P, o)])
            mt = np.concatenate([np.full(len(p[1]), M[p[0]]) for _, p in P])
            g = np.concatenate([np.full(len(p[1]), grupos.index(g)) for g, p in P])
            U = np.concatenate([p[4] if len(p) > 4 else np.zeros((len(p[1]), 2)) for _, p in P])
            ns.append(
                dict(
                    V=V,
                    N=un(N),
                    I=I,
                    M=mt,
                    G=g,
                    A=np.clip(
                        oclusao(
                            V,
                            un(N),
                            [(V, I)],
                            raios=(24, 14, 10)[q],
                            longe=0.3 if nome == 'magrela' else 0.45,
                            sobe=0.004,
                        ),
                        0.12,
                        1,
                    ),
                    U=U,
                )
            )
            print(nome, q, len(V), 'v', len(I), 't')
        pickle.dump((meta, ns), open(f'{guard}/x_{nome}.pkl', 'wb'))
