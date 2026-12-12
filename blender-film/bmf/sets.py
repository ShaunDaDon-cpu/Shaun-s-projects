"""Environments: brother's bedroom (+ hallway) and sister's bedroom. Each set lives in its own collection."""
import bpy, math, os
from .util import mat, rbox, sphere, capsule, lathe, mesh_obj, empty, parent, text_obj, curve_tube, hexrgb, link
from . import props
TEX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tex')
_IMG = {}

def img_mat(fname, rough=0.7, emit=0.0, name=None):
    key = name or f'img_{fname}_{rough}_{emit}'
    if key in _IMG: return _IMG[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, fname)); t.interpolation = 'Cubic'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    if emit: nt.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    _IMG[key] = m; return m

def plane(name, w, h, material, loc, rot, coll, uv=(1, 1)):
    v = [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)]
    o = mesh_obj(name, v, [(0, 1, 2, 3)], material, False, 0, coll)
    uvl = o.data.uv_layers.new(name='UVMap')
    for i, l in enumerate(o.data.loops): uvl.data[i].uv = [(0, 0), (uv[0], 0), (uv[0], uv[1]), (0, uv[1])][l.vertex_index]
    o.location = loc; o.rotation_euler = rot; return o

def wall(name, axis, pos, a, b, H, holes, m, coll, t=0.12, skin=None, uvscale=1.2):
    """axis 'y': wall plane at y=pos spanning x in [a,b]. axis 'x': plane at x=pos spanning y in [a,b].
    holes: [(u0,u1,z0,z1)] along the span. skin: material for an inner textured plane (faces the room)."""
    cuts = sorted(holes); pieces = []; u = a
    for h0, h1, z0, z1 in cuts:
        if h0 > u: pieces.append((u, h0, 0, H))
        if z0 > 0: pieces.append((h0, h1, 0, z0))
        if z1 < H: pieces.append((h0, h1, z1, H))
        u = h1
    if u < b: pieces.append((u, b, 0, H))
    out = []
    for i, (u0, u1, z0, z1) in enumerate(pieces):
        cu, cz, su, sz = (u0 + u1) / 2, (z0 + z1) / 2, u1 - u0, z1 - z0
        if axis == 'y': o = rbox(f'{name}{i}', (su, t, sz), m, (cu, pos, cz), 0, coll)
        else: o = rbox(f'{name}{i}', (t, su, sz), m, (pos, cu, cz), 0, coll)
        out.append(o)
        if skin:
            sgn = -1 if pos > 0 else 1
            if axis == 'y': plane(f'{name}s{i}', su, sz, skin, (cu, pos + sgn * (t / 2 + 0.002), cz), (math.pi / 2 * (1 if sgn < 0 else -1), 0, 0 if sgn < 0 else math.pi), coll, (su / uvscale, sz / uvscale))
            else: plane(f'{name}s{i}', su, sz, skin, (pos + sgn * (t / 2 + 0.002), cu, cz), (math.pi / 2, 0, math.pi / 2 * sgn), coll, (su / uvscale, sz / uvscale))
    return out

def area(name, coll, loc, target, energy, color='#ffffff', size=1.0, shape='SQUARE'):
    L = bpy.data.lights.new(name, 'AREA'); L.energy = energy; L.size = size; L.color = hexrgb(color)[:3]; L.shape = shape
    o = bpy.data.objects.new(name, L); coll.objects.link(o); o.location = loc
    from .util import look_at; look_at(o, target); return o

def point(name, coll, loc, energy, color='#ffffff', radius=0.1):
    L = bpy.data.lights.new(name, 'POINT'); L.energy = energy; L.color = hexrgb(color)[:3]; L.shadow_soft_size = radius
    o = bpy.data.objects.new(name, L); coll.objects.link(o); o.location = loc; return o

def window(name, coll, axis_pos, x0, x1, z0, z1, frame='#ffffff', sky='#1b2550'):
    """Window in a back wall at y=axis_pos (room on -Y side). Night sky + moon outside."""
    fm = mat(frame, 0.4, name=f'winframe_{frame}'); cx, cz, w, h = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0; y = axis_pos
    for (sx, sz, px, pz) in ((w + 0.12, 0.07, cx, z0 - 0.02), (w + 0.12, 0.07, cx, z1 + 0.02), (0.07, h, x0 - 0.02, cz), (0.07, h, x1 + 0.02, cz), (0.04, h, cx, cz), (w, 0.04, cx, cz)):
        rbox(f'{name}_fr', (sx, 0.16, sz), fm, (px, y, pz), 0.012, coll)
    rbox(f'{name}_sill', (w + 0.3, 0.22, 0.05), fm, (cx, y - 0.08, z0 - 0.05), 0.015, coll)
    plane(f'{name}_sky', w * 6, h * 5, mat(sky, 1.0, emit=0.6, name=f'sky_{sky}'), (cx, y + 2.6, cz + 0.3), (math.pi / 2, 0, math.pi), coll)
    sphere(f'{name}_moon', 0.28, mat('#fff3c4', 0.5, emit=4.0, name='moon'), (cx + w * 0.25, y + 2.5, z1 + 0.15), coll=coll)
    sm = mat('#fffbe8', 0.5, emit=6.0, name='star')
    import random; r = random.Random(len(name))
    for i in range(26): sphere(f'{name}_star', r.choice([0.008, 0.012, 0.016]), sm, (cx + r.uniform(-w * 2.2, w * 2.2), y + 2.5, cz + r.uniform(-h * 0.8, h * 1.8)), coll=coll, segs=8, rings=4, subsurf=0)
    return dict(cx=cx, cz=cz, w=w, h=h)

def curtains(name, coll, cx, y, z0, z1, w, color):
    """Two wavy curtains; returns (left, right) whose x-scale 0.25..1 opens/closes them."""
    cm = mat(color, 0.9, sheen=0.6, name=f'curtain_{color}'); out = []
    for s in (-1, 1):
        verts, faces = [], []; nx, nz = 24, 6; hw = w / 2 + 0.12
        for j in range(nz + 1):
            for i in range(nx + 1):
                u = i / nx; verts.append((s * u * hw, 0.035 * math.sin(u * math.pi * 7), z0 - 0.15 + (z1 - z0 + 0.35) * j / nz))
        for j in range(nz):
            for i in range(nx): a = j * (nx + 1) + i; faces.append((a, a + 1, a + nx + 2, a + nx + 1))
        o = mesh_obj(f'{name}{s}', verts, faces, cm, True, 1, coll); so = o.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.02
        piv = empty(f'{name}_p{s}', (cx + s * (w / 2 + 0.14), y - 0.17, 0), None, coll); parent(o, piv, (0, 0, 0))
        o.scale.x = -1; out.append(piv)
    rbox(f'{name}_rod', (w + 0.5, 0.03, 0.03), mat('#c9a46a', 0.3, metal=0.6, name='rod'), (cx, y - 0.17, z1 + 0.22), 0.01, coll)
    return out

def set_curtains(pivs, k):
    """k=0 closed, 1 open."""
    for p in pivs: p.scale.x = 1 - 0.72 * k

def door(name, coll, hinge, width, height, color, swing_sign=1, axis='x'):
    """Door panel on a hinge empty. Rotate hinge.rotation_euler.z to open."""
    h = empty(f'{name}_hinge', hinge, None, coll); dm = mat(color, 0.45, name=f'door_{color}')
    if axis == 'x':  # door in a wall at x=const, panel spans -y from hinge
        p = rbox(f'{name}_panel', (0.05, width, height), dm, (0, -width / 2 * swing_sign, height / 2), 0.012, coll); parent(p, h)
        for k in (0.25, 0.7):
            parent(rbox(f'{name}_inset', (0.012, width * 0.7, height * 0.32), mat(color, 0.5, name=f'doorin_{color}'), (-0.03, -width / 2 * swing_sign, height * k), 0.01, coll), h)
            parent(rbox(f'{name}_inset2', (0.012, width * 0.7, height * 0.32), mat(color, 0.5, name=f'doorin_{color}'), (0.03, -width / 2 * swing_sign, height * k), 0.01, coll), h)
        for sx in (-1, 1): parent(sphere(f'{name}_knob', 0.035, mat('#d8b35a', 0.25, metal=0.8, name='brass'), (sx * 0.06, -width * 0.88 * swing_sign, 1.0), coll=coll), h)
    return h

def door_frame(name, coll, x, y0, y1, H, color='#ffffff'):
    fm = mat(color, 0.4, name=f'trim_{color}')
    for yy in (y0, y1): rbox(f'{name}_jamb', (0.18, 0.08, H + 0.04), fm, (x, yy, (H + 0.04) / 2), 0.01, coll)
    rbox(f'{name}_head', (0.18, y1 - y0 + 0.16, 0.08), fm, (x, (y0 + y1) / 2, H + 0.04), 0.01, coll)

def baseboard(coll, axis, pos, a, b, color='#ffffff', gaps=()):
    fm = mat(color, 0.4, name=f'trim_{color}'); segs = []; u = a
    for g0, g1 in sorted(gaps):
        segs.append((u, g0)); u = g1
    segs.append((u, b))
    sgn = -1 if pos > 0 else 1
    for u0, u1 in segs:
        if u1 - u0 < 0.02: continue
        if axis == 'y': rbox('base', (u1 - u0, 0.03, 0.1), fm, ((u0 + u1) / 2, pos + sgn * 0.07, 0.05), 0.008, coll)
        else: rbox('base', (0.03, u1 - u0, 0.1), fm, (pos + sgn * 0.07, (u0 + u1) / 2, 0.05), 0.008, coll)

def bed(name, coll, x, y0, y1, w, top, frame, sheet, blanket, raised=0.0, headboard_color=None, low_foot=False):
    """Bed along Y (head at y1 against the back wall). Returns dict with blanket object + pillows."""
    fm = mat(frame, 0.45, name=f'bedframe_{frame}'); L = y1 - y0; cy = (y0 + y1) / 2; out = {}
    base_z = 0.18 + raised
    rbox(f'{name}_base', (w + 0.08, L + 0.06, 0.2), fm, (x, cy, base_z), 0.03, coll)
    for sx in (-1, 1):
        for sy in (-1, 1): rbox(f'{name}_leg', (0.08, 0.08, base_z), fm, (x + sx * w / 2, cy + sy * L / 2, base_z / 2), 0.015, coll)
    rbox(f'{name}_head', (w + 0.12, 0.08, top + 0.55), mat(headboard_color or frame, 0.45, name=f'bedhead_{headboard_color or frame}'), (x, y1 + 0.02, (top + 0.55) / 2), 0.04, coll)
    if not low_foot:
        fh = top + 0.12; rbox(f'{name}_foot', (w + 0.12, 0.07, fh), fm, (x, y0 - 0.02, fh / 2), 0.035, coll)
    else:
        z0f = base_z - 0.1; fh = top - 0.08 - z0f; rbox(f'{name}_foot', (w + 0.12, 0.07, fh), fm, (x, y0 - 0.02, z0f + fh / 2), 0.035, coll)
    rbox(f'{name}_mattress', (w, L - 0.04, top - base_z - 0.1), mat(sheet, 0.8, name=f'sheet_{sheet}'), (x, cy, (top + base_z + 0.1) / 2), 0.06, coll)
    bl = rbox(f'{name}_blanket', (w + 0.1, L * 0.68, 0.07), mat(blanket, 0.85, sheen=0.5, name=f'blanket_{blanket}'), (x, y0 + L * 0.34 - 0.02, top + 0.01), 0.05, coll)
    for side in (-1, 1): rbox(f'{name}_drape', (0.05, L * 0.68, 0.3), mat(blanket, 0.85, sheen=0.5, name=f'blanket_{blanket}'), (x + side * (w / 2 + 0.06), y0 + L * 0.34 - 0.02, top - 0.12), 0.03, coll)
    out['blanket'] = bl
    pm = mat('#fdfdfd', 0.8, sheen=0.4, name='pillow')
    out['pillow'] = sphere(f'{name}_pillow', 1.0, pm, (x, y1 - 0.25, top + 0.07), (w * 0.38, 0.17, 0.08), coll=coll)
    out['top'] = top; out['x'] = x; out['y0'] = y0; out['y1'] = y1
    return out

def nightstand(name, coll, loc, color):
    m = mat(color, 0.5, name=f'ns_{color}'); x, y = loc
    rbox(f'{name}', (0.45, 0.4, 0.55), m, (x, y, 0.275), 0.025, coll)
    rbox(f'{name}_drawer', (0.38, 0.02, 0.18), mat(color, 0.4, name=f'nsd_{color}'), (x, y - 0.205, 0.36), 0.01, coll)
    sphere(f'{name}_knob', 0.02, mat('#d8b35a', 0.25, metal=0.8, name='brass'), (x, y - 0.22, 0.36), coll=coll)
    return 0.55

def lamp(name, coll, loc, shade='#ffe9b8', on=True):
    x, y, z = loc
    lathe(f'{name}_base', [(0, 0.07), (0.02, 0.07), (0.03, 0.03), (0.25, 0.015), (0.26, 0.0005)], mat('#c9a46a', 0.3, metal=0.5, name='lampbase'), 24, 1, 1, 1, coll).location = (x, y, z)
    sh = lathe(f'{name}_shade', [(0.0, 0.14), (0.18, 0.09)], mat(shade, 0.8, emit=1.5 if on else 0, name=f'shade_{shade}_{on}'), 24, 1, 1, 0, coll, cap=False); sh.location = (x, y, z + 0.2)
    sh.modifiers.new('so', 'SOLIDIFY').thickness = 0.01
    return point(f'{name}_light', coll, (x, y, z + 0.3), 25 if on else 0, '#ffc77a', 0.08)

def disc(name, r, material, loc, coll, n=48):
    v = [(0, 0, 0)] + [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), 0) for i in range(n)]
    f = [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
    o = mesh_obj(name, v, f, material, False, 0, coll); uvl = o.data.uv_layers.new(name='UVMap')
    for i, l in enumerate(o.data.loops): x, y, _ = v[l.vertex_index]; uvl.data[i].uv = (0.5 + x / (2 * r), 0.5 + y / (2 * r))
    o.location = loc; return o

def frame_pic(name, coll, img, w, h, loc, rot, frame='#ffffff'):
    plane(name, w, h, img_mat(img, 0.6), loc, rot, coll)
    fm = mat(frame, 0.4, name=f'pframe_{frame}')
    import mathutils
    o = rbox(f'{name}_fr', (w + 0.06, 0.03, h + 0.06), fm, (0, 0, 0), 0.01, coll)
    o.rotation_euler = (rot[0] - math.pi / 2, rot[1], rot[2])
    n = mathutils.Euler(rot).to_matrix() @ mathutils.Vector((0, 0, -1))
    o.location = mathutils.Vector(loc) + n * 0.017

# ------------------------------------------------------------------ BRO ROOM
def build_bro(coll):
    S = {}; H = 2.7
    plane('bro_floor', 7.0, 6.0, img_mat('planks.png', 0.55), (0, 0.4, 0), (0, 0, 0), coll, (9, 7.6))
    wm = mat('#4c6aa8', 0.9, name='bro_wall'); skin = img_mat('wall_bro.png', 0.9)
    wall('bro_back', 'y', 2.0, -2.4, 2.4, H, [(-1.55, -0.55, 1.0, 2.1)], wm, coll, skin=skin)
    wall('bro_left', 'x', -2.4, -1.6, 2.0, H, [], wm, coll, skin=skin)
    wall('bro_right', 'x', 2.4, -1.6, 2.0, H, [(-0.25, 0.7, 0, 2.08)], wm, coll, skin=skin)
    baseboard(coll, 'y', 2.0, -2.4, 2.4); baseboard(coll, 'x', -2.4, -1.6, 2.0); baseboard(coll, 'x', 2.4, -1.6, 2.0, gaps=[(-0.25, 0.7)])
    rbox('bro_ceiling', (5.0, 3.8, 0.1), mat('#f2efe8', 0.9, name='ceiling'), (0, 0.1, H + 0.05), 0, coll)
    win = window('bro_win', coll, 2.0, -1.55, -0.55, 1.0, 2.1)
    S['curtains'] = curtains('bro_cur', coll, win['cx'], 2.0, 1.0, 2.1, 1.0, '#2c3f6e'); set_curtains(S['curtains'], 1)
    S['bed'] = bed('bro_bed', coll, -1.75, 0.0, 1.95, 1.05, 0.58, '#6b4a33', '#e8eef8', '#2f63c8')
    nightstand('bro_ns', coll, (-0.75, 1.72), '#7a5638')
    S['clock'] = props.clock('bro_clock', coll, '1:59'); S['clock'].location = (-0.85, 1.7, 0.55); S['clock'].rotation_euler = (0, 0, -0.25)
    S['lamp'] = lamp('bro_lamp', coll, (-0.62, 1.8, 0.55), on=False)
    # desk corner
    dm = mat('#efe6d8', 0.5, name='desk')
    rbox('bro_desk', (1.3, 0.6, 0.05), dm, (1.55, 1.65, 0.75), 0.015, coll)
    for sx in (-1, 1): rbox('bro_deskleg', (0.05, 0.55, 0.73), dm, (1.55 + sx * 0.6, 1.65, 0.365), 0.01, coll)
    rbox('bro_monitor', (0.62, 0.04, 0.38), mat('#1d1f26', 0.3, name='monitor'), (1.55, 1.82, 1.08), 0.015, coll)
    plane('bro_screen', 0.56, 0.32, mat('#3d7cff', 0.3, emit=1.2, name='screen'), (1.55, 1.795, 1.08), (math.pi / 2, 0, 0), coll)
    rbox('bro_stand', (0.06, 0.06, 0.15), mat('#1d1f26', 0.3, name='monitor'), (1.55, 1.85, 0.85), 0.01, coll)
    rbox('bro_keys', (0.45, 0.15, 0.02), mat('#2a2c33', 0.4, name='kb'), (1.5, 1.5, 0.785), 0.006, coll)
    cm = mat('#d23a3a', 0.5, name='chair')
    rbox('bro_chair_seat', (0.5, 0.48, 0.08), cm, (1.5, 1.05, 0.5), 0.03, coll); rbox('bro_chair_back', (0.48, 0.08, 0.6), cm, (1.5, 0.82, 0.85), 0.04, coll)
    lathe('bro_chair_post', [(0, 0.03), (0.45, 0.03)], mat('#333333', 0.3, metal=0.6, name='chrome'), 12, 1, 1, 0, coll).location = (1.5, 1.05, 0.02)
    frame_pic('bro_poster1', coll, 'poster_space.png', 0.6, 0.9, (0.25, 1.935, 1.55), (math.pi / 2, 0, 0), '#222222')
    frame_pic('bro_poster2', coll, 'poster_game.png', 0.55, 0.82, (-2.335, 0.7, 1.55), (math.pi / 2, 0, math.pi / 2), '#222222')
    disc('bro_rug', 0.95, img_mat('rug_bro.png', 0.95), (0.3, 0.4, 0.004), coll)
    # hallway beyond the right-wall door
    door_frame('bro_dframe', coll, 2.4, -0.25, 0.7, 2.08)
    S['door'] = door('bro_door', coll, (2.37, 0.7, 0), 0.95, 2.05, '#f4efe6')
    hm = mat('#e7d7b9', 0.9, name='hall_wall')
    plane('hall_floor', 3.0, 3.6, img_mat('planks.png', 0.55), (3.9, 0.2, 0.001), (0, 0, 0), coll, (2, 2.4))
    rbox('hall_back', (0.12, 3.6, H), hm, (5.0, 0.2, H / 2), 0, coll)
    rbox('hall_l', (2.6, 0.12, H), hm, (3.7, -1.6, H / 2), 0, coll); rbox('hall_r', (2.6, 0.12, H), hm, (3.7, 2.0, H / 2), 0, coll)
    rbox('hall_ceiling', (2.8, 3.8, 0.1), hm, (3.7, 0.2, H + 0.05), 0, coll)
    frame_pic('hall_pic', coll, 'poster_rainbow.png', 0.5, 0.65, (4.935, 0.5, 1.5), (math.pi / 2, 0, -math.pi / 2), '#8a6a4a')
    S['hall_light'] = point('hall_light', coll, (3.6, 0.3, 2.4), 0, '#ffd59a', 0.3)
    sphere('hall_bulb', 0.12, mat('#fff1d0', 0.3, emit=4, name='bulb'), (3.6, 0.3, H - 0.05), (1, 1, 0.5), coll=coll)
    # lights
    S['moon'] = area('bro_moon', coll, (-1.05, 2.9, 2.2), (-0.6, 0.6, 0.6), 220, '#8fb4ff', 1.6)
    S['fill'] = area('bro_fill', coll, (0.8, -3.0, 2.4), (0, 0.8, 1.0), 260, '#b9c8ff', 4.0)
    S['warm'] = area('bro_warm', coll, (1.8, -1.2, 2.6), (-0.5, 1.0, 0.6), 90, '#ffd2a0', 2.0)
    return S

# ------------------------------------------------------------------ SIS ROOM
def build_sis(coll):
    S = {}; H = 2.7
    plane('sis_floor', 7.0, 6.0, img_mat('planks.png', 0.55), (0, 0.4, 0), (0, 0, 0), coll, (9, 7.6))
    wm = mat('#f2a5c8', 0.9, name='sis_wall'); skin = img_mat('wall_sis.png', 0.9)
    wall('sis_back', 'y', 2.0, -2.4, 2.4, H, [(0.55, 1.55, 1.0, 2.1)], wm, coll, skin=skin)
    wall('sis_left', 'x', -2.4, -1.6, 2.0, H, [(-1.3, -0.4, 0, 2.08)], wm, coll, skin=skin)
    wall('sis_right', 'x', 2.4, -1.6, 2.0, H, [(0.05, 1.55, 0, 2.15)], wm, coll, skin=skin)
    baseboard(coll, 'y', 2.0, -2.4, 2.4); baseboard(coll, 'x', -2.4, -1.6, 2.0, gaps=[(-1.3, -0.4)]); baseboard(coll, 'x', 2.4, -1.6, 2.0, gaps=[(0.05, 1.55)])
    rbox('sis_ceiling', (5.0, 3.8, 0.1), mat('#fff3f8', 0.9, name='ceiling_s'), (0, 0.1, H + 0.05), 0, coll)
    win = window('sis_win', coll, 2.0, 0.55, 1.55, 1.0, 2.1, sky='#20285a')
    S['curtains'] = curtains('sis_cur', coll, win['cx'], 2.0, 1.0, 2.1, 1.0, '#9b5de5'); set_curtains(S['curtains'], 0)
    # cat sits on an outside ledge
    rbox('sis_ledge', (1.3, 0.35, 0.06), mat('#d9d4cf', 0.7, name='ledge'), (1.05, 2.25, 0.97), 0.01, coll)
    S['cat'] = props.cat('cat', coll); S['cat']['root'].location = (1.3, 2.28, 1.0)
    S['bed'] = bed('sis_bed', coll, -1.5, -0.05, 1.95, 1.0, 0.68, '#ffffff', '#fff4fb', '#ff7eb6', raised=0.18, headboard_color='#ffd1e6', low_foot=True)
    for i, (col, kind, dx) in enumerate((('#9ad7ff', 'bunny', -0.3), ('#ffe27a', 'bear', 0.3))):
        p = props.plush(f'sis_plush{i}', coll, col, kind); p.location = (-1.5 + dx, 1.72, 0.74); p.rotation_euler = (0, 0, 0.3 * (1 if dx < 0 else -1))
    nightstand('sis_ns', coll, (-0.6, 1.72), '#ffffff')
    S['clock'] = props.clock('sis_clock', coll, '2:04'); S['clock'].location = (-0.62, 1.7, 0.55); S['clock'].rotation_euler = (0, 0, -0.2)
    # nightlight (moon) plugged into the back wall at floor level
    nl = empty('sis_nl', (0.15, 1.9, 0.32), None, coll)
    S['nl_bulb'] = parent(sphere('sis_nl_moon', 0.07, mat('#fff3b0', 0.4, emit=0.0, name='nl_off'), (0, 0, 0), (1, 0.5, 1), coll=coll), nl)
    parent(rbox('sis_nl_plug', (0.08, 0.04, 0.12), mat('#ffffff', 0.4, name='plastic'), (0, 0.05, 0), 0.01, coll), nl)
    S['nl_light'] = point('sis_nl_light', coll, (0.15, 1.75, 0.35), 0, '#ffcf7a', 0.06)
    S['nl_on'] = mat('#fff3b0', 0.4, emit=8.0, name='nl_on'); S['nl_off'] = bpy.data.materials['nl_off']
    # closet in right wall
    door_frame('sis_cframe', coll, 2.4, 0.05, 1.55, 2.15)
    cm = mat('#3a2f45', 0.9, name='closet_in')
    rbox('sis_closet_back', (0.1, 1.5, 2.15), cm, (3.05, 0.8, 1.075), 0, coll)
    rbox('sis_closet_l', (0.7, 0.08, 2.15), cm, (2.75, 0.03, 1.075), 0, coll); rbox('sis_closet_r', (0.7, 0.08, 2.15), cm, (2.75, 1.57, 1.075), 0, coll)
    rbox('sis_closet_top', (0.7, 1.6, 0.08), cm, (2.75, 0.8, 2.19), 0, coll); rbox('sis_closet_floor', (0.7, 1.6, 0.02), cm, (2.75, 0.8, 0.01), 0, coll)
    lathe('sis_closet_rod', [(0, 0.015), (1.45, 0.015)], mat('#c9a46a', 0.3, metal=0.6, name='rod'), 12, 1, 1, 0, coll).rotation_euler = (-math.pi / 2, 0, 0)
    bpy.data.objects['sis_closet_rod'].location = (2.78, 0.08, 1.8)
    for i, col in enumerate(['#ffd23f', '#ff5aa5', '#3ec46d', '#ffffff', '#5aa9ff', '#c38bff']):
        rbox(f'sis_cloth{i}', (0.06, 0.2, 0.75), mat(col, 0.9, sheen=0.4, name=f'cloth_{col}'), (2.78, 0.25 + i * 0.22, 1.4), 0.03, coll)
    S['closet'] = [door('sis_cdoorL', coll, (2.42, 0.05, 0), 0.75, 2.12, '#ffffff', swing_sign=-1), door('sis_cdoorR', coll, (2.42, 1.55, 0), 0.75, 2.12, '#ffffff', swing_sign=1)]
    # room door on the left wall (slightly open, hallway glow)
    door_frame('sis_dframe', coll, -2.4, -1.3, -0.4, 2.08)
    S['door'] = door('sis_door', coll, (-2.37, -0.4, 0), 0.9, 2.05, '#ffffff'); S['door'].rotation_euler.z = -1.0
    rbox('sis_hall_glow', (0.05, 1.2, 2.2), mat('#ffe2b0', 0.8, emit=1.5, name='hallglow'), (-3.0, -0.85, 1.1), 0, coll)
    frame_pic('sis_poster1', coll, 'poster_rainbow.png', 0.6, 0.8, (-0.3, 1.935, 1.6), (math.pi / 2, 0, 0), '#ffffff')
    frame_pic('sis_drawing', coll, 'drawing_monster.png', 0.6, 0.45, (-2.335, 0.9, 1.45), (math.pi / 2, 0, math.pi / 2), '#ff9ad0')
    disc('sis_rug', 1.0, img_mat('rug_sis.png', 0.95), (0.4, 0.4, 0.004), coll)
    tb = mat('#7bd3c8', 0.6, name='toybox'); rbox('sis_toybox', (0.7, 0.4, 0.4), tb, (1.75, -0.9, 0.2), 0.04, coll)
    rbox('sis_toybox_lid', (0.74, 0.44, 0.06), mat('#5fc0b4', 0.6, name='toyboxlid'), (1.75, -0.9, 0.43), 0.03, coll)
    for i, col in enumerate(['#ff5a5a', '#ffd23f', '#5aa9ff']): sphere(f'sis_ball{i}', 0.07, mat(col, 0.4, name=f'ball_{col}'), (1.55 + i * 0.16, -0.9, 0.53), coll=coll)
    # under the bed
    S['sock'] = props.sock('sis_sock', coll); S['sock'].location = (-1.35, 0.9, 0.035)
    S['fish'] = props.goldfish('sis_fish', coll); S['fish'].location = (-1.75, 0.6, 0.0); S['fish'].rotation_euler = (0, 0, 0.6)
    # lights
    S['moon'] = area('sis_moon', coll, (1.05, 2.9, 2.2), (0.6, 0.6, 0.6), 200, '#8fb4ff', 1.6)
    S['fill'] = area('sis_fill', coll, (-0.6, -3.0, 2.4), (0, 0.8, 1.0), 300, '#ffd0ea', 4.0)
    S['warm'] = area('sis_warm', coll, (1.8, -1.2, 2.6), (-0.5, 1.0, 0.6), 110, '#ffd2a0', 2.0)
    return S
