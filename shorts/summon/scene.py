"""The Kid Who Couldn't Summon: whole Short built in one Blender script.

Run (frames):  python3 scene.py -- <width> <first> <last> <samples> <step> <outdir>
Only some frames:  FRAMES=1,120,300 python3 scene.py -- 360 0 0 16 1 sheet
No arguments: builds the scene only (quick code check).
"""
import os, bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix

random.seed(11)
FPS = 30
F = lambda s: int(round(s * FPS)) + 1
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = FPS
col = sc.collection
prefs = bpy.context.preferences.edit
def interp(t): prefs.keyframe_new_interpolation_type = t
interp('BEZIER')
TAG = 'town'
RX = 1000          # ravine set offset
pi = math.pi

# ---------------------------------------------------------------- shot table
# (start time in s, name, sets visible, dusk?)
SHOTS = [
    (0.00, 's01', 'town', 1), (2.90, 's02', 'town', 1), (4.56, 's03a', 'town draw', 1), (7.98, 's03b', 'town draw', 1),
    (9.44, 's04', 'town', 1), (11.66, 's05', 'town', 1), (15.04, 's06', 'town', 1), (17.48, 's07a', 'town', 1),
    (19.46, 's07b', 'town', 1), (21.48, 's08', 'town', 1), (23.78, 's09', 'town', 1),
    (25.82, 's10', 'town', 0), (28.46, 's11', 'town beastT', 0), (30.74, 's12a', 'town beastT', 0),
    (32.60, 's12b', 'town beastT', 0), (34.46, 's13a', 'town', 0), (35.98, 's13b', 'town', 0),
    (37.74, 's14a', 'rav mcB grab beastR', 0), (38.34, 's14b', 'rav mcB grab beastR', 0),
    (39.98, 's15', 'rav mcF', 0), (43.48, 's16', 'rav mcF crack', 0), (45.26, 's17', 'rav mcF crack', 0),
    (47.60, 's18', 'rav mcF crack guard', 0), (50.52, 's19a', 'rav mcF guard', 0),
    (51.74, 's19b', 'rav mcF guard', 0), (52.46, 's19c', 'rav mcF guard', 0),
    (54.28, 's20', 'rav mcF guard beastR', 0), (57.04, 's21', 'rav mcF guard', 0),
    (59.12, 's22', 'town', 1), (61.34, 's23', 'town ghost', 1), (63.72, 's24', 'town ghost', 1),
    (67.36, 's25', 'rav mcF guard', 0),
]
LAST = F(69.80)
SF = {n: F(t) for t, n, _, _ in SHOTS}                      # shot start frames
NXT = {SHOTS[i][1]: (F(SHOTS[i + 1][0]) - 1 if i + 1 < len(SHOTS) else LAST) for i in range(len(SHOTS))}
def S(n): return SF[n], NXT[n]                               # (first, last) frame of a shot

# ---------------------------------------------------------------- helpers
MATS = {}
def tag(o): o['set'] = TAG; return o

def mat(name, color, rough=0.6, emit=None, strength=0.0, metal=0.0, alpha=1.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    b = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1: b.inputs["Alpha"].default_value = alpha
    MATS[name] = m
    return m

def bsdf(m): return [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
def kmat(m, f, inp, val):
    i = bsdf(m).inputs[inp]; i.default_value = val; i.keyframe_insert('default_value', frame=f)

def stone(name, color, bump=0.6, alpha=1.0, emit=None, strength=0.0):
    m = mat(name, color, 0.92, emit, strength, alpha=alpha)
    nt = m.node_tree; b = bsdf(m)
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 0.6; nz.inputs['Detail'].default_value = 8
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def obj_from_bm(name, bm, m, parent=None, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if m: me.materials.append(m)
    o.location = loc; o.rotation_mode = 'XYZ'
    if parent: o.parent = parent
    return tag(o)

def box(name, size, loc, m, bevel=0.06, parent=None, off=(0, 0, 0), seg=2, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0] + off[0], v.co.y * size[1] + off[1], v.co.z * size[2] + off[2]))
    o = obj_from_bm(name, bm, m, parent, loc)
    if rot: o.rotation_euler = rot
    if bevel > 0:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg
        for p in o.data.polygons: p.use_smooth = True
    return o

def sphere(name, r, loc, m, parent=None, scale=(1, 1, 1), seg=24):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    o = obj_from_bm(name, bm, m, parent, loc); o.scale = scale
    for p in o.data.polygons: p.use_smooth = True
    return o

def cyl(name, r, h, loc, m, parent=None, rot=(0, 0, 0), r2=None, segs=16, base=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if base:
        for v in bm.verts: v.co.z += h / 2
    o = obj_from_bm(name, bm, m, parent, loc); o.rotation_euler = rot
    return o

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None); col.objects.link(e); e.location = loc; e.rotation_mode = 'XYZ'
    if parent: e.parent = parent
    return tag(e)

def light(name, kind, loc, energy, color=(1, 1, 1), rot=(0, 0, 0), size=1, parent=None, soft=0.4):
    l = bpy.data.lights.new(name, kind); l.energy = energy; l.color = color
    if kind == 'AREA': l.size = size
    if kind == 'POINT': l.shadow_soft_size = soft
    if kind == 'SUN': l.angle = 0.05
    o = bpy.data.objects.new(name, l); col.objects.link(o); o.location = loc; o.rotation_euler = rot
    if parent: o.parent = parent
    return tag(o)

def key(o, f, loc=None, rot=None, scale=None):
    if loc is not None: o.location = loc; o.keyframe_insert('location', frame=f)
    if rot is not None: o.rotation_euler = rot; o.keyframe_insert('rotation_euler', frame=f)
    if scale is not None:
        if isinstance(scale, (int, float)): scale = (scale, scale, scale)
        o.scale = scale; o.keyframe_insert('scale', frame=f)

def kl(l, f, energy):   # key a light's energy
    l.data.energy = energy; l.data.keyframe_insert('energy', frame=f)

def aim(o, frm, to):
    o.location = frm; o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (Vector(to) - Vector(frm)).to_track_quat('Z', 'Y')

def face_rz(frm, to):    # rotation z so that a -Y facing object looks from frm to to
    return math.atan2(to[0] - frm[0], -(to[1] - frm[1]))

BLACK = mat('black', (0.01, 0.01, 0.01), 0.3)
WHITE = mat('white', (0.9, 0.9, 0.88), 0.4)

# ---------------------------------------------------------------- characters
def character(name, skin, shirt, pants, hair=None, hairstyle='cap', mouth='smile', hat=None, apron=False):
    Sk = mat('skin_%s' % name, skin, 0.5); T = mat('shirt_%s' % name, shirt, 0.7); P = mat('pants_%s' % name, pants, 0.7)
    root = empty(name); c = {'root': root}
    c['torso'] = box(name + '_torso', (2, 1, 2), (0, 0, 3), T, 0.07, root)
    c['legL'] = box(name + '_legL', (0.96, 0.96, 2), (-0.5, 0, 2), P, 0.07, root, off=(0, 0, -1))
    c['legR'] = box(name + '_legR', (0.96, 0.96, 2), (0.5, 0, 2), P, 0.07, root, off=(0, 0, -1))
    for s, n in ((-1, 'armL'), (1, 'armR')):
        a = box(name + '_' + n, (0.96, 0.96, 2), (s * 1.5, 0, 3.9), T, 0.07, root, off=(0, 0, -0.9))
        box(name + '_' + n + 'h', (0.97, 0.97, 0.6), (0, 0, -1.6), Sk, 0.07, a)
        c[n] = a
    h = box(name + '_head', (1.3, 1.3, 1.25), (0, 0, 4.02), Sk, 0.22, root, off=(0, 0, 0.66), seg=4)
    c['head'] = h
    for s in (-1, 1):
        sphere(name + '_eye', 0.1, (s * 0.27, -0.645, 0.8), BLACK, h, scale=(0.9, 0.25, 1.5), seg=12)
    c['eyes'] = [o for o in h.children if o.name.startswith(name + '_eye')]
    for e_ in c['eyes']:
        sphere(name + '_glint', 0.035, (0.03, -0.09, 0.05), WHITE, e_, seg=8)
    M = {}
    for kind, (a0, zc) in (('smile', (205, 0.68)), ('frown', (25, 0.18))):
        cu = bpy.data.curves.new(name + '_m' + kind, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.035
        sp = cu.splines.new('POLY'); N = 12; sp.points.add(N - 1)
        for i in range(N):
            an = math.radians(a0 + i * (130 / (N - 1)))
            sp.points[i].co = (0.3 * math.cos(an), 0, 0.3 * math.sin(an), 1)
        mo = bpy.data.objects.new(name + '_mouth' + kind, cu); col.objects.link(mo); tag(mo); mo.parent = h
        mo.location = (0, -0.655, zc); cu.materials.append(BLACK); M[kind] = mo
    M['flat'] = box(name + '_mouthflat', (0.4, 0.05, 0.06), (0, -0.65, 0.38), BLACK, 0.01, h)
    M['o'] = sphere(name + '_moutho', 0.11, (0, -0.645, 0.38), BLACK, h, scale=(1, 0.25, 1.2), seg=12)
    M['open'] = sphere(name + '_mouthopen', 0.17, (0, -0.645, 0.34), BLACK, h, scale=(1.2, 0.25, 1.5), seg=12)
    BR = {}
    for kind, dz, rl in (('neutral', 0, 0), ('worried', 0.01, 0.35), ('angry', -0.02, -0.4), ('raised', 0.07, 0)):
        BR[kind] = [box(name + '_brow' + kind, (0.34, 0.05, 0.07), (s_ * 0.28, -0.70, 0.91 + dz), BLACK, 0.01, h, rot=(0, s_ * rl, 0)) for s_ in (-1, 1)]
    c['mouths'] = M; c['brows'] = BR
    FACES.append(c)
    face(c, -100, mouth if mouth in M else 'smile', 'neutral')
    if hair:
        H = mat('hair_%s' % name, hair, 0.8)
        box(name + '_hair', (1.42, 1.42, 0.5), (0, 0.03, 1.22), H, 0.12, h)
        box(name + '_hairb', (1.42, 0.5, 1.0), (0, 0.5, 0.7), H, 0.12, h)
        if hairstyle == 'spiky':
            for i in range(9):
                x = (i % 3 - 1) * 0.42; y = (i // 3 - 1) * 0.42
                cyl(name + '_spk', 0.26, 0.7, (x, y, 1.55), H, h, rot=(random.uniform(-.5, .5), random.uniform(-.5, .5), 0), r2=0.0)
        if hairstyle == 'pony':
            box(name + '_pony', (0.5, 0.5, 1.3), (0, 0.95, 0.6), H, 0.15, h)
    if hat == 'chef':
        cyl(name + '_hat', 0.68, 1.3, (0, 0, 1.85), WHITE, h); sphere(name + '_hatt', 0.85, (0, 0, 2.6), WHITE, h, scale=(1, 1, 0.6))
        box(name + '_mus', (0.8, 0.06, 0.18), (0, -0.66, 0.58), mat('mus', (0.15, 0.08, 0.04), 0.8), 0.04, h)
    if hat == 'hood':
        Hd = mat('hood_%s' % name, shirt, 0.75)
        box(name + '_hood', (1.5, 1.5, 0.6), (0, 0.06, 1.24), Hd, 0.2, h)
        box(name + '_hoodb', (1.5, 0.55, 1.4), (0, 0.5, 0.55), Hd, 0.2, h)
    if apron:
        box(name + '_apron', (1.7, 0.08, 2.6), (0, -0.53, -0.2), WHITE, 0.03, c['torso'])
    return c

FACES = []
def face(c, f, mouth=None, brows=None, eyes=None):
    """switch expression from frame f (instant)"""
    prev = prefs.keyframe_new_interpolation_type; interp('CONSTANT')
    if mouth:
        for k, o in c['mouths'].items(): o.scale = (1, 1, 1) if k == mouth else (0, 0, 0); o.keyframe_insert('scale', frame=f)
    if brows:
        for k, ps in c['brows'].items():
            for o in ps: o.scale = (1, 1, 1) if k == brows else (0, 0, 0); o.keyframe_insert('scale', frame=f)
    if eyes:
        sc_ = {'normal': (0.9, 0.25, 1.5), 'wide': (1.3, 0.25, 2.0), 'squint': (1.0, 0.25, 0.7)}[eyes]
        for e_ in c['eyes']: e_.scale = sc_; e_.keyframe_insert('scale', frame=f)
    interp(prev)

def talk(c, f0, f1, rest_mouth='flat'):
    i = 0
    for f in range(f0, f1, 4):
        face(c, f, 'o' if i % 2 == 0 else ('open' if i % 3 == 0 else 'flat')); i += 1
    face(c, f1, rest_mouth)

def pose(c, f, **parts):
    for k, v in parts.items(): key(c[k], f, rot=v)

def rest(c, f):
    pose(c, f, armL=(0, 0, 0), armR=(0, 0, 0), legL=(0, 0, 0), legR=(0, 0, 0), head=(0, 0, 0))

def walk(c, f0, f1, period=16, amp=0.55):
    i = 0
    for f in range(f0, f1 + 1, period // 2):
        s = 1 if i % 2 == 0 else -1
        pose(c, f, legL=(amp * s, 0, 0), legR=(-amp * s, 0, 0), armL=(-0.7 * amp * s, 0, 0), armR=(0.7 * amp * s, 0, 0))
        i += 1

def flail(c, f0, f1, amp=0.6, speed=1.0, ph=0.0):
    step = max(4, int(10 / speed)); i = 0
    for f in range(f0, f1 + 1, step):
        s = math.sin(i * 1.3 + ph); q = math.cos(i * 1.1 + ph)
        pose(c, f, armL=(amp * s - 0.3, -0.9 - 0.3 * q, 0), armR=(-amp * s - 0.3, 0.9 + 0.3 * q, 0),
             legL=(0.5 * amp * q, -0.25, 0), legR=(-0.5 * amp * q, 0.25, 0), head=(0.15 * s, 0, 0.2 * q))
        i += 1

# ---------------------------------------------------------------- creatures (all face -Y)
def fox(name, color=(1.0, 0.38, 0.08), fire=True):
    e = empty(name)
    O = mat(name + 'fur', color, 0.6, (1.0, 0.3, 0.05) if fire else None, 0.9 if fire else 0)
    Wt = mat('foxw', (1, 0.92, 0.85), 0.7)
    box(name + '_b', (1.0, 2.0, 1.0), (0, 0, 1.35), O, 0.18, e)
    neck = empty(name + '_neck', (0, -0.9, 1.75), e)
    h = box(name + '_h', (1.05, 1.0, 0.95), (0, -0.4, 0.35), O, 0.2, neck)
    box(name + '_sn', (0.5, 0.6, 0.4), (0, -0.6, -0.2), Wt, 0.1, h)
    sphere(name + '_nose', 0.09, (0, -0.92, -0.08), BLACK, h, seg=8)
    for s in (-1, 1):
        cyl(name + '_ear', 0.25, 0.6, (s * 0.3, 0.1, 0.72), O, h, r2=0.0, segs=4)
        sphere(name + '_eye', 0.08, (s * 0.25, -0.5, 0.15), BLACK, h, scale=(1, 0.3, 1.3), seg=10)
        for t in (-1, 1):
            box(name + '_leg', (0.32, 0.32, 1.0), (s * 0.33, t * 0.7, 0.5), O, 0.08, e)
    tail = empty(name + '_tail', (0, 1.0, 1.6), e)
    cyl(name + '_tl', 0.45, 1.8, (0, 0.8, 0.5), O, tail, rot=(-1.0, 0, 0), r2=0.12)
    tip = None
    if fire:
        tip = sphere(name + '_flame', 0.42, (0, 1.7, 1.05), mat('flame', (1, 0.8, 0.2), 0.5, (1.0, 0.55, 0.08), 6), tail, scale=(1, 1, 1.4))
        light(name + '_l', 'POINT', (0, 0, 2.4), 60, (1, 0.5, 0.15), parent=e)
    return {'root': e, 'head': neck, 'tail': tail, 'tip': tip}

def dog(name):
    e = empty(name); O = mat('dogfur', (0.55, 0.36, 0.2), 0.8); D = mat('dogdark', (0.25, 0.15, 0.08), 0.8)
    box(name + '_b', (1.1, 2.2, 1.1), (0, 0, 1.4), O, 0.18, e)
    neck = empty(name + '_neck', (0, -1.0, 1.9), e)
    h = box(name + '_h', (1.15, 1.1, 1.05), (0, -0.4, 0.4), O, 0.22, neck)
    box(name + '_sn', (0.6, 0.6, 0.45), (0, -0.7, -0.15), D, 0.12, h)
    sphere(name + '_nose', 0.12, (0, -1.0, 0.0), BLACK, h, seg=8)
    for s in (-1, 1):
        box(name + '_ear', (0.25, 0.4, 0.9), (s * 0.62, 0, 0.1), D, 0.08, h)
        sphere(name + '_eye', 0.08, (s * 0.25, -0.56, 0.25), BLACK, h, scale=(1, 0.3, 1.3), seg=10)
        for t in (-1, 1):
            box(name + '_leg', (0.36, 0.36, 1.0), (s * 0.35, t * 0.75, 0.5), O, 0.08, e)
    tail = empty(name + '_tail', (0, 1.1, 1.8), e)
    box(name + '_tl', (0.25, 0.25, 1.0), (0, 0, 0.4), D, 0.08, tail, rot=(-0.6, 0, 0))
    return {'root': e, 'head': neck, 'tail': tail}

def owl(name):
    e = empty(name); O = mat('owlb', (0.42, 0.28, 0.16), 0.85); L = mat('owll', (0.8, 0.7, 0.55), 0.85)
    Y = mat('owle', (1, 0.85, 0.2), 0.3, (1, 0.75, 0.1), 1.5)
    sphere(name + '_b', 0.8, (0, 0, 1.0), O, e, scale=(1, 0.9, 1.15))
    sphere(name + '_belly', 0.6, (0, -0.35, 0.85), L, e, scale=(1, 0.6, 1.1))
    for s in (-1, 1):
        sphere(name + '_eyew', 0.24, (s * 0.3, -0.68, 1.45), WHITE, e, scale=(1, 0.5, 1))
        sphere(name + '_eyey', 0.15, (s * 0.3, -0.8, 1.45), Y, e, scale=(1, 0.4, 1))
        sphere(name + '_eyep', 0.07, (s * 0.3, -0.86, 1.45), BLACK, e, scale=(1, 0.4, 1))
        cyl(name + '_tuft', 0.15, 0.4, (s * 0.45, -0.1, 1.95), O, e, rot=(0, s * 0.4, 0), r2=0, segs=4)
    cyl(name + '_beak', 0.08, 0.25, (0, -0.85, 1.25), mat('beak', (0.9, 0.6, 0.1), 0.5), e, rot=(1.7, 0, 0), r2=0, segs=6)
    wings = []
    for s in (-1, 1):
        p = empty(name + '_wp', (s * 0.7, 0.05, 1.3), e)
        box(name + '_wing', (0.15, 1.0, 1.4), (0, 0, -0.6), O, 0.06, p)
        wings.append((p, s))
    return {'root': e, 'wings': wings}

def flap(o, f0, f1, period=8, amp=1.1, rest_=0.15):
    i = 0
    for f in range(f0, f1 + 1, period // 2):
        a = amp if i % 2 == 0 else -0.2
        for p, s in o['wings']: key(p, f, rot=(0, s * a, 0))
        i += 1

def dragon(name):
    e = empty(name); G = mat('drag', (0.15, 0.55, 0.2), 0.5); Yb = mat('dragb', (0.85, 0.75, 0.3), 0.6)
    box(name + '_b', (0.9, 1.7, 0.9), (0, 0, 0), G, 0.2, e)
    box(name + '_belly', (0.7, 1.3, 0.2), (0, 0, -0.42), Yb, 0.06, e)
    h = box(name + '_h', (0.8, 0.9, 0.75), (0, -1.15, 0.45), G, 0.18, e)
    box(name + '_sn', (0.55, 0.6, 0.4), (0, -0.6, -0.12), G, 0.1, h)
    for s in (-1, 1):
        sphere(name + '_eye', 0.08, (s * 0.22, -0.42, 0.18), BLACK, h, scale=(1, 0.3, 1.3), seg=10)
        cyl(name + '_horn', 0.1, 0.4, (s * 0.25, 0.25, 0.48), Yb, h, rot=(-0.5, 0, 0), r2=0, segs=6)
    cyl(name + '_tail', 0.3, 1.4, (0, 1.4, -0.1), G, e, rot=(-1.4, 0, 0), r2=0.04)
    wings = []
    for s in (-1, 1):
        p = empty(name + '_wp', (s * 0.45, 0, 0.35), e)
        box(name + '_wing', (1.6, 1.1, 0.08), (s * 0.8, 0, 0), mat('dragw', (0.1, 0.35, 0.15), 0.5), 0.03, p)
        wings.append((p, -s))
    return {'root': e, 'head': h, 'wings': wings}

def wingflap(o, f0, f1, period=6, amp=0.7):
    i = 0
    for f in range(f0, f1 + 1, period // 2):
        a = amp if i % 2 == 0 else -amp
        for p, s in o['wings']: key(p, f, rot=(0, s * a, 0))
        i += 1

def beast(name, s):
    root = empty(name); root.scale = (s, s, s)
    M = mat('beast', (0.06, 0.035, 0.085), 0.55)
    Gm = mat('beasteye', (0.4, 1, 0.3), 0.3, (0.35, 1.0, 0.25), 8)
    Gc = mat('beastcrk', (0.3, 1, 0.3), 0.3, (0.25, 1.0, 0.2), 3)
    B = {'root': root}
    for sx, n in ((-1, 'legL'), (1, 'legR')):
        B[n] = box(name + n, (7, 7, 20), (sx * 5.5, 0, 20), M, 0.6, root, off=(0, 0, -10))
        box(name + n + 'f', (8, 10, 3), (0, -1.5, -18.5), M, 0.6, B[n])
    t = box(name + '_t', (18, 11, 19), (0, 0, 29), M, 0.9, root, rot=(0.15, 0, 0)); B['torso'] = t
    box(name + '_hump', (15, 8, 9), (0, 3.5, 7.5), M, 0.9, t)
    for i in range(6):
        cyl(name + '_spk', 1.3, 5, (random.uniform(-5, 5), 6 + random.uniform(0, 1.5), random.uniform(0, 10)), M, t, rot=(-1.1, 0, random.uniform(-.3, .3)), r2=0, segs=6)
    for i in range(7):
        box(name + '_crk', (random.uniform(3, 7), 0.3, 0.35), (random.uniform(-5, 5), -5.55, random.uniform(-6, 6)), Gc, 0.05, t, rot=(0, random.uniform(-1, 1), 0))
    neck = empty(name + '_neck', (0, -2, 9.5), t); B['head'] = neck
    h = box(name + '_h', (9, 8, 7.5), (0, -2.5, 3), M, 0.9, neck)
    for sx in (-1, 1):
        box(name + '_eye', (2.6, 0.5, 1.1), (sx * 2.1, -4.05, 1.0), Gm, 0.1, h, rot=(0, sx * 0.25, 0))
        cyl(name + '_horn', 1.4, 8, (sx * 3.4, 0.5, 5.5), M, h, rot=(-0.3, sx * 0.55, 0), r2=0, segs=8)
    for i in range(6):
        cyl(name + '_tooth', 0.38, 1.3, (-2.5 + i, -4.1, -2.0), WHITE, h, rot=(pi, 0, 0), r2=0, segs=6)
    light(name + '_glow', 'POINT', (0, -9, 1), 5000, (0.3, 1, 0.3), parent=h, soft=2)
    for sx, n in ((-1, 'armL'), (1, 'armR')):
        a = box(name + n, (6, 6, 22), (sx * 12, -1, 6.5), M, 0.6, t, off=(0, 0, -11)); B[n] = a
        box(name + n + 'f', (8.5, 8.5, 7), (0, 0, -24.5), M, 0.8, a)
        for i in (-1, 0, 1):
            cyl(name + '_claw', 0.7, 3, (i * 2.6, -3.5, -28.5), mat('claw', (0.85, 0.82, 0.7), 0.4), a, rot=(0.4, 0, 0), r2=0, segs=6)
    return B

def marble(name, color, vein, bump=0.5):
    m = stone(name, color, bump)
    nt = m.node_tree; b = bsdf(m)
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 0.35; nz.inputs['Detail'].default_value = 10
    try: nz.inputs['Distortion'].default_value = 2.5
    except Exception: pass
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.495; e[0].color = (*color, 1); e[1].position = 0.515; e[1].color = (*color, 1)
    e2 = e.new(0.505); e2.color = (*vein, 1)
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], rp.inputs[0])
    nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    return m

def guardian(name, ghost=False):
    root = empty(name); G = {'root': root}
    if ghost:
        ST = mat('ghost', (0.35, 0.45, 0.6), 0.6, (0.4, 0.55, 0.8), 0.25, alpha=0.0)
        CR = mat('ghostcrk', (1, 0.4, 0.1), 0.4, (1.0, 0.35, 0.05), 2.0, alpha=0.0)
        EY = mat('ghosteye', (1, 0.3, 0.05), 0.3, (1.0, 0.3, 0.04), 12, alpha=0.0)
        CL = BD = CLAW = TEETH = SOCK = ST
    else:
        ST = marble('marble', (0.78, 0.76, 0.73), (0.3, 0.28, 0.27), 0.5)
        CR = mat('crack', (1, 0.4, 0.1), 0.4, (1.0, 0.35, 0.05), 3.0)
        EY = mat('coal', (1, 0.3, 0.05), 0.3, (1.0, 0.28, 0.03), 6)
        CL = mat('robe', (0.035, 0.035, 0.05), 0.95)
        BD = mat('bandage', (0.42, 0.4, 0.37), 0.95)
        CLAW = mat('blackclaw', (0.01, 0.01, 0.012), 0.25)
        TEETH = mat('teeth', (0.85, 0.82, 0.74), 0.5)
        SOCK = mat('sock', (0.01, 0.01, 0.01), 0.9)
    G['mats'] = (ST, CR, EY)
    def cracks(parent, n, w, h, y, zc=0):
        for i in range(n):
            box(name + '_crk', (random.uniform(1.2, 3.5), 0.25, 0.25), (random.uniform(-w, w), y, zc + random.uniform(-h, h)), CR, 0.04, parent, rot=(0, random.uniform(-1.3, 1.3), 0))
    for sx, n in ((-1, 'legL'), (1, 'legR')):
        G[n] = box(name + n, (7, 7, 16), (sx * 5, 0, 16), ST, 0.7, root, off=(0, 0, -8))
    t = box(name + '_t', (18, 11, 19), (0, 0, 25.5), ST, 1.0, root); G['torso'] = t
    box(name + '_chest', (14, 1.0, 7), (0, -5.6, 4), ST, 0.5, t)
    cracks(t, 10, 7, 7, -5.58)
    # dark sash, knot, hanging tails and a long robe over the legs
    box(name + '_sash', (19.2, 12.2, 4.2), (0, 0, -8.2), CL, 0.5, t)
    box(name + '_knot', (3.2, 1.6, 3.0), (-3.5, -6.4, -8.4), CL, 0.5, t, rot=(0, 0.3, 0))
    for k, x in enumerate((-4.6, -2.4)):
        box(name + '_tail', (1.9, 0.5, 9 + 2 * k), (x, -6.5, -14.5 - k), CL, 0.2, t, rot=(0, 0.12 * (k - 0.5), 0))
    robe = cyl(name + '_robe', 10.6, 15, (0, 0, -17.5), CL, t, r2=10.0, segs=10)
    robe.scale = (1.0, 0.68, 1.0)
    # head: carved grin, jagged crown, glowing seam
    neck = empty(name + '_neck', (0, -0.5, 9.5), t); G['head'] = neck
    h = box(name + '_h', (8, 8.5, 8), (0, -0.3, 4.2), ST, 0.8, neck)
    box(name + '_brow', (8.6, 2.0, 1.8), (0, -3.9, 1.6), ST, 0.4, h)
    box(name + '_mouth', (6.2, 0.5, 2.0), (0, -4.15, -2.4), SOCK, 0.2, h)
    for k in range(9):
        x = -2.8 + k * 0.7; lift = 0.22 * abs(x) ** 1.3
        box(name + '_toothU', (0.55, 0.5, 0.95), (x, -4.32, -1.85 + lift), TEETH, 0.08, h)
        box(name + '_toothL', (0.55, 0.5, 0.85), (x, -4.32, -2.95 + lift), TEETH, 0.08, h)
    for sx in (-1, 1):
        box(name + '_sock', (2.4, 0.5, 1.4), (sx * 1.9, -4.12, 0.2), SOCK, 0.1, h)
        G.setdefault('eyes', []).append(sphere(name + '_eye', 0.75, (sx * 1.9, -4.32, 0.2), EY, h, scale=(1.25, 0.45, 0.75)))
    for k in range(8):
        a = 2 * pi * k / 8 + 0.2; hgt = random.uniform(2.2, 5.0)
        cyl(name + '_spike', random.uniform(0.7, 1.0), hgt, (3.4 * math.sin(a), 3.4 * math.cos(a), 4.0 + hgt / 2),
            ST, h, rot=(-0.35 * math.cos(a), 0.35 * math.sin(a), 0), r2=random.uniform(0.1, 0.35), segs=5)
    for (x, z, ln, rt) in ((0.0, 3.4, 1.6, 0.25), (0.3, 2.1, 1.3, -0.35)):
        box(name + '_seam', (0.22, 0.25, ln), (x, -4.28, z), CR, 0.03, h, rot=(0, rt, 0))
    G['eyelight'] = light(name + '_el', 'POINT', (0, -7, 0.3), 0 if ghost else 900, (1, 0.35, 0.08), parent=h, soft=1.5)
    # four arms: upper and lower, each with a hand of four black-clawed fingers
    for lvl, z in (('U', 7.0), ('D', -1.5)):
        for sx, side in ((-1, 'L'), (1, 'R')):
            n = 'arm' + lvl + side
            a = box(name + n, (5, 5, 15), (sx * (11.5 if lvl == 'U' else 10.8), 0, z), ST, 0.6, t, off=(0, 0, -7.5))
            cracks(a, 3, 1.5, 5, -2.55, -7.5)
            if n == 'armDR':
                box(name + '_band', (5.5, 5.5, 8.0), (0, 0, -10.5), BD, 0.4, a)
                for k in range(4):
                    box(name + '_bandr', (5.7, 5.7, 0.35), (0, 0, -7.2 - k * 2.1), BD, 0.12, a, rot=(0, 0.12 * (1 if k % 2 else -1), 0))
            palm = box(name + n + 'p', (5.5, 1.8, 6), (0, 0, -17.5), ST, 0.5, a)
            fingers = []
            for i, fx in enumerate((-2.0, -0.65, 0.7, 2.05)):
                fp = empty(name + '_fp', (fx, 0, -3.0), palm)
                box(name + '_fing', (1.1, 1.2, 3.4), (0, 0, -1.7), ST, 0.3, fp)
                cyl(name + '_claw', 0.02, 2.2, (0, -0.15, -4.4), CLAW, fp, r2=0.5, segs=8)
                fingers.append(fp)
            G[n] = a; G[n + 'p'] = palm; G[n + 'f'] = fingers
    return G

def curl(G, arm, f, amt):
    for fp in G[arm + 'f']: key(fp, f, rot=(-amt, 0, 0))

# ---------------------------------------------------------------- world: dusk and night skies, mixed by a keyed factor
w = bpy.data.worlds.new('W'); sc.world = w
try: w.use_nodes = True
except Exception: pass
nt = w.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputWorld'); tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Generated'], sep.inputs[0])
def skyramp(c0, c1, p1):
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.0; r.color_ramp.elements[0].color = (*c0, 1)
    r.color_ramp.elements[1].position = p1; r.color_ramp.elements[1].color = (*c1, 1)
    nt.links.new(sep.outputs['Z'], r.inputs[0]); return r
dusk = skyramp((0.95, 0.45, 0.28), (0.1, 0.17, 0.42), 0.55)
night = skyramp((0.07, 0.11, 0.24), (0.008, 0.014, 0.05), 0.6)
noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 350
st = nt.nodes.new('ShaderNodeValToRGB'); st.color_ramp.elements[0].position = 0.74; st.color_ramp.elements[1].position = 0.80
nt.links.new(tc.outputs['Generated'], noise.inputs['Vector']); nt.links.new(noise.outputs[0], st.inputs[0])
addn = nt.nodes.new('ShaderNodeMixRGB'); addn.blend_type = 'ADD'; addn.inputs[0].default_value = 1
nt.links.new(night.outputs[0], addn.inputs[1]); nt.links.new(st.outputs[0], addn.inputs[2])
mix = nt.nodes.new('ShaderNodeMixRGB'); nt.links.new(dusk.outputs[0], mix.inputs[1]); nt.links.new(addn.outputs[0], mix.inputs[2])
bg = nt.nodes.new('ShaderNodeBackground'); bg.inputs[1].default_value = 1.0
nt.links.new(mix.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], out.inputs[0])
MIXF = mix.inputs[0]

TAG = 'sky'
sun = light('sun', 'SUN', (0, 0, 50), 1.6, (1.0, 0.6, 0.45), rot=(math.radians(-76), 0, math.radians(-55)))
moonm = mat('moonm', (1, 1, 1), 1, (0.9, 0.95, 1.0), 3.0)
sphere('moonball', 16, (-150, 620, 260), moonm)
sphere('moonball', 16, (RX - 150, 620, 260), moonm)
interp('CONSTANT')
for t, n, sets, isdusk in SHOTS:
    f = F(t)
    MIXF.default_value = 0.0 if isdusk else 1.0; MIXF.keyframe_insert('default_value', frame=f)
    sun.data.energy = 3.2 if isdusk else 1.8; sun.data.keyframe_insert('energy', frame=f)
    sun.data.color = (1.0, 0.72, 0.52) if isdusk else (0.6, 0.72, 1.0); sun.data.keyframe_insert('color', frame=f)
    sun.rotation_euler = (math.radians(-76), 0, math.radians(-55)) if isdusk else (math.radians(-60), 0, math.radians(-20))
    sun.keyframe_insert('rotation_euler', frame=f)
interp('BEZIER')

# ================================================================ TOWN
TAG = 'town'
COB = stone('cobble', (0.15, 0.13, 0.115), 0.3); PLZ = stone('plaza', (0.3, 0.27, 0.23), 0.25)
box('ground', (600, 600, 1), (0, 0, -0.5), COB, 0)
cyl('plazadisc', 25, 0.12, (0, 0, 0.06), PLZ, segs=48)
WINL = mat('win_lit', (1, 0.8, 0.4), 0.4, (1.0, 0.62, 0.22), 5.0); WIND = mat('win_dark', (0.02, 0.03, 0.06), 0.2)
ROOFS = [(0.3, 0.08, 0.05), (0.08, 0.1, 0.16), (0.16, 0.09, 0.06), (0.07, 0.13, 0.1)]
WALLS = [(0.75, 0.7, 0.6), (0.55, 0.25, 0.2), (0.3, 0.42, 0.55), (0.8, 0.75, 0.45), (0.45, 0.55, 0.4), (0.7, 0.5, 0.55)]

def house(x, y, i, rz=None, sign=None):
    rz = math.atan2(-x, y) if rz is None else rz
    e = empty('house', (x, y, 0)); e.rotation_euler = (0, 0, rz)
    w_, d_, h_ = random.uniform(9, 11), random.uniform(8, 10), random.uniform(7, 10)
    wm = mat('wall%d' % (i % 6), WALLS[i % 6], 0.85); rm = mat('roof%d' % (i % 4), ROOFS[i % 4], 0.8)
    box('hwall', (w_, d_, h_), (0, 0, h_ / 2), wm, 0.08, e)
    bm = bmesh.new(); rh = random.uniform(3, 4.5); ov = 0.6
    vs = [(-w_ / 2 - ov, -d_ / 2 - ov, 0), (w_ / 2 + ov, -d_ / 2 - ov, 0), (w_ / 2 + ov, d_ / 2 + ov, 0), (-w_ / 2 - ov, d_ / 2 + ov, 0), (-w_ / 2 - ov, 0, rh), (w_ / 2 + ov, 0, rh)]
    bv = [bm.verts.new(v) for v in vs]
    for fc in ((0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (0, 3, 2, 1)): bm.faces.new([bv[k] for k in fc])
    roof = obj_from_bm('roof', bm, rm, e, (0, 0, h_))
    box('chim', (1, 1, 2.5), (2, 1, h_ + rh * 0.6), mat('brick', (0.3, 0.12, 0.1), 0.9), 0.05, e)
    fy = -d_ / 2 - 0.03
    for wx in (-2.8, 2.8):
        for wz in (2.6, 5.4):
            if wz > h_ - 1.5: continue
            box('win', (1.6, 0.12, 1.7), (wx, fy, wz), WINL if random.random() < 0.6 else WIND, 0.02, e)
    box('door', (1.5, 0.14, 2.9), (0, fy, 1.45), mat('doorm', (0.16, 0.08, 0.04), 0.6), 0.03, e)
    if sign: box('sign', (3.4, 0.2, 1.0), (0, fy - 0.1, 3.6), mat('signm', sign, 0.6), 0.05, e)
    return {'root': e, 'roof': roof, 'h': h_}

i = 0
for ring_r, n in ((37, 15), (55, 20)):
    for k in range(n):
        a = 2 * pi * k / n + (0.1 if ring_r > 40 else 0)
        x, y = ring_r * math.cos(a), ring_r * math.sin(a)
        if abs(math.atan2(y, x) - pi / 2) < 0.3 and ring_r < 40: continue      # gap for the clock tower
        if abs(math.atan2(y, x) - 0.97) < 0.25 and ring_r < 40: continue      # gap for the smash house
        if abs(abs(math.atan2(y, x)) - pi) < 0.25 and ring_r < 40: continue   # gap for the bakery
        house(x + random.uniform(-1, 1), y + random.uniform(-1, 1), i); i += 1
SMASH = house(21, 32.5, 3)
BAKERY = house(-40, -6, 4, sign=(0.75, 0.45, 0.15))

# clock tower with a bell
TW = stone('tower', (0.42, 0.38, 0.33), 0.4); TX, TY = 0, 44
box('tw_base', (10, 10, 26), (TX, TY, 13), TW, 0.2)
box('tw_trim', (11, 11, 1.2), (TX, TY, 26.2), TW, 0.1)
for sx in (-1, 1):
    for sy in (-1, 1): box('tw_pil', (1.6, 1.6, 7), (TX + sx * 4.2, TY + sy * 4.2, 30.2), TW, 0.1)
box('tw_top', (11, 11, 1.2), (TX, TY, 34.2), TW, 0.1)
cyl('tw_roof', 7.6, 8, (TX, TY, 38.8), mat('twroof', (0.12, 0.1, 0.14), 0.7), rot=(0, 0, pi / 4), r2=0, segs=4)
cyl('clockface', 3.2, 0.3, (TX, TY - 5.1, 19), mat('clockf', (0.95, 0.9, 0.75), 0.5, (1, 0.85, 0.6), 1.2), rot=(pi / 2, 0, 0), segs=32)
box('hand1', (0.25, 0.2, 2.4), (TX, TY - 5.3, 19.9), BLACK, 0.02)
box('hand2', (1.8, 0.2, 0.25), (TX + 0.8, TY - 5.3, 19), BLACK, 0.02)
bell = empty('bell', (TX, TY, 33.2))
GOLD = mat('gold', (0.8, 0.55, 0.2), 0.3, metal=1.0)
cyl('bellb', 2.0, 2.6, (0, 0, -1.8), GOLD, bell, r2=0.9, segs=24); sphere('clap', 0.4, (0, 0, -3.2), GOLD, bell)
light('belfry', 'POINT', (TX, TY - 2, 30), 400, (1, 0.7, 0.4))

# lanterns around the plaza
POLE = mat('pole', (0.03, 0.03, 0.03), 0.4, metal=0.8); LANT = mat('lant', (1, 0.8, 0.5), 0.3, (1, 0.7, 0.35), 8)
LANTERNS = [(20 * math.cos(2 * pi * k / 8 + 0.2), 20 * math.sin(2 * pi * k / 8 + 0.2)) for k in range(8)] + [(-12, -21.5)]
for x, y in LANTERNS:
    cyl('pole', 0.14, 7, (x, y, 3.5), POLE); box('lantern', (0.8, 0.8, 1.1), (x, y, 7.4), LANT, 0.1)
    box('lcap', (1.1, 1.1, 0.25), (x, y, 8.05), POLE, 0.05)
    light('lampL', 'POINT', (x, y, 7.4), 900, (1, 0.66, 0.35))

# bakery oven
BR = stone('ovenbrick', (0.45, 0.2, 0.12), 0.5)
sphere('oven', 2.4, (-29.5, -4, 0), BR, scale=(1, 1, 0.85))
box('ovenmouth', (0.6, 1.6, 1.4), (-27.2, -4, 0.9), mat('ovenin', (0.02, 0.01, 0.0), 0.9), 0.1)
OVENGLOW = mat('ovenglow', (1, 0.4, 0.1), 0.5, (1.0, 0.35, 0.05), 0.0)
box('ovenfire', (0.2, 1.1, 0.8), (-26.95, -4, 0.75), OVENGLOW, 0.05)
ovenl = light('ovenl', 'POINT', (-26.4, -4, 1.2), 0, (1, 0.45, 0.12))

# summoning circles
def summon_ring(name, loc, r, glow_col, inner=True):
    m = mat('chalk_' + name, (0.85, 0.85, 0.8), 0.9, glow_col, 0.0)
    objs = []
    def curve(nm, pts, cyclic=False):
        cu = bpy.data.curves.new(nm, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.07; cu.bevel_resolution = 1
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for k, p in enumerate(pts): sp.points[k].co = (p[0], p[1], 0, 1)
        o = bpy.data.objects.new(nm, cu); col.objects.link(o); tag(o); o.location = loc; cu.materials.append(m)
        objs.append(o); return o
    N = 72
    main = curve(name + '_ring', [(r * math.cos(2 * pi * k / N), r * math.sin(2 * pi * k / N)) for k in range(N + 1)])
    if inner:
        curve(name + '_ring2', [(0.78 * r * math.cos(2 * pi * k / N), 0.78 * r * math.sin(2 * pi * k / N)) for k in range(N + 1)])
        star = [(0.78 * r * math.cos(pi / 2 + 4 * pi * k / 5), 0.78 * r * math.sin(pi / 2 + 4 * pi * k / 5)) for k in range(6)]
        curve(name + '_star', star)
    lt = light(name + '_l', 'POINT', (loc[0], loc[1], loc[2] + 1.5), 0, glow_col, soft=1.0)
    sparks = []
    for k in range(10):
        a = random.uniform(0, 2 * pi); rr = random.uniform(0.3, 0.9) * r
        sp_ = sphere(name + '_spark', 0.07, (loc[0] + rr * math.cos(a), loc[1] + rr * math.sin(a), 0.2), mat('spark_' + name, glow_col, 0.5, glow_col, 12), seg=8)
        sp_.scale = (0, 0, 0); sparks.append(sp_)
    return {'mat': m, 'light': lt, 'sparks': sparks, 'main': main, 'objs': objs, 'loc': loc}

def glow(R, f0, f1, strength=4, energy=1500, rise=True):
    """circle lights up from f0, fades by f1"""
    interp('BEZIER')
    kmat(R['mat'], f0 - 1, 'Emission Strength', 0.0); kmat(R['mat'], f0 + 6, 'Emission Strength', strength)
    kmat(R['mat'], f1 - 8, 'Emission Strength', strength * 0.8); kmat(R['mat'], f1, 'Emission Strength', 0.0)
    kl(R['light'], f0 - 1, 0); kl(R['light'], f0 + 6, energy); kl(R['light'], f1 - 8, energy * 0.8); kl(R['light'], f1, 0)
    if rise:
        for sp_ in R['sparks']:
            x, y, _ = sp_.location; d = random.uniform(0, 12)
            key(sp_, f0 - 1, loc=(x, y, 0.2), scale=0); key(sp_, f0 + 4 + d, loc=(x, y, 0.5), scale=1.2)
            key(sp_, f1, loc=(x + random.uniform(-.4, .4), y + random.uniform(-.4, .4), random.uniform(4, 7)), scale=0)

def emerge(o, f0, f1, loc, rz=0.0, s=1.0):
    key(o, f0, loc=(loc[0], loc[1], loc[2] - 1.5), rot=(0, 0, rz), scale=0.01)
    key(o, f1, loc=loc, rot=(0, 0, rz), scale=s)

def fcurves_of(idb):
    ad = idb.animation_data
    if not ad or not ad.action: return []
    act = ad.action
    try: return list(act.fcurves)
    except AttributeError: pass
    out_ = []
    for layer in act.layers:
        for strip in layer.strips:
            cb = strip.channelbag(ad.action_slot)
            if cb: out_ += list(cb.fcurves)
    return out_
def val_at(o, path, f):
    v = list(getattr(o, path))
    for fc in fcurves_of(o):
        if fc.data_path == path: v[fc.array_index] = fc.evaluate(f)
    return tuple(v)
def hide(o, f, loc=(0, 0, -50)):   # hold the pose up to f-1, then park out of sight from f
    key(o, f - 1, loc=val_at(o, 'location', f - 1), scale=val_at(o, 'scale', f - 1))
    key(o, f, loc=loc, scale=0.01)

ORANGE, CYAN, GREEN, GOLDC = (1.0, 0.45, 0.1), (0.3, 0.75, 1.0), (0.35, 1.0, 0.35), (1.0, 0.85, 0.4)
C_FOX = summon_ring('cfox', (10, 2, 0.13), 2.4, ORANGE)
C_OWL = summon_ring('cowl', (-9, 7, 0.13), 2.4, CYAN)
C_DRG = summon_ring('cdrg', (0.5, 12, 0.13), 2.4, GREEN)
TAG = 'draw'
C_DOG = summon_ring('cdog', (8, -23, 0.13), 2.2, GOLDC)
TAG = 'town'
C_MC = summon_ring('cmc', (3, -11, 0.13), 2.4, (1, 1, 1))

# people
SKINS = [(1.0, 0.82, 0.6), (0.85, 0.6, 0.45), (0.55, 0.36, 0.24), (0.95, 0.72, 0.55)]
mc = character('mc', (1.0, 0.82, 0.6), (0.09, 0.09, 0.11), (0.12, 0.16, 0.32), (0.04, 0.03, 0.03), 'spiky', 'flat', hat='hood')
fri = character('fri', (0.85, 0.6, 0.45), (0.8, 0.15, 0.12), (0.15, 0.15, 0.2), (0.85, 0.65, 0.2), 'cap', 'smile')
bak = character('bak', (0.95, 0.72, 0.55), (0.95, 0.95, 0.92), (0.25, 0.25, 0.3), None, None, 'smile', hat='chef', apron=True)
EXTRAS = []
SHIRTS = [(0.2, 0.5, 0.3), (0.7, 0.6, 0.2), (0.3, 0.3, 0.7), (0.6, 0.2, 0.5), (0.2, 0.6, 0.65), (0.75, 0.4, 0.2), (0.4, 0.4, 0.42), (0.55, 0.15, 0.2)]
SPOTS = [(-6, -2), (-13, 2), (-4, 15), (6, 15), (14, 10), (-15, 12), (17, -4), (-12, -8), (5, -8), (-2, -9)]
for k, (x, y) in enumerate(SPOTS):
    c = character('ex%d' % k, SKINS[k % 4], SHIRTS[k % 8], (0.15, 0.15, 0.2), [(0.1, 0.06, 0.03), (0.6, 0.4, 0.15), (0.05, 0.05, 0.05)][k % 3], ['cap', 'pony', 'spiky'][k % 3], 'smile')
    c['root'].location = (x, y, 0); c['root'].rotation_euler = (0, 0, face_rz((x, y), (0, 3)))
    EXTRAS.append(c)

# creatures
FX = fox('fox'); OW = owl('owl'); DR = dragon('drg'); DG = dog('dog')
BDR = dragon('bdrg')                        # the baker's dragon
FXS = fox('foxS'); DGS = dog('dogS')        # street fox & dog (scared scenes)
OWS = owl('owlS'); OWR = owl('owlR')        # flying owl and roof owl
BT = beast('beastT', 1.1); BT['root']['set'] = 'beastT'
for o in BT['root'].children_recursive: o['set'] = 'beastT'
GH = guardian('ghost', ghost=True)
for o in [GH['root']] + list(GH['root'].children_recursive): o['set'] = 'ghost'
for o in [DG['root']] + list(DG['root'].children_recursive): o['set'] = 'draw'

# ---------------------------------------------------------------- town animation
s1a, s1b = S('s01')
# shot 1: three circles glowing, creatures rising
glow(C_FOX, -10, s1b + 30); glow(C_OWL, -6, s1b + 30); glow(C_DRG, -3, s1b + 30)
emerge(FX['root'], -12, 34, (10, 2, 0.13), rz=face_rz((10, 2), (0, -28)))
emerge(OW['root'], -8, 30, (-9, 7, 0.13), rz=face_rz((-9, 7), (0, -28)))
key(OW['root'], 50, loc=(-8.5, 6.5, 2.5)); key(OW['root'], s1b, loc=(-7.5, 5.5, 5.5))
flap(OW, 30, s1b + 20)
emerge(DR['root'], -6, 26, (0.5, 12, 2.0), rz=face_rz((0.5, 12), (0, -28)))
key(DR['root'], s1b, loc=(1.5, 11, 6.5)); wingflap(DR, 10, s1b + 10)
hide(OW['root'], s1b + 1); hide(DR['root'], s1b + 1)
for c in EXTRAS[:6]:
    pose(c, s1a, armL=(-2.6, -0.3, 0), armR=(-2.6, 0.3, 0)); pose(c, s1b, armL=(-2.4, -0.4, 0), armR=(-2.4, 0.4, 0))
    pose(c, s1b + 1, armL=(0, 0, 0), armR=(0, 0, 0))
# shot 2: MC alone
s2a, s2b = S('s02')
key(mc['root'], s2a, loc=(3, -15, 0), rot=(0, 0, 0), scale=1); key(mc['root'], s2b, loc=(3, -15, 0), rot=(0, 0, 0))
pose(mc, s2a, head=(0.12, 0, 0)); pose(mc, s2b, head=(0.18, 0, 0.05))
# shot 3a: a hand draws a chalk circle; 3b: it answers with a dog
s3a, s3e = S('s03a'); s3b, s3be = S('s03b')
for o in C_DOG['objs']:
    o.data.bevel_factor_mapping_end = 'SPLINE'
    o.data.bevel_factor_end = 0.0; o.data.keyframe_insert('bevel_factor_end', frame=s3a)
    o.data.bevel_factor_end = 1.0; o.data.keyframe_insert('bevel_factor_end', frame=s3e - 8)
TAG = 'draw'
hand = empty('drawhand', C_DOG['loc'])
SKN = mat('skin_hand', (1.0, 0.82, 0.6), 0.5)
hb = box('handbox', (0.7, 0.9, 0.5), (2.2, 0, 0.35), SKN, 0.12, hand)
box('chalk', (0.2, 0.2, 0.7), (2.2, -0.1, 0.25), WHITE, 0.03, hand)
box('sleeve', (0.95, 0.95, 3.0), (3.0, 0.0, 1.6), mat('shirt_mc', (0.09, 0.09, 0.11)), 0.07, hand, rot=(0, 0.75, 0))
light('drawl', 'POINT', (8, -26, 5), 500, (1, 0.75, 0.5))
TAG = 'town'
interp('LINEAR')
key(hand, s3a, rot=(0, 0, 0)); key(hand, s3e - 8, rot=(0, 0, 2 * pi)); key(hand, s3e - 7, rot=(0, 0, 2 * pi))
key(hand, s3b, loc=(C_DOG['loc'][0], C_DOG['loc'][1], 0), rot=(0, 0, 2 * pi))
key(hand, s3b + 10, loc=(C_DOG['loc'][0] + 1.5, C_DOG['loc'][1], 3), rot=(0, 0, 2 * pi))
interp('BEZIER')
glow(C_DOG, s3b + 2, s3be + 5, strength=5, energy=1800)
emerge(DG['root'], s3b + 6, s3b + 30, (8, -23, 0.13), rz=face_rz((8, -23), (9, -31)))
pose(DG, s3b + 30, head=(0, 0, 0)); pose(DG, s3be, head=(-0.25, 0, 0.2))
key(DG['tail'], s3b + 30, rot=(0, 0.3, 0)); key(DG['tail'], s3b + 36, rot=(0, -0.3, 0)); key(DG['tail'], s3b + 42, rot=(0, 0.3, 0))
hide(DG['root'], s3be + 1)
# shot 4: best friend with the fire fox
s4a, s4b = S('s04')
key(FX['root'], s4a - 1, loc=(10, 2, 0.13), rot=(0, 0, face_rz((10, 2), (0, -28))), scale=1)
key(FX['root'], s4a, loc=(9.6, 1.6, 0.13), rot=(0, 0, -0.35), scale=1); key(FX['root'], s4b, loc=(9.6, 1.6, 0.13), rot=(0, 0, -0.35), scale=1)
fri['root'].location = (13, 4.5, 0); fri['root'].rotation_euler = (0, 0, -0.25)
pose(fri, s4a, armL=(-0.6, -0.1, 0), armR=(0, 0.2, 0)); pose(fri, s4b, armL=(-0.9, -0.1, 0), armR=(0, 0.25, 0))
pose(FX, s4a, head=(0, 0, 0.0)); pose(FX, s4b, head=(-0.3, 0, -0.3))
for k, f in enumerate(range(s4a, s4b + 1, 6)):
    key(FX['tail'], f, rot=(0, 0.25 * (1 if k % 2 else -1), 0))
    key(FX['tip'], f, scale=(1 + 0.1 * math.sin(k), 1 + 0.1 * math.cos(k), 1.3 + 0.2 * math.sin(2 * k)))
hide(FX['root'], s4b + 1)
# shot 5: the baker's tiny dragon lights the oven
s5a, s5b = S('s05')
bak['root'].location = (-28.6, -8.6, 0); bak['root'].rotation_euler = (0, 0, face_rz((-28.6, -8.6), (-18, -12)))
pose(bak, s5a, armL=(-0.5, -0.4, 0), armR=(-1.1, 0.3, 0.3)); pose(bak, s5b, armL=(-0.5, -0.4, 0), armR=(-2.4, 0.2, 0.2))
DP = (-24.2, -2.8, 3.4)
BDR['root'].location = DP; BDR['root'].rotation_euler = (0.25, 0, face_rz(DP, (-27.2, -4)))
key(BDR['root'], s5a, loc=DP); key(BDR['root'], s5a + 40, loc=(DP[0] + 0.2, DP[1], DP[2] + 0.4)); key(BDR['root'], s5b, loc=(DP[0] + 0.1, DP[1] + 0.2, DP[2] - 0.1))
wingflap(BDR, s5a, s5b, 6, 0.6)
FL = mat('fbreath', (1, 0.7, 0.2), 0.5, (1.0, 0.5, 0.08), 0.0)
flame = cyl('breath', 0.12, 3.0, (0, 0, 0), FL, r2=0.75, base=True)
aim(flame, (DP[0] - 1.0, DP[1] - 0.6, DP[2] + 0.1), (-27.0, -4.0, 1.0))
FIRE0 = F(13.74)
key(flame, s5a, scale=0.01); key(flame, FIRE0 - 4, scale=0.01); key(flame, FIRE0 + 3, scale=(1, 1, 1))
for k, f in enumerate(range(FIRE0 + 6, s5b, 5)): key(flame, f, scale=(1 + 0.15 * math.sin(k * 2), 1 + 0.15 * math.cos(k * 2), 0.95 + 0.1 * math.sin(k)))
kmat(FL, FIRE0 - 4, 'Emission Strength', 0); kmat(FL, FIRE0 + 2, 'Emission Strength', 8)
kmat(OVENGLOW, FIRE0, 'Emission Strength', 0); kmat(OVENGLOW, FIRE0 + 12, 'Emission Strength', 6)
kl(ovenl, s5a, 0); kl(ovenl, FIRE0, 0); kl(ovenl, FIRE0 + 12, 900)
flame_l = light('breathl', 'POINT', (DP[0] - 1.8, DP[1] - 1.0, DP[2] - 0.8), 0, (1, 0.55, 0.15))
kl(flame_l, FIRE0 - 3, 0); kl(flame_l, FIRE0 + 3, 1200)
# shots 6, 7a, 7b: MC's circle does nothing
s6a, s6b = S('s06'); s7a, s7e = S('s07a'); s7b, s7be = S('s07b')
key(mc['root'], s6a, loc=(3, -14.6, 0), rot=(0, 0, pi)); key(mc['root'], s7be, loc=(3, -14.6, 0), rot=(0, 0, pi))
pose(mc, s6a, armR=(-0.6, 0.15, 0), armL=(0, 0, 0), head=(0.35, 0, 0)); pose(mc, s6b, armR=(-0.4, 0.15, 0), head=(0.45, 0, 0))
pose(mc, s7a, armR=(0, 0, 0), head=(0.4, 0, 0)); pose(mc, s7e, head=(0.3, 0, 0))
pose(mc, s7b, head=(0.1, 0, 0)); pose(mc, s7b + 20, head=(0.05, 0, -0.8)); pose(mc, s7be, head=(0.0, 0, -0.85))
WATCH = [(-0.5, -8.5), (6.8, -9), (7, -13.5), (-1, -13.8)]
for k, (x, y) in enumerate(WATCH):
    c = EXTRAS[6 + k]
    key(c['root'], s1b + 1, loc=SPOTS[6 + k] + (0,), rot=(0, 0, face_rz(SPOTS[6 + k], (0, 3))))
    key(c['root'], s6a - 1, loc=SPOTS[6 + k] + (0,), rot=(0, 0, face_rz(SPOTS[6 + k], (0, 3))))
    key(c['root'], s6a, loc=(x, y, 0), rot=(0, 0, face_rz((x, y), (3, -11))))
    key(c['root'], s7be, loc=(x, y, 0), rot=(0, 0, face_rz((x, y), (3, -11))))
    key(c['root'], s7be + 1, loc=SPOTS[6 + k] + (0,), rot=(0, 0, face_rz(SPOTS[6 + k], (0, 3))))
# shot 8: walking past, the fox and dog back away
s8a, s8b = S('s08')
mcrz = -pi / 2
key(mc['root'], s8a, loc=(-5, -17, 0), rot=(0, 0, mcrz)); key(mc['root'], s8b, loc=(-9.5, -17, 0), rot=(0, 0, mcrz))
walk(mc, s8a, s8b); pose(mc, s8a, head=(0, 0, 0))
key(FXS['root'], s8a, loc=(-14.5, -16, 0), rot=(0, 0, pi / 2), scale=1); key(FXS['root'], s8b, loc=(-17.5, -15.5, 0), rot=(0, 0, pi / 2 - 0.3), scale=(1, 1, 0.85))
key(DGS['root'], s8a, loc=(-14, -18.6, 0), rot=(0, 0, pi / 2), scale=1); key(DGS['root'], s8b, loc=(-17.2, -19.6, 0), rot=(0, 0, pi / 2 + 0.3), scale=(1, 1, 0.85))
for A in (FXS, DGS):
    pose(A, s8a, head=(0, 0, 0)); pose(A, s8a + 15, head=(0.45, 0, 0)); key(A['tail'], s8a, rot=(0, 0, 0)); key(A['tail'], s8a + 15, rot=(1.3, 0, 0))
# shot 9: the owl won't land
s9a, s9b = S('s09')
key(mc['root'], s9a, loc=(-10.5, -18.5, 0), rot=(0, 0, face_rz((-10.5, -18.5), (-8, -30)))); key(mc['root'], s9b, loc=(-10.5, -18.5, 0), rot=(0, 0, face_rz((-10.5, -18.5), (-8, -30))))
pose(mc, s9a, head=(-0.3, 0, 0.3), armL=(0, 0, 0), armR=(0, 0, 0), legL=(0, 0, 0), legR=(0, 0, 0)); pose(mc, s9b, head=(-0.6, 0, -0.4))
interp('BEZIER')
key(OWS['root'], s9a, loc=(-30, -26, 13), rot=(0.3, 0, face_rz((-30, -26), (-12, -21.5))))
key(OWS['root'], s9a + 28, loc=(-14, -21.8, 9.5), rot=(0.2, 0, face_rz((-30, -26), (-12, -21.5))))
key(OWS['root'], s9a + 40, loc=(-11, -20, 11.5), rot=(-0.4, 0.5, face_rz((-12, -21.5), (0, -8))))
key(OWS['root'], s9b, loc=(-4, -12, 18), rot=(-0.3, 0.3, face_rz((-12, -21.5), (0, -8))))
flap(OWS, s9a, s9b, 8, 1.2); key(OWS['root'], s9a, scale=1)
OWR['root'].location = (-11.3, -21.6, 8.2); OWR['root'].rotation_euler = (0, 0, face_rz((-11.3, -21.6), (-8, -30)))
for o in [OWR['root']]:
    key(o, s9a, loc=(-12, -21.5, 8.2), scale=1); key(o, s9a + 20, loc=(-12, -21.5, 8.2), scale=1)
    key(o, s9a + 34, loc=(-14, -24, 12)); key(o, s9b, loc=(-18, -28, 16))
flap(OWR, s9a + 20, s9b, 8, 1.2)
for o in (OWS['root'], OWR['root']): hide(o, s9b + 1)
for o in (FXS['root'], DGS['root']): hide(o, s8b + 1)
hide(mc['root'], s9b + 1, loc=(3, -14.6, -30))
# shot 10: the bell rings
s10a, s10b = S('s10')
for k, f in enumerate(range(s10a, s10b + 10, 12)): key(bell, f, rot=(0.55 * (1 if k % 2 else -1), 0, 0))
# shots 11-12: the wild summon rises and smashes a house
s11a, s11b = S('s11'); s12a, s12e = S('s12a'); s12b, s12be = S('s12b')
BR_ = BT['root']
key(BR_, s11a, loc=(32, 66, -38), rot=(0, 0, face_rz((32, 66), (0, -20)))); key(BR_, s11b, loc=(32, 66, -6), rot=(0, 0, face_rz((32, 66), (0, -20))))
key(BR_, s12a, loc=(30, 62, 0), rot=(0, 0, face_rz((30, 62), (5, 0)))); key(BR_, s12e, loc=(29, 58, 0), rot=(0, 0, face_rz((30, 62), (5, 0))))
key(BR_, s12b, loc=(30, 50, 0), rot=(0, 0, face_rz((30, 50), (21, 32.5)) + 0.35)); key(BR_, s12be, loc=(29.5, 48, 0), rot=(0, 0, face_rz((30, 50), (21, 32.5)) + 0.35))
pose(BT, s11a, head=(-0.3, 0, 0), armL=(-0.3, 0, 0), armR=(-0.3, 0, 0)); pose(BT, s11b, head=(-0.15, 0, 0.2))
pose(BT, s12a, head=(0.1, 0, -0.3), armL=(-0.6, 0, -0.2), armR=(-0.4, 0, 0.2)); pose(BT, s12e, head=(0.2, 0, -0.1))
SMASHF = F(33.0)
pose(BT, s12b, armR=(-2.7, 0, 0.3), armL=(-0.3, 0, 0), head=(0.35, 0, 0)); pose(BT, SMASHF - 4, armR=(-2.9, 0, 0.25))
pose(BT, SMASHF + 2, armR=(-0.85, 0, 0.1), head=(0.5, 0, 0)); pose(BT, s12be, armR=(-0.75, 0, 0.1))
for k, f in enumerate(range(s12a, s12be + 1, 10)):
    pose(BT, f, legL=(0.15 * math.sin(k), 0, 0), legR=(-0.15 * math.sin(k), 0, 0))
R0 = SMASH['roof']
key(R0, SMASHF, loc=(0, 0, SMASH['h']), rot=(0, 0, 0)); key(R0, SMASHF + 10, loc=(-3, -9, SMASH['h'] + 6), rot=(0.9, 0.4, 0.3)); key(R0, s12be, loc=(-6, -20, SMASH['h'] - 4), rot=(1.6, 0.6, 0.9))
DEB = mat('debris', (0.55, 0.25, 0.2), 0.85)
for k in range(14):
    d = box('debris', [random.uniform(0.6, 1.6)] * 3, (21, 32.5, 5), DEB, 0.05)
    key(d, SMASHF, loc=(21 + random.uniform(-2, 2), 32.5 + random.uniform(-2, 2), random.uniform(5, 9)), rot=(0, 0, 0), scale=0.01)
    key(d, SMASHF + 1, scale=1)
    key(d, s12be, loc=(21 + random.uniform(-14, 6), 32.5 + random.uniform(-16, -2), random.uniform(-0.5, 12)), rot=(random.uniform(-4, 4), random.uniform(-4, 4), random.uniform(-4, 4)))
dl = light('smashl', 'POINT', (20, 28, 4), 0, (1, 0.45, 0.15), soft=3)
kl(dl, SMASHF, 0); kl(dl, SMASHF + 3, 20000); kl(dl, s12be, 6000)
# shot 13: everyone summons, every creature runs
s13a, s13e = S('s13a'); s13b, s13be = S('s13b')
for R in (C_FOX, C_OWL, C_DRG): glow(R, s13a - 2, s13be + 2, strength=5, energy=1800)
emerge(FX['root'], s13a, s13a + 18, (10, 2, 0.13), rz=face_rz((10, 2), (30, 50)))
emerge(OW['root'], s13a, s13a + 16, (-9, 7, 0.13), rz=face_rz((-9, 7), (30, 50)))
emerge(DR['root'], s13a, s13a + 14, (0.5, 12, 2.0), rz=face_rz((0.5, 12), (30, 50)))
key(FX['root'], s13b, loc=(10, 2, 0.13), rot=(0, 0, face_rz((10, 2), (30, 50))))
key(FX['root'], s13b + 6, loc=(10, 2, 0.13), rot=(0, 0, face_rz((10, 2), (-30, -10))))
key(FX['root'], s13be, loc=(-6, -3, 0.13), rot=(0, 0, face_rz((10, 2), (-30, -10))))
key(OW['root'], s13b, loc=(-9, 7, 1.5)); key(OW['root'], s13be, loc=(-22, 2, 14)); flap(OW, s13a, s13be, 6, 1.3)
key(DR['root'], s13b, loc=(0.5, 12, 3), rot=(0, 0, face_rz((0.5, 12), (30, 50)))); key(DR['root'], s13b + 6, rot=(0, 0, face_rz((0.5, 12), (-10, -30))))
key(DR['root'], s13be, loc=(-6, -8, 9), rot=(0.3, 0, face_rz((0.5, 12), (-10, -30)))); wingflap(DR, s13a, s13be, 4, 0.8)
for k, c in enumerate(EXTRAS[:6]):
    pose(c, s13a - 1, armL=(0, 0, 0), armR=(0, 0, 0)); pose(c, s13a + 8, armL=(-2.6, -0.3, 0), armR=(-2.6, 0.3, 0))
    pose(c, s13b, armL=(-2.5, -0.3, 0), armR=(-2.5, 0.3, 0)); pose(c, s13b + 12, armL=(-0.8, -0.8, 0), armR=(-0.8, 0.8, 0), head=(0, 0, 0.6 * (1 if k % 2 else -1)))
# shots 22-24: back in town at dusk; what stands behind the kid
s22a, s22b = S('s22'); s23a, s23b = S('s23'); s24a, s24b = S('s24')
key(mc['root'], s22a, loc=(-9, -17, 0), rot=(0, 0, mcrz), scale=1); key(mc['root'], s22b, loc=(-9.6, -17, 0), rot=(0, 0, mcrz))
walk(mc, s22a, s22b, 20, 0.3)
key(FXS['root'], s22a, loc=(-13.2, -16.2, 0), rot=(0, 0, pi / 2), scale=(1, 1, 0.85)); key(FXS['root'], s22b, loc=(-13.8, -16.1, 0), rot=(0, 0, pi / 2), scale=(1, 1, 0.85))
key(DGS['root'], s22a, loc=(-12.8, -18.6, 0), rot=(0, 0, pi / 2 + 0.2), scale=(1, 1, 0.85)); key(DGS['root'], s22b, loc=(-13.4, -18.8, 0), rot=(0, 0, pi / 2 + 0.2), scale=(1, 1, 0.85))
for A in (FXS, DGS):
    pose(A, s22a, head=(-0.5, 0, 0)); pose(A, s22b, head=(-0.85, 0, 0)); key(A['tail'], s22a, rot=(1.3, 0, 0))
for o in (FXS['root'], DGS['root']): hide(o, s22b + 1)
key(mc['root'], s23a, loc=(-3, -17, 0), rot=(0, 0, mcrz)); key(mc['root'], s23b, loc=(-8, -17, 0), rot=(0, 0, mcrz)); walk(mc, s23a, s23b)
GR = GH['root']
key(GR, s23a, loc=(9, -16, 0), rot=(0, 0, -pi / 2), scale=0.8); key(GR, s23b, loc=(5, -16, 0), rot=(0, 0, -pi / 2), scale=0.8)
key(GR, s24a, loc=(3, 8, 0), rot=(0, 0, 0), scale=0.8); key(GR, s24b, loc=(3, 8, 0), rot=(0, 0, 0), scale=0.8)
ST_, CR_, EY_ = GH['mats']
for m, a in ((ST_, 0.35), (CR_, 0.9), (EY_, 1.0)):
    kmat(m, s23a, 'Alpha', 0.0); kmat(m, s23a + 30, 'Alpha', a); kmat(m, s24b, 'Alpha', a)
kl(GH['eyelight'], s23a, 0); kl(GH['eyelight'], s23a + 30, 500)
pose(GH, s23a, head=(0.35, 0, 0)); pose(GH, s24a, head=(0.25, 0, 0))
key(mc['root'], s24a, loc=(3, -11, 0), rot=(0, 0, 0)); key(mc['root'], s24b, loc=(3, -11, 0), rot=(0, 0, 0)); rest(mc, s24a)
pose(mc, s24a, head=(0.25, 0, 0)); pose(mc, s24b, head=(0.3, 0, 0))

# ================================================================ RAVINE (night)
TAG = 'rav'
ROCK = stone('rock', (0.13, 0.12, 0.12), 0.8)
box('rv_floor', (400, 500, 1), (RX, 0, -0.5), ROCK, 0)
box('river', (40, 500, 0.2), (RX, 0, 0.2), mat('river', (0.02, 0.04, 0.08), 0.05, (0.05, 0.12, 0.25), 0.4), 0)
for sx in (-1, 1):
    for k in range(26):
        y = -260 + k * 20 + random.uniform(-4, 4)
        wdt = random.uniform(16, 26); h = random.uniform(55, 75)
        box('cliff', (wdt, random.uniform(18, 26), h), (RX + sx * (44 + wdt / 2 + random.uniform(-3, 3)), y, h / 2 - 2), ROCK, 1.5)
        if random.random() < 0.6:
            box('ledge', (random.uniform(6, 12), random.uniform(8, 14), random.uniform(4, 10)), (RX + sx * random.uniform(40, 46), y, random.uniform(5, 50)), ROCK, 1.0)
BRS = stone('bridge', (0.32, 0.29, 0.26), 0.5)
box('deck', (100, 8, 2), (RX, 0, 60), BRS, 0.2)
for sy in (-1, 1):
    box('rail', (100, 0.8, 1.6), (RX, sy * 3.6, 61.8), BRS, 0.15)
    for x in range(-48, 49, 6): box('post', (0.9, 0.9, 2.4), (RX + x, sy * 3.6, 62), BRS, 0.1)
for sx in (-1, 1):
    box('pier', (6, 7, 60), (RX + sx * 36, 0, 30), BRS, 0.3)
    box('arch', (12, 7, 4), (RX + sx * 30, 0, 57), BRS, 0.3, rot=(0, -sx * 0.5, 0))
for x in (-18, 6, 30):
    box('blant', (0.7, 0.7, 1.0), (RX + x, -3.6, 63.6), LANT, 0.1); light('blantl', 'POINT', (RX + x, -4.2, 63.6), 700, (1, 0.66, 0.35))
light('rimfill', 'AREA', (RX - 30, -60, 80), 60000, (0.4, 0.55, 1.0), rot=(math.radians(55), 0, math.radians(-30)), size=40)
kid = character('mcB', (1.0, 0.82, 0.6), (0.09, 0.09, 0.11), (0.12, 0.16, 0.32), (0.04, 0.03, 0.03), 'spiky', 'o', hat='hood')
for o in [kid['root']] + list(kid['root'].children_recursive): o['set'] = 'mcB'
fk = character('mcF', (1.0, 0.82, 0.6), (0.09, 0.09, 0.11), (0.12, 0.16, 0.32), (0.04, 0.03, 0.03), 'spiky', 'o', hat='hood')
for o in [fk['root']] + list(fk['root'].children_recursive): o['set'] = 'mcF'
TAG = 'beastR'
BRv = beast('beastR', 1.3)
TAG = 'grab'
gh = empty('grabhand'); GM = MATS['beast']
box('gpalm', (7, 7, 2.2), (0, 0, 0), GM, 0.6, gh)
box('garm', (6, 6, 40), (0, -1, 2), GM, 0.6, gh, off=(0, 0, 20), rot=(0.75, 0, 0))
GF = []
for fx_, fy_, ax, sgn in ((2.8, 0, 'y', 1), (-2.8, 0, 'y', -1), (0, 2.8, 'x', -1), (0, -2.8, 'x', 1), (1.4, -2.8, 'x', 1)):
    p = empty('gfp', (fx_, fy_, -0.8), gh); box('gfing', (1.5, 1.5, 6.0), (0, 0, -3.0), GM, 0.4, p)
    cyl('gclaw', 0.6, 1.6, (0, 0, -6.6), MATS['claw'], p, rot=(pi, 0, 0), r2=0, segs=6)
    GF.append((p, ax, sgn))
def gclose(f, amt):
    for p, ax, sgn in GF: key(p, f, rot=(sgn * amt, 0, 0) if ax == 'x' else (0, sgn * amt, 0))
TAG = 'crack'
crack = empty('crack', (RX + 2, -9, 31))
CRM = mat('aircrack', (1, 0.45, 0.12), 0.3, (1.0, 0.32, 0.05), 0.0)
def branch(p, ang, length, depth):
    if depth == 0 or length < 0.8: return
    x2, z2 = p[0] + length * math.cos(ang), p[1] + length * math.sin(ang)
    b = box('crk', (length, 0.12, 0.18 * depth / 3 + 0.06), ((p[0] + x2) / 2, 0, (p[1] + z2) / 2), CRM, 0.02, crack, rot=(0, -ang, 0))
    branch((x2, z2), ang + random.uniform(-0.6, 0.6), length * random.uniform(0.6, 0.85), depth - 1)
    if random.random() < 0.55: branch((x2, z2), ang + random.choice((-1, 1)) * random.uniform(0.5, 1.0), length * 0.5, depth - 1)
for k in range(13): branch((0, 0), 2 * pi * k / 13 + random.uniform(-0.2, 0.2), random.uniform(3, 6), 4)
sphere('crkcore', 0.9, (0, 0, 0), CRM, crack, scale=(1, 0.2, 1))
crl = light('crackl', 'POINT', (RX + 2, -11, 31), 0, (1, 0.5, 0.15), soft=4)
TAG = 'guard'
GD = guardian('guard')
GDR = GD['root']; GDR.location = (RX + 12.8, 2, 0)

# ---------------------------------------------------------------- ravine animation
s14a, s14e = S('s14a'); s14b, s14be = S('s14b'); s15a, s15b = S('s15'); s16a, s16b = S('s16'); s17a, s17b = S('s17')
s18a, s18b = S('s18'); s19a, _ = S('s19a'); s19b, _ = S('s19b'); s19c, s19ce = S('s19c'); s20a, s20b = S('s20')
s21a, s21b = S('s21'); s25a, s25b = S('s25')
KB = kid['root']
key(KB, s14a, loc=(RX, -2.5, 61), rot=(0, 0, 0)); pose(kid, s14a, armL=(-0.3, -0.3, 0), armR=(-0.3, 0.3, 0), head=(-0.35, 0, 0))
GRABF = s14a + 12
key(KB, GRABF, loc=(RX, -2.5, 61)); key(KB, s14e, loc=(RX, -3, 62.6), rot=(0.1, 0, 0))
pose(kid, GRABF, armL=(-0.2, -0.9, 0), armR=(-0.2, 0.9, 0), legL=(0.2, 0, 0), legR=(-0.2, 0, 0))
key(gh, s14a, loc=(RX, -9, 76)); key(gh, GRABF, loc=(RX, -3, 68.8)); key(gh, s14e, loc=(RX, -3.4, 70.3))
gclose(s14a, -0.5); gclose(GRABF - 3, -0.4); gclose(GRABF + 3, 0.45); gclose(s14e, 0.45)
interp('BEZIER')
key(gh, s14b, loc=(RX, -3.4, 70.3)); key(gh, s14b + 12, loc=(RX + 0.5, -9, 73)); key(gh, s14be, loc=(RX + 1, -13, 72))
gclose(s14b + 8, 0.45); gclose(s14b + 14, -0.6); gclose(s14be, -0.7)
key(KB, s14b, loc=(RX, -3, 62.6), rot=(0.1, 0, 0)); key(KB, s14b + 12, loc=(RX + 0.6, -9.5, 65.5), rot=(-0.6, 0.3, 0.2))
key(KB, s14be, loc=(RX + 2, -15.5, 56), rot=(-1.8, 0.5, 0.6))
flail(kid, s14b + 8, s14be, 0.9, 1.5)
# the fall
FKR = fk['root']; CATCH = F(49.1)
key(FKR, s15a, loc=(RX + 2, -15.5, 55), rot=(-1.6, 0.4, 0.5))
key(FKR, s15b, loc=(RX + 2, -15.5, 45.5), rot=(-0.6, 0.1, 0.2))
key(FKR, s16a, loc=(RX + 2, -15.5, 45), rot=(-0.25, 0, 0.05)); key(FKR, s16b, loc=(RX + 2, -15.5, 40.5), rot=(-0.2, 0, -0.05))
key(FKR, s17a, loc=(RX + 2, -15.5, 40), rot=(-0.15, 0, 0)); key(FKR, s17b, loc=(RX + 2, -15.5, 34), rot=(0.05, 0.1, 0.15))
key(FKR, s18a, loc=(RX + 2, -15.5, 33.6), rot=(0.05, 0.1, 0.15))
flail(fk, s15a, s15b, 0.8, 1.2)
pose(fk, s16a, armL=(-2.6, -0.5, 0), armR=(-2.6, 0.5, 0), legL=(-0.3, 0, 0), legR=(0.2, 0, 0), head=(-0.25, 0, 0))
pose(fk, s16b, armL=(-2.8, -0.4, 0), armR=(-2.8, 0.4, 0), head=(-0.3, 0, 0))
flail(fk, s17a, CATCH - 6, 0.5, 0.8)
# the crack opens behind him
CRF = F(46.1); CATCH = F(49.1)
interp('BEZIER')
key(crack, s16a, scale=0.01); key(crack, CRF - 2, scale=0.05); key(crack, CRF + 10, scale=1.0); key(crack, CATCH - 6, scale=1.1); key(crack, CATCH + 14, scale=0.01)
kmat(CRM, CRF - 3, 'Emission Strength', 0); kmat(CRM, CRF + 2, 'Emission Strength', 7); kmat(CRM, CRF + 25, 'Emission Strength', 3.5); kmat(CRM, CATCH - 4, 'Emission Strength', 3.5); kmat(CRM, CATCH + 14, 'Emission Strength', 0)
kl(crl, s16a, 0); kl(crl, s16a + 30, 2500); kl(crl, CRF, 4000); kl(crl, CRF + 3, 60000); kl(crl, CRF + 30, 15000); kl(crl, s18b, 6000)
# the guardian reaches out and catches him
LA = 'armDL'
pose(GD, s18a, **{LA: (0.4, 0, 0)}); pose(GD, s18a + 25, **{LA: (-0.6, 0, 0)})
pose(GD, CATCH - 4, **{LA: (-1.62, 0, 0)}); pose(GD, CATCH + 3, **{LA: (-1.5, 0, 0)}); pose(GD, CATCH + 10, **{LA: (-1.57, 0, 0)})
curl(GD, LA, s18a, -0.3); curl(GD, LA, CATCH - 2, -0.2); curl(GD, LA, CATCH + 8, 0.12); curl(GD, LA, s25a, 0.12); curl(GD, LA, s25b, 1.25)
pose(GD, s18a, armUL=(0.2, 0, 0), armUR=(0.2, 0, 0), armDR=(0.2, 0, 0), head=(0.25, 0, 0))
pose(GD, s19b - 10, armUL=(-0.5, -0.9, 0), armUR=(-0.5, 0.9, 0), armDR=(-0.6, 0.6, 0))
pose(GD, s19b + 8, armUL=(-0.7, -1.1, 0), armUR=(-0.7, 1.1, 0), armDR=(-0.7, 0.7, 0))
for arm, s_ in (('armUL', 0.6), ('armUR', 0.6), ('armDR', 0.3)):
    curl(GD, arm, s19b - 10, s_)
pose(GD, s19c, head=(0.15, 0, 0)); pose(GD, s20a, head=(0.1, 0, 0)); pose(GD, s21a, head=(0.45, 0, 0)); pose(GD, s25b, head=(0.5, 0, 0))
EYM = GD['mats'][2]
kmat(EYM, s19c, 'Emission Strength', 4); kmat(EYM, s19c + 20, 'Emission Strength', 14); kmat(EYM, s19ce, 'Emission Strength', 10)
kmat(EYM, s25a, 'Emission Strength', 8); kmat(EYM, s25b - 14, 'Emission Strength', 22)
kl(GD['eyelight'], s19c, 900); kl(GD['eyelight'], s19c + 20, 3000); kl(GD['eyelight'], s25a, 2000); kl(GD['eyelight'], s25b - 14, 6000)
# wild summon in the ravine: grabs, then runs from the guardian
BRR = BRv['root']
key(BRR, s14a, loc=(RX, -36, 0), rot=(0, 0, pi)); key(BRR, s14be, loc=(RX, -36, 0), rot=(0, 0, pi))
pose(BRv, s14a, armR=(-2.2, 0, 0), head=(-0.3, 0, 0))
key(BRR, s20a, loc=(RX + 3, -58, 0), rot=(0, 0, pi)); key(BRR, s20a + 18, loc=(RX + 3, -58, 0), rot=(0, 0, pi))
pose(BRv, s20a, head=(-0.25, 0, 0), armL=(-0.4, 0, 0), armR=(-0.4, 0, 0)); pose(BRv, s20a + 14, head=(-0.1, 0, 0), armL=(-1.4, 0, -0.4), armR=(-1.4, 0, 0.4))
key(BRR, s20a + 34, loc=(RX + 3, -60, 0), rot=(0, 0, 0.1)); key(BRR, s20b, loc=(RX + 5, -100, 0), rot=(0, 0, 0.15))
for k, f in enumerate(range(s20a + 30, s20b + 1, 6)):
    sg = 1 if k % 2 else -1
    pose(BRv, f, legL=(0.6 * sg, 0, 0), legR=(-0.6 * sg, 0, 0), armL=(-0.5 * sg, 0, 0), armR=(0.5 * sg, 0, 0), head=(0.1, 0, 0.4))

# ---------------------------------------------------------------- expressions
face(mc, S('s02')[0], 'frown', 'worried'); face(mc, S('s06')[0], 'flat', 'raised')
face(mc, S('s07a')[0], 'frown', 'worried'); face(mc, S('s07b')[0], 'flat', 'raised', 'wide')
face(mc, S('s08')[0], 'frown', 'worried', 'normal'); face(mc, S('s22')[0], 'flat', 'neutral')
face(mc, S('s24')[0], 'flat', 'worried')
face(kid, S('s14a')[0], 'open', 'raised', 'wide')
face(fk, S('s15')[0], 'open', 'raised', 'wide'); face(fk, S('s16')[0], 'flat', 'angry', 'normal')
talk(fk, F(43.48), F(44.95)); face(fk, S('s17')[0], 'o', 'raised', 'wide'); face(fk, S('s18')[0], 'open', 'raised', 'wide')
face(fk, CATCH + 10, 'o', 'raised', 'wide'); face(fk, S('s21')[0], 'o', 'raised', 'normal')
face(fk, S('s25')[0], 'frown', 'worried', 'wide')
for c in EXTRAS[:6]:
    face(c, S('s13a')[0], 'open', 'raised', 'wide')
face(fri, S('s04')[0], 'smile', 'raised'); face(bak, S('s05')[0], 'smile', 'neutral', 'squint')

# ---------------------------------------------------------------- cameras
def cam(name, lens, f0, dof=None, fstop=1.4):
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.clip_end = 3000
    o = bpy.data.objects.new(name, cd); col.objects.link(o); o.rotation_mode = 'QUATERNION'; o['set'] = 'cam'
    if dof: cd.dof.use_dof = True; cd.dof.focus_distance = dof; cd.dof.aperture_fstop = fstop
    m = sc.timeline_markers.new(name, frame=f0); m.camera = o
    return o
def ck(c, f, loc, tgt, roll=0.0):
    c.location = loc; d = Vector(tgt) - Vector(loc)
    q = d.to_track_quat('-Z', 'Y')
    if roll: q = q @ Matrix.Rotation(roll, 4, 'Z').to_quaternion()
    c.rotation_quaternion = q
    c.keyframe_insert('location', frame=f); c.keyframe_insert('rotation_quaternion', frame=f)
def shot(n, lens, a, b, dof=None, fstop=1.4, roll=(0, 0)):
    f0, f1 = S(n); c = cam(n, lens, f0, dof, fstop)
    ck(c, f0, a[0], a[1], roll[0]); ck(c, f1, b[0], b[1], roll[1]); return c

interp('LINEAR')
P = lambda *v: tuple(v)
shot('s01', 24, ((0, -31, 13), (0, 6, 3)), ((0, -27, 11), (0, 6, 3.5)))
shot('s02', 55, ((3.7, -23.5, 4.6), (3, -15, 4.7)), ((3.5, -22, 4.7), (3, -15, 4.8)), dof=7.5, fstop=1.2)
shot('s03a', 35, ((8, -29.5, 6.5), (8, -23, 0.3)), ((8, -29, 6), (8, -23, 0.3)))
shot('s03b', 28, ((7.5, -29, 2.4), (8, -23, 2.0)), ((7.6, -28.2, 2.6), (8, -23, 2.2)))
shot('s04', 35, ((10.5, -7, 1.5), (11.2, 3, 2.4)), ((10.7, -5.8, 1.6), (11.2, 3, 2.5)))
shot('s05', 28, ((-17.5, -14, 3.2), (-26.5, -5, 2.6)), ((-18.5, -13, 3.1), (-26.5, -5, 2.6)))
shot('s06', 35, ((1.5, -21, 12), (3, -12.5, 0.5)), ((1.5, -21, 13.5), (3, -12.5, 0.5)))
shot('s07a', 30, ((3, -4.5, 0.6), (3, -14.6, 2.4)), ((3, -5.5, 0.7), (3, -14.6, 2.5)))
shot('s07b', 70, ((3.6, -7.5, 4.9), (3, -14.6, 4.7)), ((3.4, -8.2, 4.9), (3, -14.6, 4.7)), dof=7.0, fstop=1.6)
shot('s08', 24, ((-9.5, -30, 2.4), (-9.5, -17, 2.4)), ((-10.5, -30, 2.4), (-10.5, -17, 2.4)))
shot('s09', 28, ((-7, -31, 1.5), (-12, -21, 7)), ((-7.5, -31, 1.8), (-10, -18, 10)))
shot('s10', 40, ((7, 26, 22), (0, 44, 31)), ((6, 28, 23), (0, 44, 31)))
shot('s11', 28, ((-6, -24, 3), (24, 52, 22)), ((-5, -22, 3.2), (26, 56, 30)))
shot('s12a', 20, ((8, 6, 1.5), (16, 50, 28)), ((9, 9, 1.5), (16, 50, 31)))
shot('s12b', 26, ((-4, 0, 6), (22, 36, 12)), ((-3, 2, 6.5), (22, 36, 12)))
shot('s13a', 26, ((0, -26, 7), (0, 6, 3)), ((0, -24, 6.5), (0, 6, 3)))
shot('s13b', 24, ((-3, -22, 3.5), (2, 6, 3)), ((-3.5, -21, 3.5), (0, 4, 4)))
shot('s14a', 30, ((RX + 8, 2.5, 64), (RX, -3.5, 64)), ((RX + 7.5, 2, 64.5), (RX, -3.5, 65)))
shot('s14b', 24, ((RX + 9, 4, 67), (RX + 1, -9, 62)), ((RX + 9, 4, 67), (RX + 2, -13, 58)))
shot('s15', 40, ((RX + 4, -22, 47), (RX + 2, -15.5, 55.5)), ((RX + 4, -22, 38), (RX + 2, -15.5, 46.5)))
shot('s16', 60, ((RX + 2.6, -22.5, 50), (RX + 2, -15.5, 49.5)), ((RX + 2.5, -22, 45), (RX + 2, -15.5, 44.8)), dof=7, fstop=1.4)
shot('s17', 32, ((RX + 2, -46, 36), (RX + 2, -12, 37)), ((RX + 2, -44, 32), (RX + 2, -12, 33)))
shot('s18', 24, ((RX + 26, -52, 14), (RX + 5, -10, 28)), ((RX + 24, -50, 15), (RX + 6, -8, 29)))
shot('s19a', 45, ((RX + 6, -32, 31), (RX + 13, -3.5, 30)), ((RX + 6.5, -30, 30.5), (RX + 13, -3.5, 29.5)))
shot('s19b', 24, ((RX + 12, -52, 8), (RX + 12.5, 0, 26)), ((RX + 12, -50, 9), (RX + 12.5, 0, 26)))
shot('s19c', 50, ((RX + 12.8, -27, 39.5), (RX + 12.8, 0, 40.3)), ((RX + 12.8, -24, 39.8), (RX + 12.8, 0, 40.3)))
shot('s20', 30, ((RX + 21, 16, 48), (RX + 3, -55, 33)), ((RX + 20, 14, 47), (RX + 3, -70, 30)))
shot('s21', 26, ((RX - 3, -27, 23), (RX + 10, -2, 39)), ((RX - 2.5, -26, 23.5), (RX + 10, -2, 40)))
shot('s22', 32, ((-7.5, -24, 1.3), (-13, -17.2, 1.8)), ((-7.8, -23.5, 1.3), (-13.4, -17.2, 1.9)))
shot('s23', 24, ((-18, -22.5, 2.6), (-3, -17, 13)), ((-17.5, -22, 3.0), (-4, -17, 14)))
shot('s24', 28, ((0.5, -24, 2.5), (3, -11, 4.5)), ((0.5, -27, 7), (3, 4, 30)))
shot('s25', 40, ((RX - 5, -28, 31), (RX + 2.5, -15.5, 26.5)), ((RX - 3.5, -25, 29.5), (RX + 2.5, -15.5, 26.5)))

# fade to black at the end
interp('BEZIER')
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print(e)
sc.view_settings.exposure = 0.35; sc.view_settings.keyframe_insert('exposure', frame=LAST - 14)
sc.view_settings.exposure = -10.0; sc.view_settings.keyframe_insert('exposure', frame=LAST)

# ---------------------------------------------------------------- tidy keyframes
for o in bpy.data.objects:
    for fc in fcurves_of(o):
        kps = fc.keyframe_points
        for k in range(len(kps)):
            if o.type == 'CAMERA': kps[k].interpolation = 'LINEAR'; continue
            if k + 1 < len(kps) and kps[k + 1].co.x - kps[k].co.x <= 1.01:
                kps[k].interpolation = 'CONSTANT'; kps[k].handle_left_type = 'VECTOR'
                kps[k + 1].handle_right_type = 'VECTOR'
        fc.update()
SNAP = ('_mouth', '_brow', '_eye')
for o in bpy.data.objects:
    if any(k in o.name for k in SNAP) or o.name == 'sun':
        for fc in fcurves_of(o):
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'
for idb in (sun.data, w.node_tree):
    for fc in fcurves_of(idb):
        for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'

# ---------------------------------------------------------------- catch: keep the kid on the palm
sc.frame_set(CATCH)
palm = GD[LA + 'p']
def palm_top():
    mw = palm.matrix_world
    return mw @ Vector((0, -0.9, 0.5))           # local -Y face of the palm, slightly toward the fingers
interp('BEZIER')
for f in range(CATCH, LAST + 1, 4):
    sc.frame_set(f); p = palm_top()
    turn = min(1.0, (f - CATCH) / 24)
    key(FKR, f, loc=(p.x, p.y, p.z - 1.45), rot=(0, 0, turn * pi))
pose(fk, CATCH, armL=(-1.2, -0.6, 0), armR=(-1.2, 0.6, 0), legL=(-1.5, -0.1, 0), legR=(-1.5, 0.1, 0), head=(0.2, 0, 0))
pose(fk, CATCH + 14, armL=(-0.3, -0.25, 0), armR=(-0.3, 0.25, 0), legL=(-1.5, -0.1, 0), legR=(-1.5, 0.1, 0), head=(-0.3, 0, 0))
pose(fk, s21a, head=(-0.55, 0, 0)); pose(fk, s21b, head=(-0.6, 0, 0.05))
pose(fk, s25a, head=(-0.5, 0, 0), armL=(-0.3, -0.25, 0), armR=(-0.3, 0.25, 0)); pose(fk, s25b, head=(-0.15, 0, 0), armL=(-0.6, -0.5, 0), armR=(-0.6, 0.5, 0))
key(FKR, CATCH - 1, loc=(palm_top().x, -15.5, 40), rot=(0.05, 0.1, 0.15))
sc.frame_set(CATCH); p = palm_top(); key(FKR, CATCH - 1, loc=(p.x, p.y, p.z - 1.0), rot=(0.05, 0.05, 0.1))
key(FKR, s18a, loc=(p.x, p.y, 33.6), rot=(0.05, 0.1, 0.15))
print('palm at catch', tuple(round(v, 2) for v in p))

# ---------------------------------------------------------------- render
r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'
try:
    cp = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            cp.compute_device_type = kind; cp.get_devices()
            gpus = [d for d in cp.devices if d.type == kind]
            if gpus:
                for d in cp.devices: d.use = (d.type == kind)
                cy.device = 'GPU'; print('GPU render:', kind, [d.name for d in gpus]); break
        except Exception as e: print('no', kind, e)
except Exception as e: print('CPU render', e)
cy.samples = int(sys.argv[sys.argv.index('--') + 4]) if '--' in sys.argv else 16
cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.08
cy.use_denoising = True; cy.denoising_prefilter = 'NONE'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
try: cy.denoising_quality = 'FAST'
except Exception as e: print(e)
cy.max_bounces = 3; cy.diffuse_bounces = 1; cy.glossy_bounces = 1; cy.transparent_max_bounces = 8; cy.transmission_bounces = 1; cy.volume_bounces = 0
cy.sample_clamp_indirect = 4; cy.caustics_reflective = False; cy.caustics_refractive = False
r.use_persistent_data = True; r.threads_mode = 'AUTO'
r.image_settings.file_format = 'PNG'; r.film_transparent = False
sc.frame_start = 1; sc.frame_end = LAST
print('LAST frame', LAST)

if '--' in sys.argv:
    import time
    a = sys.argv[sys.argv.index('--') + 1:]
    W = int(a[0]); f0 = int(a[1]); f1 = int(a[2]); step = int(a[4]) if len(a) > 4 else 1; outdir = a[5] if len(a) > 5 else 'frames'
    os.makedirs(outdir, exist_ok=True)
    r.resolution_x = W; r.resolution_y = W * 16 // 9; r.resolution_percentage = 100
    frames = [int(x) for x in os.environ['FRAMES'].split(',')] if os.environ.get('FRAMES') else list(range(f0, f1 + 1, step))
    FPS_OUT = int(os.environ.get('FPS_OUT', '30')); sc.render.fps = FPS_OUT
    starts = [(F(t), set(sets.split()) | {'sky', 'cam'}) for t, n, sets, d in SHOTS]
    def visible(f): return [v for s0, v in starts if s0 <= f][-1]
    cur = None
    for n in frames:
        tf = 1 + (n - 1) * FPS / FPS_OUT       # output frame n -> animation time
        f, sub = int(tf), tf - int(tf)
        vis = visible(f)
        if vis != cur:
            cur = vis
            for o in bpy.data.objects:
                if o.type != 'CAMERA': o.hide_render = o.get('set', 'town') not in vis
        p = f'{outdir}/f_{n:04d}.png'
        if os.path.exists(p): continue
        sc.frame_set(f, subframe=sub); r.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print('FRAME', f, round(time.time() - t, 1), flush=True)
