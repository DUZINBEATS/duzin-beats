"""Nuvem de verdade: tira só as nuvens de um panorama de domínio público. A cor quem dá é a hora do jogo.

Uso: DADOS_HDRI=<panoramas> python ceu.py <saida.webp>

A imagem sai cinza, 1024 x 768: em cima quanto há de nuvem, embaixo quanto ela está clara. Na largura, a volta inteira;
na altura, do horizonte (embaixo) ao alto do céu (em cima), mais apertado lá no alto: altura = (ângulo / 90) ^ 0.7.
"""

import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

from panorama import le

L, A = 1024, 384
CEU = 'kloofendal_48d_partly_cloudy'


def nuvens():
    p = np.clip(np.nan_to_num(le(CEU), nan=1.0, posinf=60.0), 0, 60)
    h, w = p.shape[:2]
    y = (np.arange(A) + 0.5) / A  # de cima para baixo
    ang = (1 - y) ** (1 / 0.7) * 90
    yy, xx = np.meshgrid((90 - ang) / 180 * h, (np.arange(L) + 0.5) / L * w, indexing='ij')
    q = np.stack([nd.map_coordinates(nd.gaussian_filter(p[..., k], 1.4, mode='wrap'), [yy, xx], order=1, mode='grid-wrap') for k in range(3)], -1)
    claro = q.max(-1)
    q = np.minimum(q, np.percentile(claro, 99))
    # céu limpo é azul; nuvem é cinza. O limpo de cada região é o mais azul da vizinhança
    r = q[..., 0] / np.maximum(q[..., 2], 1e-4)
    volta = np.pad(r[::4, ::4], ((0, 0), (40, 40)), mode='wrap')  # a volta emenda nela mesma
    base = nd.gaussian_filter(nd.percentile_filter(volta, 12, size=(40, 70), mode='nearest'), 8, mode='nearest')[:, 40:-40]
    base = np.asarray(Image.fromarray(base.astype(np.float32)).resize((L, A), Image.BICUBIC))
    x = (r - base) / np.maximum(0.95 - base, 0.12)
    cobre = np.clip((x - 0.10) / 0.62, 0, 1)
    cobre = cobre * cobre * (3 - 2 * cobre)
    # clareza: dentro da nuvem, comparada com as vizinhas
    lum = q @ np.array([0.2126, 0.7152, 0.0722])
    peso = cobre + 1e-3
    media = nd.gaussian_filter(lum * peso, (30, 60), mode=('nearest', 'wrap')) / nd.gaussian_filter(peso, (30, 60), mode=('nearest', 'wrap'))
    clara = np.clip((lum / np.maximum(media, 1e-4) - 0.45) / 0.95, 0, 1) ** 0.85
    clara = nd.gaussian_filter(clara, 0.6, mode=('nearest', 'wrap'))
    chao = np.clip((1 - y) * A / 10, 0, 1)[:, None]  # a beirada do chão do panorama
    return cobre * chao, clara


if __name__ == '__main__':
    c, s = nuvens()
    im = np.concatenate([c, s])
    Image.fromarray((im * 255 + 0.5).astype(np.uint8)).save(sys.argv[1], quality=78, method=6)
    print(sys.argv[1], os.path.getsize(sys.argv[1]) // 1024, 'KB', 'cobre', round(float(c.mean()), 2))
