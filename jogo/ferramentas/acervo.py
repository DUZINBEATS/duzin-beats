"""Pacote de dados do jogo: cabeçalho JSON + vetores (diferença entre vizinhos, bytes separados por casa), tudo comprimido.
Quem lê é src/nucleo/acervo.js."""

import json, struct, zlib
import numpy as np

TIPOS = {'int8': 'i1', 'uint8': 'u1', 'int16': 'i2', 'uint16': 'u2', 'uint32': 'u4', 'float32': 'f4'}


def _dif(a):
    a = a.reshape(len(a), -1)
    d = a.copy()
    d[1:] = (a[1:].astype(np.int64) - a[:-1].astype(np.int64)).astype(a.dtype)
    return d


def grava(arq, vetores, meta=None):
    """vetores: {nome: vetor numpy}. Inteiros viram diferença da linha anterior; bytes de mesma casa ficam juntos."""
    cab, dados, o = {'meta': meta or {}, 'v': {}}, [], 0
    for n, a in vetores.items():
        a = np.ascontiguousarray(a)
        t = a.dtype.name
        assert t in TIPOS, (n, t)
        b = _dif(a) if t != 'float32' else a.reshape(len(a), -1)
        q = np.frombuffer(b.T.tobytes(), np.uint8).reshape(-1, b.dtype.itemsize).T.tobytes()
        cab['v'][n] = [TIPOS[t], int(len(a)), int(b.shape[1]), o]
        dados.append(q)
        o += len(q)
    j = json.dumps(cab, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    r = c.compress(struct.pack('<I', len(j)) + j + b''.join(dados)) + c.flush()
    open(arq, 'wb').write(r)
    return len(r)


def abre(arq):
    """O contrário de grava: (meta, {nome: vetor})."""
    d = zlib.decompress(open(arq, 'rb').read(), -15)
    n = struct.unpack('<I', d[:4])[0]
    cab, c, v = json.loads(d[4 : 4 + n]), d[4 + n :], {}
    for nome, (t, linhas, col, o) in cab['v'].items():
        dt = np.dtype('<' + t)
        q = np.frombuffer(c, np.uint8, linhas * col * dt.itemsize, o).reshape(dt.itemsize, -1).T
        a = np.frombuffer(q.tobytes(), dt).reshape(col, linhas).T
        v[nome] = a.copy() if t == 'f4' else np.cumsum(a, 0, dtype=dt)
    return cab['meta'], v


def ordena(V, I):
    """Reordena para o cache da placa e para os vizinhos ficarem parecidos (comprime melhor). Devolve (ordem dos vértices, índices)."""
    import meshoptimizer as mo

    i = np.ascontiguousarray(I, np.uint32).ravel()
    d = np.zeros_like(i)
    mo.optimize_vertex_cache(d, i, vertex_count=len(V))
    novo = np.full(len(V), -1, np.int64)
    u, p = np.unique(d, return_index=True)
    o = u[np.argsort(p)]
    novo[o] = np.arange(len(o))
    return o, novo[d].reshape(-1, 3)


def quantiza(x, bits=16):
    """Para inteiro com sinal, guardando a escala: x ≈ q * passo + base."""
    lo, hi = x.min(0), x.max(0)
    base = (lo + hi) / 2
    m = 2 ** (bits - 1) - 1
    passo = np.maximum((hi - lo) / 2, 1e-9) / m
    return np.round((x - base) / passo).astype(np.int16 if bits == 16 else np.int8), base.tolist(), passo.tolist()


def direcao(n):
    return np.round(np.clip(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), -1, 1) * 127).astype(
        np.int8
    )
