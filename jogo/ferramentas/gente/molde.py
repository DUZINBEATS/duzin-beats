"""Leva um corpo do MakeHuman para o esqueleto do jogo: mesma pose, mesmas juntas, 16 ossos."""

import numpy as np
from humano import BASE, corpo, juntas, pesos, veste, pele

# o mesmo esqueleto de src/atores/esqueleto.js (metros; lado esquerdo = +x)
ABRE = 0.62
SK = dict(
    quadril=0.95,
    cintura=1.06,
    peito=1.19,
    cabeca=1.585,
    ombroY=1.42,
    ombroX=dict(male=0.187, female=0.17),
    coxaX=0.095,
    coxa=0.432,
    canela=0.443,
    torn=0.075,
    braco=0.262,
    ante=0.262,
    z=-0.01,
)
QUAD, CINT, PEITO, CAB, BR, AN, MAO, CX, CN, PE = 0, 1, 2, 3, 4, 5, 6, 10, 11, 12
uni = lambda v: v / np.linalg.norm(v)


def _grupo(nome):
    d = 3 if nome.endswith('.R') else 0
    n = nome.split('.')[0]
    if n.startswith('shoulder01') or n.startswith('clavicle') or n.startswith('breast'):
        return PEITO
    if n.startswith('upperarm'):
        return BR + d
    if n.startswith('lowerarm'):
        return AN + d
    if n.startswith(('wrist', 'metacarpal', 'finger')):
        return MAO + d
    if n.startswith('upperleg'):
        return CX + d
    if n.startswith('lowerleg'):
        return CN + d
    if n.startswith(('foot', 'toe')):
        return PE + d
    if n in ('root', 'pelvis', 'spine05'):
        return QUAD
    if n in ('spine04', 'spine03'):
        return CINT
    if n in ('spine02', 'spine01'):
        return PEITO
    return CAB


class Molde:
    """Um corpo já em pose de molde. dedos: quanto cada falange dobra (0 = mão do MakeHuman)."""

    def __init__(s, sexo='male', dedos=0.0, alto=None, **k):
        s.sexo = sexo
        s.k = k
        s.P = corpo(sexo, **k)
        W, nomes = pesos()
        s.nomes = nomes
        s.W163 = W
        s.J = juntas(s.P)
        s.B = {b['name']: b for b in BASE()['meta']['bones']}
        if dedos:
            s._fecha(dedos)
        y0 = s.P[:13380, 1].min()
        s.P = s.P - [0, y0, 0]
        s.J = {n: v - [0, y0, 0] for n, v in s.J.items()}
        h = s.j('upperleg01.L')
        s.e = SK['quadril'] / h[1]
        s.P *= s.e
        s.J = {n: v * s.e for n, v in s.J.items()}
        s.altura = s.P[:13380, 1].max()
        s.W = s._agrupa(W)
        s._quadros()
        s.V = s.leva(s.P, W)

    def j(s, o, q='head'):
        return s.J[s.B[o][q]]

    def _agrupa(s, W):
        g = np.array([_grupo(n) for n in s.nomes])
        R = np.zeros((len(W), 16), np.float32)
        for b in range(16):
            R[:, b] = W[:, g == b].sum(1)
        n1 = W[:, s.nomes.index('neck01')]
        R[:, CAB] -= n1 * 0.65
        R[:, PEITO] += n1 * 0.65
        return R / np.maximum(R.sum(1, keepdims=True), 1e-6)

    def _fecha(s, k):
        """Dobra os dedos falange por falange, do nó para a ponta."""
        for L in ('.L', '.R'):
            pal = uni(np.cross(s.j('finger2-1' + L) - s.j('wrist' + L), s.j('finger5-1' + L) - s.j('wrist' + L))) * (
                -1 if L == '.L' else 1
            )  # normal da palma (aponta para a palma)
            for f in range(1, 6):
                d = uni(s.j(f'finger{f}-2{L}') - s.j(f'finger{f}-1{L}'))
                eixo = uni(np.cross(d, pal))
                if f == 1:
                    a = [k * 0.15, k * 0.5, k * 0.55]
                    eixo = uni(np.cross(d, uni(s.j('finger3-1' + L) - s.j('finger1-1' + L) + pal * 0.03)))
                else:
                    a = [k * (1.0 + 0.06 * f), k * 1.25, k * 0.85]
                Mx = np.eye(4)
                for q in range(3):
                    o = f'finger{f}-{q + 1}{L}'
                    p = (Mx @ np.append(s.j(o), 1))[:3]
                    e = Mx[:3, :3] @ eixo
                    T = _giro(e, a[q], p)
                    Mx = T @ Mx
                    w = s.W163[:, s.nomes.index(o)][:, None]
                    s._add = getattr(s, '_add', None)
                    s._pend = getattr(s, '_pend', []) + [(s.nomes.index(o), Mx.copy())]
        S = np.zeros_like(s.P)
        T = np.zeros(len(s.P))
        H = np.c_[s.P, np.ones(len(s.P))]
        for b, Mx in s._pend:
            w = s.W163[:, b]
            S += w[:, None] * (H @ Mx.T)[:, :3]
            T += w
        s.P = S + (1 - T)[:, None] * s.P

    def _quadros(s):
        T = []
        ox = SK['ombroX'][s.sexo]
        S, C = np.sin(ABRE), np.cos(ABRE)
        for sg, L in ((1, '.L'), (-1, '.R')):
            o, c, p, m = s.j('upperarm01' + L), s.j('lowerarm01' + L), s.j('wrist' + L), s.j('finger3-1' + L)
            q0 = np.array([sg * ox, SK['ombroY'], SK['z']])
            d = np.array([sg * S, -C, 0])
            lado = np.array([sg * C, S, 0])
            fr = np.array([0, 0, 1.0])
            du, df = uni(c - o), uni(p - c)
            dob = uni(np.cross(df, du))
            A = lambda a: np.stack([a, uni(np.cross(dob, a)), dob])
            Bq = np.stack([d, uni(np.cross(-lado * 1, d)), -lado])
            if np.dot(np.cross(dob, du), [0, 0, 1]) * np.dot(np.cross(-lado, d), [0, 0, 1]) < 0:
                Bq = np.stack([d, uni(np.cross(lado, d)), lado])
            RU, RF = Bq.T @ A(du), Bq.T @ A(df)
            eu, ef = SK['braco'] / np.linalg.norm(c - o), SK['ante'] / np.linalg.norm(p - c)
            q1, q2 = q0 + d * SK['braco'], q0 + d * (SK['braco'] + SK['ante'])
            # mão: dedos no rumo do braço, polegar para a frente e um pouco para dentro
            dm = uni(m - p)
            pol = uni(np.cross(s.j('finger2-1' + L) - s.j('finger5-1' + L), dm))
            larg = uni(np.cross(dm, pol))
            i2 = uni(s.j('finger2-1' + L) - s.j('finger5-1' + L))
            larg = uni(i2 - dm * np.dot(i2, dm))
            nor = np.cross(dm, larg)
            f2 = uni(fr * np.cos(0.35) - lado * np.sin(0.35))
            RH = np.stack([d, f2, np.cross(d, f2)]).T @ np.stack([dm, larg, nor])
            RF2 = _meio(RF, RH, 0.5)
            T.append(
                dict(o=(o, RU, eu, q0, du), a1=(c, RF, ef, q1, df), a2=(c, RF2, ef, q1, df), m=(p, RH, 1.0, q2, dm))
            )
        s.bracos = T
        s.pernas = []
        for sg, L in ((1, '.L'), (-1, '.R')):
            h, k, a = s.j('upperleg01' + L), s.j('lowerleg01' + L), s.j('foot' + L)
            q0 = np.array([sg * SK['coxaX'], SK['quadril'], 0])
            q1 = q0 - [0, SK['coxa'], 0]
            q2 = q1 - [0, SK['canela'], 0]
            d = np.array([0, -1.0, 0])
            pf = s.j('toe2-1' + L) - a
            yaw = np.arctan2(pf[0], pf[2]) - sg * 0.12
            s.pernas.append(
                dict(
                    c=(h, _alinha(uni(k - h), d), SK['coxa'] / np.linalg.norm(k - h), q0, uni(k - h)),
                    n=(k, _alinha(uni(a - k), d), SK['canela'] / np.linalg.norm(a - k), q1, uni(a - k)),
                    p=(a, _rotY(-yaw), 1.0, q2, np.array([0, 1.0, 0])),
                )
            )
        # tronco: a altura de cada vértebra vai para a altura do jogo; a cabeça só desloca
        ys = [s.j('upperleg01.L')[1], s.j('spine03')[1], s.j('spine02')[1], s.j('upperarm01.L')[1], s.j('neck02')[1]]
        zs = [
            s.j('upperleg01.L')[2],
            0.5 * (s.j('spine03')[2] + s.j('spine02')[2]),
            s.j('spine02')[2] - 0.004,
            s.j('upperarm01.L')[2],
            s.j('neck02')[2],
        ]
        s.tx = (
            np.array(ys),
            np.array([SK['quadril'], SK['cintura'], SK['peito'], SK['ombroY'], SK['cabeca'] - 0.035]),
            np.array([0, SK['z'], SK['z'], SK['z'], 0.004]) - np.array(zs),
        )
        s.topo = SK['cabeca'] - 0.035 - ys[-1]

    def _tronco(s, V):
        y, q, dz = s.tx
        r = V.copy()
        Y = np.interp(V[:, 1], y, q)
        Y = np.where(V[:, 1] < y[0], V[:, 1] - y[0] + q[0], Y)
        Y = np.where(V[:, 1] > y[-1], V[:, 1] + s.topo, Y)
        r[:, 1] = Y
        r[:, 2] += np.interp(V[:, 1], y, dz)
        ax = SK['ombroX'][s.sexo] / abs(s.j('upperarm01.L')[0])
        cx = SK['coxaX'] / abs(s.j('upperleg01.L')[0])
        r[:, 0] *= np.interp(V[:, 1], [y[0], y[1], y[2], y[3], y[4]], [0.5 + 0.5 * cx, 1, 1, ax, 1])
        return r

    def leva(s, V, W):
        """Vértices (já na escala do molde) + pesos dos 163 ossos → pose do jogo."""
        g = s._agrupa(W)
        R = s._tronco(V) * (g[:, [QUAD, CINT, PEITO, CAB]].sum(1))[:, None]

        def ap(t, w, estica=True):
            p, Rm, e, q, eixo = t
            X = V - p
            if estica and e != 1:
                X = X + np.outer(X @ eixo, eixo) * (e - 1)
            return (X @ Rm.T + q) * w[:, None]

        l1 = {L: W[:, s.nomes.index('lowerarm01' + L)] for L in ('.L', '.R')}
        l2 = {L: W[:, s.nomes.index('lowerarm02' + L)] for L in ('.L', '.R')}
        for i, L in enumerate(('.L', '.R')):
            b, d = s.bracos[i], 3 * i
            tot = np.maximum(l1[L] + l2[L], 1e-6)
            w = g[:, AN + d]
            R += (
                ap(b['o'], g[:, BR + d])
                + ap(b['a1'], w * l1[L] / tot)
                + ap(b['a2'], w * l2[L] / tot)
                + ap(b['m'], g[:, MAO + d])
            )
            p = s.pernas[i]
            R += ap(p['c'], g[:, CX + d]) + ap(p['n'], g[:, CN + d]) + ap(p['p'], g[:, PE + d])
        return R

    def roupa(s, arquivo):
        """Peça do MakeHuman vestida neste corpo, na pose do jogo, com pesos nos 16 ossos."""
        P = s.P / s.e
        r = veste(arquivo, P)
        W = (s.W163[r['refs']] * np.clip(r['w'], 0, 1)[:, :, None]).sum(1)
        W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
        r['V0'] = r['V'] * s.e
        r['V'] = s.leva(r['V0'], W)
        r['W'] = s._agrupa(W)
        r['W163'] = W
        return r


def _giro(e, a, p):
    c, q = np.cos(a), np.sin(a)
    x, y, z = e
    R = np.array(
        [
            [c + x * x * (1 - c), x * y * (1 - c) - z * q, x * z * (1 - c) + y * q],
            [y * x * (1 - c) + z * q, c + y * y * (1 - c), y * z * (1 - c) - x * q],
            [z * x * (1 - c) - y * q, z * y * (1 - c) + x * q, c + z * z * (1 - c)],
        ]
    )
    T = np.eye(4)
    T[:3, :3] = R
    T[:3, 3] = p - R @ p
    return T


def _alinha(a, b):
    v = np.cross(a, b)
    c = a @ b
    s = np.linalg.norm(v)
    return np.eye(3) if s < 1e-7 else _giro(v / s, np.arctan2(s, c), np.zeros(3))[:3, :3]


def _rotY(a):
    return _giro(np.array([0, 1.0, 0]), a, np.zeros(3))[:3, :3]


def _meio(A, B, t):
    D = B @ A.T
    a = np.arccos(np.clip((np.trace(D) - 1) / 2, -1, 1))
    v = np.array([D[2, 1] - D[1, 2], D[0, 2] - D[2, 0], D[1, 0] - D[0, 1]])
    return A if a < 1e-5 else _giro(uni(v), a * t, np.zeros(3))[:3, :3] @ A
