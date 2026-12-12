"""Small mesh / material helpers shared by characters and sets (Blender 4.x / 5.x)."""
import bpy, bmesh, math
from mathutils import Vector, Euler, Matrix

_MATS = {}

def hexrgb(h, a=1.0):
    h = h.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), a)

def mat(color, rough=0.55, name=None, emit=0.0, sss=0.0, sheen=0.0, spec=0.35, metal=0.0):
    key = name or f'{color}_{rough}_{emit}_{sss}_{sheen}_{metal}'
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.new(key); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = hexrgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = spec
    if sss and 'Subsurface Weight' in b.inputs:
        b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
        if 'Subsurface Scale' in b.inputs: b.inputs['Subsurface Scale'].default_value = 0.03
    if sheen and 'Sheen Weight' in b.inputs: b.inputs['Sheen Weight'].default_value = sheen
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(color); b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = hexrgb(color)
    _MATS[key] = m; return m

def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj); return obj

def mesh_obj(name, verts, faces, material=None, smooth=True, subsurf=0, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); link(o, coll)
    if material: o.data.materials.append(material)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if subsurf:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = subsurf; m.render_levels = subsurf
    return o

def lathe(name, profile, material=None, segs=32, sx=1.0, sy=1.0, subsurf=1, coll=None, cap=True):
    """Revolve a profile [(z, r), ...] around the Z axis. sx/sy squash the cross-section."""
    verts, faces = [], []
    for z, r in profile:
        for i in range(segs):
            a = 2 * math.pi * i / segs
            verts.append((math.cos(a) * r * sx, math.sin(a) * r * sy, z))
    n = len(profile)
    for j in range(n - 1):
        for i in range(segs):
            a = j * segs + i; b = j * segs + (i + 1) % segs
            faces.append((a, b, b + segs, a + segs))
    if cap:
        verts.append((0, 0, profile[0][0])); c0 = len(verts) - 1
        verts.append((0, 0, profile[-1][0])); c1 = len(verts) - 1
        for i in range(segs):
            faces.append((c0, (i + 1) % segs, i))
            faces.append((c1, (n - 1) * segs + i, (n - 1) * segs + (i + 1) % segs))
    return mesh_obj(name, verts, faces, material, True, subsurf, coll)

def capsule_profile(length, r0, r1=None, steps=8):
    """Profile from z=0 down to z=-length, rounded ends of radius r0 (top) and r1 (bottom)."""
    r1 = r0 if r1 is None else r1; p = []
    for i in range(steps + 1):
        a = math.pi / 2 * (1 - i / steps); p.append((math.sin(a) * r0, math.cos(a) * r0))
    for i in range(1, steps + 1):
        a = math.pi / 2 * i / steps; p.append((-length - math.sin(a) * r1, math.cos(a) * r1))
    p[0] = (p[0][0], 0.0005); p[-1] = (p[-1][0], 0.0005)
    return p

def capsule(name, length, r0, r1=None, material=None, segs=20, sx=1, sy=1, coll=None):
    return lathe(name, capsule_profile(length, r0, r1), material, segs, sx, sy, 1, coll, cap=False)

def sphere(name, r, material=None, loc=(0, 0, 0), scale=(1, 1, 1), segs=32, rings=16, coll=None, subsurf=1):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); link(o, coll)
    for p in me.polygons: p.use_smooth = True
    if material: me.materials.append(material)
    o.location = loc; o.scale = scale
    if subsurf:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = subsurf; m.render_levels = subsurf
    return o

def rbox(name, size, material=None, loc=(0, 0, 0), bevel=0.02, coll=None, rot=(0, 0, 0), segs=3):
    """Rounded box. size = full (x, y, z); bevel radius in metres."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); link(o, coll); o.location = loc; o.rotation_euler = rot
    if material: me.materials.append(material)
    if bevel:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = segs; m.limit_method = 'NONE'; m.use_clamp_overlap = True
        m.harden_normals = False
        for p in me.polygons: p.use_smooth = True
        if hasattr(m, 'harden_normals'): m.harden_normals = True
    return o

def curve_tube(name, pts, radius, material=None, coll=None, taper=None):
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = radius; cd.bevel_resolution = 6
    cd.use_fill_caps = True
    sp = cd.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts): p.co = (c[0], c[1], c[2], 1)
    if taper is not None:
        for p, w in zip(sp.points, taper): p.radius = w
    o = bpy.data.objects.new(name, cd); link(o, coll)
    if material: cd.materials.append(material)
    return o

def empty(name, loc=(0, 0, 0), parent=None, coll=None):
    e = bpy.data.objects.new(name, None); link(e, coll); e.empty_display_size = 0.05
    e.location = loc
    if parent: e.parent = parent
    e.rotation_mode = 'XYZ'
    return e

def parent(child, par, loc=None):
    child.parent = par
    if loc is not None: child.location = loc
    return child

def text_obj(name, body, size, material, loc=(0, 0, 0), rot=(0, 0, 0), coll=None, extrude=0.002, align='CENTER'):
    cd = bpy.data.curves.new(name, 'FONT'); cd.body = body; cd.size = size; cd.extrude = extrude
    cd.align_x = align; cd.align_y = 'CENTER'
    o = bpy.data.objects.new(name, cd); link(o, coll); o.location = loc; o.rotation_euler = rot
    cd.materials.append(material); return o

def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

def deg(*a): return tuple(math.radians(x) for x in a)
