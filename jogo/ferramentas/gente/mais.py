"""Mais acessórios: capacete, mochila, bag de entrega, avental, celular, copo, cavaquinho, Bíblia, chinelo, bola, caixa. Uso: mais.py <peça> <roupas> <saída>"""

import os, sys
from props import *
import props, exporta, roupas

MAO_E, MAO_D = 6, 9
E3 = np.eye(3)


def naMao(lado, frente=0.0, alem=0.075, palma=0.022):
    """Centro da mão fechada em repouso e referencial (ao longo dos dedos, para a frente, para fora)."""
    o, d, fr, fora = noPulso(lado, SK['ante'])
    return o + d * alem - fora * palma + fr * frente, d, fr, fora


def capacete():
    c = Coisa()
    o = np.array([0, 1.695, 0.022])
    R = np.array([0.128, 0.150, 0.158])

    def f(u, v):
        a = (u - 0.5) * 2 * np.pi
        e = np.pi / 2 - v * (np.pi / 2 + 0.92)
        q = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1)
        fr = np.maximum(np.cos(a), 0)
        b = np.clip((v - 0.62) / 0.38, 0, 1)
        k = 1 + 0.10 * fr**3 * b - 0.05 * (1 - fr) * b
        return o + q * R * k[..., None] - np.array([0, 1, 0]) * (0.030 * b * fr)[..., None]

    vis = lambda u, v: np.where(
        (np.abs(u - 0.5) < 0.235) & (v > 0.435) & (v < 0.665),
        1.0,
        np.where((v > 0.93) | ((np.abs(u - 0.5) < 0.262) & (v > 0.40) & (v < 0.70)), 0.5, 0.0),
    )
    c.grade(f, 52, 30, m=vis)
    c.I[-1] = c.I[-1][:, ::-1]
    b = f(*np.meshgrid(np.linspace(0, 1, 53), [1.0]))[0]
    c.tubo(b[:-1], 0.009, 6, fecha=True, m=0.5)
    r = fecha(c, longe=0.03)
    r['ao'] = np.maximum(r['ao'], 0.7)
    return r


def _alcas(c, s, larg=0.022, w_=PEITO_):
    for sg in (1, -1):
        P, D = [], []
        for t in np.linspace(0, 1, 22):  # das costas, por cima do ombro, até debaixo do braço
            a = np.interp(t, [0, 0.35, 0.55, 0.8, 1], [2.9, 2.6, 1.2, 0.35, -0.25])
            x = np.interp(t, [0, 0.4, 0.7, 1], [0.085, 0.098, 0.100, 0.135]) * sg
            eixo = np.array([x, np.interp(t, [0, 0.4, 0.75, 1], [1.33, 1.40, 1.33, 1.13]), 0.0])
            d = np.array(
                [
                    0,
                    np.sin(np.clip(np.interp(t, [0, 0.25, 0.5, 0.75, 1], [0.2, 1.2, 1.5, 0.2, 0]), 0, 1.5)),
                    -1 if t < 0.38 else 1,
                ]
            )
            d = np.array(
                [
                    sg * 0.55 * (t > 0.8),
                    np.interp(t, [0, 0.3, 0.45, 0.6, 0.8, 1], [0.2, 1.6, 6.0, 1.2, 0.1, 0]),
                    -1.0 if t < 0.45 else 1.0,
                ]
            )
            p, q = s.fora(eixo, d, 0.30)
            P.append(p)
            D.append(q)
        P = suaviza(np.array(P), 5) + np.array(D) * 0.007
        c.tubo(P, larg, 6, achata=0.24, cima=np.array(D), osso=PEITO_, m=0.5)


def mochila():
    s = Pele_(['camisetaH', 'moletomH'])
    c = Coisa()
    y, z = 1.225, -0.205
    dob = lambda P: P * [1, 1, 1] - np.stack([P[..., 0] * 0, P[..., 1] * 0, 0.25 * P[..., 0] ** 2 * 6], -1)
    c.caixa((0, y, z), (0.150, 0.205, 0.072), 0.045, osso=PEITO_, osso2=1, w=0.7, m=0.0, dobra=None, seg=5)
    c.caixa((0, y - 0.055, z - 0.078), (0.112, 0.098, 0.022), 0.020, osso=PEITO_, osso2=1, w=0.7, m=0.0, seg=4)
    t = np.linspace(-1, 1, 13)
    c.tubo(
        np.stack([t * 0.100, y + 0.028 + 0.006 * (1 - t**2), np.full(13, z - 0.101)], 1),
        0.0035,
        5,
        osso=PEITO_,
        osso2=1,
        w=0.7,
        m=1.0,
    )
    a = np.linspace(0.15, np.pi - 0.15, 17)
    c.tubo(
        np.stack([0.146 * np.cos(a), y + 0.06 + 0.142 * np.sin(a) ** 0.7, np.full(17, z - 0.034)], 1),
        0.0035,
        5,
        osso=PEITO_,
        osso2=1,
        w=0.7,
        m=1.0,
    )
    _alcas(c, s)
    return fecha(c, longe=0.08)


def bag():
    """Caixa térmica de entrega, nas costas."""
    s = Pele_(['camisetaH', 'moletomH'])
    c = Coisa()
    y, z = 1.245, -0.320
    c.caixa((0, y, z), (0.215, 0.230, 0.185), 0.018, osso=PEITO_, osso2=1, w=0.7, m=0.0, seg=4)
    for yy in (y + 0.150, y - 0.205):
        c.caixa((0, yy, z), (0.2175, 0.010, 0.1875), 0.003, osso=PEITO_, osso2=1, w=0.7, m=0.5, seg=2)
    for sx in (-1, 1):
        c.caixa((sx * 0.2165, y - 0.02, z), (0.0015, 0.12, 0.012), 0.0012, osso=PEITO_, osso2=1, w=0.7, m=1.0, seg=2)
    _alcas(c, s, 0.026)
    r = fecha(c, longe=0.08)
    # uvP: estampa nas costas da bag
    k = r['N'][:, 2] < -0.8
    r['uvP'] = np.where(k[:, None], np.stack([-r['V'][:, 0] / 0.43 + 0.5, (r['V'][:, 1] - y) / 0.43 + 0.5], 1), 0)
    return r


def avental():
    s = Pele_(['camisetaH', 'bermudaH'])
    c = Coisa()
    nu, nv = 14, 22
    P = np.zeros((nv + 1, nu + 1, 3))
    for j, i in np.ndindex(nv + 1, nu + 1):
        v, u = j / nv, i / nu * 2 - 1
        y = 1.355 - v * 0.78
        larg = np.interp(v, [0, 0.30, 0.42, 1], [0.085, 0.115, 0.185, 0.195])
        a = u * larg / 0.16
        d = np.array([np.sin(a), 0, np.cos(a)])
        p, _ = s.fora(np.array([0, max(y, 0.80), 0]), d, 0.34)
        p = p.copy()
        p[1] = y
        P[j, i] = p + d * (0.009 + 0.02 * max(0, v - 0.55))
    for _ in range(3):
        Q = P.copy()
        Q[1:-1, 1:-1] = P[1:-1, 1:-1] * 0.4 + (P[2:, 1:-1] + P[:-2, 1:-1] + P[1:-1, 2:] + P[1:-1, :-2]) * 0.15
        P = Q
    c.grade(
        lambda u, v: P,
        nu,
        nv,
        osso=QUAD_,
        osso2=PEITO_,
        w=lambda u, v: np.clip((1.355 - v * 0.78 - 0.95) / 0.3, 0, 1),
        m=0.0,
    )
    c.I[-1] = c.I[-1][:, ::-1]
    t = np.linspace(0, 1, 15)
    a = np.pi * t
    c.tubo(
        np.stack(
            [
                0.083 * np.cos(a),
                1.355 + 0.135 * np.sin(a) ** 0.8,
                np.interp(t, [0, 0.3, 0.5, 0.7, 1], [0.125, 0.02, -0.07, 0.02, 0.125]),
            ],
            1,
        ),
        0.0055,
        5,
        achata=0.4,
        osso=PEITO_,
        m=0.5,
    )
    r = fecha(c, longe=0.06)
    r['uvP'] = np.stack([r['V'][:, 0] / 0.34 + 0.5, (r['V'][:, 1] - 1.02) / 0.34 + 0.5], 1)
    return r


def celular():
    c = Coisa()
    p, d, fr, fora = naMao(-1, 0.015, 0.085, 0.034)
    X, Y = fr, -d
    Z = np.cross(X, Y)
    c.caixa(p, (0.0365, 0.078, 0.0042), 0.004, [X, Y, Z], seg=3, osso=MAO_D, m=0.0)
    q = p + Z * 0.0046 * (1 if Z @ -fora > 0 else 1)
    s = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * [0.033, 0.073]
    for sg in (1, -1):
        V = p + sg * Z * 0.00455 + s[:, :1] * X + s[:, 1:] * Y
        c.poe(
            V,
            s / 0.15 + 0.5,
            np.array([[0, 1, 2], [0, 2, 3]]) if sg > 0 else np.array([[2, 1, 0], [3, 2, 0]]),
            osso=MAO_D,
            m=1.0 if sg > 0 else 0.5,
        )
    return fecha(c, ao=False)


def copo():
    c = Coisa()
    p, d, fr, fora = naMao(-1, 0.005, 0.080, 0.036)
    a = fr
    X, Y = d, fora
    c.grade(
        lambda u, v: p
        + a * ((v - 0.5) * 0.115)[..., None]
        + (X * np.cos(u * 6.2832)[..., None] + Y * np.sin(u * 6.2832)[..., None]) * (0.026 + 0.008 * v)[..., None],
        14,
        3,
        osso=MAO_D,
        m=0.0,
    )
    c.grade(
        lambda u, v: p
        + a * 0.043
        + (X * np.cos(u * 6.2832)[..., None] + Y * np.sin(u * 6.2832)[..., None]) * (0.0325 * v)[..., None],
        14,
        1,
        osso=MAO_D,
        m=1.0,
    )
    return fecha(c, ao=False)


def biblia():
    c = Coisa()
    p, d, fr, fora = naMao(1, 0.0, 0.060, 0.040)
    X, Y = d, fr
    Z = np.cross(X, Y)
    c.caixa(p, (0.100, 0.070, 0.018), 0.003, [X, Y, Z], seg=2, osso=MAO_E, m=0.0)
    c.caixa(p + Y * 0.003, (0.097, 0.069, 0.0145), 0.001, [X, Y, Z], seg=2, osso=MAO_E, m=1.0)
    return fecha(c, ao=False)


def cavaco():
    """Cavaquinho no peito, braço para a esquerda de quem toca."""
    c = Coisa()
    o = np.array([-0.055, 1.12, 0.235])
    X = un(np.array([0.93, 0.34, -0.12]))
    Z = un(np.array([0.10, 0.05, 1.0]))
    Y = un(np.cross(Z, X))
    Z = np.cross(X, Y)
    n = 36
    a = np.linspace(0, 2 * np.pi, n + 1)

    def ra(t):
        x = -np.cos(t) * 0.135
        y = np.sin(t)
        cint = 1 - 0.20 * np.exp(-(((x - 0.015) / 0.035) ** 2))
        bojo = np.interp(x, [-0.135, -0.06, 0.02, 0.08, 0.135], [0.55, 0.096, 0.070, 0.074, 0.45])
        return (
            x,
            np.sign(y)
            * np.minimum(
                np.abs(y) * np.interp(x, [-0.135, -0.06, 0.02, 0.08, 0.135], [0.098, 0.098, 0.078, 0.076, 0.076]), 1
            )
            * cint,
        )

    x, y = ra(a)
    C = lambda h, k=1.0: o + np.outer(x * k, X) + np.outer(y * k, Y) + Z * h
    c.grade(lambda u, v: np.stack([C(-0.030), C(0.030)]), n, 1, osso=PEITO_, m=0.5)
    c.grade(lambda u, v: np.stack([C(0.030, 1e-3), C(0.030)]), n, 1, osso=PEITO_, m=0.0)
    c.grade(lambda u, v: np.stack([C(-0.030), C(-0.030, 1e-3)]), n, 1, osso=PEITO_, m=0.5)
    t = np.linspace(0, 2 * np.pi, 21)
    bo = o + Z * 0.0306 + X * 0.030
    c.grade(
        lambda u, v: np.stack(
            [bo + 0 * np.outer(t, X), bo + np.outer(np.cos(t) * 0.022, X) + np.outer(np.sin(t) * 0.022, Y)]
        ),
        20,
        1,
        osso=PEITO_,
        m=1.0,
    )
    c.caixa(o + X * 0.235 + Z * 0.030, (0.115, 0.014, 0.008), 0.004, [X, Y, Z], seg=3, osso=PEITO_, m=0.5)
    c.caixa(o + X * 0.205 + Z * 0.0395, (0.150, 0.0135, 0.0015), 0.001, [X, Y, Z], seg=2, osso=PEITO_, m=1.0)
    c.caixa(o + X * 0.385 + Z * 0.026, (0.040, 0.022, 0.006), 0.003, [X, Y, Z], seg=2, osso=PEITO_, m=0.5)
    c.caixa(o - X * 0.072 + Z * 0.034, (0.006, 0.030, 0.004), 0.001, [X, Y, Z], seg=2, osso=PEITO_, m=1.0)
    for k in (-0.0075, -0.0025, 0.0025, 0.0075):
        c.tubo(
            np.stack([o - X * 0.072 + Z * 0.0395 + Y * k, o + X * 0.37 + Z * 0.042 + Y * k]),
            0.0007,
            3,
            osso=PEITO_,
            m=0.5,
        )
    return fecha(c, longe=0.03)


def chinelo():
    z = np.load(os.path.join(SAIDA, 'pesH.npz'))
    V = z['V']
    I = z['I']
    from mathutils.bvhtree import BVHTree

    B = BVHTree.FromPolygons(V.tolist(), I.tolist())
    c = Coisa()
    for sg, o in ((1, 12), (-1, 15)):
        q = V[(V[:, 0] * sg > 0) & (V[:, 1] < 0.035)]
        ce = q.mean(0)
        a = np.linspace(0, 2 * np.pi, 33)[:-1]
        r = (
            np.array(
                [
                    np.max(
                        (q[:, [0, 2]] - ce[[0, 2]]) @ [np.sin(t), np.cos(t)]
                        - 25 * np.abs((q[:, [0, 2]] - ce[[0, 2]]) @ [np.cos(t), -np.sin(t)]) ** 2
                    )
                    for t in a
                ]
            )
            + 0.007
        )
        for _ in range(3):
            r = r * 0.5 + (np.roll(r, 1) + np.roll(r, -1)) * 0.25
        L = np.stack([ce[0] + np.sin(a) * r, 0 * a, ce[2] + np.cos(a) * r], 1)
        f = lambda h, k=1.0: np.vstack([(L - ce * [1, 0, 1]) * k + ce * [1, 0, 1] + [0, h, 0]] * 1)
        g = lambda *hs: np.stack([np.vstack([f(*h), f(*h)[:1]]) for h in hs])
        e = dict(osso=o, m=0.0)
        c.grade(
            lambda u, v: g((0.000, 0.97), (0.004, 1.0), (0.013, 1.0), (0.016, 0.97), (0.0165, 1e-3)),
            32,
            4,
            osso=o,
            m=lambda u, v: np.where(v > 0.7, 0.5, 0.0),
        )
        c.I[-1] = (
            c.I[-1]
            if np.cross(*(np.diff(np.concatenate(c.V[-1:])[c.I[-1][40] - c.I[-1].min()], axis=0)))[1] > -9
            else c.I[-1][:, ::-1]
        )
        dedo = np.array([ce[0] - sg * 0.010, 0.0, ce[2] + 0.078])
        for lado in (0.038, -0.036):
            P = []
            for t in np.linspace(0, 1, 9):
                x, zz = dedo[0] + lado * t, dedo[2] - 0.092 * t**1.15
                h = B.ray_cast([x, 0.3, zz], [0, -1, 0], 0.32)[0]
                P.append([x, (h[1] if h is not None else 0.02) + 0.003 if t < 0.93 else 0.014, zz])
            c.tubo(
                suaviza(np.array(P), 2),
                np.linspace(0.0045, 0.0075, 9),
                5,
                achata=0.45,
                cima=np.tile([0, 1.0, 0], (9, 1)),
                osso=o,
                m=1.0,
            )
    return fecha(c, longe=0.03)


def bola():
    c = Coisa()
    c.grade(
        lambda u, v: np.stack(
            [np.sin(u * 6.2832) * np.sin(v * np.pi), np.cos(v * np.pi), np.cos(u * 6.2832) * np.sin(v * np.pi)], -1
        )
        * 0.11,
        20,
        12,
        osso=0,
        m=0.0,
    )
    c.I[-1] = c.I[-1][:, ::-1]
    r = fecha(c, ao=False)
    r['N'] = un(r['V'])
    return r


def caixa():
    c = Coisa()
    c.caixa((0, 0.085, 0), (0.155, 0.085, 0.155), 0.006, osso=0, m=0.0, seg=2)
    c.caixa((0, 0.086, 0), (0.014, 0.0868, 0.1568), 0.001, osso=0, m=0.5, seg=2)
    c.caixa((0, 0.086, 0), (0.1568, 0.0868, 0.014), 0.001, osso=0, m=0.5, seg=2)
    return fecha(c, ao=False)


FEITOS = dict(
    capaceteH=capacete,
    mochilaH=mochila,
    bagH=bag,
    aventalH=avental,
    celularH=celular,
    copoH=copo,
    bibliaM=biblia,
    cavacoH=cavaco,
    chineloH=chinelo,
    bolaH=bola,
    caixaH=caixa,
)
if __name__ == '__main__':
    nome, exporta.ROUPAS, SAIDA = sys.argv[1:4]
    roupas.PASTA = exporta.ROUPAS
    props.SAIDA = SAIDA
    r = FEITOS[nome]()
    f = np.cross(r['V'][r['I'][:, 1]] - r['V'][r['I'][:, 0]], r['V'][r['I'][:, 2]] - r['V'][r['I'][:, 0]])
    np.savez(os.path.join(SAIDA, nome + '.npz'), **r)
    print('pronta', nome, len(r['V']), 'v', len(r['I']), 't', r['V'].min(0).round(2), r['V'].max(0).round(2))
