"""Build timeline.json from the user's own VO recording: per-line clips + word timings from the full transcript."""
import json, wave, sys, numpy as np
WORDS, SRC = sys.argv[1], sys.argv[2]
W = json.load(open(WORDS))
lines = [l.strip() for l in open("lines.txt") if l.strip()]
counts = [len(l.split()) for l in lines]; assert sum(counts) == len(W)
w = wave.open(SRC); sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
win = int(0.01 * sr); env = np.sqrt(np.convolve(a * a, np.ones(win) / win, 'same')); thr = max(0.01, np.percentile(env, 95) * 0.06)
pad = {1:(0.3,0.15),8:(0.2,0.35),13:(0.3,0.6),14:(0.1,0.4),15:(0.1,0.2),18:(0.2,0.4),22:(0.2,0.3),23:(0.1,0.3),24:(0.2,0.2),26:(0.2,1.8)}
t = 0.0; out = []; st = 0
for i, (l, c) in enumerate(zip(lines, counts), 1):
    t0 = W[st][1]; tn = W[st + c][1] if st + c < len(W) else len(a) / sr
    s0 = max(0, int((t0 - 0.15) * sr)); s1 = int((tn - 0.06) * sr)
    seg = env[s0:s1]; on = np.where(seg > thr)[0]
    if len(on): s1 = min(s1, s0 + on[-1] + int(0.12 * sr)); s0 = max(s0, s0 + on[0] - int(0.12 * sr))
    clip = a[s0:s1].copy(); f = int(0.008 * sr); clip[:f] *= np.linspace(0, 1, f); clip[-f:] *= np.linspace(1, 0, f)
    o = wave.open(f"audio/vo_user/{i:02d}.wav", "wb"); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(clip, -1, 1) * 32767).astype(np.int16).tobytes()); o.close()
    dur = len(clip) / sr; pre, post = pad.get(i, (0.12, 0.1)); start = t + pre; off = s0 / sr
    mine = l.split()
    words = [(mw, max(start, start + W[st + k][1] - off), start + W[st + k][2] - off) for k, mw in enumerate(mine)]
    out.append(dict(i=i, text=l, shotStart=t, voStart=start, voDur=dur, shotEnd=start + dur + post, words=words))
    t = start + dur + post; st += c
json.dump(dict(total=t, lines=out), open("timeline.json", "w"), indent=1)
print("total", round(t, 2))
