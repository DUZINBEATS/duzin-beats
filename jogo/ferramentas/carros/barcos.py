"""O que anda na água: o jet Lambari e a lancha Tucunaré. Desenho próprio, feito de campo de distância.
Medidas em metros: x = esquerda, y = altura (0 = linha da água), z = frente.
Uso: barcos.py <guardados>   (depois: lista.py <saida.bin> <guardados> --junta)"""

import sys, os, pickle
import bpy  # antes do mathutils

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from molde import *
from tela import oclusao
from extras import toro, leva, torno


def secao(t):
    """Metade da largura do casco conforme sobe da quilha (0) à borda (1): fundo em V até a quina, costado quase reto depois."""
    return np.where(
        t < 0.34, 0.87 * (np.maximum(t, 1e-4) / 0.34) ** 0.86, 0.87 + 0.13 * (np.clip(t - 0.34, 0, 1) / 0.66) ** 0.75
    )


def lado(f, y, z):
    """Onde o costado passa na altura y."""
    b, k, g = (perfil(q, z) for q in f[:3])
    t = np.clip((y - k) / np.maximum(g - k, 1e-3), 0, 1)
    w = np.clip((z - f[3]) / f[4], 0, 1)
    return b * (secao(t) * (1 - w) + t**0.62 * w)


def casco(p, f, zs):
    """Casco em V com quina. f = (meia largura, quilha, borda, onde a proa começa a afinar, em quanto). Negativo do lado de dentro."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    e = 0.004
    d = x - lado(f, y, z)
    gy = (lado(f, y + e, z) - lado(f, y - e, z)) / (2 * e)
    gz = (lado(f, y, z + e) - lado(f, y, z - e)) / (2 * e)
    return np.maximum(
        d / np.sqrt(1 + np.minimum(gy * gy, 30) + np.minimum(gz * gz, 9)),
        np.maximum(perfil(f[1], z) - y, np.maximum(zs[0] - z, z - zs[1])),
    )


def costado(f, zs, y0, y1, nz, nu, mat):
    """Chapa lisa do casco entre as alturas y0(z) e y1(z), dos dois lados, com a normal da própria curva."""
    z, u = np.meshgrid(np.linspace(*zs, nz), np.linspace(0, 1, nu), indexing='ij')
    e = 1e-3

    def ponto(z, u):
        z, u = np.clip(z, *zs), np.clip(u, 0, 1)
        a = y0(z)
        y = a + u * np.maximum(y1(z) - a, 1e-3)
        return np.stack([lado(f, y, z), y, z], -1)

    V = ponto(z, u).reshape(-1, 3)
    N = un(
        np.cross((ponto(z, u + e) - ponto(z, u - e)).reshape(-1, 3), (ponto(z + e, u) - ponto(z - e, u)).reshape(-1, 3))
    )
    N *= np.where(N[:, :1] < 0, -1, 1)
    i, j = np.meshgrid(np.arange(nz - 1), np.arange(nu - 1), indexing='ij')
    k = (i * nu + j).ravel()
    I = np.concatenate([np.stack([k, k + 1, k + nu + 1], 1), np.stack([k, k + nu + 1, k + nu], 1)])
    fc = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    m = (fc * N[I].mean(1)).sum(1) < 0
    I[m] = I[m][:, ::-1]
    return [(mat, V * [s, 1, 1], N * [s, 1, 1], I if s > 0 else I[:, ::-1]) for s in (1, -1)]


def espelho(f, z, y0, y1, nu, mat):
    """Espelho de popa: a tampa chata de trás."""
    y = np.linspace(y0(z), y1(z), nu)
    x = lado(f, y, np.full(nu, z))
    V = np.concatenate([np.stack([x, y, 0 * y + z], 1), np.stack([-x, y, 0 * y + z], 1)])
    i = np.arange(nu - 1)
    return (
        mat,
        V,
        np.tile([0, 0, -1.0], (2 * nu, 1)),
        np.concatenate([np.stack([i, i + nu + 1, i + 1], 1), np.stack([i, i + nu, i + nu + 1], 1)]),
    )


elipse = lambda p, c, r: (np.linalg.norm((p - np.array(c)) / np.array(r), axis=1) - 1) * min(r)


def friso(f, zs, alt, r, n, lados, mat, fora=0.004):
    """Borracha (ou filete) que corre pelo costado na altura alt(z), dos dois lados."""
    z = np.linspace(*zs, n)
    y = alt(z)
    x = lado(f, y, z)
    return [tubo(np.stack([s * (x + fora), y, z], 1), r, lados, mat) for s in (1, -1)]


def lambari(q):
    """Jet de dois lugares: casco com quina, vão para o pé, banco comprido e guidão alto."""
    P = []
    a = lambda g, *ps: P.extend((g, p) for p in ps)
    h = (0.022, 0.03, 0.05)[q]
    T = lambda *v: v[q]
    zs = (-1.5, 1.62)
    f = (
        [(-1.5, 0.53), (-1.0, 0.58), (-0.2, 0.60), (0.5, 0.55), (1.0, 0.42), (1.4, 0.20), (1.62, 0.012)],
        [(-1.5, -0.27), (0.3, -0.31), (0.9, -0.23), (1.3, -0.03), (1.62, 0.25)],
        [(-1.5, 0.25), (-0.6, 0.28), (0.4, 0.33), (1.0, 0.40), (1.62, 0.47)],
        0.55,
        0.75,
    )
    corte = lambda z: perfil(f[2], z) - 0.13 - 0.03 * np.clip(z, 0, 1.6)
    topo = lambda p: p[:, 1] - perfil(f[2], p[:, 2])
    quilha = lambda z: perfil(f[1], z)
    quina = lambda z: quilha(z) + 0.34 * (perfil(f[2], z) - quilha(z))
    nz = T(30, 16, 8)
    a(
        'corpo',
        *costado(f, zs, quilha, quina, nz, T(5, 3, 2), 'PINTURA2'),
        *costado(f, zs, quina, corte, nz, T(4, 3, 2), 'PINTURA2'),
        espelho(f, zs[0], quilha, corte, T(9, 6, 4), 'PINTURA2'),
    )
    pf = curva(
        [
            (-1.22, 0.10),
            (-1.12, 0.50, 0.06),
            (-0.98, 0.60, 0.05),
            (0.06, 0.575, 0.10),
            (0.26, 0.735, 0.10),
            (0.46, 0.80, 0.08),
            (0.74, 0.715, 0.3),
            (1.10, 0.565, 0.3),
            (1.46, 0.445, 0.08),
            (1.56, 0.32),
            (1.4, 0.10),
        ]
    )
    larg = [
        (-1.25, 0.13),
        (-1.0, 0.185),
        (0, 0.185),
        (0.2, 0.21),
        (0.45, 0.335),
        (0.75, 0.37),
        (1.05, 0.30),
        (1.35, 0.17),
        (1.6, 0.03),
    ]

    def miolo(p, r=0.075):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
        return rinter(
            sd(pf, z, y), (x - perfil(larg, z) * (1.04 - 0.30 * np.clip((y - 0.3) / 0.5, 0, 1) ** 2)) * 0.93, r
        )

    def cima(p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
        bn = rinter(rinter(casco(p, f, zs), topo(p), 0.035), corte(z) - y - 0.012, 0.008)
        vao = rinter(
            np.abs(x - 0.345) - 0.13,
            np.maximum(np.abs(z + 0.62) - 0.92, 0.155 + 0.05 * np.clip(z + 0.1, 0, 1) - y),
            0.02,
        )
        return smin(np.maximum(bn, -vao), np.maximum(miolo(p), corte(z) - y - 0.005), 0.035)

    a(
        'corpo',
        solido(cima, [-0.68, 0.02, -1.56], [0.68, 0.88, 1.70], h, 'PINTURA', T(2100, 560, 140), T(0.02, 0.05, 0.1)),
    )
    # banco em dois degraus, abraçando o pedestal
    bz = curva(
        [
            (-1.08, 0.50, 0.05),
            (-1.06, 0.72, 0.08),
            (-0.62, 0.745, 0.1),
            (-0.50, 0.675, 0.08),
            (0.12, 0.665, 0.12),
            (0.24, 0.71, 0.04),
            (0.27, 0.62, 0.04),
            (0.05, 0.545, 0.1),
            (-0.98, 0.565, 0.1),
        ]
    )
    a(
        'corpo',
        solido(
            lambda p: rinter(
                sd(bz, p[:, 2], p[:, 1]),
                np.abs(p[:, 0]) - 0.178 + 0.16 * np.clip(p[:, 1] - 0.62, 0, 1) - 0.02 * np.clip(-p[:, 2] - 0.5, 0, 0.2),
                0.055,
            ),
            [-0.24, 0.46, -1.14],
            [0.24, 0.80, 0.32],
            0.02,
            'BANCO',
            T(420, 130, 40),
            0.015,
        ),
    )
    a(
        'corpo',
        solido(
            lambda p: np.maximum(
                np.maximum(miolo(p) - 0.008, 0.60 - 0.10 * np.clip(p[:, 2] - 0.75, 0, 1) - p[:, 1]),
                np.maximum(np.abs(p[:, 0]) - 0.15 + 0.10 * np.clip(p[:, 2] - 0.6, 0, 1), 0.50 - p[:, 2]),
            ),
            [-0.2, 0.45, 0.45],
            [0.2, 0.85, 1.5],
            0.02,
            'BRILHO',
            T(200, 70, 20),
            0.02,
        ),
    )
    a(
        'corpo',
        *friso(f, (-1.49, 1.58), lambda z: corte(z) + 0.004, 0.028, T(30, 16, 8), T(7, 5, 3), 'PLASTICO', -0.004),
    )
    for s in (1, -1):
        a('corpo', quadro((s * 0.345, 0.163, -0.72), (0.115, 0, 0), (0, 0, -0.76), 'BORRACHA'))
    if q < 2:
        a(
            'corpo',
            tubo(
                [
                    (0.12, 0.60, -1.10),
                    (0.14, 0.74, -1.20),
                    (0.06, 0.765, -1.22),
                    (-0.06, 0.765, -1.22),
                    (-0.14, 0.74, -1.20),
                    (-0.12, 0.60, -1.10),
                ],
                0.014,
                T(7, 5),
                'CROMADO',
            ),
            tubo([(0, -0.06, -1.40), (0, -0.06, -1.60)], [0.11, 0.088], T(14, 8), 'ACO'),
            tubo([(0, -0.06, -1.585), (0, -0.06, -1.58)], [0.086, 0.002], T(14, 8), 'QUADRO'),
            bloco((0, 0.262, -1.36), (0.27, 0.012, 0.12), 0.01, 'BORRACHA', T(30, 14)),
        )
        for s in (1, -1):
            a(
                'corpo',
                solido(
                    lambda p: elipse(p, (s * 0.395, 0.72, 0.62), (0.085, 0.05, 0.06)),
                    [s * 0.395 - 0.1, 0.66, 0.54],
                    [s * 0.395 + 0.1, 0.78, 0.70],
                    0.014,
                    'PINTURA',
                    T(80, 28),
                ),
                quadro((s * 0.395, 0.72, 0.585), (-0.066, 0, 0), (0, 0.034, 0), 'ESPELHO'),
                tubo([(s * 0.27, 0.66, 0.60), (s * 0.35, 0.70, 0.62)], 0.016, 5, 'PLASTICO'),
            )
    L = T(9, 6, 4)
    a(
        'guidao',
        tubo([(0, 0.74, 0.40), (0, 0.955, 0.30)], [0.062, 0.046], L, 'PLASTICO'),
        bloco((0, 0.968, 0.275), (0.10, 0.032, 0.045), 0.03, 'PLASTICO', T(70, 24, 12)),
    )
    B = np.array(
        [(0.355, 0.975, 0.135), (0.25, 0.985, 0.19), (0.12, 0.975, 0.255), (0.04, 0.965, 0.28), (0, 0.965, 0.28)]
    )
    a(
        'guidao',
        tubo(np.concatenate([B, (B * [-1, 1, 1])[-2::-1]]), 0.0125, L, 'ACO'),
        *[tubo([(s * 0.225, 0.986, 0.20), (s * 0.36, 0.975, 0.132)], 0.0195, L, 'BORRACHA') for s in (1, -1)],
    )
    if q == 0:
        a(
            'guidao',
            quadro((0, 0.992, 0.247), (-0.05, 0, 0), (0, 0.012, 0.028), 'BRILHO'),
            *[
                tubo(
                    [(s * 0.19, 0.985, 0.235), (s * 0.26, 0.97, 0.235), (s * 0.34, 0.965, 0.185)], 0.006, 4, 'ALUMINIO'
                )
                for s in (1, -1)
            ],
        )
    return P


def tucunare(q):
    """Lancha de passeio de 6,6 m: poço aberto, sofá na popa, dois bancos, para-brisa, arco com toldo e solário."""
    P = []
    a = lambda g, *ps: P.extend((g, p) for p in ps)
    h = (0.045, 0.06, 0.085)[q]
    T = lambda *v: v[q]
    zs = (-3.2, 3.42)
    f = (
        [(-3.2, 1.06), (-2, 1.15), (0, 1.17), (1.4, 1.04), (2.4, 0.70), (3.0, 0.34), (3.42, 0.02)],
        [(-3.2, -0.36), (0.5, -0.40), (1.8, -0.32), (2.7, -0.03), (3.42, 0.52)],
        [(-3.2, 0.60), (-1, 0.64), (1, 0.72), (2.4, 0.82), (3.42, 0.92)],
        0.9,
        1.9,
    )
    borda = lambda z: perfil(f[2], z)
    poco = lambda p, e=0: caixa(p, (0, 0.86, -0.55), (0.86 + e, 0.66 + e, 1.95 + e), 0.16 + e)
    lo, hi = [-1.28, -0.5, -3.3], [1.28, 1.05, 3.55]
    meia = lambda z: np.maximum(0.03 + 0.05 * np.clip(z, 0, 3), perfil(f[1], z) + 0.002)
    quilha = lambda z: perfil(f[1], z)
    quina = lambda z: np.minimum(quilha(z) + 0.34 * (borda(z) - quilha(z)), meia(z))
    nz = T(32, 16, 8)
    cinta = lambda z: borda(z) - 0.09
    a(
        'corpo',
        *costado(f, zs, quilha, quina, nz, T(5, 3, 2), 'PINTURA2'),
        *costado(f, zs, quina, meia, nz, T(3, 2, 2), 'PINTURA2'),
        espelho(f, zs[0], quilha, meia, T(7, 5, 3), 'PINTURA2'),
    )
    a(
        'corpo',
        *costado(f, zs, meia, cinta, nz, T(5, 3, 2), 'PINTURA'),
        espelho(f, zs[0], meia, cinta, T(5, 3, 2), 'PINTURA'),
    )
    a(
        'corpo',
        solido(
            lambda p: np.maximum(
                np.minimum(
                    np.maximum(
                        rinter(casco(p, f, zs) - 0.004, p[:, 1] - borda(p[:, 2]), 0.035),
                        borda(p[:, 2]) - 0.115 - p[:, 1],
                    ),
                    np.maximum(
                        np.maximum(poco(p, T(0.045, 0.045, 0.08)), casco(p, f, zs) + 0.02),
                        p[:, 1] - borda(p[:, 2]) + 0.03,
                    ),
                ),
                -poco(p),
            ),
            lo,
            hi,
            T(0.045, 0.045, 0.07),
            'PINTURA2',
            T(1500, 430, 130),
            T(0.025, 0.06, 0.12),
        ),
    )
    a(
        'corpo',
        quadro((0, 0.212, -0.55), (0.76, 0, 0), (0, 0, -1.80), 'TECIDO'),
        *friso(f, (-3.19, 3.36), lambda z: borda(z) - 0.10, 0.034, T(32, 16, 8), T(7, 5, 3), 'PLASTICO', 0.002),
        *friso(f, (-3.19, 3.05), lambda z: meia(z) - 0.01, 0.012, T(26, 14, 6), 4, 'PINTURA2', 0.002),
    )
    # sofá, bancos, painel
    W, B1 = 'ESTOFADO', 'LONA'
    b = lambda c, m, r, mat, n: bloco(c, m, r, mat, T(*n))
    a(
        'corpo',
        b((0, 0.41, -2.02), (0.80, 0.17, 0.32), 0.07, W, (120, 50, 14)),
        b((0, 0.74, -2.36), (0.80, 0.22, 0.085), 0.06, B1, (90, 40, 14)),
    )
    for s in (1, -1):
        a(
            'corpo',
            b((s * 0.46, 0.47, 0.02), (0.25, 0.09, 0.25), 0.06, W, (90, 40, 12)),
            b((s * 0.46, 0.79, -0.20), (0.245, 0.28, 0.07), 0.06, B1, (90, 40, 12)),
            b((s * 0.46, 0.30, 0.02), (0.08, 0.11, 0.08), 0.02, 'ACO', (24, 12, 12)),
        )
    a(
        'corpo',
        b((-0.46, 0.60, 0.95), (0.32, 0.33, 0.19), 0.08, 'PINTURA2', (110, 50, 14)),
        b((0.50, 0.52, 1.0), (0.28, 0.24, 0.15), 0.06, 'PINTURA2', (80, 36, 12)),
        b((-0.46, 0.905, 0.80), (0.27, 0.045, 0.07), 0.03, 'BRILHO', (50, 24, 12)),
    )
    a(
        'corpo',
        b((0, 0.80, 2.0), (0.42, 0.06, 0.50), 0.05, B1, (90, 40, 12)),
        b((0, 0.655, -2.82), (0.74, 0.06, 0.28), 0.05, B1, (90, 40, 12)),
        b((0, 0.13, -3.42), (0.88, 0.04, 0.27), 0.035, 'PINTURA2', (60, 30, 12)),
        b((0, 0.172, -3.42), (0.80, 0.006, 0.21), 0.005, 'TECIDO', (30, 14, 12)),
    )
    # para-brisa curvo com moldura
    n = T(15, 9, 5)
    u = np.linspace(-1, 1, n)
    pe = np.stack([0.98 * u, 0.70 + 0 * u, 1.45 - 0.52 * np.abs(u) ** 2.4], 1)
    al = np.stack([0.88 * u, 1.10 - 0.06 * np.abs(u) ** 3, 1.10 - 0.46 * np.abs(u) ** 2.4], 1)
    for s in (1, -1):
        V = np.concatenate([pe, al])
        i = np.arange(n - 1)
        I = np.concatenate([np.stack([i, i + 1, i + 1 + n], 1), np.stack([i, i + 1 + n, i + n], 1)])
        N = un(np.stack([V[:, 0] * 0.55, 0 * V[:, 0] + 0.55, 0 * V[:, 0] + 0.8], 1))
        fc = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
        I = np.where(((fc * N[I[:, 0]]).sum(1) < 0)[:, None], I[:, ::-1], I)
        a('corpo', ('ACRILICO', V + N * 0.006 * s, N * s, I if s > 0 else I[:, ::-1]))
    a('corpo', tubo(al, 0.018, T(6, 4, 3), 'ALUMINIO'), tubo(pe, 0.022, T(5, 4, 3), 'PLASTICO'))
    # arco e toldo
    for z, k in ((-0.95, -0.25), (-1.35, -0.10)):
        a(
            'corpo',
            tubo(
                [
                    (1.05, 0.60, z),
                    (1.0, 1.2, z + k * 0.5),
                    (0.86, 1.80, z + k),
                    (0.60, 1.93, z + k),
                    (0, 1.96, z + k),
                    (-0.60, 1.93, z + k),
                    (-0.86, 1.80, z + k),
                    (-1.0, 1.2, z + k * 0.5),
                    (-1.05, 0.60, z),
                ],
                T(0.028, 0.03, 0.035),
                T(7, 5, 3),
                'ALUMINIO',
            ),
        )
    m = T(11, 5, 3)
    u, w = np.meshgrid(np.linspace(-1, 1, m), np.linspace(0, 1, 7), indexing='ij')
    X, Z = u * 0.98, -2.05 + w * 2.55
    Y = 2.0 - 0.13 * np.abs(u) ** 2.6 - 0.035 * np.cos(w * np.pi * 4) - 0.10 * (np.abs(w - 0.5) * 2) ** 6
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(6), indexing='ij')
    k = (i * 7 + j).ravel()
    I = np.concatenate([np.stack([k, k + 1, k + 8], 1), np.stack([k, k + 8, k + 7], 1)])
    N = un(np.stack([u * 0.32, 1 + 0 * u, (w - 0.5) * 0.3], -1).reshape(-1, 3))
    a('corpo', ('LONA', V, N, I), ('LONA', V - N * 0.015, -N, I[:, ::-1]))
    if q < 2:
        z = np.linspace(1.55, 3.32, 9)
        bx, g = perfil(f[0], z), perfil(f[2], z)
        up = np.array([0, 0.20, 0.27, 0.29, 0.30, 0.30, 0.30, 0.29, 0.26])
        for s in (1, -1):
            a(
                'corpo',
                tubo(np.stack([s * np.maximum(bx - 0.05, 0), g + up, z], 1), 0.013, T(6, 4), 'CROMADO'),
                *[
                    tubo(
                        [(s * max(bx[k] - 0.05, 0), g[k] - 0.01, z[k]), (s * max(bx[k] - 0.05, 0), g[k] + up[k], z[k])],
                        0.011,
                        4,
                        'CROMADO',
                    )
                    for k in (2, 4, 6)
                ],
            )
        a(
            'corpo',
            tubo(
                [(0.36, 0.15, -3.60), (0.36, 0.52, -3.62), (0.14, 0.52, -3.62), (0.14, 0.15, -3.60)],
                0.014,
                T(6, 4),
                'CROMADO',
            ),
            *[
                tubo(
                    [
                        (s * 0.80, 0.60, -3.05),
                        (s * 0.80, 0.80, -3.05),
                        (s * 0.80, 0.80, -2.62),
                        (s * 0.80, 0.60, -2.62),
                    ],
                    0.013,
                    5,
                    'CROMADO',
                )
                for s in (1, -1)
            ],
            *[
                tubo(
                    [(s * 0.86, 0.72, z), (s * 0.86, 0.78, z), (s * 0.86, 0.78, z + 0.16), (s * 0.86, 0.72, z + 0.16)],
                    0.010,
                    4,
                    'CROMADO',
                )
                for s in (1, -1)
                for z in (1.2,)
            ],
        )
    al_ = 0.42
    nn = np.array([0, np.sin(al_), -np.cos(al_)])
    upv = np.array([0, np.cos(al_), np.sin(al_)])
    R = np.stack([nn, upv, np.cross(nn, upv)], 1)
    c = np.array([-0.46, 0.93, 0.66])
    r = [toro((0, 0, 0), 0.165, 0.014, T(24, 14, 8), T(7, 5, 3), 'BORRACHA')]
    for t in (np.pi, np.pi * 0.4, -np.pi * 0.4):
        r.append(
            tubo(
                [(-0.02, 0.02 * np.cos(t), 0.02 * np.sin(t)), (-0.002, 0.16 * np.cos(t), 0.16 * np.sin(t))],
                0.012,
                5,
                'CROMADO',
            )
        )
    a('volante', *[leva(x, R, c) for x in r])
    return P


LISTA = dict(
    lambari=(
        lambari,
        3,
        dict(
            carro=0,
            eixo=un(np.array([0, 0.955 - 0.74, 0.30 - 0.40])).round(5).tolist(),
            pe=[0, 0.74, 0.40],
            rodaF=[0, 0, 1],
            rodaT=[0, 0, -1],
            lado=[-1.6, 1.6, -0.2, 1.0],
            raio=2.0,
        ),
        ['corpo', 'guidao', 'garfo', 'rodaF', 'rodaT', 'balanca', 'mola', 'pedivela'],
    ),
    tucunare=(
        tucunare,
        3,
        dict(carro=1, rodas=[[0, 0, 0]] * 4, raio=4.2, lado=[-3.6, 3.4, -0.2, 1.0], volante=[-0.46, 0.93, 0.66]),
        ['corpo', '', '', '', '', '', '', 'volante'],
    ),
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
                            longe=0.45 if nome == 'lambari' else 0.9,
                            sobe=0.006,
                        ),
                        0.16,
                        1,
                    ),
                    U=U,
                )
            )
            print(nome, q, len(V), 'v', len(I), 't')
        pickle.dump((meta, ns), open(f'{guard}/x_{nome}.pkl', 'wb'))
