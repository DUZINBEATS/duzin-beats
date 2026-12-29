"""Junta o corpo, as roupas e os acessórios do Ícaro num pacote só. Ele não usa as peças da gente de estúdio (estudio_pacote.py): tem as dele.
Uso: junta.py <pasta das peças> <pasta dos rostos> <pasta de saída>   → roupas.bin + roupas-r*.webp"""

import os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, '..')]
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from tela import reduz
from acervo import grava, ordena, direcao

P, R, SAIDA = sys.argv[1:4]
PELE, PANO, SAPATO, COISA, _, _, _, _, METAL, VISOR, TELA = range(11)
CORPO = 'bracos maos punhos pernas pes tronco'.split()
PANOS = (
    'camiseta polo botao camisa jaqueta regata terno jeans alfaiate bermuda bermudaJeans canguru capuz capuzCaido'.split()
)
SAPATOS = 'tenis mola sapato'.split()
COISAS = dict(
    bone=COISA,
    boneTras=COISA,
    lupa=METAL,
    corrente=METAL,
    correntinha=METAL,
    relogio=METAL,
    bolsa=COISA,
    celular=TELA,
    copo=VISOR,
    chinelo=COISA,
)
INTEIRAS = 'camiseta polo jeans bermudaJeans bermuda'.split()  # folha 512² só para elas; o resto divide em quatro
ALVO1 = dict(corrente=420, correntinha=300, relogio=260, lupa=160)
ALVO0 = dict(corrente=2600, correntinha=1800, relogio=1500)
BLUSAS = 'camiseta polo botao camisa canguru jaqueta regata terno'.split()
N = 512
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def barra(z):
    """Marca a barra da camisa (osso 0 duas vezes e peso 0): no shader ela sente a coxa e deita em cima da perna quando ele senta."""
    m = np.isin(z['B'], (0, 1, 10, 13)).all(1) & (z['V'][:, 1] < 0.985)
    B, w = z['B'].copy(), z['w'].copy()
    B[m] = 0
    w[m] = 0
    z['B'], z['w'] = B, w
    return z


def abre(n):
    z = dict(np.load(os.path.join(P, n + 'H.npz')))
    n_ = len(z['V'])
    z.setdefault('m', np.zeros(n_))
    z.setdefault('ao', np.ones(n_))
    return barra(z) if n in BLUSAS else z


def limpa(z, ok):
    I = z['I'][ok]
    u, i = np.unique(I, return_inverse=True)
    for k in ('V', 'N', 'uv', 'B', 'w', 'D', 'm', 'ao', 'idc', 'uvP'):
        if k in z:
            z[k] = z[k][u]
    z['I'] = i.reshape(-1, 3)
    return z


def menos(z, alvo, erro=0.25):
    if len(z['I']) <= alvo:
        return {k: v for k, v in z.items()}
    at = np.concatenate([z['N'] * 0.03, z['uv'] * 0.25, z['m'][:, None] * 0.2], 1)
    I = reduz(z['V'], z['I'], int(alvo), attr=at, peso=np.ones(at.shape[1]), erro=erro)
    q = {k: v for k, v in z.items()}
    q['I'] = I
    return limpa(q, slice(None))


# ---------------------------------------------------------------- folhas de relevo
cab = dict(np.load(os.path.join(P, 'cabeca.npz')))
folhas, lugar = [], {}


def clareia(im):
    """Sombra assada: tira a mancha preta de onde o corpo encostou no pano."""
    from scipy.ndimage import gaussian_filter

    b = im[..., 2].astype(float)
    m = np.maximum(gaussian_filter(np.maximum(b, 96), 9), 100)
    b = np.where(b < 88, m, b)
    im = im.copy()
    im[..., 2] = np.clip(gaussian_filter(b, 0.8), 84, 255)
    return im


def metade(im):
    return im.reshape(N // 2, 2, N // 2, 2, 4).astype(float).mean((1, 3)).round().astype(np.uint8)


for n in INTEIRAS:
    folhas.append(clareia(abre(n)['img']))
    lugar[n] = (len(folhas) - 1, 0, 0, 1.0)
quartos = [n for n in CORPO + PANOS + SAPATOS + ['bone'] if n not in INTEIRAS]
lisa = np.zeros((N // 2, N // 2, 4), np.uint8)
lisa[..., :3] = 128
for i in range(0, len(quartos), 4):
    q = [
        (
            metade(clareia(abre(n)['img']) if n in PANOS or n == 'pes' else abre(n)['img'])
            if 'img' in abre(n)
            else lisa
        )
        for n in quartos[i : i + 4]
    ]
    q += [lisa] * (4 - len(q))
    folhas.append(np.concatenate([np.concatenate(q[:2], 1), np.concatenate(q[2:], 1)], 0))
    for k, n in enumerate(quartos[i : i + 4]):
        lugar[n] = (len(folhas) - 1, (k % 2) * 0.5, (k // 2) * 0.5, 0.5)
lugar['boneTras'] = lugar['bone']


def quatro(im):
    return np.concatenate([np.concatenate([im[..., 0], im[..., 1]], 1), np.concatenate([im[..., 2], im[..., 3]], 1)], 0)


def salva(nome, a, q):
    f = os.path.join(SAIDA, nome + '.webp')
    Image.fromarray(a).save(f, quality=q, method=6)
    return os.path.getsize(f)


# ---------------------------------------------------------------- malhas
vet, meta = {}, {}
couro = cKDTree(cab['V'])


def guarda(nome, lod, z, tipo):
    o, I = ordena(z['V'], z['I'])
    V = z['V'][o]
    k = f'{nome}.{lod}.'
    i = meta.setdefault(nome, dict(lods=0))
    i['lods'] = max(i['lods'], lod + 1)
    if 'c' not in i:
        lo, hi = z['V'].min(0), z['V'].max(0)
        i['c'] = ((lo + hi) / 2).round(5).tolist()
        i['e'] = float((hi - lo).max() / 2 / 32000)
        i['camada'] = lugar.get(nome, (-1, 0, 0, 1))[0]
    vet[k + 'p'] = np.round(np.clip((V - i['c']) / i['e'], -32767, 32767)).astype(np.int16)
    vet[k + 'n'] = direcao(z['N'][o])
    _, x, y, s = lugar.get(nome, (0, 0, 0, 1.0))
    vet[k + 'u'] = np.round(np.clip(z['uv'][o] * s + [x, y], 0, 1) * 65535).astype(np.uint16)
    t = np.broadcast_to(np.asarray(tipo), len(z['V']))[o]
    vet[k + 'o'] = np.stack([z['B'][o][:, 0], z['B'][o][:, 1], np.round(z['w'][o] * 255)], 1).astype(np.uint8)
    vet[k + 'e'] = np.stack(
        [np.round(np.clip(z['m'][o], 0, 1) * 255), np.round(np.clip(z['ao'][o], 0, 1) * 255), t], 1
    ).astype(np.uint8)
    if 'uvP' in z:
        vet[k + 'P'] = np.round(np.clip(z['uvP'][o] * 0.5 + 0.25, 0, 1) * 65535).astype(np.uint16)
    vet[k + 'i'] = I.astype(np.uint16).reshape(-1, 1)


for n in CORPO + PANOS + SAPATOS:
    z = abre(n)
    if n == 'botao':
        z = limpa(z, z['V'][z['I']][:, :, 1].min(1) > 0.8)
    if n in ('camisa', 'botao'):
        z['V'] = (
            z['V']
            + z['N'] * (0.007 * np.clip((1.16 - z['V'][:, 1]) / 0.08, 0, 1) * (np.abs(z['V'][:, 0]) < 0.2))[:, None]
        )  # a barra cai por cima da calça
    if n == 'tronco':
        z['V'] = (
            z['V'] - z['N'] * (0.004 + 0.012 * np.clip((1.06 - z['V'][:, 1]) / 0.05, 0, 1))[:, None]
        )  # o corpo fica um dedo para dentro da roupa
    t = PELE if n in CORPO else PANO if n in PANOS else SAPATO
    guarda(n, 0, z, t)
    guarda(n, 1, menos(z, max(60, len(z['I']) * (0.30 if n in PANOS else 0.24))), t)
for n, t in COISAS.items():
    z = abre(n)
    z['N'] = un(z['N'])
    if n in ALVO0:
        z = menos(z, ALVO0[n], 0.05)
    for lod in (0, 1):
        q = z if lod == 0 else menos(z, ALVO1.get(n, max(40, len(z['I']) * 0.3)))
        # boné e lupa foram feitos na cabeça de referência: vão para a cabeça dele
        if n in ('bone', 'boneTras'):
            q = {**q, 'V': q['V'] + cab['var'][0][couro.query(q['V'])[1]]}
        elif n == 'lupa':
            ponte = int(np.argmin(np.linalg.norm(cab['V'] - [0, 1.668, 0.135], axis=1)))
            q = {**q, 'V': q['V'] + cab['var'][0][ponte]}
        tt = t
        if n == 'lupa':
            tt = np.where(q['m'] > 0.5, VISOR, COISA)
        if t == TELA:
            tt = np.where(q['m'] > 0.9, TELA, COISA)
        guarda(n, lod, q, tt)


# silhueta única para quando ele está longe e para a sombra: zona 0 pele, 1 camisa, 2 calça, 3 pé, 4 cabelo
def solda(V, I):
    k, i = np.unique(np.round(V / 0.003).astype(int), axis=0, return_inverse=True)
    i = i.reshape(-1)
    c = np.zeros((len(k), 3))
    np.add.at(c, i, V)
    c /= np.bincount(i)[:, None]
    pr = np.zeros(len(k), int)
    pr[i] = np.arange(len(V))
    I = i[I]
    return c, I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])], pr


cheio = np.load(os.path.join(R, 'couros.npy'))[..., 9] / 255.0
Vs, Is, Bs, ws, Zs, o = [], [], [], [], [], 0
for n, zona, alvo in (('camisa', 1, 210), ('jeans', 2, 150), ('cabeca', 0, 150), ('maos', 0, 48), ('tenis', 3, 70)):
    z = {k: cab[k] for k in ('V', 'uv', 'B', 'w', 'I')} if n == 'cabeca' else abre(n)
    V, I, pr = solda(z['V'], z['I'])
    I = reduz(V, I, alvo, erro=0.5)
    u, i = np.unique(I, return_inverse=True)
    V, pr, I = V[u], pr[u], i.reshape(-1, 3)
    zz = np.full(len(V), zona)
    if n == 'cabeca':
        uv = z['uv'][pr]
        h = cheio[np.clip((uv[:, 1] * N).astype(int), 0, N - 1), np.clip((uv[:, 0] * N).astype(int), 0, N - 1)]
        zz = np.where((h > 0.35) & (V[:, 1] > 1.6), 4, 0)
    Vs.append(V)
    Is.append(I + o)
    Bs.append(z['B'][pr])
    ws.append(z['w'][pr])
    Zs.append(zz)
    o += len(V)
V, I = np.concatenate(Vs), np.concatenate(Is)
f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
nn = np.zeros_like(V)
for c in range(3):
    np.add.at(nn, I[:, c], f)
n = len(V)
z = dict(V=V, I=I, N=un(nn), uv=np.zeros((n, 2)), B=np.concatenate(Bs), w=np.concatenate(ws), m=np.zeros(n), ao=np.ones(n))
guarda('longe', 0, z, np.concatenate(Zs))

os.makedirs(SAIDA, exist_ok=True)
tam = sum(salva(f'roupas-r{i}', quatro(f), 80) for i, f in enumerate(folhas))
b = grava(os.path.join(SAIDA, 'roupas.bin'), vet, dict(pecas=meta, relevos=len(folhas)))
print(len(meta), 'peças,', len(folhas), 'folhas; malhas', b // 1024, 'KB, imagens', tam // 1024, 'KB')
