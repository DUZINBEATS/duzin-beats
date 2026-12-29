"""Cabeças: mistura rostos do acervo pela folha (nariz, olho e boca caem no mesmo ponto em todo mundo do mesmo sexo),
corta no anel do pescoço e deixa o cabelo separado para mudar de cor."""

import numpy as np
from estudio import FONTE, _alastra, _pele_do_rosto, _razao, metros, pescoco
from estudio_img import ilhas, le_linear, risca, separa
from estudio_malha import corta, costura, do_plano, so, solda, suave, un
from repouso import le
from scipy import ndimage as nd

MAPA = 768
# onde fica cada parte do rosto na folha: meio, meia largura, meia altura e quanto demora para sumir
PARTE = {
    'olhos': (0.5, 0.245, 0.150, 0.062, 0.035),
    'nariz': (0.5, 0.325, 0.040, 0.045, 0.028),
    'boca': (0.5, 0.405, 0.075, 0.034, 0.028),
    'queixo': (0.5, 0.485, 0.230, 0.055, 0.045),
}


def peso(parte, u, v):
    """1 no meio da parte, 0 longe dela."""
    x, y, a, b, f = PARTE[parte]
    d = np.maximum(np.abs(u - x) - a, 0) ** 2 + np.maximum(np.abs(v - y) - b, 0) ** 2
    return 1 - suave(0, f, np.sqrt(d))


def _rosto(m):
    """O pedaço da folha que tem o nariz."""
    il = ilhas(m['I'], len(m['V']))
    V = m['V']
    return il, il[int(np.argmax(np.where((V[:, 1] > 1.6) & (V[:, 1] < 1.7), V[:, 2], -9)))]


class Rosto:
    """Relevo, cor e caretas de uma pessoa do acervo, lidos pela folha."""

    def __init__(s, nome):
        r = le(nome)
        s.m = r['malhas']['cabeca']
        il, f = _rosto(s.m)
        I = s.m['I'][il[s.m['I'][:, 0]] == f]
        T, B = risca(s.m['U'], I, MAPA, 0.02)
        s.ok = T >= 0
        s.T, s.B, s.I = T, B, I
        s.cor = le_linear(s.m['imagem'].convert('RGB'), FONTE)
        s.tom = _pele_do_rosto(s.cor, s.m)
        s.P = s.mapa(s.m['V'])

    def mapa(s, campo):
        a = np.zeros((MAPA, MAPA, 3), np.float32)
        a[s.ok] = (campo[s.I[s.T[s.ok]]] * s.B[s.ok][..., None]).sum(1)
        return _alastra(a, s.ok)

    @staticmethod
    def olha(a, U):
        c = np.array([U[:, 1] * MAPA - 0.5, U[:, 0] * MAPA - 0.5])
        return np.stack([nd.map_coordinates(a[..., k], c, order=1, mode='nearest') for k in range(3)], 1)


def _normais(V, I, r):
    """Normal suave de cada vértice; r junta quem está no mesmo lugar."""
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    n = np.zeros((r.max() + 1, 3))
    for k in range(3):
        np.add.at(n, r[I[:, k]], f)
    return un(n)[r]


def mistura(rec):
    """Malha e folha de cor (linear) de uma pessoa que não existe."""
    b = Rosto(rec['base'])
    m = dict(b.m)
    il, f = _rosto(m)
    q = il == f
    U = m['U'][q]
    V = m['V'].copy()
    mor = {k: d.copy() for k, d in m['morfos'].items()}
    y, x = (np.mgrid[0:FONTE, 0:FONTE] + 0.5) / FONTE
    L = np.log(np.maximum(b.cor, 0.002))
    baixo = lambda a: np.stack([nd.gaussian_filter(a[..., k], FONTE * 0.045) for k in range(3)], 2)
    for parte in PARTE:
        if parte not in rec:
            continue
        d = Rosto(rec[parte])
        w = peso(parte, U[:, 0], U[:, 1])[:, None]
        V[q] += (d.olha(d.P, U) - b.olha(b.P, U)) * w * rec.get('forca', 1.0)
        for k in mor:
            mor[k][q] = mor[k][q] * (1 - w) + d.olha(d.mapa(d.m['morfos'][k]), U) * w
        # a cor do doador vai para o tom da base; a luz larga também, menos quando o que se quer é a barba dele
        D = np.log(np.maximum(d.cor, 0.002)) - np.log(d.tom) + np.log(b.tom)
        if not (parte == 'queixo' and rec.get('barba')):
            D = D + (baixo(L) - baixo(D)) * 0.85
        W = peso(parte, x, y)[..., None]
        L = L * (1 - W) + D * W
    r = solda(m['V'])
    muda = np.linalg.norm(V - m['V'], axis=1) > 1e-5
    N = _normais(V, m['I'], r)
    velha = _normais(m['V'], m['I'], r)
    # só troca a diferença: a normal original tem capricho que a conta não tem
    m['N'] = np.where(muda[:, None], un(m['N'] + N - velha), m['N'])
    # dente e língua acompanham o lábio
    if 'boca' in rec or 'queixo' in rec:
        lab = q & (np.abs(m['U'][:, 0] - 0.5) < 0.05) & (np.abs(m['U'][:, 1] - 0.405) < 0.03)
        dentro = ~q & (np.abs(m['V'][:, 0]) < 0.04) & (np.abs(m['V'][:, 1] - 1.615) < 0.03) & (m['V'][:, 2] > 0.05)
        V[dentro] += (V[lab] - m['V'][lab]).mean(0)
    m['V'] = V
    m['morfos'] = mor
    return m, np.exp(L), b.tom, il, f


def _estica_rosto(U):
    """O miolo do rosto ganha mais pontos da folha que a nuca. Cresce sempre, para dar para voltar."""
    x = U[:, 0] - 0.5
    X = 0.5 + np.sign(x) * (np.abs(x) * 0.62 + 0.085 * np.tanh(np.abs(x) / 0.13) * 1.35)
    y = U[:, 1] - 0.33
    Y = 0.33 + y * 0.72 + 0.075 * np.tanh(y / 0.14)
    return np.stack([X, Y], 1)


def cabeca(rec, monta, trava):
    """Uma cabeça pronta: (malha com LOD e caretas, folha) e, se tiver, a peça de fios soltos."""
    r = le(rec['base'])
    sx = r['sexo']
    m, cor, tom, il, f = mistura(rec)
    n = il.max() + 1
    pc = pescoco(sx)
    # fora do rosto: olho, boca por dentro e mecha de cabelo modelada
    propria = np.zeros(n, bool)
    for i in range(n):
        c = m['V'][il == i].mean(0)
        if i != f and c[2] > 0.045 and 1.58 < c[1] < 1.70 and abs(c[0]) < 0.05:
            propria[i] = True
    zona = np.where(propria[il], 2, 0)
    m = {**m, 'zona': zona, 'ilha': il}
    # pele × cabelo
    T, B = risca(m['U'], m['I'], FONTE, 0.02)
    ok = T >= 0
    P = np.zeros((FONTE, FONTE, 3), np.float32)
    P[ok] = (m['V'][m['I'][T[ok]]] * B[ok][..., None]).sum(1)
    ip = np.where(ok, il[m['I'][T, 0]], -1)
    rosto = ip == f
    y, x = (np.mgrid[0:FONTE, 0:FONTE] + 0.5) / FONTE
    calota = rosto & ((P[..., 1] > 1.735) | (P[..., 2] < 0.03))
    frente = rosto & (P[..., 2] > 0.07) & (P[..., 1] < 1.73)
    nuca = rosto & (P[..., 1] < 1.60)
    if rec.get('careca'):
        A = rosto
    else:
        A = separa(cor, calota & ~nuca, frente & (P[..., 1] > 1.6), calota & (P[..., 1] > 1.79)) | (rosto & ~calota) | nuca
    grupo = np.where(ok & (ip >= 0), np.where(propria[np.maximum(ip, 0)], 2, 0), 0)
    A &= grupo == 0
    R, media = _razao(cor, A, grupo, ok)
    media['pele'] = (tom, media['pele'][1])
    R[A] *= (cor[A].mean(0) / tom)
    src = np.concatenate([_alastra(np.minimum(R, 2.5), ok), _alastra(A.astype(np.float32), ok)[..., None]], 2)
    # corta só o tubo do pescoço; cabelo que desce fica inteiro
    d = do_plano(m, sx)
    pele = pc.pele(m, d)
    tubo = pc.ajusta(so(m, pele | (d[m['I']].min(1) >= 0)), m)
    tubo = corta(tubo, do_plano(tubo, sx))
    resto = ~pele & (d[m['I']].min(1) < 0) & _e_cabelo(m, src)
    peca = costura([tubo, so(m, resto)]) if resto.any() else tubo
    return peca, src, media, r


def _e_cabelo(m, src):
    u = (m['U'][m['I']].mean(1) * FONTE).astype(int).clip(0, FONTE - 1)
    return src[u[:, 1], u[:, 0], 3] < 0.5
