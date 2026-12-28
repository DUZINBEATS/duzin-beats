"""Converte o modelo "CG 160" (rafaazx1000, Sketchfab, CC-BY 4.0) na moto Ligeira 160 do jogo.
Sai: emblema e nome de fabricante, face escondida. Entra: partes que se mexem, material por peça, sombra de contato
no vértice, corrente e adesivos nossos, três níveis de detalhe.   Uso: ligeira.py <arquivo.glb> <saida.npz>"""

import json, os, struct, sys
import numpy as np
import bpy  # traz o mathutils

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(AQUI, '..', 'gente'), os.path.join(AQUI, '..')]
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from tela import reduz, oclusao

# material de cada vértice (a cor de verdade fica em src/veiculos/frota.js, na mesma ordem)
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
]
M = {n: i for i, n in enumerate(MAT)}
GRUPO = ['corpo', 'guidao', 'garfo', 'rodaF', 'rodaT', 'balanca', 'mola']
G = {n: i for i, n in enumerate(GRUPO)}
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def le_glb(arq):
    b = open(arq, 'rb').read()
    o = 12
    J = B = None
    while o < len(b):
        n, k = struct.unpack('<I4s', b[o : o + 8])
        if k == b'JSON':
            J = json.loads(b[o + 8 : o + 8 + n])
        else:
            B = b[o + 8 : o + 8 + n]
        o += 8 + n
    T = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
    C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    saida = []

    def ac(i):
        a = J['accessors'][i]
        v = J['bufferViews'][a['bufferView']]
        t = np.dtype(T[a['componentType']])
        c = C[a['type']]
        s = v.get('byteStride') or t.itemsize * c
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return (
            np.lib.stride_tricks.as_strided(
                np.frombuffer(B, np.uint8, (a['count'] - 1) * s + t.itemsize * c, o),
                (a['count'], t.itemsize * c),
                (s, 1),
            )
            .copy()
            .view(t)
            .reshape(-1, c)
        )

    def anda(i, P):
        n = J['nodes'][i]
        W = P @ (np.array(n['matrix'], float).reshape(4, 4).T if 'matrix' in n else np.eye(4))
        if 'mesh' in n:
            for p in J['meshes'][n['mesh']]['primitives']:
                V = ac(p['attributes']['POSITION']).astype(float)
                N = ac(p['attributes']['NORMAL']).astype(float)
                saida.append(
                    (
                        n['mesh'],
                        V @ W[:3, :3].T + W[:3, 3],
                        un(N @ np.linalg.inv(W[:3, :3])),
                        ac(p['indices']).reshape(-1, 3).astype(np.int64),
                    )
                )
        for c in n.get('children', []):
            anda(c, W)

    for r in J['scenes'][J.get('scene', 0)]['nodes']:
        anda(r, np.eye(4))
    return saida


from acervo import ordena, direcao


def ilhas(V, I):
    q, i = np.unique(np.round(V * 2e4).astype(np.int64), axis=0, return_inverse=True)
    T = i.reshape(-1)[I]
    n = len(q)
    g = connected_components(
        coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (n, n)), directed=False
    )[1]
    return g[T[:, 0]]


FORA = {
    2: {2, 3, *range(32, 40), *range(41, 46), *range(113, 127), 136, 137},
    4: {*range(0, 19), *range(86, 105)},
    18: {1, 7, 72, 73},
    7: {0, 1, 2},
}  # marca, nome e faixa do fabricante


def de_quem(m, c, lo, hi):
    """(grupo, material) de cada pedaço solto, no espaço normalizado do arquivo."""
    x, y, z = (lo + hi) / 2
    ax = abs(x)
    rf = np.hypot(y - 0.322, z - 0.684)
    rt = np.hypot(y - 0.322, z + 0.665)
    if m == 0:
        return 'corpo', 'LANTERNA' if c in (1, 2) else 'LAMPADA'
    if m == 1:
        return 'corpo', 'PISCA'
    if m == 2:
        if c == 0:
            return 'corpo', 'ESCAPE'
        if c in (87, 19, 52, 90, 89, 53, 54):
            return 'balanca', 'BRILHO'
        if c in (17, 101):
            return 'corpo', 'ALUMINIO'
        if c in (4, 93):
            return 'corpo', 'CROMADO'
        if c in (1, 135, 7, 132, 133, 134, 5, 6, 25, 118):
            return 'corpo', 'PLASTICO'
        return 'corpo', 'MOTOR'
    if m == 3:
        if c in (150, 10):
            return 'guidao', 'TUBO'
        if c in (8, 0, 167):
            return 'guidao', 'CROMADO'
        if c == 3:
            return 'guidao', 'BRILHO'
        return 'guidao', 'LAMPADA' if y > 0.85 and z > 0.5 and ax < 0.03 else 'PLASTICO'
    if m == 4:
        return 'corpo', 'ACO' if c in (22, 35, 23) else 'ALUMINIO'
    if m == 5:
        return 'corpo', 'BRILHO' if c == 0 else 'ALUMINIO'
    if m == 6:
        return 'rodaF', 'ARO'
    if m == 8:
        return 'garfo', 'BRILHO' if c in (0, 3) else 'ACO'
    if m == 9:
        return 'rodaT', 'ARO'
    if m == 10:
        if c == 22:
            return 'corpo', 'BANCO'
        if c in (23, 89):
            return 'mola', 'BRILHO'
        if c in (0, 111, 2, 108):
            return 'corpo', 'BORRACHA'
        if c in (50, 47, 62, 61, 60, 75):
            return 'corpo', 'CABO'
        if c in (66, 54, 32, 21, 12, 41, 76, 68, 69):
            return 'corpo', 'QUADRO'
        return 'corpo', 'PLASTICO'
    if m == 11:
        return 'guidao', 'ALUMINIO' if c in (27, 28, 55, 1, 58, 0, 37) else 'CABO'
    if m == 12:
        return 'guidao', 'BORRACHA' if c in (4, 37) else 'PLASTICO'
    if m in (13, 14):
        if m == 14 or (ax < 0.02 and rf < 0.36 and c in (10, 17, 18)) or (rf < 0.345 and rf > 0.2 and ax < 0.05):
            return 'rodaF', 'BORRACHA'
        return 'guidao', 'VIDRO' if c == 9 else 'PLASTICO'
    if m in (15, 16):
        return 'rodaT', 'BORRACHA'
    if m == 17:
        return 'guidao', 'FAROL' if c == 2 else 'PISCA' if c in (0, 3) else 'LAMPADA'
    if m == 18:
        if c == 22:
            return 'garfo', 'PINTURA2'
        if c in (8, 35, 55):
            return 'garfo', 'ACO'
        if c in (52, 5):
            return 'guidao', 'PINTURA'
        if c in (31, 32, 33):
            return 'corpo', 'LANTERNA'
        if c in (36, 40):
            return 'corpo', 'ALUMINIO'
        if c in (4, 59, 0, 3, 56):
            return 'corpo', 'PINTURA'
        return ('guidao' if z > 0.4 and y > 0.7 else 'garfo' if z > 0.45 else 'corpo'), 'ACO'
    if m == 19:
        if c == 16:
            return 'garfo', 'CABO'
        if c == 15:
            return 'corpo', 'CABO'
        if z > 0.5:
            return 'garfo', 'PLASTICO' if c in (797, 0) else 'ALUMINIO'
        if c in (269,):
            return 'balanca', 'PLASTICO'
        if c in (705, 12):
            return 'balanca', 'QUADRO'
        if c in (34, 1337, 22, 21, 1521):
            return 'balanca', 'ALUMINIO'
        if c in (5, 31, 23, 1556, 30, 33, 29, 32):
            return 'balanca', 'ACO'
        if c == 27:
            return 'corpo', 'QUADRO'
        return 'balanca', 'SAI'  # elos: a corrente é refeita com poucos triângulos
    if m == 20:
        return 'guidao', 'PLASTICO'
    if m == 21:
        return 'guidao', 'ESPELHO'
    if m == 22:
        return ('rodaF' if z > 0 else 'rodaT'), 'ACO'
    return 'corpo', 'PLASTICO'


def tubo(C, r, lados=6):
    C = np.asarray(C, float)
    T = un(np.gradient(C, axis=0))
    ref = un(np.cross(T[0], [0, 1, 0.1]))
    X = np.zeros_like(C)
    for i in range(len(C)):
        ref = un(ref - T[i] * (ref @ T[i]))
        X[i] = ref
    Y = np.cross(X, T)
    a = np.linspace(0, 2 * np.pi, lados, endpoint=False)
    n = np.cos(a)[None, :, None] * X[:, None] + np.sin(a)[None, :, None] * Y[:, None]
    P = C[:, None] + n * r
    i = np.arange(len(C) - 1)[:, None] * lados + np.arange(lados)
    j = np.arange(len(C) - 1)[:, None] * lados + (np.arange(lados) + 1) % lados
    I = np.concatenate(
        [np.stack([i, j, j + lados], -1).reshape(-1, 3), np.stack([i, j + lados, i + lados], -1).reshape(-1, 3)]
    )
    return P.reshape(-1, 3), n.reshape(-1, 3), I


def escondidos(V, I, raios=20):
    """Triângulos que não enxergam o lado de fora por nenhum lado."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector

    P = V[I].mean(1)
    fn = un(np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]))
    B = BVHTree.FromPolygons(V.tolist(), I.tolist())
    k = np.arange(raios)
    g = np.pi * (3 - 5**0.5)
    z = 1 - 2 * (k + 0.5) / raios
    D = np.stack([np.sqrt(1 - z * z) * np.cos(g * k), z, np.sqrt(1 - z * z) * np.sin(g * k)], 1)
    fora = np.ones(len(I), bool)
    for i in range(len(I)):
        for d in D:
            s = 1.0 if d @ fn[i] > 0 else -1.0
            if B.ray_cast(Vector(P[i] + fn[i] * s * 0.0008), Vector(d), 3.0)[0] is None:
                fora[i] = False
                break
    return fora


def solda(V, N, Gr, Mt, I, passo=0.34):
    """Junta vértices iguais que só estavam separados por emenda de textura."""
    k = np.concatenate([np.round(V * 2e4), np.round(N / passo), Gr[:, None], Mt[:, None]], 1).astype(np.int64)
    u, p, i = np.unique(k, axis=0, return_index=True, return_inverse=True)
    T = p[i.reshape(-1)][I]
    return T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]


def enxuga(V, N, I, Mt, ao, alvo, erro, poda, pn=0.05, pm=0.6):
    """Reduz por ilha de tamanho: peça minúscula some nos níveis de longe, o resto divide o orçamento."""
    if poda:
        g = ilhas(V, I)
        a = np.linalg.norm(np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]), axis=1) / 2
        n = g.max() + 1
        ar = np.bincount(g, a, n)
        I = I[ar[g] > poda]
    at = np.concatenate([N * pn, ao[:, None] * pn * 0.4, (Mt[:, None] == np.unique(Mt)) * pm], 1)
    if len(I) <= alvo:
        return I
    R = reduz(V, I, max(12, alvo), attr=at, peso=np.ones(at.shape[1]), erro=erro)
    if len(R) <= alvo * 1.5 or erro < 0.1:
        return R
    # sobrou demais (casca aberta, mola, cabo): cada ilha teimosa passa pelo redutor que ignora a costura
    import meshoptimizer as mo

    g = ilhas(V, R)
    n = np.bincount(g)
    sai = []
    for k in np.flatnonzero(n):
        t = R[g == k]
        q = max(4, int(n[k] * alvo / len(R)))
        if n[k] > 24:
            u, i = np.unique(t, return_inverse=True)
            P = np.ascontiguousarray(V[u], np.float32)
            d = np.zeros(t.size, np.uint32)
            m = mo.simplify_sloppy(
                d, i.astype(np.uint32).ravel(), P, target_index_count=q * 3, target_error=0.5, vertex_count=len(P)
            )
            t2 = u[d[:m].reshape(-1, 3)]
            t = t2 if len(t2) else t
        sai.append(t)
    return np.concatenate(sai)


def adesivo(V, I, lado, centro, larg, alt, nu=14, nv=6, giro=0.0, sobe=0.0016):
    """Folha de adesivo colada na superfície, vista de lado. uv 0..1 sempre legível."""
    from mathutils.bvhtree import BVHTree

    B = BVHTree.FromPolygons(V.tolist(), I.tolist())
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    c, s = np.cos(giro), np.sin(giro)
    a, b = (u - 0.5) * larg, (v - 0.5) * alt
    z = centro[0] + (a * c - b * s) * (-lado)
    y = centro[1] + a * s + b * c
    P = np.zeros(u.shape + (3,))
    N = np.zeros_like(P)
    ok = np.ones(u.shape, bool)
    for i in np.ndindex(u.shape):
        h = B.ray_cast([lado * 0.6, y[i], z[i]], [-lado, 0, 0], 1.2)
        if h[0] is None:
            ok[i] = False
            continue
        n = np.array(h[1])
        n = n if n[0] * lado > 0 else -n
        P[i] = np.array(h[0]) + n * sobe
        N[i] = n
    i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
    Q = np.stack([i, i + 1, i + nu + 2, i + nu + 1], 1)
    Q = Q[ok.ravel()[Q].all(1)]
    x = P.reshape(-1, 3)[:, 0]
    Q = Q[np.ptp(x[Q], axis=1) < 0.05]
    T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    return P.reshape(-1, 3), N.reshape(-1, 3), np.stack([u.ravel(), v.ravel()], 1), T


def monta(arq):
    ms = le_glb(arq)
    A = np.concatenate([m[1] for m in ms])
    lo, hi = A.min(0), A.max(0)
    c = (lo + hi) / 2
    e = 2.0 / (hi - lo).max()
    K = 0.98
    Vs, Ns, Is, Gs, Ms, n = [], [], [], [], [], 0
    for m, V, N, I in ms:
        V = (V - [c[0], lo[1], c[2]]) * e
        g = ilhas(V, I)
        for k in np.unique(g):
            if k in FORA.get(m, ()):
                continue
            t = I[g == k]
            P = V[t].reshape(-1, 3)
            gr, mt = de_quem(m, int(k), P.min(0), P.max(0))
            if mt == 'SAI':
                continue
            u, i = np.unique(t, return_inverse=True)
            Vs.append(V[u])
            Ns.append(N[u])
            Is.append(i.reshape(-1, 3) + n)
            Gs.append(np.full(len(u), G[gr]))
            Ms.append(np.full(len(u), M[mt]))
            n += len(u)
    V, N, I, Gr, Mt = np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Is), np.concatenate(Gs), np.concatenate(Ms)
    return V, N, I, Gr, Mt


def base(arq):
    """Parte lenta: visibilidade e sombra. Fica guardada para não repetir."""
    V, N, I, Gr, Mt = monta(arq)
    K = 0.98
    esc = escondidos(V, I)
    print('escondidos', esc.sum(), 'de', len(I))
    I = I[~esc]
    # corrente: duas corridas e as voltas, elos marcados pela alternância de sombra
    pr, pg = np.array([0.0655, 0.322, -0.655]), np.array([0.0655, 0.375, -0.085])
    rr, rg = 0.066, 0.028
    a = np.linspace(np.pi / 2, 3 * np.pi / 2, 9)
    C = [
        np.stack([np.full(9, 0.0655), pr[1] + rr * np.sin(a), pr[2] + rr * np.cos(a)], 1),
        np.stack(
            [
                np.full(9, 0.0655),
                pg[1] - rg * np.cos(np.linspace(0, np.pi, 9)),
                pg[2] + rg * np.sin(np.linspace(0, np.pi, 9)),
            ],
            1,
        ),
    ]
    C = np.concatenate([*C, C[0][:1]])
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    s = np.linspace(0, L[-1], 91)
    C = np.stack([np.interp(s, L, C[:, q]) for q in range(3)], 1)
    cv, cn, ci = tubo(C, 0.0066, 4)
    cv[:, 0] = 0.0655 + (cv[:, 0] - 0.0655) * 0.72
    o = len(V)
    V = np.concatenate([V, cv])
    N = np.concatenate([N, cn])
    I = np.concatenate([I, ci + o])
    Gr = np.r_[Gr, np.full(len(cv), G['balanca'])]
    Mt = np.r_[Mt, np.full(len(cv), M['CORRENTE'])]
    I = solda(V, N, Gr, Mt, I)
    usa, i = np.unique(I, return_inverse=True)
    V, N, Gr, Mt, I = V[usa], N[usa], Gr[usa], Mt[usa], i.reshape(-1, 3)
    print('soldada', len(V), 'v', len(I), 't')
    # chão no zero, centro do entre-eixos na origem, eixo da roda em metros de verdade
    V = V * K
    F, T_ = np.array([0, 0.322, 0.684]) * K, np.array([0, 0.322, -0.665]) * K
    meio = (F[2] + T_[2]) / 2
    V[:, 2] -= meio
    F[2] -= meio
    T_[2] -= meio
    ao = np.clip(oclusao(V, N, [(V, I)], raios=36, longe=0.22, sobe=0.002) ** 0.8, 0.12, 1)
    k = Mt == M['CORRENTE']
    ao[k] *= np.where((np.arange(k.sum()) // 4) % 2, 1, 0.45)
    t = V[(Mt == M['TUBO']) & (V[:, 0] > 0)]
    d = np.linalg.svd(t - t.mean(0), full_matrices=False)[2][0]
    d = d if d[1] > 0 else -d
    eixo = np.array([0, *(d[1:] / np.linalg.norm(d[1:]))])
    return dict(V=V, N=N, I=I, Gr=Gr, Mt=Mt, ao=ao, rodaF=F, rodaT=T_, eixo=eixo, pe=t.mean(0) * [0, 1, 1])


def roda(c, R, larg, seg, raios, disco=0, aro=0.72, lado=1):
    """Roda leve para os níveis de longe: pneu redondo, aro, raios em Y e disco. Devolve [(material, V, N, I)]."""
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    sai = []

    def giro(perfil, mat):
        r, x = np.array(perfil, float).T
        m = len(r)
        V = np.stack([np.repeat(x[None], seg, 0), np.cos(a)[:, None] * r, np.sin(a)[:, None] * r], 2)
        d = np.gradient(np.stack([r, x], 1), axis=0)
        n = np.stack([d[:, 0], -d[:, 1]], 1)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        N = np.stack(
            [
                np.repeat(-n[None, :, 0], seg, 0) * -1,
                np.cos(a)[:, None] * -n[:, 1] * -1,
                np.sin(a)[:, None] * -n[:, 1] * -1,
            ],
            2,
        )
        i, j = np.meshgrid(np.arange(seg), np.arange(m - 1), indexing='ij')
        p, q = i * m + j, (i + 1) % seg * m + j
        I = np.concatenate([np.stack([p, q, q + 1], 2).reshape(-1, 3), np.stack([p, q + 1, p + 1], 2).reshape(-1, 3)])
        V = V.reshape(-1, 3)
        N = N.reshape(-1, 3)
        f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
        o = V - np.array([0, 0, 0])
        r_ = np.c_[
            V[:, 0] * 1.5,
            V[:, 1:] * (1 - (R - (R * (1 + aro) / 2)) / np.maximum(np.linalg.norm(V[:, 1:], axis=1), 1e-6))[:, None],
        ]
        N = r_ / (np.linalg.norm(r_, axis=1, keepdims=True) + 1e-9)
        k = (f * N[I[:, 0]]).sum(1) < 0
        I[k] = I[k][:, ::-1]
        sai.append((mat, V + c, N, I))

    h = larg / 2
    giro(
        [
            (R * aro, h * 0.72),
            (R * 0.86, h),
            (R * 0.965, h * 0.72),
            (R, 0),
            (R * 0.965, -h * 0.72),
            (R * 0.86, -h),
            (R * aro, -h * 0.72),
        ],
        'BORRACHA',
    )
    giro(
        [
            (R * aro * 1.01, h * 0.74),
            (R * aro * 0.88, h * 0.5),
            (R * aro * 0.88, -h * 0.5),
            (R * aro * 1.01, -h * 0.74),
        ],
        'ARO',
    )
    P, NN, II, o = [], [], [], 0
    for k in range(raios):
        t = 2 * np.pi * k / raios
        u, w = np.array([0, np.cos(t), np.sin(t)]), np.array([0, -np.sin(t), np.cos(t)])
        for x in (h * 0.34, -h * 0.34):
            v = np.array(
                [
                    u * R * 0.1 - w * R * 0.05,
                    u * R * 0.1 + w * R * 0.05,
                    u * R * aro * 0.92 + w * R * 0.035,
                    u * R * aro * 0.92 - w * R * 0.035,
                ]
            ) + [x, 0, 0]
            P.append(v)
            NN.append(np.tile([np.sign(x), 0, 0], (4, 1)))
            II.append(np.array([[0, 1, 2], [0, 2, 3]]) + o)
            o += 4
    sai.append(('ARO', np.concatenate(P) + c, np.concatenate(NN), np.concatenate(II)))
    if disco:
        e = np.linspace(0, 2 * np.pi, 13)[:-1]
        x = lado * (h + 0.012)
        V = np.concatenate([np.stack([np.full(12, x), np.cos(e) * r, np.sin(e) * r], 1) for r in (disco * 0.62, disco)])
        i = np.arange(12)
        j = (i + 1) % 12
        sai.append(
            (
                'ALUMINIO',
                V + c,
                np.tile([lado, 0, 0], (24, 1)),
                np.concatenate([np.stack([i, i + 12, j + 12], 1), np.stack([i, j + 12, j], 1)]),
            )
        )
    return sai


NIVEIS = (
    ('0', 37000, 0.012, 0, 0.05, 0.6),
    ('1', 6500, 0.30, 0.0010, 0.012, 0.10),
    ('2', 1400, 1.5, 0.012, 0.002, 0.03),
)
QUOTA = {'rodaF': 0.13, 'rodaT': 0.13, 'garfo': 0.09, 'guidao': 0.26, 'corpo': 0.32, 'balanca': 0.04, 'mola': 0.03}


def niveis(b, folhas=()):
    """Três níveis de detalhe. folhas: [(grupo, material, V, N, uv, I)] entram inteiras em todos (adesivo, painel)."""
    V, N, I, Gr, Mt, ao = (b[k] for k in ('V', 'N', 'I', 'Gr', 'Mt', 'ao'))
    out = {}
    for nome, alvo, erro, poda, pn, pm in NIVEIS:
        P, Nn, II, GG, MM, AA, UU, o = [], [], [], [], [], [], [], 0
        for g in range(len(GRUPO)):
            t = I[Gr[I[:, 0]] == g]
            if not len(t) or (nome != '0' and GRUPO[g] in ('rodaF', 'rodaT')):
                continue
            u, i = np.unique(t, return_inverse=True)
            r = enxuga(
                V[u],
                N[u],
                i.reshape(-1, 3),
                Mt[u],
                ao[u],
                int(alvo * QUOTA[GRUPO[g]]),
                erro,
                poda * (0.3 if GRUPO[g] == 'mola' else 1),
                pn,
                pm,
            )
            if not len(r):
                continue
            w, i = np.unique(r, return_inverse=True)
            w = u[w]
            P.append(V[w])
            Nn.append(N[w])
            MM.append(Mt[w])
            AA.append(ao[w])
            GG.append(np.full(len(w), g))
            UU.append(np.zeros((len(w), 2)))
            II.append(i.reshape(-1, 3) + o)
            o += len(w)
        extra = (
            []
            if nome == '0'
            else [
                (gr, mt, v, n, np.zeros((len(v), 2)), t)
                for gr, larg, disco in (('rodaF', 0.085, 0.12), ('rodaT', 0.105, 0))
                for mt, v, n, t in roda(
                    b[gr], 0.3135, larg, 22 if nome == '1' else 12, 10 if nome == '1' else 5, disco, lado=-1
                )
            ]
        )
        for gr, mt, v, n, uv, t in [*folhas, *extra]:
            u, i = np.unique(t, return_inverse=True)
            P.append(v[u])
            Nn.append(n[u])
            MM.append(np.full(len(u), M[mt]))
            AA.append(np.ones(len(u)))
            GG.append(np.full(len(u), G[gr]))
            UU.append(uv[u])
            II.append(i.reshape(-1, 3) + o)
            o += len(u)
        P, Nn, II, GG, MM, AA, UU = map(np.concatenate, (P, Nn, II, GG, MM, AA, UU))
        print(
            'nível',
            nome,
            len(P),
            'v',
            len(II),
            't',
            {GRUPO[g]: int((GG[II[:, 0]] == g).sum()) for g in range(len(GRUPO))},
        )
        out[nome] = dict(V=P, N=Nn, I=II, G=GG, M=MM, A=AA, U=UU)
    return out


def empacota(nome, b, ns, vet, meta, extra=None):
    """Põe um veículo no pacote: 14 bytes por vértice."""
    A = np.concatenate([n['V'] for n in ns.values()])
    lo, hi = A.min(0), A.max(0)
    c = (lo + hi) / 2
    e = (hi - lo).max() / 2 / 32767
    info = dict(
        centro=c.round(5).tolist(),
        passo=float(e),
        rodaF=np.round(b['rodaF'], 4).tolist(),
        rodaT=np.round(b['rodaT'], 4).tolist(),
        eixo=np.round(b['eixo'], 5).tolist(),
        pe=np.round(b['pe'], 4).tolist(),
        niveis=len(ns),
        **(extra or {}),
    )
    for q, n in ns.items():
        o, I = ordena(n['V'], n['I'])
        k = f'{nome}.{q}.'
        vet[k + 'p'] = np.round((n['V'][o] - c) / e).astype(np.int16)
        vet[k + 'n'] = direcao(n['N'][o])
        vet[k + 'q'] = np.stack([n['A'][o] * 255, n['M'][o], n['G'][o]], 1).round().astype(np.uint8)
        vet[k + 'u'] = np.round(np.clip(n['U'][o], 0, 1) * 255).astype(np.uint8)
        vet[k + 'i'] = I.astype(np.uint16 if len(o) < 65536 else np.uint32).reshape(-1, 1)
    meta[nome] = info


def quadro(c, u, v, nu=1, nv=1):
    """Folha plana: centro, meia largura e meia altura (vetores). Frente = u × v."""
    c, u, v = (np.array(x, float) for x in (c, u, v))
    a, b = np.meshgrid(np.linspace(-1, 1, nu + 1), np.linspace(-1, 1, nv + 1))
    P = c + a.reshape(-1, 1) * u + b.reshape(-1, 1) * v
    n = un(np.cross(u, v))
    i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
    return (
        P,
        np.tile(n, (len(P), 1)),
        np.stack([a.ravel() * 0.5 + 0.5, b.ravel() * 0.5 + 0.5], 1),
        np.concatenate([np.stack([i, i + 1, i + nu + 2], 1), np.stack([i, i + nu + 2, i + nu + 1], 1)]),
    )


def sem_retrovisor(b):
    """O modelo veio com os retrovisores dobrados para dentro: saem, entram os nossos."""
    V, I = b['V'], b['I']
    g = ilhas(V, I)
    fica = np.ones(len(I), bool)
    for k in np.unique(g[b['Gr'][I[:, 0]] == G['guidao']]):
        t = g == k
        P = V[I[t]].reshape(-1, 3)
        lo, hi = P.min(0), P.max(0)
        if lo[1] > 1.12 and hi[1] > 1.16 and hi[2] < 0.2:
            fica[t] = False
    b['I'] = I[fica]
    return b


def prato(c, lado, u, v, n, perfil, seg=18, quina=2.6):
    """Casca de retrovisor: anéis de superelipse. perfil = [(escala, recuo)] da borda do vidro até o fundo."""
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)
    x, y = np.sign(ca) * abs(ca) ** (2 / quina), np.sign(sa) * abs(sa) ** (2 / quina)
    x = x * (1 + 0.13 * y)
    P = np.concatenate([c + e * (x[:, None] * u + y[:, None] * v) - r * n for e, r in perfil])
    m = len(perfil)
    i = (np.arange(m - 1)[:, None] * seg + np.arange(seg)).ravel()
    j = (np.arange(m - 1)[:, None] * seg + (np.arange(seg) + 1) % seg).ravel()
    I = np.concatenate([np.stack([i, i + seg, j + seg], 1), np.stack([i, j + seg, j], 1)])
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    N = np.zeros_like(P)
    for q in range(3):
        np.add.at(N, I[:, q], f)
    if (f * (P[I].mean(1) - (c - perfil[-1][1] * 0.4 * n))).sum() < 0:
        I = I[:, ::-1]
        N = -N
    return P, un(N), np.zeros((len(P), 2)), I


def retrovisores():
    sai = []
    for s in (1, -1):
        c = np.array([s * 0.315, 1.302, 0.118])
        n = un(np.array([-s * 0.235, 0.20, -0.955]))
        u = un(np.cross([0, 1, 0], n)) * 0.074
        v = un(np.cross(n, u)) * 0.043
        u = u * (1 if u[0] * s > 0 else -1)
        P, N, uv, I = prato(
            c, s, u, v, n, [(0.93, 0), (1.0, 0.004), (1.0, 0.012), (0.86, 0.030), (0.52, 0.043), (0.02, 0.047)]
        )
        sai.append(('guidao', 'PLASTICO', P, N, uv, I))
        a = np.linspace(0, 2 * np.pi, 18, endpoint=False)
        ca, sa = np.cos(a), np.sin(a)
        x, y = np.sign(ca) * abs(ca) ** (2 / 2.6), np.sign(sa) * abs(sa) ** (2 / 2.6)
        x = x * (1 + 0.13 * y)
        D = np.concatenate([[c + n * 0.0006], c + n * 0.0006 + 0.92 * (x[:, None] * u + y[:, None] * v)])
        k = np.arange(18)
        T = np.stack([np.zeros(18, int), 1 + k, 1 + (k + 1) % 18], 1)
        T = T if np.cross(D[T[0, 1]] - D[0], D[T[0, 2]] - D[0]) @ n > 0 else T[:, ::-1]
        curvo = un(n + 0.20 * (x[:, None] * u / 0.074 * 0.9 + y[:, None] * v / 0.043 * 0.5) * -1)
        sai.append(('guidao', 'ESPELHO', D, np.concatenate([[n], curvo]), np.zeros((19, 2)), T))
        q = np.linspace(0, 1, 9)[:, None]
        A, B, C, E = (
            np.array(p)
            for p in (
                (s * 0.152, 1.118, 0.172),
                (s * 0.158, 1.215, 0.182),
                (s * 0.225, 1.292, 0.160),
                (s * 0.300, 1.298, 0.152),
            )
        )
        H = (1 - q) ** 3 * A + 3 * (1 - q) ** 2 * q * B + 3 * (1 - q) * q**2 * C + q**3 * E
        V, NN, II = tubo(H, 0.0052, 7)[:3]
        sai.append(('guidao', 'PLASTICO', V, NN, np.zeros((len(V), 2)), II))
    return sai


def painel():
    """Caixa do painel digital inclinada para o rosto de quem pilota; a tela acesa é desenhada pelo jogo."""
    c = np.array([0, 1.052, 0.292])
    n = un(np.array([0, 0.60, -0.80]))
    u = np.array([-0.069, 0, 0])
    v = np.cross(n, un(u)) * 0.043
    v = v if v[1] > 0 else -v
    P, N, uv, I = prato(
        c,
        1,
        u,
        v,
        n,
        [(0.95, -0.0005), (1.06, 0.003), (1.08, 0.012), (0.95, 0.034), (0.4, 0.046), (0.02, 0.047)],
        22,
        4.5,
    )
    q = quadro(c + n * 0.0012, u * 0.93, v * 0.93)
    if q[1][0] @ n < 0:
        q = quadro(c + n * 0.0012, u * 0.93, v * 0.93)[0], -q[1], q[2], q[3][:, ::-1]
    return [('guidao', 'PLASTICO', P, N, uv, I), ('guidao', 'PAINEL', *q)]


def folhas_da_ligeira(b):
    return [
        ('corpo', 'PLACA', *quadro((0, 0.655, -0.962), (-0.1, 0, 0), (0, 0.083, -0.018))),
        *retrovisores(),
        *painel(),
    ]


if __name__ == '__main__':
    from acervo import *

    guardado = sys.argv[2] + '.base.npz'
    if not os.path.exists(guardado):
        np.savez(guardado, **base(sys.argv[1]))
    b = sem_retrovisor(dict(np.load(guardado)))
    print('eixo', b['eixo'], 'por', b['pe'], 'rodas', b['rodaF'], b['rodaT'])
    ns = niveis(b, folhas_da_ligeira(b))
    vet, meta = {}, {}
    empacota('ligeira160', b, ns, vet, meta)
    print('pacote', grava(sys.argv[2], vet, dict(mat=MAT, grupo=GRUPO, veiculos=meta)) / 1024, 'KB')
