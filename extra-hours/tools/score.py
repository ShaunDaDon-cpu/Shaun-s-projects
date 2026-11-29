"""Original soundtrack + SFX for EXTRA HOURS, synthesized from scratch (numpy/scipy).
Every cue is timed to the shot list in src/main.js. Output: build/score.wav (48 kHz stereo).
"""
import numpy as np
from scipy.signal import butter, sosfilt
import wave, sys

SR = 48000
TOTAL = 79.1
N = int(TOTAL * SR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
def n2m(s):  # 'C4' -> midi
    name = s[:-1]; octv = int(s[-1]); return 12 * (octv + 1) + NOTE[name]
def hz(s): return midi(n2m(s))

def tt(d): return np.arange(int(d * SR)) / SR
def env_adsr(n, a=0.005, d=0.1, s=0.7, r=0.1):
    t = np.arange(n) / SR; dur = n / SR
    e = np.ones(n) * s
    e[t < a] = t[t < a] / a
    m = (t >= a) & (t < a + d); e[m] = 1 - (1 - s) * (t[m] - a) / d
    rel = t > dur - r; e[rel] *= np.clip((dur - t[rel]) / r, 0, 1)
    return e
def lp(x, fc, order=2):
    sos = butter(order, min(fc, SR / 2 - 100) / (SR / 2), 'low', output='sos'); return sosfilt(sos, x)
def hp(x, fc, order=2):
    sos = butter(order, fc / (SR / 2), 'high', output='sos'); return sosfilt(sos, x)
def bp(x, lo, hi, order=2):
    sos = butter(order, [lo / (SR / 2), min(hi, SR / 2 - 100) / (SR / 2)], 'band', output='sos'); return sosfilt(sos, x)

def add(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N or i + len(sig) <= 0: return
    if i < 0: sig = sig[-i:]; i = 0
    sig = sig[: N - i]
    gl = gain * np.cos((pan + 1) * np.pi / 4); gr = gain * np.sin((pan + 1) * np.pi / 4)
    L[i:i + len(sig)] += sig * gl * 1.414; R[i:i + len(sig)] += sig * gr * 1.414

# ---------------- instruments ----------------
def marimba(f, d=0.5):
    t = tt(d); a = np.minimum(1, t / 0.002)
    return a * (np.sin(2 * np.pi * f * t) * np.exp(-t * 7) + 0.35 * np.sin(2 * np.pi * 3.9 * f * t) * np.exp(-t * 28) + 0.15 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t * 60))
def glock(f, d=1.2):
    t = tt(d); return np.minimum(1, t / 0.001) * (np.sin(2 * np.pi * f * t) * np.exp(-t * 3) + 0.4 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 6) + 0.2 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t * 10))
def musicbox(f, d=1.6):
    t = tt(d); return np.minimum(1, t / 0.001) * (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.25 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 5))
def pluckbass(f, d=0.45):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.6 * (1 if k % 2 else 0.5) for k in range(1, 8))
    return lp(x * np.exp(-t * 5) * np.minimum(1, t / 0.004), 1200)
def steel(f, d=0.7):
    t = tt(d); bend = 1 + 0.02 * np.exp(-t * 40)
    ph = 2 * np.pi * np.cumsum(f * bend) / SR
    return np.minimum(1, t / 0.002) * (np.sin(ph) * np.exp(-t * 3.5) + 0.5 * np.sin(2 * ph) * np.exp(-t * 6) + 0.28 * np.sin(3.01 * ph) * np.exp(-t * 9) + 0.12 * np.sin(4.2 * ph) * np.exp(-t * 14))
def saw(f, t, detune=0.0):
    ph = (f * (1 + detune) * t) % 1.0; return 2 * ph - 1
def pad(freqs, d, a=0.4, r=0.6, cutoff=1800, vib=0.0):
    t = tt(d); x = np.zeros(len(t))
    for f in freqs:
        for dt in (-0.006, 0.0, 0.007):
            x += saw(f, t + vib * np.sin(2 * np.pi * 5 * t) / f, dt)
    x = lp(x / (3 * len(freqs)), cutoff, 2)
    return x * env_adsr(len(t), a, 0.2, 0.85, r)
def brass(f, d=0.5, bright=2600):
    t = tt(d); x = (saw(f, t) + saw(f, t, 0.004)) / 2
    # filter envelope approximated by mixing two lowpasses
    x = lp(x, bright) * np.exp(-t * 2.5) + lp(x, 700) * (1 - np.exp(-t * 2.5)) * 0.6
    return x * env_adsr(len(t), 0.02, 0.15, 0.7, 0.08)
def tuba(f, d=0.5):
    t = tt(d); x = lp(saw(f, t), 500, 2) + 0.4 * np.sin(2 * np.pi * f * t)
    return x * env_adsr(len(t), 0.04, 0.1, 0.8, 0.1)
def piano(f, d=2.0):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) * np.exp(-t * (1.2 + k * 0.7)) / k ** 1.3 for k in range(1, 7))
    return x * np.minimum(1, t / 0.003)
def choir(freqs, d, a=0.6, r=0.8):
    t = tt(d); x = np.zeros(len(t))
    for f in freqs:
        v = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t + f)
        ph = 2 * np.pi * np.cumsum(f * v) / SR
        x += np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph) + 0.18 * np.sin(4 * ph)
    x = bp(x / len(freqs), 250, 3200)
    return x * env_adsr(len(t), a, 0.3, 0.9, r)
def kick(d=0.35, f0=130, f1=45):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 30); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9) + 0.2 * rng.standard_normal(len(t)) * np.exp(-t * 200)
def snare(d=0.22):
    t = tt(d); n = bp(rng.standard_normal(len(t)), 1500, 8000) * np.exp(-t * 18)
    return n + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
def clap(d=0.2):
    t = tt(d); n = bp(rng.standard_normal(len(t)), 900, 5000)
    e = np.exp(-t * 22) + 0.6 * np.exp(-np.maximum(0, t - 0.012) * 40) * (t > 0.012) + 0.5 * np.exp(-np.maximum(0, t - 0.024) * 40) * (t > 0.024)
    return n * e
def hat(d=0.06, bright=7000):
    t = tt(d); return hp(rng.standard_normal(len(t)), bright) * np.exp(-t * 60)
def shaker(d=0.09):
    t = tt(d); e = np.minimum(1, t / 0.02) * np.exp(-t * 35); return bp(rng.standard_normal(len(t)), 4000, 11000) * e
def tom(d=0.9, f0=110, f1=55):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 8); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 3.2) + 0.3 * lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 18)
def timpani_roll(d, f=73.4):
    t = tt(d); x = np.zeros(len(t))
    for k in range(int(d * 18)):
        s = tom(0.4, f * 1.2, f); i = int(k / 18 * SR); x[i:i + len(s)] += s[: len(x) - i] * (0.25 + 0.75 * k / (d * 18))
    return x
def rimshot():
    t = tt(0.12); return bp(rng.standard_normal(len(t)), 1800, 6000) * np.exp(-t * 50) + 0.6 * np.sin(2 * np.pi * 900 * t) * np.exp(-t * 60)

# ---------------- SFX ----------------
def noise(d): return rng.standard_normal(int(d * SR))
def click(): t = tt(0.03); return hp(noise(0.03), 2000) * np.exp(-t * 300)
def bike_bell():
    t = tt(0.8); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * dcy) * g for f, dcy, g in ((2100, 4, 1), (5200, 7, 0.5), (3300, 5, 0.4))); return x
def cuffs_click():
    t = tt(0.25); x = np.zeros(len(t))
    for k, o in enumerate((0, 0.05, 0.09)):
        i = int(o * SR); s = hp(noise(0.03), 3000) * np.exp(-tt(0.03) * 200) + 0.4 * np.sin(2 * np.pi * 3800 * tt(0.03)) * np.exp(-tt(0.03) * 150)
        x[i:i + len(s)] += s
    return x
def thunk():
    t = tt(0.5); return tom(0.5, 160, 60) * 1.2 + lp(noise(0.5), 400) * np.exp(-t * 20) * 0.6
def boing(f=420, d=0.25):
    t = tt(d); fr = f * (1 + 0.6 * np.exp(-t * 18)) * (1 + 0.05 * np.sin(2 * np.pi * 30 * t)); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 12)
def crackle(d):
    x = np.zeros(int(d * SR))
    for _ in range(int(d * 35)):
        i = rng.integers(0, len(x) - 800); amp = rng.uniform(0.2, 1); s = hp(noise(0.012), 1500) * np.exp(-tt(0.012) * 400) * amp; x[i:i + len(s)] += s
    return x + lp(noise(d), 300) * 0.25
def snore(d=1.3, f=70):
    t = tt(d); e = np.sin(np.pi * t / d) ** 2
    buzz = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 12)) * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t))
    return lp(buzz * 0.4 + lp(noise(d), 600) * 0.6, 900) * e
def drip(f=1400):
    t = tt(0.18); fr = f * (1 + 1.2 * np.exp(-t * 40)); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 25)
def whoosh(d=0.5, lo=300, hi=3000):
    t = tt(d); x = noise(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return (lp(x, hi) - lp(x, lo)) * e
def alarm(d=2.0):
    t = tt(d); x = np.zeros(len(t))
    for k in range(int(d * 22)):
        i = int(k / 22 * SR); s = sum(np.sin(2 * np.pi * f * tt(0.09)) * g for f, g in ((2600, 1), (3900, 0.5), (5300, 0.3))) * np.exp(-tt(0.09) * 30)
        x[i:i + len(s)] += s[: len(x) - i]
    return x
def steps(d, rate=2.4, crunch=True):
    x = np.zeros(int(d * SR))
    for k in range(int(d * rate)):
        i = int((k / rate + rng.uniform(0, 0.02)) * SR); s = (bp(noise(0.14), 800, 6000) if crunch else lp(noise(0.08), 900)) * np.exp(-tt(0.14 if crunch else 0.08) * (25 if crunch else 50))
        x[i:i + len(s)] += s[: len(x) - i]
    return x
def hum(d, f=60):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) + 0.3 * np.sin(2 * np.pi * 3 * f * t)) * 0.3 + lp(noise(d), 200) * 0.3
def button_click():
    t = tt(0.4); return hp(noise(0.4), 1000) * np.exp(-t * 200) + tom(0.4, 70, 40) * 0.8
def ding():
    out = np.zeros(int(1.8 * SR))
    for o, f in ((0, hz('E6')), (0.28, hz('C6'))):
        t = tt(1.5); s = sum(np.sin(2 * np.pi * f * m * t) * np.exp(-t * dc) * g for m, dc, g in ((1, 2.2, 1), (2.0, 3, 0.35), (2.76, 4, 0.25), (5.4, 8, 0.1)))
        i = int(o * SR); out[i:i + len(s)] += s
    return out
def door_slide(d=0.9):
    t = tt(d); return lp(noise(d), 1200) * np.sin(np.pi * t / d) * 0.6 + hum(d, 110) * 0.15 * np.sin(np.pi * t / d)
def crowd(d):
    t = tt(d); x = bp(noise(d), 300, 2500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t) * np.sin(2 * np.pi * 0.23 * t))
    for _ in range(int(d * 1.5)):  # splashes
        i = rng.integers(0, len(x) - SR // 2); s = bp(noise(0.4), 500, 6000) * np.exp(-tt(0.4) * 9) * 1.8; x[i:i + len(s)] += s
    return x
def scratch():
    t = tt(0.55); f = 900 + 700 * np.sin(2 * np.pi * 7 * t) * np.exp(-t * 2); x = bp(noise(0.55), 400, 4000) * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR / 5))
    return x * np.exp(-t * 3)
def slurp():
    t = tt(0.5); f = 300 + 500 * t; return bp(noise(0.5), 600, 3000) * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * t / 0.5)
def hit():
    x = tom(1.6, 90, 40) * 1.2 + lp(noise(1.6), 3000) * np.exp(-tt(1.6) * 6) * 0.6
    n = int(1.0 * SR); x[:n] += brass(hz('D3'), 1.0) * 0.8 + brass(hz('A3'), 1.0) * 0.6
    return x
def screech(d=0.4):
    t = tt(d); f = 1800 + 600 * np.sin(2 * np.pi * 13 * t); return bp(np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.6 * noise(d), 1200, 6000) * np.sin(np.pi * t / d)
def beep(f=1300): t = tt(0.09); return np.sign(np.sin(2 * np.pi * f * t)) * 0.4 * env_adsr(len(t), 0.002, 0.02, 0.8, 0.02)
def chime(): return sum(glock(hz(n), 1.0) * 0.6 for n in ('C6', 'E6', 'G6'))
def clatter(d=0.8):
    x = np.zeros(int(d * SR))
    for k in range(9):
        i = int(rng.uniform(0, d - 0.15) * SR); f = rng.uniform(500, 1100); s = (np.sin(2 * np.pi * f * tt(0.12)) * 0.5 + bp(noise(0.12), 1500, 7000)) * np.exp(-tt(0.12) * 35); x[i:i + len(s)] += s
    return x
def plunk():
    t = tt(0.3); x = lp(noise(0.3), 1500) * np.exp(-t * 15) * 0.4; d = drip(600); x[:len(d)] += d * 0.8; return x
def shing():
    t = tt(1.4); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * dc) for f, dc in ((3200, 2), (4700, 3), (6100, 4), (2100, 2.5))) * 0.4 + hp(noise(1.4), 6000) * np.exp(-t * 5) * 0.5
def wind(d):
    t = tt(d); x = lp(noise(d), 700) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.35 * t + 1) ** 2)
    x += bp(noise(d), 800, 1400) * 0.35 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.21 * t))
    return x * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)

def chord_tones(root, kind):
    iv = {'maj': [0, 4, 7], 'min': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'min7': [0, 3, 7, 10], 'dom7': [0, 4, 7, 10]}[kind]
    r = n2m(root); return [midi(r + i) for i in iv]

# ---------------- extra instruments ----------------
def pizz(f, d=0.35):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.4 for k in range(1, 6)); return lp(x * np.exp(-t * 14) * np.minimum(1, t / 0.002), 3000)
def celesta(f, d=1.0):
    t = tt(d); return np.minimum(1, t / 0.001) * (np.sin(2 * np.pi * f * t) * np.exp(-t * 4) + 0.3 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 12))
def uke(f, d=0.8):  # Karplus-Strong pluck
    n = int(d * SR); p = max(2, int(SR / f)); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return lp(out, 5000)
def strings(freqs, d, a=0.8, r=1.0): return pad(freqs, d, a, r, 2200, vib=0.004)
def tick(hi=True): t = tt(0.05); return bp(noise(0.05), 2500 if hi else 1500, 7000) * np.exp(-t * 120) + np.sin(2 * np.pi * (3200 if hi else 2400) * t) * np.exp(-t * 90) * 0.5
def heartbeat(): return tom(0.35, 70, 40) * 0.9
def register():
    out = np.zeros(int(1.2 * SR)); out[:len(bike_bell())] += bike_bell()[: len(out)] * 0.8
    d = clatter(0.3) * 0.5; out[:len(d)] += d; return out
def coin(): return sum(np.sin(2 * np.pi * f * tt(0.5)) * np.exp(-tt(0.5) * 7) * g for f, g in ((1976, 1), (2637, 0.8), (3951, 0.3)))
def slide_down(d=0.8, f0=2000, f1=300):
    t = tt(d); f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.05)
def crickets(d):
    t = tt(d); x = np.zeros(len(t))
    for k in range(int(d * 3)):
        i = int(k / 3 * SR + rng.uniform(0, 0.1) * SR); s = np.sin(2 * np.pi * 4300 * tt(0.15)) * (np.sin(2 * np.pi * 60 * tt(0.15)) > 0) * np.exp(-tt(0.15) * 5); x[i:i + len(s)] += s[: len(x) - i]
    return x
def owl():
    out = np.zeros(int(1.4 * SR))
    for o, d in ((0, 0.35), (0.5, 0.6)):
        t = tt(d); f = 380 * (1 - 0.15 * t / d); s = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * lp(noise(d), 800)) * np.sin(np.pi * t / d); i = int(o * SR); out[i:i + len(s)] += s
    return out
def bark():
    t = tt(0.22); f = 520 * (1 - 0.4 * t / 0.22); return bp((np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * noise(0.22)), 300, 3000) * np.exp(-t * 8)
def flick(): t = tt(0.06); return bp(noise(0.06), 2000, 9000) * np.exp(-t * 70)
def sizzle(d): return hp(noise(d), 3500) * (0.6 + 0.4 * rng.random(int(d * SR))) * 0.5
def yawn():
    d = 1.5; t = tt(d); f0 = 260 * (1 + 0.5 * np.sin(np.pi * t / d)) * (1 - 0.35 * t / d)
    ph = 2 * np.pi * np.cumsum(f0) / SR; x = sum(np.sin(k * ph) / k for k in range(1, 14))
    form = bp(x, 500 + 0 * t[0], 1500) * 0.7 + bp(x, 1800, 2800) * 0.3 + bp(noise(d), 600, 2500) * 0.25
    return form * np.sin(np.pi * t / d) ** 1.2

# motif: tick-tock theme (original) in scale degrees
def theme_notes(key):  # returns list of (beat, midi, dur)
    base = n2m(key)
    deg = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16]
    mel = [(0, 4, 1), (1, 7, 1), (2, 5, 0.5), (2.5, 4, 0.5), (3, 2, 1), (4, 4, 1), (5, 7, 1), (6, 9, 1), (7, 7, 1)]
    return [(b, base + deg[i] if i < len(deg) else base + 12, d) for b, i, d in mel]

# ---------------- MUSIC ----------------
def clockwork(t0, t1, gain=1.0):  # D major, 120 BPM pizz + celesta + ticks
    beat = 0.5
    prog = [('D3', 'maj'), ('B2', 'min'), ('G2', 'maj'), ('A2', 'maj')]
    for b in range(int((t1 - t0) / 2) + 1):
        tb = t0 + b * 2.0; root, kind = prog[b % 4]
        for k in range(4):
            tk = tb + k * beat
            if tk >= t1: break
            add(tick(k % 2 == 0), tk, 0.28 * gain, 0.5 if k % 2 else -0.5)
            add(pizz(hz(root) if k % 2 == 0 else hz(root) * 1.5, 0.35), tk, 0.45 * gain)
            if k % 2: [add(pizz(f, 0.25), tk, 0.12 * gain, 0.2) for f in chord_tones(root[:-1] + '4', kind)]
        if b % 2 == 0 and tb < t1:
            for bt, m, d in theme_notes('D5'):
                if tb + bt * 0.25 < t1: add(celesta(midi(m), 0.8), tb + bt * 0.25, 0.22 * gain, 0.2)

def waltz(t0, t1, gain=1.0):  # A minor 3/4, 84 BPM piano + strings
    beat = 60 / 84; bar = beat * 3
    prog = [('A2', 'min'), ('F2', 'maj'), ('C3', 'maj'), ('E2', 'maj')]
    mel = [['E5', 'C5', 'A4'], ['F5', 'E5', 'C5'], ['G5', 'E5', 'C5'], ['G#4', 'B4', 'E5']]
    for b in range(int((t1 - t0) / bar) + 1):
        tb = t0 + b * bar; root, kind = prog[b % 4]
        if tb >= t1: break
        add(piano(hz(root), 2.0), tb, 0.35 * gain)
        for k in (1, 2):
            if tb + k * beat < t1: [add(piano(f, 0.9), tb + k * beat, 0.08 * gain) for f in chord_tones(root[:-1] + '3', kind)]
        for k, nm in enumerate(mel[b % 4]):
            if b >= 1 and tb + k * beat < t1: add(piano(hz(nm), 1.6), tb + k * beat, 0.18 * gain, 0.15)
        add(strings(chord_tones(root[:-1] + '3', kind), min(bar, t1 - tb) + 0.4, 0.5, 0.6), tb, 0.07 * gain)
        for k in range(3):
            if tb + k * beat < t1: add(tick(k == 0), tb + k * beat, 0.12 * gain, 0.6)

def energetic(t0, t1):  # 140 BPM arps
    s16 = 60 / 140 / 4
    prog = [('E3', 'min'), ('C3', 'maj'), ('G3', 'maj'), ('D3', 'maj')]
    n = int((t1 - t0) / s16)
    for k in range(n):
        tk = t0 + k * s16; root, kind = prog[(k // 16) % 4]; ct = chord_tones(root[:-1] + '5', kind)
        add(marimba(ct[k % 3] * (2 if k % 8 >= 6 else 1), 0.2), tk, 0.16, 0.3 * (1 if k % 2 else -1))
        if k % 4 == 0: add(kick(), tk, 0.45 if k % 8 == 0 else 0.3)
        if k % 8 == 4: add(clap(), tk, 0.25)
        if k % 2 == 0: add(hat(), tk, 0.08, 0.4)
        if k % 4 == 0: add(pluckbass(hz(root) / 2, 0.25), tk, 0.45)

def montage(t0, t1):  # determined groove, 112 BPM
    beat = 60 / 112; bar = beat * 4
    prog = [('G2', 'maj'), ('E2', 'min'), ('C3', 'maj'), ('D3', 'maj')]
    for b in range(int((t1 - t0) / bar) + 1):
        tb = t0 + b * bar; root, kind = prog[b % 4]
        for k in range(8):
            tk = tb + k * beat / 2
            if tk >= t1: break
            if k % 2 == 0: add(kick(), tk, 0.45)
            if k in (2, 6): add(clap(), tk, 0.3)
            add(shaker(), tk, 0.08, 0.4)
            if k in (0, 3, 4, 6): add(pluckbass(hz(root), 0.35), tk, 0.5)
            add(uke(chord_tones(root[:-1] + '4', kind)[k % 3], 0.5), tk, 0.18, -0.3)
        for k, nm in enumerate(['B5', 'D6', 'G5', None, 'A5', 'B5', 'D6', None]):
            if nm and tb + k * beat / 2 < t1: add(glock(hz(nm), 0.8), tb + k * beat / 2, 0.09, 0.4)

def bankmarch(t0, t1):  # tuba + snare march, D minor 108 BPM
    beat = 60 / 108
    prog = ['D3', 'A2', 'Bb2', 'A2']
    for k in range(int((t1 - t0) / beat)):
        tk = t0 + k * beat; r = prog[(k // 4) % 4]
        if k % 2 == 0: add(tuba(hz(r) / 2, 0.4), tk, 1.0)
        else: [add(brass(f, 0.18, 1600), tk, 0.1) for f in chord_tones(r[:-1] + '4', 'min' if r == 'D3' else 'maj')]
        add(snare(), tk + beat / 2, 0.24, 0.2); add(snare(), tk + beat * 0.75, 0.14, 0.2); add(kick(), tk, 0.3)
    for k, nm in enumerate(['D5', 'F5', 'A5', 'D6', 'C#6', 'A5', 'E5', 'A5']):
        add(brass(hz(nm) / 2, 0.4, 1600), t0 + k * beat, 0.14)

def fastforward(t0, t1):
    s = 0.07
    for k in range(int((t1 - t0) / s)):
        add(celesta(hz(['D6', 'F#6', 'A6', 'D7', 'A6', 'F#6'][k % 6]), 0.2), t0 + k * s, 0.22, 0.3 * np.sin(k))
        if k % 2 == 0: add(tick(k % 4 == 0), t0 + k * s, 0.2)

def suspense(t0, t1):
    add(pad([hz('D2'), hz('A2')], t1 - t0, 1.2, 0.3, 500), t0, 0.28)
    add(strings([hz('D4'), hz('Eb4'), hz('A4')], t1 - t0, 3.0, 0.2), t0, 0.06)
    tk = t0; gap = 0.5
    while tk < t1: add(tick(), tk, 0.22, 0.3); tk += gap; gap *= 1.07
    for k in range(int((t1 - t0) / 0.9)): add(heartbeat(), t0 + 1.0 + k * 0.9, 0.5); add(heartbeat() * 0.6, t0 + 1.25 + k * 0.9, 0.5)

def emotional(t0, t1):  # D major, slow piano + strings + music box
    beat = 60 / 72; bar = beat * 4
    prog = [('D3', 'maj'), ('B2', 'min'), ('G2', 'maj'), ('A2', 'maj')]
    for b in range(int((t1 - t0) / bar) + 1):
        tb = t0 + b * bar; root, kind = prog[b % 4]
        if tb >= t1: break
        add(strings(chord_tones(root[:-1] + '3', kind) + [hz(root) / 2], min(bar, t1 - tb) + 0.6, 0.8, 0.8), tb, 0.13)
        for k, f in enumerate(chord_tones(root[:-1] + '4', kind) * 2):
            if tb + k * beat / 2 < t1: add(piano(f, 1.4), tb + k * beat / 2, 0.11, -0.2)
    for bt, m, d in theme_notes('D5'):
        if t0 + 0.6 + bt * 0.5 < t1: add(musicbox(midi(m), 1.6), t0 + 0.6 + bt * 0.5, 0.18, 0.2)

def swell(t0, d):
    add(strings([hz('D3'), hz('A3'), hz('D4'), hz('F#4')], d, d * 0.8, 0.4), t0, 0.22)
    add(timpani_roll(d, 73.4), t0, 0.35)
    add(whoosh(d, 200, 7000) * np.linspace(0.1, 1.3, int(d * SR)), t0, 0.3)

def sunny(t0, t1):  # warm reprise in D major, 100 BPM uke + glock theme
    beat = 0.6; bar = 2.4
    prog = [('D3', 'maj'), ('G2', 'maj'), ('B2', 'min'), ('A2', 'maj')]
    for b in range(int((t1 - t0) / bar) + 1):
        tb = t0 + b * bar; root, kind = prog[b % 4]
        if tb >= t1: break
        for k, o in enumerate((0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1)):
            if tb + o < t1: add(uke(chord_tones(root[:-1] + '4', kind)[(k * 2) % 3], 0.6), tb + o, 0.24 if k % 2 else 0.32, -0.2)
        add(pluckbass(hz(root), 0.6), tb, 0.6); add(pluckbass(hz(root) * 1.5, 0.4), tb + 1.2, 0.45); add(kick(), tb, 0.3); add(clap(), tb + 1.2, 0.15)
        for k in range(4):
            if tb + k * beat < t1: add(shaker(), tb + k * beat + 0.3, 0.07, 0.4)
        if b % 2 == 0:
            for bt, m, d in theme_notes('D5'):
                if tb + bt * 0.3 < t1: add(glock(midi(m), 1.0), tb + bt * 0.3, 0.12, 0.3)

clockwork(0.0, 6.5)
for k, nm in enumerate(['D6', 'F#6', 'A6', 'D7', 'F#7']): add(glock(hz(nm), 1.4), 2.25 + k * 0.06, 0.12, 0.4)
add(strings(chord_tones('D4', 'maj'), 4.2, 0.2, 0.8), 2.2, 0.08)
add(tuba(hz('A1'), 0.9) * np.linspace(1, 0.4, int(0.9 * SR)), 6.55, 0.7); add(tuba(hz('G#1'), 0.9), 7.0, 0.45)
clockwork(8.0, 10.2, gain=0.5)
add(slide_down(0.9, 1800, 220), 8.4, 0.18); add(crickets(1.0), 9.3, 0.12, 0.5)
waltz(10.2, 24.1)
energetic(24.1, 29.1)
montage(29.1, 37.8)
bankmarch(37.8, 44.2)
fastforward(44.2, 46.4)
suspense(46.4, 53.4)
add(hit(), 53.4, 0.6); add(pad([hz('D3'), hz('A3')], 1.8, 0.01, 1.2, 900), 53.4, 0.12)
emotional(55.2, 60.6)
emotional(60.6, 67.1)
add(choir([hz('A3'), hz('D4'), hz('F#4')], 2.0, 0.2, 0.8), 64.5, 0.12)
swell(66.0, 1.15)
add(choir([hz('D4'), hz('F#4'), hz('A4'), hz('D5')], 2.2, 0.05, 1.0), 67.15, 0.55)
add(strings([hz('D3'), hz('A3'), hz('D4'), hz('F#4'), hz('A4')], 2.2, 0.05, 1.0), 67.15, 0.4); add(tom(1.6, 80, 40), 67.15, 0.7); add(kick(), 67.15, 0.5)
for k in range(14): add(glock(hz(['D6', 'F#6', 'A6', 'D7'][k % 4]), 1.0), 68.0 + k * 0.07, 0.08, np.sin(k))
sunny(69.1, 77.5)
add(strings(chord_tones('D4', 'maj'), 1.7, 0.05, 1.2), 77.5, 0.2)
for k, nm in enumerate(['D5', 'F#5', 'A5', 'D6']): add(glock(hz(nm), 1.5), 77.5 + k * 0.08, 0.16)
add(tick(), 78.4, 0.3); add(tick(False), 78.65, 0.3)

# ---------------- SFX ----------------
add(coin(), 1.0, 0.25); add(whoosh(0.4, 600, 6000), 0.6, 0.2)
add(slurp(), 5.3, 0.2)
add(register(), 11.3, 0.25)
add(steps(2.8, 1.8, False), 14.7, 0.15)
add(sizzle(0.15) * 0, 0, 0)
for k in range(3): add(snore(0.8, 85), 20.4 + k * 0.0, 0.25)
add(whoosh(0.3, 400, 3000), 21.5, 0.2)
for k in range(8): add(boing(260 + (k % 2) * 80, 0.2), 24.3 + k * 0.29, 0.12)
add(owl(), 27.0, 0.3, -0.4)
for k in range(10): add(click() * 0.5, 29.3 + k * 0.12, 0.25, 0.3)
add(coin(), 31.0, 0.3); add(bark(), 31.7, 0.3, -0.3); add(bark(), 32.0, 0.25, 0.2); add(bark(), 32.25, 0.2, 0.4); add(coin(), 33.1, 0.3)
add(crowd(0.8) * 0.3, 32.7, 0.2)
for k in range(12): add(flick(), 33.55 + k * 0.13, 0.35, 0.2)
add(chime(), 35.6, 0.25)
add(steps(2.2, 3.0, False), 37.8, 0.25)
add(thunk() * 0.6, 40.25, 0.5)
add(scratch() * 0.0, 0, 0)
add(whoosh(0.6, 300, 4000), 46.7, 0.25); add(door_slide(0.8) * 0.5, 46.7, 0.3)
add(whoosh(0.5, 200, 5000), 53.3, 0.3)
add(whoosh(0.6, 300, 2500), 58.8, 0.15)
add(steps(1.9, 1.8, False), 60.6, 0.2)
add(shing(), 67.15, 0.25)
add(sizzle(4.6), 69.1, 0.08, 0.5)
for k in range(2): add(whoosh(0.3, 500, 4000), 69.5 + k * 1.1, 0.15); add(plunk() * 0.5, 70.1 + k * 1.1, 0.25)
add(yawn(), 75.0, 0.55)
add(rimshot() * 0.0, 0, 0)

# ---------------- master ----------------
fade = np.ones(N); fe = int(0.6 * SR); fade[-fe:] = np.linspace(1, 0, fe)
mix = np.stack([L, R]) * fade
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix /= np.max(np.abs(mix)) / 0.89
pcm = (mix.T * 32767).astype(np.int16)
out = sys.argv[1] if len(sys.argv) > 1 else 'build/score.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', out, pcm.shape[0] / SR, 's')
