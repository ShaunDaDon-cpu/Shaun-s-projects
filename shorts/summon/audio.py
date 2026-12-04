"""Original soundtrack + sound effects for 'The Kid Who Couldn't Summon', mixed under the narration.

Run from the Short's folder:  python3 audio.py
Reads voice/vo.wav, writes music.wav (score + SFX, before ducking) and voice/mix.wav (final mix).
Everything here is synthesized from scratch except the bell (sfx/bell.wav), a sound the user supplied.
"""
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt

SR = 48000
T = 69.8
N = int(SR * T)
rng = np.random.default_rng(5)
L = np.zeros(N); R = np.zeros(N)

def midi(m): return 440.0 * 2 ** ((m - 69) / 12)
def filt(x, kind, f):
    wn = [v / (SR / 2) for v in f] if kind == 'band' else f / (SR / 2)
    return sosfilt(butter(2, wn, btype=kind, output='sos'), x)
def add(t0, sig, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N: return
    sig = sig[:N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 - pan)) * 1.41
    R[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 + pan)) * 1.41
def tt(d): return np.arange(int(d * SR)) / SR
def adsr(d, a=0.01, r=0.1):
    n = int(d * SR); e = np.ones(n)
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na)[:n]; e[-nr:] *= np.linspace(1, 0, nr)[-min(nr, n):]
    return e

# ---------------------------------------------------------------- instruments
def pluck(f, d=1.2, bright=1.0):            # music-box / celesta
    t = tt(d)
    s = sum(np.sin(2 * np.pi * f * k * t) * (0.6 ** (k - 1)) * np.exp(-t * (3 + 2.5 * k)) for k in (1, 2, 3, 4))
    s += 0.25 * np.sin(2 * np.pi * f * 4.2 * t) * np.exp(-t * 18) * bright
    return s * adsr(d, 0.002, 0.05)

def pad(freqs, d, a=1.2, r=1.5, cutoff=1800, det=0.004):
    t = tt(d); s = np.zeros(len(t))
    for f in freqs:
        for dv in (-det, 0, det):
            ff = f * (1 + dv)
            s += sum(np.sin(2 * np.pi * ff * k * t + k) / k for k in range(1, 7))
    s = filt(s, 'low', cutoff)
    return s / (len(freqs) * 3) * adsr(d, a, r)

def brass(freqs, d, a=0.25, r=0.6, cutoff=2600):
    t = tt(d); s = np.zeros(len(t))
    swell = np.clip(t / 0.5, 0, 1) ** 0.7
    for f in freqs:
        for dv in (-0.006, 0.006):
            ff = f * (1 + dv)
            ks = np.arange(1, int(min(28, 9000 / ff)) + 1)
            for k in ks: s += np.sin(2 * np.pi * ff * k * t) / k * np.exp(-k / (3 + 9 * swell))
    s = filt(s, 'low', cutoff)
    return s / (len(freqs) * 2) * adsr(d, a, r)

def choir(freqs, d, a=0.8, r=1.2):
    t = tt(d); s = np.zeros(len(t)); vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
    for f in freqs:
        for k in range(1, int(4000 / f)):
            fk = f * k
            w = sum(np.exp(-((fk - F_) / bw) ** 2) * g for F_, bw, g in ((700, 130, 1.0), (1220, 150, 0.5), (2600, 250, 0.25)))
            s += w * np.sin(2 * np.pi * fk * vib * t + k)
    return s / (len(freqs) * 2) * adsr(d, a, r)

def drum(f0=140, f1=48, d=0.9, click=0.4, decay=5):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 18)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * decay)
    s += filt(rng.standard_normal(len(t)), 'low', 3000) * np.exp(-t * 60) * click
    return s

def bell(f, d=4.0):
    t = tt(d); s = np.zeros(len(t))
    for ratio, g, dec in ((0.5, 0.6, 0.6), (1, 1, 0.9), (1.19, 0.6, 1.3), (1.56, 0.5, 1.6), (2.0, 0.4, 1.9), (2.51, 0.3, 2.6), (3.01, 0.2, 3.2)):
        s += g * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * dec)
    return s * adsr(d, 0.003, 0.3) * 0.5

def noise(d): return rng.standard_normal(int(d * SR))
def whoosh(d=0.6, lo=400, hi=3000):
    n = noise(d); t = tt(d)
    s = filt(n, 'band', [lo, hi]) * np.exp(-((t - d * 0.55) / (d * 0.25)) ** 2)
    return s * 0.8

def riser(d, f0=120, f1=900):
    t = tt(d); f = f0 * (f1 / f0) ** (t / d)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / d) ** 2 * 0.5
    s += filt(noise(d), 'high', 1500) * (t / d) ** 3 * 0.35
    return s

def boom(d=3.0, f0=70, f1=28):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 4)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    s += filt(noise(d), 'low', 400) * np.exp(-t * 6) * 0.7
    return s

def roar(d=2.2):
    t = tt(d); env = adsr(d, 0.15, 0.8) * (0.8 + 0.2 * np.sin(2 * np.pi * 9 * t))
    s = filt(noise(d), 'band', [90, 900]) * 1.4
    f = 70 - 25 * t / d
    s += 0.6 * sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 8))
    return np.tanh(s * env * 1.5) * 0.8

def crash(d=2.5):
    t = tt(d)
    s = filt(noise(d), 'band', [200, 6000]) * np.exp(-t * 3) * 0.8
    for k in range(10):
        t0 = rng.uniform(0.05, 1.2); i = int(t0 * SR); m = len(s) - i
        s[i:] += filt(rng.standard_normal(m), 'band', [300, 2500]) * np.exp(-np.arange(m) / SR * 25) * 0.4
    return s + boom(d, 60, 30) * 0.9

def glass(d=1.8):
    t = tt(d); s = filt(noise(d), 'high', 3000) * np.exp(-t * 9) * 0.6
    for k in range(40):
        t0 = rng.uniform(0, 0.6); f = rng.uniform(2200, 7500); i = int(t0 * SR); m = len(s) - i
        tm = np.arange(m) / SR; s[i:] += np.sin(2 * np.pi * f * tm) * np.exp(-tm * rng.uniform(8, 20)) * 0.12
    return s

def wind(d):
    t = tt(d); n = filt(noise(d), 'band', [150, 1400])
    return n * (0.5 + 0.5 * np.sin(2 * np.pi * 0.35 * t) ** 2) * adsr(d, 1.0, 1.0) * 0.5

def chime(d=2.0):
    s = np.zeros(int(d * SR))
    for k, m in enumerate((86, 90, 93, 98)):
        p = pluck(midi(m), d - k * 0.07); i = int(k * 0.07 * SR); s[i:i + len(p)] += p * 0.5
    return s

def fire(d=1.6):
    t = tt(d); return filt(noise(d), 'band', [300, 3500]) * adsr(d, 0.08, 0.5) * (0.7 + 0.3 * np.sin(2 * np.pi * 13 * t)) * 0.5

# ---------------------------------------------------------------- score
CH = {'Dm': (50, 53, 57), 'Bb': (46, 50, 53), 'F': (53, 57, 60), 'C': (48, 52, 55), 'A': (45, 49, 52), 'Gm': (43, 46, 50)}
# Act 1, 0 - 25.8 s: music box over soft chords (90 bpm)
beat = 60 / 90; bar = 4 * beat
prog = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Dm', 'Dm']
for i, c in enumerate(prog):
    t0 = i * bar
    if t0 > 25.4: break
    add(t0, pad([midi(m) for m in CH[c]], bar + 1.0, 0.8, 1.2, 1400), 0.22, 0)
    add(t0, pad([midi(CH[c][0] - 12)], bar + 0.5, 0.3, 0.8, 500), 0.25, 0)
MEL_A = [(0, 74, 1), (1, 77, 0.5), (1.5, 81, 1.5), (3, 79, 1), (4, 77, 0.5), (4.5, 76, 0.5), (5, 74, 2)]
MEL_B = [(0, 72, 1), (1, 74, 0.5), (1.5, 77, 1.5), (3, 76, 1), (4, 74, 1), (5, 69, 1), (6, 74, 2)]
MEL_C = [(0, 77, 1), (1, 76, 0.5), (1.5, 74, 1.5), (3, 72, 1), (4, 70, 1), (5, 69, 2), (7, 73, 1)]
for k, phrase in enumerate((MEL_A, MEL_B, MEL_A, MEL_C, MEL_A)):
    t0 = k * 2 * bar
    for b, m, ln in phrase:
        if t0 + b * beat < 25.4:
            add(t0 + b * beat, pluck(midi(m), ln * beat + 1.0), 0.32, 0.25 * np.sin(b))
# summon chimes and creature moments
for t0 in (0.05, 7.98, 34.4): add(t0, chime(), 0.5, 0.2)
add(13.6, fire(1.4), 0.6, -0.2)
# no light, no sound: a hollow dip
add(17.48, pad([midi(38), midi(45)], 3.5, 0.5, 1.5, 300), 0.35)
# Act 2, 25.8 - 37.7 s: bell, pulse, roar, crash
# the town bell: the user's own bell sound (sfx/bell.wav), peak-matched to the old synth bell
ub, usr = sf.read('sfx/bell.wav'); assert usr == SR, usr
ub = ub if ub.ndim == 1 else ub.mean(1)
add(25.82, ub / np.abs(ub).max() * np.abs(bell(midi(57), 3.5)).max(), 0.55 * 1.3, 0.15)
add(25.82, pad([midi(38), midi(45), midi(50)], 12.2, 1.5, 0.8, 700), 0.4)
pb = 60 / 120
for k in range(int((37.7 - 26.8) / pb)):
    t0 = 26.8 + k * pb; lvl = 0.35 + 0.45 * k / ((37.7 - 26.8) / pb)
    add(t0, drum(110, 50, 0.6, 0.2, 7), lvl * 0.6)
    if t0 > 30.7 and k % 2: add(t0 + pb / 2, drum(180, 90, 0.3, 0.5, 12), lvl * 0.3, 0.3)
add(28.46, roar(2.4), 0.7, -0.1)
add(29.6, boom(2.5, 50, 25), 0.5)
add(32.96, crash(2.8), 0.9, 0.2)
add(34.46, pad([midi(m) for m in (62, 65, 69)], 3.3, 0.4, 0.6, 2500), 0.2)
add(35.98, whoosh(0.9, 500, 4000), 0.5, -0.4); add(36.3, whoosh(0.8, 800, 5000), 0.4, 0.5)
# Act 3, 37.7 - 47.6 s: grab, throw, fall, the words, the crack
add(37.9, boom(1.0, 90, 40), 0.7); add(38.0, roar(1.2), 0.35, 0.3)
add(38.4, whoosh(1.0, 300, 2500), 0.8)
add(39.0, wind(10.5), 0.9)
add(39.98, pad([midi(m) for m in (74, 77, 81)], 4.0, 1.2, 1.5, 3500), 0.12)
add(41.8, riser(3.5, 90, 700), 0.6)
add(43.48, choir([midi(m) for m in (50, 57, 62)], 2.2, 0.6, 0.8), 0.35)
add(45.2, glass(2.0), 0.8)
add(46.1, boom(3.5, 65, 26), 1.0); add(46.1, glass(1.4), 0.5, -0.3)
# Act 4, 47.6 - 57.0 s: the guardian theme (100 bpm, 1 bar per chord)
eb = 60 / 100; ebar = 4 * eb
for i, c in enumerate(('Dm', 'Bb', 'C', 'A')):
    t0 = 47.6 + i * ebar
    add(t0, brass([midi(m) for m in CH[c]] + [midi(CH[c][0] - 12)], ebar + 0.4, 0.2, 0.5), 0.5)
    add(t0, choir([midi(m + 12) for m in CH[c]], ebar + 0.6, 0.5, 0.8), 0.28)
    for b in (0, 2, 3, 3.5):
        add(t0 + b * eb, drum(120, 42, 1.0, 0.5, 4), 0.75 if b == 0 else 0.45, 0.0)
THEME = [(0, 62, 2), (2, 69, 2), (4, 70, 2), (6, 69, 1), (7, 67, 1), (8, 65, 2), (10, 64, 2), (12, 61, 3), (15, 64, 1)]
for b, m, ln in THEME:
    add(47.6 + b * eb, brass([midi(m + 12)], ln * eb + 0.3, 0.08, 0.35, 3500), 0.32, 0.2)
add(49.1, boom(1.5, 90, 45), 0.8)
add(52.46, glass(0.8), 0.25); add(52.46, drum(70, 35, 2.0, 0.2, 1.5), 0.7)
for k in range(8): add(55.4 + k * 0.22, drum(60, 30, 0.5, 0.6, 6), 0.5 * (1 - k / 9), -0.3)
# Act 5, 57.0 - 67.36 s: reflection, the motif returns slowly
sb = 60 / 72; sbar = 4 * sb
for i, c in enumerate(('Dm', 'Bb', 'Gm', 'A')):
    add(57.0 + i * sbar - 0.3, pad([midi(m) for m in CH[c]], sbar + 1.2, 1.0, 1.4, 1200), 0.25)
for b, m, ln in MEL_A + [(b + 8, m, ln) for b, m, ln in MEL_C]:
    if b * sb < 10.2: add(57.1 + b * sb, pluck(midi(m), ln * sb + 1.4, 0.6), 0.28, 0.2)
add(61.34, choir([midi(m) for m in (50, 53, 57)], 6.0, 2.0, 2.0), 0.18)
# Ending, 67.36 s on: drone, heartbeat, last boom on "life"
add(66.9, pad([midi(26), midi(33)], 3.0, 1.0, 1.5, 250), 0.6)
for t0 in (67.4, 67.75, 68.25, 68.6): add(t0, drum(70, 38, 0.5, 0.1, 9), 0.55)
add(68.85, boom(1.0, 60, 26), 0.8); add(68.85, choir([midi(m) for m in (38, 45, 50)], 0.95, 0.05, 0.6), 0.3)
# whoosh on every cut
CUTS = [2.90, 4.56, 7.98, 9.44, 11.66, 15.04, 17.48, 19.46, 21.48, 23.78, 25.82, 28.46, 30.74, 32.60, 34.46, 35.98, 37.74, 38.34,
        39.98, 43.48, 45.26, 47.60, 50.52, 51.74, 52.46, 54.28, 57.04, 59.12, 61.34, 63.72, 67.36]
for c in CUTS: add(c - 0.35, whoosh(0.5, 600, 5000), 0.14, rng.uniform(-0.5, 0.5))

bed = np.stack([L, R], 1)
fade = np.ones(N); nf = int(0.5 * SR); fade[-nf:] = np.linspace(1, 0, nf)
bed *= fade[:, None]
sf.write('music.wav', (bed / max(1e-9, np.abs(bed).max()) * 0.9).astype(np.float32), SR)

# ---------------------------------------------------------------- mix: voice -15 LUFS, bed ducked under it
vo, vsr = sf.read('voice/vo.wav'); assert vsr == SR, vsr
if vo.ndim == 1: vo = np.stack([vo, vo], 1)
vo = np.pad(vo, ((0, max(0, N - len(vo))), (0, 0)))[:N]
meter = pyln.Meter(SR)
vo = pyln.normalize.loudness(vo, meter.integrated_loudness(vo), -15.0)
bed = pyln.normalize.loudness(bed, meter.integrated_loudness(bed), -24.0)
env = np.abs(vo).mean(1)
k = int(0.12 * SR); env = np.convolve(env, np.ones(k) / k, 'same')
talking = np.clip(env / (np.percentile(env[env > 1e-4], 40) + 1e-9), 0, 1)
duck = 1 - 0.55 * np.convolve(talking, np.ones(int(0.25 * SR)) / int(0.25 * SR), 'same')
mix = vo + bed * duck[:, None]
peak = np.abs(mix).max()
if peak > 0.97: mix *= 0.97 / peak
sf.write('voice/mix.wav', mix.astype(np.float32), SR)
print('voice', round(meter.integrated_loudness(vo), 1), 'LUFS | bed', round(meter.integrated_loudness(bed), 1),
      'LUFS | mix', round(meter.integrated_loudness(mix), 1), 'LUFS | peak', round(float(np.abs(mix).max()), 3))
