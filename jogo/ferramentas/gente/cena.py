"""Ajudas do Blender: malha a partir de matrizes, material com textura, luz de estúdio e fotografia."""

import bpy, math, os
import numpy as np


def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def malha(nome, V, F, uv=None, FT=None, mats=None):
    """F: (n,4) ou (n,3) ou lista achatada com tamanhos. V em metros com y para cima → Blender z para cima."""
    me = bpy.data.meshes.new(nome)
    F = np.asarray(F)
    me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], F.tolist(), False)
    if uv is not None:
        c = me.uv_layers.new(name='uv')
        c.data.foreach_set('uv', uv[np.asarray(FT).ravel()].astype(np.float32).ravel())
    me.shade_smooth()
    o = bpy.data.objects.new(nome, me)
    bpy.context.collection.objects.link(o)
    if mats:
        o.data.materials.append(mats)
    return o


def imagem(f, dado=False):
    i = bpy.data.images.load(os.path.abspath(f), check_existing=True)
    if dado:
        i.colorspace_settings.name = 'Non-Color'
    return i


def material(nome, cor=None, img=None, normal=None, rug=0.6, alfa=False, tom=None, forca=1.0, sss=0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    n = m.node_tree
    b = n.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rug
    if cor:
        b.inputs['Base Color'].default_value = (*cor, 1)
    if img:
        t = n.nodes.new('ShaderNodeTexImage')
        t.image = imagem(img)
        saida = t.outputs['Color']
        if tom:
            x = n.nodes.new('ShaderNodeMix')
            x.data_type = 'RGBA'
            x.blend_type = 'MULTIPLY'
            x.inputs['Factor'].default_value = 1
            n.links.new(saida, x.inputs['A'])
            x.inputs['B'].default_value = (*tom, 1)
            saida = x.outputs['Result']
        n.links.new(saida, b.inputs['Base Color'])
        if alfa:
            n.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if normal:
        t = n.nodes.new('ShaderNodeTexImage')
        t.image = imagem(normal, True)
        q = n.nodes.new('ShaderNodeNormalMap')
        q.inputs['Strength'].default_value = forca
        n.links.new(t.outputs['Color'], q.inputs['Color'])
        n.links.new(q.outputs['Normal'], b.inputs['Normal'])
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (0.012, 0.004, 0.002)
    return m


def estudio(sol=3.2, ceu=0.9):
    w = bpy.data.worlds.new('c')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.72, 0.85, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = ceu
    l = bpy.data.lights.new('sol', 'SUN')
    l.energy = sol
    l.angle = 0.03
    l.color = (1, 0.94, 0.85)
    o = bpy.data.objects.new('sol', l)
    o.rotation_euler = (math.radians(48), 0, math.radians(38))
    bpy.context.collection.objects.link(o)


def foto(saida, de, para, lente=50, w=900, h=700, amostras=24):
    s = bpy.context.scene
    c = bpy.data.cameras.new('c')
    c.lens = lente
    o = bpy.data.objects.new('c', c)
    bpy.context.collection.objects.link(o)
    from mathutils import Vector

    a, b = Vector((de[0], -de[2], de[1])), Vector((para[0], -para[2], para[1]))
    o.location = a
    o.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler()
    s.camera = o
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = amostras
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.filepath = os.path.abspath(saida)
    s.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True)
