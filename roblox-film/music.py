"""Original soundtrack + SFX, synthesized from scratch, then mixed with the voice lines.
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

# ===== Section A: playful bounce (0 -> shot 15) =====
a0, a1 = 0.0, st(15)
bpm = 116; bt = 60 / bpm
prog = [C, Am, F, G]
mel = [[72, None, 76, 79, None, 76, 74, None], [72, None, 69, 72, 76, None, 72, None], [77, None, 76, 74, 72, None, 69, None], [71, 74, None, 79, 77, 76, 74, None],
       [72, 76, 79, None, 84, None, 79, None], [76, None, 72, 69, None, 72, 76, None], [77, 81, None, 77, 76, None, 74, 72], [74, None, 71, None, 67, 71, 74, None]]
bar = 0; t = a0
while t < a1 - 0.05:
    ch = prog[bar % 4]
    for b in range(4):
        tb = t + b * bt
        if tb >= a1: break
        if b in (0, 2): add(music, tb, kick(), 0.55)
        if b in (1, 3): add(music, tb, clap(), 0.45, 0.1)
        add(music, tb + bt / 2, hat(), 0.6, -0.3); add(music, tb, hat(), 0.35, -0.3)
        add(music, tb, bass(mtof(ch[0] - 24), bt * 0.45), 0.55)
        add(music, tb + bt / 2, bass(mtof(ch[0] - 12), bt * 0.4), 0.35)
        add(music, tb, marimba(mtof(ch[(b + 1) % 3] + 12), 0.4), 0.16, 0.35)
    for k, n in enumerate(mel[bar % 8]):
        tn = t + k * bt / 2
        if n and tn < a1 - 0.1: add(music, tn, pluck(mtof(n), 0.45), 0.42, -0.15)
    bar += 1; t += 4 * bt
add(music, a1 - 0.6, noise_sweep(0.7, 300, 3000, 0.25), 1.0)

# ===== Section B: receipts / sad (shot 15 -> shot 21) =====
b0, b1 = st(15), st(21)
bt2 = 60 / 72
progB = [Am, F, C, G]
t = b0; bar = 0
while t < b1 - 0.1:
    ch = progB[bar % 4]
    d = min(4 * bt2, b1 - t + 0.3)
    add(music, t, pad([mtof(n) for n in ch], d + 0.4, 0.5), 0.5)
    add(music, t, bass(mtof(ch[0] - 24), d * 0.9), 0.35)
    arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12]
    for k in range(4):
        if t + k * bt2 < b1 - 0.2: add(music, t + k * bt2, piano(mtof(arp[k]), 1.8), 0.4, 0.2)
    bar += 1; t += 4 * bt2

# ===== Section C: tension (shot 21 -> shot 23) =====
c0, c1 = st(21), st(23)
d = c1 - c0 + 0.2
tc = tt(d)
drone = (np.sin(2 * np.pi * 55 * tc) + 0.5 * np.sin(2 * np.pi * 82.4 * tc) + 0.25 * np.sin(2 * np.pi * 110 * tc * 1.003)) * np.minimum(1, tc / 1.0) * (0.4 + 0.6 * tc / d)
add(music, c0, drone * 0.3, 1.0)
for k in range(int(d / 0.5)):
    add(music, c0 + k * 0.5, marimba(1800 if k % 2 else 1500, 0.05), 0.12, 0.4)  # clock tick
add(music, c0, pluck(mtof(81), 1.0), 0.2)

# ===== Section D: hype fight-back (shot 23 -> shot 33) =====
d0, d1 = st(23), st(33)
bpm = 128; bt3 = 60 / bpm
progD = [Am, F, C, G]
leadPat = [[69, None, 72, None, 76, None, 74, 72], [72, None, 69, None, 77, None, 76, None], [79, None, 76, None, 72, None, 74, 76], [74, None, 71, None, 67, 71, 74, None]]
t = d0; bar = 0
add(music, d0 - 0.05, kick(0.8), 0.9)
add(music, d0, noise_sweep(1.2, 8000, 400, 0.35), 1.0)
while t < d1 - 0.05:
    ch = progD[bar % 4]
    for b in range(4):
        tb = t + b * bt3
        if tb >= d1: break
        add(music, tb, kick(), 0.75)
        if b in (1, 3): add(music, tb, clap(), 0.6, -0.1)
        for h in range(4): add(music, tb + h * bt3 / 4, hat(), 0.5 if h % 2 else 0.3, 0.3)
        for e in range(2): add(music, tb + e * bt3 / 2, bass(mtof(ch[0] - 24 + (12 if e else 0)), bt3 * 0.45, saw=True), 0.45)
        add(music, tb + bt3 / 2, sum(lead(mtof(n), bt3 * 0.35) for n in ch), 0.4, -0.2)
    if bar % 2 == 1 or bar > 3:
        for k, n in enumerate(leadPat[bar % 4]):
            tn = t + k * bt3 / 2
            if n and tn < d1 - 0.1: add(music, tn, lead(mtof(n + 12), bt3 * 0.45), 0.55, 0.15)
    bar += 1; t += 4 * bt3
add(music, d1 - 1.0, noise_sweep(1.1, 6000, 200, 0.3), 1.0)

# ===== Section E: warm ending (shot 33 -> end) =====
e0 = st(33)
bt4 = 60 / 80
progE = [F, C, Am, G, F, C]
t = e0; bar = 0
while t < TOTAL - 0.5 and bar < len(progE):
    ch = progE[bar]
    d = 4 * bt4 if bar < len(progE) - 1 else TOTAL - t
    add(music, t, pad([mtof(n) for n in ch], d + 0.3, 0.8), 0.32)
    add(music, t, piano(mtof(ch[0] - 12), 3.0), 0.5)
    arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[0] + 24, ch[2] + 12, ch[1] + 12, ch[2] + 12]
    for k in range(8):
        if t + k * bt4 / 2 < TOTAL - 0.8 and bar < len(progE) - 1: add(music, t + k * bt4 / 2, piano(mtof(arp[k]), 1.6), 0.3, 0.25 * (-1) ** k)
    if bar == len(progE) - 1:
        for n in ch + [ch[0] + 12]: add(music, t, piano(mtof(n + 12), 3.0), 0.3)
    bar += 1; t += 4 * bt4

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


# shot 1: rule zoom
add(sfx, 0.0, boom(), 0.6)
add(sfx, st(1) + 1.9, noise_sweep(1.6, 200, 5000, 0.45), 1.0)
add(sfx, st(1) + 3.4, boom(), 0.7)
for k in range(10): add(sfx, st(1) + 3.4 + k * 0.16, marimba(1700, 0.05), 0.15)
# shot 2
t5 = wt(2, "five"); add(sfx, t5, whoosh(0.7), 0.8); add(sfx, t5 + 0.6, chaching(), 0.8); add(sfx, t5, pop(), 0.7)
# shot 3 poof
t1 = wt(3, "one"); add(sfx, t1, noise_sweep(0.5, 3000, 300, 0.5), 1.0); add(sfx, t1, pop(), 0.7)
# shot 4 car
add(sfx, st(4), engine(shots[4]["dur"]), 1.0); add(sfx, wt(4, "six"), pop(), 0.7)
# shot 5/6/7
add(sfx, wt(5, "fourteen"), pop(), 0.6)
add(sfx, st(6), sting(), 1.0); add(sfx, st(6), boom(), 0.35); add(sfx, wt(6, "seventy"), pop(), 0.6)
add(sfx, st(7) + 0.95, clap(0.12), 0.4); add(sfx, st(7) + 1.1, clap(0.12), 0.35)  # cough
# shot 8 sparkle, 9 clocks
add(sfx, st(8) + 0.2, twinkle(), 0.8)
for i in range(7): add(sfx, st(9) + 0.35 + i * 0.32, whoosh(0.5, 0.35), 0.7, (i - 3) * 0.2); add(sfx, st(9) + 1.0 + i * 0.32, ding()[: int(0.4 * SR)], 0.3)
add(sfx, wt(10, "never"), pop(), 0.6)
add(sfx, wt(12, "forty"), pop(), 0.6)
add(sfx, st(13) + 0.3, boom(), 0.45); add(sfx, st(13) + 0.3, sting(), 0.8); add(sfx, wt(13, "ninety-five"), pop(), 0.6)
# drawer + receipts
add(sfx, st(15) + 0.1, clap(0.2), 0.7); add(sfx, st(15) + 0.42, paper(), 1.2); add(sfx, st(15) + 0.42, boom(), 0.3)
for i in (16, 17, 18): add(sfx, st(i), whoosh(0.35, 0.3), 0.6)
for i in range(5): add(sfx, wt(19, "name") + i * 0.05, clap(0.1), 0.35)
# mayor inflation
add(sfx, wt(22, "ten"), chaching(), 0.7)
add(sfx, wt(22, "inflation"), boom(), 0.8)
# fight back
add(sfx, st(23), whoosh(0.4, 0.6), 0.8)
add(sfx, st(25) + 0.5, twinkle(), 0.6)
for wd, n in (("grandma", 0), ("mom", 0), ("i", 0)): add(sfx, wt(26, wd, n), whoosh(0.3, 0.35), 0.6); add(sfx, wt(26, wd, n) + 0.3, pop(), 0.5)
def clank():
    t = tt(0.5); s = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, dk in ((523, 9), (1347, 14), (2210, 18), (3480, 25)))
    return (s * 0.25 + clap(0.06)[: len(t)].sum() * 0) * np.minimum(1, t / 0.001)


def ratchet():
    out = np.zeros(int(0.35 * SR))
    for k in range(7):
        c = clap(0.03) * 0.6; j = int(k * 0.045 * SR); out[j:j + len(c)] += c[: len(out) - j]
    return out


ti3 = wt(26, "i")
add(sfx, ti3 + 0.1, clank(), 0.9, -0.2)
add(sfx, ti3 + 0.5, ratchet(), 0.9, 0.2)
add(sfx, ti3 + 0.95, ding(), 0.6)
add(sfx, wt(27, "can't"), buzzer(1.2), 1.0)
add(sfx, wt(28, "whole"), noise_sweep(1.0, 300, 3000, 0.35), 1.0)
# tumbleweed wind
add(sfx, st(29), noise_sweep(shots[29]["dur"], 200, 900, 0.25), 1.0)
add(sfx, wt(30, "day"), whoosh(0.3, 0.3), 0.6); add(sfx, wt(30, "day", 1), whoosh(0.3, 0.3), 0.6)
add(sfx, wt(34, "took"), whoosh(0.3, 0.3), 0.5); add(sfx, wt(34, "cost"), pop(), 0.6)
add(sfx, st(35) + 1.1, twinkle(), 0.6)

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
