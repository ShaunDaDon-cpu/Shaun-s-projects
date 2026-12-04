"""Cut the uploaded Adam narration (all lines read in order) into build/whip/vo/lNN.wav.
usage: ffmpeg -i <recording> -vn -ac 1 -ar 48000 build/whip/adam.wav && python3 import_vo_whip.py build/whip/adam.wav
Line ranges (shot id, start, end in seconds of the recording) come from a faster-whisper transcript of it.
Only Sean's lines are used; the crowd, Bob, the kid, the teacher, the rich kid and the principal keep their own voices."""
import sys, wave
import numpy as np
SR = 48000
w = wave.open(sys.argv[1]); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
assert w.getframerate() == SR and w.getnchannels() == 1
dur = len(a) / SR
R = [(1, 0.00, 1.92), (None, 2.32, 3.24), (5, 4.38, 5.80), (6, 6.16, 7.36), (7, 7.78, 11.54), (8, 12.04, 13.30), (9, 13.72, 13.94),
     (10, 14.38, 16.92), (None, 17.44, 18.38), (None, 18.82, 19.48), (13, 19.88, 22.68), (14, 23.14, 25.82), (None, 26.16, 26.74),
     (None, 27.26, 27.50), (17, 28.04, 29.05), (18, 29.12, 30.80), (19, 31.30, 33.32), (None, 33.92, 34.66), (21, 35.12, 36.38),
     (22, 36.96, 37.72), (None, 38.18, 39.10), (24, 39.64, 41.28), (25, 41.70, 42.60), (26, 43.00, 43.84), (27, 44.40, 45.20),
     (None, 45.60, 46.66), (29, 47.08, 48.08), (30, 48.56, 52.78), (None, 53.88, 55.12), (33, 55.46, 55.96)]

def quietest(t0, t1, win=0.02):
    best, bt = 1e9, (t0 + t1) / 2
    for t in np.arange(t0, max(t1, t0 + 0.01), 0.005):
        i = int(t * SR); e = float(np.sqrt((a[i:i + int(win * SR)] ** 2).mean() + 1e-12))
        if e < best: best, bt = e, t
    return bt

cuts = [0.0] + [quietest(R[k][2] - 0.1, R[k + 1][1] + 0.05) for k in range(len(R) - 1)] + [dur]
for k, (sid, s, e) in enumerate(R):
    if sid is None: continue
    seg = a[int(cuts[k] * SR):int(cuts[k + 1] * SR)].copy()
    env = np.convolve(np.abs(seg), np.ones(480) / 480, mode='same')
    idx = np.where(env > 0.012)[0]
    if len(idx): seg = seg[max(0, idx[0] - int(0.03 * SR)):min(len(seg), idx[-1] + int(0.08 * SR))]
    fade = int(0.008 * SR); seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    seg = seg / (np.abs(seg).max() + 1e-9) * 0.89
    with wave.open(f'build/whip/vo/l{sid:02d}.wav', 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((seg * 32767).astype(np.int16).tobytes())
    print(sid, round(cuts[k], 2), round(cuts[k + 1], 2), '->', round(len(seg) / SR, 2), 's')
