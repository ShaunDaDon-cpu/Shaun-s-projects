"""Bedtime Monster - builds the scenes and renders one still picture per panel.

Run inside Blender:   blender -b -P film.py -- [--samples 64] [--res 1080x1920] [--only 3,4,5] [--out renders]
or with the bpy module: python film.py [same options]
"""
import sys, os, math, json, time, argparse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
from mathutils import Vector
from bmf.util import mat, hexrgb, look_at, text_obj, sphere, rbox, empty, parent, deg
from bmf.character import Character
from bmf import sets, props
from cast import BRO, SIS
from panels import PANELS

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser(); ap.add_argument('--samples', type=int, default=64); ap.add_argument('--res', default='1080x1920')
ap.add_argument('--only', default=''); ap.add_argument('--out', default=os.path.join(HERE, 'renders')); ap.add_argument('--save-blend', action='store_true')
A = ap.parse_args(argv)
RX, RY = (int(v) for v in A.res.split('x')); os.makedirs(A.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
w = bpy.data.worlds.new('world'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = hexrgb('#27305a'); w.node_tree.nodes['Background'].inputs[1].default_value = 0.35

OFF = {'bro': Vector((0, 0, 0)), 'sis': Vector((20, 0, 0))}
COLL = {}
for k in OFF:
    c = bpy.data.collections.new(k); sc.collection.children.link(c); COLL[k] = c
SB = sets.build_bro(COLL['bro']); SS = sets.build_sis(COLL['sis'])
for k, c in COLL.items():
    for o in c.objects:
        if o.parent is None: o.location += OFF[k]
SET = {'bro': SB, 'sis': SS}

cc = bpy.data.collections.new('cast'); sc.collection.children.link(cc)
CH = {'bro': Character('bro', BRO, cc), 'sis': Character('sis', SIS, cc)}
TED = props.teddy('teddy', cc, '#ff9ab8', 1.0)
ZS = [text_obj(f'z{i}', 'Z', 0.12 + i * 0.04, mat('#ffffff', 0.4, emit=3, name='zz'), (0, 0, 0), (math.pi / 2, 0, 0), cc, 0.01) for i in range(3)]
PIL2 = sphere('extra_pillow', 1.0, mat('#fdfdfd', 0.8, sheen=0.4, name='pillow'), (0, 0, 0), (0.38, 0.17, 0.08), coll=cc)
FLASH = sets.point('flashlight', cc, (0, 0, 0), 0, '#fff4dd', 0.05)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_width = 36

def descendants(root):
    out = [root]; stack = [root]
    while stack:
        o = stack.pop()
        for ch in o.children: out.append(ch); stack.append(ch)
    return out

def show(objs, on):
    for o in objs: o.hide_render = not on; o.hide_viewport = not on

def setup_render():
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.samples; sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True; sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2; sc.cycles.transparent_max_bounces = 4
    sc.render.resolution_x, sc.render.resolution_y = RX, RY; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items]
    for want in ('AgX - Punchy', 'Punchy', 'AgX - Medium High Contrast'):
        if want in looks: sc.view_settings.look = want; break
    sc.render.image_settings.file_format = 'PNG'

def apply(p):
    s = p['set']; off = OFF[s]; S = SET[s]
    for k, c in COLL.items():
        c.hide_render = k != s; c.hide_viewport = k != s
    # --- set state defaults
    sets.set_curtains(SB['curtains'], 1); sets.set_curtains(SS['curtains'], p.get('curtains', 0) if s == 'sis' else 0)
    SB['door'].rotation_euler.z = math.radians(p.get('door', 0)) if s == 'bro' else 0
    SB['hall_light'].data.energy = 120 if p.get('hall') else 0
    SB['lamp'].data.energy = 25 if p.get('lamp') else 0
    props.set_clock(SB['clock'], p.get('clock', '1:59')); props.set_clock(SS['clock'], p.get('clock', '2:04'))
    ck = p.get('closet', 0); SS['closet'][0].rotation_euler.z = math.radians(100 * ck); SS['closet'][1].rotation_euler.z = -math.radians(100 * ck)
    if 'closet_r' in p: SS['closet'][1].rotation_euler.z = -math.radians(p['closet_r'])
    cat = p.get('cat', 'calm'); props.cat_state(SS['cat'], 'scream' if cat == 'scream' else 'calm'); show(descendants(SS['cat']['root']), cat is not None)
    nl = p.get('nl', False); SS['nl_bulb'].data.materials[0] = SS['nl_on'] if nl else SS['nl_off']; SS['nl_light'].data.energy = 18 if nl else 0
    bed = S['bed']; L = bed['y1'] - bed['y0']
    bed['blanket'].location = Vector((bed['x'], bed['y0'] + L * 0.34 - 0.02, bed['top'] + 0.01)) + off; bed['blanket'].rotation_euler = (0, 0, 0); bed['blanket'].scale = (1, 1, 1)
    bed['pillow'].location = Vector((bed['x'], bed['y1'] - 0.25, bed['top'] + 0.07)) + off; bed['pillow'].rotation_euler = (0, 0, 0)
    if 'blanket' in p:
        b = p['blanket']; bed['blanket'].location = Vector(b[0]) + off; bed['blanket'].rotation_euler = deg(*b[1]); bed['blanket'].scale = b[2]
    if 'pillow' in p: bed['pillow'].location = Vector(p['pillow'][0]) + off; bed['pillow'].rotation_euler = deg(*p['pillow'][1])
    if 'pillow2' in p: PIL2.location = Vector(p['pillow2'][0]) + off; PIL2.rotation_euler = deg(*p['pillow2'][1]); show([PIL2], True)
    else: show([PIL2], False)
    # --- cast
    for name, ch in CH.items():
        spec = p.get(name)
        if spec is None: show(descendants(ch.J['root']), False); continue
        rot = spec.get('rot'); loc = Vector(spec.get('loc', (0, 0, 0))) + off
        ch.place(loc, spec.get('rz', 0), deg(*rot) if rot else None)
        ch.pose(spec.get('pose', {})); ch.expr(spec.get('expr', 'neutral'), **spec.get('ex', {}))
        show(descendants(ch.J['root']), True)
    # teddy
    t = p.get('teddy', 'sis' if p.get('sis') else None)
    if isinstance(t, str) and t in CH:
        ch = CH[t]; d = ch.d; TED.parent = ch.J['spine']; TED.location = (0, -d['chest'] * d['depth'] - 0.06, d['torso'] * (0.18 if t == 'sis' else 0.35)); TED.rotation_euler = (0, 0, 0)
        TED.scale = (1, 1, 1) if t == 'sis' else (1.25, 1.25, 1.25); show(descendants(TED), True)
    elif isinstance(t, dict):
        TED.parent = None; TED.location = Vector(t['loc']) + off; TED.rotation_euler = deg(*t.get('rot', (0, 0, 0))); TED.scale = (1, 1, 1); show(descendants(TED), True)
    else: show(descendants(TED), False)
    # Z's
    z = p.get('zs')
    for i, zo in enumerate(ZS):
        if z: zo.location = Vector(z) + off + Vector((0.12 * i, 0, 0.14 * i)); zo.rotation_euler = deg(*p.get('zrot', (90, 0, 0)))
        show([zo], bool(z))
    fl = p.get('flash'); FLASH.data.energy = 30 if fl else 0
    if fl: FLASH.location = Vector(fl) + off
    # camera
    cp = p['cam']; cam.location = Vector(cp[0]) + off; look_at(cam, Vector(cp[1]) + off); cam.data.lens = cp[2]
    cam.data.clip_start = 0.02
    dof = p.get('dof')
    cam.data.dof.use_dof = bool(dof)
    if dof: cam.data.dof.focus_distance = (Vector(cp[1]) - Vector(cp[0])).length; cam.data.dof.aperture_fstop = dof

setup_render()
only = {int(x) for x in A.only.split(',') if x} if A.only else None
for i, p in enumerate(PANELS, 1):
    if only and i not in only: continue
    apply(p); t0 = time.time()
    sc.render.filepath = os.path.join(A.out, f'p{i:03d}.png'); bpy.ops.render.render(write_still=True)
    print(f'PANEL {i} line {p["line"]} done {time.time() - t0:.1f}s', flush=True)
if A.save_blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.out, 'bedtime_monster.blend'))
