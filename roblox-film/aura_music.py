"""Aura Points: original lo-fi soundtrack + SFX, synthesized from scratch, then mixed with the voice lines.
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

MEL1 = [[72, None, 76, None, 79, None, 77, 76], [None, 74, None, 72, 74, None, None, None], [69, None, 72, None, 76, 74, None, 72], [71, None, None, 67, None, None, None, None]]
lofi(st(1), st(9) + 0.05, mel=MEL1); crackle(0, TOTAL)
sadpiano(st(10), st(20))
drone(st(20), st(25), 0.22, 38)
for k in range(int((st(25) - st(21)) / 0.6)): add(music, st(21) + k * 0.6, marimba(mtof([62, 65, 69, 68][k % 4] + 12), 0.4), 0.18, 0.3)
lofi(st(25), st(30), bpm=88, mel=[[72, 74, 76, None, 79, None, 76, None], [77, None, 76, 74, 72, None, None, None]], gain=1.0)
fanfare(wt(30, 'million') - 0.1)
lofi(st(30) + 2.2, st(32), bpm=82, gain=0.9, mel=MEL1)
drone(st(32), st(33) + 1.2, 0.25, 38)
fanfare(st(33) + 1.1, 0.6)
e0 = st(33) + shots[33]['dur'] - 3.0
lofi(e0, TOTAL - 0.3, bpm=88, gain=0.9, mel=MEL1)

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

for i in (2, 4, 6, 11, 14, 17, 20, 25, 26, 30): add(sfx, st(i), whoosh(0.35, 0.25), 0.5)
add(sfx, st(1) + 1.2, twinkle(), 0.5)
add(sfx, st(2) + shots[2]['dur'] * 0.0 + 0.75, ding(), 0.6)
def slide_whistle():
    t = tt(0.4); f = 500 + 1300 * (t / 0.4) ** 1.5; return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 * np.minimum(1, (0.4 - t) / 0.05)
add(sfx, wt(3, 'corny') - 0.05, slide_whistle(), 0.8); add(sfx, wt(3, 'corny') + 0.4, thud(), 1.2)
add(sfx, wt(3, 'down'), downer(), 0.8)
add(sfx, wt(4, 'disappear'), pop(), 1.0)
add(sfx, st(5) + 0.3, twinkle(), 0.4)
add(sfx, st(6), twinkle(), 0.7); add(sfx, st(6), pad([mtof(n) for n in (72, 76, 79, 83)], shots[6]['dur'], 0.4), 0.3)
add(sfx, wt(7, "smooth") + 0.35, creak(), 0.6); add(sfx, wt(7, "smooth") + 0.85, bonk(), 1.4); add(sfx, wt(7, "smooth") + 0.8, scratch(), 0.9)
add(sfx, wt(7, "smooth") + 1.1, downer(), 0.8)
add(sfx, wt(13, 'people'), thud(), 0.7); add(sfx, wt(13, 'people'), pop(), 0.6)
add(sfx, st(9) + 0.2, downer(), 0.8); add(sfx, st(9), murmur(1.6), 0.6)
add(sfx, wt(10, 'tripped') + 0.5, thud(), 1.4); add(sfx, wt(10, 'tripped') + 0.6, downer(), 0.8)
add(sfx, wt(11, 'ringtone') - 0.6, ringtone(wt(11, 'shark') - wt(11, 'ringtone') + 1.6), 0.9)
add(sfx, st(12), boom(), 0.35)
def load_wav(path):
    w = wave.open(path); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768; return a
add(sfx, wt(16, 'landed') - 0.15, load_wav(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'sfx', 'neck-landing.wav')), 1.0)  # the user's landing sound add(sfx, wt(16, 'backflip') + 0.1, whoosh(0.5, 0.5), 0.8)
add(sfx, st(18) + shots[18]['dur'] * 0.6, downer(), 0.6)
add(sfx, st(21) + 0.3, sting(), 0.9); add(sfx, st(21) + 0.3, glitch(0.4), 0.5)
def clang():
    t = tt(0.7); return sum(np.sin(2 * np.pi * f * t) * a for f, a in ((523, 0.5), (1371, 0.3), (2210, 0.2))) * np.exp(-t * 6) * 0.5
add(sfx, st(20) + 1.1, clang(), 0.9); add(sfx, st(20) + 1.15, pop(), 0.9); add(sfx, st(20) + 2.15, thud(), 0.4)
add(sfx, st(24), flies(shots[24]['dur']), 1.0); add(sfx, wt(24, 'popped'), pop(), 0.9); add(sfx, wt(24, 'popped'), twinkle(), 0.8)
add(sfx, wt(26, 'nah') + 0.3, ding(), 0.6); add(sfx, wt(26, 'nah') + 0.3, murmur(1.2), 0.5)
add(sfx, wt(27, 'look') + 0.2, ding(), 0.6)
add(sfx, wt(28, 'wassup') + 0.2, ding(), 0.6)
add(sfx, st(29) + 0.2, twinkle(), 0.7)
add(sfx, wt(30, 'million'), crowd_cheer(1.8), 0.8); add(sfx, wt(30, 'million'), chaching(), 0.8)
add(sfx, st(32) + 0.2, glitch(0.3), 0.4)
add(sfx, st(33) + 0.5, glitch(0.6), 0.7); add(sfx, st(33) + 1.1, boom(), 0.5); add(sfx, st(33) + 1.1, twinkle(), 0.8)
for k, tt0 in enumerate((0.1, 0.35, 0.6, 0.9)): add(sfx, e0 + tt0, pop(), 0.8)
add(sfx, e0 + 1.5, ding(), 0.6)
# ---------- voice ----------
for s in tm["shots"]:
    w = wave.open(os.path.join(B, "vo", f"l{s['id']:02d}.wav"))
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    add(vo, s["vo_start"], a, 1.0)

# ---------- mix ----------
# duck music under voice
venv = np.abs(vo)
k = int(0.12 * SR); kern = np.ones(k) / k
venv = np.convolve(venv, kern, mode="same")
duck = 1 - 0.55 * np.clip(venv / 0.08, 0, 1)
music *= 0.55 / (np.abs(music).max() + 1e-9)
mix = music * duck[:, None] + sfx * 0.55 + vo[:, None] * 0.95
fade = np.clip((TOTAL - 0.2 - np.arange(N) / SR) / 1.2, 0, 1)
mix *= fade[:, None]
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= 0.95 / np.abs(mix).max()
with wave.open(os.path.join(B, "mix.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("mix done", round(TOTAL, 2), "s")
