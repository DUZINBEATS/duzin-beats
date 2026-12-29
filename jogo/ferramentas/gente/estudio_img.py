"""Contas de imagem de estudio.py: risca malha na folha, separa pele de roupa, preenche o vazio e refaz a folha arrumada."""

import numpy as np
import numba as nb
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def lin(a):
    return np.where(a <= 0.04045, a / 12.92, ((np.maximum(a, 0) + 0.055) / 1.055) ** 2.4)


def srgb(a):
    a = np.maximum(a, 0)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def le_linear(im, n):
    """Imagem PIL → n × n × canais em luz linear (média de área: nada de serrilhado)."""
    a = np.asarray(im).astype(np.float32) / 255
    if a.ndim == 2:
        a = a[..., None].repeat(3, 2)
    c = a.copy()
    c[..., :3] = lin(a[..., :3])
    k = a.shape[0] // n
    if a.shape[2] == 4 and k > 1:  # cor pesada pela cobertura: a borda do fio não puxa o preto do fundo
        c[..., :3] *= c[..., 3:]
    if k > 1:
        c = c[: n * k, : n * k].reshape(n, k, n, k, -1).mean((1, 3))
        if a.shape[2] == 4:
            c[..., :3] /= np.maximum(c[..., 3:], 1e-4)
    return c.astype(np.float32)


@nb.njit(cache=True)
def _risca(U, I, w, h, T, B, folga):
    for t in range(len(I)):
        a, b, c = I[t]
        x0, y0 = U[a, 0] * w - 0.5, U[a, 1] * h - 0.5
        x1, y1 = U[b, 0] * w - 0.5, U[b, 1] * h - 0.5
        x2, y2 = U[c, 0] * w - 0.5, U[c, 1] * h - 0.5
        d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(d) < 1e-12:
            continue
        for y in range(max(0, int(min(y0, y1, y2))), min(h - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(min(x0, x1, x2))), min(w - 1, int(max(x0, x1, x2)) + 1) + 1):
                p = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d
                q = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d
                r = 1 - p - q
                if p >= -folga and q >= -folga and r >= -folga:
                    m = min(p, q, r)
                    if T[y, x] >= 0 and m < 0:
                        continue
                    T[y, x] = t
                    B[y, x, 0] = p
                    B[y, x, 1] = q
                    B[y, x, 2] = r


def risca(U, I, n, folga=0.0):
    """Para cada ponto da folha: de que triângulo ele é e onde cai dentro dele."""
    T = np.full((n, n), -1, np.int32)
    B = np.zeros((n, n, 3), np.float32)
    _risca(U.astype(np.float64), I.astype(np.int64), n, n, T, B, folga)
    return T, B


def ilhas(I, n):
    """Número do pedaço solto de cada vértice."""
    a = np.concatenate([I[:, 0], I[:, 1]])
    b = np.concatenate([I[:, 1], I[:, 2]])
    return connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)), directed=False)[1]


def preenche(c, ok):
    """O que ninguém pinta recebe a cor do vizinho mais próximo, cada vez mais borrada: a borda não escurece de longe."""
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    r = c[i[0], i[1]]
    d = nd.distance_transform_edt(~ok)
    s = np.stack([nd.gaussian_filter(r[..., k], 6) for k in range(r.shape[2])], 2)
    w = np.clip((d - 3) / 12, 0, 1)[..., None]
    return np.where(ok[..., None], c, r * (1 - w) + s * w)


def area2(U, I):
    """Soma das áreas (em dobro) dos triângulos na folha."""
    a, b = U[I[:, 1]] - U[I[:, 0]], U[I[:, 2]] - U[I[:, 0]]
    return float(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum())


@nb.njit(cache=True)
def _cabe(oc, mk, pts, x, y):
    for k in range(len(pts)):
        if oc[y + pts[k, 0], x + pts[k, 1]]:
            return False
    return True


@nb.njit(cache=True)
def _acha(oc, mk, pts, passo):
    h, w = oc.shape
    a, b = mk.shape
    for y in range(0, h - a + 1, passo):
        for x in range(0, w - b + 1, passo):
            if _cabe(oc, mk, pts, x, y):
                return y, x
    return -1, -1


def _mascara(U, I, folga):
    """Desenha um pedaço (em pontos da folha nova) com `folga` pontos de respiro."""
    lo = np.floor(U.min(0)) - folga
    t = np.ceil(U.max(0) - lo).astype(int) + folga + 1
    n = int(max(t))
    T, _ = risca((U - lo) / n, I, n, 0.05)
    m = T[: t[1], : t[0]] >= 0
    if not m.any():
        m[:] = True
    d = nd.distance_transform_edt(~m)
    return d <= folga, lo


def _gira(U, g):
    """Um quarto de volta, g vezes."""
    x, y = U[:, 0], U[:, 1]
    return np.stack(((x, y), (-y, x), (-x, -y), (y, -x))[g], 1)


def encaixa(pecas, w, h, folga=2):
    """Acha o maior tamanho em que todos os pedaços cabem numa folha w × h. pecas: [(uv em metros, triângulos)].
    Devolve por pedaço (escala, quartos de volta, canto) e a máscara já folgada."""
    rng = np.random.default_rng(7)
    area = sum(area2(U, I) / 2 for U, I in pecas)
    lo, hi, bom = 0.0, 1.0 * np.sqrt(w * h / area), None
    for _ in range(9):
        k = (lo + hi) / 2 if lo else hi * 0.8
        oc = np.zeros((h, w), bool)
        M = []
        for U, I in pecas:
            M.append([_mascara(_gira(U, g) * k, I, folga) for g in range(4)])
        ordem = np.argsort([-m[0][0].shape[0] * m[0][0].shape[1] for m in M])
        r = [None] * len(pecas)
        ok = True
        for i in ordem:
            melhor = None
            for g in range(4):
                mk, c = M[i][g]
                if mk.shape[0] > h or mk.shape[1] > w:
                    continue
                borda = mk & ~nd.binary_erosion(mk)
                p = np.concatenate([rng.permutation(np.argwhere(borda)), rng.permutation(np.argwhere(mk))])
                y, x = _acha(oc, mk, p.astype(np.int64), 2 if mk.size > 900 else 1)
                if y >= 0 and (melhor is None or y + mk.shape[0] < melhor[0]):
                    melhor = (y + mk.shape[0], g, y, x, mk, c)
            if melhor is None:
                ok = False
                break
            _, g, y, x, mk, c = melhor
            oc[y : y + mk.shape[0], x : x + mk.shape[1]] |= mk
            r[i] = (k, g, np.array([x, y]) - c, mk, (y, x))
        if ok:
            lo, bom = k, r
        else:
            hi = k
        if lo and hi / lo < 1.015:
            break
    assert bom, 'não coube'
    return bom


def muda(U, r, w, h):
    """uv antiga (em metros) → uv na folha nova."""
    k, g, o = r[:3]
    return (_gira(U, g) * k + o) / np.array([w, h])


def assa(pecas, encaixe, w, h):
    """Copia cada pedaço da folha de origem para o lugar novo. pecas: [(canais H×W×C, metros por folha)]."""
    C = pecas[0][0].shape[2]
    g = 3  # amostras por ponto, em cada direção
    fora = np.zeros((h, w, C), np.float32)
    ok = np.zeros((h, w), bool)
    q = (np.arange(g) + 0.5) / g
    for (src, met), (k, gi, o, mk, (y, x)) in zip(pecas, encaixe):
        a, b = np.nonzero(mk)
        s = np.zeros((len(a), C), np.float32)
        H = src.shape[0]
        for dy in q:
            for dx in q:
                V = np.stack([b + x + dx, a + y + dy], 1)
                V = (V - o) / k
                U = _gira(V, -gi % 4) / met
                c = np.array([U[:, 1] * H - 0.5, U[:, 0] * H - 0.5])
                for i in range(C):
                    s[:, i] += nd.map_coordinates(src[..., i], c, order=1, mode='nearest')
        fora[a + y, b + x] = s / (g * g)
        ok[a + y, b + x] = True
    return fora, ok


def _remenda(B, dentro):
    """Preenche o miolo de um retalho só pelo que está em volta, do grosso para o fino (chega na solução bem mais depressa)."""
    F = B.copy()
    F[dentro] = B[~dentro].mean(0)
    for s in (24, 12, 6, 3, 2, 1):
        for _ in range(60):
            q = np.stack([nd.uniform_filter(F[..., k], 2 * s + 1, mode='nearest') for k in range(3)], 2)
            F[dentro] = q[dentro]
    return F


def _janela(ret, n, m):
    return (int(np.clip(round(v * n), m, n - m)) for v in ret[:4])


def tira_sombra(cor, ret):
    """Apaga uma sombra pintada (de cabelo comprido, por exemplo) e deixa o pano que está embaixo dela."""
    n = cor.shape[0]
    m = 8
    x0, y0, x1, y1 = _janela(ret, n, m)
    L = np.log(np.maximum(cor[y0 - m : y1 + m, x0 - m : x1 + m], 0.002))
    B = np.stack([nd.gaussian_filter(L[..., k], 4) for k in range(3)], 2)
    dentro = np.zeros(L.shape[:2], bool)
    dentro[m:-m, m:-m] = True
    # a sombra encosta na gola: só os três lados de pano claro mandam na cor nova
    claro = B.mean(2) > np.percentile(B[~dentro].mean(1), 35)
    F = _remenda(np.where((dentro | claro)[..., None], B, B[~dentro & claro].mean(0)), dentro)
    cor[y0 - m : y1 + m, x0 - m : x1 + m] = np.exp(L + np.clip(F - B, 0, None) * dentro[..., None])


def tira_desenho(cor, ret):
    """Apaga uma estampa, uma marca ou uma pulseira pintada: refaz o fundo pela borda e cobre com o grão do pano mais liso ali perto.
    ret = (u0, v0, u1, v1) na folha de origem; com um quinto número, copia o pedaço que está essa distância abaixo (listra)."""
    n = cor.shape[0]
    m = 6
    x0, y0, x1, y1 = _janela(ret, n, m)
    alto, largo = y1 - y0, x1 - x0
    dentro = np.zeros((alto + 2 * m, largo + 2 * m), bool)
    dentro[m:-m, m:-m] = True
    w = nd.gaussian_filter(dentro.astype(np.float32), 1.5)[..., None]
    w = np.where(dentro[..., None], np.clip(w * 1.4, 0, 1), 0)
    aqui = (slice(y0 - m, y1 + m), slice(x0 - m, x1 + m))
    L = np.log(np.maximum(cor[aqui], 0.002))
    if len(ret) > 4:
        d = int(round(ret[4] * n))
        w = nd.gaussian_filter(nd.binary_erosion(dentro, iterations=2).astype(np.float32), 2.5)[..., None]
        cor[aqui] = np.exp(L * (1 - w) + np.log(np.maximum(cor[y0 - m + d : y1 + m + d, x0 - m : x1 + m], 0.002)) * w)
        return
    B = np.stack([nd.gaussian_filter(L[..., k], 3) for k in range(3)], 2)
    F = _remenda(B, dentro)
    # procura em volta o retalho mais liso, sem costura nem dobra, e cobre com ele espelhado
    t = int(np.clip(min(alto, largo), 12, 56))
    melhor = (np.inf, None)
    for y in range(max(y0 - alto - 2 * t, 0), min(y1 + alto + t, n - t), max(t // 3, 4)):
        for x in range(max(x0 - largo - 2 * t, 0), min(x1 + largo + t, n - t), max(t // 3, 4)):
            if y + t > y0 - 2 and y < y1 + 2 and x + t > x0 - 2 and x < x1 + 2:
                continue
            r = cor[y : y + t, x : x + t]
            longe = np.abs(np.log(np.maximum(r.reshape(-1, 3).mean(0), 0.002)) - B[~dentro].mean(0)).max()
            if longe > 0.35:  # outra cor: já é outra peça
                continue
            f = np.log(np.maximum(r, 0.002))
            f = f - np.stack([nd.gaussian_filter(f[..., k], 3) for k in range(3)], 2)
            nota = np.abs(f).max() + longe * 0.3
            if nota < melhor[0]:
                melhor = (nota, f)
    f = np.zeros((1, 1, 3)) if melhor[1] is None else melhor[1]
    f = np.concatenate([f, f[::-1]], 0)
    f = np.concatenate([f, f[:, ::-1]], 1)
    grao = np.tile(f, (alto // f.shape[0] + 1, largo // f.shape[1] + 1, 1))[:alto, :largo]
    novo = F.copy()
    novo[m:-m, m:-m] += np.clip(grao, -0.25, 0.25)
    cor[aqui] = np.exp(L * (1 - w) + novo * w)


def _traco(c):
    l = np.log(np.maximum(c, 0.003))
    m = l.mean(-1)
    return np.stack([(l[..., 0] - l[..., 1]) * 1.4, (l[..., 1] - l[..., 2]) * 1.0, m * 0.45], -1)


def _gauss(x):
    m = np.median(x, 0)
    d = np.clip(x - m, -0.8, 0.8)
    C = d.T @ d / max(len(x), 1) + np.eye(3) * 0.0025
    return m, np.linalg.inv(C), np.linalg.slogdet(C)[1]


def separa(cor, zona, sim, nao):
    """Pele (1) contra roupa (0) dentro de `zona`, aprendendo com amostras certas de cada lado."""
    x = _traco(cor)
    ms, Cs, ds = _gauss(x[sim & zona])
    mn, Cn, dn = _gauss(x[nao & zona])
    a = x - ms
    b = x - mn
    v = (np.einsum('...i,ij,...j', b, Cn, b) + dn) - (np.einsum('...i,ij,...j', a, Cs, a) + ds)
    v = np.where(zona, np.clip(v, -12, 12), 0)
    w = nd.gaussian_filter(zona.astype(np.float32), 1.6)
    v = nd.gaussian_filter(v.astype(np.float32), 1.6) / np.maximum(w, 1e-3)
    m = zona & (v > 0)
    # só vale o que encosta na amostra; o resto é mancha
    for alvo, semente in ((True, sim), (False, nao)):
        l, n = nd.label((m == alvo) & zona)
        bons = np.zeros(n + 1, bool)
        bons[np.unique(l[semente & zona & (m == alvo)])] = True
        bons |= np.bincount(l.ravel(), minlength=n + 1) > 900
        bons[0] = True
        m[~bons[l]] = not alvo
    return m
