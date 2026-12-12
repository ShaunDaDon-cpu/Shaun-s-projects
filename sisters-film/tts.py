"""Per-line VO with Piper: deadpan narrator + little sister. usage: python3 tts.py"""
import subprocess, wave, numpy as np
V = '/tmp/claude-0/s/868963911177/scratchpad/voices/'
S = '/tmp/claude-0/s/868963911177/scratchpad/'
lines = [l.strip() for l in open('lines.txt') if l.strip()]
WHO = {6: 'sis', 24: 'sis', 30: 'whisper'}
VOICE = {  # model, length scale, ffmpeg filter
    'narr': ('en_US-ryan-high.onnx', 1.02, 'asetrate=22050*0.96,aresample=22050'),
    'sis': ('en_US-lessac-high.onnx', 1.0, 'asetrate=22050*1.32,aresample=22050,atempo=0.86'),
    'whisper': ('en_US-lessac-high.onnx', 1.15, 'asetrate=22050*1.32,aresample=22050,atempo=0.86,highpass=f=500,volume=0.7'),
}
def say(text, who, out):
    model, ls, af = VOICE[who]
    spoken = text.replace('"', '').replace('2 AM', 'two A M').replace('4 AM', 'four A M').replace('2019', 'twenty nineteen')
    raw = S + 's_raw.wav'
    subprocess.run(['piper', '-m', V + model, '--length-scale', str(ls), '--sentence-silence', '0.45', '--output_file', raw], input=spoken.encode(), check=True, capture_output=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw] + (['-af', af] if af else []) + ['-ar', '22050', '-ac', '1', out], check=True)
def rd(p): w = wave.open(p); return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16)
def wr(p, sr, a): w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.astype(np.int16).tobytes()); w.close()
def trim(a, thr=250): i = np.where(np.abs(a) > thr)[0]; return a[max(0, i[0] - 600): i[-1] + 2400] if len(i) else a
for i, l in enumerate(lines, 1):
    out = f'audio/vo/{i:02d}.wav'; say(l, WHO.get(i, 'narr'), S + 's1.wav'); sr, a = rd(S + 's1.wav'); wr(out, sr, trim(a))
    print(i, WHO.get(i, 'narr'), round(len(rd(out)[1]) / sr, 2))
# screams (used as SFX)
for name, who, txt in [('scream_sis', 'sis', 'Aaaaaaaaah!'), ('scream_you', 'narr', 'Aaaaaaaah!')]:
    say(txt, who, S + 's1.wav'); sr, a = rd(S + 's1.wav'); wr(f'audio/{name}.wav', sr, trim(a)); print(name, round(len(trim(a)) / sr, 2))
