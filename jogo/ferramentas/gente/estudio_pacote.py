"""Empacota a gente de estúdio para o jogo: uma malha só com todas as peças (tiras prontas para a placa) e as folhas em webp.

python estudio_pacote.py <pasta de trabalho> <assets/gente> [só estas peças…]

Sai estudio.bin (malha e fichas, formato de acervo.py) e estudio-folhas.bin (as imagens grandes, uma atrás da outra, e no fim uma folha
com a versão pequena de todas).
A pasta de trabalho guarda cada peça já construída: apague o arquivo para refazer a peça.
"""

import ctypes, io, os, pickle, sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import acervo  # noqa: E402
import estudio_receitas as receitas  # noqa: E402
from estudio import FORTE  # noqa: E402
from estudio_img import srgb  # noqa: E402

PONTOS = 64  # cantos de tira por pedaço; o pedaço seguinte repete os dois últimos
QUAL = 66  # do webp
MIUDA, COLUNAS, QUAL_MIUDA = 128, 16, 58  # a versão pequena: MINI de src/gente/armario.js
PASSO = 2 / 16383  # posição em 14 bits dentro de 2 m
CANTO = (-1.0, -0.02, -1.0)
MORFOS = ('pisca', 'boca', 'riso', 'bravo', 'triste')
PASSO_MORFO = 0.03 / 127
# Até onde o pano vai em volta do tronco, por altura e direção: é onde a mão para (src/gente/encosto.js).
PERFIL = {'baixo': 0.74, 'passo': 0.04, 'bandas': 17, 'rumos': 32, 'escala': 0.4 / 255}
FORA = {'cima/m-camiseta'}  # a gola fica com um buraco na nuca; a m-babylook faz o papel


def _tira(I, n):
    """Lista de triângulos → uma tira só, com triângulo morto na emenda."""
    import meshoptimizer.optimizer as mo

    lib = mo.lib
    f, lim = lib.meshopt_stripify, lib.meshopt_stripifyBound
    f.restype = lim.restype = ctypes.c_size_t
    lim.argtypes = [ctypes.c_size_t]
    p = ctypes.POINTER(ctypes.c_uint32)
    f.argtypes = [p, p, ctypes.c_size_t, ctypes.c_size_t, ctypes.c_uint32]
    i = np.ascontiguousarray(I, np.uint32).ravel()
    if not len(i):
        return i
    c = lib.meshopt_optimizeVertexCacheStrip
    c.argtypes = [p, p, ctypes.c_size_t, ctypes.c_size_t]
    q = np.zeros_like(i)
    c(q.ctypes.data_as(p), i.ctypes.data_as(p), len(i), n)
    s = np.zeros(lim(len(i)), np.uint32)
    m = f(s.ctypes.data_as(p), q.ctypes.data_as(p), len(q), n, 0)
    return s[:m]


def _completa(s):
    """Enche a tira até fechar o último pedaço; pedaço começa em casa par para o lado de fora não virar."""
    if not len(s):
        return s, 0
    n = max(1, -(-(len(s) - 2) // (PONTOS - 2)))
    return np.concatenate([s, np.full(n * (PONTOS - 2) + 2 - len(s), s[-1], np.uint32)]), n


def _grupo(tipo, M, I):
    """Em que grupo cada triângulo entra: 1 = braço, sapato ou fio solto (o que se desenha à parte)."""
    if tipo == 'cima':
        return (M['O'][:, 4:10].sum(1) > 0.5)[I].all(1)
    return (M['zona'][I] == (1 if tipo == 'baixo' else 3)).all(1)


def _perfil(M):
    """Mede a superfície, não os vértices: nas costas quase não tem vértice."""
    nb, nr = PERFIL['bandas'], PERFIL['rumos']
    T = M['V'][M['I'][(M['O'].argmax(1) <= 2)[M['I']].all(1)]]
    a, b = (np.stack(np.meshgrid(np.arange(9), np.arange(9)), -1).reshape(-1, 2) / 8).T
    a, b = a[a + b <= 1], b[a + b <= 1]
    P = np.einsum('ij,njk->nik', np.stack([a, b, 1 - a - b], 1), T).reshape(-1, 3)
    k = np.round((P[:, 1] - PERFIL['baixo']) / PERFIL['passo']).astype(int)
    r = np.round(np.arctan2(P[:, 0], P[:, 2]) / (2 * np.pi) * nr).astype(int) % nr
    ok = (k >= 0) & (k < nb)
    R = np.zeros((nb, nr))
    np.maximum.at(R, (k[ok], r[ok]), np.hypot(P[ok, 0], P[ok, 2]))
    for q in R:
        tem = np.flatnonzero(q)
        if len(tem):
            q[:] = np.interp(np.arange(nr), tem, q[tem], period=nr)
    return np.round(np.clip(R / PERFIL['escala'], 0, 255)).astype(np.uint8).reshape(1, -1)


def _oct(n):
    n = n / np.abs(n).sum(1, keepdims=True)
    s = np.where(n[:, :2] >= 0, 1, -1)
    q = np.where(n[:, 2:] < 0, (1 - np.abs(n[:, 1::-1])) * s, n[:, :2])
    return np.round(q * 127).astype(np.int8)


def _folha(tipo, f):
    """Cor em cima, máscara embaixo (cabeça: do mesmo tamanho, por causa do fio; roupa: metade)."""
    h, w = f.shape[:2]
    cor = np.clip(srgb(np.clip(f[..., :3] / FORTE, 0, 1)), 0, 1) * 255 + 0.5
    a = Image.fromarray((np.clip(f[..., 3], 0, 1) * 255 + 0.5).astype(np.uint8))
    d = 1 if tipo == 'cabeca' else 2
    o = Image.new('RGB', (w, h + h // d))
    o.paste(Image.fromarray(cor.astype(np.uint8)), (0, 0))
    o.paste(a.resize((w // d, h // d), Image.BOX).convert('RGB'), (0, h))
    b = io.BytesIO()
    o.save(b, 'WEBP', quality=QUAL, method=6)
    return b.getvalue()


def _miudas(fichas, folhas):
    """A versão pequena de todas as peças numa imagem só: o jogo abre sem ter de abrir as grandes.
    Cada peça num ladrilho de 128 x 256, cor em cima e máscara embaixo; ficha['h'] = altura usada da folha (1 = inteira)."""
    A = Image.new('RGB', (COLUNAS * MIUDA, -(-len(fichas) // COLUNAS) * 2 * MIUDA))

    def menor(x, k):
        h, w = x.shape[0] // k, x.shape[1] // k
        return x[: h * k, : w * k].reshape(h, k, w, k, -1).mean((1, 3))

    for i, (ficha, b) in enumerate(zip(fichas, folhas)):
        q = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float64) / 255
        d = 1 if ficha['tipo'] == 'cabeca' else 2
        w = q.shape[1]
        h = q.shape[0] * d // (d + 1)
        k = w // MIUDA
        q = np.where(q <= 0.04045, q / 12.92, ((q + 0.055) / 1.055) ** 2.4)  # a média é a que a placa faria, na máscara também
        cor, masc = (np.clip(srgb(menor(z, k)), 0, 1) for z in (q[:h], q[h:, : w // d]))
        x, y = i % COLUNAS * MIUDA, i // COLUNAS * 2 * MIUDA
        for z, yy in ((cor, y), (masc, y + len(cor))):
            A.paste(Image.fromarray((z * 255 + 0.5).astype(np.uint8)), (x, yy))
        ficha['h'] = h / w
    b = io.BytesIO()
    A.save(b, 'WEBP', quality=QUAL_MIUDA, method=6)
    return b.getvalue()


def peca(args):
    tipo, nome, pasta = args
    arq = os.path.join(pasta, f'{tipo}-{nome}.pkl')
    if not os.path.exists(arq):
        if tipo == 'cabeca':
            from estudio_cabeca import cabeca as faz
        else:
            import estudio

            faz = getattr(estudio, tipo)
        M, f = faz(getattr(receitas, tipo.upper())[nome])
        with open(arq, 'wb') as a:
            pickle.dump((M, f.astype(np.float16)), a)
    with open(arq, 'rb') as a:
        M, f = pickle.load(a)
    V, n = M['V'], len(M['V'])
    tiras = [_tira(I[_grupo(tipo, M, I) == g], n) for I in M['lods'] for g in (0, 1)]
    # o vértice entra na ordem em que a tira de perto passa por ele
    todos = np.concatenate(tiras)
    u, p = np.unique(todos, return_index=True)
    ordem = u[np.argsort(p)]
    novo = np.zeros(n, np.int64)
    novo[ordem] = np.arange(len(ordem))
    ind, lods = [], []
    for s in tiras:
        s, k = _completa(novo[s])
        lods.append([sum(map(len, ind)), k])
        ind.append(s)
    V, N, U = V[ordem], M['N'][ordem], M['U'][ordem].copy()
    h, w = f.shape[:2]
    if h < w:
        U[:, 1] *= h / w  # meia folha: usa só a metade de cima da camada
    O = M['O'][ordem]
    b = np.argsort(-O, 1)[:, :2]
    e = np.take_along_axis(O, b, 1)
    t = e[:, 0] / np.maximum(e.sum(1), 1e-9)
    q = np.round((V - CANTO) / PASSO).astype(np.uint16)
    v = {
        'p': q,
        'n': _oct(N),
        'u': np.round(np.clip(U, 0, 1) * 4095).astype(np.uint16),
        'o': (b[:, 0] | b[:, 1] << 4).astype(np.uint8)[:, None],
        'w': np.round(t * 255).astype(np.uint8)[:, None],
        'z': (M['zona'][ordem] | (M['dedo'][ordem] + 1) << 2).astype(np.uint8)[:, None],
        'd': np.round(np.clip(M['nivel'][ordem], 0, 3) * 20).astype(np.uint8)[:, None],
    }
    ficha = {'id': nome, 'tipo': tipo, 's': int(M['sexo']), 'n': len(ordem), 'lods': lods}
    if tipo == 'cabeca':
        m = np.concatenate([M['morfos'][k][ordem] for k in MORFOS], 1)
        v['m'] = np.round(np.clip(m / PASSO_MORFO, -127, 127)).astype(np.int8)
        ficha['olhos'] = np.round(M['olhos'], 4).tolist()
        c = V[(M['zona'][ordem] == 0) & (V[:, 1] > 1.70)]  # onde o boné assenta
        ficha['cranio'] = np.round([np.abs(c[:, 0]).max(), c[:, 2].max(), c[:, 2].min(), c[:, 1].max()], 4).tolist()
    else:
        v['r'] = _perfil(M)
    ficha['cor'] = {str(k): [round(float(x), 4) for x in (*c, kk)] for k, (c, kk) in M['media'].items()}
    return ficha, v, np.concatenate(ind).astype(np.int64), _folha(tipo, f), M.get('maos')


def principal(pasta, saida, so=()):
    L = [(t, n, pasta) for t in ('cima', 'baixo', 'cabeca') for n in getattr(receitas, t.upper())]
    L = [x for x in L if f'{x[0]}/{x[1]}' not in FORA and (not so or f'{x[0]}/{x[1]}' in so)]
    with ProcessPoolExecutor(4) as ex:
        R = list(ex.map(peca, L))
    fichas, V, ind, folhas, maos, base, nm, o = [], {}, [], [], {}, 0, 0, 0
    for ficha, v, i, img, mao in R:
        ficha |= {'b': base, 'i': o, 'f': [sum(map(len, folhas)), len(img)]}
        if 'm' in v:
            ficha['m'] = nm
            nm += ficha['n']
        if mao and ficha['s'] not in maos:  # junta e eixo de cada dedo, mão do lado +x
            maos[ficha['s']] = [[np.round(np.asarray(x, float), 4).tolist() for x in d] for d in mao[1]]
        for k, x in v.items():
            V.setdefault(k, []).append(x)
        # índice pequeno: quanto falta para o maior já visto; a soma corrida desfaz a diferença que o pacote faz
        q, topo = np.zeros(len(i), np.int64), -1
        for j, x in enumerate(i):
            q[j] = topo + 1 - x
            topo = max(topo, x)
        ind.append(q)
        folhas.append(img)
        fichas.append(ficha)
        base += ficha['n']
        o += len(i)
    V = {k: np.concatenate(x) for k, x in V.items()}
    V['i'] = np.cumsum(np.concatenate(ind)).astype(np.uint16)[:, None]
    miudas = _miudas(fichas, folhas)
    meta = {
        'pecas': fichas,
        'miudas': {'f': [sum(map(len, folhas)), len(miudas)], 'colunas': COLUNAS},
        'maos': maos,
        'passo': PASSO,
        'canto': CANTO,
        'morfo': PASSO_MORFO,
        'forte': FORTE,
        'pontos': PONTOS,
        'perfil': PERFIL,
    }
    a = acervo.grava(os.path.join(saida, 'estudio.bin'), V, meta)
    with open(os.path.join(saida, 'estudio-folhas.bin'), 'wb') as arq:
        arq.write(b''.join([*folhas, miudas]))
    b = sum(map(len, folhas))
    t = {k: sum(len(f) for f, x in zip(folhas, fichas) if x['tipo'] == k) // 1024 for k in ('cima', 'baixo', 'cabeca')}
    print(f'{len(fichas)} peças, {base} vértices, {o} pontos de tira; malha {a // 1024} KB, folhas {b // 1024} KB {t}, pequenas {len(miudas) // 1024} KB')


if __name__ == '__main__':
    principal(sys.argv[1], sys.argv[2], sys.argv[3:])
