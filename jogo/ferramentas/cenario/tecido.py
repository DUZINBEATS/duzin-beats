"""Contas de textura: ruído que emenda nas bordas, emenda de foto pelo melhor corte e separação em claridade, cor e relevo."""

import numpy as np
from numba import njit
from scipy import ndimage as nd

N = 512
Y = np.array([0.2126, 0.7152, 0.0722])


def _hash(x, y, s):
    h = (np.asarray(x, np.int64) * 374761393) ^ (np.asarray(y, np.int64) * 668265263) ^ (int(s) * 1274126177)
    h &= 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296.0


sorte = _hash


def grade(n=N):
    t = (np.arange(n) + 0.5) / n
    return np.meshgrid(t, t)


def ruido(u, v, p, s, q=None):
    """Ruído liso que emenda. p, q = células por ladrilho na largura e na altura."""
    q = q or p
    x, y = u * p, v * q
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, g = x - i, y - j
    a, b = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    h = lambda di, dj: _hash((i + di) % p, (j + dj) % q, s)
    return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b


def nuvem(u, v, p, s, oitavas=4, q=None):
    """Ruído somado em várias finuras, de 0 a 1."""
    q = q or p
    r, k, soma = 0, 0.5, 0
    for o in range(oitavas):
        r = r + ruido(u, v, p << o, s + o, q << o) * k
        soma += k
        k *= 0.52
    return r / soma


def passo(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def celulas(u, v, p, s, solto=0.8, q=None):
    """Voronoi que emenda: distância até o ponto mais perto, até a divisa, e o número da célula."""
    q = q or p
    x, y = u * p, v * q
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    d1 = np.full(x.shape, 99.0)
    px = np.zeros_like(x)
    py = np.zeros_like(x)
    ident = np.zeros_like(x)
    pts = []
    for a in range(-2, 3):
        for b in range(-2, 3):
            ci, cj = (i + a) % p, (j + b) % q
            X = i + a + 0.5 + (_hash(ci, cj, s) - 0.5) * solto - x
            W = j + b + 0.5 + (_hash(ci, cj, s + 9) - 0.5) * solto - y
            pts.append((X, W, _hash(ci, cj, s + 5)))
            d = X * X + W * W
            k = d < d1
            d1 = np.where(k, d, d1)
            px, py, ident = np.where(k, X, px), np.where(k, W, py), np.where(k, pts[-1][2], ident)
    div = np.full(x.shape, 99.0)
    for X, W, _ in pts:
        ex, ey = X - px, W - py
        e = np.hypot(ex, ey)
        d = ((X + px) * ex + (W + py) * ey) / np.where(e > 1e-6, 2 * e, 1)
        div = np.where((e > 1e-6) & (d < div), d, div)
    return np.sqrt(d1), div, ident


@njit(cache=True)
def _corte(E):
    """Caminho mais barato de cima a baixo."""
    h, w = E.shape
    C = E.copy()
    for y in range(1, h):
        for x in range(w):
            m = C[y - 1, x]
            if x > 0:
                m = min(m, C[y - 1, x - 1])
            if x < w - 1:
                m = min(m, C[y - 1, x + 1])
            C[y, x] += m
    c = np.zeros(h, np.int64)
    c[-1] = np.argmin(C[-1])
    for y in range(h - 2, -1, -1):
        x = c[y + 1]
        a, b = max(0, x - 1), min(w, x + 2)
        c[y] = a + np.argmin(C[y, a:b])
    return c


def _emenda_x(P, n, o, macio):
    A, B = P[:, :o], P[:, n : n + o]
    E = nd.gaussian_filter(((np.log(A + 1e-3) - np.log(B + 1e-3)) ** 2).sum(-1), 1.2) + 1e-4
    c = _corte(E.astype(np.float64))
    m = (np.arange(o)[None] - c[:, None]) / macio
    m = np.clip(m * 0.5 + 0.5, 0, 1)
    m = nd.gaussian_filter(m, (1.5, 0.8))
    m[:, 0], m[:, -1] = 0, 1
    R = P[:, :n].copy()
    R[:, :o] = B * (1 - m[..., None]) + A * m[..., None]
    return R


def emenda(P, n=N, macio=5.0):
    """Foto maior que o ladrilho → ladrilho n x n que emenda, cortando por onde a diferença aparece menos."""
    o = P.shape[0] - n
    R = _emenda_x(P, n, o, macio)
    return _emenda_x(R.transpose(1, 0, 2), n, o, macio).transpose(1, 0, 2)


def sem_luz(P, sigma, k=0.85):
    """Tira a luz de grande escala da foto (canto claro, canto escuro) e deixa a mancha miúda."""
    L = nd.gaussian_filter(np.log(P @ Y + 1e-4), sigma, mode='reflect')
    return P * np.exp((L.mean() - L) * k)[..., None]


def separa(P, gama=1.0, teto=2.0):
    """Foto → claridade (média 1), eixo de cor de 0 a 1 e a cor de cada ponta desse eixo, tudo relativo à média."""
    R = P / P.mean((0, 1))
    L = np.maximum(R @ Y, 1e-3)
    C = R / L[..., None]
    q = np.log(np.maximum(C, 1e-3)).reshape(-1, 3)
    q = q - q.mean(0)
    w = np.sqrt(np.minimum(L.reshape(-1), 2))  # no escuro a cor é ruído
    _, _, vt = np.linalg.svd((q * w[:, None])[:: max(1, len(q) // 60000)], full_matrices=False)
    t = q @ vt[0]
    a, b = np.percentile(t, [2, 98])
    t = np.clip((t - a) / max(b - a, 1e-4), 0, 1)
    A = np.stack([1 - t, t], 1)
    c, *_ = np.linalg.lstsq(A * w[:, None], C.reshape(-1, 3) * w[:, None], rcond=None)
    L = L**gama
    L = np.minimum(L / L.mean(), teto)
    L /= L.mean()
    t = t.reshape(L.shape)
    m = (L[..., None] * (c[0] * (1 - t[..., None]) + c[1] * t[..., None])).mean((0, 1))
    return L, t, c / m


def altura(L, fino=1.2, grosso=9.0, kf=1.0, kg=0.7):
    """Relevo tirado da claridade: o escuro é fundo. Junta o grão miúdo com a ondulação."""
    l = np.log(np.maximum(L, 0.02))
    g = lambda s: nd.gaussian_filter(l, s, mode='wrap')
    a, b, c = g(fino * 0.5), g(fino * 3), g(grosso * 3)
    h = (a - b) * kf + (b - c) * kg
    return h / (np.std(h) + 1e-6)
