"""Panoramas 360 (.hdr, domínio público) viram pedaços planos de chão e de parede.

A pasta com os panoramas vem da variável DADOS_HDRI: uma subpasta por nome, com environment_4k.hdr dentro.
Origem: Poly Haven (CC0 1.0), pelo espelho público https://storage.googleapis.com/kubric-public/assets/HDRI_haven/<nome>.tar.gz
"""

import os

import numpy as np
from numba import njit, prange

PASTA = os.environ.get('DADOS_HDRI', '')


@njit(cache=True)
def _linhas(d, i, w, h):
    o = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = d[i]
                i += 1
                if n > 128:
                    n -= 128
                    v = d[i]
                    i += 1
                    for k in range(n):
                        o[y, x + k, c] = v
                else:
                    for k in range(n):
                        o[y, x + k, c] = d[i + k]
                    i += n
                x += n
    return o


def le(nome):
    """Panorama em luz linear, altura x largura x 3."""
    pronto = os.path.join(PASTA, nome + '.npy')
    if os.path.exists(pronto):
        return np.asarray(np.load(pronto), np.float32)
    b = open(os.path.join(PASTA, nome, 'environment_4k.hdr'), 'rb').read()
    k = b.index(b'\n\n') + 2
    e = b.index(b'\n', k)
    medidas = b[k:e].split()
    h, w = int(medidas[1]), int(medidas[3])
    q = _linhas(np.frombuffer(b, np.uint8), e + 1, w, h)
    r = q[..., :3].astype(np.float32) * np.ldexp(1.0, q[..., 3].astype(np.int32) - 136)[..., None].astype(np.float32)
    np.save(pronto, np.minimum(r, 6e4).astype(np.float16))
    return r


@njit(cache=True, parallel=True)
def amostra(I, D):
    """Cor em cada direção D (x direita, y cima, z frente)."""
    h, w = I.shape[0], I.shape[1]
    H, W = D.shape[0], D.shape[1]
    o = np.zeros((H, W, 3), np.float32)
    for j in prange(H):
        for i in range(W):
            x, y, z = D[j, i, 0], D[j, i, 1], D[j, i, 2]
            n = (x * x + y * y + z * z) ** 0.5
            u = (np.arctan2(x, z) / (2 * np.pi) + 0.5) * w - 0.5
            v = np.arccos(max(-1.0, min(1.0, y / n))) / np.pi * h - 0.5
            v = max(0.0, min(h - 1.001, v))
            a, b = int(np.floor(u)), int(v)
            f, g = u - a, v - b
            for c in range(3):
                p = I[b, a % w, c] * (1 - f) + I[b, (a + 1) % w, c] * f
                q = I[b + 1, a % w, c] * (1 - f) + I[b + 1, (a + 1) % w, c] * f
                o[j, i, c] = p * (1 - g) + q * g
    return o


def _reduz(o, s):
    h, w = o.shape[0] // s, o.shape[1] // s
    return o.reshape(h, s, w, s, 3).mean((1, 3))


def chao(nome, x, z, lado, n, giro=0.0, alt=1.65, fino=2):
    """Quadrado de chão de `lado` metros com centro a (x, z) metros da câmera."""
    m = n * fino
    t = (np.arange(m) + 0.5) / m - 0.5
    X, Z = np.meshgrid(t * lado, -t * lado)
    c, s = np.cos(giro), np.sin(giro)
    D = np.stack([x + X * c - Z * s, np.full_like(X, -alt), z + X * s + Z * c], -1).astype(np.float32)
    return _reduz(amostra(le(nome), D), fino)


def parede(nome, graus, dist, y, lado, n, desloca=0.0, incl=0.0, fino=2):
    """Quadrado de parede: `graus` = para onde olhar, `dist` = metros até ela, `y` = altura do centro contada do olho, `incl` = quanto ela foge da perpendicular."""
    m = n * fino
    t = (np.arange(m) + 0.5) / m - 0.5
    X, Y = np.meshgrid(t * lado + desloca, y - t * lado)
    a, g = np.radians(graus), np.radians(incl)
    s, c = np.sin(a), np.cos(a)
    sx, sz = np.cos(a + g), -np.sin(a + g)  # rumo da parede para a direita
    D = np.stack([X * sx + dist * s, Y, X * sz + dist * c], -1).astype(np.float32)
    return _reduz(amostra(le(nome), D), fino)
