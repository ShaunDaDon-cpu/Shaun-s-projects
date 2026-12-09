"""Per-line VO: narrator (ryan) + Jayden (lessac, pitched up). usage: python3 tts.py"""
import subprocess, wave, numpy as np, os, re
V = '/tmp/claude-0/s/868963911177/scratchpad/voices/'
lines = [l.strip() for l in open('lines.txt') if l.strip()]
def say(text, voice, out, ls=0.9):
    spoken = text.replace('3:33', 'three thirty-three').replace('3:34', 'three thirty-four').replace('"', '')
    subprocess.run(['piper', '-m', V + voice, '--length-scale', str(ls), '--sentence-silence', '0.25', '--output_file', out], input=spoken.encode(), check=True, capture_output=True)
def kid(text, out):
    say(text, 'en_US-lessac-high.onnx', '/tmp/claude-0/s/868963911177/scratchpad/k.wav', 0.95)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/claude-0/s/868963911177/scratchpad/k.wav', '-af', 'asetrate=22050*1.28,aresample=22050,atempo=0.82', '-ar', '22050', '-ac', '1', out], check=True)
def rd(p):
    w = wave.open(p); return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16)
def wr(p, sr, a):
    w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.astype(np.int16).tobytes()); w.close()
def trim(a, thr=250):
    i = np.where(np.abs(a) > thr)[0]; return a[max(0, i[0] - 600): i[-1] + 2400] if len(i) else a
S = '/tmp/claude-0/s/868963911177/scratchpad/'
for i, l in enumerate(lines, 1):
    out = f'audio/vo/{i:02d}.wav'
    if i == 10:
        say('He said,', 'en_US-ryan-high.onnx', S + 'a.wav'); kid('Bro... it\'s so much better over here.', S + 'b.wav')
        sr, a = rd(S + 'a.wav'); sr2, b = rd(S + 'b.wav'); assert sr == sr2
        wr(out, sr, np.concatenate([trim(a), np.zeros(int(0.18 * sr)), trim(b)]))
    elif i == 23:
        kid(l, S + 'b.wav'); sr, b = rd(S + 'b.wav'); wr(out, sr, trim(b))
    else:
        say(l, 'en_US-ryan-high.onnx', S + 'a.wav'); sr, a = rd(S + 'a.wav'); wr(out, sr, trim(a))
    print(i, round(len(rd(out)[1]) / rd(out)[0], 2))
