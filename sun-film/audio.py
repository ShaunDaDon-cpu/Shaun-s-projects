"""Original soundtrack + SFX + VO mix for 'They Own the Sun'. Everything is synthesized here.
usage: python3 audio.py events.json out.wav"""
import json, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
rs = np.random.RandomState(7)
TL = json.load(open('timeline.json'))
EV = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
VODIR = sys.argv[3] if len(sys.argv) > 3 else 'audio/vo'
TOTAL = max(l['shotEnd'] for l in TL['lines']) + 0.35
N = int(TOTAL * SR) + SR
music = np.zeros((N, 2)); sfx = np.zeros((N, 2)); vo = np.zeros(N)

def T(d): return np.arange(int(d * SR)) / SR
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def env(n, a=0.005, r=0.1, d=None):
    t = np.arange(n) / SR; e = np.minimum(1, t / max(a, 1e-4))
    return e * (np.exp(-t / r) if d is None else np.clip((d - t) / r, 0, 1))
def put(buf, t, x, g=1.0, pan=0.0):
    i = int(t * SR)
    if i < 0: x = x[-i:]; i = 0
    x = x[: max(0, len(buf) - i)]
    if buf.ndim == 2:
        if x.ndim == 1:
            l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan)); buf[i:i + len(x), 0] += x * g * l * 1.414; buf[i:i + len(x), 1] += x * g * r * 1.414
        else: buf[i:i + len(x)] += x * g
    else: buf[i:i + len(x)] += x * g
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def osc_saw(f, t): ph = np.cumsum(np.broadcast_to(f, t.shape) / SR); return 2 * (ph % 1) - 1
def noise(d): return rs.randn(int(d * SR))

# ---------------- instruments ----------------
def pluck(m, d=0.35, bright=1.0):
    t = T(d); f = mtof(m)
    x = np.sin(2 * np.pi * f * t) + 0.45 * bright * np.sin(4 * np.pi * f * t) * np.exp(-t * 18) + 0.2 * bright * np.sin(6 * np.pi * f * t) * np.exp(-t * 30)
    return x * env(len(t), 0.002, 0.12)
def marimba(m, d=0.6):
    t = T(d); f = mtof(m)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 5) + 0.35 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t * 22)) * np.minimum(1, t / 0.002)
def bass(m, d=0.3, kind='sine'):
    t = T(d); f = mtof(m)
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    if kind == 'saw': x = lp(osc_saw(f, t) + 0.5 * osc_saw(f * 1.006, t), 600)
    return x * env(len(t), 0.004, 0.06, d)
def kick(g=1.0):
    t = T(0.35); f = 45 + 110 * np.exp(-t * 28)
    return g * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * 1.2
def snare():
    t = T(0.25); return (bp(noise(0.25), 1500, 7000) * 0.6 * np.exp(-t * 18) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25) * 0.6)
def clap():
    x = bp(noise(0.2), 900, 5000) * np.exp(-T(0.2) * 22)
    for k in (0.008, 0.017): x[int(k * SR):] += bp(noise(0.2 - k), 900, 5000) * np.exp(-T(0.2 - k) * 25) * 0.7
    return x * 0.7
def hat(o=False):
    d = 0.25 if o else 0.05; return hp(noise(d), 7000) * np.exp(-T(d) * (12 if o else 70)) * 0.35
def tom(m):
    t = T(0.6); f = mtof(m) * (1 + 0.5 * np.exp(-t * 20))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) + bp(noise(0.6), 100, 900) * np.exp(-t * 20) * 0.3
def stab(ms, d=0.16):
    t = T(d); x = sum(osc_saw(mtof(m), t) + osc_saw(mtof(m) * 1.004, t) for m in ms)
    return lp(x, 2200) * env(len(t), 0.004, 0.05, d) * 0.25
def pad(ms, d):
    t = T(d); x = sum(osc_saw(mtof(m) * (1 + dt), t) for m in ms for dt in (-0.004, 0, 0.005))
    return lp(x, 900) * np.minimum(1, t / 0.6) * np.clip((d - t) / 0.5, 0, 1) * 0.08

# ---------------- music ----------------
lines = TL['lines']
def whoosh(d=0.4, lo=300, hi=3000):
    x = noise(d); t = T(d); out = np.zeros_like(x)
    for k in range(8):
        a, b = int(k * len(x) / 8), int((k + 1) * len(x) / 8); fc = lo + (hi - lo) * np.sin(np.pi * (k + 0.5) / 8)
        out[a:b] = bp(x, fc * 0.7, min(fc * 1.4, 20000))[a:b]
    return out * np.sin(np.pi * t / d) ** 2 * 0.8
def beep(f, d, sq=True):
    t = T(d); x = np.sign(np.sin(2 * np.pi * f * t)) * 0.4 if sq else np.sin(2 * np.pi * f * t)
    return lp(x, 4000) * env(len(t), 0.003, 0.02, d)
def thump(f0=120, d=0.4, nz=0.4):
    t = T(d); f = f0 * (0.4 + 0.6 * np.exp(-t * 18))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) + lp(noise(d), 800) * np.exp(-t * 25) * nz
def crash(d=1.2, big=False):
    t = T(d); x = hp(noise(d), 300) * np.exp(-t * (3 if big else 5)) * 0.7
    for f in (420, 690, 1130, 1720, 2600):
        x += np.sin(2 * np.pi * f * (1 + rs.rand() * 0.02) * t) * np.exp(-t * (4 + rs.rand() * 4)) * 0.18
    x += thump(70 if big else 100, d, 0.6) * (1.6 if big else 1.1)
    for k in range(6):  # debris
        o = 0.08 + rs.rand() * 0.6; i = int(o * SR); g = bp(noise(0.05), 2000, 8000) * np.exp(-T(0.05) * 60) * 0.4
        x[i:i + len(g)] += g[: len(x) - i]
    return x
def formant(f0, vowel, d, vib=5, vdepth=0.02, glide=None):
    t = T(d); f = f0 * (1 + vdepth * np.sin(2 * np.pi * vib * t))
    if glide is not None: f = f * np.interp(t, [0, d], glide)
    src = osc_saw(f, t)
    F = {'a': [(700, 1100), (1200, 1500), (2500, 2800)], 'o': [(400, 600), (750, 1000), (2300, 2600)], 'u': [(250, 400), (600, 900), (2200, 2500)], 'e': [(450, 650), (1800, 2200), (2500, 2900)], 'i': [(250, 400), (2000, 2600), (2900, 3300)]}[vowel]
    return sum(bp(src, lo, hi) * g for (lo, hi), g in zip(F, (1, 0.6, 0.3)))
def groan(d=1.2, f0=95, v='o'):
    t = T(d); x = formant(f0, v, d, 4.5, 0.05, glide=[1.05, 0.85]) + 0.3 * lp(noise(d), 600)
    return x * np.sin(np.pi * np.minimum(1, t / d)) ** 0.7 * 1.2
def sniff1():
    d = 0.16; t = T(d); return bp(noise(d), 2500, 7500) * np.sin(np.pi * t / d) ** 2 * 1.4
def crunch1():
    d = 0.22; x = np.zeros(int(d * SR))
    for k in range(9):
        i = int(rs.rand() * (d - 0.03) * SR); g = bp(noise(0.03), 1500, 9000) * np.exp(-T(0.03) * 90)
        x[i:i + len(g)] += g * (0.5 + rs.rand())
    return x * 0.9
def step(f=180, g=1):
    return (lp(noise(0.08), 1200) * np.exp(-T(0.08) * 45) + np.sin(2 * np.pi * f * T(0.08)) * np.exp(-T(0.08) * 40) * 0.5) * g
def squeak():
    d = 0.09; t = T(d); f = 1800 + 900 * np.sin(np.pi * t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * 0.35
def pop():
    return hp(noise(0.03), 2000) * np.exp(-T(0.03) * 120) * 0.8

def M(name):
    x = [e['t'] for e in EV if e['name'] == name]; return x[0] if x else None
tA, tB, tStop1, tD, tE, tStop2, tF = M('mus_A'), M('mus_B'), M('mus_stop'), M('mus_D'), M('mus_E'), [e['t'] for e in EV if e['name'] == 'mus_stop'][-1], M('mus_F')
def bell(m, d=1.6):
    t = T(d); f = mtof(m)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 10)) * np.minimum(1, t / 0.002)
def strings(ms, d, cut=1400):
    t = T(d); vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
    x = sum(osc_saw(mtof(m) * vib * (1 + dt), t) for m in ms for dt in (-0.003, 0.0, 0.004))
    return lp(x, cut) * np.minimum(1, t / 0.5) * np.clip((d - t) / 0.6, 0, 1) * 0.07

# A: sad music box (A minor, 76bpm) — 0 .. tB
b = 60 / 76; prog = [(45, [69, 72, 76]), (41, [69, 72, 77]), (36, [67, 72, 76]), (43, [67, 71, 74])]
mel = [76, 74, 72, 74, 76, 79, 76, 74, 72, 71, 72, 74, 72, 69, 71, 72]
t = tA; bar = 0
while t < tB - 0.05:
    root, ch = prog[bar % 4]
    put(music, t, strings([root + 12] + [m - 12 for m in ch], b * 4 + 0.6, 900), 1.0)
    put(music, t, bass(root, b * 3.5), 0.35)
    for s in range(8):
        tt = t + s * b / 2
        if tt >= tB - 0.05: break
        if s % 2 == 0 or bar % 2: put(music, tt, bell(ch[s % 3] + 12, 1.4), 0.07, 0.3 - 0.15 * (s % 3))
        if s % 2 == 0: put(music, tt, bell(mel[(bar * 4 + s // 2) % 16] + 12, 1.8), 0.11, -0.2)
    if bar >= 3: [put(music, t + k * b, hat(), 0.08, 0.3) for k in range(4)]; put(music, t, kick(0.6), 0.25); put(music, t + 2 * b, kick(0.6), 0.25)
    t += b * 4; bar += 1

# B: heist build (D minor, 122bpm, intensifies) — tB .. tStop1
b2 = 60 / 122; prog2 = [(38, [62, 65, 69]), (34, [62, 65, 70]), (36, [60, 64, 67]), (33, [61, 64, 69])]
t = tB; bar = 0
while t < tStop1 - 0.05:
    root, ch = prog2[bar % 4]; inten = min(1.0, 0.5 + bar * 0.07)
    for s in range(16):
        tt = t + s * b2 / 4
        if tt >= tStop1 - 0.05: break
        put(music, tt, bass(root, b2 / 4 * 0.85, 'saw'), 0.3 * inten)
        if s % 4 == 0: put(music, tt, kick(1.0), 0.55)
        if s in (4, 12): put(music, tt, snare(), 0.3 * inten)
        if s % 2 == 0: put(music, tt, hat(), 0.16, 0.3)
        if s in (0, 6, 10): put(music, tt, pluck(ch[s % 3] + 12, 0.25), 0.2, -0.3)
        if bar >= 4 and s in (3, 7, 11, 15): put(music, tt, tom(45 - s // 4), 0.25)
    put(music, t, pad([root + 24] + ch, b2 * 4 + 0.4), 0.8 * inten)
    t += b2 * 4; bar += 1
rd = 2.0; tt = T(rd); put(music, tStop1 - rd, hp(noise(rd), 1200) * (tt / rd) ** 2 * 0.22, 1.0)

# C: reveal drone (tStop1 .. tD)
d = tD - tStop1 + 0.5; put(music, tStop1, strings([45, 52, 57, 64], d, 700), 1.4); put(music, tStop1, strings([76, 81, 88], d, 3000), 0.8)

# D: emotional (F - C - Dm - Bb, 70bpm) tD .. tE
b4 = 60 / 70; prog4 = [(41, [65, 69, 72]), (36, [64, 67, 72]), (38, [62, 65, 69]), (34, [62, 65, 70])]
mel4 = [81, 79, 77, 76, 77, 76, 74, 72, 74, 72, 70, 69, 70, 72, 74, 72]
t = tD; bar = 0
while t < tE - 0.05:
    root, ch = prog4[bar % 4]
    put(music, t, strings([root + 12] + ch, min(b4 * 4 + 0.6, tE - t + 0.3), 1300), 1.2)
    put(music, t, bass(root, b4 * 3.6), 0.4)
    for s in range(4):
        tt = t + s * b4
        if tt >= tE - 0.05: break
        put(music, tt, bell(mel4[(bar * 4 + s) % 16], 2.0), 0.14, -0.15)
        put(music, tt + b4 / 2, bell(ch[(s + 1) % 3] + 12, 1.2), 0.05, 0.3)
    t += b4 * 4; bar += 1

# E: alarm action (C minor, 140bpm) tE .. tStop2
b5 = 60 / 140; prog5 = [(36, [60, 63, 67]), (32, [60, 63, 68]), (34, [62, 65, 70]), (31, [62, 67, 71])]
t = tE; bar = 0
while t < tStop2 - 0.05:
    root, ch = prog5[bar % 4]
    for s in range(16):
        tt = t + s * b5 / 4
        if tt >= tStop2 - 0.05: break
        put(music, tt, bass(root, b5 / 4 * 0.9, 'saw'), 0.33)
        if s % 4 == 0: put(music, tt, kick(1.0), 0.6)
        if s in (4, 12): put(music, tt, snare(), 0.38)
        put(music, tt, hat(), 0.12, 0.3)
        if s in (0, 3, 6, 10, 13): put(music, tt, stab([m + 12 for m in ch], 0.13), 0.5, -0.3 if s % 2 else 0.3)
    put(music, t, pad([root + 24] + ch, b5 * 4 + 0.3), 0.9)
    t += b5 * 4; bar += 1

# F: sunrise anthem (C - G - Am - F, 96bpm) tF .. end
b6 = 60 / 96; prog6 = [(36, [64, 67, 72]), (43, [62, 67, 71]), (45, [64, 69, 72]), (41, [65, 69, 72])]
mel6 = [76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 84, 83, 81, 79, 77, 76]
t = tF; bar = 0; END = TOTAL - 0.2
while t < END:
    root, ch = prog6[bar % 4]; full = bar >= 1
    put(music, t, strings([root + 12] + ch + [ch[0] + 12], min(b6 * 4 + 0.6, END - t + 0.5), 2200), 1.2)
    for s in range(8):
        tt = t + s * b6 / 2
        if tt >= END: break
        if full:
            if s in (0, 4): put(music, tt, kick(0.9), 0.45)
            if s in (2, 6): put(music, tt, clap(), 0.3)
            put(music, tt, hat(s == 7), 0.15, 0.3)
            if s in (0, 3, 4, 7): put(music, tt, bass(root + (12 if s == 3 else 0), b6 * 0.45), 0.45)
        put(music, tt, marimba(ch[s % 3] + 12, 0.5), 0.12, 0.3)
        if s % 2 == 0: put(music, tt, bell(mel6[(bar * 4 + s // 2) % 16], 1.4), 0.16, -0.2)
    t += b6 * 4; bar += 1
fo = int((TOTAL - 1.2) * SR); music[fo:] *= np.linspace(1, 0, len(music) - fo)[:, None]

# ---------------- SFX ----------------
def rainnoise(d, g=1.0):
    x = bp(noise(d), 1500, 9000) * 0.25 + lp(noise(d), 500) * 0.15
    k = np.arange(len(x)); drops = (rs.rand(len(x)) < 0.0012) * rs.rand(len(x)); x += hp(drops, 2000) * 0.6
    tt = T(d); e = np.minimum(1, tt / 0.3) * np.minimum(1, (d - tt) / 0.3); return x * e * g
def render_event(e):
    n, t = e['name'], e['t']; d = e.get('dur', 1.0); g = e.get('g', 1.0)
    if n.startswith('mus_'): return
    if n == 'rain': x = rainnoise(d, g); (x.__imul__(np.linspace(1, 0, len(x))) if e.get('fade') else None); put(sfx, t, x, 0.35, 0.0)
    elif n == 'rain_in': put(sfx, t, lp(rainnoise(d), 1800), 0.3)
    elif n == 'hit_low': put(sfx, t, thump(50, 1.8, 0.3) * 1.3 + lp(noise(1.8), 180) * np.exp(-T(1.8) * 2) * 0.6, 0.9)
    elif n == 'splash_party':
        put(sfx, t + 0.3, bp(noise(0.5), 400, 4000) * np.exp(-T(0.5) * 6) * 0.5, 0.4, -0.6)
        for k in range(4): put(sfx, t + 0.2 + k * 0.17, formant(300 + 30 * k, 'e', 0.1, 7, 0.02) * np.sin(np.pi * T(0.1) / 0.1), 0.06, -0.7)
    elif n == 'lamp_off': put(sfx, t, hp(noise(0.03), 2000) * np.exp(-T(0.03) * 100) * 1.0, 0.45, rs.rand() - 0.5); put(sfx, t, thump(300, 0.08, 0.2) * 0.4, 0.45); put(sfx, t, np.sin(2 * np.pi * 120 * T(0.15)) * np.exp(-T(0.15) * 20) * 0.3, 0.3)
    elif n == 'whoosh_big': put(sfx, t, whoosh(0.8, 200, 2500), 0.8)
    elif n == 'whoosh_small': put(sfx, t, whoosh(0.5, 600, 4000), 0.5)
    elif n == 'birds':
        k = 0.0
        while k < d: tt = T(0.09); f = 3200 + 1400 * np.sin(np.pi * tt / 0.09); put(sfx, t + k, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.09) * 0.2, 0.25, rs.rand() * 1.4 - 0.7); k += 0.12 + rs.rand() * 0.5
    elif n == 'kids_laugh':
        for k in range(6): put(sfx, t + k * 0.12, formant(320 + 40 * (k % 3), 'ae'[k % 2], 0.09, 7, 0.02) * np.sin(np.pi * T(0.09) / 0.09), 0.07, rs.rand() - 0.5)
    elif n in ('thunder', 'thunder_far'):
        dd = 2.5; x = lp(noise(dd), 300 if n == 'thunder' else 150) * np.exp(-T(dd) * 1.3) * (1 + 2 * np.exp(-T(dd) * 12)); put(sfx, t, x, 1.0 if n == 'thunder' else 0.5)
    elif n == 'paper_slide': put(sfx, t, bp(noise(0.25), 1500, 6000) * np.sin(np.pi * T(0.25) / 0.25) * 0.5, 0.45)
    elif n in ('stamp', 'stamp_big'): put(sfx, t, thump(150, 0.3, 0.8), 1.0 if n == 'stamp' else 1.3)
    elif n == 'coins':
        for k in range(3): put(sfx, t + k * 0.07, sum(np.sin(2 * np.pi * f * T(0.25)) for f in (3100 + k * 200, 4700, 6200)) * np.exp(-T(0.25) * 18) * 0.15, 0.5, 0.2)
    elif n == 'music_box': pass
    elif n == 'crayon':
        k = 0
        while k < d: put(sfx, t + k, bp(noise(0.12), 2000, 7000) * np.sin(np.pi * T(0.12) / 0.12) * 0.25, 0.35, 0.1); k += 0.16
    elif n == 'boing': tt = T(0.4); put(sfx, t, np.sin(2 * np.pi * np.cumsum(300 + 200 * np.sin(tt * 40) * np.exp(-tt * 6)) / SR) * np.exp(-tt * 5), 0.35)
    elif n == 'thud_soft': put(sfx, t, thump(110, 0.3, 0.5), 0.45)
    elif n == 'sparkle':
        for k, m in enumerate((96, 100, 103, 108)): put(sfx, t + k * 0.07, marimba(m, 0.4), 0.12, 0.5 - k * 0.3)
    elif n == 'jar_clink': put(sfx, t, sum(np.sin(2 * np.pi * f * T(0.5)) for f in (2200, 3500, 5100)) * np.exp(-T(0.5) * 10) * 0.25, 0.6)
    elif n == 'sting_small':
        for m in (50, 57, 62): put(sfx, t, stab([m, m + 12], 0.6) * 0.6, 0.5)
        put(sfx, t, kick(1.0), 0.5)
    elif n == 'fence_clank': put(sfx, t, sum(np.sin(2 * np.pi * f * T(0.4)) for f in (420, 1130, 1960)) * np.exp(-T(0.4) * 12) * 0.3, 0.6, -0.3)
    elif n == 'snore': tt = T(1.2); put(sfx, t, lp(noise(1.2), 400) * np.sin(np.pi * tt / 1.2) ** 2 * 0.6, 0.35, 0.5)
    elif n == 'vent_bangs':
        k = 0
        while k < d: put(sfx, t + k, sum(np.sin(2 * np.pi * f * T(0.3)) for f in (180, 410, 770)) * np.exp(-T(0.3) * 14) * 0.4, 0.6, rs.rand() - 0.5); put(sfx, t + k, thump(90, 0.2, 0.3) * 0.4, 0.6); k += 0.22
    elif n == 'run_steps':
        k = 0
        while k < d: put(sfx, t + k, step(200, 0.8), 0.35, rs.rand() - 0.5); k += 0.13
    elif n == 'heartbeat':
        k = 0
        while k < d:
            for o in (0, 0.18): put(sfx, t + k + o, np.sin(2 * np.pi * 50 * T(0.18)) * np.exp(-T(0.18) * 14), 0.7)
            k += 0.75
    elif n == 'pant':
        for k in range(4): put(sfx, t + k * 0.42, bp(noise(0.28), 700, 3000) * np.sin(np.pi * T(0.28) / 0.28) * 0.3, 0.3)
    elif n == 'sizzle': put(sfx, t, hp(noise(d), 4000) * (0.5 + 0.5 * np.abs(np.sin(T(d) * 13))) * np.minimum(1, T(d) / 0.3) * np.clip((d - T(d)) / 0.3, 0, 1) * 0.2 * g, 0.5)
    elif n == 'knock_handle': put(sfx, t, sum(np.sin(2 * np.pi * f * T(0.2)) for f in (800, 1900)) * np.exp(-T(0.2) * 25) * 0.3, 0.5)
    elif n == 'door_creak': tt = T(0.5); put(sfx, t, bp(osc_saw(140 + 60 * np.sin(tt * 9), tt) + noise(0.5) * 0.3, 400, 2500) * np.sin(np.pi * tt / 0.5) * 0.3, 0.5)
    elif n == 'flash_boom': put(sfx, t, thump(45, 2.0, 0.4) * 1.4, 0.9); put(sfx, t, hp(noise(2.0), 3000) * np.exp(-T(2.0) * 2) * 0.25, 0.8)
    elif n == 'choir':
        dd = d; tt = T(dd); x = sum(formant(mtof(m), 'a', dd, 5, 0.01) for m in (57, 64, 69, 73, 76)) * np.minimum(1, tt / 0.4) * np.clip((dd - tt) / 0.8, 0, 1)
        put(sfx, t, x, 0.25)
    elif n == 'chain_rattle':
        for k in range(10): put(sfx, t + k * 0.05 + rs.rand() * 0.03, sum(np.sin(2 * np.pi * f * T(0.08)) for f in (2400 + rs.rand() * 800, 4100)) * np.exp(-T(0.08) * 50) * 0.3, 0.4, rs.rand() - 0.5)
    elif n == 'glint':
        for k, m in enumerate((100, 107)): put(sfx, t + k * 0.08, marimba(m, 0.5), 0.15)
    elif n == 'whisper_air': put(sfx, t, bp(noise(1.0), 2000, 7000) * np.sin(np.pi * T(1.0)) * 0.15, 0.4)
    elif n == 'drip': tt = T(0.25); put(sfx, t, np.sin(2 * np.pi * np.cumsum(900 + 1400 * tt / 0.25) / SR) * np.exp(-tt * 25) * 0.5, 0.5)
    elif n == 'alarm':
        tt = T(d); f = np.where((tt * 2.2) % 1 < 0.5, 760, 960)
        x = lp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 3500) * 0.35 * np.minimum(1, tt / 0.05) * np.clip(1 - (tt - 2.0) / (d - 2.0), 0.15, 1)
        put(sfx, t, x, 0.4)
    elif n == 'door_bang': put(sfx, t, thump(80, 0.5, 0.8) * 1.2, 0.9)
    elif n == 'stomp_run':
        k = 0
        while k < d: put(sfx, t + k, thump(100, 0.2, 0.5), 0.5, rs.rand() - 0.5); k += 0.15
    elif n == 'glass_shatter':
        put(sfx, t, hp(noise(0.8), 3000) * np.exp(-T(0.8) * 6) * 0.6, 1.0)
        for k in range(12): put(sfx, t + rs.rand() * 0.5, np.sin(2 * np.pi * (3000 + rs.rand() * 5000) * T(0.12)) * np.exp(-T(0.12) * 35) * 0.25, 0.6, rs.rand() - 0.5)
    elif n == 'chain_break':
        put(sfx, t, thump(60, 1.5, 0.6) * 1.4, 1.0); put(sfx, t, crash(1.2), 0.6)
        for k in range(8): put(sfx, t + 0.05 + rs.rand() * 0.6, sum(np.sin(2 * np.pi * f * T(0.1)) for f in (2000 + rs.rand() * 1500, 3900)) * np.exp(-T(0.1) * 40) * 0.3, 0.5, rs.rand() - 0.5)
    elif n == 'power_down': tt = T(2.0); put(sfx, t, lp(osc_saw(220 * np.exp(-tt * 1.2) + 30, tt), 1200) * np.clip(1 - tt / 2.0, 0, 1) * 0.35, 0.6)
    elif n == 'blackout': put(sfx, t, thump(40, 1.5, 0.2) * 1.3, 1.0); put(sfx, t, hp(noise(0.05), 2000) * 0.6, 0.6)
    elif n == 'sunrise_swell':
        dd = 3.0; tt = T(dd); x = sum(osc_saw(mtof(m) * (1 + dt), tt) for m in (60, 67, 72, 76, 79) for dt in (-0.003, 0.004)); put(sfx, t, lp(x, 2500) * (tt / dd) ** 1.5 * np.clip((dd + 0.5 - tt) / 0.5, 0, 1) * 0.05, 1.0)
        put(sfx, t + dd - 0.2, crash(1.5), 0.25)
    else: print('unknown sfx', n)

for e in EV: render_event(e)
# ---------------- VO ----------------
for i, l in enumerate(lines, 1):
    w = wave.open(f'{VODIR}/{i:02d}.wav'); sr = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    a = resample_poly(a, SR, sr)
    a = hp(a, 80); a = a + 0.25 * bp(a, 2500, 6000)  # presence
    put(vo, l['voStart'], a, 1.0)
vo = vo / (np.max(np.abs(vo)) + 1e-9) * 0.85
# gentle compression on VO
env_vo = lp(np.abs(vo), 15); gain = 1 / np.maximum(1, (np.maximum(env_vo, 0) / 0.25) ** 0.5); vo = vo * gain; vo = vo / np.max(np.abs(vo)) * 0.8

# ---------------- mix ----------------
duck = lp((np.abs(vo) > 0.02).astype(float), 3)
duck = np.clip(duck * 2.5, 0, 1)
mg = (1 - 0.55 * duck)[:, None]
music *= 0.42 / (np.max(np.abs(music)) + 1e-9)
sfx *= 0.75 / (np.max(np.abs(sfx)) + 1e-9)
mix = music * mg + sfx + np.stack([vo, vo], 1)

n_end = int(TOTAL * SR); mix = mix[:n_end]
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
mix = mix / np.max(np.abs(mix)) * 0.93
out = (mix * 32767).astype(np.int16)
w = wave.open(OUT, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('wrote', OUT, len(out) / SR, 's')
