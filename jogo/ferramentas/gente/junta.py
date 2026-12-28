"""Junta corpo, roupa, rosto, cabelo e acessório num pacote só para o navegador.
Uso: junta.py <pasta das peças> <pasta dos rostos> <pasta de saída>   → gente.bin + folhas .webp"""

import os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, '..')]
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from tela import reduz
from acervo import grava, ordena, direcao
import cabeca

P, R, SAIDA = sys.argv[1:4]
PELE, PANO, SAPATO, COISA, ROSTO, OLHO, CASCA, FIO, METAL, VISOR, TELA, BOLA, BICHO = range(13)
CORPO = [b + q for b in ('bracos', 'maos', 'punhos', 'pernas', 'pes', 'tronco') for q in 'HM']
PANOS = 'camisetaH camisetaM poloH botaoH camisaH moletomH jaquetaH justaH regataH regataM ternoH macacaoH blusaM croppedM vestidoM jeansH jeansM alfaiateH bermudaH bermudaJeansH leggingM shortM saiaM saiaLongaM'.split()
SAPATOS = [b + q for b in ('tenis', 'mola', 'sapato') for q in 'HM']
CARTAS = 'cabeloLongoM cabeloRaboM cabeloCoqueM cabeloTrancaM cabeloChanelM cabeloSoltoH'.split()
COISAS = dict(
    boneH=COISA,
    boneTrasH=COISA,
    chapeuH=COISA,
    lupaH=METAL,
    correnteH=METAL,
    correntinhaH=METAL,
    relogioH=METAL,
    bolsaH=COISA,
    capaceteH=VISOR,
    mochilaH=COISA,
    bagH=COISA,
    aventalH=COISA,
    celularH=TELA,
    copoH=VISOR,
    bibliaM=COISA,
    cavacoH=COISA,
    chineloH=COISA,
    bolaH=BOLA,
    caixaH=COISA,
    caoH=BICHO,
)
INTEIRAS = (
    'cabeca camisetaH poloH jeansH bermudaJeansH moletomH bermudaH camisetaM'.split()
)  # folha 512² só para elas; o resto divide em quatro
ALVO1 = dict(
    correnteH=420,
    correntinhaH=300,
    relogioH=260,
    cabeloTrancaM=500,
    cabeloSoltoH=700,
    capaceteH=520,
    mochilaH=300,
    lupaH=160,
)
ALVO0 = dict(correnteH=2600, correntinhaH=1800, relogioH=1500, cabeloSoltoH=2400)
N = 512
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


BLUSAS = 'camisetaH poloH botaoH camisaH moletomH jaquetaH regataH ternoH'.split()


def barra(n, z):
    """Marca a barra da camisa (osso 0 duas vezes e peso 0): no shader ela sente a coxa e deita em cima da perna quando ele senta."""
    m = np.isin(z['B'], (0, 1, 10, 13)).all(1) & (z['V'][:, 1] < 0.985)
    B, w = z['B'].copy(), z['w'].copy()
    B[m] = 0
    w[m] = 0
    z['B'], z['w'] = B, w
    return z


def abre(n):
    z = dict(np.load(os.path.join(P, n + '.npz')))
    n_ = len(z['V'])
    z.setdefault('m', np.zeros(n_))
    z.setdefault('ao', np.ones(n_))
    return barra(n, z) if n in BLUSAS else z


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


def relevo_cabeca():
    r = np.load(os.path.join(R, 'relevo.npy')).astype(float)
    n = r[..., :2] / 127.5 - 1
    m = np.abs(n).max(2)
    from scipy.ndimage import binary_dilation

    ruim = binary_dilation(m > 0.55, iterations=3)
    n[ruim] = 0
    n = np.clip(n, -0.5, 0.5)
    r[..., :2] = (n + 1) * 127.5
    return np.clip(r + 0.5, 0, 255).astype(np.uint8)


def clareia(im):
    """Sombra assada: tira a mancha preta de onde o corpo encostou no pano."""
    from scipy.ndimage import gaussian_filter, median_filter

    b = im[..., 2].astype(float)
    m = np.maximum(gaussian_filter(np.maximum(b, 96), 9), 100)
    b = np.where(b < 88, m, b)
    im = im.copy()
    im[..., 2] = np.clip(gaussian_filter(b, 0.8), 84, 255)
    return im


def metade(im):
    return im.reshape(N // 2, 2, N // 2, 2, 4).astype(float).mean((1, 3)).round().astype(np.uint8)


for n in INTEIRAS:
    folhas.append(relevo_cabeca() if n == 'cabeca' else clareia(abre(n)['img']))
    lugar[n] = (len(folhas) - 1, 0, 0, 1.0)
quartos = [n for n in CORPO + PANOS + SAPATOS + ['boneH', 'chapeuH'] if n not in INTEIRAS]
lisa = np.zeros((N // 2, N // 2, 4), np.uint8)
lisa[..., :3] = 128
for i in range(0, len(quartos), 4):
    q = [
        (
            metade(clareia(abre(n)['img']) if n in PANOS or n[:-1] == 'pes' else abre(n)['img'])
            if 'img' in abre(n)
            else lisa
        )
        for n in quartos[i : i + 4]
    ]
    q += [lisa] * (4 - len(q))
    folhas.append(np.concatenate([np.concatenate(q[:2], 1), np.concatenate(q[2:], 1)], 0))
    for k, n in enumerate(quartos[i : i + 4]):
        lugar[n] = (len(folhas) - 1, (k % 2) * 0.5, (k // 2) * 0.5, 0.5)
lugar['boneTrasH'] = lugar['boneH']


def quatro(im):
    return np.concatenate([np.concatenate([im[..., 0], im[..., 1]], 1), np.concatenate([im[..., 2], im[..., 3]], 1)], 0)


def salva(nome, a, q):
    f = os.path.join(SAIDA, nome + '.webp')
    Image.fromarray(a).save(f, quality=q, method=6)
    return os.path.getsize(f)


# ---------------------------------------------------------------- malhas
vet, meta = {}, {}
HV = cabeca.corpoRef('H').V[:13380][cab['base']]
MV = cabeca.corpoRef('M').V[:13380][cab['base']]
couro = cKDTree(cab['V'])
couroM = cKDTree(MV)


def guarda(nome, lod, z, tipo, D=True, idc=None):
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
        d = np.abs(z['D']).max()
        i['d'] = float(d / 127) if d > 1e-4 and D else 0
    vet[k + 'p'] = np.round(np.clip((V - i['c']) / i['e'], -32767, 32767)).astype(np.int16)
    vet[k + 'n'] = direcao(z['N'][o])
    _, x, y, s = lugar.get(nome, (0, 0, 0, 1.0))
    vet[k + 'u'] = np.round(np.clip(z['uv'][o] * s + [x, y], 0, 1) * 65535).astype(np.uint16)
    t = np.broadcast_to(np.asarray(tipo), len(z['V']))[o]
    vet[k + 'o'] = np.stack([z['B'][o][:, 0], z['B'][o][:, 1], np.round(z['w'][o] * 255)], 1).astype(np.uint8)
    vet[k + 'e'] = np.stack(
        [np.round(np.clip(z['m'][o], 0, 1) * 255), np.round(np.clip(z['ao'][o], 0, 1) * 255), t], 1
    ).astype(np.uint8)
    if i['d']:
        vet[k + 'd'] = np.round(np.clip(z['D'][o] / i['d'], -127, 127)).astype(np.int8)
    if idc is not None:
        vet[k + 'k'] = (idc[o] + 1).astype(np.uint16).reshape(-1, 1)
    if 'uvP' in z:
        vet[k + 'P'] = np.round(np.clip(z['uvP'][o] * 0.5 + 0.25, 0, 1) * 65535).astype(np.uint16)
    vet[k + 'i'] = I.astype(np.uint16).reshape(-1, 1)


for n in CORPO + PANOS + SAPATOS:
    z = abre(n)
    if n == 'botaoH':
        z = limpa(z, z['V'][z['I']][:, :, 1].min(1) > 0.8)
    if n == 'macacaoH':
        z['V'] = z['V'] + z['N'] * (0.006 * np.clip((z['V'][:, 1] - 1.0) / 0.05, 0, 1))[:, None]
    if n == 'justaH':
        z['V'] = z['V'] - z['N'] * 0.004
    if n in ('blusaM', 'camisaH', 'botaoH'):
        z['V'] = (
            z['V']
            + z['N'] * (0.007 * np.clip((1.16 - z['V'][:, 1]) / 0.08, 0, 1) * (np.abs(z['V'][:, 0]) < 0.2))[:, None]
        )  # a barra cai por cima da calça
    if n in ('troncoH', 'troncoM'):
        z['V'] = (
            z['V'] - z['N'] * (0.004 + 0.012 * np.clip((1.06 - z['V'][:, 1]) / 0.05, 0, 1))[:, None]
        )  # o corpo fica um dedo para dentro da roupa
    t = PELE if n in CORPO else PANO if n in PANOS else SAPATO
    guarda(n, 0, z, t)
    guarda(n, 1, menos(z, max(60, len(z['I']) * (0.30 if n in PANOS else 0.24))), t)
# colete: a regata, um dedo para fora
z = abre('regataH')
z['V'] = z['V'] + z['N'] * 0.013
lugar['coleteH'] = lugar['regataH']
guarda('coleteH', 0, z, PANO)
guarda('coleteH', 1, menos(z, 230), PANO)
ponte = int(np.argmin(np.linalg.norm(cab['V'] - [0, 1.668, 0.135], axis=1)))
for n, t in COISAS.items():
    z = abre(n)
    z['N'] = un(z['N'])
    idc = None
    if n == 'aventalH':  # o avental acompanha a barriga de quem veste
        cs = [abre(q) for q in ('botaoH', 'alfaiateH')]
        Vc = np.concatenate([q['V'] for q in cs])
        Dc = np.concatenate([q['D'] for q in cs])
        d, k = cKDTree(Vc).query(z['V'], k=4)
        z['D'] = Dc[k].mean(1) * 1.12
        z['V'] = z['V'] + z['N'] * 0.010
    if n in ALVO0:
        z = menos(z, ALVO0[n], 0.05)
    for lod in (0, 1):
        q = z if lod == 0 else menos(z, ALVO1.get(n, max(40, len(z['I']) * 0.3)))
        if n in ('boneH', 'boneTrasH', 'chapeuH'):
            idc = couro.query(q['V'])[1]
        elif n == 'lupaH':
            idc = np.full(len(q['V']), ponte)
        tt = t
        if t == METAL and n == 'lupaH':
            tt = np.where(q['m'] > 0.5, VISOR, COISA)
        if t == VISOR:
            tt = np.where(q['m'] > 0.75, VISOR, COISA) if n == 'capaceteH' else np.full(len(q['V']), VISOR)
        if t == TELA:
            tt = np.where(q['m'] > 0.9, TELA, COISA)
        guarda(n, lod, q, tt, idc=idc)
for i, n in enumerate(CARTAS):
    z = abre(n)
    z['V'] = z['V'].copy()
    if n in ALVO0:
        z = menos(z, ALVO0[n], 0.06)
    if n[-1] == 'M':
        k = couroM.query(z['V'])[1]
        z['V'] = z['V'] - (MV[k] - HV[k])
    for lod in (0, 1):
        q = z if lod == 0 else menos(z, ALVO1.get(n, len(z['I']) * 0.45))
        guarda(n, lod, q, FIO, idc=couro.query(q['V'])[1])
    meta[n]['camada'] = i
for lod, n in enumerate(('cascaH', 'cascaLongeH')):
    z = abre(n)
    guarda('casca', lod, z, CASCA, idc=z['idc'])

# cabeça + olhos: o olho é uma calota; a íris é desenhada no shader
olho = cab['olho']


def calota(voltas, aneis, ate=1.32):
    V, I = [[0, 0, 1.0]], []
    for a in range(1, aneis + 1):
        t = ate * a / aneis
        f = np.arange(voltas) / voltas * 2 * np.pi
        V += np.stack([np.sin(t) * np.sin(f), np.sin(t) * np.cos(f), np.full(voltas, np.cos(t))], 1).tolist()
    for i in range(voltas):
        j = (i + 1) % voltas
        I.append([0, 1 + j, 1 + i])
        I += [
            x
            for a in range(aneis - 1)
            for x in (
                [1 + a * voltas + i, 1 + a * voltas + j, 1 + (a + 1) * voltas + j],
                [1 + a * voltas + i, 1 + (a + 1) * voltas + j, 1 + (a + 1) * voltas + i],
            )
        ]
    V, I = np.array(V), np.array(I)
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    r = (f * V[I[:, 0]]).sum(1) < 0
    I[r] = I[r][:, ::-1]
    return V, I


def com_olhos(z, voltas, aneis, ids):
    V, I = calota(voltas, aneis)
    n = len(z['V'])
    z = dict(z)
    idc = [ids]
    e = []
    for s in (0, 1):
        c, r = olho[0][s][:3], olho[0][s][3]
        e.append((V * r + c, I + n + s * len(V)))
        idc.append(np.full(len(V), 1000 + s))
    m = 2 * len(V)
    z['V'] = np.concatenate([z['V'], *(x[0] for x in e)])
    z['I'] = np.concatenate([z['I'], *(x[1] for x in e)])
    z['N'] = np.concatenate([z['N'], V, V])
    z['uv'] = np.concatenate([z['uv'], np.zeros((m, 2))])
    z['B'] = np.concatenate([z['B'], np.full((m, 2), 3)])
    z['w'] = np.r_[z['w'], np.ones(m)]
    z['D'] = np.concatenate([z['D'], np.zeros((m, 3))])
    z['m'] = np.r_[z['m'], np.zeros(m)]
    z['ao'] = np.r_[z['ao'], np.ones(m)]
    return z, np.r_[np.full(n, ROSTO), np.full(m, OLHO)], np.concatenate(idc)


base = {k: cab[k] for k in ('V', 'N', 'uv', 'B', 'w', 'D', 'I')}
base['m'] = cab['dentro'] * 1.0
base['ao'] = np.ones(len(cab['V']))
z, t, k = com_olhos(base, 18, 5, np.arange(len(cab['V'])))
lugar['cabeca'] = lugar['cabeca']
guarda('cabeca', 0, z, t, idc=k)
q = dict(base)
q['idc'] = np.arange(len(cab['V']))
q = menos(q, 420)
z, t, k = com_olhos(q, 8, 1, q['idc'])
guarda('cabeca', 1, z, t, idc=k)

# tabela dos rostos: linha 2p = deslocamento de cada vértice (e raio do olho), 2p+1 = normal, 40 = piscar, 41 = boca
nv = len(cab['V'])
T = np.zeros((42, 1002, 4))
for p in range(20):
    T[2 * p, :nv, :3] = cab['var'][p]
    T[2 * p + 1, :nv, :3] = cab['varN'][p] - cab['N']
    for s in (0, 1):
        T[2 * p, 1000 + s] = olho[p + 1][s] - olho[0][s]
T[40, :nv, :3] = cab['pisca']
T[41, :nv, :3] = cab['boca']
esc = np.abs(T).max((1, 2))
esc[esc == 0] = 1
vet['rostos'] = np.round(T / esc[:, None, None] * 32000).astype(np.int16).transpose(1, 0, 2).reshape(1002, -1)


# silhueta única para quem está longe e para a sombra: zona 0 pele, 1 camisa, 2 calça, 3 pé, 4 cabelo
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
for q in 'HM':
    Vs, Is, Bs, ws, Zs, Ds, o = [], [], [], [], [], [], 0
    med = cab['var'][12:20].mean(0) if q == 'M' else 0
    for n, zona, alvo in (
        ('camisaH' if q == 'H' else 'blusaM', 1, 210),
        ('jeans' + q, 2, 150),
        ('cabeca', 0, 150),
        ('maos' + q, 0, 48),
        ('tenis' + q, 3, 70),
    ):
        z = dict(base) if n == 'cabeca' else abre(n)
        V = z['V'] + (med if n == 'cabeca' else 0)
        V, I, pr = solda(V, z['I'])
        I = reduz(V, I, alvo, erro=0.5)
        u, i = np.unique(I, return_inverse=True)
        V = V[u]
        pr = pr[u]
        I = i.reshape(-1, 3)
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
        Ds.append(z['D'][pr])
        o += len(V)
    V, I = np.concatenate(Vs), np.concatenate(Is)
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    nn = np.zeros_like(V)
    for c in range(3):
        np.add.at(nn, I[:, c], f)
    guarda(
        'longe' + q,
        0,
        dict(
            V=V,
            I=I,
            N=un(nn),
            uv=np.zeros((len(V), 2)),
            B=np.concatenate(Bs),
            w=np.concatenate(ws),
            D=np.concatenate(Ds),
            m=np.zeros(len(V)),
            ao=np.ones(len(V)),
        ),
        np.concatenate(Zs),
    )
    print('longe', q, len(V), len(I))

os.makedirs(SAIDA, exist_ok=True)
tam = 0
for i, f in enumerate(folhas):
    tam += salva(f'gente-r{i}', quatro(f), 80)
C = np.load(os.path.join(R, 'couros.npy'))
for i in range(3):
    tam += salva(f'gente-c{i}', quatro(C[..., i * 4 : i * 4 + 4]), 84)
nomes = [str(x) for x in cab['nomes']]
for s in range(5):
    a = np.zeros((1024, 2048, 3), np.uint8)
    for c, n in enumerate(nomes[s * 4 : s * 4 + 4]):
        im = np.asarray(Image.open(os.path.join(R, n + '.png')).convert('RGBA'))[::-1]
        a[:512, c * 512 : c * 512 + 512] = im[..., :3]
        a[512:, c * 512 : c * 512 + 512] = im[..., 3:4]
    tam += salva(f'gente-f{s}', a, 84)
for s in range(2):
    a = np.zeros((1024, 2048), np.uint8)
    for c, n in enumerate(CARTAS[s * 4 : s * 4 + 4]):
        im = abre(n)['img']
        a[:512, c * 512 : c * 512 + 512] = im[..., 2]
        a[512:, c * 512 : c * 512 + 512] = im[..., 3]
    tam += salva(f'gente-h{s}', a, 80)
b = grava(
    os.path.join(SAIDA, 'gente.bin'),
    vet,
    dict(
        pecas=meta,
        nomes=nomes,
        escRosto=esc.round(8).tolist(),
        cortes=list(cabeca.CORTES),
        relevos=len(folhas),
        cartas=len(CARTAS),
    ),
)
nt = {n: sum(len(vet[f'{n}.0.i']) // 3 for _ in (0,)) for n in meta}
print(
    'peças',
    len(meta),
    'folhas',
    len(folhas),
    'malhas',
    b // 1024,
    'KB',
    'imagens',
    tam // 1024,
    'KB',
    'vértices',
    sum(len(v) for k, v in vet.items() if k.endswith('.p')),
)
