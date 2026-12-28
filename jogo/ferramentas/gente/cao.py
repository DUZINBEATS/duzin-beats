"""O vira-lata caramelo: bolas e cápsulas fundidas viram uma pele só, com ossos e cor por vértice.
Uso: cao.py <pasta das peças>   → caoH.npz"""

import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # antes de mathutils
import numpy as np
from tela import reduz, oclusao

SAIDA = sys.argv[1]
h = 0.0085
# (a, b, raio a, raio b, osso, mistura) — frente = +z, altura = y; peças com par são espelhadas em x
P = [
    ((0, 0.435, 0.17), (0, 0.455, -0.02), 0.118, 0.102, 0, 0.05),
    ((0, 0.455, -0.02), (0, 0.455, -0.20), 0.102, 0.094, 0, 0.05),
    ((0, 0.372, 0.20), (0, 0.41, 0.06), 0.088, 0.085, 0, 0.05),
    ((0, 0.47, 0.22), (0, 0.60, 0.315), 0.078, 0.060, 1, 0.05),
    ((0, 0.640, 0.345), (0, 0.638, 0.372), 0.066, 0.060, 1, 0.03),
    ((0, 0.612, 0.40), (0, 0.600, 0.490), 0.039, 0.026, 1, 0.028),
    ((0, 0.592, 0.405), (0, 0.582, 0.470), 0.026, 0.019, 1, 0.02),
]
PAR = [
    ((0.062, 0.43, 0.185), (0.076, 0.255, 0.165), 0.056, 0.031, 3, 0.035),
    ((0.076, 0.255, 0.165), (0.076, 0.06, 0.172), 0.029, 0.0195, 4, 0.02),
    ((0.076, 0.034, 0.178), (0.077, 0.022, 0.206), 0.026, 0.022, 4, 0.014),
    ((0.055, 0.43, -0.20), (0.078, 0.275, -0.175), 0.084, 0.045, 7, 0.04),
    ((0.078, 0.275, -0.175), (0.078, 0.165, -0.275), 0.039, 0.024, 8, 0.02),
    ((0.078, 0.165, -0.275), (0.077, 0.045, -0.235), 0.022, 0.0185, 8, 0.014),
    ((0.077, 0.030, -0.225), (0.077, 0.021, -0.198), 0.024, 0.021, 8, 0.014),
]
RABO = [(0, 0.475, -0.265), (0, 0.535, -0.345), (0, 0.620, -0.385), (0, 0.700, -0.370), (0, 0.745, -0.325)]
P += [
    (RABO[i], RABO[i + 1], [0.030, 0.026, 0.023, 0.019][i], [0.026, 0.023, 0.019, 0.011][i], 11 if i < 2 else 12, 0.015)
    for i in range(4)
]
todas = list(P)
for a, b, r0, r1, o, k in PAR:
    todas += [(a, b, r0, r1, o, k), ((-a[0], *a[1:]), (-b[0], *b[1:]), r0, r1, o + 2, k)]


def dist(X):
    D = None
    W = np.zeros((len(X), 16))
    perto = np.full(len(X), 9.0)
    for a, b, r0, r1, o, k in todas:
        a, b = np.array(a), np.array(b)
        ab = b - a
        t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(X - a - t[:, None] * ab, axis=1) - (r0 + (r1 - r0) * t)
        W[:, o] = np.maximum(W[:, o], np.exp(-np.maximum(d, 0) / 0.022))
        if D is None:
            D = d
        else:
            q = np.clip(0.5 + 0.5 * (D - d) / k, 0, 1)
            D = D * (1 - q) + d * q - k * q * (1 - q)
    return D, W


eixos = [np.arange(-0.17, 0.1701, h), np.arange(-0.02, 0.80, h), np.arange(-0.46, 0.56, h)]
G = np.stack(np.meshgrid(*eixos, indexing='ij'), -1)
n = G.shape[:3]
D = dist(G.reshape(-1, 3))[0].reshape(n)
# redes de superfície: um vértice por célula cortada, um quadrado por aresta cortada
s = D < 0
cel = np.zeros(tuple(x - 1 for x in n), int)
soma = np.zeros(cel.shape + (3,))
cont = np.zeros(cel.shape)
C = [slice(None, -1), slice(1, None)]
import itertools

cantos = list(itertools.product((0, 1), repeat=3))
for p, q in itertools.combinations(cantos, 2):
    if sum(abs(a - b) for a, b in zip(p, q)) != 1:
        continue
    d0, d1 = D[tuple(C[i] for i in p)], D[tuple(C[i] for i in q)]
    m = (d0 < 0) != (d1 < 0)
    t = np.where(m, d0 / np.where(m, d0 - d1, 1), 0)
    soma += np.where(m[..., None], np.array(p) + t[..., None] * (np.array(q) - np.array(p)), 0)
    cont += m
usa = cont > 0
ident = -np.ones(cel.shape, int)
ident[usa] = np.arange(usa.sum())
base = np.argwhere(usa)
V = np.stack([eixos[i][0] + (base[:, i] + soma[usa][:, i] / cont[usa]) * h for i in range(3)], 1)
T = []
for e in range(3):
    u, w = [(1, 2), (2, 0), (0, 1)][e]
    corta = np.argwhere(np.diff(s.astype(int), axis=e) != 0)
    corta = corta[(corta[:, u] > 0) & (corta[:, w] > 0) & (corta[:, u] < n[u] - 1) & (corta[:, w] < n[w] - 1)]
    dentro = s[tuple(corta.T)]
    q = []
    for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
        c = corta.copy()
        c[:, u] += du
        c[:, w] += dw
        q.append(ident[tuple(c.T)])
    q = np.stack(q, 1)
    q[~dentro] = q[~dentro][:, ::-1]
    T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
T = np.concatenate(T)
for _ in range(2):  # assenta na superfície de verdade
    g = np.stack([dist(V + np.eye(3)[i] * 0.001)[0] - dist(V - np.eye(3)[i] * 0.001)[0] for i in range(3)], 1)
    g /= np.linalg.norm(g, axis=1, keepdims=True)
    V = V - g * dist(V)[0][:, None]
T = reduz(V, T, 1300, erro=0.05)
u, i = np.unique(T, return_inverse=True)
V, N, I = V[u], g[u], i.reshape(-1, 3)
f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
r = (f * N[I].mean(1)).sum(1) < 0
I[r] = I[r][:, ::-1]
W = dist(V)[1]


def folha(pts, esp, osso, m):  # orelha caída: chapa dobrada
    global V, N, I, W, M
    pts = np.array(pts)
    c = pts.mean(0)
    nn = np.cross(pts[1] - pts[0], pts[2] - pts[0])
    nn /= np.linalg.norm(nn)
    k = len(pts)
    A = np.concatenate([pts + nn * esp, pts - nn * esp])
    tr = [[0, i, i + 1] for i in range(1, k - 1)]
    tr += [[k + a, k + c_, k + b] for a, b, c_ in tr]
    tr += [x for i in range(k) for x in ([i, k + i, (i + 1) % k], [(i + 1) % k, k + i, k + (i + 1) % k])]
    o = len(V)
    V = np.concatenate([V, A])
    nv = A - c
    nv = nv / np.linalg.norm(nv, axis=1, keepdims=True) * 0.4 + np.concatenate(
        [np.tile(nn, (k, 1)), np.tile(-nn, (k, 1))]
    )
    N = np.concatenate([N, nv / np.linalg.norm(nv, axis=1, keepdims=True)])
    I = np.concatenate([I, np.array(tr) + o])
    w = np.zeros((2 * k, 16))
    w[:, osso] = 1
    W = np.concatenate([W, w])
    M = np.r_[M, np.full(2 * k, m)]


def bola(c, r, osso, m):
    global V, N, I, W, M
    t = np.linspace(0, np.pi, 5)
    p = np.arange(7) / 7 * 2 * np.pi
    S = np.array([[np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)] for a in t for b in p])
    o = len(V)
    tr = [
        x
        for i in range(4)
        for j in range(7)
        for x in (
            [i * 7 + j, i * 7 + (j + 1) % 7, (i + 1) * 7 + j],
            [i * 7 + (j + 1) % 7, (i + 1) * 7 + (j + 1) % 7, (i + 1) * 7 + j],
        )
    ]
    V = np.concatenate([V, S * r + c])
    N = np.concatenate([N, S])
    I = np.concatenate([I, np.array(tr) + o])
    w = np.zeros((len(S), 16))
    w[:, osso] = 1
    W = np.concatenate([W, w])
    M = np.r_[M, np.full(len(S), m)]


x, y, zz = V.T
passo = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
claro = np.maximum.reduce(
    [
        passo(0.10, 0.02, y) * 0.9,
        passo(0.41, 0.33, y) * passo(0.02, 0.12, zz) * (zz < 0.36),
        passo(0.40, 0.34, y) * (zz < 0.1) * (zz > -0.18) * 0.7,
        passo(-0.36, -0.31, zz) * passo(0.72, 0.75, y) * 0.8,
    ]
)
escuro = passo(0.415, 0.475, zz) * passo(0.56, 0.58, y)
M = np.clip(0.5 * claro, 0, 0.5) * (1 - escuro) + escuro * 0.80
for sg in (1, -1):
    folha(
        [
            (sg * 0.046, 0.696, 0.335),
            (sg * 0.062, 0.690, 0.362),
            (sg * 0.088, 0.640, 0.378),
            (sg * 0.086, 0.606, 0.368),
            (sg * 0.070, 0.628, 0.344),
        ],
        0.004,
        13 if sg > 0 else 14,
        0.30 * 0 + 0.62,
    )
    bola((sg * 0.030, 0.655, 0.417), 0.0095, 1, 1.0)
bola((0, 0.612, 0.513), 0.0135, 1, 1.0)
s2 = np.argsort(-W, 1)[:, :2]
w0 = np.take_along_axis(W, s2, 1)
w0 = w0 / w0.sum(1, keepdims=True)
ao = oclusao(V, N, [(V, I)], raios=32, longe=0.25)
np.savez(
    os.path.join(SAIDA, 'caoH.npz'),
    V=V,
    N=N,
    I=I,
    uv=np.stack([V[:, 2], V[:, 1]], 1) * 0.9 + [0.45, 0.05],
    B=s2,
    w=w0[:, 0],
    D=np.zeros_like(V),
    m=M,
    ao=ao,
)
print('cão', len(V), len(I), 'altura', V[:, 1].max().round(3))
