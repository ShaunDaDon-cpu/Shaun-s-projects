"""Cut an uploaded narration recording into the narrator's lines (build/vo/lNN.wav).
usage: python3 import_vo.py <narration.wav 48k mono>
Ranges are (shot id, start, end) in seconds of the recording, from a transcript of it."""
import sys, wave, os
import numpy as np
SR = 48000
w = wave.open(sys.argv[1]); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
assert w.getframerate() == SR

def quietest(t0, t1, win=0.03):
    """time of the lowest-energy point between t0 and t1 (to split two run-together lines)"""
    best, bt = 1e9, t0
    for t in np.arange(t0, t1, 0.005):
        i = int(t * SR); e = float(np.sqrt((a[i:i + int(win * SR)] ** 2).mean()))
        if e < best: best, bt = e, t
    return bt

split = quietest(26.98, 27.3)
R = [(1, 0.00, 3.72), (2, 4.12, 5.04), (3, 5.50, 6.54), (4, 6.88, 8.10), (5, 8.64, 10.76), (6, 11.52, 12.18),
     (8, 12.82, 16.02), (9, 16.40, 19.76), (10, 20.24, 22.58), (11, 23.08, 24.46), (12, 25.00, split), (13, split, 28.34),
     (14, 28.96, 30.56), (15, 31.00, 32.44), (16, 33.04, 34.52), (17, 35.12, 36.36), (18, 36.74, 38.78), (19, 39.12, 40.80),
     (21, 41.24, 43.00), (23, 43.74, 45.24), (26, 45.76, 49.60), (27, 50.10, 52.50), (28, 52.90, 55.54), (29, 56.14, 57.92),
     (30, 58.54, 61.60), (33, 62.12, 64.88), (34, 65.24, 68.88)]
dur = len(a) / SR
for k, (sid, s, e) in enumerate(R):
    lo = 0 if k == 0 else (R[k - 1][2] + s) / 2
    hi = dur if k == len(R) - 1 else (e + R[k + 1][1]) / 2
    if sid == 13: lo = split
    if sid == 12: hi = split
    seg = a[int(lo * SR):int(hi * SR)]
    # trim leading/trailing silence, keep a little breath room
    env = np.convolve(np.abs(seg), np.ones(480) / 480, mode='same')
    idx = np.where(env > 0.02)[0]
    if len(idx):
        i0 = max(0, idx[0] - int(0.03 * SR)); i1 = min(len(seg), idx[-1] + int(0.08 * SR))
        if sid == 13: i0 = 0
        if sid == 12: i1 = len(seg)
        seg = seg[i0:i1]
    fade = int(0.008 * SR); seg = seg.copy(); seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    seg = seg / (np.abs(seg).max() + 1e-9) * 0.89
    with wave.open(f'build/vo/l{sid:02d}.wav', 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((seg * 32767).astype(np.int16).tobytes())
    print(sid, round(len(seg) / SR, 2))
print('split 12/13 at', round(split, 3))
