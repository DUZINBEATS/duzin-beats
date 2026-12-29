"""Contas de malha de estudio.py: escolher, cortar, costurar o pescoço, esticar a cintura e tirar triângulo que não faz falta.
Uma malha é um dicionário de vetores com uma linha por vértice (V, N, U, O, dedo, nivel, zona…) e os triângulos em I."""

import numpy as np
from estudio_img import ilhas
from repouso import ONDE, le
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

CIMA, BAIXO, SAPATO, COISA = range(4)

# plano que separa cabeça de pescoço, no boneco original: y + k·z = c, igual para todo mundo do mesmo sexo
PLANO = {0: (0.456, 1.564), 1: (0.45, 1.48)}
VOLTA = 72  # em quantos pontos o anel do pescoço é medido
DE_VERTICE = ('V', 'V0', 'N', 'U', 'O', 'dedo', 'nivel', 'zona', 'fonte', 'corte', 'anel', 'faixa')
# cabeça coberta ou esqueleto diferente: não entram na média do pescoço
SEM_ANEL = {'male-adult-18', 'male-adult-19', 'male-adult-21', 'female-adult-06', 'female-adult-10', 'female-adult-16'}


def un(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def campos(m):
    return [k for k in DE_VERTICE if k in m] + ['m_' + k for k in m.get('morfos', {})]


def _pega(m, k):
    return m['morfos'][k[2:]] if k.startswith('m_') else m[k]


def _nova(m, val, I):
    r = {k: v for k, v in val.items() if not k.startswith('m_')}
    r['I'] = I
    if 'morfos' in m:
        r['morfos'] = {k: val['m_' + k] for k in m['morfos']}
    return r


def so(m, quais):
    """Só os triângulos pedidos (máscara ou lista), sem vértice sobrando."""
    I = m['I'][quais]
    u, r = np.unique(I, return_inverse=True)
    return _nova(m, {k: _pega(m, k)[u] for k in campos(m)}, r.reshape(-1, 3))


def costura(ms):
    """Várias malhas numa só. Quem não tem um campo entra com zero."""
    ms = [m for m in ms if m is not None and len(m['I'])]
    cs = []
    for m in ms:
        cs += [k for k in campos(m) if k not in cs]
    val = {}
    for k in cs:
        dono = next(_pega(m, k) for m in ms if k in campos(m))
        val[k] = np.concatenate(
            [
                _pega(m, k) if k in campos(m) else np.zeros((len(m['V']),) + dono.shape[1:], dono.dtype)
                for m in ms
            ]
        )
    o = np.cumsum([0] + [len(m['V']) for m in ms[:-1]])
    base = next((m for m in ms if 'morfos' in m), ms[0])
    return _nova(base, val, np.concatenate([m['I'] + b for m, b in zip(ms, o)]))


def corta(m, d):
    """Fica com o lado d ≥ 0, partindo os triângulos no meio; os vértices novos nascem em cima do corte (d = 0)."""
    I = m['I']
    s = d[I] >= 0
    n = s.sum(1)
    novos, tris, mapa = [], [I[n == 3]], {}
    base = len(m['V'])

    def meio(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in mapa:
            t = d[k[0]] / (d[k[0]] - d[k[1]])
            mapa[k] = base + len(novos)
            novos.append((k[0], k[1], t))
        return mapa[k]

    extra = []
    for t in np.where((n == 1) | (n == 2))[0]:
        i = I[t]
        q = s[t]
        if n[t] == 1:
            k = int(np.argmax(q))
            a, b, c = i[k], i[(k + 1) % 3], i[(k + 2) % 3]
            extra.append((a, meio(a, b), meio(a, c)))
        else:
            k = int(np.argmin(q))
            a, b, c = i[k], i[(k + 1) % 3], i[(k + 2) % 3]
            p, r = meio(a, b), meio(a, c)
            extra += [(p, b, c), (p, c, r)]
    if extra:
        tris.append(np.array(extra, np.int64))
    val = {}
    for k in campos(m):
        a = _pega(m, k)
        if novos:
            i0, i1, t = (np.array(x) for x in zip(*novos))
            w = t.reshape(-1, *([1] * (a.ndim - 1)))
            if k in ('dedo', 'zona', 'fonte'):
                e = a[i0]
            else:
                e = a[i0] * (1 - w) + a[i1] * w
                if k == 'N':
                    e = un(e)
            a = np.concatenate([a, e.astype(a.dtype)])
        val[k] = a
    r = _nova(m, val, np.concatenate(tris))
    if novos:
        r['corte'] = np.concatenate([np.zeros(base), np.ones(len(novos))])
    return so(r, np.ones(len(r['I']), bool))


def do_plano(m, sexo):
    """Distância de cada vértice ao plano do pescoço, em metros (cabeça é positivo)."""
    k, c = PLANO[sexo]
    return (m['V0'][:, 1] + k * m['V0'][:, 2] - c) / np.hypot(1, k)


def solda(V, passo=1e-5):
    """Vértices no mesmo lugar recebem o mesmo número."""
    return np.unique(np.round(V / passo).astype(np.int64), axis=0, return_inverse=True)[1].ravel()


def lacos(m):
    """Bordas abertas, cada uma como lista de vértices em ordem."""
    r = solda(m['V'])
    I = r[m['I']]
    a = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    q = np.concatenate([m['I'][:, [0, 1]], m['I'][:, [1, 2]], m['I'][:, [2, 0]]])
    ch = {tuple(x) for x in a.tolist()}
    prox = {}
    for (i, j), (u, _) in zip(a.tolist(), q.tolist()):
        if (j, i) not in ch and i != j:
            prox.setdefault(i, []).append((j, u))
    fora = []
    while prox:
        i = next(iter(prox))
        l = []
        while i in prox and prox[i]:
            j, u = prox[i].pop()
            if not prox[i]:
                del prox[i]
            l.append(u)
            i = j
        if len(l) > 5:
            fora.append(l)
    return fora


def estica(m, laco, sobe, encolhe, marca=None):
    """Puxa uma borda aberta para dentro da peça vizinha: ninguém vê fresta quando a pessoa dobra.
    A faixa nova repete, espelhado, o pano que já estava do lado. marca: anota quem é faixa, para sumir quando a barriga está de fora."""
    laco = np.asarray(laco)
    P = m['V'][laco]
    c = P.mean(0)
    n = len(laco)
    ant = {k: _pega(m, k)[laco] for k in campos(m)}
    nova = {k: v.copy() for k, v in ant.items()}
    V = P.copy()
    V[:, [0, 2]] = c[[0, 2]] + (P[:, [0, 2]] - c[[0, 2]]) * (1 - encolhe)
    V[:, 1] = P[:, 1] + sobe
    nova['V'] = V
    if 'V0' in nova:
        nova['V0'] = nova['V0'] + (V - P)
    # em cada vértice da borda, o vizinho que mais anda para dentro diz para que lado a folha continua
    viz = {}
    for t in m['I']:
        for a, b in ((0, 1), (1, 2), (2, 0)):
            viz.setdefault(int(t[a]), set()).add(int(t[b]))
            viz.setdefault(int(t[b]), set()).add(int(t[a]))
    sinal = -np.sign(sobe)
    for i, u in enumerate(laco):
        melhor = None
        for w in viz[int(u)]:
            d = m['V'][w] - m['V'][u]
            q = d[1] * sinal / max(np.linalg.norm(d), 1e-6)
            if d[1] * sinal > 0.004 and (melhor is None or q > melhor[0]):
                melhor = (q, w, d[1] * sinal)
        if melhor:
            nova['U'][i] = m['U'][u] + (m['U'][melhor[1]] - m['U'][u]) * min(abs(sobe) / melhor[2], 1.5)
    if marca is not None:
        nova['faixa'] = np.ones(n)
        ant['faixa'] = np.zeros(n)
        m = {**m, 'faixa': m.get('faixa', np.zeros(len(m['V'])))}
    faixa = {k: np.concatenate([ant[k], nova[k]]) for k in ant}
    i = np.arange(n)
    j = (i + 1) % n
    # a borda corre no sentido dos triângulos dela; a faixa nova corre ao contrário
    I = np.concatenate([np.stack([j, i, i + n], 1), np.stack([j, i + n, j + n], 1)])
    return costura([m, _nova(m, faixa, I)])


# ------------------------------------------------------------------ pescoço que serve em qualquer cabeça
EIXO = {0: 0.009, 1: 0.003}  # z do meio do pescoço
GIRO = np.linspace(-np.pi, np.pi, VOLTA, endpoint=False)
FUNDOS = np.arange(-0.12, 0.031, 0.01)


def _mira(m, d, nivel, cz, qual='N', fora=False):
    """Do eixo do corpo para fora, na altura `nivel`: em cada direção, a que distância está a pele e quanto vale o campo `qual`.
    Pega a primeira superfície (cabelo solto fica atrás e não conta) ou, com `fora`, a última."""
    I = m['I']
    e = d[I] - nivel
    P, N = m['V'], m[qual]
    K = N.shape[1]
    t = np.where((e.min(1) < 0) & (e.max(1) >= 0))[0]
    if not len(t):
        return np.full(VOLTA, np.nan), np.zeros((VOLTA, K))
    x = np.full((len(t), 3, 3), np.nan)
    y = np.zeros((len(t), 3, K))
    for k in range(3):
        i, j = I[t, k], I[t, (k + 1) % 3]
        a, b = e[t, k], e[t, (k + 1) % 3]
        c = (a >= 0) != (b >= 0)
        w = (a / np.where(c, a - b, 1))[:, None]
        x[c, k] = (P[i] * (1 - w) + P[j] * w)[c]
        y[c, k] = (N[i] * (1 - w) + N[j] * w)[c]
    v = ~np.isnan(x[..., 0])
    o = np.argsort(~v, axis=1, kind='stable')[:, :2]
    q = np.arange(len(t))[:, None]
    x, y = x[q, o], y[q, o]
    X, Z = x[..., 0], x[..., 2] - cz
    r = np.full(VOLTA, np.nan)
    n = np.zeros((VOLTA, K))
    for g, a in enumerate(GIRO):
        s, c = np.sin(a), np.cos(a)
        l = X * c - Z * s  # de que lado do raio cada ponta está
        f = X * s + Z * c
        z = (l[:, 0] >= 0) != (l[:, 1] >= 0)
        if not z.any():
            continue
        w = l[z, 0] / (l[z, 0] - l[z, 1])
        h = f[z, 0] * (1 - w) + f[z, 1] * w
        h[h < 0.01] = -np.inf if fora else np.inf
        k = int(np.argmax(h) if fora else np.argmin(h))
        if np.isfinite(h[k]):
            r[g] = h[k]
            n[g] = y[z][k, 0] * (1 - w[k]) + y[z][k, 1] * w[k]
    return r, un(n) if qual == 'N' else n


def _volta(tab, a):
    """Lê uma tabela medida em volta do pescoço num ângulo qualquer."""
    A = np.concatenate([GIRO - 2 * np.pi, GIRO, GIRO + 2 * np.pi])
    if tab.ndim == 1:
        return np.interp(a, A, np.tile(tab, 3))
    return np.stack([np.interp(a, A, np.tile(tab[:, k], 3)) for k in range(tab.shape[1])], 1)


def _tabela(tab, niveis, a, d):
    """Tabela [altura][ângulo] lida em cada vértice."""
    g = np.stack([_volta(t, a) for t in tab], 0)
    k = np.clip((d - niveis[0]) / (niveis[1] - niveis[0]), 0, len(niveis) - 1.001)
    i = k.astype(int)
    j = np.arange(len(a))
    f = (k - i).reshape(-1, *([1] * (g.ndim - 2)))
    return g[i, j] * (1 - f) + g[i + 1, j] * f


def _tapa_furo(r):
    ok = ~np.isnan(r)
    A = np.concatenate([GIRO[ok] - 2 * np.pi, GIRO[ok], GIRO[ok] + 2 * np.pi])
    return np.interp(GIRO, A, np.tile(r[ok], 3))


class Pescoco:
    """O pescoço do meio de cada sexo. Todo corpo e toda cabeça terminam exatamente no mesmo anel."""

    def __init__(s, sexo):
        s.sexo = sexo
        s.cz = EIXO[sexo]
        nomes = sorted(
            n[:-4]
            for n in os_lista()
            if ('female' in n) == bool(sexo) and 'child' not in n and 'police' not in n and n[:-4] not in SEM_ANEL
        )
        R, Q = [], []
        for n in nomes:
            m = le(n)['malhas']['cabeca']
            r, q = s._tabela(m)
            R.append(r)
            Q.append(q)
        R, Q = np.array(R), np.array(Q)
        s.raio = np.stack([_tapa_furo(x) for x in np.nanmedian(R, 0)])
        bom = (np.abs(R / s.raio - 1) < 0.12)[..., None]  # quem tem a nuca coberta de cabelo não opina
        s.n = un((Q * bom).sum(0) + 1e-9)

    def _tabela(s, m):
        d = do_plano(m, s.sexo)
        q = [_mira(m, d, f, s.cz) for f in FUNDOS]
        return np.array([x[0] for x in q]), np.array([x[1] for x in q])

    def _le(s, tab, V, d):
        return _tabela(tab, FUNDOS, np.arctan2(V[:, 0], V[:, 2] - s.cz), d)

    def folga(s, V, d):
        """Quantas vezes o raio do pescoço cada ponto está do eixo: até 1,1 é pele, daí para fora é cabelo ou gola."""
        return np.hypot(V[:, 0], V[:, 2] - s.cz) / s._le(s.raio, V, d)

    def pele(s, m, d):
        """Triângulos que são pescoço de verdade, e não cabelo caído em volta dele: perto do eixo e emendados no anel."""
        # embaixo o pescoço abre para o ombro; em cima do corte já é cabeça, e pela cabeça o cabelo se liga à pele
        limite = 1.14 + 2 * np.clip((-0.02 - d) / 0.04, 0, 1)
        q = s.folga(m['V'], d) < limite
        e = d[m['I']]
        # triângulo comprido na lateral: um canto passa bem do corte, e sem ele fica um buraco no pescoço
        comprido = (e.min(1) < 0) & (e.max(1) < 0.07) & (q | (d >= 0.02))[m['I']].all(1) & (s.folga(m['V'], d) < 1.4)[m['I']].all(1)
        perto = (q & (d < 0.02))[m['I']].all(1) | comprido
        r = solda(m['V'])[m['I']]
        n = r.max() + 1
        q = r[perto]
        a = np.concatenate([q[:, [0, 1]], q[:, [1, 2]]])
        _, grupo = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (n, n)), directed=False)
        no_anel = perto & (e.min(1) < 0) & (e.max(1) >= 0)
        g = grupo[r[:, 0]]
        volta = np.bincount(g[no_anel], minlength=grupo.max() + 1)
        return perto & (g == int(np.argmax(volta)))

    def ajusta(s, m, inteira, dentro=False):
        """Leva o pescoço de m para o do meio. `inteira` é a cabeça de onde m saiu. dentro: a ponta que entra na cabeça."""
        meu = s._tabela(inteira)[0]
        meu = np.where(np.abs(meu / s.raio - 1) < 0.2, meu, s.raio)
        d = do_plano(m, s.sexo)
        perto = 1 - suave(1.10, 1.25, s.folga(m['V'], d))  # cabelo não obedece
        faixa = lambda a, b, c, e: suave(a, b, d) * (1 - suave(c, e, d)) * perto
        w = faixa(-0.075, -0.026, 0.004, 0.055)
        alvo = s._le(s.raio, m['V'], d)
        k = 1 + (alvo / s._le(meu, m['V'], d) - 1) * w
        if dentro:  # o pedaço que passa do corte afunda 1,5 mm: a pele da cabeça fica por cima
            k *= 1 - 0.0015 * suave(0.0, 0.004, d) / np.maximum(alvo, 0.03)
        n = s._le(s.n, m['V'], d)
        V = m['V'].copy()
        V[:, 0] *= k
        V[:, 2] = s.cz + (V[:, 2] - s.cz) * k
        m['V'] = V
        m['N'] = un(m['N'] * (1 - w[:, None]) + n * w[:, None])
        # o peso da cabeça no pescoço só depende da altura, igual nos dois lados do corte
        f = suave(-0.055, 0.055, d)
        t = faixa(-0.07, -0.035, 0.035, 0.06)
        osso = np.zeros_like(m['O'])
        osso[:, 2] = 1 - f
        osso[:, 3] = f
        m['O'] = m['O'] * (1 - t[:, None]) + osso * t[:, None]
        m['anel'] = faixa(-0.07, -0.03, 0.004, 0.045)  # aqui a cor vira pele lisa: serve com qualquer rosto
        return m


# ------------------------------------------------------------------ chinelo de dedo
SOLA = 0.014


def _por_cima(m, x, z):
    """Altura da pele do pé vista de cima, em cada ponto (x, z)."""
    T = m['V'][m['I']]
    fora = np.full(len(x), np.nan)
    a, b, c = T[:, 0], T[:, 1], T[:, 2]
    d = (b[:, 2] - c[:, 2]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 2] - c[:, 2])
    bom = np.abs(d) > 1e-10
    a, b, c, d = a[bom], b[bom], c[bom], d[bom]
    for i in range(len(x)):
        u = ((b[:, 2] - c[:, 2]) * (x[i] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (z[i] - c[:, 2])) / d
        v = ((c[:, 2] - a[:, 2]) * (x[i] - c[:, 0]) + (a[:, 0] - c[:, 0]) * (z[i] - c[:, 2])) / d
        q = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        if q.any():
            fora[i] = (u * a[:, 1] + v * b[:, 1] + (1 - u - v) * c[:, 1])[q].max()
    return fora


def chinelo(p):
    """Sola e tiras de um chinelo para os dois pés descalços de p. O pé sobe a grossura da sola (muda p)."""
    y = p['V'][:, 1]
    p['V'] = p['V'].copy()
    p['V'][:, 1] = np.where(y < 0.095, SOLA + y * (0.095 - SOLA) / 0.095, y)
    pecas = []
    for lado, osso in ((1, 12), (-1, 15)):
        pe = so(p, (p['V'][p['I']][:, :, 1].max(1) < 0.10) & (p['V'][p['I']][:, 0, 0] * lado > 0))
        q = pe['V'][pe['V'][:, 1] < SOLA + 0.022]
        z0, z1 = q[:, 2].min() - 0.007, q[:, 2].max() + 0.008
        n = 13
        zz = z0 + (z1 - z0) * (1 - np.cos(np.linspace(0, np.pi, n))) / 2
        lo, hi = [], []
        for z in zz:
            f = q[np.abs(q[:, 2] - np.clip(z, z0 + 0.02, z1 - 0.02)) < 0.016]
            lo.append(f[:, 0].min() - 0.006)
            hi.append(f[:, 0].max() + 0.006)
        lo, hi = np.array(lo), np.array(hi)
        k = np.array([0.25, 0.5, 0.25])
        lo[1:-1], hi[1:-1] = np.convolve(lo, k, 'valid'), np.convolve(hi, k, 'valid')
        t = np.linspace(-1, 1, n)
        ponta = np.sqrt(np.clip(1 - np.clip(np.abs(t) - 0.62, 0, None) ** 2 / 0.38**2, 0.02, 1))  # bico e calcanhar redondos
        meio, meia = (lo + hi) / 2, (hi - lo) / 2 * ponta
        borda = np.concatenate([np.stack([meio + meia, zz], 1), np.stack([meio - meia, zz], 1)[::-1]])
        m = len(borda)
        V = [np.c_[borda[:, 0], np.full(m, h), borda[:, 1]] for h in (SOLA, SOLA, 0.0)]
        fora = un(np.c_[borda[:, 0] - np.repeat([meio.mean()], m), np.zeros(m), borda[:, 1] - zz.mean()])
        N = [np.tile([0.0, 1, 0], (m, 1)), fora, fora]
        I = []
        for i in range(n - 1):  # tampo
            a, b, c, d = i, i + 1, m - 2 - i, m - 1 - i
            I += [(a, d, b), (b, d, c)]
        for i in range(m):  # lateral
            j = (i + 1) % m
            I += [(m + i, m + j, 2 * m + i), (m + j, 2 * m + j, 2 * m + i)]
        V, N = np.concatenate(V), np.concatenate(N)
        U = np.concatenate([V[:m, [0, 2]], np.c_[V[m:, 2] * 0.5 + 0.3, V[m:, 1] + V[m:, 0] * 0.1]])
        # tiras: nascem entre o dedão e o segundo dedo e descem pelos dois lados do peito do pé
        zd = z1 - 0.050
        f = q[np.abs(q[:, 2] - zd) < 0.014]
        dentro, longe = (f[:, 0].min(), f[:, 0].max()) if lado > 0 else (f[:, 0].max(), f[:, 0].min())
        furo = np.array([dentro + (longe - dentro) * 0.34, zd])
        for onde, beira in ((0.52, lo if lado > 0 else hi), (0.47, hi if lado > 0 else lo)):
            zf = z0 + (z1 - z0) * onde
            fim = np.array([np.interp(zf, zz, beira), zf])
            s = np.linspace(0, 1, 30)
            c = furo + (fim - furo) * s[:, None]
            c[:, 1] -= 0.014 * np.sin(np.pi * s)
            h = _por_cima(pe, c[:, 0], c[:, 1])
            h[np.isnan(h)] = SOLA
            h[0], h[-1] = max(h[0] - 0.004, SOLA), SOLA
            l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
            casco = [0]  # tira esticada: só encosta nos pontos altos do pé
            while casco[-1] < 29:
                i = casco[-1]
                k = np.arange(i + 1, 30)
                casco.append(int(k[np.argmax((h[k] - h[i]) / (l[k] - l[i]))]))
            h = np.interp(l, l[casco], h[casco])
            ao = np.r_[0, np.cumsum(np.hypot(np.diff(l), np.diff(h)))]
            q8 = np.linspace(0, ao[-1], 8)
            c = np.stack([np.interp(q8, ao, c[:, k]) for k in (0, 1)], 1)
            h = np.interp(q8, ao, h)
            s = q8 / ao[-1]
            tg = un(np.gradient(c, axis=0))
            nl = np.c_[-tg[:, 1], tg[:, 0]]
            larg = 0.0045 + 0.0035 * np.minimum(s * 3, 1)
            P = []
            for e in (-1, 1):
                w = c + nl * larg[:, None] * e
                g = _por_cima(pe, w[:, 0], w[:, 1])
                g = np.where(np.isnan(g), 0, g)
                P.append(np.c_[w[:, 0], np.maximum(np.maximum(h, g * (s < 0.8)), SOLA - 0.004) + 0.003, w[:, 1]])
            b = len(V)
            V = np.concatenate([V, P[0], P[1]])
            N = np.concatenate([N, np.tile([0.0, 1, 0], (16, 1))])
            U = np.concatenate([U, np.c_[np.r_[s, s] * 0.12, np.r_[np.zeros(8), np.full(8, 0.016)] + 0.5]])
            for i in range(7):
                a, d = b + i, b + 8 + i
                I += [(a, d, a + 1), (a + 1, d, d + 1)]
        O = np.zeros((len(V), 16))
        O[:, osso] = 1
        I = np.array(I)
        nf = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
        vira = (nf * N[I].mean(1)).sum(1) < 0
        I[vira] = I[vira][:, ::-1]
        pecas.append({'V': V, 'V0': V.copy(), 'N': N, 'U': U, 'O': O, 'dedo': np.full(len(V), -1), 'nivel': np.zeros(len(V), int), 'zona': np.ones(len(V), int), 'I': I})
    return costura(pecas)


# ------------------------------------------------------------------ cintura que serve em qualquer calça
def zonas(m):
    """A que peça cada pedaço da folha pertence, pelo osso que manda nele: (zona, é mão?, pedaço de cada vértice)."""
    il = ilhas(m['I'], len(m['V']))
    n = il.max() + 1
    zona = np.zeros(n, int)
    mao = np.zeros(n, bool)
    for i in range(n):
        v = il == i
        w = m['O'][v].mean(0)
        y = m['V'][v][:, 1]
        mao[i] = w[6] + w[9] > 0.8
        if w[4:10].sum() > 0.4:
            zona[i] = CIMA
        elif w[12] + w[15] > 0.45 or y.max() < 0.16:
            zona[i] = SAPATO
        elif w[10:].sum() > 0.3 and y.max() < 1.12:
            zona[i] = BAIXO
        if v.sum() < 24 and w[4:10].sum() > 0.9:  # pulseira e relógio são pedacinhos soltos no pulso
            zona[i] = COISA
        if v.sum() < 9 and y.min() > 0.85 and y.max() < 1.12 and w[4:10].sum() < 0.1:  # passador de cinto fura a blusa
            zona[i] = -1
    return zona, mao, il


NIVEIS = np.arange(0.86, 1.161, 0.01)
MEIO = {0: -0.010, 1: -0.005}  # z do eixo da cintura
FOLGA = 0.009  # quanto a blusa solta fica por fora da calça


class Cintura:
    """O tubo onde blusa e calça se encontram, do meio de cada sexo. A calça fica por dentro, a blusa solta por fora,
    a camisa por dentro da calça mais fundo ainda, e as três dobram com os mesmos ossos: nunca uma atravessa a outra."""

    def __init__(s, sexo, nomes):
        s.sexo = sexo
        cz = s.cz = MEIO[sexo]
        B, C, O = [], [], []
        for n in nomes:
            m = le(n)['malhas']['corpo']
            z, _, il = zonas(m)
            zt = z[il[m['I'][:, 0]]]
            y = m['V'][:, 1]
            braco = m['O'][:, 4:10].sum(1) > 0.35
            corpo = so(m, ~braco[m['I']].any(1))
            calca = so(m, zt == BAIXO)
            B.append([_mira(calca, calca['V'][:, 1], k, cz, fora=True)[0] for k in NIVEIS])
            q = [_mira(corpo, corpo['V'][:, 1], k, cz, 'O', True) for k in NIVEIS]
            C.append([x[0] for x in q])
            O.append([x[1] for x in q])
        B, C, O = np.array(B), np.array(C), np.array(O)
        s.r = np.zeros((len(NIVEIS), VOLTA))
        for k, y in enumerate(NIVEIS):
            tem = (~np.isnan(B[:, k]).any(1)).sum()
            c = _tapa_furo(np.nanmedian(C[:, k], 0))
            if tem * 2 >= len(nomes):
                s.r[k] = _tapa_furo(np.nanmedian(B[:, k], 0))
            else:  # daqui para cima quase nenhuma calça chega: segue o corpo, sem alargar de repente
                s.r[k] = np.minimum(c - FOLGA, s.r[k - 1] * 1.004)
        from scipy import ndimage as nd

        s.r = nd.gaussian_filter(s.r, (1.0, 1.0), mode=('nearest', 'wrap'))
        s.r = (s.r + s.r[:, (-np.arange(VOLTA)) % VOLTA]) / 2  # esquerda igual à direita
        ok = ~np.isnan(C)
        s.o = (O * ok[..., None]).sum(0) / np.maximum(ok.sum(0), 1)[..., None]
        s.o = nd.gaussian_filter(s.o, (0.7, 0.7, 0), mode=('nearest', 'wrap', 'nearest'))
        s.o /= s.o.sum(-1, keepdims=True)

    def _onde(s, V):
        return np.arctan2(V[:, 0], V[:, 2] - s.cz), np.hypot(V[:, 0], V[:, 2] - s.cz)

    def _poe(s, m, k):
        V = m['V'].copy()
        V[:, 0] *= k
        V[:, 2] = s.cz + (V[:, 2] - s.cz) * k
        m['V'] = V

    def _dobra(s, m, vale):
        y = m['V'][:, 1]
        a, _ = s._onde(m['V'])
        t = suave(0.86, 0.92, y) * (1 - suave(1.05, 1.11, y)) * vale
        o = _tabela(s.o, NIVEIS, a, y)
        m['O'] = m['O'] * (1 - t[:, None]) + o * t[:, None]

    def calca(s, m):
        """Aperta o cós para caber embaixo de qualquer blusa."""
        a, r = s._onde(m['V'])
        y = m['V'][:, 1]
        lim = _tabela(s.r, NIVEIS, a, y) + 0.03 * (1 - suave(0.89, 0.935, y))
        w = suave(0.86, 0.90, y)
        s._poe(m, 1 + (np.minimum(lim / np.maximum(r, 1e-6), 1) - 1) * w)
        s._dobra(m, 1.0)
        return m

    def blusa(s, m, dentro):
        """Afasta a barra da calça; ou, com `dentro`, enfia a camisa no cós."""
        a, r = s._onde(m['V'])
        y = m['V'][:, 1]
        tronco = 1 - suave(0.1, 0.4, m['O'][:, 4:10].sum(1))  # mão e braço passam perto da cintura e não têm nada com isso
        R = _tabela(s.r, NIVEIS, a, y)
        q = np.maximum(r, 1e-6)
        if dentro:
            k = np.minimum((R - FOLGA) / q, 1)
            w = 1 - suave(1.045, 1.075, y)
        else:
            k = np.maximum((R + FOLGA + 0.012 * (1 - suave(0.88, 0.93, y))) / q, 1)
            w = 1 - suave(1.075, 1.14, y)
        s._poe(m, 1 + (k - 1) * w * tronco)
        s._dobra(m, tronco)
        return m


def os_lista():
    import os

    return [n for n in os.listdir(ONDE) if n.endswith('.glb') and os.path.getsize(os.path.join(ONDE, n)) > 1000]


# ------------------------------------------------------------------ menos triângulo


def limpa_iguais(m):
    """Junta vértices iguais em tudo (posição, folha, normal)."""
    k = np.round(np.concatenate([m['V'] / 2e-5, m['U'] / 2e-5, m['N'] / 0.02], 1)).astype(np.int64)
    if 'zona' in m:
        k = np.concatenate([k, m['zona'][:, None].astype(np.int64)], 1)
    _, p, r = np.unique(k, axis=0, return_index=True, return_inverse=True)
    I = r.ravel()[m['I']]
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    return so(_nova(m, {c: _pega(m, c)[p] for c in campos(m)}, I), np.ones(len(I), bool))


def _simplifica(I, V, A, trava, alvo, erro, borda):
    """meshopt_simplifyWithAttributes com os tipos certos (o módulo de Python esquece de dizer quais são)."""
    import ctypes as c
    from meshoptimizer._loader import lib

    f = lib.meshopt_simplifyWithAttributes
    ui, fl, by, sz = c.POINTER(c.c_uint), c.POINTER(c.c_float), c.POINTER(c.c_ubyte), c.c_size_t
    f.argtypes = [ui, ui, sz, fl, sz, sz, fl, sz, fl, sz, by, sz, c.c_float, c.c_uint, fl]
    f.restype = sz
    I = np.ascontiguousarray(I, np.uint32).ravel()
    V = np.ascontiguousarray(V, np.float32)
    A = np.ascontiguousarray(A, np.float32)
    W = np.ones(A.shape[1], np.float32)
    T = None if trava is None else np.ascontiguousarray(trava, np.uint8)
    d = np.zeros_like(I)
    e = c.c_float(0)
    n = f(
        d.ctypes.data_as(ui), I.ctypes.data_as(ui), len(I), V.ctypes.data_as(fl), len(V), 12,
        A.ctypes.data_as(fl), A.shape[1] * 4, W.ctypes.data_as(fl), A.shape[1],
        T.ctypes.data_as(by) if T is not None else None, int(alvo) * 3, float(erro), int(borda), c.byref(e),
    )  # fmt: skip
    return d[:n].astype(np.int64).reshape(-1, 3), e.value


def poupa(m, alvo, erro, trava=None, peso=1.0, borda=False):
    """Índices de uma versão com perto de `alvo` triângulos usando os mesmos vértices. erro em metros. borda: barra e gola ficam inteiras."""
    if len(m['I']) <= alvo:
        return m['I']
    V = m['V']
    escala = float((V.max(0) - V.min(0)).max())
    A = np.concatenate([m['N'] * 0.5, m['U'] * 1.2, m['O'] * 0.35], 1) * peso
    return _simplifica(m['I'], V, A, trava, alvo, erro / escala, borda)[0]
