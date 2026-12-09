"""Cut the user's recordings into per-line clips (audio/vo_user, private, gitignored).
narrator = every line except Jayden's; line 10 = narrator "He said," + Jayden line 1; line 23 = Jayden line 2; cat1/cat2 = meows.
usage: python3 tools_timeline_user.py w_narr.json w_jay.json w_cat.json   then: python3 tools_timeline.py audio/vo_user"""
import json, wave, re, sys, difflib, numpy as np
D = 'audio/vo_user/'
nz = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
def rd(p):
    w = wave.open(p); sr = w.getframerate(); return sr, np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
def wr(p, sr, a):
    f = int(0.008 * sr); a = a.copy(); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    o = wave.open(p, 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()); o.close()
LAST = [0.0]
def cut(a, sr, t0, t1):
    win = int(0.01 * sr); env = np.sqrt(np.convolve(a * a, np.ones(win) / win, 'same')); thr = max(0.006, np.percentile(env, 95) * 0.05)
    s0 = max(0, int((t0 - 0.2) * sr)); s1 = min(len(a), int(t1 * sr)); on = np.where(env[s0:s1] > thr)[0]
    if len(on): s1 = s0 + on[-1] + int(0.12 * sr); s0 = max(0, s0 + on[0] - int(0.1 * sr))
    LAST[0] = s0 / sr; return a[s0:s1]
def spans(Wfile, texts, total):
    W = json.load(open(Wfile)); tok = [(li, t) for li, x in enumerate(texts) for t in x.split()]
    sm = difflib.SequenceMatcher(None, [nz(t) for _, t in tok], [nz(w[0]) for w in W], autojunk=False); mp = {}
    for a, b, n in sm.get_matching_blocks():
        for k in range(n): mp[a + k] = b + k
    print(Wfile, 'matched', len(mp), '/', len(tok))
    firsts = []
    for li in range(len(texts)):
        ks = [k for k, (l2, _) in enumerate(tok) if l2 == li and k in mp]; firsts.append(W[mp[ks[0]]][1])
    return [(firsts[i], firsts[i + 1] if i + 1 < len(firsts) else total) for i in range(len(texts))]
lines = [l.strip() for l in open('lines.txt') if l.strip()]
narr_idx = [i for i in range(1, 30) if i != 23]
ntext = ['He said,' if i == 10 else lines[i - 1] for i in narr_idx]
sr, A = rd(D + 'narr_full.wav'); S = spans(sys.argv[1], ntext, len(A) / sr)
sj, J = rd(D + 'jay_full.wav'); assert sj == sr; SJ = spans(sys.argv[2], ['Bro... it\'s so much better over here.', 'I was gonna come get you when it was done.'], len(J) / sj)
jc = [cut(J, sr, *s) for s in SJ]
for i, (t0, t1) in zip(narr_idx, S):
    c = cut(A, sr, t0, t1)
    if i == 10: c = np.concatenate([c, np.zeros(int(0.2 * sr)), jc[0]])
    if i == 4:  # "She still meows." [meow] "She just meows in squares now." [meow?]
        Wn = json.load(open(sys.argv[1])); s2 = [w for w in Wn if t0 - 0.05 <= w[1] < t1 and nz(w[0]) == 'she'][1][1]
        p1 = cut(A, sr, t0, s2 - 0.02); o1 = LAST[0]; p2 = cut(A, sr, s2, t1); o2 = LAST[0]
        sc0, C0 = rd(D + 'cat_full.wav'); Wc0 = json.load(open(sys.argv[3])); assert sc0 == sr
        m1 = cut(C0, sr, Wc0[0][1], Wc0[1][1]); m2 = cut(C0, sr, Wc0[1][1], len(C0) / sr)
        g1, g2 = int(0.12 * sr), int(0.25 * sr)
        c = np.concatenate([p1, np.zeros(g1), m1, np.zeros(g2), p2, np.zeros(g1), m2])
        b2 = (len(p1) + g1 + len(m1) + g2) / sr
        ww = [w for w in Wn if t0 - 0.05 <= w[1] < t1]
        words = [(w[1] - o1, w[2] - o1) if w[1] < s2 - 0.01 else (w[1] - o2 + b2, w[2] - o2 + b2) for w in ww]
        json.dump({'cats': [(len(p1) + g1) / sr, (len(p1) + g1 + len(m1) + g2 + len(p2) + g1) / sr], 'words': words}, open(D + 'cats.json', 'w'))
    wr(D + f'{i:02d}.wav', sr, c)
wr(D + '23.wav', sr, jc[1])
sc, C = rd(D + 'cat_full.wav'); Wc = json.load(open(sys.argv[3]))
for k, w in enumerate(Wc[:2]): wr(D + f'cat{k + 1}.wav', sc, cut(C, sc, w[1], (Wc[k + 1][1] if k + 1 < len(Wc) else len(C) / sc)))
for i in range(1, 30): r, a = rd(D + f'{i:02d}.wav'); print(i, round(len(a) / r, 2), end=' | ')
print(); [print('cat', k, round(len(rd(D + f'cat{k}.wav')[1]) / sc, 2)) for k in (1, 2)]
