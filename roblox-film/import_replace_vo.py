"""Cut the uploaded all-lines recording for The Replacements into build/replace/vo/lNN.wav.
Line onsets come from a word-timestamped transcript of the recording (build/replace/tts/words.json).
usage: python3 import_replace_vo.py build/replace/tts2/full48.wav build/replace/tts2/words.json"""
import sys, wave, json
import numpy as np
SR = 48000
w = wave.open(sys.argv[1]); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
assert w.getframerate() == SR
dur = len(a) / SR
# first word of each of the 29 lines -> its start time in the recording
STARTS = [0.0, 3.16, 5.12, 7.66, 8.98, 11.12, 12.76, 14.92, 17.46, 20.32, 23.44, 26.4, 27.6, 30.14, 31.98, 33.4,
          35.7, 38.68, 40.8, 44.16, 45.8, 48.4, 50.74, 52.6, 53.64, 56.34, 59.44, 61.18, 65.12]
W = json.load(open(sys.argv[2]))

def quietest(t0, t1, win=0.04):
    best, bt = 1e9, t0
    for t in np.arange(t0, t1, 0.005):
        i = int(t * SR); e = float(np.sqrt((a[i:i + int(win * SR)] ** 2).mean()))
        if e < best: best, bt = e, t + win / 2
    return bt

cuts = [0.0]
for k in range(1, len(STARTS)):
    prev_last = max(wd[2] for wd in W if wd[1] < STARTS[k] - 0.01)   # end of previous line's last word
    lo, hi = min(prev_last, STARTS[k] - 0.15), STARTS[k] + 0.05
    cuts.append(quietest(lo, hi))
cuts.append(dur)
for k in range(len(STARTS)):
    seg = a[int(cuts[k] * SR):int(cuts[k + 1] * SR)]
    env = np.convolve(np.abs(seg), np.ones(480) / 480, mode='same')
    idx = np.where(env > 0.015)[0]
    if len(idx):
        seg = seg[max(0, idx[0] - int(0.03 * SR)):min(len(seg), idx[-1] + int(0.08 * SR))]
    seg = seg.copy(); f = int(0.008 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    seg = seg / (np.abs(seg).max() + 1e-9) * 0.89
    with wave.open(f'build/replace/vo/l{k + 1:02d}.wav', 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((seg * 32767).astype(np.int16).tobytes())
    print(k + 1, round(cuts[k], 2), round(len(seg) / SR, 2))
