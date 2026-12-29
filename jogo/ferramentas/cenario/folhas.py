"""A folha de plantas: recortes de modelos livres (ver docs/PESQUISA.md) arrumados numa imagem só.

Uso: DADOS_PLANTAS=<pasta com os .glb> python folhas.py <saida.webp>

A imagem sai com 1024 x 2048: em cima a cor (sem buraco: a cor da folha vaza para fora dela, senão a borda escurece de longe),
embaixo o recorte. Quem é quem está em CELULAS, em px, com y para baixo; src/mundo/obra/plantas.js usa a mesma tabela.
"""

import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

DADOS = os.environ.get('DADOS_PLANTAS', '')
N = 1024
Q = 2  # desenha no dobro e reduz no fim
CELULAS = {
    'fronda': (0, 0, 128, 1024),
    'banana': (128, 0, 128, 512),
    'samambaia': (128, 512, 128, 512),
    'ficus1': (256, 0, 256, 256),
    'ficus2': (512, 0, 256, 256),
    'manga1': (768, 0, 256, 256),
    'manga2': (256, 256, 256, 256),
    'fina1': (512, 256, 256, 256),
    'fina2': (768, 256, 256, 256),
    'flor': (256, 512, 256, 256),
    'moita': (512, 512, 256, 256),
    'costela': (768, 512, 256, 256),
    'capim1': (256, 768, 256, 256),
    'capim2': (512, 768, 256, 256),
    'casca': (768, 768, 64, 256),
    'coco': (832, 768, 64, 256),
    'espada': (896, 768, 64, 256),
    'palmito': (960, 768, 64, 256),
}
rnd = np.random.default_rng(7)


def imagem(modelo, k):
    """A k-ésima imagem de dentro de um .glb, em RGBA de 0 a 1."""
    d = open(os.path.join(DADOS, modelo + '.glb'), 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    g = json.loads(d[20 : 20 + n])
    v = g['bufferViews'][g['images'][k]['bufferView']]
    o = 20 + n + 8 + v.get('byteOffset', 0)
    im = Image.open(io.BytesIO(d[o : o + v['byteLength']])).convert('RGBA')
    im.thumbnail((1024, 1024), Image.LANCZOS)
    return np.asarray(im, np.float32) / 255


def vaza(a, limite=0.35):
    """Pinta o fundo com a cor da folha mais perto."""
    dentro = a[..., 3] > limite
    if dentro.all() or not dentro.any():
        return a
    i = nd.distance_transform_edt(~dentro, return_distances=False, return_indices=True)
    a = a.copy()
    a[..., :3] = a[..., :3][tuple(i)]
    return a


def pecas(a, minimo=900, alfa=0.4):
    """Separa os recortes soltos de uma folha."""
    q, n = nd.label(a[..., 3] > alfa)
    fora = []
    for k, (y, x) in enumerate(nd.find_objects(q)):
        m = q[y, x] == k + 1
        if m.sum() < minimo:
            continue
        p = a[y, x].copy()
        p[..., 3] *= nd.binary_dilation(m, iterations=2)
        fora.append(p)
    return fora


class Tela:
    """Uma célula em ponto maior, com a cor já multiplicada pelo recorte."""

    def __init__(self, nome):
        self.x, self.y, self.w, self.h = CELULAS[nome]
        self.c = np.zeros((self.h * Q, self.w * Q, 4), np.float32)

    def cola(self, a, x, y, comp, giro=0.0, tom=1.0, pivo=(0.5, 0.5), eixo=1, larg=None, vira=False):
        """a = recorte; x, y (px da célula) = onde cai o pivô; comp = tamanho do lado `eixo` (0 altura, 1 largura); giro em graus, anti-horário."""
        a = vaza(a)
        h, w = a.shape[:2]
        sx = sy = comp * Q / (w if eixo == 1 else h)
        if larg:
            (sx, sy) = (larg * Q / w, sy) if eixo == 0 else (sx, larg * Q / h)
        if vira:
            a = a[:, ::-1]
            pivo = (1 - pivo[0], pivo[1])
        if sx < 0.5 or sy < 0.5:  # reduz antes, senão pontilha
            nw, nh = max(2, round(w * sx)), max(2, round(h * sy))
            canais = [np.asarray(Image.fromarray(a[..., k]).resize((nw, nh), Image.LANCZOS)) for k in range(4)]
            a = np.stack(canais, -1).clip(0, 1)
            sx, sy, h, w = sx * w / nw, sy * h / nh, nh, nw
        g = np.radians(giro)
        co, se = np.cos(g), np.sin(g)
        H, W = self.c.shape[:2]
        py, px = np.mgrid[0:H, 0:W]
        dx, dy = px - x * Q, py - y * Q
        u = (dx * co - dy * se) / sx + pivo[0] * w
        v = (dx * se + dy * co) / sy + pivo[1] * h
        onde = [v, u]
        al = nd.map_coordinates(a[..., 3], onde, order=1, cval=0)
        if not al.any():
            return
        cor = np.stack([nd.map_coordinates(a[..., k], onde, order=1, mode='nearest') for k in range(3)], -1)
        al = np.clip((al - 0.25) / 0.5, 0, 1)[..., None]
        self.c[..., :3] = self.c[..., :3] * (1 - al) + cor * np.asarray(tom, np.float32) * al
        self.c[..., 3:] = self.c[..., 3:] * (1 - al) + al

    def pronta(self, margem=2):
        c = self.c
        if margem:
            c[: margem * Q] = c[-margem * Q :] = 0
            c[:, : margem * Q] = c[:, -margem * Q :] = 0
        p = c.reshape(self.h, Q, self.w, Q, 4).mean((1, 3))
        return p


FOLHA = {}


def celula(f):
    FOLHA[f.__name__] = f
    return f


@celula
def fronda():
    """Meia folha de coqueiro: a nervura na beirada esquerda, a ponta em cima."""
    t = Tela('fronda')
    a = imagem('palm1', 6)
    b = imagem('palm10', 3)
    ti = [p for p in pecas(a[:, 526:], 1500) if p.shape[1] > 200]
    ti += [p for p in pecas(b[:, 520:], 1500) if p.shape[1] > 200]
    n = 62
    for camada, tom in ((0, 0.5), (1, 0.92)):
        for i in range(n):
            f = (i + camada * 0.5) / n
            comp = 150 * (0.34 + 0.66 * np.sin(np.pi * min(1, f * 0.9 + 0.13)) ** 0.7) * (1 - 0.72 * max(0, f - 0.72) / 0.28)
            y = 1012 - f * 1000
            ang = 26 + 34 * f + rnd.uniform(-5, 5)
            comp = min(comp, 124 / np.cos(np.radians(ang)))
            p = ti[rnd.integers(len(ti))]
            k = tom * rnd.uniform(0.82, 1.12)
            t.cola(p, 1, y, comp, ang, (k * 0.98, k, k * 0.86), (0, 0.5), 1, larg=rnd.uniform(8.5, 11.5))
    H = t.c.shape[0]
    y = np.arange(H) / H
    larg = (2.6 + 2.2 * y) * Q
    x = np.arange(t.c.shape[1])
    for j in range(H):
        w = int(larg[j])
        luz = (0.72 + 0.28 * np.sin(np.pi * np.clip(x[:w] / max(1, w), 0, 1)))[:, None]
        t.c[j, :w, :3] = np.array([0.42, 0.44, 0.2]) * luz
        t.c[j, :w, 3] = 1
    p = t.pronta(0)
    p[:3] = 0
    p[:, -2:] = 0
    return p


@celula
def banana():
    t = Tela('banana')
    a = imagem('mato24', 0)[::-1]
    t.cola(a, 64, 256, 506, 0, (0.86, 0.9, 0.72), eixo=0, larg=124)
    return t.pronta()


@celula
def samambaia():
    t = Tela('samambaia')
    p = max(pecas(pecas(imagem('mato13', 0), 1500)[5][:, :112], 1500), key=lambda q: q[..., 3].sum())
    t.cola(p, 64, 256, 500, 0, (0.66, 0.74, 0.5), eixo=0, larg=122)
    return t.pronta()


def ramos(t, lista, n, raio, tam, tons, sementes=0, achata=1.0, abre=1.0):
    """Ramalhete: recortes espalhados do fundo (escuros) para a frente (claros)."""
    cx, cy = t.w / 2, t.h / 2
    for i in range(n):
        f = i / max(1, n - 1)
        g = i * 2.39996 + sementes
        d = raio * np.sqrt(1 - f * 0.86) * rnd.uniform(0.75, 1.05)
        x, y = cx + np.cos(g) * d * abre, cy + np.sin(g) * d * achata
        k = tons[0] + (tons[1] - tons[0]) * f ** 0.8
        k *= rnd.uniform(0.9, 1.1)
        q = rnd.uniform(0.94, 1.06)
        p, pivo, base = lista[i % len(lista)]
        if i >= n - 2:  # tapa o miolo
            x, y = cx + rnd.uniform(-9, 9), cy + rnd.uniform(-9, 9)
        giro = -np.degrees(g) + base + rnd.uniform(-22, 22)
        t.cola(p, x, y, tam * rnd.uniform(0.85, 1.12), giro, (k * q, k, k * (2 - q)), pivo, vira=bool(rnd.integers(2)) and base is None)


def ficus(nome, semente):
    t = Tela(nome)
    a = [(imagem('arv29', k), (0.5, 0.5), 0) for k in (8, 11)]
    ramos(t, a, 9, 66, 168, (0.42, 1.12), semente)
    return t.pronta()


@celula
def ficus1():
    return ficus('ficus1', 0.4)


@celula
def ficus2():
    return ficus('ficus2', 2.3)


def mangueira(nome, semente):
    t = Tela(nome)
    a = imagem('arv30', 3).copy()
    L = a[..., :3].max(-1)
    a[..., 3] = np.clip((L - 0.05) / 0.08, 0, 1)
    a[..., 3] = nd.binary_fill_holes(nd.binary_opening(a[..., 3] > 0.5, iterations=2))
    ramos(t, [(a, (0.3, 0.7), 40)], 11, 58, 134, (0.36, 0.98), semente)
    return t.pronta()


@celula
def manga1():
    return mangueira('manga1', 0.2)


@celula
def manga2():
    return mangueira('manga2', 1.7)


def fina(nome, semente):
    """Folha miúda e composta: sibipiruna, flamboiã, jacarandá."""
    t = Tela(nome)
    ps = pecas(imagem('mato13', 0), 1500)
    lista = [max(pecas(p[40:, 6:246], 1500), key=lambda q: q.shape[1])[:, ::-1] for p in (ps[7], ps[8])]  # deitada, o cabo à esquerda
    n = 74
    for i in range(n):
        f = i / n
        g = i * 2.39996 + semente
        d = 92 * np.sqrt(rnd.random()) * (1 - 0.35 * f)
        k = (0.36 + 0.66 * f**0.8) * rnd.uniform(0.88, 1.12)
        giro = -np.degrees(g) + rnd.uniform(-50, 50)
        t.cola(lista[i % 2], 128 + np.cos(g) * d, 128 + np.sin(g) * d, rnd.uniform(50, 72), giro, (k * 0.66, k * 0.78, k * 0.5), (0.4, 0.5), 1, larg=rnd.uniform(20, 27))
    return t.pronta()


@celula
def fina1():
    return fina('fina1', 0.9)


@celula
def fina2():
    return fina('fina2', 3.1)


@celula
def flor():
    """Buquê de ipê em cinza claro: a cor vem de quem planta."""
    t = Tela('flor')
    n = 64
    y, x = np.mgrid[-1 : 1 : n * 1j, -1 : 1 : n * 1j]
    g, d = np.arctan2(y, x), np.hypot(x, y)
    beira = 0.72 + 0.2 * np.abs(np.cos(g * 2.5)) + 0.05 * np.sin(g * 17)
    al = np.clip((beira - d) * 9, 0, 1)
    luz = 0.62 + 0.34 * np.clip(d / 0.7, 0, 1) - 0.12 * np.abs(np.sin(g * 2.5)) ** 6
    p = np.stack([luz, luz * 0.98, luz * 0.94, al], -1).astype(np.float32)
    p[..., :3] *= np.where(d < 0.16, 0.6, 1)[..., None]
    for i in range(17):
        f = i / 17
        gg = i * 2.39996
        dd = 80 * np.sqrt(1 - f * 0.94)
        cx, cy = 128 + np.cos(gg) * dd, 128 + np.sin(gg) * dd
        tom = 0.5 + 0.6 * f**0.7
        for j in range(26):
            h = j * 2.39996
            r = 31 * np.sqrt(1 - j / 26)
            k = tom * (0.66 + 0.42 * j / 26) * rnd.uniform(0.9, 1.08) * (1 - 0.0022 * r * np.sin(h))
            t.cola(p, cx + np.cos(h) * r, cy + np.sin(h) * r, rnd.uniform(15, 20), rnd.uniform(0, 360), k)
    return t.pronta()


@celula
def moita():
    """Folha larga e serrilhada: hibisco, coroa-de-cristo, cerca viva."""
    t = Tela('moita')
    fs = [(imagem('mato44', k), (0.5, 0.04), 90) for k in (0, 0, 6, 0)]
    cx, cy = 128, 128
    n = 96
    for i in range(n):
        f = i / n
        g = i * 2.39996 + 0.7
        d = 96 * np.sqrt(rnd.random()) * (1 - 0.3 * f)
        k = (0.34 + 0.7 * f**0.75) * rnd.uniform(0.86, 1.14)
        p, pivo, base = fs[i % 4]
        t.cola(p, cx + np.cos(g) * d, cy + np.sin(g) * d, rnd.uniform(26, 36), -np.degrees(g) + base + rnd.uniform(-70, 70), (k * 0.94, k * 0.94, k * 0.9), (0.5, 0.4))
    return t.pronta()


@celula
def costela():
    """Costela-de-adão e folhagem de vaso."""
    t = Tela('costela')
    a = imagem('mato10', 0)
    ps = sorted(pecas(a, 20000), key=lambda p: -p[..., 3].sum())
    ps = [p for p in ps if p[..., :3][p[..., 3] > 0.5].mean() < 0.42][:2]
    for i, (g, d, c, k) in enumerate([(200, 62, 104, 0.6), (-20, 64, 104, 0.64), (100, 46, 100, 0.72), (150, 50, 98, 0.86), (30, 52, 98, 0.92), (262, 30, 104, 0.8), (88, 6, 112, 1.12)]):
        r = np.radians(g)
        t.cola(ps[i % len(ps)], 128 + np.cos(r) * d * 0.55, 150 - np.sin(r) * d * 0.8, c, g - 90, k, (0.5, 0.94), 0)
    return t.pronta()


@celula
def capim1():
    """Touceira baixa: nasce na beirada de baixo."""
    t = Tela('capim1')
    a = imagem('mato11', 0)[::-1]
    ps = [p for p in pecas(a, 1500, 0.3)]
    baixas = sorted(ps, key=lambda p: -(p[..., 1] * p[..., 3]).sum() / p.shape[0])[:4]
    for i, (x, c, k) in enumerate([(70, 190, 0.62), (190, 190, 0.6), (128, 236, 0.74), (92, 210, 0.95), (166, 210, 0.98)]):
        t.cola(baixas[i % len(baixas)], x, 252, c, rnd.uniform(-6, 6), (k * 0.96, k, k * 0.8), (0.5, 1.0), 1, vira=bool(i % 2))
    return t.pronta()


@celula
def capim2():
    """Capim alto com pendão."""
    t = Tela('capim2')
    a = imagem('mato11', 0)[::-1]
    ps = [p for p in pecas(a, 900, 0.3)]
    altas = sorted(ps, key=lambda p: -p.shape[0])[:4]
    baixas = sorted(ps, key=lambda p: -(p[..., 1] * p[..., 3]).sum() / p.shape[0])[:3]
    for i, (x, c, k) in enumerate([(80, 236, 0.8), (178, 238, 0.84), (128, 246, 0.96), (104, 220, 1.0), (156, 226, 1.0)]):
        t.cola(altas[i % len(altas)], x, 252, c, rnd.uniform(-7, 7), k, (0.5, 1.0), 0, vira=bool(i % 2))
    for i, (x, c, k) in enumerate([(98, 150, 0.8), (160, 150, 0.86)]):
        t.cola(baixas[i], x, 253, c, 0, (k * 0.96, k, k * 0.8), (0.5, 1.0), 1)
    return t.pronta()


def tronco(nome, modelo, k, corte, tom):
    x, y, w, h = CELULAS[nome]
    a = imagem(modelo, k)[corte]
    im = Image.fromarray((a[..., :3] * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
    p = np.ones((h, w, 4), np.float32)
    p[..., :3] = np.asarray(im, np.float32) / 255 * np.asarray(tom, np.float32)
    b = p[:, ::-1]  # emenda dos lados: espelha a beirada
    f = np.clip(np.abs(np.arange(w) - (w - 1) / 2) / ((w - 1) / 2) * 6 - 5, 0, 1)[None, :, None] * 0.5
    return p * (1 - f) + b * f


@celula
def casca():
    return tronco('casca', 'arv29', 6, np.s_[:, :], (0.92, 0.86, 0.78))


@celula
def coco():
    return tronco('coco', 'palm1', 0, np.s_[:, 128:640], (0.72, 0.72, 0.72))


@celula
def palmito():
    return tronco('palmito', 'palm1', 8, np.s_[:, 100:612], (0.86, 0.86, 0.86))


@celula
def espada():
    """Espada-de-são-jorge: verde rajado com beirada amarela. Desenhada aqui."""
    x, y, w, h = CELULAS['espada']
    W, H = w * Q, h * Q
    v, u = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]
    meia = 0.34 * np.sin(np.pi * np.clip(1 - v, 0, 1) ** 0.62 * 0.9) ** 0.55 * np.clip(v * 7, 0, 1) ** 0.8 + 0.02
    torce = 0.5 + 0.05 * np.sin(v * 5)
    d = np.abs(u - torce) / meia
    al = np.clip((1 - d) * meia * W * 0.7, 0, 1)
    onda = np.sin(v * 95 + 3 * np.sin(u * 14) + 2 * np.sin(v * 23)) * 0.5 + 0.5
    faixa = np.clip(onda * 1.6 - 0.3, 0, 1)[..., None]
    c = np.array([0.13, 0.24, 0.12]) * (1 - faixa) + np.array([0.36, 0.46, 0.28]) * faixa
    beira = np.clip((d - 0.74) * 9, 0, 1)[..., None]
    c = c * (1 - beira) + np.array([0.72, 0.68, 0.3]) * beira
    c = c * (0.7 + 0.4 * np.clip(1.2 - v, 0, 1))[..., None] * (0.86 + 0.22 * (u > torce))[..., None]
    p = np.concatenate([c * al[..., None], al[..., None]], -1).astype(np.float32)
    return p.reshape(h, Q, w, Q, 4).mean((1, 3))


def monta(saida):
    cor = np.zeros((N, N, 3), np.float32)
    alfa = np.zeros((N, N), np.float32)
    for nome, (x, y, w, h) in CELULAS.items():
        p = FOLHA[nome]()
        a = p[..., 3]
        c = p[..., :3] / np.maximum(a, 1e-3)[..., None]
        if nome not in ('casca', 'coco', 'palmito'):
            q = vaza(np.concatenate([c, a[..., None]], -1), 0.5)[..., :3]
            media = (c * a[..., None]).sum((0, 1)) / a.sum()
            longe = np.clip(nd.distance_transform_edt(a <= 0.5) / 14, 0, 1)[..., None]
            c = q * (1 - longe) + media * longe
        cor[y : y + h, x : x + w] = c
        alfa[y : y + h, x : x + w] = a
        print(nome, f'cheio {a.mean():.2f}', 'cor', np.round((c * a[..., None]).sum((0, 1)) / a.sum(), 2))
    im = np.zeros((N * 2, N, 3), np.uint8)
    im[:N] = (cor.clip(0, 1) * 255 + 0.5).astype(np.uint8)
    im[N:] = (alfa.clip(0, 1) * 255 + 0.5).astype(np.uint8)[..., None]
    Image.fromarray(im).save(saida, quality=84, method=6)
    print(saida, os.path.getsize(saida) // 1024, 'KB')


if __name__ == '__main__':
    monta(sys.argv[1])
