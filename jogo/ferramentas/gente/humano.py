"""Monta corpos a partir dos dados do MakeHuman (malha base, formas e roupas em CC0, domínio público).
Os dados vêm do pacote npm ara3d-data 1.4.0 (`npm pack ara3d-data@1.4.0`); a pasta `assets` vai em DADOS_MH."""

import gzip, json, os, struct
import numpy as np

A = os.environ.get('DADOS_MH', '')
_cache = {}


def pacote(f):
    if f in _cache:
        return _cache[f]
    b = gzip.decompress(open(os.path.join(A, f), 'rb').read())
    assert b[:4] == b'MHP1'
    n = struct.unpack('<I', b[4:8])[0]
    h = json.loads(b[8 : 8 + n])
    o = 8 + n
    o += (4 - o % 4) % 4
    r = {'meta': h['meta']}
    T = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Int32Array': '<i4'}
    for a in h['arrays']:
        r[a['name']] = np.frombuffer(b, T[a['type']], a['length'], o + a['offset'])
    _cache[f] = r
    return r


BASE = lambda: pacote('base.pack')


def _alvos():
    if 'alvos' not in _cache:
        t = pacote('targets.pack')
        f = lambda e: (t[e + 'lo'].astype(np.uint16) | (t[e + 'hi'].astype(np.uint16) << 8)).astype(np.int16)
        _cache['alvos'] = (t['meta']['targets'], t['idx'], np.stack([f('x'), f('y'), f('z')], 1))
    return _cache['alvos']


def alvo(nome):
    m, idx, d = _alvos()
    o, n, e = m[nome]
    return np.cumsum(idx[o : o + n].astype(np.int64)), np.cumsum(d[o : o + n].astype(np.int64), 0) * e


def _mistura(v):  # 0..1 em volta de .5 → (mín, médio, máx)
    return (max(0, 1 - 2 * v), 1 - abs(2 * v - 1), max(0, 2 * v - 1))


def corpo(
    sexo='male',
    idade=0.5,
    musculo=0.5,
    peso=0.5,
    altura=0.5,
    proporcao=0.6,
    etnia=(0.5, 0.1, 0.4),
    busto=0.5,
    extras=None,
):
    """Malha base (19158 vértices, em metros) com as formas somadas. idade: .5 = 25 anos, 1 = 90. etnia: africana, asiática, caucasiana."""
    P = BASE()['positions'].reshape(-1, 3).astype(np.float64).copy()
    m, *_ = _alvos()

    def soma(n, w):
        if w > 1e-4 and n in m:
            i, d = alvo(n)
            P[i] += d * w

    ids = [('child', max(0, 1 - 2 * idade)), ('young', 1 - abs(2 * idade - 1)), ('old', max(0, 2 * idade - 1))]
    sexos = [(sexo, 1)] if isinstance(sexo, str) else list(zip(('male', 'female'), sexo))
    e = np.array(etnia) / sum(etnia)
    for s, ws in sexos:
        for a, wa in ids:
            for k, nome in enumerate(('african', 'asian', 'caucasian')):
                soma(f'macrodetails/{nome}-{s}-{a}', ws * wa * e[k])
            for u, wu in zip(('minmuscle', 'averagemuscle', 'maxmuscle'), _mistura(musculo)):
                for g, wg in zip(('minweight', 'averageweight', 'maxweight'), _mistura(peso)):
                    w = ws * wa * wu * wg
                    c = f'{s}-{a}-{u}-{g}'
                    soma('macrodetails/universal-' + c, w)
                    h = 2 * altura - 1
                    soma(f'macrodetails/height/{c}-' + ('maxheight' if h > 0 else 'minheight'), w * abs(h))
                    q = 2 * proporcao - 1
                    soma(
                        f'macrodetails/proportions/{c}-' + ('idealproportions' if q > 0 else 'uncommonproportions'),
                        w * abs(q),
                    )
                    if s == 'female':
                        b = 2 * busto - 1
                        soma(f'breast/{c}-' + ('maxcup' if b > 0 else 'mincup') + '-averagefirmness', w * abs(b))
    for n, w in (extras or {}).items():
        lados = [n] if '*' not in n else [n.replace('*', 'l'), n.replace('*', 'r')]
        for q in lados:
            assert q in m, q
            soma(q, w)
    return P * 0.1


def veste(arquivo, P):
    """Peça de roupa/cabelo ajustada a este corpo: vértices, faces (quads), uv, vértices do corpo que ela esconde."""
    p = pacote(f'proxies/{arquivo}.pack')
    r = p['refs'].reshape(-1, 3)
    w = p['weights'].reshape(-1, 3).astype(np.float64)
    e = [
        abs(P[q[0], k] - P[q[1], k]) * 10 / q[2] if q else 1.0
        for k, q in enumerate(p['meta'].get('scale') or [None] * 3)
    ]
    V = (P[r] * w[:, :, None]).sum(1) + p['offsets'].reshape(-1, 3) * np.array(e) * 0.1
    return dict(
        V=V,
        tam=p['faceSizes'],
        F=p['faceVerts'],
        FT=p['faceUVs'],
        uv=p['uvs'].reshape(-1, 2),
        some=p['deleteVerts'],
        refs=r,
        w=w,
        meta=p['meta'],
    )


def pele():
    """Faces da pele (sem os cubinhos auxiliares): lista de quads com uv."""
    b = BASE()
    F = b['faceVerts'].reshape(-1, 4)
    FT = b['faceUVs'].reshape(-1, 4)
    ok = (F < 13380).all(1)
    return F[ok], FT[ok], b['uvs'].reshape(-1, 2)


def juntas(P):
    m = BASE()['meta']
    return {n: P[i].mean(0) for n, i in m['joints'].items()}


def pesos():
    """(19158, 163) pesos por osso do MakeHuman e o nome de cada osso."""
    b = BASE()
    n = b['meta']['vertexCount']
    W = np.zeros((n, len(b['meta']['bones'])), np.float32)
    o = b['wOff']
    q = np.repeat(np.arange(n), np.diff(o).astype(int))
    W[q, b['wBone']] = b['wVal']
    return W, [x['name'] for x in b['meta']['bones']]
