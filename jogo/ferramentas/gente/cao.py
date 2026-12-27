"""O vira-lata caramelo: bolas e cápsulas fundidas viram uma pele só, com ossos e cor por vértice.
Uso: cao.py <pasta das peças>   → caoH.npz"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # antes de mathutils
import numpy as np
from tela import reduz, oclusao
SAIDA = sys.argv[1]; h = .0085
# (a, b, raio a, raio b, osso, mistura) — frente = +z, altura = y; peças com par são espelhadas em x
P = [((0, .435, .17), (0, .455, -.02), .118, .102, 0, .05), ((0, .455, -.02), (0, .455, -.20), .102, .094, 0, .05), ((0, .372, .20), (0, .41, .06), .088, .085, 0, .05), ((0, .47, .22), (0, .60, .315), .078, .060, 1, .05),
     ((0, .640, .345), (0, .638, .372), .066, .060, 1, .03), ((0, .612, .40), (0, .600, .490), .039, .026, 1, .028), ((0, .592, .405), (0, .582, .470), .026, .019, 1, .02)]
PAR = [((.062, .43, .185), (.076, .255, .165), .056, .031, 3, .035), ((.076, .255, .165), (.076, .06, .172), .029, .0195, 4, .02), ((.076, .034, .178), (.077, .022, .206), .026, .022, 4, .014),
       ((.055, .43, -.20), (.078, .275, -.175), .084, .045, 7, .04), ((.078, .275, -.175), (.078, .165, -.275), .039, .024, 8, .02), ((.078, .165, -.275), (.077, .045, -.235), .022, .0185, 8, .014), ((.077, .030, -.225), (.077, .021, -.198), .024, .021, 8, .014)]
RABO = [(0, .475, -.265), (0, .535, -.345), (0, .620, -.385), (0, .700, -.370), (0, .745, -.325)]
P += [(RABO[i], RABO[i + 1], [.030, .026, .023, .019][i], [.026, .023, .019, .011][i], 11 if i < 2 else 12, .015) for i in range(4)]
todas = list(P)
for a, b, r0, r1, o, k in PAR: todas += [(a, b, r0, r1, o, k), ((-a[0], *a[1:]), (-b[0], *b[1:]), r0, r1, o + 2, k)]


def dist(X):
    D = None; W = np.zeros((len(X), 16)); perto = np.full(len(X), 9.)
    for a, b, r0, r1, o, k in todas:
        a, b = np.array(a), np.array(b); ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1); d = np.linalg.norm(X - a - t[:, None] * ab, axis=1) - (r0 + (r1 - r0) * t)
        W[:, o] = np.maximum(W[:, o], np.exp(-np.maximum(d, 0) / .022))
        if D is None: D = d
        else: q = np.clip(.5 + .5 * (D - d) / k, 0, 1); D = D * (1 - q) + d * q - k * q * (1 - q)
    return D, W


eixos = [np.arange(-.17, .1701, h), np.arange(-.02, .80, h), np.arange(-.46, .56, h)]; G = np.stack(np.meshgrid(*eixos, indexing='ij'), -1); n = G.shape[:3]; D = dist(G.reshape(-1, 3))[0].reshape(n)
# redes de superfície: um vértice por célula cortada, um quadrado por aresta cortada
s = D < 0; cel = np.zeros(tuple(x - 1 for x in n), int); soma = np.zeros(cel.shape + (3,)); cont = np.zeros(cel.shape); C = [slice(None, -1), slice(1, None)]
import itertools
cantos = list(itertools.product((0, 1), repeat=3))
for p, q in itertools.combinations(cantos, 2):
    if sum(abs(a - b) for a, b in zip(p, q)) != 1: continue
    d0, d1 = D[tuple(C[i] for i in p)], D[tuple(C[i] for i in q)]; m = (d0 < 0) != (d1 < 0); t = np.where(m, d0 / np.where(m, d0 - d1, 1), 0); soma += np.where(m[..., None], np.array(p) + t[..., None] * (np.array(q) - np.array(p)), 0); cont += m
usa = cont > 0; ident = -np.ones(cel.shape, int); ident[usa] = np.arange(usa.sum()); base = np.argwhere(usa); V = np.stack([eixos[i][0] + (base[:, i] + soma[usa][:, i] / cont[usa]) * h for i in range(3)], 1); T = []
for e in range(3):
    u, w = [(1, 2), (2, 0), (0, 1)][e]; corta = np.argwhere(np.diff(s.astype(int), axis=e) != 0); corta = corta[(corta[:, u] > 0) & (corta[:, w] > 0) & (corta[:, u] < n[u] - 1) & (corta[:, w] < n[w] - 1)]; dentro = s[tuple(corta.T)]; q = []
    for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)): c = corta.copy(); c[:, u] += du; c[:, w] += dw; q.append(ident[tuple(c.T)])
    q = np.stack(q, 1); q[~dentro] = q[~dentro][:, ::-1]; T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
T = np.concatenate(T)
for _ in range(2):  # assenta na superfície de verdade
    g = np.stack([dist(V + np.eye(3)[i] * .001)[0] - dist(V - np.eye(3)[i] * .001)[0] for i in range(3)], 1); g /= np.linalg.norm(g, axis=1, keepdims=True); V = V - g * dist(V)[0][:, None]
T = reduz(V, T, 1300, erro=.05); u, i = np.unique(T, return_inverse=True); V, N, I = V[u], g[u], i.reshape(-1, 3)
f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); r = (f * N[I].mean(1)).sum(1) < 0; I[r] = I[r][:, ::-1]
W = dist(V)[1]


def folha(pts, esp, osso, m):  # orelha caída: chapa dobrada
    global V, N, I, W, M
    pts = np.array(pts); c = pts.mean(0); nn = np.cross(pts[1] - pts[0], pts[2] - pts[0]); nn /= np.linalg.norm(nn); k = len(pts); A = np.concatenate([pts + nn * esp, pts - nn * esp]); tr = [[0, i, i + 1] for i in range(1, k - 1)]; tr += [[k + a, k + c_, k + b] for a, b, c_ in tr]; tr += [x for i in range(k) for x in ([i, k + i, (i + 1) % k], [(i + 1) % k, k + i, k + (i + 1) % k])]
    o = len(V); V = np.concatenate([V, A]); nv = A - c; nv = nv / np.linalg.norm(nv, axis=1, keepdims=True) * .4 + np.concatenate([np.tile(nn, (k, 1)), np.tile(-nn, (k, 1))]); N = np.concatenate([N, nv / np.linalg.norm(nv, axis=1, keepdims=True)]); I = np.concatenate([I, np.array(tr) + o]); w = np.zeros((2 * k, 16)); w[:, osso] = 1; W = np.concatenate([W, w]); M = np.r_[M, np.full(2 * k, m)]


def bola(c, r, osso, m):
    global V, N, I, W, M
    t = np.linspace(0, np.pi, 5); p = np.arange(7) / 7 * 2 * np.pi; S = np.array([[np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)] for a in t for b in p]); o = len(V); tr = [x for i in range(4) for j in range(7) for x in ([i * 7 + j, i * 7 + (j + 1) % 7, (i + 1) * 7 + j], [i * 7 + (j + 1) % 7, (i + 1) * 7 + (j + 1) % 7, (i + 1) * 7 + j])]
    V = np.concatenate([V, S * r + c]); N = np.concatenate([N, S]); I = np.concatenate([I, np.array(tr) + o]); w = np.zeros((len(S), 16)); w[:, osso] = 1; W = np.concatenate([W, w]); M = np.r_[M, np.full(len(S), m)]


x, y, zz = V.T; passo = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
claro = np.maximum.reduce([passo(.10, .02, y) * .9, passo(.41, .33, y) * passo(.02, .12, zz) * (zz < .36), passo(.40, .34, y) * (zz < .1) * (zz > -.18) * .7, passo(-.36, -.31, zz) * passo(.72, .75, y) * .8]); escuro = passo(.415, .475, zz) * passo(.56, .58, y)
M = np.clip(.5 * claro, 0, .5) * (1 - escuro) + escuro * .80
for sg in (1, -1):
    folha([(sg * .046, .696, .335), (sg * .062, .690, .362), (sg * .088, .640, .378), (sg * .086, .606, .368), (sg * .070, .628, .344)], .004, 13 if sg > 0 else 14, .30 * 0 + .62); bola((sg * .030, .655, .417), .0095, 1, 1.)
bola((0, .612, .513), .0135, 1, 1.)
s2 = np.argsort(-W, 1)[:, :2]; w0 = np.take_along_axis(W, s2, 1); w0 = w0 / w0.sum(1, keepdims=True); ao = oclusao(V, N, [(V, I)], raios=32, longe=.25); np.savez(os.path.join(SAIDA, 'caoH.npz'), V=V, N=N, I=I, uv=np.stack([V[:, 2], V[:, 1]], 1) * .9 + [.45, .05], B=s2, w=w0[:, 0], D=np.zeros_like(V), m=M, ao=ao); print('cão', len(V), len(I), 'altura', V[:, 1].max().round(3))
