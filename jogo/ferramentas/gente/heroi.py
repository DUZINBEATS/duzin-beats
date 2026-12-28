"""A cabeça do Caíque, só dele: malha inteira do MakeHuman (CC0), pele pintada em 1024 com luz suave assada, cílios e olho.
Uso: heroi.py <etapa> <pasta de trabalho> [<pasta assets>]   etapas, nesta ordem: luz (Cycles), pele, cortes, malha, folhas
A foto da pele é a do MakeHuman (domínio público). O rosto é inventado: não copia ninguém."""

import os, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, '..')]
import numpy as np
import cabeca as C
from cabeca import corpoRef, faces, forma, normaisCorpo, globo, variante, F0, FT0, UV0, passo, GENTE, quadsCheios
from tela import *
from humano import alvo, A as DADOS
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import cKDTree

NOME = 'caique'
C.N, C.S2 = 1024, 2048
S2 = 2048  # mesma folha das outras cabeças, com o dobro da definição
lin = lambda h: ((np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255) ** 2.2)


# ---------------------------------------------------------------- luz assada: o que a pele recebe de um céu nublado, com o vermelho que vaza por dentro
def luz(pasta, N=640, spp=72):
    import bpy

    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    V = variante(NOME)
    Fs, us, ps = quadsCheios()
    F = np.concatenate(Fs)
    U = np.concatenate(us)
    k, i = np.unique(F, return_inverse=True)
    X = V[k]

    def obj(nome, P, faces_, uv=None):
        me = bpy.data.meshes.new(nome)
        me.from_pydata(np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).tolist(), [], faces_.tolist())
        me.update()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        o = bpy.data.objects.new(nome, me)
        s.collection.objects.link(o)
        if uv is not None:
            me.uv_layers.new(name='u').data.foreach_set('uv', uv.reshape(-1, 2).astype(np.float32).ravel())
        return o

    o = obj('cabeca', X, i.reshape(-1, 4), U)
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = 1
    m.uv_smooth = 'NONE'
    im = bpy.data.images.new('luz', N, N, float_buffer=True)
    mt = bpy.data.materials.new('pele')
    mt.use_nodes = True
    n = mt.node_tree.nodes
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.42, 0.24, 0.17, 1)
    b.inputs['Roughness'].default_value = 0.6
    b.inputs['Subsurface Weight'].default_value = 0.55
    b.inputs['Subsurface Radius'].default_value = (1, 0.32, 0.16)
    b.inputs['Subsurface Scale'].default_value = 0.0045
    t = n.new('ShaderNodeTexImage')
    t.image = im
    n.active = t
    o.data.materials.append(mt)
    E = forma(NOME).roupa('eyes_low-poly')
    e = obj('olhos', E['V'], E['F'].reshape(-1, 4))
    w = bpy.data.materials.new('olho')
    w.use_nodes = True
    w.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.5, 0.45, 0.42, 1)
    e.data.materials.append(w)
    # céu mais claro em cima e um pouco na frente; chão devolve luz quente
    wd = bpy.data.worlds.new('ceu')
    s.world = wd
    wd.use_nodes = True
    q = wd.node_tree
    bg = q.nodes['Background']
    co = q.nodes.new('ShaderNodeTexCoord')
    sp = q.nodes.new('ShaderNodeSeparateXYZ')
    rp = q.nodes.new('ShaderNodeValToRGB')
    mp = q.nodes.new('ShaderNodeMapRange')
    mp.inputs[1].default_value = -1
    mp.inputs[2].default_value = 1
    q.links.new(co.outputs['Generated'], sp.inputs[0])
    q.links.new(sp.outputs[2], mp.inputs[0])
    q.links.new(mp.outputs[0], rp.inputs[0])
    q.links.new(rp.outputs[0], bg.inputs[0])
    r = rp.color_ramp
    r.elements[0].position = 0.30
    r.elements[0].color = (0.26, 0.22, 0.19, 1)
    r.elements[1].position = 0.86
    r.elements[1].color = (1.15, 1.15, 1.18, 1)
    l = bpy.data.lights.new('frente', 'AREA')
    l.energy = 5.5
    l.size = 1.6
    a = bpy.data.objects.new('frente', l)
    a.location = (0.35, -1.9, 2.5)
    import mathutils

    a.rotation_euler = mathutils.Vector((-0.35, 1.9, -0.86)).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(a)
    s.render.engine = 'CYCLES'
    s.cycles.samples = spp
    s.cycles.device = 'CPU'
    s.cycles.max_bounces = 4
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    t0 = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, use_clear=True)
    r = np.array(im.pixels[:], np.float32).reshape(N, N, 4)[..., :3]
    np.save(os.path.join(pasta, 'luz.npy'), r)
    print('luz assada em', round(time.time() - t0, 1), 's  média', r.mean((0, 1)).round(3), 'máx', r.max().round(2))


# ---------------------------------------------------------------- pintura
@njit(parallel=True, cache=True)
def _ruido3(P, e, sem, R):
    H, W, _ = P.shape
    for y in prange(H):
        for x in range(W):
            a, b, c = P[y, x, 0] / e + 500.0, P[y, x, 1] / e + 500.0, P[y, x, 2] / e + 500.0
            i, j, k = int(a), int(b), int(c)
            u, v, w = a - i, b - j, c - k
            u = u * u * (3 - 2 * u)
            v = v * v * (3 - 2 * v)
            w = w * w * (3 - 2 * w)
            s = 0.0
            for q in range(8):
                ii, jj, kk = i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)
                h = (ii * 374761393 + jj * 668265263 + kk * 2147483647 + sem * 1274126177) & 0xFFFFFFFF
                h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
                h = h ^ (h >> 16)
                s += (
                    (h & 0xFFFF)
                    / 65535.0
                    * (u if q & 1 else 1 - u)
                    * (v if (q >> 1) & 1 else 1 - v)
                    * (w if q >> 2 else 1 - w)
                )
            R[y, x] = s * 2 - 1


def ruido3(P, e, sem=1):
    R = np.zeros(P.shape[:2])
    _ruido3(P, e, sem, R)
    return R


def foto(nome, velho):
    im = (
        np.asarray(Image.open(os.path.join(DADOS, 'textures', f'skin_{nome}.jpg')).convert('RGB'), np.float32)[::-1]
        / 255
    ) ** 2.2
    return np.stack([gaussian_filter(im[..., c], 0.5) for c in range(3)], 2) if False else le(im, velho)


def caixaDe(m, folga=6):
    y, x = np.where(m)
    return slice(max(0, y.min() - folga), y.max() + folga + 1), slice(max(0, x.min() - folga), x.max() + folga + 1)


def labios(pos, velho, pt):
    """Máscara dos lábios (0..1) e distância até eles em cima da pele. O lábio da foto é mais vermelho que a volta."""
    X, Y, Z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    cx = (pt == 0) & (Z > 0.10) & (X < 0.046) & (Y > 1.545) & (Y < 1.632)
    s = caixaDe(cx)
    p, x, y, z = pos[s], X[s], Y[s], Z[s]
    q = pt[s] == 0
    c = foto('young_caucasian_female_bare', velho[s])
    cx = q & (z > 0.11) & (x < 0.034) & (y > 1.568) & (y < 1.614)
    v = gaussian_filter(np.log(c[..., 0] / np.maximum(c[..., 1], 1e-3)), 3.2)
    base = np.median(v[cx & (y < 1.574)])
    topo = np.percentile(v[cx], 97)
    L = passo(0.30, 0.52, (v - base) / (topo - base)) * cx
    g, n = ndimage.label(L > 0.5)
    t = np.bincount(g.ravel())
    t[0] = 0
    ok = t[g] > t.max() * 0.15
    dentro = q & (x < 0.0245) & (np.abs(y - 1.5945) < 0.0045) & (z > 0.11)
    L = gaussian_filter(np.where(ok | dentro, np.maximum(L, dentro), 0) * 1.0, 2.4)
    kd = cKDTree(p[L > 0.5])
    d, i = kd.query(p.reshape(-1, 3), distance_upper_bound=0.05, workers=4)
    b = p[L > 0.5]
    i = np.minimum(i, len(b) - 1)
    ac = (y.ravel() > b[i][:, 1] - 0.0003).reshape(y.shape)
    d = np.where(np.isfinite(d), d, 0.05).reshape(y.shape)
    R = np.zeros(X.shape), np.full(X.shape, 0.05), np.zeros(X.shape, bool)
    for a, b in zip(R, (L, d, ac)):
        a[s] = b
    return R


def pinta(pasta):
    t0 = time.time()
    c = GENTE[NOME]['cara']
    pos, nor, velho, ok, pt, dados = C.mapas()
    X, Y, Z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]
    frente = (pt == 0) & (Z > 0.06)
    print('mapas', round(time.time() - t0, 1))
    cor = foto('young_caucasian_male_bare', velho)
    ref = ok & (pt == 0) & (Z > 0.10) & (((Y > 1.685) & (Y < 1.72)) | ((X > 0.03) & (Y > 1.61) & (Y < 1.64)))
    rel = cor / cor[ref].mean(0)
    rel = np.where(ok[..., None], np.clip(rel, 0.02, 1.8), 1)
    pes = pt == 1
    m_ = pes * 1.0
    larga_ = np.stack(
        [gaussian_filter(rel[..., q] * m_, 26) / np.maximum(gaussian_filter(m_, 26), 1e-3) for q in range(3)], 2
    )
    larga_ /= larga_[pes].mean(0)
    rel[pes] = 1 + (larga_[pes] - 1) * 0.55
    baixo_ = (pt == 0) & (Y < 1.575)
    mistura_ = passo(1.60, 1.55, Y)[..., None] * (pt == 0)[..., None]
    rel = rel * (1 - mistura_ * 0.55) + mistura_ * 0.55
    lum = rel.mean(2, keepdims=True)
    rel = lum + (rel - lum) * 0.92
    tom = lin('#aa7c60')
    lab, dLab, acima = labios(pos, velho, pt)
    lab = lab * frente
    r05, r4, r15 = ruido3(pos, 0.0009, 3), ruido3(pos, 0.0035, 5), ruido3(pos, 0.014, 9)
    g = np.random.default_rng(77)
    print('lábios', round(time.time() - t0, 1))
    # o tom da pele muda pelo rosto: testa mais queimada de sol, bochecha e nariz corados, volta do olho mais escura
    rel *= (
        1
        + r05[..., None] * 0.010 * (1 - lab[..., None])
        + r4[..., None] * 0.012 * np.array([0.8, 1, 1.05])
        + r15[..., None] * 0.04 * np.array([0.7, 1.1, 1.2])
    )
    cora = np.exp(-(((X - 0.044) / 0.021) ** 2 + ((Y - 1.632) / 0.017) ** 2)) + 0.8 * np.exp(
        -((X / 0.015) ** 2 + ((Y - 1.624) / 0.011) ** 2)
    )
    rel *= 1 + (cora * frente)[..., None] * np.array([0.06, -0.05, -0.05])
    olheira = np.exp(-(((X - 0.031) / 0.017) ** 2 + ((Y - 1.6545) / 0.0055) ** 2)) * frente
    palp = np.exp(-(((X - 0.032) / 0.017) ** 2 + ((Y - 1.6735) / 0.0045) ** 2)) * frente
    rel *= 1 - olheira[..., None] * np.array([0.10, 0.15, 0.13]) - palp[..., None] * np.array([0.12, 0.17, 0.17])
    testa = passo(1.70, 1.735, Y) * (pt == 0)
    rel *= 1 - testa[..., None] * np.array([0.05, 0.06, 0.06])
    for x, y, r, f in (
        (0.0375, 1.6235, 0.00095, 0.72),
        (-0.0215, 1.6405, 0.0006, 0.5),
        (-0.049, 1.612, 0.0007, 0.55),
        (0.012, 1.568, 0.0006, 0.45),
        (-0.030, 1.716, 0.0006, 0.4),
    ):  # pintas: a da bochecha é marca dele
        rel *= (1 - f * np.exp(-((((pos[..., 0] - x) ** 2 + (Y - y) ** 2) / r**2) ** 1.5)) * frente)[
            ..., None
        ] * np.array([1, 1, 1])
    # lábio: marrom rosado, o de cima mais fechado, com os risquinhos em pé
    risc = ruido3(np.stack([pos[..., 0] * 1.0, Y * 0.12, Z * 0.3], 2), 0.0009, 21)
    lc = np.where((Y > 1.5945)[..., None], lin('#7c4a40'), lin('#9a6052'))
    ll = rel.mean(2) / max(1e-6, np.median(rel.mean(2)[lab > 0.8]))
    lc = lc * (np.clip(ll, 0.5, 1.5) ** 0.55 * (1 + 0.10 * risc))[..., None]
    contorno = np.exp(-(((lab - 0.5) / 0.22) ** 2)) * frente
    rel *= 1 - (contorno * 0.05)[..., None]
    # definição: o que é fundo escurece, o que é saliente clareia (a mesma ideia de maquiagem de contorno, sem exagero)
    q4 = lambda a: a.reshape(S2 // 4, 4, S2 // 4, 4, -1).mean((1, 3))
    m4 = q4(((pt == 0) & ok)[..., None] * 1.0)
    p4 = q4(pos * ((pt == 0) & ok)[..., None]) / np.maximum(m4, 1e-6)
    def_ = np.zeros((S2 // 4, S2 // 4))
    for sg, kk in ((5.0, 170.0), (13.0, 46.0)):
        bl = (
            np.stack([gaussian_filter(p4[..., i] * m4[..., 0], sg) for i in range(3)], 2)
            / np.maximum(gaussian_filter(m4[..., 0], sg), 1e-4)[..., None]
        )
        def_ += np.clip(((bl - p4) * q4(nor)).sum(2) * kk, -0.20, 0.13) * (m4[..., 0] > 0.5)
    def_ = zoom(gaussian_filter(def_, 1.2), 4, order=1) * (pt == 0) * passo(1.55, 1.575, Y) * (1 - lab)
    osso_ = np.exp(-(((X - 0.052) / 0.014) ** 2 + ((Y - 1.6425 - (X - 0.05) * 0.5) / 0.0075) ** 2))
    funda = np.exp(-(((X - 0.058) / 0.026) ** 2 + ((Y - 1.614 - (X - 0.05) * 0.9) / 0.0170) ** 2))
    rel *= (np.exp(-def_) * (1 + osso_ * 0.07 * frente) * (1 - funda * 0.045 * frente))[..., None]
    alvo_ = tom * rel
    w = (lab**1.15 * 0.74)[..., None]
    alvo_ = alvo_ * (1 - w) + lc * w
    # sombra de barba feita: leve, puxando para o cinza
    linhaB = 1.614 + np.clip(X - 0.03, 0, 0.04) * 0.9
    livre = (1 - lab) * frente * (Y > 1.50)
    volta = passo(0.0245, 0.030, np.hypot(X, (Y - 1.5915) * 1.5))
    borda = np.where(acima, dLab, -0.01)
    barba = (1 - passo(-0.016, 0.010, Y - linhaB)) * passo(1.53, 1.56, Y) * livre * volta
    sobre = passo(0.0008, 0.003, borda) * (1 - passo(0.0085, 0.0115, borda)) * (1 - passo(0.028, 0.033, X)) * livre
    ponto = passo(0.15, 0.75, ruido3(pos, 0.00042, 31))
    som = np.clip(barba * 0.5 + sobre * 0.8, 0, 1)
    alvo_ = alvo_ * (1 - som[..., None] * (0.055 + 0.13 * ponto[..., None]) * np.array([1.05, 0.95, 0.85]))
    A = np.zeros((S2, S2))
    camadas = []
    fio = np.array([0.013, 0.0085, 0.0065])
    # raiz dos cílios e canto do olho
    k, uv, T, parte = dados
    V = corpoRef('H').V[:13380]
    e = np.sort(np.concatenate([F0[faces() == 0][:, [i, (i + 1) % 4]] for i in range(4)]), 1)
    u, n_ = np.unique(e, axis=0, return_counts=True)
    bd = np.unique(u[n_ == 1])
    bd = bd[V[bd, 1] > 1.65]
    zona = frente & (X < 0.062) & (Y > 1.645) & (Y < 1.69)
    d = np.full((S2, S2), 0.05)
    d[zona] = cKDTree(V[bd]).query(pos[zona], workers=4)[0]
    cima = passo(1.6615, 1.6665, Y)
    camadas.append((np.clip((1 - passo(0.0009, 0.0030, d)) * (0.18 + 0.72 * cima) * frente, 0, 1), fio))
    rel_o = np.exp(-(((d - 0.0008) / 0.0012) ** 2)) * (1 - cima) * frente
    alvo_ = alvo_ * (1 - rel_o[..., None] * np.array([0.10, 0.28, 0.26]))
    sb = C.sobrancelha(c['sobr']) * frente
    sb = np.clip(sb * 1.18, 0, 1)
    dens = gaussian_filter(sb, 5)
    sb = np.maximum(
        sb,
        C.Pincel(5)
        .fios(
            dens * (dens > 0.10),
            34,
            0.0072,
            lambda p: np.stack(
                [
                    np.sign(p[:, 0]) * 1.0,
                    np.where(np.abs(p[:, 0]) < 0.022, 0.62, np.where(np.abs(p[:, 0]) < 0.042, 0.12, -0.38)),
                    np.zeros(len(p)),
                ],
                1,
            ),
            (120, 245),
            torto=0.18,
        )
        .fim()
        * 0.9,
    )
    if c.get('risco'):
        sg = pos[..., 0] * (1 if c['risco'] == 1 else -1)
        q = np.abs(sg - 0.0415 - (Y - 1.688) * 0.38)
        sb = sb * passo(0.0007, 0.0013, q)
    camadas.append((sb, fio))
    camadas.append(((pt == 2) * 1.0, np.array([0.045, 0.009, 0.008])))
    for w, cr in camadas:
        w = np.clip(w, 0, 1)[..., None]
        alvo_ = alvo_ * (1 - w) + cr * w
        A = 1 - (1 - A) * (1 - w[..., 0])
    # luz assada: canto, narina, embaixo do lábio e do queixo
    L = np.load(os.path.join(pasta, 'luz.npy'))
    f = S2 / len(L)
    g_ = np.stack(np.meshgrid((np.arange(S2) + 0.5) / S2, (np.arange(S2) + 0.5) / S2), 2)
    L = le(np.stack([gaussian_filter(L[..., q], 0.7) for q in range(3)], 2), g_)
    L = L / L[ref].mean(0)
    L = np.clip(L, 0.04, 1.45)
    lm = L.mean(2, keepdims=True)
    L = (lm + (L - lm) * 0.55) ** 0.50
    alvo_ = alvo_ * np.where(((pt == 0) | (pt == 1))[..., None], L, 1)
    Q = alvo_ / ((1 - A[..., None]) * 2 * tom + A[..., None])
    r = np.concatenate([np.sqrt(np.clip(Q, 0, 1)), A[..., None]], 2)
    r = espalha(r, ok)
    r = r.reshape(1024, 2, 1024, 2, 4).mean((1, 3))
    np.save(os.path.join(pasta, 'cor.npy'), np.clip(r * 255 + 0.5, 0, 255).astype(np.uint8))
    print('cor', round(time.time() - t0, 1))
    # ---- barbas da barbearia: fininho, cavanhaque, cheia
    bigR = (
        lambda alto, larg, pe=0.0002: passo(pe, pe + 0.0008, borda)
        * (1 - passo(alto, alto + 0.0012, borda))
        * (1 - passo(larg, larg + 0.003, X))
        * passo(0.0002, 0.0016, X)
        * livre
    )
    baixo = (1 - passo(-0.0006, 0.0010, Y - linhaB)) * passo(1.535, 1.553, Y) * livre
    rr = np.hypot(X / 1.02, (Y - 1.587) / 1.08)
    fina = bigR(0.0030, 0.0270, 0.0007)
    cav = np.maximum.reduce(
        [
            passo(0.0225, 0.0250, rr) * (1 - passo(0.0335, 0.0355, rr)) * livre,
            passo(1.55, 1.557, Y) * (Y < 1.575) * (X < 0.016) * livre,
            bigR(0.0065, 0.027),
        ]
    )
    cheia = np.maximum(0.95 * baixo * volta, 0.95 * bigR(0.0095, 0.031))
    rumo = lambda p: np.stack(
        [
            np.sign(p[:, 0]) * np.where(p[:, 1] > 1.594, 0.8, 0.12),
            np.where(p[:, 1] > 1.594, -0.55, -1.0),
            np.zeros(len(p)),
        ],
        1,
    )
    B = [
        np.clip(
            m * f0 + C.Pincel(40 + i).fios(m, n, 0.0050, rumo, (110, 240), torto=0.25).fim() * 1.1 * (m > 0.02), 0, 1
        )
        for i, (m, n, f0) in enumerate(((fina, 80, 0.30), (cav, 60, 0.30), (cheia, 60, 0.28)))
    ]
    B = np.stack(B, 2)
    B = B.reshape(512, 4, 512, 4, 3).mean((1, 3))
    np.save(os.path.join(pasta, 'barba.npy'), np.clip(B * 255 + 0.5, 0, 255).astype(np.uint8))
    print('barbas', round(time.time() - t0, 1))
    # ---- relevo fino: só o que a malha não tem (risco do lábio, poro, dobra da foto)
    f1 = cor.mean(2) / cor[ref].mean()
    fino = gaussian_filter(f1, 1.6) - gaussian_filter(f1, 9)
    h = (
        np.clip(fino, -0.08, 0.08) * 0.00022 * frente
        + ruido3(pos, 0.0010, 41) * 0.000018 * (1 - lab)
        + risc * lab * 0.00011
    )
    gu, gv = np.gradient(pos, axis=1), np.gradient(pos, axis=0)
    su, sv = np.maximum(np.linalg.norm(gu, axis=2), 4e-5), np.maximum(np.linalg.norm(gv, axis=2), 4e-5)
    q = np.stack([-np.gradient(h, axis=1) / su, -np.gradient(h, axis=0) / sv, np.ones_like(h)], 2)
    q /= np.linalg.norm(q, axis=2, keepdims=True)
    q[~ok] = (0, 0, 1)
    oleo = (
        0.40
        + 0.26 * np.exp(-((X / 0.024) ** 2 + ((Y - 1.712) / 0.020) ** 2))
        + 0.34 * np.exp(-((X / 0.010) ** 2 + ((Y - 1.634) / 0.020) ** 2))
        + 0.14 * np.exp(-(((X - 0.046) / 0.016) ** 2 + ((Y - 1.647) / 0.012) ** 2))
        + 0.30 * lab
    )
    br = np.clip(np.where(frente, oleo, 0.40) - som * 0.12 + r4 * 0.04, 0, 1)
    oc = np.clip(lm[..., 0], 0.15, 1.0)
    R = np.concatenate([np.clip(q[..., :2], -0.6, 0.6) * 0.5 + 0.5, oc[..., None] * 0.5, br[..., None]], 2)
    R = espalha(R, ok).reshape(512, 4, 512, 4, 4).mean((1, 3))
    np.save(os.path.join(pasta, 'relevo.npy'), np.clip(R * 255 + 0.5, 0, 255).astype(np.uint8))
    print('pronto', round(time.time() - t0, 1))


# ---------------------------------------------------------------- cortes: comprimento do cabelo em cada ponto do couro e distância até a navalha
CORTES = [
    'risquinho',
    'disfarcado',
    'navalhado',
    'americano',
    'raspado',
    'curto',
    'moicano',
    'trancas',
    'cheio',
    'careca',
]
VOLUME = dict(
    risquinho=0.040,
    disfarcado=0.014,
    navalhado=0.015,
    americano=0.020,
    raspado=0.0032,
    curto=0.0095,
    moicano=0.025,
    trancas=0.0095,
    cheio=0.027,
    careca=0.0006,
)  # metros
LINHA = np.array(
    [
        (0, 1.7285),
        (12, 1.7298),
        (21, 1.7300),
        (27, 1.7282),
        (31, 1.7235),
        (34.5, 1.7150),
        (38, 1.7065),
        (43, 1.6985),
        (48, 1.6895),
        (52, 1.6780),
        (54.5, 1.6500),
        (63, 1.6440),
        (66, 1.6700),
        (78, 1.6760),
        (90, 1.6720),
        (100, 1.6560),
        (108, 1.6300),
        (116, 1.6080),
        (126, 1.5960),
        (150, 1.5925),
        (180, 1.5920),
    ]
)
BORDA = 0.016  # a distância guardada vai de -16 a +16 mm


def seg(p, a, b, r0, r1):
    """Distância com sinal até um risco de navalha que engrossa de r0 para r1 (negativo = dentro do risco)."""
    a, b = np.array(a), np.array(b)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=2) - (r0 + (r1 - r0) * t)


def cortes(pasta):
    t0 = time.time()
    C.LINHA = LINHA
    pos, nor, velho, ok, pt, dados = C.mapas()
    ang, y, _ = C.cabecaPolar()
    d = C.dentroDaLinha(LINHA)
    q = np.s_[::2, ::2]
    pos, ok, pt, ang, y, d = pos[q], ok[q], pt[q], ang[q], y[q], d[q]
    X, Z = np.abs(pos[..., 0]), pos[..., 2]
    g = np.random.default_rng(7)
    mm = 0.001
    f = np.linspace(0, 2 * np.pi, 240)
    ore = np.stack([0.0350 + 0.0170 * np.cos(f) - 0.10 * 0.0275 * np.sin(f), 1.6430 + 0.0278 * np.sin(f)], 1)
    zy = np.stack([Z, y], 2)
    dE = cKDTree(ore).query(zy.reshape(-1, 2), workers=4)[0].reshape(y.shape)
    dentroE = ((Z - 0.035 + 0.10 * (y - 1.643)) / 0.0170) ** 2 + ((y - 1.643) / 0.0278) ** 2 < 1
    dE = np.where(dentroE, 0, dE)
    dE = np.where(X > 0.042, dE, 0.1)
    lado = X > 0.03
    n1, n2 = ruido3(pos, 0.004, 3), ruido3(pos, 0.0014, 8)
    mole = d + n1 * 0.0016 + n2 * 0.0008
    I = lambda v, x, l: np.interp(v, x, l)
    nuca = passo(105, 135, ang)
    frente = 1 - passo(38, 60, ang)
    desce = y + 0.016 * nuca  # atrás o degradê é mais baixo
    topo = 0.34 + 0.66 * passo(-0.002, 0.026, d) ** 0.75  # perto da testa o cabelo é mais curto
    orelha = lambda x, l: I(dE, np.array(x) * mm, l)
    costela = np.where(Z > 0.040, passo(1.652, 1.690, y), 1)
    L, D = {}, {}
    # o do começo: lado baixo no degradê, atrás escuro até a nuca, dois riscos na navalha e o topo comprido, penteado para cima
    cima_ = passo(1.700, 1.7365, y + n1 * 0.002)
    frenteT = np.clip((Z + 0.055) / 0.155, 0, 1) ** 1.25
    mmL = 6.5 + ((9 + 28 * frenteT) * (1 - 0.46 * passo(0.026, 0.062, X)) - 6.5) * cima_
    mmL = mmL * (0.40 + 0.60 * passo(-0.001, 0.013, d) ** 0.8)
    mmL = np.minimum(
        mmL,
        np.where(
            lado, I(dE, np.array([3, 9, 16, 24, 33, 43, 54, 66]) * mm, [0, 0.20, 0.60, 1.45, 3.1, 6.2, 15, 40]), 40
        ),
    )
    mmL = mmL * np.where(Z > 0.040, passo(1.652, 1.692, y), 1) * passo(1.588, 1.617, y + n1 * 0.0015)
    L['risquinho'] = mmL / 40
    r1, r2 = seg(zy, (0.0030, 1.6760), (-0.0360, 1.6865), 0.0010, 0.0022), seg(
        zy, (0.0020, 1.6650), (-0.0430, 1.6725), 0.0010, 0.0024
    )
    D['risquinho'] = np.minimum(d, np.where(lado, np.minimum(r1, r2), 1))
    L['disfarcado'] = (
        topo
        * np.maximum(
            I(desce, [1.622, 1.640, 1.660, 1.684, 1.712], [0, 0.5, 2, 6.5, 14]) / 14, frente * passo(1.70, 1.715, y)
        )
        * orelha([2, 6, 12, 18], [0, 0.1, 0.5, 1])
        * costela
    )
    D['disfarcado'] = d
    L['navalhado'] = (
        topo
        * np.maximum(
            I(desce, [1.664, 1.680, 1.697, 1.714, 1.734], [0, 0.4, 2, 7, 15]) / 15, frente * passo(1.712, 1.724, y)
        )
        * orelha([2, 6, 12, 18], [0, 0.1, 0.5, 1])
    )
    D['navalhado'] = d
    L['americano'] = (
        topo
        * I(desce, [1.600, 1.616, 1.645, 1.685, 1.720], [0, 1.2, 5, 11, 20])
        / 20
        * orelha([2, 6, 11, 17], [0, 0.12, 0.5, 1])
        * np.where(Z > 0.040, passo(1.640, 1.668, y), 1)
    )
    D['americano'] = d
    L['raspado'] = passo(-0.001, 0.004, mole)
    D['raspado'] = mole + 0.002
    L['curto'] = (0.35 + 0.65 * passo(0, 0.016, mole)) * orelha([1, 5, 10], [0, 0.3, 1])
    D['curto'] = mole
    m = X - 0.0275 + n1 * 0.001
    L['moicano'] = (
        np.maximum(
            topo * (1 - passo(-0.0035, 0.0020, m)), I(m, [0, 0.006, 0.016, 0.030, 0.042], [0.30, 0.16, 0.07, 0.02, 0])
        )
        * passo(1.590, 1.612, y)
        * orelha([3, 9, 16], [0, 0.3, 1])
    )
    D['moicano'] = d
    fx = pos[..., 0] / np.maximum(0.050 * (1 + 0.25 * passo(1.69, 1.77, y)), 1e-3)
    lg = (np.degrees(np.arctan2(pos[..., 0], np.maximum(y - 1.655, 0.004))) / 17) + 0.5
    k = np.abs(lg % 1 - 0.5) * 2
    no = np.cos((Z + 0.5 * y - 0.0036 * k) * 2 * np.pi / 0.0092)
    L['trancas'] = (
        np.sqrt(np.clip(1 - (k / 0.80) ** 2, 0, 1))
        * (0.80 + 0.20 * no)
        * passo(-0.001, 0.003, d)
        * orelha([1, 5, 9], [0, 0.4, 1])
    )
    D['trancas'] = np.minimum(d, (0.80 - k) * 0.0095)
    L['cheio'] = (0.45 + 0.55 * passo(0, 0.020, mole)) * (1 + 0.10 * n1) / 1.1 * orelha([0, 3, 8], [0.25, 0.6, 1])
    D['cheio'] = mole + 0.001
    L['careca'] = np.ones_like(y)
    D['careca'] = mole + 0.001
    couro = (pt == 0) & ok
    tira = lambda a: np.where(couro, a, 0)
    S = []
    for n in CORTES:
        S.append(np.stack([np.sqrt(np.clip(tira(L[n]), 0, 1)), np.clip(tira(D[n] / BORDA * 0.5 + 0.5), 0, 1)], 2))
    # estampa do platinado (vai na cor): manchas de onça
    pts = g.uniform([-0.09, 1.6, -0.1], [0.09, 1.8, 0.13], (900, 3))
    kd = cKDTree(pts * [1, 0.9, 1])
    dd = kd.query((pos * [1, 0.9, 1]).reshape(-1, 3), workers=4)[0].reshape(y.shape)
    on = passo(0.0030, 0.0043, dd) * (1 - passo(0.0068, 0.0080, dd)) * passo(-0.45, -0.1, n1)
    S.append(np.stack([tira(on), np.zeros_like(on)], 2))
    A = np.stack(S, 0)
    perto = ndimage.distance_transform_edt(~couro) < 7
    A = np.stack(
        [np.where(perto[..., None], espalha(a, couro), 0) if i < len(CORTES) else a for i, a in enumerate(A)], 0
    )
    A = A.reshape(len(A), 512, 2, 512, 2, 2).mean((2, 4))
    np.save(os.path.join(pasta, 'cortes.npy'), np.clip(A * 255 + 0.5, 0, 255).astype(np.uint8))
    print('cortes', A.shape, round(time.time() - t0, 1), 's')


# ---------------------------------------------------------------- malha: cabeça inteira, olhos, cílios e as camadas do cabelo
PELE_, OLHO_, FIO_, CASCA_, MECHA_ = 13, 5, 14, 15, 16
un = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def calota(voltas, aneis, ate=1.36):
    V, I = [[0, 0, 1.0]], []
    for a in range(1, aneis + 1):
        t = ate * a / aneis
        f = np.arange(voltas) / voltas * 2 * np.pi
        V += np.stack([np.sin(t) * np.sin(f), np.sin(t) * np.cos(f), np.full(voltas, np.cos(t))], 1).tolist()
    for i in range(voltas):
        j = (i + 1) % voltas
        I.append([0, 1 + j, 1 + i])
        I += [
            x
            for a in range(aneis - 1)
            for x in (
                [1 + a * voltas + i, 1 + a * voltas + j, 1 + (a + 1) * voltas + j],
                [1 + a * voltas + i, 1 + (a + 1) * voltas + j, 1 + (a + 1) * voltas + i],
            )
        ]
    V, I = np.array(V), np.array(I)
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    r = (f * V[I[:, 0]]).sum(1) < 0
    I[r] = I[r][:, ::-1]
    return V, I


def subdivide(F, nV):
    """Uma volta de Catmull-Clark. Devolve a matriz (novos × velhos), que serve para posição, osso e careta, e os quads novos na ordem canto, aresta, meio, aresta."""
    from scipy.sparse import coo_matrix, csr_matrix, vstack, diags

    n = len(F)
    a = np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2)
    e = np.sort(a, 1)
    E, ie, c = np.unique(e, axis=0, return_inverse=True, return_counts=True)
    ie = ie.reshape(-1)
    f = np.repeat(np.arange(n), 4)
    m = lambda l, c_, v, s_: coo_matrix((v, (l, c_)), shape=s_).tocsr()
    Pf = m(f, F.ravel(), np.full(4 * n, 0.25), (n, nV))
    inc = m(ie, f, np.ones(4 * n), (len(E), n))
    Me = m(np.repeat(np.arange(len(E)), 2), E.ravel(), np.full(2 * len(E), 0.5), (len(E), nV))
    dentro = c == 2
    Pe = diags(np.where(dentro, 0.5, 1.0)) @ Me + diags(np.where(dentro, 0.25, 0.0)) @ (inc @ Pf)
    vf = m(F.ravel(), f, np.ones(4 * n), (nV, n))
    k = np.asarray(vf.sum(1)).ravel()
    ve = m(E.ravel(), np.repeat(np.arange(len(E)), 2), np.ones(2 * len(E)), (nV, len(E)))
    ke = np.asarray(ve.sum(1)).ravel()
    borda = np.zeros(nV, bool)
    borda[E[~dentro].ravel()] = True
    k_ = np.maximum(k, 1)
    Id = diags(np.ones(nV)).tocsr()
    liso = diags(1 / k_**2) @ (vf @ Pf) + diags(2 / (k_ * np.maximum(ke, 1))) @ (ve @ Me) + diags((k_ - 3) / k_)
    B = E[~dentro]
    vb = m(np.r_[B[:, 0], B[:, 1]], np.r_[B[:, 1], B[:, 0]], np.full(2 * len(B), 0.125), (nV, nV))
    Pv = (
        diags(((~borda) & (k > 0)) * 1.0) @ liso
        + diags(borda * 1.0) @ (diags(np.full(nV, 0.75)) + vb)
        + diags((k == 0) * 1.0)
    )
    M_ = vstack([Pv, Pe, Pf]).tocsr()
    ie = ie.reshape(n, 4) + nV
    g = np.arange(n) + nV + len(E)
    Q = np.stack([np.stack([F[:, i], ie[:, i], g, ie[:, (i + 3) % 4]], 1) for i in range(4)], 1).reshape(-1, 4)
    return M_, Q


def subUV(U):
    c = U.mean(1)
    return np.stack(
        [
            np.stack([U[:, i], (U[:, i] + U[:, (i + 1) % 4]) / 2, c, (U[:, i] + U[:, (i + 3) % 4]) / 2], 1)
            for i in range(4)
        ],
        1,
    ).reshape(-1, 4, 2)


def malha(pasta, saida):
    from acervo import grava, ordena, direcao

    H = corpoRef('H')
    M_ = forma(NOME)
    R = H.V[:13380]
    V = variante(NOME)
    W = H.W[:13380]
    ex = lambda *l: sum(C.expressao(a, H) * w for a, w in l)
    pis = ex(('eye-left-closure', 1), ('eye-right-closure', 1))
    boca = ex(('mouth-open', 0.55))
    riso = ex(
        ('mouth-corner-puller', 0.85),
        ('mouth-elevation', 0.12),
        ('eye-left-slit', 0.22),
        ('eye-right-slit', 0.22),
        ('eyebrows-left-up', 0.10),
        ('eyebrows-right-up', 0.10),
    )
    fecha, sorri = 0.08, 0.18
    V = V + pis * fecha + riso * sorri
    Rf = R
    pisF, risoF = pis, riso  # descansado, não arregalado
    dG = C.Molde(**C.GORDO['H']).V[:13380] - R
    dG = dG * (1 - passo(1.47, 1.55, R[:, 1]))[:, None]
    r_ = faces()
    Fs, us, ps = quadsCheios()
    X_, Q0 = subdivide(F0, 13380)
    ordem = np.concatenate([np.where(r_ == p)[0] for p in (0, 1, 2)])
    Q = Q0.reshape(-1, 4, 4)[ordem].reshape(-1, 4)
    U = subUV(np.concatenate(us))
    pq = np.repeat(np.concatenate(ps), 4)
    leva = lambda a: X_ @ a
    V, R, pis, boca, riso, dG, W = (leva(a) for a in (V, R, pis, boca, riso, dG, W))
    n = normais(V, np.concatenate([Q0[:, [0, 1, 2]], Q0[:, [0, 2, 3]]]))
    recuo = passo(1.445, 1.40, R[:, 1])[:, None] * 0.004
    V = V - n * recuo
    key = np.round(np.concatenate([Q.reshape(-1, 1), U.reshape(-1, 2) * 1e5, np.repeat(pq, 4)[:, None]], 1)).astype(
        np.int64
    )
    q, i = np.unique(key, axis=0, return_inverse=True)
    i = i.reshape(-1, 4)
    k, uv = q[:, 0], q[:, 1:3] / 1e5
    T = np.concatenate([i[:, [0, 1, 2]], i[:, [0, 2, 3]]])
    parte = np.r_[pq, pq]
    print('subdividida', len(k), 'v', len(T), 't')
    vet, meta = {}, {}
    P = V[k]
    tudo = dict(V=P, N=n[k], uv=uv, b=k)

    def corta(T, alvo_, trava=None, erro=0.05, peso=0.10):
        at = np.concatenate([n[k] * peso, uv * 0.15], 1)
        return reduz(P, T, alvo_, attr=at, peso=np.ones(5), trava=trava, erro=erro)

    # junta partes: cada uma com seu tipo; m = máscara (dentro da boca, altura da camada, extremo do cílio)
    def soma(l):
        o, r = 0, {q: [] for q in ('V', 'N', 'uv', 'B', 'w', 'D', 'm', 't', 'I', 'p', 'b', 'r')}
        [
            ([r[q].append(x[q]) for q in r if q != 'I'], r['I'].append(x['I'] + sum(len(a) for a in r['V'][:-1])))
            for x in l
        ]
        return {q: np.concatenate(v) for q, v in r.items()}

    def peca(I, ids=k, m=None, t=PELE_):
        u, i = np.unique(I, return_inverse=True)
        b = ids[u]
        o = np.argsort(-W[b], 1)[:, :2]
        w = np.take_along_axis(W[b], o, 1)
        w = w / w.sum(1, keepdims=True)
        return dict(
            V=P[u],
            N=n[b],
            uv=uv[u],
            B=o,
            w=w[:, 0],
            D=dG[b],
            m=np.zeros(len(u)) if m is None else m[u],
            t=np.full(len(u), t),
            I=i.reshape(-1, 3),
            p=pis[b],
            b=boca[b],
            r=riso[b],
        )

    dentro = np.zeros(len(k))
    dentro[T[parte == 2].ravel()] = 1
    rosto_ = T[parte != 2]
    goela = T[parte == 2]
    fr = (R[k][:, 2] > 0.055) & (R[k][:, 1] > 1.555) & (R[k][:, 1] < 1.715)
    ore = (np.abs(R[k][:, 0]) > 0.0735) & (np.abs(R[k][:, 1] - 1.645) < 0.04)
    e = np.sort(np.concatenate([Q[pq == 0][:, [i, (i + 1) % 4]] for i in range(4)]), 1)
    u, c = np.unique(e, axis=0, return_counts=True)
    borda = np.isin(k, np.unique(u[c == 1])) & (R[k][:, 1] > 1.55)
    G = globo(M_)

    def olho(voltas, aneis):
        E, I = calota(voltas, aneis)
        r = []
        for g in G:
            q = len(E)
            r.append(
                dict(
                    V=E * g[3] + g[:3],
                    N=E,
                    uv=np.zeros((q, 2)),
                    B=np.full((q, 2), 3),
                    w=np.ones(q),
                    D=np.zeros((q, 3)),
                    m=np.zeros(q),
                    t=np.full(q, OLHO_),
                    I=I,
                    p=np.zeros((q, 3)),
                    b=np.zeros((q, 3)),
                    r=np.zeros((q, 3)),
                )
            )
        return r

    def cilio():
        r = M_.roupa('eyelashes_eyelashes01')
        q = r['F'].reshape(-1, 4)
        qt = r['FT'].reshape(-1, 4)
        a = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        b = np.concatenate([qt[:, [0, 1, 2]], qt[:, [0, 2, 3]]])
        key = a.astype(np.int64) * 100000 + b
        u, i = np.unique(key, return_inverse=True)
        va, vt = u // 100000, u % 100000
        L = r['V'][va]
        lid = np.where(
            (np.linalg.norm(pisF, axis=1) > 0.0004)
            | (np.abs(Rf[:, 1] - 1.66) < 0.008) & (Rf[:, 2] > 0.10) & (np.abs(Rf[:, 0]) < 0.06)
        )[0]
        Vf = forma(NOME).V[:13380]
        d, j = cKDTree(Vf[lid]).query(L, k=4)
        w = 1 / (d + 1e-4)
        w /= w.sum(1, keepdims=True)
        mv = lambda x: (x[lid][j] * w[..., None]).sum(1)
        raiz_ = mv(Vf)
        L = raiz_ + (L - raiz_) * np.where(L[:, 1:2] < raiz_[:, 1:2] - 0.0002, 0.10, 0.66)
        L = L + mv(pisF) * fecha + mv(risoF) * sorri
        q = len(L)
        return dict(
            V=L,
            N=un(np.stack([L[:, 0] * 0, L[:, 1] * 0 + 0.5, L[:, 2] * 0 + 1], 1)),
            uv=r['uv'][vt],
            B=np.full((q, 2), 3),
            w=np.ones(q),
            D=np.zeros((q, 3)),
            m=np.zeros(q),
            t=np.full(q, FIO_),
            I=i.reshape(-1, 3),
            p=mv(pisF),
            b=mv(pisF) * 0,
            r=mv(risoF),
        )

    def guarda(nome, lod, z, morfa):
        o, I = ordena(z['V'], z['I']) if morfa is not None else (np.arange(len(z['V'])), z['I'])
        a = f'{nome}.{lod}.'
        i = meta.setdefault(nome, dict(lods=0, camada=-1))
        i['lods'] = max(i['lods'], lod + 1)
        x = z['V'][o]
        if 'c' not in i:
            lo, hi = z['V'].min(0), z['V'].max(0)
            i['c'] = ((lo + hi) / 2).round(5).tolist()
            i['e'] = float((hi - lo).max() / 2 / 32000)
            d = np.abs(z['D']).max()
            i['d'] = float(d / 127) if d > 1e-4 else 0
        vet[a + 'p'] = np.round(np.clip((x - i['c']) / i['e'], -32767, 32767)).astype(np.int16)
        vet[a + 'n'] = direcao(z['N'][o])
        vet[a + 'u'] = np.round(np.clip(z['uv'][o], 0, 1) * 65535).astype(np.uint16)
        vet[a + 'o'] = np.stack([z['B'][o][:, 0], z['B'][o][:, 1], np.round(z['w'][o] * 255)], 1).astype(np.uint8)
        vet[a + 'e'] = np.stack([np.round(z['m'][o] * 255), np.full(len(o), 255), z['t'][o]], 1).astype(np.uint8)
        vet[a + 'i'] = I.astype(np.uint16).reshape(-1, 1)
        if i['d']:
            vet[a + 'd'] = np.round(np.clip(z['D'][o] / i['d'], -127, 127)).astype(np.int8)
        if morfa:
            for q in 'pbr':
                i['m' + q] = max(1e-9, float(np.abs(z[q]).max() / 32000))
                vet[a + 'm' + q] = np.round(z[q][o] / i['m' + q]).astype(np.int16)
        print(nome, lod, len(x), 'v', len(I), 't')

    A0 = corta(rosto_, 9000, trava=borda & (R[k][:, 1] > 1.575), erro=0.02, peso=0.08)
    A1 = corta(rosto_, 1150, erro=0.2, peso=0.05)
    B0 = corta(goela, 300, erro=0.2)
    guarda('heroi', 0, soma([peca(A0), peca(B0, m=dentro), *olho(26, 9)]), True)
    guarda('heroi', 1, soma([peca(A1), peca(corta(goela, 40, erro=0.5), m=dentro), *olho(8, 2)]), False)
    # camadas do cabelo: o mesmo couro repetido, de fora para dentro (o que tapa vem primeiro)
    c_ = np.load(os.path.join(pasta, 'cortes.npy')).astype(float) / 255
    mx = max(range(1), default=0)
    tem = np.max([c_[i][..., 0] ** 2 * VOLUME[q] * (c_[i][..., 1] > 0.47) for i, q in enumerate(CORTES)], 0)
    ix = np.clip((uv * 512).astype(int), 0, 511)
    cob = tem[ix[:, 1], ix[:, 0]]
    from scipy.ndimage import maximum_filter

    cob = maximum_filter(tem, 9)[ix[:, 1], ix[:, 0]]
    Tc = T[parte == 0]
    Tc = Tc[(cob[Tc] > 0.0007).any(1) & ~(ore[Tc].all(1))]
    for lod, (na, camadas) in enumerate(((900, 18), (200, 6))):
        S = corta(Tc, na, erro=0.3, peso=0.03)
        alt = ((np.arange(camadas) + 1) / camadas) ** 1.12
        L = []
        for a in alt[::-1]:
            x = peca(S, t=CASCA_)
            x['m'] = np.full(len(x['V']), a)
            L.append(x)
        guarda('heroiCasca', lod, soma(L), None)
    x = cilio()
    guarda('heroiCilio', 0, x, True)
    # mechas: tirinhas de fio plantadas no couro, para o topo penteado não ficar com cara de capacete
    g = np.random.default_rng(11)
    A_ = np.linalg.norm(np.cross(P[Tc[:, 1]] - P[Tc[:, 0]], P[Tc[:, 2]] - P[Tc[:, 0]]), axis=1)
    f = g.choice(len(Tc), 90000, p=A_ / A_.sum())
    r = g.random((90000, 2))
    r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r)
    bc = np.c_[1 - r.sum(1), r]
    pega = lambda a: (a[Tc[f]] * bc[..., None]).sum(1)
    X, NN, UV_ = pega(P), un(pega(n[k])), pega(uv)
    ix = np.clip((UV_ * 512).astype(int), 0, 511)
    ok = (tem[ix[:, 1], ix[:, 0]] > 0.0095) & (X[:, 1] > 1.655)
    X, NN, UV_, Bk = X[ok], NN[ok], UV_[ok], k[Tc[f[ok], 0]]
    kd = cKDTree(X)
    livre = np.ones(len(X), bool)
    esc = []
    passo_ = 0.0060
    for i in range(len(X)):
        if livre[i]:
            esc.append(i)
            livre[kd.query_ball_point(X[i], passo_)] = False
    X, NN, UV_, Bk = X[esc], NN[esc], UV_[esc], Bk[esc]
    q = len(X)
    sobe = un(NN * 0.30 + [0, 0.8, -0.10])
    ho = un(np.c_[g.normal(size=q), np.zeros(q), g.normal(size=q)])
    lado = un(np.cross(NN, sobe) + ho * 0.30)
    lado = un(lado - sobe * (lado * sobe).sum(1, keepdims=True))
    lean = ho * g.uniform(0.04, 0.26, (q, 1)) + [0, 0, -0.05]
    larg = g.uniform(0.0036, 0.0056, q)
    tira_ = g.integers(0, 4, q) / 4
    comp = g.uniform(0.74, 1.10, q)
    linhas = (0, 0.34, 0.68, 1.0)
    W_ = W[Bk]
    o_ = np.argsort(-W_, 1)[:, :2]
    w_ = np.take_along_axis(W_, o_, 1)
    w_ = w_ / w_.sum(1, keepdims=True)
    rep = lambda a: np.repeat(a, len(linhas) * 2, 0)
    m_ = np.tile(np.repeat(linhas, 2), q)
    u_ = np.tile([0.0, 1.0], len(linhas) * q)
    nn = len(m_)
    b0 = np.arange(q)[:, None, None] * len(linhas) * 2 + np.arange(len(linhas) - 1)[None, :, None] * 2
    I_ = (b0 + np.array([0, 1, 3, 0, 3, 2])).reshape(-1, 3)
    Z_ = dict(
        V=rep(X - NN * 0.001),
        N=rep(NN),
        uv=rep(UV_),
        B=rep(o_),
        w=rep(w_[:, 0]),
        D=np.zeros((nn, 3)),
        m=m_,
        t=np.full(nn, MECHA_),
        I=I_,
        p=rep(lean),
        b=np.stack([u_, rep(tira_), rep(comp)], 1),
        r=rep(lado * larg[:, None]) * (u_ * 2 - 1)[:, None],
    )
    guarda('heroiMecha', 0, Z_, True)
    r = grava(
        os.path.join(saida, 'caique.bin'), vet, dict(pecas=meta, cortes=CORTES, volume=[VOLUME[q] for q in CORTES])
    )
    print('caique.bin', r // 1024, 'KB')


def folhas(pasta, saida):
    """Cor em 1024 (com a cobertura embaixo), relevo e cortes em 512."""

    def salva(nome, a, q):
        f = os.path.join(saida, nome + '.webp')
        Image.fromarray(a).save(f, quality=q, method=6)
        return os.path.getsize(f) // 1024

    quatro = lambda im: np.concatenate(
        [np.concatenate([im[..., 0], im[..., 1]], 1), np.concatenate([im[..., 2], im[..., 3]], 1)], 0
    )
    c = np.load(os.path.join(pasta, 'cor.npy'))
    t = [salva('caique-cor', np.concatenate([c[..., :3], np.repeat(c[..., 3:], 3, 2)], 0), 88)]
    t.append(salva('caique-rel', quatro(np.load(os.path.join(pasta, 'relevo.npy'))), 84))
    A = np.load(os.path.join(pasta, 'cortes.npy'))
    B = np.load(os.path.join(pasta, 'barba.npy'))
    cil = np.asarray(Image.open(os.path.join(DADOS, 'textures', 'eyelashes_eyelashes01.png')).convert('RGBA'))[::-1][
        ..., 3
    ]
    F = [np.concatenate([A[i], A[i + 1]], 2) for i in range(0, 10, 2)] + [
        np.concatenate([B, cil[..., None]], 2),
        np.concatenate([A[10], A[10]], 2),
    ]
    for i, f in enumerate(F):
        t.append(salva(f'caique-c{i}', quatro(f), 86))
    print('folhas', t, 'KB, total', sum(t))


if __name__ == '__main__':
    q, pasta = sys.argv[1:3]
    os.makedirs(pasta, exist_ok=True)
    if q == 'luz':
        luz(pasta)
    if q == 'pele':
        pinta(pasta)
    if q == 'cortes':
        cortes(pasta)
    if q == 'malha':
        malha(pasta, sys.argv[3])
    if q == 'folhas':
        folhas(pasta, sys.argv[3])
