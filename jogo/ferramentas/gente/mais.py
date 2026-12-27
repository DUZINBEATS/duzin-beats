"""Mais acessórios: capacete, mochila, bag de entrega, avental, celular, copo, cavaquinho, Bíblia, chinelo, bola, caixa. Uso: mais.py <peça> <roupas> <saída>"""
import os, sys
from props import *
import props, exporta, roupas

MAO_E, MAO_D = 6, 9
E3 = np.eye(3)


def naMao(lado, frente=.0, alem=.075, palma=.022):
    """Centro da mão fechada em repouso e referencial (ao longo dos dedos, para a frente, para fora)."""
    o, d, fr, fora = noPulso(lado, SK['ante']); return o + d * alem - fora * palma + fr * frente, d, fr, fora


def capacete():
    c = Coisa(); o = np.array([0, 1.695, .022]); R = np.array([.128, .150, .158])
    def f(u, v):
        a = (u - .5) * 2 * np.pi; e = np.pi / 2 - v * (np.pi / 2 + .92); q = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1); fr = np.maximum(np.cos(a), 0); b = np.clip((v - .62) / .38, 0, 1); k = 1 + .10 * fr ** 3 * b - .05 * (1 - fr) * b; return o + q * R * k[..., None] - np.array([0, 1, 0]) * (.030 * b * fr)[..., None]
    vis = lambda u, v: np.where((np.abs(u - .5) < .235) & (v > .435) & (v < .665), 1., np.where((v > .93) | ((np.abs(u - .5) < .262) & (v > .40) & (v < .70)), .5, 0.))
    c.grade(f, 52, 30, m=vis); c.I[-1] = c.I[-1][:, ::-1]; b = f(*np.meshgrid(np.linspace(0, 1, 53), [1.]))[0]; c.tubo(b[:-1], .009, 6, fecha=True, m=.5); r = fecha(c, longe=.03); r['ao'] = np.maximum(r['ao'], .7); return r


def _alcas(c, s, larg=.022, w_=PEITO_):
    for sg in (1, -1):
        P, D = [], []
        for t in np.linspace(0, 1, 22):  # das costas, por cima do ombro, até debaixo do braço
            a = np.interp(t, [0, .35, .55, .8, 1], [2.9, 2.6, 1.2, .35, -.25]); x = np.interp(t, [0, .4, .7, 1], [.085, .098, .100, .135]) * sg; eixo = np.array([x, np.interp(t, [0, .4, .75, 1], [1.33, 1.40, 1.33, 1.13]), 0.]); d = np.array([0, np.sin(np.clip(np.interp(t, [0, .25, .5, .75, 1], [.2, 1.2, 1.5, .2, 0]), 0, 1.5)), -1 if t < .38 else 1]); d = np.array([sg * .55 * (t > .8), np.interp(t, [0, .3, .45, .6, .8, 1], [.2, 1.6, 6., 1.2, .1, 0]), -1. if t < .45 else 1.]); p, q = s.fora(eixo, d, .30); P.append(p); D.append(q)
        P = suaviza(np.array(P), 5) + np.array(D) * .007; c.tubo(P, larg, 6, achata=.24, cima=np.array(D), osso=PEITO_, m=.5)


def mochila():
    s = Pele_(['camisetaH', 'moletomH']); c = Coisa(); y, z = 1.225, -.205; dob = lambda P: P * [1, 1, 1] - np.stack([P[..., 0] * 0, P[..., 1] * 0, .25 * P[..., 0] ** 2 * 6], -1); c.caixa((0, y, z), (.150, .205, .072), .045, osso=PEITO_, osso2=1, w=.7, m=0., dobra=None, seg=5); c.caixa((0, y - .055, z - .078), (.112, .098, .022), .020, osso=PEITO_, osso2=1, w=.7, m=0., seg=4)
    t = np.linspace(-1, 1, 13); c.tubo(np.stack([t * .100, y + .028 + .006 * (1 - t ** 2), np.full(13, z - .101)], 1), .0035, 5, osso=PEITO_, osso2=1, w=.7, m=1.); a = np.linspace(.15, np.pi - .15, 17); c.tubo(np.stack([.146 * np.cos(a), y + .06 + .142 * np.sin(a) ** .7, np.full(17, z - .034)], 1), .0035, 5, osso=PEITO_, osso2=1, w=.7, m=1.)
    _alcas(c, s); return fecha(c, longe=.08)


def bag():
    """Caixa térmica de entrega, nas costas."""
    s = Pele_(['camisetaH', 'moletomH']); c = Coisa(); y, z = 1.245, -.320; c.caixa((0, y, z), (.215, .230, .185), .018, osso=PEITO_, osso2=1, w=.7, m=0., seg=4)
    for yy in (y + .150, y - .205): c.caixa((0, yy, z), (.2175, .010, .1875), .003, osso=PEITO_, osso2=1, w=.7, m=.5, seg=2)
    for sx in (-1, 1): c.caixa((sx * .2165, y - .02, z), (.0015, .12, .012), .0012, osso=PEITO_, osso2=1, w=.7, m=1., seg=2)
    _alcas(c, s, .026); r = fecha(c, longe=.08)
    # uvP: estampa nas costas da bag
    k = r['N'][:, 2] < -.8; r['uvP'] = np.where(k[:, None], np.stack([-r['V'][:, 0] / .43 + .5, (r['V'][:, 1] - y) / .43 + .5], 1), 0); return r


def avental():
    s = Pele_(['camisetaH', 'bermudaH']); c = Coisa(); nu, nv = 14, 22; P = np.zeros((nv + 1, nu + 1, 3))
    for j, i in np.ndindex(nv + 1, nu + 1):
        v, u = j / nv, i / nu * 2 - 1; y = 1.355 - v * .78; larg = np.interp(v, [0, .30, .42, 1], [.085, .115, .185, .195]); a = u * larg / .16; d = np.array([np.sin(a), 0, np.cos(a)]); p, _ = s.fora(np.array([0, max(y, .80), 0]), d, .34); p = p.copy(); p[1] = y; P[j, i] = p + d * (.009 + .02 * max(0, v - .55))
    for _ in range(3): Q = P.copy(); Q[1:-1, 1:-1] = P[1:-1, 1:-1] * .4 + (P[2:, 1:-1] + P[:-2, 1:-1] + P[1:-1, 2:] + P[1:-1, :-2]) * .15; P = Q
    c.grade(lambda u, v: P, nu, nv, osso=QUAD_, osso2=PEITO_, w=lambda u, v: np.clip((1.355 - v * .78 - .95) / .3, 0, 1), m=0.); c.I[-1] = c.I[-1][:, ::-1]; t = np.linspace(0, 1, 15); a = np.pi * t; c.tubo(np.stack([.083 * np.cos(a), 1.355 + .135 * np.sin(a) ** .8, np.interp(t, [0, .3, .5, .7, 1], [.125, .02, -.07, .02, .125])], 1), .0055, 5, achata=.4, osso=PEITO_, m=.5)
    r = fecha(c, longe=.06); r['uvP'] = np.stack([r['V'][:, 0] / .34 + .5, (r['V'][:, 1] - 1.02) / .34 + .5], 1); return r


def celular():
    c = Coisa(); p, d, fr, fora = naMao(-1, .015, .085, .034); X, Y = fr, -d; Z = np.cross(X, Y); c.caixa(p, (.0365, .078, .0042), .004, [X, Y, Z], seg=3, osso=MAO_D, m=0.); q = p + Z * .0046 * (1 if Z @ -fora > 0 else 1); s = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * [.033, .073]
    for sg in (1, -1): V = p + sg * Z * .00455 + s[:, :1] * X + s[:, 1:] * Y; c.poe(V, s / .15 + .5, np.array([[0, 1, 2], [0, 2, 3]]) if sg > 0 else np.array([[2, 1, 0], [3, 2, 0]]), osso=MAO_D, m=1. if sg > 0 else .5)
    return fecha(c, ao=False)


def copo():
    c = Coisa(); p, d, fr, fora = naMao(-1, .005, .080, .036); a = fr; X, Y = d, fora
    c.grade(lambda u, v: p + a * ((v - .5) * .115)[..., None] + (X * np.cos(u * 6.2832)[..., None] + Y * np.sin(u * 6.2832)[..., None]) * (.026 + .008 * v)[..., None], 14, 3, osso=MAO_D, m=0.); c.grade(lambda u, v: p + a * .043 + (X * np.cos(u * 6.2832)[..., None] + Y * np.sin(u * 6.2832)[..., None]) * (.0325 * v)[..., None], 14, 1, osso=MAO_D, m=1.); return fecha(c, ao=False)


def biblia():
    c = Coisa(); p, d, fr, fora = naMao(1, .0, .060, .040); X, Y = d, fr; Z = np.cross(X, Y); c.caixa(p, (.100, .070, .018), .003, [X, Y, Z], seg=2, osso=MAO_E, m=0.); c.caixa(p + Y * .003, (.097, .069, .0145), .001, [X, Y, Z], seg=2, osso=MAO_E, m=1.); return fecha(c, ao=False)


def cavaco():
    """Cavaquinho no peito, braço para a esquerda de quem toca."""
    c = Coisa(); o = np.array([-.055, 1.12, .235]); X = un(np.array([.93, .34, -.12])); Z = un(np.array([.10, .05, 1.])); Y = un(np.cross(Z, X)); Z = np.cross(X, Y); n = 36; a = np.linspace(0, 2 * np.pi, n + 1)
    def ra(t): x = -np.cos(t) * .135; y = np.sin(t); cint = 1 - .20 * np.exp(-((x - .015) / .035) ** 2); bojo = np.interp(x, [-.135, -.06, .02, .08, .135], [.55, .096, .070, .074, .45]); return x, np.sign(y) * np.minimum(np.abs(y) * np.interp(x, [-.135, -.06, .02, .08, .135], [.098, .098, .078, .076, .076]), 1) * cint
    x, y = ra(a); C = lambda h, k=1.: o + np.outer(x * k, X) + np.outer(y * k, Y) + Z * h
    c.grade(lambda u, v: np.stack([C(-.030), C(.030)]), n, 1, osso=PEITO_, m=.5); c.grade(lambda u, v: np.stack([C(.030, 1e-3), C(.030)]), n, 1, osso=PEITO_, m=0.); c.grade(lambda u, v: np.stack([C(-.030), C(-.030, 1e-3)]), n, 1, osso=PEITO_, m=.5); t = np.linspace(0, 2 * np.pi, 21); bo = o + Z * .0306 + X * .030; c.grade(lambda u, v: np.stack([bo + 0 * np.outer(t, X), bo + np.outer(np.cos(t) * .022, X) + np.outer(np.sin(t) * .022, Y)]), 20, 1, osso=PEITO_, m=1.)
    c.caixa(o + X * .235 + Z * .030, (.115, .014, .008), .004, [X, Y, Z], seg=3, osso=PEITO_, m=.5); c.caixa(o + X * .205 + Z * .0395, (.150, .0135, .0015), .001, [X, Y, Z], seg=2, osso=PEITO_, m=1.); c.caixa(o + X * .385 + Z * .026, (.040, .022, .006), .003, [X, Y, Z], seg=2, osso=PEITO_, m=.5); c.caixa(o - X * .072 + Z * .034, (.006, .030, .004), .001, [X, Y, Z], seg=2, osso=PEITO_, m=1.)
    for k in (-.0075, -.0025, .0025, .0075): c.tubo(np.stack([o - X * .072 + Z * .0395 + Y * k, o + X * .37 + Z * .042 + Y * k]), .0007, 3, osso=PEITO_, m=.5)
    return fecha(c, longe=.03)


def chinelo():
    z = np.load(os.path.join(SAIDA, 'pesH.npz')); V = z['V']; I = z['I']; from mathutils.bvhtree import BVHTree; B = BVHTree.FromPolygons(V.tolist(), I.tolist()); c = Coisa()
    for sg, o in ((1, 12), (-1, 15)):
        q = V[(V[:, 0] * sg > 0) & (V[:, 1] < .035)]; ce = q.mean(0); a = np.linspace(0, 2 * np.pi, 33)[:-1]; r = np.array([np.max((q[:, [0, 2]] - ce[[0, 2]]) @ [np.sin(t), np.cos(t)] - 25 * np.abs((q[:, [0, 2]] - ce[[0, 2]]) @ [np.cos(t), -np.sin(t)]) ** 2) for t in a]) + .007
        for _ in range(3): r = r * .5 + (np.roll(r, 1) + np.roll(r, -1)) * .25
        L = np.stack([ce[0] + np.sin(a) * r, 0 * a, ce[2] + np.cos(a) * r], 1); f = lambda h, k=1.: np.vstack([(L - ce * [1, 0, 1]) * k + ce * [1, 0, 1] + [0, h, 0]] * 1); g = lambda *hs: np.stack([np.vstack([f(*h), f(*h)[:1]]) for h in hs]); e = dict(osso=o, m=0.)
        c.grade(lambda u, v: g((.000, .97), (.004, 1.), (.013, 1.), (.016, .97), (.0165, 1e-3)), 32, 4, osso=o, m=lambda u, v: np.where(v > .7, .5, 0.)); c.I[-1] = c.I[-1] if np.cross(*(np.diff(np.concatenate(c.V[-1:])[c.I[-1][40] - c.I[-1].min()], axis=0)))[1] > -9 else c.I[-1][:, ::-1]
        dedo = np.array([ce[0] - sg * .010, .0, ce[2] + .078])
        for lado in (.038, -.036):
            P = []
            for t in np.linspace(0, 1, 9): x, zz = dedo[0] + lado * t, dedo[2] - .092 * t ** 1.15; h = B.ray_cast([x, .3, zz], [0, -1, 0], .32)[0]; P.append([x, (h[1] if h is not None else .02) + .003 if t < .93 else .014, zz])
            c.tubo(suaviza(np.array(P), 2), np.linspace(.0045, .0075, 9), 5, achata=.45, cima=np.tile([0, 1., 0], (9, 1)), osso=o, m=1.)
    return fecha(c, longe=.03)


def bola():
    c = Coisa(); c.grade(lambda u, v: np.stack([np.sin(u * 6.2832) * np.sin(v * np.pi), np.cos(v * np.pi), np.cos(u * 6.2832) * np.sin(v * np.pi)], -1) * .11, 20, 12, osso=0, m=0.); c.I[-1] = c.I[-1][:, ::-1]; r = fecha(c, ao=False); r['N'] = un(r['V']); return r


def caixa(): c = Coisa(); c.caixa((0, .085, 0), (.155, .085, .155), .006, osso=0, m=0., seg=2); c.caixa((0, .086, 0), (.014, .0868, .1568), .001, osso=0, m=.5, seg=2); c.caixa((0, .086, 0), (.1568, .0868, .014), .001, osso=0, m=.5, seg=2); return fecha(c, ao=False)


FEITOS = dict(capaceteH=capacete, mochilaH=mochila, bagH=bag, aventalH=avental, celularH=celular, copoH=copo, bibliaM=biblia, cavacoH=cavaco, chineloH=chinelo, bolaH=bola, caixaH=caixa)
if __name__ == '__main__':
    nome, exporta.ROUPAS, SAIDA = sys.argv[1:4]; roupas.PASTA = exporta.ROUPAS; props.SAIDA = SAIDA; r = FEITOS[nome](); f = np.cross(r['V'][r['I'][:, 1]] - r['V'][r['I'][:, 0]], r['V'][r['I'][:, 2]] - r['V'][r['I'][:, 0]]); np.savez(os.path.join(SAIDA, nome + '.npz'), **r); print('pronta', nome, len(r['V']), 'v', len(r['I']), 't', r['V'].min(0).round(2), r['V'].max(0).round(2))
