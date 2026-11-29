"""Original soundtrack + SFX for WINTER SLEEP, synthesized from scratch (numpy/scipy).
Every cue is timed to the shot list in src/main.js. Output: build/score.wav (48 kHz stereo).
"""
import numpy as np
from scipy.signal import butter, sosfilt
import wave, sys

SR = 48000
TOTAL = 88.0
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

# ---------------- MUSIC ----------------
def chord_tones(root, kind):
    iv = {'maj': [0, 4, 7], 'min': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'min7': [0, 3, 7, 10], 'dom7': [0, 4, 7, 10]}[kind]
    r = n2m(root); return [midi(r + i) for i in iv]

# A: "Kid Town" — bouncy C major, 120 BPM (0.0 - 25.3)
def section_kidtown(t0, t1):
    beat = 0.5; bar = 2.0
    prog = [('C3', 'maj'), ('A2', 'min'), ('F2', 'maj'), ('G2', 'maj')]
    # original motif: 8 eighth-notes per bar, scale degrees, None = rest
    motifA = [['E5', 'G5', 'C6', None, 'G5', 'E5', 'G5', 'A5'], ['A5', None, 'E5', 'A5', 'C6', 'B5', 'A5', None],
              ['F5', 'A5', 'C6', 'A5', 'G5', None, 'F5', 'A5'], ['G5', 'B5', 'D6', None, 'B5', 'G5', 'A5', 'B5']]
    motifB = [['C6', None, 'G5', None, 'E5', 'F5', 'G5', None], ['E5', None, 'C5', 'E5', 'A5', None, 'G5', 'E5'],
              ['F5', 'G5', 'A5', None, 'C6', 'A5', 'F5', None], ['D6', 'C6', 'B5', 'A5', 'G5', None, 'G5', None]]
    nb = int((t1 - t0) / bar + 0.999)
    for b in range(nb):
        tb = t0 + b * bar; root, kind = prog[b % 4]
        if tb >= t1: break
        # bass: root on 1, octave on 2&, fifth on 3, root on 4
        r = n2m(root)
        for o, m in ((0, r), (0.75, r + 12), (1.0, r + 7), (1.5, r)):
            if tb + o < t1: add(pluckbass(midi(m), 0.42), tb + o, 0.55)
        # chords offbeat stabs (marimba low)
        for o in (0.5, 1.5):
            if tb + o < t1:
                for f in chord_tones(root[:-1] + '4', kind): add(marimba(f, 0.3), tb + o, 0.11, -0.3)
        # drums
        for k in range(4):
            tk = tb + k * beat
            if tk >= t1: continue
            if k in (0, 2): add(kick(), tk, 0.55)
            else: add(clap(), tk, 0.28, 0.1)
            add(shaker(), tk + 0.25, 0.12, 0.4); add(shaker(), tk, 0.07, 0.4)
        mot = (motifA if (b // 4) % 2 == 0 else motifB)[b % 4]
        if b >= 1:
            for k, nm in enumerate(mot):
                if nm and tb + k * 0.25 < t1: add(marimba(hz(nm), 0.45), tb + k * 0.25, 0.3, 0.15)
        if b % 4 == 3:
            for k, nm in enumerate(('G6', 'C7', 'E7')): add(glock(hz(nm), 1.0), tb + 1.5 + k * 0.12, 0.08, 0.5)

# B: lullaby (25.3 - 28.3)
def section_lullaby(t0):
    mel = ['E5', 'G5', 'C6', 'B5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5']
    for k, nm in enumerate(mel): add(musicbox(hz(nm), 1.4), t0 + 0.1 + k * 0.3, 0.22, 0.1)
    add(pad(chord_tones('C3', 'maj'), 3.2, 0.5, 0.6, 900), t0, 0.12)

# C: spring flourish (28.3 - 30.6)
def section_spring(t0):
    for k, nm in enumerate(['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7']): add(glock(hz(nm), 1.0), t0 + 0.15 + k * 0.09, 0.14, -0.4 + k * 0.13)
    add(pad(chord_tones('F3', 'maj7'), 2.2, 0.2, 0.6, 2500), t0, 0.12)
    for k, nm in enumerate(['F5', 'A5', 'C6', 'E6']): add(marimba(hz(nm), 0.4), t0 + 1.1 + k * 0.18, 0.2)

# D: mystery A minor 90 BPM (32.6 - 44.6)
def section_mystery(t0, t1):
    beat = 60 / 90; bar = beat * 4
    add(pad([hz('A2'), hz('E3')], t1 - t0, 1.5, 0.8, 600), t0, 0.22)
    prog = ['A2', 'A2', 'F2', 'E2']
    mel = ['A5', 'C6', 'B5', 'E5', None, 'A5', 'G#5', 'E5']
    nb = int((t1 - t0) / bar) + 1
    for b in range(nb):
        tb = t0 + b * bar
        for k, o in enumerate((0, 1, 2, 2.5, 3)):
            tk = tb + o * beat
            if tk < t1 - 0.3: add(pluckbass(hz(prog[b % 4]) * (1.5 if k == 3 else 1), 0.35), tk, 0.5)
        for k in range(8):
            tk = tb + k * beat / 2
            if tk < t1 - 0.3: add(click() * 0.6, tk, 0.5 if k % 2 == 0 else 0.25, 0.6)
        for k, nm in enumerate(mel):
            tk = tb + k * beat / 2
            if nm and tk < t1 - 1.5 and b >= 1: add(musicbox(hz(nm), 1.2), tk, 0.16, -0.2)
    # build into button press
    add(timpani_roll(2.6), 41.1, 0.45)
    add(whoosh(1.4, 200, 6000) * np.linspace(0.2, 1.4, int(1.4 * SR)), 42.4, 0.35)

# E: tropical lounge F major 100 BPM (44.6 - 58.2), thinned after scratch (53.3)
def section_tropical(t0, t1, thin_from=None, gain=1.0):
    beat = 0.6; bar = 2.4
    prog = [('F3', 'maj7'), ('D3', 'min7'), ('G3', 'min7'), ('C3', 'dom7')]
    mel = [['A5', None, 'C6', 'A5', 'G5', 'F5', None, 'C5'], ['D5', 'F5', 'A5', None, 'C6', None, 'A5', 'F5'],
           ['G5', None, 'Bb5', 'D6', 'C6', 'Bb5', 'A5', 'G5'], ['E5', 'G5', 'C6', None, 'Bb5', 'G5', 'E5', None]]
    nb = int((t1 - t0) / bar) + 1
    for b in range(nb):
        tb = t0 + b * bar; root, kind = prog[b % 4]
        if tb >= t1: break
        thin = thin_from is not None and tb >= thin_from
        r = n2m(root)
        for o, m in ((0, r - 12), (0.9, r - 5), (1.2, r - 12), (2.1, r - 5)):
            if tb + o < t1: add(pluckbass(midi(m), 0.5), tb + o, 0.5 * gain)
        for k in range(8):
            tk = tb + k * 0.3
            if tk < t1: add(shaker(), tk, (0.12 if k % 2 else 0.07) * gain, 0.5)
        for o in (0.6, 1.5, 1.95):
            if tb + o < t1: add(rimshot() * 0.5, tb + o, 0.25 * gain, -0.3)
        if not thin:
            add(pad(chord_tones(root, kind), min(bar, t1 - tb) + 0.1, 0.15, 0.2, 1500), tb, 0.12 * gain)
            for k, nm in enumerate(mel[b % 4]):
                tk = tb + k * 0.3
                if nm and tk < t1: add(steel(hz(nm), 0.6), tk, 0.24 * gain, 0.2)
        else:
            for o in (0.0, 1.2):
                if tb + o < t1:
                    for f in chord_tones(root[:-1] + '4', kind): add(marimba(f, 0.4), tb + o + 0.6, 0.06 * gain)

# F: sad drop (58.2 - 61.2)
def section_sad(t0):
    add(pad([hz('A2'), hz('E3'), hz('C4')], 3.4, 0.8, 1.2, 700), t0, 0.18)
    for o, nm in ((0.3, 'A4'), (1.3, 'C5'), (2.2, 'E4')): add(piano(hz(nm), 2.5), t0 + o, 0.22)

# G: grandma rising (61.2 - 66.9)
def section_grandma(t0):
    add(pad([hz('D3'), hz('A3'), hz('F4')], 3.3, 1.2, 0.3, 1100, vib=0.0), t0, 0.16)
    for k in range(6): add(click() * 0.5, t0 + k * 0.5, 0.35, 0.5)
    add(timpani_roll(0.9, 65), t0 + 2.2, 0.3)
    add(hit(), 64.3, 0.55)
    add(choir([hz('D4'), hz('F4'), hz('A4')], 2.6, 0.05, 1.0), 64.3, 0.3)
    for k, nm in enumerate(['D3', 'A3', 'D4']): add(brass(hz(nm), 0.9), 65.6 + k * 0.02, 0.18)

# H: fight back — slow-mo (66.9 - 69.9) then march (69.9 - 75.8)
def section_fight(t0, t1):
    for k in range(4): add(tom(1.4, 85, 42), t0 + k * 0.75, 0.75 - 0.05 * k)
    add(choir([hz('D4'), hz('A4'), hz('D5')], 3.0, 0.4, 0.5), t0, 0.35)
    add(pad([hz('D2'), hz('A2')], 3.0, 0.3, 0.5, 400), t0, 0.3)
    beat = 0.6; tm = 69.9
    prog = ['D3', 'D3', 'Bb2', 'C3']
    for b in range(int((t1 - tm) / 2.4) + 1):
        tb = tm + b * 2.4
        for k in range(4):
            tk = tb + k * beat
            if tk >= t1: break
            add(tom(0.6, 120, 60), tk, 0.45 if k % 2 == 0 else 0.3)
            add(snare(), tk + 0.3, 0.18, 0.2); add(snare(), tk + 0.45, 0.1, 0.2)
        r = prog[b % 4]
        for o in (0, 0.9, 1.2, 1.8):
            if tb + o < t1: add(pluckbass(hz(r) / 2, 0.4), tb + o, 0.55)
        for o, d in ((0, 0.4), (0.9, 0.25), (1.2, 0.8)):
            if tb + o < t1:
                for f in chord_tones(r[:-1] + '4', 'maj' if r != 'D3' else 'min'): add(brass(f, d), tb + o, 0.09)
        for k in range(8):
            tk = tb + k * 0.3
            if tk < t1: add(pluckbass(hz(r) * 2, 0.2), tk, 0.12, -0.4)

# I: oompah in the cold (75.8 - 82.2)
def section_oompah(t0, t1):
    beat = 0.5
    prog = ['D3', 'A2', 'D3', 'A2']
    for k in range(int((t1 - t0) / beat)):
        tk = t0 + k * beat; r = prog[(k // 4) % 4]
        if k % 2 == 0: add(tuba(hz(r) / 2, 0.35), tk, 0.85)
        else:
            for f in chord_tones(r[:-1] + '4', 'min' if r == 'D3' else 'maj'): add(brass(f, 0.2, 1500), tk, 0.1)
    mel = ['D5', 'C#5', 'D5', 'F5', 'E5', None, 'D5', 'A4', 'Bb4', 'A4', 'G4', 'A4']
    for k, nm in enumerate(mel):
        if nm: add(brass(hz(nm) / 2, 0.45, 1200), t0 + 0.5 + k * 0.5, 0.24, 0.2)

# J: tropical reprise + button (82.2 - 88)
def section_finale(t0):
    section_tropical(t0, 86.4, gain=1.1)
    for k, nm in enumerate(['F5', 'A5', 'C6', 'F6']): add(steel(hz(nm), 1.4), 86.4 + k * 0.08, 0.3)
    add(pad(chord_tones('F3', 'maj7'), 1.6, 0.05, 1.0, 2200), 86.4, 0.2)
    add(kick(), 86.4, 0.6); add(glock(hz('C7'), 1.5), 86.6, 0.15)

section_kidtown(0.0, 25.3)
section_lullaby(25.3)
section_spring(28.3)
section_mystery(32.6, 44.6)
section_tropical(44.6, 58.2, thin_from=53.0)
section_sad(58.2)
section_grandma(61.2)
section_fight(66.9, 75.8)
section_oompah(75.8, 82.2)
section_finale(82.2)

# ---------------- SFX placement ----------------
for i in range(10): add(click(), 0.35 + ((i * 7) % 10) * 0.16, 0.35, -0.6 + i * 0.12)
add(bike_bell(), 4.5, 0.25, 0.3); add(bike_bell(), 4.75, 0.2, 0.3)
add(cuffs_click(), 7.3, 0.5)
add(thunk(), 15.15, 0.8)
for k in range(6): add(boing(380 + k * 60, 0.2), 15.2 + k * 0.05, 0.08, -0.5 + k * 0.2)
add(crackle(3.0), 22.3, 0.35, -0.2)
for k, o in enumerate((25.6, 26.3, 27.0, 27.7)): add(snore(0.9, 62 if k % 2 == 0 else 95), o, 0.4, -0.3 if k % 2 == 0 else 0.3)
for k in range(8): add(drip(1300 + (k % 3) * 200), 28.5 + k * 0.27, 0.25, 0.3)
add(whoosh(0.6, 200, 2500), 29.0, 0.4); add(thunk() * 0.6, 29.65, 0.5)
add(alarm(1.9), 30.65, 0.3, -0.3)
for o in (32.6, 33.47, 34.33): add(whoosh(0.35, 400, 5000), o - 0.1, 0.35)
add(whoosh(0.5, 300, 3000), 35.45, 0.45)
add(steps(3.0, 2.2), 37.5, 0.22)
add(hum(2.7, 55), 40.5, 0.1); add(steps(2.7, 1.6, False), 40.5, 0.25)
add(button_click(), 43.75, 0.9)
add(ding(), 44.6, 0.45); add(door_slide(0.9), 45.05, 0.4)
add(crowd(10.5), 47.6, 0.09)
add(scratch(), 53.25, 0.5)
add(slurp(), 56.0, 0.35)
add(whoosh(0.4, 300, 3000), 61.3, 0.2)
add(screech(0.4), 69.95, 0.35); add(crackle(0.9) * 1.4, 69.9, 0.3, 0.3)
for k in range(7): add(beep(1200 + (k * 7 % 5) * 120), 70.4 + k * 0.16, 0.3, 0.3)
add(chime(), 71.5, 0.25, 0.3)
add(clatter(0.8), 72.1, 0.4); add(plunk(), 72.6, 0.4); add(plunk(), 72.75, 0.3)
add(shing(), 74.0, 0.35)
add(wind(6.4), 75.8, 0.45)
add(alarm(0.8), 76.3, 0.12)
add(door_slide(0.9), 82.75, 0.4); add(thunk() * 0.5, 83.65, 0.5)
add(whoosh(0.6, 400, 4000), 84.9, 0.3); add(boing(300, 0.3), 85.5, 0.3)
add(rimshot(), 86.2, 0.3)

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
