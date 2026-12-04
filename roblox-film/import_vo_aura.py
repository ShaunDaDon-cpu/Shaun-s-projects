"""Cut the uploaded Adam narration (all lines read in order) into build/aura/vo/lNN.wav.
usage: ffmpeg -i assets/vo/adam-aura.m4a -ac 1 -ar 48000 adam.wav && python3 import_vo_aura.py adam.wav
Line ranges (shot id, start, end in seconds of the recording) come from a faster-whisper transcript of it.
Only Sean's lines are used: shot 9 (crowd), Bob (22, 23, 33), Amara (18, 29) and the kid (14) keep their own voices."""
import sys, wave
import numpy as np
SR = 48000
w = wave.open(sys.argv[1]); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
assert w.getframerate() == SR and w.getnchannels() == 1
dur = len(a) / SR
R = [(1, 0.00, 2.72), (2, 3.18, 4.48), (3, 4.90, 6.40), (4, 6.82, 8.44), (5, 9.14, 11.60), (6, 12.16, 13.24), (7, 13.90, 15.60),
     (None, 16.20, 16.56), (10, 16.98, 19.46), (11, 19.94, 23.62), (12, 24.20, 25.48), (13, 25.90, 28.10), (14, 28.20, 29.86),
     (15, 30.26, 31.80), (16, 32.36, 34.60), (17, 35.12, 36.70), (18, 37.24, 38.60), (19, 38.96, 41.60), (20, 41.98, 44.66),
     (21, 45.12, 45.56), (22, 45.96, 47.66), (23, 48.16, 49.76), (24, 50.10, 55.70), (25, 55.78, 57.36), (26, 57.78, 60.18),
     (27, 60.68, 62.76), (28, 63.26, 66.10), (29, 66.70, 68.14), (30, 68.50, 69.86), (31, 70.36, 73.20), (32, 73.56, 75.60),
     (33, 76.06, 76.80)]

def quietest(t0, t1, win=0.02):
    best, bt = 1e9, (t0 + t1) / 2
    for t in np.arange(t0, t1, 0.005):
        i = int(t * SR); e = float(np.sqrt((a[i:i + int(win * SR)] ** 2).mean() + 1e-12))
        if e < best: best, bt = e, t
    return bt

cuts = [0.0] + [quietest(R[k][2] - 0.12, R[k + 1][1] + 0.08) for k in range(len(R) - 1)] + [dur]
for k, (sid, s, e) in enumerate(R):
    if sid is None or sid in (14, 18, 22, 23, 29, 33): continue
    seg = a[int(cuts[k] * SR):int(cuts[k + 1] * SR)].copy()
    env = np.convolve(np.abs(seg), np.ones(480) / 480, mode='same')
    idx = np.where(env > 0.012)[0]
    if len(idx): seg = seg[max(0, idx[0] - int(0.03 * SR)):min(len(seg), idx[-1] + int(0.08 * SR))]
    fade = int(0.008 * SR); seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    seg = seg / (np.abs(seg).max() + 1e-9) * 0.89
    with wave.open(f'build/aura/vo/l{sid:02d}.wav', 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((seg * 32767).astype(np.int16).tobytes())
    print(sid, round(cuts[k], 2), round(cuts[k + 1], 2), '->', round(len(seg) / SR, 2), 's')
