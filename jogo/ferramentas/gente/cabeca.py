"""Todas as cabeças numa malha só: a cabeça média, o quanto cada rosto se afasta dela, pálpebra e boca.
Uso: cabeca.py malha <saída>  |  cabeca.py rosto <nome> <saída>  |  cabeca.py relevo <saída>  |  cabeca.py couros <saída>
"""

import os, sys
from tela import *
from molde import *
from humano import alvo, A as DADOS
from caras import GENTE
from roupas import CORPO, GORDO
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

N, M = 512, 5 / 512
passo = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
F0, FT0, UV0 = pele()
_m = {}


def corpoRef(q):
    if q not in _m:
        _m[q] = Molde(**CORPO[q])
    return _m[q]


def faces():
    """Faces da pele que entram na peça: rosto e couro cabeludo (0), pescoço e colo (1), por dentro da boca (2)."""
    V = corpoRef('H').V[:13380]
    W = corpoRef('H').W[:13380]
    u = UV0[FT0].mean(1)
    y = V[F0][:, :, 1]
    x = np.abs(V[F0][:, :, 0]).max(1)
    z = V[F0][:, :, 2].mean(1)
    c = (y.min(1) > 1.40) & (u[:, 0] > 0.62)
    r = np.full(len(F0), -1)
    r[c & (u[:, 1] >= 0.14)] = 0
    r[c & (u[:, 1] < 0.14)] = 2
    col = (
        ~c
        & (y.max(1) < 1.62)
        & (W[F0][:, :, [4, 7]].max((1, 2)) < 0.3)
        & (u[:, 0] < 0.62)
        & (((z > 0.0) & (y.min(1) > 1.352) & (x < 0.088)) | (y.min(1) > 1.445) & (x < 0.10))
    )
    r[col] = 1
    return r


def dens(t, meio, larg, ganho):
    """Eixo com lupa: mais textura perto de `meio`."""
    q = np.linspace(0, 1, 2001)
    d = 1 + ganho * np.exp(-(((q - meio) / larg) ** 4))
    c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)])
    return np.interp(t, q, c / c[-1])


FAIXA = 0.125  # tira do pescoço, embaixo


def uvCabeca(uv):
    a = (uv[:, 0] - 0.6410) / (0.9937 - 0.6410)
    b = (uv[:, 1] - 0.1485) / (0.8178 - 0.1485)
    a = dens(a, 0.72, 0.24, 0.9)
    b = dens(b, 0.5, 0.22, 1.9)
    return np.stack([M + a * (1 - 2 * M), FAIXA + M + b * (1 - FAIXA - 2 * M)], 1)


def quadsCheios():
    """Quads da peça: índice na malha do MakeHuman (n,4), uv na folha nova (n,4,2) e parte."""
    r = faces()
    V = corpoRef('H').V[:13380]
    Fs, us, ps = [], [], []
    for p in (0, 1, 2):
        F, FT = F0[r == p], FT0[r == p]
        if p == 1:  # pescoço: ângulo × altura, costura atrás
            X = V[F]
            a = np.arctan2(X[:, :, 0], X[:, :, 2] - 0.0) / (2 * np.pi) + 0.5
            atras = X[:, :, 2].mean(1) < -0.0
            esq = X[:, :, 0].mean(1) > 0
            a = np.where((atras & esq)[:, None] & (a < 0.3), a + 1, a)
            a = np.where((atras & ~esq)[:, None] & (a > 0.7), a - 1, a)
            b = (X[:, :, 1] - 1.35) / (1.60 - 1.35)
            uvc = np.stack([M + np.clip(a, 0, 1) * (1 - 2 * M), M + np.clip(b, 0, 1) * (FAIXA - 2 * M)], 2)
        elif p == 0:
            uvc = uvCabeca(UV0)[FT]
        else:
            c = UV0[FT]
            c = (c - c.reshape(-1, 2).min(0)) / np.ptp(c.reshape(-1, 2), 0)
            uvc = np.stack([0.012 + c[..., 0] * 0.06, 0.90 + c[..., 1] * 0.06], 2)  # canto livre da folha
        Fs.append(F)
        us.append(uvc)
        ps.append(np.full(len(F), p))
    return Fs, us, ps


def malhaCheia():
    """Triângulos da peça com uv já na folha nova. Devolve V (índice na malha do MakeHuman), uv, T, parte."""
    ks, us, ts, ps = [], [], [], []
    o = 0
    for F, uvc, q_ in zip(*quadsCheios()):
        k = np.round(np.concatenate([F.reshape(-1, 1), uvc.reshape(-1, 2) * 1e5], 1)).astype(np.int64)
        q, i = np.unique(k, axis=0, return_inverse=True)
        i = i.reshape(-1, 4) + o
        ks.append(q[:, 0])
        us.append(q[:, 1:] / 1e5)
        ts.append(np.concatenate([i[:, [0, 1, 2]], i[:, [0, 2, 3]]]))
        ps.append(np.full(len(ts[-1]), q_[0]))
        o += len(q)
    return np.concatenate(ks), np.concatenate(us), np.concatenate(ts), np.concatenate(ps)


def forma(nome):
    c = GENTE[nome]
    return Molde(**{a: c[a] for a in ('sexo', 'idade', 'musculo', 'peso', 'altura', 'proporcao', 'etnia', 'extras')})


def normaisCorpo(V):
    F = F0
    return normais(V, np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]))


def expressao(n, m):
    """Soma de uma expressão nas três etnias, já no tamanho do molde."""
    D = np.zeros((19158, 3))
    for e, w in zip(('african', 'asian', 'caucasian'), (0.5, 0.14, 0.36)):
        i, d = alvo(f'expression/units/{e}/{n}')
        D[i] += d * w * 0.1
    return D[:13380] * m.e


def variante(nome):
    c = GENTE[nome]
    q = 'H' if c['sexo'] == 'male' else 'M'
    V = forma(nome).V[:13380]
    R = corpoRef(q).V[:13380]
    k = passo(1.475, 1.55, R[:, 1])[:, None]
    return R + (V - R) * k


def olhos(V):
    """Centro e raio de cada olho num corpo já no molde (a bolinha do MakeHuman, medida)."""
    p = humano.pacote('proxies/eyes_low-poly.pack')
    return p


import humano


def globo(m):
    E = m.roupa('eyes_low-poly')['V']
    r = []
    for s in (1, -1):
        q = E[E[:, 0] * s > 0]
        c = np.linalg.lstsq(np.c_[2 * q, np.ones(len(q))], (q**2).sum(1), rcond=None)[0]
        r.append((*c[:3], np.sqrt(c[3] + (c[:3] ** 2).sum())))
    return np.array(r)


def faz_malha(saida, alvoTri=1650):
    H = corpoRef('H')
    V = H.V[:13380]
    k, uv, T, parte = malhaCheia()
    n = normaisCorpo(V)
    nomes = list(GENTE)
    G = np.stack([variante(x) for x in nomes])
    # a redução olha a cabeça média de todo mundo; pálpebra, boca e a borda do pescoço ficam presas
    med = G.mean(0)
    nm = normaisCorpo(med)
    pis = expressao('eye-left-closure', H) + expressao('eye-right-closure', H)
    boca = expressao('mouth-open', H) * 0.55
    trava = np.zeros(len(k), bool)
    lp = np.linalg.norm(pis, axis=1) > 0.004
    trava |= lp[k]
    e = np.sort(np.concatenate([F0[faces() == 0][:, [i, (i + 1) % 4]] for i in range(4)]), 1)
    u, c = np.unique(e, axis=0, return_counts=True)
    borda = np.unique(u[c == 1])
    trava |= np.isin(k, borda[(med[borda, 1] > 1.59)])
    fora = parte != 2
    ore = passo(0.066, 0.073, np.abs(med[k][:, 0])) * (np.abs(med[k][:, 1] - 1.655) < 0.05)
    esc = (0.24 * (1 - 0.72 * ore) * (1 + 0.5 * passo(0.06, 0.10, med[k][:, 2])))[:, None]
    attr = np.concatenate([nm[k] * esc, np.linalg.norm(pis, axis=1)[k][:, None] * 8, uv * 0.15], 1)
    L = reduz(med[k], T[fora], alvoTri, attr=attr, peso=[0.42] * 3 + [1.0] + [0.2] * 2, trava=trava, erro=0.05)
    B = reduz(med[k], T[~fora], 60, erro=0.2)
    L = np.concatenate([L, B])
    q, i = np.unique(L, return_inverse=True)
    i = i.reshape(-1, 3)
    b = k[q]
    W = H.W[:13380][b]
    o = np.argsort(-W, 1)[:, :2]
    w = np.take_along_axis(W, o, 1)
    w /= w.sum(1, keepdims=True)
    olho = [globo(H)] + [globo(forma(x)) for x in nomes]
    ref = olho[0]
    nv = []
    dv = []
    for j, x in enumerate(nomes):
        X = G[j]
        nv.append(normaisCorpo(X)[b])
        dv.append(X[b] - V[b])
    dG = Molde(**GORDO['H']).V[:13380] - V
    dG = dG[b] * (1 - passo(1.47, 1.55, V[b][:, 1]))[:, None]
    dentro = parte_de(k, T, parte, q) == 2
    pi2, bo2 = pis[b], boca[b]
    recuo = passo(1.445, 1.40, V[b][:, 1])[:, None] * 0.004
    base = V[b] - n[b] * recuo
    np.savez(
        saida,
        V=base,
        N=n[b],
        uv=uv[q],
        B=o,
        w=w[:, 0],
        I=i,
        D=dG,
        pisca=pi2,
        boca=bo2,
        var=np.stack(dv),
        varN=np.stack(nv),
        nomes=np.array(nomes),
        olho=np.stack(olho),
        base=b,
        dentro=dentro,
    )
    print('cabeça', len(q), 'v', len(i), 't', 'olho', ref.round(4).tolist())


def parte_de(k, T, parte, q):
    r = np.zeros(len(k), int)
    r[T[parte == 2].ravel()] = 2
    return r[q]


# ---------------------------------------------------------------- pintura
S2 = N * 2


def mapas():
    """Por texel (na folha dobrada): posição e normal na cabeça de referência, uv antigo, dono."""
    if 'mapas' in _m:
        return _m['mapas']
    k, uv, T, parte = malhaCheia()
    V = corpoRef('H').V[:13380]
    n = normaisCorpo(V)
    pos, dono = raster(uv[T], V[k][T], S2)
    nor, _ = raster(uv[T], n[k][T], S2)
    r = faces()
    ks = []
    for p in (0, 1, 2):
        F, FT = F0[r == p], FT0[r == p]
        ks += [FT[:, [0, 1, 2]], FT[:, [0, 2, 3]]]
    velho, _ = raster(uv[T], UV0[np.concatenate(ks)], S2)
    pt = np.where(dono >= 0, parte[np.maximum(dono, 0)], -1)
    _m['mapas'] = pos, nor, velho, dono >= 0, pt, (k, uv, T, parte)
    return _m['mapas']


def porVertice(a):
    k, uv, T, parte = mapas()[5]
    r, _ = raster(uv[T], a[k][T][..., None], S2)
    return r[..., 0]


_tx = {}


def pelefoto(nome):
    if nome not in _tx:
        _tx[nome] = (
            np.asarray(Image.open(os.path.join(DADOS, 'textures', f'skin_{nome}.jpg')).convert('RGB'), np.float32)[::-1]
            / 255
        ) ** 2.2
    return _tx[nome]


def relativa(nome):
    """Pele fotografada dividida pelo tom médio do rosto dela."""
    pos, nor, velho, ok, pt, _ = mapas()
    c = le(pelefoto(nome), velho)
    t = (
        ok
        & (pt == 0)
        & (pos[..., 2] > 0.10)
        & (
            ((pos[..., 1] > 1.685) & (pos[..., 1] < 1.72))
            | ((np.abs(pos[..., 0]) > 0.03) & (pos[..., 1] > 1.61) & (pos[..., 1] < 1.64))
        )
    )
    return c / c[t].mean(0)


def labios():
    """Máscara dos lábios (0..1) e distância até eles em cima da pele, em metros. Vem da foto: o lábio é mais vermelho que a volta."""
    if 'lab' in _m:
        return _m['lab']
    pos, nor, velho, ok, pt, _ = mapas()
    c = pelefoto('young_caucasian_female_bare')
    c = le(c, velho)
    X, Y, Z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    caixa = (pt == 0) & (Z > 0.11) & (X < 0.034) & (Y > 1.568) & (Y < 1.614)
    v = np.log(c[..., 0] / np.maximum(c[..., 1], 1e-3))
    v = gaussian_filter(v, 1.6)
    base = np.median(v[caixa & (Y < 1.574)])
    topo = np.percentile(v[caixa], 97)
    L = passo(0.30, 0.52, (v - base) / (topo - base)) * caixa
    g, n = ndimage.label(L > 0.5)
    q = np.bincount(g.ravel())
    q[0] = 0
    ok2 = q[g] > q.max() * 0.15
    dentro = (pt == 0) & (X < 0.0245) & (np.abs(Y - 1.5945) < 0.0045) & (Z > 0.11)
    L = np.where(ok2 | dentro, np.maximum(L, dentro), 0)
    L = gaussian_filter(L * 1.0, 1.4)
    kd = cKDTree(pos[L > 0.5])
    d, i = kd.query(pos.reshape(-1, 3), distance_upper_bound=0.05)
    q = pos[L > 0.5]
    i = np.minimum(i, len(q) - 1)
    acima = (Y.ravel() > q[i][:, 1] - 0.0003).reshape(Y.shape)
    d = np.where(np.isfinite(d), d, 0.05).reshape(Y.shape)
    _m['lab'] = L, d, acima
    return _m['lab']


class Pincel:
    """Desenha fio por fio na folha: cada fio é um risquinho que segue uma direção em cima da pele."""

    def __init__(s, seed):
        s.g = np.random.default_rng(seed)
        s.E = 2
        s.im = Image.new('L', (S2 * s.E,) * 2, 0)
        s.d = ImageDraw.Draw(s.im)
        pos, _, _, ok, pt, _ = mapas()
        s.pos = pos
        s.ok = ok
        s.gu = np.gradient(pos, axis=1)
        s.gv = np.gradient(pos, axis=0)

    def fios(s, dens, n, comp, rumo, tom=(150, 255), larg=1, torto=0.35):
        p = np.where(s.ok, dens, 0).ravel()
        t = p.sum()
        if t < 1:
            return s
        n = int(n * t / 1000)
        q = s.g.choice(len(p), n, p=p / t)
        y, x = np.divmod(q, S2)
        P = s.pos[y, x]
        D = rumo(P)
        D = D + s.g.normal(0, torto, D.shape) * np.linalg.norm(D, axis=1, keepdims=True)
        D /= np.linalg.norm(D, axis=1, keepdims=True)
        L = comp * s.g.uniform(0.6, 1.25, n)
        a, b = s.gu[y, x], s.gv[y, x]
        aa, bb, ab = (a * a).sum(1), (b * b).sum(1), (a * b).sum(1)
        de = np.maximum(aa * bb - ab * ab, 1e-16)
        da, db = (a * D).sum(1), (b * D).sum(1)
        du, dv = (da * bb - db * ab) / de * L, (db * aa - da * ab) / de * L
        for i in range(n):
            if abs(du[i]) + abs(dv[i]) > 60:
                continue
            x0, y0 = (x[i] + 0.5) * s.E, (y[i] + 0.5) * s.E
            s.d.line(
                [
                    x0,
                    y0,
                    x0 + du[i] * s.E * 0.5,
                    y0 + dv[i] * s.E * 0.5,
                    x0 + du[i] * s.E,
                    y0 + (dv[i] + 0.15 * du[i]) * s.E,
                ],
                fill=int(s.g.integers(*tom)),
                width=larg,
            )
        return s

    def fim(s):
        return np.asarray(s.im.resize((S2, S2), Image.BOX), np.float32) / 255


def sobrancelha(n, larg=1.0):
    """A sobrancelha n do MakeHuman deitada na pele: devolve cobertura (0..1)."""
    pos, nor, velho, ok, pt, (k, uv, T, parte) = mapas()
    m = corpoRef('H')
    r = m.roupa(f'eyebrows_eyebrow{n:03d}')
    V = r['V']
    F = r['F'].reshape(-1, 4) if (r['tam'] == 4).all() else None
    FT = r['FT'].reshape(-1, 4)
    ids = np.unique(T[parte == 0])
    P = m.V[:13380][k][ids]
    d, i = cKDTree(P).query(V, k=6)
    w = 1 / (d + 1e-5) ** 2
    w /= w.sum(1, keepdims=True)
    u = (uv[ids][i] * w[..., None]).sum(1)
    tx = (
        np.asarray(
            Image.open(os.path.join(DADOS, 'textures', f'eyebrows_eyebrow{n:03d}.png')).convert('RGBA'), np.float32
        )[::-1]
        / 255
    )
    Tq = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    Uq = np.concatenate([FT[:, [0, 1, 2]], FT[:, [0, 2, 3]]])
    im, dono = raster(u[Tq], r['uv'][Uq], S2)
    a = le(tx, im)[..., 3] * (dono >= 0)
    return np.clip(a, 0, 1)


def rosto(nome):
    c = GENTE[nome]
    x_ = c['cara']
    q = c['sexo']
    pos, nor, velho, ok, pt, _ = mapas()
    P = pos
    X, Y, Z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    frente = (pt == 0) & (Z > 0.06)
    g = np.random.default_rng(abs(hash(nome)) % 2**31 if False else sum(map(ord, nome)) * 7919)
    a = c['anos']
    ids = [
        ('young', 1 - passo(26, 42, a)),
        ('middleage', passo(26, 42, a) * (1 - passo(50, 66, a))),
        ('old', passo(50, 66, a)),
    ]
    et = [e / sum(c['etnia']) for e in c['etnia']]
    rel = np.zeros((S2, S2, 3))
    for idd, w in ids:
        for e, we in zip(('african', 'asian', 'caucasian'), et):
            if w * we > 0.06:
                rel += w * we * relativa(f'{idd}_{e}_{q}_bare')
    rel /= sum(w * we for _, w in ids for we in et if w * we > 0.06)
    tom = np.array([0.30, 0.165, 0.10]) * (0.5 + et[0] * 0.55 * 0.9 + (1 - et[0]) * 1.25 * 0.9)
    rel = np.where(ok[..., None], np.clip(rel, 0.03, 1.9), 1)
    lab, dLab, acima = labios()
    lab = lab * frente
    camadas = []  # (cobertura, cor)
    # bochecha e nariz mais vermelhos, olheira, poros e manchinhas
    ver = np.exp(-(((X - 0.042) / 0.02) ** 2 + ((Y - 1.63) / 0.018) ** 2)) + 0.7 * np.exp(
        -((X / 0.014) ** 2 + ((Y - 1.622) / 0.012) ** 2)
    )
    rel = rel * (1 + (ver * frente)[..., None] * np.array([0.07, -0.02, -0.03]))
    r1 = gaussian_filter(g.normal(size=(S2, S2)), 1.1)
    r2 = gaussian_filter(g.normal(size=(S2, S2)), 14)
    rel *= 1 + r1[..., None] * 0.075 + r2[..., None] / r2.std() * 0.02 * np.array([1, 1.15, 1.2])
    for _ in range(int(g.integers(3, 9))):  # pintas
        w = np.argwhere(frente & (Y < 1.74))
        y, x = w[g.integers(len(w))]
        rr = g.uniform(1.0, 2.0)
        yy, xx = np.ogrid[:S2, :S2]
        rel *= (1 - 0.55 * np.exp(-(((yy - y) ** 2 + (xx - x) ** 2) / rr**2)))[..., None]
    if x_.get('sujo'):
        s = gaussian_filter(g.normal(size=(S2, S2)), 9)
        rel *= (1 - 0.33 * passo(0.2, 1.6, s / s.std()))[..., None] * np.array([1, 0.95, 0.88])
    fio = np.array([0.016, 0.011, 0.008])
    cinza = np.array([0.50, 0.48, 0.45])
    gr = x_.get('grisalho', 0)
    H = lambda s_: s_ * (1 - gr) + cinza * gr
    # linha dos cílios: escura na beirada de cima, leve embaixo
    k, uv, T, parte = mapas()[5]
    V = corpoRef('H').V[:13380]
    e = np.sort(np.concatenate([F0[faces() == 0][:, [i, (i + 1) % 4]] for i in range(4)]), 1)
    u, n_ = np.unique(e, axis=0, return_counts=True)
    bd = np.unique(u[n_ == 1])
    bd = bd[(V[bd, 1] > 1.65)]
    t = cKDTree(V[bd])
    d, i = t.query(P.reshape(-1, 3))
    d = d.reshape(S2, S2)
    cima = passo(1.6615, 1.6665, Y)
    fem = q == 'female'
    cil = (1 - passo(0.0012 + 0.0010 * fem, 0.0040 + 0.0016 * fem, d)) * (0.30 + 0.65 * cima) * frente
    camadas.append((cil * (0.9 if fem else 0.72), fio * 1.2))
    if x_.get('make'):  # sombra na pálpebra e delineado puxado
        s = np.exp(-(((X - 0.033) / 0.017) ** 2 + ((Y - 1.6735) / 0.0055) ** 2)) * frente
        rel = rel * (1 - 0.45 * x_['make'] * s[..., None] * np.array([0.6, 0.85, 0.8]))
        w = (
            np.exp(-(((Y - 1.6655 - (X - 0.045) * 0.42) / 0.0010) ** 2))
            * passo(0.043, 0.046, X)
            * (1 - passo(0.052, 0.056, X))
            * frente
        )
        camadas.append((w * 0.9 * x_['make'], fio))
        ch = np.exp(-(((X - 0.048) / 0.016) ** 2 + ((Y - 1.638) / 0.012) ** 2)) * frente
        rel = rel * (1 + 0.16 * x_['make'] * ch[..., None] * np.array([1.2, -0.25, -0.1]))
    sb = sobrancelha(x_['sobr']) * frente
    if x_.get('risco'):
        sg = P[..., 0] if x_['risco'] == 1 else -P[..., 0]
        sb = sb * (1 - (np.abs(sg - 0.0405 - (Y - 1.688) * 0.35) < 0.0011) * 1.0)
    camadas.append((np.clip(sb * (1.15 if not fem else 0.95), 0, 1), H(fio * 1.15)))
    # barba e bigode
    bocaY = 1.5945
    livre = (1 - lab) * frente * (Y > 1.50)
    mx = np.zeros((S2, S2))
    b, bg = x_.get('barba'), x_.get('bigode')
    borda = np.where(acima, dLab, -0.01)  # quanto acima do lábio de cima
    bigR = (
        lambda alto, larg, pe=0.0002: passo(pe, pe + 0.0008, borda)
        * (1 - passo(alto, alto + 0.0012, borda))
        * (1 - passo(larg, larg + 0.003, X))
        * passo(0.0002, 0.0016, X)
        * livre
    )
    if bg == 'fino':
        mx = np.maximum(mx, 0.85 * bigR(0.0024, 0.0255, 0.0009))
    if bg == 'cheio':
        mx = np.maximum(mx, 0.85 * bigR(0.0075, 0.028))
    if bg == 'grosso':
        mx = np.maximum(mx, 1.0 * bigR(0.0105, 0.032))
    maxil = passo(0.028, 0.05, X) * (1 - passo(1.655, 1.668, Y))
    linhaB = 1.614 + np.clip(X - 0.03, 0, 0.04) * 0.9  # contorno de cima da barba na bochecha
    baixo = (1 - passo(-0.0006, 0.0010, Y - linhaB)) * passo(1.535, 1.553, Y) * livre
    volta = passo(0.0245, 0.030, np.hypot(X, (Y - bocaY + 0.003) * 1.5))
    if b == 'curta':
        mx = np.maximum(mx, 0.62 * baixo * volta)
        mx = np.maximum(mx, 0.7 * bigR(0.0075, 0.029))
    if b == 'cheia':
        mx = np.maximum(mx, 0.95 * baixo * volta)
        mx = np.maximum(mx, 0.95 * bigR(0.0095, 0.031))
    if b == 'rala':
        mx = np.maximum(mx, 0.22 * baixo * volta * passo(-0.4, 0.8, r2 / r2.std()))
        mx = np.maximum(mx, 0.28 * bigR(0.0065, 0.026))
    if b == 'desenhada':
        fx = baixo * passo(0.033, 0.036, X) * passo(-0.011, -0.0095, Y - linhaB)
        qx = np.exp(-(((np.hypot(X, (Y - 1.567) * 1.1) - 0.024) / 0.006) ** 4)) * livre * (Y < 1.588)
        mx = np.maximum(mx, 0.85 * np.maximum(fx, qx))
        mx = np.maximum(mx, 0.8 * bigR(0.0030, 0.0265, 0.0006))
    if b == 'cavanhaque':
        r = np.hypot(X / 1.02, (Y - 1.587) / 1.08)
        mx = np.maximum(mx, 0.9 * passo(0.0225, 0.0250, r) * (1 - passo(0.0335, 0.0355, r)) * livre)
        mx = np.maximum(mx, 0.9 * passo(1.55, 1.557, Y) * (Y < 1.575) * (X < 0.016) * livre)
        mx = np.maximum(mx, 0.85 * bigR(0.0065, 0.027))
    if x_.get('queixo'):
        mx = np.maximum(mx, 0.75 * np.exp(-(((X / 0.0065) ** 2 + ((Y - 1.5745) / 0.0055) ** 2) ** 2)) * livre)
        mx = np.maximum(mx, 0.5 * np.exp(-(((X / 0.012) ** 2 + ((Y - 1.556) / 0.0065) ** 2) ** 2)) * livre)
    if q == 'male':
        suave = (1 - passo(-0.014, 0.012, Y - linhaB)) * passo(1.53, 1.56, Y) * livre
        rel = rel * (
            1 - (0.10 * suave * volta + 0.09 * bigR(0.0085, 0.028))[..., None] * np.array([1, 0.92, 0.85])
        )  # sombra de barba feita
    if mx.max() > 0:
        rumo = lambda p: np.stack(
            [
                np.sign(p[:, 0]) * np.where(p[:, 1] > 1.594, 0.8, 0.12),
                np.where(p[:, 1] > 1.594, -0.55, -1.0),
                np.zeros(len(p)),
            ],
            1,
        )
        p1 = Pincel(sum(map(ord, nome))).fios(mx, 260, 0.0052, rumo, (110, 235))
        camadas.append((np.clip(mx * 0.42 + p1.fim() * 1.1 * (mx > 0.02), 0, 1) * 0.93, H(fio)))
        if gr > 0.1:
            camadas.append(
                (Pincel(5 + sum(map(ord, nome))).fios(mx, 90 * gr, 0.006, rumo, (150, 255)).fim() * 0.8, cinza * 1.3)
            )
    if x_.get('batom'):
        camadas.append((lab * x_['forca'], np.array(x_['batom'])))
    elif q == 'female':
        rel = rel * (1 + lab[..., None] * np.array([0.12, -0.06, -0.02]))
    camadas.append(((pt == 2) * 1.0, np.array([0.045, 0.008, 0.008])))
    alvo_ = tom * rel
    A = np.zeros((S2, S2))
    for w, cor in camadas:
        w = np.clip(w, 0, 1)[..., None]
        alvo_ = alvo_ * (1 - w) + cor * w
        A = 1 - (1 - A) * (1 - w[..., 0])
    C = alvo_ / ((1 - A[..., None]) * 2 * tom + A[..., None])
    r = np.concatenate([np.sqrt(np.clip(C, 0, 1)), A[..., None]], 2)
    r = espalha(r, ok)
    r = r.reshape(N, 2, N, 2, 4).mean((1, 3))
    return np.clip(r * 255 + 0.5, 0, 255).astype(np.uint8), tom


# ---------------------------------------------------------------- cabelo: mapa de comprimento de cada corte
LINHA = np.array(
    [
        (0, 1.7425),
        (28, 1.7410),
        (34, 1.7385),
        (38, 1.7300),
        (42, 1.7090),
        (46, 1.7025),
        (50, 1.7000),
        (52.5, 1.6900),
        (54, 1.6480),
        (63.5, 1.6450),
        (65.5, 1.6800),
        (69, 1.6900),
        (78, 1.6935),
        (88, 1.6910),
        (96, 1.6820),
        (101, 1.6650),
        (106, 1.6380),
        (113, 1.6110),
        (122, 1.6000),
        (150, 1.5960),
        (180, 1.5960),
    ]
)  # a orelha fica entre 66 e 100 graus, até y 1,69
CORTES = [
    'disfarcado',
    'navalhado',
    'americano',
    'raspado',
    'curto',
    'moicano',
    'risquinho',
    'trancas',
    'calvo',
    'cheio',
    'entradas',
    'estampa',
]


def cabecaPolar():
    pos, nor, velho, ok, pt, _ = mapas()
    ang = np.degrees(np.arctan2(np.abs(pos[..., 0]), pos[..., 2] - 0.018))
    return ang, pos[..., 1], pos


def dentroDaLinha(L=LINHA, sobe=0.0):
    """Distância com sinal até a linha do cabelo (positivo = tem cabelo), em metros."""
    ang, y, pos = cabecaPolar()
    R = 0.00142
    p = np.stack([ang * R, y], 2)
    q = np.stack([L[:, 0] * R, L[:, 1] + sobe], 1)
    d = np.full(y.shape, 9.0)
    for a, b in zip(q[:-1], q[1:]):
        ab = b - a
        t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
        d = np.minimum(d, np.linalg.norm(p - a - t[..., None] * ab, axis=2))
    return np.where(y > np.interp(ang, L[:, 0], L[:, 1] + sobe), d, -d)


def orelhas():
    r = np.zeros(13380)
    for n in ('ears/l-ear-scale-incr', 'ears/r-ear-scale-incr'):
        i, d = alvo(n)
        q = i < 13380
        r[i[q]] = np.linalg.norm(d[q], axis=1)
    return passo(0.42, 0.62, porVertice(r / r.max()))


def couros():
    ang, y, pos = cabecaPolar()
    pt = mapas()[4]
    X = np.abs(pos[..., 0])
    Z = pos[..., 2]
    d = dentroDaLinha()
    g = np.random.default_rng(7)
    re = (pt == 0) * (1 - passo(64.5, 66, ang) * (1 - passo(98, 102, ang)) * (1 - passo(1.6890, 1.6905, y)))
    r1 = gaussian_filter(g.normal(size=(S2, S2)), 2.2)
    r1 /= r1.std()
    r2 = gaussian_filter(g.normal(size=(S2, S2)), 7)
    r2 /= r2.std()
    regua = passo(-0.0003, 0.0007, d)
    macia = passo(-0.004, 0.008, d + r1 * 0.0016)
    lado = passo(33, 47, ang)  # 0 na testa, 1 no lado e atrás

    # y do "topo": na frente a curva do disfarçado desce, atrás ela é mais baixa
    def fade(y0, y1, y2, atras=-0.012):
        yy = y - atras * passo(100, 165, ang)
        return 0.36 * passo(y0, y1, yy) + 0.64 * passo(y1 - 0.006, y2, yy)

    frente = lambda v: v * lado + (1 - lado) * np.maximum(v, 0.82 * passo(-0.0002, 0.004, d))
    C = {}
    C['disfarcado'] = regua * frente(fade(1.640, 1.700, 1.738))
    C['navalhado'] = regua * frente(fade(1.672, 1.716, 1.746))
    C['americano'] = regua * frente(np.maximum(fade(1.615, 1.662, 1.722), 0))
    C['raspado'] = regua * (0.35 + 0.015 * r1)
    nat = macia * (0.55 + 0.45 * passo(1.68, 1.745, y))
    C['curto'] = nat
    m = 1 - passo(0.024, 0.034, X + r1 * 0.001)
    C['moicano'] = regua * np.maximum(
        fade(1.655, 1.715, 1.79) * 0.55, m * passo(-0.0002, 0.004, d) * (1 - 0.35 * passo(120, 175, ang))
    )
    t = np.clip((pos[..., 2] + 0.06) / 0.16, 0, 1)
    risco = np.minimum(np.abs(y - (1.716 - 0.020 * passo(60, 130, ang) + 0.010 * np.sin((ang - 50) / 16))), 1)
    corte = passo(0.0009, 0.0017, risco)
    corte = np.where((ang > 47) & (ang < 128), corte, 1)
    risco2 = np.abs(y - (1.7235 - 0.020 * passo(60, 130, ang) + 0.010 * np.sin((ang - 50) / 16)))
    corte2 = np.where((ang > 47) & (ang < 112), passo(0.0007, 0.0014, risco2), 1)
    C['risquinho'] = C['disfarcado'] * corte * corte2
    fx = pos[..., 0] / np.maximum(0.052 * (1 + 0.25 * passo(1.69, 1.77, y)), 1e-3)
    linha = np.abs(((np.degrees(np.arctan2(pos[..., 0], np.maximum(y - 1.655, 0.004))) / 17) + 0.5) % 1 - 0.5) * 2
    tr = 1 - passo(0.62, 0.86, linha)
    no = 0.80 + 0.20 * np.cos((Z - 0.25 * np.abs(linha - 0.0) * 0.02) * 2 * np.pi / 0.0085)
    C['trancas'] = regua * np.where(tr > 0.02, 0.38 + 0.62 * tr * no, 0.05)
    Lc = LINHA.copy()
    Lc[:10, 1] = [1.90, 1.90, 1.90, 1.90, 1.90, 1.86, 1.80, 1.725, 1.645, 1.642]
    dc = dentroDaLinha(Lc)
    topo = 1 - passo(1.700, 1.728, y + r2 * 0.002)
    C['calvo'] = (
        passo(-0.004, 0.008, d + r1 * 0.002) * np.maximum(topo * passo(58, 72, ang), 0.10 * passo(1.70, 1.74, y)) * 0.9
    )
    C['cheio'] = passo(-0.003, 0.006, d + r1 * 0.0014)
    Le = LINHA.copy()
    Le[1:4, 1] += [0.008, 0.016, 0.012]
    Le[4:6, 1] += 0.006
    de = dentroDaLinha(Le)
    C['entradas'] = (
        passo(-0.004, 0.008, de + r1 * 0.0016)
        * (0.55 + 0.45 * passo(1.68, 1.745, y))
        * np.where((ang < 30) & (y > 1.75), 0.85, 1)
    )
    # estampa (vai na cor, não no comprimento): manchas de onça
    q = np.stack([pos[..., 0], y * 0.9, Z], 2)[::1]
    pts = g.uniform([-0.09, 1.6, -0.1], [0.09, 1.8, 0.13], (900, 3))
    kd = cKDTree(pts * [1, 0.9, 1])
    dd, _ = kd.query(q.reshape(-1, 3), k=2)
    dd = dd.reshape(S2, S2, 2)
    C['estampa'] = passo(0.0032, 0.0045, dd[..., 0]) * (1 - passo(0.0068, 0.0082, dd[..., 0])) * passo(-0.6, -0.2, r1)
    return np.stack([np.clip(np.where(pt == 0, C[n] * (re if n != 'estampa' else 1), 0), 0, 1) for n in CORTES], 2)


# ---------------------------------------------------------------- relevo da cabeça: poros, dobras, sombra dos cantos e brilho
def relevoCabeca():
    pos, nor, velho, ok, pt, (k, uv, T, parte) = mapas()
    m = corpoRef('H')
    V = m.V[:13380]
    n = normaisCorpo(V)
    L = sum(w * relativa(x).mean(2) for x, w in (('young_african_male_bare', 0.5), ('young_caucasian_male_bare', 0.5)))
    L = np.where(ok, L, 1)
    fino = gaussian_filter(L, 0.8) - gaussian_filter(L, 7)
    g = np.random.default_rng(3)
    X, Y, Z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    frente = (pt == 0) * passo(0.03, 0.08, Z)
    por = gaussian_filter(g.normal(size=(S2, S2)), 0.9)
    por -= gaussian_filter(por, 2.5)
    lab, dLab, _ = labios()
    ris = np.sin(np.arctan2(pos[..., 0], 0.03) * 95 + 2 * gaussian_filter(g.normal(size=(S2, S2)), 5) * 5)
    h = fino * 0.0016 + por * 0.00016 * (1 - lab) + ris * lab * 0.00010
    gu, gv = np.gradient(pos, axis=1), np.gradient(pos, axis=0)
    su, sv = np.maximum(np.linalg.norm(gu, axis=2), 5e-5), np.maximum(np.linalg.norm(gv, axis=2), 5e-5)
    hu, hv = np.gradient(h, axis=1) / su, np.gradient(h, axis=0) / sv
    C = np.stack([-hu, -hv, np.ones_like(hu)], 2)
    C /= np.linalg.norm(C, axis=2, keepdims=True)
    C[~ok] = (0, 0, 1)
    usa = np.unique(k)
    tr = np.concatenate([F0[:, [0, 1, 2]], F0[:, [0, 2, 3]]])
    E = m.roupa('eyes_low-poly')
    Ef = E['F'].reshape(-1, 4)
    Et = np.concatenate([Ef[:, [0, 1, 2]], Ef[:, [0, 2, 3]]])
    ao = np.ones(13380)
    ao[usa] = oclusao(V[usa], n[usa], [(V, tr), (E['V'], Et)], raios=64, longe=0.09, sobe=0.0012)
    B = porVertice(ao)
    B = np.clip(B, 0.12, 1) ** 0.85
    brilho = np.clip(
        0.42
        + 0.30 * np.exp(-((X / 0.022) ** 2 + ((Y - 1.715) / 0.022) ** 2))
        + 0.36 * np.exp(-((X / 0.010) ** 2 + ((Y - 1.632) / 0.022) ** 2))
        + 0.16 * np.exp(-(((X - 0.045) / 0.016) ** 2 + ((Y - 1.645) / 0.012) ** 2))
        + 0.34 * lab,
        0,
        1,
    ) * frente + 0.42 * (1 - frente)
    r = np.concatenate([C[..., :2] * 0.5 + 0.5, np.clip(B * 0.5, 0, 1)[..., None], brilho[..., None]], 2)
    r = espalha(r, ok).reshape(N, 2, N, 2, 4).mean((1, 3))
    return np.clip(r * 255 + 0.5, 0, 255).astype(np.uint8)


if __name__ == '__main__':
    q, S = sys.argv[1], sys.argv[-1]
    if q == 'malha':
        faz_malha(S)
    else:
        os.makedirs(S, exist_ok=True)
    if q == 'rosto':
        for n in sys.argv[2:-1]:
            r, t = rosto(n)
            Image.fromarray(r[::-1]).save(os.path.join(S, n + '.png'))
            print('rosto', n, flush=True)
    if q == 'relevo':
        r = relevoCabeca()
        np.save(os.path.join(S, 'relevo.npy'), r)
        print('relevo da cabeça pronto')
    if q == 'couros':
        c = couros().reshape(N, 2, N, 2, -1).mean((1, 3))
        np.save(os.path.join(S, 'couros.npy'), np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8))
        print('cortes prontos', CORTES)
