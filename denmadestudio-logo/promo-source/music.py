import numpy as np, wave
SR = 44100; DUR = 15.5
t = np.arange(int(SR * DUR)) / SR
out = np.zeros_like(t)

def note(f, start, length, amp, attack=0.4, release=1.2, kind='pad'):
    i0 = int(start * SR); n = int((length + release) * SR)
    tt = np.arange(n) / SR
    if kind == 'pad':
        w = (np.sin(2*np.pi*f*tt) + 0.35*np.sin(2*np.pi*2*f*tt) + 0.15*np.sin(2*np.pi*3.01*f*tt))
        env = np.minimum(tt/attack, 1) * np.where(tt > length, np.exp(-(tt-length)/release*3), 1)
    else:  # soft pluck / bell
        w = np.sin(2*np.pi*f*tt) + 0.25*np.sin(2*np.pi*4*f*tt)*np.exp(-tt*8)
        env = np.minimum(tt/0.008, 1) * np.exp(-tt*3.2)
    seg = w * env * amp
    end = min(i0 + n, len(out)); out[i0:end] += seg[:end-i0]

hz = lambda m: 440 * 2 ** ((m - 69) / 12)
# Fmaj7 - Am7 - Dm7 - Bbmaj7 ... warm lo-fi loop, ~3.75s per chord (64 bpm feel)
chords = [[53,57,60,64],[57,60,64,67],[50,53,57,60],[46,50,53,57]]
bar = 3.75
for k, ch in enumerate(chords):
    s = k * bar
    for m in ch:
        note(hz(m), s, bar, 0.05)
    note(hz(ch[0]-12), s, bar, 0.08)
    # gentle arpeggio
    arp = ch + [ch[1]+12, ch[2]+12]
    for j in range(8):
        note(hz(arp[(j*3) % len(arp)] + 12), s + j*bar/8, 0.2, 0.045, kind='pluck')
# final chime on the logo
for m in [77, 81, 84]:
    note(hz(m), 13.05, 0.3, 0.06, kind='pluck')

# simple room reverb via feedback delays
rev = out.copy()
for d, g in [(0.031, .35), (0.047, .3), (0.071, .25), (0.113, .2)]:
    k = int(d*SR); r = np.zeros_like(out); r[k:] = out[:-k]*g
    rev += r
out = np.tanh(rev * 1.2)
fade = np.ones_like(out); fi = int(0.6*SR); fo = int(1.5*SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
out = out * fade
out /= np.max(np.abs(out)) / 0.6
st = np.stack([out, np.roll(out, 300)], 1)
with wave.open('/tmp/claude-0/s/528465016524/scratchpad/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes())
