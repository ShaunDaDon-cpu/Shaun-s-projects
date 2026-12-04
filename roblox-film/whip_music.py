"""Whip Town: original bouncy soundtrack + SFX, synthesized from scratch, then mixed with the voice lines.
Reads build/timing.json, writes build/mix.wav (48 kHz stereo)."""
import json, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, "build", os.environ["FILM"]) if os.environ.get("FILM") else os.path.join(HERE, "build")
SR = 48000
tm = json.load(open(os.path.join(B, "timing.json")))
TOTAL = tm["total"] + 0.3
N = int(TOTAL * SR)
music = np.zeros((N, 2))
sfx = np.zeros((N, 2))
vo = np.zeros(N)
rng = np.random.default_rng(7)
shots = {s["id"]: s for s in tm["shots"]}
st = lambda i: shots[i]["start"]


def wt(i, word, nth=0):
    n = 0
    for x in shots[i]["words"]:
        if "".join(c for c in x["w"].lower() if c.isalnum() or c in "'-") == word:
            if n == nth:
                return x["s"]
            n += 1
    return shots[i]["start"]


def mtof(m): return 440 * 2 ** ((m - 69) / 12)


def add(buf, t, sig, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= len(buf) or i + len(sig) <= 0:
        return
    if i < 0:
        sig = sig[-i:]; i = 0
    sig = sig[: len(buf) - i]
    if buf.ndim == 1:
        buf[i:i + len(sig)] += sig * gain
    else:
        buf[i:i + len(sig), 0] += sig * gain * (1 - max(0, pan))
        buf[i:i + len(sig), 1] += sig * gain * (1 + min(0, pan))


def tt(d): return np.arange(int(d * SR)) / SR


def env(t, a=0.005, r=0.2, d=None):
    e = np.minimum(1, t / a) * np.exp(-t / r)
    if d is not None:
        e *= np.clip((d - t) / 0.03, 0, 1)
    return e


# ---------- instruments ----------
def pluck(f, d=0.5, bright=1.0):
    t = tt(d); s = sum((1 / k ** 1.3) * np.sin(2 * np.pi * k * f * t) * np.exp(-t * (4 + k * 3 / bright)) for k in range(1, 7))
    return s * np.minimum(1, t / 0.003) * 0.5


def marimba(f, d=0.6):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 18)) * np.exp(-t * 6) * np.minimum(1, t / 0.002) * 0.6


def piano(f, d=1.6):
    t = tt(d); s = 0
    for k, a in [(1, 1), (2, 0.45), (3, 0.22), (4, 0.12), (5, 0.06)]:
        s = s + a * np.sin(2 * np.pi * k * f * 1.0007 ** k * t) * np.exp(-t * (1.6 + k * 0.9))
    return s * np.minimum(1, t / 0.004) * np.clip((d - t) / 0.1, 0, 1) * 0.45


def bass(f, d=0.4, saw=False):
    t = tt(d)
    if saw:
        s = sum((1 / k) * np.sin(2 * np.pi * k * f * t) * np.exp(-t * k * 1.5) for k in range(1, 9))
    else:
        s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return s * env(t, 0.004, d * 0.7, d) * 0.6


def pad(freqs, d, att=0.6):
    t = tt(d); s = 0
    for f in freqs:
        for det in (-0.08, 0.0, 0.07):
            ff = f * 2 ** (det / 12)
            s = s + sum((1 / k ** 1.6) * np.sin(2 * np.pi * k * ff * t + k) for k in range(1, 6))
    e = np.minimum(1, t / att) * np.clip((d - t) / 0.5, 0, 1)
    return s * e / (len(freqs) * 3) * 0.5


def lead(f, d=0.25):
    t = tt(d); s = sum((1 / k) * np.sin(2 * np.pi * k * f * t) for k in range(1, 10)) + sum((1 / k) * np.sin(2 * np.pi * k * f * 1.006 * t) for k in range(1, 10))
    return s * env(t, 0.005, d * 0.6, d) * 0.22


def kick(d=0.45):
    t = tt(d); f = 45 + 110 * np.exp(-t * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7) * 1.0


def clap(d=0.25):
    t = tt(d); n = rng.standard_normal(len(t)); n = np.diff(np.concatenate([[0], n]))
    return (n * 0.5 * np.exp(-t * 22) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)) * 0.5


def hat(d=0.06):
    t = tt(d); n = rng.standard_normal(len(t)); n = np.diff(np.concatenate([[0], n]))
    return n * np.exp(-t * 60) * 0.18


def noise_sweep(d, f0, f1, gain=0.5):
    """filtered-noise whoosh via moving average of varying width"""
    t = tt(d); n = rng.standard_normal(len(t))
    out = np.zeros_like(n); y = 0.0
    a = np.exp(-2 * np.pi * np.geomspace(f0, f1, len(t)) / SR)
    for i in range(len(n)):
        y = a[i] * y + (1 - a[i]) * n[i]; out[i] = y
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return out / (np.abs(out).max() + 1e-9) * e * gain


# ---------- chords ----------
C, Am, F, G, Dm, E = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59]

# ---------- SFX ----------
def ding():
    t = tt(1.2); return (np.sin(2 * np.pi * 1568 * t) + 0.6 * np.sin(2 * np.pi * 2093 * t) + 0.3 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-t * 4) * 0.3


def chaching():
    s = np.concatenate([clap(0.08) * 0.8, np.zeros(int(0.05 * SR))]); d = ding()
    out = np.zeros(len(d) + len(s)); out[:len(s)] += s; out[len(s):] += d; return out


def pop():
    t = tt(0.15); f = 400 + 900 * np.exp(-t * 30); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 25) * 0.4


def boom():
    t = tt(1.4); f = 30 + 70 * np.exp(-t * 6); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.5) + noise_sweep(1.4, 2000, 100, 0.3)) * 0.8


def sting():
    t = tt(1.0); s = sum(np.sin(2 * np.pi * mtof(n) * t) + 0.3 * np.sin(4 * np.pi * mtof(n) * t) for n in (43, 46, 50))
    return s * env(t, 0.01, 0.5) * 0.25


def buzzer(d=1.0):
    t = tt(d); s = np.sign(np.sin(2 * np.pi * 110 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 116 * t)) * 0.5
    gate = (np.floor(t * 6) % 2 == 0).astype(float)
    return s * gate * 0.12


def engine(d=2.2):
    t = tt(d); f = 70 + 60 * np.tanh((t - d * 0.45) * 3) + 40
    s = sum((1 / k) * np.sin(2 * np.pi * k * np.cumsum(f) / SR) for k in range(1, 8))
    return s * np.exp(-((t - d * 0.45) ** 2) / 0.35) * 0.35


def twinkle():
    out = np.zeros(int(1.2 * SR))
    for i, n in enumerate([84, 88, 91, 96]):
        s = marimba(mtof(n), 0.6); j = int(i * 0.09 * SR); out[j:j + len(s)] += s[: len(out) - j]
    return out * 0.5


def paper():
    t = tt(0.9); n = rng.standard_normal(len(t)); return n * np.exp(-t * 4) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t)) * 0.15


def whoosh(d=0.6, g=0.5): return noise_sweep(d, 400, 4000, g)




# ================= AURA POINTS SCORE (original, calm lo-fi) =================
Fm7, Em7, Dm7, Cm7_ = [53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]
def rhodes(f, d=1.8):
    t = tt(d); s = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 3) + 0.12 * np.sin(2 * np.pi * 3.01 * f * t) * np.exp(-t * 6))
    trem = 1 + 0.12 * np.sin(2 * np.pi * 4.5 * t)
    return s * trem * np.minimum(1, t / 0.01) * np.exp(-t * 0.9) * np.clip((d - t) / 0.15, 0, 1) * 0.3
def snare(d=0.25):
    t = tt(d); n = rng.standard_normal(len(t)); return (n * np.exp(-t * 18) * 0.35 + np.sin(2 * np.pi * 180 * t) * np.exp(-t * 25) * 0.3)
def lofi(t0, t1, bpm=82, prog=None, gain=1.0, mel=None, drums=True):
    bt = 60 / bpm; prog = prog or [Fm7, Em7, Dm7, Cm7_]; t = t0; bar = 0; sw = bt * 0.08
    while t < t1 - 0.05:
        ch = prog[bar % len(prog)]
        for n in ch: add(music, t, rhodes(mtof(n), min(4 * bt, t1 - t + 0.3)), 0.28 * gain, -0.15)
        add(music, t, bass(mtof(ch[0] - 24), 2 * bt * 0.9), 0.55 * gain); add(music, t + 2.5 * bt, bass(mtof(ch[0] - 24), bt * 0.9), 0.4 * gain)
        if drums:
            for b in range(4):
                tb = t + b * bt
                if tb >= t1: break
                if b in (0,) or (b == 2 and bar % 2 == 0): add(music, tb, kick(0.4), 0.55 * gain)
                if b == 3 and bar % 2: add(music, tb + bt / 2 + sw, kick(0.3), 0.35 * gain)
                if b in (1, 3): add(music, tb, snare(), 0.4 * gain, 0.1)
                for h in range(2): add(music, tb + h * (bt / 2 + (sw if h else 0)), hat(), 0.3 * gain, -0.25)
        if mel:
            for k, n in enumerate(mel[bar % len(mel)]):
                tn = t + k * bt / 2
                if n and tn < t1 - 0.1: add(music, tn, marimba(mtof(n), 0.5), 0.3 * gain, 0.2)
        bar += 1; t += 4 * bt
def sadpiano(t0, t1, gain=1.0):
    bt = 60 / 70; t = t0; bar = 0; prog = [Dm7, Fm7, Cm7_, Em7]
    while t < t1 - 0.1:
        ch = prog[bar % 4]; d = min(4 * bt, t1 - t + 0.4)
        add(music, t, pad([mtof(n) for n in ch], d + 0.4, 0.5), 0.3 * gain)
        for k, n in enumerate([ch[0] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12]):
            if t + k * bt < t1 - 0.2: add(music, t + k * bt, piano(mtof(n), 1.8), 0.34 * gain, 0.2)
        bar += 1; t += 4 * bt
def drone(t0, t1, gain=0.3, root=50):
    d = t1 - t0 + 0.3; tc = tt(d)
    s = sum(a * np.sin(2 * np.pi * mtof(root + iv) * tc * (1 + 0.002 * np.sin(2 * np.pi * 0.3 * tc))) for iv, a in ((0, 1), (7, 0.5), (13, 0.25), (24, 0.2)))
    add(music, t0, s * np.minimum(1, tc / 0.8) * np.clip((d - tc) / 0.4, 0, 1) * gain, 1.0)
def fanfare(t0, g=0.7):
    for k, (n, l) in enumerate([(67, 0.16), (67, 0.16), (72, 0.16), (76, 0.9)]):
        add(music, t0 + [0, 0.18, 0.36, 0.56][k], sum(lead(mtof(m), l) for m in (n, n + 4, n + 7)), g)
    add(music, t0 + 0.56, pad([mtof(n) for n in (60, 64, 67, 72, 76)], 2.6, 0.05), 0.5)
def crackle(t0, t1, g=0.05):
    n = int((t1 - t0) * SR); c = np.zeros(n); idx = rng.integers(0, n, int((t1 - t0) * 30)); c[idx] = rng.standard_normal(len(idx))
    add(music, t0, np.convolve(c, np.exp(-np.arange(60) / 8), mode='same') * g, 1.0)

# ---------- SFX ----------
def downer():
    t = tt(0.6); f = 520 * np.exp(-t * 2.2); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.12 * np.exp(-t * 2.5)
def bonk():
    t = tt(0.4); f = 220 * np.exp(-t * 9) + 70; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 10) * 0.9
def thud():
    t = tt(0.5); f = 60 + 80 * np.exp(-t * 20); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) + rng.standard_normal(len(t)) * np.exp(-t * 30) * 0.3) * 0.9
def crack():
    t = tt(0.6); n = rng.standard_normal(len(t)); n = np.diff(np.concatenate([[0], n])); return (n * np.exp(-t * 9) * 0.6 + np.sin(2 * np.pi * 90 * t) * np.exp(-t * 6) * 0.5)
def creak():
    t = tt(0.35); f = 300 + 500 * t; return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * np.sin(2 * np.pi * 40 * t)) * np.exp(-t * 4) * 0.12
def ringtone(d):   # original generic phone beeps (no real song)
    out = np.zeros(int(d * SR)); pat = [84, 88, 91, 88, 84, 88, 91, 96]
    for k in range(int(d / 0.14)):
        t = tt(0.11); s = np.sign(np.sin(2 * np.pi * mtof(pat[k % 8]) * t)) * 0.25 * np.exp(-t * 6); j = int(k * 0.14 * SR); out[j:j + len(s)] += s[: len(out) - j]
    return out
def flies(d):
    t = tt(d); f = 220 + 25 * np.sin(2 * np.pi * 3.3 * t) + 15 * np.sin(2 * np.pi * 7.1 * t)
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.7 * t)); return s * 0.06 * np.minimum(1, t / 0.2) * np.clip((d - t) / 0.2, 0, 1)
def glitch(d=0.8):
    t = tt(d); s = np.sign(np.sin(2 * np.pi * (200 + 1800 * rng.random(int(d * 40)).repeat(int(SR / 40) + 1)[:len(t)]) * t)) * 0.18
    return s * (rng.random(len(t)) > 0.3)
def crowd_cheer(d=2.0):
    t = tt(d); n = noise_sweep(d, 600, 2200, 0.5); return n * (0.5 + 0.5 * np.sin(2 * np.pi * 1.5 * t) ** 2)
def scratch():
    t = tt(0.45); f = 900 * np.exp(-((t - 0.2) ** 2) / 0.01) + 200; s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + rng.standard_normal(len(t)) * 0.3
    return s * np.exp(-t * 4) * 0.6
def murmur(d):
    return noise_sweep(d, 300, 900, 0.25)

def clang():
    t = tt(0.7); return sum(np.sin(2 * np.pi * f * t) * a for f, a in ((523, 0.5), (1371, 0.3), (2210, 0.2))) * np.exp(-t * 6) * 0.5


# ================= WHIP TOWN SCORE (original, bouncy + funky) =================
def lp_noise(d, fc, gain=1.0, hp=0):
    """band-limited noise via FFT (fast, any length)"""
    n = int(d * SR); x = rng.standard_normal(n); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR)
    X *= 1 / (1 + (f / fc) ** 4)
    if hp: X *= (f / hp) ** 2 / (1 + (f / hp) ** 2)
    y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-9) * gain
def sq(f, d, duty=0.5):
    t = tt(d); return np.where((t * f) % 1 < duty, 1.0, -1.0)
def saw(fr, d):
    t = tt(d); ph = np.cumsum(np.broadcast_to(fr, t.shape)) / SR; return 2 * (ph % 1) - 1
def sub808(f, d=0.6):
    t = tt(d); fr = f * (1 + 1.5 * np.exp(-t * 40)); return np.tanh(np.sin(2 * np.pi * np.cumsum(fr) / SR) * 1.6) * np.exp(-t * 3.2) * np.clip((d - t) / 0.05, 0, 1)
def whistle(f, d):
    t = tt(d); vib = 1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.15)
    return (np.sin(2 * np.pi * np.cumsum(f * vib) / SR) + 0.04 * rng.standard_normal(len(t))) * np.minimum(1, t / 0.04) * np.clip((d - t) / 0.08, 0, 1) * 0.3
def twang(f, d=0.9):
    t = tt(d); s = sum((1 / k) * np.sin(2 * np.pi * k * f * t * (1 + 0.003 * np.exp(-t * 8))) * np.exp(-t * (2.5 + k * 1.2)) for k in range(1, 9))
    return s * np.minimum(1, t / 0.002) * 0.45
def brass(f, d=0.3):
    t = tt(d); s = sum((1 / k) * np.sin(2 * np.pi * k * f * t) * (1 - np.exp(-t * (20 + 6 * k))) for k in range(1, 8))
    return s * np.minimum(1, t / 0.02) * np.clip((d - t) / 0.04, 0, 1) * 0.25
def tuba(f, d=0.6, bend=0):
    t = tt(d); fr = f * (1 + bend * t / d); s = sum((1 / k ** 1.4) * np.sin(2 * np.pi * k * np.cumsum(fr) / SR) for k in range(1, 6))
    return s * np.minimum(1, t / 0.03) * np.clip((d - t) / 0.08, 0, 1) * 0.4

def groove(t0, t1, bpm=104, gain=1.0, prog=None, lead_on=True, half=False):
    """funky bounce: 808 + claps + offbeat chords + a whistle-y hook"""
    bt = 60 / bpm; prog = prog or [(45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62]), (40, [55, 59, 64])]
    HOOK = [[76, None, 79, 76, None, 74, 72, None], [74, None, 72, None, 69, None, None, None], [76, None, 79, 81, None, 79, 76, None], [74, 76, 74, 72, None, None, None, None]]
    t = t0; bar = 0
    while t < t1 - 0.05:
        root, ch = prog[bar % len(prog)]
        for b in range(4):
            tb = t + b * bt
            if tb >= t1 - 0.02: break
            if b in (0, 2) or (b == 3 and bar % 2): add(music, tb + (bt / 2 if b == 3 else 0), kick(0.35), 0.6 * gain)
            if not half and b in (1, 3): add(music, tb, clap(0.2), 0.5 * gain, 0.1)
            for h in range(2): add(music, tb + h * bt / 2, hat(), (0.35 if h else 0.22) * gain, -0.3)
            add(music, tb + bt / 2, sum(pluck(mtof(n), 0.22, 1.4) for n in ch), 0.22 * gain, 0.25)
        for k, off in enumerate((0, 0.75, 2.0, 2.5)):
            if t + off * bt < t1 - 0.05: add(music, t + off * bt, sub808(mtof(root - (0 if k != 3 else -12)), bt * 0.9), 0.55 * gain)
        if lead_on:
            for k, n in enumerate(HOOK[bar % 4]):
                tn = t + k * bt / 2
                if n and tn < t1 - 0.12: add(music, tn, whistle(mtof(n), bt * 0.45), 0.5 * gain, -0.15)
        bar += 1; t += 4 * bt

def race(t0, t1, bpm=150, gain=1.0):
    """high-energy chase: four-on-the-floor, driving saw bass, brass stabs"""
    bt = 60 / bpm; prog = [45, 45, 41, 43]; t = t0; bar = 0
    STAB = [[69, 72, 76], [69, 72, 76], [65, 69, 72], [67, 71, 74]]
    while t < t1 - 0.05:
        r = prog[bar % 4]
        for b in range(4):
            tb = t + b * bt
            if tb >= t1 - 0.02: break
            add(music, tb, kick(0.3), 0.6 * gain); add(music, tb + bt / 2, hat(0.05), 0.4 * gain, 0.3)
            if b in (1, 3): add(music, tb, snare(0.2), 0.45 * gain, -0.1)
            for e in range(2):
                te = tb + e * bt / 2
                if te < t1 - 0.02: add(music, te, saw(mtof(r - 12 + (12 if e else 0)), bt * 0.45) * env(tt(bt * 0.45), 0.003, 0.12), 0.18 * gain)
        for k in (0, 1.5, 3):
            if t + k * bt < t1 - 0.1: add(music, t + k * bt, sum(brass(mtof(n), bt * 0.5) for n in STAB[bar % 4]), 0.5 * gain, 0.15)
        bar += 1; t += 4 * bt

def standoff(t0, t1):
    # tumbleweed western standoff: twangy minor plucks + lonely whistle (original)
    bt = 60 / 90
    for k, n in enumerate([45, 52, 57, 52, 45, 52, 56, 52]):
        if t0 + k * bt / 2 < t1: add(music, t0 + k * bt / 2, twang(mtof(n), 1.0), 0.55, -0.2)
    for n, s0, l in [(69, 0.2, 0.6), (76, 0.9, 0.9), (74, 1.9, 0.3), (72, 2.25, 0.3), (69, 2.6, 0.7)]:
        if t0 + s0 < t1: add(music, t0 + s0, whistle(mtof(n), l), 0.7, 0.2)
    add(music, t0, lp_noise(t1 - t0 + 0.2, 500, 0.12), 1.0)  # wind

def stamp():
    t = tt(0.5); return (np.sin(2 * np.pi * np.cumsum(60 + 120 * np.exp(-t * 30)) / SR) * np.exp(-t * 10) + lp_noise(0.5, 2500, 0.5) * np.exp(-t * 25)) * 0.9
def horn(d=0.35):
    t = tt(d); s = sq(370, d) * 0.5 + sq(466, d) * 0.5; return np.tanh(s * 0.8) * np.minimum(1, t / 0.01) * np.clip((d - t) / 0.03, 0, 1) * 0.22
def squeak():
    t = tt(0.16); f = 1800 + 700 * np.sin(np.pi * t / 0.16); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.16) * 0.22
def bell(d=1.6):
    out = np.zeros(int(d * SR))
    for k in range(int(d / 0.09)):
        t = tt(0.25); s = (np.sin(2 * np.pi * 1320 * t) + 0.5 * np.sin(2 * np.pi * 2640 * t)) * np.exp(-t * 18) * 0.3; j = int(k * 0.09 * SR); out[j:j + len(s)] += s[:len(out) - j]
    return out * np.clip((d - tt(d)) / 0.3, 0, 1)
def rev(d=1.4, f0=55, f1=150):
    t = tt(d); f = f0 + (f1 - f0) * np.sin(np.pi * np.clip(t / d * 1.1, 0, 1)) ** 0.7
    s = sum((1 / k) * np.sin(2 * np.pi * k * np.cumsum(f) / SR) for k in range(1, 10))
    return np.tanh(s * 1.5) * np.minimum(1, t / 0.05) * np.clip((d - t) / 0.2, 0, 1) * 0.35
def jet_roar(d, k0=1.0):
    t = tt(d); n = lp_noise(d, 1800, 1.0, hp=120); rum = np.sin(2 * np.pi * np.cumsum(45 + 10 * np.sin(2 * np.pi * 0.7 * t)) / SR)
    whine = np.sin(2 * np.pi * np.cumsum(np.full(len(t), 2400.0)) / SR) * 0.06
    return (n * 0.6 + rum * 0.35 + whine) * np.minimum(1, t / 0.15) * np.clip((d - t) / 0.3, 0, 1) * k0
def glass():
    t = tt(1.0); s = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t * (6 + rng.random() * 10)) for f in rng.uniform(2500, 7000, 18)) / 6
    return (s + lp_noise(1.0, 6000, 0.6, hp=2000) * np.exp(-t * 12)) * 0.6
def crash():
    t = tt(1.6); return (np.sin(2 * np.pi * np.cumsum(35 + 90 * np.exp(-t * 8)) / SR) * np.exp(-t * 3) + lp_noise(1.6, 3000, 0.8) * np.exp(-t * 4)) * 0.9
def rustle(d=0.8):
    t = tt(d); return lp_noise(d, 5000, 0.5, hp=1500) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t) ** 2) * np.exp(-t * 3)
def boing():
    t = tt(0.5); f = 220 + 160 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 6); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * 0.45
def rattle(d):
    out = np.zeros(int(d * SR))
    for k in range(int(d / 0.07)):
        s = clang()[: int(0.08 * SR)] * (0.4 + 0.6 * rng.random()); j = int(k * 0.07 * SR); out[j:j + len(s)] += s[:len(out) - j]
    return out * 0.6
def steps(d, rate=7):
    out = np.zeros(int(d * SR))
    for k in range(int(d * rate)):
        t = tt(0.08); s = lp_noise(0.08, 900, 0.5) * np.exp(-t * 50); j = int(k / rate * SR); out[j:j + len(s)] += s[:len(out) - j]
    return out
def laugh(d=1.4):   # cartoon "ha-ha-ha" made from pitched vowel bursts
    out = np.zeros(int(d * SR))
    for k in range(int(d / 0.17)):
        t = tt(0.12); f0 = 260 + 40 * rng.random(); src = saw(f0, 0.12)
        vow = np.sin(2 * np.pi * 800 * t) * 0.5 + np.sin(2 * np.pi * 1200 * t) * 0.3
        s = src * (0.5 + vow) * np.sin(np.pi * t / 0.12) * 0.12; j = int(k * 0.17 * SR); out[j:j + len(s)] += s[:len(out) - j]
    return out
def wah(n0=58):   # sad trombone, original 4 notes
    out = np.zeros(int(2.2 * SR))
    for k, (n, l) in enumerate([(n0, 0.35), (n0 - 1, 0.35), (n0 - 2, 0.35), (n0 - 3, 1.0)]):
        s = tuba(mtof(n), l, -0.03 if k == 3 else 0) * (1 + 0.15 * np.sin(2 * np.pi * 6 * tt(l)) * (k == 3)); j = int(k * 0.4 * SR); out[j:j + len(s)] += s[:len(out) - j]
    return out

# ---------- music cues ----------
standoff(0, st(2))
for i in (2, 3):  # each WHIP: big 808 stab + hit
    tp = wt(i, 'whip') + 0.03; add(music, tp, sub808(mtof(33), 0.9), 0.9); add(music, tp, sum(brass(mtof(n), 0.4) for n in (57, 60, 64)), 0.6)
tp4 = wt(4, 'whip') + 0.03; add(music, tp4, sub808(mtof(33), 0.9), 0.9); add(music, tp4, sum(brass(mtof(n), 0.4) for n in (57, 60, 64)), 0.6)
groove(tp4 + 0.5, st(9) + 0.05)
add(music, st(8), pad([mtof(n) for n in (69, 73, 76, 81)], shots[8]['dur'], 0.4), 0.25)
# Me? — beat stops; tuba plods for the shopping cart
for k, n in enumerate([33, 36, 33, 31, 33, 28]):
    tn = st(10) + 0.2 + k * 0.5
    if tn < st(11) - 0.2: add(music, tn, tuba(mtof(n + 12), 0.4), 0.7)
groove(st(12) - 0.03, st(13), gain=0.95)  # 'Bro is PUSHIN' his whip' lands in silence
# detention: low drone + stamps
drone(st(13), st(15), 0.18, 33)
for k in range(int(shots[13]['dur'] / 0.29)): add(music, st(13) + k * 0.29, hat(0.05), 0.4, 0.3)
# race day tension
riser = lp_noise(st(17) - st(15), 1200, 0.25) * np.linspace(0, 1, int((st(17) - st(15)) * SR)) ** 2
add(music, st(15), riser, 1.0)
for k in range(int((st(17) - st(15)) / 0.2)): add(music, st(15) + k * 0.2, kick(0.2), 0.25 + 0.3 * k / 12)
race(st(17) + 0.3, st(18) + 1.6, gain=0.9)
# Bob's bin: quirky marimba bounce
vend = (lambda i: shots[i]['vo_start'] + shots[i]['vo_dur'])
m0 = vend(20) + 0.15  # marimba waits until 'Need a ride, kid?' is said
for k in range(int((st(24) - m0) / 0.3)):
    tn = m0 + k * 0.3; add(music, tn, marimba(mtof([69, 72, 76, 74, 72, 69, 67, 64][k % 8]), 0.35), 0.35, 0.2)
    if k % 2 == 0: add(music, tn, kick(0.25), 0.3)
add(music, st(20) + 0.12, sting(), 0.6)
race(st(24) + 0.25, wt(30, 'office') + 0.1, bpm=156, gain=1.0)
# aftermath: awkward silence, then the payoff
add(music, wt(31, 'detention'), tuba(mtof(33), 1.2), 0.6)
add(music, wt(31, 'week'), sum(brass(mtof(n), 0.9) for n in (45, 48, 52)), 0.5)
fanfare(vend(33) + 0.05, 0.7)  # 'Worth it.' said into silence, THEN the fanfare
e0 = st(33) + shots[33]['dur'] - 4.5
groove(e0, TOTAL - 0.3, gain=0.9)

# ---------- SFX ----------
for i in (5, 9, 13, 14, 15, 19, 25, 26, 27, 29): add(sfx, st(i), whoosh(0.35, 0.25), 0.45)
add(sfx, st(1) + 0.2, lp_noise(2.5, 300, 0.2), 1.0)
add(sfx, wt(1, 'out') + 0.1, sting(), 0.5)
for i in (2, 3, 4):
    tp = wt(i, 'whip') + 0.03; add(sfx, tp, pop(), 1.2); add(sfx, tp, boom(), 0.5)
for j in range(3, 8): tpj = tp4 + 0.45 + (j - 3) * 0.15; add(sfx, tpj, pop(), 0.9); add(sfx, tpj - 0.2, whoosh(0.2, 0.3), 0.4)
add(sfx, wt(6, 'gold'), twinkle(), 0.8); add(sfx, wt(6, 'gold') + 0.3, chaching(), 0.4)
add(sfx, wt(7, 'sticker') - 0.3, ding(), 0.5)
add(sfx, st(8), twinkle(), 0.7)
add(sfx, st(9) + 0.05, scratch(), 0.9)
tpc = wt(10, 'shopping') + 0.05; add(sfx, tpc - 0.28, whoosh(0.3, 0.3), 0.5); add(sfx, tpc, pop(), 0.6); add(sfx, tpc + 0.2, wah(), 0.6)
tw10 = wt(10, 'with') - 0.05
for k in range(3): add(sfx, tw10 + 0.15 + k * 0.42, squeak(), 1.0)
add(sfx, st(11) + 0.2, laugh(1.5), 0.7)
for n in range(3): tw = wt(12, 'whip', n); add(sfx, tw, horn(0.3), 1.0, [-0.4, 0.4, 0][n]); add(sfx, tw + 0.05, horn(0.25), 0.7, [0.4, -0.4, 0.2][n])
add(sfx, wt(13, 'bell'), bell(1.4), 0.6)
add(sfx, wt(13, 'friday'), pop(), 0.6)
add(sfx, wt(14, 'detention'), stamp(), 1.0); add(sfx, wt(14, 'week'), stamp(), 1.0); add(sfx, wt(14, 'week'), sting(), 0.6)
add(sfx, st(16) + 0.1, rev(1.4), 1.0)
for k, d0 in enumerate((0, 0.12, 0.24)): add(sfx, st(17) + 0.3 + d0, rev(1.6, 60 + k * 8, 190), 0.7, [-0.3, 0.3, 0][k])
add(sfx, st(17) + 0.85, whoosh(0.5, 0.6), 0.9); add(sfx, st(17) + 1.0, whoosh(0.5, 0.6), 0.8, 0.3)
add(sfx, st(17) + 1.5, lp_noise(0.9, 400, 0.25), 1.0)
add(sfx, st(18), steps(1.7, 8), 0.7)
for k in range(4): add(sfx, st(18) + 0.2 + k * 0.4, squeak(), 0.8)
add(sfx, st(18) + 1.7, rustle(1.0), 1.0); add(sfx, st(18) + 1.75, thud(), 1.0); add(sfx, st(18) + 1.8, slide_whistle_down := (lambda: np.sin(2 * np.pi * np.cumsum(1600 - 1200 * (tt(0.5) / 0.5) ** 1.2) / SR) * 0.3 * np.clip((0.5 - tt(0.5)) / 0.05, 0, 1))(), 0.8)
add(sfx, wt(19, 'voice'), rattle(shots[19]['dur'] - (wt(19, 'voice') - st(19))), 0.6)
add(sfx, st(20) + 0.1, clang(), 0.9); add(sfx, st(20) + 0.15, pop(), 1.0)
add(sfx, st(20) + shots[20]['dur'] * 0.55, jet_roar(st(22) - st(20) - shots[20]['dur'] * 0.55 + 0.3, 0.25), 1.0)
add(sfx, st(21) + 0.1, boing(), 0.8); add(sfx, st(21) + 0.75, thud(), 0.5)
tj = wt(22, 'jet'); add(sfx, tj, boom(), 0.8); add(sfx, tj, noise_sweep(0.8, 200, 3000, 0.6), 1.0)
add(sfx, tj, jet_roar(st(24) - tj + 0.2, 0.5), 1.0)
add(sfx, st(23), flies(shots[23]['dur']), 0.8)
add(sfx, st(24) + 0.25, boom(), 0.9); add(sfx, st(24) + 0.25, jet_roar(wt(30, 'office') + 0.2 - st(24) - 0.25, 0.75), 1.0)
for i in (25, 26, 27):
    tP = wt(i, 'passed') + 0.4; add(sfx, tP - 0.2, whoosh(0.5, 0.6), 1.0)
add(sfx, wt(25, 'passed') + 0.45, lp_noise(0.5, 1500, 0.4) * np.exp(-tt(0.5) * 6), 1.0)
tA = wt(30, 'down'); th = st(30) + (14.7 / 27) * (tA - 0.05 - st(30))
add(sfx, th, glass(), 1.0); add(sfx, th, thud(), 0.6)
add(sfx, wt(30, 'into') - 0.05, whoosh(0.4, 0.5), 0.9)
tC = wt(30, 'office') + 0.05; add(sfx, tC + 0.15, crash(), 1.2); add(sfx, tC + 0.2, glass(), 0.4); add(sfx, tC + 0.5, paper(), 0.8)
# the sandwich flies out of Sean's hand and SPLATs onto the principal's face, then slowly slides off
def splat():
    t = tt(0.45); n = np.random.default_rng(7).standard_normal(len(t))
    body = lp_noise(0.45, 900, 1.0)[:len(t)] * np.exp(-t * 14)
    thump = np.sin(2 * np.pi * (160 * t - 220 * t * t)) * np.exp(-t * 18)
    return 0.8 * body + 0.7 * thump + 0.15 * n * np.exp(-t * 40)
def squelch(d=0.9):
    t = tt(d); f = 220 + 90 * np.sin(2 * np.pi * 3 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(t, 0.05, 0.3) * 0.5 + lp_noise(d, 500, 0.3)[:len(t)] * env(t, 0.05, 0.3)
add(sfx, tC + 0.4, whoosh(0.5, 0.6), 0.8)
add(sfx, tC + 0.95, splat(), 1.3)
add(sfx, st(31) + 0.2, squelch(0.85), 0.7)
add(sfx, st(31), paper(), 0.4)
add(sfx, vend(33) + 0.05, twinkle(), 0.7)
add(sfx, wt(24, 'zero'), noise_sweep(1.4, 150, 7000, 0.5), 0.9); add(sfx, wt(24, 'hundred') + 0.15, ding(), 0.7)   # speedo climbs, DING at 100
add(sfx, st(28) + 0.02, scratch(), 1.0)                                                                       # record scratch: 'Is that a TRASH CAN?!'
add(sfx, wt(29, 'school'), bell(1.4), 0.7)                                                                    # first bell rings as they hit the school
add(sfx, st(23) + 0.05, scratch(), 0.6)                                                                       # 'Hold on to my sandwich.'
for k, tt0 in enumerate((0.1, 0.3, 0.5, 0.8, 0.92, 1.04, 1.16)): add(sfx, e0 + tt0, pop(), 0.8)
add(sfx, e0 + 1.6, horn(0.25), 0.6)
# ---------- voice ----------
for s in tm["shots"]:
    w = wave.open(os.path.join(B, "vo", f"l{s['id']:02d}.wav"))
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    add(vo, s["vo_start"], a, 1.0)

# ---------- mix ----------
# duck music under voice
# envelope follower: fast attack (25 ms), slow release (300 ms), looking 40 ms ahead so the dip lands before the word
raw = np.abs(vo); look = int(0.04 * SR); raw = np.concatenate([raw[look:], np.zeros(look)])
H = SR // 1000; blk = raw[:len(raw) // H * H].reshape(-1, H).max(1)   # 1 ms peak blocks
aA, aR = np.exp(-1 / 25), np.exp(-1 / 300); ev = np.zeros(len(blk)); e = 0.0
for i, x in enumerate(blk): e = x + (e - x) * (aA if x > e else aR); ev[i] = e
venv = np.interp(np.arange(len(raw)) / H, np.arange(len(ev)), ev)
duck = 1 - 0.68 * np.clip(venv / 0.05, 0, 1)                        # about -10 dB under the voice
# full drop-outs: the music cuts to silence for each payoff line, then comes back after it
gate = np.ones(N)
def drop(t0, t1, f=0.04):
    i0, i1 = int(t0 * SR), int(t1 * SR); n = int(f * SR)
    gate[i0:i1] = 0; gate[max(0, i0 - n):i0] *= np.linspace(1, 0, min(n, i0)); gate[i1:i1 + n] *= np.linspace(0, 1, len(gate[i1:i1 + n]))
drop(st(9) - 0.02, st(10) + 0.15)                 # Me?
drop(st(11) - 0.02, st(12) - 0.05)                # Bro is PUSHIN' his whip.
drop(st(23) - 0.02, vend(23) + 0.2)               # Hold on to my sandwich.
drop(st(28) - 0.02, vend(28) + 0.15)              # Is that a TRASH CAN?!
drop(st(31) - 0.02, vend(31) - 0.5)               # ...Detention. (brass stab still hits on FOR A WEEK)
drop(st(33) - 0.02, vend(33) + 0.03)              # Worth it.
duck *= gate
music *= 0.55 / (np.abs(music).max() + 1e-9)
sduck = 1 - 0.35 * np.clip(venv / 0.08, 0, 1)
mix = music * duck[:, None] + sfx * 0.55 * sduck[:, None] + vo[:, None] * 0.95
fade = np.clip((TOTAL - 0.2 - np.arange(N) / SR) / 1.2, 0, 1)
mix *= fade[:, None]
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= 0.95 / np.abs(mix).max()
with wave.open(os.path.join(B, "mix.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("mix done", round(TOTAL, 2), "s")
