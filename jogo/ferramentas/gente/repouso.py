"""Lê um boneco de estúdio (Microsoft Rocketbox, licença MIT) e o põe na pose de repouso do jogo (src/gente/esqueleto.js):
perna reta, braço aberto .62 rad, mão no prolongamento do braço, polegar para a frente.
Quem usa é estudio.py. Os arquivos .glb originais não ficam no repositório: DADOS_ESTUDIO diz onde estão."""

import io, json, os, struct
import numpy as np
from PIL import Image

ONDE = os.environ.get('DADOS_ESTUDIO', '.')
ABRE = 0.62
SK = {
    'quadril': 0.95,
    'cintura': 1.06,
    'peito': 1.19,
    'cabeca': 1.585,
    'ombroY': 1.42,
    'coxaX': 0.095,
    'braco': 0.262,
    'ante': 0.262,
    'z': -0.01,
}
# altura no boneco de estúdio → altura no jogo; o resto do tronco escorrega junto
TRONCO = {
    0: ([0.6, 0.895, 1.015, 1.168, 1.428, 1.521, 1.587, 2.0], [0.69, 0.95, 1.06, 1.19, 1.42, 1.513, 1.585, 1.998]),
    1: ([0.6, 0.923, 1.044, 1.168, 1.380, 1.454, 1.522, 1.95], [0.67, 0.95, 1.06, 1.19, 1.42, 1.505, 1.585, 2.031]),
}
FUNDO = {
    0: ([0.895, 1.168, 1.428, 1.521, 1.587], [0.0, 0.0, 0.015, 0.006, -0.004]),
    1: ([0.923, 1.168, 1.380, 1.454, 1.522], [0.0, -0.004, 0.051, 0.062, 0.062]),
}
LARGO = {0: 1.0, 1: 1.0415}
MORFOS = {
    'pisca': ['AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight'],
    'boca': ['AK_25_JawOpen'],
    'riso': ['AK_44_MouthSmileLeft', 'AK_45_MouthSmileRight', 'AU_06_CheekRaiser'],
    'bravo': ['AU_04_BrowLowerer', 'AK_36_MouthPressLeft', 'AK_37_MouthPressRight'],
    'triste': ['AK_03_BrowInnerUp', 'AK_30_MouthFrownLeft', 'AK_31_MouthFrownRight'],
}

TIPO = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CASAS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(s, nome):
        b = open(os.path.join(ONDE, nome + '.glb'), 'rb').read()
        assert b[:4] == b'glTF', nome
        n = struct.unpack('<I', b[12:16])[0]
        s.j = json.loads(b[20 : 20 + n])
        s.b = memoryview(b)[28 + n :]

    def _le(s, vista, onde, tipo, casas, quantos):
        V = s.j['bufferViews'][vista]
        o = V.get('byteOffset', 0) + onde
        it = np.dtype(tipo).itemsize * casas
        passo = V.get('byteStride', 0) or it
        r = np.frombuffer(s.b, np.uint8, count=passo * (quantos - 1) + it, offset=o)
        return np.lib.stride_tricks.as_strided(r, (quantos, it), (passo, 1)).copy().view(tipo).reshape(-1, casas)

    def vetor(s, i):
        A = s.j['accessors'][i]
        c, t, n = CASAS[A['type']], TIPO[A['componentType']], A['count']
        r = (
            s._le(A['bufferView'], A.get('byteOffset', 0), t, c, n)
            if 'bufferView' in A
            else np.zeros((n, c), t)
        )
        if 'sparse' in A:
            q = A['sparse']
            I, W = q['indices'], q['values']
            ii = s._le(I['bufferView'], I.get('byteOffset', 0), TIPO[I['componentType']], 1, q['count']).ravel()
            r[ii] = s._le(W['bufferView'], W.get('byteOffset', 0), t, c, q['count'])
        if A.get('normalized') and t != np.float32:
            r = r.astype(np.float32) / np.iinfo(t).max
        return r

    def imagem(s, i):
        V = s.j['bufferViews'][s.j['images'][i]['bufferView']]
        o = V.get('byteOffset', 0)
        return Image.open(io.BytesIO(bytes(s.b[o : o + V['byteLength']])))


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def _quadro(d, f):
    """Base ortonormal: ao longo do osso, para a frente, e o lado."""
    d = _unit(d)
    f = _unit(f - np.dot(f, d) * d)
    return np.stack([d, f, np.cross(d, f)], 1)


class Braco:
    """Leva um pedaço reto (osso de P a Q) para o lugar dele no repouso do jogo."""

    def __init__(s, P, Q, frente, P2, D, comp, lado):
        s.P, s.P2 = P, P2
        s.A = _quadro(Q - P, frente)
        s.B = _quadro(D, np.array([0.0, 0, 1]))
        s.e = np.array([comp / np.linalg.norm(Q - P), lado, lado])

    def ponto(s, V):
        return s.P2 + ((V - s.P) @ s.A * s.e) @ s.B.T

    def direcao(s, N):
        return _unit((N @ s.A / s.e) @ s.B.T)


def le(nome):
    """Tudo de um boneco, já no repouso do jogo: {corpo|cabeca|fio|outros: malha}, texturas, junta das mãos e dos olhos."""
    g = Glb(nome)
    sexo = 1 if 'female' in nome and 'police' not in nome else 0
    pele = g.j['skins'][0]
    B = np.linalg.inv(
        g.vetor(pele['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(np.float64)
    )
    nomes = [g.j['nodes'][k]['name'].replace('Bip01 ', '') for k in pele['joints']]
    J = {n: B[i][:3, 3] for i, n in enumerate(nomes)}
    lado = LARGO[sexo]
    ty, tk = TRONCO[sexo]
    zy, zk = FUNDO[sexo]
    pernaY = ([0, 0.102, J['L Calf'][1], J['L Thigh'][1], 1.2], None)
    pernaK = [0, 0.102, 0.518, SK['quadril'], SK['quadril'] + (1.2 - J['L Thigh'][1])]
    ox = J['L UpperArm'][0] * lado

    def tronco(V):
        return np.stack([V[:, 0] * lado, np.interp(V[:, 1], ty, tk), V[:, 2] * lado + np.interp(V[:, 1], zy, zk)], 1)

    def perna(V, s):
        H, C, P = (J[('L ' if s > 0 else 'R ') + n] for n in ('Thigh', 'Calf', 'Foot'))
        y = [P[1], C[1], H[1]]
        ax = np.interp(V[:, 1], y, [P[0], C[0], H[0]])
        az = np.interp(V[:, 1], y, [P[2], C[2], H[2]])
        return np.stack(
            [s * SK['coxaX'] + (V[:, 0] - ax) * lado, np.interp(V[:, 1], pernaY[0], pernaK), (V[:, 2] - az) * lado], 1
        )

    bracos = {}
    for s, l in ((1, 'L '), (-1, 'R ')):
        S, E, W, M = (J[l + n] for n in ('UpperArm', 'Forearm', 'Hand', 'Finger2'))
        D = np.array([s * np.sin(ABRE), -np.cos(ABRE), 0])
        Z = np.array([0, 0, 1.0])
        S2 = np.array([s * ox, SK['ombroY'], SK['z']])
        E2 = S2 + D * SK['braco']
        W2 = E2 + D * SK['ante']
        bracos[s] = [
            Braco(S, E, Z, S2, D, SK['braco'], lado),
            Braco(E, W, Z, E2, D, SK['ante'], lado),
            Braco(W, M, J[l + 'Finger1'] - J[l + 'Finger4'], W2, D, np.linalg.norm(M - W) * lado, lado),
        ]

    # cada junta do boneco: que função a leva, e quanto pesa em cada um dos 16 ossos do jogo
    G = np.zeros((len(nomes), 16))
    onde = []
    dedo = np.zeros((len(nomes), 2))
    dedo[:, 0] = -1
    for i, n in enumerate(nomes):
        s = -1 if n.startswith('R ') else 1
        q = 0 if s > 0 else 3
        k = n[2:] if n[:2] in ('L ', 'R ') else n
        if n in ('Pelvis', 'Spine', 'Spine1', 'Spine2'):
            onde.append('T')
            G[i, {'Pelvis': 0, 'Spine': 1}.get(n, 2)] = 1
        elif k == 'Clavicle':
            onde.append('T')
            G[i, 2] = 1
        elif n == 'Neck':
            onde.append('T')
            G[i, 2] = G[i, 3] = 0.5
        elif k in ('Thigh', 'Calf', 'Foot', 'Toe0'):
            onde.append(('P', s))
            G[i, {'Thigh': 10, 'Calf': 11}.get(k, 12) + q] = 1
        elif k in ('UpperArm', 'Forearm') or k == 'Hand' or k.startswith('Finger'):
            onde.append(('B', s, {'UpperArm': 0, 'Forearm': 1}.get(k, 2)))
            G[i, {'UpperArm': 4, 'Forearm': 5}.get(k, 6) + q] = 1
            if k.startswith('Finger'):
                dedo[i] = [int(k[6]), 1 + (int(k[7]) if len(k) > 7 else 0)]
        else:  # cabeça e músculos do rosto
            onde.append('T')
            G[i, 3] = 1

    def leva(V, N, Jt, Wt):
        P = np.zeros_like(V)
        Q = np.zeros_like(V)
        t = tronco(V)
        ps = {s: perna(V, s) for s in (1, -1)}
        bs = {(s, k): (b.ponto(V), b.direcao(N)) for s in bracos for k, b in enumerate(bracos[s])}
        for c in range(Jt.shape[1]):
            for i in np.unique(Jt[:, c]):
                m = (Jt[:, c] == i) & (Wt[:, c] > 0)
                if not m.any():
                    continue
                o = onde[i]
                w = Wt[m, c][:, None]
                if o == 'T':
                    P[m] += t[m] * w
                    Q[m] += N[m] * w
                elif o[0] == 'P':
                    P[m] += ps[o[1]][m] * w
                    Q[m] += N[m] * w
                else:
                    P[m] += bs[o[1:]][0][m] * w
                    Q[m] += bs[o[1:]][1][m] * w
        return P, _unit(Q)

    alvos = g.j['meshes'][0].get('extras', {}).get('targetNames', [])
    r = {'nome': nome, 'sexo': sexo, 'ox': ox, 'malhas': {}, 'olho': tronco(np.stack([J['LEye'], J['REye']]))}
    maos = {}
    for s, l in ((1, 'L '), (-1, 'R ')):
        b = bracos[s][2]
        maos[s] = [
            [b.ponto(J[l + 'Finger' + str(d) + x][None])[0] for x in ('', '1', '2')]
            + [_unit((B[nomes.index(l + 'Finger' + str(d))][:3, 2] @ b.A) @ b.B.T)]
            for d in range(5)
        ]
    r['maos'] = maos
    for q in g.j['meshes'][0]['primitives']:
        a = q['attributes']
        mt = g.j['materials'][q['material']]
        cor = mt.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        V = g.vetor(a['POSITION']).astype(np.float64)
        N = g.vetor(a['NORMAL']).astype(np.float64)
        Jt = g.vetor(a['JOINTS_0']).astype(int)
        Wt = g.vetor(a['WEIGHTS_0']).astype(np.float64)
        Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-9)
        P, Q = leva(V, N, Jt, Wt)
        O = np.einsum('vc,vcb->vb', Wt, G[Jt])
        d = dedo[Jt]
        # dedo de quem pesa mais; quanto cada falange anda (0 na palma, 3 na ponta)
        pd = np.stack([(Wt * (d[..., 0] == f)).sum(1) for f in range(5)], 1)
        qual = pd.argmax(1)
        nivel = (Wt * d[..., 1] * (d[..., 0] == qual[:, None])).sum(1)
        m = {
            'V0': V,
            'V': P,
            'N': Q,
            'U': g.vetor(a['TEXCOORD_0']).astype(np.float64),
            'O': O,
            'dedo': np.where(pd.max(1) > 0.02, qual, -1),
            'nivel': nivel,
            'I': g.vetor(q['indices']).astype(np.int64).reshape(-1, 3),
            'imagem': g.imagem(g.j['textures'][cor['index']]['source']) if cor else None,
            'material': mt['name'],
            'morfos': {},
        }
        for k, L in MORFOS.items():
            d = np.zeros_like(V)
            for n in L:
                if n in alvos and 'targets' in q:
                    d += g.vetor(q['targets'][alvos.index(n)]['POSITION'])
            m['morfos'][k] = d * lado
        t = mt['name'].lower()
        k = 'cabeca' if 'head' in t else 'fio' if 'opac' in t else 'corpo' if 'body' in t else mt['name']
        r['malhas'][k] = m
    return r


def glb(arq, malhas):
    """Para conferir a olho: malhas = [(V, N, U, I, imagem PIL)]."""
    j = {
        'asset': {'version': '2.0'},
        'scene': 0,
        'scenes': [{'nodes': list(range(len(malhas)))}],
        'nodes': [{'mesh': i, 'name': 'm%d' % i} for i in range(len(malhas))],
        'meshes': [],
        'materials': [],
        'textures': [],
        'images': [],
        'accessors': [],
        'bufferViews': [],
    }
    b = b''

    def poe(x):
        nonlocal b
        b += b'\0' * (-len(b) % 4)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(x)})
        b += x
        return len(j['bufferViews']) - 1

    def acc(a, tipo, comp):
        d = {'bufferView': poe(a.tobytes()), 'componentType': comp, 'count': len(a), 'type': tipo}
        if tipo == 'VEC3':
            d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        j['accessors'].append(d)
        return len(j['accessors']) - 1

    for i, (V, N, U, I, im) in enumerate(malhas):
        f = io.BytesIO()
        im.save(f, 'PNG')
        j['images'].append({'bufferView': poe(f.getvalue()), 'mimeType': 'image/png'})
        j['textures'].append({'source': i})
        mt = {'pbrMetallicRoughness': {'baseColorTexture': {'index': i}, 'metallicFactor': 0, 'roughnessFactor': 0.8}}
        if im.mode == 'RGBA':
            mt.update(alphaMode='MASK', alphaCutoff=0.4, doubleSided=True)
        j['materials'].append(mt)
        at = {
            'POSITION': acc(V.astype('<f4'), 'VEC3', 5126),
            'NORMAL': acc(N.astype('<f4'), 'VEC3', 5126),
            'TEXCOORD_0': acc(U.astype('<f4'), 'VEC2', 5126),
        }
        j['meshes'].append(
            {'primitives': [{'attributes': at, 'indices': acc(I.astype('<u4').ravel(), 'SCALAR', 5125), 'material': i}]}
        )
    b += b'\0' * (-len(b) % 4)
    j['buffers'] = [{'byteLength': len(b)}]
    h = json.dumps(j).encode()
    h += b' ' * (-len(h) % 4)
    open(arq, 'wb').write(
        b'glTF'
        + struct.pack('<II', 2, 28 + len(h) + len(b))
        + struct.pack('<I', len(h))
        + b'JSON'
        + h
        + struct.pack('<I', len(b))
        + b'BIN\0'
        + b
    )
