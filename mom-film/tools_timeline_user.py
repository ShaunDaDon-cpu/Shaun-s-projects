"""Cut the user's recordings into per-line clips (audio/vo_user, private, gitignored).
Inputs in audio/vo_user: {narr,bella,mom,director}_full.wav + w_<name>.json (whisper words).
usage: python3 tools_timeline_user.py   then: python3 tools_timeline.py audio/vo_user"""
import json, wave, re, difflib, numpy as np
D = 'audio/vo_user/'
NUM = {'7': '7', 'seven': '7', 'twelfth': 'twelfth', '12th': 'twelfth'}
nz = lambda s: NUM.get(re.sub(r'[^a-z0-9]', '', s.lower()), re.sub(r'[^a-z0-9]', '', s.lower()))
def rd(p):
    w = wave.open(p); sr = w.getframerate(); return sr, np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
def wr(p, sr, a):
    f = int(0.008 * sr); a = a.copy(); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    o = wave.open(p, 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()); o.close()
def cut(a, sr, t0, t1):
    win = int(0.01 * sr); env = np.sqrt(np.convolve(a * a, np.ones(win) / win, 'same')); thr = max(0.006, np.percentile(env, 95) * 0.05)
    s0 = max(0, int((t0 - 0.2) * sr)); s1 = min(len(a), int(t1 * sr)); on = np.where(env[s0:s1] > thr)[0]
    if len(on): s1 = s0 + on[-1] + int(0.12 * sr); s0 = max(0, s0 + on[0] - int(0.1 * sr))
    return a[s0:s1]
def spans(name, texts, total):
    W = json.load(open(D + f'w_{name}.json')); tok = [(li, t) for li, x in enumerate(texts) for t in x.split()]
    sm = difflib.SequenceMatcher(None, [nz(t) for _, t in tok], [nz(w[0]) for w in W], autojunk=False); mp = {}
    for a, b, n in sm.get_matching_blocks():
        for k in range(n): mp[a + k] = b + k
    print(name, 'matched', len(mp), '/', len(tok))
    firsts = []
    for li in range(len(texts)):
        ks = [k for k, (l2, _) in enumerate(tok) if l2 == li and k in mp]; firsts.append(W[mp[ks[0]]][1])
    return [(firsts[i], firsts[i + 1] if i + 1 < len(firsts) else total) for i in range(len(texts))]
lines = [l.strip() for l in open('lines.txt') if l.strip()]
WHO = {4: 'bella', 12: 'mom', 17: 'director', 18: 'director', 23: 'mom', 27: 'mom'}
for who in ('narr', 'bella', 'mom', 'director'):
    idx = [i for i in range(1, len(lines) + 1) if WHO.get(i, 'narr') == who]
    sr, A = rd(D + f'{who}_full.wav')
    for i, (t0, t1) in zip(idx, spans(who, [lines[i - 1] for i in idx], len(A) / sr)): wr(D + f'{i:02d}.wav', sr, cut(A, sr, t0, t1))
for i in range(1, len(lines) + 1): r, a = rd(D + f'{i:02d}.wav'); print(i, round(len(a) / r, 2), end=' | ')
print()
