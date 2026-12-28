"""Carro por corte de silhueta: o perfil de lado cruza com o de cima, a cabine nasce em cima, e vidro, farol,
fresta de porta e friso são recortados na própria lataria (por isso a borda fica nítida em qualquer distância).
Medidas em metros: x = esquerda, y = altura, z = frente; z = 0 no meio do entre-eixos."""

import os, sys, itertools
import numpy as np, numba as nb

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(AQUI, '..', 'gente'), os.path.join(AQUI, '..')]
MAT = [
    'PINTURA',
    'PINTURA2',
    'PLASTICO',
    'BRILHO',
    'BANCO',
    'ALUMINIO',
    'CROMADO',
    'ACO',
    'MOTOR',
    'BORRACHA',
    'ARO',
    'FAROL',
    'PISCA',
    'LANTERNA',
    'ESPELHO',
    'CABO',
    'ESCAPE',
    'LAMPADA',
    'QUADRO',
    'CORRENTE',
    'PAINEL',
    'ADESIVO',
    'VIDRO',
    'PLACA',
    'TECIDO',
    'TUBO',
    'SIRENE',
    'LONA',
    'ESTOFADO',
    'ACRILICO',
]
M = {n: i for i, n in enumerate(MAT)}
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


@nb.njit(parallel=True, fastmath=True, cache=True)
def _sd(P, a, b):
    n = len(P)
    o = np.empty(len(a))
    for i in nb.prange(len(a)):
        d = 1e18
        s = 1.0
        x = a[i]
        y = b[i]
        j = n - 1
        for k in range(n):
            ex = P[j, 0] - P[k, 0]
            ey = P[j, 1] - P[k, 1]
            wx = x - P[k, 0]
            wy = y - P[k, 1]
            t = min(1.0, max(0.0, (wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-18)))
            bx = wx - ex * t
            by = wy - ey * t
            d = min(d, bx * bx + by * by)
            c1 = y >= P[k, 1]
            c2 = y < P[j, 1]
            c3 = ex * wy > ey * wx
            if (c1 and c2 and c3) or (not c1 and not c2 and not c3):
                s = -s
            j = k
        o[i] = s * np.sqrt(d)
    return o


sd = lambda P, a, b: _sd(
    np.ascontiguousarray(P, float), np.ascontiguousarray(a, float).ravel(), np.ascontiguousarray(b, float).ravel()
)


def curva(pts, passo=0.18):
    """Polígono com cantos arredondados: cada ponto é (a, b[, raio])."""
    Q = [np.array(p[:2], float) for p in pts]
    R = [p[2] if len(p) > 2 else 0 for p in pts]
    s = []
    n = len(Q)
    for i in range(n):
        A, B, C = Q[i - 1], Q[i], Q[(i + 1) % n]
        u, v = A - B, C - B
        lu, lv = np.hypot(*u), np.hypot(*v)
        u, v = u / lu, v / lv
        co = np.clip(u @ v, -1, 1)
        th = np.arccos(co)
        if R[i] <= 0 or th > 3.12 or th < 0.02:
            s.append(B)
            continue
        t = min(R[i] / np.tan(th / 2), 0.49 * lu, 0.49 * lv)
        r = t * np.tan(th / 2)
        c = B + un(u + v) * (r / np.sin(th / 2))
        p, q = B + u * t - c, B + v * t - c
        g = np.arctan2(p[0] * q[1] - p[1] * q[0], p @ q)
        k = max(2, int(abs(g) / passo) + 1)
        for f in np.linspace(0, 1, k + 1):
            a = g * f
            s.append(c + np.array([p[0] * np.cos(a) - p[1] * np.sin(a), p[0] * np.sin(a) + p[1] * np.cos(a)]))
    return np.array(s)


espelha = lambda pts: [*pts, *[(-p[0], *p[1:]) for p in pts[::-1] if abs(p[0]) > 1e-9]]


def rinter(a, b, r):
    return np.minimum(np.maximum(a, b), -r) + np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0))


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def caixa(p, c, m, r):
    q = np.abs(p - np.array(c)) - (np.array(m) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def perfil(pares, v):
    a, b = np.array(sorted(pares), float).T
    from scipy.interpolate import PchipInterpolator as P

    return P(a, b, extrapolate=False)(np.clip(v, a[0], a[-1]))


def malha(campo, lo, hi, h):
    """Rede de superfície em cima do campo de distância, assentada na superfície exata, com a normal do próprio campo."""
    E = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]
    n = tuple(map(len, E))
    D = np.empty(n)
    for i in range(0, n[0], 24):
        g = np.stack(np.meshgrid(E[0][i : i + 24], E[1], E[2], indexing='ij'), -1)
        D[i : i + 24] = campo(g.reshape(-1, 3)).reshape(g.shape[:3])
    s = D < 0
    cs = tuple(x - 1 for x in n)
    soma = np.zeros(cs + (3,))
    cont = np.zeros(cs)
    C = [slice(None, -1), slice(1, None)]
    for p, q in itertools.combinations(list(itertools.product((0, 1), repeat=3)), 2):
        if sum(abs(a - b) for a, b in zip(p, q)) != 1:
            continue
        d0, d1 = D[tuple(C[i] for i in p)], D[tuple(C[i] for i in q)]
        m = (d0 < 0) != (d1 < 0)
        w = np.argwhere(m)
        t = d0[m] / (d0[m] - d1[m])
        soma[m] += np.array(p) + t[:, None] * (np.array(q) - np.array(p))
        cont[m] += 1
    usa = cont > 0
    ident = -np.ones(cs, np.int64)
    ident[usa] = np.arange(usa.sum())
    base = np.argwhere(usa)
    V = np.stack([E[i][0] + (base[:, i] + soma[usa][:, i] / cont[usa]) * h for i in range(3)], 1)
    T = []
    for e in range(3):
        u, w = [(1, 2), (2, 0), (0, 1)][e]
        co = np.argwhere(np.diff(s.astype(np.int8), axis=e) != 0)
        co = co[(co[:, u] > 0) & (co[:, w] > 0) & (co[:, u] < n[u] - 1) & (co[:, w] < n[w] - 1)]
        dentro = s[tuple(co.T)]
        q = []
        for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            c = co.copy()
            c[:, u] += du
            c[:, w] += dw
            q.append(ident[tuple(c.T)])
        q = np.stack(q, 1)
        q[~dentro] = q[~dentro][:, ::-1]
        T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    T = np.concatenate(T)
    for _ in range(3):
        g = gradiente(campo, V)
        V = V - g * np.clip(campo(V), -h * 0.6, h * 0.6)[:, None]
    return V, gradiente(campo, V), T


def gradiente(campo, V, e=4e-4):
    g = np.stack([campo(V + np.eye(3)[i] * e) - campo(V - np.eye(3)[i] * e) for i in range(3)], 1)
    return un(g)


def corta(V, N, T, L, g, vale, dentro=None):
    """Parte os triângulos na linha g = 0 e devolve a malha com a borda exata. L = rótulo por triângulo."""
    g = np.where(np.abs(g) < 4e-4, 0, g)
    m = vale[T].all(1)
    s = np.sign(g)[T]
    cruza = m & (s.min(1) < 0) & (s.max(1) > 0)
    fica, FL = T[~cruza], L[~cruza]
    K, KL = T[cruza], L[cruza]
    if not len(K):
        return V, N, T, L
    novos = {}
    ar = np.concatenate([K[:, [0, 1]], K[:, [1, 2]], K[:, [2, 0]]])
    sg = np.sign(g)
    at = sg[ar[:, 0]] * sg[ar[:, 1]] < 0
    a = np.sort(ar[at], 1)
    u, inv = np.unique(a, axis=0, return_inverse=True)
    t = g[u[:, 0]] / (g[u[:, 0]] - g[u[:, 1]])
    P = V[u[:, 0]] + (V[u[:, 1]] - V[u[:, 0]]) * t[:, None]
    Q = un(N[u[:, 0]] + (N[u[:, 1]] - N[u[:, 0]]) * t[:, None])
    idx = np.full(len(ar), -1)
    idx[at] = inv.reshape(-1) + len(V)
    e = idx.reshape(3, -1).T
    out, OL = [], []
    for (a, b, c), (ab, bc, ca), l in zip(K, e, KL):  # poucos milhares: vale a clareza
        pol = [a, ab, b, bc, c, ca]
        pol = [x for x in pol if x >= 0]
        val = [0 if x >= len(V) else sg[x] for x in pol]
        for lado in (1, -1):
            q = [x for x, v in zip(pol, val) if v * lado >= 0]
            for i in range(1, len(q) - 1):
                out.append((q[0], q[i], q[i + 1]))
                OL.append(l)
    return (
        np.concatenate([V, P]),
        np.concatenate([N, Q]),
        np.concatenate([fica, np.array(out, np.int64)]),
        np.concatenate([FL, np.array(OL, L.dtype)]),
    )


def pinta(V, N, T, L, regioes):
    """Aplica as regiões em ordem. regiao = (vista, polígono, material, {larg, quando, fundo})."""
    fundos = []
    for vista, pol, mat, *o in regioes:
        o = o[0] if o else {}
        P = curva(pol)
        ax = np.abs(V[:, 0])
        y, z = V[:, 1], V[:, 2]
        nx, ny, nz = np.abs(N[:, 0]), N[:, 1], N[:, 2]
        g = sd(P, z, y) if vista in 'lado tudo' else sd(P, ax, y) if vista in 'frente tras' else sd(P, ax, z)
        v = {
            'lado': nx > 0.42,
            'tudo': np.ones(len(V), bool),
            'frente': (nz > 0.22) & (z > o.get('z', -9)),
            'tras': (nz < -0.16) & (z < o.get('z', 9)),
            'cima': ny > 0.45,
        }[vista]
        if 'quando' in o:
            v = v & o['quando'](V, N)
        if 'larg' in o:
            w = o['larg'] / 2
            for d in (-w, w):
                n0 = len(V)
                V, N, T, L = corta(V, N, T, L, g + d, v)
                if len(V) > n0:
                    ax = np.abs(V[:, 0])
                    y, z = V[:, 1], V[:, 2]
                    g = (
                        sd(P, z, y)
                        if vista in 'lado tudo'
                        else sd(P, ax, y) if vista in 'frente tras' else sd(P, ax, z)
                    )
                    v = np.r_[v, np.ones(len(V) - n0, bool)]
            c = g[T].mean(1)
            L = np.where(v[T].all(1) & (np.abs(c) < w), M[mat], L)
        else:
            n0 = len(V)
            V, N, T, L = corta(V, N, T, L, g, v)
            ax = np.abs(V[:, 0])
            y, z = V[:, 1], V[:, 2]
            g = sd(P, z, y) if vista in 'lado tudo' else sd(P, ax, y) if vista in 'frente tras' else sd(P, ax, z)
            v = np.r_[v, np.ones(len(V) - n0, bool)]
            k = v[T].all(1) & (g[T].mean(1) < 0)
            L = np.where(k, M[mat], L)
            if o.get('fundo'):
                fundos.append((k, o['fundo'], M[mat], o.get('borda', 'PLASTICO')))
    return V, N, T, L, fundos


def afunda(V, N, T, L, mats):
    """Empurra vidro, farol e fresta para dentro da lataria, com a paredinha em volta. mats: {material: (fundura, borda)}.
    A parede divide vértices ao longo do contorno, senão o redutor não consegue juntar nada."""
    PAREDE = 100
    ang = 40
    for mt, (f, borda) in mats.items():
        k = L == M[mt]
        if not k.any():
            continue
        t = T[k]
        ar = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
        ch = np.sort(ar, 1)
        _, inv, c = np.unique(ch, axis=0, return_inverse=True, return_counts=True)
        solta = ar[c[inv.reshape(-1)] == 1]
        u, i = np.unique(t, return_inverse=True)
        W = V[u] - N[u] * f
        T = T.copy()
        T[k] = i.reshape(-1, 3) + len(V)
        n0 = len(V)
        V = np.concatenate([V, W])
        N = np.concatenate([N, N[u]])
        a, b = solta.T
        n = -un(np.cross(V[b] - V[a], N[a]))
        w, j = np.unique(solta, return_inverse=True)
        j = j.reshape(-1, 2)
        q = np.zeros((len(w), 3))
        np.add.at(q, j[:, 0], n)
        np.add.at(q, j[:, 1], n)
        o = len(V)
        m = len(w)
        V = np.concatenate([V, V[w], V[w] - N[w] * f])
        N = np.concatenate([N, np.tile(un(q), (2, 1))])
        A, B = j[:, 0] + o, j[:, 1] + o
        T = np.concatenate([T, np.stack([A, B, B + m], 1), np.stack([A, B + m, A + m], 1)])
        L = np.concatenate([L, np.full(2 * len(A), M[borda] + PAREDE)])
    return V, N, T, np.where(L >= PAREDE, L - PAREDE, L)


def ilhas(T, n):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    i = np.concatenate([T[:, 0], T[:, 1]])
    j = np.concatenate([T[:, 1], T[:, 2]])
    return connected_components(coo_matrix((np.ones(len(i)), (i, j)), shape=(n, n)), directed=False)[1]


def alisa(V, N, T, vidro):
    """Cada vidro/lente vira uma peça: normal que varia suave (sem herdar a borda da lata) e uv de 0 a 1 dentro dela."""
    c = ilhas(T, len(V))
    N = N.copy()
    U = np.zeros((len(V), 2))
    for q in np.unique(c):
        k = c == q
        P = V[k]
        m = un(N[k].mean(0))
        a, b = (
            (P[:, 2] * -np.sign(m[0]), P[:, 1])
            if abs(m[0]) > abs(m[2]) and abs(m[0]) > abs(m[1])
            else (P[:, 0], P[:, 1]) if abs(m[2]) > abs(m[1]) else (P[:, 0], P[:, 2])
        )
        U[k] = np.stack([(a - a.min()) / max(np.ptp(a), 1e-6), (b - b.min()) / max(np.ptp(b), 1e-6)], 1)
        if vidro and k.sum() > 12:
            s = np.maximum(np.abs(np.stack([a - a.mean(), b - b.mean()], 1)).max(0), 1e-6)
            B = np.stack([np.ones(k.sum()), (a - a.mean()) / s[0], (b - b.mean()) / s[1]], 1)
            w = np.clip((N[k] @ m - 0.9) * 10, 0.01, 1)[:, None]
            X = np.linalg.lstsq(B * w, N[k] * w, rcond=None)[0]
            N[k] = un(B @ X)
    return N, U


def gira(perf, seg, mat, x0=0.0):
    """Torno em volta do eixo x. perf: [(raio, x)] de fora para dentro da curva. Normal aponta para a esquerda do caminho."""
    r, x = np.array(perf, float).T
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    m = len(r)
    d = np.gradient(np.stack([r, x], 1), axis=0)
    n = un(np.stack([d[:, 1], -d[:, 0]], 1))
    co, si = np.cos(a)[:, None], np.sin(a)[:, None]
    V = np.stack([np.repeat(x[None] + x0, seg, 0), co * r, si * r], 2).reshape(-1, 3)
    N = np.stack([np.repeat(n[None, :, 1], seg, 0), co * n[:, 0], si * n[:, 0]], 2).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(seg), np.arange(m - 1), indexing='ij')
    p, q = (i * m + j).ravel(), ((i + 1) % seg * m + j).ravel()
    I = np.concatenate([np.stack([p, q, q + 1], 1), np.stack([p, q + 1, p + 1], 1)])
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    k = (f * N[I].mean(1)).sum(1) < 0
    I[k] = I[k][:, ::-1]
    return mat, V, N, I


def tubo(C, r, lados=6, mat='CABO'):
    C = np.asarray(C, float)
    T = un(np.gradient(C, axis=0))
    ref = un(np.cross(T[0], [0.13, 0.2, 1]))
    X = np.zeros_like(C)
    for i in range(len(C)):
        ref = un(ref - T[i] * (ref @ T[i]))
        X[i] = ref
    Y = np.cross(X, T)
    a = np.linspace(0, 2 * np.pi, lados, endpoint=False)
    n = np.cos(a)[None, :, None] * X[:, None] + np.sin(a)[None, :, None] * Y[:, None]
    r = np.broadcast_to(np.asarray(r, float), (len(C),))
    P = C[:, None] + n * r[:, None, None]
    i = (np.arange(len(C) - 1)[:, None] * lados + np.arange(lados)).ravel()
    j = (np.arange(len(C) - 1)[:, None] * lados + (np.arange(lados) + 1) % lados).ravel()
    I = np.concatenate([np.stack([i, j, j + lados], 1), np.stack([i, j + lados, i + lados], 1)])
    P = P.reshape(-1, 3)
    n = n.reshape(-1, 3)
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    k = (f * n[I].mean(1)).sum(1) < 0
    I[k] = I[k][:, ::-1]
    return mat, P, n, I


def solido(campo, lo, hi, h, mat, alvo=200, erro=0.02):
    """Peça pequena por campo de distância, já reduzida."""
    from tela import reduz

    V, N, T = malha(campo, lo, hi, h)
    I = reduz(V, T, alvo, attr=N * 0.02, peso=np.ones(3), erro=erro)
    u, i = np.unique(I, return_inverse=True)
    return mat, V[u], N[u], i.reshape(-1, 3)


def bloco(c, m, r, mat, alvo=60, h=None):
    c, m = np.array(c, float), np.array(m, float)
    return solido(lambda p: caixa(p, c, m, r), c - m - 0.02, c + m + 0.02, h or max(0.004, m.max() / 14), mat, alvo)


def quadro(c, u, v, mat):
    c, u, v = (np.array(x, float) for x in (c, u, v))
    P = np.array([c - u - v, c + u - v, c + u + v, c - u + v])
    return (
        mat,
        P,
        np.tile(un(np.cross(u, v)), (4, 1)),
        np.array([[0, 1, 2], [0, 2, 3]]),
        np.array([[0, 0], [1, 0], [1, 1], [0, 1.0]]),
    )


def roda(R, larg, estilo, nivel):
    """Roda centrada na origem, face de fora em +x. estilo: calota | ferro | esporte | estrela | turbina."""
    h = larg / 2
    seg = (30, 18, 10)[nivel]
    ar = {'calota': 0.66, 'ferro': 0.66, 'esporte': 0.70, 'estrela': 0.74, 'turbina': 0.76}[estilo] * R
    pecas = [
        gira(
            [
                (ar, -h * 0.78),
                (R * 0.84, -h),
                (R * 0.955, -h * 0.86),
                (R, -h * 0.55),
                (R, h * 0.55),
                (R * 0.955, h * 0.86),
                (R * 0.84, h),
                (ar, h * 0.78),
            ][:: 1 if nivel < 2 else 1],
            seg,
            'BORRACHA',
        )
    ]
    pecas.append(
        gira(
            [(ar * 1.02, h * 0.80), (ar * 0.95, h * 0.72), (ar * 0.92, h * 0.2), (ar * 0.92, -h * 0.8)],
            seg,
            'ARO' if estilo != 'ferro' else 'QUADRO',
        )
    )
    if nivel == 2:
        pecas.append(gira([(0.001, h * 0.45), (ar * 0.93, h * 0.5)][::-1], seg, 'ARO'))
        return pecas
    N = {'calota': 10, 'ferro': 8, 'esporte': 5, 'estrela': 6, 'turbina': 12}[estilo]

    def face(p):
        x, y, z = p.T
        r = np.hypot(y, z)
        a = (np.arctan2(z, y) + np.pi / N + (r * 2.2 if estilo == 'turbina' else 0)) % (2 * np.pi / N) - np.pi / N
        t, l = np.abs(r * np.sin(a)), r * np.cos(a)
        if estilo in ('calota', 'ferro'):  # disco com furos em volta
            fr = ar * (0.70 if estilo == 'calota' else 0.72)
            furo = np.hypot(np.maximum(np.abs(l - fr) - ar * 0.075, 0), t) - ar * (
                0.052 if estilo == 'calota' else 0.085
            )
            pl = (
                np.abs(
                    x - h * (0.62 + 0.18 * np.cos(r / ar * 3.1) - (0.30 * (r < ar * 0.3) if estilo == 'ferro' else 0))
                )
                - 0.006
            )
            return np.maximum(np.maximum(pl, -furo), r - ar * 0.94)
        w = ar * {'esporte': 0.17, 'estrela': 0.085, 'turbina': 0.07}[estilo] * (1.25 - 0.45 * l / ar)
        d = t - w
        if estilo == 'estrela':
            d = np.maximum(d, -(t - w * 0.28 + (l < ar * 0.45) * 1.0))
        d = np.minimum(d, r - ar * 0.24)
        d = np.maximum(d, r - ar * 0.97)
        fx = h * (0.74 - 0.30 * np.maximum(1 - r / ar, 0) ** 1.5)
        return np.maximum(d, np.abs(x - fx + 0.012) - 0.013)

    pecas.append(
        solido(
            face,
            [-0.01, -ar - 0.01, -ar - 0.01],
            [h + 0.01, ar + 0.01, ar + 0.01],
            ar / 46,
            'ARO' if estilo != 'ferro' else 'QUADRO',
            900 if nivel == 0 else 220,
            0.012 if nivel == 0 else 0.06,
        )
    )
    pecas.append(gira([(ar * 0.9, h * 0.02), (0.02, h * 0.02)], 14, 'ACO'))
    pecas.append(
        gira([(0.034, h * 0.60), (0.03, h * 0.70), (0.001, h * 0.72)], 10, 'ACO' if estilo != 'calota' else 'ARO')
    )
    return pecas
