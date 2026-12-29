"""Cabeças da gente de estúdio. Mistura rostos do acervo pela folha (nariz, olho e boca caem no mesmo ponto em todo mundo
do mesmo sexo), corta no anel do pescoço e junta pele, olho, boca, cabelo modelado e fios soltos numa malha e numa folha só."""

from functools import lru_cache

import numpy as np
from estudio import FONTE, FORTE, _alastra, _alisa, _pele_do_rosto, monta, pescoco
from estudio_img import ilhas, le_linear, risca, separa
from estudio_malha import corta, costura, do_plano, poupa, so, solda, suave, un
from repouso import le
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

MAPA = 768
PELO, OLHO, FIO = 0, 2, 3  # zona de cada vértice: cabelo ou pele, cor própria (olho e dente), fio com transparência
# onde fica cada parte do rosto na folha: meio, meia largura, meia altura e quanto demora para sumir
PARTE = {
    'olhos': (0.5, 0.262, 0.118, 0.044, 0.030),
    'nariz': (0.5, 0.325, 0.040, 0.045, 0.028),
    'boca': (0.5, 0.405, 0.075, 0.034, 0.028),
    'queixo': (0.5, 0.485, 0.230, 0.055, 0.045),
}
# de quem é a íris; os olhos têm a mesma folha nos dois sexos
IRIS = {
    'castanho': 'male-adult-07',
    'escuro': 'female-party-02',
    'mel': 'business-female-04',
    'verde': 'male-adult-01',
    'azul': 'female-adult-12',
}


def peso(parte, u, v):
    """1 no meio da parte, 0 longe dela."""
    x, y, a, b, f = PARTE[parte]
    d = np.maximum(np.abs(u - x) - a, 0) ** 2 + np.maximum(np.abs(v - y) - b, 0) ** 2
    return 1 - suave(0, f, np.sqrt(d))


def _pedaco(m):
    """Número do pedaço de cada vértice e qual deles é o rosto (o que tem o nariz)."""
    il = ilhas(m['I'], len(m['V']))
    V = m['V']
    return il, il[int(np.argmax(np.where((V[:, 1] > 1.6) & (V[:, 1] < 1.7), V[:, 2], -9)))]


def _onde(m, cor, careca=False, franja=False, preso=False):
    """Pele contra cabelo na folha de uma cabeça, e que pedaço é cada ponto."""
    il, f = _pedaco(m)
    n = il.max() + 1
    propria = np.zeros(n, bool)  # olho, dente e língua
    for i in range(n):
        c = m['V'][il == i].mean(0)
        propria[i] = i != f and c[2] > 0.045 and 1.58 < c[1] < 1.70 and abs(c[0]) < 0.05
    T, B = risca(m['U'], m['I'], FONTE, 0.02)
    ok = T >= 0
    P = np.zeros((FONTE, FONTE, 3), np.float32)
    P[ok] = (m['V'][m['I'][T[ok]]] * B[ok][..., None]).sum(1)
    ip = np.where(ok, il[m['I'][T, 0]], -1)
    rosto = ip == f
    if careca:
        return il, propria, ok, ip, rosto, rosto
    y, z, x = P[..., 1], P[..., 2], np.abs(P[..., 0])
    v, u = (np.mgrid[0:FONTE, 0:FONTE] + 0.5) / FONTE
    # amostra certa de pele: bochecha, nariz e meio da testa; de cabelo: atrás da cabeça (nem careca de coroa perde) e as mechas
    pele = rosto & (z > 0.055) & (((v > 0.30) & (v < 0.37)) | ((v > 0.165) & (v < 0.195) & (x < 0.03))) & (x < 0.055)
    mecha = ok & ~rosto & ~propria[np.maximum(ip, 0)]
    pelo = (rosto & (z < -0.035) & (y > 1.66) & (y < 1.77)) | mecha
    # sobrancelha, olho, boca e barba escurecem a pele, mas são pele
    miolo = (np.abs(u - 0.5) < 0.14) & (v > (0.235 if franja else 0.19)) & (v < 0.47)
    miolo |= (z > 0.0) & (y < 1.685) & ~((x > 0.062) & (y > 1.638)) if m['homem'] else (z > 0.01) & (y < 1.60) & (x < 0.055)
    if franja:  # a franja pintada desce pela testa: o escuro que emenda no cabelo de cima não é sobrancelha
        esc = rosto & (nd.gaussian_filter(cor.mean(2), 1.2) < np.median(cor[pele].mean(1)) * 0.5)
        g = nd.label(nd.binary_erosion(esc, iterations=2))[0]
        g = np.isin(g, np.setdiff1d(g[~miolo & (v < 0.22)], [0]))
        miolo &= ~(nd.binary_dilation(g, iterations=4) & esc & (v < 0.285))
    A = separa(cor, (rosto & ~miolo) | pele | mecha, pele, pelo)
    if preso:  # cabelo curto ou amarrado: da base da orelha para baixo é tudo nuca
        miolo |= y < 1.632
    return il, propria, ok, ip, rosto, rosto & (A | miolo)


def _mistura_borda(cor, rosto, A):
    """Na linha do cabelo cada ponto é um pouco pele, um pouco fio: diz quanto (1 pele, 0 cabelo)."""
    l = np.log(np.maximum(cor.mean(2), 0.002))
    p, h = rosto & A, rosto & ~A

    def miolo(q, some, raio):
        """Luz de cada lado, medida longe da linha, e onde essa medida vale."""
        q = nd.binary_erosion(q, iterations=some).astype(np.float32)
        w = nd.gaussian_filter(q, raio)
        return nd.gaussian_filter(l * q, raio) / np.maximum(w, 1e-5), w > 1e-3

    lp, tp = miolo(p, 5, 11)
    lh, th = miolo(h, 24, 26)  # o cabelo nasce ralo: só vale medir bem para dentro
    beira = nd.binary_dilation(p, iterations=9) & nd.binary_dilation(h, iterations=9)
    beira |= h & nd.binary_dilation(p, iterations=30)
    beira &= tp & th
    vale = np.clip((lp - lh - 0.35) / 0.4, 0, 1)  # loiro na pele clara: a luz não separa, só amacia
    a = np.clip((np.exp(l) - np.exp(lh)) / np.maximum(np.exp(lp) - np.exp(lh), 1e-3), 0, 1)
    macia = nd.gaussian_filter(A.astype(np.float32), 2.2)
    return np.where(beira, nd.gaussian_filter(a * vale + macia * (1 - vale), 0.6), A.astype(np.float32))


class Rosto:
    """Relevo, cor e caretas de uma pessoa do acervo, lidos pela folha."""

    @staticmethod
    @lru_cache(16)
    def de(nome, careca=False, franja=False, preso=False):
        return Rosto(nome, careca, franja, preso)

    def __init__(s, nome, careca, franja, preso):
        r = le(nome)
        s.m = {**r['malhas']['cabeca'], 'homem': r['sexo'] == 0}
        s.cor = le_linear(s.m['imagem'].convert('RGB'), FONTE)
        s.f = _pedaco(s.m)[1]
        s.il, s.propria, s.ok, s.ip, s.rosto, s.pele = _onde(s.m, s.cor, careca, franja, preso)
        I = s.m['I'][s.il[s.m['I'][:, 0]] == s.f]
        s.T, s.B = risca(s.m['U'], I, MAPA, 0.02)
        s.tem = s.T >= 0
        s.I = I
        s.tom = _pele_do_rosto(s.cor, s.m)
        s.P = s.mapa(s.m['V'])

    def mapa(s, campo):
        a = np.zeros((MAPA, MAPA, 3), np.float32)
        a[s.tem] = (campo[s.I[s.T[s.tem]]] * s.B[s.tem][..., None]).sum(1)
        return _alastra(a, s.tem)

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


def _sem_brilho(cor, tom):
    """A folha original traz o brilho da testa e do nariz pintado na pele. No jogo quem brilha é a luz: o pintado cai à metade."""
    r = cor / tom
    l = np.maximum(r.mean(2, keepdims=True), 1e-4)
    alto = l > 1
    return tom * np.where(alto, 1 + (l - 1) * 0.45, l) * (1 + (r / l - 1) * np.where(alto, 0.5, 1.0))


def _larga(a, pele):
    """A luz larga do rosto, medida só na pele: franja escura do lado não entra na conta."""
    q = pele.astype(np.float32)
    w = np.maximum(nd.gaussian_filter(q, FONTE * 0.04), 1e-3)
    return np.stack([nd.gaussian_filter(a[..., k] * q, FONTE * 0.04) / w for k in range(3)], 2)


def mistura(rec):
    """Malha e folha de cor (linear) de uma pessoa que não existe."""
    b = Rosto.de(rec['base'], rec.get('careca', False), rec.get('franja', False), rec.get('preso', False))
    m = dict(b.m)
    q = b.il == b.f
    U = m['U'][q]
    V = m['V'].copy()
    mor = {k: d.copy() for k, d in m['morfos'].items()}
    y, x = (np.mgrid[0:FONTE, 0:FONTE] + 0.5) / FONTE
    L = np.log(np.maximum(b.cor, 0.002))
    for parte in PARTE:
        if parte not in rec:
            continue
        d = Rosto.de(rec[parte])
        w = peso(parte, U[:, 0], U[:, 1])[:, None]
        V[q] += (d.olha(d.P, U) - b.olha(b.P, U)) * w * rec.get('forca', 1.0)
        for k in mor:
            mor[k][q] = mor[k][q] * (1 - w) + d.olha(d.mapa(d.m['morfos'][k]), U) * w
        # a cor do doador vai para o tom da base; a luz larga também, menos quando o que se quer é a barba dele
        D = np.log(np.maximum(d.cor, 0.002)) - np.log(d.tom) + np.log(b.tom)
        if not (parte == 'queixo' and rec.get('barba')):
            D = D + (_larga(L, b.pele) - _larga(D, d.pele)) * 0.85
        W = peso(parte, x, y)
        if parte == 'olhos':  # franja de um não pode cair na testa do outro
            W = W * np.clip(nd.gaussian_filter((b.pele & d.pele).astype(np.float32), 5) * 2 - 1, 0, 1)
        L = L * (1 - W[..., None]) + D * W[..., None]
    if 'idade' in rec:  # ruga: o detalhe fino do rosto de um senhor, longe de olho, nariz e boca
        d = Rosto.de(rec.get('ruga', 'male-adult-03'))
        F = np.log(np.maximum(d.cor, 0.002)).mean(2)
        F = nd.gaussian_filter(F, 0.8) - nd.gaussian_filter(F, 14)
        W = np.maximum.reduce([
            np.exp(-(((x - 0.5) / 0.09) ** 4) - ((y - 0.185) / 0.026) ** 4),  # testa
            np.exp(-(((np.abs(x - 0.5) - 0.135) / 0.03) ** 2) - ((y - 0.285) / 0.035) ** 2),  # canto do olho
            np.exp(-(((np.abs(x - 0.5) - 0.045) / 0.035) ** 2) - ((y - 0.300) / 0.016) ** 2),  # embaixo do olho
            np.exp(-(((np.abs(x - 0.5) - 0.095) / 0.035) ** 2) - ((y - 0.375) / 0.045) ** 2),  # do nariz à boca
        ])
        W = W * nd.gaussian_filter((b.pele & d.pele).astype(np.float32), 4)
        L = L + (F * W * rec['idade'])[..., None]
    cor = np.exp(L)
    # íris
    o = le(IRIS[rec.get('iris', 'castanho')])['malhas']['cabeca']
    c = le_linear(o['imagem'].convert('RGB'), FONTE)
    a = (slice(int(0.862 * FONTE), FONTE), slice(int(0.205 * FONTE), int(0.325 * FONTE)))
    cor[a] = c[a]
    r = solda(m['V'])
    muda = np.linalg.norm(V - m['V'], axis=1) > 1e-5
    N = _normais(V, m['I'], r)
    velha = _normais(m['V'], m['I'], r)
    # só troca a diferença: a normal original tem capricho que a conta não tem
    m['N'] = np.where(muda[:, None], un(m['N'] + N - velha), m['N'])
    # dente e língua acompanham o lábio
    lab = q & (np.abs(m['U'][:, 0] - 0.5) < 0.05) & (np.abs(m['U'][:, 1] - 0.405) < 0.03)
    dentro = ~q & (np.abs(m['V'][:, 0]) < 0.04) & (np.abs(m['V'][:, 1] - 1.615) < 0.03) & (m['V'][:, 2] > 0.05)
    V[dentro] += (V[lab] - m['V'][lab]).mean(0)
    b.anda = (m['V'][q], (V - m['V'])[q])
    m['V'] = V
    m['morfos'] = mor
    return m, cor, b


def _tabela(peso1):
    """Mapa que cresce sempre: dá mais folha para onde peso1 é maior. Devolve (posição antiga, posição nova)."""
    t = np.linspace(0, 1, 2049)
    c = np.concatenate([[0], np.cumsum((peso1(t[1:]) + peso1(t[:-1])) / 2)])
    return t, c / c[-1]


# o rosto ganha mais pontos da folha que a nuca
_TX = _tabela(lambda u: 1 + 1.5 * np.exp(-(((u - 0.5) / 0.17) ** 4)))
_TY = _tabela(lambda v: 1 + 1.1 * np.exp(-(((v - 0.33) / 0.17) ** 4)))


def _estica_folha(U):
    return np.stack([np.interp(U[:, 0], *_TX), np.interp(U[:, 1], *_TY)], 1)


def _estica_imagem(a):
    n = a.shape[0]
    t = (np.arange(n) + 0.5) / n
    x, y = np.interp(t, _TX[1], _TX[0]) * n - 0.5, np.interp(t, _TY[1], _TY[0]) * n - 0.5
    g = np.meshgrid(y, x, indexing='ij')
    return np.stack([nd.map_coordinates(a[..., k], g, order=1, mode='nearest') for k in range(a.shape[2])], 2)


def cabeca(rec):
    """Uma cabeça pronta: malha (com caretas e as versões mais leves) e folha."""
    r = le(rec['base'])
    sx = r['sexo']
    careca = rec.get('careca', False)
    m, cor, b = mistura(rec)
    il, ip = b.il, b.ip
    pc = pescoco(sx)
    antes = dict(m)
    m = pc.ajusta(m, antes)
    # olho, dente e língua têm cor própria; mecha modelada é cabelo
    propria = b.propria
    fora = np.array([i != b.f and (il == i).sum() < rec.get('minimo', 6) for i in range(il.max() + 1)])
    for i in rec.get('pula', ()):
        fora[i] = True
    m['zona'] = np.where(propria[il], OLHO, PELO)
    A = b.pele & b.rosto
    grupo = np.where(ip >= 0, np.where(propria[np.maximum(ip, 0)], OLHO, PELO), 0)
    lisa = _alisa(cor, {**m, 'I': m['I'][il[m['I'][:, 0]] == b.f]}, b.tom)
    cor = np.where(A[..., None], _sem_brilho(lisa, b.tom), cor)
    pelo = b.ok & ~A & (grupo == PELO)
    if careca or pelo.sum() < 2000:
        media = {PELO: (np.array([0.02, 0.016, 0.013]), 1.0)}
    else:
        tom = np.maximum(cor[pelo].mean(0), 1e-3)
        if 'claro' in rec:  # cabelo que vai ser pintado de claro: tira a mancha larga e encurta o contraste, senão fica malhado
            r1 = np.log(np.maximum(cor / tom, 0.02))
            q = pelo.astype(np.float32)
            g = np.stack([nd.gaussian_filter(r1[..., k] * q, 22) for k in range(3)], 2) / np.maximum(nd.gaussian_filter(q, 22), 1e-3)[..., None]
            cor = np.where(pelo[..., None], tom * np.exp((r1 - g * 0.8) * rec['claro']), cor)
            tom = np.maximum(cor[pelo].mean(0), 1e-3)
        media = {PELO: (tom, float(np.clip(np.percentile((cor[pelo] / tom).max(1), 99.5) / FORTE, 1.0, 4.5)))}
    media['pele'] = (b.tom, float(np.clip(np.percentile((cor[A] / b.tom).max(1), 99.5) / FORTE, 1.0, 2.0)))
    media[OLHO] = (np.ones(3), 1.0)
    A = A.astype(np.float32) if careca else np.where(grupo == PELO, _mistura_borda(cor, b.rosto, A), 0.0)
    # a folha guarda quanto cada ponto é mais claro ou mais escuro que a mistura de pele e cabelo daquele lugar
    fundo = sum((media[k][0] * media[k][1]) * w[..., None] for k, w in ((PELO, 1 - A), ('pele', A)))
    fundo = np.where((grupo == OLHO)[..., None], 1.0, fundo)
    R = np.minimum(cor / fundo, FORTE)
    media[FIO] = media[PELO]
    src = np.concatenate([_alastra(R, b.ok), _alastra(A, b.ok)[..., None]], 2).astype(np.float32)
    # corta só o tubo do pescoço; cabelo que desce fica inteiro
    d = do_plano(m, sx)
    e = d[m['I']]
    bom = ~fora[il[m['I'][:, 0]]]
    u = (m['U'][m['I']].mean(1) * FONTE).astype(int).clip(0, FONTE - 1)
    pelo = (src[u[:, 1], u[:, 0], 3] < 0.5) & (m['zona'][m['I'][:, 0]] == PELO)
    pescoco_dele = pc.pele(m, d) & ~pelo
    tubo = so(m, bom & ((e.min(1) >= 0) | ((e.max(1) >= 0) & pescoco_dele)))
    tubo = corta(tubo, do_plano(tubo, sx))
    resto = bom & (e.min(1) < 0) & pelo & ~pescoco_dele
    if resto.any():  # fio que desce vem de cima; colar e mancha no colo, não
        w = solda(m['V'])[m['I']]
        q = w[resto | (bom & pelo & (e.min(1) >= 0))]
        a = np.concatenate([q[:, [0, 1]], q[:, [1, 2]]])
        n = w.max() + 1
        g = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (n, n)), directed=False)[1]
        alto = np.zeros(g.max() + 1)
        np.maximum.at(alto, g[w].ravel(), np.where(pelo[:, None], d[m['I']], -9).ravel())
        resto &= alto[g[w[:, 0]]] > 0.03
    peca = costura([tubo, so(m, resto)]) if resto.any() else tubo
    # rosto com mais folha que a nuca; os outros pedaços do jeito que estavam
    ig, fg = _pedaco(peca)
    rosto = ig[peca['I'][:, 0]] == fg
    P1, P2 = so(peca, rosto), so(peca, ~rosto)
    P1['U'] = _estica_folha(P1['U'])
    partes = [(P1, _estica_imagem(src), rec.get('cara', 1.35))]
    if len(P2['I']):
        olho = P2['zona'][P2['I'][:, 0]] == OLHO
        for quais, imp in ((olho, 1.5), (~olho, 0.6)):
            if quais.any():
                partes.append((so(P2, quais), src, imp))
    f = r['malhas'].get('fio')
    if f is not None and not careca and not rec.get('semfio'):
        partes.append(_fios(f, media[PELO], b.anda, rec))
    alvos = rec.get('tri', (2100, 620, 96))
    if len(partes) and partes[-1][0]['zona'][0] == FIO:
        alvos = (alvos[0] + len(partes[-1][0]['I']), alvos[1] + 120, alvos[2])
    M, folha = monta(partes, 512, 512, alvos, lambda m: (m['anel'] > 0.98).astype(np.uint8))
    M.update(media=media, sexo=sx, olhos=r['olho'])
    return M, folha


def _fios(f, pelo, anda, rec):
    """Fios soltos: a cor é medida pelo cabelo pintado, a transparência vai no quarto canal."""
    im = f['imagem'].convert('RGBA')
    if im.size[0] != im.size[1]:
        im = im.resize((max(im.size),) * 2)
    c = le_linear(im, FONTE)
    a = c[..., 3]
    c = _alastra(c[..., :3], a > 0.3)
    if 'claro' in rec:
        tom = c[a > 0.3].mean(0)
        c = pelo[0] * np.exp(np.log(np.maximum(c / tom, 0.02)) * rec['claro'])
    R = np.minimum(c / (pelo[0] * pelo[1]), FORTE)
    f = {**f, 'zona': np.full(len(f['V']), FIO), 'V': f['V'].copy()}
    il = ilhas(f['I'], len(f['V']))
    # cílio e franja acompanham o rosto novo
    d, i = cKDTree(anda[0]).query(f['V'], 6)
    w = 1 / (d + 0.001)
    f['V'] += (anda[1][i] * (w / w.sum(1, keepdims=True))[..., None]).sum(1) * (1 - suave(0.006, 0.03, d[:, 0]))[:, None]
    fora = np.isin(il, rec.get('tirafio', ()))
    f = so(f, ~fora[f['I'][:, 0]])
    if len(f['I']) > rec.get('trifio', 1000):
        f = so({**f, 'I': poupa(f, rec.get('trifio', 1000), 0.02, None, 0.5)}, slice(None))
    return f, np.concatenate([R, a[..., None]], 2), rec.get('fio', 0.7)
