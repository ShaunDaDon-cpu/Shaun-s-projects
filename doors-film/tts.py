"""Per-line VO with Piper: narrator (ryan) + side characters. usage: python3 tts.py"""
import subprocess, wave, numpy as np
V = '/tmp/claude-0/s/868963911177/scratchpad/voices/'
S = '/tmp/claude-0/s/868963911177/scratchpad/'
lines = [l.strip() for l in open('lines.txt') if l.strip()]
# who speaks each line (1-based); everything else is the narrator
WHO = {6: 'danny', 9: 'mom', 14: 'doorman', 22: 'doorman', 26: 'danny', 30: 'dad'}
VOICE = {  # model, length scale, ffmpeg filter for pitch/age
    'narr': ('en_US-ryan-high.onnx', 0.85, None),
    'danny': ('en_US-lessac-high.onnx', 0.95, 'asetrate=22050*1.28,aresample=22050,atempo=0.82'),
    'mom': ('en_US-lessac-high.onnx', 0.92, None),
    'doorman': ('en_GB-alan-medium.onnx', 1.15, 'asetrate=22050*0.8,aresample=22050,atempo=1.15,aecho=0.8:0.6:40:0.25'),
    'dad': ('en_US-ryan-high.onnx', 1.0, 'asetrate=22050*0.93,aresample=22050,atempo=1.05'),
}
def say(text, who, out):
    model, ls, af = VOICE[who]
    spoken = text.replace('"', '').replace('1998', 'nineteen ninety-eight')
    raw = S + 'm_raw.wav'
    subprocess.run(['piper', '-m', V + model, '--length-scale', str(ls), '--sentence-silence', '0.25', '--output_file', raw], input=spoken.encode(), check=True, capture_output=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw] + (['-af', af] if af else []) + ['-ar', '22050', '-ac', '1', out], check=True)
def rd(p): w = wave.open(p); return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16)
def wr(p, sr, a): w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.astype(np.int16).tobytes()); w.close()
def trim(a, thr=250): i = np.where(np.abs(a) > thr)[0]; return a[max(0, i[0] - 600): i[-1] + 2400] if len(i) else a
for i, l in enumerate(lines, 1):
    out = f'audio/vo/{i:02d}.wav'; say(l, WHO.get(i, 'narr'), S + 'm1.wav'); sr, a = rd(S + 'm1.wav'); wr(out, sr, trim(a))
    print(i, WHO.get(i, 'narr'), round(len(rd(out)[1]) / sr, 2))
