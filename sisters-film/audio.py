"""Original soundtrack + SFX + VO mix for 'Bedtime Monster'. Everything is synthesized here.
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



tD = M('mus_D')
lines = TL['lines']
def LS(i): return lines[i - 1]['shotStart']
def LE(i): return lines[i - 1]['shotEnd']
# ---- lo-fi lullaby (A minor-ish, 72bpm): soft piano chords, vinyl, brushed kick/hat
BPM = 72; b = 60 / BPM
prog = [(45, [57, 60, 64, 67]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 67])]
mel = [76, None, 74, 72, None, 69, None, 72, 74, None, 72, 69, 67, None, None, None]
def lofi(t0, t1, drums=True, melody=True, g=1.0):
    t = t0; bar = 0
    while t < t1 - 0.1:
        root, ch = prog[bar % 4]
        for k in range(2): put(music, t + k * 2 * b + 0.02, piano(ch, 2 * b + 0.3) * 0.9 * g, 1.0, -0.15)
        put(music, t, bass(root - 12, 4 * b * 0.9) * 0.5 * g, 1.0)
        if drums:
            for k in range(4):
                put(music, t + k * b, kick(0.55 * g) if k in (0, 2) else snare() * 0.25 * g, 0.5)
                put(music, t + k * b + b / 2, hat() * g, 0.35, 0.3)
        if melody and bar % 2 == 1:
            for k, m in enumerate(mel):
                if m: put(music, t + k * b / 4, celesta(m, 0.8) * 0.25 * g, 1.0, 0.25)
        t += 4 * b; bar += 1
# sections: night intro -> mystery (closet/window, no drums) -> silence for screams -> lullaby -> creepy -> resolve
lofi(0, LS(12))
for t in np.arange(LS(12), LS(18), 4 * b): put(music, t, pad([57, 60, 64], 4 * b + 0.4), 1.0); put(music, t + 2 * b, celesta(81, 1.0), 0.15)
lofi(LS(22), LS(33), drums=True, melody=True, g=0.85)
if tD:
    tt = T(LE(33) - tD); put(music, tD, lp(osc_saw(55 + 0.6 * np.sin(2 * np.pi * 0.3 * tt), tt), 300) * 0.25 * np.minimum(1, tt / 1.0), 1.0)
    put(music, tD, strings([45, 48, 51], LE(33) - tD + 0.3, 900), 1.2)
lofi(LS(34), TOTAL, drums=False, melody=False, g=0.7)
vv = vinyl(TOTAL); put(music, 0, vv, 1.5)

def rdwav(p):
    w = wave.open(p); sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    return resample_poly(a, SR, sr)
def knock(): t = T(0.18); return (np.sin(2 * np.pi * 140 * t) * np.exp(-t * 30) + lp(noise(0.18), 900) * np.exp(-t * 40) * 0.8) * 1.0
def creakf(d=0.6, f0=110):
    tt = T(d); return bp(osc_saw(f0 + 40 * np.sin(2 * np.pi * 2.0 * tt), tt), 300, 2500) * np.sin(np.pi * tt / d) * 0.5
def latch():
    x = bell(84, 0.15) * 0.15; x[:1440] += hp(noise(0.03), 1500) * np.exp(-T(0.03) * 120) * 0.8; return x
def scream(f0, d, v='a', gl=(1.0, 1.25, 0.9)):
    t = T(d); x = formant(f0, v, d, 7, 0.04, glide=[gl[0], gl[1]]) + 0.25 * bp(noise(d), 1500, 5000)
    return x * np.minimum(1, t / 0.04) * np.clip((d - t) / 0.25, 0, 1) * 1.3
def meow(d=0.7, f0=520):
    t = T(d); f = f0 * (1 + 0.5 * np.sin(np.pi * t / d)); src = osc_saw(f, t)
    v = np.interp(t, [0, d * 0.3, d], [0, 1, 0])
    x = bp(src, 500, 1200) * (1 - v) + bp(src, 900, 2600) * v
    return x * np.sin(np.pi * t / d) ** 0.6 * 1.2
def yowl(d=1.3): t = T(d); return (meow(d, 640) + 0.5 * bp(noise(d), 2000, 6000) * np.sin(np.pi * t / d)) * 1.2
def snore1(d=1.6):
    t = T(d); inh = lp(noise(d), 400) * (np.sin(2 * np.pi * 38 * t) * 0.5 + 0.7) * np.sin(np.pi * np.minimum(1, t / (d * 0.55))) ** 2 * (t < d * 0.55)
    exh = bp(noise(d), 300, 1200) * 0.35 * np.sin(np.pi * np.clip((t - d * 0.6) / (d * 0.4), 0, 1)) * (t > d * 0.6)
    return (inh * 1.4 + exh)
def render_event(e):
    n, t = e['name'], e['t']; d = e.get('dur', 1.0)
    if n.startswith('mus_'): return
    elif n == 'knock': put(sfx, t, knock(), 0.9)
    elif n == 'beep': put(sfx, t, beep(1800, 0.08), 0.25); put(sfx, t + 0.14, beep(1800, 0.08), 0.25)
    elif n == 'door_open': put(sfx, t, latch(), 0.6); put(sfx, t + 0.05, creakf(0.9, 110), 0.45)
    elif n == 'creak': put(sfx, t, creakf(1.4, 85), 0.55); put(sfx, t, pad([44, 47, 50], 1.6), 1.2)
    elif n == 'closet_open': put(sfx, t, latch(), 0.5); put(sfx, t + 0.05, creakf(0.6, 140), 0.35)
    elif n == 'sting_soft': put(sfx, t, celesta(81, 1.5), 0.2); put(sfx, t, pad([57, 60, 64], 1.2), 1.0)
    elif n == 'sting_low': put(sfx, t, thump(55, 0.8, 0.6), 0.6); put(sfx, t, pad([45, 48, 51], 1.6), 1.4)
    elif n == 'steps':
        k = 0
        while k * 0.42 < d: put(sfx, t + k * 0.42, step(150, 1), 0.35); k += 1
    elif n == 'pat':
        for k in range(4): put(sfx, t + k * 0.11, bp(noise(0.05), 800, 4000) * np.exp(-T(0.05) * 60), 0.35)
    elif n == 'curtain': put(sfx, t, bp(noise(0.5), 1500, 6000) * np.sin(np.pi * T(0.5) / 0.5), 0.35)
    elif n == 'meow': put(sfx, t, meow(0.7), 0.55)
    elif n == 'scream_sis': put(sfx, t, scream(880, 1.0, 'a', (1.0, 1.3, 1.1)), 0.7)
    elif n == 'scream_you': put(sfx, t, scream(330, 1.0, 'a', (0.9, 1.35, 1.0)), 0.8)
    elif n == 'cat_scream': put(sfx, t, yowl(1.2), 0.75)
    elif n == 'grab': put(sfx, t, bp(noise(0.12), 1200, 5000) * np.exp(-T(0.12) * 30), 0.5)
    elif n == 'aww': put(sfx, t, celesta(84, 1.4), 0.18); put(sfx, t + 0.15, celesta(88, 1.4), 0.15)
    elif n == 'snore':
        k = 0
        while k * 1.95 < d - 0.3: put(sfx, t + k * 1.95, snore1(1.8), 0.8); k += 1
    elif n == 'click': put(sfx, t, hp(noise(0.02), 2500) * np.exp(-T(0.02) * 200), 0.8); put(sfx, t, thump(400, 0.05, 0.9), 0.3)
    elif n == 'nl_on': put(sfx, t, celesta(88, 1.8), 0.2); put(sfx, t + 0.1, celesta(91, 1.8), 0.15); put(sfx, t, pad([60, 64, 67], 2.0), 1.0)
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
mg = (1 - 0.5 * duck)[:, None]
music *= 0.30 / (np.max(np.abs(music)) + 1e-9)
sfx *= 0.75 / (np.max(np.abs(sfx)) + 1e-9)
mix = music * mg + sfx + np.stack([vo, vo], 1)
n_end = int(TOTAL * SR); mix = mix[:n_end]
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
mix = mix / np.max(np.abs(mix)) * 0.93
out = (mix * 32767).astype(np.int16)
w = wave.open(OUT, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('wrote', OUT, len(out) / SR, 's')
