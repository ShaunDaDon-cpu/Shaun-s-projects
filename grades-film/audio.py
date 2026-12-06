"""Original soundtrack + SFX + VO mix for 'Grades = Health'. Everything is synthesized here.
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
def L(i): return lines[i - 1]
alarm_t = next(e['t'] for e in EV if e['name'] == 'alarm')
bonk_t = next(e['t'] for e in EV if e['name'] == 'bonk')
chips_t = L(20)['shotStart']
sniff_t = L(21)['words'][5][1] - 0.35
end_t = L(22)['voStart']

# Part A: playful pizzicato bop (C major), from bonk to alarm
bpm = 112; beat = 60 / bpm
prog = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62])]  # C Am F G
mel_r = np.random.RandomState(3)
motif = [0, 2, 4, 2, 5, 4, 2, 1]
t = bonk_t; bar = 0
scale = [60, 62, 64, 67, 69, 72, 74, 76]
while t < alarm_t - 0.05:
    root, ch = prog[bar % 4]
    full = t > L(3)['shotStart'] - 0.3
    for b in range(8):  # eighth notes
        tt = t + b * beat / 2 + (0.03 if b % 2 else 0)
        if tt >= alarm_t - 0.05: break
        # drums
        if full:
            if b in (0, 4): put(music, tt, kick(0.9), 0.55)
            if b in (2, 6): put(music, tt, clap(), 0.35, 0.1)
            put(music, tt, hat(b == 7), 0.25, 0.35 if b % 2 else -0.2)
        # bass
        if b in (0, 3, 4, 7) and full: put(music, tt, bass(root + (12 if b == 3 else 0), beat * 0.45), 0.5)
        # melody (call/response with motif)
        idx = motif[(b + bar * 3) % 8] + (bar % 2)
        if (b % 2 == 0) or mel_r.rand() < 0.35:
            n = scale[idx % len(scale)]
            if n % 12 not in [x % 12 for x in ch] and b % 2 == 0: n = ch[(idx) % 3] + 12
            put(music, tt, pluck(n, 0.3), 0.22 if full else 0.16, -0.25)
        if b == 0: [put(music, tt, marimba(m, 1.0), 0.08, 0.3) for m in ch]
    t += beat * 4; bar += 1

# Part B: tense chase (D minor), alarm -> chips
bpm2 = 134; b2 = 60 / bpm2
prog2 = [(38, [62, 65, 69]), (34, [58, 62, 65]), (43, [55, 58, 62]), (45, [57, 61, 64])]  # Dm Bb Gm A
t = alarm_t + 0.6; bar = 0
put(music, alarm_t, pad([50, 57, 62], 2.5), 1.0)
while t < chips_t - 0.1:
    root, ch = prog2[bar % 4]
    intensity = min(1.0, 0.55 + bar * 0.06)
    for s in range(16):
        tt = t + s * b2 / 4
        if tt >= chips_t - 0.1: break
        put(music, tt, bass(root, b2 / 4 * 0.9, 'saw'), 0.32 * intensity)
        if s % 4 == 0: put(music, tt, kick(1.0), 0.6)
        if s in (4, 12): put(music, tt, snare(), 0.35, 0.05)
        if s % 2 == 0: put(music, tt, hat(), 0.18, 0.3)
        if s in (0, 3, 6, 10, 13): put(music, tt, stab([m + 12 for m in ch], 0.14), 0.55 * intensity, -0.3 if s % 2 else 0.3)
        if s in (0, 8) and bar % 2 == 0: put(music, tt, tom(41 if s == 0 else 38), 0.4)
    put(music, t, pad([root + 24] + ch, b2 * 4 + 0.4), 0.9)
    t += b2 * 4; bar += 1
# riser into chips cut
rd = 1.6; tt = T(rd); put(music, chips_t - rd, hp(noise(rd), 1500) * (tt / rd) ** 2 * 0.25, 1.0)

# Part C: chill bounce, chips -> sniff
bpm3 = 92; b3 = 60 / bpm3
prog3 = [(41, [64, 69, 72, 76]), (40, [62, 67, 71, 74]), (38, [60, 65, 69, 72]), (43, [62, 65, 71, 74])]
t = chips_t; bar = 0
while t < sniff_t:
    root, ch = prog3[bar % 4]
    for b in range(8):
        tt = t + b * b3 / 2 + (0.06 if b % 2 else 0)
        if tt >= sniff_t: break
        if b in (0, 5): put(music, tt, kick(0.7), 0.4)
        if b in (2, 6): put(music, tt, snare(), 0.18)
        put(music, tt, hat(), 0.12, 0.3)
        if b in (0, 3, 6): put(music, tt, bass(root, b3 * 0.4), 0.45)
        if b in (0, 2, 3, 5, 7): put(music, tt, marimba(ch[(b * 3 + bar) % 4] + (12 if b == 7 else 0), 0.5), 0.2, -0.2)
    t += b3 * 4; bar += 1

# ---------------- SFX ----------------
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

def render_event(e):
    n, t = e['name'], e['t']; d = e.get('dur', 1.0)
    if n == 'lowhp_loop':
        k = 0.0
        while k < d: put(sfx, t + k, beep(988, 0.09), 0.25); put(sfx, t + k + 0.14, beep(988, 0.09), 0.22); k += 0.45
        put(sfx, t, np.sin(2 * np.pi * 55 * T(0.18)) * np.exp(-T(0.18) * 14), 0.6)  # heartbeat thump
        put(sfx, t + 0.5, np.sin(2 * np.pi * 55 * T(0.18)) * np.exp(-T(0.18) * 14), 0.5)
    elif n == 'whoosh_small': put(sfx, t, whoosh(0.5, 600, 4000), 0.5, -0.4)
    elif n == 'whoosh_big': put(sfx, t, whoosh(0.7, 200, 2500), 0.9)
    elif n == 'bonk':
        tt = T(0.35); f = 900 * np.exp(-tt * 6) + 250
        put(sfx, t, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 0.8 + hp(noise(0.35), 3000) * np.exp(-tt * 80) * 0.4, 1.0)
    elif n == 'flatline_blip': put(sfx, t, beep(1000, 0.35, sq=False) * 0.4, 0.5)
    elif n == 'dizzy_tweet':
        for k in range(4): tt = T(0.12); put(sfx, t + k * 0.16, np.sin(2 * np.pi * np.cumsum(2400 + 900 * np.sin(np.pi * tt / 0.12)) / SR) * np.sin(np.pi * tt / 0.12), 0.18, 0.5 - k * 0.3)
    elif n in ('stamp', 'stamp_big'):
        g = 1.4 if n == 'stamp_big' else 1.0
        put(sfx, t, thump(160 if g == 1 else 110, 0.3, 0.8) * g, 0.8); put(sfx, t, bp(noise(0.05), 800, 5000) * np.exp(-T(0.05) * 50) * 0.5, 0.8)
    elif n == 'car_rush':
        tt = T(d); f = 90 + 60 * (tt / d)
        x = lp(osc_saw(f, tt) + 0.5 * osc_saw(f * 2.01, tt), 900) * (tt / d) ** 1.5 * 0.5 + hp(noise(d), 800) * (tt / d) ** 3 * 0.3
        put(sfx, t, x, 0.8, -0.5)
        put(sfx, t + d - 0.45, bp(noise(0.45), 2500, 5000) * np.sin(np.pi * T(0.45) / 0.45) * 0.4, 0.8)  # screech
    elif n == 'crash': put(sfx, t, crash(1.3), 0.9)
    elif n == 'crash_big': put(sfx, t, crash(1.8, True), 1.0)
    elif n == 'crash_far': put(sfx, t, lp(crash(1.0), 2500), 0.45); put(sfx, t + 0.3, marimba(84, 0.6), 0.15)
    elif n in ('thud', 'land', 'faceplant'): put(sfx, t, thump(90, 0.5, 0.7), 1.0 if n != 'thud' else 0.8)
    elif n == 'thud_soft': put(sfx, t, thump(110, 0.3, 0.5), 0.45, rs.rand() - 0.5)
    elif n == 'dustoff':
        for k in range(5): put(sfx, t + k * 0.12, bp(noise(0.06), 1000, 4000) * np.exp(-T(0.06) * 40), 0.35)
    elif n == 'fall_whistle':
        tt = T(d); f = 2200 * (1 - 0.65 * tt / d); put(sfx, t, np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 * np.minimum(1, tt / 0.05), 0.7)
    elif n == 'ding':
        for m, k in ((88, 0), (93, 0.09)): put(sfx, t + k, marimba(m, 0.8), 0.35)
    elif n == 'bus_horn':
        tt = T(0.55); x = lp(osc_saw(233, tt) + osc_saw(294, tt), 2500) * env(len(tt), 0.02, 0.05, 0.55) * 0.35
        put(sfx, t, x, 0.8, 0.4); put(sfx, t + 0.62, x, 0.8, 0.4)
    elif n == 'engine':
        tt = T(d); put(sfx, t, lp(osc_saw(70 + 30 * tt / d, tt), 500) * (tt / d) * 0.6, 0.6, 0.5)
    elif n == 'sparkle':
        for k, m in enumerate((96, 100, 103, 108)): put(sfx, t + k * 0.07, marimba(m, 0.4), 0.12, 0.5 - k * 0.3)
    elif n == 'footsteps':
        k = 0; r = e.get('rate', 2.4)
        while k < d: put(sfx, t + k, step(170), 0.35, 0.2 if int(k * r) % 2 else -0.2); k += 1 / r
    elif n == 'toe_thunk': put(sfx, t, thump(220, 0.25, 0.9), 1.0); put(sfx, t + 0.02, marimba(55, 0.3), 0.5)
    elif n == 'hp_drain':
        for k in range(5): put(sfx, t + k * 0.07, beep(880 - k * 110, 0.06), 0.25)
    elif n == 'bubble_steps':
        k = 0; r = e.get('rate', 2.8)
        while k < d:
            put(sfx, t + k, squeak(), 0.5, 0.25 if int(k * r) % 2 else -0.25)
            for j in range(3): put(sfx, t + k + 0.02 + j * 0.03 + rs.rand() * 0.02, pop(), 0.35)
            k += 1 / r
    elif n == 'giggle':
        for k in range(5): put(sfx, t + k * 0.13, formant(330 + 20 * (k % 2), 'e', 0.09, 7, 0.02) * np.sin(np.pi * T(0.09) / 0.09), 0.09, 0.6)
        for k in range(4): put(sfx, t + 0.4 + k * 0.15, formant(260, 'a', 0.1, 7, 0.02) * np.sin(np.pi * T(0.1) / 0.1), 0.07, -0.6)
    elif n == 'tyler_sting':
        for m in (62, 66, 69, 74): put(sfx, t, stab([m, m + 12], 0.9) * 0.6, 0.6)
        put(sfx, t, kick(1.0), 0.6); put(sfx, t + 0.05, hp(noise(1.2), 6000) * np.exp(-T(1.2) * 3) * 0.2, 1.0)
    elif n == 'card_slide': put(sfx, t, bp(noise(0.14), 1500 * e.get('pitch', 1), 6000) * np.sin(np.pi * T(0.14) / 0.14) * 0.5, 0.45, rs.rand() - 0.5); put(sfx, t + 0.12, marimba(84 + int((e.get('pitch', 1) - 1) * 40), 0.3), 0.1)
    elif n == 'flick':
        put(sfx, t, hp(noise(0.02), 3000) * 1.5 + np.sin(2 * np.pi * 1800 * T(0.02)) * 0.6, 1.0)
        put(sfx, t + 0.01, thump(140, 0.4, 0.5), 0.9)
    elif n == 'monitor':
        k = 0
        while k < d: put(sfx, t + k, np.sin(2 * np.pi * 1000 * T(0.11)) * env(int(0.11 * SR), 0.003, 0.02, 0.11), 0.22); k += 0.8
    elif n == 'alarm':
        tt = T(d); f = np.where((tt * 2.2) % 1 < 0.5, 760, 960)
        x = lp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 3500) * 0.35
        bell = np.sin(2 * np.pi * 2350 * tt) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 18 * tt))) * 0.15
        fade = np.minimum(1, tt / 0.05) * np.clip(1 - (tt - 2.0) / (d - 2.0), 0.12, 1)
        put(sfx, t, (x + bell) * fade, 0.45)
    elif n == 'buzz_hum':
        tt = T(d); put(sfx, t, (np.sin(2 * np.pi * 60 * tt) + 0.5 * np.sign(np.sin(2 * np.pi * 120 * tt)) * 0.3) * 0.25 * np.minimum(1, tt / 0.3), 0.5)
    elif n == 'groan_low': put(sfx, t, groan(1.3, 85 + rs.rand() * 20, 'o'), 0.55, rs.rand() - 0.5)
    elif n == 'groan_swell': put(sfx, t, groan(1.4, 100, 'a') + groan(1.4, 82, 'o') + groan(1.4, 120, 'u'), 0.45)
    elif n == 'groan_horde':
        for k in range(9): put(sfx, t + rs.rand() * d * 0.7, groan(0.9 + rs.rand() * 0.8, 75 + rs.rand() * 60, 'aou'[k % 3]), 0.22, rs.rand() * 1.6 - 0.8)
    elif n == 'hit_low': put(sfx, t, thump(55, 1.6, 0.3) * 1.3 + lp(noise(1.6), 200) * np.exp(-T(1.6) * 2) * 0.5, 0.9)
    elif n == 'hit_glow':
        put(sfx, t, thump(60, 1.0, 0.4), 0.8)
        tt = T(0.8); put(sfx, t, np.sin(2 * np.pi * np.cumsum(300 + 900 * tt) / SR) * np.exp(-tt * 4) * 0.3, 0.6)
    elif n == 'run_steps':
        k = 0
        while k < d: put(sfx, t + k, step(200, 0.8), 0.3, rs.rand() - 0.5); k += 0.11 + rs.rand() * 0.05
    elif n == 'stomp': put(sfx, t, thump(80, 0.4, 0.6), 0.9)
    elif n == 'knuckles':
        for k in range(4): put(sfx, t + k * 0.09, hp(noise(0.02), 2500) * np.exp(-T(0.02) * 150) * 1.2, 0.8)
    elif n == 'shuffle':
        k = 0
        while k < d: put(sfx, t + k, lp(noise(0.25), 1500) * np.sin(np.pi * T(0.25) / 0.25) * 0.4, 0.35, rs.rand() - 0.5); k += 0.38
    elif n == 'sniff3':
        for k in range(3): put(sfx, t + k * 0.2, sniff1(), 0.55)
    elif n == 'lid_clank':
        tt = T(0.6); put(sfx, t, sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * 9) for f in (523, 812, 1307)) * 0.3, 0.7)
    elif n == 'crunch': put(sfx, t, crunch1(), 0.9)
    elif n == 'scream_far': put(sfx, t, lp(formant(520, 'a', 0.8, 6, 0.03, glide=[1.0, 1.25]), 3000) * np.sin(np.pi * T(0.8) / 0.8), 0.08, 0.7)
    elif n == 'sad_trombone':
        notes = [(58, 0.0, 0.32), (57, 0.38, 0.32), (56, 0.76, 0.32), (55, 1.14, 1.2)]
        for m, o, dd in notes:
            tt = T(dd); vib = 1 + (0.012 * np.sin(2 * np.pi * 6 * tt) * np.minimum(1, tt / 0.3) if dd > 1 else 0)
            x = lp(osc_saw(mtof(m) * vib, tt), 1600) * env(len(tt), 0.03, 0.08, dd)
            put(sfx, t + o, x, 0.5)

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
# silence music after sniff (comedic beat) is already structural; end fade
n_end = int(TOTAL * SR); mix = mix[:n_end]
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
mix = mix / np.max(np.abs(mix)) * 0.93
out = (mix * 32767).astype(np.int16)
w = wave.open(OUT, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('wrote', OUT, len(out) / SR, 's')
