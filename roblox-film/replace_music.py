"""The Replacements: original creepy score + SFX (music box, drone, heartbeat), synthesized from scratch, mixed with the voices.
Reuses the instrument + SFX definitions from whip_music.py. Writes build/replace/mix.wav (48 kHz stereo)."""
import os
os.environ.setdefault("FILM", "replace")
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "whip_music.py")).read()
exec(src.split("# ---------- music cues ----------")[0])
vend = lambda i: shots[i]["vo_start"] + shots[i]["vo_dur"]

# ---------- new voices ----------
def mbox(f, d=1.2):  # music-box tine: bright sine + inharmonic partials, quick decay, slightly out of tune
    t = tt(d); f = f * (1 + 0.004 * np.sin(2 * np.pi * 0.7 * t))
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 9) + 0.15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 18)) * env(t, 0.002, 0.45, d) * 0.5
def musicbox(t0, t1, gain=1.0, bpm=96, detune=0.0, slow=0.0):
    mel = [76, 79, 84, 83, 79, 76, 74, 76, 79, 77, 74, 71, 72, 76, 79, 76, 74, 72, 71, 74, 79, 77, 74, 71]
    bass_ = [48, 55, 52, 55, 43, 50, 47, 50]
    t = t0; k = 0
    while t < t1 - 0.05:
        b = 60 / bpm * (1 + slow * (t - t0) / max(0.1, t1 - t0))
        dt = detune * (t - t0) / max(0.1, t1 - t0)
        add(music, t, mbox(mtof(mel[k % len(mel)] + dt), 1.4), 0.34 * gain, 0.25 * np.sin(k))
        if k % 3 == 0: add(music, t, mbox(mtof(bass_[(k // 3) % 8] + 12 + dt), 1.8), 0.2 * gain, -0.2)
        t += b; k += 1
def heartbeat(t0, t1, bpm=70, gain=1.0):
    t = t0
    while t < t1 - 0.1:
        add(music, t, kick(0.35), 0.75 * gain); add(music, t + 0.22, kick(0.3), 0.5 * gain); t += 60 / bpm
def pulse(t0, t1, bpm=120, root=38, gain=1.0):
    t = t0; k = 0
    while t < t1 - 0.05:
        add(music, t, bass(mtof(root + (1 if k % 8 == 7 else 0)), 0.22, True), 0.45 * gain * (0.6 + 0.4 * (t - t0) / max(0.1, t1 - t0))); t += 30 / bpm; k += 1
def glug(n=4):
    out = np.zeros(int(n * 0.16 * SR))
    for k in range(n):
        t = tt(0.12); s = np.sin(2 * np.pi * (180 + 60 * k % 3) * t * (1 + 2 * t)) * np.exp(-t * 30) * 0.5; j = int(k * 0.16 * SR); out[j:j + len(s)] += s[:len(out) - j]
    return out
def sizzle(d): return lp_noise(d, 9000, 0.25, hp=3000) * (0.7 + 0.3 * np.sin(2 * np.pi * 3 * tt(d)))[: int(d * SR)]
def hum(d): return (lp_noise(d, 180, 0.6) + 0.15 * np.sin(2 * np.pi * 55 * tt(d))[: int(d * SR)])

# ---------- music cues ----------
musicbox(0.05, st(4), 1.0)
musicbox(st(4), st(5), 0.9, bpm=80, detune=-0.6)                       # nobody notices: the box winds down, goes sour
musicbox(st(5), st(9), 0.95)
add(music, st(9), pad([mtof(n) for n in (57, 60, 64, 67)], shots[9]['dur'] + 0.4, 0.6), 0.35)
for k, n in enumerate([69, 67, 64, 62]): add(music, st(9) + 0.3 + k * 0.75, piano(mtof(n), 1.6), 0.35)
drone(st(10), st(15) - 0.05, 0.24, 38)                                    # the kitchen: something is wrong
add(music, st(10), pad([mtof(n) for n in (62, 63, 69)], st(15) - st(10), 1.5), 0.16)
add(music, wt(11, 'face') - 0.03, mbox(mtof(74.4), 2), 0.5)                # sour tine on 'face'
add(music, st(12) + 0.02, mbox(mtof(84.5), 1.6), 0.45)                     # Morning, champ!
drone(st(16), st(19), 0.2, 33); pulse(st(16) + 0.1, st(19), 120, 38)      # the chase
heartbeat(st(19), st(23) - 0.05, 68); drone(st(19), st(23), 0.28, 31)      # the factory
for i, wd in ((20, 'arms'), (20, 'faces'), (20, 'smiles')): add(music, wt(i, wd), sub808(mtof(31), 0.7), 0.8)
heartbeat(st(24), st(27) - 0.05, 76); drone(st(24), st(27), 0.3, 31)
add(music, wt(26, 'workers'), pad([mtof(n) for n in (43, 49, 55, 61)], 2.4, 0.02), 0.5)
heartbeat(st(27), st(28), 132, 1.1); pulse(st(27), st(28), 150, 40, 1.2)
musicbox(st(28) + 0.05, st(29) - 0.1, 0.7, bpm=70, detune=-0.8, slow=0.5)  # home again, the music box gone wrong
e0 = st(29) + vend(29) - st(29) + 1.5                                       # end card
add(music, e0, mbox(mtof(64.3), 2.5), 0.55); add(music, e0 + 0.45, mbox(mtof(67.4), 2.5), 0.5); add(music, e0 + 0.9, mbox(mtof(71.6), 3), 0.5)

# ---------- SFX ----------
add(sfx, st(9) + 0.15, creak(), 0.9); add(sfx, st(9) + 0.5, creak(), 0.5); add(sfx, st(9) + 1.25, steps(1.05, 4), 0.35)
add(sfx, st(1) + 3.6, pop(), 0.8); add(sfx, st(1) + 3.6, whoosh(0.4, 0.5), 0.5); add(sfx, st(1) + 0.1, steps(0.9, 6), 0.35)
add(sfx, st(1) + 1.0, thud(), 0.5); add(sfx, st(1) + 1.8, creak(), 0.8); add(sfx, st(1) + 2.25, creak(), 0.6)   # grab; neck creaks as the head turns
add(sfx, wt(6, 'fever'), lp_noise(0.35, 1200, 0.5) * np.exp(-tt(0.35) * 8), 0.5)          # little cough
for k in range(int(shots[7]['dur'] / (np.pi / 5.5))): add(sfx, st(7) + k * np.pi / 5.5, thud(), 0.35)   # hop, hop
add(sfx, st(8) + 0.4, horn(0.3), 0.35)                                                    # party horn
add(sfx, st(10), sizzle(st(13) - st(10)), 0.45)
add(sfx, wt(13, 'kissed') + 0.15, pop(), 0.5)
add(sfx, st(14) - 0.05 + shots[14]['dur'] - 0.1, thud(), 0.3)
add(sfx, wt(14, 'syrup') + 0.25, glug(5), 0.6)
add(sfx, st(17), engine(shots[17]['dur'] + 0.3), 0.5); add(sfx, st(17), steps(shots[17]['dur'], 9), 0.6)
add(sfx, st(18), engine(shots[18]['dur']), 0.3); add(sfx, st(18), lp_noise(shots[18]['dur'], 500, 0.3), 0.5)
add(sfx, st(19), hum(st(27) - st(19)), 0.6)
for k in range(int((st(27) - st(19)) / 0.9)): add(sfx, st(19) + k * 0.9, clang(), 0.08, 0.5 * np.sin(k))
add(sfx, wt(26, 'workers'), sting(), 0.6)
add(sfx, st(27), steps(shots[27]['dur'], 10), 0.7)
add(sfx, e0, boom(), 0.6)
# ---------- voice ----------
for s in tm["shots"]:
    w = wave.open(os.path.join(B, "vo", f"l{s['id']:02d}.wav"))
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    add(vo, s["vo_start"], a, 1.0)

# ---------- mix ----------
# duck music under voice
# envelope follower: fast attack (25 ms), slow release (300 ms), looking 40 ms ahead so the dip lands before the word
raw = np.abs(vo); look = int(0.04 * SR); raw = np.concatenate([raw[look:], np.zeros(look)])
H = SR // 1000; blk = raw[:len(raw) // H * H].reshape(-1, H).max(1)   # 1 ms peak blocks
aA, aR = np.exp(-1 / 25), np.exp(-1 / 300); ev = np.zeros(len(blk)); e = 0.0
for i, x in enumerate(blk): e = x + (e - x) * (aA if x > e else aR); ev[i] = e
venv = np.interp(np.arange(len(raw)) / H, np.arange(len(ev)), ev)
duck = 1 - 0.68 * np.clip(venv / 0.05, 0, 1)                        # about -10 dB under the voice
# full drop-outs: the music cuts to silence for each payoff line, then comes back after it
gate = np.ones(N)
def drop(t0, t1, f=0.04):
    i0, i1 = int(t0 * SR), int(t1 * SR); n = int(f * SR)
    gate[i0:i1] = 0; gate[max(0, i0 - n):i0] *= np.linspace(1, 0, min(n, i0)); gate[i1:i1 + n] *= np.linspace(0, 1, len(gate[i1:i1 + n]))
drop(wt(15, 'my') - 0.08, vend(15) + 0.45)          # My dad HATES syrup.
drop(st(23) - 0.05, vend(23) + 0.5)                # Go home. Now.
drop(st(29) - 0.1, st(29) + vend(29) - st(29) + 1.45)  # There you are, sweetie. (+1 s of silence, then black)
duck *= gate
music *= 0.55 / (np.abs(music).max() + 1e-9)
if os.environ.get('NOMUSIC'): music *= 0   # voice + SFX only: add the trending sound in TikTok instead
sduck = 1 - 0.35 * np.clip(venv / 0.08, 0, 1)
mix = music * duck[:, None] + sfx * 0.55 * sduck[:, None] + vo[:, None] * 0.95
fade = np.clip((TOTAL - 0.2 - np.arange(N) / SR) / 1.2, 0, 1)
mix *= fade[:, None]
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= 0.95 / np.abs(mix).max()
with wave.open(os.path.join(B, "mix_nomusic.wav" if os.environ.get("NOMUSIC") else "mix.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("mix done", round(TOTAL, 2), "s")
