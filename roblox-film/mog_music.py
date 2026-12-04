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



# ================= MOG BATTLES SCORE =================
# A: hype trap beat (shots 1-7), B: comedic sad piano (8-12), C: training montage (13-17),
# D: villain sting (18-19), E: arena build-up / boombox theme (20-23), F: tension (24-28),
# G: time-lapse (29), H: victory fanfare (30-32), I: cat theme + finale (33-36)
def trap(t0, t1, bpm=140, prog=None, gain=1.0, lead_pat=None):
    bt = 60 / bpm; prog = prog or [Am, F, C, G]; t = t0; bar = 0
    while t < t1 - 0.05:
        ch = prog[bar % len(prog)]
        for b in range(4):
            tb = t + b * bt
            if tb >= t1: break
            if b in (0,): add(music, tb, kick(0.6), 0.85 * gain)
            if b == 2 and bar % 2: add(music, tb + bt / 2, kick(0.4), 0.6 * gain)
            if b in (1, 3): add(music, tb, clap(), 0.55 * gain, 0.1)
            for h in range(4 if bar % 4 == 3 and b == 3 else 2): add(music, tb + h * bt / (4 if bar % 4 == 3 and b == 3 else 2), hat(), 0.45 * gain, -0.3)
        add(music, t, bass(mtof(ch[0] - 24), 4 * bt * 0.9), 0.75 * gain)
        add(music, t, pad([mtof(n) for n in ch], 4 * bt + 0.3, 0.3), 0.25 * gain)
        if lead_pat:
            for k, n in enumerate(lead_pat[bar % len(lead_pat)]):
                tn = t + k * bt / 2
                if n and tn < t1 - 0.1: add(music, tn, pluck(mtof(n), 0.4), 0.38 * gain, 0.15)
        bar += 1; t += 4 * bt

def montage(t0, t1, bpm=128):
    bt = 60 / bpm; t = t0; bar = 0; prog = [C, G, Am, F]
    mel = [[72, 74, 76, None, 79, None, 76, 74], [71, None, 74, None, 79, 77, 76, None], [72, 76, 81, None, 79, 76, 74, 72], [77, None, 76, 74, 72, None, 74, None]]
    while t < t1 - 0.05:
        ch = prog[bar % 4]
        for b in range(4):
            tb = t + b * bt
            if tb >= t1: break
            add(music, tb, kick(), 0.7); add(music, tb + bt / 2, hat(), 0.5, 0.3)
            if b in (1, 3): add(music, tb, clap(), 0.55)
            add(music, tb, bass(mtof(ch[0] - 24), bt * 0.45, saw=True), 0.45); add(music, tb + bt / 2, bass(mtof(ch[0] - 12), bt * 0.4, saw=True), 0.3)
        for k, n in enumerate(mel[bar % 4]):
            tn = t + k * bt / 2
            if n and tn < t1 - 0.1: add(music, tn, lead(mtof(n), bt * 0.45), 0.6, -0.1)
        bar += 1; t += 4 * bt

def sadpiano(t0, t1):
    bt = 60 / 76; t = t0; bar = 0; prog = [Am, F, C, E]
    while t < t1 - 0.1:
        ch = prog[bar % 4]; d = min(4 * bt, t1 - t + 0.4)
        add(music, t, pad([mtof(n) for n in ch], d + 0.4, 0.4), 0.35)
        for k, n in enumerate([ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12]):
            if t + k * bt < t1 - 0.2: add(music, t + k * bt, piano(mtof(n), 1.6), 0.38, 0.2)
        bar += 1; t += 4 * bt

def boomtheme(t0, t1, gain=1.0):
    """Marlax's (and later the cat's) walk-in theme: swaggering bass + brass-like stabs"""
    bt = 60 / 96; t = t0; bar = 0
    riff = [45, None, 45, 48, None, 50, 52, None]
    while t < t1 - 0.05:
        for b in range(4):
            tb = t + b * bt
            if tb >= t1: break
            add(music, tb, kick(0.5), 0.8 * gain)
            if b in (1, 3): add(music, tb, clap(), 0.6 * gain)
            add(music, tb + bt / 2, hat(), 0.4 * gain)
        for k, n in enumerate(riff):
            tn = t + k * bt / 2
            if n and tn < t1 - 0.05: add(music, tn, bass(mtof(n), bt * 0.45, saw=True), 0.7 * gain)
        if bar % 2 == 0 and t + 2 * bt < t1: add(music, t + 2 * bt, sum(lead(mtof(n), 0.35) for n in (69, 72, 76)), 0.6 * gain)
        bar += 1; t += 4 * bt

def drone(t0, t1, gain=0.3):
    d = t1 - t0 + 0.3; tc = tt(d)
    s = (np.sin(2 * np.pi * 55 * tc) + 0.5 * np.sin(2 * np.pi * 82.4 * tc) + 0.3 * np.sin(2 * np.pi * 110.5 * tc)) * np.minimum(1, tc / 0.8) * np.clip((d - tc) / 0.3, 0, 1)
    add(music, t0, s * gain, 1.0)

def fanfare(t0):
    for k, (n, l) in enumerate([(67, 0.18), (67, 0.18), (67, 0.18), (72, 0.9)]):
        add(music, t0 + [0, 0.2, 0.4, 0.62][k], sum(lead(mtof(m), l) for m in (n, n + 4, n + 7)), 0.7)
    add(music, t0 + 0.62, pad([mtof(n) for n in (60, 64, 67, 72)], 2.5, 0.05), 0.5)

trap(st(1), st(8), lead_pat=[[69, None, 72, None, 76, 74, None, 72], [69, None, 72, None, 77, 76, 74, None]])
add(music, st(5), noise_sweep(1.2, 200, 4000, 0.3), 1.0)
sadpiano(st(8), st(12))
add(music, st(12), boom(), 0.6); add(music, st(12), sum(lead(mtof(n), 0.6) for n in (60, 63, 67)), 0.5)
montage(st(13), st(18))
drone(st(18), st(20), 0.28); add(music, st(18) + 0.1, sting(), 1.0)
trap(st(20), st(21), bpm=140, gain=0.8)
drone(st(22), st(26), 0.32)
for k in range(int((st(26) - st(23)) / 0.5)): add(music, st(23) + k * 0.5, marimba(1600 if k % 2 else 1300, 0.05), 0.12)
add(music, st(26), twinkle(), 1.0); add(music, st(26), pad([mtof(n) for n in (72, 76, 79, 83)], st(29) - st(26) + 0.3, 0.6), 0.35)
sadpiano(st(29), st(30))
fanfare(st(30) + (wt(30, 'winner') - st(30)))
montage(st(31), st(33))
drone(st(33), st(34), 0.35); add(music, st(33) + shots[33]['dur'] * 0.7, sting(), 1.0)
boomtheme(st(34), st(36))
trap(st(36), TOTAL - 0.4, gain=0.9)

# ---------- SFX ----------
def scratch():
    t = tt(0.45); f = 900 * np.exp(-((t - 0.2) ** 2) / 0.01) + 200; s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + rng.standard_normal(len(t)) * 0.3
    return s * np.exp(-t * 4) * 0.6
def cough():
    t = tt(0.35); n = rng.standard_normal(len(t)); return (n * 0.5 + np.sin(2 * np.pi * 180 * t)) * np.exp(-t * 14) * (t < 0.12) * 0.5 + np.roll((n * 0.4) * np.exp(-t * 18), int(0.15 * SR)) * 0.4
def whistle_sfx(d=0.7):
    t = tt(d); f = 2400 + 80 * np.sin(2 * np.pi * 30 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.02) * np.clip((d - t) / 0.05, 0, 1) * 0.25
def snip():
    out = np.zeros(int(0.5 * SR))
    for k in range(3): c = clap(0.04) * 0.8; j = int(k * 0.14 * SR); out[j:j + len(c)] += c[: len(out) - j]
    return out
def strain():
    t = tt(1.2); f = 160 + 30 * np.sin(2 * np.pi * 7 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15 * np.minimum(1, t / 0.2) * np.clip((1.2 - t) / 0.2, 0, 1)
def meow():
    t = tt(0.6); f = 700 + 300 * np.sin(np.pi * t / 0.6); s = sum((1 / k) * np.sin(2 * np.pi * k * np.cumsum(f) / SR) for k in range(1, 5))
    return s * np.sin(np.pi * t / 0.6) * 0.25
def crowd_cheer(d=2.0):
    t = tt(d); n = noise_sweep(d, 600, 2200, 0.5); return n * (0.5 + 0.5 * np.sin(2 * np.pi * 1.5 * t) ** 2)

add(sfx, wt(1, 'mog'), boom(), 0.7)
add(sfx, st(2), whoosh(0.4, 0.4), 0.6); add(sfx, wt(2, 'whoever') + 0.6, ding(), 0.5)
add(sfx, st(3) + 0.2, pop(), 0.6)
add(sfx, wt(4, 'week'), pop(), 0.6)
add(sfx, st(6) + 0.05, pop(), 0.6); add(sfx, wt(6, 'smile') + 0.2, twinkle(), 0.9); add(sfx, wt(6, 'sunglasses'), pop(), 0.6)
add(sfx, st(7), crowd_cheer(1.6), 0.7)
for i in (9, 10, 11): add(sfx, st(i), whoosh(0.4, 0.3), 0.6); add(sfx, st(i) + shots[i]['dur'] * 0.45, crowd_cheer(1.0), 0.35)
add(sfx, st(11) + 0.6, meow(), 0.8)
# flashback reactions: faint (bonk), turn to stone (crack), flung into the sun (user's scream sound)
def bonk():
    t = tt(0.4); f = 220 * np.exp(-t * 9) + 70; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 10) * 0.9 + clap(0.08)[:len(t)].sum() * 0
def crack():
    t = tt(0.6); n = rng.standard_normal(len(t)); n = np.diff(np.concatenate([[0], n])); return (n * np.exp(-t * 9) * 0.6 + np.sin(2 * np.pi * 90 * t) * np.exp(-t * 6) * 0.5)
add(sfx, st(9) + shots[9]['dur'] * 0.42 + 0.32, bonk(), 1.4)
add(sfx, st(10) + shots[10]['dur'] * 0.5, crack(), 1.3); add(sfx, st(10) + shots[10]['dur'] * 0.5, whoosh(0.3, 0.4), 0.8)
_sc = os.path.join(B, "scream.wav")
if os.path.exists(_sc):
    sw = wave.open(_sc); sa = np.frombuffer(sw.readframes(sw.getnframes()), np.int16).astype(np.float32).reshape(-1, sw.getnchannels()) / 32768
    sa = sa.mean(axis=1) if sa.shape[1] > 1 else sa[:, 0]
    add(sfx, st(11) + shots[11]['dur'] * 0.32, sa / (np.abs(sa).max() + 1e-9), 1.6)
add(sfx, st(12), crowd_cheer(1.6), 0.8)
add(sfx, st(13) + 0.35, whoosh(0.35, 0.3), 0.6)
for i in (14, 15, 16): add(sfx, st(i), whoosh(0.3, 0.3), 0.5); add(sfx, st(i), pop(), 0.6)
add(sfx, st(14) + 0.3, strain(), 0.8)
add(sfx, st(16) + 0.5, noise_sweep(1.2, 300, 2400, 0.3), 1.0); add(sfx, st(16) + 0.6, snip(), 0.8); add(sfx, st(16) + shots[16]['dur'] - 0.5, sting(), 0.6)
add(sfx, st(19) + shots[19]['dur'] * 0.62, scratch(), 1.0)
add(sfx, st(20), crowd_cheer(shots[20]['dur']), 0.5)
add(sfx, st(22) + shots[22]['dur'] * 0.72, cough(), 0.9)
add(sfx, st(23) + 0.1, whistle_sfx(0.5), 0.8)
add(sfx, wt(26, 'mirror'), twinkle(), 0.9); add(sfx, wt(26, 'mirror'), whoosh(0.4, 0.4), 0.7)
add(sfx, st(27), twinkle(), 0.6)
for wd in ('one', 'five', 'an'): add(sfx, wt(29, wd), whoosh(0.3, 0.4), 0.6)
add(sfx, wt(30, 'winner') - 0.25, whistle_sfx(0.8), 0.9); add(sfx, wt(30, 'winner'), crowd_cheer(shots[30]['dur']), 0.8)
add(sfx, st(31), crowd_cheer(shots[31]['dur']), 0.7)
add(sfx, wt(32, 'well'), pop(), 0.6)
add(sfx, st(34), crowd_cheer(shots[34]['dur']), 0.4); add(sfx, st(34) + 0.3, meow(), 0.7)
add(sfx, st(35) + 0.1, pop(), 0.7); add(sfx, st(35), boom(), 0.4)
d36 = shots[36]['dur'] - 3.0; e0 = st(36) + d36
add(sfx, st(36), crowd_cheer(d36 - 0.8), 0.8); add(sfx, st(36) + d36 * 0.55, twinkle(), 0.9)
for k, tt0 in enumerate((0.1, 0.3, 0.45, 0.65, 0.9, 1.1)): add(sfx, e0 + tt0, pop(), 0.8)
add(sfx, e0 + 1.5, ding(), 0.6); add(sfx, e0 + 0.1, twinkle(), 0.6)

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
# user's reference clip plays under Marlax's sun scene (shot 5); the score drops out around it
_clip = os.path.join(B, "sun_clip.wav")
if os.path.exists(_clip):
    cw = wave.open(_clip); ca = np.frombuffer(cw.readframes(cw.getnframes()), np.int16).astype(np.float32).reshape(-1, cw.getnchannels()) / 32768
    if ca.shape[1] == 1: ca = np.repeat(ca, 2, axis=1)
    c0, c1 = st(5), st(37)
    i0, i1 = int(c0 * SR), int(c1 * SR); fade = int(0.12 * SR)
    gate = np.ones(N); gate[i0:i1] = 0; gate[max(0, i0 - fade):i0] = np.linspace(1, 0, min(fade, i0)); gate[i1:i1 + fade] = np.linspace(0, 1, fade)
    music *= gate[:, None]
    # the sound plays on its own, right after "And there's Marlax."
    j0 = int((shots[5]["vo_start"] + shots[5]["vo_dur"] + 0.12) * SR)
    seg_len = min(len(ca), N - j0)
    env_c = np.ones(seg_len); env_c[-fade:] = np.linspace(1, 0, fade)
    music[j0:j0 + seg_len] += ca[:seg_len] * env_c[:, None] * (0.75 / (np.abs(ca).max() + 1e-9))
    # the same sound is Marlax's theme music when he walks in (shot 21)
    k0 = int(st(21) * SR); k_len = min(len(ca), N - k0)
    env_k = np.ones(k_len); env_k[-int(0.3 * SR):] = np.linspace(1, 0, int(0.3 * SR))
    gate2 = np.ones(N); gate2[k0:k0 + k_len] = 0; gate2[max(0, k0 - fade):k0] = np.linspace(1, 0, fade)
    music *= gate2[:, None]
    music[k0:k0 + k_len] += ca[:k_len] * env_k[:, None] * (0.75 / (np.abs(ca).max() + 1e-9))
mix = music * duck[:, None] + sfx * 0.55 + vo[:, None] * 0.95
fade = np.clip((TOTAL - 0.2 - np.arange(N) / SR) / 1.2, 0, 1)
mix *= fade[:, None]
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= 0.95 / np.abs(mix).max()
with wave.open(os.path.join(B, "mix.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("mix done", round(TOTAL, 2), "s")
