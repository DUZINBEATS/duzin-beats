"""Costura e caimento: pega uma peça, alarga, e deixa o tecido cair no corpo com o simulador do Blender."""

import bpy, numpy as np
from molde import *


def partes(F, n):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]


class Peca:
    """Malha em quads com uv por canto e pesos. V0 = caimento original; V = como ficou."""

    def __init__(s, V, F, FT, uv, W, V163=None):
        s.V, s.F, s.FT, s.uv, s.W = V.copy(), F.copy(), FT.copy(), uv.copy(), W.copy()
        s.D = None

    def fica(s, ok):
        """Mantém só as faces marcadas e joga fora vértice solto."""
        s.F, s.FT = s.F[ok], s.FT[ok]
        u, i = np.unique(s.F, return_inverse=True)
        s.F = i.reshape(s.F.shape)
        s.V, s.W = s.V[u], s.W[u]
        s.D = None if s.D is None else s.D[u]
        t, i = np.unique(s.FT, return_inverse=True)
        s.FT = i.reshape(s.FT.shape)
        s.uv = s.uv[t]
        return s

    def corta(s, f, limite=0.0):
        """Corta onde f(V) > limite: a borda é puxada até a linha do corte."""
        d = f(s.V) - limite
        ok = (d[s.F] <= 0).sum(1) >= 2
        cruza = (d[s.F] > 0).any(1) & ok
        for q in s.F[cruza]:
            for a in range(4):
                i, j = q[a], q[(a + 1) % 4]
                if (d[i] > 0) != (d[j] > 0):
                    fora, dentro = (i, j) if d[i] > 0 else (j, i)
                    t = d[dentro] / (d[dentro] - d[fora])
                    if not hasattr(s, '_mov') or s._mov is None:
                        s._mov = {}
                    s._mov.setdefault(fora, []).append(s.V[dentro] + (s.V[fora] - s.V[dentro]) * t)
        mov = getattr(s, '_mov', None) or {}
        for i, p in mov.items():
            s.V[i] = np.mean(p, 0)
        s._mov = None
        return s.fica(ok)

    def divide(s):
        """Catmull-Clark sem encolher: cada quad vira quatro. Os vértices antigos continuam na frente."""
        n = len(s.V)
        e = np.sort(np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 3]], s.F[:, [3, 0]]]), 1)
        u, inv = np.unique(e, axis=0, return_inverse=True)
        inv = inv.ravel()
        m = len(s.F)
        lin = lambda X: np.concatenate([X, 0.5 * (X[u[:, 0]] + X[u[:, 1]]), X[s.F].mean(1)])
        a, b, c, d = [inv[k * m : (k + 1) * m] + n for k in range(4)]
        g = np.arange(m) + n + len(u)
        F = np.concatenate(
            [
                np.stack([s.F[:, 0], a, g, d], 1),
                np.stack([s.F[:, 1], b, g, a], 1),
                np.stack([s.F[:, 2], c, g, b], 1),
                np.stack([s.F[:, 3], d, g, c], 1),
            ]
        )
        q = s.uv[s.FT]
        U = lambda i, j: 0.5 * (q[:, i] + q[:, j])
        ce = q.mean(1)
        T = np.concatenate(
            [
                np.stack([q[:, 0], U(0, 1), ce, U(3, 0)], 1),
                np.stack([q[:, 1], U(1, 2), ce, U(0, 1)], 1),
                np.stack([q[:, 2], U(2, 3), ce, U(1, 2)], 1),
                np.stack([q[:, 3], U(3, 0), ce, U(2, 3)], 1),
            ]
        )
        tu, ti = np.unique(np.round(T.reshape(-1, 2), 6), axis=0, return_inverse=True)
        D = None if s.D is None else lin(s.D)
        r = Peca(lin(s.V), F, ti.reshape(-1, 4), tu, lin(s.W))
        r.D = D
        return r

    def normais(s):
        V, F = s.V, s.F
        n = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
        S = np.zeros_like(V)
        for k in range(4):
            np.add.at(S, F[:, k], n)
        return S / np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-12)

    def tris(s):
        return np.concatenate([s.F[:, [0, 1, 2]], s.F[:, [0, 2, 3]]]), np.concatenate(
            [s.FT[:, [0, 1, 2]], s.FT[:, [0, 2, 3]]]
        )


def bl(V):
    return np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)


def de(V):
    return np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)


def cai(
    p,
    corpoV,
    corpoF,
    preso=None,
    quadros=45,
    rigidez=12.0,
    dobra=0.35,
    massa=0.25,
    encolhe=0.0,
    folga=0.004,
    quieto=5.0,
):
    """Simula o tecido. preso: peso 0..1 por vértice que não sai do lugar. Devolve a peça com V novo."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    c = bpy.data.meshes.new('corpo')
    c.from_pydata(bl(corpoV).tolist(), [], corpoF.tolist(), False)
    co = bpy.data.objects.new('corpo', c)
    s.collection.objects.link(co)
    m = co.modifiers.new('col', 'COLLISION')
    co.collision.thickness_outer = folga
    co.collision.cloth_friction = 12
    t = bpy.data.meshes.new('pano')
    t.from_pydata(bl(p.V).tolist(), [], p.F.tolist(), False)
    o = bpy.data.objects.new('pano', t)
    s.collection.objects.link(o)
    m = o.modifiers.new('cloth', 'CLOTH')
    q = m.settings
    q.quality = 6
    q.mass = massa
    q.tension_stiffness = q.compression_stiffness = rigidez
    q.shear_stiffness = rigidez * 0.5
    q.bending_stiffness = dobra
    q.air_damping = 1.5
    q.tension_damping = q.compression_damping = quieto
    q.shrink_min = encolhe
    m.collision_settings.collision_quality = 3
    m.collision_settings.distance_min = folga
    m.collision_settings.use_self_collision = False
    if preso is not None:
        g = o.vertex_groups.new(name='preso')
        for i in np.where(preso > 0.01)[0]:
            g.add([int(i)], float(preso[i]), 'REPLACE')
        q.vertex_group_mass = 'preso'
        q.pin_stiffness = 1.0
    m.point_cache.frame_end = quadros + 2
    s.frame_end = quadros + 2
    for f in range(1, quadros + 1):
        s.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    V = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', V)
    V = de(V.reshape(-1, 3))
    r = Peca(V, p.F, p.FT, p.uv, p.W)
    r.D = p.D
    return r
