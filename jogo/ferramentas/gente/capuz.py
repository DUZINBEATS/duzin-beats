"""Moletom de zíper com capuz: o corpo (canguru), o capuz na cabeça (capuz) e o capuz caído nas costas (capuzCaido).
Uso: capuz.py <canguruH|capuzH|capuzCaidoH> <roupas> <saída>"""

import os, sys
from exporta import *
import exporta, roupas

CAB_, PEITO_ = 3, 2
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def roupa_():
    """O moletom do guarda-roupa com ombro no lugar e a barra presa no quadril pela ribana."""
    from mathutils.bvhtree import BVHTree

    p = ajeita_manga(carrega('moletomH'), 'H', solta=(0.010, 0.013, 0.021))
    F, _, _ = pele()
    vs, fs, o = [], [], 0
    for V, f in [(molde('H').V[:13380], F)] + [(q.V, q.F) for q in map(carrega, ('jeansH', 'bermudaH'))]:
        vs.append(V), fs.append(f + o)
        o += len(V)
    B = BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(fs).tolist())
    V = p.V.copy()
    tronco = (np.abs(V[:, 0]) < 0.27) & (braco(p) < 0.35) & (V[:, 1] < 1.12)
    a = np.arctan2(V[:, 0], V[:, 2])
    base, alto, meio = 0.868, 0.054, np.array([0, 0.0, 0.0])
    q = V[tronco]
    voltas = np.linspace(-np.pi, np.pi, 73)
    chao = np.array([q[np.abs((a[tronco] - t + np.pi) % (2 * np.pi) - np.pi) < 0.12][:, 1].min() for t in voltas])
    y0 = np.interp(a, voltas, chao)
    y = np.where(tronco, base + (V[:, 1] - y0) * (1.12 - base) / (1.12 - y0), V[:, 1])
    raio = {}
    for t in voltas:
        d = np.array([np.sin(t), 0, np.cos(t)])
        r = []
        for h in (base, base + 0.03, base + alto):
            c = B.ray_cast((np.array([0, h, 0]) + d * 0.4).tolist(), (-d).tolist(), 0.4)
            r.append(0.4 - c[3] if c[0] is not None else 0.15)
        raio[t] = max(r)
    rb = np.array([raio[t] for t in voltas])
    rb = np.convolve(np.r_[rb[-4:-1], rb, rb[1:4]], np.ones(7) / 7, 'valid') + 0.011
    R = np.hypot(V[:, 0], V[:, 2])
    cinta = 1 - suave(base + alto - 0.004, base + alto + 0.085, y)
    fofo = 0.012 * np.exp(-(((y - base - alto - 0.045) / 0.035) ** 2))
    novo = R * (1 - cinta) + np.interp(a, voltas, rb) * cinta + fofo
    novo = np.where(tronco, np.maximum(novo, np.interp(a, voltas, rb) * (y < base + 0.12)), R)
    p.V = np.stack([V[:, 0] * novo / np.maximum(R, 1e-6), y, V[:, 2] * novo / np.maximum(R, 1e-6)], 1)
    return p


def corpo_():
    """O moletom já caído no corpo, a gola dele e a cabeça que o capuz veste."""
    from cabeca import variante

    p = roupa_()
    gola = lacos(p.F, p.V)[0]
    F, _, _ = pele()
    m = molde('H').V[:13380]
    cab = []
    for V in (m, variante('icaro')):
        f = F[V[F][:, :, 1].min(1) > 1.44]
        n = Peca(V, F, F, V[:, :2], np.zeros((len(V), 1))).normais()
        cab.append((V + n * 0.010, f))  # um dedo de cabelo
    return p, gola, cab


def na_gola(gola, folga=0.004):
    """Ponto da gola em cada volta: 0 = frente, pi = nuca, sinal = lado."""
    c = gola.mean(0)
    a = np.arctan2(gola[:, 0] - c[0], gola[:, 2] - c[2])
    o = np.argsort(a)
    a, g = a[o], gola[o]
    a, g = np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.r_[g, g, g]

    def f(t):
        t = np.asarray(t, float)
        q = np.stack([np.mean([np.interp(t + d, a, g[:, k]) for d in np.linspace(-0.12, 0.12, 7)], 0) for k in range(3)], -1)
        fora = np.stack([np.sin(t), 0 * t, np.cos(t)], -1)
        return q + fora * folga

    return f


def linha(P, t):
    """Curva lisa pelos pontos (Catmull-Rom)."""
    P = np.array(P, float)
    P = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]
    s = np.clip(np.asarray(t, float), 0, 1) * (len(P) - 3)
    i = np.minimum(s.astype(int), len(P) - 4)
    f = (s - i)[..., None]
    a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)


def malha_(P, uv):
    """Grade (na, nb, 3) → Peca."""
    na, nb = P.shape[:2]
    i = (np.arange(na - 1)[:, None] * nb + np.arange(nb - 1)).ravel()
    F = np.stack([i, i + nb, i + nb + 1, i + 1], 1)
    return P.reshape(-1, 3), F, uv.reshape(-1, 2)


def costura(V, F, casas=1e5):
    """Junta os vértices no mesmo lugar (a emenda do meio)."""
    _, i, j = np.unique(np.round(V * casas).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return V[i], j.reshape(-1)[F]


def pesos(V, n=16):
    W = np.zeros((len(V), n))
    W[:, CAB_] = suave(1.495, 1.60, V[:, 1])
    W[:, PEITO_] = 1 - W[:, CAB_]
    return W


def alisa(p, solto, voltas):
    """Tira o amassado miúdo do simulador; prega grande fica."""
    from scipy.sparse import coo_matrix, diags

    e = np.concatenate([p.F[:, [i, (i + 1) % 4]] for i in range(4)])
    e = np.r_[e, e[:, ::-1]]
    m = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(p.V),) * 2).tocsr()
    m.data[:] = 1
    m = diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m
    V = p.V.copy()
    for _ in range(voltas):
        V = V + (m @ V - V) * solto[:, None]
    return V


def capuz():
    """Dois lados costurados no meio, folgado, que cai na cabeça pelo simulador."""
    p, gola, cab = corpo_()
    g = na_gola(gola)
    na, nb = 40, 34
    a = np.linspace(0, 1, na)[:, None] * np.ones((1, nb))
    b = np.ones((na, 1)) * np.linspace(0, 1, nb)[None]
    fim = g(np.pi)
    meio = linha([(0, 1.772, 0.186), (0, 1.832, 0.118), (0, 1.862, 0.020), (0, 1.862, -0.080), (0, 1.798, -0.158), (0, 1.690, -0.172), (0, 1.580, -0.140), (0, fim[1], fim[2])], a[:, 0])
    lados = []
    for sg in (1, -1):
        baixo = g(sg * (0.05 + (np.pi - 0.05) * a[:, 0] ** 0.85))
        w = 0.198 * (1 - a[:, 0] ** 4) * (0.90 + 0.10 * np.sin(np.pi * np.minimum(a[:, 0] * 1.6, 1)))
        K = (baixo + meio) / 2
        K[:, 0] = sg * w
        K[:, 1] += 0.055
        K[:, 2] += 0.012 * (1 - a[:, 0])
        P = (1 - b)[..., None] ** 2 * baixo[:, None] + 2 * (b * (1 - b))[..., None] * K[:, None] + b[..., None] ** 2 * meio[:, None]
        V, F, uv = malha_(P, np.stack([a * 0.44 + (0 if sg > 0 else 0.5), b * 0.40], -1))
        lados.append((V, F if sg > 0 else F[:, ::-1], uv))
    n = len(lados[0][0])
    V, F = np.r_[lados[0][0], lados[1][0]], np.r_[lados[0][1], lados[1][1] + n]
    FT, uv = F.copy(), np.r_[lados[0][2], lados[1][2]]
    V, F = costura(V, F)
    ok = np.array([len(set(q)) == 4 for q in F])
    q = Peca(V, F[ok], FT[ok], uv, pesos(V))
    d = cKDTree(np.r_[lados[0][0][:nb * na].reshape(na, nb, 3)[:, 0], lados[1][0].reshape(na, nb, 3)[:, 0]]).query(q.V)[0]
    frente = cKDTree(np.r_[lados[0][0].reshape(na, nb, 3)[0], lados[1][0].reshape(na, nb, 3)[0]]).query(q.V)[0]
    costa = np.exp(-((q.V[:, 0] / 0.012) ** 2))  # a costura do meio arma o bico
    preso = np.maximum.reduce([1 - suave(0.004, 0.012, d), 0.86 * (1 - suave(0.002, 0.022, frente)), 0.55 * costa, 0.10 + 0 * d])
    r = cai(q, *junto((p.V, p.F), *cab), preso, quadros=40, rigidez=11, dobra=3.0, massa=0.24, folga=0.006)
    r.V = alisa(r, np.clip(1.2 - 1.2 * preso, 0, 0.6), 9)
    r.W = pesos(r.V)
    # bainha: a boca do capuz dobra para dentro e tem grossura
    L = r.V[_ordem(q, frente < 1e-6, r)]
    r = bainha(r, L)
    r.D = _gordo(p, r)
    return r


def _ordem(q, marca, r):
    """Índices da boca, de um lado ao outro, na ordem."""
    i = np.where(marca)[0]
    t = np.arctan2(q.V[i, 0], q.V[i, 1] - 1.60)
    return i[np.argsort(t)]


def bainha(r, L, raio=0.0052):
    """Rolinho achatado na boca."""
    L = L.copy()
    for _ in range(3):
        L[1:-1] = L[1:-1] * 0.5 + (L[2:] + L[:-2]) * 0.25
    c = np.array([0, 1.62, 0.0])
    T = un(np.gradient(L, axis=0))
    fora = un(L - c - T * ((L - c) * T).sum(1, keepdims=True))
    tras = un(np.cross(T, fora))
    k = np.linspace(0, 2 * np.pi, 7)
    P = L[:, None] + (fora[:, None] * np.cos(k)[None, :, None] * 0.62 + tras[:, None] * np.sin(k)[None, :, None]) * raio
    V, F, uv = malha_(P, np.stack([np.linspace(0, 0.62, len(L))[:, None] * np.ones((1, 7)), np.ones((len(L), 1)) * k[None] / 6.2832 * 0.03 + 1.2], -1))
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 0]])
    ce = V[F].mean(1) - L[(F[:, 0] // 7)]
    if (n * ce).sum() < 0:
        F = F[:, ::-1]
    q = Peca(np.r_[r.V, V], np.r_[r.F, F + len(r.V)], np.r_[r.FT, (F + len(r.uv))], np.r_[r.uv, uv], np.r_[r.W, pesos(V)])
    return q


def _gordo(p, r):
    """Quem é gordo leva a gola junto: a diferença da gola, sumindo para cima."""
    D = np.zeros_like(p.V) if p.D is None else p.D
    k = cKDTree(p.V).query(r.V, k=6)[1]
    return D[k].mean(1) * (1 - suave(1.50, 1.60, r.V[:, 1]))[:, None]


def capuz_caido():
    """Na nuca e nas costas: um saco murcho, com a boca para cima."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    p, gola, cab = corpo_()
    g = na_gola(gola, 0.002)
    B = BVHTree.FromPolygons(p.V.tolist(), p.F.tolist())
    na, nb = 61, 15
    t = np.linspace(-1, 1, na)
    ang = np.pi + t * (np.pi - 0.42)
    costas = (1 - np.cos(ang)) / 2  # 0 na frente, 1 na nuca
    P = np.zeros((na, nb, 3))
    r_ = np.random.default_rng(3)
    onda = gaussian_filter(r_.normal(size=(na, nb)), (2.2, 2.6), mode='nearest')
    onda /= np.abs(onda).max()
    for i in range(na):
        q = g(ang[i])
        d = un(np.array([np.sin(ang[i]), 0, np.cos(ang[i])]))
        comp = 0.020 + 0.035 * suave(0.2, 0.7, costas[i]) + 0.150 * costas[i] ** 5
        passos = 40
        pts, ns = [q], [np.array([0, 1.0, 0])]
        v = q.copy()
        for _ in range(passos):  # escorre pelo ombro e pelas costas
            v = v + d * comp / passos
            h, n, _, _ = B.find_nearest(Vector(v))
            v, n = np.array(h), np.array(n)
            d = d - n * (d @ n) + np.array([-0.03 * d[0], -0.10 * costas[i], 0])
            d = un(d - n * (d @ n))
            pts.append(v)
            ns.append(n)
        pts, ns = np.array(pts), un(gaussian_filter(np.array(ns), (4, 0), mode='nearest'))
        s = np.linspace(0, 1, nb)
        alto = (0.012 + 0.030 * costas[i] ** 1.5) * np.sin(np.pi * np.clip(s * 0.86 + 0.14, 0, 1)) ** 0.7 + 0.004
        k = s * passos
        C = np.stack([np.interp(k, np.arange(passos + 1), pts[:, c]) for c in range(3)], 1)
        M = un(np.stack([np.interp(k, np.arange(passos + 1), ns[:, c]) for c in range(3)], 1))
        up = 0.016 + 0.014 * costas[i]
        P[i] = C + M * (alto * (1 + 0.35 * onda[i] * np.sin(np.pi * s)))[:, None] + np.array([0, 1, 0]) * (up * (1 - s) ** 3)[:, None]
    dentro = np.stack([P[:, 0], P[:, 0] * 0.35 + g(ang) * 0.65 - [0, 0.004, 0], g(ang) - np.stack([np.sin(ang), 0 * ang, np.cos(ang)], 1) * 0.004 - [0, 0.012, 0]], 1)
    G = np.concatenate([dentro[:, ::-1][:, :-1], P], 1)
    nb = G.shape[1]
    V, F, uv = malha_(G, np.stack([np.linspace(0, 0.62, na)[:, None] * np.ones((1, nb)), np.ones((na, 1)) * np.linspace(0, 0.26, nb)[None]], -1))
    q = Peca(V, F, F.copy(), uv, pesos(V))
    n = q.normais().reshape(na, nb, 3)[na // 2, nb // 2]
    if n[2] > 0:
        q.F, q.FT = q.F[:, ::-1], q.FT[:, ::-1]
    q.W[:] = 0
    q.W[:, PEITO_] = 1
    q = q.divide()
    q.D = _gordo(p, q)
    return q


def firme(p, laco, n):
    """Marca n vértices espalhados na borda: ficam onde estão e a borda não vira bico."""
    i = np.where(cKDTree(laco).query(p.V)[0] < 1e-5)[0]
    a = np.arctan2(p.V[i, 0], p.V[i, 2])
    k = [i[np.argmin(np.abs((a - t + np.pi) % (2 * np.pi) - np.pi))] for t in np.linspace(-np.pi, np.pi, n, endpoint=False)]
    m = np.zeros(len(p.V), bool)
    m[k] = True
    return m


def lona(pos, n, S, A, C, ok):
    """Malha grossa: canelado miúdo."""
    r = np.random.default_rng(7)
    g = gaussian_filter(r.normal(size=S.shape), 0.8)
    return S * (1 + g * 0.10), A, C


def canguru():
    """O moletom com zíper na frente, dois bolsos e ribana no punho e na barra."""
    p = roupa_()
    L = lacos(p.F, p.V)
    g, b = L[0], min(L, key=lambda x: x[:, 1].mean())
    kb, km = cKDTree(b), [cKDTree(x) for x in L if x is not g and x is not b]

    def e(pos, n, S, A, C, ok):
        x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
        fr = z > 0.03
        q = pos.reshape(-1, 3)
        db = kb.query(q)[0].reshape(S.shape)
        # ribana
        S = S * (1 - 0.55 * risquinho(db, 0.054, 0.0018)) * np.where(db < 0.054, 0.86 + 0.14 * np.sin(np.arctan2(x, z) * 190), 1)
        for k in km:
            d = k.query(q)[0].reshape(S.shape)
            S = S * (1 - 0.5 * risquinho(d, 0.045, 0.0016)) * np.where(d < 0.045, 0.92, 1)
        # zíper: duas costuras, a vista e o dente de metal
        S = S * np.where(fr, 1 - 0.55 * risquinho(np.abs(x), 0.0145, 0.0012) - 0.35 * risquinho(np.abs(x), 0.0050, 0.0014), 1)
        A = np.where(fr & (np.abs(x) < 0.0026), 1, A * 0)
        S = np.where(fr & (np.abs(x) < 0.0026), 0.75 + 0.35 * np.sign(np.sin(y * 1500)), S)
        # bolso canguru: a boca enviesada de cada lado e o pesponto em volta
        ax = np.abs(x)
        t = np.clip((y - 0.985) / 0.13, 0, 1)
        boca = 0.150 - 0.075 * t
        m = fr & (y > 0.985) & (y < 1.115)
        S = S * np.where(m, 1 - 0.7 * risquinho(ax, boca, 0.0022) - 0.25 * risquinho(ax, boca - 0.016, 0.0012), 1)
        S = S * np.where(fr & (ax < 0.075), 1 - 0.5 * risquinho(y, 1.115, 0.0016), 1)
        return lona(pos, n, S, A, C, ok)

    return assa(p, 1500, fora_de('H'), enfeite=e, trava=(cKDTree(g).query(p.V)[0] < 1e-5) | firme(p, b, 34))


if __name__ == '__main__':
    nome, exporta.ROUPAS, saida = sys.argv[1:4]
    roupas.PASTA = exporta.ROUPAS
    if nome == 'canguruH':
        r = canguru()
    else:
        p = capuz() if nome == 'capuzH' else capuz_caido()
        z = roupa_()
        r = assa(p, 1000 if nome == 'capuzH' else 620, [(z.V, z.tris()[0])], enfeite=lona, longe=0.10)
        r['m'] = np.zeros(len(r['V']))
    np.savez(os.path.join(saida, nome + '.npz'), **r)
    print('pronta', nome, len(r['V']), 'v', len(r['I']), 't', r['V'].min(0).round(3), r['V'].max(0).round(3))
