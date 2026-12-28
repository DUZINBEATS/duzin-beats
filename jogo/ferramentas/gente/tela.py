"""Pinta em UV: triângulos com qualquer dado por vértice viram imagem. Também: oclusão, dilatação e redução de malha."""

import numpy as np
from numba import njit, prange
from scipy import ndimage
import ctypes
import meshoptimizer as mo

_c = ctypes
_p = _c.POINTER  # a biblioteca não declara os tipos desta função
mo.simplifier.lib.meshopt_simplifyWithAttributes.argtypes = [
    _p(_c.c_uint),
    _p(_c.c_uint),
    _c.c_size_t,
    _p(_c.c_float),
    _c.c_size_t,
    _c.c_size_t,
    _p(_c.c_float),
    _c.c_size_t,
    _p(_c.c_float),
    _c.c_size_t,
    _p(_c.c_ubyte),
    _c.c_size_t,
    _c.c_float,
    _c.c_uint,
    _p(_c.c_float),
]
mo.simplifier.lib.meshopt_simplifyWithAttributes.restype = _c.c_size_t


@njit(cache=True, fastmath=True)
def _raster(T, A, N, img, dono):
    n, _, k = A.shape
    for t in range(n):
        x0, y0, x1, y1, x2, y2 = (
            T[t, 0, 0] * N,
            T[t, 0, 1] * N,
            T[t, 1, 0] * N,
            T[t, 1, 1] * N,
            T[t, 2, 0] * N,
            T[t, 2, 1] * N,
        )
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9:
            continue
        xa, xb = max(0, int(np.floor(min(x0, x1, x2) - 0.5))), min(N - 1, int(np.ceil(max(x0, x1, x2) + 0.5)))
        ya, yb = max(0, int(np.floor(min(y0, y1, y2) - 0.5))), min(N - 1, int(np.ceil(max(y0, y1, y2) + 0.5)))
        for y in range(ya, yb + 1):
            for x in range(xa, xb + 1):
                px, py = x + 0.5, y + 0.5
                b = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / d
                c = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / d
                a = 1 - b - c
                if a < -1e-4 or b < -1e-4 or c < -1e-4:
                    continue
                dono[y, x] = t
                for q in range(k):
                    img[y, x, q] = a * A[t, 0, q] + b * A[t, 1, q] + c * A[t, 2, q]


def raster(uv, dado, N):
    """uv (m,3,2) em 0..1 com v para cima, dado (m,3,k). Devolve imagem (linha 0 = v 0), triângulo dono (−1 = vazio)."""
    dado = np.asarray(dado, np.float64)
    img = np.zeros((N, N, dado.shape[2]))
    dono = np.full((N, N), -1, np.int32)
    _raster(np.asarray(uv, np.float64), dado, N, img, dono)
    return img, dono


def espalha(img, ok):
    """Preenche o que ficou fora dos triângulos com o texel mais perto."""
    if ok.all():
        return img
    i = ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    return img[i[0], i[1]]


def le(img, uv):
    """Amostra bilinear de uma imagem (linha 0 = v 0), repetindo na borda."""
    h, w = img.shape[:2]
    x = uv[..., 0] * w - 0.5
    y = uv[..., 1] * h - 0.5
    x0 = np.floor(x).astype(int)
    y0 = np.floor(y).astype(int)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]
    a = lambda i, j: img[np.mod(j, h), np.mod(i, w)]
    return (a(x0, y0) * (1 - fx) + a(x0 + 1, y0) * fx) * (1 - fy) + (
        a(x0, y0 + 1) * (1 - fx) + a(x0 + 1, y0 + 1) * fx
    ) * fy


def normais(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    S = np.zeros_like(V)
    for k in range(3):
        np.add.at(S, T[:, k], n)
    return S / np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-12)


def tangentes(P, uv):
    """Por triângulo: direções de u e de v no espaço. P (m,3,3), uv (m,3,2)."""
    e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
    a, b = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    d = a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]
    s = np.sign(np.where(np.abs(d) < 1e-14, 1e-14, d))[:, None]
    return (e1 * b[:, 1:2] - e2 * a[:, 1:2]) * s, (e2 * a[:, 0:1] - e1 * b[:, 0:1]) * s


def reduz(V, T, alvo, attr=None, peso=None, trava=None, erro=0.5, borda=False):
    """Mesma malha com menos triângulos; os vértices que ficam são os originais. T (m,3)."""
    ind = np.ascontiguousarray(T, np.uint32).ravel()
    dst = np.zeros_like(ind)
    P = np.ascontiguousarray(V, np.float32)
    op = mo.SIMPLIFY_LOCK_BORDER if borda else 0
    if attr is None and trava is None:
        n = mo.simplifier.simplify(dst, ind, P, target_index_count=int(alvo) * 3, target_error=erro, options=op)
    else:
        attr = np.zeros((len(V), 1), np.float32) if attr is None else np.ascontiguousarray(attr, np.float32)
        peso = np.ones(attr.shape[1], np.float32) * 0.0 if peso is None else np.asarray(peso, np.float32)
        n = mo.simplifier.simplify_with_attributes(
            dst,
            ind,
            P,
            attr,
            peso,
            vertex_lock=None if trava is None else np.asarray(trava, np.uint8),
            target_index_count=int(alvo) * 3,
            target_error=erro,
            options=op,
        )
    return dst[:n].reshape(-1, 3).astype(np.int64)


def oclusao(V, N, malhas, raios=48, longe=0.35, sobe=0.003):
    """Quanto de céu cada vértice enxerga (0..1). malhas: [(V, T)] que fazem sombra."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector

    vs, ts, o = [], [], 0
    for a, t in malhas:
        vs.append(a)
        ts.append(t + o)
        o += len(a)
    B = BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(ts).tolist())
    g = np.pi * (3 - 5**0.5)
    k = np.arange(raios)
    z = np.sqrt(1 - (k + 0.5) / raios)
    r = np.sqrt((k + 0.5) / raios)
    D = np.stack([r * np.cos(g * k), r * np.sin(g * k), z], 1)
    R = np.zeros(len(V))
    for i, (p, n) in enumerate(zip(V, N)):
        a = np.cross(n, [0, 1, 0] if abs(n[1]) < 0.9 else [1, 0, 0])
        a /= np.linalg.norm(a) + 1e-9
        b = np.cross(n, a)
        q = D @ np.stack([a, b, n])
        c = Vector(p + n * sobe)
        s = 0.0
        for d in q:
            h = B.ray_cast(c, Vector(d), longe)
            s += 1.0 if h[0] is None else (h[3] / longe) ** 1.0 * 0.6
        R[i] = s / raios
    return R
