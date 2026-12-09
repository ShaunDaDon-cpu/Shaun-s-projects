"""Original soundtrack + SFX + VO mix for 'The Glitch'. Everything is synthesized here.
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
lines = TL['lines']
tA, tC, tS, tD, tE, tF = M('mus_A'), M('mus_C'), M('mus_stop'), M('mus_D'), M('mus_E'), M('mus_F')
END = TOTAL - 0.2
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

# A: mysterious night (E minor, 84bpm) music box + pad + soft pulses
b = 60 / 84; prog = [(40, [64, 67, 71]), (36, [64, 67, 72]), (38, [62, 66, 69]), (35, [63, 66, 71])]
arp = [0, 1, 2, 1, 0, 2, 1, 2]
t = tA; bar = 0
while t < tC - 0.05:
    root, ch = prog[bar % 4]
    put(music, t, strings([root + 12] + [m - 12 for m in ch], min(b * 4 + 0.6, tC - t + 0.4), 800), 1.0)
    put(music, t, bass(root, b * 3.6), 0.35)
    for s in range(8):
        tt = t + s * b / 2
        if tt >= tC - 0.05: break
        put(music, tt, bell(ch[arp[s]] + 12, 1.2), 0.07, 0.35 - 0.2 * (s % 3))
        if bar >= 2 and s % 4 == 0: put(music, tt, kick(0.5), 0.22)
        if bar >= 2: put(music, tt + b / 4, hat(), 0.05, 0.4)
        if bar % 2 == 1 and s == 5: put(music, tt, sq(ch[2] + 24, 0.09, 0.25), 0.05, -0.5)  # glitchy blip
    t += b * 4; bar += 1

# C: tense pulse (E minor, 112bpm, building) tC .. tS
b2 = 60 / 112; prog2 = [(40, [64, 67, 71]), (40, [64, 67, 72]), (36, [64, 67, 72]), (38, [62, 66, 69])]
t = tC; bar = 0
while t < tS - 0.05:
    root, ch = prog2[bar % 4]; inten = min(1.0, 0.45 + bar * 0.07)
    for s in range(16):
        tt = t + s * b2 / 4
        if tt >= tS - 0.05: break
        if s % 2 == 0: put(music, tt, bass(root, b2 / 2 * 0.8, 'saw'), 0.32 * inten)
        if s % 4 == 0: put(music, tt, kick(1.0), 0.5)
        if s in (4, 12) and bar >= 1: put(music, tt, snare(), 0.28 * inten)
        put(music, tt, hat(), 0.1, 0.3)
        if s in (0, 3, 6, 8, 11, 14): put(music, tt, sq(ch[s % 3] + 12, 0.1, 0.25), 0.09 * inten, -0.3 if s % 2 else 0.3)
    put(music, t, pad([root + 24] + ch, b2 * 4 + 0.4), 0.8 * inten)
    t += b2 * 4; bar += 1
rd = 1.8; tt = T(rd); put(music, tS - rd, hp(noise(rd), 1200) * (tt / rd) ** 2 * 0.25, 1.0)

# D: Block World chiptune anthem (G major, 120bpm) tD .. tE
b3 = 60 / 120; prog3 = [(43, [67, 71, 74]), (38, [66, 69, 74]), (40, [67, 71, 76]), (36, [67, 72, 76])]
mel3 = [79, 81, 83, 86, 83, 81, 79, 78, 76, 78, 79, 81, 79, None, 74, None,
        79, 81, 83, 86, 88, 86, 83, 81, 79, 81, 83, 79, 76, None, None, None]
t = tD; bar = 0
while t < tE - 0.05:
    root, ch = prog3[bar % 4]; full = bar >= 2
    for s in range(8):
        tt = t + s * b3 / 2
        if tt >= tE - 0.05: break
        put(music, tt, tri(root + 12 + (12 if s % 2 else 0), b3 / 2 * 0.9), 0.32)
        put(music, tt, sq(ch[s % 3] + 12, b3 / 2 * 0.7, 0.125), 0.08, 0.35)
        if full:
            if s % 4 == 0: put(music, tt, nz_drum('k'), 0.4)
            if s % 4 == 2: put(music, tt, nz_drum('s'), 0.35)
            put(music, tt, nz_drum('h'), 0.3, 0.2); put(music, tt + b3 / 4, nz_drum('h'), 0.2, 0.2)
        if bar >= 1:
            m = mel3[(bar * 8 + s) % 32 if bar >= 1 else 0]
            if m: put(music, tt, sq(m, b3 / 2 * 0.95, 0.5, 0.06, 0.006), 0.11, -0.2)
    t += b3 * 4; bar += 1

# E: emotional (C - G - Am - F, 72bpm) tE .. tF
b4 = 60 / 72; prog4 = [(36, [64, 67, 72]), (43, [62, 67, 71]), (45, [64, 69, 72]), (41, [65, 69, 72])]
mel4 = [76, 74, 72, 74, 76, 79, 76, 74, 72, 72, 71, 72, 74, 72, 69, 67]
t = tE; bar = 0
while t < tF - 0.05:
    root, ch = prog4[bar % 4]
    put(music, t, strings([root + 12] + ch, min(b4 * 4 + 0.6, tF - t + 0.4), 1300), 1.2)
    put(music, t, bass(root, b4 * 3.6), 0.4)
    for s in range(4):
        tt = t + s * b4
        if tt >= tF - 0.05: break
        put(music, tt, bell(mel4[(bar * 4 + s) % 16], 2.0), 0.13, -0.15)
        for k in range(2): put(music, tt + k * b4 / 2, sq(ch[(s + k) % 3] + 12, 0.12, 0.25), 0.035, 0.35)
    t += b4 * 4; bar += 1

# F: finale (chiptune + strings, C major, 120bpm) tF .. end
b5 = 60 / 120; prog5 = [(36, [64, 67, 72]), (43, [62, 67, 71]), (45, [64, 69, 72]), (41, [65, 69, 72])]
mel5 = [76, 79, 84, 83, 81, 79, 76, 79, 81, 79, 77, 76, 74, 76, 72, None]
t = tF; bar = 0
while t < END:
    root, ch = prog5[bar % 4]
    put(music, t, strings([root + 12] + ch + [ch[0] + 12], min(b5 * 4 + 0.6, END - t + 0.5), 2400), 1.3)
    for s in range(8):
        tt = t + s * b5 / 2
        if tt >= END: break
        put(music, tt, tri(root + 12 + (12 if s % 2 else 0), b5 / 2 * 0.9), 0.3)
        if s % 4 == 0: put(music, tt, kick(0.9), 0.45)
        if s % 4 == 2: put(music, tt, clap(), 0.3)
        put(music, tt, hat(s == 7), 0.13, 0.3)
        m = mel5[(bar * 8 + s) % 16]
        if m: put(music, tt, sq(m, b5 / 2 * 0.95, 0.5, 0.06, 0.006), 0.1, -0.2); put(music, tt, bell(m, 1.0), 0.06, 0.2)
    t += b5 * 4; bar += 1
fo = int((TOTAL - 1.6) * SR); music[fo:] *= np.linspace(1, 0, len(music) - fo)[:, None]

# ---------------- SFX ----------------
def blip_seq(t, ms, step=0.05, g=0.2, pan=0.0, duty=0.5):
    for k, m in enumerate(ms): put(sfx, t + k * step, sq(m, step * 1.2, duty), g, pan)
def bitcrush(x, steps=8, hold=6):
    x = np.round(x * steps) / steps; return np.repeat(x[::hold], hold)[:len(x)]
def meowv(f0=520, d=0.45):
    tt = T(d); f = f0 * (1 + 0.5 * np.sin(np.pi * tt / d)) ; src = osc_saw(f, tt)
    x = bp(src, 600, 3500) + 0.6 * bp(src, 1500, 2600); return x * np.sin(np.pi * tt / d) ** 0.8 * 0.6
def kidsv(d):
    x = np.zeros(int(d * SR))
    for k in range(10):
        o = rs.rand() * (d - 0.6); dd = 0.3 + rs.rand() * 0.4
        y = formant(330 + rs.rand() * 150, 'ae'[k % 2], dd, 6, 0.04, glide=[1.0, 1.15]) * np.sin(np.pi * T(dd) / dd)
        i = int(o * SR); x[i:i + len(y)] += y[: len(x) - i] * 0.4
    return x
MEOW_N = [0]; CAT = []
def render_event(e):
    n, t = e['name'], e['t']; d = e.get('dur', 1.0); g = e.get('g', 1.0)
    if n.startswith('mus_'): return
    if n == 'crickets':
        k = 0.0
        while k < d:
            tt = T(0.05); x = np.sin(2 * np.pi * 4300 * tt) * (np.sin(2 * np.pi * 60 * tt) > 0) * np.sin(np.pi * tt / 0.05)
            put(sfx, t + k, x, 0.06, rs.rand() * 1.4 - 0.7); k += 0.12 + rs.rand() * 0.25
    elif n == 'whoosh_big': put(sfx, t, whoosh(0.8, 200, 2500), 0.8)
    elif n == 'whoosh_small': put(sfx, t, whoosh(0.5, 600, 4000), 0.5)
    elif n == 'reveal_whoosh': put(sfx, t, whoosh(1.4, 150, 3000), 0.9); blip_seq(t + 0.6, [72, 76, 79, 84, 88], 0.07, 0.12)
    elif n == 'run_steps':
        k = 0
        while k < d: put(sfx, t + k, step(200, 0.8), 0.3, rs.rand() - 0.5); k += 0.11 + rs.rand() * 0.06
    elif n == 'steps_soft':
        k = 0
        while k < d: put(sfx, t + k, step(160, 0.5), 0.25, 0.2); k += 0.32
    elif n == 'door_slam': put(sfx, t, thump(90, 0.4, 0.6) * 1.0, 0.6 * g, rs.rand() - 0.5)
    elif n == 'clock_flip':
        put(sfx, t, hp(noise(0.03), 1500) * np.exp(-T(0.03) * 120), 0.5); put(sfx, t + 0.05, hp(noise(0.03), 1500) * np.exp(-T(0.03) * 120), 0.4)
        put(sfx, t, sq(84, 0.08), 0.08)
    elif n == 'clock_tick':
        for k in range(3): put(sfx, t + k * 0.5, hp(noise(0.02), 2500) * np.exp(-T(0.02) * 150), 0.4)
    elif n == 'hit_low': put(sfx, t, thump(50, 1.8, 0.3) * 1.3 + lp(noise(1.8), 180) * np.exp(-T(1.8) * 2) * 0.6, 0.9)
    elif n == 'glitch_hum':
        tt = T(d); x = lp(osc_saw(55 + 3 * np.sin(tt * 7), tt) + 0.5 * osc_saw(110.5, tt), 900) * np.minimum(1, tt / 0.2) * np.clip((d - tt) / 0.3, 0, 1)
        x = bitcrush(x * (0.6 + 0.4 * (np.sin(tt * 23) > 0)), 6, 4); put(sfx, t, x, 0.18 * g)
    elif n == 'glitch_zap':
        tt = T(0.35); x = np.sign(np.sin(2 * np.pi * np.cumsum(2400 * np.exp(-tt * 9) + 200) / SR)) * np.exp(-tt * 8) * 0.3
        put(sfx, t, bitcrush(x, 4, 20), 0.5, rs.rand() - 0.5)
    elif n == 'lamp_buzz':
        tt = T(d); x = (np.sin(2 * np.pi * 120 * tt) + 0.5 * np.sign(np.sin(2 * np.pi * 240 * tt))) * (0.6 + 0.4 * (np.sin(tt * 37) > -0.6)) * 0.1
        put(sfx, t, lp(x, 2000) * np.clip((d - tt) / 0.2, 0, 1), 0.3)
    elif n == 'block_ripple':
        k = 0.0
        while k < d: put(sfx, t + k, sq(60 + rs.randint(0, 24), 0.05, 0.25) * 0.8 + hp(noise(0.05), 1000) * np.exp(-T(0.05) * 60) * 0.2, 0.16, rs.rand() * 1.6 - 0.8); k += 0.04 + rs.rand() * 0.05
    elif n == 'block_pop': blip_seq(t, [72, 79, 84], 0.04, 0.2); put(sfx, t, thump(220, 0.15, 0.3), 0.3)
    elif n == 'block_pop_big': blip_seq(t, [60, 67, 72, 79, 84], 0.04, 0.22); put(sfx, t, thump(90, 0.5, 0.5), 0.7)
    elif n == 'pop_small': put(sfx, t, sq(84 + rs.randint(0, 5), 0.05, 0.25), 0.15, rs.rand() - 0.5); put(sfx, t, pop(), 0.3)
    elif n == 'meow':
        cf = f'{VODIR}/cat1.wav'
        if os.path.exists(cf): w = wave.open(cf); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768; CAT.append((t - 0.05, resample_poly(a, SR, w.getframerate()) * 0.7))
        else: put(sfx, t, meowv(560), 0.5, 0.3)
    elif n == 'meow_pixel':
        MEOW_N[0] += 1; cf = f'{VODIR}/cat{MEOW_N[0]}.wav'
        if TL['lines'][3].get('cats'): pass  # meows are already inside the line-4 clip
        elif os.path.exists(cf):  # the user's own recorded meows go into the dialogue track
            w = wave.open(cf); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
            CAT.append((t - 0.05, resample_poly(a, SR, w.getframerate())))
        else: x = meowv(600, 0.5); put(sfx, t, bitcrush(x, 5, 40), 0.5, 0.3)
        blip_seq(t, [76, 83], 0.05, 0.05, 0.3, 0.25)
    elif n == 'blind': pn = rs.rand() - 0.5; put(sfx, t, bp(noise(0.25), 1500, 6000) * np.linspace(1, 0, int(0.25 * SR)) * 0.3, 0.4, pn); put(sfx, t, thump(180, 0.1, 0.3) * 0.3, 0.4, pn)
    elif n == 'boing': tt = T(0.35); put(sfx, t, np.sin(2 * np.pi * np.cumsum(180 + 260 * np.sin(np.pi * tt / 0.35) * np.exp(-tt * 3)) / SR) * np.exp(-tt * 6) * 0.5, 0.35)
    elif n == 'squish': put(sfx, t, bp(noise(0.2), 300, 1500) * np.sin(np.pi * T(0.2) / 0.2) * 0.5, 0.35)
    elif n == 'gasp': tt = T(0.35); put(sfx, t, bp(noise(0.35), 900, 4000) * np.sin(np.pi * tt / 0.35) ** 0.5 * np.exp(-tt * 3) * 0.6, 0.35)
    elif n == 'sting_small':
        for m in (52, 59, 64): put(sfx, t, stab([m, m + 12], 0.6) * 0.6, 0.45)
        put(sfx, t, kick(1.0), 0.45)
    elif n == 'sting_big':
        for m in (40, 47, 52, 55): put(sfx, t, stab([m, m + 12], 1.2) * 0.6, 0.5)
        put(sfx, t, thump(45, 1.6, 0.4) * 1.2, 0.8); put(sfx, t, crash(1.5, True), 0.25)
    elif n == 'wind': tt = T(d); put(sfx, t, bp(noise(d), 300, 1500) * (0.6 + 0.4 * np.sin(tt * 2.3)) * np.sin(np.pi * tt / d) * 0.4, 0.4)
    elif n == 'curtain': put(sfx, t, bp(noise(0.5), 1500, 7000) * np.sin(np.pi * T(0.5) / 0.5) * 0.3, 0.35)
    elif n == 'sparkle':
        for k, m in enumerate((96, 100, 103, 108)): put(sfx, t + k * 0.07, marimba(m, 0.4), 0.12, 0.5 - k * 0.3)
    elif n == 'rift_open':
        tt = T(d); x = lp(osc_saw(80 + 300 * (tt / d) ** 2, tt), 1800) * np.minimum(1, tt / 0.1) * np.clip((d - tt) / 0.3, 0, 1)
        put(sfx, t, bitcrush(x, 8, 3), 0.25); blip_seq(t + d * 0.6, [76, 81, 88], 0.06, 0.1)
    elif n == 'cone_place': put(sfx, t, thump(320, 0.12, 0.4) * 0.6, 0.35, rs.rand() - 0.5)
    elif n == 'chomp':
        put(sfx, t, bitcrush(thump(140, 0.25, 0.8), 4, 30), 0.6); blip_seq(t + 0.05, [60, 55], 0.05, 0.12)
    elif n == 'scream_short': put(sfx, t, formant(420, 'a', 0.6, 8, 0.05, glide=[1.0, 1.3]) * np.sin(np.pi * T(0.6) / 0.6) * 0.6, 0.3, 0.3)
    elif n == 'car_door': put(sfx, t, thump(110, 0.3, 0.5) * 0.9, 0.5, 0.3); put(sfx, t, hp(noise(0.03), 2000) * 0.5, 0.3, 0.3)
    elif n == 'trunk': put(sfx, t, thump(80, 0.4, 0.6), 0.55, -0.3)
    elif n == 'car_drive':
        tt = T(d); f = 50 + 30 * tt / d; x = lp(osc_saw(f, tt) + 0.5 * noise(d), 400) * np.sin(np.pi * tt / d)
        put(sfx, t, x, 0.25)
    elif n == 'birds':
        k = 0.0
        while k < d: tt = T(0.09); f = 3200 + 1400 * np.sin(np.pi * tt / 0.09); put(sfx, t + k, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.09) * 0.2, 0.22, rs.rand() * 1.4 - 0.7); k += 0.12 + rs.rand() * 0.5
    elif n == 'window_open': tt = T(0.45); put(sfx, t, bp(osc_saw(160 + 80 * np.sin(tt * 8), tt) + noise(0.45) * 0.3, 400, 2500) * np.sin(np.pi * tt / 0.45) * 0.3, 0.45)
    elif n == 'step_out': put(sfx, t, step(150, 1.0), 0.5); put(sfx, t + 0.1, sq(64, 0.06), 0.05)
    elif n == 'quiet_air': tt = T(d); put(sfx, t, lp(noise(d), 300) * np.minimum(1, tt / 0.5) * np.clip((d - tt) / 0.5, 0, 1) * 0.6 + np.sin(2 * np.pi * 3100 * tt) * 0.01, 0.4)
    elif n == 'heartbeat':
        for k in range(3):
            for o in (0, 0.18): put(sfx, t + k * 0.75 + o, np.sin(2 * np.pi * 50 * T(0.18)) * np.exp(-T(0.18) * 14), 0.7)
    elif n == 'place_block': pn = rs.rand() - 0.5; put(sfx, t, thump(260, 0.12, 0.6) * 0.8, 0.4, pn); put(sfx, t, bp(noise(0.06), 800, 3000) * np.exp(-T(0.06) * 60) * 0.3, 0.4, pn)
    elif n == 'soft_chime':
        for k, m in enumerate((79, 84, 88)): put(sfx, t + k * 0.12, bell(m, 1.5), 0.12)
    elif n == 'swell':
        tt = T(d); x = sum(osc_saw(mtof(m) * (1 + dt), tt) for m in (48, 55, 60, 64, 67) for dt in (-0.003, 0.004)); put(sfx, t, lp(x, 2500) * (tt / d) ** 1.5 * np.clip((d + 0.3 - tt) / 0.3, 0, 1) * 0.05, 1.0)
    elif n == 'pencil':
        k = 0.0
        while k < d: put(sfx, t + k, bp(noise(0.08), 2500, 8000) * np.sin(np.pi * T(0.08) / 0.08) * 0.3, 0.3); k += 0.09 + rs.rand() * 0.06
    elif n == 'paper_fold': put(sfx, t, bp(noise(0.18), 1200, 6000) * np.exp(-T(0.18) * 15) * 0.6, 0.35, rs.rand() - 0.5)
    elif n == 'paper_fly': put(sfx, t, whoosh(d, 800, 5000), 0.35)
    elif n == 'paper_land': put(sfx, t, bp(noise(0.12), 800, 5000) * np.exp(-T(0.12) * 30) * 0.6, 0.4)
    elif n == 'paper_slide': put(sfx, t, bp(noise(0.4), 1500, 6000) * np.sin(np.pi * T(0.4) / 0.4) * 0.3, 0.3)
    elif n == 'windows_open':
        for k in range(10): tt = T(0.4); put(sfx, t + k * 0.09, bp(osc_saw(150 + 30 * k, tt) + noise(0.4) * 0.3, 400, 2500) * np.sin(np.pi * tt / 0.4) * 0.25, 0.25, rs.rand() * 1.6 - 0.8)
        blip_seq(t + 0.3, [72, 76, 79, 84], 0.08, 0.1)
    elif n == 'kids_cheer': put(sfx, t, kidsv(2.5), 0.5)
    else: print('unknown sfx', n)

for e in EV: render_event(e)
# ---------------- VO ----------------
for i, l in enumerate(lines, 1):
    w = wave.open(f'{VODIR}/{i:02d}.wav'); sr = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    a = resample_poly(a, SR, sr)
    a = hp(a, 80); a = a + 0.25 * bp(a, 2500, 6000)  # presence
    put(vo, l['voStart'], a, 1.0)
for tc, ca in CAT: put(vo, tc, hp(ca, 80) * (np.max(np.abs(vo)) / (np.max(np.abs(ca)) + 1e-9)) * 0.8, 1.0)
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
