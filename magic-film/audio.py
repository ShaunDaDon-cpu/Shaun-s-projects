"""Original soundtrack + SFX + VO mix for 'The Vanishing Bank'. Everything is synthesized here.
usage: python3 audio.py events.json out.wav"""
import json, sys, wave, os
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
def bell(m, d=1.6):
    t = T(d); f = mtof(m)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 10)) * np.minimum(1, t / 0.002)
def strings(ms, d, cut=1400):
    t = T(d); vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
    x = sum(osc_saw(mtof(m) * vib * (1 + dt), t) for m in ms for dt in (-0.003, 0.0, 0.004))
    return lp(x, cut) * np.minimum(1, t / 0.5) * np.clip((d - t) / 0.6, 0, 1) * 0.07
def sq(m, d, duty=0.5, rel=0.03, vib=0.0):
    t = T(d); f = mtof(m) * (1 + vib * np.sin(2 * np.pi * 6 * t) * np.minimum(1, t / 0.2)); ph = np.cumsum(f) / SR % 1
    return np.where(ph < duty, 1.0, -1.0) * 0.3 * env(len(t), 0.002, rel, d)
def tri(m, d):
    t = T(d); ph = np.cumsum(np.full(len(t), mtof(m))) / SR % 1
    return (4 * np.abs(ph - 0.5) - 1) * env(len(t), 0.002, 0.03, d)
def nz_drum(kind):
    if kind == 'k': t = T(0.18); f = 160 * np.exp(-t * 30) + 45; return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 18) * 0.7
    if kind == 's': t = T(0.16); return np.sign(rs.randn(len(t))) * np.exp(-t * 22) * 0.35
    t = T(0.04); return np.sign(rs.randn(len(t))) * np.exp(-t * 90) * 0.15

lines = TL['lines']
tA, tB, tC, tS, tD, tE, tF = (M(n) for n in ('mus_A', 'mus_B', 'mus_C', 'mus_stop', 'mus_D', 'mus_E', 'mus_F'))
END = TOTAL - 0.2
def pizz(m, d=0.25): t = T(d); f = mtof(m); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 14) * np.minimum(1, t / 0.003)
def snapf(): t = T(0.06); return bp(noise(0.06), 1800, 6000) * np.exp(-t * 90) * 1.2
def brush(): t = T(0.18); return bp(noise(0.18), 2000, 9000) * np.exp(-t * 16) * 0.3
def brass(ms, d=0.22):
    t = T(d); x = sum(osc_saw(mtof(m) * (1 + dt), t) for m in ms for dt in (-0.004, 0.004))
    cut = 900 + 2600 * np.exp(-t * 12); y = lp(x, 2400) * env(len(t), 0.01, 0.06, d)
    return y * 0.3
def piano(ms, d=0.5):
    t = T(d); return sum((np.sin(2 * np.pi * mtof(m) * t) + 0.25 * np.sin(4 * np.pi * mtof(m) * t)) * np.exp(-t * 4) for m in ms) * np.minimum(1, t / 0.003) * 0.35
def vinyl(d): x = lp(noise(d), 3000) * 0.02; cl = (rs.rand(len(x)) > 0.9995) * rs.randn(len(x)) * 0.6; return x + hp(cl, 1000)

# A: playful heist (D minor, 104bpm): pizzicato walking bass, snaps, marimba hook
b = 60 / 104; walk = [38, 41, 43, 44, 45, 44, 43, 41]; hook = [62, None, 65, 64, 62, None, 69, None, 67, 65, 64, None, 62, None, 57, None]
t = tA; bar = 0
while t < tB - 0.05:
    for s in range(8):
        tt = t + s * b / 2
        if tt >= tB - 0.05: break
        if s % 2 == 0: put(music, tt, pizz(walk[(bar * 4 + s // 2) % 8], 0.4), 0.5)
        if s in (2, 6): put(music, tt, snapf(), 0.35, 0.3)
        put(music, tt + (b / 2) * 0.1, hat(), 0.06, -0.3)
        m = hook[(bar * 8 + s) % 16]
        if m and bar >= 1: put(music, tt, marimba(m, 0.5), 0.22, -0.2)
    put(music, t, strings([50, 53, 57], min(b * 4 + 0.6, tB - t + 0.4), 900), 0.6)
    t += b * 4; bar += 1

# B: magic-show swing (Bb, 132bpm, swung 8ths) tB .. tC
b2 = 60 / 132; prog2 = [(46, [62, 65, 69]), (43, [62, 65, 70]), (48, [63, 67, 70]), (41, [63, 67, 69])]
t = tB; bar = 0
while t < tC - 0.05:
    root, ch = prog2[bar % 4]
    for q in range(4):
        tt = t + q * b2
        if tt >= tC - 0.05: break
        put(music, tt, pizz(root + [0, 4, 7, 9][q], 0.45), 0.55)
        put(music, tt, brush(), 0.5, 0.25); put(music, tt + b2 * 0.66, brush(), 0.3, 0.25)
        if q in (1, 3): put(music, tt, snare() * 0.3, 0.3); put(music, tt, piano(ch, 0.35), 0.35, -0.2)
        if q % 2 == 0: put(music, tt, kick(0.6), 0.25)
    if bar % 2 == 1: put(music, t + b2 * 2.66, brass([c + 12 for c in ch], 0.25), 0.5, 0.1); put(music, t + b2 * 3.33, brass([c + 12 for c in ch], 0.35), 0.55, 0.1)
    t += b2 * 4; bar += 1

# C: chaos chase (D minor, 156bpm) tC .. tS
b3 = 60 / 156
t = tC; bar = 0
while t < tS - 0.05:
    root = [38, 38, 41, 36][bar % 4]
    for s in range(16):
        tt = t + s * b3 / 4
        if tt >= tS - 0.05: break
        if s % 2 == 0: put(music, tt, bass(root + (12 if s % 4 == 2 else 0), b3 / 2 * 0.8, 'saw'), 0.35)
        if s % 4 == 0: put(music, tt, kick(1.0), 0.5)
        if s in (4, 12): put(music, tt, snare(), 0.32)
        put(music, tt, hat(), 0.09, 0.3)
        if s in (0, 3, 6, 10): put(music, tt, brass([root + 24, root + 27, root + 31], 0.14), 0.45)
    t += b3 * 4; bar += 1
rd = 1.0; tt = T(rd); put(music, tS - rd, hp(noise(rd), 1500) * (tt / rd) ** 2 * 0.2, 1.0)

# D: sepia flashback groove (F minor lofi, 84bpm, muffled) tD .. tE
b4 = 60 / 84; prog4 = [(41, [56, 60, 63]), (37, [56, 60, 65]), (39, [55, 58, 63]), (36, [55, 60, 64])]
tmp = np.zeros((N, 2))
t = tD; bar = 0
while t < tE - 0.05:
    root, ch = prog4[bar % 4]
    put(tmp, t, piano(ch + [ch[0] + 12], b4 * 2), 0.6, -0.1); put(tmp, t + b4 * 2.5, piano(ch, b4 * 1.4), 0.45, 0.1)
    for q in range(4):
        tt = t + q * b4
        if tt >= tE - 0.05: break
        put(tmp, tt, pizz(root if q != 3 else root + 7, 0.5), 0.55)
        if q in (0, 2): put(tmp, tt, kick(0.7), 0.4)
        if q in (1, 3): put(tmp, tt, snare() * 0.5, 0.35)
        put(tmp, tt + b4 * 0.5, hat(), 0.08)
    t += b4 * 4; bar += 1
i0, i1 = int(tD * SR), int(tE * SR + SR)
for c in range(2): tmp[i0:i1, c] = lp(tmp[i0:i1, c], 1800)
put(tmp, tD, vinyl(tE - tD), 1.0)
music += tmp

# E: tense night (D minor, 70bpm heartbeat + low strings) tE .. tF
b5 = 60 / 70
t = tE; bar = 0
while t < tF - 0.05:
    put(music, t, strings([38, 50, 53, 56 if bar % 2 else 57], min(b5 * 4 + 0.6, tF - t + 0.4), 700), 1.3)
    for q in range(4):
        tt = t + q * b5
        if tt >= tF - 0.05: break
        put(music, tt, kick(0.8), 0.45); put(music, tt + 0.18, kick(0.5), 0.3)
        put(music, tt + b5 * 0.5, pizz(74 if q % 2 else 73, 0.25), 0.12, 0.4)
    t += b5 * 4; bar += 1

# F: triumphant finale (D major, 120bpm, brass + strings + drums) tF .. end
b6 = 60 / 120; prog6 = [(38, [62, 66, 69]), (43, [62, 67, 71]), (45, [64, 69, 73]), (38, [62, 66, 69])]
mel6 = [74, None, 78, 81, 79, 78, 76, None, 74, 76, 78, 76, 73, None, 69, None]
t = tF; bar = 0
while t < END:
    root, ch = prog6[bar % 4]
    put(music, t, strings([root + 12] + ch + [ch[0] + 12], min(b6 * 4 + 0.6, END - t + 0.5), 2600), 1.3)
    for s in range(8):
        tt = t + s * b6 / 2
        if tt >= END: break
        if s % 2 == 0: put(music, tt, pizz(root + (0 if s % 4 == 0 else 7), 0.4), 0.5)
        if s % 4 == 0: put(music, tt, kick(1.0), 0.5)
        if s % 4 == 2: put(music, tt, clap(), 0.32)
        put(music, tt, hat(s == 7), 0.12, 0.3)
        m = mel6[(bar * 8 + s) % 16]
        if m and bar >= 1: put(music, tt, brass([m, m - 12], b6 / 2 * 0.95), 0.55, -0.1); put(music, tt, bell(m + 12, 1.0), 0.05, 0.25)
    if bar == 0: put(music, t, crash(1.6, True), 0.25)
    t += b6 * 4; bar += 1
fo = int((TOTAL - 1.6) * SR); music[fo:] *= np.linspace(1, 0, len(music) - fo)[:, None]

# ---------------- SFX ----------------
def crowdv(d, k=1.0, cheer=False):
    x = np.zeros(int(d * SR))
    for v in range(14):
        f0 = 120 + rs.rand() * 180; vw = 'aoeui'[rs.randint(5)]; o = rs.rand() * 0.3; dd = d - o
        if dd <= 0.1: continue
        g = formant(f0, vw, dd, 3 + rs.rand() * 3, 0.06 if cheer else 0.02, glide=[1, 1.2] if cheer else None) * (0.5 + rs.rand() * 0.5)
        g *= np.sin(np.pi * np.minimum(1, T(dd) / dd)) ** 0.5; i = int(o * SR); x[i:i + len(g)] += g[: len(x) - i]
    x += bp(noise(d), 300, 3000) * 0.4
    return x / (np.max(np.abs(x)) + 1e-9) * k
def rain_bills(d):
    x = np.zeros(int(d * SR))
    for k in range(int(d * 40)):
        i = int(rs.rand() * (d - 0.05) * SR); g = bp(noise(0.05), 2500, 8000) * np.sin(np.pi * T(0.05) / 0.05) * (0.3 + rs.rand() * 0.4); x[i:i + len(g)] += g
    return x
def siren(d):
    t = T(d); f = 700 + 250 * np.sign(np.sin(2 * np.pi * 1.4 * t)); x = osc_saw(f, t) * 0.3 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4
    return lp(x, 3500) * np.minimum(1, t / 0.3) * np.clip((d - t) / 0.4, 0, 1)
def render_event(e):
    n, t = e['name'], e['t']; d = e.get('dur', 1.0)
    if n.startswith('mus_'): return
    if n == 'stamp': put(sfx, t, thump(140, 0.4, 0.7), 0.9)
    elif n == 'whoosh_small': put(sfx, t - 0.12, whoosh(0.3, 400, 3500), 0.5)
    elif n == 'knock':
        for k in range(3): put(sfx, t + k * 0.16, thump(220, 0.12, 0.9), 0.6)
    elif n == 'sting_small': put(sfx, t, brass([62, 65, 68], 0.45), 0.6); put(sfx, t, thump(80, 0.4), 0.4)
    elif n == 'coins':
        for k in range(int(d * 18)): put(sfx, t + rs.rand() * d, bell(96 + rs.randint(8), 0.2), 0.12, rs.rand() - 0.5)
        put(sfx, t, rain_bills(d), 0.5)
    elif n == 'heist_hit': put(sfx, t, brass([50, 53, 57, 62], 0.5), 0.7); put(sfx, t, kick(1), 0.7)
    elif n == 'card_fan':
        for k in range(5): put(sfx, t + k * 0.03, bp(noise(0.03), 2000, 7000) * np.exp(-T(0.03) * 60), 0.5, -0.3 + k * 0.15)
    elif n == 'swish': put(sfx, t, whoosh(0.25, 800, 5000), 0.55)
    elif n == 'mind':
        dd = 1.2; tt = T(dd); put(sfx, t, np.sin(2 * np.pi * (300 + 80 * np.sin(2 * np.pi * 3 * tt)) * tt) * np.sin(np.pi * tt / dd) * 0.35 + np.sin(2 * np.pi * 451 * tt) * np.sin(np.pi * tt / dd) * 0.15, 0.6)
    elif n == 'chains_drop':
        for k in range(10): put(sfx, t + k * 0.04 + rs.rand() * 0.03, bell(88 + rs.randint(10), 0.25), 0.15, rs.rand() - 0.5)
        put(sfx, t + 0.4, thump(100, 0.3, 0.8), 0.5)
    elif n == 'crowd_murmur': put(sfx, t, crowdv(d, 1.0), 0.18)
    elif n == 'banner': put(sfx, t, whoosh(0.4, 200, 2000), 0.5); put(sfx, t + 0.3, thump(160, 0.25, 0.5), 0.4)
    elif n == 'crowd_gasp': put(sfx, t, crowdv(0.8, 1.0, True), 0.3)
    elif n == 'sparkle':
        for k in range(8): put(sfx, t + k * 0.04, bell(84 + k * 2, 0.5), 0.07, -0.4 + k * 0.1)
    elif n == 'pop_small': put(sfx, t, pop(), 0.4)
    elif n == 'gulp': put(sfx, t, formant(140, 'u', 0.18, glide=[1.2, 0.7]), 0.4)
    elif n == 'snap': put(sfx, t, snapf(), 1.0); put(sfx, t + 0.02, bell(96, 0.8), 0.1)
    elif n == 'money_rain': put(sfx, t, rain_bills(d), 0.6)
    elif n == 'crowd_cheer': put(sfx, t, crowdv(d, 1.0, True), 0.35)
    elif n == 'whistle':
        tt = T(0.7); put(sfx, t, np.sin(2 * np.pi * (2900 + 60 * np.sign(np.sin(2 * np.pi * 30 * tt))) * tt) * env(len(tt), 0.01, 0.1, 0.7) * 0.5, 0.5)
    elif n == 'smoke_bomb': put(sfx, t, thump(70, 0.5, 1.0), 0.8); put(sfx, t, lp(noise(1.5), 1500) * np.exp(-T(1.5) * 2.5) * 0.6, 0.7)
    elif n == 'rewind':
        tt = T(d); put(sfx, t, bp(noise(d), 1500, 6000) * 0.3 + osc_saw(400 + 1400 * tt / d, tt) * 0.06, 0.6)
    elif n == 'pencil':
        tt = T(d); put(sfx, t, bp(noise(d), 3000, 9000) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * tt)) * 0.4, 0.5)
    elif n == 'plate': put(sfx, t, bell(91, 0.3), 0.15); put(sfx, t + 0.3, bell(93, 0.25), 0.1)
    elif n == 'glint': put(sfx, t, bell(100, 1.0), 0.2); put(sfx, t + 0.05, bell(107, 0.8), 0.12)
    elif n == 'vault_open':
        dd = 1.6; tt = T(dd); put(sfx, t, lp(osc_saw(48 + 10 * tt, tt), 400) * np.sin(np.pi * tt / dd) * 0.6, 0.6); put(sfx, t, thump(60, 0.6, 1), 0.7); put(sfx, t + 1.2, thump(50, 0.6, 1), 0.6)
    elif n == 'hit_low': put(sfx, t, thump(55, 0.8, 0.8), 0.9); put(sfx, t, brass([38, 41, 44], 0.7), 0.5)
    elif n == 'march':
        k = 0
        while k * 0.4 < d: put(sfx, t + k * 0.4, step(120, 1.0), 0.55); put(sfx, t + k * 0.4 + 0.03, step(140, 0.6), 0.4); k += 1
    elif n == 'door_creak':
        tt = T(0.7); put(sfx, t, bp(osc_saw(90 + 40 * np.sin(2 * np.pi * 2 * tt), tt), 400, 2500) * np.sin(np.pi * tt / 0.7) * 0.5, 0.45)
    elif n == 'step': put(sfx, t, step(180, 1), 0.6)
    elif n == 'slipper': put(sfx, t, bp(noise(0.1), 500, 3000) * np.exp(-T(0.1) * 30), 0.5); put(sfx, t + 0.25, bp(noise(0.1), 500, 3000) * np.exp(-T(0.1) * 30), 0.4)
    elif n == 'lights_on':
        for k in range(10): put(sfx, t + k * d / 10, hp(noise(0.02), 2000) * np.exp(-T(0.02) * 150), 0.5, -0.8 + k * 0.16)
    elif n == 'crowd_steps':
        for k in range(int(d * 14)): put(sfx, t + rs.rand() * d, step(150 + rs.rand() * 80, 0.6), 0.25, rs.rand() - 0.5)
        put(sfx, t, crowdv(d, 1.0), 0.15)
    elif n == 'ding': put(sfx, t, bell(88, 1.2), 0.2)
    elif n == 'notif': put(sfx, t, bell(93, 0.4), 0.25); put(sfx, t + 0.1, bell(98, 0.6), 0.25)
    elif n == 'siren': put(sfx, t, siren(d), 0.28)
    elif n == 'final_hit': put(sfx, t, brass([50, 54, 57, 62], 1.2), 0.6); put(sfx, t, crash(1.8, True), 0.4)
    else: print('unknown sfx', n)
for e in EV: render_event(e)
# ---------------- VO ----------------
for i, l in enumerate(lines, 1):
    w = wave.open(f'{VODIR}/{i:02d}.wav'); sr = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
    a = resample_poly(a, SR, sr)
    a = hp(a, 80); a = a + 0.25 * bp(a, 2500, 6000)
    put(vo, l['voStart'], a, 1.0)
vo = vo / (np.max(np.abs(vo)) + 1e-9) * 0.85
env_vo = lp(np.abs(vo), 15); gain = 1 / np.maximum(1, (np.maximum(env_vo, 0) / 0.25) ** 0.5); vo = vo * gain; vo = vo / np.max(np.abs(vo)) * 0.8
# ---------------- mix ----------------
duck = np.clip(lp((np.abs(vo) > 0.02).astype(float), 3) * 2.5, 0, 1)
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
