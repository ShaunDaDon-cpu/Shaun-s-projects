"""Cut a recorded narration (one take of the whole Mog Battles script) into the narrator's lines,
and build crowd chants from the recorded "GET MOGGED!" shouts. Side characters keep their voices.
usage: FILM=mog python3 import_vo_mog.py <narration.wav 48k mono> <words.json from the transcript>"""
import sys, wave, json
import numpy as np
SR = 48000
w = wave.open(sys.argv[1]); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
words = json.load(open(sys.argv[2]))
def word_start(text, after):
    for x in words:
        if x['s'] >= after - 0.05 and x['w'].lower().strip('.,!?').startswith(text): return x['s']
    raise SystemExit('word not found: ' + text)
g12 = word_start('get', 27.0); i31 = word_start('i', 62.9)
# (shot id, start, end) in seconds of the recording
R = [(1, 0.0, 2.14), (2, 2.44, 5.26), (3, 5.86, 7.76), (4, 8.30, 11.12), (5, 11.52, 12.52), (37, 12.96, 14.28), (6, 14.74, 18.44),
     (8, 20.10, 22.36), (9, 22.74, 24.08), (10, 24.40, 26.00), (11, 26.46, g12 - 0.02), (13, 29.42, 30.34), (14, 30.90, 31.82), (15, 32.34, 33.74),
     (16, 34.34, 35.46), (18, 37.14, 38.84), (20, 41.44, 42.66), (21, 43.08, 45.00), (22, 45.42, 46.44), (24, 49.56, 50.86), (25, 51.12, 52.58),
     (26, 53.14, 53.96), (28, 56.60, 57.66), (29, 58.16, 60.12), (31, i31 - 0.03, 66.40), (32, 66.80, 68.24), (33, 68.70, 70.14),
     (34, 70.50, 71.46), (35, 71.84, 73.02)]
CROWD = [(12, g12 - 0.02, 29.10), (36, 73.50, 74.40)]
def clean(seg, keep_start=False):
    env = np.convolve(np.abs(seg), np.ones(480) / 480, mode='same'); idx = np.where(env > 0.015)[0]
    if len(idx): seg = seg[(0 if keep_start else max(0, idx[0] - int(0.03 * SR))): min(len(seg), idx[-1] + int(0.1 * SR))]
    seg = seg.copy(); f = int(0.008 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    return seg / (np.abs(seg).max() + 1e-9) * 0.89
def save(sid, seg):
    with wave.open(f'build/mog/vo/l{sid:02d}.wav', 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(seg, -1, 1) * 32767).astype(np.int16).tobytes())
for sid, s0, s1 in R:
    seg = clean(a[int(max(0, s0 - 0.08) * SR):int(min(len(a) / SR, s1 + 0.12) * SR)]); save(sid, seg); print(sid, round(len(seg) / SR, 2))
rng = np.random.default_rng(3)
for sid, s0, s1 in CROWD:
    base = clean(a[int(s0 * SR):int(s1 * SR)])
    layers = []
    for k, (rate, delay, gain) in enumerate([(1.0, 0, 1.0), (1.12, 0.025, 0.8), (0.9, 0.04, 0.8), (1.06, 0.015, 0.7), (0.95, 0.055, 0.7), (1.2, 0.035, 0.5), (0.84, 0.02, 0.5)]):
        n = int(len(base) / rate); x = np.interp(np.arange(n) * rate, np.arange(len(base)), base)  # pitch + speed shift
        layers.append(np.concatenate([np.zeros(int(delay * SR)), x * gain]))
    L = max(len(x) for x in layers); mix = sum(np.pad(x, (0, L - len(x))) for x in layers)
    t = np.arange(L) / SR; roar = np.convolve(rng.standard_normal(L), np.ones(40) / 40, mode='same') * np.sin(np.pi * np.clip(t / (L / SR), 0, 1)) * 0.6
    mix = mix + roar * np.abs(mix).max() * 0.35
    save(sid, mix / (np.abs(mix).max() + 1e-9) * 0.89); print(sid, 'crowd', round(L / SR, 2))
