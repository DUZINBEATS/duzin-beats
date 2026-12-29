"""Contas de malha de estudio.py: escolher, cortar, costurar o pescoço, esticar a cintura e tirar triângulo que não faz falta.
Uma malha é um dicionário de vetores com uma linha por vértice (V, N, U, O, dedo, nivel, zona…) e os triângulos em I."""

import numpy as np
from repouso import ONDE, le

# plano que separa cabeça de pescoço, no boneco original: y + k·z = c, igual para todo mundo do mesmo sexo
PLANO = {0: (0.456, 1.564), 1: (0.45, 1.48)}
VOLTA = 72  # em quantos pontos o anel do pescoço é medido
DE_VERTICE = ('V', 'V0', 'N', 'U', 'O', 'dedo', 'nivel', 'zona', 'fonte', 'corte', 'anel')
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


def estica(m, laco, sobe, encolhe, passos=1):
    """Puxa uma borda aberta para dentro da peça vizinha: ninguém vê fresta quando a pessoa dobra."""
    P = m['V'][laco]
    c = P.mean(0)
    n = len(laco)
    peca = [m]
    ant = {k: _pega(m, k)[laco] for k in campos(m)}
    for s in range(1, passos + 1):
        f = s / passos
        nova = {k: v.copy() for k, v in ant.items()}
        V = P.copy()
        V[:, [0, 2]] = c[[0, 2]] + (P[:, [0, 2]] - c[[0, 2]]) * (1 - encolhe * f)
        V[:, 1] = P[:, 1] + sobe * f
        nova['V'] = V
        if 'V0' in nova:
            nova['V0'] = nova['V0'] + (V - P)
        faixa = {k: np.concatenate([ant[k], nova[k]]) for k in ant}
        i = np.arange(n)
        j = (i + 1) % n
        # a borda corre no sentido dos triângulos dela; a faixa nova corre ao contrário
        I = np.concatenate([np.stack([j, i, i + n], 1), np.stack([j, i + n, j + n], 1)])
        peca.append(_nova(m, faixa, I))
        ant = nova
    return costura(peca)


# ------------------------------------------------------------------ pescoço que serve em qualquer cabeça
EIXO = {0: 0.009, 1: 0.003}  # z do meio do pescoço
GIRO = np.linspace(-np.pi, np.pi, VOLTA, endpoint=False)
FUNDOS = np.arange(-0.12, 0.031, 0.01)


def _mira(m, d, nivel, cz):
    """De dentro do pescoço para fora: raio e normal da primeira pele em cada direção, na altura `nivel`. Cabelo solto fica atrás e não conta."""
    I = m['I']
    e = d[I] - nivel
    P, N = m['V'], m['N']
    A, B, na, nb = [], [], [], []
    t = np.where((e.min(1) < 0) & (e.max(1) >= 0))[0]
    if not len(t):
        return np.full(VOLTA, np.nan), np.zeros((VOLTA, 3))
    x = np.full((len(t), 3, 3), np.nan)
    y = np.zeros((len(t), 3, 3))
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
    n = np.zeros((VOLTA, 3))
    for g, a in enumerate(GIRO):
        s, c = np.sin(a), np.cos(a)
        l = X * c - Z * s  # de que lado do raio cada ponta está
        f = X * s + Z * c
        z = (l[:, 0] >= 0) != (l[:, 1] >= 0)
        if not z.any():
            continue
        w = l[z, 0] / (l[z, 0] - l[z, 1])
        h = f[z, 0] * (1 - w) + f[z, 1] * w
        h[h < 0.01] = np.inf
        k = int(np.argmin(h))
        if np.isfinite(h[k]):
            r[g] = h[k]
            n[g] = y[z][k, 0] * (1 - w[k]) + y[z][k, 1] * w[k]
    return r, un(n)


def _volta(tab, a):
    """Lê uma tabela medida em volta do pescoço num ângulo qualquer."""
    A = np.concatenate([GIRO - 2 * np.pi, GIRO, GIRO + 2 * np.pi])
    if tab.ndim == 1:
        return np.interp(a, A, np.tile(tab, 3))
    return np.stack([np.interp(a, A, np.tile(tab[:, k], 3)) for k in range(tab.shape[1])], 1)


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
        """Tabela [altura][ângulo] lida em cada vértice."""
        a = np.arctan2(V[:, 0], V[:, 2] - s.cz)
        g = np.stack([_volta(t, a) for t in tab], 0)
        k = np.clip((d - FUNDOS[0]) / (FUNDOS[1] - FUNDOS[0]), 0, len(FUNDOS) - 1.001)
        i = k.astype(int)
        j = np.arange(len(V))
        f = (k - i).reshape(-1, *([1] * (g.ndim - 2)))
        return g[i, j] * (1 - f) + g[i + 1, j] * f

    def folga(s, V, d):
        """Quantas vezes o raio do pescoço cada ponto está do eixo: até 1,1 é pele, daí para fora é cabelo ou gola."""
        return np.hypot(V[:, 0], V[:, 2] - s.cz) / s._le(s.raio, V, d)

    def pele(s, m, d):
        """Triângulos que são pescoço de verdade, e não cabelo caído em volta dele."""
        return (s.folga(m['V'], d) < 1.14)[m['I']].all(1)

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
