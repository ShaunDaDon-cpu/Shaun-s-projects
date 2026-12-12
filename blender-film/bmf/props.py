"""Props: teddy bear, cat, alarm clock, sock, goldfish cracker, plush toys."""
import bpy, math
from .util import mat, sphere, capsule, curve_tube, rbox, text_obj, empty, parent, lathe

def teddy(name, coll, color='#ff9ab8', s=1.0):
    root = empty(name, (0, 0, 0), None, coll); m = mat(color, 0.9, sheen=0.6, name=f'teddy_{color}'); lm = mat('#ffd6e3', 0.9, sheen=0.5, name='teddy_light'); ink = mat('#141010', 0.3, name='ink')
    parent(sphere(name + '_body', 0.085 * s, m, (0, 0, 0.085 * s), (1, 0.85, 1.1), coll=coll), root)
    parent(sphere(name + '_belly', 0.05 * s, lm, (0, -0.06 * s, 0.08 * s), (1, 0.4, 1.1), coll=coll), root)
    parent(sphere(name + '_head', 0.07 * s, m, (0, -0.005 * s, 0.215 * s), coll=coll), root)
    parent(sphere(name + '_muz', 0.03 * s, lm, (0, -0.06 * s, 0.2 * s), (1.2, 0.8, 0.9), coll=coll), root)
    parent(sphere(name + '_nose', 0.011 * s, ink, (0, -0.088 * s, 0.21 * s), coll=coll), root)
    for k in (1, -1):
        parent(sphere(name + '_ear', 0.026 * s, m, (k * 0.05 * s, 0, 0.275 * s), (1, 0.6, 1), coll=coll), root)
        parent(sphere(name + '_eye', 0.011 * s, ink, (k * 0.027 * s, -0.062 * s, 0.235 * s), coll=coll), root)
        parent(sphere(name + '_arm', 0.03 * s, m, (k * 0.08 * s, -0.02 * s, 0.11 * s), (0.8, 0.8, 1.3), coll=coll), root)
        parent(sphere(name + '_leg', 0.034 * s, m, (k * 0.045 * s, -0.04 * s, 0.02 * s), (1, 1.3, 0.8), coll=coll), root)
    return root

def cat(name, coll):
    """Smooth black cat sitting, facing -Y. Returns dict with parts to swap for the scream."""
    root = empty(name, (0, 0, 0), None, coll); fur = mat('#1c1b22', 0.7, sheen=0.5, name='catfur'); eye = mat('#ffd21f', 0.25, emit=0.6, name='cateye')
    ink = mat('#0a0a0a', 0.3, name='ink'); pink = mat('#ff8fa8', 0.5, name='catpink'); white = mat('#ffffff', 0.3, emit=2.0, name='hilite')
    parent(sphere(name + '_body', 0.11, fur, (0, 0.02, 0.1), (0.9, 1.0, 1.15), coll=coll), root)
    parent(sphere(name + '_chest', 0.08, fur, (0, -0.05, 0.13), coll=coll), root)
    for k in (1, -1): parent(sphere(name + '_paw', 0.035, fur, (k * 0.045, -0.1, 0.02), (1, 1.3, 0.7), coll=coll), root)
    head = empty(name + '_headj', (0, -0.04, 0.27), root, coll)
    parent(sphere(name + '_head', 0.095, fur, (0, 0, 0), (1.1, 1.0, 0.92), coll=coll), head)
    for k in (1, -1):
        ear = lathe(name + '_ear', [(0.0, 0.04), (0.035, 0.028), (0.07, 0.004), (0.072, 0.0005)], fur, 16, 1, 0.55, 1, coll)
        parent(ear, head, (k * 0.055, 0.0, 0.055)); ear.rotation_euler = (0, -k * 0.35, 0)
    parts = {'root': root, 'head': head, 'calm': [], 'scream': []}
    for k in (1, -1):
        e = sphere(name + '_eye', 0.032, eye, (k * 0.04, -0.082, 0.015), (1, 0.45, 1.15), coll=coll); parent(e, head)
        pu = sphere(name + '_pupil', 0.012, ink, (k * 0.04, -0.097, 0.015), (0.7, 0.4, 2.0), coll=coll); parent(pu, head); parts['calm'].append(pu)
        pw = sphere(name + '_pupilw', 0.02, ink, (k * 0.04, -0.097, 0.015), (1, 0.4, 1), coll=coll); parent(pw, head); parts['scream'].append(pw)
        hl = sphere(name + '_hl', 0.006, white, (k * 0.04 + 0.01, -0.104, 0.028), coll=coll, subsurf=0); parent(hl, head)
        for a in (-0.25, 0.0, 0.25):
            w = curve_tube(name + '_wh', [(k * 0.04, -0.09, -0.025), (k * 0.13, -0.08, -0.025 + a * 0.12)], 0.0018, mat('#dddddd', 0.5, name='whisker'), coll); parent(w, head)
    parent(sphere(name + '_nose', 0.01, pink, (0, -0.096, -0.012), (1.2, 0.6, 0.8), coll=coll), head)
    m1 = curve_tube(name + '_mouth', [(-0.02, -0.092, -0.035), (0, -0.095, -0.028), (0.02, -0.092, -0.035)], 0.003, ink, coll); parent(m1, head); parts['calm'].append(m1)
    m2 = sphere(name + '_mouthO', 0.03, mat('#3b0d12', 0.6, name='catmouth'), (0, -0.085, -0.04), (1, 0.4, 1.2), coll=coll); parent(m2, head); parts['scream'].append(m2)
    tg = sphere(name + '_tongue', 0.014, pink, (0, -0.095, -0.055), (1, 0.4, 0.7), coll=coll); parent(tg, head); parts['scream'].append(tg)
    tail = curve_tube(name + '_tail', [(0.07, 0.1, 0.03), (0.16, 0.08, 0.06), (0.2, 0.02, 0.15), (0.18, -0.02, 0.25)], 0.018, fur, coll, taper=[1, 1, 0.9, 0.7]); parent(tail, root)
    parts['tail'] = tail
    return parts

def cat_state(parts, mode):
    for o in parts['calm']: o.hide_render = mode == 'scream'
    for o in parts['scream']: o.hide_render = mode != 'scream'
    parts['root'].scale = (1.18, 1.18, 1.25) if mode == 'scream' else (1, 1, 1)

def clock(name, coll, text='1:59'):
    root = empty(name, (0, 0, 0), None, coll)
    parent(rbox(name + '_case', (0.18, 0.08, 0.1), mat('#22252e', 0.4, name='clockcase'), (0, 0, 0.05), 0.02, coll), root)
    parent(rbox(name + '_face', (0.15, 0.01, 0.07), mat('#050505', 0.2, name='clockface'), (0, -0.04, 0.052), 0.005, coll), root)
    t = text_obj(name + '_txt', text, 0.055, mat('#ff2a2a', 0.3, emit=6, name='clockdigits'), (0, -0.047, 0.05), (math.pi / 2, 0, 0), coll, 0.001)
    parent(t, root); root['txt'] = t.name
    return root

def set_clock(root, text):
    bpy.data.objects[root['txt']].data.body = text

def sock(name, coll, color='#ffffff', stripe='#e63a3a'):
    root = empty(name, (0, 0, 0), None, coll); m = mat(color, 0.9, sheen=0.5, name='sockw'); sm = mat(stripe, 0.9, name='sockr')
    parent(capsule(name + '_leg', 0.14, 0.035, 0.035, m, 16, coll=coll), root).rotation_euler = (0, math.pi / 2, 0)
    parent(sphere(name + '_toe', 0.045, m, (0.16, -0.05, 0), (1, 1.4, 0.8), coll=coll), root)
    r = lathe(name + '_band', [(0.0, 0.037), (0.025, 0.037)], sm, 16, 1, 1, 1, coll, cap=False); parent(r, root); r.rotation_euler = (0, math.pi / 2, 0)
    root.rotation_euler = (math.pi / 2, 0, 0.3)
    return root

def goldfish(name, coll):
    root = empty(name, (0, 0, 0), None, coll); m = mat('#f2a224', 0.7, name='cracker'); ink = mat('#6b3a10', 0.6, name='crackerdark')
    parent(sphere(name + '_b', 0.03, m, (0, 0, 0.006), (1.4, 0.8, 0.35), coll=coll), root)
    parent(sphere(name + '_t', 0.016, m, (-0.045, 0, 0.006), (0.6, 1.0, 0.3), coll=coll), root)
    parent(sphere(name + '_e', 0.004, ink, (0.025, -0.01, 0.014), coll=coll, subsurf=0), root)
    return root

def plush(name, coll, color, kind='bunny'):
    root = empty(name, (0, 0, 0), None, coll); m = mat(color, 0.9, sheen=0.6, name=f'plush_{color}'); ink = mat('#141010', 0.3, name='ink')
    parent(sphere(name + '_b', 0.07, m, (0, 0, 0.07), (1, 0.9, 1.1), coll=coll), root)
    parent(sphere(name + '_h', 0.06, m, (0, -0.01, 0.18), coll=coll), root)
    for k in (1, -1):
        parent(sphere(name + '_e', 0.008, ink, (k * 0.022, -0.065, 0.19), coll=coll), root)
        if kind == 'bunny': parent(capsule(name + '_ear', 0.1, 0.02, 0.015, m, 12, coll=coll), root, (k * 0.025, 0, 0.22)).rotation_euler = (math.pi, k * 0.25, 0)
        else: parent(sphere(name + '_ear', 0.022, m, (k * 0.045, 0, 0.23), coll=coll), root)
    return root
