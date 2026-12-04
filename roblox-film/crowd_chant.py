"""Build a believable crowd shouting "GET MOGGED!": many different TTS speakers + the narrator's take,
staggered timing, varied pitch/loudness, outdoor reverb and a cheering bed. Output keeps each line's
existing length so the film timing doesn't change.
usage: FILM=mog python3 crowd_chant.py <piper model.onnx>"""
import sys, os, wave
import numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig
SR = 48000; rng = np.random.default_rng(11)
B = os.path.join('build', os.environ.get('FILM', ''))
voice = PiperVoice.load(sys.argv[1])
def rd(p):
    w = wave.open(p); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return a, w.getframerate()
def to48(a, sr): n = int(len(a) * SR / sr); return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a)
def trim(a):
    e = np.convolve(np.abs(a), np.ones(480) / 480, mode='same'); i = np.where(e > 0.02 * e.max())[0]
    return a[i[0]:i[-1]] if len(i) else a
shouts = []
for k, sid in enumerate([0, 18, 36, 90, 135, 216, 288, 342, 549, 603, 765, 801]):
    txt = ['Get mawgd!', 'Get mawgged!', 'Get mawgd!!'][k % 3]
    ch = list(voice.synthesize(txt, SynthesisConfig(speaker_id=sid, length_scale=0.85 + rng.random() * 0.2, noise_scale=0.8, noise_w_scale=0.9)))
    a = np.concatenate([c.audio_float_array for c in ch]); shouts.append(trim(to48(a, ch[0].sample_rate)))
adam = [trim(rd(os.path.join(B, 'vo_adam_crowd_src', f))[0]) for f in sorted(os.listdir(os.path.join(B, 'vo_adam_crowd_src')))] if os.path.isdir(os.path.join(B, 'vo_adam_crowd_src')) else []
def reverb(x, rt=0.55, mix=0.35):
    n = int(rt * 2 * SR); t = np.arange(n) / SR; ir = rng.standard_normal(n) * np.exp(-t / (rt / 6.9)); ir[0] = 1.0
    L = len(x) + n; F = 1 << int(np.ceil(np.log2(L))); wet = np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(ir / np.abs(ir).sum() * 8, F), F)[:L]
    return np.pad(x, (0, n)) * (1 - mix) + wet * mix
def chant(length):
    N = int(length * SR); out = np.zeros(N + SR)
    srcs = shouts + adam * 2
    for k, s in enumerate(srcs):
        rate = 0.9 + rng.random() * 0.22; x = np.interp(np.arange(0, len(s) - 1, rate), np.arange(len(s)), s)
        x = x / (np.abs(x).max() + 1e-9) * (0.5 + rng.random() * 0.5); d = int((0.02 + rng.random() * 0.2) * SR)
        pan = 1.0  # mono line; panning happens in the mix
        out[d:d + len(x)] += x[:len(out) - d]
    t = np.arange(len(out)) / SR
    bed = np.convolve(rng.standard_normal(len(out)), np.ones(30) / 30, mode='same')
    bed *= (0.6 + 0.4 * np.sin(2 * np.pi * 3.1 * t) ** 2) * np.clip(t / 0.1, 0, 1)
    whoo = sum(np.sin(2 * np.pi * np.cumsum(f0 + 260 * np.sin(np.pi * np.clip((t - t0) / 0.6, 0, 1))) / SR) * np.exp(-((t - t0 - 0.3) ** 2) / 0.04) for f0, t0 in ((520, 0.35), (640, 0.6), (450, 0.9)))
    mix = out / (np.abs(out).max() + 1e-9) + bed * 0.35 / (np.abs(bed).max() + 1e-9) + whoo * 0.08
    mix = reverb(mix)[:N]
    f = int(0.12 * SR); mix[-f:] *= np.linspace(1, 0, f); mix[:int(0.005 * SR)] *= np.linspace(0, 1, int(0.005 * SR))
    return mix / (np.abs(mix).max() + 1e-9) * 0.89
for sid in (12, 36):
    p = os.path.join(B, 'vo', f'l{sid:02d}.wav'); old, sr = rd(p)
    c = chant(len(old) / sr)
    with wave.open(p, 'wb') as o: o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((c * 32767).astype(np.int16).tobytes())
    print(sid, round(len(old) / sr, 3), '->', round(len(c) / SR, 3))
