"""Os materiais do cenário: foto de domínio público (e desenho por conta onde a foto não serve) → ladrilhos de 512 px.

Uso: DADOS_HDRI=<panoramas> DADOS_FOTO=<fotos> python materiais.py <rascunho> [nome…]   faz os materiais
     python materiais.py <rascunho> --leva ../..                                         leva tudo para o jogo

Cada material vira <pasta>/chao-<nome>.webp, cinza, 512 x 768:
  em cima   claridade (128 = a cor do vértice sem mudar)
  embaixo   à esquerda o eixo de cor, à direita o relevo de grande escala, os dois em 256 px
e uma linha em src/grafico/materiais.js com a cor das duas pontas do eixo, o tamanho do ladrilho e a força do relevo.
"""

import json
import os
import shutil
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

from panorama import chao, parede
from tecido import N, Y, altura, celulas, emenda, grade, nuvem, passo, ruido, sem_luz, separa, sorte

FOTO = os.environ.get('DADOS_FOTO', '')
U, V = grade()
M = N + 150  # foto com sobra para emendar
MATERIAIS = {}


def material(metros, relevo, **op):
    def f(g):
        MATERIAIS[g.__name__] = (g, dict(metros=metros, relevo=relevo, **op))
        return g

    return f


def foto(pasta, lado=N):
    """Foto que já emenda, em luz linear."""
    a = np.asarray(Image.open(os.path.join(FOTO, pasta)).convert('RGB').resize((lado, lado), Image.LANCZOS), np.float32) / 255
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def grao(p, sigma=6.0):
    """Só o miúdo de uma foto: claridade dividida pela vizinhança, média 1."""
    L = p @ Y
    r = L / nd.gaussian_filter(L, sigma, mode='wrap')
    return r / r.mean()


def roda(a, k):
    return np.roll(a, (int(k * 173) % N, int(k * 311) % N), (0, 1))


def borra(a, s):
    return nd.gaussian_filter(a, s, mode='wrap')


def risco(u, v, p, s, finura):
    """Rachadura: a divisa de células tortas, só em parte do ladrilho."""
    e = (nuvem(u, v, 7, s + 1) - 0.5) * 0.16
    g = (nuvem(u, v, 7, s + 2) - 0.5) * 0.16
    _, d, _ = celulas(u + e, v + g, p, s, 0.95)
    return 1 - passo(finura * 0.3, finura, d)


BRANCO = np.ones((2, 3))


# ---------------------------------------------------------------- chão
@material(5, 0.4, brilho=0.5)
def asfalto():
    P = emenda(sem_luz(chao('derelict_highway_noon', -0.95, -0.85, 3.3, M, giro=0.9), 50))
    L, t, c = separa(P, 1.0)
    a = grao(foto('rock_05_2k_jpg/rock_05_diff_2k.jpg'), 2.0)
    L = L * (0.55 + 0.45 * a)
    pedra = passo(0.93, 0.99, ruido(U, V, 150, 7))
    L = L * (1 + 0.35 * pedra)
    return L, t, c, altura(L, 0.9, 5, 1, 0.8)


@material(3, 0.7, brilho=0.35)
def calcada():
    P = emenda(sem_luz(chao('rooftop_day', -0.55, -0.45, 2.1 * M / N, M, giro=0.52), 40))
    L, t, c = separa(P, 1.1)
    W = emenda(sem_luz(chao('construction_yard', 0.2, 0.3, 4 * M / N, M), 70))
    gasto = np.clip(separa(W)[0], 0.6, 1.5)
    x, y = U * 3, V * 3
    i, j = np.floor(x), np.floor(y)
    d = np.minimum(np.minimum(x - i, i + 1 - x), np.minimum(y - j, j + 1 - y)) + (nuvem(U, V, 40, 5, 2) - 0.5) * 0.012
    junta = 1 - passo(0.006, 0.016, d)
    tom = 0.9 + 0.2 * sorte(i, j, 3)
    racha = risco(U, V, 4, 31, 0.018) * (sorte(i, j, 8) > 0.62) * passo(0.45, 0.6, nuvem(U, V, 4, 9))
    L = L * (0.35 + 0.65 * gasto) * tom * (1 - 0.55 * junta) * (1 - 0.5 * racha)
    H = altura(L, 0.9, 6, 0.6, 0.5) - 5 * borra(junta, 0.8) - 3 * racha + (sorte(i, j, 12) - 0.5) * 0.8
    return L / L.mean(), np.clip(t * 0.6 + junta * 0.4, 0, 1), c, H


@material(3.4, 0.6, brilho=0.25)
def concreto():
    P = emenda(sem_luz(chao('construction_yard', 1.0, -0.6, 3.4 * M / N, M, giro=-0.35), 60))
    L, t, c = separa(P, 0.85)
    poro = passo(0.9, 0.95, ruido(U, V, 90, 72)) * passo(0.5, 0.7, ruido(U, V, 9, 73))
    L = L * (1 - 0.3 * poro)
    return L, t, c, altura(L, 0.9, 8, 0.8, 0.6) - 2.5 * poro


@material(3, 1.15)
def grama():
    P = emenda(sem_luz(chao('noon_grass', 0.1, 0.35, 2.6 * M / N, M), 50, 0.7))
    L, t, c = separa(P, 1.1)
    return L, t, c, altura(L, 1.0, 6, 1, 0.7)


@material(4.4, 0.8)
def terra():
    P = emenda(sem_luz(chao('brick_factory_01', 0.4, -0.3, 4.4 * M / N, M, giro=0.6), 60))
    L, t, c = separa(P, 1.35)
    a = foto('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg') @ Y
    L = L * (a / a.mean()) ** 0.7
    d, _, k = celulas(U, V, 30, 92)
    pedra = (1 - passo(0.18, 0.34, d)) * (k > 0.86)
    L = L * (1 + pedra * (0.5 * sorte(k * 999, 1, 5) - 0.1))
    return L / L.mean(), t, c, altura(L, 1.0, 8, 0.9, 0.8) + 2 * borra(pedra, 0.7)


@material(4.2, 0.75)
def areia():
    P = emenda(sem_luz(chao('spiaggia_di_mondello', 0.2, -0.5, 4.2 * M / N, M), 60))
    L, t, c = separa(P, 0.3)
    c = 1 + (c - 1) * 0.5
    H = altura(L, 2.2, 8, 0.5, 1.2)
    L = L * (0.94 + 0.12 * ruido(U, V, 170, 9))
    return L / L.mean(), t, c, H


@material(1.9, 1.0, brilho=0.3)
def paralelo():
    """Paralelepípedo: pedra comprida, junta funda de areia, fiadas desencontradas."""
    l = np.floor(V * 10)
    x = U * 6 + (l % 2) * 0.5 + (sorte(l, 1, 3) - 0.5) * 0.16
    i = np.floor(x) % 6
    fx, fy = x - np.floor(x), V * 10 - l
    d = np.minimum(np.minimum(fx, 1 - fx) * 1.66, np.minimum(fy, 1 - fy)) + (nuvem(U, V, 24, 181, 3) - 0.5) * 0.2
    junta = 1 - passo(0.07, 0.2, d)
    P = emenda(sem_luz(chao('stone_alley_03', 0.3, 0.2, 2.6 * M / N, M), 24))
    a = np.clip(roda(separa(P)[0], 3), 0.5, 1.7)
    L = (0.78 + 0.44 * sorte(i, l, 183)) * (0.25 + 0.75 * a) * (1 - junta * 0.6)
    H = passo(0.02, 0.42, d) * 5 + altura(a, 1, 5) * 0.5
    return L / L.mean(), np.clip(junta + sorte(i, l, 5) * 0.35, 0, 1), np.array([[1.0, 1.0, 1.0], [1.12, 0.98, 0.8]]), H


@material(2.4, 0.95, brilho=0.3)
def bloquete():
    """Bloquete sextavado, o piso de rua de cidade pequena e de condomínio."""
    p, q = 8, 8  # 8 colunas; a altura do ladrilho fecha com 8 fiadas
    x, y = U * p, V * q
    a = np.stack([np.round(x), np.round(y / 2) * 2], -1)
    b = np.stack([np.round(x - 0.5) + 0.5, np.round((y - 1) / 2) * 2 + 1], -1)
    D = lambda c: np.hypot(x - c[..., 0], (y - c[..., 1]) * 0.866)
    k = D(a) < D(b)
    c = np.where(k[..., None], a, b)
    dx, dy = np.abs(x - c[..., 0]), np.abs(y - c[..., 1]) * 0.866
    d = 0.5 - np.maximum(dx, dx * 0.5 + dy * 0.866) + (nuvem(U, V, 30, 7, 2) - 0.5) * 0.03
    ident = sorte(np.round((c[..., 0] % p) * 2), np.round(c[..., 1] % q), 4)
    junta = 1 - passo(0.015, 0.05, d)
    a = separa(emenda(sem_luz(chao('construction_yard', -0.8, 0.9, 2.6 * M / N, M), 40)))[0]
    L = (0.84 + ident * 0.32) * (0.4 + 0.6 * np.clip(a, 0.6, 1.5)) * (1 - 0.5 * junta)
    H = passo(0, 0.1, d) * 4 + altura(a, 1, 6) * 0.5 + ident
    return L / L.mean(), np.clip(junta * 0.9, 0, 1), np.array([[1.0, 1.0, 1.0], [1.05, 1.06, 0.8]]), H


@material(1.5, 0.8, brilho=0.35)
def pedrinha():
    """Pedra portuguesa: cubinho de calcário quebrado na mão."""
    e = (nuvem(U, V, 16, 5, 2) - 0.5) * 0.05
    _, d, k = celulas(U + e, V - e, 22, 131, 0.62)
    junta = 1 - passo(0.035, 0.11, d)
    a = grao(foto('rock_05_2k_jpg/rock_05_diff_2k.jpg'), 5)
    L = (0.84 + k * 0.32) * (0.5 + 0.5 * a) * (1 - junta * 0.62)
    return L / L.mean(), np.clip(junta + (k > 0.9) * 0.4, 0, 1), np.array([[1, 1, 1], [1.0, 0.92, 0.8]]), passo(0, 0.24, d) * 3.4 + k


@material(1.2, 0.35, brilho=0.8)
def piso():
    """Piso frio de loja e de cozinha: placa de 40 cm com rejunte."""
    x, y = U * 3, V * 3
    i, j = np.floor(x), np.floor(y)
    d = np.minimum(np.minimum(x - i, i + 1 - x), np.minimum(y - j, j + 1 - y))
    junta = 1 - passo(0.008, 0.016, d)
    veio = nuvem(U, V, 5, 4)
    L = (0.95 + 0.1 * sorte(i, j, 3)) * (0.94 + 0.12 * veio) * (1 - 0.42 * junta)
    return L / L.mean(), junta, np.array([[1, 1, 1], [0.95, 0.9, 0.82]]), -4 * borra(junta, 0.7)


# ---------------------------------------------------------------- parede
def cimento_cru():
    a = foto('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg') @ Y
    b = separa(emenda(sem_luz(chao('abandoned_workshop', -0.6, 0.8, 2.6 * M / N, M), 50)))[0]
    r = (a / a.mean()) ** 0.8 * np.clip(b, 0.7, 1.35)
    return r / r.mean()


@material(4, 0.5, cimento=0.9, sujo=1.0)
def reboco():
    """Parede pintada: massa áspera, tinta que soltou e deixou o cimento aparecer, risco de goteira."""
    P = emenda(sem_luz(parede('vignaioli', 120, 3, 0.28, 1.5 * M / N, M, desloca=0.62, incl=-4), 60))
    L = separa(P, 1.0)[0]
    cru = cimento_cru()
    n = nuvem(U, V, 5, 21, 6)
    falta = passo(0.655, 0.665, n) * passo(0.42, 0.55, nuvem(U, V, 3, 77, 2))
    beira = passo(0.63, 0.655, n) * passo(0.42, 0.55, nuvem(U, V, 3, 77, 2)) - falta
    fino = risco(U, V, 3, 41, 0.012) * passo(0.52, 0.62, nuvem(U, V, 3, 43, 3))
    mancha = 1.06 - 0.16 * nuvem(U, V, 3, 11, 5)
    L = (L * mancha * (1 + 0.1 * beira)) * (1 - falta) + falta * cru * 1.02
    L = L * (1 - 0.4 * fino)
    H = altura(L, 0.9, 7, 0.9, 0.3) - 2.2 * borra(falta, 0.6) - 2 * fino
    return L / L.mean(), falta, BRANCO, H


@material(3, 0.7, sujo=1.0)
def cru():
    """Reboco sem pintura: desempenadeira, cimento de dois tons e trinca."""
    L = cimento_cru()
    arco = (
        ruido(U + 0.08 * np.sin(V * 2 * np.pi), V, 5, 55, 40) * 0.6
        + ruido(U, V + 0.05 * np.sin(U * 4 * np.pi), 7, 56, 60) * 0.4
    )
    fino = risco(U, V, 3, 61, 0.008) * passo(0.56, 0.66, nuvem(U, V, 3, 63, 3)) * 0.7
    n = nuvem(U, V, 4, 65, 5)
    L = L * (0.93 + 0.14 * arco) * (0.82 + 0.36 * n) * (1 - 0.45 * fino)
    return L / L.mean(), n, np.array([[0.97, 1.0, 1.03], [1.05, 1.0, 0.93]]), altura(L, 0.9, 7, 1, 0.5) + arco - 2.5 * fino


@material(1.2, 1.1, cimento=1.0, sujo=0.8)
def tijolo():
    """Bloco de barro furado, com as ranhuras deitadas e massa escorrida por cima."""
    l = np.floor(V * 6)
    x = U * 4 + (l % 2) * 0.5 + (sorte(l, 2, 6) - 0.5) * 0.05
    i = np.floor(x) % 4
    fx, fy = x - np.floor(x), V * 6 - l
    d = np.minimum(np.minimum(fx, 1 - fx) * 0.3, np.minimum(fy, 1 - fy) * 0.2)
    borda = d + (nuvem(U, V, 18, 5, 4) - 0.5) * 0.034 - 0.006 * (sorte(i, l, 9) - 0.5)
    junta = 1 - passo(0.007, 0.0115, borda)
    sulco = 0.5 + 0.5 * np.cos(fy * 2 * np.pi * 7)
    sulco = passo(0.12, 0.6, sulco)
    barro = separa(emenda(sem_luz(chao('brick_factory_01', -0.8, 0.9, 2.4 * M / N, M), 40)))[0]
    a = grao(foto('rock_05_2k_jpg/rock_05_diff_2k.jpg'), 4)
    suja = passo(0.6, 0.78, nuvem(U, V, 6, 14, 5)) * 0.5  # massa que escorreu pela face
    m = np.clip(junta + suja * (1 - junta), 0, 1)
    tom = 0.74 + 0.5 * sorte(i, l, 31)
    T = tom * (0.35 + 0.65 * np.clip(barro, 0.5, 1.6)) * (0.6 + 0.4 * a) * (0.74 + 0.26 * sulco)
    L = T * (1 - m) + m * cimento_cru() * 1.02
    H = (1 - junta) * (2.2 + 0.9 * sulco) + altura(L, 0.9, 6, 0.5, 0.2) + suja
    return L / (T.mean()), m, BRANCO, H


@material(1.7, 1.2, sujo=0.6)
def telha():
    """Telha de barro capa e canal, com limo."""
    c = np.floor(U * 7)
    fx = U * 7 - c
    y = V * 4 + (sorte(c, 3, 8) - 0.5) * 0.14
    l = np.floor(y) % 4
    fy = y - np.floor(y)
    curva = np.sin(fx * np.pi)
    P = foto('mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg')
    limo = passo(0.45, 0.62, borra(P[..., 1] / (P.sum(-1) + 1e-3), 1) * 1.35) * passo(0.45, 0.68, nuvem(U, V, 4, 42, 5))
    a = grao(P, 7)
    L = (0.4 + 0.7 * curva) * (0.72 + 0.56 * sorte(c, l, 41)) * (0.55 + 0.45 * np.clip(a, 0.4, 1.8))
    L = L * (1 - 0.5 * passo(0.86, 1, fy)) * (1 - 0.35 * passo(0.12, 0, fy) * (curva < 0.75)) * (1 - 0.45 * limo)
    return L / L.mean(), limo, np.array([[1.03, 1, 0.98], [0.62, 0.95, 0.9]]), curva * 4.4 + (1 - fy) * 1.6 + altura(a, 1, 5) * 0.35


@material(2.4, 1.0, sujo=0.6)
def muro():
    """Pedra moledo assentada na massa."""
    P = chao('red_wall', -1.15, 0.55, 2.4 * M / N, M, giro=0.3)
    folha = passo(1.35, 1.9, P[..., 0] / (P[..., 1] + 1e-3) / np.median(P[..., 0] / P[..., 1]))
    folha = nd.binary_dilation(folha > 0.25, iterations=4)
    idx = nd.distance_transform_edt(folha, return_distances=False, return_indices=True)
    P = np.where(folha[..., None], nd.gaussian_filter(P[idx[0], idx[1]], (3, 3, 0)), P)
    P = emenda(sem_luz(P, 60))
    L, t, c = separa(P, 1.25)
    junta = passo(1.12, 1.4, borra(P @ Y, 1.5) / (P @ Y).mean())
    c = np.array([[1.06, 0.99, 0.92], [0.95, 1.01, 1.05]])
    return L, junta, c, 3.2 * (1 - borra(junta, 1.4)) + altura(L, 1, 6, 0.7, 0.3)


@material(1.3, 0.7, brilho=0.2)
def madeira():
    P = foto('brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg')
    L, t, c = separa(sem_luz(P, 80, 0.5), 1.15)
    return L, t, c, altura(L, 0.9, 5, 0.8, 1.0)


@material(1.2, 1.1, brilho=0.6, sujo=0.7)
def zinco():
    s = np.sin(U * 8 * 2 * np.pi)
    P = foto('rock_05_2k_jpg/rock_05_diff_2k.jpg')
    n = nuvem(U, V, 5, 141, 6, 2)
    ferrugem = passo(0.52, 0.66, n + (grao(P, 5) - 1) * 0.12)
    L = (0.92 + 0.13 * s) * (1 - 0.42 * ferrugem) * (0.7 + 0.3 * grao(P, 6))
    return L / L.mean(), ferrugem, np.array([[1.0, 1.0, 1.0], [1.55, 0.82, 0.46]]), s * 3 + altura(P @ Y, 1, 5) * 0.2


@material(2.4, 0.4, cimento=1.0, brilho=0.35)
def pintura():
    """Tinta de rua gasta pelo pneu: some primeiro onde o asfalto é mais alto."""
    P = emenda(sem_luz(chao('derelict_highway_noon', 1.9, -0.4, 2.4 * M / N, M, giro=0.3), 40))
    a = separa(P)[0]
    n = nuvem(U, V, 5, 162, 6)
    g = ruido(U, V, 120, 163) * 0.5 + ruido(U, V, 60, 164) * 0.5
    falta = passo(0.66, 0.73, n * 0.72 + g * 0.34) * 0.9
    fina = risco(U, V, 4, 165, 0.014) * passo(0.5, 0.6, nuvem(U, V, 3, 166))
    m = np.clip(falta + fina * 0.8, 0, 1)
    L = (0.93 + 0.14 * nuvem(U, V, 3, 167)) * (0.75 + 0.25 * np.clip(a, 0.5, 1.4))
    return L / L.mean() * (1 - m * 0.42), m, BRANCO, altura(a, 0.9, 5) * 0.6 - 0.7 * m


# ---------------------------------------------------------------- planta e pedra
@material(2.6, 1.3)
def folha():
    P = parede('lush_dirt_path', -38, 3.2, -0.55, 2.1, M)
    P = emenda(sem_luz(P, 40, 0.8), macio=3)
    L, t, c = separa(P, 0.9)
    return L, t, 1 + (c - 1) * 0.6, altura(L, 1.4, 6, 1, 0.9)


@material(46, 0.9)
def mata():
    """Mata fechada vista de cima e de longe: copas de vários tamanhos, clareira escura entre elas e folha de foto por cima."""
    e = (nuvem(U, V, 26, 3, 4) - 0.5) * 0.045
    g = (nuvem(U, V, 26, 13, 4) - 0.5) * 0.045
    H, tom = np.zeros((N, N)), np.zeros((N, N))
    for k, (p, alto) in enumerate(((8, 1.0), (13, 0.82), (21, 0.62), (34, 0.45))):
        d, _, i = celulas(U + e, V + g, p, 151 + k, 0.95)
        h = np.sqrt(np.maximum(0, 1 - (d / (0.5 + 0.16 * i)) ** 2)) * alto * (0.65 + 0.35 * i)
        novo = h > H
        H, tom = np.where(novo, h, H), np.where(novo, i, tom)
    a = separa(emenda(sem_luz(parede('lush_dirt_path', -38, 3.2, -0.55, 2.1, M), 40, 0.8), macio=3), 0.75)[0]
    a = np.tile(a.reshape(N // 2, 2, N // 2, 2).mean((1, 3)), (2, 2))
    luz = (np.roll(H, 4, 1) - np.roll(H, -4, 1)) * 0.5 + (np.roll(H, 4, 0) - np.roll(H, -4, 0)) * 0.7
    L = (0.3 + 0.95 * passo(0, 0.95, H)) * np.clip(1 - 1.1 * luz, 0.45, 1.7) * (0.3 + 0.7 * np.clip(a, 0.2, 2)) * (0.75 + 0.5 * tom)
    return L / L.mean(), np.clip(tom, 0, 1), np.array([[0.86, 1.0, 0.98], [1.22, 1.03, 0.72]]), H * 4 + altura(a, 1, 4) * 0.35


@material(8, 0.9)
def rocha():
    """Paredão de rocha deitada, foto de beira de estrada, do lado da sombra: sem sol gravado na pedra."""
    P = parede('chapmans_drive', 104, 9, 1.5, 8 * M / N, M)
    P = emenda(sem_luz(P, 60, 0.9), macio=4)
    L, t, c = separa(P, 1.0, 2.0)
    return L, t, 1 + (c - 1) * 0.8, altura(L, 1.2, 8, 0.8, 1.1)


@material(1.6, 1.0)
def palha():
    f = ruido(U, V, 150, 211, 6) * 0.55 + ruido(U, V, 240, 214, 9) * 0.45
    g = ruido(U, V, 46, 212, 3)
    l = (V * 3 + (nuvem(U, V, 24, 215, 2) - 0.5) * 0.16) % 1
    n = nuvem(U, V, 4, 213)
    L = (0.3 + f * 0.95 + g * 0.3) * (0.86 + 0.17 * passo(0, 0.5, l)) * (0.78 + n * 0.44)
    return L / L.mean(), np.clip(n * 0.7 + (f - 0.5) * 0.6, 0, 1), np.array([[0.86, 0.9, 0.98], [1.12, 1.08, 0.98]]), f * 4 + g * 2.4 + l * 0.7


@material(1.1, 1.3)
def casca():
    """Casca de árvore."""
    L, t, c = separa(sem_luz(foto('bark_brown_02_2k_jpg/bark_brown_02_diff_2k.jpg'), 60, 0.8), 1.1)
    return L, t, 1 + (c - 1) * 0.6, altura(L, 1.2, 6, 1, 1)


@material(1.05, 1.5, brilho=0.4)
def fruta():
    d, _, k = celulas(U, V, 9, 171, 0.55)
    r = np.minimum(1, d / 0.62)
    h = np.sqrt(1 - r * r)
    L = (0.34 + h * 0.75) * (0.8 + k * 0.4) + (1 - passo(0, 0.1, d)) * 0.12
    return L / L.mean(), np.clip(k, 0, 1), np.array([[0.9, 1.04, 0.95], [1.1, 0.96, 1.03]]), h * 7


@material(3, 0.15, brilho=0.3, sujo=0.45)
def liso():
    """Tinta, plástico e metal pintado: quase nada, só o uso."""
    n = nuvem(U, V, 5, 3, 6)
    a = grao(foto('rock_05_2k_jpg/rock_05_diff_2k.jpg'), 10)
    r = passo(0.965, 0.99, ruido(U, V, 7, 5, 220)) * passo(0.55, 0.7, nuvem(U, V, 4, 6))
    L = (0.93 + 0.12 * n) * (0.92 + 0.08 * a) * (1 - 0.12 * r)
    return L / L.mean(), n, np.array([[1.0, 1, 1], [1.02, 1, 0.97]]), altura(L, 1.2, 6, 0.4, 0.4)


@material(1, 0)
def vidro():
    o = np.ones((N, N))
    return o, o * 0, BRANCO, o * 0


# ---------------------------------------------------------------- sujeira de grande escala, por cima dos outros
@material(9, 0)
def sujoparede():
    """Escorrido de chuva e limo, para parede: a cor 1 do eixo é a do limo."""
    e = (nuvem(U, V, 5, 12, 3) - 0.5) * 0.05
    fio = ruido(U + e, V, 60, 301, 2) * 0.5 + ruido(U + e, V, 130, 302, 3) * 0.3 + ruido(U, V, 26, 303, 2) * 0.2
    forca = passo(0.4, 0.7, nuvem(U, V, 5, 304, 3, 2))
    escorre = passo(0.52, 0.8, fio) * forca
    n = nuvem(U, V, 4, 305, 6)
    a = np.clip(separa(emenda(sem_luz(chao('abandoned_waterworks', 0.2, 0.2, 4 * M / N, M), 80)))[0], 0.4, 1.6)
    limo = passo(0.56, 0.72, n) * (0.4 + 0.6 * passo(0.4, 0.62, nuvem(U, V, 22, 306, 3)))
    L = (1.1 - 0.24 * n) * (1 - 0.42 * escorre) * (0.72 + 0.28 * a) * (1 - 0.22 * limo)
    return L / L.mean(), np.clip(limo * 0.9 + escorre * 0.3, 0, 1), np.array([[1.0, 1.0, 1.0], [0.9, 0.98, 0.8]]), L * 0


@material(26, 0)
def sujochao():
    """Remendo, óleo e marca de pneu, para chão."""
    P = emenda(sem_luz(chao('derelict_underpass', 0, 0, 6 * M / N, M), 90, 0.7))
    a = np.clip(separa(P)[0], 0.55, 1.4)
    b = np.clip(separa(emenda(sem_luz(chao('old_depot', 1.2, 2.2, 5 * M / N, M), 90, 0.6)))[0], 0.5, 1.5)
    n = nuvem(U, V, 5, 402, 6)
    L = (0.45 + 0.55 * roda(a, 1)) * (0.6 + 0.4 * b) * (1.18 - 0.36 * n)
    return L / L.mean(), passo(0.35, 0.75, nuvem(U, V, 4, 403, 5)), np.array([[0.97, 1.0, 1.03], [1.06, 1.0, 0.9]]), L * 0


def grava(pasta, nome):
    g, op = MATERIAIS[nome]
    L, t, c, H = g()
    meia = lambda a: a.reshape(N // 2, 2, N // 2, 2).mean((1, 3))
    H = borra(H, 0.6)
    H = (H - H.mean()) / (np.abs(H - H.mean()).max() + 1e-9)
    # o relevo vai inteiro para 8 bits; a força de verdade volta pelo número da tabela
    im = np.zeros((N + N // 2, N), np.float32)
    im[:N] = np.clip(L, 0, 1.992) * 128
    im[N:, : N // 2] = np.clip(meia(t), 0, 1) * 255
    im[N:, N // 2 :] = meia(H) * 127 + 128
    f = os.path.join(pasta, f'chao-{nome}.webp')
    Image.fromarray((im + 0.5).clip(0, 255).astype(np.uint8)).convert('RGB').save(f, quality=op.get('q', 74), method=6)
    print(nome, os.path.getsize(f) // 1024, 'KB', 'cor', np.round(c, 2).tolist(), 'claro', round(float(np.percentile(L, 1)), 2), round(float(np.percentile(L, 99)), 2), flush=True)
    return dict(
        nome=nome,
        cor=[[round(float(x), 3) for x in p] for p in c],
        **{k: op[k] for k in ('metros', 'relevo')},
        **{k: op.get(k, 0) for k in ('cimento', 'brilho', 'sujo')},
    )


# a ordem é o número do material no vértice: só se acrescenta no fim
ORDEM = """liso reboco tijolo telha asfalto calcada concreto grama terra areia folha madeira pedrinha zinco vidro mata pintura
fruta paralelo muro rocha palha cru bloquete piso casca sujoparede sujochao""".split()


def leva(rascunho, jogo):
    """Copia as imagens para assets/cenario e escreve a tabela que o shader lê."""
    destino = os.path.join(jogo, 'assets', 'cenario')
    os.makedirs(destino, exist_ok=True)
    linhas = []
    for nome in ORDEM:
        f = f'chao-{nome}.webp'
        shutil.copyfile(os.path.join(rascunho, f), os.path.join(destino, f))
        m = json.load(open(os.path.join(rascunho, nome + '.json')))
        num = lambda x: f'{x:g}'
        cor = ', '.join('[' + ', '.join(num(x) for x in c) + ']' for c in m['cor'])
        resto = ', '.join(f'{k}: {num(m[k])}' for k in ('metros', 'relevo', 'cimento', 'brilho', 'sujo'))
        linhas.append(f"  {{ nome: '{nome}', cor: [{cor}], {resto} }},")
    with open(os.path.join(jogo, 'src', 'grafico', 'materiais.js'), 'w') as f:
        f.write(
            '// Gerado por ferramentas/cenario/materiais.py: não editar à mão. A posição na lista é o número do material no vértice.\n'
            '// cor: as duas pontas do eixo de cor · metros: tamanho do ladrilho · relevo: força do relevo · cimento: a ponta 1 é cimento, não tinta\n'
            '// brilho: quanto devolve de céu e de sol · sujo: quanto pega de escorrido e limo na parede\n'
            'export const MATERIAIS = [\n' + '\n'.join(linhas) + '\n];\n'
        )
    print(sum(os.path.getsize(os.path.join(destino, x)) for x in os.listdir(destino)) // 1024, 'KB em', destino)


if __name__ == '__main__':
    pasta = sys.argv[1]
    if '--leva' in sys.argv:
        leva(pasta, sys.argv[sys.argv.index('--leva') + 1])
        sys.exit()
    os.makedirs(pasta, exist_ok=True)
    for nome in sys.argv[2:] or MATERIAIS:
        json.dump(grava(pasta, nome), open(os.path.join(pasta, nome + '.json'), 'w'))
