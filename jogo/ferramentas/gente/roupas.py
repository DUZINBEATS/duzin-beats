"""Guarda-roupa: corta, alarga e deixa cair cada peça. Uso: roupas.py <peça> <pasta>  (cada peça é um processo)."""

import os, sys
from pano import *

BR = (0.5, 0.14, 0.36)  # mistura de quem mora na vila
CORPO = {
    'H': dict(sexo='male', idade=0.48, musculo=0.56, peso=0.45, altura=0.55, proporcao=0.75, etnia=BR),
    'M': dict(sexo='female', idade=0.48, musculo=0.5, peso=0.47, altura=0.5, proporcao=0.75, etnia=BR),
}
GORDO = {
    'H': dict(musculo=0.45, peso=0.86, extras={'stomach/stomach-pregnant-incr': 0.42}),
    'M': dict(musculo=0.42, peso=0.9, extras={'stomach/stomach-pregnant-incr': 0.16}),
}
_m = {}


def molde(q, gordo=False, dedos=0.3):
    k = (q, gordo, dedos)
    if k not in _m:
        _m[k] = Molde(dedos=dedos, **{**CORPO[q], **(GORDO[q] if gordo else {})})
    return _m[k]


FONTE = {  # nome: (corpo, arquivo do MakeHuman, qual parte de cima para baixo)
    'camisetaH': ('H', 'outfit_male_casualsuit04', 0),
    'camisaH': ('H', 'outfit_male_casualsuit03', 0),
    'moletomH': ('H', 'outfit_male_casualsuit02', 0),
    'ternoH': ('H', 'outfit_male_elegantsuit01', 0),
    'jaquetaH': ('H', 'outfit_male_casualsuit05', (1.0, 9)),
    'justaH': ('H', 'outfit_male_casualsuit04', 0),
    'jeansH': ('H', 'outfit_male_casualsuit04', 1),
    'alfaiateH': ('H', 'outfit_male_elegantsuit01', 1),
    'macacaoH': ('H', 'outfit_male_worksuit01', 1),
    'camisetaM': ('M', 'outfit_female_casualsuit01', 0),
    'jeansM': ('M', 'outfit_female_casualsuit01', 1),
    'shortM': ('M', 'outfit_female_casualsuit02', 2),
    'croppedM': ('M', 'outfit_female_sportsuit01', 0),
    'leggingM': ('M', 'outfit_female_sportsuit01', 1),
    'blusaM': ('M', 'outfit_female_elegantsuit01', 0),
    'saiaM': ('M', 'outfit_female_elegantsuit01', 1),
    'vestidoM': ('M', 'outfit_toigo_halter_dress_midi', 0),
}


def tira(nome):
    """Peça crua, com D = quanto cada vértice anda quando a pessoa é gorda."""
    q, arq, qual = FONTE[nome]
    a, b = molde(q).roupa(arq), molde(q, True).roupa(arq)
    f = a['F'].reshape(-1, 4)
    c = partes(f, len(a['V']))
    cs = [i for i in np.unique(c) if (c == i).sum() > 240]
    cs.sort(key=lambda i: -a['V'][c == i][:, 1].mean())
    p = Peca(a['V'], f, a['FT'].reshape(-1, 4), a['uv'], a['W'])
    p.D = b['V'] - a['V']
    quais = (
        [i for i in np.unique(c) if qual[0] < a['V'][c == i][:, 1].mean() < qual[1]]
        if isinstance(qual, tuple)
        else [cs[qual]]
    )
    return p.fica(np.isin(c[f[:, 0]], quais))


braco = lambda p: p.W[:, [4, 5, 7, 8]].sum(1)
S_, C_ = np.sin(ABRE), np.cos(ABRE)


def noBraco(V, q='H'):
    """Distância ao longo do braço, a partir do ombro."""
    ox = SK['ombroX']['male' if q == 'H' else 'female']
    return (np.abs(V[:, 0]) - ox) * S_ + (SK['ombroY'] - V[:, 1]) * C_


def corpoDe(q):
    F, _, _ = pele()
    return molde(q).V[:13380], F


def junto(*ms):
    V, F, o = [], [], 0
    for v, f in ms:
        V.append(v)
        F.append(f + o)
        o += len(v)
    return np.concatenate(V), np.concatenate(F)


def larga(p, q, folga, desce, manga, roda=0.05, gola=1.44):
    """Afasta do corpo, desce a barra e abre a manga."""
    b = braco(p)
    N = p.normais()
    y = p.V[:, 1].copy()
    g = np.clip((y - gola) / 0.05, 0, 1)
    p.V += N * (folga * (1 - g))[:, None]
    k = np.clip((1.25 - y) / 0.3, 0, 1) * (b < 0.3)
    p.V[:, 1] -= desce * k
    p.V[:, 0] *= 1 + roda * k
    p.V[:, 2] = (p.V[:, 2] + 0.01) * (1 + roda * k) - 0.01
    s = noBraco(p.V, q)
    d = np.stack([np.sign(p.V[:, 0]) * S_, -C_ * np.ones(len(y)), 0 * y], 1)
    p.V += d * (manga * np.clip(b * 1.2 - 0.2, 0, 1) * np.clip(s / 0.12, 0, 1))[:, None]
    return p


def ajeita_manga(p, q='H', solta=(0.005, 0.008, 0.018), forca=0.8):
    """Ombro colado no corpo e manga reta que abre devagar até a barra (sem isso parece ombreira)."""
    from scipy.spatial import cKDTree
    from scipy.sparse import coo_matrix, diags

    bv, bf = corpoDe(q)
    Q = bv[bf[(bv[bf][:, :, 1].min(1) > 1.0) & (bv[bf][:, :, 1].max(1) < 1.56)]]
    n = np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    a, b_ = [x.ravel() for x in np.meshgrid(np.linspace(0.1, 0.9, 5), np.linspace(0.1, 0.9, 5))]
    P = (
        Q[:, None, 0] * ((1 - a) * (1 - b_))[None, :, None]
        + Q[:, None, 1] * (a * (1 - b_))[None, :, None]
        + Q[:, None, 2] * (a * b_)[None, :, None]
        + Q[:, None, 3] * ((1 - a) * b_)[None, :, None]
    ).reshape(-1, 3)
    N = np.repeat(n, 25, 0)
    kd = cKDTree(P)
    V = p.V
    x, y = np.abs(V[:, 0]), V[:, 1]
    b = braco(p)
    suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    mg = suave(0.25, 0.75, b)
    om = suave(1.33, 1.42, y) * suave(0.075, 0.125, x)
    reg = np.maximum(mg, om)
    _, j = kd.query(V, k=6)
    pj, nj = P[j].mean(1), N[j].mean(1)
    nj /= np.maximum(np.linalg.norm(nj, axis=1, keepdims=True), 1e-9)
    sd = ((V - pj) * nj).sum(1)
    s = noBraco(V, q)
    lim = np.interp(s, [-0.06, 0.05, 0.19], solta) + 0.006 * mg * np.clip(-nj[:, 1], 0, 1)
    alvo = V + nj * (lim - sd)[:, None]
    V = V + (alvo - V) * (reg * forca)[:, None]
    F = p.F
    e = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)])
    e = np.concatenate([e, e[:, ::-1]])
    m = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V), len(V))).tocsr()
    m.data[:] = 1
    m = diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m
    ec, c = np.unique(
        np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0, return_counts=True
    )
    borda = np.zeros(len(V), bool)
    borda[ec[c == 1].ravel()] = True
    for _ in range(7):
        V = V + (m @ V - V) * (reg * np.where(borda, 0, 0.55))[:, None]
    _, j = kd.query(V, k=6)
    pj, nj = P[j].mean(1), N[j].mean(1)
    nj /= np.maximum(np.linalg.norm(nj, axis=1, keepdims=True), 1e-9)
    sd = ((V - pj) * nj).sum(1)
    V = V + nj * np.maximum(0.0045 - sd, 0)[:, None] * reg[:, None]
    p.V = V
    return p


def semManga(p, q, cava=0.0):
    b = noBraco(p.V, q)
    x = np.abs(p.V[:, 0])
    ox = SK['ombroX']['male' if q == 'H' else 'female']
    return p.corta(
        lambda V: np.maximum(np.abs(V[:, 0]) - (ox - 0.035 - cava) - np.clip((V[:, 1] - 1.40) * -0.55, 0, 0.075), -9)
        * (V[:, 1] > 1.2)
        - 9 * (V[:, 1] <= 1.2)
    )


def decota(p, fundo, larg):
    """Abre o decote na frente e atrás: elipse centrada na gola."""
    return p.corta(
        lambda V: 1 - np.hypot(V[:, 0] / larg, (V[:, 1] - 1.52) / np.where(V[:, 2] > 0, fundo, fundo * 0.55))
    )


def faz(nome):
    base = nome[:-1]
    q = nome[-1]
    bv, bf = corpoDe(q)
    if base == 'bermuda':
        p = tira('alfaiateH')
        p.corta(lambda V: 0.475 - V[:, 1])
        y = p.V[:, 1]
        k = np.clip((0.93 - y) / 0.42, 0, 1)
        sg = np.sign(p.V[:, 0])
        cx = sg * 0.098
        w = np.clip((0.86 - y) / 0.06, 0, 1)
        p.V[:, 0] = np.where(w > 0, cx + (p.V[:, 0] - cx) * (1 + 0.26 * k * w) + sg * 0.008 * k, p.V[:, 0])
        p.V[:, 2] *= 1 + 0.2 * k
        p = p.divide()
        return cai(p, bv, bf, np.clip((p.V[:, 1] - 0.965) / 0.02, 0, 1), quadros=36, rigidez=8, dobra=0.05)
    if base in ('camiseta', 'regata', 'moletom', 'camisa', 'botao'):
        de_ = {'regata': 'camiseta', 'botao': 'camisa'}.get(base, base)
        p = tira(de_ + q)
        if q == 'H':
            p = larga(
                p,
                q,
                *{
                    'camiseta': (0.016, 0.055, 0.035),
                    'regata': (0.012, 0.045, 0),
                    'moletom': (0.02, 0.02, 0.01),
                    'camisa': (0.012, 0.035, 0.0),
                    'botao': (0.014, 0.03, 0.0),
                }[base],
                gola=1.44 if base != 'moletom' else 1.47
            )
        else:
            p = larga(p, q, 0.007, 0.0, 0.0, 0.02)
        if base == 'regata':
            p = decota(semManga(p, q), 0.115 if q == 'H' else 0.14, 0.098)
        if base == 'botao':
            b = braco(p)
            p.corta(lambda V: np.where(b > 0.5, noBraco(V, q) - 0.2, -9))
        p = p.divide()
        if len(p.V) < 6000:
            p = p.divide()
        fora = [(bv, bf)]
        for baixo in (['bermudaH', 'jeansH'] if q == 'H' else ['jeansM', 'shortM']):
            f = os.path.join(PASTA, baixo + '.npz')
            if os.path.exists(f):
                z = np.load(f)
                fora.append((z['V'], z['F']))
            else:
                t = tira(baixo)
                fora.append((t.V, t.F))
        y = p.V[:, 1]
        preso = np.clip((y - (1.485 if base != 'regata' else 1.47)) / 0.02, 0, 1)
        r = cai(
            p,
            *junto(*fora),
            preso,
            quadros=34,
            rigidez=10 if base != 'moletom' else 14,
            dobra=0.08 if base in ('camiseta', 'regata') else 0.3,
            massa=0.25
        )
        return ajeita_manga(r, q) if nome == 'camisetaH' else r
    if base in ('saiaLonga', 'vestido'):
        p = tira('vestidoM')
        ate = {'saiaLonga': 0.27, 'vestido': 0.5}[base]
        if base == 'saiaLonga':
            p.corta(lambda V: V[:, 1] - 1.035)
        p.corta(lambda V: 0.42 - V[:, 1])
        y = p.V[:, 1]
        k = np.clip((0.95 - y) / 0.5, 0, 1)
        p.V[:, 1] = np.where(y < 0.95, 0.95 - (0.95 - y) * (0.95 - ate) / (0.95 - 0.42), y)
        p.V[:, 0] *= 1 + (0.42 if base == 'vestido' else 0.2) * k
        p.V[:, 2] *= 1 + (0.62 if base == 'vestido' else 0.3) * k
        p = p.divide()
        y = p.V[:, 1]
        return cai(
            p,
            bv,
            bf,
            np.clip((y - 0.985) / 0.02, 0, 1),
            quadros=34,
            rigidez=9 if base == 'vestido' else 22,
            dobra=0.06 if base == 'vestido' else 1.6,
            massa=0.2,
        )
    if base == 'sunga':
        F, FT, uv = pele()
        m = molde(q)
        g = molde(q, True)
        p = Peca(m.V, F, FT, uv, m.W)
        p.D = g.V - m.V
        p.fica(
            (m.V[F][:, :, 1].min(1) > 0.80)
            & (m.V[F][:, :, 1].max(1) < 1.03)
            & (np.abs(m.V[F][:, :, 0]).max(1) < 0.24)
            & (m.W[F][:, :, 4:10].sum(2).max(1) < 0.1)
        )
        p.corta(lambda V: 0.845 - V[:, 1] - 0.28 * np.abs(V[:, 0]) + 0.02)
        p.V += p.normais() * 0.005
        return p.divide()
    if base == 'justa':
        p = tira(nome)
        p.corta(lambda V: 1.02 - V[:, 1])
        return p.divide()
    p = tira(nome)
    return p.divide() if len(p.V) < 2000 else p


if __name__ == '__main__':
    nome, PASTA = sys.argv[1], sys.argv[2]
    os.makedirs(PASTA, exist_ok=True)
    p = faz(nome)
    np.savez(
        os.path.join(PASTA, nome + '.npz'), V=p.V, F=p.F, FT=p.FT, uv=p.uv, W=p.W, D=p.D if p.D is not None else 0 * p.V
    )
    print('pronta', nome, len(p.V))
