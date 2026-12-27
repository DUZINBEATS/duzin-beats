"""Peça alta → peça de jogo: poucos triângulos, e uma camada 512² com relevo (RG), sombra das dobras (B) e enfeite (A).
Uso: exporta.py <peça> <pasta das roupas> <pasta de saída>"""
import os, sys
from tela import *
from roupas import *
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import humano

N, MARGEM = 512, 6 / 512
passo = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def solda(p):
    T, TT = p.tris(); k = T.astype(np.int64) * len(p.uv) + TT; u, i = np.unique(k, return_inverse=True); return u // len(p.uv), u % len(p.uv), i.reshape(-1, 3)


def lacos(F, V):
    """Bordas abertas da malha: [pontos de cada laço], do mais alto para o mais baixo."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    k = F.shape[1]; e = np.sort(np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)]), 1); u, c = np.unique(e, axis=0, return_counts=True); e = u[c == 1]
    if not len(e): return []
    n = len(V); g = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1][e[:, 0]]; r = []
    for i in np.unique(g): q = e[g == i]; t = np.linspace(0, 1, 4, endpoint=False)[:, None, None]; r.append((V[q[:, 0]] * (1 - t) + V[q[:, 1]] * t).reshape(-1, 3))
    return sorted([x for x in r if len(x) > 40], key=lambda x: -x[:, 1].mean())


def perto(P, laco): return cKDTree(laco).query(P)[0]


def foto(arq, lo, hi, borra=90, forca=1.):
    """Claridade do tecido fotografado, sem a cor e sem a luz geral, na caixa de uv da peça."""
    im = Image.open(os.path.join(humano.A, 'textures', arq)).convert('RGB'); w, h = im.size; m = MARGEM; d = (hi - lo) / (1 - 2 * m); a, b = lo - d * m, hi + d * m
    im = im.transform((N, N), Image.AFFINE, ((b[0] - a[0]) * w / N, 0, a[0] * w, 0, (b[1] - a[1]) * h / N, (1 - b[1]) * h), Image.BICUBIC) if max(w * (b[0] - a[0]), h * (b[1] - a[1])) < 700 else im.crop((int(a[0] * w), int((1 - b[1]) * h), int(b[0] * w), int((1 - a[1]) * h))).resize((N, N), Image.LANCZOS)
    c = (np.asarray(im, np.float32)[::-1] / 255) ** 2.2; return c


def realce(c, ok, borra, forca=1.):
    L = c @ np.array([.3, .59, .11]); L = np.maximum(L, 2e-3); k = ok.astype(float); base = gaussian_filter(L * k, borra) / np.maximum(gaussian_filter(k, borra), 1e-3); return np.clip(L / np.maximum(base, 1e-3), .25, 2.2) ** forca


def assa(p, alvo, fora=(), detalhe=None, relevo_foto=None, enfeite=None, uvs=None, peso_n=.35, raios=40, longe=.28, trava=None, giro=1., ao=None, forca_ao=.9, tam=N):
    """Devolve a peça pronta. enfeite(pos (h,w,3), nor, B, A, ajuda) mexe na sombra e na máscara de cor 2."""
    n0 = p.normais(); v, t, I = solda(p); V, n = p.V[v], n0[v]; u0 = p.uv[t]; lo, hi = u0.min(0), u0.max(0); uv = (u0 - lo) / (hi - lo) * (1 - 2 * MARGEM) + MARGEM; esc = np.ptp(V, 0).max()
    attr = np.concatenate([n * esc, uv * esc * .5], 1); L = reduz(V, I, alvo, attr=attr, peso=[peso_n] * 3 + [.25] * 2, trava=None if trava is None else trava[v], erro=.06) if alvo < len(I) else I
    hiN, dono = raster(uv[I], n[I], tam); ok = dono >= 0; hiN /= np.maximum(np.linalg.norm(hiN, axis=2, keepdims=True), 1e-9)
    lon, dl = raster(uv[L], n[L], tam); T, B = tangentes(V[L], uv[L]); lon /= np.maximum(np.linalg.norm(lon, axis=2, keepdims=True), 1e-9); tt, bb = T[dl], B[dl]
    un = lambda x: x / np.maximum(np.linalg.norm(x, axis=2, keepdims=True), 1e-12); dot = lambda a, b: (a * b).sum(2, keepdims=True); tt = un(tt - lon * dot(lon, tt)); bb = un(bb - lon * dot(lon, bb))
    g = dot(hiN, lon); r = hiN - g * lon; c = np.clip(dot(tt, bb), -.92, .92); a_, b_ = (dot(r, tt) - c * dot(r, bb)) / (1 - c * c), (dot(r, bb) - c * dot(r, tt)) / (1 - c * c)
    C = np.concatenate([a_, b_, np.maximum(g, .15)], 2); C = un(C); C[(dl < 0) | ~ok] = (0, 0, 1)
    pos, _ = raster(uv[I], V[I], tam); s = (oclusao(p.V, n0, [(p.V, p.tris()[0]), *fora], raios=raios, longe=longe) if ao is None else ao) ** forca_ao; som, _ = raster(uv[I], s[v][I][..., None], tam); som = som[..., 0]; A = np.zeros((tam, tam))
    if detalhe: som = som * detalhe(lo, hi, ok)
    if relevo_foto:
        d = foto_normal(relevo_foto[0], lo, hi) * np.array([relevo_foto[1], relevo_foto[1], 1]); C = un(np.concatenate([C[..., :2] + d[..., :2], C[..., 2:] * np.maximum(d[..., 2:], .2)], 2))
    if enfeite: som, A, C = enfeite(pos, hiN, som, A, C, ok)
    img = np.concatenate([C[..., :2] * .5 + .5, np.clip(som * .5, 0, 1)[..., None], np.clip(A, 0, 1)[..., None]], 2); img = espalha(img, ok); img = np.clip(img * 255 + .5, 0, 255).astype(np.uint8)
    k, i = np.unique(L, return_inverse=True); W = p.W[v][k]; o = np.argsort(-W, 1)[:, :2]; w = np.take_along_axis(W, o, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); troca = (w[:, 1] < .004); o[troca, 1] = o[troca, 0]
    D = np.zeros((len(k), 3)) if p.D is None else p.D[v][k]; return dict(V=V[k], N=n[k], uv=uv[k], B=o, w=w[:, 0], D=D, I=i.reshape(-1, 3), img=img, lo=lo, hi=hi)


def foto_normal(arq, lo, hi):
    im = Image.open(os.path.join(humano.A, 'textures', arq)).convert('RGB'); w, h = im.size; d = (hi - lo) / (1 - 2 * MARGEM); a, b = lo - d * MARGEM, hi + d * MARGEM; im = im.crop((int(a[0] * w), int((1 - b[1]) * h), int(b[0] * w), int((1 - a[1]) * h))).resize((N, N), Image.LANCZOS); c = np.asarray(im, np.float32)[::-1] / 127.5 - 1; return c


def carrega(nome):
    z = np.load(os.path.join(ROUPAS, nome + '.npz')); p = Peca(z['V'], z['F'], z['FT'], z['uv'], z['W']); p.D = z['D']; return p


def risquinho(d, em, larg=.0013): return np.exp(-((d - em) / larg) ** 2)
def mascara_d(p, laco):
    """Distância à borda, para usar por texel."""
    return cKDTree(laco)


def malha_de_camiseta(gola=.019, punho=0., barra=0., vinco=1.):
    """Gola em ribana, costura dupla na manga e na barra."""
    def f(p):
        L = lacos(p.F, p.V); g = L[0]; b = min(L, key=lambda x: x[:, 1].mean()); m = [x for x in L if x is not g and x is not b]
        kg, kb, km = cKDTree(g), cKDTree(b), [cKDTree(x) for x in m]
        def e(pos, n, S, A, C, ok):
            q = pos.reshape(-1, 3); dg, db = kg.query(q)[0].reshape(S.shape), kb.query(q)[0].reshape(S.shape); S = S * (1 - .4 * risquinho(dg, gola)) * (1 - .32 * risquinho(db, .021)) * (1 - .2 * risquinho(db, .026)); A = np.maximum(A, 1 - passo(gola - .0016, gola + .0006, dg))
            for k in km: d = k.query(q)[0].reshape(S.shape); S = S * (1 - .34 * risquinho(d, max(.02, punho))) * (1 - (.2 if not punho else 0) * risquinho(d, .025)); A = np.maximum(A, 1 - passo(punho - .0016, punho + .0006, d)) if punho else A
            if barra: A = np.maximum(A, 1 - passo(barra - .001, barra + .001, db))
            S = S * np.where(dg < gola, .93 + .07 * np.sin(np.arctan2(pos[..., 0], pos[..., 2] + .01) * 190), 1); return S, A, C
        return e
    return f


# ---------------------------------------------------------------- cada peça
def fora_de(q): F, _, _ = pele(); V = molde(q).V[:13380]; return [(V, np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]))]
def jeans_foto(arq, forca=1., borra=150): return lambda lo, hi, ok: realce(foto(arq, lo, hi), ok, borra, forca)


def peca(nome):
    q = nome[-1]; b = nome[:-1]
    if b in ('camiseta', 'regata', 'moletom', 'cropped', 'justa', 'biquini'):
        p = carrega(nome); return assa(p, {'camiseta': 1000, 'regata': 760, 'moletom': 1200, 'cropped': 700, 'justa': 620}[b], fora_de(q), enfeite=malha_de_camiseta(*{'camiseta': (.019, .0), 'regata': (.010, .009), 'moletom': (.024, .04, .05), 'cropped': (.012, .0), 'justa': (.016, .0)}[b])(p))
    if b in ('botao', 'camisa', 'blusa'):
        p = carrega(nome); arq = 'outfit_male_casualsuit03' if q == 'H' else 'outfit_female_elegantsuit01'; L = lacos(p.F, p.V)
        def e(pos, n, S, A, C, ok):
            x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; fr = z > 0.02; m = fr & (np.abs(x) < .05); S = S * np.where(fr, 1 - .3 * risquinho(np.abs(x - .004), .0185, .0011), 1)
            for k in range(7): d = np.hypot(x - .002, y - (1.395 - k * .073)); S = np.where(fr & (d < .0066), S * np.where(d > .0052, .55, 1.16), S); A = np.where(fr & (d < .0055), 1, A)
            bz = fr & (np.abs(x - .078) < .052) & (y > 1.235) & (y < 1.345); bd = np.maximum(np.abs(x - .078) - .046, np.abs(y - 1.29) - .05); S = S * np.where(fr & (q == 'H'), 1 - .3 * risquinho(bd, 0, .0013), 1); g = passo(1.462, 1.47, y) * (np.hypot(x, z + .01) < .105); A = np.maximum(A, .0 * g); return S, A, C
        return assa(p, 1250, fora_de(q), enfeite=e)
    if b == 'polo':
        p = polo(); L = lacos(p.F, p.V); m = [x for x in L if np.abs(x[:, 0]).mean() > .24]; km = [cKDTree(x) for x in m]; kb = cKDTree(min(L, key=lambda x: x[:, 1].mean())); gola = p.gola
        def e(pos, n, S, A, C, ok):
            q_ = pos.reshape(-1, 3); db = kb.query(q_)[0].reshape(S.shape); S = S * (1 - .3 * risquinho(db, .021)); x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
            for k in km: d = k.query(q_)[0].reshape(S.shape); A = np.maximum(A, 1 - passo(.0215, .0235, d)); S = S * (1 - .36 * risquinho(d, .0228)) * np.where(d < .0215, .95 + .05 * np.cos(np.arctan2(z, y) * 150), 1)
            fr = z > .02; pl = fr & (np.abs(x) < .0165) & (y > 1.30) & (y < 1.41); d = np.maximum(np.abs(x) - .0165, 1.30 - y); S = S * np.where(fr & (y < 1.42) & (y > 1.295), 1 - .42 * risquinho(d, 0, .0012), 1)
            for yb in (1.318, 1.348, 1.378): d = np.hypot(x, y - yb); S = np.where(fr & (d < .0062), np.where(d > .0048, .5, 1.12), S); A = np.where(fr & (d < .005), 1, A)
            pq = .965 + .035 * np.sin(pos[..., 0] * 1500) * np.sin(pos[..., 1] * 1500); return S * pq, np.where(gola_de(pos, gola), 1, A), C
        return assa(p, 1150, fora_de('H'), enfeite=e)
    if b in ('jeans', 'bermudaJeans', 'short'):
        p = carrega(nome) if b != 'bermudaJeans' else bermuda_jeans(); arq = {'H': 'outfit_male_casualsuit04', 'M': 'outfit_female_casualsuit01'}[q] if b != 'short' else 'outfit_female_casualsuit02'
        def e(pos, n, S, A, C, ok):
            if b == 'bermudaJeans': L = lacos(p.F, p.V)[1:]; d = np.min([cKDTree(x).query(pos.reshape(-1, 3))[0] for x in L], 0).reshape(S.shape); S = S * np.where(d < .006, 1.25, 1) * (1 - .3 * risquinho(d, .024))
            return S, A, C
        return assa(p, {'jeans': 1050, 'bermudaJeans': 760, 'short': 620}[b], fora_de(q), detalhe=jeans_foto(arq + '.jpg', .9), relevo_foto=(arq + '_normal.jpg', .7), enfeite=e)
    if b in ('bermuda', 'alfaiate', 'legging', 'saia', 'saiaLonga', 'vestido', 'sunga'):
        p = carrega(nome); L = lacos(p.F, p.V); top = cKDTree(L[0]); bar = [cKDTree(x) for x in L[1:]]
        def e(pos, n, S, A, C, ok):
            q_ = pos.reshape(-1, 3); d = top.query(q_)[0].reshape(S.shape); cs = {'bermuda': .036, 'alfaiate': .036, 'legging': .03, 'saia': .03, 'saiaLonga': .034, 'vestido': .008, 'sunga': .01}[b]; A = np.maximum(A, 1 - passo(cs - .001, cs + .001, d)); S = S * (1 - .34 * risquinho(d, cs))
            for k in bar: d = k.query(q_)[0].reshape(S.shape); S = S * (1 - .3 * risquinho(d, .022 if b != 'sunga' else .006))
            x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
            if b in ('bermuda', 'alfaiate'): S = S * np.where(np.abs(np.abs(x) - (.150 + (.93 - y) * .1)) < .0012, .7, 1) * np.where((z > 0) & (np.abs(x) < .001) & (y > .88), .62, 1)
            if b == 'bermuda': S = S * np.where(d < .036, .88 + .12 * np.sin(np.arctan2(x, z) * 130), 1)
            return S, A, C
        return assa(p, {'bermuda': 760, 'alfaiate': 900, 'legging': 760, 'saia': 420, 'saiaLonga': 640, 'vestido': 1000, 'sunga': 330}[b], fora_de(q), enfeite=e)
    if b == 'macacao':
        p = carrega(nome); p.V += p.normais() * (.011 * passo(.98, 1.06, p.V[:, 1]))[:, None]; return assa(p, 1250, fora_de(q), detalhe=jeans_foto('outfit_male_worksuit01.jpg', .8, 90), relevo_foto=('outfit_male_worksuit01_normal.jpg', .7))
    if b == 'jaqueta': p = carrega(nome); p.V += p.normais() * .006; return assa(p.divide(), 1500, fora_de(q), detalhe=jeans_foto('outfit_male_casualsuit05.jpg', .7, 60), relevo_foto=('outfit_male_casualsuit05_normal.jpg', .8))
    if b == 'terno':
        p = carrega(nome)
        def det(lo, hi, ok): c = foto('outfit_male_elegantsuit01.jpg', lo, hi); L = c.mean(2); cla = passo(.06, .2, gaussian_filter(L, 1.0)); det.m = np.maximum(cla, passo(.01, .03, np.abs(c[..., 2] - c[..., 0]))); return np.where(det.m > .5, 1, realce(c, ok & (det.m < .5), 40, .8))
        return assa(p, 1900, fora_de(q), detalhe=det, enfeite=lambda pos, n, S, A, C, ok: (S, det.m, C))
    raise SystemExit('não conheço ' + nome)


def polo():
    p = tira('camisetaH'); p = larga(p, 'H', .009, .035, .02, .03); p = p.divide(); y = p.V[:, 1]; z = p.V[:, 2]
    p.corta(lambda V: np.where((V[:, 2] > 0) & (V[:, 1] > 1.39), .020 * np.clip((V[:, 1] - 1.392) / .085, 0, 1.2) - np.abs(V[:, 0]), -9)); p = p.divide()
    fora = [corpoDe('H')]; z_ = np.load(os.path.join(ROUPAS, 'bermudaH.npz')); fora.append((z_['V'], z_['F'])); p = cai(p, *junto(*fora), np.clip((p.V[:, 1] - 1.478) / .02, 0, 1), quadros=30, rigidez=11, dobra=.16, massa=.25)
    g = tira('camisaH'); V = g.V; ok = (V[g.F][:, :, 1].min(1) > 1.452) & (np.hypot(V[g.F][:, :, 0], V[g.F][:, :, 2] + .012).max(1) < .118); g.fica(ok); c = partes(g.F, len(g.V)); k = np.bincount(c); g.fica(np.isin(c[g.F[:, 0]], np.where(k > 30)[0])); g = g.divide(); g.V += g.normais() * .002
    # os dois juntos: a gola ganha um canto livre do desenho
    a, b = p, g; lo, hi = a.uv.min(0), a.uv.max(0); gu = (b.uv - b.uv.min(0)) / np.maximum(np.ptp(b.uv, 0), 1e-6); gu = gu * np.array([hi[0] - lo[0], .16 * (hi[1] - lo[1])]) + np.array([lo[0], lo[1] - .175 * (hi[1] - lo[1])]); r = Peca(np.concatenate([a.V, b.V]), np.concatenate([a.F, b.F + len(a.V)]), np.concatenate([a.FT, b.FT + len(a.uv)]), np.concatenate([a.uv, gu]), np.concatenate([a.W, b.W])); r.D = np.concatenate([a.D, b.D]); r.gola = b.V; return r
def gola_de(pos, G): return cKDTree(G).query(pos.reshape(-1, 3))[0].reshape(pos.shape[:2]) < .0035


def bermuda_jeans():
    p = tira('jeansH'); p.corta(lambda V: .455 - V[:, 1]); y = p.V[:, 1]; k = np.clip((.9 - y) / .4, 0, 1); sg = np.sign(p.V[:, 0]); cx = sg * .096; p.V[:, 0] = np.where(y < .86, cx + (p.V[:, 0] - cx) * (1 + .2 * k), p.V[:, 0]); p.V[:, 2] *= 1 + .16 * k; return p.divide()


if __name__ == '__main__':
    nome, ROUPAS, SAIDA = sys.argv[1:4]; import roupas; roupas.PASTA = ROUPAS; os.makedirs(SAIDA, exist_ok=True); r = peca(nome); np.savez(os.path.join(SAIDA, nome + '.npz'), **r); Image.fromarray(np.concatenate([np.dstack([r['img'][..., :2], np.full((N, N), 255, np.uint8)]), np.repeat(r['img'][..., 2:3], 3, 2), np.repeat(r['img'][..., 3:4], 3, 2)], 1)[::-1]).save(os.path.join(SAIDA, nome + '.png')); print('pronta', nome, len(r['V']), 'v', len(r['I']), 't')
