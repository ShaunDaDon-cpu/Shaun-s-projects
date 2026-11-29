"""Original score + SFX for Nugget Kid, synthesized from scratch with numpy.
Cue times come from timeline.json (exported from timeline.js)."""
import json, sys, wave
import numpy as np

SR = 48000
shots = {str(s['id']): s for s in json.load(open('timeline.json'))['shots']}
TOTAL = json.load(open('timeline.json'))['total']
N = int((TOTAL + 0.5) * SR)
L = np.zeros(N); R = np.zeros(N)
rs = np.random.RandomState(7)

def T(shot, off=0.0): return shots[str(shot)]['t0'] + off
def END(shot): s = shots[str(shot)]; return s['t0'] + s['d']
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(d * SR)) / SR

def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or len(sig) == 0: return
    if i < 0: sig = sig[-i:]; i = 0
    n = min(len(sig), N - i)
    lg = gain * np.sqrt(0.5 * (1 - pan)); rg = gain * np.sqrt(0.5 * (1 + pan))
    L[i:i + n] += sig[:n] * lg; R[i:i + n] += sig[:n] * rg

def env(n, a=0.005, d=0.1, s=0.7, r=0.1, dur=None):
    t = np.arange(n) / SR; dur = dur or n / SR
    e = np.interp(t, [0, a, a + d, max(a + d, dur - r), dur], [0, 1, s, s, 0])
    return e

def fft_filter(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(f)
    if lo: m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: m *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * m, len(x))

def noise(d): return rs.uniform(-1, 1, int(d * SR))

# ---------------- instruments ----------------
def marimba(m, d=0.35):
    t = tt(d); f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 3.9 * t) * np.exp(-t * 40)) * np.exp(-t * 9) * 0.6

def pluckbass(m, d=0.3):
    t = tt(d); f = hz(m)
    w = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    return (w + 0.3 * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t * 6) * env(len(t), 0.003, 0.05, 0.9, 0.04)

def square(m, d, vib=0.0, duty=0.5):
    t = tt(d); f = hz(m) * (1 + vib * np.sin(2 * np.pi * 5.5 * t) * np.clip(t * 3, 0, 1))
    ph = np.cumsum(f) / SR
    w = np.where((ph % 1) < duty, 1.0, -1.0)
    return fft_filter(w, hi=3500) * env(len(t), 0.01, 0.08, 0.6, 0.05) * 0.35

def saw(m, d, det=0.0):
    t = tt(d); f = hz(m)
    ph = (f * (1 + det) * t) % 1
    return 2 * ph - 1

def brass(m, d, bright=2500):
    t = tt(d)
    w = saw(m, d) + saw(m, d, 0.004) * 0.7
    w = fft_filter(w, hi=bright) * env(len(t), 0.03, 0.1, 0.75, 0.08)
    return w * 0.3

def pad(ms, d, bright=1800):
    t = tt(d); w = np.zeros(len(t))
    for m in ms:
        for det in (-0.006, 0, 0.007): w += saw(m, d, det)
    w = fft_filter(w, hi=bright) * env(len(t), 0.4, 0.2, 0.8, 0.6)
    return w * 0.08

def choir(ms, d):
    t = tt(d); w = np.zeros(len(t))
    for m in ms:
        f = hz(m)
        for k, a in ((1, 1), (2, .5), (3, .35), (4, .2), (5, .12)):
            w += a * np.sin(2 * np.pi * f * k * t * (1 + 0.003 * np.sin(2 * np.pi * 4.8 * t + m)))
    w = fft_filter(w, lo=200, hi=3000)
    return w * env(len(t), 0.25, 0.2, 0.8, 0.5) * 0.06

def power(m, d):  # distorted power chord
    t = tt(d); w = saw(m - 12, d) + saw(m - 5, d) + saw(m, d, .003)
    w = np.tanh(w * 2.5); w = fft_filter(w, hi=2800)
    return w * env(len(t), 0.005, 0.1, 0.7, 0.05) * 0.22

def piano(m, d=1.2):
    t = tt(d); f = hz(m)
    w = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2 + k)) for k, a in ((1, 1), (2, .4), (3, .2), (4, .1)))
    return w * env(len(t), 0.002, 0.05, 1, 0.1) * 0.45

def bell(m, d=0.6):
    t = tt(d); f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t)) * np.exp(-t * 7) * 0.3

# drums
def kick(g=1.0):
    t = tt(0.35); f = 45 + 110 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * g

def snare(g=1.0):
    t = tt(0.22); n = fft_filter(noise(0.22), lo=1500, hi=9000)
    return (n * 0.7 + 0.5 * np.sin(2 * np.pi * 190 * t)) * np.exp(-t * 22) * g

def hat(g=1.0, d=0.05):
    t = tt(d); return fft_filter(noise(d), lo=7000) * np.exp(-t * 80) * 0.5 * g

def clap(g=1.0):
    t = tt(0.2); n = fft_filter(noise(0.2), lo=900, hi=5000)
    e = np.exp(-t * 30) + 0.6 * np.exp(-np.maximum(t - 0.012, 0) * 30) * (t > .012) + 0.5 * np.exp(-np.maximum(t - .024, 0) * 25) * (t > .024)
    return n * e * 0.6 * g

def crash(d=1.6, g=1.0):
    t = tt(d); return fft_filter(noise(d), lo=4000) * np.exp(-t * 2.6) * 0.45 * g

def timp(m=36, g=1.0, d=1.0):
    t = tt(d); f = hz(m) * (1 + 0.03 * np.exp(-t * 8))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * fft_filter(noise(d), hi=400) * np.exp(-t * 20)) * np.exp(-t * 3.5) * g

# sfx
def pop(f0=500, g=1.0):
    t = tt(0.09); f = f0 + 900 * t / 0.09
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * 0.5 * g

def sparkle(t0, base=84, n=6, gap=0.045, g=0.5):
    for i in range(n): add(bell(base + [0, 4, 7, 12, 16, 19, 24][i % 7], 0.5), t0 + i * gap, g, pan=(-.5 + i / n))

def whoosh(d=0.4, g=1.0, up=True):
    t = tt(d); x = noise(d)
    lo = np.linspace(300, 3000, 6)
    out = np.zeros_like(x)
    seg = len(x) // 6
    for i in range(6):
        c = lo[i] if up else lo[5 - i]
        out[i * seg:(i + 1) * seg] = fft_filter(x, lo=c * .6, hi=c * 1.6)[i * seg:(i + 1) * seg]
    return out * np.sin(np.pi * t / d) ** 2 * 0.9 * g

def clang(g=1.0):
    t = tt(1.2); w = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * dcy) for f, dcy in ((523, 3), (1187, 4), (1730, 5), (2650, 7), (3420, 8)))
    return (w * 0.25 + fft_filter(noise(1.2), lo=2000) * np.exp(-t * 30)) * g

def bonk(m=72, g=1.0):
    t = tt(0.15); return (np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m) * 2.3 * t)) * np.exp(-t * 40) * 0.6 * g

def boom(d=2.5, g=1.0):
    t = tt(d)
    sub = np.sin(2 * np.pi * np.cumsum(30 + 60 * np.exp(-t * 4)) / SR) * np.exp(-t * 1.6)
    n = fft_filter(noise(d), hi=1200) * np.exp(-t * 2.2)
    crack = fft_filter(noise(d), lo=2000) * np.exp(-t * 18)
    return np.tanh((sub * 1.2 + n * 1.4 + crack * .8) * 1.5) * g

def rumble(d, g=1.0):
    t = tt(d); n = fft_filter(noise(d), hi=180)
    return n / (np.abs(n).max() + 1e-9) * np.clip(t / d * 1.3, 0, 1) * g

def rattle(d, rate=28, g=1.0):
    t = tt(d); n = fft_filter(noise(d), lo=800, hi=5000)
    return n * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * rate * t))) * 0.4 * g

def hiss(d, g=1.0):
    t = tt(d); return fft_filter(noise(d), lo=3000) * env(len(t), 0.05, .1, .8, .3) * 0.35 * g

def growl(d=1.2, g=1.0):
    t = tt(d); f = 55 + 15 * np.sin(2 * np.pi * 3 * t) + 10 * np.sin(2 * np.pi * 7.3 * t)
    w = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 3) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * t))
    return fft_filter(w, hi=600) * env(len(t), .08, .1, .9, .3) * 0.8 * g

def whisper(d=0.8, g=1.0):  # breathy "boo-yah" shape
    t = tt(d); n = noise(d)
    a = fft_filter(n, lo=500, hi=1400) * np.exp(-((t - .2) / .12) ** 2)
    b = fft_filter(n, lo=900, hi=2600) * np.exp(-((t - .5) / .15) ** 2)
    return (a + b) * 0.5 * g

def scratch(g=1.0):
    t = tt(0.45); f = 900 * (1 - t / .45) ** 2 + 100
    w = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + fft_filter(noise(.45), lo=1000, hi=4000) * 0.4
    return w * np.exp(-t * 4) * g

def tape_stop(sig_len=0.6, g=1.0, m=48):
    t = tt(sig_len); f = hz(m) * (1 - t / sig_len) ** 2
    return np.tanh(saw(0, sig_len) * 0 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 2) * (1 - t / sig_len) * 0.4 * g

def sad_trombone(t0, base=55, g=1.0, short=False):
    notes = [base + 7, base + 6, base + 5, base + 4]
    durs = [.28, .28, .28, .9] if not short else [.16, .16, .16, .5]
    tcur = t0
    for i, (m, d) in enumerate(zip(notes, durs)):
        vib = 0.03 if i == 3 else 0.008
        t = tt(d); f = hz(m) * (1 + vib * np.sin(2 * np.pi * 6 * t) * np.clip(t * 4, 0, 1))
        w = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 2.2 + 0.6 * np.sin(4 * np.pi * np.cumsum(f) / SR))
        w = fft_filter(w, hi=1600) * env(len(t), .03, .05, .8, .08)
        add(w * 0.35, tcur, g); tcur += d

def cheer(d=2.0, g=1.0):
    t = tt(d); x = np.zeros(len(t))
    for k in range(10):
        n = fft_filter(noise(d), lo=400 + k * 90, hi=1800 + k * 150)
        x += n * (0.6 + 0.4 * np.sin(2 * np.pi * (3 + k * .7) * t + k))
    return x / 10 * env(len(t), .05, .2, .8, .8) * 2.2 * g

def chomp(g=1.0):
    t = tt(0.18); return (fft_filter(noise(.18), lo=300, hi=2500) * np.exp(-t * 25) + np.sin(2 * np.pi * 120 * t) * np.exp(-t * 30)) * 0.8 * g

def yelp(g=1.0):
    t = tt(0.5); f = 500 + 900 * np.sin(np.pi * t / .5)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), .01, .05, .8, .1) * 0.25 * g

def slam(g=1.0):
    t = tt(0.6)
    return np.tanh((np.sin(2 * np.pi * np.cumsum(60 + 80 * np.exp(-t * 20)) / SR) * np.exp(-t * 9) + fft_filter(noise(.6), hi=2500) * np.exp(-t * 25)) * 2) * g

def zap(d=0.35, g=1.0):
    t = tt(d); return np.sign(np.sin(2 * np.pi * 120 * t)) * fft_filter(noise(d), lo=2000) * (rs.rand(len(t)) > .6) * 0.3 * g

def cricket(t0, n=3, g=0.4):
    for k in range(n):
        for j in range(3):
            t = tt(.03); add(np.sin(2 * np.pi * 4300 * t) * np.sin(np.pi * t / .03) * g, t0 + k * .45 + j * .05, 1, pan=.4)

# ---------------- music helpers ----------------
def drums(t0, t1, bpm=120, style='pop', g=1.0):
    b = 60 / bpm; t = t0; i = 0
    while t < t1 - 0.01:
        beat = i % 4
        if style == 'pop':
            if beat in (0, 2): add(kick(), t, .8 * g)
            if beat in (1, 3): add(clap(), t, .55 * g)
            add(hat(), t + b / 2, .35 * g, .3)
        elif style == 'rock':
            add(kick(), t, .9 * g); add(kick(), t + b / 2, .5 * g) if beat == 3 else None
            if beat in (1, 3): add(snare(), t, .7 * g)
            add(hat(), t, .3 * g, .3); add(hat(), t + b / 2, .25 * g, .3)
        elif style == 'action':
            add(kick(), t, .9 * g); add(kick(), t + b * .75, .5 * g)
            if beat in (1, 3): add(snare(), t, .75 * g)
            for k in range(4): add(hat(d=.03), t + k * b / 4, (.3 if k % 2 == 0 else .18) * g, .3)
        elif style == 'march':
            add(kick(), t, .7 * g)
            if beat in (1, 3): add(snare(), t, .45 * g); add(snare(), t + b * .75, .2 * g)
        t += b; i += 1

def melody(t0, notes, bpm, inst, g=1.0, t1=None, pan=0.0):
    b = 60 / bpm; t = t0
    for m, beats in notes:
        if t1 and t >= t1: break
        d = beats * b
        if m is not None: add(inst(m, min(d * 1.1, (t1 - t) if t1 else d * 1.1)), t, g, pan)
        t += d
    return t

def loop_melody(t0, t1, notes, bpm, inst, g=1.0, pan=0.0):
    t = t0
    while t < t1 - 0.05: t = melody(t, notes, bpm, inst, g, t1, pan)

# progression C - Am - F - G, one bar each (4 beats)
PROG = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]]
def bass_line(t0, t1, bpm, g=1.0, root_off=0, pattern=(0, 7, 12, 7)):
    b = 60 / bpm; t = t0; bar = 0
    while t < t1 - 0.05:
        r = PROG[bar % 4][0] - 12 + root_off
        for k, iv in enumerate(pattern):
            if t + k * b < t1: add(pluckbass(r + iv, b * .9), t + k * b, .55 * g)
        t += 4 * b; bar += 1

def chords(t0, t1, bpm, inst, g=1.0, beats=4):
    b = 60 / bpm; t = t0; bar = 0
    while t < t1 - 0.05:
        ms = [m + 12 for m in PROG[bar % 4]]
        d = min(beats * b, t1 - t)
        add(inst(ms, d) if inst is pad or inst is choir else sum(inst(m, d) for m in ms), t, g)
        t += beats * b; bar += 1

# main theme (C major), 2 bars per phrase, in beats
THEME = [(76, .5), (79, .5), (81, .5), (79, .5), (76, .5), (74, .5), (72, 1),
         (74, .5), (76, .5), (79, .5), (76, .5), (74, 1), (None, 1),
         (76, .5), (79, .5), (81, .5), (84, .5), (81, .5), (79, .5), (76, 1),
         (74, .5), (76, .5), (74, .5), (71, .5), (72, 1.5), (None, .5)]
TAUNT = [(79, .75), (76, .25), (81, .5), (79, .5), (76, 1)]  # sol-mi-la-sol-mi playground chant
MONTAGE = [(69, .5), (69, .25), (72, .25), (74, .5), (76, 1), (None, .5), (76, .5), (74, .25), (72, .25), (74, 1.5), (None, .5)]
ACTION = [(60, .25), (60, .25), (63, .25), (60, .25), (65, .25), (60, .25), (67, .25), (66, .25)]

def fade_region(t0, t1, fade=0.08):  # duck everything after t0 to zero by t0+fade (for hard cuts)
    i0, i1 = int(t0 * SR), int(min(t1, TOTAL + .5) * SR)
    nf = int(fade * SR)
    ramp = np.linspace(1, 0, nf)
    for ch in (L, R):
        ch[i0:i0 + nf] *= ramp[:len(ch[i0:i0 + nf])]
        ch[i0 + nf:i1] = 0

# ================== SCORE ==================
BPM = 120
# A: town theme (shots 1-2)
a0, a1 = 0.0, T(3)
drums(a0, a1, BPM, 'pop', .9); bass_line(a0, a1, BPM); chords(a0, a1, BPM, pad, .8)
loop_melody(a0 + 0.0, a1, THEME, BPM, marimba, 1.0, .15)
add(crash(1.2, .6), 0.0, .5)
# hits for the rule: sandwich pop
add(pop(600), T(1, .72), .8); sparkle(T(1, .75), 88, 5, .04, .35); add(bonk(84), T(1, 1.15), .4)
for o in (.7, 1.25, 1.75): add(pop(700), T(2, o), .5); sparkle(T(2, o), 91, 3, .03, .25)
add(bonk(60, 1), T(2, 2.45), .5); sparkle(T(2, 2.45), 93, 4, .03, .3)  # dog
fade_region(a1, a1)
# "Except me." sad trombone
sad_trombone(T(3, .1), 50, .9, short=True)
# B1: shots 4-6 — quirky minor-ish version
b0, b1 = T(4), T(7)
drums(b0, b1, BPM, 'march', .6)
bass_line(b0, b1, BPM, .8, pattern=(0, 0, 7, 0))
melody(T(4, .25), [(72, .5), (76, .5), (79, 1)], BPM, square, .5)  # hopeful booyah rise
add(pop(400), T(4, 1.0), .7)
for i in range(6): add(bonk(76 + (i % 3) * 2, .6), T(4, 1.0 + i * .05), .5)
add(pop(300), T(5, .1), .4)
sad_trombone(T(5, 1.6), 46, .5, short=True)
loop_melody(T(6), b1, TAUNT, BPM * 1.1, marimba, 1.0, -.2)
add(clap(.8), T(6, .3), .5); add(clap(.8), T(6, .9), .5); add(clap(.8), T(6, 1.5), .5)
# C: training montage (shots 7-10 until lights cut)
c0, ccut = T(7), T(10, 2.0)
drums(c0, ccut, 128, 'rock', .95)
b = 60 / 128; t = c0; bar = 0
while t < ccut - .05:
    for k, m in enumerate([57, 57, 55, 55, 53, 53, 55, 55][bar % 2 * 4: bar % 2 * 4 + 4]):
        if t + k * b < ccut: add(power(m + 12, b * .95), t + k * b, .8)
    t += 4 * b; bar += 1
loop_melody(c0, ccut, MONTAGE, 128, lambda m, d: brass(m, d, 3000), .9, .1)
add(whoosh(.5, .7), T(7, -.2), .6)
add(bonk(70), T(8, 1.25), .9); add(pop(350), T(8, 1.27), .6)
for i in range(6): add(bonk(74 + i, .5), T(8, 1.3 + i * .03), .4)
add(pop(380), T(9, .8), .6)
for i in range(6): add(bonk(76 - i, .5), T(9, .82 + i * .03), .4)
add(whoosh(.9, .8), T(10, 1.0), .6)  # riser into the big pose
fade_region(ccut, ccut + 0.01)
add(tape_stop(.55, 1.0, 50), ccut - .02, .9)
for i in range(12): add(bonk(70 + (i * 5) % 9, .7), T(10, 2.05 + i * .025), .45)
sad_trombone(T(10, 2.85), 43, .55, short=True)
# D: festival (11-12), countdown (13), BOOYAH (14)
d0, d1 = T(11), T(13)
add(crash(1.5, .8), d0, .7)
drums(d0, d1, BPM, 'pop', 1.0); bass_line(d0, d1, BPM, 1.0); chords(d0, d1, BPM, pad, 1.0)
loop_melody(d0, d1, THEME, BPM, lambda m, d: brass(m, d, 3200), 1.0, .1)
loop_melody(d0, d1, [(m + 12 if m else None, b_) for m, b_ in THEME], BPM, marimba, .35, -.3)
add(cheer(d1 - d0, .25), d0, .5)
# countdown: drumroll + timpani hits
t = T(13); roll_end = T(14)
k = 0
while t < roll_end - .02:
    add(snare(.3 + .7 * (t - T(13)) / (roll_end - T(13))), t, .45); t += 0.045; k += 1
for i, o in enumerate((0, .72, 1.44)): add(timp(43 + i * 2, 1.0, .7), T(13, o), .9); add(bell(79 + i * 2, .5), T(13, o), .3)
add(whoosh(.6, .8), T(14, -.55), .5)
# BOOYAH stab
for m in (48, 55, 60, 64, 67, 72): add(brass(m, 1.3, 4000), T(14), .7)
add(crash(2.0, 1.0), T(14), .9); add(kick(1.2), T(14), 1.0); add(cheer(1.8, 1.0), T(14), .9)
# E: machine shakes, smokes, explodes
e0 = T(15)
add(rumble(T(17, .12) - e0, .9), e0, .7)
add(rattle(T(17, .12) - e0, 26, 1.0), e0, .5)
for i in range(int((T(17) - e0) / .25)): add(square(83 if i % 2 == 0 else 80, .18), e0 + i * .25, .25)  # alarm beeps
add(hiss(T(17) - T(16), 1.2), T(16), .8)
t = e0
while t < T(17, .1):  # tension string tremolo cluster
    for m in (59, 60, 66): add(brass(m + int((t - e0) * 2), .07, 1800) * .5, t, .5)
    t += 0.07
fade_region(T(17, .1), T(17, .12))
add(boom(3.0, 1.0), T(17, .12), 1.0)
for i in range(10): add(bonk(88 + (i * 7) % 12, .3), T(17, .5 + i * .09), .25, pan=(-.6 + i * .12))
# F: aftermath — wind, sparse sad piano, crickets
f0 = T(18)
wind_d = T(23) - f0
add(fft_filter(noise(wind_d), lo=200, hi=900) * env(int(wind_d * SR), .5, .1, .8, .8) * (0.6 + 0.4 * np.sin(2 * np.pi * .3 * tt(wind_d))) * .25, f0, .8)
for i, m in enumerate((63, 62, 60, 55)): add(piano(m, 1.6), T(18, .3 + i * .45), .6)
cricket(T(19, .4), 3); cricket(T(19, 1.8), 2)
add(growl(1.25, 1.0), T(20, .45), .9)
add(whisper(.75, 1.0), T(20, 2.25), .9)
add(choir([60, 64, 67, 71, 76], T(22) - T(21) + .4), T(21), 1.0); sparkle(T(21, .05), 96, 7, .05, .3); sparkle(T(21, .9), 93, 5, .06, .2)
add(scratch(1.0), T(22, .05), .9)
add(timp(36, 1.2, 1.2), T(22, .3), 1.0); add(timp(35, 1.2, 1.4), T(22, .8), 1.0)
# G: mayor decree — ominous
g0 = T(23)
add(pad([36, 43, 48, 51], T(24) - g0 + .2, 900) * 2.0, g0, 1.0)
for o in (0, .9): add(timp(31, .7, 1.0), T(23, o), .7)
for m in (36, 43, 48, 51, 55): add(brass(m, 1.6, 2200), T(23, 1.3), .55)
add(crash(1.5, .6), T(23, 1.3), .5)
# H: fight (24-31) — action cue in C minor
h0, h1 = T(24), T(32)
drums(h0, h1, 150, 'action', .75)
loop_melody(h0, h1, ACTION, 150, lambda m, d: pluckbass(m - 12, d), .55)
bb = 60 / 150; t = h0; bar = 0
while t < h1 - .05:
    root = [48, 48, 44, 46][bar % 4]
    for k in range(4):
        if t + k * bb < h1: add(sum(brass(m, bb * .45, 3000) for m in (root + 12, root + 15, root + 19)), t + k * bb, .16 if k % 2 == 0 else .09)
    t += 4 * bb; bar += 1
add(cheer(1.8, .5), h0, .6)
add(whoosh(.35, 1.0), T(25, .4), .9, pan=.6); add(clang(1.0), T(25, 1.05), .9, pan=-.4)
for m in (60, 64, 67, 72): add(brass(m, .9, 4000), T(26), .55)  # mom hero sting
add(rattle(.6, 18, .8), T(27, .2), .5)
add(slam(.6), T(28, 1.4), .3)
for i, o in enumerate((.45, 1.0, 1.55)):
    add(whoosh(.25, .9), T(29, o - .2), .6); add(bonk(52 + i * 3, 1.0), T(29, o), .9); add(kick(1.1), T(29, o), .7); add(snare(1.0), T(29, o), .6)
for o in (.22, .3, .36): add(fft_filter(noise(.04), lo=2500) * np.exp(-tt(.04) * 120), T(30, o), .8)  # neck crack
add(chomp(1.0), T(31, .45), 1.0); add(yelp(1.0), T(31, .55), .8)
fade_region(h1 - .06, h1)
# I: sister "...booyah" — near silence, one cricket
cricket(T(32, .55), 1, .3)
add(whisper(.6, .7), T(32, .25), .6)
# J: ending — triumphant reprise
j0, jcut = T(33), T(37, .9)
add(crash(1.5, .9), j0, .8)
drums(j0, T(36), BPM, 'pop', 1.0); bass_line(j0, T(36), BPM, 1.0); chords(j0, T(36), BPM, pad, 1.0)
loop_melody(j0, T(36), THEME, BPM, lambda m, d: brass(m, d, 3500), 1.0, .1)
loop_melody(j0, T(36), THEME, BPM, marimba, .5, -.3)
add(zap(.3, 1.0), T(34, .3), .5); sparkle(T(34, .6), 91, 6, .05, .4)
# mayor's sweet request: soft marimba only
loop_melody(T(36), jcut, [(76, .5), (79, .5), (81, 1), (79, 1), (76, 1)], 100, marimba, .7)
add(pad([60, 64, 67], jcut - T(36), 1400), T(36), .9)
fade_region(jcut, jcut + .01)
add(slam(1.0), jcut, 1.0); add(crash(1.0, .5), jcut, .4)
# end card ta-da
endt = shots['end']['t0']
for i, m in enumerate((60, 64, 67)): add(brass(m + 12, .14, 4000), endt + .1 + i * .1, .6)
for m in (60, 64, 67, 72): add(brass(m + 12, 1.4, 4200), endt + .42, .6)
add(crash(1.6, .8), endt + .42, .7); add(kick(1.1), endt + .42, .8)

# ---------------- master ----------------
mix = np.stack([L, R], 1)
mix = fft_filter(mix[:, 0], lo=25)[:, None] * [1, 0] + fft_filter(mix[:, 1], lo=25)[:, None] * [0, 1]
peak = np.abs(mix).max(); mix = mix / peak * 1.6
mix = np.tanh(mix) * 0.89
fo = int(0.3 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
pcm = (mix * 32767).astype(np.int16)
with wave.open('soundtrack.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote soundtrack.wav', len(pcm) / SR, 's')
