"""Gente de estúdio para o jogo: blusa, calça e cabeça de bonecos do Microsoft Rocketbox (MIT) refeitas para o nosso esqueleto.
Qualquer blusa serve com qualquer calça e qualquer cabeça do mesmo sexo. Cada cabeça mistura rostos diferentes do acervo,
então ninguém do jogo é cópia de um deles.
Uso: DADOS_ESTUDIO=<pasta dos .glb> estudio.py <pasta de saída> [peças…]   (receitas em estudio_receitas.py)"""

import os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, '..')]
import numpy as np
from repouso import le, ABRE, SK
from estudio_img import assa, encaixa, ilhas, le_linear, muda, risca, separa, srgb, tira_desenho, tira_sombra
from estudio_malha import BAIXO, CIMA, COISA, SAPATO, Cintura, Pescoco, chinelo, corta, costura, do_plano, estica, lacos
from estudio_malha import limpa_iguais, poupa, so, zonas
import estudio_receitas as receitas

FONTE = 1024  # as folhas de origem têm 2048; metade já sobra
FORTE = 2.5  # quanto a folha pode clarear a cor da peça (o jogo multiplica por isto)
DOADOR = {0: 'sports-male-01', 1: 'female-adult-17'}  # de quem são os dois últimos centímetros de todo pescoço


def _campo(m, n=FONTE):
    """Por ponto da folha: posição no repouso, peso nos ossos e pedaço."""
    T, B = risca(m['U'], m['I'], n, 0.02)
    ok = T >= 0
    tri = m['I'][T[ok]]
    P = np.zeros((n, n, 3), np.float32)
    P[ok] = (m['V'][tri] * B[ok][..., None]).sum(1)
    O = np.zeros((n, n, 16), np.float32)
    O[ok] = (m['O'][tri] * B[ok][..., None]).sum(1)
    return ok, T, P, O


def _no_braco(P, ox):
    """Quanto se andou do ombro para a mão, em metros."""
    s = np.where(P[..., 0] >= 0, 1.0, -1.0)
    return (P[..., 0] * s - ox) * np.sin(ABRE) - (P[..., 1] - SK['ombroY']) * np.cos(ABRE)


def roupa(nome, manga='curta', perna='longa', tronco='roupa', pe='sapato', pula=(), acerta={}, limpa=(), clareia=(), pano=(), nua=(), so=(), minimo=0, **_):
    """Lê um corpo e separa pele de roupa.
    manga: curta (do ombro ao cotovelo, ou sem manga) ou longa (só a mão aparece)
    perna: longa, bermuda, ou "bermuda y0 y1" quando a pele só aparece entre duas alturas (meia comprida)
    tronco: roupa ou nu · pe: sapato, descalco ou misto (sandália)
    O resto está explicado em estudio_receitas.py."""
    r = le(nome)
    m = r['malhas']['corpo']
    cor = le_linear(m['imagem'].convert('RGB'), FONTE)
    for ret in limpa:
        tira_desenho(cor, ret)
    for ret in clareia:
        tira_sombra(cor, ret)
    zona, mao, il = zonas(m)
    for i in pula:
        zona[i] = -1
    for i, z in acerta.items():
        zona[i] = z
    for i in range(len(zona)):
        if (so and i not in so) or ((il == i).sum() < minimo and not mao[i]):
            zona[i] = -1
    ok, T, P, O = _campo(m)
    ip = np.where(ok, il[m['I'][T, 0]], -1)
    zp = np.where(ok, zona[ip], -1)
    y = P[..., 1]
    t = _no_braco(P, r['ox'])
    noBraco = O[..., 4:10].sum(-1) > 0.5
    ehMao = ok & (mao[ip] | (O[..., 6] + O[..., 9] > 0.9)) & (zp != COISA)
    cima = (zp == CIMA) | ehMao
    A = ehMao & (t > 0.55)
    if tronco == 'nu':
        A |= cima
    else:
        sim = ehMao & (t > 0.57) if manga == 'longa' else cima & noBraco & (t > 0.40)
        nao = cima & ~noBraco & (np.abs(P[..., 0]) < 0.13) & (y > 1.0) & (y < 1.27)
        if manga == 'longa':
            nao |= cima & noBraco & (t > 0.1) & (t < 0.42)
        A |= separa(cor, cima, sim, nao)
    b = zp == BAIXO
    if perna.startswith('bermuda'):
        q = [float(x) for x in perna.split()[1:]] or [0.0, 0.0]
        lo, hi = q
        if lo:
            A |= b & (y > lo) & (y < hi)
        else:
            A |= separa(cor, b, b & (y > 0.2) & (y < 0.34), b & (y > 0.70) & (y < 0.90))
    s = zp == SAPATO
    if pe == 'descalco':
        A |= s
    elif pe == 'misto':
        k = np.median(cor[A], 0)
        l = np.log(np.maximum(cor, 0.003) / k)
        d = ((l - l.mean(-1, keepdims=True)) ** 2).sum(-1) / 0.04 + (l.mean(-1) / 0.8) ** 2
        A |= s & (d < 1)
    A = (A | np.isin(ip, nua)) & ~np.isin(ip, pano)
    r.update(cor=cor, ok=ok, zp=zp, pele=A, P=P, zona=zona, ilha=il, ip=ip)
    return r


def _alastra(a, ok):
    """O que está fora dos pedaços copia o ponto pintado mais próximo."""
    from scipy import ndimage as nd

    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    return a[i[0], i[1]]


def _razao(cor, A, grupo, ok):
    """Cor de cada ponto dividida pela cor média do grupo dele (peça ou pele). Devolve a folha de razão e, por grupo,
    a cor média e quanto a folha escurece o grupo para caber até o ponto mais claro."""
    R = np.zeros_like(cor)
    media = {}
    for g, q in [('pele', A & ok)] + [(int(g), ok & ~A & (grupo == g)) for g in np.unique(grupo[ok & ~A])]:
        if not q.any():
            continue
        c = np.maximum(cor[q].mean(0), 1e-3)
        r = cor[q] / c
        k = np.clip(float(np.percentile(r.max(1), 99.5)) / FORTE, 1.0, 4.5)
        R[q] = np.minimum(r / k, FORTE)
        media[g] = (c, k)
    return R, media


_MEIO = {}


def pescoco(sexo):
    k = ('pescoço', sexo)
    if k not in _MEIO:
        _MEIO[k] = Pescoco(sexo)
    return _MEIO[k]


def cintura(sexo):
    k = ('cintura', sexo)
    if k not in _MEIO:
        _MEIO[k] = Cintura(sexo, receitas.MEDE[sexo])
    return _MEIO[k]


def _pele_do_rosto(cor, m):
    """Tom médio do rosto: bochecha, nariz e testa."""
    ok, _, P, _ = _campo(m)
    f = ok & (P[..., 2] > 0.06) & (P[..., 1] > 1.60) & (P[..., 1] < 1.73) & (np.abs(P[..., 0]) < 0.06)
    return np.median(cor[f], 0)


def _alisa(cor, m, pele):
    """Perto do corte a cor do pescoço vira a cor lisa da pele, com o mesmo grão: assim serve com qualquer rosto."""
    from scipy import ndimage as nd

    T, B = risca(m['U'], m['I'], FONTE, 0.02)
    ok = T >= 0
    a = np.zeros(ok.shape, np.float32)
    a[ok] = (m['anel'][m['I'][T[ok]]] * B[ok]).sum(1)
    a = _alastra(a, ok)
    L = np.log(np.maximum(_alastra(cor, ok), 0.003))
    baixo = np.stack([nd.gaussian_filter(L[..., k], 9) for k in range(3)], 2)
    return np.exp(L - (baixo - np.log(pele)) * a[..., None])


def _gola(r, media, cabelo=False):
    """O pescoço de uma blusa: a pele que a cabeça original trazia, e em cima dois centímetros que são iguais em todas.
    cabelo: a boneca tem cabelo comprido grudado na nuca; ele sai, e o pescoço inteiro da doadora fica por baixo do buraco."""
    sx = r['sexo']
    pc = pescoco(sx)
    fora = []
    for quem, lo, hi in ((r, -9.0, -0.022), (le(DOADOR[sx]), -0.085 if cabelo else -0.024, 0.007)):
        h = quem['malhas']['cabeca']
        cor = le_linear(h['imagem'].convert('RGB'), FONTE)
        # quem tem o colo de fora emenda no tom do próprio corpo; no anel a cor já é lisa
        tom = media['pele'][0] if quem is r and 'pele' in media else _pele_do_rosto(cor, h)
        fica = pc.pele(h, do_plano(h, sx))
        if cabelo and quem is r:
            u = (h['U'][h['I']].mean(1) * FONTE).astype(int).clip(0, FONTE - 1)
            fica &= cor[u[:, 1], u[:, 0]].mean(1) > tom.mean() * 0.42
        m = pc.ajusta(so(h, fica), h, dentro=hi > 0)
        d = do_plano(m, sx)
        if cabelo and hi > 0:
            m['V'] = m['V'] - m['N'] * (0.0025 * (1 - np.clip((d + 0.03) / 0.006, 0, 1)))[:, None]
        m = corta(m, hi - d)
        m = corta(m, do_plano(m, sx) - lo)
        if not len(m['I']):
            continue
        fora.append((m, np.concatenate([_alisa(cor, m, tom) / tom, np.ones((FONTE, FONTE, 1), np.float32)], 2)))
    return fora


def metros(U, V, I):
    """Quantos metros de pano cabem na largura da folha de origem: o valor do meio, porque dobra e barra esticada enganam a soma."""
    a, b = U[I[:, 1]] - U[I[:, 0]], U[I[:, 2]] - U[I[:, 0]]
    a2 = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])
    a3 = np.linalg.norm(np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]), axis=1)
    q = a2 > 1e-9
    if not q.any():
        return 0.5
    r = np.sqrt(a3[q] / a2[q])
    o = np.argsort(r)
    c = np.cumsum(a3[q][o])
    return float(np.clip(r[o][np.searchsorted(c, c[-1] / 2)], 0.05, 4.0))


def monta(partes, w, h, alvos, trava=None):
    """partes: [(malha com `zona`, folha de razão H×W×4, importância)] → malha única com folha nova e as versões mais leves."""
    fontes = []
    ms = []
    for i, (m, f, imp) in enumerate(partes):
        m = dict(m)
        m.pop('corte', None)
        m.setdefault('zona', np.zeros(len(m['V']), int))
        m['fonte'] = np.full(len(m['V']), i)
        m.setdefault('anel', np.zeros(len(m['V'])))
        ms.append(limpa_iguais(m))
        fontes.append((f, imp))
    m = costura(ms)
    m0 = so(m, np.ones(len(m['I']), bool))
    t = np.zeros(len(m0['V']), np.uint8) if trava is None else trava(m0)
    m0 = so({**m0, 'I': poupa(m0, alvos[0], 0.004, t)}, slice(None))
    # cada pedaço da folha antiga vai para a nova com tamanho de verdade: pano grande, espaço grande
    il = ilhas(m0['I'], len(m0['V']))
    pecas, origem, quem = [], [], []
    for i in range(il.max() + 1):
        I = m0['I'][il[m0['I'][:, 0]] == i]
        u, k = np.unique(I, return_inverse=True)
        k = k.reshape(-1, 3)
        U, V = m0['U'][u], m0['V'][u]
        f, imp = fontes[int(m0['fonte'][u[0]])]
        met = metros(U, V, k) * imp
        pecas.append((U * met, k))
        origem.append((f, met))
        quem.append(u)
    e = encaixa(pecas, w, h)
    folha, ok = assa(origem, e, w, h)
    N = np.zeros((len(m0['V']), 2))
    for u, (U, _), r in zip(quem, pecas, e):
        N[u] = muda(U, r, w, h)
    m0['U'] = N
    folha = _alastra(folha, ok)
    m0['lods'] = [m0['I'], poupa(m0, alvos[1], 0.02, None, 0.35, borda=True), poupa(m0, alvos[2], 0.05, None, 0.15)]
    m0['densidade'] = e[0][0]
    return m0, folha


def _trava_anel(m):
    """Quem está no anel do pescoço não sai do lugar quando a malha perde triângulo."""
    return (m['anel'] > 0.98).astype(np.uint8)


def _peca(rec, quais):
    """O que blusa e calça têm em comum: lê, escolhe os pedaços e divide a cor pela média de cada parte."""
    r = roupa(**rec)
    inteira = r['malhas']['corpo']
    z = r['zona'][r['ilha']]
    zona = np.where(z == SAPATO, 1, 0)
    for k, nome in ((1, 'segunda'), (2, 'propria')):
        for i in rec.get(nome, ()):
            zona[r['ilha'] == i] = k
    m = so({**inteira, 'zona': zona}, np.isin(z[inteira['I'][:, 0]], quais))
    ok = r['ok'] & np.isin(r['zp'], quais) & (r['P'][..., 1] < rec.get('corta', 9))
    T = _campo(inteira)[1]
    grupo = np.where(r['ok'], zona[inteira['I'][T, 0]], 0)
    R, media = _razao(r['cor'], r['pele'], grupo, ok)
    return r, m, np.concatenate([_alastra(R, ok), _alastra(r['pele'].astype(np.float32), ok)[..., None]], 2), media


TORNOZELO = 0.115  # onde a perna de fora termina e começa o pé, que troca junto com o sapato


def _pernas(q, media):
    """Perna de fora e pé de outro boneco, para baixo da altura q['corta']. chinelo: o pé é descalço e ganha um chinelo de dedo.
    barra: dessa altura para cima a coxa está dentro do pano, e afina para não furar."""
    _, p, s, md = _peca(q, [BAIXO, SAPATO])
    p = corta(p, q['corta'] - p['V'][:, 1])
    if 'barra' in q:
        V = p['V'] = p['V'].copy()
        k = 1 - 0.2 * np.clip((V[:, 1] - q['barra']) / 0.03, 0, 1)
        eixo = np.where(V[:, 0] >= 0, 1, -1) * SK['coxaX']
        V[:, 0] = eixo + (V[:, 0] - eixo) * k
        V[:, 2] = SK['z'] + (V[:, 2] - SK['z']) * k
    media['pele'] = md['pele']
    if not q.get('chinelo'):
        media[1] = md[1]
        return [(p, s, 1.0)]
    p['zona'][:] = 0
    solas = chinelo(p)
    perna, pe = corta(p, p['V'][:, 1] - TORNOZELO), corta(p, TORNOZELO - p['V'][:, 1])
    pe['zona'][:] = 1
    liso = np.ones((32, 32, 4), np.float32)
    liso[..., 3] = 0
    media[1] = (np.array([0.05, 0.05, 0.055]), 1.0)
    return [(perna, s, 1.0), (pe, s, 1.0), (solas, liso, 0.6)]


def cima(rec):
    """Uma blusa, com braço, mão e pescoço (ou o vestido inteiro)."""
    tudo = rec.get('inteira')
    r, m, src, media = _peca(rec, [CIMA] + [BAIXO, SAPATO][: 2 if tudo == 'sapato' else 1] if tudo else [CIMA])
    if not tudo:
        if rec.get('dentro'):  # camisa por dentro da calça: desce mais um pouco, escondida
            for l in lacos(m):
                P = m['V'][l]
                if P[:, 1].mean() < 1.14 and len(l) > 14 and np.ptp(P[:, 0]) > 0.2:
                    m = estica(m, l, -0.045, 0.02)
        cintura(r['sexo']).blusa(m, bool(rec.get('dentro')))
    partes = [(m, src, 1.0)] + [(g, f, 0.8) for g, f in _gola(r, media, rec.get('cabelo', False))]
    M, folha = monta(partes, 512, 512, rec.get('tri', (2300, 800, 180) if tudo else (1500, 520, 96)), _trava_anel)
    M.update(media=media, sexo=r['sexo'], maos=r['maos'])
    return M, folha


def baixo(rec):
    """Uma calça, bermuda ou saia, com a perna e o pé."""
    if 'nome' not in rec:  # só a perna, para usar com vestido
        media = {}
        partes = _pernas(rec['pernas'], media)
        media[0] = (np.ones(3), 1.0)
        M, folha = monta(partes, 512, 256, rec.get('tri', (900, 320, 80)))
        M.update(media=media, sexo=le(rec['pernas']['nome'])['sexo'])
        return M, folha
    r, m, src, media = _peca(rec, [BAIXO] if 'pernas' in rec else [BAIXO, SAPATO])
    outras = _pernas(rec['pernas'], media) if 'pernas' in rec else []
    for l in lacos(m):
        P = m['V'][l]
        if P[:, 1].mean() > 0.85 and np.ptp(P[:, 0]) > 0.2 and P[:, 1].mean() < 1.05:
            m = estica(m, l, 1.06 - P[:, 1].mean(), 0.0, marca=True)
    cintura(r['sexo']).calca(m)
    M, folha = monta([(m, src, 1.0)] + outras, 512, 256, rec.get('tri', (1200, 420, 96)))
    M.update(media=media, sexo=r['sexo'])
    return M, folha


def previa(M, folha, cores, pele):
    """Pinta a folha com cores escolhidas, para olhar fora do jogo."""
    from PIL import Image

    h, w = folha.shape[:2]
    T, _ = risca(M['U'] * [w / max(w, h), h / max(w, h)], M['I'], max(w, h), 0.02)
    z = _alastra(np.where(T >= 0, M['zona'][M['I'][T, 0]], 0), T >= 0)[:h, :w]
    med = lambda i: M['media'].get(i, (np.ones(3), 1.0))
    c = np.array([(cores[i] if i in cores else med(i)[0]) * med(i)[1] for i in range(4)])[z]
    a = np.where(z[..., None] == 3, 0, folha[..., 3:])  # no fio solto o quarto canal é transparência
    rgb = np.minimum(folha[..., :3], FORTE) * (c * (1 - a) + np.array(pele) * med('pele')[1] * a)
    return Image.fromarray((np.clip(srgb(rgb), 0, 1) * 255).astype(np.uint8))


if __name__ == '__main__' and sys.argv[1] == 'mascara':
    from PIL import Image, ImageDraw
    from concurrent.futures import ProcessPoolExecutor

    def f(a):
        k, n = a.split('/')  # cima/h-camiseta
        r = roupa(**getattr(receitas, k.upper())[n])
        k = srgb(r['cor'])
        v = k * 0.5 + 0.12
        for z, c in ((CIMA, (0.0, 0, 0.35)), (BAIXO, (0.3, 0, 0.3)), (SAPATO, (0.0, 0.3, 0.3)), (COISA, (0.5, 0.3, 0))):
            v[(r['zp'] == z) & ~r['pele']] += np.array(c)
        v[r['pele']] += np.array((0, 0.45, 0))
        o = Image.new('RGB', (604, 318))
        for i, x in enumerate((k, v)):
            o.paste(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).resize((300, 300)), (i * 302, 0))
        d = ImageDraw.Draw(o)
        d.text((4, 303), a, fill=(255, 220, 90))
        for i in range(len(r['zona'])):  # número de cada pedaço, para poder pular
            q = np.argwhere(r['ip'] == i)
            if len(q):
                p = (302 + q[:, 1].mean() * 300 / FONTE - 4, q[:, 0].mean() * 300 / FONTE - 5)
                d.text(p, str(i), fill=(255, 255, 255))
        return o

    L = sys.argv[3:]
    with ProcessPoolExecutor(4) as ex:
        R = list(ex.map(f, L))
    o = Image.new('RGB', (3 * 610, (len(L) + 2) // 3 * 322), (20, 20, 20))
    for i, a in enumerate(R):
        o.paste(a, (i % 3 * 610, i // 3 * 322))
    o.save(sys.argv[2], quality=85)
