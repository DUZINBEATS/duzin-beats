"""Acessórios feitos do zero: boné, lupa, corrente, relógio, bolsa, capacete, argola, colete... Uso: props.py <peça> <roupas> <saída>"""

import os, sys
from exporta import *
import exporta, roupas

CAB_, PEITO_, QUAD_, ANE = 3, 2, 0, 5
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


class Coisa:
    """Junta pedaços: cada vértice tem posição, uv, osso, máscara (0..1: cor 1 → cor 2 → cor 3) e sombra."""

    def __init__(s):
        s.V, s.uv, s.I, s.B, s.w, s.m, s.ao, s.liso, s.n = [], [], [], [], [], [], [], [], 0

    def poe(s, V, uv, I, osso=CAB_, osso2=None, w=1.0, m=0.0, ao=1.0):
        n = len(V)
        s.V.append(np.asarray(V, float))
        s.uv.append(np.asarray(uv, float))
        s.I.append(np.asarray(I) + s.n)
        s.B.append(np.tile([osso, osso if osso2 is None else osso2], (n, 1)))
        s.w.append(np.broadcast_to(np.asarray(w, float), n).copy())
        s.m.append(np.broadcast_to(np.asarray(m, float), n).copy())
        s.ao.append(np.broadcast_to(np.asarray(ao, float), n).copy())
        s.n += n
        return s

    def grade(s, f, nu, nv, dupla=False, fechaU=False, **k):
        """f(u, v) → ponto, com u e v em 0..1."""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
        P = f(u, v).reshape(-1, 3)
        i = np.arange(nu * nv).reshape(nv, nu)
        i = i + np.arange(nv)[:, None]
        a = i.ravel()
        I = np.concatenate([np.stack([a, a + 1, a + nu + 2], 1), np.stack([a, a + nu + 2, a + nu + 1], 1)])
        uv = np.stack([u.ravel(), v.ravel()], 1)
        q = {a_: (b_(u, v).ravel() if callable(b_) else b_) for a_, b_ in k.items()}
        return s.poe(P, uv, I, **q)

    def tubo(s, C, r, lados=6, fecha=False, repete=1.0, achata=1.0, cima=None, **k):
        """Tubo ao longo de C (n,3). r pode variar. achata < 1 vira fita."""
        C = np.asarray(C, float)
        n = len(C)
        T = un(np.gradient(C, axis=0) if not fecha else np.roll(C, -1, 0) - np.roll(C, 1, 0))
        X = np.zeros_like(C)
        ref = un(np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < 0.9 else [1, 0, 0]))
        for i in range(n):
            if cima is not None:
                ref = np.cross(T[i], cima[i])
            ref = un(ref - T[i] * (ref @ T[i]))
            X[i] = ref
        Y = np.cross(X, T) if cima is None else un(np.cross(X, T))
        m = n + (1 if fecha else 0)
        a = np.linspace(0, 2 * np.pi, lados + 1)
        r = np.broadcast_to(np.asarray(r, float), n)
        id_ = np.arange(m) % n
        P = (
            C[id_][:, None]
            + (X[id_][:, None] * np.cos(a)[None, :, None] + Y[id_][:, None] * np.sin(a)[None, :, None] * achata)
            * r[id_][:, None, None]
        )
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C[id_], axis=0), axis=1))])
        uv = np.stack(np.broadcast_arrays(a[None] / (2 * np.pi), (L / L[-1] * repete)[:, None]), 2).reshape(-1, 2)
        i = (np.arange(m - 1)[:, None] * (lados + 1) + np.arange(lados)).ravel()
        I = np.concatenate([np.stack([i, i + 1, i + lados + 2], 1), np.stack([i, i + lados + 2, i + lados + 1], 1)])
        return s.poe(P.reshape(-1, 3), uv, I, **k)

    def caixa(s, c, e, r=0.004, eixos=None, dobra=None, seg=3, **k):
        """Caixa de cantos redondos: centro c, meias medidas e."""
        c, e = np.array(c, float), np.array(e, float)
        E = np.eye(3) if eixos is None else np.array(eixos, float)
        for ax in range(3):
            for sg in (1, -1):
                a, b = (ax + 1) % 3, (ax + 2) % 3
                t = np.array([-1, -1 + r / 1e9, 1])
                qa = np.concatenate(
                    [
                        [-e[a]],
                        -e[a] + r * (1 - np.cos(np.linspace(0, np.pi / 2, seg)))[1:],
                        (e[a] - r * (1 - np.cos(np.linspace(0, np.pi / 2, seg))))[::-1][:-1],
                        [e[a]],
                    ]
                )
                qb = np.concatenate(
                    [
                        [-e[b]],
                        -e[b] + r * (1 - np.cos(np.linspace(0, np.pi / 2, seg)))[1:],
                        (e[b] - r * (1 - np.cos(np.linspace(0, np.pi / 2, seg))))[::-1][:-1],
                        [e[b]],
                    ]
                )
                A, Bm = np.meshgrid(qa, qb)
                P = np.zeros(A.shape + (3,))
                P[..., a] = A
                P[..., b] = Bm
                P[..., ax] = sg * e[ax]
                q = np.clip(P, -(e - r), e - r)
                d = P - q
                l = np.linalg.norm(d, axis=-1, keepdims=True)
                P = q + d / np.maximum(l, 1e-9) * np.minimum(l, r)
                P = P if dobra is None else dobra(P)
                nu, nv = len(qa) - 1, len(qb) - 1
                i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
                I = np.concatenate([np.stack([i, i + 1, i + nu + 2], 1), np.stack([i, i + nu + 2, i + nu + 1], 1)])
                I = I if sg > 0 else I[:, ::-1]
                s.poe(
                    (P @ E + c).reshape(-1, 3),
                    np.stack([(A + e[a]) / (2 * e[a]), (Bm + e[b]) / (2 * e[b])], 2).reshape(-1, 2),
                    I,
                    **k
                )
        return s

    def junto(s):
        return dict(
            V=np.concatenate(s.V),
            uv=np.concatenate(s.uv),
            I=np.concatenate(s.I),
            B=np.concatenate(s.B),
            w=np.concatenate(s.w),
            m=np.concatenate(s.m),
            ao=np.concatenate(s.ao),
        )


def fecha(c, ao=True, longe=0.05, vira=False):
    """Normais suaves por posição (com quina onde o ângulo é forte) e sombra."""
    r = c.junto()
    V, I = r['V'], r['I']
    I = I[np.linalg.norm(np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]), axis=1) > 1e-12]
    k, i = np.unique(np.round(V * 2e5).astype(np.int64), axis=0, return_inverse=True)
    i = i.reshape(-1)
    fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    S = np.zeros((len(k), 3))
    for q in range(3):
        np.add.at(S, i[I[:, q]], fn)
    r['I'] = I
    r['N'] = un(S)[i]
    if ao:
        r['ao'] = r['ao'] * np.clip(oclusao(V, r['N'], [(V, I)], raios=24, longe=longe, sobe=0.0006), 0.25, 1)
    r['D'] = np.zeros_like(V)
    return r


# ---------------------------------------------------------------- a superfície da roupa, para o que vai por cima dela
class Pele_:
    def __init__(s, nomes, extra=()):
        from mathutils.bvhtree import BVHTree

        vs, ts, o = [], [], 0
        for n in nomes:
            z = np.load(os.path.join(exporta.ROUPAS, n + '.npz'))
            F = z['F']
            vs.append(z['V'])
            ts.append(np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) + o)
            o += len(z['V'])
        s.B = BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(ts).tolist())

    def fora(s, eixo, d, passo_=0.35):
        """Do lado de fora, volta na direção do corpo até bater: ponto da superfície e normal."""
        d = d / np.linalg.norm(d)
        h = s.B.ray_cast((eixo + d * passo_).tolist(), (-d).tolist(), passo_)
        return (np.array(h[0]), d) if h[0] is not None else (eixo + d * 0.11, d)


def suaviza(C, n=6, fecha_=False):
    C = C.copy()
    for _ in range(n):
        C[1:-1] = C[1:-1] * 0.5 + (C[2:] + C[:-2]) * 0.25
    if fecha_:
        C[0] = C[-1] = (C[1] + C[-2]) / 2
    return C


def bone(tras=False, reta=False):
    """Boné de seis gomos. A copa nasce da própria cabeça, 7 mm para fora."""
    m = molde('H')
    V = m.V[:13380]
    F, FT, uv = pele()
    from mathutils.bvhtree import BVHTree

    ok = V[F][:, :, 1].min(1) > 1.60
    B = BVHTree.FromPolygons(V.tolist(), F[ok].tolist())
    c0 = np.array([0, 1.700, 0.018])
    c = Coisa()
    L = 40
    H = 9

    def copa(u, v):  # u: volta (0 = frente), v: da barra (0) ao botão (1)
        a = (u - 0.5) * 2 * np.pi
        e = v * np.pi / 2
        r = np.zeros(u.shape + (3,))
        for i in np.ndindex(u.shape):
            inc = 0.010 * np.cos(a[i])
            base = np.array([np.sin(a[i]) * np.cos(e[i]), np.sin(e[i]) + 0.0, np.cos(a[i]) * np.cos(e[i])])
            o = c0 + [0, inc * (1 - v[i]) + 0.004, 0]
            h = B.ray_cast((o + base * 0.3).tolist(), (-base).tolist(), 0.3)
            d = np.linalg.norm(np.array(h[0]) - o) if h[0] is not None else 0.09
            f = max(0, np.cos(a[i])) ** 2
            alto = 0.0095 + 0.0200 * f * np.sin(min(1, v[i] * 1.25 + 0.06) * np.pi) ** 0.8 + 0.016 * np.sin(e[i])
            r[i] = o + base * (d + alto)
        return r

    ce = copa(*np.meshgrid(np.linspace(0, 1, L + 1), np.linspace(0, 1, H + 1)))
    for _ in range(3):
        q = ce.copy()
        q[1:-1] = (ce[2:] + ce[:-2] + 2 * ce[1:-1]) / 4
        w = np.concatenate([q[:, -2:-1], q, q[:, 1:2]], 1)
        ce = (w[:, 2:] + w[:, :-2] + 2 * w[:, 1:-1]) / 4
    for j, i in np.ndindex(ce.shape[:2]):  # depois de alisar, ninguém fica dentro da cabeça
        o = c0
        d = ce[j, i] - o
        l = np.linalg.norm(d)
        d = d / l
        h_ = B.ray_cast((o + d * 0.3).tolist(), (-d).tolist(), 0.3)
        if h_[0] is not None:
            ce[j, i] = o + d * max(l, np.linalg.norm(np.array(h_[0]) - o) + 0.0075)
    ce[-1] = ce[-1].mean(0)
    gom = lambda u: 1 + 0 * u
    f = lambda u, v: ce
    c.grade(f, L, H, m=0.0)
    aro = ce[0]
    fr = np.arange(L + 1)
    a = (np.linspace(0, 1, L + 1) - 0.5) * 2 * np.pi
    ab = np.abs(a) < 1.16
    P0 = aro[ab]
    A0 = a[ab]
    nv = 6
    n = len(P0)

    def aba(cima):
        def g(u, v):
            r = np.zeros(u.shape + (3,))
            for j in range(u.shape[0]):
                t = v[j, 0]
                k = np.cos(A0 / 1.16 * np.pi / 2) ** 0.62
                comp = 0.073 * k
                x = P0[:, 0] * (1 + 0.10 * t * k)
                z = P0[:, 2] + comp * t
                curva = 0.0 if reta else 0.30
                y = (
                    P0[:, 1]
                    - min(1, t * 6) * 0.002
                    - t * comp * (0.26 if not reta else 0.08)
                    - curva * (np.abs(x) / 0.075) ** 2.2 * 0.040 * (0.25 + 0.75 * t)
                    + (0 if cima else -0.0022)
                )
                r[j] = np.stack([x, y, z], 1)
            return r if cima else r

        return g

    c.grade(aba(True), n - 1, nv, m=0.5)
    r2 = c.grade(aba(False), n - 1, nv, m=0.5, ao=0.55)
    c.I[-1] = c.I[-1][:, ::-1]
    for s_ in (0,):  # filete da borda da aba e botão
        g1, g2 = aba(True), aba(False)
        u, v = np.meshgrid(np.linspace(0, 1, n), [1.0])
        a1, a2 = g1(u, v)[0], g2(u, v)[0]
        c.tubo((a1 + a2) / 2, 0.0016, 5, m=0.5)
    topo = ce[-1].mean(0)
    c.grade(
        lambda u, v: topo
        + np.stack(
            [
                np.sin(u * 2 * np.pi) * np.sin(v * 1.5) * 0.0075,
                np.cos(v * 1.5) * 0.004 - 0.001,
                np.cos(u * 2 * np.pi) * np.sin(v * 1.5) * 0.0075,
            ],
            -1,
        ),
        10,
        3,
        m=0.5,
    )
    c.I[-1] = c.I[-1][:, ::-1]
    r = fecha(c)
    # folha própria: copa em cima (volta × altura), aba embaixo
    k = np.concatenate([np.full(len(x), i) for i, x in enumerate(c.V)])
    uv_ = r['uv'].copy()
    uvn = np.zeros_like(uv_)
    q = k == 0
    uvn[q] = np.stack([0.01 + uv_[q][:, 0] * 0.98, 0.40 + uv_[q][:, 1] * 0.59], 1)
    q = k == 1
    uvn[q] = np.stack([0.02 + uv_[q][:, 0] * 0.96, 0.03 + uv_[q][:, 1] * 0.33], 1)
    q = k >= 2
    uvn[q] = [0.5, 0.385]
    yy, xx = np.mgrid[:N, :N]
    U, Vv = (xx + 0.5) / N, (yy + 0.5) / N
    h = np.zeros((N, N))
    S_ = np.ones((N, N))
    cu, cv = (U - 0.01) / 0.98, (Vv - 0.40) / 0.59
    cop = cv >= 0
    g6 = np.abs(((cu * 6 + 0.0) % 1) - 0)
    g6 = np.minimum(g6, 1 - g6) / 6
    larg_ = 0.60 * np.maximum(np.cos(cv * np.pi / 2), 0.02)
    d = g6 * larg_
    S_ = np.where(cop, 1 - 0.42 * np.exp(-((d / 0.0010) ** 2)), S_)
    h = np.where(cop, -0.0010 * np.exp(-((d / 0.0016) ** 2)) + 0.0003 * np.exp(-(((d - 0.0042) / 0.0008) ** 2)), h)
    il = np.hypot((((cu * 6 + 0.5) % 1) - 0.5) / 6 * larg_, (cv - 0.62) * 0.155)
    S_ = np.where(cop & (il < 0.0032), np.where(il < 0.0016, 0.25, 0.75), S_)
    bar = np.abs(cv * 0.155 - 0.018)
    S_ = np.where(cop, S_ * (1 - 0.22 * np.exp(-((bar / 0.0008) ** 2))), S_)
    bu, bv = (U - 0.02) / 0.96, (Vv - 0.03) / 0.33
    ab_ = (bv >= 0) & (bv <= 1) & ~cop
    ln = np.abs(((bv * 7) % 1) - 0.5) * 0.073 / 7
    S_ = np.where(ab_ & (bv > 0.06), 1 - 0.24 * np.exp(-(((ln - 0) / 0.0007) ** 2)), S_)
    h = np.where(ab_, -0.0004 * np.exp(-((ln / 0.0011) ** 2)), h)
    g = np.random.default_rng(2)
    tec = gaussian_filter(g.normal(size=(N, N)), 0.8)
    S_ *= 1 + 0.05 * tec / tec.std()
    gx, gy = np.gradient(h, axis=1) / (0.60 / N), np.gradient(h, axis=0) / (0.20 / N)
    C = np.stack([-gx, -gy, np.ones_like(gx)], 2)
    C /= np.linalg.norm(C, axis=2, keepdims=True)
    img = np.concatenate([C[..., :2] * 0.5 + 0.5, np.clip(S_ * 0.5, 0, 1)[..., None], np.zeros((N, N, 1))], 2)
    r['img'] = np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)
    r['uv'] = uvn
    # desenho da frente: mesma conta da camisa (uvP), 11 × 6 cm no meio da testa
    r['uvP'] = np.stack(
        [
            (np.where(k == 0, (uv_[:, 0] - 0.5) * 0.60, 0.5)) / 0.16 + 0.5,
            np.where(k == 0, (uv_[:, 1] - 0.30) * 0.155 / 0.16 + 0.5, 0),
        ],
        1,
    )
    if tras:
        r['V'] = r['V'] * [-1, 1, -1] + [0, 0.004, 0.040]
        r['N'] = r['N'] * [-1, 1, -1]
    return r


def lupa():
    """Óculos espelhado de desenho próprio: lente facetada que abraça o rosto, ponte dupla e haste larga."""
    c = Coisa()
    y0, z0 = 1.666, 0.1445
    rosto_z = lambda x: z0 + 0.006 - 3.6 * np.maximum(np.abs(x) - 0.012, 0) ** 2 * 1.9

    def cont(t):  # contorno da lente esquerda: seis lados amaciados
        P = np.array(
            [
                (0.0085, 0.0045),
                (0.0125, 0.0150),
                (0.0330, 0.0178),
                (0.0585, 0.0150),
                (0.0640, 0.0035),
                (0.0530, -0.0165),
                (0.0240, -0.0195),
                (0.0105, -0.0080),
            ]
        )
        n = len(P)
        q = []
        for i in range(n):
            a, b, d = P[i - 1], P[i], P[(i + 1) % n]
            s = 0.30
            for u in np.linspace(0, 1, 4)[:-1]:
                p0, p1 = b + (a - b) * s, b + (d - b) * s
                q.append((1 - u) ** 2 * p0 + 2 * u * (1 - u) * b + u**2 * p1)
        return np.array(q)

    K = cont(0)
    n = len(K)
    cen = np.array([0.036, -0.0012])
    for sg in (1, -1):
        P3 = lambda p, d=0: np.stack(
            [sg * p[..., 0], y0 + p[..., 1], rosto_z(p[..., 0]) + d - 0.10 * (p[..., 1]) ** 2 * 10], -1
        )
        an = [P3(cen + (K - cen) * f, 0.0016 * (1 - f**2)) for f in (1.0, 0.62, 0.0)]
        V = np.concatenate([an[0], an[1], an[2][:1]])
        I = []
        for i in range(n):
            j = (i + 1) % n
            I += [(i, j, n + j), (i, n + j, n + i), (n + i, n + j, 2 * n)]
        I = np.array(I)
        I = I if np.cross(V[I[0][1]] - V[I[0][0]], V[I[0][2]] - V[I[0][0]])[2] > 0 else I[:, ::-1]
        q = np.concatenate([K, cen + (K - cen) * 0.62, cen[None]])
        c.poe(V, np.stack([q[:, 0] / 0.07, q[:, 1] / 0.04 + 0.5], 1), I, m=1.0)
        ar = P3(K)
        c.tubo(ar, 0.0019, 6, fecha=True, m=0.0)
        a = P3(np.array([[0.0625, 0.0105]]))[0]
        b = np.array([sg * 0.0745, y0 + 0.010, 0.085])
        d = np.array([sg * 0.0775, y0 + 0.006, 0.026])
        e = np.array([sg * 0.0765, y0 - 0.012, 0.004])
        H = np.array([a, a * 0.5 + b * 0.5 + [sg * 0.0035, 0, 0.004], b, d, e])
        t = np.linspace(0, 4, 13)
        H = np.stack([np.interp(t, range(5), H[:, k]) for k in range(3)], 1)
        H = suaviza(H, 2)
        c.tubo(
            H,
            np.interp(t, [0, 1, 3, 4], [0.0052, 0.0056, 0.0042, 0.0036]),
            6,
            achata=0.34,
            cima=np.tile([sg, 0, 0], (13, 1)),
            m=0.0,
        )
    for dy, h in ((0.0120, 0.0016), (0.0035, 0.0018)):
        t = np.linspace(-1, 1, 7)
        c.tubo(
            np.stack([t * 0.0105, y0 + dy + 0.0016 * (1 - t**2), rosto_z(t * 0.0105) + 0.0014 * (1 - t**2)], 1),
            h,
            5,
            m=0.0,
        )
    return fecha(c, longe=0.02)


def corrente(grossa=True):
    s = Pele_(['camisetaH'])
    c = Coisa()
    m = molde('H')
    from mathutils.bvhtree import BVHTree

    F, _, _ = pele()
    Bc = BVHTree.FromPolygons(m.V[:13380].tolist(), F.tolist())
    P = []
    for t in np.linspace(-1, 1, 49):  # frente
        x = 0.079 * np.sin(t * np.pi / 2)
        y = 1.478 - (0.140 if grossa else 0.105) * np.cos(t * np.pi / 2) ** 1.25
        h = s.B.ray_cast([x, y, 0.4], [0, 0, -1], 0.4)[0]
        g = Bc.ray_cast([x, y, 0.4], [0, 0, -1], 0.4)[0]
        z = max(q[2] for q in (h, g) if q is not None) if (h or g) else 0.02
        P.append([x, y, z + 0.0050])
    P = P[2:-2]
    e0, e1 = np.array(P[-1]), np.array(P[0])
    tr = []
    for u in np.linspace(0, 1, 22)[1:-1]:
        a = u * np.pi
        o = np.array([0.076 * np.cos(a), 1.484 + 0.012 * np.sin(a), e0[2] * (1 - np.sin(a)) - 0.066 * np.sin(a)])
        tr.append(o)
    P = np.array(P + tr + [P[0]])
    P = suaviza(np.array(P), 5, True)[:-1]
    rad = 0.0042 if grossa else 0.0026
    w = np.clip((P[:, 1] - 1.45) / 0.1, 0, 0.25)
    n = len(P)
    t = np.arange(n * 1)
    # elos alternados: cada elo é um aro achatado, um deitado e um em pé
    Q = np.concatenate([P, P[:1]])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
    passo_ = rad * 2.05
    m = int(L[-1] / passo_)
    for i in range(m):
        q = (i + 0.5) / m * L[-1]
        f = lambda x: np.array([np.interp(x % L[-1], L, Q[:, k]) for k in range(3)])
        p = f(q)
        T = un(f(q + 0.002) - f(q - 0.002))
        fo = un(p * [1, 0, 1] - [0, 0, 0.0] + [0, 0.02, 0])
        X = un(np.cross(T, fo))
        Z = np.cross(X, T)
        lat = X if i % 2 else un(X * 0.35 + Z * 0.94)
        k = np.linspace(0, 2 * np.pi, 9)[:-1]
        aro = p + np.outer(np.cos(k) * passo_ * 0.92, T) + np.outer(np.sin(k) * rad * 0.80, lat)
        c.tubo(aro, rad * 0.36, 4, fecha=True, osso=PEITO_, m=0.0)
    f = P[np.argmin(P[:, 1])]
    cx = f + [0, -0.021, 0.004]
    k = 20  # pingente: maracujá cortado ao meio
    c.grade(
        lambda u, v: cx
        + np.stack([np.sin(u * 2 * np.pi) * v * 0.0155, np.cos(u * 2 * np.pi) * v * 0.0155, 0.0042 * (1 - v**6)], -1),
        k,
        4,
        osso=PEITO_,
        m=lambda u, v: np.where(v < 0.55, 1.0, 0.0),
    )
    c.I[-1] = c.I[-1][:, ::-1]
    an = np.linspace(0, 2 * np.pi, k + 1)[:-1]
    c.tubo(
        cx + np.stack([np.sin(an) * 0.0155, np.cos(an) * 0.0155, an * 0 + 0.001], 1),
        0.0021,
        5,
        fecha=True,
        osso=PEITO_,
        m=0.0,
    )
    r = fecha(c, longe=0.02)
    return r


def noPulso(lado=1, t=0.232):
    """Referencial do pulso: centro, rumo do braço, frente, fora."""
    s = lado
    ox = SK['ombroX']['male']
    S, C = np.sin(ABRE), np.cos(ABRE)
    d = np.array([s * S, -C, 0])
    o = np.array([s * ox, SK['ombroY'], SK['z']]) + d * (SK['braco'] + t)
    fr = np.array([0, 0, 1.0])
    fora = np.array([s * C, S, 0])
    return o, d, fr, fora


def relogio():
    m = molde('H')
    V = m.V[:13380]
    o, d, fr, fora = noPulso(1, 0.236)
    q = V[(np.abs((V - o) @ d) < 0.008) & (np.linalg.norm(V - o, axis=1) < 0.08)]
    q = q - o
    rx, rz = np.abs(q @ fora).max() + 0.0022, np.abs(q @ fr).max() + 0.0022
    ce = o + fora * ((q @ fora).max() + (q @ fora).min()) / 2 + fr * ((q @ fr).max() + (q @ fr).min()) / 2
    rx, rz = np.ptp(q @ fora) / 2 + 0.0024, np.ptp(q @ fr) / 2 + 0.0024
    c = Coisa()
    a = np.linspace(0, 2 * np.pi, 29)[:-1]
    P = lambda a, k=1.0: ce + np.outer(np.cos(a) * rx * k, fora) + np.outer(np.sin(a) * rz * k, fr)
    cen = P(a)
    cima = un(np.outer(np.cos(a) / rx, fora) + np.outer(np.sin(a) / rz, fr))
    for i in range(28):  # pulseira de elos
        T = un(P(np.array([a[i] + 0.05]))[0] - P(np.array([a[i] - 0.05]))[0])
        c.caixa(
            cen[i] + cima[i] * 0.001,
            (0.0086, 0.0013, 0.0029),
            0.0008,
            [d, cima[i], T],
            seg=2,
            osso=ANE,
            m=0.0 if i % 1 == 0 else 0.5,
        )
    t = ce + fora * (rx + 0.0035)
    X, Y = d, fr
    c.grade(
        lambda u, v: t
        + fora * (0.0040 * np.where(v < 0.5, v * 2, 1))[..., None]
        + (X * (np.cos(u * 2 * np.pi))[..., None] + Y * (-np.sin(u * 2 * np.pi))[..., None])
        * (0.0205 * np.where(v < 0.5, 1, 1 - (v - 0.5) * 0.5))[..., None],
        24,
        4,
        osso=ANE,
        m=0.0,
    )
    c.grade(
        lambda u, v: t
        + fora * 0.0034
        + (X * (np.cos(u * 2 * np.pi))[..., None] + Y * (-np.sin(u * 2 * np.pi))[..., None]) * (0.0170 * v)[..., None],
        20,
        1,
        osso=ANE,
        m=1.0,
    )
    r = fecha(c, longe=0.01)
    return r


def bolsa():
    """Bolsa transversal: alça do ombro direito ao quadril esquerdo, na frente."""
    s = Pele_(['camisetaH', 'moletomH', 'bermudaH'])
    c = Coisa()
    P = []
    D = []
    a = np.linspace(-np.pi * 0.80, np.pi * 1.20, 81)
    for t in a:  # laço inclinado: alto no ombro direito (−x), baixo no quadril esquerdo
        d = np.array([np.sin(t), 0, np.cos(t)])
        k = -d[0]
        y = 1.215 + 0.255 * k
        eixo = np.array([0, y, 0.0])
        al = max(0, k - 0.80) / 0.20
        p, q = s.fora(eixo, un(np.array([d[0] * (1 - 0.35 * al), 0.9 * al, d[2]])), 0.34)
        P.append(p)
        D.append(q)
    P = np.array(P)
    D = np.array(D)
    P = suaviza(np.concatenate([P[-6:-1], P, P[1:6]]), 8)[5:-5]
    P = P + D * 0.004
    w = np.clip((P[:, 1] - 1.0) / 0.22, 0, 1)
    lar = np.repeat(w, 7)
    c.tubo(P, 0.0125, 6, achata=0.16, cima=D, osso=PEITO_, osso2=QUAD_, w=np.repeat(w, 7), m=0.5, repete=30)
    eixo = np.array([0, 1.02, 0.0])
    d = un(np.array([0.60, 0, 0.80]))
    p, _ = s.fora(eixo, d, 0.34)
    X = un(np.cross([0, 1, 0], d))
    c.caixa(
        p + d * 0.021 + [0, -0.035, 0],
        (0.080, 0.098, 0.022),
        0.010,
        [X, [0, 1, 0], d],
        osso=QUAD_,
        osso2=PEITO_,
        w=0.8,
        m=0.0,
    )
    q = p + d * 0.0435 + [0, -0.035, 0]
    c.caixa(
        q + [0, -0.022, 0], (0.066, 0.058, 0.0045), 0.004, [X, [0, 1, 0], d], osso=QUAD_, osso2=PEITO_, w=0.8, m=0.0
    )
    c.tubo(
        np.stack([q + X * t + np.array([0, 0.050, 0]) for t in np.linspace(-0.066, 0.066, 9)]),
        0.0024,
        4,
        achata=0.6,
        osso=QUAD_,
        osso2=PEITO_,
        w=0.8,
        m=1.0,
    )
    r = fecha(c, longe=0.06)
    return r


# ---------------------------------------------------------------- cabelo
def casca(camadas=7):
    """Camadas finas por cima do couro cabeludo: cada uma mostra só os fios que chegam naquela altura."""
    z = np.load(os.path.join(SAIDA, 'cabeca.npz'))
    C = np.load(os.path.join(os.path.dirname(SAIDA), 'rostos', 'couros.npy')).astype(float) / 255
    m = C[..., [0, 1, 2, 3, 4, 5, 7, 8, 9, 10]].max(2)
    m = ndimage.grey_dilation(m, size=(17, 17))
    v = le(m[..., None], z['uv'])[:, 0]
    I = z['I']
    ok = (v[I].max(1) > 0.02) & (z['V'][I][:, :, 1].min(1) > 1.55)
    I = I[ok]
    q, i = np.unique(I, return_inverse=True)
    I = i.reshape(-1, 3)
    n = len(q)
    alt = np.arange(1, camadas + 1) / camadas
    r = dict(
        V=np.tile(z['V'][q], (camadas, 1)),
        N=np.tile(z['N'][q], (camadas, 1)),
        uv=np.tile(z['uv'][q], (camadas, 1)),
        I=np.concatenate([I + n * k for k in range(camadas)]),
        B=np.tile(z['B'][q], (camadas, 1)),
        w=np.tile(z['w'][q], camadas),
        D=np.zeros((n * camadas, 3)),
        m=np.repeat(alt, n),
        ao=np.ones(n * camadas),
        idc=np.tile(q, camadas),
    )
    return r


def proxi(arq, q, alvo_, img=None, sobe=0.0):
    """Cabelo ou chapéu do MakeHuman (CC0) reduzido, com a claridade dos fios e o recorte na folha."""
    m = molde(q)
    r = m.roupa(arq)
    F, FT = r['F'].reshape(-1, 4), r['FT'].reshape(-1, 4)
    p = Peca(r['V'], F, FT, r['uv'], r['W'])
    n0 = p.normais()
    v, t, I = solda(p)
    V, n = p.V[v], n0[v]
    u0 = p.uv[t]
    lo, hi = np.maximum(u0.min(0), 0), np.minimum(u0.max(0), 1)
    uv = np.clip((u0 - lo) / (hi - lo), 0, 1)
    esc = np.ptp(V, 0).max()
    L = (
        reduz(V, I, alvo_, attr=np.concatenate([n * esc, uv * esc], 1), peso=[0.12] * 3 + [0.5] * 2, erro=0.12)
        if alvo_ < len(I)
        else I
    )
    k, i = np.unique(L, return_inverse=True)
    W = p.W[v][k]
    o = np.argsort(-W, 1)[:, :2]
    w = np.take_along_axis(W, o, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    F_, _, _ = pele()
    ao = np.clip(
        oclusao(
            V[k],
            n[k],
            [(m.V[:13380], np.concatenate([F_[:, [0, 1, 2]], F_[:, [0, 2, 3]]]))],
            raios=24,
            longe=0.10,
            sobe=0.004,
        ),
        0.3,
        1,
    )
    r2 = dict(
        V=V[k], N=n[k], uv=uv[k], B=o, w=w[:, 0], D=np.zeros((len(k), 3)), I=i.reshape(-1, 3), ao=ao, m=np.zeros(len(k))
    )
    if img:
        im = Image.open(os.path.join(humano.A, 'textures', img)).convert('RGBA')
        s_ = im.size
        im = im.crop(
            (int(lo[0] * s_[0]), int((1 - hi[1]) * s_[1]), int(hi[0] * s_[0]), int((1 - lo[1]) * s_[1]))
        ).resize((N, N), Image.LANCZOS)
        a = np.asarray(im, np.float32)[::-1]
        L_ = a[..., :3].mean(2)
        al = a[..., 3]
        med = np.median(L_[al > 128])
        lum = np.clip(L_ / med, 0.1, 2.0)
        lum = espalha(lum[..., None], al > 60)[..., 0]
        r2['img'] = np.stack(
            [np.full((N, N), 128.0), np.full((N, N), 128.0), np.clip(lum * 127.5, 0, 255), al], 2
        ).astype(np.uint8)
    return r2


FEITOS = dict(
    cascaH=lambda: casca(7),
    cascaLongeH=lambda: casca(2),
    cabeloLongoM=lambda: proxi('hair_long01', 'M', 900, 'hair_long01_dye.png'),
    cabeloRaboM=lambda: proxi('hair_ponytail01', 'M', 850, 'hair_ponytail01_dye.png'),
    cabeloCoqueM=lambda: proxi(
        'hair_rehmanpolanski_hair_bun_brown', 'M', 800, 'hair_rehmanpolanski_hair_bun_brown_dye.png'
    ),
    cabeloTrancaM=lambda: proxi('hair_braid01', 'M', 2600, 'hair_braid01_dye.png'),
    cabeloChanelM=lambda: proxi('hair_toigo_curled_under_bob', 'M', 700, 'hair_toigo_curled_under_bob_dye.png'),
    cabeloSoltoH=lambda: proxi('hair_culturalibre_hair_05', 'H', 900, 'hair_culturalibre_hair_05_dye.jpg'),
    chapeuH=lambda: proxi('hat_fedora01', 'H', 420),
    boneH=lambda: bone(),
    boneTrasH=lambda: bone(True),
    boneRetoH=lambda: bone(False, True),
    lupaH=lupa,
    correnteH=corrente,
    correntinhaH=lambda: corrente(False),
    relogioH=relogio,
    bolsaH=bolsa,
)
if __name__ == '__main__':
    nome, exporta.ROUPAS, SAIDA = sys.argv[1:4]
    roupas.PASTA = exporta.ROUPAS
    os.makedirs(SAIDA, exist_ok=True)
    r = FEITOS[nome]()
    np.savez(os.path.join(SAIDA, nome + '.npz'), **r)
    print('pronta', nome, len(r['V']), 'v', len(r['I']), 't')
