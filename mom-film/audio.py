"""Original soundtrack + SFX + VO mix for 'The Second Mom'. Everything is synthesized here.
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

def pizz(m, d=0.25): t = T(d); f = mtof(m); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 14) * np.minimum(1, t / 0.003)
def snapf(): t = T(0.06); return bp(noise(0.06), 1800, 6000) * np.exp(-t * 90) * 1.2
def brush(): t = T(0.18); return bp(noise(0.18), 2000, 9000) * np.exp(-t * 16) * 0.3
def piano(ms, d=0.5):
    t = T(d); return sum((np.sin(2 * np.pi * mtof(m) * t) + 0.25 * np.sin(4 * np.pi * mtof(m) * t)) * np.exp(-t * 4) for m in ms) * np.minimum(1, t / 0.003) * 0.35
def vinyl(d): x = lp(noise(d), 3000) * 0.02; cl = (rs.rand(len(x)) > 0.9995) * rs.randn(len(x)) * 0.6; return x + hp(cl, 1000)
def brass(ms, d=0.22):
    t = T(d); x = sum(osc_saw(mtof(m) * (1 + dt), t) for m in ms for dt in (-0.004, 0.004))
    cut = 900 + 2600 * np.exp(-t * 12); y = lp(x, 2400) * env(len(t), 0.01, 0.06, d)
    return y * 0.3
lines = TL['lines']
END = TOTAL - 0.2
def celesta(m, d=1.2):
    t = T(d); f = mtof(m); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 3.5) + 0.5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 7) + 0.2 * np.sin(2 * np.pi * f * 6.3 * t) * np.exp(-t * 14)) * np.minimum(1, t / 0.002)
def tuba(m, d=0.35): t = T(d); f = mtof(m); return lp(osc_saw(f, t), 500) * env(len(t), 0.015, 0.07, d) * 0.9


tA, tB, tC, tD, tE, tF, tG, tH = (M(n) for n in ('mus_A', 'mus_B', 'mus_C', 'mus_D', 'mus_E', 'mus_F', 'mus_G', 'mus_H'))
def loop(t0, t1, bpm, bars_fn):
    b = 60 / bpm; t = t0; bar = 0
    while t < t1 - 0.05: bars_fn(t, bar, b, t1); t += b * 4; bar += 1
# A + C: sugary "perfect mom" pop (C major, 124bpm): claps, plucks, celesta hook
hookA = [76, 79, 84, 79, 81, 79, 76, None, 74, 77, 81, 77, 79, None, 72, None]
progA = [(36, [64, 67, 72]), (45, [64, 69, 72]), (41, [65, 69, 72]), (43, [62, 67, 71])]
def barA(t, bar, b, t1):
    root, chd = progA[bar % 4]
    for s16 in range(16):
        tt = t + s16 * b / 4
        if tt >= t1 - 0.05: break
        if s16 % 4 == 0: put(music, tt, kick(0.8), 0.42)
        if s16 in (4, 12): put(music, tt, clap(), 0.3)
        if s16 % 2 == 0: put(music, tt, hat(), 0.07, 0.3)
        if s16 % 4 == 2: put(music, tt, bass(root + 12, b / 2, 'saw'), 0.28)
        if s16 % 2 == 0: m = hookA[(s16 // 2 + bar * 8) % 16];
        if s16 % 2 == 0 and m: put(music, tt, celesta(m, 0.8), 0.2, -0.2); put(music, tt, pluck(m - 12, 0.3), 0.12, 0.3)
    put(music, t, pad([root + 24] + chd, min(b * 4 + 0.4, t1 - t + 0.3)), 0.55)
loop(tA, tB, 124, barA); loop(tC, tD, 124, barA)
# B: tired mom, soft lo-fi piano (A minor, 70bpm)
progB = [(45, [60, 64, 69]), (41, [60, 65, 69]), (36, [60, 64, 67]), (43, [59, 62, 67])]
melB = [76, 74, 72, 69, 72, 71, 67, None]
def barB(t, bar, b, t1):
    root, chd = progB[bar % 4]
    put(music, t, piano(chd, min(b * 4, t1 - t + 0.3)), 0.7); put(music, t, bass(root, b * 3.6), 0.3); put(music, t, vinyl(min(b * 4, t1 - t)), 1.0)
    for q in range(4):
        tt = t + q * b
        if tt >= t1 - 0.05: break
        m = melB[(bar * 4 + q) % 8]
        if m: put(music, tt, piano([m], 0.9), 0.32, 0.2)
        put(music, tt + b * 0.5, brush(), 0.4)
loop(tB, tC, 70, barB); loop(tH, TOTAL - 0.2, 70, barB)
# D: memories slipping — detuned music box + low drone (D minor, 84bpm 3/4)
def barD(t, bar, b, t1):
    root = [38, 34, 36, 33][bar % 4]; ch3 = [[62, 65, 69], [62, 65, 70], [60, 64, 67], [61, 64, 69]][bar % 4]
    put(music, t, pad([root + 12, root + 19], min(b * 4 + 0.5, t1 - t + 0.4)), 0.6)
    for q in range(4):
        tt = t + q * b
        if tt >= t1 - 0.05: break
        m = ch3[q % 3] + 12 + (0.35 if q % 2 else 0)
        x = celesta(m, 1.0); x = x * (0.5 + 0.5 * np.sin(np.arange(len(x)) / SR * 2 * np.pi * 5)); put(music, tt, x, 0.18, -0.3 + 0.2 * q)
        if q == 0: put(music, tt, kick(0.5), 0.2)
loop(tD, tE, 84, barD)
# E: the Agency — cold, clean synth pulse (E minor, 112bpm)
def barE(t, bar, b, t1):
    root = [40, 40, 36, 38][bar % 4]
    for s16 in range(16):
        tt = t + s16 * b / 4
        if tt >= t1 - 0.05: break
        put(music, tt, sq(root + 24 + [0, 7, 12, 7][s16 % 4], b / 4 * 0.8, 0.25), 0.12, 0.4 * (1 if s16 % 2 else -1))
        if s16 % 8 == 0: put(music, tt, kick(0.9), 0.4)
        if s16 % 8 == 4: put(music, tt, snare() * 0.5, 0.22)
    put(music, t, pad([root + 12, root + 19, root + 24], min(b * 4 + 0.3, t1 - t + 0.3)), 0.5)
loop(tE, tF, 112, barE)
# F: the family remembers — piano + strings swelling (F major, 76bpm)
progF = [(41, [65, 69, 72]), (36, [64, 67, 72]), (38, [62, 65, 69]), (34, [62, 65, 70])]
melF = [72, 74, 76, 77, 76, 72, 74, None]
def barF(t, bar, b, t1):
    root, chd = progF[bar % 4]
    put(music, t, strings([root + 12] + chd, min(b * 4 + 0.6, t1 - t + 0.4), 1200 + 300 * bar), 0.6 + 0.15 * min(bar, 4)); put(music, t, bass(root, b * 3.8), 0.3)
    for q in range(4):
        tt = t + q * b
        if tt >= t1 - 0.05: break
        put(music, tt, piano([chd[q % 3] + 12], 0.8), 0.22, 0.2)
        m = melF[(bar * 4 + q) % 8]
        if m and bar >= 1: put(music, tt, piano([m + 12], 1.0), 0.28, -0.2)
loop(tF, tG, 76, barF)
# G: fight back — drums + brass + driving bass (D minor -> F, 140bpm)
def barG(t, bar, b, t1):
    root = [38, 38, 41, 36][bar % 4]
    for s16 in range(16):
        tt = t + s16 * b / 4
        if tt >= t1 - 0.05: break
        if s16 % 2 == 0: put(music, tt, bass(root + (12 if s16 % 4 == 2 else 0), b / 2 * 0.8, 'saw'), 0.34)
        if s16 % 4 == 0: put(music, tt, kick(1.0), 0.5)
        if s16 in (4, 12): put(music, tt, snare(), 0.32)
        put(music, tt, hat(), 0.08, 0.3)
        if s16 in (0, 6, 10): put(music, tt, brass([root + 24, root + 28, root + 31], 0.18), 0.45)
    put(music, t, strings([root + 24, root + 31], min(b * 4 + 0.2, t1 - t + 0.2), 2000), 0.35)
loop(tG, tH, 140, barG)
fo = int((TOTAL - 1.8) * SR); music[fo:] *= np.linspace(1, 0, len(music) - fo)[:, None]
# ---------------- SFX ----------------
def creakf(d=0.6, f0=110):
    tt = T(d); return bp(osc_saw(f0 + 50 * np.sin(2 * np.pi * 2.5 * tt) + 30 * rs.randn(len(tt)).cumsum() / SR * 0, tt), 300, 2500) * np.sin(np.pi * tt / d) * 0.5
def latch():
    b = bell(84, 0.15) * 0.15; b[:1440] += hp(noise(0.03), 1500) * np.exp(-T(0.03) * 120) * 0.8; return b
def render_event(e):
    n, t = e['name'], e['t']; d = e.get('dur', 1.0)
    if n.startswith('mus_'): return
    if n == 'rattle':
        for k in range(int(d * 10)): put(sfx, t + k * 0.1 + rs.rand() * 0.04, latch(), 0.25, rs.rand() * 2 - 1)
    elif n == 'door_open': put(sfx, t, latch(), 0.6); put(sfx, t + 0.05, creakf(0.6, 120), 0.45)
    elif n == 'door_close': put(sfx, t, thump(130, 0.3, 0.8), 0.7); put(sfx, t + 0.02, latch(), 0.5)
    elif n == 'record_scratch':
        tt = T(0.35); put(sfx, t, bp(noise(0.35), 600, 4000) * np.sin(np.pi * tt / 0.35) * (1 + np.sin(2 * np.pi * 14 * tt)), 0.5)
    elif n == 'waves':
        tt = T(d); put(sfx, t, lp(noise(d), 1200) * (0.4 + 0.6 * np.sin(np.pi * tt / d)) * 0.6, 0.6); put(sfx, t + 0.4, formant(1900, 'i', 0.25, glide=[1, 0.8]) * 0.3, 0.3, 0.5)
    elif n == 'tick':
        for k in range(4): put(sfx, t + k * 0.5, hp(noise(0.02), 3000) * np.exp(-T(0.02) * 200), 0.4)
    elif n == 'chime':
        for k, m in enumerate((76, 72, 74, 67)): put(sfx, t + k * 0.22, bell(m, 1.6), 0.18)
    elif n == 'shuffle':
        for k in range(int(d * 16)): put(sfx, t + rs.rand() * d, thump(140 + rs.rand() * 120, 0.15, 0.9), 0.3, rs.rand() * 2 - 1)
        put(sfx, t, whoosh(d * 0.6, 200, 2500), 0.6)
    elif n == 'jingle':
        for k in range(14): put(sfx, t + rs.rand() * 0.5, bell(94 + rs.randint(10), 0.25), 0.1, rs.rand() - 0.5)
    elif n == 'sob':
        for k in range(3): put(sfx, t + k * 0.35, formant(330, 'u', 0.25, glide=[1.15, 0.85]), 0.12)
    elif n == 'sting_soft': put(sfx, t, celesta(81, 1.5), 0.2); put(sfx, t, pad([57, 60, 64], 1.2), 1.0)
    elif n == 'rustle': put(sfx, t, bp(noise(0.3), 1500, 6000) * np.sin(np.pi * T(0.3) / 0.3), 0.3)
    elif n == 'twinkle':
        for k in range(5): put(sfx, t + k * 0.06, bell(88 + k * 3, 0.6), 0.08)
    elif n == 'shimmer':
        tt = T(d); put(sfx, t, (np.sin(2 * np.pi * 880 * tt + 6 * np.sin(2 * np.pi * 7 * tt)) * 0.3 + hp(noise(d), 5000)[:len(tt)] * 0.15) * np.sin(np.pi * tt / d), 0.35)
    elif n == 'creak': put(sfx, t, creakf(0.8, 95), 0.4)
    elif n == 'hit_low': put(sfx, t, thump(55, 0.8, 0.8), 0.8); put(sfx, t, pad([45, 48, 51], 1.2), 1.0)
    elif n == 'lock_click': put(sfx, t, latch(), 0.8); put(sfx, t + 0.12, thump(200, 0.12, 0.9), 0.5); put(sfx, t + 0.1, brass([38, 41, 44], 0.6), 0.4)
    elif n == 'steps':
        k = 0
        while k * 0.28 < d: put(sfx, t + k * 0.28, step(150, 1), 0.5); k += 1
    elif n == 'run':
        k = 0
        while k * 0.15 < d: put(sfx, t + k * 0.15, step(170, 1), 0.45); k += 1
    elif n == 'drone':
        tt = T(d); put(sfx, t, lp(osc_saw(55, tt) + osc_saw(55.6, tt), 300) * np.minimum(1, tt / 0.5) * np.clip((d - tt) / 0.5, 0, 1) * 0.4, 0.4)
    elif n == 'whoosh_small': put(sfx, t - 0.1, whoosh(0.3, 400, 3500), 0.5)
    elif n == 'whoosh_rev':
        x = whoosh(0.6, 300, 3000)[::-1]; put(sfx, t, x, 0.4)
    elif n == 'clang': put(sfx, t, bell(79, 0.8), 0.25); put(sfx, t, bell(86, 0.6), 0.12)
    elif n == 'doors_all':
        for k in range(9): put(sfx, t + k * 0.03, latch(), 0.35, -0.8 + k * 0.2); put(sfx, t + k * 0.03, creakf(0.5, 100 + k * 12), 0.15, -0.8 + k * 0.2)
        put(sfx, t, whoosh(0.8, 300, 4000), 0.5); put(sfx, t + 0.1, celesta(84, 1.5), 0.2)
    elif n == 'bang': put(sfx, t, thump(90, 0.5, 1.0), 0.9); put(sfx, t, crash(0.8), 0.3)
    elif n == 'thwack': put(sfx, t, thump(260, 0.15, 1.0), 0.8)
    elif n == 'thud': put(sfx, t, thump(70, 0.6, 1.0), 1.0); put(sfx, t + 0.1, formant(120, 'o', 0.35, glide=[1.2, 0.8]), 0.25)
    elif n == 'slam': put(sfx, t, thump(110, 0.5, 1.0), 1.0); put(sfx, t + 0.03, latch(), 0.6)
    elif n == 'glint': put(sfx, t, bell(100, 1.0), 0.2); put(sfx, t + 0.05, bell(107, 0.8), 0.12)
    elif n == 'sparkle':
        for k in range(8): put(sfx, t + k * 0.04, bell(84 + k * 2, 0.5), 0.07, -0.4 + k * 0.1)
    elif n == 'final_hit': put(sfx, t, celesta(77, 2.0), 0.3); put(sfx, t, crash(1.8, True), 0.25); put(sfx, t, strings([53, 65, 69, 72], 2.2), 1.2)
    elif n == 'pop': put(sfx, t, pop(), 0.6); put(sfx, t, bell(84, 0.4), 0.08)
    elif n == 'giggle':
        for k in range(5): put(sfx, t + k * 0.12, formant(420 + k * 20, 'e', 0.1, glide=[1.1, 0.9]), 0.08)
    elif n == 'wobble':
        tt = T(1.4); put(sfx, t, np.sin(2 * np.pi * (520 + 60 * np.sin(2 * np.pi * 3 * tt)) * tt) * np.sin(np.pi * tt / 1.4) * 0.3, 0.25)
    elif n == 'buzz':
        for k in range(3): tt = T(0.25); put(sfx, t + k * 0.35, np.sign(np.sin(2 * np.pi * 180 * tt)) * 0.3 * np.sin(np.pi * tt / 0.25), 0.25)
    elif n == 'paper': put(sfx, t, bp(noise(0.45), 1800, 7000) * np.sin(np.pi * T(0.45) / 0.45), 0.35)
    elif n == 'clack':
        for k in range(5): put(sfx, t + k * 0.12, thump(320, 0.08, 0.9), 0.35)
    elif n == 'tv_on': put(sfx, t, hp(noise(0.25), 2000) * np.exp(-T(0.25) * 10), 0.3); put(sfx, t, beep(15600, 0.4, False), 0.03)
    elif n == 'heart': put(sfx, t, celesta(84, 1.6), 0.25); put(sfx, t + 0.12, celesta(88, 1.6), 0.2); put(sfx, t + 0.24, celesta(91, 1.8), 0.2)
    elif n == 'engine':
        tt = T(d); put(sfx, t, lp(osc_saw(48 + 10 * np.minimum(1, tt / d), tt) + 0.6 * osc_saw(96 + 20 * tt / d, tt), 600) * np.minimum(1, tt / 0.3) * np.clip((d - tt) / 0.3, 0, 1) * 0.5, 0.5)
    elif n == 'glass':
        for k in range(30): put(sfx, t + rs.rand() * 0.6, bell(96 + rs.randint(14), 0.4), 0.06, rs.rand() * 2 - 1)
        put(sfx, t, hp(noise(0.5), 3000) * np.exp(-T(0.5) * 6), 0.6)
    elif n == 'brake': tt = T(0.8); put(sfx, t, bp(noise(0.8), 2500, 5000) * np.sin(np.pi * tt / 0.8) * 0.6, 0.35)
    elif n == 'march':
        k = 0
        while k * 0.3 < d: put(sfx, t + k * 0.3, step(140, 1), 0.6); put(sfx, t + k * 0.3 + 0.07, step(170, 1), 0.35); k += 1
    elif n == 'laugh':
        for k in range(6): put(sfx, t + k * 0.16, formant(240 - k * 6, 'a', 0.12, glide=[1.15, 0.9]), 0.16)
    elif n == 'click': put(sfx, t, hp(noise(0.02), 2500) * np.exp(-T(0.02) * 200), 0.8); put(sfx, t, thump(400, 0.05, 0.9), 0.3)
    elif n == 'stand': put(sfx, t, thump(160, 0.2, 0.9), 0.35, rs.rand() - 0.5); put(sfx, t + 0.05, step(200, 1), 0.3)
    elif n == 'burst': put(sfx, t, crash(1.6, True), 0.35); put(sfx, t, whoosh(1.0, 300, 5000), 0.6); [put(sfx, t + 0.05 * k, bell(84 + k * 2, 0.9), 0.08, -0.5 + k * 0.1) for k in range(10)]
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
