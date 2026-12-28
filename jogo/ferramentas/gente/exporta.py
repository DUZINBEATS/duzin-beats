"""Peça alta → peça de jogo: poucos triângulos, e uma camada 512² com relevo (RG), sombra das dobras (B) e enfeite (A).
Uso: exporta.py <peça> <pasta das roupas> <pasta de saída>"""

import os, sys
from tela import *
from roupas import *
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import humano

N, MARGEM = 512, 6 / 512
passo = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def solda(p):
    T, TT = p.tris()
    k = T.astype(np.int64) * len(p.uv) + TT
    u, i = np.unique(k, return_inverse=True)
    return u // len(p.uv), u % len(p.uv), i.reshape(-1, 3)


def lacos(F, V):
    """Bordas abertas da malha: [pontos de cada laço], do mais alto para o mais baixo."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    k = F.shape[1]
    e = np.sort(np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)]), 1)
    u, c = np.unique(e, axis=0, return_counts=True)
    e = u[c == 1]
    if not len(e):
        return []
    n = len(V)
    g = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1][e[:, 0]]
    r = []
    for i in np.unique(g):
        q = e[g == i]
        t = np.linspace(0, 1, 4, endpoint=False)[:, None, None]
        r.append((V[q[:, 0]] * (1 - t) + V[q[:, 1]] * t).reshape(-1, 3))
    return sorted([x for x in r if len(x) > 40], key=lambda x: -x[:, 1].mean())


def empacota(p):
    """Rearruma as ilhas de uv numa folha quadrada, todas com a mesma escala real (sem girar)."""
    c = partes(p.FT, len(p.uv))
    T, TT = p.tris()
    a3 = np.linalg.norm(np.cross(p.V[T[:, 1]] - p.V[T[:, 0]], p.V[T[:, 2]] - p.V[T[:, 0]]), axis=1)
    q = p.uv[TT]
    a2 = np.abs(
        (q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 2, 0] - q[:, 0, 0]) * (q[:, 1, 1] - q[:, 0, 1])
    )
    ci = c[TT[:, 0]]
    ids = np.unique(ci)
    caixas = []
    for i in ids:
        k = ci == i
        esc = np.sqrt(a3[k].sum() / max(a2[k].sum(), 1e-12))
        v = np.unique(TT[k])
        lo, hi = p.uv[v].min(0), p.uv[v].max(0)
        caixas.append((v, lo, esc, *(np.maximum((hi - lo) * esc, 1e-4))))
    folga = 0.010 * np.sqrt(sum(b[3] * b[4] for b in caixas))
    melhor = None
    for eixo in (0, 1):
        o = sorted(range(len(caixas)), key=lambda i: -caixas[i][4 - eixo])
        for L in np.linspace(0.7, 2.6, 60) * np.sqrt(sum(b[3] * b[4] for b in caixas)):
            x = y = alt = larg = 0.0
            pos = {}
            for i in o:
                w, h = (caixas[i][3], caixas[i][4]) if eixo == 0 else (caixas[i][4], caixas[i][3])
                w += folga
                h += folga
                if x and x + w > L:
                    y += alt
                    x = alt = 0.0
                pos[i] = (x, y)
                x += w
                alt = max(alt, h)
                larg = max(larg, x)
            A = max(larg, y + alt) ** 2 * (1 + 0.25 * abs(np.log(larg / (y + alt))))
            if melhor is None or A < melhor[0]:
                melhor = (A, eixo, pos, larg, y + alt)
    _, eixo, pos, W, H = melhor
    uv = np.zeros_like(p.uv)
    for i, (v, lo, esc, w, h) in enumerate(caixas):
        d = np.array(pos[i] if eixo == 0 else pos[i][::-1])
        uv[v] = ((p.uv[v] - lo) * esc + d) / (np.array([W, H]) if eixo == 0 else np.array([H, W]))
    return uv


def perto(P, laco):
    return cKDTree(laco).query(P)[0]


_im = {}


def _abre(arq):
    if arq not in _im:
        _im[arq] = (
            np.asarray(Image.open(os.path.join(humano.A, 'textures', arq)).convert('RGB'), np.float32)[::-1] / 255
        )
    return _im[arq]


def foto(arq, velho):
    """Cor da foto (linear) em cada texel da folha nova; velho = uv original de cada texel."""
    return le(_abre(arq), velho) ** 2.2


def realce(c, ok, borra, forca=1.0):
    L = c @ np.array([0.3, 0.59, 0.11])
    L = np.maximum(L, 2e-3)
    k = ok.astype(float)
    base = gaussian_filter(L * k, borra) / np.maximum(gaussian_filter(k, borra), 1e-3)
    return np.clip(L / np.maximum(base, 1e-3), 0.25, 2.2) ** forca


def assa(
    p,
    alvo,
    fora=(),
    detalhe=None,
    relevo_foto=None,
    enfeite=None,
    uvs=None,
    peso_n=0.35,
    raios=40,
    longe=0.28,
    trava=None,
    giro=1.0,
    ao=None,
    forca_ao=0.9,
    tam=N,
):
    """Devolve a peça pronta. enfeite(pos (h,w,3), nor, B, A, ajuda) mexe na sombra e na máscara de cor 2."""
    n0 = p.normais()
    v, t, I = solda(p)
    V, n = p.V[v], n0[v]
    u0 = empacota(p)[t]
    lo, hi = u0.min(0), u0.max(0)
    uv = (u0 - lo) / (hi - lo) * (1 - 2 * MARGEM) + MARGEM
    esc = np.ptp(V, 0).max()
    attr = np.concatenate([n * esc, uv * esc * 0.5], 1)
    L = (
        reduz(
            V, I, alvo, attr=attr, peso=[peso_n] * 3 + [0.25] * 2, trava=None if trava is None else trava[v], erro=0.06
        )
        if alvo < len(I)
        else I
    )
    hiN, dono = raster(uv[I], n[I], tam)
    ok = dono >= 0
    hiN /= np.maximum(np.linalg.norm(hiN, axis=2, keepdims=True), 1e-9)
    lon, dl = raster(uv[L], n[L], tam)
    T, B = tangentes(V[L], uv[L])
    lon /= np.maximum(np.linalg.norm(lon, axis=2, keepdims=True), 1e-9)
    tt, bb = T[dl], B[dl]
    un = lambda x: x / np.maximum(np.linalg.norm(x, axis=2, keepdims=True), 1e-12)
    dot = lambda a, b: (a * b).sum(2, keepdims=True)
    tt = un(tt - lon * dot(lon, tt))
    bb = un(bb - lon * dot(lon, bb))
    g = dot(hiN, lon)
    r = hiN - g * lon
    c = np.clip(dot(tt, bb), -0.92, 0.92)
    a_, b_ = (dot(r, tt) - c * dot(r, bb)) / (1 - c * c), (dot(r, bb) - c * dot(r, tt)) / (1 - c * c)
    C = np.concatenate([a_, b_, np.maximum(g, 0.15)], 2)
    C = un(C)
    C[(dl < 0) | ~ok] = (0, 0, 1)
    pos, _ = raster(uv[I], V[I], tam)
    s = (oclusao(p.V, n0, [(p.V, p.tris()[0]), *fora], raios=raios, longe=longe) if ao is None else ao) ** forca_ao
    som, _ = raster(uv[I], s[v][I][..., None], tam)
    som = som[..., 0]
    A = np.zeros((tam, tam))
    velho, _ = raster(uv[I], p.uv[t][I], tam)
    if detalhe:
        som = som * detalhe(velho, ok)
    if relevo_foto:
        d = foto_normal(relevo_foto[0], velho) * np.array([relevo_foto[1], relevo_foto[1], 1])
        C = un(np.concatenate([C[..., :2] + d[..., :2], C[..., 2:] * np.maximum(d[..., 2:], 0.2)], 2))
    if enfeite:
        som, A, C = enfeite(pos, hiN, som, A, C, ok)
    img = np.concatenate([C[..., :2] * 0.5 + 0.5, np.clip(som * 0.5, 0, 1)[..., None], np.clip(A, 0, 1)[..., None]], 2)
    img = espalha(img, ok)
    img = np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)
    k, i = np.unique(L, return_inverse=True)
    W = p.W[v][k]
    o = np.argsort(-W, 1)[:, :2]
    w = np.take_along_axis(W, o, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    troca = w[:, 1] < 0.004
    o[troca, 1] = o[troca, 0]
    D = np.zeros((len(k), 3)) if p.D is None else p.D[v][k]
    return dict(V=V[k], N=n[k], uv=uv[k], B=o, w=w[:, 0], D=D, I=i.reshape(-1, 3), img=img, lo=lo, hi=hi)


def foto_normal(arq, velho):
    return le(_abre(arq), velho) * 2 - 1


def carrega(nome):
    z = np.load(os.path.join(ROUPAS, nome + '.npz'))
    p = Peca(z['V'], z['F'], z['FT'], z['uv'], z['W'])
    p.D = z['D']
    return p


def risquinho(d, em, larg=0.0013):
    return np.exp(-(((d - em) / larg) ** 2))


def mascara_d(p, laco):
    """Distância à borda, para usar por texel."""
    return cKDTree(laco)


def malha_de_camiseta(gola=0.019, punho=0.0, barra=0.0, vinco=1.0):
    """Gola em ribana, costura dupla na manga e na barra."""

    def f(p):
        L = lacos(p.F, p.V)
        g = L[0]
        b = min(L, key=lambda x: x[:, 1].mean())
        m = [x for x in L if x is not g and x is not b]
        kg, kb, km = cKDTree(g), cKDTree(b), [cKDTree(x) for x in m]

        def e(pos, n, S, A, C, ok):
            q = pos.reshape(-1, 3)
            dg, db = kg.query(q)[0].reshape(S.shape), kb.query(q)[0].reshape(S.shape)
            S = (
                S
                * (1 - 0.4 * risquinho(dg, gola))
                * (1 - 0.32 * risquinho(db, 0.021))
                * (1 - 0.2 * risquinho(db, 0.026))
            )
            A = np.maximum(A, 1 - passo(gola - 0.0016, gola + 0.0006, dg))
            for k in km:
                d = k.query(q)[0].reshape(S.shape)
                S = (
                    S
                    * (1 - 0.34 * risquinho(d, max(0.02, punho)))
                    * (1 - (0.2 if not punho else 0) * risquinho(d, 0.025))
                )
                A = np.maximum(A, 1 - passo(punho - 0.0016, punho + 0.0006, d)) if punho else A
            if barra:
                A = np.maximum(A, 1 - passo(barra - 0.001, barra + 0.001, db))
            S = S * np.where(dg < gola, 0.93 + 0.07 * np.sin(np.arctan2(pos[..., 0], pos[..., 2] + 0.01) * 190), 1)
            return S, A, C

        return e

    return f


# ---------------------------------------------------------------- cada peça
def fora_de(q):
    F, _, _ = pele()
    V = molde(q).V[:13380]
    return [(V, np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]))]


def jeans_foto(arq, forca=1.0, borra=150):
    return lambda ve, ok: realce(foto(arq, ve), ok, borra, forca)


def peca(nome):
    q = nome[-1]
    b = nome[:-1]
    if nome == 'camisetaH':
        return camiseta(nome)
    if b in ('camiseta', 'regata', 'moletom', 'cropped', 'justa', 'biquini'):
        p = carrega(nome)
        gl = lacos(p.F, p.V)[0]
        tv = cKDTree(gl).query(p.V)[0] < 1e-5
        return assa(
            p,
            {'camiseta': 1100, 'regata': 760, 'moletom': 1200, 'cropped': 700, 'justa': 620}[b],
            fora_de(q),
            enfeite=malha_de_camiseta(
                *{
                    'camiseta': (0.019, 0.0),
                    'regata': (0.010, 0.009),
                    'moletom': (0.024, 0.04, 0.05),
                    'cropped': (0.012, 0.0),
                    'justa': (0.016, 0.0),
                }[b]
            )(p),
            trava=tv,
        )
    if b in ('botao', 'camisa', 'blusa'):
        p = carrega(nome)
        arq = 'outfit_male_casualsuit03' if q == 'H' else 'outfit_female_elegantsuit01'
        L = lacos(p.F, p.V)

        def e(pos, n, S, A, C, ok):
            x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
            fr = z > 0.02
            m = fr & (np.abs(x) < 0.05)
            S = S * np.where(fr, 1 - 0.3 * risquinho(np.abs(x - 0.004), 0.0185, 0.0011), 1)
            for k in range(7):
                d = np.hypot(x - 0.002, y - (1.395 - k * 0.073))
                S = np.where(fr & (d < 0.0066), S * np.where(d > 0.0052, 0.55, 1.16), S)
                A = np.where(fr & (d < 0.0055), 1, A)
            bz = fr & (np.abs(x - 0.078) < 0.052) & (y > 1.235) & (y < 1.345)
            bd = np.maximum(np.abs(x - 0.078) - 0.046, np.abs(y - 1.29) - 0.05)
            S = S * np.where(fr & (q == 'H'), 1 - 0.3 * risquinho(bd, 0, 0.0013), 1)
            g = passo(1.462, 1.47, y) * (np.hypot(x, z + 0.01) < 0.105)
            A = np.maximum(A, 0.0 * g)
            return S, A, C

        return assa(p, 1250, fora_de(q), enfeite=e)
    if b == 'polo':
        p = polo()
        L = lacos(p.F, p.V)
        m = [x for x in L if np.abs(x[:, 0]).mean() > 0.24]
        km = [cKDTree(x) for x in m]
        kb = cKDTree(min(L, key=lambda x: x[:, 1].mean()))
        gola = porVert(p, p.marca) > 0.5

        def e(pos, n, S, A, C, ok):
            q_ = pos.reshape(-1, 3)
            db = kb.query(q_)[0].reshape(S.shape)
            S = S * (1 - 0.3 * risquinho(db, 0.021))
            x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
            for k in km:
                d = k.query(q_)[0].reshape(S.shape)
                A = np.maximum(A, 1 - passo(0.0215, 0.0235, d))
                S = (
                    S
                    * (1 - 0.36 * risquinho(d, 0.0228))
                    * np.where(d < 0.0215, 0.95 + 0.05 * np.cos(np.arctan2(z, y) * 150), 1)
                )
            fr = z > 0.02
            pl = fr & (np.abs(x) < 0.0165) & (y > 1.30) & (y < 1.41)
            d = np.maximum(np.abs(x) - 0.0165, 1.30 - y)
            S = S * np.where(fr & (y < 1.42) & (y > 1.295), 1 - 0.42 * risquinho(d, 0, 0.0012), 1)
            for yb in (1.318, 1.348, 1.378):
                d = np.hypot(x, y - yb)
                S = np.where(fr & (d < 0.0062), np.where(d > 0.0048, 0.5, 1.12), S)
                A = np.where(fr & (d < 0.005), 1, A)
            pq = 0.965 + 0.035 * np.sin(pos[..., 0] * 1500) * np.sin(pos[..., 1] * 1500)
            return S * pq, np.where(gola, 1, A), C

        return assa(p, 1150, fora_de('H'), enfeite=e)
    if b in ('jeans', 'bermudaJeans', 'short'):
        p = carrega(nome) if b != 'bermudaJeans' else bermuda_jeans()
        arq = (
            {'H': 'outfit_male_casualsuit04', 'M': 'outfit_female_casualsuit01'}[q]
            if b != 'short'
            else 'outfit_female_casualsuit02'
        )

        def e(pos, n, S, A, C, ok):
            if b == 'bermudaJeans':
                L = lacos(p.F, p.V)[1:]
                d = np.min([cKDTree(x).query(pos.reshape(-1, 3))[0] for x in L], 0).reshape(S.shape)
                S = S * np.where(d < 0.006, 1.25, 1) * (1 - 0.3 * risquinho(d, 0.024))
            return S, A, C

        return assa(
            p,
            {'jeans': 1050, 'bermudaJeans': 760, 'short': 620}[b],
            fora_de(q),
            detalhe=jeans_foto(arq + '.jpg', 0.9),
            relevo_foto=(arq + '_normal.jpg', 0.7),
            enfeite=e,
        )
    if b in ('bermuda', 'alfaiate', 'legging', 'saia', 'saiaLonga', 'vestido', 'sunga'):
        p = carrega(nome)
        L = lacos(p.F, p.V)
        top = cKDTree(L[0])
        bar = [cKDTree(x) for x in L[1:]]

        def e(pos, n, S, A, C, ok):
            q_ = pos.reshape(-1, 3)
            d = top.query(q_)[0].reshape(S.shape)
            cs = {
                'bermuda': 0.036,
                'alfaiate': 0.036,
                'legging': 0.03,
                'saia': 0.03,
                'saiaLonga': 0.034,
                'vestido': 0.008,
                'sunga': 0.01,
            }[b]
            A = np.maximum(A, 1 - passo(cs - 0.001, cs + 0.001, d))
            S = S * (1 - 0.34 * risquinho(d, cs))
            for k in bar:
                d = k.query(q_)[0].reshape(S.shape)
                S = S * (1 - 0.3 * risquinho(d, 0.022 if b != 'sunga' else 0.006))
            x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
            if b in ('bermuda', 'alfaiate'):
                S = (
                    S
                    * np.where(np.abs(np.abs(x) - (0.150 + (0.93 - y) * 0.1)) < 0.0012, 0.7, 1)
                    * np.where((z > 0) & (np.abs(x) < 0.001) & (y > 0.88), 0.62, 1)
                )
            if b == 'bermuda':
                S = S * np.where(d < 0.036, 0.88 + 0.12 * np.sin(np.arctan2(x, z) * 130), 1)
            return S, A, C

        return assa(
            p,
            {
                'bermuda': 760,
                'alfaiate': 900,
                'legging': 760,
                'saia': 420,
                'saiaLonga': 640,
                'vestido': 1000,
                'sunga': 330,
            }[b],
            fora_de(q),
            enfeite=e,
        )
    if b == 'macacao':
        p = carrega(nome)
        p.V += p.normais() * (0.011 * passo(0.98, 1.06, p.V[:, 1]))[:, None]
        return assa(
            p,
            1250,
            fora_de(q),
            detalhe=jeans_foto('outfit_male_worksuit01.jpg', 0.8, 90),
            relevo_foto=('outfit_male_worksuit01_normal.jpg', 0.7),
        )
    if b == 'jaqueta':
        p = carrega(nome)
        p.V += p.normais() * 0.006
        return assa(
            p.divide(),
            1500,
            fora_de(q),
            detalhe=jeans_foto('outfit_male_casualsuit05.jpg', 0.7, 60),
            relevo_foto=('outfit_male_casualsuit05_normal.jpg', 0.8),
        )
    if b == 'terno':
        p = carrega(nome)

        def det(ve, ok):
            c = foto('outfit_male_elegantsuit01.jpg', ve)
            L = c.mean(2)
            cla = passo(0.06, 0.2, gaussian_filter(L, 1.0))
            det.m = np.maximum(cla, passo(0.01, 0.03, np.abs(c[..., 2] - c[..., 0])))
            return np.where(det.m > 0.5, 1, realce(c, ok & (det.m < 0.5), 40, 0.8))

        return assa(p, 1900, fora_de(q), detalhe=det, enfeite=lambda pos, n, S, A, C, ok: (S, det.m, C))
    raise SystemExit('não conheço ' + nome)


def polo():
    p = tira('camisetaH')
    p = larga(p, 'H', 0.009, 0.035, 0.02, 0.03)
    p = p.divide()
    y = p.V[:, 1]
    z = p.V[:, 2]
    p.corta(
        lambda V: np.where(
            (V[:, 2] > 0) & (V[:, 1] > 1.39), 0.020 * np.clip((V[:, 1] - 1.392) / 0.085, 0, 1.2) - np.abs(V[:, 0]), -9
        )
    )
    p = p.divide()
    fora = [corpoDe('H')]
    z_ = np.load(os.path.join(ROUPAS, 'bermudaH.npz'))
    fora.append((z_['V'], z_['F']))
    p = cai(p, *junto(*fora), np.clip((p.V[:, 1] - 1.478) / 0.02, 0, 1), quadros=30, rigidez=11, dobra=0.16, massa=0.25)
    g = tira('camisaH')
    V = g.V
    ok = (V[g.F][:, :, 1].min(1) > 1.452) & (np.hypot(V[g.F][:, :, 0], V[g.F][:, :, 2] + 0.012).max(1) < 0.118)
    g.fica(ok)
    c = partes(g.F, len(g.V))
    k = np.bincount(c)
    g.fica(np.isin(c[g.F[:, 0]], np.where(k > 30)[0]))
    g = g.divide()
    g.V += g.normais() * 0.002
    a, b = p, g
    r = Peca(
        np.concatenate([a.V, b.V]),
        np.concatenate([a.F, b.F + len(a.V)]),
        np.concatenate([a.FT, b.FT + len(a.uv)]),
        np.concatenate([a.uv, b.uv + 5]),
        np.concatenate([a.W, b.W]),
    )
    r.D = np.concatenate([a.D, b.D])
    r.marca = np.concatenate([np.zeros(len(a.V)), np.ones(len(b.V))])
    return r


def bermuda_jeans():
    p = tira('jeansH')
    p.corta(lambda V: 0.455 - V[:, 1])
    y = p.V[:, 1]
    k = np.clip((0.9 - y) / 0.4, 0, 1)
    sg = np.sign(p.V[:, 0])
    cx = sg * 0.096
    p.V[:, 0] = np.where(y < 0.86, cx + (p.V[:, 0] - cx) * (1 + 0.2 * k), p.V[:, 0])
    p.V[:, 2] *= 1 + 0.16 * k
    return p.divide()


# ---------------------------------------------------------------- partes do corpo (só o lado esquerdo; o direito é espelho e usa a mesma folha)
ESPELHO = np.array([0, 1, 2, 3, 7, 8, 9, 4, 5, 6, 13, 14, 15, 10, 11, 12])


def corpo_peca(nome):
    b, q = nome[:-1], nome[-1]
    m = molde(q, dedos={'maos': 0.38, 'punhos': 1.0}.get(b, 0))
    F, FT, uv = pele()
    V = m.V[:13380]
    W = m.W[:13380]
    u = uv[FT].mean(1)
    Wf = W[F].mean(1)
    y = V[F][:, :, 1]
    esq = V[F][:, :, 0].mean(1) > 0
    fora = (u[:, 0] > 0.62) & (u[:, 1] > 0.14) & (y.min(1) > 1.40)
    br, mao, cx, pe = Wf[:, 4] + Wf[:, 5], Wf[:, 6], Wf[:, 10] + Wf[:, 11], Wf[:, 12]
    tr = (
        ~fora
        & (br + mao + Wf[:, 7] + Wf[:, 8] + Wf[:, 9] < 0.5)
        & (y.min(1) > 0.855)
        & (y.max(1) < 1.50)
        & (u[:, 1] > 0.15)
        & (np.abs(V[F][:, :, 0]).max(1) < 0.3)
    )
    ok = {
        'bracos': (br > 0.5) & (mao < 0.5),
        'maos': mao >= 0.5,
        'punhos': mao >= 0.5,
        'pernas': (cx > 0.5) & (pe < 0.5) & esq & (y.max(1) < 0.93),
        'pes': (pe >= 0.5) & esq,
        'tronco': tr,
    }[b]
    if b in ('bracos', 'maos', 'punhos'):
        ok = ok & esq
    p = Peca(V, F[ok], FT[ok], uv, W)
    g = molde(q, gordo=1, dedos={'maos': 0.38, 'punhos': 1.0}.get(b, 0)).V[:13380]
    p.D = g - V
    usa = np.unique(p.F)
    r = np.full(len(V), -1)
    r[usa] = np.arange(len(usa))
    p = Peca(V[usa], r[p.F], p.FT, uv, W[usa])
    p.D = (g - V)[usa]
    if b == 'pernas':
        p.V = p.V - p.normais() * (0.011 * passo(0.60, 0.72, p.V[:, 1]))[:, None]
    sx = 'male' if q == 'H' else 'female'
    preta, branca = f'skin_young_african_{sx}_bare.jpg', f'skin_young_caucasian_{sx}_bare.jpg'
    est = {}

    def det(ve, okk):
        a, c = foto(preta, ve), foto(branca, ve)
        la = a @ np.array([0.3, 0.59, 0.11])
        med = np.median(la[okk])
        est['palma'] = passo(1.9, 3.2, la / med) if b in ('maos', 'punhos', 'pes') else np.zeros_like(la)
        d = realce(c, okk, 45, 0.75) * 0.6 + realce(a, okk, 30, 0.55) * 0.4
        est['alt'] = gaussian_filter(np.log(np.maximum(d, 0.2)), 0.8)
        return np.clip(d, 0.5, 1.5)

    def enf(pos, n, S_, A, C, okk):
        gx, gy = np.gradient(est['alt'], axis=1), np.gradient(est['alt'], axis=0)
        C = C.copy()
        k = 1.1
        C[..., 0] -= gx * k
        C[..., 1] -= gy * k
        C /= np.linalg.norm(C, axis=2, keepdims=True)
        A = est['palma']
        if b == 'tronco' and q == 'M':  # mulher sem blusa está sempre de top
            x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
            tp = (
                (y > 1.175) & (y < 1.305 - 0.35 * np.maximum(x - 0.06, 0))
                | (np.abs(x - 0.075) < 0.008) & (y >= 1.28)
                | (y > 1.19) & (y < 1.215)
            )
            A = np.where(tp, 1.0, 0)
            S_ = np.where(tp, S_ * 0 + 0.95, S_)
        return S_, A, C

    k = V[:, 1] < 0
    trava = np.zeros(len(p.V), bool)
    e = np.sort(np.concatenate([p.F[:, [i, (i + 1) % 4]] for i in range(4)]), 1)
    un, c = np.unique(e, axis=0, return_counts=True)
    trava[np.unique(un[c == 1])] = b in ('bracos', 'maos', 'punhos')
    Fc, FTc, _ = pele()
    todo = [(V, np.concatenate([Fc[:, [0, 1, 2]], Fc[:, [0, 2, 3]]]))]
    r = assa(
        p,
        {'bracos': 260, 'maos': 430, 'punhos': 430, 'pernas': 420, 'pes': 260, 'tronco': 700}[b],
        todo[:0],
        detalhe=det,
        enfeite=enf,
        trava=trava,
        longe=0.12,
    )
    if b == 'tronco':
        return r
    n = len(r['V'])
    f = np.array([-1, 1, 1])
    return dict(
        r,
        V=np.concatenate([r['V'], r['V'] * f]),
        N=np.concatenate([r['N'], r['N'] * f]),
        uv=np.concatenate([r['uv']] * 2),
        B=np.concatenate([r['B'], ESPELHO[r['B']]]),
        w=np.concatenate([r['w']] * 2),
        D=np.concatenate([r['D'], r['D'] * f]),
        I=np.concatenate([r['I'], r['I'][:, ::-1] + n]),
    )


# ---------------------------------------------------------------- calçado: forma do MakeHuman, sola, cadarço e desenho nossos
def altura_para_normal(C, h, pos, ok, forca=1.0):
    """Soma o relevo de um mapa de altura (metros) na normal guardada."""
    gu, gv = np.gradient(pos, axis=1), np.gradient(pos, axis=0)
    su, sv = np.maximum(np.linalg.norm(gu, axis=2), 1.2e-4), np.maximum(np.linalg.norm(gv, axis=2), 1.2e-4)
    hu, hv = (
        np.clip(np.gradient(h, axis=1) / su, -1.2, 1.2) * forca,
        np.clip(np.gradient(h, axis=0) / sv, -1.2, 1.2) * forca,
    )
    b = ndimage.binary_erosion(ok, iterations=2)
    C = C.copy()
    C[..., 0] -= np.where(b, hu, 0)
    C[..., 1] -= np.where(b, hv, 0)
    return C / np.linalg.norm(C, axis=2, keepdims=True)


def calcado(nome):
    b, q = nome[:-1], nome[-1]
    m = molde(q)
    r = m.roupa({'tenis': 'shoes_shoes05', 'mola': 'shoes_shoes05', 'sapato': 'shoes_shoes03'}[b])
    F, FT = r['F'].reshape(-1, 4), r['FT'].reshape(-1, 4)
    V = r['V'].copy()
    W = r['W']
    c = partes(F, len(V))
    k = np.bincount(c)
    esq = V[F][:, :, 0].mean(1) > 0
    # canela da meia sai (vira meia curta); fica o sapato e um pedaço da meia
    ok = esq & (V[F][:, :, 1].min(1) < 0.115)
    F, FT = F[ok], FT[ok]
    usa = np.unique(F)
    t = np.full(len(V), -1)
    t[usa] = np.arange(len(usa))
    p = Peca(V[usa], t[F], FT, r['uv'], W[usa])
    p = p.divide()
    V = p.V
    n = p.normais()
    y0 = V[:, 1].min()
    V[:, 1] -= y0
    c = partes(p.F, len(V))
    meia = np.zeros(len(V), bool)
    k = np.bincount(c)
    meia = c != k.argmax()
    if b != 'sapato':
        s = ~meia
        so = passo(0.036, 0.026, V[:, 1]) * s
        ca = passo(0.02, 0.0, V[:, 1]) * s
        V += n * (so * 0.0065)[:, None] * [1, 0, 1]
        V[:, 1] = np.where(s, np.maximum(V[:, 1], 0) + 0.0, V[:, 1])
        cal = V[:, 2] < 0.02
        V[:, 1] += (s * passo(0.04, -0.05, V[:, 2]) * passo(0.03, 0.06, V[:, 1])) * 0.010
    V[:, 1] += 0.002
    p.V = V
    pos0 = V

    def enf(pos, no, S_, A, C, okk):
        x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
        cx = 0.095 + (z - 0.02) * 0.12
        dx = x - cx
        h = np.zeros_like(y)
        A = np.zeros_like(y)
        g = np.random.default_rng(4)
        tr = gaussian_filter(g.normal(size=y.shape), 0.7)
        m2 = porVert(p, meia * 1.0)
        if b == 'sapato':
            sola = y < 0.017
            h += np.where(sola, 0, 0.0006 * passo(0.017, 0.021, y))
            A = np.where(sola, 0.5, 0)
            h -= 0.0009 * np.exp(-(((z - 0.085) / 0.0012) ** 2)) * (np.abs(dx) < 0.04)
        else:
            frente = passo(0.0, 0.20, z)
            ly = 0.030 + 0.012 * passo(0.02, -0.05, z) - 0.006 * passo(0.10, 0.20, z)
            sola = y < ly
            sul = np.exp(-(((y - ly) / 0.0014) ** 2))
            h -= sul * 0.0016
            A = np.where(sola, 0.5, 0)
            if b == 'mola':  # quatro colunas de amortecedor no calcanhar e uma janela no meio do pé
                zz = (z + 0.062) / 0.021
                col = np.abs(zz - np.round(zz))
                jan = (z < 0.035) & (z > -0.072) & (y > 0.010) & (y < ly - 0.003)
                furo = jan & (col > 0.30)
                h -= furo * 0.0035
                S_ = S_ * np.where(furo, 0.30, 1)
                an = jan & ~furo
                h += an * 0.0012 * np.sin(y * 2 * np.pi / 0.0052)
                A = np.where(an, 1, A)
            else:
                h += np.where(sola & (y < ly - 0.006), 0.0007 * np.sign(np.sin(z * 2 * np.pi / 0.012)), 0)
            # gáspea: biqueira, lateral, língua e ilhós
            bic = np.abs(z - (0.150 - 5 * dx**2 * 3))
            S_ = S_ * (1 - 0.32 * np.exp(-((bic / 0.0011) ** 2)) * ~sola)
            h += np.where((z > 0.150 - 15 * dx**2) & ~sola, 0.0009, 0)
            cur = 0.044 + 0.040 * passo(0.13, 0.02, z)
            faixa = (np.abs(dx) > 0.018) & ~sola & (z > -0.02) & (z < 0.125)
            for_ = np.abs(y - cur)
            lat = faixa & (y < cur)
            S_ = S_ * np.where(faixa, 1 - 0.32 * np.exp(-((for_ / 0.0011) ** 2)), 1)
            h += np.where(lat, 0.0008, 0)
            ond = np.abs((y - 0.048) - 0.30 * (z - 0.03) - 0.010 * np.sin((z - 0.03) * 42))
            logo = faixa & (np.abs(z - 0.035) < 0.045)
            ris = (ond < 0.0052 * passo(0.082, 0.02, z)) | (np.abs(ond - 0.0105 * passo(0.08, 0.02, z)) < 0.0014)
            A = np.where(logo & ris, 1, A)
            h += np.where(logo & ris, 0.0009, 0)
            peito = (z > 0.058) & (z < 0.128) & (np.abs(dx) < 0.021) & (y > 0.052)
            cad = np.abs((z - 0.066) / 0.0125 - np.round((z - 0.066) / 0.0125 + dx * 6 * 0))
            fio = peito & (cad < 0.23)
            h += np.where(fio, 0.0026 * np.sqrt(np.maximum(1 - (cad / 0.23) ** 2, 0)), 0)
            A = np.where(fio, 0.5, A)
            S_ = S_ * np.where(peito & ~fio, 0.74, 1)
            colar = (z < 0.05) & (y > 0.070) & ~(m2 > 0.5)
            h += np.where(colar, 0.0012 * np.sin(np.clip((y - 0.070) / 0.012, 0, 1) * np.pi), 0)

        h += tr * 0.00003
        C = altura_para_normal(C, h, pos, okk)
        A = np.where(m2 > 0.5, 0.75, A)
        return S_, A, C

    r = assa(p, {'tenis': 620, 'mola': 680, 'sapato': 560}[b], (), enfeite=enf, longe=0.08)
    n = len(r['V'])
    f = np.array([-1, 1, 1])
    r['D'] = np.zeros((n, 3))
    return dict(
        r,
        V=np.concatenate([r['V'], r['V'] * f]),
        N=np.concatenate([r['N'], r['N'] * f]),
        uv=np.concatenate([r['uv']] * 2),
        B=np.concatenate([r['B'], ESPELHO[r['B']]]),
        w=np.concatenate([r['w']] * 2),
        D=np.concatenate([r['D']] * 2),
        I=np.concatenate([r['I'], r['I'][:, ::-1] + n]),
    )


def gola_careca(p, alto=0.0165, voltas=44):
    """Gola de ribana costurada no decote: tira com espessura, que dobra para dentro. marca = 1 na gola."""
    L = lacos(p.F, p.V)[0]
    c = L.mean(0)
    th = np.linspace(0, 2 * np.pi, voltas, endpoint=False)
    ang = lambda P: np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]) % (2 * np.pi)

    def volta(P, larg):  # média por ângulo, com janela
        d = np.abs((ang(P)[None] - th[:, None] + np.pi) % (2 * np.pi) - np.pi)
        w = np.exp(-((d / larg) ** 2)) + 1e-12
        return (w[..., None] * P[None]).sum(1) / w.sum(1, keepdims=True)

    P0 = volta(L, 0.16)
    dist = cKDTree(L).query(p.V)[0]
    anel = (dist > alto * 0.75) & (dist < alto * 1.35)
    N_ = p.normais()
    P1 = volta(p.V[anel], 0.16)
    n = volta(N_[anel], 0.2)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    f = P1 - P0
    f /= np.linalg.norm(f, axis=1, keepdims=True)
    P1 = P0 + f * alto
    R = np.stack(
        [
            P0 - f * 0.0015 - n * 0.0085,
            P0 - f * 0.0022 - n * 0.0010,
            P0 - f * 0.0004 + n * 0.0026,
            P0 + f * alto * 0.45 + n * 0.0036,
            P1 + n * 0.0028,
            P1 + f * 0.0012 - n * 0.0010,
        ],
        1,
    )
    k, m = voltas, R.shape[1]
    V = R.reshape(-1, 3)
    i, j = np.arange(k), np.arange(m - 1)
    a = (i[:, None] * m + j[None]).ravel()
    b = (((i + 1) % k)[:, None] * m + j[None]).ravel()
    F = np.stack([a, b, b + 1, a + 1], 1)
    u = np.stack(
        [
            np.repeat(np.arange(k + 1), m) / k * 0.46,
            np.tile(np.r_[0, np.cumsum(np.linalg.norm(np.diff(R.mean(0), axis=0), axis=1))], k + 1),
        ],
        1,
    )
    u[:, 1] = np.tile(np.array([0, 0.008, 0.012, 0.019, 0.027, 0.031]), k + 1)
    a = (i[:, None] * m + j[None]).ravel()
    b = ((i + 1)[:, None] * m + j[None]).ravel()
    FT = np.stack([a, b, b + 1, a + 1], 1)
    q = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
    meio = np.abs(j - 2) <= 1
    s_ = np.sign((q.reshape(k, m - 1, 3)[:, 2] * n).sum(1).mean())
    if s_ < 0:
        F, FT = F[:, ::-1], FT[:, ::-1]
    W = p.W[cKDTree(p.V).query(V)[1]]
    W = W * 0
    W[:, 2] = np.clip((1.52 - V[:, 1]) / 0.10, 0.35, 1)
    W[:, 3] = 1 - W[:, 2]
    r = Peca(
        np.concatenate([p.V, V]),
        np.concatenate([p.F, F + len(p.V)]),
        np.concatenate([p.FT, FT + len(p.uv)]),
        np.concatenate([p.uv, u + 7]),
        np.concatenate([p.W, W]),
    )
    D = np.zeros_like(p.V) if p.D is None else p.D
    r.D = np.concatenate([D, D[cKDTree(p.V).query(V)[1]]])
    r.marca = np.concatenate([np.zeros(len(p.V)), np.ones(len(V))])
    r.th = np.concatenate([np.zeros(len(p.V)), np.repeat(th, m)])
    return r


def camiseta(nome):
    p = carrega(nome)
    base = malha_de_camiseta(0.0, 0.0)(p)
    r = gola_careca(p)
    g = porVert(r, r.marca) > 0.5

    def e(pos, n, S, A, C, ok):
        S, A, C = base(pos, n, S, A, C, ok)
        q = np.arctan2(pos[..., 0], pos[..., 2] - 0.005)
        return np.where(g, S * (0.90 + 0.10 * np.sin(q * 170)), S), np.where(g, 1, A * 0), C

    return assa(r, 1560, fora_de(nome[-1]), enfeite=e, trava=r.marca > 0.5)


def porVert(p, a):
    v, t, I = solda(p)
    u0 = empacota(p)[t]
    lo, hi = u0.min(0), u0.max(0)
    uv = (u0 - lo) / (hi - lo) * (1 - 2 * MARGEM) + MARGEM
    return raster(uv[I], a[v][I][..., None], N)[0][..., 0]


if __name__ == '__main__':
    nome, ROUPAS, SAIDA = sys.argv[1:4]
    import roupas

    roupas.PASTA = ROUPAS
    os.makedirs(SAIDA, exist_ok=True)
    r = (
        corpo_peca(nome)
        if nome[:-1] in ('bracos', 'maos', 'punhos', 'pernas', 'pes', 'tronco')
        else calcado(nome) if nome[:-1] in ('tenis', 'mola', 'sapato') else peca(nome)
    )
    np.savez(os.path.join(SAIDA, nome + '.npz'), **r)
    Image.fromarray(
        np.concatenate(
            [
                np.dstack([r['img'][..., :2], np.full((N, N), 255, np.uint8)]),
                np.repeat(r['img'][..., 2:3], 3, 2),
                np.repeat(r['img'][..., 3:4], 3, 2),
            ],
            1,
        )[::-1]
    ).save(os.path.join(SAIDA, nome + '.png'))
    print('pronta', nome, len(r['V']), 'v', len(r['I']), 't')
