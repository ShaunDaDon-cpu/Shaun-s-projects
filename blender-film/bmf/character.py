"""Stylized cartoon human: smooth rounded parts on a joint hierarchy (empties),
posable per picture, with swappable face (brows / eyes / mouth) per expression."""
import bpy, math
from mathutils import Vector
from .util import mat, lathe, capsule, capsule_profile, sphere, curve_tube, empty, parent, mesh_obj, deg

D = math.radians
DIMS = {
    'teen': dict(thigh=0.40, shin=0.37, foot=0.06, torso=0.50, neck=0.06, R=0.205, up=0.29, fore=0.26, hand=0.085,
                 armr=0.043, legr=0.066, sw=0.185, hw=0.085, chest=0.165, waist=0.145, depth=0.66),
    'kid': dict(thigh=0.19, shin=0.18, foot=0.05, torso=0.31, neck=0.03, R=0.19, up=0.16, fore=0.14, hand=0.06,
                armr=0.034, legr=0.05, sw=0.12, hw=0.06, chest=0.115, waist=0.115, depth=0.78),
}

def head_pt(R, x, z, out=0.0):
    """Point on the face side (-Y) of a head sphere of radius R."""
    y2 = max(R * R - x * x - z * z, 0.0)
    v = Vector((x, -math.sqrt(y2), z)); v.normalize()
    return tuple(v * (R + out))


class Character:
    def __init__(self, name, cfg, coll):
        self.name, self.cfg, self.coll = name, cfg, coll
        d = self.d = DIMS[cfg['build']]
        c = cfg; R = d['R']
        one = c.get('onesie')
        self.skin = mat(c['skin'], 0.5, sss=0.15, name=f'{name}_skin')
        self.top = mat(one['color'] if one else c['shirt'], 0.8, sheen=0.4 if one else 0.1, name=f'{name}_top')
        self.bottom = mat(one['color'] if one else c['pants'], 0.75, sheen=0.4 if one else 0.0, name=f'{name}_bottom')
        self.shoe = mat(one['color'] if one else c.get('shoes', '#f2f2f2'), 0.6 if not one else 0.85, name=f'{name}_shoe')
        self.ink = mat('#141010', 0.35, name='ink'); self.white = mat('#ffffff', 0.3, emit=2.0, name='hilite')
        hipZ = d['thigh'] + d['shin'] + d['foot']; self.hipZ = hipZ
        J = self.J = {}
        J['root'] = empty(f'{name}_root', (0, 0, 0), None, coll)
        J['pelvis'] = empty(f'{name}_pelvis', (0, 0, hipZ), J['root'], coll)
        J['spine'] = empty(f'{name}_spine', (0, 0, 0), J['pelvis'], coll)
        shZ = d['torso'] - 0.035
        J['head'] = empty(f'{name}_head', (0, 0, d['torso'] + d['neck'] + R * 0.9), J['spine'], coll)
        for s, side in ((1, 'L'), (-1, 'R')):
            J['sh' + side] = empty(f'{name}_sh{side}', (s * d['sw'], 0, shZ), J['spine'], coll)
            J['el' + side] = empty(f'{name}_el{side}', (0, 0, -d['up']), J['sh' + side], coll)
            J['wr' + side] = empty(f'{name}_wr{side}', (0, 0, -d['fore']), J['el' + side], coll)
            J['hip' + side] = empty(f'{name}_hip{side}', (s * d['hw'], 0, -0.02), J['pelvis'], coll)
            J['kn' + side] = empty(f'{name}_kn{side}', (0, 0, -d['thigh']), J['hip' + side], coll)
            J['an' + side] = empty(f'{name}_an{side}', (0, 0, -d['shin']), J['kn' + side], coll)
        self._body(); self._head(); self.face = []
        self.expr('neutral'); self.pose({})

    # ---------------------------------------------------------------- body
    def _body(self):
        d, c, J, n, coll = self.d, self.cfg, self.J, self.name, self.coll
        one = c.get('onesie'); T = d['torso']; w, ch = d['waist'], d['chest']
        prof = [(-0.035, w * 0.97), (0.0, w), (T * 0.3, w * 1.02), (T * 0.6, ch), (T * 0.82, ch * 1.02), (T * 0.93, ch * 0.9), (T * 0.99, ch * 0.62), (T + 0.01, d['R'] * 0.3)]
        tor = lathe(f'{n}_torso', prof, self.top, 32, 1.0, d['depth'], 2, coll, cap=True); parent(tor, J['spine'], (0, 0, 0))
        # pelvis / seat
        pel = lathe(f'{n}_pelvis_m', [(-0.11 * (T / 0.5), w * 0.82), (-0.06, w * 0.98), (0.02, w * 0.98), (0.03, w * 0.9)], self.bottom, 32, 1.0, d['depth'], 2, coll)
        parent(pel, J['pelvis'], (0, 0, 0))
        if c.get('stripes') and not one:
            sm = mat(c['stripes'], 0.8, name=f'{n}_stripe')
            import bisect
            zs = [q[0] for q in prof]
            def rad(z):
                i = max(1, min(len(prof) - 1, bisect.bisect(zs, z))); (z0, r0), (z1, r1) = prof[i - 1], prof[i]
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
            for k in (0.3, 0.52, 0.74):
                z = T * k; r = rad(z) * 1.04
                ring = lathe(f'{n}_stripe', [(z - 0.022, r * 1.012), (z + 0.022, r * 1.012)], sm, 32, 1.0, d['depth'], 1, coll, cap=False)
                parent(ring, J['spine'], (0, 0, 0))
        if one and one.get('belly'):
            b = sphere(f'{n}_belly', ch * 0.62, mat(one['belly'], 0.85, sheen=0.4, name=f'{n}_bellym'), (0, -ch * d['depth'] * 0.9, T * 0.42), (0.85, 0.25, 1.05), coll=coll)
            parent(b, J['spine'])
        # neck
        nk = capsule(f'{n}_neck', d['neck'] + 0.06, d['R'] * 0.27, None, self.skin, 16, coll=coll); parent(nk, J['spine'], (0, 0, T + d['neck'] + 0.03))
        # arms
        for side, s in (('L', 1), ('R', -1)):
            sh, el, wr = J['sh' + side], J['el' + side], J['wr' + side]
            sleeve_long = bool(one) or c.get('sleeves') == 'long'
            up = capsule(f'{n}_up{side}', d['up'], d['armr'], d['armr'] * 0.92, self.top if sleeve_long else self.skin, 18, coll=coll); parent(up, sh)
            if not sleeve_long:
                sl = lathe(f'{n}_sleeve{side}', [(0.03, 0.001), (0.03, d['armr'] * 1.2), (0.0, d['armr'] * 1.4), (-d['up'] * 0.45, d['armr'] * 1.38), (-d['up'] * 0.47, d['armr'] * 1.05)], self.top, 24, 1, 1, 1, coll, cap=False)
                parent(sl, sh)
            sp = sphere(f'{n}_shball{side}', d['armr'] * 1.3, self.top, (-s * d['armr'] * 0.25, 0, -0.01), coll=coll); parent(sp, sh)
            fa = capsule(f'{n}_fore{side}', d['fore'], d['armr'] * 0.9, d['armr'] * 0.8, self.top if one else self.skin, 18, coll=coll); parent(fa, el)
            if one: parent(lathe(f'{n}_cuff{side}', [(-d['fore'] + 0.01, d['armr'] * 1.05), (-d['fore'] - 0.012, d['armr'] * 1.05)], self.top, 20, 1, 1, 1, coll, cap=False), el)
            self._hand(side, s, wr)
        # legs
        for side, s in (('L', 1), ('R', -1)):
            hp, kn, an = J['hip' + side], J['kn' + side], J['an' + side]
            th = capsule(f'{n}_thigh{side}', d['thigh'], d['legr'] * 1.1, d['legr'] * 0.95, self.bottom, 20, coll=coll); parent(th, hp)
            sh = capsule(f'{n}_shin{side}', d['shin'], d['legr'] * 0.95, d['legr'] * 0.85, self.bottom, 20, coll=coll); parent(sh, kn)
            if not one:
                cuff = lathe(f'{n}_hem{side}', [(-d['shin'] + 0.05, d['legr'] * 1.05), (-d['shin'] + 0.0, d['legr'] * 1.12)], self.bottom, 20, 1, 1, 1, coll, cap=False); parent(cuff, kn)
            L = d['legr'] * (2.6 if not one else 2.2)
            shoe = sphere(f'{n}_shoe{side}', 1.0, self.shoe, (0, -L * 0.3, -d['foot'] * 0.35), (d['legr'] * 1.15, L * 0.62, d['foot'] * 0.75), coll=coll); parent(shoe, an)
            if not one:
                sole = sphere(f'{n}_sole{side}', 1.0, mat(c.get('sole', '#ffffff'), 0.6, name=f'{n}_sole'), (0, -L * 0.3, -d['foot'] * 0.72), (d['legr'] * 1.2, L * 0.66, d['foot'] * 0.32), coll=coll); parent(sole, an)

    def _hand(self, side, s, wr):
        d, n, coll = self.d, self.name, self.coll; h = d['hand']
        palm = sphere(f'{n}_palm{side}', 1.0, self.skin, (0, 0, -h * 0.42), (h * 0.26, h * 0.5, h * 0.48), coll=coll); parent(palm, wr)
        self.fingers = getattr(self, 'fingers', {})
        fs = []
        for i in range(4):
            k = empty(f'{n}_k{side}{i}', (0, -h * 0.33 + i * h * 0.22, -h * 0.82), wr, self.coll)
            f = capsule(f'{n}_f{side}{i}', h * (0.4 if i in (1, 2) else 0.33), h * 0.095, h * 0.085, self.skin, 12, coll=coll); parent(f, k)
            fs.append(k)
        tk = empty(f'{n}_t{side}', (-s * h * 0.12, -h * 0.42, -h * 0.35), wr, self.coll)
        tf = capsule(f'{n}_th{side}', h * 0.3, h * 0.1, h * 0.09, self.skin, 12, coll=coll); parent(tf, tk)
        tk.rotation_euler = (D(35), s * D(-20), 0)
        self.fingers[side] = (fs, tk)

    def hand(self, side, shape='relaxed'):
        fs, tk = self.fingers[side]
        curl = {'relaxed': [15, 18, 20, 22], 'point': [0, 95, 100, 100], 'fist': [100] * 4, 'open': [0, 0, 0, 0], 'grab': [70, 75, 80, 80]}[shape]
        s = 1 if side == 'L' else -1
        for k, a in zip(fs, curl): k.rotation_euler = (0, s * D(a), 0)
        tk.rotation_euler.x = D(35 if shape != 'point' else 15)

    # ---------------------------------------------------------------- head
    def _head(self):
        d, c, J, n, coll = self.d, self.cfg, self.J, self.name, self.coll; R = d['R']; H = J['head']
        hd = sphere(f'{n}_skull', R, self.skin, (0, 0, 0), (1.0, 0.98, 1.03), 48, 24, coll); parent(hd, H)
        for s in (1, -1):
            e = sphere(f'{n}_ear', R * 0.2, self.skin, (s * R * 0.97, R * 0.02, -R * 0.08), (0.45, 0.75, 1.0), coll=coll); parent(e, H)
        nose = sphere(f'{n}_nose', R * 0.1, self.skin, head_pt(R, 0, -R * 0.12, R * 0.02), (1.0, 0.8, 0.85), coll=coll); parent(nose, H)
        if c.get('freckles'):
            fm = mat('#b9643c', 0.6, name='freckle')
            for s in (1, -1):
                for dx, dz in ((0, 0), (0.07, -0.05), (-0.06, -0.06), (0.03, 0.05)):
                    f = sphere(f'{n}_frk', R * 0.018, fm, head_pt(R, s * R * (0.42 + dx), R * (-0.16 + dz), 0.0), (1, 0.4, 1), 8, 6, coll, 0); parent(f, H)
        if c.get('blush'):
            bm = mat('#ff8fa3', 0.8, name='blush')
            for s in (1, -1):
                b = sphere(f'{n}_blush', R * 0.12, bm, head_pt(R, s * R * 0.5, -R * 0.22, -R * 0.03), (1.0, 0.3, 0.6), coll=coll); parent(b, H)
        one = c.get('onesie'); hair = mat(c.get('hairColor', '#3a2414'), 0.7, sheen=0.3, name=f'{n}_hair')
        if one: self._hood(one, hair)
        elif c.get('hair') == 'curly': self._curly(hair)

    def _curly(self, hm):
        R, H, n, coll = self.d['R'], self.J['head'], self.name, self.coll
        cap = sphere(f'{n}_scalp', R * 1.01, hm, (0, R * 0.08, R * 0.1), (1.0, 1.0, 0.98), coll=coll); parent(cap, H)
        N = 70; ga = math.pi * (3 - math.sqrt(5)); k = 0
        for i in range(N):
            z = 1 - 2 * (i + 0.5) / N; r = math.sqrt(1 - z * z); x, y = math.cos(ga * i) * r, math.sin(ga * i) * r
            if z < -0.05 and y < 0.2: continue
            if z < -0.45: continue
            if y < -0.35 and z < 0.62: continue
            if abs(x) > 0.75 and z < 0.25 and y < 0.25: continue
            sz = R * (0.27 + 0.05 * math.sin(i * 1.7))
            b = sphere(f'{n}_curl', sz, hm, (x * R * 1.03, y * R * 1.03 + R * 0.04, z * R * 1.03 + R * 0.06), coll=coll, segs=16, rings=10); parent(b, H); k += 1

    def _hood(self, one, hm):
        import bmesh
        R, H, n, coll = self.d['R'], self.J['head'], self.name, self.coll
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=R * 1.2)
        fwd = Vector((0, -1, 0.12)).normalized()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().normalized().dot(fwd) > 0.62], context='FACES')
        me = bpy.data.meshes.new(f'{n}_hood'); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(f'{n}_hood', me); coll.objects.link(o); me.materials.append(self.top)
        for p in me.polygons: p.use_smooth = True
        so = o.modifiers.new('sol', 'SOLIDIFY'); so.thickness = R * 0.12; so.offset = 1
        sb = o.modifiers.new('sub', 'SUBSURF'); sb.levels = 1; sb.render_levels = 2
        parent(o, H, (0, R * 0.04, R * 0.02))
        inner = mat(one.get('belly', '#f0d0a8'), 0.85, sheen=0.4, name=f'{n}_inear')
        for s in (1, -1):
            e = sphere(f'{n}_bearear', R * 0.36, self.top, (s * R * 0.82, R * 0.12, R * 0.98), (1.0, 0.6, 1.0), coll=coll); parent(e, H)
            ie = sphere(f'{n}_bearearin', R * 0.22, inner, (s * R * 0.82, R * 0.0, R * 0.98), (1.0, 0.35, 1.0), coll=coll); parent(ie, H)
        # fringe peeking out of the hood
        for x, z in ((-0.35, 0.62), (-0.12, 0.7), (0.12, 0.7), (0.35, 0.62), (0.55, 0.45), (-0.55, 0.45)):
            b = sphere(f'{n}_fringe', R * 0.2, hm, head_pt(R, x * R, z * R, -R * 0.06), (1.1, 0.7, 0.8), coll=coll); parent(b, H)

    # ---------------------------------------------------------------- face
    def _clear_face(self):
        for o in self.face:
            data = o.data; bpy.data.objects.remove(o, do_unlink=True)
            if data and data.users == 0:
                (bpy.data.curves if isinstance(data, bpy.types.Curve) else bpy.data.meshes).remove(data)
        self.face = []

    def _f(self, o): parent(o, self.J['head']); self.face.append(o); return o

    def expr(self, name='neutral', **over):
        """Expression presets (brows, eyes, mouth). Extra keyword args override parts."""
        P = {
            'neutral':  dict(brow='flat', eyes='open', mouth='line'),
            'deadpan':  dict(brow='low', eyes='half', mouth='line'),
            'tired':    dict(brow='low', eyes='half', mouth='line', bags=True),
            'annoyed':  dict(brow='skeptic', eyes='half', mouth='flatdown'),
            'unimpressed': dict(brow='skeptic', eyes='half', mouth='line'),
            'happy':    dict(brow='raised', eyes='open', mouth='smile'),
            'smug':     dict(brow='skeptic', eyes='half', mouth='smirk'),
            'worried':  dict(brow='worried', eyes='open', mouth='wavy'),
            'scared':   dict(brow='worried', eyes='wide', mouth='wavy', sweat=True),
            'shocked':  dict(brow='raised', eyes='wide', mouth='o'),
            'scream':   dict(brow='worried', eyes='wide', mouth='scream'),
            'puppy':    dict(brow='worried', eyes='puppy', mouth='pout'),
            'sad':      dict(brow='worried', eyes='open', mouth='frown'),
            'sleep':    dict(brow='flat', eyes='closed', mouth='line'),
            'snore':    dict(brow='flat', eyes='closed', mouth='snore'),
            'talk':     dict(brow='flat', eyes='open', mouth='open'),
            'whisper':  dict(brow='worried', eyes='open', mouth='o_small'),
            'pleading': dict(brow='worried', eyes='puppy', mouth='open_small'),
            'dead_inside': dict(brow='low', eyes='half', mouth='line', bags=True),
        }[name].copy()
        P.update(over); self._clear_face(); R = self.d['R']
        if self.cfg.get('bags'): P['bags'] = True
        self._brows(P['brow']); self._eyes(P['eyes'], P.get('look', (0, 0))); self._mouth(P['mouth'])
        if P.get('bags'):
            bm = mat('#9d7a96', 0.8, name='bags')
            for s in (1, -1):
                pts = [head_pt(R, s * R * (0.33 + 0.1 * math.cos(a)), R * (-0.06 - 0.045 * math.sin(a)), R * 0.004) for a in [i * math.pi / 8 for i in range(9)]]
                self._f(curve_tube(f'{self.name}_bag', pts, R * 0.012, bm, self.coll))
        if P.get('sweat'):
            sw = mat('#8fd3ff', 0.05, name='sweat'); o = sphere(f'{self.name}_sweat', R * 0.09, sw, head_pt(R, R * 0.72, R * 0.42, R * 0.03), (0.8, 0.6, 1.3), coll=self.coll); self._f(o)
        return self

    def _brows(self, kind):
        R = self.d['R']; c = self.cfg; bm = mat(c.get('browColor', c.get('hairColor', '#3a2414')), 0.6, name=f'{self.name}_brow')
        # (inner z, outer z, arch) in head-radius units, per side; skeptic = one up one down
        S = {'flat': ((0.34, 0.34, 0.02),) * 2, 'low': ((0.27, 0.3, 0.0),) * 2, 'raised': ((0.47, 0.44, 0.06),) * 2,
             'worried': ((0.46, 0.3, 0.02),) * 2, 'angry': ((0.25, 0.42, -0.02),) * 2, 'skeptic': ((0.27, 0.29, 0.0), (0.46, 0.43, 0.07))}[kind]
        for i, s in enumerate((1, -1)):
            zi, zo, arch = S[i]
            pts = []
            for k in range(6):
                t = k / 5; x = s * R * (0.13 + 0.33 * t); z = R * (zi + (zo - zi) * t + arch * math.sin(t * math.pi))
                pts.append(head_pt(R, x, z, R * 0.025))
            self._f(curve_tube(f'{self.name}_brow', pts, R * 0.042, bm, self.coll, taper=[0.9, 1.05, 1.1, 1.05, 0.9, 0.7]))

    def _eyes(self, kind, look):
        R = self.d['R']; kid = self.cfg['build'] == 'kid'
        ex, ez = R * 0.31, R * 0.05
        if kind == 'closed':
            for s in (1, -1):
                pts = [head_pt(R, s * ex + R * 0.1 * math.cos(a), ez - R * 0.035 * math.sin(a), R * 0.012) for a in [i * math.pi / 8 for i in range(9)]]
                self._f(curve_tube(f'{self.name}_lid', pts, R * 0.02, self.ink, self.coll))
            return
        w, h = {'open': (0.085, 0.12), 'half': (0.085, 0.06), 'wide': (0.1, 0.15), 'puppy': (0.13, 0.16)}[kind]
        if kid and kind == 'open': w, h = 0.1, 0.13
        for s in (1, -1):
            p = head_pt(R, s * ex + look[0] * R, ez + look[1] * R, -R * 0.01)
            e = sphere(f'{self.name}_eye', 1.0, self.ink, p, (w * R, w * R * 0.45, h * R), coll=self.coll, segs=24, rings=12)
            e.rotation_euler = (0, 0, -s * 0.33); self._f(e)
            hl = sphere(f'{self.name}_hl', R * (0.03 if kind != 'puppy' else 0.045), self.white, head_pt(R, s * ex + R * 0.03 + look[0] * R, ez + h * R * 0.35, R * 0.03), coll=self.coll, segs=10, rings=6, subsurf=0)
            self._f(hl)
            if kind == 'puppy':
                hl2 = sphere(f'{self.name}_hl2', R * 0.02, self.white, head_pt(R, s * ex - R * 0.035, ez - h * R * 0.3, R * 0.03), coll=self.coll, segs=8, rings=6, subsurf=0); self._f(hl2)
            if kind == 'half':  # heavy upper lid line
                pts = [head_pt(R, s * ex + R * 0.12 * (k / 4 - 0.5) * 2, ez + h * R * 0.9, R * 0.015) for k in range(5)]
                self._f(curve_tube(f'{self.name}_lidl', pts, R * 0.018, mat(self.cfg['skin'], 0.5, name=f'{self.name}_lidm'), self.coll))
            if self.cfg.get('lashes'):
                for k in range(2):
                    a = 0.5 + k * 0.45
                    p0 = head_pt(R, s * (ex + w * R * 0.8), ez + h * R * (0.3 + k * 0.3), R * 0.005)
                    p1 = head_pt(R, s * (ex + w * R * 0.8 + R * 0.07), ez + h * R * (0.45 + k * 0.4), R * 0.005)
                    self._f(curve_tube(f'{self.name}_lash', [p0, p1], R * 0.012, self.ink, self.coll))

    def _mouth(self, kind):
        R = self.d['R']; mz = -R * 0.4; w = R * 0.15
        def line(fn, n=9, xs=(-1, 1), rad=0.022):
            pts = [head_pt(R, w * (xs[0] + (xs[1] - xs[0]) * k / (n - 1)), mz + R * fn((xs[0] + (xs[1] - xs[0]) * k / (n - 1))), R * 0.01) for k in range(n)]
            return self._f(curve_tube(f'{self.name}_mouth', pts, R * rad, self.ink, self.coll))
        def fill(shape, color='#3b0d12', depth=0.0, name='mouthhole', z0=0.0):
            # shape: list of (x,z) in head-radius units -> fan mesh on the face
            cen = head_pt(R, 0, mz + z0 * R, R * 0.006 + depth)
            verts = [cen] + [head_pt(R, x * R, mz + (z + z0) * R, R * 0.006 + depth) for x, z in shape]
            faces = [(0, i + 1, (i + 1) % len(shape) + 1) for i in range(len(shape))]
            o = mesh_obj(f'{self.name}_{name}', verts, faces, mat(color, 0.6, name=f'mouth_{color}'), True, 0, self.coll)
            return self._f(o)
        def ellipse(a, b, n=24, flat_top=0.0):
            pts = []
            for i in range(n):
                t = 2 * math.pi * i / n; x, z = a * math.cos(t), b * math.sin(t)
                if flat_top and z > 0: z *= flat_top
                pts.append((x, z))
            return pts
        if kind == 'line': line(lambda x: 0)
        elif kind == 'flatdown': line(lambda x: -0.03 * abs(x))
        elif kind == 'smile': line(lambda x: 0.06 * x * x - 0.04, rad=0.024)
        elif kind == 'frown': line(lambda x: -0.06 * x * x + 0.02)
        elif kind == 'smirk': line(lambda x: 0.05 * max(0, x) ** 2 + 0.015 * x, xs=(-0.8, 1.15))
        elif kind == 'wavy': line(lambda x: 0.03 * math.sin(x * 3 * math.pi), n=21, rad=0.02)
        elif kind == 'pout': line(lambda x: -0.035 * (1 - x * x) + 0.0, xs=(-0.6, 0.6), rad=0.022)
        elif kind == 'snore': fill(ellipse(0.07, 0.06)); 
        elif kind == 'o': fill(ellipse(0.075, 0.1))
        elif kind == 'o_small': fill(ellipse(0.05, 0.06))
        elif kind == 'open': fill(ellipse(0.12, 0.07, flat_top=0.4)); fill(ellipse(0.07, 0.03), '#e96a7a', 0.002, 'tongue', -0.035)
        elif kind == 'open_small': fill(ellipse(0.08, 0.05, flat_top=0.4)); fill(ellipse(0.05, 0.02), '#e96a7a', 0.002, 'tongue', -0.025)
        elif kind == 'scream':
            fill(ellipse(0.17, 0.2)); fill(ellipse(0.1, 0.06), '#e96a7a', 0.003, 'tongue', -0.11)
            fill([(x, 0.0) for x in (0.12, 0.05, -0.05, -0.12)] + [(-0.12, 0.05), (0.12, 0.05)][::-1], '#ffffff', 0.004, 'teeth', 0.13)

    # ---------------------------------------------------------------- pose
    def place(self, loc, rot_z=0.0, rot=None):
        r = self.J['root']; r.location = loc
        r.rotation_euler = rot if rot is not None else (0, 0, math.radians(rot_z)); return self

    def pose(self, p):
        """p keys (degrees): spine=(fwd, side, twist) head=(nod, tilt, turn)
        armL/armR=(fwd, out, twist) elbowL/R=bend legL/R=(fwd, out) kneeL/R=bend
        handL/handR=shape  hips_y (lower pelvis, m)  body=(x,y,z) whole-body tilt."""
        J = self.J; g = lambda k, dflt: p.get(k, dflt)
        J['spine'].rotation_euler = deg(*g('spine', (0, 0, 0)))
        J['head'].rotation_euler = deg(*g('head', (0, 0, 0)))
        for side, s in (('L', 1), ('R', -1)):
            f, o, t = (g('arm' + side, (0, 8, 0)) + (0,))[:3]
            J['sh' + side].rotation_euler = deg(-f, -s * o, s * t)
            J['el' + side].rotation_euler = deg(-g('elbow' + side, 8), 0, 0)
            J['wr' + side].rotation_euler = deg(*g('wrist' + side, (0, 0, 0)))
            lf, lo = (g('leg' + side, (0, 2)) + (0,))[:2]
            J['hip' + side].rotation_euler = deg(-lf, -s * lo, 0)
            J['kn' + side].rotation_euler = deg(g('knee' + side, 2), 0, 0)
            J['an' + side].rotation_euler = deg(lf - g('knee' + side, 2) + g('ankle' + side, 0), 0, 0)
            self.hand(side, g('hand' + side, 'relaxed'))
        J['pelvis'].location.z = self.hipZ + g('hips_y', 0.0)
        J['pelvis'].rotation_euler = deg(*g('body', (0, 0, 0)))
        return self
