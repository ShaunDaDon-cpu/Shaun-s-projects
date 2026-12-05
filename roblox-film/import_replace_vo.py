"""Cut the uploaded all-lines recording for The Replacements into build/replace/vo/lNN.wav.
Line onsets come from a word-timestamped transcript of the recording (build/replace/tts/words.json).
usage: python3 import_replace_vo.py build/replace/tts/full48.wav"""
import sys, wave, json
import numpy as np
SR = 48000
w = wave.open(sys.argv[1]); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
assert w.getframerate() == SR
dur = len(a) / SR
# first word of each of the 29 lines -> its start time in the recording
STARTS = [0.0, 4.26, 6.06, 9.02, 10.2, 12.66, 14.3, 16.46, 18.54, 21.7, 24.82, 27.8, 28.92, 31.52, 33.48, 34.84,
          37.3, 40.46, 42.78, 45.82, 47.46, 50.08, 52.48, 53.92, 55.04, 57.68, 61.04, 62.56, 67.6]
W = json.load(open('build/replace/tts/words.json'))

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
